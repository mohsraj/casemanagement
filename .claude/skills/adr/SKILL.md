---
name: adr
description: Create or supersede an architecture decision record in docs/adr using the project template and numbering. Use when a technical decision is made or reopened (stack, data model, tenancy, deployment, library choice).
---

# Write an ADR

Argument: a short title, e.g. `/adr Row-level security for tenant isolation`.

## Steps

1. Determine the next number: list `docs/adr/*.md`, take the highest `NNNN` prefix, add one. Start at `0001`.
2. Copy `docs/templates/adr.md` to `docs/adr/NNNN-kebab-title.md`.
3. Fill every section. Keep it under one page. State the decision in one sentence. List real alternatives and why they lost. Cite the requirement IDs that drove the decision (run `/req` if unsure).
4. Status is `Proposed` unless the user has explicitly agreed in this conversation, then `Accepted` with today's date.
5. If this supersedes an earlier ADR, set that ADR's status to `Superseded by NNNN` and link both ways.
6. Add a line to `docs/adr/README.md` (create it if missing): `- [NNNN Title](NNNN-kebab-title.md) — one-line decision`.
7. If the decision changes a rule in `CLAUDE.md` under "Decisions already made", update that bullet to match.
