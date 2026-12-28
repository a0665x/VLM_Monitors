"""The input is one completed inference per camera, regardless of streaming FPS."""
import sqlite3
import time

import pytest

from services.decisions import validate_settings
from services.timeline import EventTimeline
from services.triggers import CameraTriggers, WINDOWS


def camera(preset='standard'):
    return CameraTriggers(dict(scenarios=['smoke','user_123456789012'], smoothing=preset), 1, {})


def observe(tracker, t, hit, score=None):
    result = dict(state='unknown' if hit is None else 'present' if hit else 'absent',
                  probabilities={'present':score if score is not None else (.8 if hit else .2)})
    return tracker.update({'smoke':result}, t)


def test_accumulate_three_nonconsecutive_hits_then_drop_oldest():
    tracker = camera()
    for i, hit in enumerate([1,0,1,0]):
        assert not observe(tracker,i,hit)[0]
    active, opened, progress = observe(tracker,4,1,.52)
    assert opened == ['smoke'] and active['smoke'].start == 0
    assert progress['smoke'] == dict(active=True, hits=3, window=5, required=3,
                                    history=['present','absent','present','absent','present'])
    assert progress['user_123456789012']['hits'] == 0
    active, opened, progress = observe(tracker,5,0)
    assert not active and not opened and progress['smoke']['hits'] == 2
    assert not progress['smoke']['active']


@pytest.mark.parametrize('preset', WINDOWS)
def test_early_confirmation_and_independent_cameras(preset):
    size, required = WINDOWS[preset]
    first, second = camera(preset), camera(preset)
    for i in range(required):
        active, opened, progress = observe(first, i*12, 1)
        assert bool(active) == bool(opened) == (i==required-1)
        assert progress['smoke']['window']==size
    assert size == 5
    assert bool(observe(second,12,1)[0]) == (required == 1)
    assert bool(observe(first,required*12,0)[0]) == (required < size)


def test_duplicate_out_of_order_unknown_and_abstained():
    tracker = camera()
    assert not observe(tracker,2,1)[0]
    for t in [2,1,2]:
        assert observe(tracker,t,1)==({},[],{})
    for t in (3,4):
        _,_,progress=tracker.update({'smoke':dict(state='present',abstained=True,probabilities={'present':.99})}, t)
        assert progress['smoke']['hits']==1 and progress['smoke']['history'][-1]=='unknown'
    assert not observe(tracker,5,None)[0]
    assert not observe(tracker,6,1)[0]
    active, _, progress = observe(tracker,7,1)
    assert not active and progress['smoke']['hits']==2


def test_timeline_reuses_overlapping_evidence_and_separates_new_event(tmp_path):
    tracker = camera()
    def connect():
        return sqlite3.connect(tmp_path/'events.db')
    timeline = EventTimeline(connect)
    t = time.time()-50
    opened_at = []
    # 10101 → 01010 → 10101 temporarily loses the alarm but reuses two hits.
    for i, hit in enumerate([1,0,1,0,1,0,1,1,0,0,0,0,0,1,1,1]):
        active, opened, _ = observe(tracker,t+i,hit)
        if opened:
            opened_at.append(i)
        if active:
            timeline.record_confirmed('local','smolvlm','fixture',100,active)
    assert opened_at==[4,15]
    with connect() as db:
        rows=db.execute('SELECT start,end,samples,peak FROM monitor_intervals ORDER BY id').fetchall()
    assert rows==[(t,t+8,5,.8),(t+13,t+15,3,.8)]


@pytest.mark.parametrize('bad',[None,5,'5',[],{},'strict',True])
def test_invalid_preset(bad):
    with pytest.raises(ValueError):
        validate_settings(dict(mode='laya',smoothing=bad))


def test_legacy_thresholds_have_no_effect_on_inference_windows():
    settings=validate_settings(dict(mode='laya',scenarios=['smoke'],trigger_rules={'smoke':{'threshold':100}}))
    assert settings=={'mode':'laya','scenarios':['smoke']}
    assert CameraTriggers(settings,1,{}).preset=='standard'


@pytest.mark.parametrize('bad', [None, -1, 101, True, '50', 50.5, [], {}])
def test_invalid_score_threshold(bad):
    with pytest.raises(ValueError):
        validate_settings(dict(mode='laya', score_threshold=bad))


@pytest.mark.parametrize('threshold', [0, 29, 50, 100])
def test_threshold_is_inclusive_preserves_state_and_advances_window(threshold):
    settings = validate_settings(dict(mode='smolvlm', scenarios=['smoke'], score_threshold=threshold))
    tracker = CameraTriggers(settings, 1, {})
    value = threshold / 100
    for t in range(3):
        active, opened, progress = observe(tracker, t, 1, value)
    assert opened == ['smoke'] and active['smoke'].peak == value
    assert tracker.sequence == tracker.same_scores == 3
    assert observe(tracker, 2, 1, .11) == ({}, [], {})
    assert tracker.sequence == tracker.same_scores == 3
    assert observe(tracker, 3, 0, 1)[2]['smoke']['hits'] == 3
    assert tracker.sequence == 4
    assert observe(tracker, 4, None, 1)[2]['smoke']['hits'] == 3
    for i, bad in enumerate([float('nan'), None, -1, 1.01, '0.9', True], 5):
        raw = dict(state='present', probabilities=dict(present=bad))
        active, opened, progress = tracker.update({'smoke': raw}, i)
        assert not active and not opened and progress['smoke']['history'][-1] == 'unknown'


def test_below_threshold_scores_cannot_accumulate_or_keep_alarm_alive():
    tracker = camera()
    for t in range(6):
        active, opened, progress = observe(tracker, t, 1, .4999)
        assert not active and not opened and progress['smoke']['hits'] == 0
    assert tracker.same_scores == 6
    for t in (6, 7, 8):
        active, opened, _ = observe(tracker, t, 1, .50)
    assert tracker.same_scores == 3 and active['smoke'].start == 6
    for t in (9, 10, 11):
        raw = dict(state='present', probabilities=dict(present=.49))
        active, opened, progress = tracker.update({'smoke': raw}, t)
        assert raw['state'] == 'present' and raw['probabilities']['present'] == .49
    assert not active and progress['smoke']['hits'] == 2
    assert progress['smoke']['history'][-1] == 'below'
