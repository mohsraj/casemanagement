# 0005. Container deployment on customer-controlled hosts, cloud-free

- **Status:** Accepted 2026-12-26, revised 2026-12-27, amended 2026-12-28 for ADR 0012 (object store) and decision 55 (Valkey, SeaweedFS)
- **Date:** 2026-12-26
- **Drivers:** OPS-01, OPS-02, OPS-03, OPS-04, SUP-04, AIG-01, NFR-02, NFR-03. Decisions 2 and 36.

## Context

OPS-01 requires on-premises installation with every component, external connection and vendor dependency documented. SUP-04 forbids undisclosed remote disablement or continuing supplier access and requires the effect of lost connectivity to be stated. AIG-01 requires every core workflow to work with no gateway or credentials present. The platform needs a relational database, a queue, and object storage for attachments, and the Bank's IT department must be able to install, back up and restore all of it (OPS-04, NFR-03).

## Decision

Ship the platform as OCI container images (api, worker, web, public) alongside PostgreSQL 16, a Redis-compatible queue store (Valkey, decision 55) and an S3-compatible object store (ADR 0012; SeaweedFS in the reference stack) as containers, run on hosts the customer controls. Nothing calls out of the installation except adapters the customer configured.

- The reference deployment is a Docker Compose stack for the pilot. A high-availability layout (replicated API and worker, PostgreSQL with a standby, the object store replicated as ADR 0012 and `docs/ops/README.md` describe) is documented in the operations document (`docs/ops/`) for the NFR-02 availability target and can run on Compose or Kubernetes.
- An S3-compatible object store (ADR 0012) holds attachments and the disposition ledger, with per-tenant keys (ADR 0004), versioning and bucket replication for backup.
- A Redis-compatible store backs BullMQ for the worker. It holds no durable state (ADR 0003). In the HA layout it runs with a replica and Sentinel; timers and the outbox are reconstructed from PostgreSQL after any loss of it (SLA-06).
- The component inventory for OPS-01 goes beyond the seven containers: a reverse proxy for TLS termination and host routing, a metrics and alerting stack (Prometheus-compatible exporters, Alertmanager, Grafana), log aggregation (Loki, or the Bank's own SIEM over syslog), backup tooling (pgBackRest with WAL archiving for PostgreSQL, bucket replication for the object store), a key store for the attachment master key (the Bank's KMS or HSM where one exists, otherwise HashiCorp Vault, with a sealed file key as the documented fallback) and NTP from the Bank's time source. Each is a disclosed dependency with a documented replacement.
- No license server, no telemetry, no update check, no remote administration channel. The images run indefinitely without contacting us. Declared under SUP-04.
- Every external connection (identity provider, mail, SMS, bank exchange, AI gateway) is an adapter configured per tenant, listed in the OPS-01 dependency inventory, and documented with its owner and interface test (OPS-03). Default is none.
- TLS on every hop: proxy to application, and application and worker to PostgreSQL, the queue store and the object store. Database and object storage volumes are encrypted at rest by host volume encryption (LUKS, BitLocker or the hypervisor's equivalent); attachments are additionally encrypted per tenant (OPS-02, ADR 0004). Ciphers and certificate handling are specified in the operations document.

## Alternatives considered

- **Managed cloud services (RDS, S3, SQS, a hosted identity provider).** Does not meet OPS-01, which requires on-premises installation, and moves Bank data off its premises against OPS-02. Even a hybrid, with attachments in cloud storage, has that problem.
- **Virtual machines with system packages, no containers.** Familiar to some IT teams, but version drift between environments, harder reproducible restore, and no clean way to ship an upgrade. Lost on OPS-04 reproducibility.
- **Local filesystem for attachments instead of an object store.** One fewer service, but no object versioning, no replication, no per-object encryption hooks, and backup becomes a filesystem copy that must be made consistent with the database by hand. Lost on OPS-04 and OPS-02.
- **Kubernetes as the only supported target.** Too heavy for a pilot and for smaller institutions. Kept as an option, not a requirement.

## Consequences

- The Bank can run the platform with the tools it already has. The section 17 acceptance check (disconnect declared external services, verify degraded behavior) is testable because the declared list is complete by construction.
- Three stateful services (PostgreSQL, the queue store, the object store) are ours to document for sizing, HA and backup. The queue store is rebuildable, so two need backup.
- Licensing to disclose under SUP-04, per component in the inventory: the object store in the reference stack is SeaweedFS (Apache-2.0), chosen after MinIO community edition was found archived (decision 55, ADR 0012); any S3-compatible store that passes the ADR 0012 conformance suite may replace it. Redis is source-available from 7.4 and AGPLv3 from 8.0; Valkey (BSD) is the drop-in replacement BullMQ supports, and the Platform track chooses the image before the Compose stack exists. The bundled Arabic fonts (ADR 0006) and every other component are listed with their licenses.
- Follow-up: Platform track builds the Compose stack and CI; the operations document (`docs/ops/`) writes topology, sizing, backup and the restore runbook.
