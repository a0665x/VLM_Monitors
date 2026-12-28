"""Report completed files and bytes observed on disk, never an estimated percentage."""
import os
import subprocess


class WeightProgress:
    def __init__(self, total):
        self.total = total
        self.completed = 0
        self.enabled = os.getenv('VLM_INSTALL_PROGRESS') == '1'

    def report(self, size=0):
        if self.enabled:
            print('VLM_PROGRESS', self.completed, self.total, size, flush=True)

    def complete(self):
        self.completed += 1
        self.report()

    def download(self, command, target):
        if not self.enabled:
            subprocess.run(command, check=True)
            return
        self.report()
        with subprocess.Popen(command) as transfer:
            while transfer.poll() is None:
                try:
                    transfer.wait(timeout=1)
                except subprocess.TimeoutExpired:
                    self.report(target.stat().st_size)
            if transfer.returncode:
                raise subprocess.CalledProcessError(transfer.returncode, command)
        print('VLM_VERIFY', flush=True)
