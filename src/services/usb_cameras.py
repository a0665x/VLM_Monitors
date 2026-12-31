"""Discover capture nodes and run one independent publisher per physical camera."""
from dataclasses import dataclass
from functools import lru_cache
import hashlib
import logging
import os
from pathlib import Path
import re
import stat
import subprocess
import threading

from shared.camera import CameraThread
from shared.frames import fresh

log = logging.getLogger(__name__)
PREFIX = 'host-usb-'


@dataclass(frozen=True)
class Device:
    path: str             # Public Linux device name
    node: str             # Actual node inside the container or on the host
    key: str              # Physical port, independent of /dev/videoN
    generation: int       # Changes even for a rapid unplug/replug at the same path
    name: str


@lru_cache(maxsize=128)
def _capture_node(node, generation):
    # Probe only when the device changes. Failed opens aren't cached.
    result = subprocess.check_output(['v4l2-ctl', '-d', node, '--list-formats-ext'],
                                     text=True, stderr=subprocess.STDOUT, timeout=2)
    return 'Video Capture' in result and ("'YUYV'" in result or "'MJPG'" in result)


def _identify(node, sys_root):
    info = node.lstat()
    if not stat.S_ISCHR(info.st_mode) or os.major(info.st_rdev) != 81:
        return None
    entry = sys_root / node.name
    device = (entry / 'device').resolve(strict=True)
    # USB video interfaces and metadata nodes can share one physical port.
    physical = next((p for p in device.parents if (p / 'idVendor').is_file()), device)
    name = (entry / 'name').read_text(errors='replace').strip()[:48] or 'USB'
    key = hashlib.sha256(str(physical).encode()).hexdigest()[:12]
    return Device('/dev/' + node.name, str(node), key, info.st_ino, name)


def discover():
    root = Path(os.getenv('CAMERA_DEV_ROOT', '/dev'))
    preferred = os.getenv('VIDEO_DEVICE', '/dev/video0')
    nodes = [p for p in root.glob('video*') if re.fullmatch(r'video[0-9]+', p.name)]
    nodes.sort(key=lambda p: ('/dev/' + p.name != preferred, int(p.name[5:])))
    cameras = {}
    for path in nodes:
        try:
            dev = _identify(path, Path('/sys/class/video4linux'))
            if dev and dev.key not in cameras and _capture_node(dev.node, dev.generation):
                cameras[dev.key] = dev
        except (OSError, subprocess.SubprocessError) as exc:
            log.debug('Camera probe unavailable for %s: %s', path, exc)
    return list(cameras.values())


class UsbCameras(threading.Thread):
    """Never repurpose a live or temporarily unplugged slot for another camera."""
    def __init__(self, state, notify, factory=CameraThread, primary_file=None):
        super().__init__(daemon=True, name='usb-discovery')
        self.state = state
        self.notify = notify
        self.factory = factory
        self.primary_file = primary_file
        self.preferred = os.getenv('VIDEO_DEVICE', '/dev/video0')
        self.primary = None
        # A restart while the primary is away must not move its recording
        # configuration to another occupied port.
        if primary_file:
            try:
                preferred, key = primary_file.read_text().strip().split()
                if preferred == self.preferred and re.fullmatch(r'[0-9a-f]{12}', key):
                    self.primary = key
            except FileNotFoundError:
                pass
            except (OSError, ValueError):
                log.warning('Could not restore the primary USB port')
        self.workers = {}
        self.closing = threading.Event()

    def run(self):
        try:
            while not self.closing.is_set():
                try:
                    self.reconcile(discover())
                except Exception:
                    log.exception('USB discovery failed. Retrying.')
                self.closing.wait(2)
        finally:
            for _, worker in list(self.workers.values()):
                worker.stop()

    def stop(self):
        self.closing.set()
        if self.is_alive():
            self.join(timeout=4)

    def devices(self):
        with self.state.source_lock:
            return {dev.path: sid for sid, (dev, _) in self.workers.items()}

    def _attach(self, source, dev):
        state = self.state
        main = source == state.local_source_id
        path = 'camera' if main else source
        worker = self.factory(state, device=dev.node, source_id=source,
                              rtsp_url=None if main else 'rtsp://127.0.0.1:8554/' + path)
        label = '本機相機' if main else f'USB · {dev.name} · {dev.key[:4]}'
        state.sources[source] = dict(id=source, label=label, kind='local', path=path,
                                     is_local=True, status='offline', last_seen=0)
        self.workers[source] = (dev, worker)
        if main:
            state.camera_thread = worker
        worker.start()
        log.info('USB camera %s attached as %s', dev.path, source)

    def _detach(self, source):
        state = self.state
        dev, worker = self.workers.pop(source)
        worker.stop()
        worker.join(timeout=1)
        with state.frame_ready:
            state.usb_frames.pop(source, None)
            state.cloud_sources.pop(source, None)
            state.source_results.pop(source, None)
            if source == state.local_source_id:
                state.camera_thread = state.latest_frame = None
                state.latest_frame_at = 0
                # Replace the identity so a late inference cannot reuse the slot.
                state.sources[source] = dict(state.sources[source], status='offline', last_seen=0)
            else:
                state.sources.pop(source, None)
            if state.selected_source_id == source:
                state.selected_frame = None
                state.selected_frame_at = 0
            state.frame_ready.notify_all()
        log.info('USB camera %s detached from %s', dev.path, source)

    def reconcile(self, devices):
        state = self.state
        if devices and self.primary is None:
            self.primary = devices[0].key
            if self.primary_file:
                try:
                    tmp = self.primary_file.with_suffix('.tmp')
                    tmp.write_text(f'{self.preferred} {self.primary}\n')
                    tmp.replace(self.primary_file)
                except OSError:
                    log.warning('Could not save the primary USB port')
        wanted = {state.local_source_id if d.key == self.primary else PREFIX + d.key: d
                  for d in devices}
        with state.source_lock:
            removed = {sid for sid, (d, worker) in self.workers.items()
                       if d != wanted.get(sid) or not worker.is_alive()}
            for sid in removed:
                self._detach(sid)
            changed = bool(removed)
            for sid, dev in wanted.items():
                if sid not in self.workers:
                    self._attach(sid, dev)
                    changed = True
                if sid == state.local_source_id:
                    continue  # Primary status also supports legacy non-USB frame producers.
                stamp = state.usb_frames.get(sid, (None, 0))[1]
                meta = state.sources[sid]
                status = 'online' if fresh(stamp) else 'offline'
                if meta['status'] != status:
                    changed = True
                    if status == 'offline':
                        state.cloud_sources.pop(sid, None)
                        state.source_results.pop(sid, None)
                meta.update(status=status, last_seen=stamp)
            if changed:
                self.notify(removed)
