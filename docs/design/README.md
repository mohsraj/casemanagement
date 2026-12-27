# Design documents

One document per engine or module, using `../templates/design-doc.md`. Create with `/design-doc`. Each lists the requirement IDs it covers and the ADRs it relies on. A document is Reviewed once the `spec-reviewer` agent has run and its findings are applied, and Approved once the named section 21 reviewers have signed its decisions log.

- [01 Domain and record model](01-domain-model.md) — section 22 expanded: records, identifier series, owner rule, links that convey no rights, both trace-back scenarios.
- [02 Multi-tenancy and isolation](02-multi-tenancy.md) — tenant resolution per entry point, RLS policy template per role, per-table checklist, global exception list, key hierarchy, export and disposal.
- [03 Access policy engine](03-access-policy-engine.md) — condition tree, POL-02 decision order compiled to one predicate, operator-by-operator compilation, field controls, groups, delegation, protected records, simulation, evidence, T1 to T7 as named tests.
