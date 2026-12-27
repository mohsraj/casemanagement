---
name: req
description: Look up requirements from the spec by ID (INT-04), prefix (SLA), or section number (10). Prints the requirement rows, the section's acceptance check, and the register status. Use whenever a task mentions a requirement ID or a module.
---

# Look up requirements

Arguments: one or more of a requirement ID (`INT-04`), a prefix (`SLA`, `POL`), or a two-digit section number (`06`, `10`).

Source: `docs/requirements/requirements.md` (generated, read-only). Register: `docs/requirements/traceability.md`.

## Steps

1. For each argument, grep the generated spec:
   - ID: `grep -n "^| INT-04 |" docs/requirements/requirements.md`
   - Prefix: `grep -n "^| SLA-" docs/requirements/requirements.md`
   - Section: print everything from the `## NN` heading to the next `## ` heading with `sed -n '/^## 10/,/^## 11/p'`.
2. Always include the section's **Acceptance check** paragraph and any **Example** or fixture table in that section. The acceptance check is the test the feature must pass.
3. If `docs/requirements/traceability.md` exists, grep the same IDs there and show phase, design doc, status and test ID.
4. Present the result as: ID, scope letter, label, full requirement text, then the acceptance check, then the register line. Do not paraphrase the requirement text; quote it.
5. If an ID is not found, say so and list the nearest prefix matches. Never invent requirement text.
