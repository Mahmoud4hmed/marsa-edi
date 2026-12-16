#!/bin/sh
set -eu
umask 077
directory=$(dirname "$SQLITE_PATH")
if ! mkdir -p "$directory" || [ ! -w "$directory" ]; then
    echo "Cannot write to $directory. Check the SQLite volume permissions." >&2
    exit 1
fi

# Persist signing across rebuilds without shipping a shared Docker secret.
if [ -z "${DJANGO_SECRET_KEY:-}" ]; then
    key="$directory/.django-key"
    if [ ! -s "$key" ]; then
        python -c 'import secrets; print(secrets.token_urlsafe(64))' > "$key.tmp"
        mv "$key.tmp" "$key"
    fi
fi

python manage.py migrate --noinput || { echo "Database migration failed." >&2; exit 1; }
python manage.py seed_demo --if-empty || { echo "Demo setup failed." >&2; exit 1; }
exec "$@"
