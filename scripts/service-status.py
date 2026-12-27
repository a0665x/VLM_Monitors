"""Readiness diagnostics run inside Compose. Never read images or print credentials."""
import argparse
import json
import os
from pathlib import Path
import sys
import time
from urllib.request import build_opener, ProxyHandler
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'src'))
from services.client_network import live_paths
from services.visual_decisions import IMAGE_MODES, Siglip, inference_threads, model_dir, provider_status


def main(prepare=False):
    mode = os.getenv('ANALYSIS_MODE', 'direct')
    try:
        mode = json.loads(Path('temp/decision-settings.json').read_text())['mode']
    except (OSError, KeyError, ValueError, TypeError):
        pass
    if mode in IMAGE_MODES:
        provider = provider_status(mode)
        if mode == 'siglip2':
            if not provider['ready']:
                raise SystemExit('缺少本機模型。請執行 ./run.sh docker-setup')
            if prepare:
                print('準備本機情境文字向量，首次啟動可能需幾秒鐘。')
                Siglip.prepare_labels(model_dir())
            print('本機模型 ·', provider['model'], '· CPU threads', inference_threads())
        elif mode in ('laya', 'smolvlm'):
            label = 'Laya Vision SmolVLM' if mode == 'smolvlm' else 'Laya'
            print(label, '· 本機服務就緒' if provider['ready'] else f'· 請執行 ./run.sh models --model {mode} 和 ./run.sh decision-up')
        elif not provider['ready']:
            print('Jev 未開啟影像傳輸。請在設定改用本機模型或檢查主機環境。')
        else:
            print('Jev 預覽 · 主機已設定，尚未發出雲端請求。')
    else:
        engine = {'backend':os.getenv('VLM_BACKEND'), 'model':os.getenv('VLM_MODEL')}
        try:
            engine.update(json.loads(Path('temp/engine-settings.json').read_text()))
        except (OSError, TypeError, ValueError):
            pass
        url = os.getenv('OLLAMA_BASE_URL','http://127.0.0.1:11434').rstrip('/')
        if engine['backend'] == 'ollama' and urlsplit(url).hostname in ('localhost','127.0.0.1','::1'):
            try:
                with build_opener(ProxyHandler({})).open(url+'/api/tags', timeout=5) as response:
                    names = {row.get('name') for row in json.load(response)['models']}
            except (OSError, KeyError, TypeError, ValueError):
                names = set()
            model = engine.get('model')
            if model in names or f'{model}:latest' in names:
                print('主機 Ollama ·', model, '· 容器連線成功')
            else:
                print('容器找不到主機 Ollama 模型，請確認 ollama list 和 ./run.sh models。')
        else:
            print('分析模式 ·', mode, '· 請到設定確認外部推論引擎。')
    try:
        deadline = time.monotonic() + (5 if prepare else 0)
        paths = live_paths()
        while not paths.get('camera') and time.monotonic() < deadline:
            time.sleep(.8)
            paths = live_paths()
    except OSError:
        raise SystemExit('MediaMTX 無回應。請檢查 ./run.sh docker-logs 與 9997 埠。')
    print('WebRTC / MediaMTX · ready')
    if paths.get('camera'):
        print('USB 相機 · 已在串流')
    else:
        print('USB 相機尚無影像，請檢查 VIDEO_DEVICE、權限及裝置占用。服務會自動重試。')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--prepare', action='store_true')
    main(parser.parse_args().prepare)
