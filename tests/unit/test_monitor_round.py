"""Mixed-camera rounds with no hardware, cloud or live services."""
import asyncio
from types import SimpleNamespace
import time

import numpy as np
import src.server as server
from services.analysis import AnalysisWorker, visual_decisions
from shared.state import AppState


def site(mode):
    state=AppState()
    state.auto_analyze=state.continuous_analysis=True
    state.decision_settings={'mode':mode,'scenarios':['person']}
    state.latest_frame=np.zeros((16,16,3),np.uint8)
    state.latest_frame_at=time.time()
    state.sources['phone']={'id':'phone','status':'online'}
    phone=SimpleNamespace(rgb=state.latest_frame.copy(),stamp=state.latest_frame_at)
    archive=SimpleNamespace(frame_provider=SimpleNamespace(snapshot=lambda sid:(phone.rgb,phone.stamp)))
    worker=AnalysisWorker(state,None,archive_provider=lambda:archive)
    return state,phone,worker


def test_fixed_mode_takes_both_fresh_frames_before_first_inference(monkeypatch):
    state,phone,worker=site('laya')
    calls=[]
    original=phone.rgb
    async def infer(cap,epoch):
        calls.append((cap.source,cap.rgb,cap.timestamp))
        if cap.source=='agx-local':
            phone.rgb=original.copy()
            phone.stamp=time.time()
    monkeypatch.setattr(worker,'_run_inference',infer)
    worker._analyze()
    assert [c[0] for c in calls]==['agx-local','phone']
    assert calls[1][1] is original and calls[0][2]==calls[1][2]
    worker._analyze()
    worker._analyze()
    assert len(calls)==3 and calls[-1][1] is phone.rgb
    state.sources['phone']['status']='offline'
    phone.stamp=time.time()
    worker._analyze()
    assert len(calls)==3


def test_jev_round_concurrent_explicit_cameras_only(monkeypatch):
    state,phone,worker=site('jev')
    state.sources['later']={'id':'later','status':'online'}
    monkeypatch.setattr(server,'app_state',state)
    with server.app.test_request_context(json=dict(cloud_source_id='agx-local',cloud_epoch=0,
                                                    cloud_sources=['agx-local','phone'])):
        assert server.cloud_consent(automatic=True)
    running=[]
    peak=[]
    async def infer(mode,image,scenarios):
        assert mode=='jev' and scenarios==['person']
        running.append(1)
        peak.append(len(running))
        await asyncio.sleep(.001)
        running.pop()
        return dict(vision_model='Fixture',observations='test',results={'person':{'state':'absent'}},total_ms=12)
    monkeypatch.setattr(visual_decisions,'evaluate',infer)
    worker._analyze()
    assert peak==[1,2]
    assert set(state.source_results)=={'agx-local','phone'} and state.decision_result['source_id']=='agx-local'
    state.sources['phone']=dict(state.sources['phone'])
    phone.stamp=time.time()
    worker._analyze()
    assert peak==[1,2]


def test_local_resume_is_single_use_and_cannot_start_cloud(tmp_path,monkeypatch):
    state=AppState()
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(server,'decision_blocker',lambda _:None)
    flag=tmp_path/'temp'/'resume-laya-once'
    flag.parent.mkdir()
    worker=AnalysisWorker(state,None)
    for mode,delta,expected in [('jev',120,False),('laya',-1,False),('laya',60,True)]:
        flag.write_text(str(int(time.time())+delta))
        state.decision_settings['mode']=mode
        server.resume_local_analysis(state,worker)
        assert not flag.exists()
        assert state.auto_analyze is expected and state.continuous_analysis is expected
    worker.set_auto_analyze(False)
    server.resume_local_analysis(state,worker)
    assert not state.auto_analyze


def test_laya_restart_keeps_configured_delay_only_when_requested(tmp_path, monkeypatch):
    state = AppState()
    state.decision_settings['mode'] = 'laya'
    state.analysis_interval = 5
    state.continuous_analysis = False
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(server, 'decision_blocker', lambda _: None)
    flag = tmp_path / 'temp' / 'resume-laya-once'
    flag.parent.mkdir()
    worker = AnalysisWorker(state, None)
    for delta, suffix, expected in [(-1, ' keep-timing', False), (60, ' invalid', False), (60, ' keep-timing', True)]:
        flag.write_text(str(int(time.time()) + delta) + suffix)
        server.resume_local_analysis(state, worker)
        assert not flag.exists()
        assert state.auto_analyze is expected
        assert not state.continuous_analysis and state.analysis_interval == 5


def test_smolvlm_resume_is_single_use_and_requires_exact_ready_model(tmp_path,monkeypatch):
    state=AppState()
    monkeypatch.chdir(tmp_path)
    flag=tmp_path/'temp'/'resume-smolvlm-once'
    flag.parent.mkdir()
    worker=AnalysisWorker(state,None)
    for mode,delta,blocker,expected in [
            ('laya',60,None,False), ('jev',60,None,False), ('direct',60,None,False),
            ('smolvlm',-1,None,False), ('smolvlm',60,'offline',False), ('smolvlm',60,None,True)]:
        monkeypatch.setattr(server,'decision_blocker',lambda _:blocker)
        flag.write_text(str(int(time.time())+delta))
        state.decision_settings['mode']=mode
        server.resume_local_analysis(state,worker)
        assert not flag.exists()
        assert state.auto_analyze is expected and state.continuous_analysis is expected
    worker.set_auto_analyze(False)
    server.resume_local_analysis(state,worker)
    assert not state.auto_analyze


def test_batched_reader_offsets_only_tokens_after_image():
    from scripts.laya_batch import _prompt
    def prompt(*args,**kwargs):
        return [10,11,12,13,14,15],{'state':(1,4),'question':(0,1),'options':[(4,6)]}
    mock=SimpleNamespace(dc=SimpleNamespace(build_prompt=prompt),pad_id=12,tok=None,
                         cfg={'max_len':20,'opt_max_tokens':8})
    ids,visual,question,choices=_prompt(mock,None,{},3)
    assert ids[visual]==[11,12,12,12,13] and ids[question]==[10] and ids[choices[0]]==[14,15]


def test_custom_result_is_scored_and_archived_under_capture_name(monkeypatch):
    state,_,worker=site('laya')
    key='user_111111111111'
    item=dict(id=key,name='包裹',prompt='Is a package at the door?')
    off=dict(id='user_222222222222',name='車輛',prompt='Is a car parked?')
    state.decision_settings.update(scenarios=[key],custom_scenarios=[item,off])
    calls=[];hits=[];events=[]
    async def evaluate(mode,image,ids,*,custom_scenarios):
        calls.append((ids,custom_scenarios))
        return dict(vision_model='fixture',observations='包裹',total_ms=42,
                    results={key:dict(state='present',probabilities=dict(present=.9,absent=.1,unknown=0))})
    monkeypatch.setattr(visual_decisions,'evaluate',evaluate)
    archive=SimpleNamespace(timeline=SimpleNamespace(record_confirmed=lambda *args:hits.append({k:v.peak for k,v in args[-1].items()})),
                            record_event=lambda *args,**kwargs:events.append((args[1],kwargs['details'])))
    worker.archive_provider=lambda:archive
    worker._analyze()
    assert calls==[([key],[item])]
    assert key in state.decision_result['results']
    assert not hits and not events and not state.source_results['agx-local']['triggers']
    assert state.decision_result['triggers'][key]['hits']==1
    state.latest_frame_at=time.time()
    worker._analyze()
    assert not hits and not events and not state.source_results['agx-local']['triggers']
    state.latest_frame_at=time.time()
    worker._analyze()
    assert state.source_results['agx-local']['triggers']==[key]
    item['name']='新名稱'
    assert hits==[{'custom:包裹':.9}]
    assert events[0][0]==['custom:包裹'] and 'custom:包裹' in events[0][1]['results']
    assert item['prompt'] not in str(events)


def test_pending_profile_gets_next_frame_boundary():
    state,_,worker=site('laya')
    with worker.profile_waiting:
        assert not worker.acquire_profile()
        assert not worker._analyze()
        assert not state.analysis_running
    assert worker.acquire_profile()
    worker.analysis_lock.release()


def test_direct_resume_only_for_same_local_model(tmp_path,monkeypatch):
    import json
    state=AppState()
    worker=AnalysisWorker(state,None)
    state.inference_backend='ollama'
    state.scoring_model='qwen3.5:latest'
    monkeypatch.chdir(tmp_path)
    flag=tmp_path/'temp'/'resume-local-vlm-once'
    flag.parent.mkdir()
    for mode,host,model,delta,expected in [
            ('jev','127.0.0.1',state.scoring_model,60,False),('direct','remote',state.scoring_model,60,False),
            ('direct','127.0.0.1','other',60,False),('direct','127.0.0.1',state.scoring_model,-1,False),
            ('direct','127.0.0.1',state.scoring_model,60,True)]:
        state.decision_settings['mode']=mode
        monkeypatch.setenv('OLLAMA_BASE_URL',f'http://{host}:11434')
        flag.write_text(json.dumps(dict(expires=int(time.time())+delta,model=model)))
        server.resume_local_analysis(state,worker)
        assert not flag.exists() and state.auto_analyze is expected
    assert state.continuous_analysis
    worker.set_auto_analyze(False)
    state.continuous_analysis = False
    state.analysis_interval = 9
    flag.write_text(json.dumps(dict(expires=int(time.time())+60,model=state.scoring_model,keep_timing=True)))
    server.resume_local_analysis(state,worker)
    assert state.auto_analyze and not state.continuous_analysis and state.analysis_interval == 9
    worker.set_auto_analyze(False)
    state.decision_settings['mode'] = 'describe'
    for mode in ['direct', 'describe']:
        flag.write_text(json.dumps(dict(expires=int(time.time())+60, model=state.scoring_model,
                                        mode=mode, keep_timing=True)))
        server.resume_local_analysis(state, worker)
        assert state.auto_analyze is (mode=='describe') and not state.continuous_analysis


def test_smoke_confirmation_reopens_only_after_real_breaks(monkeypatch):
    state,_,worker=site('smolvlm')
    state.decision_settings.update(scenarios=['smoke'])
    calls=[]
    archive=SimpleNamespace(record_event=lambda *args,**kwargs:calls.append(args[1]))
    worker.archive_provider=lambda:archive
    async def evaluate(mode,image,ids):
        return dict(vision_model='fixture',observations='test',total_ms=280,
                    results={'smoke':dict(state='present' if score>=.5 else 'absent',probabilities=dict(present=score,absent=1-score,unknown=0))})
    monkeypatch.setattr(visual_decisions,'evaluate',evaluate)
    stamp=time.time()-.5
    def run(*values):
        nonlocal stamp,score
        for score in values:
            stamp+=.01
            state.latest_frame_at=stamp
            worker._analyze()
    score=0
    run(.14,.81,.80)
    assert not calls
    run(.85,.92,.53,.85,.86,.89)
    assert calls==[['smoke']]
    assert state.decision_result['triggers']['smoke']['active']
    state.analysis_epoch+=1
    run(.90,.91)
    assert not state.source_results['agx-local']['triggers']
    state.sources['agx-local']=dict(state.sources['agx-local'])
    run(.88,.81)
    assert len(calls)==1
    run(.8)
    assert calls==[['smoke'],['smoke']]


def test_phone_join_mid_round_shares_questions_and_keeps_its_own_window(monkeypatch):
    state,phone,worker=site('smolvlm')
    monkeypatch.setattr(server,'app_state',state)
    state.sources.pop('phone')
    state.decision_settings.update(scenarios=['person','smoke'])
    phone.rgb.fill(240)
    epoch=state.analysis_epoch
    calls=[]
    async def infer(mode,image,scenarios):
        import cv2
        assert mode=='smolvlm' and scenarios==['person','smoke']
        remote=cv2.imdecode(np.frombuffer(image,np.uint8),cv2.IMREAD_COLOR).mean()>100
        calls.append(bool(remote))
        if len(calls)==1:
            server.upsert_remote_source('phone','Phone')
        return dict(vision_model='Fixture',observations='test',total_ms=42,
                    results={key:dict(state='present' if remote==(key=='smoke') else 'absent',
                                      probabilities={'present':.9 if remote==(key=='smoke') else .1}) for key in scenarios})
    monkeypatch.setattr(visual_decisions,'evaluate',infer)
    for i in range(4):
        state.latest_frame_at=phone.stamp=time.time()
        worker._analyze()
        if i==2:
            assert state.source_results[state.local_source_id]['triggers']==['person']
            assert not state.source_results['phone']['triggers']
    assert calls==[False,False,True,False,True,False,True]
    assert state.source_results['phone']['decision']['sequence']==3
    assert state.source_results['agx-local']['decision']['same_scores']==4
    assert state.analysis_epoch==epoch and state.auto_analyze
    assert state.source_results['phone']['triggers']==['smoke']
    assert state.source_results[state.local_source_id]['triggers']==['person']


def test_description_is_per_camera_never_an_event_even_when_text_says_yes(monkeypatch):
    state, _, worker = site('describe')
    state.show_inference_overlay = False
    answers = iter(['YES. A red door.', 'A blue wall.'])
    async def generate(**kwargs):
        return SimpleNamespace(text=next(answers), risk=True, model='fixture', latency_ms=50)
    worker.engine = SimpleNamespace(ollama_client=SimpleNamespace(generate=generate))
    archive = worker.archive_provider()
    calls = []
    archive.record_event = lambda *a,**kw: calls.append('event')
    archive.timeline = SimpleNamespace(record=lambda *a: calls.append('interval'))
    async def notify(*args):
        calls.append('notification')
    monkeypatch.setattr(worker,'_check_alert',notify)
    worker._analyze()
    local = state.source_results['agx-local']
    phone = state.source_results['phone']
    assert local['description'] == state.last_inference_text == 'YES. A red door.'
    assert phone['description'] == 'A blue wall.'
    assert not calls and not local['triggers'] and not phone['triggers']
    assert not state.risk_binary and not state.consecutive_risk_count and not state.decision_result
    from services import mobile
    monkeypatch.setattr(mobile.client_network, 'live_paths', lambda: {'camera':{},'phone':{'readers':[]}})
    monkeypatch.setattr(mobile.tailnet,'get_share_status',lambda:{})
    assert mobile.camera_snapshot(state)['analysis']['descriptions']=={'phone':'A blue wall.'}
    state.decision_settings['mode']='direct'
    assert mobile.camera_snapshot(state)['analysis']['descriptions']=={}


def test_routed_round_new_camera_cv_then_mixed_and_independent_reset(monkeypatch):
    from services import camera_modes
    state, phone, worker = site('smolvlm')
    state.camera_plan = camera_modes.initial(state, 'smolvlm')
    calls = []
    async def evaluate(mode, image, scenarios):
        calls.append(mode)
        return dict(vision_model=mode, observations='fixture', total_ms=125,
                    results={'person':{'state':'present','probabilities':{'present':.9}}})
    async def direct(**kwargs):
        calls.append(kwargs['frame'].source)
        return None, SimpleNamespace(risk=False, confidence=.2, verdict='no',
                                     explanation='Fixture', model='Direct', latency_ms=75), None
    worker.engine = SimpleNamespace(process_next_frame=direct)
    monkeypatch.setattr(visual_decisions, 'evaluate', evaluate)
    worker._analyze()
    assert calls == ['smolvlm']
    assert state.source_results['agx-local']['fps'] is None
    state.camera_plan = camera_modes.updated(state, 'phone', 'direct')
    state.latest_frame_at = time.time()
    worker._analyze()
    assert calls == ['smolvlm','smolvlm','phone']
    original = state.source_results['agx-local']
    assert original['fps'] > 0 and original['decision']['source_id'] == 'agx-local'
    assert state.source_results['phone']['verdict'] == 'no'
    worker.forget_camera('phone')
    assert state.source_results == {'agx-local':original}
    state.camera_plan = camera_modes.updated(state, 'phone', 'smolvlm')
    state.camera_plan = camera_modes.updated(state, 'agx-local', 'cv')
    worker.forget_camera('agx-local')
    worker._analyze()
    assert calls[-1] == 'smolvlm'
    assert state.source_results['phone']['decision']['results']['person']['probabilities']['present'] == .9
    assert state.source_results['phone']['fps'] is None


def test_rate_uses_monotonic_completions_and_resets_on_source_epoch(monkeypatch):
    from services import analysis
    state, phone, worker = site('laya')
    values = iter([1.,1.25,2.,3.,4.])
    monkeypatch.setattr(analysis,'time',SimpleNamespace(monotonic=lambda:next(values)))
    state.source_results['phone'] = {}
    def observe(epoch=1):
        return worker.completion_rate('phone',epoch,'laya',state.sources['phone'],30)
    assert observe() is None and observe()==4 and observe()==2
    assert observe(2) is None
    state.sources['phone'] = dict(state.sources['phone'])
    assert observe(2) is None


def test_camera_assignment_persists_with_revision_and_never_inherits_cloud(tmp_path, monkeypatch):
    from services import camera_modes
    state, phone, worker = site('jev')
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(server,'app_state',state)
    monkeypatch.setattr(server,'analysis_thread',worker)
    monkeypatch.setattr(server,'decision_blocker',lambda settings:None)
    monkeypatch.setattr(server,'broadcast_status',lambda status:None)
    state.camera_plan = camera_modes.load(state, 'jev')
    state.source_results['agx-local'] = {'mode':'jev'}
    def switch(value,rev,source='phone'):
        with server.app.test_request_context(json=dict(source_id=source, category=value,camera_revision=rev)):
            return server.app.make_response(server.set_camera_mode())
    rev = state.camera_plan['revision']
    assert camera_modes.mode_for(state,'phone')=='cv'
    assert switch('cloud',rev).status_code==400
    assert switch('jev',rev,'missing').status_code==409
    assert switch('jev',rev).status_code==200
    assert camera_modes.load(state)['modes']=={'phone':'smolvlm','agx-local':'jev'}
    assert switch('off',rev).status_code==409
    assert 'agx-local' in state.source_results and state.analysis_epoch==0
    assert state.cloud_consent is None


def test_smolvlm_pair_preserves_frame_and_camera_identity(monkeypatch):
    from services import camera_modes
    state, phone, worker = site('smolvlm')
    state.camera_plan = camera_modes.updated(state, 'phone', 'smolvlm')
    calls = []
    phone.rgb.fill(222)
    async def pair(images, scenarios):
        calls.append(images)
        assert images[0] != images[1]
        return [dict(camera_count=2, vision_model='Fixture', observations='read', total_ms=80,
                     results={'person':{'state':label}}) for label in ('present', 'absent')]
    monkeypatch.setattr(visual_decisions,'evaluate_pair',pair)
    worker._analyze()
    worker._analyze()
    assert len(calls)==1
    local = state.source_results['agx-local']['decision']
    remote = state.source_results['phone']['decision']
    assert remote['camera_count']==2 and remote['frame_id']!=local['frame_id']
    assert local['results']['person']['state']=='present'
    assert remote['results']['person']['state']=='absent'
    assert remote['source_id']=='phone' and local['source_id']=='agx-local'


def test_failing_primary_does_not_pause_other_source(monkeypatch):
    from services import camera_modes
    state, phone, worker = site('laya')
    state.camera_plan = camera_modes.updated(state,'phone','siglip2')
    async def evaluate(mode, image, scenarios):
        if mode=='laya':
            raise ValueError('Unavailable')
        return dict(vision_model='Fixture', observations='read', total_ms=12,
                    results={'person':{'state':'present'}})
    monkeypatch.setattr(visual_decisions,'evaluate',evaluate)
    worker._analyze()
    assert state.auto_analyze and state.source_results['agx-local']['error']
    assert state.source_results['phone']['decision']['results']['person']['state']=='present'
