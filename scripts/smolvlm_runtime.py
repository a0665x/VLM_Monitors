"""Optional pinned Laya Vision library, isolated from the existing laya package."""
from hashlib import sha256
from pathlib import Path
import os

REVISION = '9e1e2419d855ad3e1a2af4d4bd1ef6be5418842c'
LIB = Path(__file__).resolve().parents[1] / 'temp' / 'laya-vision-lib' / REVISION
PACKAGE = LIB / 'laya_vision_ref'
FILES = {
    'common.py': '2a7b4e0af6acd62f47e02cd263d6b3613938a472b67384983d2711dec3864923',
    'preprocess.py': '45a40f702bae0397ddc32665acf38d34a14c48602a0119d7f174cbc686527af1',
    'calibration.py': 'cde1ae8810dbe9d3265ef40e01777e8bf61b62ce17444967f8374f79c52b5b36',
    'vlm.py': '9277e1af5435f601cba52040a627b8a40c8b116795bce2fa67309f18ef3ec382',
    'LICENSE': 'a6cba85bc92e0cff7a450b1d873c0eaa2e9fc96bf472df0247a26bec77bf3ff9',
}
MODEL = 'Laya Vision · SmolVLM 201M'
REQUIRED = ('backbone/config.json','model.safetensors','processor/processor_config.json',
            'processor/tokenizer.json','processor/tokenizer_config.json','vlm_agent_config.json')


def verify_library():
    return all((PACKAGE/f).is_file() and sha256((PACKAGE/f).read_bytes()).hexdigest()==digest
               for f, digest in FILES.items())


def ready(root):
    return all((root/'smolvlm'/f).is_file() for f in REQUIRED) and verify_library()


def install_library(check=False):
    import subprocess
    import tempfile
    base = f'https://raw.githubusercontent.com/r33drichards/laya-vision/{REVISION}/'
    for name,digest in FILES.items():
        target = PACKAGE/name
        if target.is_file() and sha256(target.read_bytes()).hexdigest()==digest:
            continue
        if check:
            raise SystemExit(f'Missing or damaged {target}')
        PACKAGE.mkdir(parents=True, exist_ok=True)
        url = base + ('' if name == 'LICENSE' else 'laya/') + name
        data = subprocess.check_output(['curl','-fsSL','--retry','3','--max-time','60',url])
        if sha256(data).hexdigest()!=digest:
            raise SystemExit(f'Unexpected upstream content for {name}')
        with tempfile.NamedTemporaryFile(dir=PACKAGE,delete=False) as handle:
            handle.write(data)
        os.replace(handle.name,target)
