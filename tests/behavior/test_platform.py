"""Executable Gherkin against real Flask auth and camera handlers, no external services."""
import json
from pathlib import Path
import re
import time
from types import SimpleNamespace
from xml.etree import ElementTree

import cv2
import numpy as np
from flask import Flask
from jsonschema import Draft202012Validator
from pytest_bdd import given, parsers, scenarios, then, when
from werkzeug.security import generate_password_hash

from src import server
from services import client_network, tailnet
from services.accounts import init_accounts
from services.mobile import register_client_api
from shared.state import AppState

scenarios('platform.feature')
SPEC = json.loads((Path(__file__).resolve().parents[2] / 'spec/openapi-v1.json').read_text())
PASSWORD = 'temporary-test-password'
PHONE = 'phone-fixture'


def check_contract(response):
    assert response.status_code == 200, response.status_code
    operation = SPEC['paths'][response.request.path][response.request.method.lower()]
    schema = operation['responses']['200']['content']['application/json']['schema']
    Draft202012Validator({'components': SPEC['components'], **schema}).validate(response.json)
    return response.json


def test_each_advertised_schema_is_valid():
    for schema in SPEC['components']['schemas'].values():
        Draft202012Validator.check_schema(schema)
    routes = {rule.rule for rule in server.app.url_map.iter_rules() if rule.rule.startswith('/api/v1/')}
    assert routes == {key for key in SPEC['paths'] if key.startswith('/api/v1/')}


def post(site, path, payload):
    return site.client.post(path, json=payload, headers=site.headers)


@given('一台已建立管理員並有 USB 影像的私人主機', target_fixture='site')
def setup_site(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    for key in ('GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','AUTH_PUBLIC_URL','ALLOW_JEV_IMAGES','TYPESAFE_API_KEY'):
        monkeypatch.delenv(key, raising=False)
    app = Flask(__name__)
    app.testing = True
    accounts = init_accounts(app, tmp_path / 'private')
    accounts.bootstrap(accounts.setup_token, 'admin@example.invalid', 'Operator', PASSWORD)
    with accounts.connect() as db:
        db.execute('INSERT INTO users(id,email,name,password) VALUES(?,?,?,?)',
                   ('member','member@example.invalid','Member',generate_password_hash(PASSWORD)))
    state = AppState()
    state.latest_frame_at = time.time()
    state.webhook_url = 'secret-destination'
    paths = {'camera': {'ready': True, 'readers': []}}
    monkeypatch.setattr(server, 'app_state', state)
    monkeypatch.setattr(server, 'analysis_thread', None)
    monkeypatch.setattr(server, 'ensure_selected_source_thread', lambda: None)
    monkeypatch.setattr(server, 'emit_sources_update', lambda: None)
    monkeypatch.setattr(server, 'broadcast_status', lambda *a: None)
    monkeypatch.setattr(server, 'emit_inference_stream_update', lambda *a: None)
    monkeypatch.setattr(client_network, 'live_paths', lambda: paths)
    monkeypatch.setattr(tailnet, 'get_share_status', lambda: {'ready':False,'url':''})
    register_client_api(app, lambda:state)
    for rule in server.app.url_map.iter_rules():
        if rule.rule.startswith(('/api/v1/sources/', '/api/analysis/', '/api/share')) or rule.rule in ('/join', '/api/service', '/api/network'):
            app.add_url_rule(rule.rule, view_func=server.app.view_functions[rule.endpoint], methods=rule.methods)
    return SimpleNamespace(app=app, client=app.test_client(), state=state, paths=paths)


@when('未登入的裝置開啟服務')
def guest(site):
    site.response = site.client.get('/healthz')


@then('只知道服務是否啟動且無法查看相機')
def anonymous(site):
    assert site.response.json == {'ready': True}
    for path in ('/api/v1/cameras','/api/v1/session','/api/share/qr.svg','/proxy/webrtc/camera/whep'):
        assert site.client.get(path).status_code == 401


def login(site, role):
    before = check_contract(site.client.get('/auth/status'))
    assert not before['user'] and not before['setup_required']
    site.headers = {'X-CSRF-Token': before['csrf']}
    check_contract(post(site, '/auth/login', {'email':role+'@example.invalid','password':PASSWORD}))
    identity = check_contract(site.client.get('/auth/status'))
    assert identity['user']['role'] == role and identity['csrf'] != before['csrf']
    site.headers = {'X-CSRF-Token': identity['csrf']}
    site.session = check_contract(site.client.get('/api/v1/session'))
    assert site.session['can_select_ai'] == (role == 'admin')


@given('管理員以帳號登入')
def admin(site):
    login(site, 'admin')


@given('一般成員以帳號登入')
def member(site):
    login(site, 'member')


@when('依照服務公告取得相機')
def list_cameras(site):
    site.result = check_contract(site.client.get(site.session['cameras']))


@then('客戶端取得同站 WHEP 與 HLS 路徑且不含私密設定')
def relative_media(site):
    camera, = site.result['sources']
    assert camera['ready'] and camera['playback']['whep'] == '/proxy/webrtc/camera/whep'
    assert camera['playback']['hls'] == '/proxy/hls/camera/index.m3u8'
    assert all(term not in str(site.result) for term in ('secret-destination','localhost','127.0.0.1','rtsp://'))


@then('登出後原本的登入狀態無法再開啟相機')
def sign_out(site):
    check_contract(post(site, '/auth/logout', {}))
    assert site.client.get(site.session['cameras']).status_code == 401


@when('手機先登記名稱並送出心跳')
def register(site):
    routes = site.session['publish']
    site.claim = check_contract(post(site, routes['register'], {'source_id':PHONE,'label':'客廳'}))
    renewal = check_contract(post(site, routes['heartbeat'], {'source_id':PHONE}))
    assert renewal['source_id'] == PHONE


@then('手機取得自己的 WHIP 路徑且無法切換主機 AI')
def member_can_publish(site):
    assert site.claim['whip'] == site.session['publish']['whip'].replace('{source_id}', PHONE)
    assert post(site, site.session['select_ai'], {'source_id':PHONE}).status_code == 403
    assert post(site, '/api/analysis/auto', {'enabled':True}).status_code == 403
    assert site.client.post(site.session['publish']['stop'], json={'source_id':PHONE}).status_code == 403


@when('手機停止分享')
@then('手機可以停止自己的分享')
def stop(site):
    response = check_contract(post(site, site.session['publish']['stop'], {'source_id':PHONE}))
    assert response['disconnected_source_id'] == PHONE


@then('等待畫面的來源不可交給 AI')
def waiting(site):
    assert post(site, site.session['select_ai'], {'source_id':PHONE}).status_code == 409
    list_cameras(site)
    assert site.result['selected_source_id'] == 'agx-local'


@given('手機正在分享可播放影像')
def live(site):
    register(site)
    site.paths[PHONE] = {'ready':True}
    response = check_contract(post(site, site.session['select_ai'], {'source_id':PHONE}))
    assert response['selected_source_id'] == PHONE


@given('主機允許 Jev 並已設定測試金鑰')
def cloud(site, monkeypatch):
    monkeypatch.setenv('TYPESAFE_API_KEY', 'fixture-only')
    monkeypatch.setenv('ALLOW_JEV_IMAGES', '1')
    site.state.decision_settings['mode'] = 'jev'


@given('管理員同意這支手機的 Jev 連續分析')
def permitted(site, monkeypatch):
    cloud(site, monkeypatch)
    list_cameras(site)
    site.grant = {'cloud_source_id':PHONE,'cloud_epoch':site.result['analysis']['analysis_epoch'],'enabled':True}
    assert post(site, '/api/analysis/auto', site.grant).status_code == 200
    assert site.state.auto_analyze


@then('主機切回 USB 並停止雲端分析')
def fallback(site):
    list_cameras(site)
    assert site.result['selected_source_id'] == 'agx-local'
    assert not site.result['analysis']['auto_analyze']
    assert site.state.cloud_consent is None


@then('舊的確認不可再次傳送影像')
def stale(site):
    live(site)
    assert post(site, '/api/analysis/trigger', site.grant).status_code == 403


@when(parsers.parse('手機登記不正確的資料 {payload}'))
def invalid(site, payload):
    site.response = post(site, site.session['publish']['register'], json.loads(payload))


@then('主機拒絕登記並保留原本清單')
def reject(site):
    assert site.response.status_code == 400
    list_cameras(site)
    assert len(site.result['sources']) == 1


@when('主機驗證私人 HTTPS 後顯示 QR code')
def share(site, monkeypatch):
    site.entry = 'https://unit.example.ts.net:15443/join'
    monkeypatch.setattr(tailnet, 'get_share_status', lambda: {'ready':True, 'url': site.entry})
    site.qr = site.client.get('/api/share/qr.svg')


@then('掃碼只得到私人加入頁且仍需登入')
def decode(site):
    assert site.qr.mimetype == 'image/svg+xml'
    svg = ElementTree.fromstring(site.qr.data)
    width = int(svg.attrib['viewBox'].split()[-1])
    modules = np.full((width, width), 255, dtype=np.uint8)
    for x, y in re.findall(r'M(\d+),(\d+)H', svg.find('{*}path').attrib['d']):
        modules[int(y),int(x)] = 0
    for scale in (4, 6, 10):
        pixels = cv2.resize(modules, None, fx=scale, fy=scale, interpolation=cv2.INTER_NEAREST)
        address, _, _ = cv2.QRCodeDetector().detectAndDecode(pixels)
        assert address == site.entry
    guest = site.app.test_client().get(address)
    assert guest.status_code == 302 and guest.location.startswith('/login')


@when('主機沒有可驗證的私人 HTTPS 位址')
def no_share(site):
    site.response = site.client.get('/api/share')


@then('連線頁說明尚未啟用並且沒有 QR code')
def no_address(site):
    assert not site.response.json['ready']
    assert site.client.get('/api/share/qr.svg').status_code == 409


@when(parsers.parse('管理員以 {grant} 申請雲端分析'))
def try_cloud(site, grant):
    site.grant = json.loads(grant)


@then('分析被拒絕且持續監控沒有啟動')
def no_consent(site):
    assert post(site, '/api/analysis/trigger', site.grant).status_code == 403
    assert post(site, '/api/analysis/auto', {**site.grant, 'enabled':True}).status_code == 403
    assert not site.state.auto_analyze


@when('媒體控制服務暫時無法連線')
def media_outage(site,monkeypatch):
    def unavailable():
        raise OSError('fixture offline')
    monkeypatch.setattr(client_network,'live_paths',unavailable)


@then('用戶端看到未知狀態且主機不會偷偷更換 AI 來源')
def unknown_media(site):
    list_cameras(site)
    assert site.result['service_connected'] and not site.result['media_ready']
    assert all(item['ready'] is None and item['viewers'] is None for item in site.result['sources'])
    assert post(site,site.session['select_ai'],{'source_id':'agx-local'}).status_code==503
    list_cameras(site)
    assert site.result['selected_source_id']==PHONE


@when('手機失去心跳超過三十秒')
def aged(site):
    site.paths.pop(PHONE)
    site.state.sources[PHONE]['last_seen']=time.time()-31
    assert server._mark_stale_sources_offline()
    server.ensure_valid_selected_source()


@when(parsers.parse('主機正在使用 {provider} 影像模式'))
def active_image_provider(site,provider):
    site.state.decision_settings['mode']=provider
    site.provider=provider


@then('手機和主機服務資訊顯示一致的模型名稱')
def consistent_provider(site):
    list_cameras(site)
    meta=site.client.get('/api/service').json
    network=site.client.get('/api/network').json
    assert site.provider==meta['inference_backend']==site.result['backend']==network['backend']
    assert meta['model']==site.result['model']==network['model']!=site.state.scoring_model
