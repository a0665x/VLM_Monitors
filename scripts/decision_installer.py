#!/usr/bin/env python3
"""Socket-activated, unprivileged host installer for the local JEV models.

Only predefined names cross the container boundary. Neither paths, flags nor
commands come from the monitor. A job outlives a page or monitor restart.
"""
import argparse
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import threading
import time
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
MODELS = ('smolvlm', 'laya', 'qwen', 'siglip2', 'ollama_laya')
SOCKET = 'vlm-model-install.sock'
UNIT = 'vlm-model-install'


def enable(directory, port):
    """Keep an idle listener in the user manager, not in a privileged container."""
    path = Path(directory).resolve() / SOCKET
    if len(os.fsencode(path)) >= 108 or any(c in str(path) + str(ROOT) for c in '\r\n'):
        raise ValueError('Invalid installer socket path')
    config = Path(os.environ.get('XDG_CONFIG_HOME', Path.home() / '.config')) / 'systemd/user'
    config.mkdir(parents=True, exist_ok=True)
    root = str(ROOT).replace('%', '%%')
    command = root.replace('\\','\\\\').replace('"','\\"').replace('$','$$')
    specs = {
        'socket': f"""[Unit]
Description=VLM Monitor local model installer socket

[Socket]
ListenStream={str(path).replace('%','%%')}
SocketMode=0600
RemoveOnStop=yes

[Install]
WantedBy=sockets.target
""",
        'service': f"""[Unit]
Description=VLM Monitor local model installer

[Service]
WorkingDirectory={root}
ExecStart=/usr/bin/python3 "{command}/scripts/decision_installer.py" --serve --port {port}
NoNewPrivileges=true
UMask=0077
Environment=PYTHONUNBUFFERED=1
""",
    }
    changed = False
    for ext, content in specs.items():
        target = config / (UNIT + '.' + ext)
        if target.is_file() and target.read_text() == content:
            continue
        target.write_text(content)
        changed = True
    ctl = ['systemctl', '--user']
    subprocess.run(ctl + ['daemon-reload'], check=True)
    if changed:
        subprocess.run(ctl + ['restart', UNIT + '.socket'], check=True)
    subprocess.run(ctl + ['enable', '--now', UNIT + '.socket'], check=True)
    print('Local model installation available in Settings.')


class Installer:
    def __init__(self, port):
        self.port = port
        self.lock = threading.Lock()
        self.job = {'state': 'idle'}

    def request(self, name):
        with self.lock:
            if name == 'status':
                return self.job.copy()
            if name not in MODELS:
                return {'state': 'invalid'}
            if self.job['state'] == 'running':
                return dict(self.job, busy=True)
            self.job = dict(state='running', model=name, phase='checking')
            threading.Thread(target=self.install, args=(name,), daemon=True).start()
            return self.job.copy()

    def progress(self, phase, **details):
        with self.lock:
            self.job = dict(state='running', model=self.job['model'], phase=phase, **details)

    def run(self, *args):
        # Child output stays on the host. Only typed progress fields reach the UI.
        with subprocess.Popen(args, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                              text=True, errors='replace', env=dict(os.environ, VLM_INSTALL_PROGRESS='1',
                              PYTHONUNBUFFERED='1', DECISION_PORT=str(self.port))) as child:
            for line in child.stdout:
                fields = line.split()
                if len(fields) == 4 and fields[0] == 'VLM_PROGRESS' and all(s.isdigit() for s in fields[1:]):
                    done, total, size = map(int, fields[1:])
                    self.progress('files', completed=done, total=total, bytes=size)
                elif line.startswith('VLM_VERIFY'):
                    self.progress('verifying')
                elif line.startswith('VLM_FETCH'):
                    self.progress('files')
            if child.wait():
                raise RuntimeError('Setup command failed')

    def health(self):
        try:
            with build_opener(ProxyHandler({})).open(f'http://127.0.0.1:{self.port}/health', timeout=1) as response:
                info = json.load(response)
            if isinstance(info, dict) and info.get('method') == 'batched_candidate_logits':
                return info
        except (OSError, ValueError):
            pass
        return {}

    def install(self, name):
        try:
            if name == 'siglip2':
                self.progress('files')
                self.run(sys.executable, 'scripts/fetch-vision.py')
            elif name == 'ollama_laya':
                self.progress('files')
                self.run('./run.sh', 'models', '--model', 'ollama:laya')
            else:
                # Do not change a running classifier's Python environment.
                if self.health():
                    self.progress('files')
                    self.run(sys.executable, 'scripts/fetch-decisions.py', '--model', name)
                else:
                    self.progress('dependencies')
                    self.run('./run.sh', 'decision-setup', '--model', name)
                self.progress('starting')
                if not self.health():
                    self.run('./run.sh', 'decision-up')
                for _ in range(30):
                    info = self.health()
                    provider = info if name == 'qwen' else info.get(name, {})
                    if provider.get('ready') is True:
                        break
                    time.sleep(1)
                else:
                    raise RuntimeError('Classifier did not report the installed model')
        except Exception as exc:
            print('Model setup failed:', type(exc).__name__, file=sys.stderr)
            with self.lock:
                self.job.update(state='failed')
        else:
            with self.lock:
                self.job = dict(state='ready', model=name)


def serve(port):
    if os.getenv('LISTEN_PID') != str(os.getpid()) or os.getenv('LISTEN_FDS') != '1':
        raise RuntimeError('Expected a systemd user socket')
    installer = Installer(port)
    with socket.socket(fileno=3) as listener:
        listener.set_inheritable(False)
        while True:
            conn, _ = listener.accept()
            with conn:
                conn.settimeout(2)
                try:
                    command = conn.makefile('rb').readline(32).decode('ascii').strip()
                    conn.sendall(json.dumps(installer.request(command)).encode() + b'\n')
                except (OSError, UnicodeError):
                    continue


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument('--enable', type=Path)
    action.add_argument('--serve', action='store_true')
    parser.add_argument('--port', type=int, default=18051)
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error('Invalid classifier port')
    if args.serve:
        serve(args.port)
    else:
        enable(args.enable, args.port)
