#!/bin/sh
set -e

mkdir -p "$STORAGE_DIR"

# Creates the database on first start and applies schema changes on upgrades.
# Refuses destructive changes, so a bad deploy cannot silently drop data.
npx prisma db push --skip-generate

exec npm run start
