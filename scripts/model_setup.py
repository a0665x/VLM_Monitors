"""Prepare optional models or seed a fresh deployment before monitoring starts."""
import argparse
import json
import time
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
VISION = '需要先有視覺模型讀圖。可在「設定 → 安裝視覺模型」安裝，或從模型清單選擇 Ollama 視覺模型。'
OLLAMA = '使用本機 Ollama。下載大小依版本而異，可先在設定頁查看容量。'
# IDs are also the complete allowlist for non-interactive use.
MODELS = {
    'siglip2': ('JEV · SigLIP 2', 'Docker 預設，CPU，約 785 MB。原生環境另需 requirements-vision.txt。'),
    'smolvlm': ('JEV · Laya Vision SmolVLM 201M', '直接讀圖，約 810 MB。請先確認符合非商業授權 CC BY-NC-SA 4.0。'),
    'laya': ('JEV · Laya Vega + Qwen3.5', '直接讀圖，含讀圖模型，約 1.84 GB。'),
    'qwen': ('JEV · Qwen2.5 1.5B 文字分類', '約 3.1 GB。' + VISION),
    'ollama:laya': ('JEV · Ollama Laya', '需本機 Ollama 0.40.4 以上。' + VISION),
    'ollama-laya': ('JEV · 隔離版 Ollama Laya', '僅 JetPack 6，另需 tar 與 zstd。' + VISION),
    'ollama:qwen3-vl:2b': ('VLM · Qwen3 VL 2B', OLLAMA),
    'ollama:qwen3.5:0.8b-q8_0': ('VLM · Qwen3.5 0.8B', OLLAMA),
    'ollama:qwen3.5:2b-q4_K_M': ('VLM · Qwen3.5 2B', OLLAMA),
    'ollama:llama3.2-vision:11b': ('VLM · Llama 3.2 Vision 11B', OLLAMA),
}


def catalog(first=False):
    print('步驟 1/3  選擇用途與模型（容量不含執行環境）')
    print('只有 CPU？情境偵測建議 SigLIP 2。畫面解說先試 Qwen3.5 0.8B，較大的視覺模型可能逾時。')
    for number, (key, (name, note)) in enumerate(MODELS.items(), 1):
        print(f'{number:2}) {name}  [{key}]\n    {note}')
    print('CV 定點變化在網頁執行，無須權重。雲端 Jev 另需金鑰與傳輸授權。')
    print(' 0) 取消安裝' if first else ' 0) 略過，保留目前設定')


def command(key, check):
    if key.startswith('ollama:'):
        return ['ollama', 'show' if check else 'pull', key.split(':', 1)[1]]
    if key == 'siglip2':
        cmd = ['python3', 'scripts/fetch-vision.py']
    else:
        cmd = ['./run.sh', 'decision-setup', '--model', key]
    return cmd + (['--check'] if check else [])


def install_model(key, check=False):
    env = os.environ.copy()
    if key.startswith('ollama:'):
        env['OLLAMA_HOST'] = 'http://127.0.0.1:11434'
        if not check and (sys.stdin.isatty() or not shutil.which('ollama')):
            subprocess.run(['bash', 'scripts/model-prereqs.sh', 'ollama'], cwd=ROOT, check=True)
        if not shutil.which('ollama'):
            raise RuntimeError('找不到 ollama。請從互動終端執行 ./run.sh models。')
    subprocess.run(command(key, check), cwd=ROOT, env=env, check=True)


def classifier(key):
    from urllib.request import build_opener, ProxyHandler
    port = int(os.getenv('DECISION_PORT', '18051'))
    field = {'smolvlm': 'smolvlm', 'laya': 'laya', 'ollama-laya': 'ollama_laya'}.get(key)
    client = build_opener(ProxyHandler({}))
    subprocess.run(['./run.sh', 'decision-up'], cwd=ROOT, check=True)
    for _ in range(30):
        try:
            with client.open(f'http://127.0.0.1:{port}/health', timeout=2) as response:
                state = json.load(response)
            if (state.get(field, {}) if field else state).get('ready'):
                return
        except (OSError, ValueError):
            pass
        time.sleep(1)
    raise RuntimeError('分類服務尚未就緒。請執行 ./run.sh decision-logs 檢查。')


def choose(keys, prompt):
    choice = input(prompt).strip() or '1'
    if choice == '0':
        return None
    if choice not in {str(i) for i in range(1, len(keys)+1)}:
        raise ValueError('請輸入清單中的編號。')
    return list(keys)[int(choice)-1]


def first_model(runtime):
    """Only called for a new local installation, before starting the camera."""
    decision = runtime/'decision-settings.json'
    engine = runtime/'engine-settings.json'
    if decision.exists() or engine.exists():
        raise SystemExit('已存在模型設定，保留目前選擇。')
    while True:
        catalog(first=True)
        try:
            key = choose(MODELS, '首次模型 [1] ')
            if key is None:
                raise SystemExit('已取消，尚未啟動監控。')
            if key == 'siglip2':
                print('將下載並驗證 SigLIP 2，使用 CPU 進行情境偵測。')
                return
            vision = None
            if key == 'ollama-laya':
                subprocess.run(['bash', 'scripts/model-prereqs.sh', 'jetpack-check'], cwd=ROOT, check=True)
            if key in ('qwen', 'ollama:laya', 'ollama-laya'):
                print('文字分類還需一個讀圖模型。')
                options = [x for x in MODELS if x.startswith('ollama:') and x != 'ollama:laya']
                for i, item in enumerate(options, 1):
                    print(f'{i}) {MODELS[item][0]}')
                vision = choose(options, '讀圖模型 [1]，0 返回 ')
                if not vision:
                    continue
            elif key.startswith('ollama:'):
                vision = key
            print('首次啟用', MODELS[key][0], MODELS[vision][0] if vision and vision != key else '')
            if key in ('smolvlm', 'laya', 'qwen', 'ollama-laya'):
                print('將安裝分類環境並啟用本機 systemd 使用者服務。')
            if input('安裝所選模型與依賴？[y/N] ').strip().lower() not in ('y', 'yes'):
                continue
            if vision and vision != key:
                install_model(vision)
            install_model(key)
            if not key.startswith('ollama:'):
                classifier(key)
            mode = {'qwen':'parallel_decision', 'ollama-laya':'ollama_laya',
                    'ollama:laya':'ollama_laya'}.get(key, 'describe' if vision else key)
        except (subprocess.CalledProcessError, RuntimeError, ValueError, OSError) as exc:
            print(f'尚未套用模型。{exc}\n可以重試，或選 1 使用 SigLIP 2。', file=sys.stderr)
            continue

        created = []
        try:
            settings = [(decision, {'mode':mode})]
            if vision:
                settings.insert(0, (engine, {'backend':'ollama', 'model':vision.split(':', 1)[1]}))
            for path, payload in settings:
                with path.open('x') as stream:
                    created.append(path)
                    json.dump(payload, stream)
        except OSError:
            for path in created:
                path.unlink(missing_ok=True)
            raise
        print('首次模型已準備好。開啟監控頁後可在設定切換。')
        return


def main():
    parser = argparse.ArgumentParser(description='選用模型安裝與檔案檢查')
    parser.add_argument('--model', choices=MODELS)
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--dry-run', action='store_true', help='只顯示用途或所選安裝計畫')
    action.add_argument('--check', action='store_true', help='只檢查本機模型檔，需指定 --model')
    parser.add_argument('--onboard', type=Path, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.onboard:
        if args.model or args.check or args.dry_run or not sys.stdin.isatty():
            parser.error('首次模型選擇需要互動終端')
        first_model(args.onboard)
        return 0
    key = args.model
    if args.check and not key:
        parser.error('--check 需要 --model')
    if not key:
        catalog()
        if args.dry_run or not sys.stdin.isatty():
            print('預覽單一項目可執行 ./run.sh models --model smolvlm --dry-run')
            return 0
        choice = input('選擇編號 [0] ').strip()
        if choice in ('', '0'):
            return 0
        if choice not in {str(i) for i in range(1, len(MODELS)+1)}:
            parser.error('請選擇清單中的編號')
        key = list(MODELS)[int(choice)-1]

    else:
        print('步驟 1/3  已選擇 ' + key)
    cmd = command(key, args.check)
    name, note = MODELS[key]
    print(f'步驟 2/3  {name}\n{note}\n{shlex.join(cmd)}')
    if key.startswith('ollama:'):
        next_step = '進入設定選用已安裝的模型。用 ollama list 檢查本機清單。'
    elif key == 'siglip2':
        next_step = '執行 ./run.sh docker-setup 或在已啟動的主機設定選 SigLIP 2。'
    else:
        print('分類服務使用主機上的 uv 和 Python 3.11 隔離環境，另需安裝套件。')
        next_step = ('執行 ./run.sh decision-up 和 ./run.sh decision-status，再到設定選擇模型。'
                     '若分類服務早已在執行，請在可暫停分析時先用 ./run.sh decision-down 再啟動。')
    if args.dry_run:
        print('步驟 3/3  ' + next_step)
        return 0
    if not args.model and input('只安裝這一項及其依賴？[y/N] ').strip().lower() not in ('y', 'yes'):
        return 0

    sys.stdout.flush()
    try:
        install_model(key, args.check)
    except (subprocess.CalledProcessError, RuntimeError, OSError) as exc:
        print(f'未完成。{exc}\n請用 ./run.sh models --model {key} 重試。', file=sys.stderr)
        return 1
    print('步驟 3/3  ' + ('本機模型檢查通過。' if args.check else next_step))
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (EOFError, KeyboardInterrupt):
        raise SystemExit('已取消')
