# 01. Domain and record model

- **Status:** Reviewed by Claude (two spec-reviewer passes and a second Claude session, 2026-12-27 and 2026-12-28); awaiting the user's own review
- **Date:** 2026-12-27
- **ADRs relied on:** 0001, 0002, 0003, 0004, 0007
- **Spec sections:** 22 (in full), 01, 03, 04, 05, 07, 13, 14, 15, 16, 17

## Purpose

This document names every record the platform keeps, how each one is identified, who owns it, how it changes over time, and what a link between two records means. It expands section 22 into a model that the policy engine (design doc 03), the tenant conventions (design doc 02), the workflow engine (design doc 04) and the module tracks all build on. It fixes three rules that every later design inherits: every record has one accountable owner at a time, every record type the spec names has its own identifier series, and a link records why two records are connected and conveys no rights and no closure.

It does not design the workflows, clocks, routing rules or policies themselves. Those are the subjects of design docs 03 to 06. It names their records only so far as the records are addressable, linkable and owned.

## Requirements covered

| ID | Scope | How this design meets it |
|---|---|---|
| Section 22 | P | Every row of the section 22 table is an entity below with its relationships, lifecycle and owner rule. Both trace-back scenarios of its acceptance check are walked in "Trace-back scenarios". |
| INT-04 | P | Intake has its own receipt identifier series, an owner from creation, a preserved original receipt time and source, a conversion decision kept as a link with a reason, and a required reason on referral and closure. The "safe portal instructions" clause of the section 01 acceptance check belongs to design doc 06. |
| CAS-01 | B | The baseline complaint lifecycle (new, in progress, referred, awaiting information, resolved, closed) is the seeded workflow definition for the complaint kind. Reopening writes a new decision row and never overwrites the prior outcome. |
| CAS-03 | P | One complaint links to many investigations, audit issues or protection matters through `record_link`. Links carry a reason and convey no access and no closure. A link is absent from every response when the viewer cannot read its far end, and a consolidated record is indistinguishable from an ordinarily closed one for such a viewer. |
| CAS-04 | P | A responding institution is a party with a role scoped to one matter (decision 17). An `institution_request` record carries the approved extract, receipt, assigned responder, due date, response, files and follow-up. Its audience is one party, resolved from the external user's `party_account`, never the case. |
| CAS-05 | P | Decision, notice and remedy are three distinct records with their own evidence. A remedy carries a team owner, a due date, a clock and delivery evidence. Closure requires a notice or a documented exception and lists unresolved remedies. |
| CAS-06 | P | Record model only: a revised decision is a new decision row that supersedes the earlier one and the review request that caused it is a record; the earlier row is never updated. Configured periods, the separate reviewer and admissibility handling are design doc 04. |
| RTE-03 | B | Transfers are append-only ownership history rows with previous and new owner, reason, actor and time; the owner columns on the record are a cache of the latest row. |
| ORG-01 | B | Organization units form a tree with kinds, accountable managers and effective dates. Users belong to units through effective-dated memberships. Cycles are rejected. Historical assignments survive a move or closure because records reference stable unit identifiers and unit and membership history is append-only. |
| ORG-02 | B | Classifications are versioned per tenant. A record stores the classification codes and the taxonomy version it was classified under, so labels never change under a record. A version cannot be published while any entry maps to a retired or ended lead unit. |
| ORG-04 | P | A record stores the form version used at submission and its field values are validated against that version. Fields used in active rules or history cannot be deleted. |
| ORG-06 | P | Record model only: merge and split are links of type `merged_into` and `split_from` with the confirming actor; nothing is deleted; a mistaken link is end-dated with a reason. Duplicate suggestion within permitted scope and the confirming authority are design doc 06. |
| ANO-05 | P | Identity is a separate record from the party. A party may have no identity record. Identity access is a separate policy decision from case access, scoped to the matter, and every reveal, including a reveal through audit history, is an `identity_disclosure` row and an audit event. |
| ANO-06 | P | A party's display label is system-generated for confidential, pseudonymous and anonymous identity modes, so no revealing text reaches notifications, previews, exports or filenames. |
| INV-02 | P | Allegations belong to an investigation. Subjects, witnesses, sources and exhibits attach to an allegation. A conclusion is stored per allegation and subject pair, and every subject is also a party role, so the implication restriction sees it. |
| INV-04 | P | An exhibit has its own identifier series, a protected original, derivative versions and an append-only custody log. Reading a derivative does not grant the original. |
| ETH-04 | P | Safeguards belong to a protection request, which is its own case with its own owner and lifecycle. Closing the matter it was linked from does not touch it. |
| AUD-01 | P | Record model only: a de-identified trend referral is its own record with its own policy; its links to source complaints are visible only to viewers who may read both. Planning records (auditable entities, risk assessments, annual plan) are the phase 4 audit design doc. |
| AUD-03 | P | A finding belongs to an engagement, keeps draft, response and final versions as separate rows, and links to evidence through `evidences` links from exhibits or files. |
| AUD-04 | P | An action belongs to a recommendation, has its own identifier series, owner, due date, evidence and verification outcome, and its own clock, so it escalates independently. |
| REP-02 | B | The audit event record is defined here: actor, time, action, object, result and prior values, append-only (ADR 0003). Views are events, including views of the audit log itself. Prior values of sensitive fields are kept under their own access rule; secrets are never written. |
| OPS-07 | P | Record model only: `preservation_hold` names a record and its authorizer and release; holds cover a record's children by parent chain. The retention path is design doc 02. |
| WFL-06 | P | Pinning only: a workflow instance pins the definition version it runs; completed instances are retained with that version. Validation, approval, rollback and migration mapping are design doc 04, and the register row stays with that document. |

Requirements in these sections that this document does not cover (CAS-02 workspace, INV-01, INV-03, INV-05, INV-06, ETH-01 to ETH-03, ETH-05, ETH-06, AUD-02, AUD-05, AUD-06, REP-03) belong to the module design documents of phases 3 to 5. They will extend the record kinds defined here and must not add a second owner rule, identifier scheme or link mechanism.

## Concepts and vocabulary

- **Record.** Anything that has an identifier, an owner rule and a history. Record types, which is also the `record_type` check constraint: communication, intake, case, allegation, exhibit, file, finding, recommendation, action, decision, notice, remedy, safeguard, extract, institution_request, trend_referral, party, identity. Every record row has `tenant_id` and a `uuid` primary key. The record types the spec names for distinct identifiers (receipts, complaints, specialist cases, files, actions) and decisions also carry a **display identifier**; the others are cited through their parent's display identifier and an ordinal, for example `INV-2026-0007/A2` for the second allegation of an investigation.
- **Display identifier.** The human-readable identifier such as `CMP-2026-000045`. It comes from an identifier series and is what users, letters and reports show. The `uuid` is never shown outside the API (ANO-02 forbids exposing internal identifiers to anonymous reporters; we extend that to everyone).
- **Identifier series.** A per-tenant counter with a format. Receipts, complaints, each specialist case kind, exhibits, files, actions and decisions have distinct series (section 22, INT-04).
- **Communication.** One inbound or outbound message on any channel: an email with its attachments, a web form submission, a hotline note typed by an officer, a letter scanned at reception, a reply sent from the platform.
- **Intake.** The platform's record of receiving a report. It owns the receipt identifier and the screening outcome. It is not a case.
- **Case.** A matter with an accountable owner, a lifecycle and its own access policy. Kinds: complaint, investigation, advisory matter, protection request, audit engagement. The spec's word for an audit case is engagement; we use the same word in the user interface and keep it as a case kind in the schema so it shares ownership, workflow and linking.
- **Team.** An organization unit or a group of the tenant. The `team` table has one row per unit and per group, with its own identifier, so that one foreign key can name either.
- **Owner.** The accountable team for a record. An **assignee** is the individual officer currently working it, optional. **Supporting teams** help and are listed; they are not owners.
- **Party.** A person or institution that appears in a matter. A party has roles, each scoped to one matter or one allegation. An **identity** is a separate record holding personal details that only custodians may read, disclosed per matter. A **party account** maps an external user (a responder at an institution, a representative) to its party.
- **Extract.** An approved, reviewed subset or redaction of a record, stored as its own record with an audience. Extracts are how anything leaves the circle of people who may read the source.
- **Link.** A row stating that record A relates to record B for a stated reason, created by a named actor at a time. It can be end-dated. It conveys no rights and no closure.
- **Lifecycle.** The primary workflow instance of a record. Each managed record has exactly one active primary lifecycle and may have independent approval, task and clock instances.
- **Version.** Taxonomies, forms, identifier formats, workflows and policies are published in numbered versions; a record pins the version it was created or classified under. The organization tree is not versioned: it is continuous with effective dates and append-only history.

## Design

### Entity overview

```mermaid
erDiagram
  TENANT ||--o{ ORG_UNIT : has
  TENANT ||--o{ GROUP : has
  ORG_UNIT ||--|| TEAM : "is a"
  GROUP ||--|| TEAM : "is a"
  ORG_UNIT ||--o{ ORG_UNIT_MEMBERSHIP : "users with effective dates"
  TENANT ||--o{ IDENTIFIER_SERIES : has
  COMMUNICATION }o--o{ INTAKE : "link: produced"
  COMMUNICATION }o--o{ CASE : "link: updates"
  INTAKE }o--o{ CASE : "link: converted_to | supports"
  CASE }o--o{ CASE : "link: initiated | related | merged_into | split_from"
  CASE ||--o{ PARTY_ROLE : has
  ALLEGATION ||--o{ PARTY_ROLE : "subject, witness, source"
  PARTY ||--o{ PARTY_ROLE : holds
  PARTY o|--o| IDENTITY : "may have"
  PARTY ||--o{ PARTY_ACCOUNT : "external users"
  IDENTITY ||--o{ IDENTITY_DISCLOSURE : "per matter"
  CASE ||--o{ ALLEGATION : "investigation has"
  ALLEGATION ||--o{ ALLEGATION_SUBJECT : "conclusion per subject"
  ALLEGATION }o--o{ EXHIBIT : "link: evidences"
  FINDING }o--o{ EXHIBIT : "link: evidences"
  EXHIBIT ||--o{ EXHIBIT_VERSION : "original and derivatives"
  EXHIBIT ||--o{ CUSTODY_EVENT : logs
  CASE ||--o{ FINDING : "engagement has"
  FINDING ||--o{ RECOMMENDATION : has
  RECOMMENDATION ||--o{ ACTION : has
  CASE }o--o{ TREND_REFERRAL : "link: planned_from (engagement side)"
  TREND_REFERRAL }o--o{ CASE : "link: derived_from (complaint side)"
  CASE ||--o{ DECISION : has
  DECISION ||--o{ REMEDY : has
  DECISION ||--o{ NOTICE : "communicated by"
  CASE ||--o{ INSTITUTION_REQUEST : "bank response"
  INSTITUTION_REQUEST ||--|| EXTRACT : sends
  CASE ||--o{ SAFEGUARD : "protection request has"
  CASE ||--|| WORKFLOW_INSTANCE : "one active primary"
  CASE ||--o{ CLOCK : has
  CASE ||--o{ TASK : has
  TEAM ||--o{ CASE : owns
  PRESERVATION_HOLD }o--o{ CASE : holds
```

The diagram shows the shape. The rules below are what matter.

### Identifiers

Every record row has a `uuid` primary key, generated by the application as UUID version 7 so inserts stay index-local. It is the foreign key everywhere. It appears in API paths but never in the user interface, letters, exports for the public or the anonymous mailbox.

Records of the types below also have a display identifier allocated from an identifier series when the record is created. It is unique per tenant, never reused, and never changes, including after a merge, a transfer or a reclassification.

Identifier series are rows in `identifier_series`, one per tenant and record type, with a format template and a counter. The platform ships these series. The tenant may change the prefix and the reset rule before the first record exists; after that the format is frozen for that series.

| Series | Record | Default format | Note |
|---|---|---|---|
| receipt | intake | `RCPT-YYYY-NNNNNN` | INT-04 receipt ID. One per intake. |
| complaint | case, kind complaint | `CMP-YYYY-NNNNNN` | INT-01 complaint reference. Issued on registration. |
| investigation | case, kind investigation | `INV-YYYY-NNNN` | |
| advisory | case, kind advisory matter | `ADV-YYYY-NNNN` | |
| protection | case, kind protection request | `PRT-YYYY-NNNN` | |
| engagement | case, kind audit engagement | `ENG-YYYY-NNNN` | |
| exhibit | exhibit | `EXH-YYYY-NNNNNN` | INV-04 evidence ID. |
| file | file | `FILE-YYYY-NNNNNNN` | Section 22 "files". Cited in custody events, exports and manifests. The stored object name is the `uuid`, never the display identifier or the original filename (ANO-06). |
| action | action | `ACT-YYYY-NNNNNN` | AUD-04. |
| decision | decision | `DEC-YYYY-NNNNNN` | Lets a letter cite a decision without citing the case. |

Communication, party, identity, allegation, finding, recommendation, remedy, notice, safeguard, extract, institution request and trend referral have no series. They are cited as parent display identifier plus ordinal, and they carry the `uuid` for the API.

Allocation locks the series row (`SELECT ... FOR UPDATE`) inside the same transaction that inserts the record, so two concurrent registrations get two numbers and a rolled-back registration leaves a gap. Gaps are allowed and documented. Postgres sequences are not used because they are not tenant-scoped and are not covered by row-level security (ADR 0004).

The anonymous reporter's reference (ANO-02) is not a display identifier. It is a random value with its own table, mapped to the intake inside the platform, and is specified in design doc 06. Nothing in this document is shown to an anonymous reporter.

### Communication

A communication is one message on one channel. Its original is kept exactly as received: for email, the raw message and every attachment as files; for a form, the submitted payload and the form version; for a hotline call or a letter, the officer's record and any scan. The original is never edited (COM-01). Extracts and redacted working copies are `extract` rows that reference the original (COM-06, ANO-06).

A communication has a direction (inbound or outbound), a channel binding (INT-02), the received or sent time, the sender and recipients as recorded by the channel, a deduplication key made of the source and the channel's stable message identifier (COM-03), and a `disposition`: `produced_intake`, `updated_matter`, `excluded`, or `pending`. An excluded communication carries the exclusion reason and the deciding actor. The disposition is set once by a screening decision and recorded in the audit log; a later correction writes a new disposition and keeps the earlier one in history.

An outbound communication is created in the `pending` delivery state in the same transaction as the business change that causes it, together with an outbox row carrying a stable execution ID; the worker sends it and records the delivery result on the communication (RUN-01, RUN-02, design doc 04). Nothing in this model sends inline.

A communication relates to other records only through links. `produced` points at the intake it created. `updates` points at the case or intake it was attached to. One intake can have many `produced` or `updates` communications (section 22: one intake can include several messages). One communication may be split across several cases by several `updates` links, each exposing only its approved extract (COM-06).

Owner rule: the channel's screening team owns the communication from receipt. When the communication is attached to exactly one matter, ownership transfers to that matter's owner through the ownership history. When it is split across several matters, ownership stays with the screening team, and each matter reaches the message only through its extract. A communication therefore always has exactly one owner.

### Intake

An intake is created when the platform accepts a report: a staff registration (INT-01), an external submission (INT-03), an email that passed screening, or an officer's own inquiry (INT-05). It gets a receipt identifier, an owner (the channel's screening team), a `received_at` equal to the original receipt time of the source communication, and a `source` that names the channel and the identity mode. These three never change (INT-04).

Its lifecycle is a workflow instance with the seeded states `received`, `screening`, `awaiting_details`, `converted`, `referred`, `closed`. The transitions to `referred` and `closed` require a reason (INT-04). Screening results (ORG-05: jurisdiction, completeness, duplication, urgency, risk of harm, preservation needs, potential conflicts) are typed fields on `intake_screening`, one row per screening pass, with the reviewer and rationale.

Conversion creates one or more cases and one `converted_to` link per case, with the conversion decision as the link reason. Conversion to exactly one case also transfers the intake's ownership to that case's owner through the ownership history, as for a communication attached to one matter, so the case handler reads the intake under the same owner-based grant and no link has to convey rights (CAS-03, design doc 03 "Child records"); an intake converted to several cases stays with the screening team (decision 58). Several intakes can point at one case with `supports` links (section 22). Closing an intake changes only the intake's state. It cannot delete or close a case, because the case is a separate record whose lifecycle is its own, and links never propagate closure.

A registered complaint counts immediately (INT-04): the complaint case is created in the same transaction as the intake when the channel is configured to register directly, before screening is complete. The case's `registered_at` equals the intake's `received_at`.

### Case

One table, `case`, holds what every kind of case shares: identifiers, kind, owner, assignee, state, protection level, classification, form version, registration time, and the accountable organization context. One detail table per kind holds what only that kind needs (`case_complaint`, `case_investigation`, `case_advisory`, `case_protection`, `case_engagement`). Links, policies, workflows, clocks, tasks, parties and audit all address the shared row, so a new kind adds a detail table and nothing else. Channel and identity mode belong to the intake, not the case; a case may have several intakes. Deadlines belong to clocks.

Rules for every case:

- **One accountable owner at a time.** `owner_team_id` is `NOT NULL` and references `team`. `assignee_user_id` is optional. Both change only through `ownership_history`, an append-only table with previous owner, new owner, reason, actor and time (RTE-03). The current values on the case row are a cache of the latest history row and are written in the same transaction.
- **Supporting teams** are rows in `case_supporting_team` with a role word and effective dates. They are visible as a case attribute. Whether a supporting team member may read the case is a policy question answered by the policy engine from that attribute; the row itself grants nothing.
- **Own reference, own policy, own outcome.** The display identifier, the protection level, the named-member roster for protected cases, the classification and the decisions all live on or under this case. Nothing is inherited from a linked case.
- **Protection.** `protection` is `ordinary` or `protected`. A protected case has a `case_roster` of approved named members with their permitted duties (POL-03). The roster is a case attribute that the policy engine reads; its mechanics are in design doc 03. A missing or unreadable roster means nobody is on it.
- **Lifecycle.** `state` is the current state name from the case's primary workflow instance, cached on the row. Each state in a published workflow definition maps to one of six fixed `status_class` values: `new`, `active`, `waiting`, `referred`, `resolved`, `closed`. Reporting, clocks and lists use `status_class`, so a tenant can rename or add states without breaking measures. A closed case also carries `closure_class` (`resolved` or `administrative`), `closure_reason` and `closed_at`, written by the closing transition; REP-04 separates administrative closure from resolution by `closure_class`, never by guessing from the decision.
- **Closure gate (CAS-05).** A transition into a `closed` state with `closure_class = resolved` is refused unless the current decision has a notice or a documented exception, and the transition's explanation lists every remedy without delivery evidence and every open obligation. The gate is part of the seeded complaint workflow; the records it reads are defined here.
- **Administrative closure (REP-04, INT-04, ORG-06).** A transition into a `closed` state with `closure_class = administrative` needs no decision. It requires a `closure_reason` from the tenant's controlled list (seeded: `withdrawn`, `duplicate`, `merged`, `out_of_jurisdiction`, `no_response`, `transferred_out`), a closing authority and a comment, and it is refused while any remedy of the case lacks delivery evidence unless a documented exception is recorded, so an administrative closure cannot be used to walk away from an undelivered remedy. A merge (ORG-06) closes the source administratively with reason `merged`. The detailed reason is optional for every administrative closure except when the tenant's list marks it required, so a response without one is not a signal (see "Links", hidden existence).
- **Classification.** `classification` holds type, subject, priority, category and subcategory codes together with `taxonomy_version_id` (ORG-02). A reclassification writes a new `case_classification` history row and updates the cache; the previous codes and version stay readable, so an old record keeps its historical labels after the category is retired (section 04 acceptance check).
- **Form version.** `form_version_id` and `field_values` (typed by that version) are stored at submission and on every later edit (ORG-04). Field definitions used in active rules or in any stored values cannot be deleted; they are retired.

The baseline complaint workflow seeded for every tenant has the CAS-01 states: `new`, `in_progress`, `referred`, `awaiting_information`, `resolved`, `closed`, with `reopened` as a transition back to `in_progress` that requires a reason and authority. The spec's "preserve the previous outcome" is met by the decision model below: reopening never edits a decision.

Own inquiries (INT-05) are complaint cases with `origin` set to `proactive`, the authorizing officer and the basis recorded, and no complainant party. Nothing fictitious is created.

### Party, role, identity and account

A `party` is a person or an institution as it appears to the tenant. It has a kind (`person`, `institution`), an optional link to a staff `user` row when the party is an employee, an `identity_mode`, and a `display_label`. For `authenticated` and `identified` modes the label is the name as registered. For `confidential`, `pseudonymous` and `anonymous` modes the label is generated by the platform (for example `Reporter 1`), never typed by the reporter or the officer, so no revealing text can reach notifications, previews, exports or filenames (ANO-06).

A `party_role` binds one party to one matter (a case or an intake) or to one allegation in one role: complainant, representative, registering officer, witness, source, subject, implicated officer, responding institution, responder, verifier, and so on. Roles are a controlled list per tenant. A party can hold different roles in different matters and more than one role in one matter (section 22). Subjects, witnesses and sources of an allegation are party roles on the allegation itself, so they are tracked separately from the investigation's parties (INV-02); documentary sources are exhibits linked with `evidences`. Role rows have effective dates and are never deleted.

An `identity` row holds the personal details of a party: names, contact details, employee number, documents. It is a separate record with its own policy decision (ANO-05, section 10 field policy): investigators read the party and its role and see the identity masked; an identity custodian may reveal it with an approved purpose. Disclosure is scoped to a matter: `identity_disclosure` records the identity, the matter (`record_type`, `record_id`), the authority, the purpose, the recipient, the extent and the time, and the policy engine's reveal decision is taken for that matter alone, so a reveal authorized where the person is a complainant says nothing about the matter where the same person is a witness (section 22 Party row). Every disclosure is also an audit event. A party with no identity row is an anonymous source. A reporter who identifies themselves later gets an identity row added; the original party row and the communications are not rewritten. Identity values live only in `identity` and `identity_history`; the audit log never stores them (see "Audit event").

A `party_account` maps an external `user` (kind `external`, authenticated through the tenant's external sign-in option of design doc 06) to one party: a responder at a responding institution, a representative, a verifier from outside the tenant. External users have no organization unit and no group memberships; their only route to any record is a policy grant whose audience is their party (design doc 03). Staff parties are linked through `party.user_id` instead.

Party and identity have no process owner. They are reference records whose custodian is the tenant's configured identity custodian group; that group is the only audience with a reveal grant in the seeded policy (design doc 03).

**Staff subjects and implication (T4).** When a party of kind `person` is recorded as a member of staff in the role `subject` or `implicated_officer`, on a case or on an allegation, the registering officer must either select the user account or record explicitly that the person is not a platform user. A staff subject without a user account match is flagged and the matter is routed only to the restricted screening queue (DET-02) until the identity custodian resolves it, because the implication restriction of the policy engine can exclude only users it can name. Declared conflicts name users directly. The policy engine's implication set for a user and a case is: unended party roles `subject` or `implicated_officer` on the case or on any of its allegations whose party links to the user, plus unended conflict declarations naming the user and the case or any party of the case (design doc 03).

The responding institution of CAS-04 is a party of kind `institution` with the role `responding_institution` on one case. What it may see is the set of `institution_request` records addressed to it, each carrying one extract with that party as its sole audience, never the case row. The person who answers is an external user whose `party_account` maps to a party with role `responder` on that request, or to the institution party itself.

### Extracts and institution requests

An `extract` is a reviewed subset or redaction of a source record: the source (`record_type`, `record_id`), the approved content (a file or structured fields), the approver, the time, and exactly one audience, which is either a party (an institution or a representative) or a record (the matter a split message was attached to). Extracts are how anything leaves the circle of people who may read the source (COM-06, ANO-06, CAS-04, RTE-06, ETH-05). They are records with their own policy attributes; reading an extract grants nothing on the source. An external subject reads an extract when the party of their `party_account` is the audience party or holds role `responder` on the institution request that carries the extract.

An `institution_request` belongs to one complaint and one responding institution party and records the approved questions and the extract sent, the sent time, the receipt acknowledgement, the responder party assigned by the institution, the due date and its clock, the response as an inbound communication, response files, and follow-up requests (CAS-04). Sending it is an outbound communication through the outbox. It is owned by the complaint's owner team. The institution's portal lists only institution requests whose audience party is the party of the signed-in external user, so one institution cannot see another's data.

### Allegation and exhibit

An `allegation` belongs to one investigation case and states the allegation, the applicable rule and the events. `allegation_subject` holds one row per allegation and subject party, and that row carries the conclusion and rationale for that pair (INV-02, section 22). An `allegation_subject` row exists only together with a `party_role` of role `subject` on the same allegation; the `parties.addRole` interface writes both in one call, so no subject can exist that the implication restriction cannot see (T4). Witnesses and sources are party roles on the allegation. Evidence attaches through `record_link` of type `evidences` from an exhibit or a file to an allegation, with `supporting` or `contrary` as the reason.

An `exhibit` has its own identifier series and records source, collector, collection time, original location, integrity hash and restrictions (INV-04). `exhibit_version` rows hold the original (version 0, immutable, the protected original) and derivatives such as redacted copies or transcripts, each with its own file and its own policy attributes. A derivative references its parent version. Access to a derivative is decided on the derivative's attributes; it never implies the original (section 22). `custody_event` is append-only: receipt, transfer, access, copy, verification, release, disposal, each with actor, purpose and, for transfers, the previous and new custodian team. Reading an original writes a custody event and an audit event in the same transaction. The exhibit's owner is its current custodian team; a transfer writes the custody event and the ownership history row together.

Files (`file`) are the storage records: display identifier, `storage_key` (the object path under the tenant prefix, built from the `uuid`), size, content type, content hash, `content_key_wrapped` (the per-object encryption key wrapped under the tenant data key, design doc 02), `data_key_version` and data classification. Communication attachments, exhibit versions, delivery evidence, extracts and exports all reference `file` rows. A file's metadata is immutable except `content_key_wrapped` and `data_key_version`, which key rotation rewrites. A file is owned by the record that references it; it is never shared between tenants and never between exhibit versions.

### Engagement, finding, recommendation, action

An audit engagement is a case of kind `audit_engagement`. A `finding` belongs to one engagement and links condition to criteria, evidence, cause, effect and severity; evidence is attached through `evidences` links from exhibits or files to the finding (AUD-03). Its draft, management response and final text are separate `finding_version` rows (AUD-03). A `recommendation` belongs to one finding. An `action` belongs to one recommendation, has its own identifier series, an accountable owner team and owner officer, a due date, dependencies on other actions, milestones, evidence files and a verification outcome written by a verifier who is not the implementer (AUD-04, AUD-05; the separation is enforced by the workflow transition check of IAM-06). An action has its own clock, so it escalates when overdue whether or not the engagement is closed (AUD-04). Approved extensions are rows under the action with authority and reason.

### Trend referral

A `trend_referral` is a record owned by the audit planning team: a de-identified summary of complaint trends (counts by classification, period and unit, with small groups suppressed under REP-05), the preparer, the approver and the time (AUD-01). It has its own policy attributes, so auditors read it without any grant on the complaints behind it (section 15: planning without routine access to investigation files). Its owner is fixed at creation. Two link types connect it: `derived_from` from the referral to each source complaint, and `planned_from` from an engagement to the referral it was planned from. Both follow the general rule: a link is shown only to a viewer who may read both ends. An auditor with no complaint grant sees the referral and the `planned_from` link and no `derived_from` link; a reviewer who holds read on both complaints and referrals sees the `derived_from` links from either side. The seeded policy grants `read` on `trend_referral` to the audit planning group and the designated supervisors group (design doc 03).

### Decision, notice, remedy

A `decision` belongs to one case and records outcome code, reasoning, approving authority and time (CAS-05). Decision rows are immutable. A reconsideration or appeal (CAS-06) writes a new decision with `supersedes_decision_id` pointing at the prior one and the review request that caused it. The case's current decision is the newest non-superseded row. Reopening a complaint (CAS-01) references the prior decision and leaves it in place. A decision's owner is the approving authority's team; it never changes.

A `notice` is the outbound communication that communicated a decision, created with its outbox row in the transaction that records the decision's communication step; a documented exception row stands in when no notice is sent (CAS-05). A `remedy` belongs to a decision and has a type, an owner team and owner officer, a due date, a clock, and delivery evidence as files with a delivered-at time and the verifying actor. Unresolved remedies are what the closure gate lists.

### Protection request and safeguard

A protection request is a case kind with its own owner, lifecycle and roster. A `safeguard` belongs to it and records the interim measure, authorized implementer, review date, safe check-in schedule, closure authority and outcome (ETH-04); it is owned by the protection request. The protection request is usually linked from an investigation or complaint with an `initiated` link. That link carries the reason and nothing else: closing or restricting the originating matter does not change the protection request, its safeguards or its scheduled check-ins.

### Preservation holds

A `preservation_hold` names a record (`record_type`, `record_id`), the reason, the authorizing officer, the time placed, and, once released, the releasing authority, reason and time (OPS-07). A hold covers the named record and its children by parent chain: for a case, its allegations, exhibits and their versions and files, decisions, notices, remedies, findings, recommendations, actions, safeguards, institution requests and the extracts and files under them. Records reached only through a link (communications and intakes attached to the case, linked cases) are not children: a link conveys no closure and no hold either. When a hold is placed on a case the platform offers to place separate holds on the communications and intakes linked to it at that moment, each its own hold row, so the delete guard of design doc 02 only ever follows parent chains. Placing and releasing a hold are audit events; placing requires the `place_hold` capability and release requires `release_hold`, with the releasing authority and reason recorded (design doc 03).

### Links

`record_link` is the only mechanism for relating two records of any type.

| Column | Meaning |
|---|---|
| `from_type`, `from_id` | The record the link starts at. |
| `to_type`, `to_id` | The record it points to. |
| `link_type` | One of the controlled types below. |
| `reason` | Required free text or coded reason. |
| `created_by`, `created_at` | Who made the link and when. |
| `ended_at`, `ended_by`, `end_reason` | Set when the link is corrected or withdrawn. Rows are never deleted (ORG-06). |

Link types and the direction they are written in:

| Type | From | To | Used for |
|---|---|---|---|
| `produced` | communication | intake | The message that created the intake (section 22). |
| `updates` | communication | intake or case | A message attached to an existing matter, with the approved extract. |
| `converted_to` | intake | case | Conversion decision (INT-04). |
| `supports` | intake | case | A further intake that supports an existing case. |
| `initiated` | case | case | A complaint that opened an investigation, audit issue or protection matter (CAS-03). |
| `related` | case | case | A connection with a stated reason and no process meaning. |
| `merged_into` | case or intake | case or intake | Safe consolidation (ORG-06). The source keeps its identifier and parties. |
| `split_from` | case | case | A matter split out of another (ORG-06). |
| `evidences` | exhibit or file | allegation or finding | Reason is `supporting` or `contrary` (INV-02, AUD-03). |
| `derived_from` | trend referral | case (complaint) | The complaints a de-identified referral was built from (AUD-01). |
| `planned_from` | case (engagement) | trend referral | The referral an engagement was planned from (AUD-01, section 22 scenario 2). |

Four rules apply to every link:

1. **No rights.** A policy decision on a record considers only that record's own attributes, the subject and the context. The existence of a link to a record the subject may read never makes the far record readable, and no policy operator walks links (POL-01 has none).
2. **No closure.** Closing, merging, restricting or holding one end changes nothing on the other end. Every end keeps its own workflow instance, clocks, decisions and holds.
3. **Hidden existence.** A link is included in a response only when the viewer holds a read grant on both ends. Otherwise the link is absent, not shown as restricted. Counts of related matters are computed over links whose far end passes the viewer's predicate (POL-05, CAS-03, fixture T6). A merged source is shown to such a viewer exactly as an administratively closed record: the ordinary closed state (no state named `merged` exists in any seeded or tenant workflow, and the state mapping refuses one), `closure_class = administrative`, its own last decision if any, and no `closure_reason`, no consolidation note and no target. The `closure_reason` value `merged` and the `merged_into` link appear only to viewers who may read the target: a built-in field rule in design doc 03 hides (removes, rather than masks) `closure_reason` when it is `merged` and the target fails the viewer's predicate, and a detailed reason is optional on administrative closures, so its absence is not a signal. Filtering a link out is not a denial and writes no audit event; a direct request for the far record is a denial and does.
4. **Never deleted.** A wrong link is end-dated with a reason and remains in history (ORG-06).

### Ownership

Every record type has an owner rule. Process records have an accountable team, a `team` row, `NOT NULL` from the moment the record exists, and may also have one assignee. Changes go through the append-only `ownership_history` with previous owner, new owner, reason, actor and time. The row columns are a cache written in the same transaction as the history row. Child records are owned by their parent and have no owner columns of their own. Configuration and reference records have no process owner.

| Record | Owner at creation | Changes by |
|---|---|---|
| communication | the channel's screening team | transfer to the matter's owner when attached to exactly one matter; stays otherwise |
| intake | the channel's screening team | transfer to the case's owner on conversion to exactly one case; stays otherwise; reassignment with reason |
| case | the routing result or the registering officer's unit (RTE-01), never empty: unmatched work goes to the owned central queue, which is an organization unit | transfer with reason (RTE-03), referral acceptance (RTE-06) |
| exhibit | the collector's team | custody transfer |
| file | the record that references it | with that record |
| action | named accountable team and officer | reassignment with reason |
| decision | the approving authority's team | never |
| remedy | named team and officer | reassignment with reason |
| institution request | the complaint's owner team | with the complaint |
| trend referral | the audit planning team | never |
| allegation, allegation subject, finding, finding version, recommendation, safeguard, notice, review request, extract, exhibit version, custody event | owned by the parent record | with the parent |
| party, identity, identity disclosure, party account | reference records, no process owner; custodian is the identity custodian group | configuration |
| org unit, org unit membership, team, group, taxonomy version, form version, identifier series, preservation hold | tenant configuration, no process owner; changed by administrators with the matching capability | configuration |
| workflow instance, clock, task | owned by the record they belong to | with the record |
| audit event | nobody; readable under the audit capabilities only | never |

Supporting teams and reviewers are not owners. A record never has two owners and never has none.

### Organization tree, teams and taxonomy

`org_unit` rows have a kind (directorate, department, unit, branch), a parent, an accountable manager, and effective dates (ORG-01). The tree is stored as an adjacency list plus a maintained closure table (`org_unit_closure`, including each unit as its own ancestor at depth 0) so hierarchical membership tests in policies compile to one join from the owner team to the closure (POL-01, design doc 03). A trigger rejects a parent change that would create a cycle. Moving or closing a unit writes a new `org_unit_history` row with the effective date; records keep their unit references, and the label and position of a unit at a record's relevant time are resolved against history. Retiring a unit is forbidden while it owns open records.

`org_unit_membership(user_id, org_unit_id, role, is_primary, effective_from, effective_to)` records which users belong to which unit and when (ORG-01 "users ... with effective dates"). A user has one primary unit at a time, which is what the policy engine's `user.unit`, `user.unit_ancestors` and `user.directorate` read (design doc 03), enforced by a partial unique index on (`tenant_id`, `user_id`) `WHERE is_primary AND effective_to IS NULL`; changing the primary unit end-dates the old row and inserts the new one in one transaction, and a future-dated primary is inserted with its `effective_from` only once the current one is end-dated to that instant. Rows are end-dated, never deleted, so a past assignment is always reconstructible.

`team` has one row for every organization unit and every group, with its own `id`, a `kind`, and the matching `org_unit_id` or `group_id`, maintained by trigger on insert. Owner columns reference `team`, so a real foreign key names either kind. A unit-subtree test on a record joins `team` to reach `org_unit_closure`; for a group-owned team the join finds no unit and the test is false, never unknown-as-grant (design doc 03). The owned central queue (RTE-01) and the restricted duty queue (RTE-04) are organization units, so the directorate grant of IAM-01 reaches or excludes them like any unit. Groups (`group`, `group_membership`) are separate from organization units (section 04: reporting lines, security groups and assignment are independent) and are specified in design doc 03.

`taxonomy_version` holds a published set of complaint types, subjects, priorities, categories and subcategories with their lead directorate and supporting unit mappings (ORG-02). Publication is refused while any entry's lead unit is retired, ended or missing, so every published classification has an active responsible unit (ORG-02). Records store codes plus the version. A new version is published whole; the old version stays readable for every record that pins it.

Labels for units, classifications, roles and states are stored as a map of language code to text, where the language codes are the tenant's enabled languages (decision 24).

### Workflow instance, clock, task

These records belong to design docs 04 and 05. Here they are only placed.

- `workflow_instance` has `record_type`, `record_id`, `definition_version_id`, `current_state`, `is_primary`, `version` (optimistic lock) and `completed_at`. A partial unique index on (`record_type`, `record_id`) where `is_primary` and `completed_at is null` enforces one active primary lifecycle per record (section 22). Completed instances are retained with their definition version (WFL-06).
- `clock` has `record_type`, `record_id`, `kind` (acknowledgement, resolution, stage, referral, action), `policy_version_id`, `calendar_version_id` (SLA-06) and state. Clocks belong to the record they measure, not to the workflow instance, so transfer and reopening rules can preserve elapsed time (SLA-05).
- `task` has `record_type`, `record_id`, the workflow instance that raised it, assignee or team, due date and completion history (WFL-04).

### Audit event

`audit_event` is the append-only log of ADR 0003: `tenant_id`, `actor` (user, service or channel), `acting_for` (delegation, IAM-05), `at`, `action` (view, create, update, assign, transfer, close, reopen, reveal, search, export, deny, sign_in, read_audit, ...), `object_type`, `object_id` (null for lists), `list_filter_hash`, `result` (allowed, denied, failed), `prior_values`, `new_values`, `sensitive_values`, `correlation_id`, `policy_version_id`, `subject_snapshot_hash` and `explanation` (design doc 03). Views of a record are events. Denials are events. Reading audit events is itself an event of action `read_audit`. It is partitioned by month and has no update or delete grant for the application role.

Prior and new values are kept for every audited field, because REP-02 requires prior values to be preserved. The audit writer takes the column classification comments that design doc 02's checklist requires as its allow-list: columns classified `secret` (the anonymous mailbox secret, credentials, session tokens, key material) are never written, and a column with no classification is treated as secret (REP-03, ANO-02). Columns classified `sensitive` go to the `sensitive_values` column, which only the `read_audit_sensitive` capability may read; the ordinary `read_audit` capability sees a marker. Columns classified `identity` are not written to the audit event at all: the identity's prior values are in `identity_history`, the event stores the `identity_history` row reference, and reading those values is an identity reveal that goes through the custodian path and writes an `identity_disclosure` row scoped to the matter (ANO-05). Audit access is a policy grant on resource type `audit_event` and is denied by default (REP-02 "Restrict audit access").

### Retention classes

Every table in this document belongs to one of these retention classes (design doc 02 checklist line 10, OPS-07). The retention catalogue sets the period and trigger per class and record type.

| Class | Tables | Disposed |
|---|---|---|
| case-bound | `case` and its detail, roster, supporting team and classification tables; `allegation`, `allegation_subject`, `exhibit`, `exhibit_version`, `custody_event`, `finding`, `finding_version`, `recommendation`, `action`, `action_extension`, `decision`, `notice`, `remedy`, `review_request`, `institution_request`, `safeguard`, `extract`, `file`, `record_link`, `ownership_history`, `party_role`, `workflow_instance`, `clock`, `task` | with the case or parent record, on the case's retention trigger, never under a hold |
| intake-bound | `intake`, `intake_screening`, `communication` and its history, `trend_referral` | on their own trigger; a communication attached to a case follows the longer of the two |
| reference | `party`, `party_account`, `identity`, `identity_history`, `identity_disclosure` | when no retained record references them |
| audit | `audit_event` | on the audit schedule, by month partition after row-level verification (ADR 0003) |
| configuration | `identifier_series`, `org_unit`, `org_unit_history`, `org_unit_closure`, `org_unit_membership`, `team`, `taxonomy_version`, `taxonomy_entry`, `form_version`, `preservation_hold` | life of the tenant |

### Module ownership

ADR 0001 requires each module to own its tables and expose a typed interface. Ownership of the tables in this document:

| Module (package) | Tables |
|---|---|
| `core` (Core track) | `identifier_series`, `org_unit`, `org_unit_history`, `org_unit_closure`, `org_unit_membership`, `team`, `group` and membership tables, `taxonomy_version`, `taxonomy_entry`, `form_version`, `party`, `party_role`, `party_account`, `identity`, `identity_history`, `identity_disclosure`, `record_link`, `ownership_history`, `preservation_hold`, `file`, `extract`, `audit_event`, policy tables |
| `cases` (Workflow track) | `case`, `case_complaint`, `case_roster`, `case_supporting_team`, `case_classification`, `decision`, `notice`, `remedy`, `review_request`, `institution_request` |
| `workflow`, `tasks`, `clocks` | `workflow_instance` and history, `task`, `clock` |
| `intake`, `mail` | `intake`, `intake_screening`, `communication` and its history |
| `investigations` | `case_investigation`, `allegation`, `allegation_subject`, `exhibit`, `exhibit_version`, `custody_event` |
| `ethics` | `case_advisory`, `case_protection`, `safeguard` |
| `audit` | `case_engagement`, `finding`, `finding_version`, `recommendation`, `action`, `action_extension`, `trend_referral` |
| `core`, continued (design docs 02 and 03) | `user_account`, `user_attribute`, `user_credential`, `user_external_identity`, `tenant_setting`, `tenant_credential`, `tenant_identity_provider`, `retention_catalogue`, `disposition` (written by the retention job), `field_catalogue`, `conflict_declaration`, `delegation`, `dynamic_membership_rule`, `directory_sync_run`, `membership_review`, `module`, `policy_version`, `policy_rule`, `emergency_grant`, `subject_snapshot`, `simulation_run`, `report_definition` |
| `mail` | `communication_disposition_history` |

The polymorphic tables (`record_link`, `party_role`, `ownership_history`, `preservation_hold`, `extract`, `identity_disclosure`, `audit_event`) are written only through the `core` module's interface: `links.create`, `links.end`, `parties.addRole`, `parties.endRole`, `ownership.transfer`, `holds.place`, `holds.release`, `extracts.approve`, `identities.disclose`, `audit.write`. No other module inserts into them. `ownership.transfer` writes the history row and then calls the owning module's `applyOwner(record, owner, assignee)` inside the same transaction, so the cache columns on `case`, `communication`, `exhibit`, `action`, `remedy` and `intake` are written by their owners and never drift from the history. The `case` table is owned by `cases`; kind detail tables are owned by their module and reference `case` by foreign key. The cross-package lint rule of ADR 0001 forbids a module from importing another module's schema file; it may import only the other module's public interface from its `index.ts`.

## Data model

Every table in this section has `tenant_id uuid NOT NULL` as the first column of its primary key and of every list index (ADR 0004, design doc 02), `id uuid` (version 7), and `created_at`, `created_by`. Rows marked append-only follow the ADR 0003 convention: insert grant only, reject-update trigger, delete guard, delete only by the retention role.

| Table | Key columns | Identifier | Versioning | Append-only |
|---|---|---|---|---|
| `identifier_series` | `tenant_id`, `series`, `format`, `counter`, `reset_rule`, `frozen` | | | no; row-locked on allocation |
| `org_unit` | `kind`, `parent_id`, `manager_user_id`, `labels`, `effective_from`, `effective_to` | | `org_unit_history` | history yes |
| `org_unit_closure` | `ancestor_id`, `descendant_id`, `depth` | | rebuilt by trigger | no |
| `org_unit_membership` | `user_id`, `org_unit_id`, `role`, `is_primary`, `effective_from`, `effective_to` | | | rows end-dated |
| `team` | `kind`, `org_unit_id`, `group_id` | | | no |
| `taxonomy_version` | `version`, `published_at`, `published_by`, `approved_by` | | self | yes once published |
| `taxonomy_entry` | `taxonomy_version_id`, `dimension`, `code`, `labels`, `lead_unit_id`, `supporting_unit_ids` | | by version | yes |
| `form_version` | `form_id`, `version`, `schema`, `published_at` | | self | yes once published |
| `communication` | `direction`, `channel_binding_id`, `received_at`, `dedup_key`, `original_file_id`, `disposition`, `delivery_state`, `owner_team_id` | | `communication_disposition_history` | original immutable |
| `extract` | `source_record_type`, `source_record_id`, `file_id`, `fields`, `approved_by`, `approved_at`, `audience_party_id`, `audience_record_type`, `audience_record_id` | | | yes |
| `intake` | `receipt_id`, `received_at`, `source`, `channel_binding_id`, `identity_mode`, `owner_team_id`, `state` | receipt series | | no |
| `intake_screening` | `intake_id`, screening fields, `reviewer_id`, `rationale` | | | yes |
| `case` | `kind`, `display_id`, `owner_team_id`, `assignee_user_id`, `state`, `status_class`, `closure_class`, `closure_reason`, `closed_at`, `protection`, `classification`, `taxonomy_version_id`, `form_version_id`, `field_values`, `registered_at`, `origin`, `version` | per kind | `case_classification`, `ownership_history` | no |
| `case_complaint`, `case_investigation`, `case_advisory`, `case_protection`, `case_engagement` | `case_id` plus kind fields | | | no |
| `case_roster` | `case_id`, `user_id`, `duties`, `approved_by`, `effective_from`, `effective_to` | | | rows end-dated |
| `case_supporting_team` | `case_id`, `team_id`, `role`, `effective_from`, `effective_to` | | | rows end-dated |
| `ownership_history` | `record_type`, `record_id`, `previous_owner_team_id`, `new_owner_team_id`, `previous_assignee_id`, `new_assignee_id`, `reason`, `actor_id`, `at` | | | yes |
| `party` | `kind`, `user_id`, `identity_mode`, `display_label`, `label_generated` | | | no |
| `party_role` | `party_id`, `record_type` (case, intake, allegation, institution_request), `record_id`, `role`, `effective_from`, `effective_to` | | | rows end-dated |
| `party_account` | `party_id`, `user_id`, `effective_from`, `effective_to` | | | rows end-dated |
| `identity` | `party_id`, personal fields | | `identity_history` | history yes |
| `identity_disclosure` | `identity_id`, `record_type`, `record_id`, `authority_id`, `purpose`, `recipient_id`, `extent`, `via` (reveal, audit_history), `at` | | | yes |
| `allegation` | `case_id`, `ordinal`, `rule_reference`, `description` | parent + ordinal | | no |
| `allegation_subject` | `allegation_id`, `party_id`, `party_role_id`, `conclusion`, `rationale`, `concluded_by`, `concluded_at` | | conclusions versioned | yes |
| `exhibit` | `display_id`, `case_id`, `source`, `collector_id`, `collected_at`, `original_location`, `integrity_hash`, `restrictions`, `owner_team_id` | exhibit series | `exhibit_version` | custody yes |
| `exhibit_version` | `exhibit_id`, `version_no`, `parent_version_id`, `kind` (original, redacted, transcript), `file_id` | | self | yes |
| `custody_event` | `exhibit_id`, `exhibit_version_id`, `event`, `actor_id`, `purpose`, `from_team_id`, `to_team_id`, `at` | | | yes |
| `file` | `display_id`, `storage_key`, `size`, `content_type`, `content_hash`, `content_key_wrapped`, `data_key_version`, `classification`, `owner_record_type`, `owner_record_id` | file series | | metadata immutable except the two key columns |
| `finding` | `case_id`, `ordinal`, `severity`, `criteria`, `cause`, `effect` | parent + ordinal | `finding_version` | versions yes |
| `recommendation` | `finding_id`, `ordinal`, `text`, `management_position` | parent + ordinal | | no |
| `action` | `display_id`, `recommendation_id`, `owner_team_id`, `owner_user_id`, `due_at`, `verification_outcome`, `verifier_id` | action series | `action_extension` | extensions yes |
| `trend_referral` | `owner_team_id`, `period`, `summary`, `prepared_by`, `approved_by`, `approved_at` | | | yes once approved |
| `decision` | `display_id`, `case_id`, `outcome_code`, `reasoning`, `authority_id`, `owner_team_id`, `decided_at`, `supersedes_decision_id`, `review_request_id` | decision series | self | yes |
| `notice` | `decision_id`, `communication_id`, `exception_reason`, `exception_authorized_by` | | | yes |
| `remedy` | `decision_id`, `type`, `owner_team_id`, `owner_user_id`, `due_at`, `delivered_at`, `evidence_file_ids`, `verified_by` | | | no |
| `review_request` | `case_id`, `kind`, `received_at`, `admissible`, `reviewer_id`, `decision_id` | | | no |
| `institution_request` | `case_id`, `institution_party_id`, `extract_id`, `questions`, `communication_id`, `sent_at`, `received_at`, `responder_party_id`, `due_at`, `response_communication_id`, `response_file_ids`, `followup_of_id` | | | no |
| `safeguard` | `case_id`, `measure`, `implementer_id`, `review_at`, `checkin_schedule`, `closure_authority_id`, `outcome` | | | no |
| `preservation_hold` | `record_type`, `record_id`, `reason`, `authorized_by`, `placed_at`, `released_by`, `release_reason`, `released_at` | | | release is an update of three columns, logged |
| `record_link` | `from_type`, `from_id`, `to_type`, `to_id`, `link_type`, `reason`, `ended_at`, `ended_by`, `end_reason` | | | rows end-dated, never deleted |
| `workflow_instance`, `clock`, `task` | see design docs 04 and 05 | | pinned versions | history yes |
| `audit_event` | `actor`, `acting_for`, `at`, `action`, `object_type`, `object_id`, `list_filter_hash`, `result`, `prior_values`, `new_values`, `sensitive_values`, `identity_history_ref`, `correlation_id`, `policy_version_id`, `subject_snapshot_hash`, `explanation` | | partitioned by month | yes |

Polymorphic references (`record_type`, `record_id`) are used by `record_link`, `party_role`, `ownership_history`, `workflow_instance`, `clock`, `task`, `preservation_hold`, `identity_disclosure`, `extract` (source and audience), `file` (owner) and `audit_event`. They cannot carry a foreign key, so the `record_type` check constraint limits the type to the record type list above, every lookup includes `tenant_id`, and a nightly consistency job reports dangling references. Everything else uses real composite foreign keys (design doc 02).

## Tenant isolation

Every table above is a tenant table under the ADR 0004 default as specified in design doc 02: `tenant_id NOT NULL`, leading column of every index, composite keys, `FORCE ROW LEVEL SECURITY`, policies per role as decisions 31 and 48, `set_config('app.tenant_id', ..., true)` on every transaction. No table in this document is on the global exception list. Identifier series are per tenant, so two tenants both have a `CMP-2026-000001`. Files live under the tenant prefix with the tenant's data key. Polymorphic references are resolved only inside the tenant's transaction, so a `record_id` from another tenant resolves to nothing.

## Access control

This document defines what the policy engine (design doc 03) decides over; it enforces nothing itself. The decisions it needs are:

- Read, update and act on a record, decided on the record's own attributes: kind, owner team, assignee, supporting teams, classification codes, country and other form fields, protection, roster, and the subject's implication. All of these are columns or rows under the record, so each compiles to a predicate (POL-05).
- Read an identity for a given matter, decided separately from reading the party or the case (ANO-05).
- Read an exhibit version, decided per version; the original is a separate decision from a derivative (section 22, INV-04).
- Read an extract, decided on the extract's audience and the subject's party account, which is how a responding institution sees only what was approved (CAS-04).
- Read audit events, and read their sensitive values, two separate actions on resource type `audit_event` (REP-02).
- Place and release a preservation hold, two actions on resource type `preservation_hold` (OPS-07).

Deny by default applies to all of them (POL-02). Links convey no rights: the far end of a link is read only under its own decision, and links whose far end fails are absent, including from counts (CAS-03, T6). Every read of a record, identity, exhibit original, extract or audit event is an audit event; every denial of a direct request is an audit event with the explanation (REP-02, REP-03). Rows filtered out of a list by the predicate are not denials and write no event.

### Trace-back scenarios

**Scenario 1, remedy to receipt** (section 22 acceptance check). The acceptance tester opens remedy `R`.

1. `remedy.decision_id` gives decision `D`: outcome code, reasoning, approving authority, time. `D.supersedes_decision_id` leads to earlier decisions if the case was appealed; each is intact.
2. `D.case_id` gives complaint `C` with its display identifier, owner history and classification history.
3. `record_link` rows with `to = C` and `link_type in (converted_to, supports)` give the intakes; the `converted_to` link's reason is the conversion decision. Intake `I` holds the receipt identifier, `received_at` and source.
4. `record_link` rows with `to = I` and `link_type = produced` give communication `M`, whose `original_file_id` is the message as received, with headers, sender and time.

Every step is a foreign key or a link in the direction it was written, so the trace is four indexed lookups. Each step is a policy decision on the record reached. A tester with complaint access who lacks the channel's screening right sees the intake's receipt identifier and time; the `produced` link to the message is absent from the response, and a direct request for the message by its identifier returns not-found and writes a denial event.

**Scenario 2, audit action to engagement.** The tester opens action `A`.

1. `A.recommendation_id` gives recommendation `Rc`.
2. `Rc.finding_id` gives finding `F` with its draft, response and final versions and its `evidences` links.
3. `F.case_id` gives engagement `E`.
4. `record_link` rows with `from = E` and `link_type = planned_from` give the trend referrals `E` was planned from (AUD-01). A tester with audit access reads each referral in full: the de-identified summary, preparer and approver. The referral's `derived_from` links to complaints appear only if the tester may also read those complaints; with audit access alone they are absent, and the referral shows no complaint reference and no count.

**Protected references.** A user without specialist access opens complaint `C`, which initiated investigation `V` (protected) and protection request `P`. The related-matters list for `C` is computed as links from `C` whose far end passes the user's read predicate. `V` and `P` fail it. The list is empty, the count is zero, search over related matters returns nothing, and an export of `C` contains no link rows. The response is byte-identical to that of a complaint with no links. This is fixture T6 applied to links, and it is tested as `22.hidden-protected-references`.

## Failure modes

- **Two registrations at once.** Both transactions lock the same series row; the second waits and gets the next number. If the first rolls back, its number is never issued and the gap is recorded as allowed.
- **Replayed message.** A second communication with the same `dedup_key` is rejected by a unique index and recorded as a duplicate on the first (COM-03). No second intake exists.
- **Concurrent edits to one record.** Every record row has a `version` column; an update with a stale version is rejected (WFL-03). Ownership, classification and decision changes are inserts into history, so they cannot overwrite each other.
- **Outage mid-conversion.** Intake, case, link, ownership history, identifier allocation and audit event are one transaction (RUN-01). Either the case exists with its link and receipt, or nothing changed.
- **Outbound message after a decision.** The notice row, its outbox row and the decision commit together; the send happens later from the outbox with a stable execution ID, so a mail outage leaves the decision intact and the notice `pending` with a visible failure (RUN-02, section 12 step 3).
- **Restore from backup.** Identifier counters are rows in the same database as the records, so they restore to the same instant as the rows. The retention ledger replay of ADR 0003 re-disposes anything disposed after the snapshot. Links to a disposed record are end-dated by the disposal with reason `disposed` (the retention role holds a column-level `UPDATE` on the three end columns of `record_link` for this, design doc 02) and listed in the disposition's ledger entry, so a restored record never shows a dangling link and the ledger replay re-applies the end-dating.
- **Mistaken merge or link.** End-dated with a reason by an authorized user; the original references, parties, files and decisions of both records are untouched (ORG-06).
- **Unit retired while owning records.** Rejected. The administrator must transfer the records first, and each transfer is an ownership history row.
- **Taxonomy published with a retired lead unit.** Rejected at publication with the offending entries listed (ORG-02).

## Configuration and versioning

Administrators configure, without code (ORG-03): the organization tree, its managers and memberships; taxonomy versions; forms and fields with translations; role lists for parties and supporting teams; identifier formats before the first record of a series; link reasons as coded lists. Taxonomy and forms are published as versions with an approver; records pin the version they were created or classified under. The organization tree is continuous with effective dates rather than versioned, because a unit move must take effect on a date while every record keeps its history. Every configuration change is an audit event with prior and new values (ORG-03, REP-03).

## Tests

| Test | Spec check | What it asserts |
|---|---|---|
| `22.traceback-remedy-to-receipt` | Section 22 acceptance check | From a remedy, four lookups reach decision, complaint, intake and the original communication file. |
| `22.traceback-action-to-engagement` | Section 22 acceptance check | From an action, three lookups reach recommendation, finding versions and engagement; the engagement's `planned_from` trend referrals are readable with audit access alone and show no `derived_from` link. |
| `22.hidden-protected-references` | Section 22 acceptance check, CAS-03, T6 | A user without specialist access sees no link, zero count, no search hit and no export row for a protected linked investigation; the response equals that of an unlinked complaint. |
| `22.one-active-primary-lifecycle` | Section 22 Workflow row | A second active primary workflow instance for one record is rejected by the index. |
| `22.identity-disclosure-scoped-to-matter` | Section 22 Party row, ANO-05 | A reveal authorized on matter A writes a disclosure row for A and does not satisfy a reveal request on matter B for the same party. |
| `INT-04.distinct-series` | Section 01 acceptance check | One staff complaint and one external inquiry yield one complaint ID and two distinct receipt IDs, each intake owned at creation, original receipt time preserved. The "safe portal instructions" leg is tested in design doc 06. |
| `INT-04.closure-requires-reason` | INT-04 | Closing or referring an intake without a reason is rejected. |
| `CAS-01.reopen-preserves-outcome` | Section 07 acceptance check | Resolve the fee complaint with a decision, a notice and a remedy; record refund evidence on the remedy; close; reopen on appeal. The appeal adds a decision that supersedes the prior one; the prior decision, notice and remedy evidence are unchanged. |
| `CAS-03.link-conveys-no-rights` | Section 07 acceptance check | Three matters linked from one complaint keep their own access rules, decisions and clocks; a read grant on the complaint reads none of them. |
| `CAS-03.link-conveys-no-closure` | Section 07 acceptance check | Closing the fee complaint leaves the two linked matters open with running clocks. |
| `CAS-03.merged-source-indistinguishable` | CAS-03 "Hide the existence of restricted links" | A viewer who cannot read the merge target sees the source as an ordinarily closed record with no consolidation reason and no target. |
| `CAS-04.institution-sees-extract-only` | Section 07 CAS-04 | An external user whose party account maps to institution A reads A's institution requests and extracts and nothing of the case or of institution B's requests; an external user with no party account reads nothing. |
| `CAS-05.closure-requires-notice-or-exception` | CAS-05 | Closing a complaint whose current decision has neither a notice nor a documented exception is refused. |
| `CAS-05.unresolved-remedies-listed-before-closure` | CAS-05 | The closure transition's explanation lists every remedy without delivery evidence. |
| `CAS-05.administrative-closure-is-separate` | CAS-05, REP-04, ORG-06 | Closing a case as `administrative` with reason `withdrawn` needs no decision but is refused while a remedy lacks delivery evidence and no exception is recorded; closing as `resolved` is refused without a notice or exception; the REP-04 measure counts the two closures apart; a merged source closes as `administrative`/`merged` and a viewer without access to the target sees neither the reason nor a `merged` state. |
| `ORG-01.one-primary-membership` | ORG-01 | Inserting a second open primary membership for a user fails on the partial unique index; end-dating the first and inserting the second in one transaction succeeds; a user with no open primary membership has `user.unit` absent in design doc 03. |
| `CAS-05.notice-goes-through-outbox` | CAS-05, RUN-02 | Recording a decision's notice creates the communication in `pending` and one outbox row in the same transaction; no send happens inline; a failed send leaves the decision intact and the failure visible. |
| `RTE-03.transfer-writes-history-and-cache` | RTE-03 | A transfer writes one ownership history row and updates the owner cache in the same transaction; the history row carries previous and new owner, reason, actor and time. |
| `ORG-01.cycle-rejected` | Section 04 ORG-01 | A parent change that closes a cycle is rejected. |
| `ORG-01.historical-labels` | Section 04 acceptance check | After moving a branch and retiring a category, an old record shows its original labels and a new one resolves the current lead and support units. |
| `ORG-01.membership-history-preserved` | ORG-01 "users ... with effective dates" | Moving a user to another unit end-dates the old membership; the user's unit at a past date is reconstructible. |
| `ORG-02.publication-requires-active-lead-unit` | ORG-02 | Publishing a taxonomy version with an entry mapped to a retired unit is rejected and names the entry. |
| `ORG-04.form-version-pinned` | ORG-04 | A record submitted on form version 2 keeps version 2 after version 3 is published; a field used in a stored value or an active rule cannot be deleted. |
| `ORG-06.link-correction-keeps-originals` | Section 04 ORG-06 | Ending a mistaken merge link leaves both records' references, parties, files and decisions intact. |
| `ANO-05.anonymous-party-without-identity` | Section 03 acceptance check, identity leg | An anonymous intake has a party with no identity row and a generated label; later self-identification adds an identity without rewriting the party or communications. The preview, search, export and notification legs of the section 03 check are `POL-05.search-excludes-hidden-classes` and `POL-04.field-controls-most-restrictive` in design doc 03 and the mailbox legs are design doc 06. |
| `ANO-05.audit-history-reveal-is-a-disclosure` | ANO-05, REP-02 | Reading the prior value of an identity field through the audit log requires the custodian path, writes an `identity_disclosure` row with `via = audit_history` and the matter, and is refused to a holder of `read_audit_sensitive` alone. |
| `ANO-06.generated-label-for-confidential-modes` | ANO-06 | A confidential party's label is generated; a typed label is rejected; notifications and filenames carry the generated label only. |
| `INV-02.conclusion-per-subject` | Section 13 acceptance check | Two allegations with different findings and two subjects store four independent conclusions; witnesses and sources attach to the allegation; each subject has a matching allegation-level `subject` party role. |
| `INV-04.derivative-does-not-grant-original` | Section 13 acceptance check, section 22 Exhibit row | A grant on a redacted version does not read version 0; every read of version 0 writes a custody event. |
| `INV-04.custody-transfer-recorded` | Section 13 acceptance check "Transfer one exhibit" | A transfer writes a custody event with actor, purpose, previous and new custodian and an ownership history row in one transaction; the original's hash still verifies. |
| `AUD-01.trend-referral-readable-without-complaint-access` | Section 15 lead, AUD-01 | An auditor reads a trend referral and its `planned_from` link from the engagement and sees no `derived_from` link; a supervisor who holds read on both complaints and referrals sees the `derived_from` links. |
| `AUD-03.finding-links-to-evidence` | AUD-03 "Link each condition to ... evidence" | A finding carries `evidences` links to exhibits or files with supporting or contrary reasons, and keeps draft, response and final versions. |
| `AUD-04.action-escalates-independently` | Section 15 acceptance check | Close an engagement with two open actions; reject inadequate evidence for one, verify the other; the rejected action's clock keeps running and the dashboard shows one outstanding action. |
| `IAM-06.self-verification-blocked` | Section 15 acceptance check "Block self-verification" | The implementer of an action cannot record its verification; the transition check names the separation rule (enforcement in design docs 03 and 04). |
| `ETH-04.protection-independent-of-origin` | Section 14 acceptance check | Closing the linked investigation leaves the protection request open with its next check-in scheduled. |
| `REP-02.view-is-an-event` | Section 20 Annex A row 5 | Opening a case writes an audit event with actor, time, action, object and result; reading the audit log writes a `read_audit` event; the application role cannot update or delete either. |
| `REP-02.sensitive-prior-values-restricted` | REP-02 "Preserve prior values securely" | An edit to a sensitive non-identity field stores the prior value in the sensitive class; a reader with `read_audit` sees a marker; a reader with `read_audit_sensitive` sees the value; a column classified secret or unclassified never appears in any event. |
| `OPS-07.hold-covers-children-not-links` | OPS-07, ADR 0003, CAS-03 | A hold on a case blocks disposal of its exhibits, files, decisions and extracts until an authorized release with a reason; a communication linked by `updates` is disposable unless it carries its own hold; the hold does not change the linked record's state. |
| `01.identifier-series-concurrency` | INT-04, section 22 | One hundred concurrent registrations yield one hundred distinct numbers; a rolled-back registration leaves a gap and no reuse. |
| `01.staff-subject-must-match-user` | T4, POL-02, DET-02 | Registering a staff subject on a case or an allegation without selecting a user or marking "not a platform user" is rejected; a flagged unmatched subject routes only to the restricted screening queue; a subject recorded through `allegation_subject` is excluded from the investigation by the implication restriction. |

## Open questions

| Question | Owner (section 21 role) | Needed by |
|---|---|---|
| Confirm the five case kinds and that audit engagements are cases with the same ownership rule. | Oversight heads | before the first migration |
| Confirm that a linked matter keeps its own owner and that the originating case's owner has no standing on it. | Oversight heads | before the first migration |
| Which existing systems keep audit workpapers and disciplinary outcomes, so those stay references here and not records. | Sponsor | before phase 4 |
| What an identity reveal must log and who the custodians are; who may read sensitive prior values in the audit log. | Legal and privacy | before design doc 06 |
| Transfer and reopening rules for clocks when ownership changes. | Service owners | before design doc 05 |
| How external responders authenticate (tenant identity provider guest accounts, or local external accounts). | IT and security | before design doc 06 |

## Decisions log

- 2026-12-27: first draft. Decisions 37 to 39 recorded in `docs/DECISIONS.md`: UUID version 7 keys with per-tenant identifier series in a table; one `case` table with per-kind detail tables and one `record_link` table; owner is always a team, assignee optional, history append-only.
- 2026-12-27: `spec-reviewer` run, 21 findings, all applied: file identifier series added and the "record" definition narrowed; merged sources indistinguishable from closed records for viewers without access to the target; de-identified trend referrals made their own record (AUD-01); `extract` and `institution_request` records added for CAS-04; owner rule stated for every entity, `team` table introduced so owner columns carry a real foreign key, remedy and action given team owners; identity disclosure scoped to the matter; CAS-05 closure gate and tests; module ownership table and polymorphic write interface (ADR 0001 follow-up); ORG-02 active lead unit at publication; audit prior values kept under access rules instead of masked, secrets never written; witnesses and sources as allegation-level roles; generated labels for confidential modes; WFL-06 limited to pinning and left with design doc 04; intake closure reason; communication owner after a split; `preservation_hold` record; filtered links are not denials; staff subjects must match a user account; sequence restore argument dropped; custody transfer test added.
- 2026-12-27: second `spec-reviewer` run, 22 findings, all applied (decision 52): every `allegation_subject` has a matching allegation-level `subject` party role written by one interface call, and the implication set covers allegation roles; `derived_from` follows the both-ends rule and `planned_from` links an engagement to its referrals, with a seeded read grant on referrals for audit planning and supervisors; `party_account` maps external users to parties so the CAS-04 audience is decidable; identity values never enter the audit log and reading them through audit history is a disclosure, reading audit events is itself an event, audit and hold capabilities named as actions on their resource types; hold scope limited to children by parent chain with separate holds offered for linked records; `team` has its own identifier and unit tests join through it, group-owned records fail unit tests, the central and duty queues are units; trend referral owner fixed; channel, identity mode and deadline removed from the case catalogue; organization tree stated as effective-dated, not versioned; audit writer uses column classification as an allow-list; CAS-06, ORG-06 and AUD-01 rows scoped, OPS-07 and RTE-03 rows added; `storage_key` and `content_key_wrapped` named consistently with design doc 02; `org_unit_membership` added (ORG-01); `evidences` extended to findings and files (AUD-03); retention classes table; outbox named for notices and institution requests; section 03 legs mapped to design doc 03 tests; AUD-04 test aligned with the section 15 check and self-verification test added; `links.end` and `applyOwner` in the module interface; record type list completed.
- 2026-12-28: second Claude session review findings, all applied (decision 64): `closure_class`, `closure_reason` and `closed_at` on `case`, with the CAS-05 gate on resolved closures and an administrative closure rule that still refuses undelivered remedies; merged sources carry no `merged` state and their reason is hidden by a built-in field rule unless the target is readable; partial unique index for one open primary `org_unit_membership`; module ownership table completed with the design doc 02 and 03 tables and the communication history; link end-dating on disposal tied to the retention role's column-level grant; two tests added.
- 2026-12-27: second Claude session review complete. Status set to Reviewed by Claude; the user's own review is pending. Follow-up from the design doc 03 review (decision 58): conversion to exactly one case transfers the intake's ownership to the case owner, so the section 22 trace-back is walkable without links conveying rights.
