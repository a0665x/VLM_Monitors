#!/usr/bin/env python3
"""Install the public, pinned ONNX bundle atomically, with no model code execution."""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
from tempfile import NamedTemporaryFile

REVISION = 'dedd1e35000301332db9d8d769b3c0f9d5af72ad'
BASE = f'https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/resolve/{REVISION}'
FILES = {
    'onnx/vision_model_fp16.onnx': 'a1959f7bd3993a607e48839f6d01e25b876fe76afda301b028b78eef68aabd95',
    'onnx/text_model_fp16.onnx': '711da56ada0a4aa11c7dd3320df741081a3cae4f0ae1b5e5c6d5b294738d0eb0',
    'tokenizer.json': 'cb9140fae3ac5122c972d37adf83e1248471a38147ad76f8215c8872c6fd8322',
}


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def install(folder, check=False, progress=None):
    for name, expected in FILES.items():
        path = folder / name
        if path.is_file() and digest(path) == expected:
            if progress: progress.complete()
            print('Verified', name)
            continue
        if check:
            raise SystemExit(f'Missing or damaged {name}. Run python3 scripts/fetch-vision.py')
        print('Downloading SigLIP 2 and verifying SHA-256 ·', name, flush=True)
        path.parent.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile(dir=path.parent, delete=False) as f:
            tmp = Path(f.name)
        try:
            command = ['curl','-fSL','--progress-bar' if os.isatty(2) else '-sS','--retry','3','--max-time','1200',
                            f'{BASE}/{name}', '-o', str(tmp)]
            if progress:
                progress.download(command, tmp)
            else:
                subprocess.run(command, check=True)
            if digest(tmp) != expected:
                raise SystemExit(f'Checksum failed for {name}')
            tmp.chmod(0o644)
            os.replace(tmp,path)
            if progress: progress.complete()
        finally:
            tmp.unlink(missing_ok=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--dir', type=Path, default=Path('temp/models/siglip2'))
    opts = parser.parse_args()
    from weight_progress import WeightProgress
    install(opts.dir, opts.check, WeightProgress(len(FILES)))
