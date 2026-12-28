# Local development environment

- **Track:** Platform. **Covers:** developer setup for every track; decision 20 (Node 22 through fnm), decisions 31, 34, 36, 55, ADR 0005, ADR 0010.
- **Stack file:** `infra/compose.yaml`. **Variables:** `infra/.env.example`.

The local stack runs the three stateful services the platform needs plus a mail sink, all on this
machine, all pinned, none of them making an outbound connection (OPS-01, SUP-04). Application
services (api, worker, web, public) run from source with pnpm once the workspace exists and are
not containers in development.

## Toolchain

| Tool | Version | How it is installed |
|---|---|---|
| Node | 22 (`.nvmrc`) | `fnm` from winget: `winget install Schniz.fnm`, then `fnm install 22`. The machine default stays `fnm default system`, so other projects keep their Node. |
| pnpm | pinned in root `package.json` (`packageManager`) | `corepack enable` under Node 22, then `corepack install -g pnpm@<version>`. The shim lives in the Node 22 directory, so Node 16 projects are untouched. |
| Docker | Docker Desktop 4.x with the Linux engine, Compose v2 | Needed for the stack below and for Testcontainers (ADR 0010). |
| Git | 2.4x or newer, `core.autocrlf` off | `.gitattributes` forces LF; do not override it. |

Shell integration for fnm, so that entering the repository selects Node 22:

- Git Bash: `~/.bashrc` contains `eval "$(fnm env --use-on-cd --shell bash)"`.
- PowerShell: the profile contains `fnm env --use-on-cd --shell power-shell | Out-String | Invoke-Expression`.
  PowerShell refuses to load a profile while the execution policy is Restricted. Run
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, in your own session.

`fnm` switches when you `cd` into a directory holding `.nvmrc`. It does not switch back when you leave.
A new shell opened outside the repository gets the system Node.

Check:

```
cd complaint-management && node --version   # v22.x
pnpm --version
cd .. && bash -lc 'node --version'           # system Node in a fresh shell
```

## Start the stack

```
cd infra
cp .env.example .env            # optional; defaults match the example
docker compose up -d
docker compose ps               # every service healthy
```

Stop with `docker compose down`. Add `-v` to also delete the data volumes, which recreates the
database and its roles on the next start.

## Services

| Service | Image | Host port (127.0.0.1 only) | Purpose | Licence |
|---|---|---|---|---|
| postgres | `postgres:16.16-alpine` | 5432 | System of record (ADR 0003). `wal_level=logical` so change capture can be tried later. | PostgreSQL Licence |
| valkey | `valkey/valkey:9.2.2-alpine` | 6379 | Queue store for BullMQ. Persistence off: everything in it is rebuilt from the outbox and timer tables (decision 34). | BSD-3-Clause |
| seaweedfs | `chrislusf/seaweedfs:4.59` | 8333 S3, 9333 master, 8888 filer | S3-compatible object store for attachments (decision 55). Single process in development. | Apache-2.0 |
| mailpit | `axllent/mailpit:v1.35.1` | 1025 SMTP, 8025 web | Catches every outbound mail. Open http://127.0.0.1:8025 to read it. | MIT |

### Connection strings for application configuration

| Setting | Development value |
|---|---|
| Database, `migration_role` | `postgres://migration_role:migration@127.0.0.1:5432/complaint` |
| Database, `app_role` | `postgres://app_role:app@127.0.0.1:5432/complaint` |
| Database, `operator_role` | `postgres://operator_role:operator@127.0.0.1:5432/complaint` |
| Database, `retention_role` | `postgres://retention_role:retention@127.0.0.1:5432/complaint` |
| Queue store | `redis://127.0.0.1:6379` (Valkey speaks the same protocol) |
| S3 endpoint | `http://127.0.0.1:8333`, path-style addressing, region `us-east-1` |
| S3 credentials | `devaccesskey` / `devsecretkey` from `infra/seaweedfs/s3.json` |
| SMTP | `smtp://127.0.0.1:1025`, any or no credentials |

Application connection strings use `app_role`, never `migration_role` (ADR 0004). Migrations
and the CI clean-apply job use `migration_role`. Only the operator process holds the
`operator_role` credential (decision 54). Tests that prove RLS and grants connect as each role
in turn (ADR 0010).

### Database roles

`infra/postgres/init/01-roles.sql` runs on the first start and creates the roles fixed by design
doc 02 (decisions 31, 48, 53): the login roles `migration_role` (owns schema `app`), `app_role`,
`operator_role` and `retention_role`, and the login-less definer roles `guard_role` and
`tenant_admin_fn_role`, which `migration_role` is a member of so that migrations can create the
functions they own. Core's migrations own the grants, the `FORCE ROW LEVEL SECURITY` settings,
the policies, triggers and functions; the init script only makes sure the roles exist and that
`public` is not writable by everyone. Changing the script has no effect on an existing volume;
run `docker compose down -v` to apply it.

### Object store

SeaweedFS runs master, volume server, filer and S3 gateway in one container. Buckets are created
by the application (one bucket per tenant is a design doc 02 question) or by hand:

```
aws --endpoint-url http://127.0.0.1:8333 s3 mb s3://tenant-dev
aws --endpoint-url http://127.0.0.1:8333 s3api put-bucket-versioning --bucket tenant-dev --versioning-configuration Status=Enabled
```

with `AWS_ACCESS_KEY_ID=devaccesskey` and `AWS_SECRET_ACCESS_KEY=devsecretkey`. Attachments are
encrypted per tenant by the application before upload (ADR 0004), so the store never sees
plaintext in any environment.

### Mail

The worker sends through SMTP to Mailpit; nothing leaves the machine. Inbound mail for the
intake channels (COM-01) is a polling adapter (IMAP, Exchange Web Services or Microsoft Graph);
Mailpit does not serve IMAP, so the Intake track adds a fixture IMAP server to this stack when
the mail adapter is built. See `docs/integration/README.md`.

## Verifying the stack

```
docker compose ps                                   # State "healthy" for all four
docker compose exec postgres psql -U postgres -d complaint -c "\du"   # six roles, four can log in
docker compose exec valkey valkey-cli ping          # PONG
curl -s http://127.0.0.1:9333/cluster/status         # SeaweedFS master JSON
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8025/readyz   # 200
```

## Testcontainers

Integration tests do not use this stack. They start their own PostgreSQL, Valkey and SeaweedFS
containers through Testcontainers (ADR 0010) with the same pinned images, so a developer can run
the stack for manual work and the test suite at the same time without port conflicts.

## What is not here

- No reverse proxy, metrics, log aggregation, backup tooling, key store or NTP. Those belong to the
  pilot and HA topologies in `README.md` and are not needed to develop against.
- No TLS between services. Development runs on loopback. Every deployed hop is TLS (decision 36).
- No identity provider. Local accounts (decision 22) are the development sign-in until an SSO
  adapter is tested against a fixture provider.
