"""Exercise the public install entry point without a camera, network or model server."""
import os
from pathlib import Path
import pty
import shutil
import subprocess

import pytest

ROOT = Path(__file__).resolve().parents[2]


def run(root, *args, answers=None):
    reader, writer = pty.openpty()
    try:
        if answers:
            os.write(reader, answers.encode())
        return subprocess.run(
            ['bash', 'run.sh', *args], cwd=root,
            env={**os.environ, 'PATH': f'{root}/bin:{os.environ["PATH"]}', 'PYTHONDONTWRITEBYTECODE': '1'},
            stdin=writer if answers else subprocess.DEVNULL, capture_output=True, text=True, timeout=10)
    finally:
        os.close(reader)
        os.close(writer)


@pytest.fixture
def checkout(tmp_path):
    shutil.copy(ROOT/'run.sh', tmp_path)
    shutil.copytree(ROOT/'scripts', tmp_path/'scripts', ignore=shutil.ignore_patterns('__pycache__'))
    (tmp_path/'bin').mkdir()
    for tool in ('docker', 'curl', 'uv', 'ollama', 'systemctl'):
        stub = tmp_path/'bin'/tool
        stub.write_text('#!/bin/bash\necho "${0##*/} $*" >> calls\n')
        stub.chmod(0o755)
    return tmp_path


def test_install_points_to_model_guide_without_starting_services(checkout):
    for cmd in [('docker-install', '--dry-run'), ('docker-setup', '--dry-run'),
                ('setup', '--dry-run'), ('help',)]:
        result = run(checkout, *cmd)
        assert result.returncode == 0 and './run.sh models' in result.stdout, result.stderr
    for args in [(), ('--dry-run',)]:
        guide = run(checkout, 'models', *args)
        assert guide.returncode == 0
        assert all(x in guide.stdout for x in ('SigLIP', 'SmolVLM', 'Qwen', 'Llama', 'JetPack', 'CV', 'Jev'))
    assert not (checkout/'calls').exists() and not (checkout/'temp').exists()


@pytest.mark.parametrize('model, command', [
    ('siglip2', 'fetch-vision.py'), ('smolvlm', 'decision-setup --model smolvlm'),
    ('laya', 'decision-setup --model laya'), ('qwen', 'decision-setup --model qwen'),
    ('ollama-laya', 'decision-setup --model ollama-laya'), ('ollama:laya', 'ollama pull laya'),
    ('ollama:qwen3-vl:2b', 'ollama pull qwen3-vl:2b'),
    ('ollama:llama3.2-vision:11b', 'ollama pull llama3.2-vision:11b'),
])
def test_preview_one_model_never_installs(checkout, model, command):
    result = run(checkout, 'models', '--dry-run', '--model', model)
    assert result.returncode == 0 and command in result.stdout, result.stderr
    assert not (checkout/'calls').exists() and not (checkout/'temp').exists()


def test_reject_unknown_model_and_allow_skipping(checkout):
    assert run(checkout, 'models', '--model', 'ollama:unlisted').returncode != 0
    for answers in ('0\n', '2\nn\n'):
        assert run(checkout, 'models', answers=answers).returncode == 0
    assert not (checkout/'calls').exists() and not (checkout/'temp').exists()


def test_confirm_only_the_selected_classifier(checkout):
    (checkout/'scripts/fetch-decisions.py').write_text(
        'import sys\nopen("selected","w").write(" ".join(sys.argv[1:]))\n')
    result = run(checkout, 'menu', answers='p\n2\ny\n')
    assert result.returncode == 0 and 'decision-up' in result.stdout, result.stderr
    assert (checkout/'selected').read_text() == '--model smolvlm'
    assert all(line.startswith('uv ') for line in (checkout/'calls').read_text().splitlines())


def test_ollama_check_and_pull_are_separate(checkout):
    args = ('models', '--model', 'ollama:qwen3-vl:2b')
    assert run(checkout, *args, '--check').returncode == 0
    assert run(checkout, *args).returncode == 0
    assert (checkout/'calls').read_text().splitlines() == ['ollama show qwen3-vl:2b', 'ollama pull qwen3-vl:2b']


def test_check_missing_files_is_read_only(checkout):
    for args in [('models', '--model', 'siglip2'), ('models', '--model', 'smolvlm'),
                 ('decision-setup', '--model', 'qwen')]:
        result = run(checkout, *args, '--check')
        assert result.returncode != 0 and 'Missing' in result.stderr
    assert not (checkout/'calls').exists() and not (checkout/'temp').exists()


def test_fresh_menu_invokes_the_whole_setup_on_enter(checkout):
    (checkout/'scripts/docker-service.sh').write_text('echo "action=$1"\n')
    start = run(checkout, answers='\n')
    assert start.returncode == 0 and 'action=docker-first' in start.stdout
    assert 'action=docker-first' in run(checkout, answers='w\n').stdout


def test_first_run_preview_and_headless_never_change_host(checkout):
    result = run(checkout, 'docker-first', '--dry-run')
    assert result.returncode == 0 and 'Choose a model' in result.stdout
    assert run(checkout, 'docker-first').returncode == 2
    assert not (checkout/'calls').exists() and not (checkout/'temp').exists()


def test_first_ollama_download_precedes_activation_and_preserves_profile(checkout):
    import json
    runtime = checkout/'runtime'
    runtime.mkdir()
    command = ('models', '--onboard', 'runtime')
    result = run(checkout, *command, answers='7\ny\n')
    assert result.returncode == 0, result.stderr
    decision, engine = runtime/'decision-settings.json', runtime/'engine-settings.json'
    assert json.loads(decision.read_text()) == {'mode': 'describe'}
    assert json.loads(engine.read_text()) == {'backend': 'ollama', 'model': 'qwen3-vl:2b'}
    calls = (checkout/'calls').read_text()
    assert '127.0.0.1:11434/api/version' in calls and calls.endswith('ollama pull qwen3-vl:2b\n')
    assert run(checkout, *command, answers='8\ny\n').returncode != 0
    assert json.loads(engine.read_text())['model'] == 'qwen3-vl:2b'
    assert (checkout/'calls').read_text() == calls


def test_ollama_download_failure_leaves_no_partial_model_choice(checkout):
    (checkout/'bin/ollama').write_text('#!/bin/bash\nexit 1\n')
    runtime = checkout/'runtime'
    runtime.mkdir()
    result = run(checkout, 'models', '--onboard', 'runtime', answers='7\ny\n1\n')
    assert result.returncode == 0 and 'Model not applied' in result.stderr
    assert not list(runtime.iterdir())


def test_reject_host_install_without_approval(checkout):
    (checkout/'bin/curl').write_text('#!/bin/bash\nexit 1\n')
    result = run(checkout, 'models', '--model', 'ollama:qwen3-vl:2b', answers='n\n')
    assert result.returncode != 0 and '未更動主機' in result.stderr
    assert not (checkout/'calls').exists()


def test_local_uv_without_system_pip(checkout):
    uv = checkout/'temp/bootstrap/bin/uv'
    uv.parent.mkdir(parents=True)
    (checkout/'bin/uv').rename(uv)
    (checkout/'scripts/fetch-decisions.py').write_text('pass\n')
    # Only host Python, bash and basic tools exist in the disposable PATH.
    for binary in ('python3', 'bash', 'dirname'):
        (checkout/'bin'/binary).symlink_to(shutil.which(binary))
    result = subprocess.run(['bash','run.sh','models','--model','smolvlm'],cwd=checkout,
                            env={'PATH':str(checkout/'bin')},capture_output=True,text=True,timeout=10)
    assert result.returncode == 0, result.stderr
    calls=(checkout/'calls').read_text()
    assert 'uv venv --python 3.11' in calls and 'uv pip install --python temp/decision-env' in calls


def test_startup_prompts_are_in_english_and_dry_run_is_read_only(checkout):
    for command in ('up', 'docker-setup', 'docker-first', 'models', 'help'):
        result = run(checkout, command, '--dry-run')
        assert result.returncode == 0 and result.stdout.strip()
        assert not any('\u4e00' <= c <= '\u9fff' for c in result.stdout + result.stderr)
        if command == 'up':
            assert '18888' in result.stdout and '/setup' in result.stdout
    assert not (checkout/'calls').exists() and not (checkout/'temp').exists()
