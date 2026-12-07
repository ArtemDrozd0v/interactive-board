#!/bin/sh
set -eu
project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_dir"

if [ -e .env ]; then
    printf '%s\n' '.env already exists. Existing passwords were kept.' >&2
    exit 1
fi
command -v openssl >/dev/null 2>&1 || { printf '%s\n' 'Install openssl first.' >&2; exit 1; }
app_password=$(openssl rand -hex 32)
admin_password=$(openssl rand -hex 32)
umask 077
(
    set -C
    printf 'DOMAIN=salzu.space\nDB_PASSWORD=%s\nPOSTGRES_ADMIN_PASSWORD=%s\n' "$app_password" "$admin_password" > .env
)
printf '%s\n' 'Created private .env. Set DOMAIN there if needed; keep the generated passwords.'
