"""Offline smoke test for the installed image classifier. No uploads."""
import argparse
import asyncio
import json
from pathlib import Path
import statistics
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'src'))
from services.visual_decisions import evaluate, SCENARIOS

async def main(folder, rounds):
    images=[(p.name,p.read_bytes()) for p in sorted(folder.glob('scenario-*.png'))]
    if not images:
        raise SystemExit('Expected scenario-*.png fixtures')
    examples = {'scenario-fire-smoke.png':{'fire','smoke'}, 'scenario-person-pet.png':{'person','pet'}}
    failures = []
    if rounds < 1:
        raise SystemExit('Use at least one warm round')
    timings=[]
    for i in range(rounds + 1):
        for name,image in images:
            result=await evaluate('siglip2',image,list(SCENARIOS))
            if name in examples:
                for key, value in result['results'].items():
                    expected = 'present' if key in examples[name] else 'absent'
                    if value['state'] != expected:
                        failures.append(f"{name} {key} expected {expected}, got {value['state']}")
            if i==0:
                print(json.dumps({'file':name,'ms':result['total_ms'],'results':result['results']}))
            else:
                timings.append(result['total_ms'])
    print(json.dumps({'warm_calls':len(timings),'median_ms':statistics.median(timings),
                      'max_ms':max(timings),'model':result['vision_model']},ensure_ascii=False))

    if failures:
        raise SystemExit('\n'.join(sorted(set(failures))))

if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',nargs='?',type=Path,default=Path('docs/assets'))
    parser.add_argument('--rounds',type=int,default=5)
    args=parser.parse_args()
    asyncio.run(main(args.folder,args.rounds))
