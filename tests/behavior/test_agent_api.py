"""Exercise session boundaries, agent permissions and owner isolation on a private archive."""
import json
import logging
import re
import time
from types import SimpleNamespace

from flask import Flask
from jsonschema import Draft202012Validator
import numpy as np
import pytest

from src import server
from services.accounts import init_accounts
from services.agent_api import DiagnosticHandler, Journal
from services.archive import init_archive
from services.host_motion import Detector, MotionWatch
from services.mobile import register_client_api
from shared.state import AppState
from scripts.monitor_agent import origin, tools_for


@pytest.fixture
def site(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv('AUTH_PUBLIC_URL', raising=False)
    monkeypatch.delenv('GOOGLE_CLIENT_ID', raising=False)
    app = Flask(__name__)
    store = init_accounts(app, tmp_path/'private')
    state = AppState()
    monkeypatch.setattr(server, 'app_state', state)
    state.webhook_url = 'private-destination'
    state.camera_plan = dict(revision='rev', modes={state.local_source_id: 'cv'})
    for key in ('monitor_status', 'monitor_state'):
        app.extensions[key] = server.app.extensions[key]
    archive = init_archive(app, store, lambda _: None, lambda: state.sources, tmp_path/'archive', start=False)
    register_client_api(app, lambda: state)
    for rule in server.app.url_map.iter_rules():
        if rule.rule.startswith('/api/') and not rule.rule.startswith(('/api/archive', '/api/agent/', '/api/monitor/')):
            if rule.endpoint.startswith('client_v1.') or rule.endpoint == 'agent.schema':
                continue
            app.add_url_rule(rule.rule, view_func=server.app.view_functions[rule.endpoint], methods=rule.methods)
    client = app.test_client()
    uid = store.bootstrap(store.setup_token, 'test@invalid.local', 'Operator', 'fixture-password')

    def login(user):
        with client.session_transaction() as session:
            with app.test_request_context():
                from flask import session as current
                store.login(user)
                session.update(current)
        return {'X-CSRF-Token': session['csrf']}

    csrf = login(uid)

    def issue(*scopes):
        response = client.post('/api/agent/keys', headers=csrf, json=dict(name='Test', scopes=['read', *scopes]))
        assert response.status_code == 201
        return response.json['id'], {'Authorization': 'Bearer ' + response.json['token']}

    yield SimpleNamespace(app=app, client=client, store=store, archive=archive, state=state, uid=uid,
                          csrf=csrf, login=login, issue=issue)
    archive.running = False


def test_openapi_covers_all_api_routes_and_scoped_mcp_tools(site):
    guest = site.app.test_client()
    contract = guest.get('/api/openapi.json').json
    assert guest.get('/api/agent/capabilities').status_code == 401
    declared = {(path, verb) for path, entry in contract['paths'].items() if path.startswith('/api/')
                for verb in entry if verb in ('get', 'post')}
    actual = {(re.sub(r'<(?:[^:>]+:)?([^>]+)>', r'{\1}', rule.rule), method.lower())
              for rule in site.app.url_map.iter_rules() if rule.rule.startswith('/api/')
              for method in rule.methods if method in ('GET', 'POST')}
    assert declared == actual
    ids = [op['operationId'] for entry in contract['paths'].values() for op in entry.values()
           if isinstance(op, dict) and 'operationId' in op]
    assert len(ids) == len(set(ids))
    tools = dict(tools_for(ids))
    assert len(tools) == len(site.app.extensions['agent_ops'])
    for name, (op, method, path, schema) in tools.items():
        assert {'agentKey': []} in op['security']
        assert schema['additionalProperties'] is False
        Draft202012Validator.check_schema(schema)


def test_v1_snapshot_includes_all_routed_modes_and_custom_ids(site, monkeypatch):
    from services import client_network, tailnet
    monkeypatch.setattr(client_network, 'live_paths', lambda: {})
    monkeypatch.setattr(tailnet, 'get_share_status', lambda: {})
    monkeypatch.setattr('services.mobile.provider_status', lambda mode: dict(model=mode))
    _, auth = site.issue()
    spec = site.client.get('/api/openapi.json').json
    schema = spec['components']['schemas']['Cameras']
    validator = Draft202012Validator({'components': spec['components'], **schema})
    site.state.decision_settings.update(scenarios=['user_aabbccddeeff'], smoothing='standard')
    for mode in ('cv', 'off', 'direct', 'describe', 'smolvlm', 'laya', 'siglip2',
                 'parallel_decision', 'ollama_laya', 'jev'):
        site.state.camera_plan['modes'][site.state.local_source_id] = mode
        response = site.client.get('/api/v1/cameras', headers=auth)
        assert response.status_code == 200 and response.json['analysis']['mode'] == mode
        validator.validate(response.json)


def test_credentials_session_csrf_and_revocation(site):
    client = site.client
    assert client.post('/api/agent/keys', json={'name':'bad'}).status_code == 403
    for bad in ({'ttl_seconds': 0}, {'scopes': ['read', 'root']}, {'ttl_seconds': True}):
        assert client.post('/api/agent/keys', json=dict(bad, name='bad'), headers=site.csrf).status_code == 400
    key_id, auth = site.issue()
    token = auth['Authorization'].split()[1]
    assert token not in client.get('/api/agent/keys').get_data(as_text=True)
    with site.store.connect() as db:
        assert token not in str(tuple(db.execute('SELECT * FROM agent_keys').fetchone()))
    # Even a logged-in admin cookie cannot upgrade an explicit bearer credential.
    assert client.get('/api/agent/keys', headers=auth).status_code == 403
    assert client.post('/api/analysis/auto', json={'enabled': True}, headers={**auth, **site.csrf}).status_code == 403
    assert client.get('/api/status', headers={'Authorization':'Bearer expired'}).status_code == 401
    assert client.get('/api/status', headers=auth).status_code == 200
    remote = {'REMOTE_ADDR':'192.0.2.1'}
    assert client.get('/api/status', headers=auth, environ_overrides=remote).status_code == 403
    assert client.get('/api/status', headers=auth, base_url='https://monitor.test',
                      environ_overrides=remote).status_code == 200
    assert client.get('/api/agent/logs', headers=auth).status_code == 403
    assert client.get('/api/archive/clip/no', headers=auth).status_code == 403
    assert client.post('/api/agent/keys/revoke', headers=site.csrf, json=dict(id=key_id)).status_code == 200
    assert client.get('/api/status', headers=auth).status_code == 401
    _, auth = site.issue()
    with site.store.connect() as db:
        db.execute('UPDATE agent_keys SET expires=0')
    assert client.get('/api/status', headers=auth).status_code == 401
    _, auth = site.issue()
    with site.store.connect() as db:
        db.execute("UPDATE users SET role='member'")
    assert client.get('/api/status', headers=auth).status_code == 401
    assert client.get('/api/agent/keys').status_code == 403
    assert client.post('/api/agent/keys', headers=site.csrf, json=dict(name='member')).status_code == 403


def test_no_implicit_cloud_credential_or_installer_access(site, monkeypatch):
    _, auth = site.issue('control', 'notify', 'logs', 'install', 'record', 'media', 'devices')
    c = site.client
    for path in ('/auth/logout', '/api/config/twilio', '/api/agent/keys', '/api/agent/keys/revoke',
                 '/api/v1/sources/register', '/api/archive/motion', '/api/archive/capacity',
                 '/api/settings/decisions', '/proxy/webrtc/camera/whip'):
        assert c.post(path, headers={**site.csrf, **auth}, json={}).status_code == 403
    for route, body in [
        ('analysis/auto', dict(enabled='false')),
        ('analysis/auto', dict(enabled=True, cloud_epoch=1)),
        ('analysis/config', dict(model='unverified')),
        ('config/notifications', dict(enable_webhook=True, webhook_url='private-destination')),
        ('settings/profile', dict(epoch=1, source_id='phone', camera_revision='x',
                                  category='jev', mode='jev', scenarios=['person'])),
        ('settings/decision-install', dict(model='unsupported')),
        ('archive/config', dict(source_id='camera', mode='loop', enabled=True))]:
        assert c.post('/api/'+route, json=body, headers=auth).status_code == 400
    assert c.post('/api/analysis/auto', headers=auth, json=dict(enabled=True)).status_code == 409
    monkeypatch.setattr(server.model_installer, 'start', lambda *args: pytest.fail('unexpected install'))
    assert c.head('/api/settings/ollama/install', headers=auth, json={'model':'x'}).status_code == 200
    assert 'private-destination' not in c.get('/api/agent/metadata', headers=auth).get_data(as_text=True)
    assert 'private-destination' not in c.get('/api/agent/logs', headers=auth).get_data(as_text=True)


def test_recording_and_event_pages_owner_scope_and_range(site, tmp_path):
    _, auth = site.issue('record', 'media')
    c = site.client
    source = site.state.local_source_id
    opts = dict(source_id=source, enabled=True, independent=True, mode='loop', expected=None)
    updated = c.post('/api/archive/config', headers=auth, json=opts)
    assert updated.status_code == 200 and b'motion_session' not in updated.data
    assert c.post('/api/archive/config', headers=auth, json=opts).status_code == 409
    now = time.time()
    for user, camera in [(site.uid, source)]*3 + [(site.uid, 'other'), ('stranger', source)]:
        tmp = tmp_path/'staged.mp4'
        tmp.write_bytes(b'fixture')
        clip = site.archive.commit_clip(user, camera, now-2, now+3, tmp)
    with site.store.connect() as db:
        for owner, event in ((site.uid,'event1'), ('stranger','private')):
            db.execute("INSERT INTO archive_events VALUES(?,?,?,?,?,NULL)",
                       (event, owner, source, now, json.dumps(['motion'])))
    assert c.get('/api/agent/recordings/'+clip, headers=auth).status_code == 404
    assert c.get('/api/archive/clip/'+clip, headers=auth).status_code == 404
    assert c.get('/api/archive/event/private', headers=auth).status_code == 404
    query = dict(source_id=source, limit=2, start=now-1, end=now+1)
    first = c.get('/api/agent/recordings', query_string=query, headers=auth).json
    second = c.get('/api/agent/recordings', query_string=dict(query, cursor=first['next_cursor']), headers=auth).json
    assert second['next_cursor'] is None and len({r['id'] for r in first['items']+second['items']}) == 3
    event, = c.get('/api/agent/events', headers=auth).json['items']
    assert event['id'] == 'event1'
    item = c.get('/api/agent/recordings/'+event['clip_id'], headers=auth).json
    assert item['events'] == ['event1'] and item['available'] and 'path' not in item
    response = c.get(item['download_url'], headers={**auth, 'Range':'bytes=0-2'})
    assert response.status_code == 206 and response.data == b'fix'
    assert response.headers['Content-Disposition'].startswith('attachment')
    response.close()
    for bad in ('?limit=201', '?cursor=oops', '?start=nan', '?end=-5'):
        assert c.get('/api/agent/recordings'+bad, headers=auth).status_code == 400
    site.archive.jobs[site.uid] = dict(state='working')
    assert c.get('/api/archive/download', headers=auth).status_code == 409
    assert c.get('/api/archive/metadata', headers=auth).status_code == 409


def test_journal_redacts_service_messages_and_reports_gaps(site):
    journal = Journal()
    for n in range(2050):
        journal.add('inference', source_id='camera', epoch=n)
    with site.app.test_request_context():
        page = journal.read(dict(after=1, limit=2)).json
        assert page['reset'] and page['more'] and page['after'] == 4
        assert journal.read(dict(after=4, limit=1)).json['items'][0]['id'] == 5
        DiagnosticHandler(journal).emit(logging.LogRecord('services.camera', logging.WARNING, 'video.py',
                                                          55, 'sensitive text', (), None))
        info = journal.read(dict(kind='service')).json
        assert info['items'][0]['line'] == 55 and 'sensitive text' not in str(info)


def test_host_motion_uses_fresh_frames_and_retires_with_writer(site):
    source = site.state.local_source_id
    key = site.uid, source
    site.state.auto_analyze = True
    archive = site.archive
    archive.configure(*key, True, 'loop', independent=True)
    archive.recording_status(*key)
    detector = Detector('medium')
    frames = [np.full((90, 160, 3), x, np.uint8) for x in (0, 255)]
    for n, shade in enumerate([0, 1, 0, 0, 0]):
        assert detector.update(frames[shade], n*.25) is None
    watch = archive.host_motion[key] = MotionWatch(archive, site.state, key, 'medium')
    stamp = time.time()-4
    for n, shade in enumerate([0, 0, 1, 1, 1, 1]):
        archive.frame_provider = SimpleNamespace(snapshot=lambda sid: (frames[shade],stamp+n*.25))
        watch.sample()
        watch.sample()
    assert watch.status['state'] == 'motion'
    assert archive.recording_status(*key)['motion_session'] is None
    with archive.db() as db:
        row, = db.execute('SELECT * FROM archive_events').fetchall()
        assert row['source_id'] == source and row['ts'] == stamp+.5
    archive.configure(*key, False, 'loop', independent=True)
    assert not watch.current()


@pytest.mark.parametrize('url', ['http://camera.lan', 'http://localhost@host', 'https://a/b', 'http://127.0.0.1\\@example.org'])
def test_bridge_rejects_unsafe_origin(url, monkeypatch):
    monkeypatch.setenv('VLM_MONITOR_URL', url)
    with pytest.raises(ValueError):
        origin()
