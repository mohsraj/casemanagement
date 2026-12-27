# Track: Platform

- **Key:** `platform`  ·  **Branch:** `track/platform`  ·  **Opens:** now
- **Scope:** deployment topology, containers, local development environment, CI, backup and restore, retention, exit export, adapters for directory, SSO, mail and SMS, supplier evidence register.
- **Spec sections:** 17, 18, 19, 20. **IDs:** OPS-01 to OPS-07, NFR-01 to NFR-06, SUP-01 to SUP-06.
- **Design documents:** 09 integration catalogue, 10 deployment and operations. CI is GitHub Actions (decision 10).

## Owned paths

`infra/`, `docs/ops/`, `docs/integration/`, `packages/adapters-directory`, `packages/adapters-sso`, `packages/adapters-mail`, `packages/adapters-sms`, CI configuration.

## Provides

Adapter interfaces and reference implementations, Docker Compose for local development (Postgres 16, Valkey, SeaweedFS as the S3 store, Mailpit as the mail sink; decision 37), CI pipeline that runs every track's tests and the policy fixtures (`.github/workflows/ci.yml`), the OPS-01 dependency list (`docs/ops/README.md`) and the adapter catalogue (`docs/integration/README.md`).

## Consumes

Tenant context from Core for per-tenant adapter configuration.

## Tasks

See the track's section in `../TASKS.md`.

## Open questions

| Question | Owner | Needed by |
|---|---|---|
| SSO protocol per tenant: SAML, OIDC, or both, and against which identity providers | IT and security | before adapter design |
| Mail: IMAP, Exchange Web Services or Microsoft Graph for the pilot tenant | IT and security | before adapter design |
| Backup location and recovery objectives to propose (NFR-03) | IT and security | before design doc 10 |
