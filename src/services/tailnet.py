"""Read-only discovery of a private, same-origin camera entry point."""
import ipaddress
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit

DEFAULT_BIND = '127.0.0.1:15050'
DEFAULT_HTTPS = 15443


def read_config(*args):
    return json.loads(subprocess.check_output(
        ['tailscale', *args], timeout=4, stderr=subprocess.DEVNULL))


def forwarded_ports(config):
    """Destination ports of existing public rules, including stale DNS aliases."""
    result = set()
    for host, web in config.get('Web', {}).items():
        if not config.get('AllowFunnel', {}).get(host):
            continue
        for handler in web.get('Handlers', {}).values():
            address = urlsplit(handler.get('Proxy',''))
            if address.hostname in ('127.0.0.1', 'localhost', '::1') and address.port:
                result.add(address.port)
    for port, rule in config.get('TCP',{}).items():
        if any(on and key.endswith(':'+port) for key,on in config.get('AllowFunnel',{}).items()):
            target = urlsplit('//'+rule.get('TCPForward',''))
            if target.hostname in ('127.0.0.1','localhost','::1') and target.port:
                result.add(target.port)
    return result


def resolve_private(status, config, bind):
    dns = status.get('Self', {}).get('DNSName','').rstrip('.')
    port = int(bind.rsplit(':',1)[1])
    result = dict(ready=False, url='', message='尚未連接 Tailscale')
    if status.get('BackendState') != 'Running' or not re.fullmatch(r'[a-zA-Z0-9.-]+\.ts\.net',dns):
        return result
    if port in forwarded_ports(config):
        result['message'] = 'Public Funnel conflicts with this service. Choose a private port.'
        return result
    result['message'] = 'Private HTTPS is not configured.'
    for key, web in config.get('Web',{}).items():
        hostname, _, https = key.rpartition(':')
        if hostname!=dns or not https.isdigit() or not 1 <= int(https) <= 65535:
            continue
        if config.get('AllowFunnel',{}).get(key):
            continue
        if 'TCP' in config and not config['TCP'].get(https,{}).get('HTTPS'):
            continue
        proxy = web.get('Handlers',{}).get('/',{}).get('Proxy','').rstrip('/')
        if proxy in {f'http://127.0.0.1:{port}',f'http://localhost:{port}'}:
            host = dns if https=='443' else key
            return dict(ready=True,url=f'https://{host}/join',message='Private HTTPS ready')
    return result


def get_share_status():
    result = dict(ready=False,url='',message='尚未連接 Tailscale')
    try:
        if snapshot := os.getenv('TAILNET_STATUS_FILE'):
            cfg = json.loads(Path(snapshot).read_text())
            if not isinstance(cfg,dict):
                return result
            url = cfg.get('url','')
            if (isinstance(url,str) and re.fullmatch(r'https://[a-zA-Z0-9.-]+\.ts\.net(:[0-9]{1,5})?/join',url)
                    and 1 <= (urlsplit(url).port or 443) <= 65535
                    and ipaddress.ip_address(cfg.get('ip','')) in ipaddress.ip_network('100.64.0.0/10')):
                return dict(ready=True,url=url,message='Private HTTPS ready')
            return result
        return resolve_private(read_config('status','--json'), read_config('serve','status','--json'),
                               os.getenv('SERVICE_BIND',DEFAULT_BIND))
    except (OSError,ValueError,TypeError,subprocess.SubprocessError):
        return result
