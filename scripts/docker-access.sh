# Source from the Docker launchers. Never grant persistent access to the host socket.
docker_cli=(docker)
require_docker_access() {
    if docker info >/dev/null 2>&1; then return; fi
    local endpoint answer
    endpoint="${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null || true)}"
    if [[ -t 0 && "$EUID" != 0 && "$endpoint" == unix:///var/run/docker.sock &&
          -S /var/run/docker.sock && ! -w /var/run/docker.sock && "$(stat -c %G /var/run/docker.sock)" == docker ]] &&
          command -v sudo >/dev/null; then
        echo 'Docker is installed but unavailable to this account. Docker access grants administrator-level control of host containers.'
        if read -r -p 'Use sudo for Docker this time only, without changing group membership? [y/N] ' answer && [[ "$answer" =~ ^[Yy]$ ]]; then
            docker_cli=(sudo -H --preserve-env=MONITOR_UID,MONITOR_GID,CAMERA_GID,SERVICE_BIND,VIDEO_DEVICE,MONITOR_DATA_DIR,MONITOR_RUNTIME_DIR,MONITOR_HLS_PORT,MONITOR_DOCKER_NNP,COMPOSE_FILE,COMPOSE_PROJECT_NAME,ANALYSIS_MODE,VLM_BACKEND,VLM_MODEL,VLM_FRAME_MAX_EDGE,VLM_TIMEOUT,OLLAMA_BASE_URL,DECISION_PORT docker)
            if "${docker_cli[@]}" info >/dev/null; then return; fi
        fi
    fi
    echo 'Cannot access Docker. Check docker info or ask an administrator for access, then run ./run.sh again.' >&2
    return 1
}

configure_monitor_privileges() {
    # Snap's dockerd must transition to docker-default before setting no_new_privs.
    # Keep the daemon-level restriction everywhere else, including unknown engines.
    local root entrypoint
    export MONITOR_DOCKER_NNP=true
    root="$("${docker_cli[@]}" info --format '{{.DockerRootDir}}')" || return 1
    [[ "$root" == /var/snap/docker/* ]] || return 0
    entrypoint="$("${docker_cli[@]}" image inspect --format '{{json .Config.Entrypoint}}' "$1")" || return 1
    if [[ "$entrypoint" != '["/usr/bin/setpriv","--no-new-privs","--"]' ]]; then
        echo 'Snap Docker requires a monitor image with the setpriv startup guard. Rebuild with ./run.sh up.' >&2
        return 1
    fi
    export MONITOR_DOCKER_NNP=false
}
