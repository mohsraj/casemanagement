# NN. Topic

- **Status:** Draft | Reviewed | Approved
- **Date:** YYYY-MM-DD
- **ADRs relied on:** 0001, 0002
- **Spec sections:** NN, NN

## Purpose

What this component does and what it deliberately does not do. Three to six sentences.

## Requirements covered

| ID | Scope | How this design meets it |
|---|---|---|
| XXX-NN | B | One line. |

## Concepts and vocabulary

Terms used below, defined once. Match the spec's words (intake, case, exhibit, engagement, clock).

## Design

The mechanism. Diagrams as Mermaid where they help. Describe the happy path first, then edge cases.

## Data model

Tables or entities, key columns, identifiers, versioning columns, tenant column. Note what is append-only.

## Tenant isolation

How every table, queue, credential, file path, cache key and log line in this component is scoped to a tenant. State the platform default being inherited and any deviation.

## Access control

Which policy decisions this component asks for, where they are enforced (query predicate, field mask, action check), and how denials are logged. Confirm deny-by-default and that links convey no rights.

## Failure modes

Partial failure, duplicate or replayed requests, concurrent updates, outage mid-operation, restore from backup. What the user sees in each case.

## Configuration and versioning

What administrators configure, how it is published, and how running instances pin to a version.

## Tests

| Test | Spec check | What it asserts |
|---|---|---|
| XXX-NN.acceptance | Section NN acceptance check | ... |

## Open questions

| Question | Owner (section 21 role) | Needed by |
|---|---|---|
| ... | Service owners | before phase N |

## Decisions log

- YYYY-MM-DD: what changed in this document and why.
