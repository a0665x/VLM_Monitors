"""Run in an isolated Docker network with the monitor image and PYTHONPATH=/app/src."""
import os
import time

from services.archive_capture import ArchiveCapture
from services.client_network import invalidate_paths, live_paths
from services.media_runtime import start_media
from services.mobile import camera_snapshot
from services.usb_cameras import Device, UsbCameras
from shared.camera import CameraThread
from shared.state import AppState


class Synthetic(CameraThread):
    def _configure_camera(self):
        pass

    def _capture_source(self):
        return ['gst-launch-1.0', '-q', 'videotestsrc', 'is-live=true', 'pattern=' + self.device,
                '!', 'video/x-raw,format=YUY2,width=320,height=240,framerate=15/1', '!']


def wait_for(check):
    deadline = time.monotonic() + 12
    while time.monotonic() < deadline:
        invalidate_paths()
        if check():
            return
        time.sleep(.2)
    raise AssertionError(f'Timed out with live paths {list(live_paths())}')


def main():
    os.environ.update(CAMERA_PIPELINE='tee', VIDEO_ENCODER='software', CAMERA_WIDTH='320',
                      CAMERA_HEIGHT='240', CAMERA_FPS='15', CAMERA_SAMPLE_FPS='6')
    state = AppState()
    relay = start_media()
    cameras = UsbCameras(state, lambda _: invalidate_paths(), Synthetic)
    left = Device('/dev/video0', 'red', 'left', 1, 'Left')
    right = Device('/dev/video2', 'green', 'right', 1, 'Right')
    phone = Synthetic(AppState(), device='blue', rtsp_url='rtsp://127.0.0.1:8554/phone')
    capture = ArchiveCapture(state)
    primary, extra = state.local_source_id, 'host-usb-right'
    try:
        cameras.reconcile([])
        assert not live_paths()
        cameras.reconcile([left])
        wait_for(lambda: set(live_paths()) == {'camera'})
        cameras.reconcile([left, right])
        wait_for(lambda: set(live_paths()) == {'camera', extra})
        # Publish on the same downstream path as a phone, without a physical WHIP sender.
        state.sources['phone'] = dict(id='phone', status='online', label='Phone')
        phone.start()
        wait_for(lambda: set(live_paths()) == {'camera', extra, 'phone'})
        cameras.reconcile([left, right])
        snapshot = camera_snapshot(state)
        assert {s['id'] for s in snapshot['sources'] if s['ready']} == {primary, extra, 'phone'}
        wait_for(lambda: all(capture(s) is not None for s in (primary, extra, 'phone')))
        for channel, source in enumerate((primary, extra, 'phone')):
            assert capture(source).mean(axis=(0, 1)).argmax() == channel
        before = state.latest_frame_at
        cameras.reconcile([left])
        wait_for(lambda: set(live_paths()) == {'camera', 'phone'} and state.latest_frame_at > before)
        assert capture(extra) is None
        cameras.reconcile([left, Device('/dev/video4', 'green', 'right', 2, 'Right')])
        wait_for(lambda: extra in live_paths() and capture(extra) is not None)
        assert capture(extra).mean(axis=(0, 1)).argmax() == 1
        cameras.reconcile([])
        wait_for(lambda: set(live_paths()) == {'phone'} and capture('phone') is not None)
        print('PASS isolated H.264 streams, RGB samples, USB reconnect, phone continuity')
    finally:
        state.sources.pop('phone', None)
        cameras.reconcile([])
        phone.stop()
        relay.stop()


if __name__ == '__main__':
    main()
