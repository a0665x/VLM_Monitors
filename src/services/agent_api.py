"""Scoped access to the same monitor operations used by the dashboard."""
import hashlib
import json
import logging
import math
import re
import secrets
import threading
import time
from collections import deque
from pathlib import Path

from flask import Blueprint, current_app, g, jsonify, request
from jsonschema import Draft202012Validator

CONTRACT = Path(__file__).resolve().parents[2] / 'spec/openapi-v1.json'
PRIVATE = {'alert_receiver', 'webhook_url', 'custom_msg', 'motion_session', 'rtsp_url', 'webrtc_url', 'publish_url', 'hls_url'}


def redact(data):
    if isinstance(data, dict):
        return {k: redact(v) for k, v in data.items() if k not in PRIVATE}
    if isinstance(data, list):
        return [redact(v) for v in data]
    return data


class DiagnosticHandler(logging.Handler):
    """Publish error locations, never potentially sensitive formatted log messages."""
    def __init__(self, journal):
        super().__init__(logging.WARNING)
        self.journal = journal

    def emit(self, record):
        if record.name.startswith(('services.', 'src.', 'shared.', 'pipelines.', 'adapters.')) or record.name in ('server', '__main__'):
            self.journal.add('service', logger=record.name, level=record.levelname,
                             line=record.lineno, error_type=record.exc_info[0].__name__ if record.exc_info else None)


class Journal:
    """Process-local bounded diagnostics. Never store HTTP bodies, images or model text."""
    def __init__(self):
        self.lock = threading.Lock()
        self.entries = deque(maxlen=2048)
        self.sequence = 0
        self.instance = secrets.token_hex(8)

    def add(self, kind, **fields):
        with self.lock:
            self.sequence += 1
            self.entries.append(dict(id=self.sequence, ts=time.time(), kind=kind, **fields))

    def read(self, args):
        try:
            after = int(args['after']) if 'after' in args else None
            limit = int(args.get('limit', 50))
            if not 1 <= limit <= 200 or (after is not None and after < 0):
                raise ValueError
        except ValueError:
            return jsonify(error='Invalid log cursor or limit'), 400
        with self.lock:
            first = self.entries[0]['id'] if self.entries else 1
            reset = after is not None and (after > self.sequence or after < first-1 or
                                           args.get('instance', self.instance) != self.instance)
            rows = [r for r in self.entries if (after is None or reset or r['id'] > after)
                    and all(not args.get(k) or args[k] == r.get(k) for k in ('source_id', 'kind'))]
            page = rows[-limit:] if after is None else rows[:limit]
            more = after is not None and len(rows) > limit
            cursor = page[-1]['id'] if more else self.sequence
        return jsonify(items=page, instance=self.instance, after=cursor, reset=reset, more=more)


def route_path():
    return re.sub(r'<(?:[^:>]+:)?([^>]+)>', r'{\1}', request.url_rule.rule) if request.url_rule else ''


def authenticate_agent(store):
    """Return a rejection or establish the principal. Never fall back to a session."""
    key = request.headers['Authorization'].split()
    if len(key) != 2 or key[0].lower() != 'bearer' or len(key[1]) > 128:
        return jsonify(error='Invalid authorization'), 401
    with store.connect() as db:
        row = db.execute("""SELECT k.id,k.user_id,k.scopes FROM agent_keys k
            JOIN users u ON k.user_id=u.id WHERE k.digest=? AND k.expires>? AND u.role='admin'""",
            (hashlib.sha256(key[1].encode()).hexdigest(), time.time())).fetchone()
    if not row:
        return jsonify(error='Invalid or expired agent key'), 401
    g.agent = row['id']
    g.scopes = json.loads(row['scopes'])
    method = 'get' if request.method == 'HEAD' else request.method.lower()
    op = current_app.extensions['agent_ops'].get((route_path(), method))
    if not op or op['x-agent-scope'] not in g.scopes:
        return jsonify(error='Operation outside agent permissions'), 403
    if method == 'post':
        body = request.get_json(silent=True)
        try:
            # Reject non-finite numbers even if the host JSON decoder accepted them.
            json.dumps(body, allow_nan=False)
            error = next(current_app.extensions['agent_validators'][op['operationId']].iter_errors(body), None)
        except (ValueError, RecursionError):
            return jsonify(error='Invalid JSON'), 400
        if error:
            return jsonify(error='Invalid agent arguments', field=list(error.path), rule=error.validator), 400
    g.user = dict(id=row['user_id'], role='admin')
    return None


def init_agent_api(app, store):
    contract = json.loads(CONTRACT.read_text())
    ops = {(path, verb): spec for path, entry in contract['paths'].items()
           for verb, spec in entry.items() if isinstance(spec, dict) and 'x-agent-scope' in spec}
    app.extensions['agent_ops'] = ops
    app.extensions['agent_validators'] = {
        op['operationId']: Draft202012Validator(op['requestBody']['content']['application/json']['schema'])
        for (_, verb), op in ops.items() if verb == 'post'}
    scopes = sorted({op['x-agent-scope'] for op in ops.values()})
    journal = app.extensions['journal'] = Journal()
    bp = Blueprint('agent', __name__)
    with store.connect() as db:
        db.execute("""CREATE TABLE IF NOT EXISTS agent_keys(
            id TEXT PRIMARY KEY,user_id TEXT NOT NULL,name TEXT NOT NULL,digest TEXT UNIQUE NOT NULL,
            scopes TEXT NOT NULL,created REAL NOT NULL,expires REAL NOT NULL)""")

    @bp.get('/api/openapi.json')
    def schema():
        return jsonify(contract)

    @bp.route('/api/agent/keys', methods=['GET', 'POST'])
    def keys():
        if g.user['role'] != 'admin':
            return jsonify(error='Administrator access required'), 403
        uid = g.user['id']
        with store.connect() as db:
            if request.method in ('GET', 'HEAD'):
                items = [dict(r, scopes=json.loads(r['scopes'])) for r in db.execute(
                    'SELECT id,name,scopes,created,expires FROM agent_keys WHERE user_id=? ORDER BY created DESC', (uid,))]
                return jsonify(items=items, available_scopes=scopes)
            data = request.get_json(silent=True) or {}
            name, grants, ttl = data.get('name'), data.get('scopes', ['read']), data.get('ttl_seconds', 86400)
            if (not isinstance(name, str) or not 1 <= len(name.strip()) <= 80 or
                    type(ttl) is not int or not 60 <= ttl <= 2592000 or
                    not isinstance(grants, list) or 'read' not in grants or any(s not in scopes for s in grants)):
                return jsonify(error='Invalid key name, scopes or lifetime'), 400
            token = 'vlm_' + secrets.token_urlsafe(32)
            key_id, now, grants = secrets.token_hex(12), time.time(), sorted(set(grants))
            db.execute('INSERT INTO agent_keys VALUES(?,?,?,?,?,?,?)',
                       (key_id, uid, name.strip(), hashlib.sha256(token.encode()).hexdigest(),
                        json.dumps(grants), now, now+ttl))
        return jsonify(id=key_id, token=token, scopes=grants, expires=now+ttl), 201

    @bp.post('/api/agent/keys/revoke')
    def revoke():
        key_id = (request.get_json(silent=True) or {}).get('id')
        if not isinstance(key_id, str):
            return jsonify(error='Missing key ID'), 400
        with store.connect() as db:
            if not db.execute('DELETE FROM agent_keys WHERE user_id=? AND id=?',
                              (g.user['id'], key_id)).rowcount:
                return jsonify(error='Unknown key'), 404
        return jsonify(success=True)

    @bp.get('/api/agent/capabilities')
    def capabilities():
        granted = getattr(g, 'scopes', scopes)
        return jsonify(scopes=granted, operations=sorted(
            op['operationId'] for op in ops.values() if op['x-agent-scope'] in granted),
            version=contract['info']['version'], browser_cv_requires_tab=True, host_motion_supported=True)

    @bp.get('/api/agent/logs')
    def logs():
        return journal.read(request.args)

    @bp.get('/api/agent/metadata')
    def metadata():
        status = app.extensions['monitor_status']()
        return jsonify(server_time=time.time(), browser_cv_requires_tab=True,
                       host_motion_supported=True, analysis=redact(status),
                       recordings=redact(app.extensions['archive'].recording_status(g.user['id'])['recordings']))

    @bp.post('/api/agent/motion')
    def host_motion():
        from services.camera_modes import mode_for
        from services.host_motion import LEVELS, MotionWatch

        body = request.get_json(silent=True) or {}
        source = body.get('source_id')
        enabled = body.get('enabled')
        sensitivity = body.get('sensitivity', 'medium')
        if (not isinstance(source, str) or type(enabled) is not bool
                or not isinstance(sensitivity, str) or sensitivity not in LEVELS):
            return jsonify(error='Invalid camera, enabled flag or sensitivity'), 400
        uid = g.user['id']
        archive = app.extensions['archive']
        state = app.extensions['monitor_state']()
        key = uid, source
        with archive.lock:
            if enabled:
                if (source not in state.sources or mode_for(state, source) != 'cv'
                        or body.get('camera_revision') != (state.camera_plan or {}).get('revision')):
                    return jsonify(error='Refresh settings and select a CV camera'), 409
                config = archive.recording_status(uid, source)['config']
                if not config or not config['enabled']:
                    return jsonify(error='Enable recording on the camera first'), 409
                watch = archive.host_motion.get(key)
                if not watch or not watch.current() or watch.sensitivity != sensitivity:
                    # Expire any browser grants before this worker begins to write.
                    archive.motion_sessions[key] = secrets.token_hex(16)
                    watch = MotionWatch(archive, state, key, sensitivity)
                    archive.host_motion[key] = watch
                    watch.start()
            elif archive.host_motion.pop(key, None):
                archive.motion_sessions.pop(key, None)
            return jsonify(archive.recording_status(uid, source))

    @bp.get('/api/agent/recordings')
    def recordings():
        return archive_page(False)

    @bp.get('/api/agent/events')
    def events():
        return archive_page(True)

    @bp.get('/api/agent/recordings/<clip_id>')
    def recording(clip_id):
        archive = app.extensions['archive']
        uid = g.user['id']
        with archive.db() as db:
            row = db.execute('SELECT * FROM archive_clips WHERE id=? AND user_id=?', (clip_id, uid)).fetchone()
            if not row:
                return jsonify(error='Recording not found'), 404
            item = clip_info(archive, row)
            item['events'] = [r[0] for r in db.execute("""SELECT e.id FROM archive_events e
                LEFT JOIN archive_motion m ON e.id=m.event_id
                WHERE e.user_id=? AND e.source_id=? AND e.ts<? AND coalesce(m.end,e.ts)>=?
                ORDER BY e.ts,e.id LIMIT 201""", (uid, row['source_id'], row['end'], row['start']))]
            item['more_events'] = len(item['events']) > 200
            item['events'] = item['events'][:200]
        return jsonify(item)

    @app.after_request
    def audit(response):
        if request.path.startswith('/api/') and (request.method == 'POST' or
                (getattr(g, 'agent', None) and request.endpoint != 'agent.logs')):
            body = request.get_json(silent=True) if request.is_json and response.status_code < 400 else None
            source = body.get('source_id') if isinstance(body, dict) else None
            journal.add('api', path=route_path(), method=request.method, status=response.status_code,
                        agent_id=getattr(g, 'agent', None),
                        source_id=source if isinstance(source, str) and len(source) <= 100 else None)
        if getattr(g, 'agent', None) and not response.direct_passthrough:
            if response.is_json:
                response.set_data(app.json.dumps(redact(response.get_json())))
            elif response.status_code >= 400:
                response.set_data(app.json.dumps(dict(error=response.status)))
                response.mimetype = 'application/json'
        return response

    app.register_blueprint(bp)


def clip_info(archive, row):
    item = {k: row[k] for k in ('id', 'source_id', 'start', 'end', 'bytes')}
    path = archive.root / row['path']
    return dict(item, duration=row['end']-row['start'], available=path.is_file(),
                format=path.suffix.lstrip('.'), download_url=f"/api/archive/clip/{row['id']}?download=1")


def archive_page(events):
    """Page by timestamp and ID so new recordings cannot shift results between requests."""
    args, archive = request.args, current_app.extensions['archive']
    try:
        start, end = float(args.get('start', 0)), float(args.get('end', 253402300799))
        limit = int(args.get('limit', 50))
        if not math.isfinite(start+end) or end <= start or not 1 <= limit <= 200:
            raise ValueError
        cursor = args.get('cursor')
        if cursor:
            stamp, ident = cursor.split(':', 1)
            stamp = float(stamp)
            if not math.isfinite(stamp) or not ident:
                raise ValueError
    except ValueError:
        return jsonify(error='Invalid time window, cursor or limit'), 400

    if events:
        sql = """SELECT a.id,a.source_id,a.ts,a.categories,a.frame_id,m.end,m.level,
                 (SELECT c.id FROM archive_clips c WHERE c.user_id=a.user_id AND c.source_id=a.source_id
                  AND c.start<=coalesce(m.end,a.ts) AND c.end>a.ts ORDER BY c.start,c.id LIMIT 1) clip_id
                 FROM archive_events a LEFT JOIN archive_motion m ON a.id=m.event_id
                 WHERE a.user_id=? AND coalesce(m.end,a.ts)>=? AND a.ts<?"""
        column = 'ts'
    else:
        sql = 'SELECT a.* FROM archive_clips a WHERE a.user_id=? AND a.end>? AND a.start<?'
        column = 'start'
    params = [g.user['id'], start, end]
    if args.get('source_id'):
        sql += ' AND a.source_id=?'
        params.append(args['source_id'])
    if cursor:
        sql += f' AND (a.{column},a.id)<(?,?)'
        params.extend([stamp, ident])
    with archive.db() as db:
        rows = db.execute(sql + f' ORDER BY a.{column} DESC,a.id DESC LIMIT ?', [*params, limit+1]).fetchall()
    page = rows[:limit]
    next_cursor = f"{page[-1][column]}:{page[-1]['id']}" if len(rows) > limit else None
    items = ([dict(r, categories=json.loads(r['categories'])) for r in page] if events else
             [clip_info(archive, r) for r in page])
    return jsonify(items=items, next_cursor=next_cursor)
