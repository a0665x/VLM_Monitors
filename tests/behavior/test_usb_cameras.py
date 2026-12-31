"""No hardware required. Exercise discovery and real frame hand-off across reconnects."""
import time

import numpy as np

from services import camera_modes, client_network, mobile, tailnet, usb_cameras as usb
from services.archive_capture import ArchiveCapture
from shared.camera import CameraThread
from shared.frames import selected_snapshot
from shared.state import AppState
from src import server


class Publisher(CameraThread):
    """Keep the normal frame and source logic, without opening GStreamer."""

    def start(self):
        pass

    def is_alive(self):
        return self.running

    def join(self, timeout):
        pass


def camera(number, identity, generation=1):
    return usb.Device(f'/dev/video{number}', f'/host-dev/video{number}', identity, generation, 'Webcam')


def test_probe_rechecks_nodes_filters_metadata_and_groups_interfaces(tmp_path, monkeypatch):
    monkeypatch.setenv('CAMERA_DEV_ROOT', str(tmp_path))
    monkeypatch.setenv('VIDEO_DEVICE', '/dev/video2')
    monkeypatch.setattr(usb, '_identify', lambda path, root:
                        camera(int(path.name[5:]), 'left' if path.name in ('video0', 'video1') else 'right'))
    monkeypatch.setattr(usb, '_capture_node', lambda path, _: not path.endswith('video1'))
    assert usb.discover() == []
    for number in (1, 2, 0, 3):
        (tmp_path / f'video{number}').touch()
    assert [d.path for d in usb.discover()] == ['/dev/video2', '/dev/video0']
    (tmp_path / 'video0').unlink()
    assert [d.path for d in usb.discover()] == ['/dev/video2']


def test_dual_usb_and_phone_use_distinct_paths_frames_and_routes(monkeypatch):
    state = AppState()
    state.camera_plan = camera_modes.initial(state, 'direct')
    monkeypatch.setattr(server, 'app_state', state)
    monkeypatch.setattr(server, 'analysis_thread', server.AnalysisThread(state, None))
    monkeypatch.setattr(server, 'broadcast_status', lambda *_: None)
    monkeypatch.setattr(server, 'emit_sources_update', lambda: None)
    monkeypatch.setattr(tailnet, 'get_share_status', lambda: {'ready': False})
    paths = {'camera': {'readers': []}, 'host-usb-right': {'readers': []}, 'phone': {'readers': []}}
    monkeypatch.setattr(client_network, 'live_paths', lambda: paths)
    capture = ArchiveCapture(state)
    state.usb_manager = manager = usb.UsbCameras(state, server._usb_changed, Publisher)
    left, right = camera(0, 'left'), camera(2, 'right')
    primary, second = state.local_source_id, 'host-usb-right'
    manager.reconcile([])
    server._refresh_local_source_state()
    assert not manager.devices() and state.sources[primary]['status'] == 'offline'
    client = server.app.test_client()
    manager.reconcile([left])
    first = state.camera_thread
    manager.reconcile([left, right])
    other = manager.workers[second][1]
    assert first is state.camera_thread
    assert other.rtsp_url.endswith('/' + second)
    assert state.camera_thread.rtsp_url.endswith('/camera')
    assert client.get('/api/devices/video').json['sources'] == {left.path: primary, right.path: second}
    frame1, frame2 = np.zeros((4, 4, 3), np.uint8), np.ones((4, 4, 3), np.uint8)
    first._publish_sample(frame1, time.time())
    other._publish_sample(frame2, time.time())
    manager.reconcile([right, left])
    assert client.post('/api/v1/sources/register', json={'source_id': 'phone', 'label': 'Phone'}).status_code == 200
    sources = {s['id']: s for s in mobile.camera_snapshot(state)['sources']}
    assert set(sources) == {primary, second, 'phone'}
    assert all(s['ready'] for s in sources.values())
    assert sources[second]['is_local'] and not sources['phone']['is_local']
    assert {s['playback']['whep'] for s in sources.values()} == {f'/proxy/webrtc/{path}/whep' for path in paths}
    assert camera_modes.routes(state) == {primary: 'direct', second: 'cv', 'phone': 'cv'}
    assert capture(primary) is frame1 and capture(second) is frame2 and not capture.remote
    assert client.post('/api/devices/switch', json={'video_device': right.path}).status_code == 200
    assert selected_snapshot(state)[0] is frame2 and state.selected_source_thread is None
    assert first.is_alive() and other.is_alive()
    for verb in ('register', 'heartbeat', 'disconnect'):
        assert client.post('/api/v1/sources/'+verb, json={'source_id': second}).status_code == 400
    state.source_results[second] = {'risk': True}
    state.cloud_sources[second] = state.sources[second]
    manager.reconcile([left])
    assert not other.running and state.selected_source_id == primary
    assert capture(second) is None and second not in state.source_results and second not in state.cloud_sources
    assert capture(primary) is frame1 and state.sources['phone']['status'] == 'online'
    manager.reconcile([camera(6, 'right', 2), left])
    assert manager.devices()['/dev/video6'] == second
    assert capture(second) is None
    other._publish_sample(frame2, time.time())  # stale callback from a retired worker
    assert capture(second) is None
    manager.reconcile([])
    assert capture(primary) is None and 'phone' in state.sources


def test_usb_status_is_not_a_phone_heartbeat(monkeypatch):
    state = AppState()
    monkeypatch.setattr(server, 'app_state', state)
    mgr = usb.UsbCameras(state, lambda _: None, Publisher)
    cameras = [camera(0, 'left'), camera(2, 'right')]
    mgr.reconcile(cameras)
    sid = 'host-usb-right'
    mgr.workers[sid][1]._publish_sample(object(), time.time()-6)
    mgr.reconcile(cameras)
    server._mark_stale_sources_offline()
    assert state.sources[sid]['status'] == 'offline'
    assert ArchiveCapture(state)(sid) is None
    old = mgr.workers[sid][1]
    mgr.reconcile([cameras[0], camera(2, 'right', 2)])
    assert not old.running and mgr.workers[sid][1] is not old


def test_primary_port_is_reserved_across_restart_and_node_renumbering(tmp_path, monkeypatch):
    monkeypatch.setenv('VIDEO_DEVICE', '/dev/video0')
    primary_file = tmp_path / 'usb-primary'
    left = camera(0, '111111111111')
    right = camera(2, '222222222222')
    first = usb.UsbCameras(AppState(), lambda _: None, Publisher, primary_file)
    first.reconcile([left, right])
    first.reconcile([])
    state = AppState()
    after = usb.UsbCameras(state, lambda _: None, Publisher, primary_file)
    after.reconcile([camera(0, right.key)])
    assert after.devices() == {'/dev/video0': usb.PREFIX + right.key}
    after.reconcile([camera(0, right.key), camera(4, left.key)])
    assert after.devices()['/dev/video4'] == state.local_source_id
    monkeypatch.setenv('VIDEO_DEVICE', '/dev/video2')
    changed = usb.UsbCameras(AppState(), lambda _: None, Publisher, primary_file)
    changed.reconcile([right, left])
    assert changed.devices()[right.path] == state.local_source_id
