"""Own the local MediaMTX process. Never adopt an unrelated computer's relay."""
import atexit
import logging
import os
import subprocess
import threading
import time

from services.client_network import hls_port, invalidate_paths, live_paths, prepare_media_config

logger = logging.getLogger(__name__)


class MediaRuntime:
    """One relay per worker. Only the child we launched may be restarted or stopped."""

    def __init__(self, executable, config):
        self.executable = executable
        self.config = config
        self.process = None
        self.closed = False
        self.lock = threading.Lock()
        self.started = self.next_attempt = 0
        self.delay = 1

    def maintain(self):
        with self.lock:
            if self.closed:
                return
            now = time.monotonic()
            if self.process is not None:
                if self.process.poll() is None:
                    return
                logger.warning('MediaMTX exited with code %s. Reconnecting.', self.process.returncode)
                self.process = None
                invalidate_paths()
                if now - self.started > 30:
                    self.delay = 1
                    self.next_attempt = now
            if now < self.next_attempt:
                return
            self.started = now
            self.next_attempt = now + self.delay
            self.delay = min(30, self.delay * 2)
            # The relay does not need the app's cloud credentials or a host proxy.
            env = {k: v for k, v in os.environ.items() if k in {'PATH','HOME','LANG','TZ'}}
            if 'MONITOR_HLS_PORT' in os.environ:
                env['MTX_HLSADDRESS'] = f'127.0.0.1:{hls_port()}'
            # A private route may have been enabled since the previous launch.
            command = [self.executable, prepare_media_config(self.config)]
            self.process = subprocess.Popen(command, env={**env, 'MTX_MOQ':'no'})
            invalidate_paths()

    def wait_ready(self, timeout=8):
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline and self.process.poll() is None:
            try:
                invalidate_paths()
                live_paths()
                if self.process.poll() is None:
                    return
            except OSError:
                time.sleep(.1)
        raise RuntimeError('MediaMTX could not start. Check the private ports and media configuration.')

    def stop(self):
        with self.lock:
            self.closed = True
            if self.process is None or self.process.poll() is not None:
                return
            self.process.terminate()
            try:
                self.process.wait(timeout=2)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=1)


def start_media():
    binary = os.getenv('MEDIAMTX_BIN', './temp/mediamtx')
    profile = os.getenv('MEDIAMTX_CONFIG', 'config/mediamtx.local.yml')
    if not os.access(binary, os.X_OK):
        raise RuntimeError('MediaMTX not installed. Run ./run.sh docker-setup or ./run.sh setup.')
    runtime = MediaRuntime(binary, profile)
    runtime.maintain()
    try:
        runtime.wait_ready()
    except Exception:
        runtime.stop()
        raise
    atexit.register(runtime.stop)
    return runtime
