"""Public acceptance checks. No connected camera or service required."""
from pathlib import Path
import os
import subprocess

ROOT = Path(__file__).resolve().parents[2]


def test_clean_checkout_supports_a_dry_run_without_camera_or_docker():
    plan = subprocess.run(['bash','run.sh','docker-setup','--dry-run'], cwd=ROOT,
                          env={**os.environ,'VIDEO_DEVICE':'/dev/video0'}, text=True, capture_output=True)
    assert plan.returncode == 0, plan.stderr
    for step in ('/dev/video0','SigLIP','/setup','/join','127.0.0.1'):
        assert step in plan.stdout


def test_device_readiness_is_separate_from_login(tmp_path, monkeypatch):
    from flask import Flask
    from services.accounts import init_accounts
    from services.mobile import register_client_api
    from shared.state import AppState
    app = Flask(__name__)
    init_accounts(app,tmp_path)
    state = AppState()
    register_client_api(app,lambda:state)
    client = app.test_client()
    assert client.get('/healthz').json == {'ready':True}
    assert client.get('/api/v1/session').status_code == 401
    assert client.get('/api/v1/cameras').status_code == 401
    assert client.get('/api/status').status_code == 401


def test_preflight_distinguishes_live_listeners_and_a_recently_closed_service():
    import runpy
    import socket
    import pytest
    check = runpy.run_path(str(ROOT/'scripts/check-ports.py'))['check_port']
    with socket.socket() as server:
        server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        server.bind(('127.0.0.1', 0))
        port = server.getsockname()[1]
        server.listen()
        with pytest.raises(OSError):
            check(port)
        with socket.create_connection(server.getsockname(),timeout=1) as client:
            connected, _ = server.accept()
            connected.close()
            assert client.recv(1) == b''
    check(port)
    with socket.socket(type=socket.SOCK_DGRAM) as server:
        server.bind(('127.0.0.1', 0))
        with pytest.raises(OSError):
            check(server.getsockname()[1],datagram=True)
