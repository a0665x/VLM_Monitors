"""Current Flask/Socket.IO service contract used by both web clients.

The retired Gradio class is not part of the supported entry points.
"""
from types import SimpleNamespace
import time
from pathlib import Path

import numpy as np
import pytest
from flask import Flask

from src import server
from services.accounts import init_accounts
from services.archive import init_archive
from services.mobile import register_client_api
from services import client_network, tailnet
from services.prompts import PromptStore
from shared.state import AppState


@pytest.fixture
def service(tmp_path,monkeypatch):
    monkeypatch.chdir(tmp_path)
    for key in ('AUTH_PUBLIC_URL','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','TYPESAFE_API_KEY'):
        monkeypatch.delenv(key,raising=False)
    app=Flask('platform',static_folder=str(Path(__file__).resolve().parents[2]/'static'))
    app.testing=True
    state=AppState()
    accounts=init_accounts(app,tmp_path/'private')
    register_client_api(app,lambda:state)
    archive=init_archive(app,accounts,lambda _:None,lambda:state.sources,directory=tmp_path/'recordings',start=False)
    monkeypatch.setattr(server,'app_state',state)
    monkeypatch.setattr(server,'prompt_store',PromptStore(tmp_path/'prompt.json'))
    monkeypatch.setattr(server,'analysis_thread',None)
    monkeypatch.setattr(server,'emit_inference_stream_update',lambda *args:None)
    monkeypatch.setattr(server,'broadcast_status',lambda *args:None)
    monkeypatch.setattr(client_network,'live_paths',lambda:{'camera':{'readers':[{}]}})
    monkeypatch.setattr(tailnet,'get_share_status',lambda:{'ready':False})
    for route,handler,method in [
        ('/api/status',server.get_status,'GET'),
        ('/api/prompt/current',server.get_current_prompt,'GET'),
        ('/api/prompt/update',server.update_prompt,'POST'),
        ('/api/prompt/history',server.get_prompt_history,'GET'),
        ('/api/analysis/auto',server.toggle_auto_analysis,'POST'),
    ]:
        app.add_url_rule(route,view_func=handler,methods=[method])
    client=app.test_client()
    csrf=client.get('/auth/status').json['csrf']
    credentials={'email':'fixture@example.invalid','password':'private-test-account'}
    response=client.post('/auth/setup',json={**credentials,'code':accounts.setup_token},
                         headers={'X-CSRF-Token':csrf})
    assert response.status_code==200
    auth=client.get('/auth/status').json
    return SimpleNamespace(client=client,accounts=accounts,credentials=credentials,state=state,
                           archive=archive,uid=auth['user']['id'],headers={'X-CSRF-Token':auth['csrf']})


def test_admin_can_choose_analysis_criteria_and_analyze_a_fresh_frame(service):
    client=service.client
    assert client.get('/api/v1/session').json['can_select_ai']
    contract=client.get('/api/v1/cameras').json
    assert contract['api_version']==1
    camera,=contract['sources']
    assert camera['ready'] and camera['viewers']==1
    assert camera['playback']['whep']=='/proxy/webrtc/camera/whep'
    assert client.get('/api/prompt/current').json['version']==1
    prompt='Watch for a person in the doorway.'
    result=client.post('/api/prompt/update',json={'text':prompt},headers=service.headers)
    assert result.json['prompt']['version']==2
    assert client.get('/api/prompt/history').json['history'][0]==prompt
    assert client.post('/api/analysis/auto',json={'enabled':True},headers=service.headers).status_code==200
    assert client.get('/api/status').json['auto_analyze']
    state=service.state
    state.latest_frame=np.zeros((20,20,3),np.uint8)
    state.latest_frame_at=time.time()

    async def inference(**kwargs):
        assert kwargs['frame'].preview_bytes.startswith(b'\xff\xd8')
        return None,SimpleNamespace(risk=False,confidence=.25,explanation='Empty doorway.',
                                    latency_ms=8,model='test-only'),None

    worker=server.AnalysisThread(state,SimpleNamespace(process_next_frame=inference))
    assert worker._analyze()
    assert client.get('/api/v1/cameras').json['analysis']['last_inference_text']=='Empty doorway.'
    client.post('/api/analysis/auto',json={'enabled':False},headers=service.headers)
    assert not client.get('/api/status').json['auto_analyze']


def test_client_records_its_own_source_and_logout_revokes_playback(service):
    c=service.client
    source=service.state.local_source_id
    assert c.post('/api/archive/config',headers=service.headers,json={'source_id':source,'enabled':True}).status_code==200
    now=time.time()
    service.archive.sample(service.uid,source,np.zeros((36,64,3),np.uint8),now)
    assert c.get('/api/archive').json['usage']['n']==1
    query={'source_id':source,'start':now-10,'end':now+10}
    frame=c.get('/api/archive/playback',query_string=query).json['frames'][0]['id']
    assert c.get('/api/archive/frame/'+frame).mimetype=='image/jpeg'
    c.post('/auth/logout',headers=service.headers)
    for url in ('/api/archive/frame/'+frame,'/api/status','/api/v1/cameras','/proxy/webrtc/camera/whep'):
        assert c.get(url).status_code==401


def test_successful_signins_do_not_consume_the_failed_attempt_allowance(service):
    c=service.client
    token=service.headers
    assert c.post('/auth/login',json={},headers=token).status_code==401
    for _ in range(11):
        assert c.post('/auth/login',json=service.credentials,headers=token).status_code==200
        token={'X-CSRF-Token':c.get('/auth/status').json['csrf']}
    for _ in range(9):
        assert c.post('/auth/login',json={},headers=token).status_code==401
    assert c.post('/auth/login',json={},headers=token).status_code==429
