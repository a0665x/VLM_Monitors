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
        raise SystemExit(reason or '無法啟用 Tailscale Serve。請檢查 tailscale serve status。')
    binary = next((path for path in ('/usr/bin/tailscale', '/usr/local/bin/tailscale')
                   if os.access(path, os.X_OK)), None)
    if binary and shutil.which('sudo') and os.geteuid() != 0:
        print('現有 Serve 設定需要管理員權限。只為本機監控新增私人 HTTPS 代理。', flush=True)
        sudo = ['sudo'] if sys.stdin.isatty() else ['sudo', '-n']
        if not subprocess.run([*sudo, binary, *command]).returncode:
            return
    retry = ' '.join(['sudo', binary or 'tailscale', *command])
    raise SystemExit(f'無法取得 Tailscale Serve 授權。請在主機終端機執行\n{retry}\n然後再執行 ./run.sh docker-tailnet')


def activate_ice(address):
    """Apply just WebRTC listeners. RTSP capture and the recording process stay up."""
    if ipaddress.ip_address(address) not in ipaddress.ip_network('100.64.0.0/10'):
        raise SystemExit('無效的 Tailscale 位址。')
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
            raise SystemExit('目前使用自訂串流設定，請檢查 MediaMTX。未修改監聽位址。')
        if matches(config):
            return
        if (config.get('webrtcLocalUDPAddress') != '127.0.0.1:8189'
                or config.get('webrtcLocalTCPAddress') or config.get('webrtcAdditionalHosts') != ['127.0.0.1']):
            raise SystemExit('目前使用自訂 WebRTC 監聽位址，未修改設定。')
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
        raise SystemExit('無法確認私人 WebRTC 設定。請檢查 ./run.sh docker-status。')
    except (OSError, ValueError) as exc:
        raise SystemExit('無法更新串流服務。請檢查 ./run.sh docker-status 後再試。') from exc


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
            raise SystemExit('請先安裝並登入 Tailscale，再執行私人分享。https://tailscale.com/download/linux')
        return {}
    if forwarded_ports(config) & {port, 18889, 8554, 8888, 9997, 8189}:
        raise SystemExit('已有 Funnel 指向本服務連接埠。請先由主機管理員檢查 tailscale serve status，或更換服務連接埠。')
    share = resolve_private(status,config,bind)
    if enable and not share['ready']:
        if status.get('BackendState')!='Running':
            raise SystemExit('請先執行 tailscale up 並登入。')
        if (str(private_port) in config.get('TCP',{}) or any(
                key.endswith(':'+str(private_port)) for key in (*config.get('Web',{}), *config.get('AllowFunnel',{})))):
            raise SystemExit('該 HTTPS 埠已有其他服務。請用 VLM_SHARE_PORT 指定未使用的埠。')
        enable_serve(private_port, port)
        share = resolve_private(status,read_config('serve','status','--json'),bind)
        if not share['ready']:
            raise SystemExit('無法驗證私人 HTTPS 對應。請檢查 tailscale serve status。')
    if share['ready']:
        for address in status.get('Self',{}).get('TailscaleIPs',[]):
            if ipaddress.ip_address(address) in ipaddress.ip_network('100.64.0.0/10'):
                return {'url':share['url'],'ip':address}
        raise SystemExit('找不到 Tailscale IPv4 位址。')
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
        raise SystemExit('無法確認私人 HTTPS。請檢查 tailscale serve status 後再試。') from exc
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
    print('私人 HTTPS 已確認。請到主機「手機連線」掃描 QR code。' if payload else '已選擇本機模式，私人 HTTPS 尚未啟用。')
