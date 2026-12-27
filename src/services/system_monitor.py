import logging
from pathlib import Path
import re
import shutil
import subprocess

import psutil
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)
DEVFREQ = Path('/sys/class/devfreq')


def jetson_load():
    # nvgpu reports busy time in tenths of a percent. Other devfreq drivers
    # may use different units, so never assume an arbitrary GPU uses this scale.
    for device in DEVFREQ.glob('*.gpu/device'):
        try:
            if not any(line in ('DRIVER=gk20a', 'DRIVER=nvgpu')
                       for line in (device / 'uevent').read_text().splitlines()):
                continue
            value = int((device / 'load').read_text())
            if 0 <= value <= 1000:
                return value / 10
        except (OSError, ValueError):
            continue
    return None


def tegrastats_load():
    command = shutil.which('tegrastats')
    if not command:
        return None
    try:
        # Many builds only support continuous output. run() kills and reaps
        # the child on timeout, even if no sample was ever printed.
        result = subprocess.run([command, '--interval', '100'], timeout=.4,
                                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        output = result.stdout
    except subprocess.TimeoutExpired as exc:
        output = exc.output
    except OSError:
        return None
    if isinstance(output, bytes):
        output = output.decode('ascii', errors='replace')
    loads = re.findall(r'\bGR3D_FREQ\s+(\d{1,3})%', output or '')
    if loads and int(loads[-1]) <= 100:
        return int(loads[-1])
    return None


class SystemMonitor:
    _instance = None
    _nvml_initialized = False

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(SystemMonitor, cls).__new__(cls)
            cls._instance._initialize()
        return cls._instance

    def _initialize(self):
        if jetson_load() is not None:
            # The integrated Tegra GPU needs no separate NVML runtime.
            return
        try:
            import pynvml
            pynvml.nvmlInit()
            self._nvml_initialized = True

            # Try to get basic GPU info to verify access
            try:
                handle = pynvml.nvmlDeviceGetHandleByIndex(0)
                name = pynvml.nvmlDeviceGetName(handle)
                if isinstance(name, bytes):
                    name = name.decode("utf-8")
                logger.info(f"✓ NVML initialized successfully. GPU: {name}")
            except Exception as verify_error:
                logger.warning(f"NVML init succeeded but cannot access GPU: {verify_error}")

        except ModuleNotFoundError:
            logger.error("nvidia-ml-py not installed. Run: pip install nvidia-ml-py")
            self._nvml_initialized = False
        except Exception as e:
            error_msg = str(e)
            if "NVML Shared Library Not Found" in error_msg or "libnvidia-ml.so" in error_msg:
                logger.warning("NVIDIA driver not found. GPU metrics unavailable (normal in CPU-only environments)")
            elif "Insufficient Permissions" in error_msg or "Permission denied" in error_msg:
                logger.error("Cannot access GPU - insufficient permissions. Docker needs: --gpus all or --runtime=nvidia")
            else:
                logger.warning(f"Failed to initialize NVML: {e}. GPU metrics will be unavailable.")
            self._nvml_initialized = False

    def get_metrics(self) -> Dict[str, Any]:
        metrics = {
            "cpu_percent": psutil.cpu_percent(interval=None),
            "ram": self._get_ram_metrics(),
            "gpu": self._get_gpu_metrics()
        }
        return metrics

    def _get_ram_metrics(self) -> Dict[str, Any]:
        mem = psutil.virtual_memory()
        return {
            "total_gb": round(mem.total / (1024**3), 2),
            "available_gb": round(mem.available / (1024**3), 2),
            "used_gb": round(mem.used / (1024**3), 2),
            "percent": mem.percent
        }

    def _get_gpu_metrics(self) -> Optional[Dict[str, Any]]:
        # Prefer the same non-privileged kernel counter on host and container.
        jetson_gpu = self._get_jetson_gpu_metrics()
        if jetson_gpu:
            return jetson_gpu

        # Fall back to pynvml for standard NVIDIA GPUs
        if not self._nvml_initialized:
            return None

        try:
            import pynvml
            handle = pynvml.nvmlDeviceGetHandleByIndex(0)
            info = pynvml.nvmlDeviceGetMemoryInfo(handle)
            util = pynvml.nvmlDeviceGetUtilizationRates(handle)
            name = pynvml.nvmlDeviceGetName(handle)

            if isinstance(name, bytes):
                name = name.decode("utf-8")

            return {
                "name": name,
                "source": "nvml",
                "shared_memory": False,
                "total_gb": round(info.total / (1024**3), 2),
                "used_gb": round(info.used / (1024**3), 2),
                "free_gb": round(info.free / (1024**3), 2),
                "memory_percent": round((info.used / info.total) * 100, 1),
                "utilization_percent": util.gpu
            }
        except Exception as e:
            logger.debug(f"Error fetching GPU metrics: {e}")
            return None

    def _get_jetson_gpu_metrics(self) -> Optional[Dict[str, Any]]:
        load = jetson_load()
        source = 'jetson_sysfs'
        if load is None:
            load = tegrastats_load()
            source = 'tegrastats'
        if load is None:
            return None
        # System RAM usage is not a measurement of GPU allocations.
        return {"name": "Jetson Tegra GPU", "source": source,
                "shared_memory": True, "utilization_percent": load}

    def __del__(self):
        if self._nvml_initialized:
            try:
                import pynvml
                pynvml.nvmlShutdown()
            except:
                pass
