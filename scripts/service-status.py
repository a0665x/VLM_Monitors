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
                raise SystemExit('Local model missing. Run ./run.sh docker-setup')
            if prepare:
                print('Preparing local scenario embeddings. This may take a few seconds on first startup.')
                Siglip.prepare_labels(model_dir())
            print('Local model ·', provider['model'], '· CPU threads', inference_threads())
        elif mode in ('laya', 'smolvlm'):
            label = 'Laya Vision SmolVLM' if mode == 'smolvlm' else 'Laya'
            print(label, '· Local service ready' if provider['ready'] else f'· Run ./run.sh models --model {mode} and ./run.sh decision-up')
        elif not provider['ready']:
            print('Jev image transfer is off. Select a local model in Settings or check the host environment.')
        else:
            print('Jev preview · Host configured. No cloud request sent.')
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
                print('Host Ollama ·', model, '· Connected from the container')
            else:
                print('The container cannot find the host Ollama model. Check ollama list and ./run.sh models.')
        else:
            print('Analysis mode ·', mode, '· Check the external inference engine in Settings.')
    def usb_count(paths):
        return sum(path == 'camera' or path.startswith('host-usb-') for path in paths)

    try:
        deadline = time.monotonic() + (5 if prepare else 0)
        paths = live_paths()
        while not usb_count(paths) and time.monotonic() < deadline:
            time.sleep(.8)
            paths = live_paths()
    except OSError:
        raise SystemExit('MediaMTX did not respond. Check ./run.sh docker-logs and port 9997.')
    print('WebRTC / MediaMTX · ready')
    if usb_count(paths):
        print('USB cameras streaming ·', usb_count(paths))
    else:
        print('No USB camera video yet. Check VIDEO_DEVICE, permissions and other apps using the device. The service will retry automatically.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--prepare', action='store_true')
    main(parser.parse_args().prepare)
