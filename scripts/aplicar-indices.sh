#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
command -v docker >/dev/null || { echo 'Erro: Docker não encontrado' >&2; exit 1; }
docker compose -f "$ROOT/docker-compose.yml" exec -T pgr-postgres psql -v ON_ERROR_STOP=1 -U pgr_dev -d pgr_teste < "$ROOT/sql/indices.sql"
echo "Índices aplicados"
