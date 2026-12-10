#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

export CUDA_VISIBLE_DEVICES=""

HOST="${HOST:-127.0.0.1}"
PORT="${PORT:-8765}"

echo "========== PAGELAB BACKEND =========="
echo "Host: $HOST"
echo "Port: $PORT"
echo "Device: CPU"
echo "Swagger: http://$HOST:$PORT/docs"

exec python -m uvicorn app.main:app \
    --host "$HOST" \
    --port "$PORT"
