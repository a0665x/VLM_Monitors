"""Interactive, opt-in model selection. Does not change active monitoring settings."""
import argparse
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


def catalog():
    print('步驟 1/3  選擇用途與模型（容量不含執行環境）')
    for number, (key, (name, note)) in enumerate(MODELS.items(), 1):
        print(f'{number:2}) {name}  [{key}]\n    {note}')
    print('CV 定點變化在網頁執行，無須權重。雲端 Jev 另需金鑰與傳輸授權。')
    print(' 0) 略過，保留目前設定')


def command(key, check):
    if key.startswith('ollama:'):
        return ['ollama', 'show' if check else 'pull', key.split(':', 1)[1]]
    if key == 'siglip2':
        cmd = ['python3', 'scripts/fetch-vision.py']
    else:
        cmd = ['./run.sh', 'decision-setup', '--model', key]
    return cmd + (['--check'] if check else [])


def main():
    parser = argparse.ArgumentParser(description='選用模型安裝與檔案檢查')
    parser.add_argument('--model', choices=MODELS)
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--dry-run', action='store_true', help='只顯示用途或所選安裝計畫')
    action.add_argument('--check', action='store_true', help='只檢查本機模型檔，需指定 --model')
    args = parser.parse_args()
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

    env = os.environ.copy()
    if key.startswith('ollama:'):
        if not shutil.which('ollama'):
            raise SystemExit('請先安裝並啟動本機 Ollama，詳見 spec/SERVICE.md。')
        env['OLLAMA_HOST'] = 'http://127.0.0.1:11434'
    sys.stdout.flush()
    result = subprocess.run(cmd, cwd=ROOT, env=env)
    if result.returncode:
        print(f'未完成。請檢查上方訊息和 spec/SERVICE.md。安裝指令為 ./run.sh models --model {key}', file=sys.stderr)
        return result.returncode
    print('步驟 3/3  ' + ('本機模型檢查通過。' if args.check else next_step))
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (EOFError, KeyboardInterrupt):
        raise SystemExit('已取消')
