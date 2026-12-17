#!/usr/bin/env bash
# Startet die Datenbank-Tests gegen eine lokale Postgres-Instanz (PGHOST/PGPORT).
set -euo pipefail
cd "$(dirname "$0")"
DB=capacity_test_$$
psql -q -d postgres -c "create database $DB" >/dev/null
trap 'psql -q -d postgres -c "drop database $DB" >/dev/null' EXIT
psql -q -v ON_ERROR_STOP=1 -d $DB -f supabase_stub.sql >/dev/null
psql -q -v ON_ERROR_STOP=1 -d $DB -f ../migrations/20261217000000_init.sql >/dev/null
psql -v ON_ERROR_STOP=1 -d $DB -f rls.test.sql
