<!--
This file is the SOURCE OF TRUTH for the requirements. Edit it directly through a pull request.
Rules: requirement IDs are permanent; a new requirement takes the next free number in its prefix;
a removed requirement is marked "Withdrawn: <reason>" in its Requirement cell, never deleted.
Every change adds a changelog line below and updates the affected rows in traceability.md.
The original Word document we received is archived unchanged in original/.
-->

**Spec version:** 0.1  ·  **Source:** `original/Complaint_Oversight_Requirements.docx` imported 2026-12-27

## Changelog

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-27 | Imported from the Word document. 122 requirements (26 B, 86 P, 10 X), sections 01 to 25. |

# Complaint and oversight management

## System requirements specification

Give every complaint an owner, a deadline and a documented outcome. Let investigations, ethics, audit and oversight teams work on linked matters without sharing protected information by default.

**Review status.** Draft for business, security and engineering review. This document defines expected behavior and acceptance evidence. It is separate from the Bank’s supplier submission.

### Scope and priorities

| Label | How to interpret the 122 numbered requirements |
|---|---|
| B  Bank  ·  26 | EOI baseline. Deliver the eight modules as one integrated system and verify the supplier obligations. |
| P  Product  ·  86 | Proposed product requirement. Required when its module enters scope. Confirm rollout order with the sponsor. |
| X  Optional  ·  10 | Optional capabilities, including AI. Enforce all relevant controls whenever enabled. |

**Reading rule.** Each numbered entry states what the platform or supplier shall do. The final check in each section is a representative scenario. The acceptance team must test every selected requirement.

### Document guide

| Sections | Review focus |
|---|---|
| 01–03 | Intake, email and anonymous communication |
| 04–07 | Organization, routing, deadlines and complaint resolution |
| 08–10 | Groups, field-based permissions and access tests |
| 11–12 | Workflow configuration, approvals and failure handling |
| 13–15 | Investigation, ethics, audit and independent oversight |
| 16–19 | Reporting, hosting, service quality and supplier obligations |
| 20–22 | Annex A traceability, sign-off decisions and record relationships |
| 23–25 | Rules-based routing, optional AI gateways and document drafting |

## 01    Intake and registration

Receive a report once, protect its origin and give every submission an accountable next step.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| INT-01 | B | Internal portal | Require internal complainants to register through the platform. Capture complainant details, subject, narrative, supporting files, time and channel. Issue a unique complaint reference on successful registration. |
| INT-02 | P | Channel configuration | Let administrators bind a form, mailbox or endpoint to a language, permitted identity modes, initial restrictions, screening team, receipt template and timer policy. Validate the combination before publishing. |
| INT-03 | P | External intake | Accept public web submissions, authorized referrals and officer-assisted reports from a hotline, walk-in visit or letter. Record the original reporter, representative, registering officer and their distinct roles where known. |
| INT-04 | P | Intake decisions | Give each intake an owner and receipt ID. Allow screening, requests for details, linking, conversion, referral or closure with a reason. Preserve original receipt time and source throughout. Count a registered complaint immediately, even when screening is incomplete. |
| INT-05 | P | Assisted and proactive work | Allow authorized offices to open their own inquiries from observations or automated alerts. Record origin, authorizing officer and basis without creating a fictitious complainant. |
| INT-06 | X | Additional adapters | Support approved mobile, messaging, SMS intake, monitoring feeds and batch import through the same validation process. Report accepted, duplicate and rejected items separately. Do not label identifiable channels anonymous. |

**Acceptance check.** Register a staff complaint and an external inquiry. Verify one complaint ID, two distinct receipt IDs and immediate ownership. Disable staff email registration and confirm that the sender receives safe portal instructions.

## 02    Email and correspondence

Keep the original message and its attachments separate from any interpretation made during screening.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| COM-01 | P | Shared mailboxes | Ingest from independently configured accounts. Preserve the original email, headers, sender, recipients, time and attachments. Restrict each mailbox to its authorized team and quarantine unsafe content. |
| COM-02 | P | Thread matching | Match using trusted conversation identifiers and authorized participants. Route uncertain matches to restricted review. Never disclose a case or attach mail solely because the subject contains a case number. |
| COM-03 | P | Delivery integrity | Deduplicate retries by source and stable message identifier. Classify bounces, auto-replies and unrelated mail separately. Show failures, retry counts, last successful synchronization and backlog to authorized operators. |
| COM-04 | P | Conversation history | Display incoming and outgoing messages, actor, channel, delivery status, approved attachments and timestamps in sequence. Separate internal notes from external replies. Preserve edits as versions. |
| COM-05 | P | Outgoing controls | Support multilingual templates, scheduled reminders, approval, redaction and safe contact preferences. Recheck recipients, channel and attachments at send time. Block disallowed fields and record delivery failures. |
| COM-06 | P | Multiple matters | Allow an officer to split one message across cases or link several messages to one case. Expose only approved extracts to each team. Preserve links to the restricted original for authorized reviewers. |

**Acceptance check.** Replay one message twice, send a forged subject reference from another sender and simulate an undeliverable acknowledgement. Expect one intake, one restricted review and a visible delivery failure with no disclosure.

## 03    Anonymous and confidential reporting

An anonymous report requires no identity. A confidential report can contain an identity that only designated custodians may see.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| ANO-01 | P | Identity modes | Offer authenticated, identified, confidential, pseudonymous and anonymous options where approved. Record whether a person reports for themselves, as a witness or as a representative. Explain limits before collection. |
| ANO-02 | P | Anonymous mailbox | Issue a random reference and separate secret through the portal without registration, phone or email. Require both to view approved messages, submit files or reply. Never log the secret or expose internal case identifiers. |
| ANO-03 | P | Loss and abuse | Limit repeated access attempts and use non-revealing errors. Explain at submission that loss of the secret can prevent recovery. Prohibit reference-only resets. Permit safe credential rotation during an authenticated session. |
| ANO-04 | P | Privacy review | Exclude tracking scripts from anonymous pages. Inventory proxy, infrastructure and application logs. Minimize network identifiers and enforce approved retention. Warn about identifying details in narrative and file metadata. |
| ANO-05 | P | Identity separation | Restrict the identity record independently of case access. Permit a reporter to identify themselves later without rewriting the original. Log the authority, purpose, recipient and extent of any authorized reveal. |
| ANO-06 | P | Safe copies | Retain protected originals under evidence controls. Provide reviewed, redacted working copies. Exclude identity and revealing metadata from ordinary notifications, previews, exports and filenames. |

**Acceptance check.** Submit without contact details. Exchange a question and file through the protected mailbox. Verify that a reference alone fails and that the investigator cannot recover identity through previews, search, exports or notifications.

## 04    Organization and classification

Keep operational reporting lines, security groups and case assignment independent. Bank administrators own the configuration.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| ORG-01 | B | Organization tree | Maintain directorates, departments, units and branches with accountable managers, users and effective dates. Reject cycles and preserve historical assignments when a unit moves or closes. |
| ORG-02 | B | Taxonomy | Maintain complaint type, subject, priority, category and subcategory. Map each classification to a lead directorate and optional supporting units. Require an active responsible unit before publication. |
| ORG-03 | B | Local administration | Allow the Bank to edit structures, classifications, mappings, routing rules and deadlines through settings without code or supplier involvement. Log who changed what and when. |
| ORG-04 | P | Forms and fields | Define typed fields, controlled lists, translations, conditional visibility and required values. Validate server-side. Prevent deletion of fields used in active rules or history. Retain the form version used at submission. |
| ORG-05 | P | Screening | Record jurisdiction, completeness, duplication, urgency, risk of harm, preservation needs and potential conflicts. Assign urgent safeguards without waiting for the full assessment. Log decision, rationale and reviewer. |
| ORG-06 | P | Safe consolidation | Suggest possible duplicates only within permitted scope. Require authorized confirmation to merge or split. Retain original references, parties, source files, decisions and links. Allow correction of a mistaken link. |

**Acceptance check.** Move a branch, retire its former category and publish a replacement. An old record must retain its historical labels. A new matching complaint must identify the current lead and support units without a deployment.

## 05    Routing, assignment and referral

A complaint always has an accountable team, including when no rule matches or the usual owner is implicated.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| RTE-01 | B | Immediate routing | On registration, route automatically by configured type, subject, priority, branch or channel. Record the matched rule, version, destination and time. Place unmatched cases in an owned central queue. |
| RTE-02 | B | Assignment | Notify eligible recipients in the application and by email. Support direct assignment to an officer or distribution among eligible staff. Show unclaimed work and its age to the responsible manager. |
| RTE-03 | B | Reassignment | Allow authorized transfer for lack of jurisdiction or other documented reasons. Preserve previous and new owner, reason, actor and time across the entire route. |
| RTE-04 | P | Conflict screening | Before delivery, exclude subjects, implicated officers and declared conflicts from assignment, notices and escalation. Route sensitive exceptions to an independent duty team. Use a protected fallback if no safe recipient exists. |
| RTE-05 | P | Rule conflicts | Evaluate published routing rules in explicit priority order. Flag equal-priority overlaps during testing. Send unresolved conflicts to restricted review with a diagnostic visible only to authorized operators. |
| RTE-06 | P | Referral acceptance | Track requested, accepted, refused and expired referrals. Retain accountability with the sender until acceptance. Permit only approved data to cross office boundaries. Record rejection reasons and renew follow-up. |
| RTE-07 | P | Work distribution | Offer rotation and workload-based selection using active membership, availability and capacity. Exclude ineligible delegates. Preserve the current owner when distribution fails and notify an authorized supervisor. |

**Acceptance check.** Exercise a normal match, an unmatched branch and a report naming the receiving manager. Check routing history and message recipients. The named manager must receive no alert, escalation or case access.

## 06    Deadlines and escalation

Measure the Bank’s service commitments separately from the state of the case. Every change to a deadline must be explainable.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| SLA-01 | B | Policy and start | Set duration by type, priority and responsible office. Start at registration or acknowledged receipt as configured. Show the start event, due date and remaining working time on the case. |
| SLA-02 | B | Working calendar | Apply Bank hours, weekends, official holidays and local time zone. Distinguish within deadline, nearing deadline and overdue in lists and reports. Use a consistent clock across services. |
| SLA-03 | B | Suspension | Allow authorized pause while awaiting information. Record reason, actor and timestamp. Resume on the qualifying reply or authorized action. Exclude paused working time and preserve the original deadline. |
| SLA-04 | B | Warnings and breach | Notify at configured thresholds, including 75% when selected. Escalate automatically at expiry and through successive authorized levels while unresolved. Record recipients and delivery status. |
| SLA-05 | P | Multiple clocks | Track acknowledgement, resolution, stage, referral and action timers independently. Define carry-over or restart on transfer and reopening. Default to preserving elapsed time. Require reason and authority for extensions. |
| SLA-06 | P | Continuity | Keep the applied calendar and policy versions. Reconstruct remaining time after outage or restore. Process missed events in order and prevent duplicate notifications when jobs are replayed. |

**Acceptance check.** Use 09:00–17:00 weekdays, Monday a holiday, eight working hours starting Friday 15:00. Pause Tuesday 10:00–12:00. Expect a 75% warning Tuesday 15:00 and expiry Tuesday 17:00. Restart during the pause and verify the same result.

## 07    Complaint resolution and review

A decision, its communication and the delivery of a remedy are distinct events. Retain evidence of each.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| CAS-01 | B | Case lifecycle | Support new, in progress, referred, awaiting information, resolved and closed states. Record all actions, replies and transfers. Allow authorized reopening with a reason and preserve the previous outcome. |
| CAS-02 | P | Case workspace | Present reference, ownership, status, elapsed time, parties, allegations, messages, tasks, files, decisions and related matters subject to permissions. Search by reference and authorized fields. Provide saved filters and work queues. |
| CAS-03 | P | Independent links | Allow one complaint to initiate several investigations, audit issues or protection matters. Permit multiple sources for one case. Never propagate access or closure through a link. Hide the existence of restricted links. |
| CAS-04 | P | Bank response | Send only approved questions and extracts to the named institution. Capture receipt, assigned responder, due date, response, files and follow-up. Prevent one institution from viewing another’s data. |
| CAS-05 | P | Disposition and remedy | Record outcome code, reasoning, approving authority, remedy, owner and delivery evidence. Require an appropriate notice or a documented exception. Show unresolved obligations before closure. |
| CAS-06 | P | Review and appeal | Accept feedback, reconsideration or appeal within configured periods. Assign a separate reviewer where required. Record admissibility, revised decision, notification and any revised remedy without overwriting prior decisions. |

**Acceptance check.** Open three linked matters from a disputed fee. Resolve the fee, verify refund evidence, close and reopen it on appeal. The other matters retain their own access rules, decisions and clocks.

## 08    Users, groups and delegation

A reporting relationship does not grant access. Security administrators assign capabilities and scope separately.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| IAM-01 | B | Directorate boundary | Limit directorate users to authorized complaints in their remit. Provide designated supervisors a cross-directorate view of ordinary complaints. Apply additional restrictions to protected records and identities. |
| IAM-02 | P | Nested groups | Allow groups and subgroups at arbitrary depth, multiple simultaneous memberships, independent teams and cross-office groups. Reject direct and indirect cycles. Show every membership path that grants a role. |
| IAM-03 | P | Inheritance | Configure inherited or isolated membership per group. Show inherited grants before changes. Adding a subgroup manager must not grant case access or allow self-elevation. Keep mandatory restrictions in force. |
| IAM-04 | P | Membership sources | Maintain approved local and directory-synchronized groups. Support dynamic membership by validated user attributes. Reconcile suspended, changed and removed accounts. Flag stale synchronization and fail closed for unverified protected access. |
| IAM-05 | P | Delegation | Record delegator, delegate, purpose, approver, scope and start and end times. Limit access to the delegator’s authorized scope and eligible duties. Recheck conflicts and revoke expired or withdrawn grants on the next request. |
| IAM-06 | P | Separation of duties | Separate membership administration, policy approval, technical operations and record access. Prevent self-approval where configured. Require independent approval for privileged grants. Review memberships periodically and record remediation. |

**Acceptance check.** Put an officer in two nested groups and a temporary assignment. Remove one membership and expire the assignment during an active session. Only the remaining authorized scope may be used, including through an existing direct link.

## 09    Field-based access policies

For every operation the platform must find a valid grant for the action and record together. A read grant on one case cannot supply edit rights on another.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| POL-01 | P | Visual conditions | Build nested AND, OR and NOT groups over approved case, user, team and context fields. Support equality, inequality, lists, ranges, contains, emptiness, hierarchical membership and field-to-user comparisons. |
| POL-02 | P | Decision order | Require an active identity or approved channel capability. Apply mandatory restrictions, explicit denials and then applicable grants. Deny by default. Missing or invalid data must never turn a restriction into a grant. |
| POL-03 | P | Protected records | Restrict sensitive cases to approved named members within their permitted duties. Exclude conflicted users even if they hold supervisor roles. Reevaluate before and after ownership, classification or permission changes. |
| POL-04 | P | Granularity | Control module, record, field, file, correspondence, action, transition, report and export. Support hidden, masked, read-only, editable and approved reveal. Apply the most restrictive applicable field control. |
| POL-05 | P | Consistent enforcement | Apply decisions on the server to lists, counts, search, APIs, previews, downloads, background jobs, alerts and exports. Prevent inference through filtered totals and hidden-field sorting. Reject unauthorized field updates. |
| POL-06 | P | Simulation and exceptions | Let authorized reviewers explain effective grants and denials, compare draft impact and review users with access. Log simulations. Limit emergency access by purpose, approval, time and notification. Never bypass mandatory exclusions. |

**Acceptance check.** Give one user a regional fraud grant and a separate domestic edit grant. Try editing foreign fraud, exporting protected fields and opening a direct file URL after removal. Deny each operation and log the decision.

## 10    Access policy test fixture

Use these illustrative values in acceptance testing. Replace the sample teams, regions and levels with the institution’s approved policy before launch.

**Example policy.** Apply to the Fraud Review group and its inheriting subgroups. Grant read when (country belongs to the user’s regions AND category equals Fraud) OR the user is the assigned investigator. Restrict protected cases to approved members. Deny implicated users regardless of membership.

**Field policy.** Mask reporter details for investigators. Permit a separate identity custodian to reveal details only with an approved purpose. Exclude identity from ordinary exports. An investigator can add evidence without permission to alter the original.

| Fixture | Expected result |
|---|---|
| T1 · One field | A category-only grant matches Fraud. A Service complaint is absent from lists, totals and direct requests. |
| T2 · AND | A member covering Syria sees an ordinary Syrian fraud case. An unassigned case in another country is denied. |
| T3 · OR | The same member is assigned an ordinary case outside the region and can read that case only. |
| T4 · Deny | Mark the member as implicated. Access stops even with a second group grant and a previously opened session. |
| T5 · Unknown | Remove region data and clear assignment. No branch grants access. A missing classification cannot clear a protection flag. |
| T6 · Restricted | A supervisor outside the named team cannot infer a protected case through search, exports, linked records or counts. |
| T7 · Change | Simulate a draft expansion to a new region. Review the affected scope, publish with approval, roll back and compare decisions. |

**Acceptance check.** Retain policy version, memberships, evaluation time, decision explanation and redacted evidence for every fixture. Repeat with direct API calls and the user interface.

## 11    Workflow and business rules

Use configurable states and transitions for routine changes. Application services enforce authorization, data integrity and business operations. The specification leaves the product and programming language open.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| WFL-01 | P | Definitions | Configure states, initial and terminal states, permitted transitions, deadlines, mandatory comments, required fields, authorized actors, conditions and predefined actions for each supported record type. |
| WFL-02 | P | Selection | Bind published workflows to office, case type and category using ordered rules. Require one valid definition at start. Keep exceptions in an owned review queue. Run independent workflows for related objects. |
| WFL-03 | P | Transition checks | Validate current version, state, task completion, evidence, required data, permissions and separation of duties on every request. Explain unmet requirements without exposing protected details. Reject stale updates. |
| WFL-04 | P | Human tasks | Create individual or team tasks with claim, due date, delegation, reminders and completion history. Support sequential approvals, return for correction, rejection, resubmission and authorized cancellation. |
| WFL-05 | P | Rule reuse | Use a common typed condition builder for routing, access, deadlines, form behavior, notifications, retention and assignment. Keep security policy approval independent. Expose only approved actions and parameters. |
| WFL-06 | P | Publication | Validate unreachable states, conflicting bindings and missing actions. Support draft, test, independent approval, publication, retirement and rollback. Pin active instances to their version unless an approved migration maps their states and tasks. |

**Acceptance check.** Introduce a second approval in version 2. Leave an existing case on version 1, start a new one on version 2 and verify different paths. Block migration when the old state has no mapping.

## 12    Execution and failure handling

A user must be able to tell whether a transition succeeded and whether any follow-up operation remains outstanding.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| RUN-01 | P | Atomic changes | Commit state, business changes, audit entry and pending actions together. If validation or persistence fails, retain the prior state and dispatch no action. Prevent concurrent approvals from producing two decisions. |
| RUN-02 | P | External actions | Give each operation a stable execution ID. Record pending, successful, failed and uncertain outcomes. Retry safe operations with limits. Reconcile uncertain delivery before resending and expose unresolved failures to operators. |
| RUN-03 | P | History | Record previous and new states, workflow version, actor or service, delegation, time, reason, rule outcome and action results. Allow authorized inspection and replay of failed actions without repeating the original transition. |

**Example transition.** An assigned investigator submits a report only after all allegations have findings, the report is present and mandatory tasks are complete. Lock that version, assign an independent reviewer, stop the drafting clock and start the approval clock.

| Test step | Required outcome |
|---|---|
| 1 · Missing finding | Submission fails with an actionable message. No reviewer task, state change or notification is created. |
| 2 · Valid submission | The first request creates one locked version and one review task. A competing request cannot create a duplicate. |
| 3 · Mail unavailable | The review remains pending. The sender sees a failed notification and an operator can reconcile it. |
| 4 · Returned report | The reviewer records reasons. A new editable draft opens. The reviewed version remains intact. |

**Acceptance check.** Verify task, history and clock records against the same transition ID. Changing a workflow definition cannot disable a mandatory access or evidence control.

## 13    Investigations and evidence

Keep allegations distinct from findings. Give investigators controlled access to the material they need and preserve a reviewable record of how they reached each conclusion.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| INV-01 | P | Authorization | Record assessment, mandate, conflicts, decision to decline, refer or open, approving authority and reasons. Maintain scope, investigators, reviewers, milestones, evidence requests and plan revisions. |
| INV-02 | P | Allegations | Track allegation, subject, applicable rule, events, sources, witnesses and linked supporting or contrary evidence separately. Permit different outcomes for allegations in the same investigation. |
| INV-03 | P | Interviews | Schedule interviews and record participant roles, language, interpreter, notices, applicable permissions, notes, recordings and corrections. Preserve signed or reviewed versions and record refusals. |
| INV-04 | P | Evidence custody | Assign an evidence ID and record source, collector, time, original location, integrity value and restrictions. Preserve originals. Log receipt, transfers, access, copies, verification, release and disposal with actor and purpose. |
| INV-05 | P | Review and response | Record the applicable decision standard, evidentiary assessment, response opportunity or authorized exception, subject’s response, findings and rationale. Require independent review of the report and retain amendments. |
| INV-06 | P | Disposition | Issue authorized redacted versions. Refer decisions to the competent authority. Track receipt, outcome and follow-up separately from findings. Restrict any disciplinary record to authorized roles. |

**Acceptance check.** Create two allegations with different findings. Transfer one exhibit, produce a redacted copy and verify the original. Return the report for correction. Confirm all custody events and both report versions remain available.

## 14    Ethics and protection

Keep advice, declarations and protection work independent of general complaint handling. The authorized ethics office controls release of its records.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| ETH-01 | P | Confidential advice | Open an advisory matter without opening an investigation. Capture question, relevant policy, guidance, restrictions, contact preference and follow-up date. Keep advice outside routine complaint searches. |
| ETH-02 | P | Disclosures | Configure cycles for financial interests, gifts, outside employment and other declarations. Track eligible population, submission, amendments, overdue returns, review, recusals, mitigation plans and completion. |
| ETH-03 | P | Protection requests | Record reported protected activity, alleged adverse action, timing, immediate risks, eligibility review and reasoned decision. Prioritize urgent intervention under the applicable policy and alert only eligible staff. |
| ETH-04 | P | Safeguards | Assign interim measures, authorized implementers, review dates, safe check-ins and closure authority. Record whether measures worked and schedule reassessment if risk persists. Keep protection active independently of the originating matter. |
| ETH-05 | P | Limited referrals | Record authority or applicable consent, purpose, approved extract, recipient and acknowledgement. Keep advisory notes and protected identities out of referrals unless explicitly authorized under the governing policy. |
| ETH-06 | P | Independent review | Support reassignment when an ethics officer or senior official is implicated. Capture requests for reconsideration, reviewing authority, deadlines, recommendation and final disposition. |

**Acceptance check.** Create a protected matter linked to a closed investigation. Verify that the next check-in stays scheduled, the implicated manager receives no alert and the original investigator cannot search the advisory notes.

## 15    Audit, inspection and follow-up

Allow auditors to use approved complaint trends for planning without granting routine access to investigation files.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| AUD-01 | P | Risk-based planning | Maintain auditable entities, risk assessments, prior findings, resources, annual plan, revisions and approvals. Accept de-identified trend referrals and document selection or deferral of engagements. |
| AUD-02 | P | Engagements | Manage independence checks, scope, objectives, criteria, staffing, milestones, work programs, sampling, tests, workpapers, review notes and sign-off. Support inspection checklists and site observations. |
| AUD-03 | P | Findings | Link each condition to criteria, evidence, cause, effect, severity and recommendation. Record management agreement or dissent, agreed action, responsible officer and date. Preserve draft, response and final versions. |
| AUD-04 | P | Action tracking | Assign each recommendation one or more actions with accountable owners, deadlines, dependencies, milestones and evidence. Record approved extensions. Escalate overdue work independently of the originating case. |
| AUD-05 | P | Verification | Let implementers submit evidence. Require an independent verifier to accept, reject, retest or reopen. Record authorized residual risk acceptance separately from successful implementation, with justification and review date. |
| AUD-06 | P | Oversight review | Support own-initiative inspections, thematic inquiries, eligibility review and authorized voluntary resolution. Separate confidential settlement records from independent compliance review. Monitor commitments and escalate systemic issues. |

**Acceptance check.** Close an engagement with two open actions. Reject inadequate evidence for one, verify the other and check that the dashboard shows one outstanding action. Block self-verification by the implementer.

## 16    Reporting and audit history

Use consistent units of measurement. An email, complaint, investigation and allegation each count toward a different measure.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| REP-01 | B | Management dashboard | Show total complaints, status, distribution, overdue work, average processing time, SLA compliance and directorate performance. Filter by period, category, priority, branch and owner. Export permitted views to Excel and PDF. |
| REP-02 | B | Audit events | Log views, edits, assignment, transfer and closure with actor, time, action, object and result. Preserve prior values securely. Restrict audit access and prevent ordinary users from modifying or deleting history. |
| REP-03 | P | Extended history | Include sign-in decisions, denials, identity reveals, searches, attachment access, exports, policy changes, delegation and administrator actions. Protect logs against alteration. Exclude secrets and unnecessary sensitive payloads. |
| REP-04 | P | Operational measures | Report intake conversion, unresolved age, time to assignment, pause duration, reassignment, reopening, repeated issues, remedy delivery and corrective actions. Separate administrative closure, resolution and verified implementation. |
| REP-05 | P | Disclosure limits | Apply the same permissions to drill-downs, scheduled output and exports. Suppress small groups under approved rules and prevent reconstruction via totals. Record filters, run time, metric version and reporting scope. |

**Default calculation for review.** For deadlines due in a period, divide timers completed on time by all eligible timers due, including open overdue items. Exclude approved cancellations and report exclusions. Display “No eligible timers” for zero denominator. Show mean net working time for resolved cases separately.

**Acceptance check.** Seed ten eligible deadlines with seven on time, one late and two still overdue. Expect 70% compliance. Reconcile both export formats with the dashboard using the same user, filters and reporting instant.

## 17    Hosting, security and integration

The Bank must be able to operate, administer and recover the platform within its own environment.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| OPS-01 | B | Deployment | Support on-premises installation. Document components, sizing by users and volume, high availability, failure points, mitigations, network flows and every cloud, external connection or vendor dependency. |
| OPS-02 | B | Data control | Encrypt data and attachments in transit and at rest. Enforce role-based access and banking confidentiality. Transfer administrative accounts, licenses, configuration and operating documents to the Bank. Prohibit unauthorized supplier access. |
| OPS-03 | B | Interfaces | Integrate with user management such as Active Directory, email, SMS and public and private banks. Provide documented interfaces for other Bank-designated systems. Record dependencies, technical ownership and interface tests. |
| OPS-04 | B | Recovery | Back up data, attachments, configuration, workflows, histories and timers. Agree recovery time and recovery point objectives. Restore in an isolated exercise and compare case states, deadlines, permissions and pending actions. |
| OPS-05 | B | Portability | Export all records, histories, files, configuration and backups in documented formats. Supply identifiers, relationship mapping, schema and reconciliation counts. Provide a tested exit and handover procedure. |
| OPS-06 | P | Operational safeguards | Require strong authentication for privileged access, protected credential storage, approved support sessions, monitoring and alerting. Restrict API clients by scope. Log failures using correlation IDs without sensitive content. |
| OPS-07 | P | Retention | Apply approved retention by record type and trigger. Suspend disposal for preservation holds. Require authorized release and recorded disposition. Prevent restoration from silently reactivating disposed records. |

**Acceptance check.** Restore a backup containing a paused complaint, an active hold and a pending message. Reconcile deadlines, access and delivery. Disconnect declared external services and verify documented degraded behavior.

## 18    Quality and acceptance targets

These proposed targets make testing concrete. The Bank must approve the workload and thresholds before they become contractual commitments.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| NFR-01 | P | Response time | Under the agreed peak mix, target a 95th percentile of two seconds for case lists and three seconds for case saves, excluding file transfer. Measure end-to-end over a 60-minute steady run and report errors separately. |
| NFR-02 | P | Reliability | Propose 99.9% monthly availability excluding approved maintenance. Monitor core registration and retrieval from the Bank network. Deduct unavailable minutes from eligible service minutes and report interruptions. |
| NFR-03 | P | Recovery targets | Propose a maximum four-hour service restoration time and 15-minute data loss window. Time a full recovery exercise and compare the latest committed record with the restored point. Record and resolve gaps. |
| NFR-04 | P | Usability and language | Provide Arabic right-to-left and English left-to-right forms, templates, search and export. Test mixed-language names and identifiers, keyboard navigation, focus order, labels, validation messages and mobile layouts. |
| NFR-05 | P | Scale and resilience | Agree concurrent roles, annual volume, history size, attachments, peak mail rate and channel mix. Load representative data. Exercise failover during intake, approval and timer execution. Reconcile lost or duplicated operations. |
| NFR-06 | P | Release quality | Run functional, security, role-boundary, performance, recovery and integration tests. Require zero unresolved critical defects or unauthorized disclosures. Document remaining severity, owner, exception approval and retest date. |

**Acceptance check.** Use a signed workload profile, production-like test environment and synthetic protected records. Attach timings, error rates, failover timeline and reconciliation results. Treat missing approved thresholds as an open acceptance decision.

## 19    Delivery and supplier obligations

EOI section 4 requires an explicit position, evidence and any technical, legal or operational exceptions. These are delivery obligations, separate from software behavior.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| SUP-01 | B | Implementation | Provide a rollout plan, milestones, responsibilities, configuration workbook and test plan. Configure directorates, categories, rules and timers. Deliver final documentation and resolve acceptance findings before handover. |
| SUP-02 | B | Training | Train end users, supervisors and administrators. Supply user and administrator manuals, operational procedures, recovery instructions and emergency exercises. Demonstrate Bank staff can change routing without vendor access. |
| SUP-03 | B | Maintenance | State warranty period, support coverage, response and resolution times by severity, escalation, security updates, maintenance responsibilities and remaining product support life. |
| SUP-04 | B | Licensing | Disclose licensing units, subscriptions, recurring charges and effects of license expiry or loss of connectivity. Declare remote control mechanisms. Exclude undisclosed remote disablement or unauthorized continuing access. |
| SUP-05 | B | Five-year cost | Itemize licensing, installation, configuration, integration, training, maintenance, support, expansion, exit and additional charges. Document pricing assumptions and separate recurring from one-time costs. |
| SUP-06 | B | Legal review | Provide evidence addressing applicable law, banking secrecy and customer confidentiality. Disclose supply, licensing and export constraints. Obtain the Bank’s legal and procurement review before treating compliance as confirmed. |

**Procurement boundary.** The EOI requests one separate supplier response of at most ten pages. Include applicant details, experience, a contactable reference, approach, compliance evidence, live demo, proposed proof-of-concept scope and duration, indicative costs and signed ownership and sanctions declarations.

**Acceptance check.** Review the supplier evidence register against EOI sections 4–6. The publication date is blank in the supplied scan. Verify it before calculating question and submission deadlines.

## 20    EOI coverage and acceptance evidence

The Arabic EOI remains the controlling procurement source. This mapping identifies requirements to test. It makes no claim that a supplier or implementation has passed.

| Annex A check | Requirement references and evidence to collect |
|---|---|
| 1 · Structure | ORG-01–03. Have a Bank administrator create a branch, categories and lead and supporting units without coding. |
| 2 · Routing | RTE-01–03. Record matched routing, an unmatched queue item and a manual transfer with a reason. |
| 3 · Timer | SLA-01–03. Demonstrate different durations, working calendar, suspension and resumption. Reconcile the due time. |
| 4 · Escalation | SLA-04. Capture threshold alerts and escalation through two authorized levels with timestamps. |
| 5 · Access and log | IAM-01 and REP-02. Test two directorates and one supervisor. Inspect recorded views, edits, transfers and closure. |
| 6 · Reports | REP-01. Reconcile dashboard totals, distribution, timing and compliance with Excel and PDF extracts. |
| 7 · Hosting | OPS-01–02 and SUP-04. Inspect on-site deployment, encryption, dependencies and external disconnection behavior. |
| 8 · Integration | OPS-03. Demonstrate directory access, email, SMS and agreed exchanges with public and private banks. |
| 9 · Exit | OPS-04–05. Restore the backup and reconcile full exported history, attachments and settings against a manifest. |

Other EOI coverage   Section 2 registration and processing are covered by INT-01 and CAS-01. Sections 3.1–3.3 map to ORG, RTE and SLA. Section 4 also requires OPS and SUP evidence. Sections 5–6 govern the separate supplier submission.

**Acceptance check.** For each row record compliant, compliant with reservations or noncompliant, supporting document or test ID, exception, accountable owner and review date. Leave the position unassessed until evidence exists.

## 21    Decisions before sign-off

The proposed owners below should confirm the operating model. Record each decision, date, approver, affected requirements and test changes in the release baseline.

| Owner | Decision and effect |
|---|---|
| Sponsor | Approve the first release and decide which specialist offices launch together. Confirm which existing systems keep audit workpapers and disciplinary outcomes. |
| Intake lead | Confirm eligible external reporters, anonymous access for staff through the platform, mailbox ownership, languages and assisted channels. Approve safe acknowledgement rules. |
| Oversight heads | Define who receives allegations against senior leadership, who may see restricted cases and how supervisor visibility works. Designate an alternate authority for conflicts. |
| Service owners | Approve business calendars, pause reasons, starts, escalation paths, appeal periods, reporting denominators and rules for transfer and reopening. |
| Legal and privacy | Approve identity disclosure, consent, retention, holds, anonymous logging, evidence handling and permitted cross-office releases for each mandate. |
| IT and security | Approve hosting topology, workload, service targets, authentication, integration contracts, recovery targets and backup location. Name system and interface owners. |
| Acceptance lead | Assign a tester to each selected requirement. Record build, environment, test data, expected and observed result, evidence, defect, retest and approver. Require written sign-off from each affected office. |

**Sources and scope.** Central Bank of Syria, EOI-2026-002, Arabic scan, pages 1–5 including Annex A. Complaint and Oversight Platform, Statement of Intent v0.1, pages 1–5. Product discussions on intake, access policies and configurable workflows, 26 December 2026.

**Release exercise.** The first release should demonstrate a complete complaint from receipt to remedy, including a restricted linked matter, an unavailable mailbox, a missed deadline and recovery from backup. Repeat the access tests after configuration changes.

## 22    Record relationships and ownership

Use stable, distinct identifiers for receipts, complaints, specialist cases, files and actions. A relationship records why two items are connected. It conveys no automatic rights.

| Record | Relationships and lifecycle |
|---|---|
| Communication | One inbound item may produce an intake, update an existing matter or remain excluded with a reason. Keep one original and controlled extracts. One intake can include several messages. |
| Intake | One intake may produce zero, one or several cases. Several intakes can support one case. Preserve each source, screening outcome and conversion decision. Intake closure cannot delete a case. |
| Case | A complaint, investigation, advisory matter or protection request has one accountable owner at a time and may have supporting teams. Each linked case has its own reference, access policy and outcome. |
| Party and role | A person or institution can hold different roles in different matters. Scope each role and identity disclosure to the relevant matter. Permit an anonymous source without a personal identity record. |
| Allegation | An investigation may contain several allegations. Each may involve multiple subjects and exhibits. Record conclusions for each subject and allegation combination. |
| Exhibit | One protected original may support several allegations. Maintain separate custody events and derivative versions. Access to one derivative does not grant access to its source. |
| Engagement | One audit or inspection may yield several findings and recommendations. A recommendation may require multiple actions. Each action retains an owner, due date, evidence and verification outcome. |
| Workflow | Each managed record has one active primary lifecycle and may link to independent approvals, tasks and timers. Preserve completed instances and their configuration versions. |

**Acceptance check.** Start from a remedy and trace back to the decision, complaint and original receipt. Repeat from an audit action to the finding and engagement. A user without specialist access must see no protected references.

## 23    Routing without AI

The same rules govern assignment with AI on or off. No provider account or gateway is required. See RTE-01–07.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| DET-01 | P | Trusted inputs | Use validated form choices, authenticated institution or branch, configured mailbox, approved API fields and officer-confirmed classifications. Treat unverified claims in free text as content. A submission cannot choose a privileged destination or relax protection. |
| DET-02 | P | Safety first | Apply channel restrictions, declared sensitivity and known conflicts before assignment or notification. Send unclassified free text to authorized screeners without distributing the narrative to an ordinary department. A person must assess conflicts that structured data cannot reveal. |
| DET-03 | P | Decision order | Evaluate eligible published rules in priority order. Require each rule’s mandatory inputs. Skip missing matches. Use a designated screening queue for incomplete submissions and a central owned queue for ordinary unmatched items. Resolve ties and unsafe paths in restricted review. |
| DET-04 | P | Reclassification | When a screener confirms missing fields, rerun the rules immediately. Record previous and new owners, inputs used, decision reason, rule version and time. Preserve elapsed time, prevent duplicate alerts and keep accountability until handover. |

| Input | Example destination |
|---|---|
| Protected route | A protected channel or conflict takes precedence over all business categories. Assign an independent restricted team. |
| Card dispute | Category equals Card dispute AND branch equals Damascus. Route to the designated card disputes team. |
| Email only | An authorized external message to the banking mailbox lacks a category. Assign the banking intake screeners. A staff complaint must still follow INT-01. |
| No match | Use the owned central queue if safe. If no ordinary team is safe, use the restricted duty queue. |

**Acceptance check.** Block all AI network traffic. Submit each example, confirm the owner and history, then classify the email as a Damascus card dispute. Verify reassignment without resetting an active deadline. Repeat with AI enabled and identical confirmed inputs. Destinations must match.

## 24    Organization-controlled AI gateway

AI is optional for each organization. The platform must enforce the off switch even if no organization has installed a gateway. The remaining AI features require explicit activation.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| AIG-01 | P | Default off | Start with AI disabled per organization. Hide AI controls for end users and block generation, extraction, embeddings, background calls, retries and model probes on the server. Keep every core workflow usable without credentials or gateway infrastructure. |
| AIG-02 | P | Disable at runtime | Only authorized organization administrators may change activation. Audit changes. Recheck before dispatch, cancel queued calls, attempt cancellation of in-flight work and discard late results. Do not replay old jobs on reactivation. Previously transmitted data cannot be recalled. |
| AIG-03 | X | Gateway adapter | Support LiteLLM Proxy or an equivalent gateway through a documented OpenAI-compatible chat completions interface. Let each organization supply an approved endpoint, a scoped secret reference and its own model aliases for each task. Support local and approved hosted models. |
| AIG-04 | X | Isolation | Resolve organization from authenticated context and record ownership. Reject mismatches. Isolate credentials, allowed models, queues, files, retrieval indexes, logs, usage and cached results. Never substitute another organization’s key, endpoint or model. |
| AIG-05 | X | Model controls | Allow organizations to approve models by purpose and data classification. Validate structured output capability and connectivity using synthetic data before enabling a profile. Restrict destinations to approved endpoints. Rotate credentials without exposing them to users. |
| AIG-06 | X | Failure handling | Enforce organization budgets, rate limits and timeouts. On failure or exhaustion, offer manual completion. Permit fallback only to an explicitly approved model under the same organization and information policy. Never silently switch to a public provider. |

**Acceptance check.** Keep organization A disabled. Configure B and C with different gateways and the same alias. Verify zero requests for A and correct destinations for B and C. Disable B during a queued batch. Confirm no further dispatch, no late writes and uninterrupted work in C.

## 25    Extraction and document drafting

Structured fields and approved templates work independently of AI. Model suggestions remain separate from the official record until a permitted reviewer accepts them.

| ID | Scope | Label | Requirement |
|---|---|---|---|
| AID-01 | P | Standard templates | Version templates and merge authorized fields, dates, calculated values and tables deterministically. Let staff write narrative sections manually. If AI is off or unavailable, flag unfinished text for editing and preserve the normal approval path. |
| AID-02 | X | Extraction profiles | Map approved source fields and attachments to typed outputs, allowed lookup values and destination fields. Record source excerpts or page references. Mark absent values unknown. Reject invalid outputs and never silently overwrite confirmed values. |
| AID-03 | X | Review gate | Allow officers to accept, correct or reject individual suggestions. Recheck permissions before saving. Only confirmed fields can enter routing rules. A suggestion cannot authorize disclosure, change priority, decide a finding or execute a workflow action. |
| AID-04 | X | Draft generation | Permit model drafting only for selected narrative sections. Keep approved findings, amounts, names and decisions bound to authorized record fields. Preserve source references, draft versions, edits and approval. Block automatic release of AI-generated drafts. |
| AID-05 | X | Data boundaries | Limit each operation to approved organization, purpose, office, user and field scope. Treat incoming documents as untrusted content. Prevent instructions in files from granting access or invoking tools. Apply source restrictions to drafts, previews and exports. |
| AID-06 | X | Accountability | Log organization, purpose, actor, model alias, prompt and template versions, time, outcome, usage and review decision. Exclude credentials and raw case text from routine telemetry. Protect review records under applicable access and retention policies. |

**Acceptance check.** Extract an amount from a letter with no incident date. Verify that the date stays unknown, a suggested category cannot move the case and the reviewer can correct the amount. Disable AI and complete the same letter manually using the approved amount and ordinary sign-off.
