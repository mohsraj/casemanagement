# 0010. Test stack: Vitest, Testcontainers, Playwright

- **Status:** Accepted 2026-12-27, amended 2026-12-28 for ADR 0012 (object store)
- **Date:** 2026-12-27
- **Drivers:** section 10 acceptance check (fixtures through API and UI), RUN-01, RUN-02, SLA-06, WFL-06, NFR-04, NFR-06, decision 19 (migrations applied to a fresh database in CI). Decision 29.

## Context

The acceptance checks that matter most cannot be proved with mocks. Section 10 requires every fixture T1 to T7 to be repeated through direct API calls and through the user interface. RUN-01 requires that concurrent approvals never produce two decisions, which is a database locking question. SLA-06 requires deadlines to be reconstructed after a restore and notifications to be deduplicated under job replay. Row-level security (ADR 0004) and append-only grants (ADR 0003) are PostgreSQL behavior. NFR-04 requires both text directions and both languages to be tested. NFR-06 requires functional, security, role-boundary, performance, recovery and integration tests with zero unresolved critical defects.

## Decision

Vitest for unit and integration tests, Testcontainers to run real PostgreSQL, Valkey and the S3-compatible object store (SeaweedFS, decision 55, ADR 0012) in integration tests, Playwright for UI acceptance.

- Every test name carries the requirement IDs it proves, so the register can point at tests by name.
- The T1 to T7 fixtures are one seed package and one expected-decision table, run twice: through the generated API client (ADR 0007) and through Playwright. The retained evidence (policy version, memberships, evaluation time, decision explanation, redacted evidence) is asserted, not only the decision.
- Integration tests run against PostgreSQL with migrations applied from scratch by the migration role and queries issued as the application role (ADR 0004), so RLS, grants and triggers are exercised as in production. SQLite or mocks are not used for anything that touches the database.
- Timer tests use an injected clock. The section 06 worked example is a unit test with exact timestamps, and the restart-during-pause case restores from a snapshot and re-runs.
- Workflow version pinning (WFL-06) is an integration test: a case started on version 1 stays on it while a new case runs version 2, and migration is blocked when a state has no mapping (section 11 acceptance check).
- Playwright runs the acceptance flows in Arabic and English, in both directions, on desktop and mobile viewports.
- CI applies every migration to a fresh database and fails on schema drift (decision 19), then runs the suite with Docker-backed Testcontainers.

## Alternatives considered

- **Jest.** Proven, but slower on TypeScript and ESM, and the web applications already use Vite. Vitest shares that configuration and runs the same tests in Node and browser mode. Lost on toolchain unity.
- **Mocked repositories instead of containers.** Fast, but RLS, transaction isolation, lock behavior for RUN-01, outbox replay for RUN-02 and object storage semantics cannot be mocked faithfully. The tests would pass while the database leaked. Lost on correctness.
- **SQLite in memory for database tests.** No row-level security, different SQL dialect, no partitioning. Lost on ADR 0003 and ADR 0004.
- **Cypress.** Mature, but weaker multi-tab and multi-user flows (needed for the "two approvals at once" and "removed during an active session" checks), slower parallel runs, and thinner locale and direction control. Lost on the section 08 acceptance check and RUN-01.

## Consequences

- Access, transaction and timer behavior is proved against the real engines, so the register can mark a requirement tested with confidence.
- Developers and CI need Docker. GitHub Actions runners provide it (decision 10). The integration suite is slower than a mocked one; it runs on every pull request but is split from unit tests.
- Follow-up: fixture seed package for T1 to T7 in `packages/core`, the test naming convention and the CI pipeline in the Platform track, and the performance and recovery tests (NFR-01 to NFR-03, OPS-04) planned in the operations document (`docs/ops/`), since they need a production-like environment, not CI.
