# 0012. Object store for attachments and the disposition ledger

- **Status:** Proposed (the user has not yet chosen between the two candidates; Platform runs SeaweedFS in the Compose stack meanwhile, decision 55)
- **Date:** 2026-12-28
- **Drivers:** OPS-01 (on-premises, every component documented), OPS-02 (encryption at rest, data control), OPS-05 (export), OPS-07 and ADR 0003 (write-once disposition ledger), SUP-04 (licensing disclosed, no remote control), AIG-04 (per-tenant isolation of stored objects), ADR 0005, decisions 36 and 42.

## Context

ADR 0005 and decision 42 named MinIO as the S3-compatible object store for attachments and for the disposition ledger. MinIO's community edition went into maintenance mode on 2025-12-03, its repository was archived on GitHub on 2026-02-13 and, after a brief unarchiving, again on 2026-04-25; the community edition is now source-only, and the last binary release was 2025-10-15 (verified by the Platform track). A component that receives no security fixes cannot be put in front of a bank's IT and security review (OPS-01, NFR-06), and the vendor's replacement, AIStor Free, is a separately licensed product whose terms the project has not reviewed (SUP-04).

What the platform needs from the store is small and fixed by the design documents:

- the S3 API subset put, get, delete, head, list-by-prefix, multipart upload, and bucket-level object lock with per-object retention in compliance mode (design doc 02: the ledger bucket is write-once; the attachments bucket is not);
- no server-side encryption: every object is encrypted by the application with a per-object content key under the tenant key hierarchy (design doc 02), so the store holds ciphertext and the store's own encryption features are not relied on;
- single-node operation in development and test, and a documented path to replicated operation for production (NFR-03);
- an OSI licence with no telemetry, no licence server and no remote disablement (SUP-04, OPS-01);
- a container image that Testcontainers can start (ADR 0010).

## Decision

The platform talks to the object store only through the S3 API subset above, behind one adapter in `packages/core` with a `Testcontainers` test that runs the same suite against each supported image, so the store is a replaceable component rather than a dependency. The candidate order is:

1. **SeaweedFS** (Apache-2.0), pinned at 4.59 by the Platform track in the Compose stack. It has an S3 gateway and documents object lock, retention modes and legal hold, implemented in the filer; enabling object lock on a bucket turns on versioning. Single process in development; master, volume and filer servers can be split and replicated in production.
2. **RustFS** (Apache-2.0) as the fallback. Version 1.0 reached general availability on 2026-09-16 and lists object lock and WORM among its features; its distributed mode was still described as under test at that date.

The choice between them is decision 55 and belongs to the user, after the Platform track has run the conformance test on both. Until then nothing in the codebase names a store product outside the adapter and the Compose file.

Consequences for the code and schema:

- `storage_key` layout, bucket names and the ledger key format are as design doc 02 states and are independent of the store.
- The adapter exposes `putObject`, `getObject`, `deleteObject`, `headObject`, `listPrefix` and `putLedgerEntry`, the last of which sets compliance-mode retention equal to the record type's retention period plus the hold margin; a store on which the retention header is accepted but not enforced fails the conformance test `OPS-07.ledger-object-lock-enforced` (an attempt to delete or overwrite a ledger object before its retention expires must fail as the store's administrator too).
- The conformance suite is the gate for adding a third store; the OPS-01 component inventory lists whichever image is deployed, with its licence (SUP-04).

## Alternatives considered

- **Stay on MinIO community edition.** Archived, source-only, no further security fixes; fails OPS-01 and NFR-06 for a regulated deployment. Lost.
- **MinIO AIStor Free.** A free licence of the commercial product; terms not reviewed, licence conditions may change, and the project has not confirmed the absence of telemetry or licence checks (SUP-04). Not excluded for a customer who already licenses AIStor, but not the default.
- **Garage.** AGPL-3.0, designed for geo-distributed small clusters; no object lock, versioning or legal hold (Platform's facts table in `docs/ops/object-store-verification.md`), and AGPL needs a legal review under SUP-06 before a bank deployment. Not pursued now.
- **Ceph RADOS Gateway.** Mature, object lock supported, but a Ceph cluster is far heavier than this platform's storage needs and its own operations burden (OPS-01 inventory, backup, sizing). Reserved for a customer who already runs Ceph.
- **Attachments as PostgreSQL large objects or `bytea`.** One backup set, one transaction, no second component. Lost on size: attachment volume would dominate the database backup and restore time (OPS-04), and the write-once ledger would then live in the same failure domain as the rows it protects, which defeats ADR 0003's purpose.
- **Cloud object storage.** Forbidden by OPS-01 and ADR 0005 for the Bank; a customer who hosts in a private cloud can still point the adapter at an S3 endpoint.

## Consequences

- One adapter, one conformance suite, two supported images; switching stores is a configuration and migration-of-objects exercise, not a code change.
- Object lock in compliance mode, legal hold and versioning were proven on SeaweedFS 4.59 in single-node mode by the Platform track on 2026-12-27 (`docs/ops/object-store-verification.md`: 54 scripted steps, none failed, lock state surviving a restart). The same scripts must be re-run against the HA layout with a shared filer store before production sign-off, and against RustFS before it is offered. Lock protects versions, not keys, so the ledger writes one key per disposition, sets a bucket default rule so no version arrives unlocked, and reads through `ListObjectVersions`. The user owns the choice.
- Follow-up: Platform updates `docs/ops/` and the OPS-01 inventory with the chosen image and licence; Core writes the adapter and the conformance suite in the code phase; decision 55 is recorded when the user decides.

## Sources

- Platform proof and facts table: `docs/ops/object-store-verification.md`, scripts and logs in `infra/verification/object-lock/`

- SeaweedFS object lock and WORM overview: https://deepwiki.com/seaweedfs/seaweedfs/7.1-object-locking-and-worm
- RustFS 1.0 general availability: https://linuxiac.com/rustfs-1-0-s3-compatible-object-storage-reaches-ga/
- MinIO community edition archived: https://linuxiac.com/minio-ends-active-development/ and https://dev.to/rosgluk/minio-ce-in-2026-retired-upstream-source-only-and-what-to-use-1k02
