#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${1:-8081}"
LOG_FILE="/tmp/ns-save-frontend-${PORT}.log"

get_listen_pid() {
  ss -ltnp "sport = :${PORT}" 2>/dev/null \
    | awk -F'pid=' 'NR>1 {split($2, a, ","); print a[1]; exit}'
}

cd "$ROOT_DIR"

existing_pid="$(get_listen_pid || true)"
if [[ -n "${existing_pid}" ]]; then
  existing_cmd="$(ps -p "${existing_pid}" -o args= || true)"
  if [[ "${existing_cmd}" == *"vite preview"* && "${existing_cmd}" == *"--port ${PORT}"* ]]; then
    kill "${existing_pid}"
    sleep 1
  else
    echo "Port ${PORT} is occupied by another service: PID=${existing_pid}" >&2
    echo "Command: ${existing_cmd}" >&2
    echo "Stop that service first, then run the deploy command again." >&2
    exit 1
  fi
fi

npm run build >/tmp/ns-save-frontend-build.log 2>&1
setsid npm run preview -- --host 0.0.0.0 --port "${PORT}" --strictPort >"${LOG_FILE}" 2>&1 < /dev/null &
new_pid="$!"
sleep 1

if ! ss -ltnp "sport = :${PORT}" | rg -q "LISTEN"; then
  echo "Deploy failed. Check ${LOG_FILE}" >&2
  exit 1
fi

echo "Deployed on http://127.0.0.1:${PORT} (PID=${new_pid})"
echo "Logs: ${LOG_FILE}"
