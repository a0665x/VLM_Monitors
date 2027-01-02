#!/usr/bin/env python3
"""Render real WebUI assets with synthetic fixtures. No camera/model/service imports.
Run: .venv/bin/python scripts/docs_preview.py (loopback port 5055).
"""
from pathlib import Path
from io import BytesIO
import time
import os
from flask import Flask, jsonify, request, send_from_directory, Response
import qrcode
import qrcode.image.svg
ROOT = Path(__file__).resolve().parents[1]
app = Flask(__name__, static_folder=str(ROOT/'static'))
selected = 'host-camera'
LANGUAGE = os.environ.get('VLM_DOCS_LANGUAGE', 'en')
if LANGUAGE not in {'en', 'zh-TW'}:
    raise ValueError('Documentation language must be en or zh-TW')
ZH = LANGUAGE == 'zh-TW'

# Demo-only user-defined scenario names. No new live detector, classifier, or
# validated accuracy is implied. Their example results remain unknown.
CUSTOM_SCENARIOS = [
    dict(id='user_000000000001', name='疑似闖入' if ZH else 'Possible intrusion',
         prompt='是否可見有人進入室內？無法從畫面確認身分或授權。' if ZH else 'Is a person visibly entering the room? Identity and permission cannot be determined from the image.'),
    dict(id='user_000000000002', name='門外有人' if ZH else 'Door visitor',
         prompt='門外是否可見有人？' if ZH else 'Is a person visible near the door?'),
    dict(id='user_000000000003', name='疑似跌倒' if ZH else 'Possible fall',
         prompt='是否可見有人倒在地板上？需要人工確認。' if ZH else 'Is a person visibly lying on the floor? Human review is required.'),
]
BUILT_IN = ['person','baby','fire','smoke','pet']
settings = {'mode':'siglip2','scenarios':BUILT_IN + [row['id'] for row in CUSTOM_SCENARIOS],
            'custom_scenarios':CUSTOM_SCENARIOS}
SOURCES = [
    dict(id='host-camera',path='camera',label='主機相機 · 客廳' if ZH else 'Host camera · Living room',is_local=True),
    dict(id='phone-kitchen',path='phone-kitchen',label='手機 · 廚房' if ZH else 'Phone · Kitchen',is_local=False),
]
SOURCES = [dict(s,status='online',ready=True,webrtc_url='/proxy/webrtc/'+s['path']) for s in SOURCES]

MODEL = 'SigLIP 2 B/16 · ONNX FP16'

def demo_decision(source):
    values = [.01,.01,.94,.88,.02] if source == 'phone-kitchen' else [.97,.01,.01,.02,.93]
    results = {key:dict(state='present' if p>.5 else 'absent', probabilities=dict(present=p,absent=round(1-p-.01,4),unknown=.01)) for key,p in zip(BUILT_IN,values)}
    results.update({row['id']:dict(state='unknown',probabilities=None) for row in CUSTOM_SCENARIOS})
    return dict(results=results,frame_id=source,timestamp='2026-09-26T08:00:00Z',source_id=source,analysis_epoch=0,method='image_text_ensemble',vision_model=MODEL,decision_model='image_text_ensemble',calibrated=False,observations='合成場景' if ZH else 'Synthetic scene',vision_ms=0,decision_ms=0,total_ms=0)

def status():
    kitchen = selected == 'phone-kitchen'
    source_results = {s['id']:dict(mode='siglip2',decision=demo_decision(s['id']),model=MODEL) for s in SOURCES}
    return dict(active_model=MODEL,analysis_epoch=0,last_inference_model=MODEL,source_id=selected,source_label=SOURCES[int(kitchen)]['label'],ui_mode='situation',auto_analyze=False,analysis_running=False,analysis_interval=5,risk=False,score=0,scoring_model='qwen2.5vl:3b',inference_backend='ollama',last_inference_error='',last_inference_text='Synthetic scene · illustrative scores',explanation='Synthetic scene · illustrative scores · no live inference',risk_threshold=3,show_inference_overlay=False,sound_detection_enabled=False,sound_db=-120,decision_settings=settings,decision_result=demo_decision(selected),camera_modes={s['id']:'siglip2' for s in SOURCES},camera_revision=1,source_results=source_results)

@app.route('/')
@app.route('/join')
@app.route('/archive')
def page():
    name={'/join':'join.html','/archive':'archive.html'}.get(request.path,'index.html')
    html=(ROOT/'static'/name).read_text()
    html=html.replace('/static/vendor/socket.io.min.js','/docs/demo/socket.js').replace('/static/js/media-player.js','/docs/demo/preview.js')
    if '/docs/demo/preview.js' not in html:
        html=html.replace('</body>', '<script src="/docs/demo/preview.js"></script></body>')
    html=html.replace('</head>','<link rel="stylesheet" href="/docs/demo/preview.css"></head>')
    return Response(html, mimetype='text/html', headers={'Permissions-Policy':'camera=(), microphone=()'})

@app.route('/auth/status')
def demo_account():return jsonify(user=dict(name='示範主機' if ZH else 'Demo host',role='admin'),csrf='preview',google_enabled=False,setup_required=False)

@app.route('/docs/<path:name>')
def assets(name):return send_from_directory(ROOT/'docs',name)

@app.route('/api/share/qr.svg')
def qr():
    output=BytesIO();qrcode.make('https://example.com/vlm-monitor-demo',error_correction=qrcode.constants.ERROR_CORRECT_Q,image_factory=qrcode.image.svg.SvgPathFillImage).save(output)
    return Response(output.getvalue(),mimetype='image/svg+xml')

@app.route('/api/<path:name>',methods=['GET','POST'])
def api(name):
    global selected
    if request.method=='POST':
        if name=='mode':return jsonify(success=True,mode='situation',selected_source_id=selected)
        if name in {'sources/select','v1/sources/select'}:
            source_id=(request.get_json(silent=True) or {}).get('source_id')
            if source_id not in {s['id'] for s in SOURCES}:return jsonify(error='Unknown demo source'),400
            selected=source_id
            return jsonify(success=True,selected_source_id=selected,sources=SOURCES)
        return jsonify(success=False,error='Documentation preview: live actions are disabled.'),403
    if name=='monitor/timeline':
        # Illustrative intervals only; never read a real recording database.
        start=float(request.args.get('start',0)); end=min(time.time(),float(request.args.get('end',start+3600)))
        if end<=start:return jsonify(intervals=[],footage=[])
        span=end-start
        entries=[('person',.18,.08),('pet',.40,.12),('person',.65,.05)] if request.args.get('source_id')=='host-camera' else [('fire',.48,.12),('smoke',.51,.14)]
        return jsonify(intervals=[dict(id=i+1,category=category,start=start+span*offset,end=start+span*(offset+duration),runs=1,samples=5,video=True) for i,(category,offset,duration) in enumerate(entries)],footage=[dict(start=start+span*.10,end=start+span*.83)])
    if name=='archive':
        from datetime import datetime,timezone
        return jsonify(config={'source_id':'host-camera','enabled':False},recorded_sources=['host-camera','phone-kitchen'],usage={'n':120,'bytes':18000000},quota_bytes=1073741824,retention_days=7,days=[{'day':datetime.now(timezone.utc).strftime('%Y-%m-%d'),'frames':120}],storage={'paused':False},job=None,error='')
    if name=='archive/playback':
        start=float(request.args.get('start',0))+9*3600
        return jsonify(frames=[dict(id='demo-'+str(i),ts=start+i*60,reason='change') for i in range(30)],events=[dict(id='demo-event',ts=start+5*60,frame_id='demo-5',categories=['person','pet'])],total_frames=30)
    if name.startswith('archive/frame/demo-'):return send_from_directory(ROOT/'docs/assets','scenario-person-pet.png')
    routes={
      'status':status(),
      'monitor/timeline/cameras':dict(cameras=[s['id'] for s in SOURCES]),
      'archive/recording':dict(config=dict(source_id='host-camera',enabled=False,mode='loop'),recordings={}),
      'archive/capacity':dict(limit_bytes=1073741824,used_bytes=18000000,min_bytes=16777216,max_bytes=1073741824),
      'v1/session':dict(api_version=1,role='admin',can_select_ai=True),
      'v1/cameras':dict(api_version=1,media_ready=True,share_ready=True,service_connected=True,
                        sources=SOURCES,selected_source_id=selected,backend='siglip2',model=MODEL,analysis=status()),
      'service':dict(inference_backend='ollama'),
      'sources':dict(sources=SOURCES,selected_source_id=selected),
      'network':dict(sources=SOURCES,selected_source_id=selected,share_ready=True,media_ready=True,backend='ollama',model='qwen2.5vl:3b'),
      'share':dict(ready=True,url='https://example.com/vlm-monitor-demo',message='Documentation QR only'),
      'public-urls':dict(ui='',webrtc=''),
      'metrics':dict(cpu_percent=0,ram_percent=0,gpu_percent=0),
      'settings/decisions':dict(settings=settings,service=dict(ready=True),providers=dict(siglip2=dict(ready=True,model=MODEL),jev=dict(ready=False)),smoothing_presets=dict(one=[5,1],quick=[5,2],standard=[5,3],steady=[5,4],five=[5,5]),smoothing_default='standard',camera_revision=1,image_questions={'siglip2':dict(zip(BUILT_IN,['Is a person visible?','Is a baby visibly showing distress?','Are visible flames present?','Is smoke visible?','Is a cat or dog visible?']))},prompt='',epoch=0,auto=False,engine=dict(backend='ollama',model='qwen2.5vl:3b')),
      'settings/engine':dict(current_backend='ollama',current_model='qwen2.5vl:3b',backend='ollama',model='qwen2.5vl:3b',models=['qwen2.5vl:3b'],available=True),
      'models/vision':dict(models=['qwen2.5vl:3b']),
      'devices/video':dict(devices=[]),'devices/audio':dict(devices=[]),
      'prompt/current':dict(text='Is there a person visible in the image?'),
      'prompt/history':dict(history=[]),
    }
    return jsonify(routes.get(name,{}))

if __name__ == '__main__':
    import argparse
    from werkzeug.serving import make_server
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=5055)
    httpd = make_server('127.0.0.1', parser.parse_args().port, app, threaded=True)
    print('http://127.0.0.1:' + str(httpd.server_port), flush=True)
    httpd.serve_forever()
