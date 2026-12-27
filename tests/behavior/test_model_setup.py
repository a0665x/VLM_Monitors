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
