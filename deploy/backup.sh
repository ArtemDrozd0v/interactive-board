#!/bin/sh
set -eu
project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_dir"
umask 077
mkdir -p backups
stamp=$(date -u +%Y%m%dT%H%M%SZ)
backup_path="$project_dir/backups/salzu-$stamp-$$.dump"
backup_tmp="$backup_path.partial"
trap 'rm -f -- "$backup_tmp"' EXIT

docker compose exec -T db pg_dump --username=postgres --dbname=salzu --format=custom > "$backup_tmp"
docker compose exec -T db pg_restore --list < "$backup_tmp" > /dev/null
mv -- "$backup_tmp" "$backup_path"
printf '%s\n' "$backup_path"
