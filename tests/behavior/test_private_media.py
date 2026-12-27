"""Network transitions seen by an authenticated camera viewer."""
import json
import httpx
import pytest
from services import tailnet, client_network
from services.mobile import camera_snapshot
from shared.state import AppState
from src import server


def test_private_qr_requires_exact_service_and_distinct_https_port():
    status={'BackendState':'Running','Self':{'DNSName':'unit.example.ts.net.'}}
    key='unit.example.ts.net:15443'
    entry={'Handlers':{'/':{'Proxy':'http://127.0.0.1:15050'}}}
    config={'Web':{key:entry},'TCP':{'15443':{'HTTPS':True}}}
    resolve=lambda:tailnet.resolve_private(status,config,tailnet.DEFAULT_BIND)
    assert resolve()['url']=='https://unit.example.ts.net:15443/join'
    config['AllowFunnel']={'old.example.ts.net:443':True}
    config['Web']['old.example.ts.net:443']=entry
    assert not resolve()['ready']
    config['AllowFunnel']={}
    config['TCP']['15443']['HTTPS']=False
    assert not resolve()['ready']
    assert not tailnet.resolve_private(status,config,'127.0.0.1:15051')['ready']


@pytest.mark.parametrize('address,url,ready',[
    ('100.80.1.2','https://unit.example.ts.net:15443/join',True),
    ('192.168.0.2','https://unit.example.ts.net/join',False),
    ('100.80.1.2','https://other.example/join',False),
    ('100.80.1.2','https://unit.example.ts.net:99999/join',False),
    ('100.80.1.2','http://unit.example.ts.net/join',False),
])
def test_host_snapshot_must_be_private_https(monkeypatch,tmp_path,address,url,ready):
    snapshot=tmp_path/'status.json'
    snapshot.write_text(json.dumps({'url':url,'ip':address}))
    monkeypatch.setenv('TAILNET_STATUS_FILE',str(snapshot))
    assert tailnet.get_share_status()['ready'] is ready


def test_coalesced_status_distinguishes_camera_offline_and_media_down(monkeypatch):
    state=AppState()
    monkeypatch.setattr(tailnet,'get_share_status',lambda:{'ready':False})
    calls=[]
    def handler(request):
        calls.append(request)
        if len(calls)==1:return httpx.Response(200,json={'items':[]})
        if len(calls)==2:return httpx.Response(503)
        return httpx.Response(200,json={'items':[{'name':'camera','ready':True,'readers':[]}]})
    with httpx.Client(base_url='http://localhost',transport=httpx.MockTransport(handler)) as client:
        monkeypatch.setattr(client_network,'_media_client',lambda:client)
        monkeypatch.setattr(client_network,'_paths_expire',0)
        monkeypatch.setattr(client_network,'_paths_cache',{})
        for _ in range(4):
            assert camera_snapshot(state)['sources'][0]['ready'] is False
        assert len(calls)==1
        client_network.invalidate_paths()
        for _ in range(3):
            data=camera_snapshot(state)
            assert not data['media_ready'] and data['sources'][0]['ready'] is None
        assert len(calls)==2
        client_network.invalidate_paths()
        assert camera_snapshot(state)['sources'][0]['ready']


def test_ended_publisher_session_cleanup_is_idempotent(monkeypatch):
    monkeypatch.setattr(httpx,'request',lambda *a,**k:httpx.Response(404))
    path='/proxy/webrtc/phone-test/whep/3da3522d-8f35-410e-a703-a8ec3ca0e154'
    client=server.app.test_client()
    assert client.delete(path).status_code==204
    assert client.get(path).status_code==404
    assert client.delete('/proxy/webrtc/camera/whep/not-a-session').status_code==404


def test_heartbeats_do_not_restart_existing_viewers(monkeypatch):
    state=AppState()
    monkeypatch.setattr(server,'app_state',state)
    updates=[]
    monkeypatch.setattr(server,'emit_sources_update',lambda:updates.append('sources'))
    monkeypatch.setattr(server,'invalidate_paths',lambda:updates.append('invalidate'))
    payload={'source_id':'phone-demo','label':'Kitchen'}
    client=server.app.test_client()
    for _ in range(3):
        assert client.post('/api/sources/register',json=payload).status_code==200
    assert updates==['invalidate','sources']
    client.post('/api/sources/register',json={**payload,'media_connected':True})
    assert updates==['invalidate','sources']*2
