# Source from the Docker launchers. Never grant persistent access to the host socket.
docker_cli=(docker)
require_docker_access() {
    if docker info >/dev/null 2>&1; then return; fi
    local endpoint answer
    endpoint="${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null || true)}"
    if [[ -t 0 && "$EUID" != 0 && "$endpoint" == unix:///var/run/docker.sock &&
          -S /var/run/docker.sock && ! -w /var/run/docker.sock && "$(stat -c %G /var/run/docker.sock)" == docker ]] &&
          command -v sudo >/dev/null; then
        echo 'Docker 已安裝。此帳號無法使用主機 Docker，授權後可控制主機上的容器，權限等同管理員。'
        if read -r -p '只在這次執行中以 sudo 呼叫 Docker？不會永久加入群組。[y/N] ' answer && [[ "$answer" =~ ^[Yy]$ ]]; then
            docker_cli=(sudo -H --preserve-env=MONITOR_UID,MONITOR_GID,CAMERA_GID,SERVICE_BIND,VIDEO_DEVICE,MONITOR_DATA_DIR,MONITOR_RUNTIME_DIR,COMPOSE_FILE,COMPOSE_PROJECT_NAME,ANALYSIS_MODE,VLM_BACKEND,VLM_MODEL,VLM_FRAME_MAX_EDGE,VLM_TIMEOUT,OLLAMA_BASE_URL,DECISION_PORT docker)
            if "${docker_cli[@]}" info >/dev/null; then return; fi
        fi
    fi
    echo '無法存取 Docker。請檢查 docker info 或請管理員授權此帳號，再執行 ./run.sh。' >&2
    return 1
}
