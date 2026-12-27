"""Exercise real MediaMTX -> FFmpeg stream copy -> private browser-ready clips.
Run only in an isolated test container with --network none.
"""
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2]/'src'))
from services.accounts import Accounts
from services.archive import Archive
from services import loop_recording


def run(folder, codec):
    loop_recording.SEGMENT_SECONDS=3
    archive=Archive(Accounts(folder/'private'),folder/'recordings',lambda _: np.zeros((144,256,3),np.uint8),
                    lambda: {'agx-local':{'is_local':True}})
    user='sample'
    archive.configure(user,'agx-local',True,'loop')
    media=subprocess.Popen(['mediamtx','config/mediamtx.local.yml'],stdout=subprocess.DEVNULL)
    pub=None
    try:
        time.sleep(1)
        assert media.poll() is None
        encoder=(['-c:v','libvpx','-deadline','realtime','-cpu-used','8','-lag-in-frames','0']
                 if codec=='vp8' else ['-c:v','libx264','-preset','ultrafast','-tune','zerolatency'])
        pub=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-re','-f','lavfi','-i',
                              'testsrc2=size=640x360:rate=24','-an',*encoder,'-threads','2','-g','24','-rtsp_transport','tcp','-f','rtsp','rtsp://127.0.0.1:8554/camera'])
        start=time.time()
        while time.time()-start < 24:
            archive.recorders.sync(archive.configs())
            with archive.db() as db:
                if db.execute('SELECT COUNT(*) FROM archive_clips').fetchone()[0]>=2:break
            time.sleep(.25)
        time.sleep(1.2)
        archive.configure(user,'agx-local',False)
        archive.recorders.close()
        with archive.db() as db:
            rows=db.execute('SELECT * FROM archive_clips ORDER BY start').fetchall()
        print('closed',[(round(r['end']-r['start'],2),r['bytes']) for r in rows])
        assert len(rows)>=3, (len(rows),archive.info(user)['error'])
        for i,r in enumerate(rows):
            path=archive.root/r['path']
            assert path.suffix==('.webm' if codec=='vp8' else '.mp4'),path.suffix
            cap=cv2.VideoCapture(str(path))
            try:
                assert cap.isOpened()
                ok,frame=cap.read()
                assert ok and frame.shape == (360,640,3)
                actual=cap.get(cv2.CAP_PROP_FRAME_COUNT)/cap.get(cv2.CAP_PROP_FPS)
                assert abs(actual-(r['end']-r['start'])) < .35,(actual,r['end']-r['start'])
            finally:cap.release()
            assert start-1 <= r['start'] < r['end'] <= time.time()+1
            if i:assert abs(r['start']-rows[i-1]['end'])<.35
            print('segment',i,round(actual,2),'seconds',r['bytes'],'bytes')
        assert not list((archive.root/user).glob('.recording-*'))
        assert not archive.configs()
        print('PASS streamed, closed, indexed and decoded consecutive video segments')
    finally:
        archive.recorders.close()
        for process in [pub,media]:
            if process:
                process.terminate()
                process.wait(timeout=5)


if __name__=='__main__':
    if not Path('/.dockerenv').exists() or os.listdir('/sys/class/net')!=['lo']:
        raise SystemExit('Use an isolated Docker container with --network none')
    with TemporaryDirectory() as folder:
        run(Path(folder),sys.argv[1] if len(sys.argv)>1 else 'h264')
