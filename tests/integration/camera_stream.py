"""Compare USB pipelines with a synthetic 720p source in an isolated Docker network."""
from pathlib import Path
import os
import subprocess
import sys
import time

import cv2
import psutil

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'src'))
from shared.state import AppState
from shared.camera import CameraThread


class TestCamera(CameraThread):
    def _capture_source(self):
        return ['gst-launch-1.0', '-q', 'videotestsrc', 'is-live=true', 'pattern=ball', '!',
                'video/x-raw,format=YUY2,width=1280,height=720,framerate=30/1', '!']

    def _configure_camera(self):
        pass


def start_media():
    return subprocess.Popen(['mediamtx', 'config/mediamtx.local.yml'], stdout=subprocess.DEVNULL)


def receive(camera):
    start = time.monotonic()
    while time.monotonic() - start < 12:
        cap = cv2.VideoCapture(camera.rtsp_url, cv2.CAP_FFMPEG,
                               [cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, 3000, cv2.CAP_PROP_READ_TIMEOUT_MSEC, 3000])
        if cap.isOpened():
            break
        cap.release()
        time.sleep(.3)
    assert cap.isOpened(), 'No RTSP stream'
    samples = set()
    try:
        for _ in range(12):
            assert cap.read()[0]
        start = time.monotonic()
        for _ in range(90):
            ok, frame = cap.read()
            assert ok and frame.shape == (720, 1280, 3)
            samples.add(camera.state.latest_frame_at)
        fps = 90 / (time.monotonic() - start)
    finally:
        cap.release()
    latest = camera.state.latest_frame
    assert latest.shape == (720, 1280, 3) and not latest.flags.writeable
    assert time.time() - camera.state.latest_frame_at < 1
    assert fps > 24
    if camera.pipeline == 'tee':
        assert 10 < len(samples) < 26
    print(camera.pipeline, 'fps', round(fps, 1), 'RGB samples', len(samples), flush=True)


def main(mode):
    if mode not in ('legacy', 'tee'):
        raise ValueError('Select legacy or tee')
    os.environ.update(CAMERA_PIPELINE=mode, VIDEO_ENCODER='software', CAMERA_WIDTH='1280',
                      CAMERA_HEIGHT='720', CAMERA_FPS='30', CAMERA_SAMPLE_FPS='6',
                      RTSP_URL='rtsp://127.0.0.1:8554/camera')
    camera = TestCamera(AppState())
    media = start_media()
    try:
        time.sleep(1)
        assert media.poll() is None, 'Use an isolated network and free MediaMTX ports'
        camera.start()
        time.sleep(3)
        parent = psutil.Process()
        processes = [parent] + parent.children(recursive=True)
        for process in processes:
            process.cpu_percent()
        time.sleep(3)
        usage = [(p.name(), p.memory_info().rss // 1024, p.cpu_percent()) for p in processes if p.is_running()]
        print(mode, 'RSS KiB and CPU %', usage, 'sum MiB', round(sum(row[1] for row in usage) / 1024, 1))
        receive(camera)
        if mode == 'tee':
            media.terminate()
            media.wait(timeout=4)
            time.sleep(1)
            media = start_media()
            time.sleep(3)
            receive(camera)
    finally:
        camera.stop()
        if camera.ident is not None:
            camera.join(timeout=3)
        media.terminate()
        media.wait(timeout=4)
        assert not camera.is_alive()


if __name__ == '__main__':
    main(sys.argv[1])
