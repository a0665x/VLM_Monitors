"""Bounded frame hand-off. Producers replace frames, consumers never modify them."""
import logging
import queue
import threading
import time

import cv2

logger = logging.getLogger(__name__)
MAX_AGE_SECONDS = 3


def put_latest(channel, frame):
    """A single producer must not wait for the encoder or keep a stale backlog."""
    while True:
        try:
            channel.put_nowait(frame)
            return
        except queue.Full:
            try:
                channel.get_nowait()
            except queue.Empty:
                continue  # A reader drained the queue between the two operations.


def fresh(stamp):
    return bool(stamp) and 0 <= time.time() - stamp < MAX_AGE_SECONDS


def selected_snapshot(state, previous=None):
    """Take one coherent reference under lock. Decode and resize outside it."""
    with state.lock:
        source = state.selected_source_id
        local = source == state.local_source_id
        frame = state.latest_frame if local else state.selected_frame
        stamp = state.latest_frame_at if local else state.selected_frame_at
        token = (source, state.analysis_epoch, stamp)
        if token == previous or not fresh(stamp):
            return None, token
        return frame, token


def remote_frames(url, active):
    """Decode RTSP until released. Give slow phone publishers time for a keyframe."""
    while active():
        capture = None
        try:
            capture = cv2.VideoCapture(url, cv2.CAP_FFMPEG, [
                cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, 5000,
                cv2.CAP_PROP_READ_TIMEOUT_MSEC, 3000])
            while active() and capture.isOpened():
                ok, bgr = capture.read()
                if not ok or bgr is None:
                    break
                if active():
                    frame = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                    frame.flags.writeable = False
                    yield frame
        except cv2.error:
            logger.warning("Remote camera unavailable, retrying")
        finally:
            if capture is not None:
                capture.release()
        if active():
            time.sleep(.5)


class SelectedSourceFrameThread(threading.Thread):
    """The selected remote camera has one reader shared by AI and recording."""

    def __init__(self, state, source_id, rtsp_url):
        super().__init__(daemon=True)
        self.state = state
        self.source_id = source_id
        self.rtsp_url = rtsp_url
        self.running = True

    def stop(self):
        self.running = False

    def active(self):
        return self.running and self.state.selected_source_id == self.source_id

    def run(self):
        for frame in remote_frames(self.rtsp_url, self.active):
            with self.state.lock:
                if self.active():
                    self.state.selected_frame = frame
                    self.state.selected_frame_at = time.time()
                    self.state.frame_ready.notify_all()


def await_remote_snapshot(state, expected, timeout=7.0):
    """Wait for the first decodable keyframe or a camera change, without polling."""
    source, epoch, _ = expected
    with state.frame_ready:
        state.frame_ready.wait_for(
            lambda: source != state.selected_source_id or epoch != state.analysis_epoch
            or (state.selected_frame is not None and fresh(state.selected_frame_at)),
            timeout=timeout)
        if source != state.selected_source_id or epoch != state.analysis_epoch or not fresh(state.selected_frame_at):
            return None, expected
        return state.selected_frame, (source, epoch, state.selected_frame_at)
