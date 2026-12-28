"""Check private listener availability without interfering with running services."""
import errno
import socket
import sys


def check_port(port, datagram=False):
    kind = socket.SOCK_DGRAM if datagram else socket.SOCK_STREAM
    with socket.socket(socket.AF_INET, kind) as probe:
        if not datagram:
            # Mirror Gunicorn and MediaMTX on Linux. A prior accepted connection can
            # still be in TIME_WAIT even after the listener is completely gone.
            probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        probe.bind(('127.0.0.1', port))
        if not datagram:
            probe.listen(1)


def check_ports():
    """Return the HLS port for a new monitor. All other listeners are fixed."""
    for port in (15050, 8554, 18889, 9997, 8189):
        try:
            check_port(port, datagram=port == 8189)
        except OSError as exc:
            raise SystemExit(f'Port {port} unavailable ({exc.strerror}). Check ./run.sh local-status and docker compose ps.')
    try:
        check_port(8888)
        return 8888
    except OSError as exc:
        if exc.errno != errno.EADDRINUSE:
            raise SystemExit(f'Port 8888 unavailable ({exc.strerror}).')
    try:
        check_port(18888)
    except OSError as exc:
        raise SystemExit(f'HLS port 8888 in use and 18888 unavailable ({exc.strerror}). Check ss -ltn.')
    print('Port 8888 is in use. Using 127.0.0.1:18888 for HLS.', file=sys.stderr)
    return 18888


if __name__ == '__main__':
    print(check_ports())
