#!/bin/bash
set -e

npm install --no-audit --no-fund
npm run db:push -- --force

# Recreate the session table which drizzle-kit push may drop
# (connect-pg-simple uses a non-drizzle-managed table)
psql $DATABASE_URL -c "
CREATE TABLE IF NOT EXISTS session (
  sid varchar NOT NULL COLLATE \"default\",
  sess json NOT NULL,
  expire timestamp(6) NOT NULL,
  CONSTRAINT session_pkey PRIMARY KEY (sid)
) WITH (OIDS=FALSE);
CREATE INDEX IF NOT EXISTS IDX_session_expire ON session (expire);
"
