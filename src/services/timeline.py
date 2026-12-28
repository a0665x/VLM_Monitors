"""Admin monitor history. Only positive intervals, never images or prompt text."""
from bisect import bisect_right
import math
import time

from flask import abort, g, jsonify, request

RETENTION = 7 * 86400
PADDING = 10
SEGMENT_GAP = .35


def review_window(db, uid, source, start, end):
    """Resolve media only for this viewer and camera, including across local midnight."""
    left, right = start - PADDING, end + PADDING
    recording = db.execute("""SELECT 1 FROM archive_config
        WHERE user_id=? AND source_id=? AND enabled=1 AND mode='loop'""",
        (uid, source)).fetchone() is not None
    clips = [dict(r) for r in db.execute("""SELECT id,start,end FROM archive_clips
        WHERE user_id=? AND source_id=? AND start<? AND end>? ORDER BY start""",
        (uid, source, right, left))]
    # Adjacent footage on either side of a recording outage is not the event.
    hit = next((i for i,c in enumerate(clips) if c['start'] <= end and c['end'] > start), None)
    if hit is not None:
        # Allow small timestamp jitter at segment boundaries. Never jump an outage.
        lo = hi = hit
        while lo and clips[lo]['start'] - clips[lo-1]['end'] <= SEGMENT_GAP:
            lo -= 1
        while hi+1 < len(clips) and clips[hi+1]['start'] - clips[hi]['end'] <= SEGMENT_GAP:
            hi += 1
        clips = clips[lo:hi+1]
    else:
        clips = []
    frame = db.execute("""SELECT id,ts FROM archive_frames WHERE user_id=? AND source_id=?
        AND ts>=? AND ts<=? ORDER BY ts LIMIT 1""", (uid, source, start, end)).fetchone()
    # A file becomes seekable only after the segment muxer closes it.
    pending = recording and time.time() < right + 15 and (not clips or clips[-1]['end'] < right-.05)
    return dict(start=left, end=right, trigger=start, clips=clips, recording=recording,
                pending=pending, frame=dict(frame) if frame else None)


class EventTimeline:
    def __init__(self, connect):
        self.connect = connect
        self.open = {}
        with connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS monitor_intervals(
                    id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT NOT NULL,
                    category TEXT NOT NULL, start REAL NOT NULL, end REAL NOT NULL,
                    samples INTEGER NOT NULL, mode TEXT NOT NULL, model TEXT NOT NULL,
                    peak REAL, latency INTEGER NOT NULL);
                CREATE INDEX IF NOT EXISTS intervals_camera ON monitor_intervals(source,end);
                CREATE INDEX IF NOT EXISTS intervals_next ON monitor_intervals(source,category,id);
                CREATE INDEX IF NOT EXISTS intervals_expiry ON monitor_intervals(end);
            """)

    def prune(self):
        cutoff = time.time() - RETENTION
        with self.connect() as db:
            db.execute("DELETE FROM monitor_intervals WHERE end<?", (cutoff,))
            db.execute("UPDATE monitor_intervals SET start=? WHERE start<?", (cutoff, cutoff))

    def record(self, source, stamp, epoch, mode, model, latency, hits, max_gap):
        """One writer per server. A pause, missed sample or negative closes the run."""
        previous = self.open.pop(source, {})
        if not hits:
            return
        active = {}
        with self.connect() as db:
            for category, score in hits.items():
                prior = previous.get(category)
                if prior and prior[0] == epoch and 0 < stamp-prior[1] <= max_gap:
                    changed = db.execute("""UPDATE monitor_intervals SET end=?, samples=samples+1,
                        peak=CASE WHEN peak IS NULL OR ? > peak THEN ? ELSE peak END,latency=?
                        WHERE id=?""", (stamp, score, score, latency, prior[2]))
                    if changed.rowcount:
                        active[category] = (epoch, stamp, prior[2])
                        continue
                row = db.execute("""INSERT INTO monitor_intervals
                    (source,category,start,end,samples,mode,model,peak,latency)
                    VALUES(?,?,?,?,1,?,?,?,?)""", (source, category, stamp, stamp, mode, model, score, latency))
                active[category] = (epoch, stamp, row.lastrowid)
        self.open[source] = active

    def record_confirmed(self, source, mode, model, latency, intervals):
        """The trigger tracker owns each interval, including its identity across short dips."""
        inserted = []
        with self.connect() as db:
            for category, run in intervals.items():
                if run.row_id is not None:
                    updated = db.execute("""UPDATE monitor_intervals SET end=?,samples=?,peak=?,latency=?
                        WHERE id=? AND source=? AND category=?""",
                        (run.end, run.samples, run.peak, latency, run.row_id, source, category))
                    if updated.rowcount:
                        continue
                row = db.execute("""INSERT INTO monitor_intervals
                    (source,category,start,end,samples,mode,model,peak,latency)
                    VALUES(?,?,?,?,?,?,?,?,?)""",
                    (source, category, run.start, run.end, run.samples, mode, model, run.peak, latency))
                inserted.append((run, row.lastrowid))
        for run, row_id in inserted:
            run.row_id = row_id

    def window(self, source, start, end, bins, footage=()):
        """Group starts within a screen column. Long intervals retain their end."""
        step = (end-start)/bins
        since = max(time.time()-RETENTION, start)
        # Test each actual run before grouping. A recording in the gap between
        # two triggers must not light the combined bar. Spans are sorted/disjoint.
        starts = [clip['start'] for clip in footage]

        def recorded(left, right):
            index = bisect_right(starts, right) - 1
            return index >= 0 and footage[index]['end'] > left

        with self.connect() as db:
            db.create_function('recorded', 2, recorded)
            rows = db.execute("""SELECT category, MAX(recorded(start,end)) AS video, MIN(start) AS start, MAX(end) AS end,
                COUNT(*) AS runs, SUM(samples) AS samples, MIN(id) AS id
                FROM monitor_intervals WHERE source=? AND end>=? AND start<?
                GROUP BY category, CAST((max(start,?)-?)/? AS INTEGER)
                ORDER BY MIN(start)""", (source, since, end, start, start, step))
            # Also combine near neighbours that straddle a bin boundary.
            # Keep individual rows intact for zoom and previous/next navigation.
            groups, last = [], {}
            for row in rows:
                previous = last.get(row['category'])
                if previous and row['start'] - previous['end'] < step:
                    previous['end'] = max(previous['end'], row['end'])
                    previous['video'] |= row['video']
                    previous['runs'] += row['runs']
                    previous['samples'] += row['samples']
                else:
                    last[row['category']] = item = dict(row)
                    groups.append(item)
            for group in groups:
                group['video'] = bool(group['video'])
            return groups

    def motion_window(self, uid, source, start, end):
        # Browser CV belongs to the viewer's recordings, never the global AI table.
        with self.connect() as db:
            rows = db.execute('''SELECT e.id,e.ts AS start,m.end,m.level
                FROM archive_events e JOIN archive_motion m ON e.id=m.event_id
                WHERE e.user_id=? AND e.source_id=? AND m.end>=? AND e.ts<?
                ORDER BY e.ts DESC LIMIT 4096''', (uid, source, max(start,time.time()-RETENTION), end))
            return [dict(row, category='motion', runs=1) for row in rows]

    def cameras(self, uid=None):
        with self.connect() as db:
            since = time.time()-RETENTION
            sources = {r[0] for r in db.execute(
                'SELECT DISTINCT source FROM monitor_intervals WHERE end>=?', (since,))}
            if uid:
                sources.update(r[0] for r in db.execute('''SELECT DISTINCT e.source_id
                    FROM archive_events e JOIN archive_motion m ON e.id=m.event_id
                    WHERE e.user_id=? AND m.end>=?''', (uid, since)))
            return sorted(sources)

    def footage(self, uid, source, start, end):
        """Only closed files are playable. Send merged spans without media identifiers."""
        spans = []
        with self.connect() as db:
            for left, right in db.execute("""SELECT start,end FROM archive_clips
                WHERE user_id=? AND source_id=? AND start<? AND end>? ORDER BY start""",
                (uid, source, end, start)):
                if spans and left <= spans[-1]['end']:
                    spans[-1]['end'] = max(spans[-1]['end'], right)
                else:
                    spans.append(dict(start=left, end=right))
        return spans

    def detail(self, row_id, uid):
        with self.connect() as db:
            row = db.execute('SELECT * FROM monitor_intervals WHERE id=? AND end>=?',
                             (row_id, time.time()-RETENTION)).fetchone()
            if not row:
                abort(404)
            event = dict(row)
            # Recording is opt-in and always resolved for the signed-in viewer.
            event['review'] = review = review_window(db, uid, row['source'], row['start'], row['end'])
            frame, clips = review['frame'], review['clips']
            event['playback'] = (max(row['start'], clips[0]['start']) if clips
                                 else frame['ts'] if frame else None)
            event['video'] = bool(clips)
            following = db.execute("""SELECT id FROM monitor_intervals
                WHERE source=? AND category=? AND id>? ORDER BY id LIMIT 1""",
                (row['source'], row['category'], row_id)).fetchone()
            event['next'] = following['id'] if following else None
            return event


def register_timeline(bp, timeline):
    @bp.get('/api/monitor/timeline')
    def intervals():
        if g.user['role'] != 'admin':
            abort(403)
        try:
            source = request.args.get('source_id', '')
            start, end = float(request.args.get('start', '')), float(request.args.get('end', ''))
            bins = int(request.args.get('bins', 180))
            if (not source or len(source) > 100 or not math.isfinite(start+end)
                    or not 0 < end-start <= RETENTION+1 or not 1 <= bins <= 360):
                raise ValueError()
        except (TypeError, ValueError):
            return jsonify(error="Invalid timeline window"), 400
        uid = g.user['id']
        footage = timeline.footage(uid, source, start, end)
        rows = (timeline.motion_window(uid, source, start, end) if request.args.get('mode') == 'cv'
                else timeline.window(source, start, end, bins, footage))
        if request.args.get('mode') == 'all':
            rows.extend(timeline.motion_window(uid, source, start, end))
        return jsonify(intervals=rows, footage=footage)

    @bp.get('/api/monitor/timeline/cameras')
    def history_cameras():
        if g.user['role'] != 'admin':
            abort(403)
        return jsonify(cameras=timeline.cameras(g.user['id']))

    @bp.get('/api/monitor/timeline/<int:row_id>')
    def detail(row_id):
        if g.user['role'] != 'admin':
            abort(403)
        return jsonify(timeline.detail(row_id, g.user['id']))
