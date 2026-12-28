"""Admin-only client of the host's private JEV installer socket."""
import json
import socket
from pathlib import Path

from flask import Blueprint, g, jsonify, request

installation = Blueprint('decision_install', __name__)
SOCKET = Path('temp/vlm-model-install.sock')
MODELS = ('smolvlm', 'laya', 'qwen', 'siglip2', 'ollama_laya')


def exchange(command):
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
        client.settimeout(3)
        client.connect(str(SOCKET))
        client.sendall(command.encode('ascii') + b'\n')
        with client.makefile('rb') as stream:
            return json.loads(stream.readline(2048))


@installation.route('/api/settings/decision-install', methods=['GET', 'POST'])
def decision_install():
    if not getattr(g, 'user', None) or g.user['role'] != 'admin':
        return jsonify(error='Administrator access required'), 403
    name = 'status'
    if request.method == 'POST':
        body = request.get_json(silent=True)
        if not isinstance(body, dict) or set(body) != {'model'} or body['model'] not in MODELS:
            return jsonify(error='Choose a supported local model.'), 400
        name = body['model']
    try:
        result = exchange(name)
        if not isinstance(result, dict) or result.get('state') not in ('idle', 'running', 'ready', 'failed'):
            raise ValueError()
    except (OSError, ValueError):
        return jsonify(state='unavailable', error='Local installer unavailable.'), 503
    return jsonify(result), 409 if result.get('busy') else 202 if name != 'status' else 200
