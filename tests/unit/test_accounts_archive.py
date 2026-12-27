import importlib.util
import sys
import time
from pathlib import Path
import numpy as np
import pytest
from flask import Flask, jsonify
from services.accounts import init_accounts
from services.archive import init_archive, scene_change, scene_signature

@pytest.fixture
def host(tmp_path,monkeypatch):
    for key in ('GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','AUTH_PUBLIC_URL'):monkeypatch.delenv(key,raising=False)
    app=Flask(__name__,static_folder=str(Path(__file__).resolve().parents[2]/'static'));app.testing=True
    accounts=init_accounts(app,tmp_path/'private')
    @app.route('/api/status')
    def status():return jsonify(ok=True)
    @app.route('/proxy/webrtc/camera/whep',methods=['POST'])
    def whep():return jsonify(ok=True)
    archive=init_archive(app,accounts,lambda source:None,lambda:{'camera':{}},directory=tmp_path/'archive',start=False)
    return app,accounts,archive

def admin(host):
    app,accounts,_=host;client=app.test_client();csrf=client.get('/auth/status').json['csrf']
    r=client.post('/auth/setup',json={'code':accounts.setup_token,'email':'admin@example.test','password':'test-only-password-123'},headers={'X-CSRF-Token':csrf})
    assert r.status_code==200
    return client,client.get('/auth/status').json

def test_auth_required_and_setup_single_use(host):
    app,accounts,_=host;c=app.test_client()
    assert c.get('/api/status').status_code==401
    assert c.get('/archive').status_code==302
    assert c.get('/api/archive/download').status_code==401
    c,info=admin(host)
    assert c.get('/api/status').status_code==200
    assert c.post('/auth/setup',json={},headers={'X-CSRF-Token':info['csrf']}).status_code==400
    assert accounts.initialized()

def test_csrf_and_session_revocation(host):
    app,accounts,_=host;c,info=admin(host)
    assert c.post('/api/archive/config',json={'source_id':'camera','enabled':True}).status_code==403
    with c.session_transaction() as s:old=dict(s)
    assert c.post('/auth/logout',headers={'X-CSRF-Token':info['csrf']}).status_code==200
    with c.session_transaction() as s:s.update(old)
    assert c.get('/api/status').status_code==401

def test_secure_cookie_and_same_origin_signaling(host):
    app,_,_=host;c,info=admin(host)
    assert c.post('/proxy/webrtc/camera/whep',headers={'Origin':'https://attacker.example'}).status_code==403
    assert c.post('/proxy/webrtc/camera/whep',headers={'Origin':'http://localhost'}).status_code==200
    r=app.test_client().get('/auth/status',base_url='https://host.example')
    assert 'Secure;' in r.headers['Set-Cookie'] and 'HttpOnly;' in r.headers['Set-Cookie']

def test_one_slot_change_aware_sampling_and_events(host):
    _,_,a=host;uid='u1';now=time.time();frame=np.zeros((100,200,3),dtype=np.uint8)
    a.configure(uid,'camera',True);a.sample(uid,'camera',frame,now)
    a.sample(uid,'camera',frame,now+2)
    assert a.info(uid)['usage']['n']==1
    changed=frame.copy();changed[20:80,30:130]=255
    assert scene_change(scene_signature(frame),scene_signature(changed))>.025
    a.sample(uid,'camera',changed,now+3)
    assert a.info(uid)['usage']['n']==2
    a.record_event('camera',['person'],changed,now+4)
    assert a.info(uid)['events'][0]['categories']==['person']
    a.sample(uid,'camera',changed,now+5)
    assert a.info(uid)['usage']['n']>=4
    a.configure(uid,'camera',False);n=a.info(uid)['usage']['n'];a.sample(uid,'camera',changed,now+6)
    assert a.info(uid)['usage']['n']==n
    with a.db() as db:assert db.execute('SELECT COUNT(*) FROM archive_config WHERE user_id=?',(uid,)).fetchone()[0]==1

def test_owner_isolation_for_frames_and_metadata(host):
    app,accounts,a=host;c,info=admin(host)
    fid=a.save('someone-else','camera',np.zeros((20,20,3),dtype=np.uint8),time.time(),'change',1)
    assert c.get('/api/archive/frame/'+fid).status_code==404
    assert c.get('/api/archive').json['usage']['n']==0
    assert c.get('/api/archive/download').status_code==404

def test_retention_and_quota(host):
    _,_,a=host;frame=np.zeros((20,20,3),dtype=np.uint8);now=time.time()
    a.save('u','camera',frame,now-8*86400,'heartbeat',0);a.save('u','camera',frame,now,'change',1)
    a.prune('u',now);assert a.info('u')['usage']['n']==1
    a.frame_quota=1;a.prune('u',now);assert a.info('u')['usage']['n']==0

def test_real_software_mp4_and_timestamp_manifest(host):
    _,_,a=host;now=time.time();frame=np.zeros((90,160,3),dtype=np.uint8)
    for i in range(3):a.save('u','camera',frame+i*70,now+i,'change',1)
    from datetime import datetime,timezone
    day=datetime.fromtimestamp(now,timezone.utc).strftime('%Y-%m-%d');a._export('u',day)
    assert a.jobs['u']['state']=='ready'
    assert (a.root/'u/timelapse.mp4').stat().st_size>1000
    import json,cv2
    manifest=json.loads((a.root/'u/manifest.json').read_text());assert len(manifest['frames'])==3
    assert manifest['frames'][0]['ts']==now and manifest['timestamp_overlay']=='bottom-right'
    cap=cv2.VideoCapture(str(a.root/'u/timelapse.mp4'));ok,image=cap.read();cap.release()
    assert ok and image.shape[:2]==(540,960)
    assert image[510:540,600:950].max()>150

def test_low_disk_blocks_regular_trigger_and_export(host,monkeypatch):
    from services.archive import StorageFull
    from collections import namedtuple
    _,_,a=host;frame=np.zeros((20,20,3),dtype=np.uint8);a.configure('u','camera',True)
    usage=namedtuple('usage','total used free')
    monkeypatch.setattr('services.archive.shutil.disk_usage',lambda p:usage(100,99,1))
    with pytest.raises(StorageFull):a.sample('u','camera',frame,time.time())
    with pytest.raises(StorageFull):a.record_event('camera',['person'],frame)
    with pytest.raises(StorageFull):a.export('u','2026-09-27')
    assert a.info('u')['usage']['n']==0 and a.storage()['paused']

def test_total_budget_removes_oldest_across_accounts(host):
    _,_,a=host;frame=np.zeros((20,20,3),dtype=np.uint8);now=time.time()
    a.save('one','camera',frame,now,'change',1);size=a.disk_bytes();a.total_quota=size+100
    a.save('two','camera',frame,now+1,'change',1)
    assert a.info('one')['usage']['n']==0 and a.info('two')['usage']['n']==1
    assert a.disk_bytes()<=a.total_quota

def test_hardlink_snapshot_counted_once_and_prevents_overflow(host):
    import os
    from services.archive import StorageFull
    _,_,a=host;frame=np.zeros((20,20,3),dtype=np.uint8)
    fid=a.save('u','camera',frame,time.time(),'change',1);size=a.disk_bytes()
    work=a.root/'u/export-work';work.mkdir();os.link(a.root/f'u/frames/{fid}.jpg',work/'00000000.jpg')
    assert a.disk_bytes()==size
    a.total_quota=size
    with pytest.raises(StorageFull):a.save('other','camera',frame,time.time()+1,'change',1)
    assert a.disk_bytes()==size

def test_google_requires_verified_allowed_identity(tmp_path,monkeypatch):
    from types import SimpleNamespace
    from authlib.integrations.flask_client import OAuth
    monkeypatch.setenv('GOOGLE_CLIENT_ID','test-id');monkeypatch.setenv('GOOGLE_CLIENT_SECRET','test-secret')
    monkeypatch.setenv('AUTH_PUBLIC_URL','https://host.example');monkeypatch.setenv('AUTH_ALLOWED_EMAILS','member@example.test')
    claims={'email':'member@example.test','sub':'google-test-subject','email_verified':False}
    fake=SimpleNamespace(authorize_access_token=lambda:{'userinfo':claims})
    monkeypatch.setattr(OAuth,'register',lambda *args,**kwargs:fake)
    app=Flask(__name__);app.testing=True;accounts=init_accounts(app,tmp_path/'oauth')
    accounts.bootstrap(accounts.setup_token,'admin@example.test','Admin','test-only-password-123')
    c=app.test_client()
    assert c.get('/auth/google/callback').location.endswith('error=google')
    claims['email_verified']=True;claims['email']='outsider@example.test'
    assert c.get('/auth/google/callback').location.endswith('error=google')
    claims['email']='admin@example.test'
    assert c.get('/auth/google/callback').location.endswith('error=google')
    claims['email']='member@example.test'
    assert c.get('/auth/google/callback').location=='/join'
    assert c.get('/auth/status').json['user']['role']=='member'

def test_member_cannot_change_host_or_publish_foreign_camera(host):
    from flask import session
    app,accounts,_=host
    for route in ['/api/sources/register','/api/settings/engine','/proxy/webrtc/phone/whip','/proxy/webrtc/own-phone/whip']:
        app.add_url_rule(route,route,lambda:jsonify(ok=True),methods=['POST'])
    c,info=admin(host)
    assert c.post('/api/sources/register',json={'source_id':'phone'},headers={'X-CSRF-Token':info['csrf']}).status_code==200
    with accounts.connect() as db:db.execute("INSERT INTO users(id,email,name) VALUES('member','member@example.test','Member')")
    with app.test_request_context():
        accounts.login('member');saved=dict(session)
    member=app.test_client()
    with member.session_transaction() as s:s.update(saved)
    headers={'X-CSRF-Token':saved['csrf']}
    assert member.post('/api/settings/engine',json={},headers=headers).status_code==403
    assert member.post('/api/sources/register',json={'source_id':'phone'},headers=headers).status_code==403
    assert member.post('/proxy/webrtc/phone/whip',headers=headers).status_code==403
    assert member.post('/proxy/webrtc/own-phone/whip',headers=headers).status_code==403
    assert member.post('/api/sources/register',json={'source_id':'own-phone'},headers=headers).status_code==200
    assert member.post('/proxy/webrtc/own-phone/whip',headers=headers).status_code==200


def test_setup_accepts_six_characters_and_rejects_five(host):
    _,accounts,_=host
    with pytest.raises(ValueError,match='6–128'):
        accounts.bootstrap(accounts.setup_token,'admin@example.test','Admin','12345')
    uid=accounts.bootstrap(accounts.setup_token,'admin@example.test','Admin','123456')
    assert uid and accounts.initialized()

def test_phone_login_preserves_destination_and_rejects_external_targets(host):
    from services.accounts import safe_destination
    app,_,_=host
    response=app.test_client().get('/join?mode=publish')
    from urllib.parse import urlsplit,parse_qs
    assert parse_qs(urlsplit(response.location).query)['next']==['/join?mode=publish']
    for invalid in ('https://example.com','//example.com','/\\example.com','/join?next=https://example.com'):
        assert safe_destination(invalid)=='/join'
    assert safe_destination('/join?mode=publish')=='/join?mode=publish'

def test_playback_is_scoped_to_account_camera_and_local_day(host):
    _,_,a=host;c,info=admin(host);uid=info['user']['id'];now=time.time();frame=np.zeros((20,20,3),dtype=np.uint8)
    own=a.save(uid,'camera',frame,now,'change',1)
    a.save('other','camera',frame,now,'change',1)
    a.save(uid,'other-camera',frame,now,'change',1)
    a.save(uid,'camera',frame,now-86400,'change',1)
    r=c.get('/api/archive/playback',query_string={'source_id':'camera','start':now-60,'end':now+60})
    assert r.status_code==200 and [f['id'] for f in r.json['frames']]==[own]
    assert c.get('/api/archive/playback',query_string={'start':'nan','end':'nan'}).status_code==400
    assert c.get('/api/archive/playback',query_string={'start':0,'end':90001}).status_code==400
    assert c.get('/api/archive/playback',query_string={'start':now,'end':now-1}).status_code==400

def test_playback_overview_keeps_event_frames_and_last_frame(host):
    _,_,a=host;c,info=admin(host);uid=info['user']['id'];start=time.time()
    with a.db() as db:
        db.executemany('INSERT INTO archive_frames VALUES(?,?,?,?,?,?,?,?)',[(str(i),uid,'camera',start+i,'unused.jpg',0,'change',1) for i in range(4001)])
        db.execute('INSERT INTO archive_events VALUES(?,?,?,?,?,?)',('event',uid,'camera',start+1,'["person"]','1'))
    result=c.get('/api/archive/playback',query_string={'source_id':'camera','start':start,'end':start+86400}).json
    ids={f['id'] for f in result['frames']}
    assert '1' in ids and '4000' in ids and result['total_frames']==4001
    assert len(ids)<=2101


def test_owner_can_stop_recording_when_a_shared_camera_has_disconnected(host):
    _, _, archive = host
    registry = {'phone-12345678': {'label': 'Kitchen'}}
    archive.sources = lambda: registry
    archive.configure('alice', 'phone-12345678', True)
    registry.clear()
    archive.errors['alice'] = 'Waiting for camera'
    assert archive.info('alice')['source_labels'] == {'phone-12345678': 'Kitchen'}
    assert not archive.info('bob')['source_labels']
    with pytest.raises(ValueError):
        archive.configure('bob', 'phone-12345678', False)
    with pytest.raises(ValueError):
        archive.configure('alice', 'phone-12345678', True)
    archive.configure('alice', 'phone-12345678', False)
    assert not archive.configs()
    assert not archive.info('alice')['error']


def test_positive_intervals_are_bounded_private_and_independent_of_recording(host):
    app, accounts, archive = host
    client, _ = admin(host)
    history = archive.timeline
    stamp = time.time() - 120
    for dt, epoch, score in [(0,1,.5),(1,1,.9),(2,1,None),(3,1,.7),(4,2,.6),(18,2,.8)]:
        history.record('camera',stamp+dt,epoch,'laya','Fixture',321,
                       {'person':score} if score else {},3)
    history.record('phone',stamp,1,'jev','Remote',90,{'fire':None},3)
    path = '/api/monitor/timeline'
    assert app.test_client().get(path).status_code == 401
    window = dict(source_id='camera', start=stamp-4, end=stamp+20)
    rows = client.get(path,query_string=window).json['intervals']
    assert len(rows)==4 and rows[0]['end']==stamp+1 and rows[0]['samples']==2
    assert 'peak' not in rows[0] and 'model' not in rows[0]
    combined = client.get(path,query_string=dict(window,bins=1)).json['intervals']
    assert len(combined)==1 and combined[0]['runs']==4
    single = path+'/'+str(rows[0]['id'])
    detail = client.get(single).json
    assert detail['peak']==.9 and detail['playback'] is None and detail['next']==rows[1]['id']
    assert client.get(path,query_string=dict(window,start='nan')).status_code==400
    assert client.get(path,query_string=dict(window,end=stamp+604801)).status_code==400
    rgb=np.zeros((16,16,3),np.uint8)
    archive.save('other','camera',rgb,stamp,'trigger',1)
    assert client.get(single).json['playback'] is None
    with accounts.connect() as db:
        user = db.execute("SELECT id FROM users WHERE role='admin'").fetchone()['id']
    archive.save(user,'camera',rgb,stamp,'trigger',1)
    assert client.get(single).json['playback']==stamp
    history.record('old',stamp-604800,0,'direct','Fixture',800,{'custom':.5},3)
    history.prune()
    with accounts.connect() as db:
        assert not db.execute("SELECT 1 FROM monitor_intervals WHERE source='old'").fetchone()
        db.execute("UPDATE users SET role='member' WHERE id=?",(user,))
    assert client.get(single).status_code==403 and client.get(path,query_string=window).status_code==403
