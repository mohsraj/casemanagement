-- Runs once on first start of the local development database (docker-entrypoint-initdb.d).
-- Creates the database roles of design doc 02 (decisions 31, 48, 53) so that migrations and
-- tests run with the same role separation as production. Core's migrations own every grant,
-- policy, trigger and SECURITY DEFINER function; this script only creates the roles, the `app`
-- schema owned by migration_role, usage grants and connection limits.
--
--   migration_role        LOGIN   owns the schema; deployment pipeline and CI clean-apply only
--   app_role              LOGIN   api, worker, public; RLS-filtered; insert-only on history (ADR 0003)
--   operator_role         LOGIN   operator process; grants on global tables only (decision 54)
--   retention_role        LOGIN   retention job; tenant-bound SELECT and the only DELETE (decision 48)
--   guard_role            NOLOGIN owns hold_guard(); SELECT on preservation_hold only (decision 53)
--   tenant_admin_fn_role  NOLOGIN owns the three guarded tenant functions (decision 53)
--
-- Passwords come from the compose environment. Development only.

\set ON_ERROR_STOP on

\set migration_pw `echo "$MIGRATION_ROLE_PASSWORD"`
\set app_pw       `echo "$APP_ROLE_PASSWORD"`
\set operator_pw  `echo "$OPERATOR_ROLE_PASSWORD"`
\set retention_pw `echo "$RETENTION_ROLE_PASSWORD"`

CREATE ROLE migration_role LOGIN PASSWORD :'migration_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE app_role       LOGIN PASSWORD :'app_pw'       NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
CREATE ROLE operator_role  LOGIN PASSWORD :'operator_pw'  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
CREATE ROLE retention_role LOGIN PASSWORD :'retention_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;

-- Login-less definer roles. The migration role must be able to create functions owned by them,
-- so it is granted membership (SET ROLE inside a migration is the pipeline's business; runtime
-- roles are forbidden SET ROLE by design doc 02 and hold no membership).
CREATE ROLE guard_role           NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
CREATE ROLE tenant_admin_fn_role NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
GRANT guard_role, tenant_admin_fn_role TO migration_role;

-- The migration role owns the application schema. Nothing else may create objects in it.
CREATE SCHEMA IF NOT EXISTS app AUTHORIZATION migration_role;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO app_role, operator_role, retention_role, guard_role, tenant_admin_fn_role;

-- Connection limits keep a runaway test from exhausting the pool.
ALTER ROLE app_role       CONNECTION LIMIT 50;
ALTER ROLE operator_role  CONNECTION LIMIT 10;
ALTER ROLE retention_role CONNECTION LIMIT 5;
ALTER ROLE migration_role CONNECTION LIMIT 5;
