"""Measure archive capacity in one filesystem pass, including pinned exports."""
import os
import stat


def archive_usage(root, owner=None):
    """Return host and account bytes without following symlinks or double-counting inodes.

    Each account has a folder directly under root. A hard-linked export can outlive
    the corresponding database row. Count the bytes while either link remains.
    """
    total = own = 0
    seen, owned = set(), set()
    directories = [(root, None)]
    while directories:
        path, account = directories.pop()
        try:
            entries = os.scandir(path)
        except FileNotFoundError:
            continue  # A completed export may have just removed its work directory.
        with entries:
            for entry in entries:
                try:
                    info = entry.stat(follow_symlinks=False)
                except FileNotFoundError:
                    continue
                if stat.S_ISDIR(info.st_mode):
                    directories.append((entry.path, account or entry.name))
                    continue
                if not stat.S_ISREG(info.st_mode):
                    continue
                identity = (info.st_dev, info.st_ino)
                if identity not in seen:
                    seen.add(identity)
                    total += info.st_size
                if owner is not None and account == owner and identity not in owned:
                    owned.add(identity)
                    own += info.st_size
    return total, own
