#!/usr/bin/env python3
"""Fetch pinned Laya and Qwen data only. Never import code from a model repository."""
import argparse
from hashlib import sha256
from pathlib import Path
import subprocess
from tempfile import NamedTemporaryFile

MODELS = {
    'smolvlm': ('thaitea/laya-vision', 'f2fe3c12cb6d04c59d8a190250bf3fb40fc828dc', {
        'model.safetensors': '31220803f38b44b8b1649b207c632612c9a35dee0da2ef1ea35d21e4b424be68',
    }, 'backbone/config.json processor/chat_template.jinja processor/processor_config.json '
       'processor/tokenizer.json processor/tokenizer_config.json vlm_agent_config.json README.md'),
    'laya': ('nandakishorm/vega-U', '0086015d15fcb924d8d734deaecefa85dec5457e', {
        'engine.safetensors': '78f96be7c6a06abb873e573fcf9e43ef467010a30c72cd6cac32538cd7078db8',
        'port.safetensors': '398ae79d5e3956a3ed809d500fbdf57982d303c719e464bb81ba12a5ee7d23bd',
        'stats.npz': 'f891292bb7cb2a7616bb925a3c2fe182c72b2899f36c16494445229bed1d3a12',
    }, 'config.json vega_config.json'),
    'reader': ('Qwen/Qwen3.5-0.8B', '2fc06364715b967f1860aea9cf38778875588b17', {
        'model.safetensors-00001-of-00001.safetensors': '04b1c301231dd422b8860db31311ab2721511346a32cb1e079c4c4e5f1fe4696',
    }, 'config.json tokenizer.json tokenizer_config.json chat_template.jinja model.safetensors.index.json '
       'preprocessor_config.json video_preprocessor_config.json vocab.json merges.txt'),
    'qwen': ('Qwen/Qwen2.5-1.5B-Instruct', '989aa7980e4cf806f80c7fef2b1adb7bc71aa306', {
        'model.safetensors': 'dd924a11b4c220f385b51ffa522daea7c9f3d850e31b162bb5661df483c6d3ee',
    }, 'config.json tokenizer.json tokenizer_config.json generation_config.json merges.txt vocab.json'),
}


def verified(path, digest):
    if not path.is_file() or not path.stat().st_size:
        return False
    if not digest:
        return True
    h = sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest() == digest


def install(folder, name, check=False, progress=None):
    repo, revision, weights, metadata = MODELS[name]
    dest = folder / name
    for filename in [*metadata.split(), *weights]:
        path = dest / filename
        digest = weights.get(filename)
        if verified(path, digest):
            if progress: progress.complete()
            continue
        if check:
            raise SystemExit(f'Missing or damaged {path}')
        path.parent.mkdir(parents=True, exist_ok=True)
        url = f'https://huggingface.co/{repo}/resolve/{revision}/{filename}'
        print('Fetching', name, filename, flush=True)
        with NamedTemporaryFile(dir=dest, delete=False) as handle:
            tmp = Path(handle.name)
        try:
            command = ['curl', '-fsSL', '--retry', '4', '--max-time', '2400', url, '-o', str(tmp)]
            if progress:
                progress.download(command, tmp)
            else:
                subprocess.run(command, check=True)
            if not verified(tmp, digest):
                raise SystemExit(f'Verification failed for {path}')
            tmp.replace(path)
            if progress: progress.complete()
        finally:
            tmp.unlink(missing_ok=True)
    print('Verified', repo, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--dir', type=Path, default=Path('temp/models/decisions'))
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--model', choices=('laya','qwen','smolvlm','ollama-laya','all'), default='all')
    args = parser.parse_args()
    from weight_progress import WeightProgress
    groups = {'smolvlm':['smolvlm'], 'laya':['laya','reader'], 'qwen':['qwen'],
              'all':['laya','reader','qwen']}.get(args.model, [])
    progress = WeightProgress(sum(len(MODELS[k][2])+len(MODELS[k][3].split()) for k in groups))
    if args.model == 'ollama-laya':
        from install_ollama_laya import install as install_ollama_laya
        install_ollama_laya(args.dir,args.check)
    if args.model == 'smolvlm':
        from smolvlm_runtime import install_library
        install_library(args.check)
    for group in groups:
        install(args.dir, group, args.check, progress)
