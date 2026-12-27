"""Loopback-only disposable UI fixture, no live account, camera, archive or notifications."""
from pathlib import Path
import os
import signal
import subprocess
import shutil
import sys
import tempfile
import threading
import time

root = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(root), str(root/'src')]
sandbox = tempfile.TemporaryDirectory()
os.chdir(sandbox.name)
os.environ.update(VLM_BACKEND='ollama', VLM_MODEL='qwen3.5:latest', MODEL_IDLE_SECONDS='8',
                  OLLAMA_BASE_URL='http://127.0.0.1:11434', SIGLIP_DIR=str(root/'temp/models/siglip2'))
if os.environ.get('VLM_UI_FIXTURE') == '1':
    os.environ.update(OLLAMA_BASE_URL='http://127.0.0.1:1', DECISION_URL='http://127.0.0.1:1', DECISION_PORT='1')
for key in ('TYPESAFE_API_KEY','ALLOW_JEV_IMAGES','GOOGLE_CLIENT_ID','AUTH_PUBLIC_URL'):
    os.environ.pop(key, None)
import cv2
import numpy as np
from src import server
from services.accounts import init_accounts
from services.archive import init_archive
from flask import jsonify
from services import client_network, tailnet
from werkzeug.serving import make_server

client_network.live_paths = lambda: {'camera':{'readers':[]}}
tailnet.get_share_status = lambda: {'ready':False}
accounts = init_accounts(server.app, Path(sandbox.name)/'private')
state = server.app_state = server.AppState()
state.decision_settings['mode'] = 'siglip2'
archive = init_archive(server.app, accounts, lambda _:None, lambda:state.sources, start=False)


@server.app.post('/seed-profiles')
def seed_profiles():
    # Deterministic capability matrix, with no model downloads or real inference.
    from types import SimpleNamespace
    server.visual_decisions.provider_status = lambda mode: dict(ready=mode!='jev', model=mode)
    server.decision_health = lambda: dict(ready=True)
    server.ollama_decisions.status = lambda: dict(ready=False, version='0.21.0')
    server.create_inference_client = lambda backend,*args: SimpleNamespace(
        get_models=lambda **kwargs: ['qwen3.5:latest','qwen3-vl:2b','llama3.2-vision:11b'] if backend=='ollama' else [])
    return jsonify(ok=True)


@server.app.post('/seed-timeline')
def seed_timeline():
    uid = accounts.current()['id']
    camera = state.local_source_id
    # Exercise rapid settings writes without depending on optional ONNX wheels.
    server.decision_blocker = lambda settings: None if settings['mode']=='siglip2' else 'Fixture mode only'
    stamp = int(time.time()) - 1201
    for category, offset, duration in [('pet', -1800, 193), ('fire', -1380, 58), ('smoke', -1350, 164),
                                       ('baby', -853, 35), ('person', 0, 3), ('person', 6, 7), ('pet', 270, 510)]:
        for step in (0, duration):
            archive.timeline.record(camera, stamp+offset+step, 0, 'siglip2', 'Fixture', 240,
                                    {category:.88}, duration+1)
        archive.timeline.record(camera, stamp+offset+duration+1, 0, 'siglip2', 'Fixture', 240, {}, 3)
    for ts in (stamp-10,stamp+10):
        archive.save(uid,camera,frame,ts,'trigger',1)
    pattern=Path(sandbox.name)/'sample.mp4'
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-f','lavfi','-i',
                    'testsrc2=size=480x270:rate=15','-t','10','-an','-c:v','libx264',
                    '-threads','2','-preset','veryfast','-g','15','-movflags','+faststart',str(pattern)],check=True)
    for offset in (-14,-4,6,16):
        segment=pattern.with_name('segment.mp4')
        shutil.copyfile(pattern,segment)
        archive.commit_clip(uid,camera,stamp+offset,stamp+offset+10,segment)
    return jsonify(stamp=stamp)


server.prompt_store = server.PromptStore()
engine = server.inference_engine = server.InferenceEngine(server.MockCamera(), server.prompt_store, server.create_inference_client())
worker = server.analysis_thread = server.AnalysisThread(state,engine)
worker.start()
frame = np.zeros((260,300,3), dtype=np.uint8)
cv2.circle(frame, (145,124), 82, (255,0,0), -1)
def generate():
    while True:
        with state.lock:
            state.latest_frame = frame
            state.latest_frame_at = time.time()
        time.sleep(.2)
threading.Thread(target=generate,daemon=True).start()
http = make_server('127.0.0.1',0,server.app,threaded=True)
print(http.server_port, accounts.setup_token, flush=True)
def shutdown(signum, frame):
    raise SystemExit(0)

signal.signal(signal.SIGTERM, shutdown)
try:
    http.serve_forever()
finally:
    http.server_close()
    os.chdir(root)
    sandbox.cleanup()
