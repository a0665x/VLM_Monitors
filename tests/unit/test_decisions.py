import asyncio
import copy
import sys
import threading
from types import SimpleNamespace
import pytest
from src import server
from shared.state import AppState
from services.decisions import validate_results, validate_settings


@pytest.mark.parametrize('device,native,expected', [
    ('cpu', False, 'fp32'), ('cuda', False, 'fp32'), ('cuda', True, 'bf16'),
])
def test_smolvlm_uses_native_precision_without_losing_cuda(monkeypatch, device, native, expected):
    from scripts import smolvlm_model as model

    cuda = SimpleNamespace(is_available=lambda: True,
                           is_bf16_supported=lambda including_emulation=True: native or including_emulation)
    monkeypatch.setitem(sys.modules, 'torch', SimpleNamespace(cuda=cuda, set_num_threads=lambda _: None))
    def agent(path, device, dtype):
        return SimpleNamespace(device=device, dtype=dtype, model=SimpleNamespace(encode_images=None,encoder=SimpleNamespace(forward=lambda image_hidden_states:None)))
    monkeypatch.setitem(sys.modules, 'laya_vision_ref.vlm', SimpleNamespace(VLMAgent=agent))
    monkeypatch.setattr(model, 'ready', lambda _: True)
    monkeypatch.setattr(sys, 'path', sys.path.copy())
    monkeypatch.setenv('LAYA_DEVICE', device)
    monkeypatch.setenv('HF_HUB_OFFLINE', '1')
    monkeypatch.setenv('TRANSFORMERS_VERBOSITY', 'error')
    loaded = model.load.__wrapped__()
    assert (loaded.device, loaded.dtype) == (device, expected)


def result():
    return {'person': {'state': 'present', 'probabilities': {'present': .8, 'absent': .1, 'unknown': .1}}}


@pytest.mark.parametrize('data', [None, {}, {'mode':'other'}, {'mode':'parallel_decision','scenarios':[]}, {'mode':'direct','scenarios':['custom']}, {'mode':'direct','scenarios':['person','person']}])
def test_reject_invalid_selection(data):
    with pytest.raises(ValueError): validate_settings(data)


@pytest.mark.parametrize('value', [float('nan'),float('inf'),-1,2,True])
def test_reject_invalid_probabilities(value):
    data=result();data['person']['probabilities']['present']=value
    with pytest.raises(ValueError):validate_results(data,['person'])


def test_distribution_and_identity_validation():
    assert validate_results(result(),['person'])==result()
    with pytest.raises(ValueError):validate_results(result(),['fire'])
    data=result();data['person']['probabilities']['present']=.2
    with pytest.raises(ValueError):validate_results(data,['person'])
    data=result();data['person']['state']='absent'
    with pytest.raises(ValueError):validate_results(data,['person'])


def test_mode_atomic_switch_and_busy(monkeypatch,tmp_path):
    monkeypatch.chdir(tmp_path)
    state=AppState();state.decision_history=[{'old':True}]
    monkeypatch.setattr(server,'app_state',state)
    lock=threading.Lock()
    monkeypatch.setattr(server,'analysis_thread',SimpleNamespace(analysis_lock=lock))
    monkeypatch.setattr(server,'decision_health',lambda:{'ready':False})
    client=server.app.test_client();payload={'mode':'parallel_decision','scenarios':['person']}
    assert client.post('/api/settings/decisions',json=payload).status_code==503
    assert state.decision_settings['mode']=='direct'
    monkeypatch.setattr(server,'decision_health',lambda:{'ready':True})
    with lock: assert client.post('/api/settings/decisions',json=payload).status_code==409
    assert client.post('/api/settings/decisions',json=payload).status_code==200
    assert state.decision_settings==payload and state.decision_history==[]
    assert (tmp_path/'temp/decision-settings.json').exists()


def test_parallel_result_history_and_no_alerts(monkeypatch):
    state=AppState();state.decision_settings={'mode':'parallel_decision','scenarios':['person']}
    engine=SimpleNamespace(ollama_client=object())
    thread=server.AnalysisThread(state,engine)
    calls=[]
    async def classify(*args):
        return {'results':result(),'observations':'A person is visible.','vision_model':'vision', 'decision_model':'text','vision_ms':10,'decision_ms':2,'total_ms':12,'calibrated':False}
    async def alert(): calls.append('alert')
    monkeypatch.setattr(thread,'classify',classify)
    monkeypatch.setattr(thread,'_check_alert',alert)
    frame=SimpleNamespace(id='f1',timestamp='2026-09-26T01:00:00Z',preview_bytes=b'jpeg')
    asyncio.run(thread._run_inference(frame,0))
    assert state.decision_result['results']==result()
    assert state.decision_history[0]['frame_id']=='f1'
    assert not state.risk_binary and not calls
    state.analysis_epoch=1
    asyncio.run(thread._run_inference(frame,0))
    assert len(state.decision_history)==1


def test_classifier_failure_not_a_negative_decision(monkeypatch):
    state=AppState();state.decision_settings={'mode':'parallel_decision','scenarios':['person']}
    thread=server.AnalysisThread(state,SimpleNamespace(ollama_client=object()))
    state.auto_analyze=True
    async def fail(*args):raise ValueError('model unavailable')
    monkeypatch.setattr(thread,'classify',fail)
    asyncio.run(thread._run_inference(SimpleNamespace(preview_bytes=b'jpeg'),0))
    assert state.last_inference_error=='model unavailable'
    assert not state.auto_analyze
    assert state.decision_result is None and state.decision_history==[]


def test_unknown_evidence_abstains_without_fake_probabilities():
    from services.decisions import extract_evidence
    assert extract_evidence('person: PRESENT, visible face\nfire: UNKNOWN',['person','fire','smoke']) == {'person':'PRESENT, visible face','fire':None,'smoke':None}
    payload={'fire':{'state':'unknown','probabilities':None,'abstained':True}}
    assert validate_results(payload,['fire'])==payload
    payload['fire']['state']='absent'
    with pytest.raises(ValueError):validate_results(payload,['fire'])


def test_offline_classifier_blocks_start_without_vision(monkeypatch):
    state=AppState();state.decision_settings={'mode':'parallel_decision','scenarios':['person','fire']}
    monkeypatch.setattr(server,'app_state',state)
    monkeypatch.setattr(server,'decision_health',lambda:{'ready':False})
    monkeypatch.setattr(server,'analysis_thread',SimpleNamespace())
    client=server.app.test_client()
    assert client.post('/api/analysis/trigger').status_code==503
    assert client.post('/api/analysis/auto',json={'enabled':True}).status_code==503
    assert not state.auto_analyze


def test_preflight_failure_never_generates_vision(monkeypatch):
    from services import decisions
    class Offline:
        def __init__(self,**kwargs):pass
        async def __aenter__(self):return self
        async def __aexit__(self,*args):pass
        async def get(self,*args):raise decisions.httpx.ConnectError('offline')
    monkeypatch.setattr(decisions.httpx,'AsyncClient',Offline)
    with pytest.raises(ValueError,match='Classifier unavailable'):
        asyncio.run(decisions.analyze_frame(object(),'vision',b'jpeg',['person']))


def test_idle_release_waits_and_skips_active_monitor(monkeypatch):
    state=AppState();calls=[];clock=[1000.0]
    monkeypatch.setattr(server.time,'monotonic',lambda:clock[0])
    thread=server.AnalysisThread(state,SimpleNamespace(ollama_client=SimpleNamespace(unload_model=lambda model:calls.append(model))))
    state.inference_backend='ollama';thread.last_model_use=1000;thread.model_idle_seconds=300
    clock[0]=1299;thread.release_idle_models();assert calls==[]
    clock[0]=1301;state.auto_analyze=True;thread.release_idle_models();assert calls==[]
    thread.set_auto_analyze(False)
    thread.release_idle_models();assert calls==[]  # Stopping starts a new grace period.
    clock[0]=1602;state.analysis_running=True;thread.release_idle_models();assert calls==[]
    state.analysis_running=False
    thread.analysis_lock.acquire();thread.release_idle_models();assert calls==[];thread.analysis_lock.release()
    thread.release_idle_models();assert calls==[state.scoring_model]
    thread.release_idle_models();assert calls==[state.scoring_model]  # Unload once.
    assert not thread.analysis_lock.locked()


def test_new_analysis_extends_idle_deadline(monkeypatch):
    state=AppState();calls=[];clock=[1000.0]
    monkeypatch.setattr(server.time,'monotonic',lambda:clock[0])
    thread=server.AnalysisThread(state,SimpleNamespace(ollama_client=SimpleNamespace(unload_model=lambda model:calls.append(model))))
    thread.model_idle_seconds=300;thread.last_model_use=1000
    clock[0]=1250
    monkeypatch.setattr(server,'get_frame_for_selected_source',lambda state:None)
    monkeypatch.setattr(thread,'_emit_status_update',lambda:None)
    monkeypatch.setattr(server,'emit_inference_stream_update',lambda *args:None)
    thread._analyze()
    assert thread.last_model_use==1250 and calls==[]
    clock[0]=1500;thread.release_idle_models();assert calls==[]
    clock[0]=1551;thread.release_idle_models();assert calls==[state.scoring_model]


def test_ollama_laya_only_receives_text_and_abstains_on_missing_evidence(monkeypatch):
    import httpx, json
    from services import ollama_decisions
    monkeypatch.setenv('OLLAMA_BASE_URL','http://127.0.0.1:11434')
    def reply(request):
        body = json.loads(request.content)
        assert request.url.path == '/v1/systemone'
        assert request.url.host == '127.0.0.1'
        assert 'person: PRESENT, a person visible' in body['questions']['person']['instructions']
        assert 'person visible' not in body['questions']['pet']['instructions']
        assert 'image' not in body and 'images' not in body
        assert set(body['questions']) == {'person','pet','fire'}
        answer = dict(choice='present', probabilities=result()['person']['probabilities'])
        return httpx.Response(200,json={'answers':{'person':answer,'pet':answer,'fire':answer}})
    out=asyncio.run(ollama_decisions.classify('person: PRESENT, a person visible\nfire: ABSENT clear air',['person','pet','fire'],
                                              transport=httpx.MockTransport(reply)))
    assert out['results']['person']['state']=='present'
    assert out['results']['pet']['abstained']
    assert out['results']['fire']['abstained']  # Conflicting text and model result


@pytest.mark.parametrize('version,tags,ready',[('0.21.0',True,False),('0.40.0',True,False),('0.40.4',False,False),('0.41.2',True,True)])
def test_ollama_laya_version_and_model_gate(monkeypatch,version,tags,ready):
    import httpx
    from services import ollama_decisions
    monkeypatch.setattr(ollama_decisions, "bundled_status", lambda: None)
    def reply(request):
        if request.url.path=='/api/version':
            return httpx.Response(200,json=dict(version=version))
        return httpx.Response(200,json={'models':[{'name':'laya:latest'}] if tags else []})
    factory=httpx.Client
    monkeypatch.setattr(httpx,'Client',lambda **kw:factory(**kw,transport=httpx.MockTransport(reply)))
    monkeypatch.setenv('OLLAMA_BASE_URL','http://127.0.0.1:11434')
    assert ollama_decisions.status()['ready'] is ready
    monkeypatch.setenv('OLLAMA_BASE_URL','https://remote.invalid')
    assert not ollama_decisions.status()['ready']


def test_bundled_ollama_only_accepts_local_systemone_service(monkeypatch):
    import httpx
    from services import ollama_decisions, visual_decisions
    observed = []
    def reply(request):
        observed.append(str(request.url))
        return httpx.Response(200,json={'ollama_laya':dict(method='ollama_systemone',
                                ready=True,loaded=False,version='0.40.26')})
    factory=httpx.Client
    monkeypatch.setattr(httpx,'Client',lambda **kw:factory(**kw,transport=httpx.MockTransport(reply)))
    monkeypatch.setenv('OLLAMA_BASE_URL','https://remote.invalid')
    provider = ollama_decisions.status()
    assert provider['bundled'] and not provider['loaded'] and provider['ready']
    assert observed==[visual_decisions.LAYA_URL+'/health']


def test_ollama_laya_observer_separates_image_from_decision_text(monkeypatch):
    from services import ollama_decisions, decisions
    observations = 'person: PRESENT One person'
    async def generate(**kw):
        assert kw['image_bytes']==b'jpeg'
        return SimpleNamespace(text=observations)
    async def classify(text, selected):
        assert text==observations and selected==['person']
        return dict(results=result(),model='laya:latest',elapsed_ms=100)
    monkeypatch.setattr(ollama_decisions,'status',lambda:dict(ready=True,bundled=True))
    monkeypatch.setattr(ollama_decisions,'classify_bundled',classify)
    output=asyncio.run(decisions.analyze_frame(SimpleNamespace(generate=generate),'vision',b'jpeg',
                                               ['person'],ollama_laya=True))
    assert output['method']=='ollama_systemone'
    assert output['vision_model']=='vision' and output['decision_model']=='laya:latest'


def test_image_questions_are_model_specific_and_keep_custom_text():
    from services.decisions import scenario_questions
    previous = scenario_questions()
    row = dict(id='user_a0123456789b', name='室內物品', prompt='Are there objects on the table?')
    questions = scenario_questions([row], mode='smolvlm')
    assert questions[row['id']] == row['prompt']
    assert 'puppy' in questions['pet'] and 'kitten' in questions['pet']
    assert 'squeezed eyes' in questions['baby']
    assert {k for k, v in previous.items() if questions[k] != v} == {'pet', 'baby', 'person'}
    questions['pet'] = 'changed by caller'
    assert 'puppy' in scenario_questions(mode='smolvlm')['pet']
    assert scenario_questions(mode='laya') == scenario_questions() == previous
    assert row['id'] not in previous


def test_custom_names_conditions_ids_and_bounds():
    from services.decisions import SCENARIOS, active_custom, scenario_questions
    row = dict(id='user_a0123456789b',name='  紅色 方塊 ',prompt='Is a red box visible?')
    base = dict(mode='laya',scenarios=['pet',row['id']])
    settings = validate_settings({**base,'custom_scenarios':[row]})
    assert settings['custom_scenarios'][0]['name']=='紅色 方塊'
    assert row['id'] not in SCENARIOS
    assert scenario_questions(**active_custom(settings))[row['id']]==row['prompt']
    assert not active_custom({**settings,'scenarios':['pet']})
    invalid = [None, [], ['bad'], [row,row], [dict(row,id='pet')], [dict(row,name='煙霧警示')],
               [dict(row,prompt='  ')], [dict(row,name='x'*25)], [dict(row,prompt='x'*241)],
               [row,dict(row,id='user_abcdef012345',name='紅色  方塊')],
               [dict(row,id=f'user_{i:012x}',name=str(i)) for i in range(13)]]
    for items in invalid:
        with pytest.raises(ValueError):
            validate_settings({**base,'custom_scenarios':items})


def test_image_features_reach_multimodal_encoder(monkeypatch):
    from scripts.smolvlm_model import connect_image_features
    monkeypatch.setitem(sys.modules, 'transformers.modeling_outputs',
                        SimpleNamespace(BaseModelOutputWithPooling=SimpleNamespace))
    hooks = []
    encoder = SimpleNamespace(
        forward=lambda mm_encoder_outputs=None, **kwargs: None,
        register_forward_pre_hook=lambda fn, with_kwargs: hooks.append(fn))
    connect_image_features(encoder)
    features = object()
    _, kwargs = hooks[0](encoder, (), dict(image_hidden_states=features, input_ids=3))
    assert kwargs['mm_encoder_outputs']['image'].pooler_output is features
    assert 'image_hidden_states' not in kwargs and kwargs['input_ids']==3
    with pytest.raises(RuntimeError):
        connect_image_features(SimpleNamespace(forward=lambda **kwargs: None))
