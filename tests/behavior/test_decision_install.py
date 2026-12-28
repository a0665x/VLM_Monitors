"""Exercise the host boundary without changing the real user manager or weights."""
import json
import subprocess
import sys
import threading
import time

from flask import Flask, g
import pytest

from scripts import decision_installer as host
from services import decision_install as api


def test_install_contract_and_unavailable(monkeypatch):
    app = Flask('installer')
    app.register_blueprint(api.installation)
    role = 'member'
    calls = []

    @app.before_request
    def auth():
        g.user = {'role': role}

    def exchange(command):
        calls.append(command)
        return dict(state='running', model='smolvlm', busy=command=='qwen')

    monkeypatch.setattr(api, 'exchange', exchange)
    client = app.test_client()
    url = '/api/settings/decision-install'
    assert client.get(url).status_code == 403
    assert client.post(url, json={'model':'smolvlm'}).status_code == 403
    role = 'admin'
    for body in ({}, {'model':'jev'}, {'model':'--all'}, {'model':['smolvlm']},
                 {'model':'smolvlm','path':'elsewhere'}, {'model':'status'}):
        assert client.post(url, json=body).status_code == 400
    assert calls == []
    assert client.get(url).status_code == 200
    assert client.post(url, json={'model':'smolvlm'}).status_code == 202
    assert client.post(url, json={'model':'qwen'}).status_code == 409
    assert calls == ['status','smolvlm','qwen']
    monkeypatch.setattr(api, 'exchange', lambda command: None)
    assert client.get(url).status_code == 503
    assert api.MODELS == host.MODELS


def until_done(service):
    for _ in range(250):
        if service.request('status')['state'] != 'running':
            return service.request('status')
        time.sleep(.01)
    raise AssertionError('worker did not finish')


def test_install_background_progress_single_writer_and_reuse(monkeypatch):
    service = host.Installer(18051)
    entered, finish = threading.Event(), threading.Event()
    calls = []

    def run(*args):
        calls.append(args)
        service.progress('files', completed=2, total=4, bytes=5096)
        entered.set()
        assert finish.wait(2)

    monkeypatch.setattr(service, 'run', run)
    monkeypatch.setattr(service, 'health', lambda: {'smolvlm':{'ready':True}})
    assert service.request('unknown')['state'] == 'invalid'
    assert service.request('smolvlm')['state'] == 'running'
    assert entered.wait(1)
    assert service.request('status')['completed'] == 2
    assert service.request('qwen')['busy']
    finish.set()
    assert until_done(service) == {'state':'ready','model':'smolvlm'}
    assert calls == [(sys.executable, 'scripts/fetch-decisions.py', '--model', 'smolvlm')]


def test_install_cold_start_and_failure_retry(monkeypatch):
    service = host.Installer(18051)
    calls = []

    def run(*args):
        calls.append(args)
        if len(calls)==1:
            raise RuntimeError('private host error')

    monkeypatch.setattr(service, 'run', run)
    monkeypatch.setattr(service, 'health', lambda: {'ready':True} if len(calls)==3 else {})
    service.request('qwen')
    failed = until_done(service)
    assert failed['state'] == 'failed' and 'private' not in json.dumps(failed)
    service.request('qwen')
    assert until_done(service)['state'] == 'ready'
    assert calls == [('./run.sh', 'decision-setup', '--model', 'qwen')]*2+[('./run.sh','decision-up')]


def test_progress_parser():
    service = host.Installer(18051)
    service.job = {'model':'laya'}
    service.run(sys.executable, '-c', 'print("detail"); print("VLM_PROGRESS 2 5 700")')
    assert service.request('status') == dict(model='laya', state='running', phase='files',
                                             completed=2, total=5, bytes=700)
    with pytest.raises(RuntimeError):
        service.run(sys.executable, '-c', 'raise SystemExit(1)')


def test_user_socket_no_container_control(tmp_path, monkeypatch):
    monkeypatch.setenv('XDG_CONFIG_HOME', str(tmp_path))
    calls = []
    monkeypatch.setattr(subprocess, 'run', lambda args, check: calls.append(args))
    host.enable(tmp_path, 18051)
    units = tmp_path/'systemd/user'
    listener = (units/'vlm-model-install.socket').read_text()
    assert 'SocketMode=0600' in listener and str(tmp_path/host.SOCKET) in listener
    service = (units/'vlm-model-install.service').read_text()
    assert 'NoNewPrivileges=true' in service and '--serve --port 18051' in service
    assert all(cmd[:2]==['systemctl','--user'] for cmd in calls)
