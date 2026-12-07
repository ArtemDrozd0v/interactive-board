#!/bin/sh
set -eu
project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_dir"

if [ -n "$(git status --porcelain)" ]; then
    printf '%s\n' 'The server checkout has local changes. Commit or resolve them before updating.' >&2
    exit 1
fi
docker compose config --quiet
git pull --ff-only
docker compose build app
sh "$project_dir/deploy/backup.sh"
docker compose up -d --no-deps --wait --wait-timeout 180 app
docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
printf '%s\n' 'Salzu Board updated. Database backup is in backups/.'
