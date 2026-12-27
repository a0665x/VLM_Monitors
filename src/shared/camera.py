import threading
import cv2
import subprocess
import numpy as np
import time
import math
import logging
import re
import os
import queue
import signal
import shutil
import shlex
from shared.state import AppState
from shared.frames import put_latest

logger = logging.getLogger(__name__)

class CameraThread(threading.Thread):
    def __init__(self, state: AppState, device=None, audio_device="default", rtsp_url="rtsp://127.0.0.1:8554/camera"):
        super().__init__(daemon=True)
        self.state = state
        self.device = device if device is not None else os.getenv("VIDEO_DEVICE", "/dev/video0")
        self.audio_device = audio_device
        self.rtsp_url = os.getenv("RTSP_URL", rtsp_url)
        self.running = True
        self.width = int(os.getenv("CAMERA_WIDTH") or 640)
        self.height = int(os.getenv("CAMERA_HEIGHT") or 480)
        self.fps = int(os.getenv("CAMERA_FPS") or 30)
        self.encoder = os.getenv("VIDEO_ENCODER", "jetson")
        self.pipeline = os.getenv("CAMERA_PIPELINE", "legacy")
        self.sample_fps = max(1, int(os.getenv("CAMERA_SAMPLE_FPS") or 6))
        self._threads = []
        self._processes = []
        self._stop_lock = threading.Lock()
        
        self._stopped = threading.Event()
        self.raw_queue = queue.Queue(maxsize=1)
        self.stream_queue = queue.Queue(maxsize=1)
        self.capture_format = 'YUYV'

    def _supervise(self, task):
        delay = .5
        while self.running:
            started = time.monotonic()
            try:
                task()
            except Exception:
                logger.exception("Camera stage failed: %s", task.__name__)
            if not self.running:
                break
            if time.monotonic() - started > 10:
                delay = .5
            logger.warning("Restarting %s in %.1f seconds", task.__name__, delay)
            self._stopped.wait(delay)
            delay = min(8, delay * 2)

    def run(self):
        if not (os.getenv("CAMERA_WIDTH") and os.getenv("CAMERA_HEIGHT")):
            self._select_capture_mode()
        
        logger.info(
            "Starting CameraThread (GStreamer Pipe Mode): %s %sx%s@%sfps -> %s",
            self.device,
            self.width,
            self.height,
            self.fps,
            self.rtsp_url,
        )
        
        if self.pipeline == "tee":
            self._supervise(self._tee_reader)
            return
        for task in (self._pipe_reader, self._frame_processor, self._rtsp_writer):
            thread = threading.Thread(target=self._supervise, args=(task,), daemon=True)
            self._threads.append(thread)
            thread.start()
        self._stopped.wait()

    def stop(self, timeout: float = 2.0):
        with self._stop_lock:
            self.running = False
            self._stopped.set()
            self._terminate_processes()

        deadline = time.time() + timeout
        for thread in list(self._threads):
            remaining = max(0.0, deadline - time.time())
            if thread.is_alive() and remaining > 0:
                thread.join(timeout=remaining)

    def _register_process(self, process):
        with self._stop_lock:
            self._processes = [p for p in self._processes if p.poll() is None]
            self._processes.append(process)
            if not self.running:
                self._terminate_processes()

    def _terminate_processes(self):
        for process in list(self._processes):
            if process.poll() is not None:
                continue
            try:
                try:
                    os.killpg(os.getpgid(process.pid), signal.SIGTERM)
                except Exception:
                    process.terminate()
                process.wait(timeout=0.7)
            except Exception:
                try:
                    try:
                        os.killpg(os.getpgid(process.pid), signal.SIGKILL)
                    except Exception:
                        process.kill()
                except Exception:
                    pass

    def _select_capture_mode(self):
        """Pick a capture mode the camera actually advertises."""
        try:
            output = subprocess.check_output(
                ["v4l2-ctl", "-d", self.device, "--list-formats-ext"],
                timeout=3,
                stderr=subprocess.STDOUT,
                text=True,
            )
        except Exception as e:
            logger.warning("Could not inspect camera formats for %s: %s", self.device, e)
            return

        modes = {}
        pixel_format = "YUYV"
        current_size = None
        for line in output.splitlines():
            fmt = re.search(r"\[\d+\]:\s+'(\w+)'", line)
            if fmt:
                pixel_format = fmt.group(1)
                current_size = None
            size_match = re.search(r"Size:\s+Discrete\s+(\d+)x(\d+)", line)
            if size_match:
                current_size = (int(size_match.group(1)), int(size_match.group(2)))
                continue

            fps_match = re.search(r"\((\d+(?:\.\d+)?)\s+fps\)", line)
            if current_size and fps_match and pixel_format in {"YUYV", "MJPG"}:
                mode = (*current_size, int(round(float(fps_match.group(1)))))
                if mode not in modes or pixel_format == 'YUYV':
                    modes[mode] = pixel_format

        if not modes:
            logger.warning("No discrete camera modes parsed; keeping default %sx%s@%s", self.width, self.height, self.fps)
            return

        preferred = [
            (1280, 720, self.fps),
            (640, 480, self.fps),
            (640, 480, 30),
            (1280, 720, 30),
            (1280, 720, 60),
            (1920, 1080, 30),
        ]
        selected = next((mode for mode in preferred if mode in modes), None)
        if selected is None:
            selected = sorted(modes, key=lambda m: (m[0] * m[1], abs(m[2] - 30)))[0]

        self.capture_format = modes[selected]
        self.width, self.height, self.fps = selected
        logger.info("Selected camera mode: %sx%s@%sfps", self.width, self.height, self.fps)

    def _capture_source(self):
        geometry = f'width={self.width},height={self.height},framerate={self.fps}/1'
        compressed = self.capture_format == 'MJPG'
        caps = 'image/jpeg,' + geometry if compressed else 'video/x-raw,format=YUY2,' + geometry
        return ['gst-launch-1.0', '-q', 'v4l2src', f'device={self.device}', '!', caps, '!',
                'queue', 'max-size-buffers=1', 'leaky=downstream', '!',
                *(['jpegdec', '!'] if compressed else [])]

    def tee_command(self):
        """Publish H.264 directly. Only the independent, rate-limited RGB tap crosses stdout."""
        branch = ['split.', '!', 'queue', 'max-size-buffers=1', 'max-size-time=0',
                  'max-size-bytes=0', 'leaky=downstream', '!']
        if self.encoder == 'jetson':
            encoder = ['nvvidconv', '!', 'video/x-raw(memory:NVMM),format=NV12', '!',
                       'nvv4l2h264enc', 'bitrate=2000000', 'insert-sps-pps=true',
                       'profile=0', f'idrinterval={self.fps}', f'iframeinterval={self.fps}']
        elif self.encoder == 'software':
            encoder = ['videoconvert', '!', 'video/x-raw,format=I420', '!',
                       'x264enc', 'speed-preset=ultrafast', 'tune=zerolatency', 'bitrate=2000',
                       'bframes=0', 'threads=2', f'key-int-max={self.fps}']
        else:
            raise ValueError(f'Unsupported VIDEO_ENCODER: {self.encoder}')
        return [
            *self._capture_source(), 'tee', 'name=split',
            *branch, *encoder, '!', 'h264parse', 'config-interval=-1', '!',
            'rtspclientsink', f'location={self.rtsp_url}', 'protocols=tcp', 'latency=0',
            *branch, 'videorate', 'drop-only=true', '!',
            f'video/x-raw,framerate={min(self.sample_fps, self.fps)}/1', '!',
            'videoconvert', '!', 'video/x-raw,format=RGB', '!',
            'fdsink', 'fd=1', 'sync=false', 'async=false',
        ]

    def _tee_reader(self):
        # GStreamer's packed RGB rows are aligned to four bytes, including odd widths.
        stride = (self.width * 3 + 3) & ~3
        size = stride * self.height
        self._configure_camera()
        logger.info("GStreamer tee: %s, %s fps stream, up to %s fps RGB", self.encoder,
                    self.fps, min(self.sample_fps, self.fps))
        with subprocess.Popen(self.tee_command(), stdout=subprocess.PIPE,
                              start_new_session=True) as process:
            self._register_process(process)
            try:
                while self.running:
                    data = process.stdout.read(size)
                    if len(data) != size:
                        break  # Never splice a partial sample onto the next frame.
                    rows = np.frombuffer(data, dtype=np.uint8).reshape(self.height, stride)
                    frame = rows[:, :self.width * 3].reshape(self.height, self.width, 3)
                    with self.state.frame_ready:
                        self.state.latest_frame = frame
                        self.state.latest_frame_at = time.time()
                        self.state.frame_ready.notify_all()
            finally:
                if process.poll() is None:
                    process.terminate()
                    try:
                        process.wait(timeout=1)
                    except subprocess.TimeoutExpired:
                        process.kill()

    def _configure_camera(self):
        # Configure Camera Exposure - COMPREHENSIVE METHOD
        # CRITICAL: Must disable ALL auto-controls to prevent FPS fluctuations
        def set_v4l2(ctrl, val):
            try:
                result = subprocess.run(['v4l2-ctl', '-d', self.device, '-c', f'{ctrl}={val}'], 
                               check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                logger.info(f"✓ Set {ctrl}={val}")
                return True
            except subprocess.CalledProcessError as e:
                # Silent fail - we'll try all variants
                return False

        def get_v4l2(ctrl):
            """Read back a control value to verify it was set"""
            try:
                result = subprocess.run(['v4l2-ctl', '-d', self.device, '-C', ctrl], 
                               check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                # Output format: "control_name: value"
                if ':' in result.stdout:
                    return result.stdout.split(':')[1].strip()
                return None
            except:
                return None

        try:
             if os.getenv("CAMERA_EXPOSURE_MODE", "manual") == "auto":
                 configured = set_v4l2('auto_exposure', 3) or set_v4l2('exposure_auto', 3)
                 logger.info("Automatic exposure configured: %s", configured)
             else:
                 logger.info("=== Configuring Camera Controls ===")

                 # 1. Disable Auto-Focus (prevents refocusing delays)
                 set_v4l2('focus_auto', 0)
                 set_v4l2('focus_absolute', 0)

                 # 2. Disable Auto White Balance
                 set_v4l2('white_balance_temperature_auto', 0)
                 set_v4l2('white_balance_automatic', 0)

                 # 3. Disable Auto Exposure - TRY ALL VARIANTS
                 # Different cameras use different control names
                 set_v4l2('exposure_auto', 1)  # 1=Manual for UVC (3=Auto)
                 set_v4l2('auto_exposure', 1)  # Alternative name
                 set_v4l2('exposure_auto_priority', 0)  # Disable priority (prevents auto-adjust)

                 # 3.5. CRITICAL: Disable Dynamic Framerate
                 # This was the missing piece! Without this, camera adjusts FPS based on exposure
                 set_v4l2('exposure_dynamic_framerate', 0)

                 # 4. Set Absolute Exposure Time
                 # Target: 33ms = 30fps
                 # Most UVC cameras use 100μs units, so 33ms = 330 units
                 # Try both common control names
                 exposure_set = False
                 for exp_val in [330, 333, 33]:  # Try multiple values
                     if set_v4l2('exposure_absolute', exp_val):
                         exposure_set = True
                         break
                     if set_v4l2('exposure_time_absolute', exp_val):
                         exposure_set = True
                         break

                 if not exposure_set:
                     logger.warning("⚠ Could not set exposure time - FPS may be unstable")

                 # 5. Set Fixed Gain (prevent auto-gain causing brightness fluctuations)
                 set_v4l2('gain', 100)
                 set_v4l2('gain_automatic', 0)

                 # 6. Verify Critical Settings
                 logger.info("=== Verifying Settings ===")
                 exp_auto = get_v4l2('exposure_auto') or get_v4l2('auto_exposure')
                 exp_time = get_v4l2('exposure_absolute') or get_v4l2('exposure_time_absolute')
                 dynamic_fps = get_v4l2('exposure_dynamic_framerate')

                 if exp_auto:
                     logger.info(f"exposure_auto: {exp_auto} (should be 1=Manual)")
                 if exp_time:
                     logger.info(f"exposure_time: {exp_time} (target: 330-333)")
                 if dynamic_fps is not None:
                     logger.info(f"dynamic_framerate: {dynamic_fps} (should be 0=Disabled)")

                 logger.info("=== Camera Configuration Complete ===")
        except FileNotFoundError:
             logger.error("v4l2-ctl not found! Install v4l-utils.")
        except Exception as e:
             logger.error(f"Exposure config failed: {e}")
        
    def _pipe_reader(self):
        """Legacy bridge for systems without rtspclientsink or with burned-in alerts."""
        frame_size = self.width * self.height * 3
        cmd = [*self._capture_source(), 'videoconvert', '!', 'video/x-raw,format=BGR', '!',
               'fdsink', 'sync=false']
        self._configure_camera()
        process = None
        try:
            env = os.environ.copy()
            if "/usr/lib/aarch64-linux-gnu/gstreamer-1.0" not in env.get("GST_PLUGIN_PATH", ""):
                 existing = env.get("GST_PLUGIN_PATH", "")
                 env["GST_PLUGIN_PATH"] = f"/usr/lib/aarch64-linux-gnu/gstreamer-1.0/:{existing}"
            
            process = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=None, bufsize=frame_size, env=env, start_new_session=True)
            self._register_process(process)
        except Exception as e:
            logger.error(f"Failed to start Capture GStreamer: {e}")
            return

        frame_count = 0
        last_log_time = time.time()
        
        while self.running:
            try:
                if process.stdout is None:
                    break
                raw_frame = process.stdout.read(frame_size)
                
                if len(raw_frame) != frame_size:
                    logger.warning("Incomplete frame read")
                    if process.poll() is not None:
                        break
                    time.sleep(0.001)
                    continue
                
                put_latest(self.raw_queue, (time.time(), raw_frame))
                # Stats for Reader
                frame_count += 1
                now = time.time()
                if now - last_log_time > 5.0:
                     fps = frame_count / (now - last_log_time)
                     logger.debug(f"[READER] FPS: {fps:.2f} | Raw Q: {self.raw_queue.qsize()}")
                     frame_count = 0
                     last_log_time = now
                        
            except Exception as e:
                logger.error(f"Error in pipe reader: {e}")
                break
        
        if process:
            process.terminate()
            try:
                process.wait(timeout=1.0)
            except:
                process.kill()

    def _frame_processor(self):
        """Decodes raw bytes and applies processing."""
        width, height = self.width, self.height
        frame_count = 0
        last_log_time = time.time()
        
        while self.running:
            try:
                # Add timeout to loop so we can check self.running
                ts, raw_frame = self.raw_queue.get(timeout=1.0)
                
                # Measure latency (Reader -> Processor start)
                latency_ms = (time.time() - ts) * 1000
                
                # Decode
                frame = np.frombuffer(raw_frame, dtype=np.uint8).reshape((height, width, 3))
                
                # --- Stats ---
                frame_count += 1
                now = time.time()
                if now - last_log_time > 5.0:
                    fps = frame_count / (now - last_log_time)
                    q_raw = self.raw_queue.qsize()
                    q_rtsp = self.stream_queue.qsize() if self.stream_queue else 0
                    logger.debug(f"[PROCESSOR] FPS: {fps:.2f} | Latency: {latency_ms:.1f}ms | Raw Q: {q_raw} | RTSP Q: {q_rtsp}")
                    frame_count = 0
                    last_log_time = now
                
                # Keep AI and event images free of UI labels and alarm overlays.
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                rgb.flags.writeable = False
                with self.state.lock:
                    self.state.latest_frame = rgb
                    self.state.latest_frame_at = ts

                if self.state.risk_binary or self.state.sound_risk:
                    frame = frame.copy()
                    self._apply_overlays(frame)
                put_latest(self.stream_queue, frame)

            except queue.Empty:
                continue
            except Exception as e:
                logger.error(f"Error in processor: {e}")

    def _rtsp_writer(self):
        """Separate thread to handle GStreamer encoding -> FFmpeg RTSP push."""
        # Hybrid Pipeline: 
        # 1. GStreamer: Raw BGR -> NVENC (Hardware) -> H.264 ByteStream -> STDOUT
        # 2. FFmpeg: STDIN (H.264) -> RTSP (TCP)
        
        rtsp_url = self.rtsp_url
        
        gst_section = (
            "gst-launch-1.0 fdsrc ! "
            f"videoparse width={self.width} height={self.height} format=bgr framerate={self.fps}/1 ! "
            "videoconvert ! nvvidconv ! "
            "nvv4l2h264enc bitrate=2000000 preset-level=1 "
            "profile=0 idrinterval=15 insert-sps-pps=true insert-vui=true ! "
            "h264parse ! video/x-h264,stream-format=byte-stream ! "
            "fdsink"
        )
        
        ffmpeg_section = (
            f"ffmpeg -f h264 -i - "
            f"-c copy -flags low_delay -fflags nobuffer "
            f"-f rtsp -rtsp_transport tcp {shlex.quote(rtsp_url)}"
        )
        
        full_cmd = f"{gst_section} | {ffmpeg_section}"
        if self.encoder == "software":
            ffmpeg = os.getenv("FFMPEG_BIN") or shutil.which("ffmpeg")
            if not ffmpeg:
                import imageio_ffmpeg
                ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
            args = [ffmpeg, "-hide_banner", "-loglevel", "warning", "-f", "rawvideo",
                    "-pixel_format", "bgr24", "-video_size", f"{self.width}x{self.height}",
                    "-framerate", str(self.fps), "-i", "pipe:0", "-an", "-c:v", "libx264",
                    "-preset", "ultrafast", "-tune", "zerolatency", "-pix_fmt", "yuv420p",
                    "-g", str(self.fps), "-bf", "0", "-b:v", "2M",
                    "-f", "rtsp", "-rtsp_transport", "tcp", rtsp_url]
            full_cmd = shlex.join(args)
        elif self.encoder != "jetson":
            raise ValueError(f"Unsupported VIDEO_ENCODER: {self.encoder}")
        
        logger.info("Starting RTSP output encoder: %s",self.encoder)
        
        process = None
        try:
            # Must ensure GST_PLUGIN_PATH is passed
            env = os.environ.copy()
            if "/usr/lib/aarch64-linux-gnu/gstreamer-1.0" not in env.get("GST_PLUGIN_PATH", ""):
                existing = env.get("GST_PLUGIN_PATH", "")
                env["GST_PLUGIN_PATH"] = f"/usr/lib/aarch64-linux-gnu/gstreamer-1.0/:{existing}"

            # Use shell=True for pipe support
            # Inherit stderr to avoid buffer filling deadlock and see errors in console
            software = self.encoder == "software"
            process = subprocess.Popen(args if software else full_cmd, shell=not software, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=None, env=env, start_new_session=True)
            self._register_process(process)
        except Exception as e:
            logger.error(f"Failed to start Hybrid Pipeline: {e}")
            return

        while self.running:
            try:
                # Wait for frame
                frame = self.stream_queue.get(timeout=0.5)
                try:
                    if process.poll() is not None:
                         logger.warning("RTSP Writer process exited unexpectedly")
                         break
                    if process.stdin is None:
                        break
                    process.stdin.write(memoryview(frame).cast("B"))
                    process.stdin.flush()
                except BrokenPipeError:
                    logger.warning("GStreamer pipe broken")
                    break
            except queue.Empty:
                continue
            except Exception as e:
                logger.error(f"Error in stream writer: {e}")
                break
                
        if process:
            process.terminate()
            try:
                process.wait(timeout=1.0)
            except subprocess.TimeoutExpired:
                 process.kill()

    def _apply_overlays(self, img):
        sound_risk = getattr(self.state, "sound_risk", False)
        local_selected = getattr(self.state, "selected_source_id", "agx-local") == getattr(self.state, "local_source_id", "agx-local")
        if local_selected and (self.state.risk_binary or sound_risk):
            now = time.time()
            opacity = (math.sin(now * 5) + 1) / 2 * 0.5 + 0.2
            overlay = np.full_like(img, (0, 0, 255))
            cv2.addWeighted(overlay, opacity, img, 1 - opacity, 0, img)
            cv2.rectangle(img, (0, 0), (img.shape[1], img.shape[0]), (0, 0, 255), 20)
            cv2.putText(img, "RISK DETECTED", (50, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.5, (0, 0, 255), 3)
            
# Helper to scan devices
import functools

@functools.lru_cache(maxsize=1)
def get_video_devices():
    import glob
    grouped_devices = []
    try:
        output = subprocess.check_output(
            ["v4l2-ctl", "--list-devices"],
            stderr=subprocess.STDOUT,
            text=True,
            timeout=2,
        )
        current_group = []
        for line in output.splitlines():
            stripped = line.strip()
            if not stripped:
                if current_group:
                    grouped_devices.append(current_group)
                    current_group = []
                continue
            if stripped.startswith("/dev/video"):
                current_group.append(stripped)
        if current_group:
            grouped_devices.append(current_group)
    except Exception:
        grouped_devices = []

    candidates = []
    if grouped_devices:
        candidates = [dev for group in grouped_devices for dev in group]
    else:
        candidates = sorted(glob.glob("/dev/video*"))

    usable = []
    seen_groups = set()
    for dev in candidates:
        try:
            output = subprocess.check_output(
                ["v4l2-ctl", "-d", dev, "--list-formats-ext"],
                stderr=subprocess.STDOUT,
                text=True,
                timeout=2,
            )
            if "Video Capture" in output and "Size: Discrete" in output:
                group_key = next((idx for idx, group in enumerate(grouped_devices) if dev in group), dev)
                if group_key not in seen_groups:
                    usable.append(dev)
                    seen_groups.add(group_key)
        except Exception:
            continue
    return usable if usable else ["/dev/video0"]

def get_audio_devices():
    """Only present inputs that the volume detector can actually open."""
    try:
        from services.sound_detection import sd
        if sd is None:
            return []
        devices = [item['name'] for item in sd.query_devices() if item['max_input_channels'] > 0]
        return ['default', *dict.fromkeys(devices)] if devices else []
    except Exception:
        logger.warning("Could not enumerate microphone inputs")
        return []
