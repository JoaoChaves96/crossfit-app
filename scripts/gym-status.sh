#!/usr/bin/env bash
#
# Suspend or reactivate a gym. MANUAL ONLY — this is the platform operator's
# lever (docs/DECISIONS.md → "Suspension Is An Operator Action").
#
# A suspended gym is a read-only freeze: GymStatusGuard answers 403 to every
# write on it, and reads keep working. The change is live on the next request;
# no restart, and existing tokens need no revoking.
#
# Usage:
#   DATABASE_URL='postgres://…' ./scripts/gym-status.sh <gym-id> suspended
#   DATABASE_URL='postgres://…' ./scripts/gym-status.sh <gym-id> active
#
# Local dev: DATABASE_URL=postgres://postgres:postgres@localhost:5432/crossfit_box_dev
# Staging/prod: pass the DIRECT url for that database. Whichever database it
# names is the one that changes — the script prints it before it writes.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to the database that holds the gym}"
GYM_ID="${1:?Usage: gym-status.sh <gym-id> <active|suspended>}"
NEW_STATUS="${2:?Usage: gym-status.sh <gym-id> <active|suspended>}"

# pending_approval is deliberately not offered: it is an unused state, and
# setting it would freeze the gym the same way with a misleading name.
case "$NEW_STATUS" in
  active | suspended) ;;
  *) echo "❌ Status must be 'active' or 'suspended', got '$NEW_STATUS'" >&2; exit 1 ;;
esac

# -v + :'var' quotes the values for us, so the id never reaches the SQL as text.
# The SQL goes in on stdin because psql -c does not expand :'var'.
q() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v "gid=$GYM_ID" -v "st=$NEW_STATUS" -At <<< "$1"; }

DB="$(q 'SELECT current_database()')"
BEFORE="$(q "SELECT name || ' [' || status || ']' FROM gyms WHERE id = :'gid'::uuid")"

if [ -z "$BEFORE" ]; then
  echo "❌ No gym $GYM_ID in database \"$DB\"." >&2
  exit 1
fi

echo "Database: $DB"
echo "Gym:      $BEFORE"

q "UPDATE gyms SET status = :'st' WHERE id = :'gid'::uuid" > /dev/null

AFTER="$(q "SELECT status FROM gyms WHERE id = :'gid'::uuid")"
echo "✅ Now:    $AFTER"
