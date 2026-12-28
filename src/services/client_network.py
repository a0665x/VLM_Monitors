"""Same-origin WebRTC signaling and local MediaMTX discovery."""
import ipaddress
import json
import os
import time
from threading import Lock
from functools import lru_cache
import subprocess
from pathlib import Path
import httpx


def hls_port():
    """The launcher selects a loopback port once for the entire relay lifetime."""
    return int(os.getenv('MONITOR_HLS_PORT', '8888'))


def prepare_media_config(config_path):
    """Only extend our loopback profile after private Serve has been enabled."""
    from services.tailnet import get_share_status
    if not get_share_status().get('ready'):
        return config_path
    text = Path(config_path).read_text()
    if 'webrtcLocalUDPAddress: 127.0.0.1:8189' not in text:
        return config_path
    try:
        snapshot = os.getenv('TAILNET_STATUS_FILE')
        address = (json.loads(Path(snapshot).read_text())['ip'] if snapshot else
                   subprocess.check_output(['tailscale', 'ip', '-4'], timeout=3, text=True).strip())
        if ipaddress.ip_address(address) not in ipaddress.ip_network('100.64.0.0/10'):
            return config_path
        text = text.replace('webrtcLocalUDPAddress: 127.0.0.1:8189',
                            f'webrtcLocalUDPAddress: {address}:8189\nwebrtcLocalTCPAddress: {address}:8189')
        text = text.replace('webrtcAdditionalHosts: [127.0.0.1]', f'webrtcAdditionalHosts: [{address}]')
        if 'apiAddress:' not in text:
            text += '\napi: yes\napiAddress: 127.0.0.1:9997\n'
        target = Path('temp/mediamtx.tailnet.yml')
        target.write_text(text)
        return str(target)
    except (OSError, ValueError, KeyError, subprocess.SubprocessError):
        return config_path


_paths_lock = Lock()
_paths_cache = {}
_paths_expire = 0.0


@lru_cache(maxsize=1)
def _media_client():
    return httpx.Client(timeout=1.5, trust_env=False, base_url='http://127.0.0.1:9997')


def invalidate_paths():
    """Make the next reader verify the new WHIP session immediately."""
    global _paths_expire
    with _paths_lock:
        _paths_expire = 0.0


def live_paths():
    """Coalesce concurrent polls including short outages. None means unavailable."""
    global _paths_cache, _paths_expire
    with _paths_lock:
        if time.monotonic() >= _paths_expire:
            try:
                response = _media_client().get('/v3/paths/list?itemsPerPage=1000')
                response.raise_for_status()
                items = response.json()['items']
                _paths_cache = {p['name']:p for p in items if p.get('ready')}
            except (httpx.HTTPError,ValueError,KeyError,TypeError,AttributeError):
                _paths_cache = None
            _paths_expire = time.monotonic() + .75
        if _paths_cache is None:
            raise OSError('Media status is unavailable')
        return _paths_cache


def rewrite_location(location):
    from urllib.parse import urlsplit
    parsed = urlsplit(location)
    if parsed.netloc and parsed.hostname not in {'127.0.0.1', 'localhost'}:
        raise ValueError('Unexpected MediaMTX redirect')
    path = parsed.path
    if not path.startswith('/'):
        return location
    return '/proxy/webrtc' + path + (('?' + parsed.query) if parsed.query else '')
