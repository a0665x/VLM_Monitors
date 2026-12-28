"""Turn independent inferences into per-camera alarms without modifying scores."""
from collections import deque
from dataclasses import dataclass


# Each preset is (number of completed inferences, minimum number of present decisions).
WINDOWS = {'one': (5, 1), 'quick': (5, 2), 'standard': (5, 3), 'steady': (5, 4), 'five': (5, 5)}
DEFAULT = 'standard'
DEFAULT_SCORE_THRESHOLD = 50


@dataclass
class Interval:
    start: float
    end: float
    samples: int
    peak: float
    row_id: int = None


class Scenario:
    """Count a camera’s distinct inference results, regardless of its processing cadence."""

    def __init__(self, preset, threshold):
        size, self.required = WINDOWS[preset]
        self.samples = deque(maxlen=size)
        self.minimum = threshold / 100
        self.interval = None
        self.active = False

    def observe(self, result, stamp):
        state = result.get('state', 'unknown')
        if result.get('abstained') or state not in ('present', 'absent'):
            state = 'unknown'
        score = (result.get('probabilities') or {}).get('present')
        if state == 'present':
            if type(score) not in (int, float) or not 0 <= score <= 1:
                state = 'unknown'
            elif score < self.minimum:
                # A miss still advances the window, so earlier hits can expire.
                state = 'below'
        self.samples.append((stamp, state, score))
        hits = [(ts, prob) for ts, outcome, prob in self.samples if outcome == 'present']
        active = len(hits) >= self.required
        progress = dict(active=active, window=self.samples.maxlen, required=self.required,
                        hits=len(hits), history=[outcome for _, outcome, _ in self.samples])
        was_active, self.active = self.active, active
        if not active:
            return None, False, progress

        # Overlapping windows share evidence. Reuse a timeline row and never count a hit twice.
        first = hits[0][0]
        opened = self.interval is None or (not was_active and first > self.interval.end)
        if opened:
            self.interval = Interval(first, stamp, 0, 0.0)
        else:
            hits = [(ts, prob) for ts, prob in hits if ts > self.interval.end]
        self.interval.end = stamp
        self.interval.samples += len(hits)
        for _, value in hits:
            if value is not None:
                self.interval.peak = max(self.interval.peak, value)
        return self.interval, opened, progress


class CameraTriggers:
    def __init__(self, settings, epoch, metadata):
        self.epoch = epoch
        self.metadata = metadata
        self.preset = settings.get('smoothing', DEFAULT)
        threshold = settings.get('score_threshold', DEFAULT_SCORE_THRESHOLD)
        self.scenarios = {key: Scenario(self.preset, threshold) for key in settings['scenarios']}
        self.last = None
        self.sequence = self.same_scores = 0
        self._scores = None

    def update(self, results, stamp):
        active, opened, progress = {}, [], {}
        if self.last is not None and stamp <= self.last:
            return active, opened, progress
        self.last = stamp
        # Count consecutive, identical bar values per camera, never status broadcasts.
        scores = tuple(((results.get(key) or {}).get('probabilities') or {}).get('present')
                       for key in self.scenarios)
        self.sequence += 1
        self.same_scores = self.same_scores + 1 if scores == self._scores and any(
            value is not None for value in scores) else 1
        self._scores = scores
        for key, tracker in self.scenarios.items():
            interval, new, progress[key] = tracker.observe(results.get(key) or {}, stamp)
            if interval:
                active[key] = interval
            if new:
                opened.append(key)
        return active, opened, progress
