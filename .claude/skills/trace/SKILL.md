---
name: trace
description: Update the requirements traceability register (docs/requirements/traceability.md) for one or more requirement IDs - phase, design doc, status, test ID, notes. Use after writing a design doc, implementing a requirement, or deferring one.
---

# Update the traceability register

Arguments: IDs followed by field changes, e.g. `/trace SLA-01 SLA-02 design=03-timer-engine status=designed`.

Register columns: `ID | Scope | Section | Label | Phase | Track | Design doc | Status | Test | Notes`.

Allowed `Track` values: `core`, `platform`, `ui`, `intake`, `workflow`, `timers`, `specialist`, `ai`, `supplier` (see `docs/WORK_TRACKS.md`). Only the owning track moves a row's status.

Allowed `Status` values, in order: `open`, `designed`, `in-progress`, `implemented`, `tested`, `accepted`, `deferred`. `deferred` requires a reason in Notes and the user's agreement.

Allowed `Phase` values: `0-foundation`, `1-baseline`, `2-intake`, `3-workflow-cases`, `4-specialist`, `5-ops-reporting`, `6-ai`, `supplier` (sections 18 to 19 obligations that are not software).

## Steps

1. Read the target rows with `grep -n "^| SLA-01 |" docs/requirements/traceability.md`.
2. Edit only the named columns. Never change ID, Scope, Section or Label; they come from the spec.
3. Do not move a status backwards without saying why in Notes.
4. After editing, print the changed rows and the status totals: `grep -c "| designed |"` etc.
5. If the register does not exist yet, generate it with `python -I scripts/build_register.py`, which reads the spec: one row per `| XXX-NN |` line in `docs/requirements/requirements.md`, Phase from the section-to-phase mapping in `docs/STATUS.md`, Track from the table in `docs/WORK_TRACKS.md`, Status `open`, other columns empty.
