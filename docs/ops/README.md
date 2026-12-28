# Deployment and operations

- **Track:** Platform. **Design document 10** (DOCUMENTATION_PLAN.md) grows from this file.
- **Covers:** OPS-01 to OPS-07, NFR-01 to NFR-06, SUP-04. Grounded in ADR 0005 and decisions 31, 33, 34, 36, 55.
- **Companion files:** `local-development.md` (developer stack), `object-store-verification.md` (object lock proof and ADR 0011 facts), later `backup-restore.md`, `exit-export.md`, `sizing.md`.

This file holds the topology sketch and the format of the OPS-01 dependency list. Sizing,
backup and restore runbooks, the exit procedure and the NFR test approach are added as their
requirements are reached (STATUS.md phase 5).

## Topology

Four application images (api, worker, web, public) and three stateful services (PostgreSQL,
queue store, object store) run as containers on hosts the customer controls (ADR 0005). Nothing
calls out of the installation except adapters the customer configured (`docs/integration/README.md`).

### Pilot: one host, Docker Compose

```mermaid
flowchart LR
  subgraph host["Customer host (Compose)"]
    proxy["Reverse proxy<br/>TLS termination, host routing"]
    web["web (staff)"]
    public["public (external and anonymous intake)"]
    api["api"]
    worker["worker<br/>timers, outbox, mail polling"]
    pg[("PostgreSQL 16")]
    vk[("Valkey")]
    s3[("SeaweedFS (S3)")]
    obs["metrics, alerting, logs"]
    bk["backup: pgBackRest, bucket replication"]
  end
  staff["Staff browsers"] -->|https| proxy
  ext["External and anonymous users"] -->|https| proxy
  proxy --> web
  proxy --> public
  proxy --> api
  web --> api
  public --> api
  api --> pg
  api --> vk
  api --> s3
  worker --> pg
  worker --> vk
  worker --> s3
  worker -.->|configured adapters only| ext2["Identity provider, mail server,<br/>SMS gateway, bank exchange, AI gateway"]
  api -.->|SSO| ext2
  pg --> bk
  s3 --> bk
  api --> obs
  worker --> obs
  kms["Key store"] -.-> api
  ntp["NTP"] -.-> host
```

- `public` and `web` are separate deployments behind separate host names (ADR 0008). The anonymous
  host has no analytics and no shared session.
- The worker is the only process that sends mail or SMS, always from an outbox row with a stable
  execution ID (RUN-02).
- The proxy is the only listener on the network. Every other port is on the container network.
- TLS on every hop inside the host too (decision 36): proxy to applications, applications to
  PostgreSQL, Valkey and SeaweedFS.

### High availability (NFR-02)

The same images, spread over at least three hosts, on Compose with an external orchestrator or on Kubernetes.

| Component | HA layout | Fails over how | State |
|---|---|---|---|
| Reverse proxy | Two instances behind the customer's load balancer or a floating address | Load balancer health check | None |
| api, web, public | Two or more replicas each | Proxy stops routing to a failed replica | None |
| worker | Two or more replicas; BullMQ gives each job to one worker | Lost jobs are re-queued after the lock expires; every job is idempotent through the execution ID (RUN-02) | None |
| PostgreSQL | Primary and synchronous standby, managed by Patroni or repmgr; pgBackRest WAL archiving | Promote the standby; applications reconnect through the proxy or a virtual address | Durable, backed up |
| Valkey | Primary, replica and three Sentinels | Sentinel promotes the replica; timers and outbox are rebuilt from PostgreSQL if everything is lost (SLA-06, decision 34) | Transient, not backed up |
| SeaweedFS | Three masters (Raft), volume servers with replication `001` or higher, two or more filers, two or more S3 gateways. Filers in HA need a shared filer store for the metadata instead of the embedded LevelDB: PostgreSQL (the project's own, in a separate database), MySQL, Cassandra, etcd, TiKV, Redis or another store from the SeaweedFS filer-store list. Object lock, legal hold and versioning metadata live in that store. | Master election; replicated volumes; any filer serves any request once the store is shared | Durable: volumes backed up by replication to a second cluster or bucket mirror; the filer store backed up with its own tooling (pgBackRest when it is PostgreSQL) |
| Metrics and alerting | Prometheus-compatible exporters on every service, Alertmanager, Grafana | Alerting itself is monitored by a dead man's switch | Metrics history, short retention |
| Log aggregation | Loki, or the customer's SIEM over syslog | Local buffer on each host | Logs, customer's retention |
| Backup tooling | pgBackRest repository on separate storage; object store replication target | Restore drills (OPS-04) | Backups |
| Key store | Customer's KMS or HSM; else HashiCorp Vault with auto-unseal; sealed file key as documented fallback | Vault HA with Raft. Lost connectivity: tenant key-encryption keys already unwrapped stay in process memory, so running services keep serving attachments; a restart, a tenant provisioning, a key rotation or a tenant disposal waits and is retried from the outbox; cases, workflow and mail continue (OPS-02, decision 42) | Attachment master keys |
| NTP | Customer's time source on every host | Alert on drift above 100 ms; SLA clocks depend on it (SLA-01) | None |

Failure points and mitigations are listed per component in the dependency list below. Single-host
pilots accept the host as a single point of failure and recover by restore (OPS-04).

### Network flows

| From | To | Port and protocol | Why |
|---|---|---|---|
| Staff browsers | proxy | 443 TLS | Staff application and API |
| External users | proxy | 443 TLS | Public and anonymous intake |
| proxy | web, public, api | TLS, container network | Routing |
| api, worker | PostgreSQL | 5432 TLS | Data |
| api, worker | Valkey | 6379 TLS | Queues |
| api, worker | SeaweedFS S3 | 8333 TLS | Attachments |
| api | identity provider | 443 TLS, SAML or OIDC | Staff sign-in, per tenant |
| worker | mail server | 993 IMAPS, or 443 EWS or Graph | Mailbox polling, per tenant |
| worker | SMTP relay | 587 STARTTLS or 465 TLS | Outbound mail, per tenant |
| worker | SMS gateway | per adapter | Notifications, per tenant |
| worker | bank exchange | per adapter | Case exchange, per tenant |
| worker | AI gateway | 443 TLS | Optional, per tenant, default off (AIG-01) |
| all hosts | NTP | 123 UDP | Time |
| all services | metrics, logs | container network | Observability |

Everything below the first proxy row is inside the customer's network. The adapter rows exist
only where the tenant configured the adapter.

## OPS-01 dependency list

OPS-01 asks for every component, external connection and vendor dependency. SUP-04 asks for
licences, recurring charges, and the effect of licence expiry or lost connectivity. One table
answers both. Every component ships with these columns; no row may be blank at handover.

| Column | Meaning |
|---|---|
| Component | Name as it appears in the topology |
| Role | What breaks without it, in one sentence |
| Version | Pinned image tag or package version |
| Licence | SPDX identifier, verified at the source named in Evidence |
| Source | Where the image or package comes from; mirrored into the customer's registry at install |
| Phones home | `no`, or what it contacts and how it is switched off |
| Lost connectivity | What the platform does when this component is unreachable (the section 17 degraded-mode check) |
| Failure point | Single points of failure in the pilot layout |
| Mitigation | HA layout, restore path, or documented replacement |
| Owner | Technical owner on the customer side after handover (OPS-03) |
| Evidence | Link or file used to verify the licence and version, with the date checked |

### Current rows

Verified 2026-12-27 (decision 55). Rows are added as components enter the stack. Owner is blank
until the customer's IT and security name one.

| Component | Role | Version | Licence | Source | Phones home | Lost connectivity | Failure point | Mitigation | Owner | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|
| PostgreSQL | System of record; nothing works without it | 16.16 | PostgreSQL | Docker Hub `postgres`, official image | no | Platform unavailable; no data loss up to the last committed transaction | Single instance in pilot | Standby and WAL archiving in HA; restore from pgBackRest | | postgresql.org/about/licence, 2026-12-27 |
| Valkey | Queue store for the worker | 9.2.2 | BSD-3-Clause | Docker Hub `valkey/valkey` | no | Jobs pause; API keeps working; timers and outbox resume from PostgreSQL when it returns (SLA-06) | Single instance in pilot | Sentinel in HA; never backed up, rebuilt (decision 34) | | github.com/valkey-io/valkey COPYING, 2026-12-27 |
| SeaweedFS | Attachment store | 4.59 | Apache-2.0 | Docker Hub `chrislusf/seaweedfs` | no | Attachments cannot be opened or uploaded; cases, workflow and mail continue | Single instance in pilot | Replicated volumes in HA; bucket mirror for backup; any S3 store replaces it (decision 55) | | github.com/seaweedfs/seaweedfs, 2026-12-27 |
| Node.js runtime | Runs api, worker and build | 22 LTS | MIT | nodejs.org, in our images | no | n/a, inside the image | | | | nodejs.org/en/about/previous-releases |
| NestJS, Drizzle, BullMQ, React and other npm dependencies | Application framework | per lockfile | MIT (each verified by the licence check in CI) | npm registry, vendored into the image at build | no | n/a, inside the image | | | | `pnpm licenses list` output archived per release |
| Arabic and Latin fonts | UI text, bundled, never fetched (ADR 0006) | per `packages/ui` | OFL-1.1 (Noto Sans Arabic, Noto Naskh Arabic, IBM Plex Sans Arabic) | Google Fonts repository | no | n/a | | | | fonts.google.com licence pages, 2026-12-27 |
| Mailpit | Development mail sink only; not shipped | 1.35.1 | MIT | Docker Hub `axllent/mailpit` | no | n/a | | | | github.com/axllent/mailpit LICENSE, 2026-12-27 |

Components still to be chosen, each getting a row when it is: reverse proxy, metrics and
alerting, log aggregation, backup tooling, key store, NTP client, Testcontainers images for CI.
The key store row's "Lost connectivity" entry is already fixed by the HA table above: unwrapped
tenant keys stay in memory, so serving continues; provisioning, rotation, disposal and restarts
wait. The object store's row depends on ADR 0011; the facts it needs are in
`object-store-verification.md`.
External connections (identity provider, mail server, SMS gateway, bank exchange, AI gateway) get
one row per adapter the tenant configures, with the same columns; the adapter catalogue in
`docs/integration/README.md` supplies the "Lost connectivity" text.

### Licence notes for SUP-04

- No component carries a licence server, subscription, seat count, telemetry, update check or
  remote administration channel. The images run indefinitely without contacting the supplier.
- MinIO, named in ADR 0005 and ADR 0010, is not used. Its community edition repository was
  archived on 2026-04-25 with the last release dated 2025-10-15 and no further security fixes.
  SeaweedFS replaces it; RustFS (Apache-2.0) is the recorded fallback. The application depends
  only on the S3 API, so the customer may substitute any S3-compatible store.
- Redis is not used. Redis 7.2 is the last BSD-3-Clause line; 7.4 is RSALv2 or SSPLv1; 8 and
  later add AGPLv3. Valkey is BSD-3-Clause and BullMQ supports it (redis 6.2 protocol level or newer).
- AGPL components: none in the shipped stack. If one is ever added it is listed here with the
  statement that it runs unmodified as a separate process.
- The supplier's own code licence to the customer is a contract matter (SUP-04, SUP-05) and is
  recorded in the supplier evidence register, not here.
