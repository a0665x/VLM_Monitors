"""One explicit, admin-initiated Ollama download at a time. No image data is involved."""
import json
import threading
from urllib.parse import urlsplit

import httpx

from adapters.ollama_client import OllamaClient

CATALOG = ('qwen3-vl:2b', 'qwen3.5:0.8b-q8_0', 'qwen3.5:2b-q4_K_M', 'llama3.2-vision:11b')


class ModelInstaller:
    def __init__(self):
        self._lock = threading.Lock()
        self._status = {'state': 'idle'}

    def status(self):
        with self._lock:
            return self._status.copy()

    def start(self, model):
        if model not in CATALOG:
            raise ValueError('Choose a supported local vision model.')
        base = OllamaClient().base_url
        address = urlsplit(base)
        if address.scheme not in ('http','https') or address.hostname not in ('localhost','127.0.0.1','::1'):
            raise ValueError('Install models on the Ollama host.')
        with self._lock:
            if self._status['state'] == 'pulling':
                return False
            self._status = {'state':'pulling', 'model':model}
        threading.Thread(target=self._pull, args=(base, model), daemon=True).start()
        return True

    def _pull(self, base, model):
        result = 'failed'
        try:
            with httpx.stream('POST', base + '/api/pull', json={'model':model, 'stream':True},
                              timeout=90, trust_env=False) as response:
                if response.status_code == 412:
                    result = 'update_required'
                    return
                response.raise_for_status()
                for line in response.iter_lines():
                    if not line:
                        continue
                    item = json.loads(line)
                    if item.get('error'):
                        if 'newer version' in str(item['error']):
                            result = 'update_required'
                        break
                    if item.get('status') == 'success':
                        result = 'installed'
                        break
                    if item.get('total'):
                        percent = round(100 * item.get('completed', 0) / item['total'])
                        with self._lock:
                            self._status['percent'] = max(0, min(100, percent))
        except (httpx.HTTPError, ValueError, TypeError, AttributeError):
            pass
        finally:
            with self._lock:
                self._status = {'state':result, 'model':model}
