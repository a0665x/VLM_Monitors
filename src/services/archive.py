"""Account-scoped, change-aware frame archive and on-demand software MP4 export."""
import atexit
import json
import logging
import os
import hashlib
import re
import secrets
import shutil
import sqlite3
import subprocess
import threading
import time
from collections import deque
from datetime import datetime, timezone
import math
from pathlib import Path
import cv2
import numpy as np

from services.storage import archive_usage
from services.timeline import EventTimeline, register_timeline, review_window
from services.loop_recording import Recorders
from flask import Blueprint, Response, abort, g, jsonify, request, send_file, send_from_directory

logger=logging.getLogger(__name__)

def scene_signature(frame):
    return cv2.GaussianBlur(cv2.cvtColor(cv2.resize(frame,(160,90)),cv2.COLOR_RGB2GRAY),(5,5),0)

def scene_change(previous,current):
    if previous is None:return 1.0
    # Fraction of pixels whose luminance changed substantially. No bitrate assumptions.
    return float(np.mean(cv2.absdiff(previous,current)>18))

class StorageFull(RuntimeError):
    pass

class Archive:
    def __init__(self,accounts,directory,frame_provider,sources):
        self.accounts=accounts;self.root=Path(directory).resolve();self.root.mkdir(parents=True,exist_ok=True,mode=0o700)
        self.frame_provider=frame_provider;self.sources=sources;self.running=True
        self.lock=threading.RLock();self.recent={};self.last={};self.post_until={};self.jobs={};self.cooldowns={};self.errors={}
        self.retention=max(1,min(365,int(os.getenv('ARCHIVE_RETENTION_DAYS','7'))));self.quota=max(16,int(os.getenv('ARCHIVE_QUOTA_MB','1024')))*1024*1024
        self.frame_quota=self.quota//2
        self.clip_quota=self.quota*2//3
        self.recorders=Recorders(self)
        self.motion_sessions = {}
        self.host_motion = {}
        self.timeline = EventTimeline(self.db)
        self.total_quota=max(16,int(os.getenv('ARCHIVE_TOTAL_MB','10240')))*1024*1024
        self.min_free=max(0,int(os.getenv('ARCHIVE_MIN_FREE_MB','1024')))*1024*1024
        self.export_lock=threading.Lock()
        self.preview_slots=threading.BoundedSemaphore(2)
        self.last_prune={}
        for folder in self.root.iterdir():
            if folder.is_dir() and not folder.is_symlink():
                for staging in folder.glob('.recording-*'):
                    if staging.is_dir() and not staging.is_symlink():
                        shutil.rmtree(staging,ignore_errors=True)
                shutil.rmtree(folder/'export-work',ignore_errors=True)
                for name in ('timelapse.pending.mp4','manifest.pending.json'):(folder/name).unlink(missing_ok=True)
                for path in (folder/'frames').glob('*.tmp'):path.unlink(missing_ok=True)
        with self.db() as db:
            db.executescript('''CREATE TABLE IF NOT EXISTS archive_config(
                user_id TEXT NOT NULL,source_id TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,
                mode TEXT NOT NULL DEFAULT 'timelapse',PRIMARY KEY(user_id,source_id));
            CREATE TABLE IF NOT EXISTS archive_limits(user_id TEXT PRIMARY KEY,clip_bytes INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS archive_labels(user_id TEXT NOT NULL, source_id TEXT NOT NULL, label TEXT NOT NULL,
                PRIMARY KEY(user_id,source_id));
            CREATE TABLE IF NOT EXISTS archive_frames(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,source_id TEXT NOT NULL,ts REAL NOT NULL,path TEXT NOT NULL,bytes INTEGER NOT NULL,reason TEXT NOT NULL,change REAL NOT NULL);
            CREATE INDEX IF NOT EXISTS frames_owner_time ON archive_frames(user_id,ts);
            CREATE INDEX IF NOT EXISTS frames_source_time ON archive_frames(user_id,source_id,ts,id);
            CREATE TABLE IF NOT EXISTS archive_events(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,source_id TEXT NOT NULL,ts REAL NOT NULL,categories TEXT NOT NULL,frame_id TEXT);
            CREATE INDEX IF NOT EXISTS events_owner_time ON archive_events(user_id,ts);
            CREATE TABLE IF NOT EXISTS archive_motion(
                event_id TEXT PRIMARY KEY, end REAL NOT NULL, level INTEGER NOT NULL);
            CREATE TRIGGER IF NOT EXISTS cleanup_motion AFTER DELETE ON archive_events
                BEGIN DELETE FROM archive_motion WHERE event_id=OLD.id; END;
            CREATE TABLE IF NOT EXISTS archive_event_details(event_id TEXT PRIMARY KEY,details TEXT NOT NULL);
            CREATE TRIGGER IF NOT EXISTS cleanup_event_details AFTER DELETE ON archive_events
                BEGIN DELETE FROM archive_event_details WHERE event_id=OLD.id; END;
            CREATE TABLE IF NOT EXISTS archive_clips(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,source_id TEXT NOT NULL,
                start REAL NOT NULL,end REAL NOT NULL,path TEXT NOT NULL,bytes INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS clips_owner_time ON archive_clips(user_id,source_id,start);
            ''')
            if 'mode' not in {r['name'] for r in db.execute('PRAGMA table_info(archive_config)')}:
                db.execute("ALTER TABLE archive_config ADD COLUMN mode TEXT NOT NULL DEFAULT 'timelapse'")
            if not any(row['name']=='source_id' and row['pk'] for row in db.execute('PRAGMA table_info(archive_config)')):
                # Preserve the previous single-camera rows and their mode atomically.
                db.execute('BEGIN IMMEDIATE')
                db.execute('ALTER TABLE archive_config RENAME TO archive_config_v1')
                db.execute('''CREATE TABLE archive_config(
                    user_id TEXT NOT NULL,source_id TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,
                    mode TEXT NOT NULL DEFAULT 'timelapse',PRIMARY KEY(user_id,source_id))''')
                db.execute('''INSERT INTO archive_config(user_id,source_id,enabled,mode)
                              SELECT user_id,source_id,enabled,mode FROM archive_config_v1''')

    def db(self):return self.accounts.connect()
    def disk_bytes(self, directory=None):
        return archive_usage(directory or self.root)[0]

    def storage(self):
        free=shutil.disk_usage(self.root).free
        return dict(used_bytes=self.disk_bytes(),quota_bytes=self.total_quota,free_bytes=free,min_free_bytes=self.min_free,paused=free<=self.min_free)
    def reserve(self,uid,amount):
        # All frame writes and exports share the same guard. Never remove unrelated files.
        if shutil.disk_usage(self.root).free-amount<self.min_free:
            raise StorageFull('Host disk space is low. Recording paused.')
        total,own=archive_usage(self.root, uid)
        with self.db() as db:
            if own+amount>self.quota or total+amount>self.total_quota:
                rows=db.execute('''SELECT id,user_id,path,ts,0 AS video FROM archive_frames
                    UNION ALL SELECT id,user_id,path,start,1 FROM archive_clips ORDER BY ts''')
                for row in rows:
                    if own+amount<=self.quota and total+amount<=self.total_quota:break
                    if own+amount>self.quota and row['user_id']!=uid:continue
                    path=self.root/row['path']
                    try:
                        stat=path.stat();freed=stat.st_size if stat.st_nlink==1 else 0
                    except FileNotFoundError:freed=0
                    path.unlink(missing_ok=True)
                    db.execute('DELETE FROM archive_clips WHERE id=?' if row['video'] else
                               'DELETE FROM archive_frames WHERE id=?',(row['id'],))
                    total-=freed
                    if row['user_id']==uid:own-=freed
        if own+amount>self.quota or total+amount>self.total_quota:
            raise StorageFull('Storage quota reached. Recording paused.')
    def clip_limit(self, db, uid):
        row = db.execute('SELECT clip_bytes FROM archive_limits WHERE user_id=?', (uid,)).fetchone()
        return min(row[0] if row else self.clip_quota, self.quota, self.total_quota)

    def capacity(self, uid, change=None):
        # Serialize estimates and confirmation with clip commits. A changed oldest
        # segment must never silently expand a previously confirmed deletion.
        with self.lock, self.db() as db:
            current = self.clip_limit(db, uid)
            used = db.execute('SELECT COALESCE(SUM(bytes),0) FROM archive_clips WHERE user_id=?',
                              (uid,)).fetchone()[0]
            info = dict(limit_bytes=current, used_bytes=used, min_bytes=16*1024**2,
                        max_bytes=min(self.quota,self.total_quota))
            if change is None:
                return info, 200
            limit = change.get('limit_bytes') if isinstance(change, dict) else None
            if type(limit) is not int or not info['min_bytes'] <= limit <= info['max_bytes']:
                return dict(info, error='Invalid storage limit'), 400
            if change.get('expected_bytes') != current:
                return dict(info, error='Storage limit changed'), 409
            remove = []
            if used > limit:
                for row in db.execute('SELECT id,path,bytes,start,end FROM archive_clips WHERE user_id=? ORDER BY start,id',
                                      (uid,)):
                    remove.append(row)
                    used -= row['bytes']
                    if used <= limit:
                        break
                # Bind consent to exactly these segments, even when two clips share
                # a timestamp, or another tab commits a new recording mid-dialog.
                proposal = dict(count=len(remove), through=remove[-1]['id'],
                                start=remove[0]['start'], end=max(row['end'] for row in remove),
                                bytes=sum(row['bytes'] for row in remove), limit_bytes=limit,
                                selection=hashlib.sha256(','.join(r['id'] for r in remove).encode()).hexdigest())
                if change.get('confirm') != proposal:
                    return dict(info, confirmation=proposal, server_time=time.time()), 409
            db.execute('INSERT OR REPLACE INTO archive_limits(user_id,clip_bytes) VALUES(?,?)',(uid,limit))
            for row in remove:
                (self.root/row['path']).unlink(missing_ok=True)
                db.execute('DELETE FROM archive_clips WHERE id=? AND user_id=?',(row['id'],uid))
            return dict(info, limit_bytes=limit, used_bytes=used), 200

    def thumbnail(self, uid, row_id):
        event = self.timeline.detail(row_id, uid)
        # Resolve only finalized segments overlapping the actual event. No
        # arbitrary source, file or seek position is accepted from the client.
        clip = next((c for c in event['review']['clips']
                     if c['end'] > event['start'] and c['start'] <= event['end']), None)
        if not clip:
            abort(404)
        with self.db() as db:
            row = db.execute('SELECT path FROM archive_clips WHERE id=? AND user_id=? AND source_id=?',
                             (clip['id'], uid, event['source'])).fetchone()
        if not row:
            abort(404)
        if not self.preview_slots.acquire(blocking=False):
            abort(503)
        try:
            offset = max(0, event['start'] - clip['start'])
            command = ['ffmpeg','-nostdin','-loglevel','error','-threads','1','-ss',str(offset),
                       '-i',str(self.root/row['path']),'-frames:v','1','-an','-vf','scale=480:-2',
                       '-threads','1','-f','image2pipe','-vcodec','mjpeg','pipe:1']
            result = subprocess.run(command,capture_output=True,timeout=4)
            if result.returncode or not result.stdout:
                abort(404)
            return Response(result.stdout, mimetype='image/jpeg', headers={'Cache-Control':'private, no-store'})
        except (OSError,subprocess.TimeoutExpired):
            abort(503)
        finally:
            self.preview_slots.release()

    def commit_clip(self,uid,source,start,end,staged):
        # The temporary file is already included in disk usage. A same-filesystem
        # rename makes only a finalized video visible to range requests.
        size=staged.stat().st_size
        if not size or not start<end or staged.suffix not in {'.webm','.mp4'}:
            raise ValueError('Invalid or oversized video segment')
        ident=secrets.token_hex(16)
        target=self.root/uid/'clips'/(ident+staged.suffix)
        target.parent.mkdir(exist_ok=True,parents=True,mode=0o700)
        with self.lock:
            with self.db() as db:
                if size > self.clip_limit(db,uid):
                    raise ValueError('Invalid or oversized video segment')
            self.reserve(uid,0)
            staged.replace(target)
            try:
                with self.db() as db:
                    db.execute('INSERT INTO archive_clips VALUES(?,?,?,?,?,?,?)',
                               (ident,uid,source,start,end,str(target.relative_to(self.root)),size))
            except Exception:
                target.unlink(missing_ok=True)
                raise
            self.prune(uid,time.time())
        return ident

    def configure(self,uid,source,enabled,mode=None,*,independent=False):
        if mode is not None and mode not in ('loop','timelapse'):
            raise ValueError('Invalid recording mode')
        if not isinstance(enabled,bool):raise ValueError('enabled must be true or false')
        if not isinstance(source, str) or not source:
            raise ValueError('Invalid camera')
        with self.lock,self.db() as db:
            cameras = self.sources()
            if source not in cameras:
                # A previous publisher can disappear before the owner presses Stop.
                if enabled or not db.execute('SELECT 1 FROM archive_config WHERE user_id=? AND source_id=?',
                                             (uid,source)).fetchone():
                    raise ValueError('Camera is unavailable')
            elif enabled:
                camera = cameras[source]
                label = (camera.get('label') or source) if isinstance(camera,dict) else source
                db.execute('INSERT OR REPLACE INTO archive_labels VALUES(?,?,?)', (uid,source,label))
            rows = db.execute('SELECT source_id,mode FROM archive_config WHERE user_id=?', (uid,)).fetchall()
            if not independent and len(rows)>1:
                raise ValueError('Recording changed in another window. Check the camera and try again.')
            previous = next((r for r in rows if r['source_id']==source),None)
            if not independent and rows:
                previous = rows[0]
                if previous['source_id'] != source:
                    db.execute('DELETE FROM archive_config WHERE user_id=?', (uid,))
                    self._retire(uid, previous['source_id'])
            mode=mode or (previous['mode'] if previous else 'timelapse')
            db.execute("""INSERT INTO archive_config(user_id,source_id,enabled,mode) VALUES(?,?,?,?)
                       ON CONFLICT(user_id,source_id) DO UPDATE SET
                       enabled=excluded.enabled,mode=excluded.mode""",(uid,source,int(enabled),mode))
            self._retire(uid, source, stop=not enabled or mode!='loop')

    def _retire(self, uid, source, stop=True):
        key = uid, source
        self.host_motion.pop(key, None)
        worker = self.recorders.current.get(key)
        if stop and worker:
            worker.stop()
        for cache in (self.errors,self.last,self.recent,self.post_until,self.motion_sessions):
            cache.pop(key,None)

    def configs(self):
        with self.db() as db:return [dict(r) for r in db.execute('SELECT * FROM archive_config WHERE enabled=1')]

    def recording_status(self, uid, source=None):
        """Keep the legacy summary while exposing each camera's actual writer and motion grant."""
        recordings = {}
        with self.lock, self.db() as db:
            rows = db.execute("""SELECT c.source_id,c.enabled,c.mode,l.label FROM archive_config c
                LEFT JOIN archive_labels l ON l.user_id=c.user_id AND l.source_id=c.source_id
                WHERE c.user_id=? ORDER BY c.enabled DESC, c.source_id""",(uid,))
            for row in rows:
                sid = row['source_id']
                key = uid, sid
                if row['enabled'] and key not in self.motion_sessions:
                    self.motion_sessions[key] = secrets.token_hex(16)
                recorder = self.recorders.current.get(key)
                proc = recorder.proc if recorder else None
                error = self.errors.get(key) or (recorder.error if recorder else '')
                recordings[sid] = dict(
                    config=dict(source_id=sid, enabled=row['enabled'], mode=row['mode']),
                    host_motion=self.host_motion[key].status if key in self.host_motion else None,
                    motion_session=None if key in self.host_motion else self.motion_sessions.get(key),
                    label=row['label'] or sid,
                    error=error if row['enabled'] else '',
                    writing=bool(row['enabled'] and row['mode']=='loop' and proc
                                 and proc.poll() is None and not recorder.done.is_set()))
        selected = recordings.get(source) if source else next(iter(recordings.values()),None)
        return dict(selected or dict(config=None,error='',writing=False),
                    recordings=recordings,server_time=time.time())

    def save_motion(self, uid, data):
        """Accept recent, confirmed intervals only for this user's current recording."""
        if not isinstance(data, dict):
            abort(400)
        ident, source = data.get('id'), data.get('source_id')
        start, end, level = data.get('start'), data.get('end'), data.get('level')
        now = time.time()
        if (not isinstance(ident, str) or not re.fullmatch(r'cv-[0-9a-f]{32}', ident)
                or not isinstance(source, str) or not 0 < len(source) <= 100
                or type(level) is not int or not 0 <= level < 5
                or any(type(x) not in (int, float) for x in (start, end))
                or not now-30 <= end <= now+5 or not end-86400 <= start <= end):
            abort(400)
        with self.lock, self.db() as db:
            token = self.motion_sessions.get((uid,source))
            if not token or token != data.get('session') or not db.execute(
                    'SELECT 1 FROM archive_config WHERE user_id=? AND source_id=? AND enabled=1',
                    (uid, source)).fetchone():
                abort(409)
            existing = db.execute('''SELECT e.user_id,e.source_id,e.ts,m.level
                FROM archive_events e JOIN archive_motion m ON e.id=m.event_id
                WHERE e.id=?''', (ident,)).fetchone()
            if existing:
                if tuple(existing) != (uid, source, start, level):
                    abort(409)
                db.execute('UPDATE archive_motion SET end=max(end,?) WHERE event_id=?', (end, ident))
            else:
                if start < now-30:
                    abort(400)
                db.execute('INSERT INTO archive_events VALUES(?,?,?,?,?,NULL)',
                           (ident, uid, source, start, '["motion"]'))
                db.execute('INSERT INTO archive_motion VALUES(?,?,?)', (ident, end, level))

    def info(self,uid):
        with self.db() as db:
            config=db.execute('SELECT * FROM archive_config WHERE user_id=? ORDER BY enabled DESC,source_id',(uid,)).fetchone()
            totals=db.execute('SELECT COUNT(*) n,COALESCE(SUM(bytes),0) bytes,MIN(ts) oldest,MAX(ts) latest FROM archive_frames WHERE user_id=?',(uid,)).fetchone()
            events=[dict(r) for r in db.execute('''SELECT e.*,m.end FROM archive_events e
                LEFT JOIN archive_motion m ON e.id=m.event_id
                WHERE e.user_id=? ORDER BY e.ts DESC LIMIT 100''',(uid,))]
            days=[dict(r) for r in db.execute("SELECT strftime('%Y-%m-%d',ts,'unixepoch') day,COUNT(*) frames FROM archive_frames WHERE user_id=? GROUP BY day ORDER BY day DESC",(uid,))]
            video=db.execute('SELECT COUNT(*) n,COALESCE(SUM(bytes),0) bytes,MAX(end) latest FROM archive_clips WHERE user_id=?',(uid,)).fetchone()
            recorded_sources = [r['source_id'] for r in db.execute(
                """SELECT source_id FROM (SELECT source_id,ts FROM archive_frames WHERE user_id=?
                     UNION ALL SELECT source_id,start FROM archive_clips WHERE user_id=?
                     UNION ALL SELECT source_id,ts FROM archive_events WHERE user_id=?)
                     GROUP BY source_id ORDER BY MAX(ts) DESC""",(uid,uid,uid))]
            source_labels = dict(db.execute('SELECT source_id,label FROM archive_labels WHERE user_id=?',(uid,)))
        for e in events:e["categories"]=json.loads(e["categories"])
        export_file=self.root/uid/'timelapse.mp4'
        totals=dict(totals);totals['bytes']+=export_file.stat().st_size if export_file.exists() else 0
        totals['bytes']+=video['bytes']
        totals['clips']=video['n']
        totals['latest_clip']=video['latest']
        status=self.recording_status(uid)
        if uid not in self.jobs and export_file.exists():self.jobs[uid]={'state':'ready'}
        return dict(recorded_sources=recorded_sources,source_labels=source_labels,config=dict(config) if config else None,usage=dict(totals),events=events,days=days,quota_bytes=self.quota,retention_days=self.retention,slots=max(1,len(self.sources())),job=self.jobs.get(uid),error=status['error'],recordings=status['recordings'],storage=self.storage())
    def save(self,uid,source,frame,ts,reason,change):
        # Idempotent per account/source/capture timestamp, including pre-trigger replay.
        ident=__import__('hashlib').sha256(f'{uid}/{source}/{ts:.3f}'.encode()).hexdigest()[:32]
        with self.db() as db:
            if db.execute('SELECT 1 FROM archive_frames WHERE id=?',(ident,)).fetchone():return ident
        folder=self.root/uid/'frames';folder.mkdir(parents=True,exist_ok=True,mode=0o700)
        h,w=frame.shape[:2];scale=min(960/w,540/h);resized=cv2.resize(frame,(max(1,round(w*scale)),max(1,round(h*scale))))
        image=np.zeros((540,960,3),dtype=np.uint8);rh,rw=resized.shape[:2];image[(540-rh)//2:(540-rh)//2+rh,(960-rw)//2:(960-rw)//2+rw]=cv2.cvtColor(resized,cv2.COLOR_RGB2BGR)
        stamp=datetime.fromtimestamp(ts,timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')
        size=cv2.getTextSize(stamp,cv2.FONT_HERSHEY_SIMPLEX,.55,1)[0];x=950-size[0]
        cv2.rectangle(image,(x-8,507),(959,539),(12,22,28),-1)
        cv2.putText(image,stamp,(x,529),cv2.FONT_HERSHEY_SIMPLEX,.55,(240,247,250),1,cv2.LINE_AA)
        ok,encoded=cv2.imencode('.jpg',image,[cv2.IMWRITE_JPEG_QUALITY,78])
        if not ok:raise RuntimeError('Frame encoding failed')
        with self.lock:
            self.reserve(uid,len(encoded))
            rel=f'{uid}/frames/{ident}.jpg';path=self.root/rel;tmp=path.with_suffix('.tmp');tmp.write_bytes(encoded.tobytes());tmp.replace(path)
            with self.db() as db:db.execute('INSERT OR IGNORE INTO archive_frames VALUES(?,?,?,?,?,?,?,?)',(ident,uid,source,ts,rel,path.stat().st_size,reason,change))
        return ident
    def sample(self,uid,source,frame,ts):
        with self.lock:
            with self.db() as db:config=db.execute('SELECT * FROM archive_config WHERE user_id=? AND source_id=?',(uid,source)).fetchone()
            if not config or not config['enabled'] or config['source_id']!=source:return
            signature=scene_signature(frame);last=self.last.get((uid,source));delta=scene_change(last[1] if last else None,signature)
            h,w=frame.shape[:2];scale=min(1,960/w,540/h);small=cv2.resize(frame,(max(1,round(w*scale)),max(1,round(h*scale))));ring=self.recent.setdefault((uid,source),deque(maxlen=5));ring.append((ts,source,small,delta))
            reason='event' if ts<=self.post_until.get((uid,source),0) else 'change' if delta>=.025 else 'heartbeat' if not last or ts-last[0]>=60 else None
            if reason:
                self.save(uid,source,small,ts,reason,delta);self.last[uid,source]=(ts,signature)
            if ts-self.last_prune.get(uid,0)>=10:self.prune(uid,ts);self.last_prune[uid]=ts
    def record_event(self,source,categories,frame,ts=None,details=None):
        if not categories:return
        ts=ts or time.time()
        with self.lock:
            for config in self.configs():
                if config['source_id']!=source:continue
                uid=config['user_id'];key=(uid,source,tuple(sorted(categories)))
                self.post_until[uid,source]=max(time.time(),ts)+10
                # Multi-scenario events have already passed their own merge windows.
                if not (details and details.get('confirmed')):
                    if ts-self.cooldowns.get(key,0)<30:continue
                    self.cooldowns[key]=ts
                for stamp,previous_source,previous,delta in self.recent.get((uid,source),[]):
                    if previous_source==source:self.save(uid,source,previous,stamp,'pre-event' if stamp<=ts else 'event',delta)
                fid=self.save(uid,source,frame,ts,'trigger',1.0)
                event_id=secrets.token_hex(16)
                with self.db() as db:
                    db.execute('INSERT INTO archive_events VALUES(?,?,?,?,?,?)',(event_id,uid,source,ts,json.dumps(categories),fid))
                    if details:
                        db.execute('INSERT INTO archive_event_details VALUES(?,?)',(event_id,json.dumps(details)))
                self.prune(uid,ts)
    def prune(self,uid,now):
        with self.db() as db:
            total=db.execute('SELECT COALESCE(SUM(bytes),0) FROM archive_frames WHERE user_id=?',(uid,)).fetchone()[0]
            if total <= self.frame_quota:
                rows=db.execute('SELECT id,path,bytes,ts FROM archive_frames WHERE user_id=? AND ts<? ORDER BY ts',
                                (uid,now-self.retention*86400)).fetchall()
            else:
                rows=db.execute('SELECT id,path,bytes,ts FROM archive_frames WHERE user_id=? ORDER BY ts',(uid,)).fetchall()
            for row in rows:
                if row['ts']>=now-self.retention*86400 and total<=self.frame_quota:break
                (self.root/row['path']).unlink(missing_ok=True);db.execute('DELETE FROM archive_frames WHERE id=?',(row['id'],));total-=row['bytes']
            limit=self.clip_limit(db,uid)
            clip_bytes=db.execute('SELECT COALESCE(SUM(bytes),0) FROM archive_clips WHERE user_id=?',(uid,)).fetchone()[0]
            cutoff=now-self.retention*86400
            clips=db.execute('''SELECT id,path,bytes,end FROM archive_clips WHERE user_id=?
                              AND (end<? OR ?) ORDER BY start,id''',(uid,cutoff,clip_bytes>limit)).fetchall()
            for clip in clips:
                if clip['end']>=cutoff and clip_bytes<=limit:break
                (self.root/clip['path']).unlink(missing_ok=True)
                db.execute('DELETE FROM archive_clips WHERE id=?',(clip['id'],))
                clip_bytes-=clip['bytes']
            export=self.root/uid/'timelapse.mp4'
            if export.exists() and export.stat().st_mtime<now-self.retention*86400:
                export.unlink();(self.root/uid/'manifest.json').unlink(missing_ok=True);self.jobs.pop(uid,None)
            db.execute('DELETE FROM archive_events WHERE user_id=? AND ts<?',(uid,now-self.retention*86400))
            db.execute('''DELETE FROM archive_labels WHERE user_id=? AND source_id NOT IN
                          (SELECT source_id FROM archive_frames WHERE user_id=? UNION
                           SELECT source_id FROM archive_config WHERE user_id=? UNION
                           SELECT source_id FROM archive_clips WHERE user_id=? UNION
                           SELECT source_id FROM archive_events WHERE user_id=?)''',(uid,uid,uid,uid,uid))
    def run(self):
        last_cleanup=0
        while self.running:
            with self.lock:
                configs=self.configs()
                self.recorders.sync(configs)
            frames={}
            for config in configs:
                uid=config['user_id'];source=config['source_id']
                try:
                    if source not in frames:frames[source]=self.frame_provider(source)
                    frame=frames[source]
                    if frame is None:self.errors[uid,source]='Waiting for camera';continue
                    self.sample(uid,source,frame,time.time());self.errors.pop((uid,source),None)
                except Exception as exc:
                    logger.warning('Archive capture failed: %s',exc);self.errors[uid,source]=str(exc) if isinstance(exc,StorageFull) else 'Recording unavailable; check host storage and camera.'
            if time.time()-last_cleanup>300:
                self.timeline.prune()
                with self.lock,self.db() as db:
                    for row in db.execute('SELECT DISTINCT user_id FROM archive_config').fetchall():self.prune(row['user_id'],time.time())
                last_cleanup=time.time()
            time.sleep(1)
    def export(self,uid,day):
        datetime.strptime(day,'%Y-%m-%d')
        with self.lock:
            if any(j.get('state')=='working' for j in self.jobs.values()):raise ValueError('Export already running')
            self.reserve(uid,1024*1024)
            self.jobs[uid]={'state':'working','day':day}
        threading.Thread(target=self._export,args=(uid,day),daemon=True).start()
    def _export(self,uid,day):
        folder=self.root/uid;work=folder/'export-work';shutil.rmtree(work,ignore_errors=True);work.mkdir(parents=True,exist_ok=True)
        try:
            start=datetime.strptime(day,'%Y-%m-%d').replace(tzinfo=timezone.utc).timestamp()
            with self.lock,self.db() as db:
                rows=[dict(r) for r in db.execute('SELECT * FROM archive_frames WHERE user_id=? AND ts>=? AND ts<? ORDER BY ts',(uid,start,start+86400))]
                if not rows:raise ValueError('No frames for this day')
                # Hard links preserve this snapshot while retention removes original names.
                for i,row in enumerate(rows):os.link(self.root/row['path'],work/f'{i:08d}.jpg')
            import imageio_ffmpeg
            output=folder/'timelapse.pending.mp4'
            command=[imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-loglevel','error','-y','-framerate','12','-i',str(work/'%08d.jpg'),'-c:v','libx264','-threads','1','-preset','veryfast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart','-fs',str(self.quota//4),str(output)]
            with self.export_lock:
                process=subprocess.Popen(command,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
                deadline=time.monotonic()+600
                try:
                    while process.poll() is None:
                        with self.lock:
                            self.reserve(uid,1024*1024)
                            if output.exists() and output.stat().st_size>=self.quota//4:raise StorageFull('Video exceeds export allowance')
                        if time.monotonic()>deadline:raise TimeoutError('Export timed out')
                        time.sleep(.1)
                    if process.returncode:raise RuntimeError('Video encoding failed')
                finally:
                    if process.poll() is None:process.kill()
                    process.wait()
            if output.stat().st_size>=self.quota//4:raise StorageFull('Video exceeds export allowance')
            # -fs can stop cleanly at its limit: verify every requested frame was encoded.
            cap=cv2.VideoCapture(str(output));count=int(cap.get(cv2.CAP_PROP_FRAME_COUNT));cap.release()
            if count!=len(rows):raise RuntimeError('Incomplete export')
            with self.lock:self.reserve(uid,1024*1024)
            manifest=dict(day=day,fps=12,time_zone='UTC',timestamp_overlay='bottom-right',frames=[{k:r[k] for k in ('source_id','ts','reason','change')} for r in rows])
            metadata=json.dumps(manifest).encode()
            with self.lock:
                self.reserve(uid,len(metadata))
                pending=folder/'manifest.pending.json';pending.write_bytes(metadata)
                output.replace(folder/'timelapse.mp4');pending.replace(folder/'manifest.json')
            self.jobs[uid]={'state':'ready','day':day,'frames':len(rows),'url':'/api/archive/download','metadata_url':'/api/archive/metadata'}
        except Exception:
            logger.exception('Timelapse export failed');self.jobs[uid]={'state':'error','message':'Export failed. Check retained frames and disk space.'}
        finally:
            shutil.rmtree(work,ignore_errors=True)
            (folder/'timelapse.pending.mp4').unlink(missing_ok=True)
            (folder/'manifest.pending.json').unlink(missing_ok=True)

def init_archive(app,accounts,frame_provider,sources,directory=None,start=True):
    archive=Archive(accounts,directory or os.getenv('ARCHIVE_DIR','data/archive'),frame_provider,sources);app.extensions['archive']=archive
    bp=Blueprint('archive',__name__)
    register_timeline(bp, archive.timeline)
    @bp.route('/archive')
    def page():return send_from_directory(app.static_folder,'archive.html')
    @bp.route('/api/archive')
    def status():return jsonify(archive.info(g.user['id']))
    @bp.get('/api/archive/recording')
    def recording():return jsonify(archive.recording_status(g.user['id']))
    @bp.post('/api/archive/motion')
    def motion():
        if g.user['role'] != 'admin':
            abort(403)
        archive.save_motion(g.user['id'], request.get_json(silent=True))
        return '', 204
    @bp.route('/api/archive/capacity',methods=['GET','POST'])
    def capacity():
        change = (request.get_json(silent=True) or {}) if request.method == 'POST' else None
        info, status = archive.capacity(g.user['id'], change)
        return jsonify(info), status

    @bp.get('/api/monitor/timeline/<int:row_id>/thumbnail')
    def thumbnail(row_id):
        if g.user['role'] != 'admin':
            abort(403)
        return archive.thumbnail(g.user['id'], row_id)

    @bp.route('/api/archive/config',methods=['POST'])
    def config():
        data=request.get_json(silent=True) or {}
        try:
            with archive.lock:
                independent = data.get('independent') is True
                source = data.get('source_id') if independent else None
                if independent and (not isinstance(source,str) or 'expected' not in data):
                    return jsonify(error='Invalid camera'),400
                if 'expected' in data and data['expected'] != archive.recording_status(g.user['id'],source)['config']:
                    return jsonify(error='Recording changed in another window. Check the camera and try again.'),409
                archive.configure(g.user['id'],data.get('source_id'),data.get('enabled'),data.get('mode'),independent=independent)
        except ValueError as exc:return jsonify(error=str(exc)),400
        return jsonify(success=True, **archive.recording_status(g.user['id'],source))
    @bp.route('/api/archive/playback')
    def playback():
        try:
            start=float(request.args.get('start',''));end=float(request.args.get('end',''))
            if not math.isfinite(start+end) or not 0<end-start<=90000:raise ValueError()
        except ValueError:return jsonify(error='Invalid playback day'),400
        source=request.args.get('source_id','')
        with archive.db() as db:
            db.execute('BEGIN')
            args=(g.user['id'],source,start,end)
            # Read the loop state in the same snapshot as the finalized clips.
            # A tab may still have the previous camera's cached recording status.
            loop = db.execute("""SELECT 1 FROM archive_config WHERE user_id=? AND source_id=?
                                 AND enabled=1 AND mode='loop'""", args[:2]).fetchone() is not None
            events=[dict(r) for r in db.execute("""SELECT e.id,e.ts,e.categories,e.frame_id,m.end
                    FROM archive_events e LEFT JOIN archive_motion m ON m.event_id=e.id
                    WHERE e.user_id=? AND e.source_id=? AND coalesce(m.end,e.ts)>=? AND e.ts<?
                    ORDER BY e.ts DESC,e.id""",args)]
            clips=[dict(r) for r in db.execute("""SELECT id,start,end FROM archive_clips WHERE user_id=?
                   AND source_id=? AND start<? AND end>? ORDER BY start,id""",(g.user['id'],source,end,start))]
            # Stream the cursor instead of allocating one Python dict per second of the day.
            where=' FROM archive_frames WHERE user_id=? AND source_id=? AND ts>=? AND ts<?'
            total=db.execute('SELECT COUNT(*)'+where,args).fetchone()[0]
            step=max(1,math.ceil(total/2000))
            event_ids={e['frame_id'] for e in events}
            rows=db.execute('SELECT id,ts,reason'+where+' ORDER BY ts,id',args)
            selected=[dict(r) for i,r in enumerate(rows) if i%step==0 or i==total-1 or r['id'] in event_ids]
        for event in events:event['categories']=json.loads(event['categories'])
        return jsonify(frames=selected,events=events,clips=clips,total_frames=total,
                       loop_recording=loop,server_time=time.time())
    @bp.route('/api/archive/clip/<clip_id>')
    def video(clip_id):
        with archive.db() as db:
            row=db.execute('SELECT path FROM archive_clips WHERE user_id=? AND id=?',(g.user['id'],clip_id)).fetchone()
        if not row:abort(404)
        path=archive.root/row['path']
        try:
            return send_file(path,mimetype='video/webm' if path.suffix=='.webm' else 'video/mp4',conditional=True,
                             as_attachment=request.args.get('download')=='1',
                             download_name=clip_id+path.suffix)
        except FileNotFoundError:
            abort(404)

    @bp.route('/api/archive/event/<event_id>')
    def event_detail(event_id):
        with archive.db() as db:
            row=db.execute('''SELECT e.id,e.source_id,e.ts,e.categories,d.details,f.id AS frame_id,m.end,m.level,
                (SELECT c.id FROM archive_clips c WHERE c.user_id=e.user_id AND c.source_id=e.source_id
                    AND c.start<=coalesce(m.end,e.ts) AND c.end>e.ts ORDER BY c.start LIMIT 1) AS clip_id
                FROM archive_events e LEFT JOIN archive_event_details d ON d.event_id=e.id
                LEFT JOIN archive_motion m ON m.event_id=e.id
                LEFT JOIN archive_frames f ON f.id=e.frame_id AND f.user_id=e.user_id AND f.source_id=e.source_id
                WHERE e.user_id=? AND e.id=?''',(g.user['id'],event_id)).fetchone()
            if not row:abort(404)
            item=dict(row)
            item['review']=review_window(db,g.user['id'],row['source_id'],row['ts'],row['end'] or row['ts'])
        item['categories']=json.loads(item['categories'])
        if item['details']:item['details']=json.loads(item['details'])
        return jsonify(item)

    @bp.route('/api/archive/frame/<frame_id>')
    def frame(frame_id):
        with archive.db() as db:row=db.execute('SELECT path FROM archive_frames WHERE user_id=? AND id=?',(g.user['id'],frame_id)).fetchone()
        if not row:abort(404)
        try:
            return send_file(archive.root/row['path'],mimetype='image/jpeg')
        except FileNotFoundError:
            abort(404)
    @bp.route('/api/archive/export',methods=['POST'])
    def export():
        try:archive.export(g.user['id'],(request.get_json(silent=True) or {}).get('day',''))
        except StorageFull as exc:return jsonify(error=str(exc)),409
        except (ValueError,TypeError) as exc:return jsonify(error=str(exc)),400
        return jsonify(success=True),202
    @bp.route('/api/archive/download')
    @bp.route('/api/archive/metadata')
    def download():
        name='manifest.json' if request.path.endswith('metadata') else 'timelapse.mp4';path=archive.root/g.user['id']/name
        with archive.lock:
            job = archive.jobs.get(g.user['id'])
            if job and job['state'] != 'ready':
                return jsonify(error='Export is not ready'),409
            if not path.exists():abort(404)
            return send_file(path,as_attachment=True,download_name=name)
    app.register_blueprint(bp)
    if start:
        atexit.register(archive.recorders.close)
        threading.Thread(target=archive.run,daemon=True,name='archive').start()
    return archive
