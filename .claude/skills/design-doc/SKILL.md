---
name: design-doc
description: Create a design document in docs/design from the project template, with requirement coverage, tenant isolation, access control, failure modes and tests mapped to the spec's acceptance checks. Use before implementing any module or engine.
---

# Write a design doc

Argument: a topic, e.g. `/design-doc access policy engine`.

## Steps

1. Determine the next number: list `docs/design/*.md`, take the highest `NN` prefix, add one. Start at `01`.
2. Run `/req` for every section or ID the design covers. Read the acceptance checks; they define the tests section.
3. Copy `docs/templates/design-doc.md` to `docs/design/NN-kebab-topic.md` and fill every section. Rules:
   - "Requirements covered" lists each ID with the scope letter and one line on how the design meets it. Do not list IDs the design does not address.
   - "Tenant isolation" and "Access control" are mandatory sections, even when the answer is "inherits the platform default", and must say what the default is.
   - "Failure modes" covers partial failure, replay, concurrent requests and restore from backup where relevant (RUN-01, RUN-02, SLA-06, OPS-04).
   - "Tests" maps each acceptance check and fixture (section 10 T1 to T7, section 12 steps 1 to 4, the SLA worked example) to a named test. Name tests after the requirement ID.
   - "Open questions" names an owner from section 21 (Sponsor, Intake lead, Oversight heads, Service owners, Legal and privacy, IT and security, Acceptance lead).
4. Check `docs/adr/` and cite the ADRs the design relies on. If the design needs a decision no ADR records, write one with `/adr` first.
5. Update `docs/requirements/traceability.md`: set the design-doc column for every covered ID. Use `/trace`.
6. Add the document to `docs/design/README.md` (create it if missing).
