"""One explicit, admin-initiated local Ollama pull at a time."""
import json
import re
import threading
from urllib.parse import urlsplit

import httpx

from adapters.ollama_client import OllamaClient

# Only a model identifier for the default registry. Never accept a registry host,
# path, URL, CLI options, or a tag that routes inference to a cloud model.
_IDENTIFIER = re.compile(r'(?:[a-zA-Z0-9][a-zA-Z0-9_-]*/)?[a-zA-Z0-9][a-zA-Z0-9._-]*(?::[a-zA-Z0-9][a-zA-Z0-9._-]*)?')


def model_name(value):
    name = value.strip() if isinstance(value, str) else ''
    if (len(name) > 160 or not _IDENTIFIER.fullmatch(name) or '..' in name
            or re.search(r'(^|[:/_-])cloud($|[:/_-])', name, re.I)):
        raise ValueError('Enter a local Ollama model name, for example molmo3:4b.')
    return name if ':' in name else name + ':latest'


def _failure(error):
    message = str(error).lower()
    if 'newer version' in message:
        return 'update_required'
    if 'does not exist' in message or 'not found' in message:
        return 'not_found'
    if 'no space left' in message:
        return 'no_space'
    return 'failed'


class ModelInstaller:
    def __init__(self):
        self._lock = threading.Lock()
        self._status = {'state': 'idle'}

    def status(self):
        with self._lock:
            return self._status.copy()

    def start(self, model):
        model = model_name(model)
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
                if response.status_code >= 400:
                    result = 'not_found' if response.status_code == 404 else _failure(response.read())
                    return
                response.raise_for_status()
                for line in response.iter_lines():
                    if not line:
                        continue
                    item = json.loads(line)
                    if item.get('error'):
                        result = _failure(item['error'])
                        break
                    if item.get('status') == 'success':
                        result = 'installed'
                        break
                    # Ollama reports bytes per layer, not for the entire model.
                    progress = {'state':'pulling', 'model':model}
                    total = item.get('total', 0)
                    if total > 0:
                        percent = 100 * item.get('completed', 0) // total
                        progress['percent'] = max(0, min(100, percent))
                    with self._lock:
                        self._status = progress
        except (httpx.HTTPError, ValueError, TypeError, AttributeError):
            pass
        finally:
            with self._lock:
                self._status = {'state':result, 'model':model}
