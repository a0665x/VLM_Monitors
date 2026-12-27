"""Frame freshness, camera reconnect and privacy in the operating contract."""
import queue
import time

import numpy as np

from shared.state import AppState


def test_slow_consumer_always_receives_newest_frame():
    from shared.frames import put_latest
    channel = queue.Queue(maxsize=1)
    for frame in range(100):
        put_latest(channel, frame)
    assert channel.get_nowait() == 99


def test_an_unplugged_camera_never_reuses_a_stale_frame_for_ai():
    from shared.frames import selected_snapshot
    state = AppState()
    state.latest_frame = np.zeros((12,12,3), dtype=np.uint8)
    state.latest_frame_at = time.time() - 5
    assert selected_snapshot(state)[0] is None
    state.latest_frame_at = time.time()
    frame, token = selected_snapshot(state)
    assert frame is state.latest_frame
    assert selected_snapshot(state, token)[0] is None
    state.analysis_epoch += 1
    assert selected_snapshot(state, token)[0] is frame
    state.selected_source_id = 'phone'
    assert selected_snapshot(state)[0] is None


def test_empty_compose_resolution_uses_device_discovery(monkeypatch):
    from shared.camera import CameraThread
    for key in ('CAMERA_WIDTH','CAMERA_HEIGHT'):
        monkeypatch.setenv(key,'')
    worker = CameraThread(AppState())
    assert worker.width > 0 and worker.height > 0


def test_members_and_broadcasts_do_not_receive_private_notification_destinations():
    from src.server import build_status_payload, public_status
    state = AppState()
    state.webhook_url = 'private'
    state.alert_receiver = 'private'
    state.custom_msg = 'private'
    payload = build_status_payload(state)
    assert 'private' not in str(public_status(payload))
    assert payload['webhook_url'] == 'private'


def test_simultaneous_recording_and_ai_reuse_only_fresh_selected_frames():
    from services.archive_capture import ArchiveCapture
    state = AppState()
    capture = ArchiveCapture(state)
    frame = np.zeros((12,12,3), dtype=np.uint8)
    frame.flags.writeable = False
    state.latest_frame, state.latest_frame_at = frame, time.time()
    assert capture('agx-local') is frame
    state.selected_source_id = 'phone'
    state.selected_frame, state.selected_frame_at = frame, time.time()
    assert capture('phone') is frame
    state.selected_frame_at -= 10
    assert capture('phone') is None
    assert not capture.remote


def test_archive_quota_includes_export_links_and_ignores_symlinks(tmp_path):
    from services.storage import archive_usage
    import os
    root = tmp_path/'archive'
    folder = root/'user'/'frames'
    folder.mkdir(parents=True)
    (root/'other').mkdir()
    (root/'other'/'other.jpg').write_bytes(b'data')
    frame = folder/'frame.jpg'
    frame.write_bytes(b'example')
    temporary = root/'user'/'saved'
    os.link(frame, temporary)
    (folder/'elsewhere').symlink_to(tmp_path)
    assert archive_usage(root, 'user') == (11, 7)
    frame.unlink()
    assert archive_usage(root, 'user') == (11, 7)
    assert archive_usage(root, 'other') == (11, 4)


def test_missing_microphone_cannot_enable_detection(monkeypatch):
    from src import server
    state = AppState()
    monkeypatch.setattr(server, 'app_state', state)
    monkeypatch.setattr(server, 'get_audio_devices', lambda: [])
    client = server.app.test_client()
    assert client.get('/api/devices/audio').json['available'] is False
    assert client.post('/api/sound/toggle',json={'enabled':True}).status_code == 409
    assert not state.enable_sound_detection
    assert client.post('/api/devices/switch',json={'video_device':'missing'}).status_code == 400


def test_capture_limits_only_the_outgoing_jpeg(monkeypatch):
    import cv2
    from services.analysis import prepare_capture
    frame = np.zeros((480, 640, 3), dtype=np.uint8)
    frame.flags.writeable = False
    monkeypatch.setenv('VLM_FRAME_MAX_EDGE','160')
    local = prepare_capture(frame, 'studio', 'siglip2')
    assert local.rgb is frame and not local.preview_bytes
    outgoing = prepare_capture(frame, 'studio', 'jev')
    assert outgoing.rgb is frame
    decoded = cv2.imdecode(np.frombuffer(outgoing.preview_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    assert decoded.shape[:2] == (120,160)


def test_worker_does_not_send_a_frame_queued_before_consent_revocation(monkeypatch):
    import asyncio
    from services.analysis import AnalysisWorker, prepare_capture
    from services import visual_decisions
    attempts = []
    async def external(*args):
        attempts.append(args)
        raise AssertionError('Cloud transfer attempted')
    monkeypatch.setattr(visual_decisions, 'evaluate', external)
    state = AppState()
    state.decision_settings['mode'] = 'jev'
    state.cloud_consent = ('another-camera', state.analysis_epoch)
    worker = AnalysisWorker(state, None)
    capture = prepare_capture(np.zeros((20,20,3),np.uint8), state.selected_source_id, 'jev')
    asyncio.run(worker._run_inference(capture, state.analysis_epoch))
    assert not attempts and 'Confirm cloud' in state.last_inference_error
    state.cloud_consent = (state.selected_source_id, state.analysis_epoch)
    state.analysis_epoch += 1
    asyncio.run(worker._run_inference(capture, state.analysis_epoch - 1))
    assert not attempts


def test_model_thread_budget_leaves_room_for_video(monkeypatch):
    from services import visual_decisions
    monkeypatch.delenv('SIGLIP_THREADS', raising=False)
    monkeypatch.setattr(visual_decisions.os,'sched_getaffinity',lambda _:range(12),raising=False)
    assert visual_decisions.inference_threads() == 6
    monkeypatch.setenv('SIGLIP_THREADS','32')
    assert visual_decisions.inference_threads() == 8
    monkeypatch.setattr(visual_decisions.os,'sched_getaffinity',lambda _:range(1))
    assert visual_decisions.inference_threads() == 1
