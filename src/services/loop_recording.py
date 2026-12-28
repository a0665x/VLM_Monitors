"""Record the existing local RTSP bitstream in seekable, closed segments.

Each account and camera pair has an independent recording lifetime. No decoded video queue,
microphone or extra camera device is involved in this path.
"""
import csv
import logging
from pathlib import Path
import re
import signal
import subprocess
import tempfile
import threading

from services.client_network import live_paths

logger = logging.getLogger(__name__)
# Keep the unplayable tail short. The segment muxer still cuts on keyframes
# and copies the existing RTSP video without decoding or recording audio.
SEGMENT_SECONDS = 4


def output_format(tracks):
    formats = {str(track).upper() for track in tracks}
    if formats.intersection({'VP8', 'VP9', 'AV1'}):
        return 'webm'
    return 'mp4'


def segment_command(path, folder, extension):
    if not re.fullmatch(r'[a-z0-9_][a-z0-9_-]{0,99}', path):
        raise ValueError('Invalid recording source')
    return [
        'ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error',
        '-rtsp_transport', 'tcp', '-timeout', '5000000', '-analyzeduration', '1000000',
        '-probesize', '512000', '-i', 'rtsp://127.0.0.1:8554/' + path,
        '-map', '0:v:0', '-an', '-c:v', 'copy', '-f', 'segment',
        '-segment_time', str(SEGMENT_SECONDS), '-reset_timestamps', '1',
        '-segment_list_type', 'csv', '-segment_list', 'pipe:1',
        *(['-segment_format_options', 'movflags=+faststart:use_editlist=0'] if extension=='mp4' else []),
        str(folder / ('%08d.' + extension)),
    ]


class Recorder(threading.Thread):
    def __init__(self, archive, uid, source, path):
        super().__init__(daemon=True, name='archive-segments')
        self.archive, self.uid, self.source, self.path = archive, uid, source, path
        self.done = threading.Event()
        self.proc = None
        self.error = ''

    def stop(self):
        if self.done.is_set():
            return
        self.done.set()
        process = self.proc
        if process is not None and process.poll() is None:
            # FFmpeg writes the index and reports the final, short segment on SIGINT.
            process.send_signal(signal.SIGINT)

    def _capture(self, folder, extension):
        command = segment_command(self.path, folder, extension)
        with subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                              text=True, start_new_session=True) as process:
            self.proc = process
            anchor = None
            try:
                if self.done.is_set():
                    process.send_signal(signal.SIGINT)
                for row in csv.reader(process.stdout):
                    name, begin, finish = row
                    begin, finish = float(begin), float(finish)
                    if finish <= begin:
                        continue
                    path = folder / Path(name).name
                    if anchor is None:
                        # RTSP timestamps are relative. Anchor the first closed file to
                        # wall time, then use media time to avoid jitter at boundaries.
                        anchor = path.stat().st_mtime - finish
                        # The CSV starts at zero even if the first keyframe arrived
                        # late. Use its playable duration for this one boundary.
                        duration = subprocess.check_output([
                            'ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                            '-of', 'default=noprint_wrappers=1:nokey=1', str(path)
                        ], text=True, timeout=4).strip()
                        if duration and duration != 'N/A':
                            begin = max(begin, finish - float(duration))
                    self.archive.commit_clip(self.uid, self.source, anchor+begin, anchor+finish, path)
                    self.error = ''
            finally:
                if process.poll() is None:
                    try:
                        process.wait(timeout=1)
                    except subprocess.TimeoutExpired:
                        process.kill()
                self.proc = None

    def run(self):
        owner = self.archive.root / self.uid
        owner.mkdir(mode=0o700, parents=True, exist_ok=True)
        while not self.done.is_set():
            try:
                stream = live_paths().get(self.path)
                if not stream:
                    self.error = 'Waiting for camera'
                else:
                    with self.archive.lock:
                        self.archive.reserve(self.uid, 0)
                    with tempfile.TemporaryDirectory(prefix='.recording-', dir=owner) as root:
                        self._capture(Path(root), output_format(stream.get('tracks', [])))
                    if not self.done.is_set():
                        self.error = 'Video interrupted. Retrying…'
            except Exception as exc:
                self.error = 'Video interrupted. Retrying…'
                logger.warning('Loop recording interrupted (%s)', type(exc).__name__)
            self.done.wait(3)


class Recorders:
    """Keep one segment writer per account and camera, including during shutdown."""
    def __init__(self, archive):
        self.archive = archive
        self.current = {}

    def sync(self, configs):
        desired = {(c['user_id'], c['source_id']) for c in configs if c['mode']=='loop'}
        for key, recorder in list(self.current.items()):
            if key not in desired or recorder.done.is_set():
                recorder.stop()
                # The worker may need the archive lock to commit the last clip.
                continue
            if not recorder.is_alive():
                recorder.stop()
                continue
            process = recorder.proc
            if process and process.poll() is None:
                try:
                    with self.archive.lock:
                        self.archive.reserve(key[0], 0)
                except (OSError, RuntimeError):
                    recorder.error = 'Host disk space is low. Recording paused.'
                    recorder.stop()
        for key, recorder in list(self.current.items()):
            if recorder.done.is_set() and not recorder.is_alive():
                self.current.pop(key)
        for uid, source in desired:
            if (uid, source) not in self.current:
                path = 'camera' if source == 'agx-local' else source
                recorder = Recorder(self.archive, uid, source, path)
                self.current[uid, source] = recorder
                recorder.start()

    def close(self):
        workers = list(self.current.values())
        for worker in workers:
            worker.stop()
        for worker in workers:
            worker.join(timeout=2)
            if worker.is_alive() and worker.proc is not None:
                worker.proc.kill()
