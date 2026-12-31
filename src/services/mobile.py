"""Stable, origin-relative client contract. No dependence on DOM or Socket.IO."""
from flask import Blueprint, g, jsonify, request

from services import camera_modes, client_network, tailnet, triggers
from services.decisions import display_settings
from services.visual_decisions import IMAGE_MODES, LOCAL_VISION, provider_status


def source_response(source, legacy_serializer):
    """V1 never returns server-local RTSP credentials, names or ports."""
    if request.path.startswith('/api/v1/'):
        return jsonify(success=True, api_version=1, source_id=source['id'],
                       whip=f"/proxy/webrtc/{source['id']}/whip")
    return jsonify(success=True, source=legacy_serializer(source))


def active_provider(state):
    mode = camera_modes.mode_for(state, state.selected_source_id)
    if mode in camera_modes.BROWSER:
        return 'browser', mode.upper()
    if mode in LOCAL_VISION:
        return mode, LOCAL_VISION[mode]
    if mode in IMAGE_MODES:
        return mode, provider_status(mode)['model']
    return state.inference_backend, state.scoring_model


def camera_snapshot(state):
    try:
        paths = client_network.live_paths()
    except (ValueError, KeyError, OSError, client_network.httpx.HTTPError):
        paths = None
    sources = []
    for item in list(state.sources.values()):
        source_id = item['id']
        local = source_id == state.local_source_id
        path = 'camera' if local else source_id
        live = paths.get(path) if paths is not None else None
        sources.append({
            'id': source_id, 'label': item.get('label') or source_id, 'is_local': local or bool(item.get('is_local')),
            'path': path, 'status': item.get('status', 'offline'),
            'ready': bool(live) if paths is not None else None,
            'viewers': len(live.get('readers') or []) if live else (0 if paths is not None else None),
            'playback': {'whep':f'/proxy/webrtc/{path}/whep','hls':f'/proxy/hls/{path}/index.m3u8',
                         'web':f'/proxy/webrtc/{path}/'},
        })
    mode = camera_modes.mode_for(state, state.selected_source_id)
    backend, model = active_provider(state)
    descriptions = {}
    for source in sources:
        result = state.source_results.get(source['id'], {})
        if (source['ready'] is not False and camera_modes.mode_for(state, source['id']) == 'describe'
                and result.get('mode') == 'describe' and result.get('description')):
            descriptions[source['id']] = result['description']
    return {
        'api_version':1, 'service_connected':True, 'media_ready':paths is not None,
        'share_ready':tailnet.get_share_status().get('ready',False),
        'sources':sources,'selected_source_id':state.selected_source_id,
        'backend':backend, 'model':model,
        'analysis':{'mode':mode, 'source_id':state.selected_source_id,
                    'analysis_interval':state.analysis_interval, 'continuous_analysis':state.continuous_analysis,
                    'analysis_running':state.analysis_running, 'auto_analyze':state.auto_analyze,
                    'descriptions':descriptions,
                    'last_inference_text':state.last_inference_text,'last_inference_error':state.last_inference_error,
                    'last_inference_at':state.last_inference_at,'last_inference_latency_ms':state.last_inference_latency_ms,
                    'decision_settings':display_settings(camera_modes.settings_for(state, state.selected_source_id)),'decision_result':state.decision_result,
                    'decision_window':triggers.WINDOWS[state.decision_settings.get('smoothing',triggers.DEFAULT)],
                    'analysis_epoch':state.analysis_epoch},
    }


def register_client_api(app, state_provider):
    bp = Blueprint('client_v1',__name__)

    @bp.get('/healthz')
    def health():
        ready = state_provider() is not None
        return jsonify(ready=ready), 200 if ready else 503

    @bp.get('/api/v1/session')
    def session_info():
        return jsonify(api_version=1, role=g.user['role'], can_select_ai=g.user['role']=='admin',
                       cameras='/api/v1/cameras', playback='whep', fallback='hls',
                       publish={'register':'/api/v1/sources/register','renew_seconds':5,
                                'heartbeat':'/api/v1/sources/heartbeat',
                                'whip':'/proxy/webrtc/{source_id}/whip','stop':'/api/v1/sources/disconnect'},
                       select_ai='/api/v1/sources/select', recordings='/api/archive',
                       events={'protocol':'socket.io','path':'/socket.io'})

    @bp.get('/api/v1/cameras')
    def cameras():
        return jsonify(camera_snapshot(state_provider()))

    app.register_blueprint(bp)
