"""On-demand System One runtime for Jetson hosts with a pre-0.40 vision server."""
import os
from pathlib import Path
import signal
import socket
import subprocess
import time

import httpx

from scripts.install_ollama_laya import VERSION
MANIFEST = Path('models/manifests/registry.ollama.ai/library/laya/latest')


class LocalOllama:
    def __init__(self, root):
        self.path = root / 'ollama-laya' / VERSION
        self.binary = self.path / 'bin/ollama'
        self.process = None
        self.url = None

    def ready(self):
        return (os.access(self.binary,os.X_OK) and (self.path/MANIFEST).is_file()
                and (self.path/'verified').is_file() and
                (self.path/'models/blobs/sha256-f78e1d7cba4fda48446fe66552c421d36119f927ff5e8b177a3bd3fbeb236427').is_file())

    def alive(self):
        return self.process is not None and self.process.poll() is None

    def stop(self):
        if self.process is not None:
            try:
                os.killpg(self.process.pid,signal.SIGTERM)
                self.process.wait(timeout=1)
            except subprocess.TimeoutExpired:
                os.killpg(self.process.pid,signal.SIGKILL)
            except ProcessLookupError:
                pass
            self.process.wait()
            self.process = self.url = None

    def start(self):
        if self.alive():
            return self.url
        self.stop()
        if not self.ready():
            raise RuntimeError('Local Ollama Laya is not installed')
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port = sock.getsockname()[1]
        self.url = f'http://127.0.0.1:{port}'
        # Keep the system Ollama model store, account and TCP listener untouched.
        env = dict(PATH=os.environ.get('PATH','/usr/bin:/bin'), HOME=str(self.path),
                   OLLAMA_HOST=self.url, OLLAMA_NO_CLOUD='1', OLLAMA_NUM_PARALLEL='1',
                   OLLAMA_MODELS=str(self.path/'models'), OLLAMA_MAX_LOADED_MODELS='1')
        self.process = subprocess.Popen([self.binary,'serve'],env=env,cwd=self.path,
            start_new_session=True,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
            with httpx.Client(base_url=self.url,trust_env=False,timeout=1) as http:
                for _ in range(100):
                    if not self.alive():
                        break
                    try:
                        if http.get('/api/version').json().get('version') == VERSION:
                            return self.url
                    except httpx.HTTPError:
                        pass
                    time.sleep(.1)
            raise RuntimeError('Could not start the local Ollama Laya runtime')
        except Exception:
            self.stop()
            raise
