FROM python:3.11-slim-bookworm AS runtime
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PIP_DISABLE_PIP_VERSION_CHECK=1 \
    VIDEO_ENCODER=software CAMERA_EXPOSURE_MODE=auto SERVICE_BIND=127.0.0.1:15050 \
    MEDIAMTX_BIN=/usr/local/bin/mediamtx MEDIAMTX_CONFIG=/app/config/mediamtx.local.yml \
    OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl ca-certificates ffmpeg v4l-utils procps libportaudio2 alsa-utils \
    gstreamer1.0-tools gstreamer1.0-plugins-base gstreamer1.0-plugins-good \
    && rm -rf /var/lib/apt/lists/*
COPY scripts/install-media.sh scripts/
RUN bash scripts/install-media.sh /usr/local/bin/mediamtx
COPY requirements-service.txt requirements-vision.txt ./
RUN python -m pip install --no-cache-dir -r requirements-service.txt -r requirements-vision.txt sounddevice==0.5.2
# One GStreamer process owns both RTSP video and sampled RGB frames.
RUN apt-get update && apt-get install -y --no-install-recommends \
    gstreamer1.0-plugins-ugly gstreamer1.0-plugins-bad gstreamer1.0-rtsp \
    && gst-inspect-1.0 x264enc >/dev/null && gst-inspect-1.0 rtspclientsink >/dev/null \
    && rm -rf /var/lib/apt/lists/*
COPY src/ src/
COPY config/mediamtx.local.yml config/
COPY scripts/ scripts/
COPY static/ static/
RUN mkdir -p temp data

FROM runtime AS test
COPY requirements-dev.txt .
RUN python -m pip install --no-cache-dir -r requirements-dev.txt
COPY tests/ tests/
COPY spec/openapi-v1.json spec/
COPY pytest.ini run.sh ./
CMD ["python","-m","pytest","-q","-rs"]

FROM runtime AS monitor
# Set no_new_privs after the container's AppArmor profile has been applied.
RUN test -x /usr/bin/setpriv
ENTRYPOINT ["/usr/bin/setpriv","--no-new-privs","--"]
CMD ["python","-m","gunicorn","--workers","1","--threads","12","--timeout","180","--graceful-timeout","8","--bind","127.0.0.1:15050","src.wsgi:app"]
