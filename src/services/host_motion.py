"""Optional per-recording motion detection for unattended agents."""
import logging
import secrets
import threading
import time
from collections import deque

import cv2
import numpy as np

from services.camera_modes import mode_for

# Same thresholds, reference windows and confirmation as static/js/scene-worker.js.
LEVELS = {'very_low': (55, .045), 'low': (45, .03), 'medium': (36, .018),
          'high': (27, .009), 'very_high': (19, .004)}


class Detector:
    def __init__(self, sensitivity):
        self.contrast, self.share = LEVELS[sensitivity]
        self.history = deque(maxlen=12)
        self.previous = self.pending = self.start = self.last_hit = None

    def score(self, frame, references):
        matched = np.zeros(frame.shape[:2], dtype=bool)
        total = 0
        for (_, other), weight in references:
            delta = cv2.absdiff(frame, other).sum(axis=2)
            hit = delta >= 3 * self.contrast
            total += weight * np.count_nonzero(hit & ~matched) + .12 * np.count_nonzero(hit & matched)
            matched |= hit
        return total/max(6, matched.size*self.share)

    def update(self, rgb, stamp):
        frame = cv2.resize(rgb, (160, 90), interpolation=cv2.INTER_AREA)
        prior = self.previous
        self.previous = (stamp, frame)
        if not prior or not 0 < stamp-prior[0] <= 1.25:
            self.history.clear()
            self.history.append(self.previous)
            self.pending = self.start = None
            return None
        refs = [(prior, 1)]
        for delay, weight in ((1, .85), (2, .7)):
            sample = min(self.history, key=lambda r: abs(r[0]-(stamp-delay)))
            if all(r[0] != sample[0] for r, _ in refs):
                refs.append((sample, weight))
        score = self.score(frame, refs)
        if self.start is not None:
            if score >= .6:
                self.last_hit = stamp
            elif stamp-self.last_hit >= .75:
                self.start = None
        elif score < 1:
            self.pending = None
        elif self.pending is None:
            self.pending = (stamp, prior)
        else:
            since, anchor = self.pending
            anchors = refs[1:]
            if all(r[0] != anchor[0] for r, _ in anchors):
                anchors.append((anchor, 1))
            if self.score(frame, anchors) >= .6:
                self.start, self.last_hit = since, stamp
            elif self.history[-1] is prior:
                self.history.pop()
            self.pending = None
        if stamp-self.history[-1][0] >= .2-1e-6:
            self.history.append(self.previous)
        while len(self.history) > 1 and self.history[1][0] < stamp-2:
            self.history.popleft()
        return self.start


class MotionWatch(threading.Thread):
    """Share the archive decoder. A changed writer or reconnected camera invalidates this watch."""
    def __init__(self, archive, state, key, sensitivity):
        super().__init__(daemon=True, name='motion-watch')
        self.archive, self.state, self.key = archive, state, key
        self.camera = state.sources[key[1]]
        self.sensitivity = sensitivity
        self.detector = Detector(sensitivity)
        self.status = dict(sensitivity=sensitivity, state='waiting', last_frame=None)
        self.event = None
        self.saved = 0

    def current(self):
        source = self.key[1]
        return (self.archive.running and self.archive.host_motion.get(self.key) is self
                and self.state.sources.get(source) is self.camera and mode_for(self.state, source) == 'cv')

    def sample(self):
        uid, source = self.key
        if not self.state.auto_analyze:
            if self.status['state'] != 'paused':
                self.status = dict(self.status, state='paused')
                self.detector = Detector(self.sensitivity)
                self.event = None
            return
        frame, stamp = self.archive.frame_provider.snapshot(source)
        if frame is None:
            self.status = dict(self.status, state='waiting')
            return
        if stamp == self.status['last_frame']:
            return
        start = self.detector.update(frame, stamp)
        with self.archive.lock:
            if not self.current() or not self.state.auto_analyze:
                return
            if self.event and stamp-self.event['start'] >= 86399:
                self.event = self.detector.start = None
                start = None
            if self.event and start != self.event['start']:
                self.archive.save_motion(uid, self.event)
                self.event = None
            if start is not None:
                if self.event is None:
                    self.event = dict(id='cv-'+secrets.token_hex(16), source_id=source, start=start,
                                      session=self.archive.motion_sessions[self.key],
                                      level=list(LEVELS).index(self.sensitivity))
                    self.saved = 0
                self.event['end'] = stamp
                if stamp-self.saved >= 1:
                    self.archive.save_motion(uid, self.event)
                    self.saved = stamp
            self.status = dict(self.status, state='motion' if self.event else 'monitoring', last_frame=stamp)

    def run(self):
        try:
            while self.current():
                try:
                    self.sample()
                except Exception:
                    logging.getLogger(__name__).exception('Host motion sampling failed')
                    self.status = dict(self.status, state='error')
                    self.detector = Detector(self.sensitivity)
                    self.event = None
                    time.sleep(1)
                time.sleep(.15)
        finally:
            with self.archive.lock:
                if self.archive.host_motion.get(self.key) is self:
                    self.archive.host_motion.pop(self.key)
                    self.archive.motion_sessions.pop(self.key, None)
