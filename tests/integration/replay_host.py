"""Serve an isolated archive for the browser test. Only FFmpeg test patterns are used."""
from pathlib import Path
import signal
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
import shutil

import cv2
from flask import Flask, jsonify
from werkzeug.serving import make_server

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'src'))
from services.accounts import init_accounts
from services.archive import init_archive


def serve(root):
    app=Flask('replay_fixture',static_folder=str(ROOT/'static'))
    accounts=init_accounts(app,root/'private')
    sources={'camera':{'id':'camera','label':'Entrance','ready':True},
             'side':{'id':'side','label':'Garden','ready':True}}
    archive=init_archive(app,accounts,lambda _:None,lambda:sources,directory=root/'archive',start=False)
    @app.get('/api/v1/cameras')
    def cameras():
        return jsonify(sources=list(sources.values()))
    pattern=root/'test.mp4'
    subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-f','lavfi','-i',
                    'testsrc2=size=640x360:rate=15','-t','10','-an','-c:v','libx264','-threads','2',
                    '-preset','veryfast','-g','15','-movflags','+faststart',str(pattern)],check=True)
    cap=cv2.VideoCapture(str(pattern))
    ok,image=cap.read()
    cap.release()
    assert ok
    rgb=cv2.cvtColor(image,cv2.COLOR_BGR2RGB)
    @app.post('/seed')
    def seed():
        uid=accounts.current()['id']
        now=time.time()
        origin=now-360 if time.localtime(now).tm_hour else now+10
        archive.configure(uid,'camera',True,'loop')
        for i in (0,10,20,90):
            path=root/'segment.mp4'
            shutil.copyfile(pattern,path)
            archive.commit_clip(uid,'camera',origin+i,origin+i+10,path)
        for i in (0,5,10,92):
            archive.save(uid,'camera',rgb,origin+i,'change',.6)
        for key,seconds in (('person',12),('pet',24),('fire',93)):
            archive.record_event('camera',[key],rgb,origin+seconds,details={
                'model':'Sample model','explanation':'Sample text','latency_ms':350,
                'results':{key:{'state':'present','probabilities':{'present':.81,'absent':.19,'unknown':0}}}})
        archive.configure(uid,'camera',False,'loop')
        for i in range(5):
            archive.save(uid,'side',rgb,origin+i,'heartbeat',0)
        return jsonify(start=origin)
    server=make_server('127.0.0.1',0,app,threaded=True)
    print(server.server_port,accounts.setup_token,flush=True)
    try:server.serve_forever()
    finally:server.server_close()


if __name__=='__main__':
    signal.signal(signal.SIGTERM,lambda *_:sys.exit(0))
    with TemporaryDirectory() as folder:serve(Path(folder))
