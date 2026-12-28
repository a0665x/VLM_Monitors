"""Flask Backend Server for VLM_Monitors."""
import os
import sys
import time
import logging
import threading
import re
import json
from pathlib import Path
from datetime import datetime, timezone
from flask import Flask, current_app, g, jsonify, request, send_from_directory, Response, session
from flask_socketio import SocketIO, emit

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from services import visual_decisions, ollama_decisions, profiles, triggers, camera_modes
from services.analysis import AnalysisWorker
from services.mobile import active_provider, register_client_api, source_response
from services.client_network import hls_port, invalidate_paths
from services.media_runtime import start_media
from services.decisions import decision_health, display_settings, scenario_questions, validate_settings as validate_decision_settings
from adapters.inference_client import create_inference_client
from pipelines.camera import MockCamera
from pipelines.inference import InferenceEngine
from services.prompts import PromptStore
from services.ollama_models import ModelInstaller
from services.decision_install import installation
from services.sound_detection import SoundDetectionThread
from services.system_monitor import SystemMonitor
from utils.logging import configure_logging
from shared.state import AppState
from shared.frames import SelectedSourceFrameThread, fresh, selected_snapshot
from shared.camera import CameraThread, get_video_devices, get_audio_devices
import cv2
from services.stream_gateway import media

# Configure Logging
configure_logging()
logger = logging.getLogger(__name__)

# Initialize Flask App
app = Flask(__name__, 
            static_folder='../static',
            static_url_path='/static')
socketio = SocketIO(app, async_mode='threading')
authenticated_sockets = {}
ANALYSIS_SETTINGS_PATH = Path("temp/analysis-settings.json")
model_installer = ModelInstaller()

# Global State
app_state = None
prompt_store = None
inference_engine = None
analysis_thread = None
register_client_api(app, lambda: app_state)
app.register_blueprint(media)
app.register_blueprint(installation)

# Setup GStreamer Plugin Path for NVIDIA Acceleration
if "GST_PLUGIN_PATH" not in os.environ and os.path.isdir("/usr/lib/aarch64-linux-gnu/gstreamer-1.0/"):
    os.environ["GST_PLUGIN_PATH"] = "/usr/lib/aarch64-linux-gnu/gstreamer-1.0/"


class AnalysisThread(AnalysisWorker):
    """Bind the reusable monitor to this application's live events and archive."""

    def __init__(self, state: AppState, engine: InferenceEngine):
        super().__init__(
            state, engine,
            on_status=lambda current: broadcast_status(build_status_payload(current)),
            on_stream=lambda current, text, done: emit_inference_stream_update(current, text, done),
            archive_provider=lambda: app.extensions.get('archive'),
            on_inference=lambda **fields: app.extensions['journal'].add('inference', **fields)
            if 'journal' in app.extensions else None,
        )


def initialize_backend():
    """Initialize backend services."""
    global app_state, prompt_store, inference_engine, analysis_thread
    
    logger.info("[BACKEND] Initializing backend services...")
    
    if 'accounts' not in app.extensions:
        from services.accounts import init_accounts
        init_accounts(app)
        from services.agent_api import DiagnosticHandler
        logging.getLogger().addHandler(DiagnosticHandler(app.extensions['journal']))
    # Confirm control API readiness before the camera can publish any frames.
    if 'media_runtime' not in app.extensions:
        app.extensions['media_runtime'] = start_media()

    # Create AppState
    app_state = AppState()
    cv2.setNumThreads(2)
    app_state.decision_settings = validate_decision_settings({'mode': os.getenv('ANALYSIS_MODE','direct')})
    try:
        saved=json.loads(ANALYSIS_SETTINGS_PATH.read_text())
        app_state.show_inference_overlay = saved.get('show_inference_overlay') is not False
        app_state.continuous_analysis=saved.get('continuous_analysis') is True
        app_state.analysis_interval=max(0.0,float(saved.get('interval',5)))
    except (OSError,ValueError,TypeError):pass
    try:
        app_state.decision_settings = validate_decision_settings(json.loads(Path('temp/decision-settings.json').read_text()))
    except (OSError, ValueError, TypeError):
        pass
    try:
        saved = json.loads(Path("temp/engine-settings.json").read_text())
        if saved.get("backend") in {"ollama", "vllm"} and saved.get("model"):
            app_state.inference_backend = saved["backend"]
            app_state.scoring_model = saved["model"]
    except (OSError, ValueError):
        pass
    
    primary = app_state.decision_settings['mode'] if Path('temp/decision-settings.json').exists() else 'cv'
    app_state.camera_plan = camera_modes.load(app_state, primary)

    # 2. Start Camera Thread (will connect to MediaMTX)
    logger.info("[BACKEND] Starting CameraThread...")
    cam_thread = CameraThread(app_state)
    cam_thread.start()
    app_state.camera_thread = cam_thread
    
    # Initialize Prompt Store and Inference Engine
    prompt_store = PromptStore()
    client = create_inference_client(app_state.inference_backend, app_state.scoring_model)
    inference_engine = InferenceEngine(MockCamera(), prompt_store, client)
    
    # Start Analysis Thread
    logger.info("[BACKEND] Starting AnalysisThread...")
    analysis_thread = AnalysisThread(app_state, inference_engine)
    analysis_thread.start()
    app_state.analysis_thread = analysis_thread
    _refresh_local_source_state()
    
    from services.archive import init_archive
    from services.archive_capture import ArchiveCapture
    init_archive(app, app.extensions['accounts'], ArchiveCapture(app_state), lambda: app_state.sources)
    resume_local_analysis(app_state, analysis_thread)
    logger.info("[BACKEND] Backend initialized successfully!")


def resume_local_analysis(state, worker):
    """A local operator can request a single, time-limited restart during a deployment."""
    # A VLM restart must explicitly name the same local Ollama model. Never resume
    # an arbitrary remote endpoint, cloud mode or newly selected provider.
    marker = Path('temp/resume-local-vlm-once')
    if marker.exists():
        try:
            raw = marker.read_text()
            marker.unlink()
            config = json.loads(raw)
            local = os.getenv('OLLAMA_BASE_URL') or os.getenv('OLLAMA_HOST') or 'http://localhost:11434'
            if (isinstance(config, dict) and type(config.get('expires')) is int
                    and 0 < config['expires'] - time.time() <= 300
                    and state.decision_settings['mode'] in camera_modes.VLM
                    and config.get('mode', 'direct') == state.decision_settings['mode']
                    and camera_modes.active_modes(state) == {state.decision_settings['mode']}
                    and state.inference_backend == 'ollama'
                    and local.rstrip('/') in ('http://127.0.0.1:11434','http://localhost:11434')
                    and config.get('model') == state.scoring_model
                    and state.selected_source_id == state.local_source_id):
                if config.get('keep_timing') is not True:
                    state.continuous_analysis = True
                worker.set_auto_analyze(True)
                logger.info('Resumed local VLM monitoring, continuous=%s', state.continuous_analysis)
        except (OSError, ValueError):
            logger.warning('Cannot consume local VLM resume request')
        return
    # Each marker authorizes only its named local image model. A change of
    # provider between staging and boot must leave analysis paused.
    requested_mode = 'smolvlm' if Path('temp/resume-smolvlm-once').exists() else 'laya'
    request_path = Path(f"temp/resume-{requested_mode}-once")
    try:
        expires = request_path.read_text().strip()
        request_path.unlink()
    except FileNotFoundError:
        return
    except OSError:
        logger.warning("Cannot consume local resume request")
        return
    # A deployment may resume the saved cadence instead of forcing back-to-back inferences.
    keep_timing = expires.endswith(' keep-timing')
    if keep_timing:
        expires = expires[:-len(' keep-timing')]
    if (not expires.isdecimal() or len(expires) > 12 or not 0 < int(expires) - time.time() <= 300
            or state.decision_settings["mode"] != requested_mode or camera_modes.active_modes(state) != {requested_mode}
            or decision_blocker(state.decision_settings)):
        logger.warning("Skipped expired or unavailable %s restart", requested_mode)
        return
    if not keep_timing:
        state.continuous_analysis = True
    worker.set_auto_analyze(True)
    logger.info("Resumed local %s monitoring (%d scenarios), continuous=%s",
                'SmolVLM' if requested_mode == 'smolvlm' else 'Laya', len(state.decision_settings["scenarios"]), state.continuous_analysis)


def source_path_for(source_id: str) -> str:
    if source_id == app_state.local_source_id:
        return "camera"
    return source_id


def source_urls(source_id: str):
    path = source_path_for(source_id)
    return {
        "path": path,
        "rtsp_url": f"rtsp://127.0.0.1:8554/{path}",
        "webrtc_url": f"http://localhost:18889/{path}",
        "publish_url": f"http://localhost:18889/{path}/publish",
        "hls_url": f"http://localhost:{hls_port()}/{path}/index.m3u8",
        "hls_proxy_path": f"/proxy/hls/{path}/index.m3u8",
    }


def serialize_source(source: dict):
    urls = source_urls(source["id"])
    last_seen_ts = float(source.get("last_seen", 0.0) or 0.0)
    return {
        "id": source["id"],
        "label": source.get("label") or source["id"],
        "kind": source.get("kind", "remote"),
        "status": source.get("status", "offline"),
        "is_local": bool(source.get("is_local")),
        "last_seen": datetime.fromtimestamp(last_seen_ts, timezone.utc).isoformat() if last_seen_ts else "",
        **urls,
    }


def _refresh_local_source_state():
    source = app_state.sources.setdefault(
        app_state.local_source_id,
        {
            "id": app_state.local_source_id,
            "label": "本機相機",
            "kind": "local",
            "status": "online",
            "is_local": True,
        },
    )
    source["label"] = "本機相機"
    previous = source.get("status")
    source["status"] = "online" if fresh(app_state.latest_frame_at) else "offline"
    source["kind"] = "local"
    source["is_local"] = True
    source["last_seen"] = app_state.latest_frame_at
    if previous != source["status"]:
        source["updated_at"] = datetime.now(timezone.utc).isoformat()
        return True
    return False


def _mark_stale_sources_offline(timeout_seconds: float = 30.0):
    now = time.time()
    changed = False
    for source_id, source in list(app_state.sources.items()):
        if source_id == app_state.local_source_id:
            continue
        last_seen = float(source.get("last_seen", 0.0) or 0.0)
        new_status = "online" if now - last_seen <= timeout_seconds else "offline"
        if source.get("status") != new_status:
            source["status"] = new_status
            if new_status == "offline":
                app_state.cloud_sources.pop(source_id, None)
                app_state.source_results.pop(source_id, None)
            changed = True
    return changed


def _sorted_sources():
    _refresh_local_source_state()
    _mark_stale_sources_offline()
    return [serialize_source(source) for source in sorted(app_state.sources.values(), key=lambda item: (not item.get("is_local", False), item.get("label", item["id"]).lower()))]


def upsert_remote_source(source_id: str, label: str):
    now = time.time()
    source = app_state.sources.get(source_id, {})
    source.update({
        "id": source_id,
        "label": label,
        "kind": "remote",
        "status": "online",
        "is_local": False,
        "last_seen": now,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    })
    app_state.sources[source_id] = source
    return source


def emit_sources_update():
    if app_state is None:
        return
    payload = {
        "sources": _sorted_sources(),
        "selected_source_id": app_state.selected_source_id,
        "situation_room_client_id": app_state.situation_room_client_id,
    }
    socketio.emit("sources_update", payload)


def emit_inference_stream_update(state: AppState, text: str, done: bool):
    socketio.emit("inference_stream", {
        "source_id": state.streaming_source_id or state.selected_source_id,
        "analysis_epoch": state.analysis_epoch,
        "text": text,
        "enabled": bool(state.show_inference_overlay),
        "done": bool(done),
        "timestamp": datetime.now().isoformat(),
    })


def stop_selected_source_thread():
    thread = getattr(app_state, "selected_source_thread", None)
    if thread and thread.is_alive():
        thread.stop()
        thread.join(timeout=1.0)
    app_state.selected_source_thread = None
    with app_state.lock:
        app_state.selected_frame = None
        app_state.selected_frame_at = 0


def ensure_selected_source_thread():
    stop_selected_source_thread()
    selected_id = app_state.selected_source_id
    if selected_id == app_state.local_source_id:
        return
    source = app_state.sources.get(selected_id)
    if not source or source.get("status") != "online":
        return
    thread = SelectedSourceFrameThread(app_state, selected_id, source_urls(selected_id)["rtsp_url"])
    thread.start()
    app_state.selected_source_thread = thread


def ensure_valid_selected_source():
    source = app_state.sources.get(app_state.selected_source_id)
    if source and source.get("status") == "online":
        return
    fallback_id = app_state.local_source_id
    if app_state.selected_source_id != fallback_id:
        set_selected_source(fallback_id)


def set_selected_source(source_id: str):
    with app_state.source_lock:
        return _change_source(source_id)


def _change_source(source_id):
    source = app_state.sources.get(source_id)
    if source is None:
        return False, "Unknown source"
    if source_id == app_state.selected_source_id:
        return True, ""
    if source_id != app_state.local_source_id and source.get("status") != "online":
        return False, "Source is offline"
    if source_id != app_state.selected_source_id and app_state.cloud_consent:
        # Consent applies only to the original camera, including fallback on disconnect.
        app_state.auto_analyze = False
    previous_mode = _host_mode()
    with app_state.frame_ready:
        app_state.selected_source_id = source_id
        app_state.selected_frame = None
        app_state.selected_frame_at = 0
        app_state.frame_ready.notify_all()
    app_state.selected_source_label = source.get("label") or source_id
    app_state.active_source_id = source_id
    _sync_sound(previous_mode)
    reset_detection_state(f"Selected source switched to {app_state.selected_source_label}.")
    ensure_selected_source_thread()
    emit_sources_update()
    broadcast_status(build_status_payload(app_state))
    if app_state.auto_analyze and analysis_thread:
        analysis_thread.notify_config_changed(immediate=True)
    return True, ""


def public_status(payload):
    return {key: value for key, value in payload.items()
            if key not in {'alert_receiver', 'webhook_url', 'custom_msg'}}


def broadcast_status(payload):
    socketio.emit('status_update', public_status(payload))


def build_status_payload(state: AppState):
    """Build the REST/WebSocket status payload from shared state."""
    events = camera_modes.mode_for(state, state.selected_source_id) != 'describe'
    return {
        'active_model': active_provider(state)[1],
        'decision_settings': display_settings(camera_modes.settings_for(state, state.selected_source_id)),
        'decision_window': triggers.WINDOWS[state.decision_settings.get('smoothing',triggers.DEFAULT)],
        'decision_result': state.decision_result,
        'source_results': dict(state.source_results),
        'camera_modes': camera_modes.routes(state) if state.camera_plan else None,
        'camera_revision': state.camera_plan['revision'] if state.camera_plan else None,
        'cloud_granted_sources': list(state.cloud_sources) if state.cloud_consent else [],
        'risk': events and (state.risk_binary or state.sound_risk),
        'vision_risk':events and state.risk_binary,
        'source_id': state.selected_source_id,
        'source_label': state.selected_source_label,
        'score': state.risk_score,
        'explanation': state.risk_explanation,
        'auto_analyze': state.auto_analyze,
        'analysis_interval': state.analysis_interval,
        'continuous_analysis': state.continuous_analysis,
        'risk_threshold': state.risk_threshold,
        'consecutive_count': state.consecutive_risk_count,
        'analysis_running': state.analysis_running,
        'last_inference_at': state.last_inference_at,
        'last_inference_latency_ms': state.last_inference_latency_ms,
        'scoring_model': state.scoring_model,
        'inference_backend': state.inference_backend,
        'last_inference_model': state.last_inference_model,
        'last_inference_error': state.last_inference_error,
        'last_inference_text': state.last_inference_text,
        'streaming_inference_text': state.streaming_inference_text,
        'show_inference_overlay': state.show_inference_overlay,
        'analysis_epoch': state.analysis_epoch,
        'alert_cooldown': state.alert_cooldown,
        'enable_sms': events and state.enable_sms,
        'sms_ready': bool(getattr(getattr(state, 'notifier', None), 'is_active', False) and state.alert_receiver),
        'enable_webhook': events and state.enable_webhook,
        'alert_receiver': state.alert_receiver,
        'custom_msg': state.custom_msg,
        'webhook_url': state.webhook_url,
        'ui_mode': state.ui_mode,
        'situation_room_client_id': state.situation_room_client_id,
        'sound_detection_enabled': events and state.enable_sound_detection,
        'sound_risk': events and state.sound_risk,
        'sound_label': state.sound_label if hasattr(state, 'sound_label') else None,
        'sound_score': state.sound_score if hasattr(state, 'sound_score') else 0.0,
        'sound_fps': state.sound_fps if hasattr(state, 'sound_fps') else 0.0,
        'sound_db': state.sound_db if hasattr(state, 'sound_db') else -120.0,
        'sound_threshold_db': state.sound_threshold_db if hasattr(state, 'sound_threshold_db') else -35.0,
        'timestamp': datetime.now().isoformat()
    }


def _set_decision_mode(settings, plan=None):
    # Suspend only an already enabled sound detector. Keep its configuration so
    # returning to monitored video restores the previous preference.
    previous = _host_mode()
    app_state.decision_settings = settings
    if plan is not None:
        app_state.camera_plan = plan
    _sync_sound(previous)
    reset_detection_state('Analysis mode updated.')


def _host_mode():
    return camera_modes.mode_for(app_state, app_state.selected_source_id)


def _sync_sound(previous):
    was_describing = previous == 'describe'
    describing = _host_mode() == 'describe'
    if describing != was_describing:
        if describing:
            thread = app_state.sound_thread
            if thread is not None:
                thread.stop()
                thread.join(timeout=1)
                app_state.sound_thread = None
            app_state.sound_risk = False
            app_state.sound_db = -120.0
        elif app_state.enable_sound_detection:
            app_state.sound_thread = SoundDetectionThread(
                app_state, device=app_state.audio_device, threshold_db=app_state.sound_threshold_db)
            app_state.sound_thread.start()


def _event_settings_unavailable():
    return jsonify(success=False, error='Descriptions do not trigger events.'), 409


def reset_detection_state(reason: str = ""):
    """Clear visible risk state and invalidate in-flight inference results."""
    app_state.decision_result = None
    app_state.decision_history = []
    app_state.last_inference_at = ''
    app_state.last_inference_latency_ms = 0
    app_state.last_inference_model = ''
    with app_state.frame_ready:
        app_state.analysis_epoch += 1
        app_state.cloud_consent = None
        app_state.cloud_sources.clear()
        app_state.source_results.clear()
        if 'jev' in camera_modes.active_modes(app_state):
            app_state.auto_analyze = False
        app_state.frame_ready.notify_all()
    app_state.analysis_running = False
    app_state.risk_binary = False
    app_state.risk_score = 0.0
    app_state.risk_explanation = reason
    app_state.consecutive_risk_count = 0
    app_state.last_inference_error = ""
    app_state.last_inference_text = ""
    app_state.streaming_inference_text = ""
    app_state.streaming_source_id = app_state.selected_source_id
    emit_inference_stream_update(app_state, "", True)


def get_frame_for_selected_source(state: AppState):
    return selected_snapshot(state)[0]


def normalize_source_id(value: str):
    text = (value or "browser-src").strip().lower()
    text = re.sub(r"[^a-z0-9_-]+", "-", text)
    text = re.sub(r"^-+|-+$", "", text)
    return text or "browser-src"


def stop_camera_thread():
    if app_state.camera_thread and app_state.camera_thread.is_alive():
        try:
            app_state.camera_thread.stop(timeout=3.0)
        except AttributeError:
            app_state.camera_thread.running = False
            app_state.camera_thread.join(timeout=2.0)
    app_state.camera_thread = None
    with app_state.lock:
        app_state.latest_frame = None
        app_state.latest_frame_at = 0
    _refresh_local_source_state()


def wait_for_camera_frame(timeout: float = 8.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        with app_state.lock:
            if app_state.latest_frame is not None:
                return True
        time.sleep(0.1)
    return False


# ==================== REST API ENDPOINTS ====================

@app.route('/')
def index():
    """Serve main HTML page."""
    return send_from_directory('../static', 'index.html')

@app.route('/join')
def client_join():
    return send_from_directory('../static', 'join.html')


@app.route('/api/network')
def client_network():
    from services.tailnet import get_share_status
    from services.client_network import live_paths
    share = get_share_status()
    try:
        paths = live_paths()
        sources = []
        for source in _sorted_sources():
            path = source.get('path') or ('camera' if source['is_local'] else source['id'])
            live = paths.get(path)
            sources.append({**source, 'ready': bool(live), 'viewers': len(live.get('readers') or []) if live else 0})
        media_ready = True
    except Exception:
        sources = [{**source, 'ready': None, 'viewers': None} for source in _sorted_sources()]
        media_ready = False
    backend, model = active_provider(app_state)
    return jsonify(service_connected=True, share_ready=share.get('ready', False),
                   media_ready=media_ready, sources=sources,
                   selected_source_id=app_state.selected_source_id,
                   backend=backend, model=model)


@app.route('/api/service')
def get_service_info():
    backend, model = active_provider(app_state)
    return jsonify({
        "name": "VLM_Monitors", "api_version": 1,
        "inference_backend": backend, "model": model,
        "session_path": "/api/v1/session", "cameras_path": "/api/v1/cameras",
        "status_path": "/api/status", "sources_path": "/api/sources",
        "events": {"protocol": "socket.io", "path": "/socket.io"},
        "playback": "Use playback.whep from /api/v1/cameras relative to this service. HLS is optional.",
    })


app.extensions['monitor_state'] = lambda: app_state
app.extensions['monitor_status'] = lambda: build_status_payload(app_state)


@app.route('/api/status')
def get_status():
    """Get current risk detection status."""
    status = build_status_payload(app_state)
    return jsonify(status if getattr(g, 'user', {}).get('role') == 'admin' else public_status(status))


@app.route('/api/sources')
def get_sources():
    return jsonify({
        "sources": _sorted_sources(),
        "selected_source_id": app_state.selected_source_id,
        "situation_room_client_id": app_state.situation_room_client_id,
    })


@app.route('/api/sources/register', methods=['POST'])
@app.post('/api/v1/sources/register')
def register_source():
    data = request.json or {}
    source_id = normalize_source_id(data.get("source_id", "browser-src"))
    if source_id in {app_state.local_source_id, "camera"}:
        return jsonify(error="Reserved source ID"), 400
    label = (data.get("label") or source_id).strip()[:80] or source_id
    previous = app_state.sources.get(source_id, {})
    changed = previous.get('label') != label or previous.get('status') != 'online'
    source = upsert_remote_source(source_id, label)
    if changed or data.get('media_connected') is True:
        invalidate_paths()
        emit_sources_update()
    return source_response(source, serialize_source)


@app.route('/api/sources/heartbeat', methods=['POST'])
@app.post('/api/v1/sources/heartbeat')
def heartbeat_source():
    data = request.json or {}
    source_id = normalize_source_id(data.get("source_id", "browser-src"))
    source = app_state.sources.get(source_id)
    if source is None:
        return jsonify({"success": False, "error": "Unknown source"}), 404
    changed = source.get('status') != 'online'
    source["status"] = "online"
    source["last_seen"] = time.time()
    source["updated_at"] = datetime.now(timezone.utc).isoformat()
    if changed:
        emit_sources_update()
    return source_response(source, serialize_source)


@app.route('/api/sources/select', methods=['POST'])
@app.post('/api/v1/sources/select')
def select_source():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not isinstance(data.get("source_id"), str) or not data['source_id']:
        return jsonify(error='Invalid source'), 400
    source_id = normalize_source_id(data["source_id"])
    if request.path.startswith('/api/v1/'):
        if source_id != data['source_id']:
            return jsonify(error='Invalid source'), 400
        if source_id not in app_state.sources:
            return jsonify(error='Unknown source'), 404
        from services.client_network import live_paths
        try:
            if source_path_for(source_id) not in live_paths():
                return jsonify(error='Source is offline'), 409
        except OSError:
            return jsonify(error='Video service unavailable'), 503
    ok, message = set_selected_source(source_id)
    if not ok:
        return jsonify({"success": False, "error": message}), 400
    if request.path.startswith('/api/v1/'):
        return jsonify(success=True, api_version=1, selected_source_id=app_state.selected_source_id)
    return jsonify({
        "success": True,
        "selected_source_id": app_state.selected_source_id,
        "status": build_status_payload(app_state),
    })


@app.route('/api/sources/disconnect', methods=['POST'])
@app.post('/api/v1/sources/disconnect')
def disconnect_source():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not isinstance(data.get("source_id"), str) or not data['source_id']:
        return jsonify(error='Invalid source'), 400
    source_id = normalize_source_id(data["source_id"])
    if not source_id:
        return jsonify({"success": False, "error": "Missing source_id"}), 400
    if source_id == app_state.local_source_id:
        return jsonify({"success": False, "error": "Local source cannot be disconnected"}), 400

    source = app_state.sources.get(source_id)
    if source is None:
        return jsonify({"success": False, "error": "Unknown source"}), 404

    was_selected = app_state.selected_source_id == source_id
    app_state.sources.pop(source_id, None)
    app_state.cloud_sources.pop(source_id, None)
    app_state.source_results.pop(source_id, None)
    invalidate_paths()

    if was_selected:
        set_selected_source(app_state.local_source_id)
    else:
        emit_sources_update()
        broadcast_status(build_status_payload(app_state))

    return jsonify({
        "success": True,
        "api_version": 1,
        "disconnected_source_id": source_id,
        "selected_source_id": app_state.selected_source_id,
    })


@app.route('/api/mode', methods=['POST'])
def set_mode():
    data = request.json or {}
    requested_mode = data.get("mode", "camera")
    source_id = normalize_source_id(data.get("source_id", "browser-src"))
    register_source = bool(data.get("register_source", False))

    if requested_mode == "situation":
        app_state.ui_mode = "situation"
    else:
        if register_source:
            upsert_remote_source(source_id, (data.get("label") or source_id).strip() or source_id)

    emit_sources_update()
    return jsonify({
        "success": True,
        "mode": requested_mode,
        "situation_room_client_id": app_state.situation_room_client_id,
        "selected_source_id": app_state.selected_source_id,
    })

@app.route('/api/public-urls')
def get_public_urls():
    """Get optional public URLs created by run.sh/ngrok."""
    def read_url(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                return f.read().strip()
        except OSError:
            return ""

    return jsonify({
        "ui": read_url("data/ngrok_url.txt"),
        "webrtc": read_url("data/ngrok_webrtc_url.txt")
    })


@app.route('/api/metrics')
def get_metrics():
    """Get system resource metrics."""
    try:
        metrics = SystemMonitor().get_metrics()
        return jsonify(metrics)
    except Exception as e:
        logger.error(f"Metrics error: {e}")
        return jsonify({'error': str(e)}), 500

def cloud_consent(automatic=False):
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or type(data.get('cloud_epoch')) is not int:
        return False
    grant = (data.get('cloud_source_id'), data['cloud_epoch'])
    with app_state.lock:
        if grant != (app_state.selected_source_id, app_state.analysis_epoch):
            return False
        requested = data.get("cloud_sources", []) if automatic else []
        if not isinstance(requested, list) or any(
                not isinstance(sid, str) or app_state.sources.get(sid, {}).get("status") != "online"
                for sid in requested):
            return False
        # A new connection with the same id must not inherit an earlier grant.
        app_state.cloud_sources = {sid: app_state.sources[sid] for sid in requested}
        app_state.cloud_consent = grant
        return True


def decision_blocker(settings):
    mode = settings['mode']
    if mode == 'ollama_laya' and not ollama_decisions.status()['ready']:
        return ollama_decisions.SETUP
    if mode == 'parallel_decision' and not decision_health().get('ready'):
        return 'Classifier unavailable. Start it or switch to Single scenario.'
    if mode in visual_decisions.IMAGE_MODES and not visual_decisions.provider_status(mode)['ready']:
        if mode == 'laya':
            return visual_decisions.LAYA_SETUP
        if mode == 'smolvlm':
            return visual_decisions.SMOL_SETUP
        return 'Jev image transfer disabled by host' if mode == 'jev' else 'Install SigLIP 2 with ./run.sh docker-setup'
    return None


@app.route('/api/analysis/trigger', methods=['POST'])
def trigger_analysis():
    """Trigger a single analysis."""
    try:
        settings = camera_modes.settings_for(app_state, app_state.selected_source_id)
        if settings['mode'] in camera_modes.BROWSER:
            return jsonify(error='Choose a model for this camera.'), 409
        if reason := decision_blocker(settings):
            return jsonify(success=False, error=reason), 503
        if settings['mode'] == 'jev' and not cloud_consent():
            return jsonify(error='Confirm cloud analysis for this camera.'), 403
        started = analysis_thread.trigger()
        if not started:
            return jsonify({'success': False, 'busy': True, 'message': 'Analysis is already running'}), 409
        return jsonify({'success': True, 'message': 'Analysis triggered'})
    except Exception as e:
        logger.error(f"Trigger error: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/analysis/auto', methods=['POST'])
def toggle_auto_analysis():
    """Enable/disable auto analysis."""
    data = request.get_json(silent=True)
    enabled = data.get('enabled',data.get('auto_analyze')) if isinstance(data,dict) else None
    if not isinstance(enabled,bool):
        return jsonify(error='enabled must be boolean'), 400
    modes = camera_modes.active_modes(app_state)
    if enabled:
        if getattr(g, 'agent', None) and not modes:
            archive = current_app.extensions['archive']
            with archive.lock:
                watches = [w for (uid, _), w in archive.host_motion.items() if uid == g.user['id'] and w.current()]
            if not watches:
                return jsonify(error='Choose a neural camera or enable host motion for a recorded CV camera.'), 409
        for mode in modes:
            if reason := decision_blocker(dict(app_state.decision_settings, mode=mode)):
                return jsonify(success=False, error=reason), 503
    if enabled and 'jev' in modes and not cloud_consent(automatic=True):
        return jsonify(error='Confirm cloud analysis for this camera.'), 403
    if analysis_thread:
        analysis_thread.set_auto_analyze(enabled)
    else:
        app_state.auto_analyze = enabled
    
    # Reset risk if disabling
    if not enabled:
        reset_detection_state("Auto analysis disabled.")
        if analysis_thread and hasattr(analysis_thread, "release_idle_models"):
            analysis_thread.release_idle_models()
        broadcast_status(build_status_payload(app_state))
    elif analysis_thread:
        analysis_thread.notify_config_changed(immediate=True)
        broadcast_status(build_status_payload(app_state))

    return jsonify({'success': True, 'enabled': enabled})

@app.route('/api/analysis/config', methods=['POST'])
def update_analysis_config():
    """Update analysis configuration."""
    data = request.json
    
    if 'threshold' in data and _host_mode() == 'describe':
        return _event_settings_unavailable()
    rerun_immediately = False
    if 'show_inference_overlay' in data and not isinstance(data['show_inference_overlay'], bool):
        return jsonify(success=False,error='Invalid analysis settings'),400
    if any(key in data for key in ('continuous_analysis', 'interval', 'show_inference_overlay')):
        continuous=data.get('continuous_analysis',app_state.continuous_analysis)
        try:interval=float(data.get('interval',app_state.analysis_interval))
        except (ValueError,TypeError):return jsonify(success=False,error='Invalid interval'),400
        import math
        if not isinstance(continuous,bool) or not math.isfinite(interval) or interval<0:return jsonify(success=False,error='Invalid analysis settings'),400
        try:
            ANALYSIS_SETTINGS_PATH.parent.mkdir(parents=True,exist_ok=True)
            staging=ANALYSIS_SETTINGS_PATH.with_suffix('.tmp')
            staging.write_text(json.dumps(dict(
                continuous_analysis=continuous, interval=interval,
                show_inference_overlay=data.get('show_inference_overlay',app_state.show_inference_overlay),
            )))
            staging.replace(ANALYSIS_SETTINGS_PATH)
        except OSError:return jsonify(success=False,error='Could not save analysis settings'),500

    if 'model' in data:
        # Unload previous model
        old_model = app_state.scoring_model
        if old_model and old_model != data['model']:
            try:
                create_inference_client(app_state.inference_backend, app_state.scoring_model).unload_model(old_model)
            except Exception as e:
                logger.error(f"Failed to unload model: {e}")
        app_state.scoring_model = data['model']
        app_state.last_inference_model = data['model']
        reset_detection_state(f"Switched model to {data['model']}. Waiting for next analysis.")
        rerun_immediately = True
        
    if 'continuous_analysis' in data:
        if not isinstance(data['continuous_analysis'],bool):return jsonify(success=False,error='Invalid continuous mode'),400
        app_state.continuous_analysis=data['continuous_analysis']
        rerun_immediately=app_state.auto_analyze

    if 'interval' in data:
        app_state.analysis_interval = max(0.0, float(data['interval']))
        rerun_immediately = rerun_immediately or app_state.auto_analyze

    if 'threshold' in data:
        app_state.risk_threshold = max(1, int(data['threshold']))

    if 'show_inference_overlay' in data:
        app_state.show_inference_overlay = bool(data['show_inference_overlay'])
        if not app_state.show_inference_overlay:
            app_state.streaming_inference_text = ""
            emit_inference_stream_update(app_state, "", True)

    if analysis_thread:
        analysis_thread.notify_config_changed(immediate=rerun_immediately)
    
    status = build_status_payload(app_state)
    broadcast_status(status)
    return jsonify({'success': True, 'status': status})

@app.route('/api/config/twilio', methods=['POST'])
def save_twilio_config():
    """Save Twilio configuration."""
    if _host_mode() == 'describe':
        return _event_settings_unavailable()
    data = request.json
    
    sid = data.get('sid', '')
    token = data.get('token', '')
    from_number = data.get('from_number', '')
    to_number = data.get('to_number', '')
    custom_msg = data.get('custom_msg', '')
    cooldown = data.get('cooldown', 300)
    
    if sid and token and from_number:
        if app_state.notifier.configure(sid, token, from_number, app_state.webhook_url) is False:
            return jsonify(success=False, error='Check Twilio credentials and try again.'), 400
        app_state.alert_receiver = to_number
        app_state.custom_msg = custom_msg
        app_state.alert_cooldown = cooldown
        status = build_status_payload(app_state)
        broadcast_status(status)
        return jsonify({'success': True, 'status': status})
    else:
        return jsonify({'success': False, 'error': 'Missing required fields'}), 400

@app.route('/api/config/notifications', methods=['POST'])
def update_notification_settings():
    """Update notification settings (SMS/Webhook)."""
    if _host_mode() == 'describe':
        return _event_settings_unavailable()
    data = request.json
    
    if 'enable_sms' in data:
        app_state.enable_sms = data['enable_sms']
        
    if 'enable_webhook' in data:
        app_state.enable_webhook = data['enable_webhook']
        
    if 'webhook_url' in data:
        app_state.webhook_url = data['webhook_url']
    app_state.notifier.webhook_url = app_state.webhook_url

    status = build_status_payload(app_state)
    broadcast_status(status)
    return jsonify({'success': True, 'status': status})

@app.route('/api/devices/video')
def get_video_devices_list():
    """Get available video devices."""
    try:
        devices = get_video_devices()
        current = app_state.camera_thread.device if app_state.camera_thread else None
        return jsonify({'devices': devices, 'current': current})
    except Exception as e:
        logger.error(f"Video devices error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/devices/audio')
def get_audio_devices_list():
    """Get available audio devices."""
    try:
        devices = get_audio_devices()
        return jsonify(devices=devices, current=app_state.audio_device, available=bool(devices))
    except Exception as e:
        logger.error(f"Audio devices error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/devices/switch', methods=['POST'])
def switch_device():
    """Switch video/audio device."""
    data = request.json
    video_device = data.get('video_device')
    if not isinstance(video_device, str) or not re.fullmatch(r'/dev/video[0-9]+', video_device) or video_device not in get_video_devices():
        return jsonify(error='Camera is unavailable'), 400
    describing = _host_mode() == 'describe'
    audio_device = data.get('audio_device') or (app_state.audio_device if describing else 'default')
    if describing and audio_device != app_state.audio_device:
        return _event_settings_unavailable()
    if not describing and audio_device != 'default' and audio_device not in get_audio_devices():
        return jsonify(error='Microphone unavailable'), 400
    if data.get('enable_audio'):
        return jsonify(error='Host streaming is video only.'), 400
    enable_audio = False
    
    try:
        previous_device = app_state.camera_thread.device if app_state.camera_thread else "/dev/video0"
        previous_audio_device = getattr(app_state, 'audio_device', 'default')
        previous_enable_audio = getattr(app_state, 'enable_audio', False)

        if app_state.selected_source_id == app_state.local_source_id:
            reset_detection_state('Camera configuration changed.')
        # Stop old camera thread
        stop_camera_thread()
        
        # Stop sound detection if running
        if app_state.sound_thread and app_state.sound_thread.is_alive():
            app_state.sound_thread.stop()
            app_state.sound_thread.join(timeout=1.0)
            app_state.sound_thread = None
        
        # Update state
        app_state.enable_audio = enable_audio
        app_state.audio_device = audio_device
        
        # Start new camera thread
        new_thread = CameraThread(app_state, device=video_device, audio_device=audio_device)
        new_thread.start()
        app_state.camera_thread = new_thread
        _refresh_local_source_state()
        if not wait_for_camera_frame():
            logger.error("No frames received from %s; rolling back to %s", video_device, previous_device)
            stop_camera_thread()
            app_state.enable_audio = previous_enable_audio
            app_state.audio_device = previous_audio_device
            rollback_thread = CameraThread(app_state, device=previous_device, audio_device=previous_audio_device)
            rollback_thread.start()
            app_state.camera_thread = rollback_thread
            _refresh_local_source_state()
            wait_for_camera_frame()
            if app_state.enable_sound_detection and _host_mode() != 'describe':
                app_state.sound_thread = SoundDetectionThread(
                    app_state,
                    device=previous_audio_device,
                    threshold_db=app_state.sound_threshold_db,
                )
                app_state.sound_thread.start()
            return jsonify({
                'success': False,
                'error': f'No frames received from {video_device}; rolled back to {previous_device}',
                'current': previous_device,
            }), 500
        
        # Restart sound detection if it was enabled
        if app_state.enable_sound_detection and _host_mode() != 'describe':
            app_state.sound_thread = SoundDetectionThread(
                app_state,
                device=audio_device,
                threshold_db=app_state.sound_threshold_db,
            )
            app_state.sound_thread.start()

        emit_sources_update()
        broadcast_status(build_status_payload(app_state))
        return jsonify({'success': True, 'message': f'Switched to {video_device}'})
    except Exception as e:
        logger.error(f"Device switch error: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/sound/toggle', methods=['POST'])
def toggle_sound_detection():
    """Toggle sound detection."""
    data = request.get_json(silent=True)
    if not isinstance(data,dict) or not isinstance(data.get('enabled'),bool):
        return jsonify(error='enabled must be boolean'),400
    enabled = data['enabled']
    if enabled and _host_mode() == 'describe':
        return _event_settings_unavailable()
    if enabled and not get_audio_devices():
        return jsonify(success=False,error='Microphone unavailable'),409
    try:
        app_state.enable_sound_detection = enabled
        if 'threshold_db' in data:
            app_state.sound_threshold_db = float(data['threshold_db'])
        
        if enabled:
            if app_state.sound_thread is None or not app_state.sound_thread.is_alive():
                audio_device = getattr(app_state, 'audio_device', 'default')
                app_state.sound_thread = SoundDetectionThread(
                    app_state,
                    device=audio_device,
                    threshold_db=app_state.sound_threshold_db,
                )
                app_state.sound_thread.start()
                if not app_state.sound_thread.started.wait(timeout=3) or not app_state.enable_sound_detection:
                    app_state.enable_sound_detection = False
                    app_state.sound_thread.stop()
                    return jsonify(success=False,error='Microphone unavailable'),409
        else:
            if app_state.sound_thread and app_state.sound_thread.is_alive():
                app_state.sound_thread.stop()
                app_state.sound_thread.join(timeout=1.0)
                app_state.sound_thread = None
            app_state.sound_risk = False
            app_state.sound_db = -120.0
        
        broadcast_status(build_status_payload(app_state))
        return jsonify({'success': True, 'enabled': enabled, 'status': build_status_payload(app_state)})
    except Exception as e:
        logger.error(f"Sound toggle error: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/sound/config', methods=['POST'])
def update_sound_config():
    if _host_mode() == 'describe':
        return _event_settings_unavailable()
    data = request.json
    try:
        if 'threshold_db' in data:
            app_state.sound_threshold_db = float(data['threshold_db'])
            if app_state.sound_thread and app_state.sound_thread.is_alive():
                app_state.sound_thread.threshold_db = app_state.sound_threshold_db
        broadcast_status(build_status_payload(app_state))
        return jsonify({'success': True, 'status': build_status_payload(app_state)})
    except Exception as e:
        logger.error(f"Sound config error: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/prompt/current')
def get_current_prompt():
    """Get current risk detection prompt."""
    prompt = prompt_store.load()
    return jsonify({
        'text': prompt.text,
        'version': prompt.version,
        'timestamp': prompt.updated_at
    })

@app.route('/api/prompt/update', methods=['POST'])
def update_prompt():
    """Update risk detection prompt."""
    data = request.get_json(silent=True)
    text = data.get('text') if isinstance(data, dict) else None
    if isinstance(text, str) and 0 < len(text.strip()) <= 1000:
        if 'epoch' in data and (type(data['epoch']) is not int or data['epoch'] != app_state.analysis_epoch
                                or not profile_target(data)
                                or camera_modes.mode_for(app_state, profile_target(data)) != 'direct'):
            return jsonify(success=False, error='Settings changed. Refresh before applying.'), 409
        prompt = prompt_store.update(text=text.strip())
        reset_detection_state("Risk criteria updated. Waiting for next analysis.")
        broadcast_status(build_status_payload(app_state))
        if app_state.auto_analyze and analysis_thread:
            analysis_thread.notify_config_changed(immediate=True)
        return jsonify({
            'success': True,
            'prompt': {
                'text': prompt.text,
                'version': prompt.version,
                'timestamp': prompt.updated_at
            },
            'status': build_status_payload(app_state)
        })
    else:
        return jsonify({'success': False, 'error': 'Enter 1–1000 characters.'}), 400

@app.route('/api/prompt/history')
def get_prompt_history():
    """Get prompt history."""
    history = prompt_store.get_history_texts()
    if getattr(g, 'user', None) and g.user['role'] != 'admin':
        return jsonify(history=history)
    try:
        return jsonify(history=history, cards=prompt_store.cards())
    except (OSError, json.JSONDecodeError):
        return jsonify(error='Could not read prompt cards.'), 500


@app.post('/api/prompt/cards')
def change_prompt_card():
    # Saving a shortcut is independent of selecting it in a particular editor.
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error='Invalid card action.'), 400
    try:
        return jsonify(cards=prompt_store.change_card(data))
    except LookupError as exc:
        return jsonify(error=str(exc)), 409
    except (OSError, json.JSONDecodeError):
        return jsonify(error='Could not save prompt cards.'), 500
    except ValueError as exc:
        return jsonify(error=str(exc)), 400

def _preserve_trigger_settings(body):
    # Older saved profiles are read without their retired threshold rules. Do not let
    # an out-of-date editor silently submit controls that are no longer in effect.
    if 'trigger_rules' in body:
        raise ValueError('Settings changed. Refresh before applying.')
    for key in ('smoothing', 'score_threshold'):
        if key in app_state.decision_settings:
            body.setdefault(key, app_state.decision_settings[key])


def profile_target(body):
    source = body.get('source_id', app_state.selected_source_id)
    if not isinstance(source, str) or source not in app_state.sources:
        return None
    if 'camera_revision' in body and body['camera_revision'] != (app_state.camera_plan or {}).get('revision'):
        return None
    return source


@app.post('/api/settings/camera-mode')
def set_camera_mode():
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or body.get('category') not in ('vlm', 'jev', 'cv', 'off') or 'source_id' not in body:
        return jsonify(error='Invalid analysis mode'), 400
    if not analysis_thread or not analysis_thread.acquire_profile():
        return jsonify(error='Analysis is busy. Wait before switching.'), 409
    try:
        source = profile_target(body)
        if not source or 'camera_revision' not in body:
            return jsonify(error='Settings changed. Refresh before applying.'), 409
        plan = app_state.camera_plan or camera_modes.initial(app_state, app_state.decision_settings['mode'])
        category = body['category']
        mode = {'vlm': plan['vlm'], 'jev': plan['local_jev']}.get(category, category)
        previous = camera_modes.mode_for(app_state, source)
        if previous != mode:
            if mode not in camera_modes.BROWSER:
                if reason := decision_blocker(dict(app_state.decision_settings, mode=mode)):
                    return jsonify(error=reason), 503
                if mode not in visual_decisions.IMAGE_MODES:
                    try:
                        if app_state.scoring_model not in inference_engine.ollama_client.get_models(capability='vision'):
                            return jsonify(error='Choose an installed vision model.'), 503
                    except Exception:
                        return jsonify(error='Check the vision engine below.'), 503
            updated = camera_modes.updated(app_state, source, mode)
            camera_modes.save(updated)
            analysis_thread.forget_camera(source)
            app_state.cloud_sources.pop(source, None)
            app_state.camera_plan = updated
            if source == app_state.selected_source_id:
                _sync_sound(previous)
            if 'jev' not in camera_modes.active_modes(app_state):
                app_state.cloud_consent = None
                app_state.cloud_sources.clear()
            analysis_thread.notify_config_changed(immediate=True)
        status = build_status_payload(app_state)
        broadcast_status(status)
        return jsonify(success=True, status=status)
    except OSError:
        return jsonify(error='Could not save settings; previous mode retained.'), 503
    finally:
        analysis_thread.analysis_lock.release()


@app.route('/api/settings/decisions', methods=['GET', 'POST'])
def decision_settings():
    if request.method in ('GET', 'HEAD'):
        if getattr(g, 'user', None) and g.user['role'] != 'admin':
            return jsonify(settings=display_settings(app_state.decision_settings))
        service = decision_health()
        providers = {mode:visual_decisions.provider_status(mode) for mode in sorted(visual_decisions.IMAGE_MODES)}
        providers.update(parallel_decision=service, ollama_laya=ollama_decisions.status())
        source = request.args.get('source_id', app_state.selected_source_id)
        settings = camera_modes.settings_for(app_state, source)
        if settings['mode'] in camera_modes.BROWSER:
            settings = app_state.decision_settings
        settings = {'score_threshold': triggers.DEFAULT_SCORE_THRESHOLD, **settings}
        return jsonify(settings=settings, service=service, providers=providers,
                       camera_revision=(app_state.camera_plan or {}).get('revision'),
                       smoothing_presets=triggers.WINDOWS, smoothing_default=triggers.DEFAULT,
                       image_questions={m: scenario_questions(mode=m) for m in visual_decisions.LOCAL_VISION},
                       prompt=prompt_store.load().text if prompt_store else '',
                       epoch=app_state.analysis_epoch, auto=app_state.auto_analyze,
                       engine=dict(backend=app_state.inference_backend,model=app_state.scoring_model))
    try:
        body = request.get_json(silent=True)
        # Only the profile editor owns the registry. Fast card toggles send ids only.
        if isinstance(body,dict):
            body['custom_scenarios'] = app_state.decision_settings.get('custom_scenarios', [])
            _preserve_trigger_settings(body)
        settings = validate_decision_settings(body)
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    # Give a settings click priority at the next frame boundary.
    if not analysis_thread or not analysis_thread.analysis_lock.acquire(
            timeout=2 if app_state.auto_analyze else 0):
        return jsonify(error='Analysis is busy. Wait before switching.'), 409
    try:
        source = profile_target(body)
        if not source or ('epoch' in body and (type(body['epoch']) is not int or body['epoch'] != app_state.analysis_epoch
                                or settings['mode'] != camera_modes.mode_for(app_state, source))):
            return jsonify(error='Settings changed. Refresh before applying.'),409
        if reason := decision_blocker(settings):
            return jsonify(error=reason),503
        if settings['mode']=='jev' and app_state.auto_analyze and app_state.decision_settings['mode']!='jev':
            return jsonify(error='Pause monitoring before enabling cloud analysis.'),409
        if 'question' not in settings and 'question' in app_state.decision_settings:
            settings['question'] = app_state.decision_settings['question']
        plan = None
        if app_state.camera_plan:
            plan = camera_modes.updated(app_state, source, settings['mode'])
            profiles.save(settings, None, None, None, camera_plan=plan)
        else:
            profiles.save(settings, None, None, None)
        if hasattr(analysis_thread, 'release_for_switch'):
            analysis_thread.release_for_switch(settings['mode'])
        if settings['mode'] != 'siglip2':
            visual_decisions.local_model.cache_clear()
        _set_decision_mode(settings, plan)
        broadcast_status(build_status_payload(app_state))
        if app_state.auto_analyze and hasattr(analysis_thread, 'notify_config_changed'):
            analysis_thread.notify_config_changed(immediate=True)
        return jsonify(success=True, settings=display_settings(settings))
    except OSError:
        logger.exception('Could not save decision settings')
        return jsonify(error='Could not save settings; previous mode retained.'), 503
    finally:
        analysis_thread.analysis_lock.release()


@app.post('/api/settings/profile')
def apply_profile():
    """Validate a complete profile before switching at the next frame boundary."""
    body = request.get_json(silent=True)
    try:
        if isinstance(body,dict):
            body.setdefault('custom_scenarios', app_state.decision_settings.get('custom_scenarios', []))
            _preserve_trigger_settings(body)
        settings, engine, prompt = profiles.parse(body)
    except ValueError as exc:
        return jsonify(error=str(exc)),400
    if reason := decision_blocker(settings):
        return jsonify(error=reason),503
    if engine:
        try:
            client = create_inference_client(engine['backend'], engine['model'])
            if engine['model'] not in client.get_models(capability='vision'):
                return jsonify(error='Choose an installed vision model.'),503
        except Exception:
            return jsonify(error='Check the vision engine below.'),503
    if not analysis_thread or not (analysis_thread.acquire_profile() if hasattr(analysis_thread, 'acquire_profile')
                                   else analysis_thread.analysis_lock.acquire(blocking=False)):
        return jsonify(error='Analysis is busy. Wait before switching.'),409
    try:
        source = profile_target(body)
        if not source or body['epoch'] != app_state.analysis_epoch:
            return jsonify(error='Settings changed. Refresh before applying.'),409
        if settings['mode']=='jev' and app_state.auto_analyze and body.get('pause') is not True:
            return jsonify(error='Pause monitoring before enabling cloud analysis.'),409
        if 'question' not in settings and 'question' in app_state.decision_settings:
            settings['question'] = app_state.decision_settings['question']
        changed = bool(engine and (engine['backend'],engine['model']) !=
                       (app_state.inference_backend,app_state.scoring_model))
        plan = None
        if app_state.camera_plan:
            plan = camera_modes.updated(app_state, source, settings['mode'])
            profiles.save(settings,engine,prompt,prompt_store,camera_plan=plan)
        else:
            profiles.save(settings,engine,prompt,prompt_store)
        if hasattr(analysis_thread, 'release_for_switch'):
            analysis_thread.release_for_switch(settings['mode'],change_engine=changed)
        if settings['mode']!='siglip2':
            visual_decisions.local_model.cache_clear()
        if engine:
            app_state.inference_backend = engine['backend']
            app_state.scoring_model = engine['model']
            inference_engine.ollama_client = client
        _set_decision_mode(settings, plan)
        status = build_status_payload(app_state)
        broadcast_status(status)
        if app_state.auto_analyze and hasattr(analysis_thread, 'notify_config_changed'):
            analysis_thread.notify_config_changed(immediate=True)
        return jsonify(success=True,settings=settings,status=status)
    except OSError:
        logger.exception('Could not save analysis profile')
        return jsonify(error='Could not save settings; previous mode retained.'),503
    finally:
        analysis_thread.analysis_lock.release()


@app.route('/api/settings/ollama/install', methods=['GET', 'POST'])
def install_ollama_model():
    # The normal account/CSRF guard protects every write to /api/settings.
    if request.method in ('GET', 'HEAD'):
        return jsonify(model_installer.status())
    data = request.get_json(silent=True)
    try:
        if not model_installer.start(data.get('model') if isinstance(data, dict) else None):
            return jsonify(error='A model is already downloading.'), 409
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    return jsonify(model_installer.status()), 202


@app.route('/api/settings/engine', methods=['GET', 'POST'])
def engine_settings():
    if request.method in ('GET', 'HEAD'):
        backend = request.args.get('backend', app_state.inference_backend)
        if backend not in {'ollama', 'vllm'}:
            return jsonify(error='Unknown engine'), 400
        try:
            models = create_inference_client(backend).get_models(capability='vision')
            return jsonify(backend=backend, models=models, available=bool(models),
                           current_backend=app_state.inference_backend, current_model=app_state.scoring_model)
        except Exception:
            return jsonify(backend=backend, models=[], available=False,
                           current_backend=app_state.inference_backend, current_model=app_state.scoring_model)
    data = request.get_json(silent=True) or {}
    backend, model = data.get('backend'), data.get('model')
    if backend not in {'ollama', 'vllm'} or not isinstance(model, str) or not model.strip():
        return jsonify(error='請選擇引擎與模型'), 400
    if not analysis_thread or not analysis_thread.analysis_lock.acquire(blocking=False):
        return jsonify(error='推論執行中，請暫停監控並等待完成後切換'), 409
    try:
        client = create_inference_client(backend, model)
        if model not in client.get_models(capability='vision'):
            return jsonify(error='引擎未就緒或找不到所選模型；原設定已保留'), 503
        target = Path('temp/engine-settings.json')
        target.parent.mkdir(exist_ok=True)
        staging = target.with_suffix('.tmp')
        staging.write_text(json.dumps(dict(backend=backend, model=model)))
        staging.replace(target)
        if (backend, model) != (app_state.inference_backend, app_state.scoring_model) and hasattr(analysis_thread, 'release_for_switch'):
            analysis_thread.release_for_switch(app_state.decision_settings['mode'], change_engine=True)
        inference_engine.ollama_client = client
        app_state.inference_backend = backend
        app_state.scoring_model = model
        if app_state.decision_settings['mode'] not in visual_decisions.IMAGE_MODES:
            reset_detection_state('推論引擎已更新，等待下次分析。')
        broadcast_status(build_status_payload(app_state))
        return jsonify(success=True, backend=backend, model=model)
    except Exception:
        logger.exception('Engine settings failed')
        return jsonify(error='無法連線或儲存設定；請確認引擎服務'), 503
    finally:
        analysis_thread.analysis_lock.release()


@app.route('/api/share')
def share_status():
    from services.tailnet import get_share_status
    return jsonify(get_share_status())


@app.route('/api/share/qr.svg')
def share_qr():
    from services.tailnet import get_share_status
    import qrcode
    import qrcode.image.svg
    import io
    status = get_share_status()
    if not status.get('ready') or not status.get('url'):
        return jsonify(error='Tailscale Serve 尚未啟用'), 409
    output = io.BytesIO()
    # Keep the white quiet zone, even in dark mode or when the SVG is saved.
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_Q)
    qr.add_data(status['url'])
    qr.make_image(image_factory=qrcode.image.svg.SvgPathFillImage).save(output)
    return Response(output.getvalue(), mimetype='image/svg+xml', headers={'Cache-Control': 'no-store'})


@app.route('/api/models/vision')
def get_vision_models():
    """Get available vision models."""
    try:
        models = create_inference_client(app_state.inference_backend, app_state.scoring_model).get_models(capability="vision")
        if not models:
            models = [app_state.scoring_model]
        current = app_state.scoring_model
        return jsonify({'models': models, 'current': current, 'backend': app_state.inference_backend})
    except Exception as e:
        logger.error(f"Models error: {e}")
        return jsonify({'models': [], 'current': app_state.scoring_model, 'backend': app_state.inference_backend, 'error': str(e)}), 503


# ==================== WEBSOCKET EVENTS ====================

@socketio.on('connect')
def handle_connect():
    """Handle WebSocket connection."""
    accounts = app.extensions.get('accounts')
    if accounts and not accounts.current():
        return False
    if accounts:
        import hashlib
        authenticated_sockets[request.sid] = hashlib.sha256(session.get('sid', '').encode()).hexdigest()
    logger.info(f"Client connected: {request.sid}")
    emit('connected', {'message': 'Connected to VLM_Monitors'})

@socketio.on('disconnect')
def handle_disconnect():
    """Handle WebSocket disconnection."""
    authenticated_sockets.pop(request.sid, None)
    logger.info(f"Client disconnected: {request.sid}")

@socketio.on('request_status')
def handle_request_status():
    """Handle request for current status."""
    accounts = app.extensions.get('accounts')
    if accounts and not accounts.current():
        socketio.server.disconnect(request.sid, namespace='/')
        return
    emit('status_update', public_status(build_status_payload(app_state)))
    emit('sources_update', {
        'sources': _sorted_sources(),
        'selected_source_id': app_state.selected_source_id,
        'situation_room_client_id': app_state.situation_room_client_id,
    })
    emit('inference_stream', {
        'source_id': app_state.streaming_source_id or app_state.selected_source_id,
        'analysis_epoch': app_state.analysis_epoch,
        'text': app_state.streaming_inference_text,
        'enabled': bool(app_state.show_inference_overlay),
        'done': True,
        'timestamp': datetime.now().isoformat(),
    })


# Background thread to emit metrics periodically
def metrics_emitter():
    """Background thread to emit system metrics via WebSocket."""
    while True:
        try:
            accounts = app.extensions.get('accounts')
            if accounts:
                with accounts.connect() as db:
                    valid = {row['id'] for row in db.execute('SELECT id FROM sessions WHERE expires>?', (time.time(),))}
                for sid, token in list(authenticated_sockets.items()):
                    if token not in valid:
                        socketio.server.disconnect(sid, namespace='/')
                        authenticated_sockets.pop(sid, None)
            runtime = app.extensions.get('media_runtime')
            if runtime is not None:
                try:
                    runtime.maintain()
                except OSError:
                    logger.exception("Could not restart MediaMTX")
            metrics = SystemMonitor().get_metrics()
            socketio.emit('metrics_update', metrics)
            if app_state is not None:
                local_changed = _refresh_local_source_state()
                changed = _mark_stale_sources_offline() or local_changed
                previous_selected = app_state.selected_source_id
                ensure_valid_selected_source()
                selected_changed = previous_selected != app_state.selected_source_id
                if changed:
                    emit_sources_update()
                if selected_changed:
                    broadcast_status(build_status_payload(app_state))
        except Exception as e:
            logger.error(f"Metrics emitter error: {e}")
        time.sleep(2)  # Update every 2 seconds


if __name__ == '__main__':
    # Initialize backend
    initialize_backend()
    
    # Start metrics emitter thread
    metrics_thread = threading.Thread(target=metrics_emitter, daemon=True)
    metrics_thread.start()
    
    # Start Flask-SocketIO server
    host, port = os.getenv('SERVICE_BIND','127.0.0.1:15050').rsplit(':', 1)
    logger.info("Starting Flask server on http://%s:%s",host,port)
    socketio.run(app, host=host, port=int(port), debug=False, allow_unsafe_werkzeug=True)
