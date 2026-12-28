import httpx
from src import server
from services import client_network, tailnet
from shared.state import AppState


def test_private_media_config_uses_tailnet_interface(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    (tmp_path/'temp').mkdir()
    config = tmp_path/'local.yml'
    config.write_text('webrtcLocalUDPAddress: 127.0.0.1:8189\nwebrtcAdditionalHosts: [127.0.0.1]\n')
    monkeypatch.setattr(tailnet, 'get_share_status', lambda: {'ready': True})
    monkeypatch.setattr(client_network.subprocess, 'check_output', lambda *a, **kw: '100.100.24.51\n')
    output = client_network.prepare_media_config(str(config))
    text = (tmp_path/output).read_text()
    assert '100.100.24.51:8189' in text
    assert 'webrtcLocalTCPAddress: 100.100.24.51:8189' in text
    assert 'apiAddress: 127.0.0.1:9997' in text
    assert '0.0.0.0' not in text
    assert config.read_text().startswith('webrtcLocalUDPAddress: 127.0.0.1')


def test_no_serve_keeps_loopback(monkeypatch):
    monkeypatch.setattr(tailnet, 'get_share_status', lambda: {'ready': False})
    assert client_network.prepare_media_config('missing.yml') == 'missing.yml'


def test_webrtc_proxy_preserves_patch_and_location(monkeypatch):
    calls=[]
    def upstream(method, url, **kw):
        calls.append((method,url,kw))
        return httpx.Response(201, content=b'answer', headers={'Content-Type':'application/sdp', 'ETag':'"session"', 'Location':'/phone-test/whip/session-id'})
    monkeypatch.setattr(httpx,'request',upstream)
    response=server.app.test_client().patch('/proxy/webrtc/phone-test/whip/session-id?test=1',data=b'candidate',headers={'Content-Type':'application/trickle-ice-sdpfrag','If-Match':'"session"'})
    assert response.status_code==201
    assert response.headers['Location']=='/proxy/webrtc/phone-test/whip/session-id'
    assert response.headers['ETag']=='"session"'
    assert calls[0][0]=='PATCH'
    assert calls[0][1]=='http://127.0.0.1:18889/phone-test/whip/session-id?test=1'
    assert calls[0][2]['headers']['If-Match']=='"session"'
    assert calls[0][2]['content']==b'candidate'


def test_proxy_rejects_traversal_and_large_payload():
    client=server.app.test_client()
    assert client.get('/proxy/webrtc/a/../bad').status_code==400
    assert client.post('/proxy/webrtc/a/whip',data=b'x'*(1024*1024+1)).status_code==413


def test_network_readiness_comes_from_media_not_heartbeat(monkeypatch):
    state=AppState()
    state.sources['phone-test']={'id':'phone-test','label':'Phone','kind':'remote','status':'online','is_local':False,'last_seen':9999999999}
    monkeypatch.setattr(server,'app_state',state)
    monkeypatch.setattr(tailnet,'get_share_status',lambda:{'ready':True})
    monkeypatch.setattr(client_network,'live_paths',lambda:{'camera':{'readers':[]}})
    data=server.app.test_client().get('/api/network').get_json()
    assert data['media_ready']
    assert next(s for s in data['sources'] if s['id']=='phone-test')['ready'] is False
    assert next(s for s in data['sources'] if s['is_local'])['ready'] is True


def test_cannot_register_over_host_camera(monkeypatch):
    monkeypatch.setattr(server,'app_state',AppState())
    for source_id in ['camera','agx-local']:
        assert server.app.test_client().post('/api/sources/register',json={'source_id':source_id}).status_code==400


def test_join_serves_without_device_role_gate():
    response=server.app.test_client().get('/join')
    assert response.status_code==200
    assert b'id="role-gate"' not in response.data
    assert b'https://console.tailscale.com/admin/machines' in response.data


def route_script():
    import runpy
    from pathlib import Path
    return runpy.run_path(str(Path(__file__).resolve().parents[2]/'scripts/docker-tailnet.py'))


def test_private_serve_retries_only_the_exact_proxy_on_authorization_denial(monkeypatch):
    from types import SimpleNamespace
    runner = route_script()
    calls=[]
    def run(args,**kwargs):
        calls.append(args)
        return SimpleNamespace(returncode=int(len(calls)==1),
                               stderr='401 Unauthorized: must be root to serve a path or Unix socket')
    monkeypatch.setattr(runner['subprocess'],'run',run)
    monkeypatch.setattr(runner['shutil'],'which',lambda _: '/usr/bin/sudo')
    monkeypatch.setattr(runner['os'],'geteuid',lambda: 1000)
    monkeypatch.setattr(runner['os'],'access',lambda path,mode: path=='/usr/bin/tailscale')
    monkeypatch.setattr(runner['sys'],'stdin',SimpleNamespace(isatty=lambda:False))
    runner['enable_serve'](15443,15050)
    args=['serve','--bg','--https=15443','http://127.0.0.1:15050']
    assert calls==[['tailscale',*args],['sudo','-n','/usr/bin/tailscale',*args]]


def test_no_sudo_on_unrelated_errors_or_existing_public_routes(monkeypatch):
    import pytest
    from types import SimpleNamespace
    runner=route_script()
    calls=[]
    def run(args,**kw):
        calls.append(args)
        return SimpleNamespace(returncode=1,stderr='port busy')
    monkeypatch.setattr(runner['subprocess'],'run',run)
    with pytest.raises(SystemExit, match='port busy'):
        runner['enable_serve'](15443,15050)
    assert len(calls)==1
    status=dict(BackendState='Running',Self={'DNSName':'example.ts.net.'})
    host='example.ts.net:15443'
    config={'AllowFunnel':{host:True}}
    monkeypatch.setitem(runner['configure'].__globals__,'read_config',lambda *args: status if args[0]=='status' else config)
    with pytest.raises(SystemExit,match='HTTPS'):
        runner['configure'](True)
    config['Web']={host:{'Handlers':{'/':{'Proxy':'http://127.0.0.1:15050'}}}}
    with pytest.raises(SystemExit,match='Funnel'):
        runner['configure'](True)
    monkeypatch.setenv('MONITOR_HLS_PORT', '18888')
    handler = config['Web'][host]['Handlers']['/']
    handler['Proxy'] = 'http://127.0.0.1:8888'
    assert runner['configure']() == {}
    handler['Proxy'] = 'http://127.0.0.1:18888'
    with pytest.raises(SystemExit,match='Funnel'):
        runner['configure']()
    assert len(calls)==1


def test_live_ice_patch_is_scoped_idempotent_and_rejects_unrelated_profiles(monkeypatch):
    import io
    import json
    import pytest
    runner=route_script()
    changes=[]
    config=dict(webrtcAddress='127.0.0.1:18889', webrtcIPsFromInterfaces=False, rtspAddress='127.0.0.1:8554',
                webrtcLocalUDPAddress='127.0.0.1:8189',webrtcLocalTCPAddress='',webrtcAdditionalHosts=['127.0.0.1'])
    class API:
        def open(self,request,timeout):
            if isinstance(request,str):
                assert request=='http://127.0.0.1:9997/v3/config/global/get'
                return io.BytesIO(json.dumps(config).encode())
            assert request.method=='PATCH' and request.full_url=='http://127.0.0.1:9997/v3/config/global/patch'
            changes.append(json.loads(request.data))
            config.update(changes[-1])
            return io.BytesIO(b'{}')
    monkeypatch.setitem(runner['activate_ice'].__globals__,'build_opener',lambda *_:API())
    runner['activate_ice']('100.80.1.2')
    runner['activate_ice']('100.80.1.2')
    assert changes==[dict(webrtcLocalUDPAddress='100.80.1.2:8189',webrtcLocalTCPAddress='100.80.1.2:8189',
                          webrtcAdditionalHosts=['100.80.1.2'])]
    with pytest.raises(SystemExit):
        runner['activate_ice']('192.168.1.2')
    config['rtspAddress']='127.0.0.1:8555'
    with pytest.raises(SystemExit):
        runner['activate_ice']('100.80.1.2')
    assert len(changes)==1
