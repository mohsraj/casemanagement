# 0009. Markdown as the specification's source of truth

- **Status:** Accepted 2026-12-27
- **Date:** 2026-12-27
- **Drivers:** section 20 acceptance check (every evidence row names a supporting document or test ID), sections 19 and 21, the traceability register, co-ownership of the spec. Decision 14.

## Context

We received the specification as a Word document with 122 numbered requirements and an acceptance check per section. The project owner and the working sessions co-edit it (decision 14); the customer receives numbered versions and comments on them. Every test name, design doc and commit message cites a requirement ID, and the evidence register in section 20 maps rows to IDs, so an ID must never change meaning or disappear. We need to review each spec change the way we review code: as a diff, with the register and the design docs updated in the same change.

## Decision

`docs/requirements/requirements.md` is the specification. The Word document is archived unchanged in `docs/requirements/original/` and is never edited.

- IDs are permanent. A new requirement takes the next free number in its prefix. A removed requirement is marked `Withdrawn: <reason>` in its cell and never deleted.
- Every change is a pull request that adds a changelog line, then updates the affected register rows, then the affected design documents, in that order.
- `scripts/extract_requirements.py` imports a Word document to `imported.md`. If the customer sends a new Word version, we import it and diff against the live spec instead of replacing it.
- `/req` reads the Markdown. Nothing reads the Word file.

## Alternatives considered

- **Word as the source, re-extracted on each change.** Edits are invisible to review, numbering can shift when a row is deleted, and the register and design docs cannot change in the same reviewed unit. Lost on permanent IDs and diff review.
- **A requirements tool (Jira, DOORS, Polarion).** Stable IDs and traceability built in, but infrastructure to host, licenses to pay, customer accounts to manage, and no pull-request flow with the code. Lost on cost and on the single-review workflow.
- **A spreadsheet.** Stable rows, but the prose context, the fixture tables and the acceptance checks are lost or squeezed into cells. Lost on fidelity.

## Consequences

- Spec, register, design and code change in one reviewed pull request. The section 20 evidence register and the traceability register cite IDs that cannot drift.
- The customer may keep sending Word. Follow-up: a diff script from `imported.md` to the live spec that lists added, changed and removed rows by ID.
- A spec version number must be bumped on every change. Follow-up: agree with the customer who approves spec changes (section 21 owners) and record it in `docs/DECISIONS.md`.
