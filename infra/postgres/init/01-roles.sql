-- Runs once on first start of the local development database (docker-entrypoint-initdb.d).
-- Creates the four runtime roles of decision 31 and ADR 0004 so that migrations and tests run
-- with the same role separation as production. Role names are provisional until design doc 02
-- (multi-tenancy) fixes them; Core owns the grants and RLS policies, applied by migrations.
--
--   app_migration    owns the schema; used only by the deployment pipeline and CI clean-apply
--   app_application  serves requests; RLS-filtered; insert-only on history (ADR 0003)
--   app_operator     platform operator; grants on global tables only
--   app_retention    row-level DELETE under RLS for OPS-07 disposal runs
--
-- Passwords come from the compose environment. Development only.

\set ON_ERROR_STOP on

\set migration_pw `echo "$APP_MIGRATION_PASSWORD"`
\set application_pw `echo "$APP_APPLICATION_PASSWORD"`
\set operator_pw `echo "$APP_OPERATOR_PASSWORD"`
\set retention_pw `echo "$APP_RETENTION_PASSWORD"`

CREATE ROLE app_migration   LOGIN PASSWORD :'migration_pw'   NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE app_application LOGIN PASSWORD :'application_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
CREATE ROLE app_operator    LOGIN PASSWORD :'operator_pw'    NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
CREATE ROLE app_retention   LOGIN PASSWORD :'retention_pw'   NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;

-- The migration role owns the application schema. Nothing else may create objects in it.
-- Migrations are expected to set FORCE ROW LEVEL SECURITY on every tenant table (decision 31)
-- and to grant the application, operator and retention roles exactly what ADR 0004 lists.
CREATE SCHEMA IF NOT EXISTS app AUTHORIZATION app_migration;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO app_application, app_operator, app_retention;

-- Session-level connection limits keep a runaway test from exhausting the pool.
ALTER ROLE app_application CONNECTION LIMIT 50;
ALTER ROLE app_operator    CONNECTION LIMIT 10;
ALTER ROLE app_retention   CONNECTION LIMIT 5;
ALTER ROLE app_migration   CONNECTION LIMIT 5;
