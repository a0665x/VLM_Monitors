"""Share latest RGB frames across viewing, AI and recording."""
import threading
import time

from shared.frames import fresh, remote_frames
from services.camera_modes import BROWSER, mode_for


class ArchiveCapture:
    def __init__(self, state):
        self.state = state
        self.remote = {}
        self.lock = threading.Lock()

    def __call__(self, source):
        return self.snapshot(source)[0]

    def snapshot(self, source):
        """Share one latest frame and its capture time with recording and AI."""
        with self.state.lock:
            if source == self.state.local_source_id:
                return (self.state.latest_frame, self.state.latest_frame_at) if fresh(self.state.latest_frame_at) else (None, 0)
            if self.state.sources.get(source, {}).get('is_local'):
                sample = self.state.usb_frames.get(source)
                return sample if sample and fresh(sample[1]) else (None, 0)
            if source == self.state.selected_source_id:
                return (self.state.selected_frame, self.state.selected_frame_at) if fresh(self.state.selected_frame_at) else (None, 0)
        identity = self.state.sources.get(source)
        if identity is None:
            return None, 0
        with self.lock:
            tap = self.remote.get(source)
            if tap is None or tap['identity'] is not identity:
                tap = {'frame': None, 'time': 0, 'requested': time.monotonic(), 'identity': identity}
                self.remote[source] = tap
                threading.Thread(target=self.run, args=(source, tap), daemon=True).start()
            tap['requested'] = time.monotonic()
            return (tap['frame'], tap['time']) if fresh(tap['time']) else (None, 0)

    def run(self, source, tap):
        def needed():
            meta = self.state.sources.get(source)
            if meta is not tap['identity'] or source == self.state.selected_source_id:
                return False
            # Slow rounds or a configured post-analysis wait must not discard
            # the phone decoder before its next snapshot.
            mode = mode_for(self.state, source)
            monitored = (self.state.auto_analyze and mode not in BROWSER and meta.get('status') == 'online'
                         and (mode != 'jev'
                              or self.state.cloud_sources.get(source) is meta))
            return monitored or time.monotonic() - tap['requested'] < 5

        try:
            for frame in remote_frames('rtsp://127.0.0.1:8554/' + source, needed):
                with self.lock:
                    tap.update(frame=frame, time=time.time())
        finally:
            with self.lock:
                if self.remote.get(source) is tap:
                    del self.remote[source]
