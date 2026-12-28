import json
import threading
from types import SimpleNamespace
from src import server
from shared.state import AppState
from services import tailnet


def setup_engine(monkeypatch, tmp_path, models):
    monkeypatch.chdir(tmp_path)
    state = AppState()
    monkeypatch.setattr(server, 'app_state', state)
    monkeypatch.setattr(server, 'analysis_thread', SimpleNamespace(analysis_lock=threading.Lock()))
    old = object()
    monkeypatch.setattr(server, 'inference_engine', SimpleNamespace(ollama_client=old))
    client = SimpleNamespace(get_models=lambda **kw: models)
    monkeypatch.setattr(server, 'create_inference_client', lambda *args: client)
    return state, old, client


def test_engine_switch_persists_and_replaces_client(monkeypatch, tmp_path):
    state, old, client = setup_engine(monkeypatch, tmp_path, ['vision'])
    response = server.app.test_client().post('/api/settings/engine', json={'backend':'vllm', 'model':'vision'})
    assert response.status_code == 200
    assert state.inference_backend == 'vllm'
    assert server.inference_engine.ollama_client is client
    assert json.loads((tmp_path/'temp/engine-settings.json').read_text()) == {'backend':'vllm','model':'vision'}


def test_unavailable_engine_preserves_settings(monkeypatch, tmp_path):
    state, old, _ = setup_engine(monkeypatch, tmp_path, [])
    before = state.scoring_model
    response = server.app.test_client().post('/api/settings/engine', json={'backend':'vllm','model':'missing'})
    assert response.status_code == 503
    assert state.scoring_model == before
    assert server.inference_engine.ollama_client is old
    assert not (tmp_path/'temp/engine-settings.json').exists()


def test_busy_engine_rejects_switch(monkeypatch, tmp_path):
    setup_engine(monkeypatch, tmp_path, ['vision'])
    server.analysis_thread.analysis_lock.acquire()
    assert server.app.test_client().post('/api/settings/engine', json={'backend':'vllm','model':'vision'}).status_code == 409


def test_tailnet_only_advertises_matching_private_route(monkeypatch):
    status = {'BackendState':'Running','Self':{'DNSName':'host.example.ts.net.'}}
    config = {'Web':{'host.example.ts.net:443':{'Handlers':{'/':{'Proxy':'http://127.0.0.1:5000'}}}}}
    monkeypatch.setenv('SERVICE_BIND','127.0.0.1:5000')
    monkeypatch.setattr(tailnet.subprocess,'check_output',lambda args, **kw: json.dumps(status if args[1]=='status' else config).encode())
    assert tailnet.get_share_status()['url'] == 'https://host.example.ts.net/join'
    config['AllowFunnel'] = {'host.example.ts.net:443':True}
    assert not tailnet.get_share_status()['ready']
    config.clear()
    assert not tailnet.get_share_status()['url']


def test_qr_requires_active_share(monkeypatch):
    monkeypatch.setattr(tailnet,'get_share_status',lambda: {'url':''})
    assert server.app.test_client().get('/api/share/qr.svg').status_code == 409
    monkeypatch.setattr(tailnet,'get_share_status',lambda: {'ready':True, 'url':'https://host.example.ts.net/join'})
    response = server.app.test_client().get('/api/share/qr.svg')
    assert response.status_code == 200
    assert b'<svg' in response.data


def profile_client(monkeypatch, tmp_path):
    state, old, client = setup_engine(monkeypatch, tmp_path, ['vision'])
    monkeypatch.setattr(server, 'prompt_store', server.PromptStore(tmp_path/'temp/prompt.json'))
    monkeypatch.setattr(server, 'decision_blocker', lambda s: None)
    draft = dict(mode='direct', category='vlm', scenarios=['pet'], epoch=state.analysis_epoch,
                 engine={'backend':'vllm','model':'vision'}, prompt='  Count cats  ')
    return state, old, client, draft, server.app.test_client()


def test_profile_applies_only_visible_fields_and_rejects_stale_tabs(monkeypatch,tmp_path):
    state, old, engine, draft, client = profile_client(monkeypatch,tmp_path)
    response = client.post('/api/settings/profile',json=draft)
    assert response.status_code == 200
    assert server.prompt_store.load().text == 'Count cats'
    assert server.inference_engine.ollama_client is engine
    assert response.json['status']['analysis_epoch'] == draft['epoch']+1
    assert client.post('/api/settings/profile',json={**draft,'prompt':'old'}).status_code == 409
    assert client.post('/api/settings/decisions',json=draft).status_code == 409
    direct = state.analysis_epoch
    local = dict(category='jev',mode='smolvlm',scenarios=['person','pet'],epoch=direct)
    assert client.post('/api/settings/profile',json={**local,'engine':draft['engine']}).status_code == 400
    state.auto_analyze = True
    result = client.post('/api/settings/profile',json={**local,'prompt':'ignored'})
    assert result.status_code == 200 and state.auto_analyze
    assert state.decision_settings == {'mode':'smolvlm','scenarios':['person','pet']}
    assert server.prompt_store.load().text == 'Count cats'
    assert server.inference_engine.ollama_client is engine


def test_profile_fails_without_partial_switch(monkeypatch,tmp_path):
    state, old, engine, draft, client = profile_client(monkeypatch,tmp_path)
    for change in [dict(mode=[]),dict(scenarios=[]),dict(category='jev'),dict(prompt=''),dict(epoch=None)]:
        assert client.post('/api/settings/profile',json={**draft,**change}).status_code == 400
    missing = {**draft,'engine':dict(backend='ollama',model='absent')}
    assert client.post('/api/settings/profile',json=missing).status_code == 503
    assert not (tmp_path/'temp/engine-settings.json').exists()
    assert state.analysis_epoch == draft['epoch']
    def fail_update(**kwargs):
        raise OSError('full disk')
    monkeypatch.setattr(server.prompt_store,'update',fail_update)
    assert client.post('/api/settings/profile',json=draft).status_code == 503
    assert not (tmp_path/'temp/decision-settings.json').exists()
    assert not (tmp_path/'temp/engine-settings.json').exists()
    assert server.inference_engine.ollama_client is old
    assert state.analysis_epoch == draft['epoch']


def test_cloud_profile_requires_pause_and_never_grants_consent(monkeypatch,tmp_path):
    state, _, _, draft, client = profile_client(monkeypatch,tmp_path)
    state.auto_analyze = True
    cloud = dict(mode='jev',category='jev',scenarios=['pet'],epoch=state.analysis_epoch)
    assert client.post('/api/settings/profile',json=cloud).status_code == 409
    assert state.auto_analyze
    assert client.post('/api/settings/profile',json={**cloud,'pause':True}).status_code == 200
    assert not state.auto_analyze and not state.cloud_consent and not state.cloud_sources


def test_custom_scenario_persistence_toggles_and_removal(monkeypatch,tmp_path):
    state, _, _, _, client = profile_client(monkeypatch,tmp_path)
    item = dict(id='user_a0123456789b', name='包裹', prompt='Is a package visible?')
    body = dict(mode='laya',category='jev',epoch=state.analysis_epoch,scenarios=['person',item['id']],custom_scenarios=[item])
    response = client.post('/api/settings/profile',json=body)
    assert response.status_code == 200
    assert response.json['status']['decision_settings']['custom_scenarios']==[dict(name=item['name'],id=item['id'])]
    assert item['prompt'] not in json.dumps(response.json['status'])
    quick = dict(mode='laya',scenarios=['person'],epoch=state.analysis_epoch)
    result = client.post('/api/settings/decisions',json=quick)
    assert result.status_code == 200
    file = tmp_path/'temp/decision-settings.json'
    assert json.loads(file.read_text())['custom_scenarios']==[item]
    assert client.post('/api/settings/profile',json=body).status_code == 409
    broken = dict(quick,epoch=state.analysis_epoch,category='jev',custom_scenarios=[dict(item,name='')])
    assert client.post('/api/settings/profile',json=broken).status_code == 400
    assert state.decision_settings['custom_scenarios']==[item]
    assert client.post('/api/settings/profile',json=dict(broken,custom_scenarios=[])).status_code == 200
    assert 'custom_scenarios' not in json.loads(file.read_text())


def test_preset_persists_across_cards_and_provider_branches(monkeypatch,tmp_path):
    state, _, _, vlm, client = profile_client(monkeypatch,tmp_path)
    body = dict(mode='smolvlm', category='jev', epoch=state.analysis_epoch, scenarios=['smoke'], smoothing='quick', score_threshold=76)
    file = tmp_path/'temp/decision-settings.json'
    status=client.post('/api/settings/profile',json=body).json['status']
    assert status['decision_window']==[5,2]
    assert status['decision_settings']['score_threshold']==76
    assert json.loads(file.read_text())['smoothing']=='quick'
    quick = dict(mode='smolvlm', scenarios=['person'], epoch=state.analysis_epoch)
    assert client.post('/api/settings/decisions',json=quick).status_code==200
    assert state.decision_settings['smoothing']=='quick'
    assert client.post('/api/settings/profile',json=dict(vlm,epoch=state.analysis_epoch)).status_code==200
    assert state.decision_settings['smoothing']=='quick'
    assert client.get('/api/settings/decisions').json['settings']['score_threshold']==76
    assert json.loads(file.read_text())['score_threshold']==76
    for bad in [dict(smoothing='x'),dict(trigger_rules={}),dict(score_threshold=101)]:
        update={**body,**bad,'epoch':state.analysis_epoch}
        for path in ['profile','decisions']:
            assert client.post('/api/settings/'+path,json=update).status_code==400
    assert json.loads(file.read_text())['smoothing']=='quick'
    assert client.post('/api/analysis/trigger-preview',json={}).status_code==404


def test_monitor_prompt_change_does_not_overwrite_a_newer_profile(monkeypatch,tmp_path):
    state, _, _, draft, client = profile_client(monkeypatch,tmp_path)
    saved = client.post('/api/settings/profile',json=draft).json
    epoch = saved['status']['analysis_epoch']
    assert client.post('/api/prompt/update',json=dict(text='old',epoch=epoch-1)).status_code == 409
    assert server.prompt_store.load().text == 'Count cats'
    assert client.post('/api/prompt/update',json=dict(text='  有沒有包裹？  ',epoch=epoch)).status_code == 200
    assert server.prompt_store.load().text == '有沒有包裹？'
    state.decision_settings['mode'] = 'describe'
    assert client.post('/api/prompt/update',json=dict(text='old',epoch=state.analysis_epoch)).status_code == 409
    assert server.prompt_store.load().text == '有沒有包裹？'


def test_prompt_cards_persist_without_switching_modes_or_overwriting_active_prompt(monkeypatch,tmp_path):
    state, _, _, draft, client = profile_client(monkeypatch,tmp_path)
    assert client.post('/api/settings/profile',json=draft).status_code == 200
    epoch = state.analysis_epoch
    name = 'Front porch'
    item = dict(name=name, text='Is a parcel visible?\nCheck the front door.')
    def submit(**data):
        return client.post('/api/prompt/cards',json=data)
    assert submit(action='add', **item).json['cards'] == [item]
    assert submit(action='add', name='front  PORCH', text='Other').status_code == 400
    assert submit(action='add', name='Other', text=item['text']).status_code == 400
    for invalid in ['',None,9,'a'*1001]:
        assert submit(action='add', name='Other', text=invalid).status_code == 400
    assert submit(action='add', name='a'*25, text='Other').status_code == 400
    assert submit(action='not-a-command').status_code == 400
    row = dict(name='Window',text='X'*1000)
    assert submit(action='edit', previous=item, **row).json['cards'] == [row]
    assert submit(action='remove', previous=item).status_code == 409
    monkeypatch.setattr(server,'prompt_store',server.PromptStore(server.prompt_store.path))
    assert client.get('/api/prompt/history').json['cards'] == [row]
    assert submit(action='remove',previous=row).json['cards'] == []
    assert state.decision_settings['mode']=='direct' and state.analysis_epoch==epoch
    assert server.prompt_store.load().text=='Count cats'
    assert client.get('/api/prompt/history').json['history'][0]=='Count cats'
