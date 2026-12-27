"""Jetson's integrated GPU is observable without Docker GPU passthrough."""
import shutil
import subprocess
import sys
from types import SimpleNamespace

import pytest
from services import system_monitor as metrics


@pytest.fixture
def monitor(tmp_path, monkeypatch):
    monkeypatch.setattr(metrics, 'DEVFREQ', tmp_path, raising=False)
    monkeypatch.setattr(metrics.SystemMonitor, '_instance', None)
    monkeypatch.setattr(shutil, 'which', lambda _: None)
    monkeypatch.setitem(sys.modules, 'pynvml', None)
    return metrics.SystemMonitor()


def gpu_device(root, value, driver='gk20a'):
    folder = root / '17000000.gpu/device'
    folder.mkdir(parents=True)
    (folder / 'uevent').write_text(f'DRIVER={driver}\nOF_NAME=gpu\n')
    load = folder / 'load'
    load.write_text(value)
    return load


def test_jetson_in_monitor_container_reads_each_sample_without_nvml_or_cli(tmp_path, monitor, monkeypatch):
    def no_command(*args, **kwargs):
        pytest.fail('Reading devfreq does not need a child process')
    monkeypatch.setattr(subprocess, 'run', no_command)
    load = gpu_device(tmp_path, '524\n')
    sample = monitor.get_metrics()['gpu']
    assert sample['utilization_percent'] == 52.4
    assert sample['source'] == 'jetson_sysfs' and sample['shared_memory']
    assert 'used_gb' not in sample
    for raw, expected in [('0', 0), ('1000', 100)]:
        load.write_text(raw)
        assert monitor.get_metrics()['gpu']['utilization_percent'] == expected
    load.unlink()
    assert monitor.get_metrics()['gpu'] is None


@pytest.mark.parametrize('raw,driver', [('50','other'), ('bad','gk20a'), ('-1','gk20a'), ('1001','gk20a')])
def test_missing_or_invalid_gpu_is_not_idle(tmp_path, monitor, raw, driver):
    gpu_device(tmp_path, raw, driver)
    assert monitor.get_metrics()['gpu'] is None


def test_tegrastats_accepts_only_real_percentages(monitor, monkeypatch):
    monkeypatch.setattr(shutil, 'which', lambda _: '/usr/bin/tegrastats')
    def timeout(*args, **kwargs):
        assert 0 < kwargs['timeout'] < 2
        raise subprocess.TimeoutExpired('tegrastats', .5, output=b'RAM 22/100MB GR3D_FREQ 38%@[306,306]\n')
    monkeypatch.setattr(subprocess, 'run', timeout)
    assert monitor.get_metrics()['gpu']['utilization_percent'] == 38
    for line in ['RAM 22/100MB GR3D_FREQ 670Mhz', 'RAM 22/100MB', 'GR3D_FREQ 900%']:
        monkeypatch.setattr(subprocess, 'run', lambda *a, **kw: SimpleNamespace(stdout=line, returncode=0))
        assert monitor.get_metrics()['gpu'] is None


def test_desktop_nvml_keeps_dedicated_memory(monitor, monkeypatch):
    nvml = SimpleNamespace(nvmlDeviceGetHandleByIndex=lambda i: i,
        nvmlDeviceGetMemoryInfo=lambda h: SimpleNamespace(total=8<<30, used=2<<30, free=6<<30),
        nvmlDeviceGetName=lambda h: b'Test GPU', nvmlDeviceGetUtilizationRates=lambda h: SimpleNamespace(gpu=49))
    monkeypatch.setitem(sys.modules, 'pynvml', nvml)
    monitor._nvml_initialized = True
    sample = monitor.get_metrics()['gpu']
    assert sample['utilization_percent'] == 49 and sample['memory_percent'] == 25
    assert sample['name'] == 'Test GPU' and sample['source'] == 'nvml'
