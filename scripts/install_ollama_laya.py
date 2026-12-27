"""Opt-in isolated ARM64 Ollama and Laya packages for JetPack 6. No system changes."""
from hashlib import sha256
import json
from pathlib import Path
import platform
import subprocess
import tempfile

VERSION = '0.40.26'
RELEASE = f'https://github.com/ollama/ollama/releases/download/v{VERSION}/'
REGISTRY = 'https://registry.ollama.ai/v2/library/laya/'
ARCHIVES = {
    'ollama-linux-arm64.tar.zst':'9be76f2e6c315b9d60b4a4bdcf6620e91bb742ab238f0daffb71a4c8e110aaaa',
    'ollama-linux-arm64-jetpack6.tar.zst':'d11ecd86d2b7c7a4690b0fb57e6ec124abdbe4c6c8cf1022dc5fbcac0a2dda48',
}
MANIFEST_SUM = '1f196b378202837961e8856ceeb36af8b03c4b6158f6b02f15cc2b0a99b65e5a'


def digest(path):
    checksum = sha256()
    with path.open('rb') as stream:
        for block in iter(lambda:stream.read(1024*1024),b''):
            checksum.update(block)
    return checksum.hexdigest()


def fetch(path, url, checksum, check):
    if path.is_file() and digest(path) == checksum:
        return
    if check:
        raise SystemExit(f'Missing or damaged file: {path.name}')
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as staging:
        download = Path(staging)/path.name
        subprocess.run(['curl','-fSL','--retry','3','--max-time','1800','-o',str(download),url],check=True)
        if digest(download) != checksum:
            raise SystemExit(f'Unexpected digest for {path.name}')
        download.replace(path)


def install(root, check=False, cache=None):
    release = Path('/etc/nv_tegra_release')
    if platform.machine()!='aarch64' or not release.is_file() or 'R36 ' not in release.read_text():
        raise SystemExit('This optional package targets JetPack 6. Otherwise install Ollama 0.40.4+ and run ollama pull laya.')
    path = root/'ollama-laya'/VERSION
    marker = path/'verified'
    manifest = path/'models/manifests/registry.ollama.ai/library/laya/latest'
    if not check:
        marker.unlink(missing_ok=True)
    fetch(manifest,REGISTRY+'manifests/421m-english-bf16',MANIFEST_SUM,check)
    data = json.loads(manifest.read_text())
    for part in [data['config'],*data['layers']]:
        name = part['digest']
        fetch(path/'models/blobs'/name.replace(':','-'),REGISTRY+'blobs/'+name,name[7:],check)
    binary = path/'bin/ollama'
    if check:
        if not marker.exists() or not binary.exists() or digest(binary)!=marker.read_text():
            raise SystemExit('Missing or damaged Ollama runtime')
        return
    with tempfile.TemporaryDirectory(dir=path) as folder:
        for name,checksum in ARCHIVES.items():
            archive = (cache or Path(folder))/name
            fetch(archive,RELEASE+name,checksum,False)
            subprocess.run(['tar','--zstd','-xf',str(archive),'-C',str(path),'--no-same-owner',
                            '--exclude=lib/ollama/cuda_v*','--exclude=lib/ollama/vulkan*'],check=True)
    marker.write_text(digest(binary))
