"""Exercise restart and shutdown without touching the host's media service."""
from unittest.mock import Mock
import subprocess

import pytest

from services import media_runtime


@pytest.fixture
def runtime(monkeypatch):
    monkeypatch.setenv('TYPESAFE_API_KEY','test-only')
    monkeypatch.setenv('MTX_MOQ','yes')
    monkeypatch.setattr(media_runtime,'prepare_media_config',lambda profile:profile)
    clock = Mock(return_value=100)
    monkeypatch.setattr(media_runtime.time,'monotonic',clock)
    launch = Mock(side_effect=lambda *a,**kw:Mock(poll=Mock(return_value=None)))
    monkeypatch.setattr(media_runtime.subprocess,'Popen',launch)
    return media_runtime.MediaRuntime('media','local.yml'), launch, clock


def test_ready_before_camera_and_one_relay_per_worker(runtime,monkeypatch):
    relay, launch, _ = runtime
    relay.maintain()
    relay.maintain()
    ready = Mock(side_effect=[OSError(),{}])
    monkeypatch.setattr(media_runtime,'live_paths',ready)
    relay.wait_ready()
    assert ready.call_count == 2 and launch.call_count == 1
    assert launch.call_args.args[0] == ['media','local.yml']
    env = launch.call_args.kwargs['env']
    assert env['MTX_MOQ']=='no' and 'TYPESAFE_API_KEY' not in env


def test_exited_relay_restarts_with_backoff_and_stops_only_its_own_process(runtime,monkeypatch):
    relay, launch, clock = runtime
    monkeypatch.setenv('MONITOR_HLS_PORT', '18888')
    relay.maintain()
    first = relay.process
    monkeypatch.setattr(media_runtime,'prepare_media_config',lambda _: 'private.yml')
    first.poll.return_value = 1
    relay.maintain()
    assert launch.call_count == 1
    clock.return_value += 1
    relay.maintain()
    assert launch.call_count == 2
    assert launch.call_args.args[0]==['media','private.yml']
    assert launch.call_args.kwargs['env']['MTX_HLSADDRESS']=='127.0.0.1:18888'
    second = relay.process
    second.wait.side_effect = [subprocess.TimeoutExpired('media',2),0]
    relay.stop()
    clock.return_value += 100
    relay.maintain()
    first.terminate.assert_not_called()
    second.terminate.assert_called_once()
    second.kill.assert_called_once()
    assert launch.call_count == 2


def test_unavailable_relay_fails_startup_before_capture(runtime):
    relay, _, _ = runtime
    relay.maintain()
    relay.process.poll.return_value = 1
    with pytest.raises(RuntimeError,match='MediaMTX'):
        relay.wait_ready()
