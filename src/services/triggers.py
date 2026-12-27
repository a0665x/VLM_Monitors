"""Turn independent inferences into per-camera alarms without modifying scores."""
from collections import deque
from dataclasses import dataclass


# Each preset is (number of completed inferences, minimum number of present decisions).
WINDOWS = {'one': (5, 1), 'quick': (5, 2), 'standard': (5, 3), 'steady': (5, 4), 'five': (5, 5)}
DEFAULT = 'standard'


@dataclass
class Interval:
    start: float
    end: float
    samples: int
    peak: float
    row_id: int = None


class Scenario:
    """Count a camera’s distinct inference results, regardless of its processing cadence."""

    def __init__(self, preset):
        size, self.required = WINDOWS[preset]
        self.samples = deque(maxlen=size)
        self.interval = None
        self.active = False

    def observe(self, result, stamp):
        state = result.get('state', 'unknown')
        if result.get('abstained') or state not in ('present', 'absent'):
            state = 'unknown'
        score = (result.get('probabilities') or {}).get('present')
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
        self.scenarios = {key: Scenario(self.preset) for key in settings['scenarios']}
        self.last = None

    def update(self, results, stamp):
        active, opened, progress = {}, [], {}
        if self.last is not None and stamp <= self.last:
            return active, opened, progress
        self.last = stamp
        for key, tracker in self.scenarios.items():
            interval, new, progress[key] = tracker.observe(results.get(key) or {}, stamp)
            if interval:
                active[key] = interval
            if new:
                opened.append(key)
        return active, opened, progress
