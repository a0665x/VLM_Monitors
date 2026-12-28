"""Validate the host route before boot or while monitoring. Only the explicit --enable option changes Serve."""
import argparse
import ipaddress
import json
import os
from pathlib import Path
import subprocess
import shutil
from urllib.request import build_opener, ProxyHandler, Request
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'src'))
from services.tailnet import DEFAULT_BIND, DEFAULT_HTTPS, forwarded_ports, read_config, resolve_private


def enable_serve(private_port, port):
    # Existing file handlers cause tailscaled to authorize the *entire* config.
    # Never elevate the project, change the operator, or reset unrelated routes.
    command = ['serve', '--bg', f'--https={private_port}', f'http://127.0.0.1:{port}']
    result = subprocess.run(['tailscale', *command], stderr=subprocess.PIPE, text=True)
    if not result.returncode:
        return
    reason = result.stderr.strip()
    if not any(text in reason.lower() for text in ('must be root', '401 unauthorized',
                                                     'access denied', 'permission denied')):
        raise SystemExit(reason or 'Cannot enable Tailscale Serve. Check tailscale serve status.')
    binary = next((path for path in ('/usr/bin/tailscale', '/usr/local/bin/tailscale')
                   if os.access(path, os.X_OK)), None)
    if binary and shutil.which('sudo') and os.geteuid() != 0:
        print('The existing Serve configuration requires administrator access. Adding private HTTPS for this local monitor only.', flush=True)
        sudo = ['sudo'] if sys.stdin.isatty() else ['sudo', '-n']
        if not subprocess.run([*sudo, binary, *command]).returncode:
            return
    retry = ' '.join(['sudo', binary or 'tailscale', *command])
    raise SystemExit(f'Cannot authorize Tailscale Serve. Run this in the host terminal\n{retry}\nThen run ./run.sh docker-tailnet')


def activate_ice(address):
    """Apply just WebRTC listeners. RTSP capture and the recording process stay up."""
    if ipaddress.ip_address(address) not in ipaddress.ip_network('100.64.0.0/10'):
        raise SystemExit('Invalid Tailscale address.')
    endpoint = 'http://127.0.0.1:9997/v3/config/global/'
    http = build_opener(ProxyHandler({}))

    def read():
        with http.open(endpoint+'get', timeout=4) as response:
            return json.load(response)

    wanted = dict(webrtcLocalUDPAddress=f'{address}:8189', webrtcLocalTCPAddress=f'{address}:8189',
                  webrtcAdditionalHosts=[address])

    def matches(config):
        return all(config.get(key) == value for key, value in wanted.items())

    try:
        config = read()
        if (config.get('webrtcAddress') != '127.0.0.1:18889' or config.get('webrtcIPsFromInterfaces') is not False
                or config.get('rtspAddress') != '127.0.0.1:8554'):
            raise SystemExit('Custom streaming configuration found. Check MediaMTX. The listening address was left unchanged.')
        if matches(config):
            return
        if (config.get('webrtcLocalUDPAddress') != '127.0.0.1:8189'
                or config.get('webrtcLocalTCPAddress') or config.get('webrtcAdditionalHosts') != ['127.0.0.1']):
            raise SystemExit('Custom WebRTC listening address found. Settings were left unchanged.')
        request = Request(endpoint+'patch', json.dumps(wanted).encode(), method='PATCH',
                          headers={'Content-Type': 'application/json'})
        with http.open(request, timeout=6):
            pass
        # MediaMTX can recycle the loopback API socket as it applies a PATCH.
        # Only retry the read, never submit a second mutation.
        for _ in range(30):
            time.sleep(.15)
            try:
                if matches(read()):
                    return
            except OSError:
                continue
        raise SystemExit('Cannot verify private WebRTC. Check ./run.sh docker-status.')
    except (OSError, ValueError) as exc:
        raise SystemExit('Cannot update the streaming service. Check ./run.sh docker-status and try again.') from exc


def configure(enable=False):
    bind=os.getenv('SERVICE_BIND',DEFAULT_BIND)
    port=int(bind.rsplit(':',1)[1])
    private_port=int(os.getenv('VLM_SHARE_PORT',str(DEFAULT_HTTPS)))
    if not 1<=private_port<=65535:
        raise SystemExit('VLM_SHARE_PORT must be between 1 and 65535')
    try:
        config=read_config('serve','status','--json')
        status=read_config('status','--json')
    except (OSError,subprocess.SubprocessError,ValueError):
        if enable:
            raise SystemExit('Install Tailscale and sign in before enabling private sharing. https://tailscale.com/download/linux')
        return {}
    hls_port = int(os.getenv('MONITOR_HLS_PORT', '8888'))
    if forwarded_ports(config) & {port, 18889, 8554, hls_port, 9997, 8189}:
        raise SystemExit('A Funnel already targets this service port. Ask the host administrator to review tailscale serve status or change the service port.')
    share = resolve_private(status,config,bind)
    if enable and not share['ready']:
        if status.get('BackendState')!='Running':
            raise SystemExit('Run tailscale up and sign in first.')
        if (str(private_port) in config.get('TCP',{}) or any(
                key.endswith(':'+str(private_port)) for key in (*config.get('Web',{}), *config.get('AllowFunnel',{})))):
            raise SystemExit('This HTTPS port is in use. Set VLM_SHARE_PORT to a free port.')
        enable_serve(private_port, port)
        share = resolve_private(status,read_config('serve','status','--json'),bind)
        if not share['ready']:
            raise SystemExit('Cannot verify the private HTTPS target. Check tailscale serve status.')
    if share['ready']:
        for address in status.get('Self',{}).get('TailscaleIPs',[]):
            if ipaddress.ip_address(address) in ipaddress.ip_network('100.64.0.0/10'):
                return {'url':share['url'],'ip':address}
        raise SystemExit('No Tailscale IPv4 address found.')
    return {}


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('destination',nargs='?',type=Path)
    parser.add_argument('--enable',action='store_true')
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--live',action='store_true')
    args=parser.parse_args()
    try:
        payload=configure(args.enable)
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        raise SystemExit('Cannot verify private HTTPS. Check tailscale serve status and try again.') from exc
    if args.check:
        sys.exit(0 if payload else 1)
    if args.live and payload:
        activate_ice(payload['ip'])
    if args.destination:
        previous=args.destination.read_text() if args.destination.exists() else ''
        text=json.dumps(payload)
        if text!=previous:
            tmp=args.destination.with_suffix('.tmp')
            tmp.write_text(text)
            tmp.replace(args.destination)
    print('Private HTTPS verified. Scan the QR code on the host phone connection page.' if payload else 'Local mode selected. Private HTTPS is off.')
