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
VISION = 'Requires a vision model. Install one in Settings or select an Ollama vision model.'
OLLAMA = 'Uses local Ollama. Download size varies by version. Check sizes in Settings.'
# IDs are also the complete allowlist for non-interactive use.
MODELS = {
    'siglip2': ('JEV · SigLIP 2', 'Docker default. CPU, about 785 MB. Native installations also require requirements-vision.txt.'),
    'smolvlm': ('JEV · Laya Vision SmolVLM 201M', 'Direct image analysis, about 810 MB. Check the noncommercial CC BY-NC-SA 4.0 license first.'),
    'laya': ('JEV · Laya Vega + Qwen3.5', 'Direct image analysis, about 1.84 GB including the vision model.'),
    'qwen': ('JEV · Qwen2.5 1.5B text classifier', 'About 3.1 GB. ' + VISION),
    'ollama:laya': ('JEV · Ollama Laya', 'Requires local Ollama 0.40.4 or later. ' + VISION),
    'ollama-laya': ('JEV · Isolated Ollama Laya', 'JetPack 6 only. Also requires tar and zstd. ' + VISION),
    'ollama:qwen3-vl:2b': ('VLM · Qwen3 VL 2B', OLLAMA),
    'ollama:qwen3.5:0.8b-q8_0': ('VLM · Qwen3.5 0.8B', OLLAMA),
    'ollama:qwen3.5:2b-q4_K_M': ('VLM · Qwen3.5 2B', OLLAMA),
    'ollama:llama3.2-vision:11b': ('VLM · Llama 3.2 Vision 11B', OLLAMA),
}


def catalog(first=False):
    print('Step 1/3  Choose a task and model (sizes exclude the runtime)')
    print('CPU only? Try SigLIP 2 for detection or Qwen3.5 0.8B for descriptions. Larger vision models may time out.')
    for number, (key, (name, note)) in enumerate(MODELS.items(), 1):
        print(f'{number:2}) {name}  [{key}]\n    {note}')
    print('CV runs in the browser without model weights. Cloud Jev requires a key and permission to transfer images.')
    print(' 0) Cancel installation' if first else ' 0) Skip and keep current settings')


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
            raise RuntimeError('Ollama not found. Run ./run.sh models in an interactive terminal.')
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
    raise RuntimeError('Classifier is still starting. Check ./run.sh decision-logs.')


def choose(keys, prompt):
    choice = input(prompt).strip() or '1'
    if choice == '0':
        return None
    if choice not in {str(i) for i in range(1, len(keys)+1)}:
        raise ValueError('Enter a number from the list.')
    return list(keys)[int(choice)-1]


def first_model(runtime):
    """Only called for a new local installation, before starting the camera."""
    decision = runtime/'decision-settings.json'
    engine = runtime/'engine-settings.json'
    if decision.exists() or engine.exists():
        raise SystemExit('Existing model settings found. Keeping your current selection.')
    while True:
        catalog(first=True)
        try:
            key = choose(MODELS, 'Initial model [1] ')
            if key is None:
                raise SystemExit('Cancelled. The monitor has not started.')
            if key == 'siglip2':
                print('Downloading and verifying SigLIP 2 for CPU-based scenario detection.')
                return
            vision = None
            if key == 'ollama-laya':
                subprocess.run(['bash', 'scripts/model-prereqs.sh', 'jetpack-check'], cwd=ROOT, check=True)
            if key in ('qwen', 'ollama:laya', 'ollama-laya'):
                print('Text classification also requires a vision model.')
                options = [x for x in MODELS if x.startswith('ollama:') and x != 'ollama:laya']
                for i, item in enumerate(options, 1):
                    print(f'{i}) {MODELS[item][0]}')
                vision = choose(options, 'Vision model [1] or 0 to go back ')
                if not vision:
                    continue
            elif key.startswith('ollama:'):
                vision = key
            print('Initial selection', MODELS[key][0], MODELS[vision][0] if vision and vision != key else '')
            if key in ('smolvlm', 'laya', 'qwen', 'ollama-laya'):
                print('This installs the classifier runtime and enables a local systemd user service.')
            if input('Install selected models and dependencies? [y/N] ').strip().lower() not in ('y', 'yes'):
                continue
            if vision and vision != key:
                install_model(vision)
            install_model(key)
            if not key.startswith('ollama:'):
                classifier(key)
            mode = {'qwen':'parallel_decision', 'ollama-laya':'ollama_laya',
                    'ollama:laya':'ollama_laya'}.get(key, 'describe' if vision else key)
        except (subprocess.CalledProcessError, RuntimeError, ValueError, OSError) as exc:
            print(f'Model not applied. {exc}\nTry again or choose 1 for SigLIP 2.', file=sys.stderr)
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
        print('Initial model ready. You can switch models in Settings.')
        return


def main():
    parser = argparse.ArgumentParser(description='Install optional models or check local files')
    parser.add_argument('--model', choices=MODELS)
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--dry-run', action='store_true', help='Preview the available tasks or selected installation')
    action.add_argument('--check', action='store_true', help='Check local model files only. Requires --model')
    parser.add_argument('--onboard', type=Path, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.onboard:
        if args.model or args.check or args.dry_run or not sys.stdin.isatty():
            parser.error('Initial model selection requires an interactive terminal')
        first_model(args.onboard)
        return 0
    key = args.model
    if args.check and not key:
        parser.error('--check requires --model')
    if not key:
        catalog()
        if args.dry_run or not sys.stdin.isatty():
            print('Preview a single item with ./run.sh models --model smolvlm --dry-run')
            return 0
        choice = input('Choose a number [0] ').strip()
        if choice in ('', '0'):
            return 0
        if choice not in {str(i) for i in range(1, len(MODELS)+1)}:
            parser.error('Choose a number from the list')
        key = list(MODELS)[int(choice)-1]

    else:
        print('Step 1/3  Selected ' + key)
    cmd = command(key, args.check)
    name, note = MODELS[key]
    print(f'Step 2/3  {name}\n{note}\n{shlex.join(cmd)}')
    if key.startswith('ollama:'):
        next_step = 'Select the installed model in Settings. Check local models with ollama list.'
    elif key == 'siglip2':
        next_step = 'Run ./run.sh docker-setup or select SigLIP 2 in Settings on a running host.'
    else:
        print('The classifier uses an isolated uv and Python 3.11 environment on the host and requires additional packages.')
        next_step = ('Run ./run.sh decision-up and ./run.sh decision-status, then select the model in Settings. '
                     'If the classifier is running, stop it with ./run.sh decision-down first when you can pause analysis.')
    if args.dry_run:
        print('Step 3/3  ' + next_step)
        return 0
    if not args.model and input('Install only this model and its dependencies? [y/N] ').strip().lower() not in ('y', 'yes'):
        return 0

    sys.stdout.flush()
    try:
        install_model(key, args.check)
    except (subprocess.CalledProcessError, RuntimeError, OSError) as exc:
        print(f'Installation incomplete. {exc}\nRetry with ./run.sh models --model {key}', file=sys.stderr)
        return 1
    print('Step 3/3  ' + ('Local model check passed.' if args.check else next_step))
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (EOFError, KeyboardInterrupt):
        raise SystemExit('Cancelled')
