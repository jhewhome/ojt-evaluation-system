#!/bin/sh
# Daily backup of the database and signed uploads. Run from the project folder on the server,
# e.g. via cron: 0 2 * * * cd /opt/ojt && ./scripts/backup.sh >> backups/backup.log 2>&1
set -e

cd "$(dirname "$0")/.."
mkdir -p backups
STAMP=$(date +%Y-%m-%d_%H%M)

# sqlite3 .backup takes a consistent copy while the app keeps running.
docker compose exec -T app sh -c '
  sqlite3 /data/ojt.db ".backup /tmp/ojt-backup.db" &&
  tar -czf - -C /tmp ojt-backup.db -C /data storage &&
  rm -f /tmp/ojt-backup.db
' > "backups/ojt-$STAMP.tar.gz"

find backups -name 'ojt-*.tar.gz' -mtime +14 -delete
echo "Backup written: backups/ojt-$STAMP.tar.gz"
