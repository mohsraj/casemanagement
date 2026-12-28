# Requirements traceability register

- **Spec version:** see `requirements.md`  ·  **Rows:** 122  ·  **Generated:** 2026-12-26 by `scripts/build_register.py`
- Status values, in order: `open`, `designed`, `in-progress`, `implemented`, `tested`, `accepted`, `deferred` (reason required).
- Phases: `0-foundation`, `1-baseline`, `2-intake`, `3-workflow-cases`, `4-specialist`, `5-ops-reporting`, `6-ai`, `supplier`.
- Only the owning Track moves a row. Update with `/trace`. Definition of done is agreed per section when the section is reached and recorded in Notes.
- Annex A coverage (spec section 20) is tracked in the second table.

## Requirements

| ID | Scope | Section | Label | Phase | Track | Design doc | Status | Test | Notes |
|---|---|---|---|---|---|---|---|---|---|
| INT-01 | B | 01 | Internal portal | 1-baseline | intake | | open | | |
| INT-02 | P | 01 | Channel configuration | 2-intake | intake | 02 | open | | host binding to tenant in 02; channel model in 06 |
| INT-03 | P | 01 | External intake | 2-intake | intake | | open | | |
| INT-04 | P | 01 | Intake decisions | 2-intake | intake | 01 | open | | receipt series, owner, closure reason in 01; rest in 06 |
| INT-05 | P | 01 | Assisted and proactive work | 2-intake | intake | | open | | |
| INT-06 | X | 01 | Additional adapters | 6-ai | ai | | open | | |
| COM-01 | P | 02 | Shared mailboxes | 2-intake | intake | | open | | |
| COM-02 | P | 02 | Thread matching | 2-intake | intake | | open | | |
| COM-03 | P | 02 | Delivery integrity | 2-intake | intake | | open | | |
| COM-04 | P | 02 | Conversation history | 2-intake | intake | | open | | |
| COM-05 | P | 02 | Outgoing controls | 2-intake | intake | | open | | |
| COM-06 | P | 02 | Multiple matters | 2-intake | intake | | open | | |
| ANO-01 | P | 03 | Identity modes | 2-intake | intake | | open | | |
| ANO-02 | P | 03 | Anonymous mailbox | 2-intake | intake | | open | | |
| ANO-03 | P | 03 | Loss and abuse | 2-intake | intake | | open | | |
| ANO-04 | P | 03 | Privacy review | 2-intake | intake | | open | | |
| ANO-05 | P | 03 | Identity separation | 2-intake | intake | 01 | open | | identity record and per-matter disclosure in 01 |
| ANO-06 | P | 03 | Safe copies | 2-intake | intake | 01 | open | | generated labels in 01; rest in 06 |
| ORG-01 | B | 04 | Organization tree | 0-foundation | core | 01 | designed | | design doc Reviewed 2026-12-27 |
| ORG-02 | B | 04 | Taxonomy | 0-foundation | core | 01 | designed | | design doc Reviewed 2026-12-27 |
| ORG-03 | B | 04 | Local administration | 0-foundation | core | | open | | |
| ORG-04 | P | 04 | Forms and fields | 0-foundation | core | 01 (pinning only) | open | | design doc 01 covers only the form-version pinning and field retirement; typed fields, controlled lists, translations, conditional visibility and server validation are undesigned (forms design doc, with the UI track) |
| ORG-05 | P | 04 | Screening | 2-intake | intake | | open | | |
| ORG-06 | P | 04 | Safe consolidation | 2-intake | intake | | open | | |
| RTE-01 | B | 05 | Immediate routing | 1-baseline | intake | | open | | |
| RTE-02 | B | 05 | Assignment | 1-baseline | intake | | open | | |
| RTE-03 | B | 05 | Reassignment | 1-baseline | intake | | open | | |
| RTE-04 | P | 05 | Conflict screening | 3-workflow-cases | intake | | open | | |
| RTE-05 | P | 05 | Rule conflicts | 3-workflow-cases | intake | | open | | |
| RTE-06 | P | 05 | Referral acceptance | 3-workflow-cases | intake | 02 | open | | cross-tenant referral path in 02; lifecycle in 06 |
| RTE-07 | P | 05 | Work distribution | 3-workflow-cases | intake | | open | | |
| SLA-01 | B | 06 | Policy and start | 1-baseline | timers | | open | | |
| SLA-02 | B | 06 | Working calendar | 1-baseline | timers | | open | | |
| SLA-03 | B | 06 | Suspension | 1-baseline | timers | | open | | |
| SLA-04 | B | 06 | Warnings and breach | 1-baseline | timers | | open | | |
| SLA-05 | P | 06 | Multiple clocks | 3-workflow-cases | timers | | open | | |
| SLA-06 | P | 06 | Continuity | 3-workflow-cases | timers | | open | | |
| CAS-01 | B | 07 | Case lifecycle | 1-baseline | workflow | 01 | open | | lifecycle states and decision model in 01; workflow in 04 |
| CAS-02 | P | 07 | Case workspace | 3-workflow-cases | workflow | | open | | |
| CAS-03 | P | 07 | Independent links | 3-workflow-cases | workflow | 01 | open | | link model and hidden existence in 01 |
| CAS-04 | P | 07 | Bank response | 3-workflow-cases | workflow | 01, 02 | open | | institution request and extract in 01; isolation in 02; portal in 06 |
| CAS-05 | P | 07 | Disposition and remedy | 3-workflow-cases | workflow | 01 | open | | decision, notice, remedy records and closure gate in 01 |
| CAS-06 | P | 07 | Review and appeal | 3-workflow-cases | workflow | 01 | open | | superseding decisions in 01 |
| IAM-01 | B | 08 | Directorate boundary | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied |
| IAM-02 | P | 08 | Nested groups | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27 |
| IAM-03 | P | 08 | Inheritance | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27 |
| IAM-04 | P | 08 | Membership sources | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied |
| IAM-05 | P | 08 | Delegation | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied |
| IAM-06 | P | 08 | Separation of duties | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied |
| POL-01 | P | 09 | Visual conditions | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied; spike confirmed compilation 2026-12-28 |
| POL-02 | P | 09 | Decision order | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied |
| POL-03 | P | 09 | Protected records | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied |
| POL-04 | P | 09 | Granularity | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied |
| POL-05 | P | 09 | Consistent enforcement | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied; spike confirmed compilation 2026-12-28 |
| POL-06 | P | 09 | Simulation and exceptions | 0-foundation | core | 03 | designed | | design doc Reviewed 2026-12-27; second-session review findings applied |
| WFL-01 | P | 11 | Definitions | 3-workflow-cases | workflow | | open | | |
| WFL-02 | P | 11 | Selection | 3-workflow-cases | workflow | | open | | |
| WFL-03 | P | 11 | Transition checks | 3-workflow-cases | workflow | | open | | |
| WFL-04 | P | 11 | Human tasks | 3-workflow-cases | workflow | | open | | |
| WFL-05 | P | 11 | Rule reuse | 3-workflow-cases | workflow | 03 | open | | condition tree and executors in 03 |
| WFL-06 | P | 11 | Publication | 3-workflow-cases | workflow | 01 | open | | pinning only in 01; publication in 04 |
| RUN-01 | P | 12 | Atomic changes | 3-workflow-cases | workflow | | open | | |
| RUN-02 | P | 12 | External actions | 3-workflow-cases | workflow | | open | | |
| RUN-03 | P | 12 | History | 3-workflow-cases | workflow | | open | | |
| INV-01 | P | 13 | Authorization | 4-specialist | specialist | | open | | |
| INV-02 | P | 13 | Allegations | 4-specialist | specialist | 01 | open | | allegation, subject conclusions, witnesses in 01 |
| INV-03 | P | 13 | Interviews | 4-specialist | specialist | | open | | |
| INV-04 | P | 13 | Evidence custody | 4-specialist | specialist | 01 | open | | exhibit series, versions, custody in 01 |
| INV-05 | P | 13 | Review and response | 4-specialist | specialist | | open | | |
| INV-06 | P | 13 | Disposition | 4-specialist | specialist | | open | | |
| ETH-01 | P | 14 | Confidential advice | 4-specialist | specialist | | open | | |
| ETH-02 | P | 14 | Disclosures | 4-specialist | specialist | | open | | |
| ETH-03 | P | 14 | Protection requests | 4-specialist | specialist | | open | | |
| ETH-04 | P | 14 | Safeguards | 4-specialist | specialist | 01 | open | | safeguard record in 01 |
| ETH-05 | P | 14 | Limited referrals | 4-specialist | specialist | | open | | |
| ETH-06 | P | 14 | Independent review | 4-specialist | specialist | | open | | |
| AUD-01 | P | 15 | Risk-based planning | 4-specialist | specialist | 01 | open | | trend referral record in 01 |
| AUD-02 | P | 15 | Engagements | 4-specialist | specialist | | open | | |
| AUD-03 | P | 15 | Findings | 4-specialist | specialist | 01 | open | | finding versions in 01 |
| AUD-04 | P | 15 | Action tracking | 4-specialist | specialist | 01 | open | | action series and clock in 01 |
| AUD-05 | P | 15 | Verification | 4-specialist | specialist | | open | | |
| AUD-06 | P | 15 | Oversight review | 4-specialist | specialist | | open | | |
| REP-01 | B | 16 | Management dashboard | 1-baseline | timers | | open | | |
| REP-02 | B | 16 | Audit events | 0-foundation | core | 01 | designed | | design doc Reviewed 2026-12-27 |
| REP-03 | P | 16 | Extended history | 0-foundation | core | 02, 03 | designed | | design doc Reviewed 2026-12-27 |
| REP-04 | P | 16 | Operational measures | 5-ops-reporting | timers | | open | | |
| REP-05 | P | 16 | Disclosure limits | 5-ops-reporting | timers | | open | | |
| OPS-01 | B | 17 | Deployment | 1-baseline | platform | | open | | |
| OPS-02 | B | 17 | Data control | 1-baseline | platform | 02 | open | | roles, keys, operator denial in 02; hosting in ops doc |
| OPS-03 | B | 17 | Interfaces | 1-baseline | platform | | open | | |
| OPS-04 | B | 17 | Recovery | 1-baseline | platform | | open | | |
| OPS-05 | B | 17 | Portability | 1-baseline | platform | 02 | open | | per-tenant export in 02 |
| OPS-06 | P | 17 | Operational safeguards | 5-ops-reporting | platform | 02 | open | | scope, operator auth, log rules in 02; rest in ops doc |
| OPS-07 | P | 17 | Retention | 5-ops-reporting | platform | 01, 02 | open | | holds in 01; retention path in 02 |
| NFR-01 | P | 18 | Response time | 5-ops-reporting | platform | | open | | |
| NFR-02 | P | 18 | Reliability | 5-ops-reporting | platform | | open | | |
| NFR-03 | P | 18 | Recovery targets | 5-ops-reporting | platform | | open | | |
| NFR-04 | P | 18 | Usability and language | 5-ops-reporting | platform | | open | | |
| NFR-05 | P | 18 | Scale and resilience | 5-ops-reporting | platform | | open | | |
| NFR-06 | P | 18 | Release quality | 5-ops-reporting | platform | | open | | |
| SUP-01 | B | 19 | Implementation | supplier | supplier | | open | | |
| SUP-02 | B | 19 | Training | supplier | supplier | | open | | |
| SUP-03 | B | 19 | Maintenance | supplier | supplier | | open | | |
| SUP-04 | B | 19 | Licensing | supplier | supplier | | open | | |
| SUP-05 | B | 19 | Five-year cost | supplier | supplier | | open | | |
| SUP-06 | B | 19 | Legal review | supplier | supplier | | open | | |
| DET-01 | P | 23 | Trusted inputs | 2-intake | intake | | open | | |
| DET-02 | P | 23 | Safety first | 2-intake | intake | | open | | |
| DET-03 | P | 23 | Decision order | 2-intake | intake | | open | | |
| DET-04 | P | 23 | Reclassification | 2-intake | intake | | open | | |
| AIG-01 | P | 24 | Default off | 6-ai | ai | 02 | open | | switches off at provisioning in 02 |
| AIG-02 | P | 24 | Disable at runtime | 6-ai | ai | 02 | open | | queue pause and pre-commit re-check in 02 |
| AIG-03 | X | 24 | Gateway adapter | 6-ai | ai | | open | | |
| AIG-04 | X | 24 | Isolation | 6-ai | ai | 02 | open | | isolation rule applied to all data in 02 |
| AIG-05 | X | 24 | Model controls | 6-ai | ai | | open | | |
| AIG-06 | X | 24 | Failure handling | 6-ai | ai | | open | | |
| AID-01 | P | 25 | Standard templates | 6-ai | ai | | open | | |
| AID-02 | X | 25 | Extraction profiles | 6-ai | ai | | open | | |
| AID-03 | X | 25 | Review gate | 6-ai | ai | | open | | |
| AID-04 | X | 25 | Draft generation | 6-ai | ai | | open | | |
| AID-05 | X | 25 | Data boundaries | 6-ai | ai | | open | | |
| AID-06 | X | 25 | Accountability | 6-ai | ai | | open | | |

## Annex A coverage (spec section 20)

| Row | Check | Requirement IDs | Position | Evidence | Owner | Review date |
|---|---|---|---|---|---|---|
| 1 | Structure | ORG-01, ORG-02, ORG-03 | unassessed | | | |
| 2 | Routing | RTE-01, RTE-02, RTE-03 | unassessed | | | |
| 3 | Timer | SLA-01, SLA-02, SLA-03 | unassessed | | | |
| 4 | Escalation | SLA-04 | unassessed | | | |
| 5 | Access and log | IAM-01, REP-02 | unassessed | | | |
| 6 | Reports | REP-01 | unassessed | | | |
| 7 | Hosting | OPS-01, OPS-02, SUP-04 | unassessed | | | |
| 8 | Integration | OPS-03 | unassessed | | | |
| 9 | Exit | OPS-04, OPS-05 | unassessed | | | |

Positions: `unassessed`, `compliant`, `compliant with reservations`, `noncompliant`. Leave unassessed until evidence exists.
