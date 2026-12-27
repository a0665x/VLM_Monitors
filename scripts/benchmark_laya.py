"""Measure a private Laya worker with synthetic input and no connection to the camera."""
import argparse
import base64
from io import BytesIO
import json
import os
from pathlib import Path
import statistics
import sys
import time


def worker_stats(pid):
    proc = Path('/proc') / str(pid)
    mem = {}
    for line in (proc / 'status').read_text().splitlines():
        key, _, value = line.partition(':')
        if key in {'VmHWM', 'VmRSS', 'VmSwap'}:
            mem[key] = round(int(value.split()[0]) / 1024, 1)
    times = (proc / 'stat').read_text().rsplit(')', 1)[1].split()
    cpu = (int(times[11]) + int(times[12])) / os.sysconf('SC_CLK_TCK')
    return cpu, mem


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repeat', type=int, default=3, choices=range(1, 21))
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    sys.path[:0] = [str(root), str(root / 'src')]
    os.environ.update(HF_HUB_OFFLINE='1', HF_HUB_DISABLE_PROGRESS_BARS='1',
                      OMP_NUM_THREADS=os.environ.get('DECISION_THREADS', '4'), OPENBLAS_NUM_THREADS='1')
    os.environ.setdefault('DECISION_MODELS_DIR', str(root / 'temp/models/decisions'))
    from PIL import Image, ImageDraw
    from scripts import decision_server as server
    from services.decisions import SCENARIOS
    if not server.health()['laya']['ready']:
        raise SystemExit('Laya weights or package unavailable')
    frame = Image.new('RGB', (320, 240), 'black')
    ImageDraw.Draw(frame).ellipse((85, 45, 235, 195), fill='red')
    buf = BytesIO()
    frame.save(buf, format='JPEG', quality=90)
    image = base64.b64encode(buf.getvalue()).decode('ascii')
    samples = {}
    try:
        for group, selected, count in [('cold', list(SCENARIOS), 1),
                                        ('warm_all', list(SCENARIOS), args.repeat),
                                        ('warm_person', ['person'], args.repeat)]:
            samples[group] = []
            for _ in range(count):
                request = server.ImageRequest(image=image, scenarios=selected)
                previous = server.process.pid if server.process else None
                before = worker_stats(previous)[0] if previous else 0
                start = time.monotonic()
                response = server.laya(request)
                elapsed = time.monotonic() - start
                pid = server.process.pid
                if previous is not None and pid != previous:
                    raise RuntimeError('Worker restarted during warm benchmark')
                cpu, mem = worker_stats(pid)
                states = {k: v['state'] for k, v in response['results'].items()}
                if set(states) != set(selected) or not server.health()['laya']['loaded']:
                    raise RuntimeError('Incomplete classification')
                row = dict(group=group, seconds=round(elapsed, 3), worker_cpu_pct=round(100*(cpu-before)/elapsed, 1),
                           rss_mib=mem['VmRSS'], peak_mib=mem['VmHWM'], swap_mib=mem.get('VmSwap'),
                           model=response['model'], device=response['device'], dtype=response['dtype'],
                           cuda_peak_mib=response.get('cuda_peak_mib'), states=states)
                samples[group].append(elapsed)
                print(json.dumps(row, ensure_ascii=False), flush=True)
        for group, runs in samples.items():
            median = statistics.median(runs)
            print(json.dumps(dict(group=group, count=len(runs), median_s=round(median, 3),
                                  frames_per_minute=round(60/median, 2))), flush=True)
    finally:
        server.stop_worker()


if __name__ == '__main__':
    main()
