"""A continuous recording belongs to its owner. Details are requested on selection."""
import time
from pathlib import Path
import numpy as np
import pytest
from flask import Flask
from services.accounts import init_accounts
from services.archive import init_archive


@pytest.fixture
def site(tmp_path, monkeypatch):
    for name in ('GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','AUTH_PUBLIC_URL'):
        monkeypatch.delenv(name, raising=False)
    app = Flask('loop', static_folder=str(Path(__file__).resolve().parents[2]/'static'))
    app.testing = True
    accounts = init_accounts(app, tmp_path/'private')
    archive = init_archive(app, accounts, lambda _: None, lambda: {'camera':{'label':'Hall'}, 'side':{}},
                           directory=tmp_path/'recordings', start=False)
    client = app.test_client()
    token = client.get('/auth/status').json['csrf']
    client.post('/auth/setup', json={'code': accounts.setup_token,'email':'host@example.test','password':'test-only-password-123'},
                headers={'X-CSRF-Token':token})
    auth = client.get('/auth/status').json
    return client,archive,auth['user']['id'],{'X-CSRF-Token':auth['csrf']}


def clip(archive, user, source, ts, size=100):
    folder = archive.root/user/'clips'
    folder.mkdir(parents=True,exist_ok=True)
    path = folder/'incoming.mp4'
    path.write_bytes(b'a'*size)
    return archive.commit_clip(user,source,ts,ts+10,path)


def test_recording_mode_is_explicit_and_survives_stop(site):
    client, archive, uid, headers = site
    def setmode(**values):
        return client.post('/api/archive/config',headers=headers,json=dict(source_id='camera',**values))
    assert setmode(enabled=True).status_code == 200
    assert archive.info(uid)['config']['mode'] == 'timelapse'
    assert setmode(enabled=True, mode='nonsense').status_code == 400
    assert setmode(enabled=True, mode='loop').status_code == 200
    assert archive.configs()[0]['mode']=='loop'
    assert setmode(enabled=False).status_code==200
    assert archive.info(uid)['config']['mode']=='loop'
    assert not archive.configs()


def test_video_overlaps_day_range_and_is_private(site):
    client, archive, uid, headers = site
    now=time.time()
    ident=clip(archive,uid,'camera',now-4)
    other=clip(archive,'someone','camera',now)
    clip(archive,uid,'side',now)
    clip(archive,uid,'camera',now-10)
    clip(archive,uid,'camera',now+60)
    rows=client.get('/api/archive/playback',query_string={'source_id':'camera','start':now,'end':now+60}).json['clips']
    assert [row['id'] for row in rows]==[ident] and 'path' not in rows[0]
    assert rows[0]['start']==now-4 and rows[0]['end']==now+6
    assert client.get('/api/archive/clip/'+other).status_code==404
    result=client.get('/api/archive/clip/'+ident,headers={'Range':'bytes=5-14'})
    assert result.status_code==206 and result.data==b'a'*10
    assert 'no-store' in result.headers['Cache-Control']
    assert archive.info(uid)['usage']['bytes']==400
    assert client.post('/auth/logout',headers=headers).status_code==200
    assert client.get('/api/archive/clip/'+ident).status_code==401


def test_only_selected_event_returns_the_evidence(site):
    client, archive, uid, _ = site
    now=time.time()
    archive.configure(uid,'camera',True,'loop')
    clip(archive,uid,'camera',now-5)
    details={'model':'local-model','explanation':'Visible figure','latency_ms':125,
             'results':{'person':{'state':'present','probabilities':{'present':.9,'absent':.09,'unknown':.01}}}}
    archive.record_event('camera',['person'],np.zeros((36,64,3),np.uint8),now,details=details)
    day=client.get('/api/archive/playback',query_string={'source_id':'camera','start':now-10,'end':now+10})
    assert b'Visible figure' not in day.data and b'local-model' not in client.get('/api/archive').data
    event=day.json['events'][0]
    result=client.get('/api/archive/event/'+event['id']).json
    assert result['details']==details and result['source_id']=='camera'
    assert result['frame_id']==event['frame_id'] and result['clip_id']==day.json['clips'][0]['id']
    with archive.db() as db:
        db.execute('INSERT INTO archive_events VALUES(?,?,?,?,?,?)',('other','other','camera',now,'["fire"]',None))
    assert client.get('/api/archive/event/other').status_code==404
    archive.prune(uid,now+9*86400)
    assert client.get('/api/archive/event/'+event['id']).status_code==404
    assert client.get('/api/archive/clip/'+result['clip_id']).status_code==404
    with archive.db() as db:assert not db.execute('SELECT * FROM archive_event_details').fetchall()


def test_ring_evicts_oldest_video_without_touching_other_account(site):
    client, archive, uid, _ = site
    now=time.time()
    archive.clip_quota=220
    first=clip(archive,uid,'camera',now-30)
    other=clip(archive,'another','camera',now-30)
    ids=[clip(archive,uid,'camera',now-t) for t in [20,10]]
    archive.prune(uid,now)
    with archive.db() as db:
        kept={r[0] for r in db.execute('SELECT id FROM archive_clips')}
    assert first not in kept and kept=={*ids,other}
    assert client.get('/api/archive/clip/'+first).status_code==404


def test_older_events_are_not_lost_after_one_hundred(site):
    client, archive, uid, _ = site
    now=time.time()
    with archive.db() as db:
        db.executemany('INSERT INTO archive_events VALUES(?,?,?,?,?,?)',
                       [(str(i),uid,'camera',now-i*31,'["fire"]',None) for i in range(110)])
    rows=client.get('/api/archive/playback',query_string={'source_id':'camera','start':now-4000,'end':now+5}).json
    assert len(rows['events'])==110
    detail=client.get('/api/archive/event/109').json
    assert detail['frame_id'] is None and detail['details'] is None and detail['clip_id'] is None


def test_upgrade_preserves_existing_sampling_and_events(tmp_path):
    from services.accounts import Accounts
    from services.archive import Archive
    accounts=Accounts(tmp_path/'private')
    with accounts.connect() as db:
        db.executescript("""
            CREATE TABLE archive_config(user_id TEXT PRIMARY KEY,source_id TEXT NOT NULL,enabled INTEGER NOT NULL);
            INSERT INTO archive_config VALUES('a','camera',1);
            CREATE TABLE archive_events(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,source_id TEXT NOT NULL,ts REAL NOT NULL,categories TEXT NOT NULL,frame_id TEXT);
            INSERT INTO archive_events VALUES('e','a','camera',1234,'["person"]',NULL);
        """)
    for _ in range(2):
        archive=Archive(accounts,tmp_path/'recordings',lambda _:None,lambda:{'camera':{}})
        assert archive.configs()==[dict(user_id='a',source_id='camera',enabled=1,mode='timelapse')]
        assert archive.info('a')['events'][0]['id']=='e'
        assert not archive.recorders.current


def test_real_worker_records_event_metadata_only_for_the_matching_source(site,monkeypatch):
    import asyncio
    from types import SimpleNamespace
    from services.analysis import AnalysisWorker,prepare_capture
    from services import visual_decisions
    from shared.state import AppState
    client,archive,uid,_=site
    state=AppState()
    state.selected_source_id='camera'
    state.decision_settings={'mode':'siglip2','scenarios':['person']}
    archive.configure(uid,'camera',True,'loop')
    async def classify(*_):
        return dict(method='image_text_ensemble',total_ms=123,vision_model='Local engine',
                    observations='person: present',results={'person':{'state':'present','probabilities':
                            {'present':.8,'absent':.2,'unknown':0}}})
    monkeypatch.setattr(visual_decisions,'evaluate',classify)
    worker=AnalysisWorker(state,SimpleNamespace(),archive_provider=lambda:archive)
    def analyze():
        capture=prepare_capture(np.zeros((90,160,3),np.uint8),'camera','siglip2')
        asyncio.run(worker._run_inference(capture,state.analysis_epoch))
    analyze()
    assert not archive.info(uid)['events']
    analyze()
    assert not archive.info(uid)['events']
    analyze()
    event=archive.info(uid)['events'][0]
    detail=client.get('/api/archive/event/'+event['id']).json['details']
    assert detail['model']=='Local engine' and detail['latency_ms']==123
    assert detail['results']['person']['probabilities']['present']==.8
    assert detail['calibrated'] is False
    archive.configure(uid,'side',True,'loop')
    with archive.db() as db:db.execute('DELETE FROM archive_events')
    state.analysis_epoch+=1
    analyze()
    analyze()
    assert not state.source_results['camera']['triggers']
    analyze()
    assert state.source_results['camera']['triggers']==['person']
    assert not archive.info(uid)['events']


def test_review_is_owner_scoped_and_contiguous_across_midnight(site):
    client, archive, uid, headers = site
    midnight = int(time.time()//86400)*86400
    start = midnight+1
    archive.configure(uid, 'camera', True, 'loop')
    archive.timeline.record('camera', start, 1, 'laya', 'fixture', 300, {'person':.9}, 4)
    archive.timeline.record('camera', start+3, 1, 'laya', 'fixture', 300, {'person':.8}, 4)
    row = archive.timeline.window('camera', start-1, start+5, 10)[0]
    url = '/api/monitor/timeline/'+str(row['id'])
    clip(archive, uid, 'side', start-4)
    clip(archive, 'another', 'camera', start-4)
    assert not client.get(url).json['review']['clips']
    clip(archive, uid, 'camera', midnight-10)
    clip(archive, uid, 'camera', midnight+10)
    assert not client.get(url).json['review']['clips']  # outage over the trigger
    clip(archive, uid, 'camera', midnight)
    detail = client.get(url).json
    review = detail['review']
    assert detail['playback'] == start and detail['video']
    assert (review['start'],review['end'],review['trigger']) == (start-10,start+13,start)
    assert [c['start'] for c in review['clips']] == [midnight-10,midnight,midnight+10]
    assert all(set(c)=={'id','start','end'} for c in review['clips'])
    assert not review['pending']
    ranges = client.get('/api/monitor/timeline', query_string=dict(
        source_id='camera', start=start-20, end=start+30)).json['footage']
    assert ranges == [dict(start=midnight-10,end=midnight+20)]
    assert archive.timeline.footage('another', 'camera', start-10,start+10) == [
        dict(start=start-4, end=start+6)]
    assert not archive.timeline.footage('unknown','camera',start-10,start+10)


def test_wait_for_finalization_and_snapshot_fallback(site):
    client, archive, uid, _ = site
    now = time.time()-2
    archive.configure(uid, 'camera', True, 'loop')
    archive.record_event('camera',['pet'],np.zeros((90,160,3),dtype=np.uint8),now)
    url = '/api/archive/event/'+archive.info(uid)['events'][0]['id']
    waiting = client.get(url).json['review']
    assert waiting['pending'] and waiting['recording'] and waiting['frame']['ts']==now
    archive.configure(uid, 'camera', True, 'timelapse')
    snapshot = client.get(url).json['review']
    assert not snapshot['pending'] and snapshot['frame'] and not snapshot['clips']
    clip(archive, uid, 'camera', now-2)
    clip(archive, uid, 'camera', now+9)
    assert len(client.get(url).json['review']['clips']) == 1  # no skipping missing seconds


def test_switch_guard_does_not_overwrite_a_newer_recording_choice(site):
    client, archive, uid, headers = site
    status = '/api/archive/recording'
    assert client.get(status).json['config'] is None
    previous = dict(source_id='camera', enabled=1, mode='loop')
    archive.configure(uid, 'camera', True, 'loop')
    assert client.get(status).json['config'] == previous
    body = dict(source_id='side', enabled=True, mode='timelapse', expected=previous)
    assert client.post('/api/archive/config',headers=headers,json=body).status_code == 200
    assert client.post('/api/archive/config',headers=headers,json={**body, 'enabled':False}).status_code == 409
    assert client.get(status).json['config']==dict(source_id='side', enabled=1, mode='timelapse')


def test_capacity_is_per_viewer_and_requires_current_overwrite_consent(site):
    client, archive, uid, headers = site
    route = '/api/archive/capacity'
    mb = 1024**2
    initial = client.get(route).json
    assert initial['limit_bytes'] == archive.clip_quota
    now = time.time()
    old = clip(archive, uid, 'camera', now-100, 9*mb)
    keep = clip(archive, uid, 'side', now-90, 9*mb)
    foreign = clip(archive, 'another', 'camera', now-110)
    def change(**kwargs):
        return client.post(route, headers=headers, json=kwargs)
    body = dict(limit_bytes=16*mb, expected_bytes=initial['limit_bytes'])
    assert client.post(route, json=body).status_code == 403
    for bad in (0, False, '16', 16.5, initial['max_bytes']+1):
        assert change(limit_bytes=bad).status_code == 400
    assert change(limit_bytes=16*mb,expected_bytes=0).status_code == 409
    preview = change(**body)
    assert preview.status_code == 409
    plan = preview.json['confirmation']
    assert plan['count'] == 1 and plan['through'] == old
    assert plan['bytes'] == 9*mb and plan['limit_bytes'] == 16*mb
    assert plan['start'] == now-100 and plan['end'] == now-90
    assert preview.json['server_time'] >= now
    assert change(**body, confirm=dict(plan, end=now)).status_code == 409
    assert change(**dict(body, limit_bytes=17*mb), confirm=plan).status_code == 409
    assert client.get(route).json['used_bytes']==18*mb
    assert change(**body,confirm=dict(count=1,through='other')).status_code == 409
    assert client.get(route).json['limit_bytes']==initial['limit_bytes']
    result = change(**body, confirm=preview.json['confirmation'])
    assert result.status_code == 200 and result.json['used_bytes']==9*mb
    assert client.get(route).json['limit_bytes']==16*mb
    with archive.db() as db:
        assert {r['id'] for r in db.execute('SELECT id FROM archive_clips')} == {keep,foreign}
        assert archive.clip_limit(db,'another') == initial['limit_bytes']
    clip(archive,uid,'camera',now-80,9*mb)
    assert client.get(route).json['used_bytes']==9*mb
    assert client.get('/api/archive/clip/'+keep).status_code==404


def test_grouping_across_columns_keeps_separate_events_and_private_previews(site):
    client, archive, uid, headers = site
    start = time.time()-100
    for stamp in (start+9,start+11,start+42):
        archive.timeline.record('camera',stamp,1,'laya','test',300,{'person':.9},.5)
    wide = archive.timeline.window('camera',start,start+60,6)
    assert [row['runs'] for row in wide]==[2,1]
    assert len(archive.timeline.window('camera',start,start+60,60))==3
    url='/api/monitor/timeline/'+str(wide[0]['id'])+'/thumbnail'
    clip(archive,uid,'side',start+5)
    clip(archive,'another','camera',start+5)
    assert client.get(url).status_code==404
    assert client.post('/auth/logout',headers=headers).status_code==200
    assert client.get(url).status_code==401


def test_motion_is_private_replayable_and_never_updates_a_different_recording(site):
    client, archive, uid, headers = site
    now=time.time()
    archive.configure(uid,'camera',True,'loop')
    event=dict(id='cv-'+'a'*32, source_id='camera', start=now-8, end=now-6, level=2,
               session=client.get('/api/archive/recording').json['motion_session'])
    post=lambda **changes: client.post('/api/archive/motion',json={**event,**changes},headers=headers)
    assert client.post('/api/archive/motion',json=event).status_code==403
    assert post(source_id='side').status_code==409
    for changes in [dict(start=now),dict(level=5),dict(level=True),dict(end=now+60),
                    dict(start=now-60),dict(id='existing'),dict(start='nan')]:
        assert post(**changes).status_code==400
    assert post().status_code==204
    assert post(end=now-1).status_code==204
    assert post().status_code==204
    assert post(level=1).status_code==409
    query=dict(source_id='camera',start=now-3,end=now+2)
    saved=client.get('/api/monitor/timeline',query_string={**query,'mode':'cv'}).json['intervals']
    assert len(saved)==1 and saved[0]['start']==event['start'] and saved[0]['end']==now-1
    assert archive.timeline.motion_window('other','camera',now-15,now)==[]
    assert client.get('/api/monitor/timeline',query_string=query).json['intervals']==[]
    assert 'camera' in client.get('/api/monitor/timeline/cameras').json['cameras']
    video=clip(archive,uid,'camera',now-5)
    results=client.get('/api/archive/playback',query_string=query).json['events']
    assert len(results)==1 and results[0]['categories']==['motion'] and results[0]['end']==now-1
    item=client.get('/api/archive/event/'+event['id']).json
    assert item['level']==2 and item['frame_id'] is None and item['clip_id']==video
    assert item['review']['end']==now+9 and item['review']['clips'][0]['id']==video
    archive.configure(uid,'camera',False,'loop')
    assert post().status_code==409
    archive.configure(uid,'camera',True,'loop')
    assert post().status_code==409
    with archive.db() as db:
        db.execute('DELETE FROM archive_events WHERE id=?',(event['id'],))
        assert not db.execute('SELECT 1 FROM archive_motion').fetchone()


def test_playback_reports_selected_camera_loop_while_first_clip_is_open(site):
    client, archive, uid, _ = site
    now = time.time()
    def lookup(source):
        return client.get('/api/archive/playback', query_string={
            'source_id': source, 'start': now - 10, 'end': now + 10}).json
    archive.configure(uid, 'camera', True, 'loop')
    data = lookup('camera')
    assert data['loop_recording'] and not data['clips']
    assert now <= data['server_time'] <= time.time()
    assert not lookup('side')['loop_recording']
    archive.configure(uid, 'camera', True, 'timelapse')
    assert not lookup('camera')['loop_recording']


def test_recorded_ring_excludes_gaps_foreign_users_and_other_sources(site):
    client, archive, uid, _ = site
    start = time.time()-200
    for stamp in (start+5,start+25):
        archive.timeline.record('camera',stamp,1,'laya','test',300,{'person':.9},.5)
    clip(archive,uid,'camera',start+10)
    clip(archive,uid,'side',start+1)
    clip(archive,'another','camera',start+1)
    def rows(bins=1):
        return client.get('/api/monitor/timeline', query_string=dict(
            source_id='camera', start=start, end=start+60,bins=bins)).json['intervals']
    assert rows()[0]['runs'] == 2 and not rows()[0]['video']
    clip(archive,uid,'camera',start+22)
    assert rows()[0]['video']
    assert [r['video'] for r in rows(60)] == [False,True]


def test_recording_two_sources_keeps_other_writer_buffer_and_motion_session(site, monkeypatch):
    from services import loop_recording
    from types import SimpleNamespace
    import threading
    client, archive, uid, headers = site
    def change(source, enabled=True, expected=None):
        return client.post('/api/archive/config', headers=headers, json=dict(
            source_id=source, mode='loop', enabled=enabled, independent=True, expected=expected))

    def writer(archive, uid, source, path):
        done = threading.Event()
        return SimpleNamespace(source=source, done=done, proc=None, error='',
                               start=lambda:None, stop=done.set, is_alive=lambda:True)
    monkeypatch.setattr(loop_recording, 'Recorder', writer)
    first = change('camera').json
    second = change('side').json
    assert first['motion_session'] == second['recordings']['camera']['motion_session']
    assert first['motion_session'] != second['motion_session']
    assert change('side').status_code == 409
    archive.recorders.sync(archive.configs())
    assert set(archive.recorders.current) == {(uid, 'side'), (uid, 'camera')}
    stamp = time.time()
    for sid in ('side', 'camera'):
        archive.sample(uid, sid, np.zeros((16,16,3),np.uint8), stamp)
    assert len(archive.recent) == 2
    stopped = change('camera', False, first['config']).json
    assert stopped['recordings']['side']['motion_session'] == second['motion_session']
    assert set(archive.recent) == {(uid, 'side')}
    assert not archive.recorders.current[uid, 'side'].done.is_set()
    assert archive.recorders.current[uid, 'camera'].done.is_set()
    assert archive.recording_status('other')['recordings'] == {}
