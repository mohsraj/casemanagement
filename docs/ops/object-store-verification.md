# Object store verification: S3 object lock, legal hold and versioning

- **Track:** Platform. **Date:** 2026-12-27. **For:** ADR 0012 (object store choice, Core, Proposed), ADR 0003 (disposition ledger on a write-once bucket), design doc 02 (per-tenant bucket and file disposal through the outbox).
- **Covers:** OPS-02, OPS-04, OPS-07, SUP-04. Decision 55 put SeaweedFS in the stack pending this proof.
- **Scripts and raw logs:** `infra/verification/object-lock/` (scripts) and `infra/verification/object-lock/results-2026-12-27/` (logs, unedited).

## 1. What was tested and why

The disposition ledger (ADR 0003) is a write-once record of every disposal, kept outside the
database backup and replayed after a restore (OPS-04, OPS-07). It relies on the object store
refusing deletion and modification of a ledger object until a retention date passes, and on a
legal hold that blocks deletion regardless of date. These are the S3 object lock operations
(`PutObjectLockConfiguration`, `PutObjectRetention`, `PutObjectLegalHold` and their `Get`
counterparts). Whether the store in our stack honours them was unproven. This document records
the proof.

## 2. Environment

| Item | Value |
|---|---|
| Store under test | SeaweedFS `chrislusf/seaweedfs:4.59` (version string `30GB 4.59`, FIPS mode on by default in the image) |
| Mode | Single process: `weed server -s3 -filer=true` with the embedded LevelDB filer store, as in `infra/compose.yaml` |
| Client | `@aws-sdk/client-s3` 3.1197.0 on Node 22.24.0, path-style addressing, region `us-east-1`, identity `dev-admin` with actions Admin, Read, List, Tagging, Write |
| Endpoint | `http://127.0.0.1:8333` from `infra/compose.yaml` |
| Host | Windows 10, Docker Desktop 29.9.2 Linux engine |

## 3. Commands

From a scratch directory outside the repository, with the stack running:

```
npm install @aws-sdk/client-s3@latest
node lock-test.mjs main 75          # 42 steps: lock configuration, retention, legal hold, governance, default rule, bucket without lock, expiry
node lock-test.mjs pre-restart      # creates a locked object and a held object, saves bucket and version ids
docker compose -f infra/compose.yaml restart seaweedfs
node lock-test.mjs post-restart     # 5 steps: lock state and refusals survive the restart
node bucket-checks.mjs              # DeleteBucket and versioning suspension on the locked bucket
```

The scripts are copied unchanged into `infra/verification/object-lock/` so the run can be
repeated against any S3-compatible store by changing the endpoint and credentials at the top.

## 4. Results

Run 2 is the result of record. Run 1 (`run1-naive-expectations.log`) had two expectations that
contradict S3 semantics, explained in section 5; everything else in it agrees with run 2.

### 4.1 Lock configuration and versioning

| Step | Result | Detail |
|---|---|---|
| `CreateBucket` with `ObjectLockEnabledForBucket` | OK | |
| `GetBucketVersioning` on that bucket | OK | `Status=Enabled` without any `PutBucketVersioning` call |
| `GetObjectLockConfiguration` | OK | `ObjectLockEnabled=Enabled`, `Rule=null` |
| `PutObjectLockConfiguration` default rule COMPLIANCE 1 day (second bucket) | OK | |
| `GetObjectLockConfiguration` after that | OK | `{"Mode":"COMPLIANCE","Days":1}` returned as set |
| `PutObject` without lock headers into the bucket with a default rule | OK | `GetObjectRetention` shows `COMPLIANCE`, 24.0 h; delete of that version refused (403 AccessDenied) |
| `PutObjectLockConfiguration` on an existing bucket created without lock | REFUSED | 409 `InvalidBucketState` (matches AWS: lock is chosen at creation) |
| `PutBucketVersioning Suspended` on a locked bucket | REFUSED | 409 `InvalidBucketState`; `GetBucketVersioning` still `Enabled` |
| `DeleteBucket` holding a locked version | REFUSED | 409 `BucketNotEmpty` |

### 4.2 Compliance retention

| Step | Result | Detail |
|---|---|---|
| `PutObject` v1 with `ObjectLockMode=COMPLIANCE`, retain 75 s | OK | version id returned |
| `GetObjectRetention` v1 | OK | `Mode=COMPLIANCE`, `RetainUntilDate` equals the date set (second precision) |
| `HeadObject` v1 (run 1) | OK | `x-amz-object-lock-mode` and `x-amz-object-lock-retain-until-date` present |
| `DeleteObject` v1 by version id | REFUSED | 403 `AccessDenied` |
| `DeleteObjects` batch containing v1 | REFUSED | per-object error `AccessDenied` inside a 200 response (AWS shape) |
| `PutObjectRetention` shortening v1 | REFUSED | 403 `AccessDenied` |
| `PutObjectRetention` COMPLIANCE to GOVERNANCE on v1 | REFUSED | 403 `AccessDenied` |
| `PutObjectRetention` extending v1 by 10 s | OK | `GetObjectRetention` shows the new date |
| `PutObject` overwrite of the same key | OK, creates v2 | v1 still readable by version id with its original body; v2 carries no retention because the first bucket has no default rule |
| `DeleteObject` v2 (unlocked version) | OK | |
| `DeleteObject` without version id | OK, places a delete marker | v1 still readable by version id behind the marker; deleting the marker restores the key; `GetObject` without version id returns v1 again |
| Wait for retention to pass, then `DeleteObject` v1 | OK | `ListObjectVersions` empty afterwards |

### 4.3 Legal hold

| Step | Result | Detail |
|---|---|---|
| `PutObjectLegalHold ON` on a version with no retention | OK | `GetObjectLegalHold` returns `Status=ON` |
| `DeleteObject` of the held version | REFUSED | 403 `AccessDenied` |
| Legal hold on a version whose retention expired (run 1) | REFUSED delete | hold alone is enough |
| `PutObjectLegalHold OFF`, then `DeleteObject` | OK | |

### 4.4 Governance mode

| Step | Result | Detail |
|---|---|---|
| `PutObject` with `GOVERNANCE` retention | OK | |
| `DeleteObject` without bypass | REFUSED | 403 `AccessDenied` |
| `DeleteObject` with `x-amz-bypass-governance-retention: true` as the Admin identity | OK | matches AWS when the caller holds `s3:BypassGovernanceRetention`. The ledger must use COMPLIANCE, where no bypass exists (section 4.2) |

### 4.5 Bucket without object lock

| Step | Result | Detail |
|---|---|---|
| `PutObject` with retention headers | REFUSED | 400 `InvalidRequest` |
| `PutObjectRetention` on a plain object | REFUSED | 400 `InvalidRequest` |

### 4.6 Persistence across a process restart

| Step | Result | Detail |
|---|---|---|
| `GetObjectLockConfiguration` after `docker compose restart seaweedfs` | OK | `Enabled` |
| `GetObjectRetention` after restart | OK | `COMPLIANCE`, same date |
| `DeleteObject` of the locked version after restart | REFUSED | 403 `AccessDenied` |
| `GetObjectLegalHold` after restart | OK | `ON` |
| `DeleteObject` of the held version after restart | REFUSED | 403 `AccessDenied` |

Totals: run 2 main 42 steps, 0 failed; pre-restart 3, 0 failed; post-restart 5, 0 failed;
bucket checks 4, 0 failed.

## 5. Findings

1. **SeaweedFS 4.59 honours S3 object lock, compliance retention, legal hold and versioning
   through the S3 API in single-node mode, and the state survives a process restart.** Every
   refusal and every allowed operation matched AWS S3 behaviour in the cases tested.
2. **Two behaviours look like failures but are S3 semantics.** A `DeleteObject` without a
   version id on a locked key succeeds and places a delete marker; a `PutObject` on the same key
   succeeds and creates a new version. Object lock protects versions, not keys. The locked version
   stayed intact and retrievable in both cases. Run 1 expected refusals here and recorded two
   "FAIL" lines for that reason. For the ledger this means: write each disposition as its own key
   (never overwrite), set a bucket default rule so no version can arrive unlocked, and read with
   `ListObjectVersions` rather than trusting the current pointer.
3. **Governance mode is bypassable by an identity with bypass rights, as in AWS.** The ledger
   bucket must use COMPLIANCE, and the application identity used for ordinary attachments must
   not be the identity that creates the ledger bucket or holds Admin.
4. **Not tested here:** behaviour with a shared filer store (PostgreSQL or other) in HA, lock
   enforcement when the filer store is modified directly, replication of lock metadata between
   clusters, and the FIPS mode default. These belong to the production topology test in the
   operations document, not to the development stack.
5. **No work-around was applied.** The stack configuration is the one in `infra/compose.yaml`.

## 6. Facts for ADR 0012: candidate S3-compatible stores

Verified 2026-12-27 against the projects' own documentation or repositories, not blogs. "Not
found" means the primary source did not state it, not that the feature is absent.

| Fact | SeaweedFS | Garage | RustFS | Ceph RGW |
|---|---|---|---|---|
| Licence (SPDX) | Apache-2.0 (repository) | AGPL-3.0 ("entirely free software released under the terms of the AGPLv3", README) | Apache-2.0 (repository and README) | LGPL-2.1 or LGPL-3.0 for most of Ceph, with GPL-2.0 parts (README, repository licence list) |
| S3 object lock | Yes: `PutObjectLockConfiguration`, `PutObjectRetention`, `PutObjectLegalHold` and the `Get` calls listed "Yes" in the Amazon S3 API wiki page; wiki page "S3 Object Lock and Retention" documents governance, compliance and legal hold. **Proven here** (sections 4.1 to 4.6) | No: all six lock and legal hold operations marked "Missing" on the S3 compatibility page | README feature table: "Object Lock (WORM): Available"; compatibility matrix lists object lock as "Supported". Legal hold not found in README, matrix or docs site. Not proven here | Yes: PUT and GET bucket object lock in bucket operations; Put and Get Object Retention and Legal Hold in object operations. Not proven here |
| Legal hold | Yes, documented and proven | No | Not found | Yes, documented |
| Versioning | Yes, documented and proven (`ListObjectVersions`, delete markers) | No: "Garage does not (yet) support object versioning" | README: "Versioning: Available" | Yes: "Bucket Object Versions: Supported" |
| Replication and HA model | Volume replication per collection (`-defaultReplication`, for example `001` or `010`), masters in a Raft group, several filers and S3 gateways. **Filers in HA need a shared filer store** instead of the embedded LevelDB: the filer-stores wiki page lists PostgreSQL, MySQL, Cassandra, Redis, etcd, TiKV, YDB, MongoDB and others; etcd is annotated "No SPOF. High Availability". Cross-cluster asynchronous replication, active-active or active-passive, through `weed filer.sync` | Metadata and data replicated across nodes with a quorum (recommended three replicas); no Raft or other consensus algorithm, no leader. Bucket replication API marked "Missing" | README: "Distributed Mode: Available", "Bucket Replication: Available"; erasure coding across nodes | RADOS replication or erasure coding under the gateway; multiple RGW instances behind a load balancer; multisite for cross-site replication ("Bucket Replication: Partial, permitted only across zones") |
| Single binary or multi-service | One binary `weed`; one process in development, separate master, volume, filer and S3 processes in production | One binary, one process per node | One binary; single-node or distributed | Multi-service: monitors, managers, OSDs, RGW; needs a Ceph cluster |
| Release cadence and last release | Roughly weekly 4.x releases (4.49 on 23 Oct to 4.56 on 30 Nov 2026 per the releases list); latest 4.59 on 2026-12-21 | Not verified this session: the Forgejo release page is behind bot protection and GitHub mirrors carry no releases | Latest 1.1.0 on 2026-12-18; 1.0.5 to 1.0.7 between 10 and 26 Nov 2026 | Umbrella 21.2.2 on 2026-12-21 (stable series started 2026-10-28); Tentacle 20.2.6 and Squid 19.2.8 also updated 2026-12-21 |
| Testcontainers (Node) | No module. `GenericContainer("chrislusf/seaweedfs:4.59").withCommand([...]).withExposedPorts(8333)` with the compose command works; proven indirectly here by the compose run | Go module only; Node via `GenericContainer` | No module; Node via `GenericContainer` | Java module only; a full Ceph cluster is impractical in a test container |
| Maturity signals | Project since 2015, large contributor base, FIPS mode in the image; object lock is a recent addition and our proof is the first in this project | Mature for its scope; the scope excludes what the ledger needs | 1.x line since late 2026; several features marked "Preview"; docs site has no object lock page | Mature; heaviest to operate; LGPL and GPL components to disclose |
| Operational cost for the pilot | Low: one container; the filer store becomes PostgreSQL in HA, which the stack already runs | Lowest, but disqualified by features | Low, like MinIO; young | High: a Ceph cluster is out of proportion for a pilot |

### Recommendation

SeaweedFS is the only candidate that is both Apache-2.0 and proven in our stack to honour
compliance retention, legal hold and versioning through the S3 API, with the state surviving a
restart. Garage is ruled out by the ledger requirement itself: no versioning, no lock, no legal
hold, and AGPL. RustFS claims object lock and versioning but documents no legal hold and has a
short release history; it is the right fallback to re-test in six months rather than the choice
today. Ceph RGW meets every feature but costs a cluster the pilot does not need; it stays the
answer for a customer who already runs Ceph, since the application only speaks S3. The open item
for ADR 0012 is operational, not functional: in the HA layout SeaweedFS filers need a shared
metadata store, and the recommendation is a dedicated PostgreSQL database on the same HA
PostgreSQL the platform already backs up with pgBackRest, so lock metadata is covered by the
same backup and restore exercise as the records it protects (OPS-04). That configuration, and
lock enforcement under it, should be re-run with these scripts before the production topology is
signed off.
