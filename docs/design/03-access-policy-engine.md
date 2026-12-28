# 03. Access policy engine

- **Status:** Reviewed by Claude (two spec-reviewer passes and a second Claude session, 2026-12-27 and 2026-12-28); awaiting the user's own review; spike findings written 2026-12-28
- **Date:** 2026-12-27
- **ADRs relied on:** 0002, 0003, 0004, 0007, 0010
- **Spec sections:** 08, 09, 10; WFL-05 from 11; REP-03 from 16

## Purpose

For any subject, action and record, this engine finds a valid grant or denies, and it proves that lists, counts, search, exports, previews, downloads, background jobs, alerts and direct URLs all obey the same decision. It defines the typed condition tree shared with routing, deadlines, forms, notifications, retention and assignment (WFL-05), the decision order of POL-02, the compilation of a policy to a database predicate (POL-05), field masking at serialization (POL-04), the group, membership, delegation and separation-of-duties model (IAM-02 to IAM-06), protected records (POL-03), simulation, explanation and emergency access (POL-06), policy versioning, and the evidence kept for every decision (section 10 acceptance check, REP-03).

It does not define the records themselves (design doc 01) or tenant isolation (design doc 02). Tenant isolation runs below this engine; the engine never sees another tenant's row and never filters on the tenant setting itself.

## Requirements covered

| ID | Scope | How this design meets it |
|---|---|---|
| IAM-01 | B | The seeded baseline policy grants directorate users the ordinary complaints owned within their own directorate (the nearest directorate ancestor of the user's primary unit; a user without one gets nothing from this grant), grants a designated supervisor group a read of ordinary complaints across directorates, and leaves protected records and identities to the restriction layer, which no grant can override. |
| IAM-02 | P | Groups form a directed acyclic graph of arbitrary depth; a user may belong to many; a trigger rejects direct and indirect cycles; every membership path that yields a grant is listed in the explanation. |
| IAM-03 | P | Each group edge is `inherited` or `isolated`. Inherited grants are shown in the authoring preview before saving. Group management is an administrative capability separate from record access, so a subgroup manager gains no case access and cannot grant to themself. Mandatory restrictions are evaluated before grants and cannot be removed by any group change. |
| IAM-04 | P | Memberships have a source (local, directory, dynamic). Dynamic membership is a condition over validated user attributes. Synchronization reconciles suspended, changed and removed accounts on each run and the next request. Stale synchronization is flagged; protected access by directory-verified users fails closed in the roster subquery while ordinary access keeps the last good memberships; past the hard-failure threshold directory-verified users are denied at sign-in and directory-sourced memberships leave every snapshot. |
| IAM-05 | P | A delegation row records delegator, delegate, purpose, approver, scope, duties and start and end. The delegate's effective subject is the intersection of the delegator's authorized scope and the delegation scope, rebuilt on every request, with both parties' implication sets applied; expired or withdrawn delegations vanish on the next request. |
| IAM-06 | P | Membership administration, policy approval, tenant technical administration and record access are four capability sets inside the tenant; the platform operator sits outside this engine (design doc 02). Self-approval is prevented where configured. Privileged grants need an independent approver. Periodic membership reviews are recorded with their remediation. |
| POL-01 | P | A typed condition tree with AND, OR and NOT groups over an approved field catalogue of case, user, team and context fields, with equality, inequality, lists, ranges, contains, emptiness, hierarchical membership and field-to-user operators. Each operator has a compiled form, for record-side and for subject-side fields. |
| POL-02 | P | Decision order: active identity or channel capability, mandatory restrictions, explicit denials, grants, deny by default. Three-valued logic with fail-closed defaults at row level and at field level means unknown data never clears a restriction, produces a grant or loosens a field control. |
| POL-03 | P | A protected record is visible only to its named roster within their duties; implication and conflict are mandatory restrictions that exclude a user whatever their groups; re-evaluation runs before and after ownership, classification and permission changes. |
| POL-04 | P | Controls at module, record, field, file, correspondence, action, transition, report and export level, each with a named resource type and row; a child record (decision, remedy, allegation, finding, action, exhibit version and the rest) takes its parent's row decision; field controls hidden, masked, read-only, editable and approved reveal; the most restrictive control wins; applied by the serializer hook after the row decision. |
| POL-05 | P | One compiled predicate serves direct requests, lists, counts, search, exports, previews, downloads, background jobs and alerts. Sorting, filtering, contains and search are allowed only on fields that are stably readable for the subject. Unauthorized field updates are rejected before any write. |
| POL-06 | P | Explanation of a decision lists the matched restriction, denial and grant rules with membership paths. Simulation compiles a draft version and compares decisions with the published one over a chosen population, logged. Emergency access is a time-boxed grant with purpose, approver and outbox notification that never bypasses restrictions or denials. |
| WFL-05 | P | The same condition tree, validator and evaluator are exported from `packages/contracts` for routing, deadlines, forms, notifications, retention and assignment. Security policy approval is a separate capability. Conditions expose only approved fields and operators. |
| REP-03 | P | Every decision writes an audit event with the policy version, the subject snapshot hash, the evaluation time, the result and the explanation reference; denials, searches, exports and reveals included; policy, group, membership and delegation changes are audit events; no secret, masked value or verbatim search text is written. |

## Concepts and vocabulary

- **Subject.** Who is asking: an authenticated staff user, a user acting under a delegation, an external user whose `party_account` maps to a party (design doc 01; its snapshot has no unit or groups, only `user.party` and the roles of that party), an API client bound to a user or a scope, or a channel capability (an unauthenticated request on a bound public channel, ADR 0008). There is no service subject with record grants: a background job always runs under the snapshot of the user it acts for, the recipient it addresses or the channel it serves. Maintenance that needs no policy decision (retention, provisioning) runs under its database role outside this engine (design doc 02).
- **Subject snapshot.** The resolved attributes of the subject at evaluation time: user identifier, primary organization unit with its ancestors and its directorate, effective groups with their membership paths, validated attributes (regions, duties, level), active delegation scope, implication set, client scope, channel capability, synchronization freshness. Built on every request, hashed and stored.
- **Action.** A verb on a resource type: `read`, `update`, `assign`, `transfer`, `close`, `reopen`, `export`, `download`, `preview`, `reveal_identity`, `run`, `access`, and `transition:<name>` for workflow transitions, plus the CAS-04 verbs `acknowledge`, `respond` and `upload` on `institution_request`. Actions are a controlled list per resource type. Lists, counts and searches are decided by the `read` predicate and need no separate grant; `search` is the name of their audit event, not an action.
- **Resource type.** A record type of design doc 01, or `module`, `report_definition`, `file` and `communication` for the other POL-04 levels, plus `audit_event` (actions `read_audit`, `read_audit_sensitive`) and `preservation_hold` (actions `place_hold`, `release_hold`), whose grants are denied by default like every other.
- **Field catalogue.** The approved fields a condition may reference, per resource type, with their type and the table column or expression they compile to. Form fields enter the catalogue only when the form version marks them policy-usable (ORG-04).
- **Rule.** One row of a policy version: kind (`restriction`, `denial`, `grant`, `field`), resource type, actions, optional audience (groups the rule applies to), condition, and for field rules the field and control.
- **Policy version.** A published, immutable set of rules for a tenant. Decisions cite it.
- **Predicate.** A SQL boolean expression over one row of a resource table, with subject snapshot values bound as parameters.
- **Control.** A field-level outcome: `hidden`, `masked`, `approved_reveal`, `read_only`, `editable`, in that order from most to least restrictive. `approved_reveal` shows the masked marker plus a reveal affordance; the reveal itself is the action `reveal_identity`, decided through steps 3 to 6 like any action, so a control can never by itself disclose a value.
- **Built-in rules.** Three restrictions and one grant that exist in every policy version, are not authored trees, cannot be removed or edited by a tenant, and have fixed compiled forms: the roster restriction, the implication restriction, the stale-synchronization restriction and the roster grant.
- **Stably readable.** A field whose control for the subject is `read_only` or `editable` on every row the predicate can return. Only such fields may be sorted, filtered, searched or matched with `contains`.

## Design

### Condition tree

The condition tree is a zod schema in `packages/contracts`, imported unchanged by the browser builder, the server validator, the evaluator and the compiler (ADR 0002).

```ts
type Condition =
  | { op: 'and'; children: Condition[] }                                // one or more children
  | { op: 'or';  children: Condition[] }                                // one or more children
  | { op: 'not'; child: Condition }
  | { op: 'eq' | 'neq' | 'lt' | 'lte' | 'gt' | 'gte'; field: FieldRef; value: Operand }
  | { op: 'in' | 'not_in'; field: FieldRef; values: Operand }          // non-empty lists
  | { op: 'between'; field: FieldRef; low: Operand; high: Operand }    // ranges
  | { op: 'contains'; field: FieldRef; value: Operand }                 // text or set contains
  | { op: 'is_empty' | 'is_not_empty'; field: FieldRef }
  | { op: 'within'; field: FieldRef; target: Operand }                  // hierarchical membership
  | { op: 'field_to_user'; field: FieldRef; userField: UserFieldRef;
      cmp: 'eq' | 'in' | 'intersects' | 'within' };

type FieldRef =
  | { kind: 'record'; path: string }     // a column or expression of the resource row
  | { kind: 'user'; path: string }       // a value of the subject snapshot
  | { kind: 'team'; path: string }       // an attribute of the record's owner team
  | { kind: 'context'; path: string };   // request context
type UserFieldRef = { path: string };    // from the subject snapshot
type Operand = { kind: 'literal'; value: unknown } | { kind: 'user'; path: string } | { kind: 'context'; path: string };
```

The validator rejects a tree whose field is not in the catalogue for the resource type, whose operand type does not match the field type, whose `within` target is not a unit or group reference, whose `in` or `not_in` list is empty, whose `and` or `or` has no children, or whose depth or node count exceeds the tenant limit. The builder in the browser offers only catalogue fields and matching operators, so most invalid trees are never produced; the server validates anyway.

A rule may also carry an **audience**: a list of groups. It is shorthand for the subject-only leaf `user.groups contains <group>` for each group, OR-ed, AND-ed with the rule's condition. "Apply to the Fraud Review group and its inheriting subgroups" (section 10) is a grant with audience `[Fraud Review]`; inheritance is resolved when the snapshot's effective group set is built (IAM-03), so a member of an inheriting subgroup satisfies the audience and a member of an isolated subgroup does not.

Field catalogue for `case` (the other record types follow the same pattern):

| Path | Type | Compiles to |
|---|---|---|
| `display_id`, `kind`, `state`, `status_class`, `protection`, `origin` | text or enum | column |
| `owner_team`, `assignee` | reference | column |
| `supporting_teams` | set of reference | `EXISTS (SELECT 1 FROM case_supporting_team s WHERE s.tenant_id = r.tenant_id AND s.case_id = r.id AND s.team_id = $v AND s.effective_from <= $now AND (s.effective_to IS NULL OR s.effective_to > $now))` |
| `roster_members` | set of reference | `EXISTS (SELECT 1 FROM case_roster cr WHERE cr.tenant_id = r.tenant_id AND cr.case_id = r.id AND cr.user_id = $v AND cr.effective_from <= $now AND (cr.effective_to IS NULL OR cr.effective_to > $now))` |
| `classification.type`, `.subject`, `.priority`, `.category`, `.subcategory` | enum code | jsonb path |
| `registered_at`, `closed_at` | timestamp | column (deadlines are clock fields on the `clock` resource type; channel and identity mode are intake fields) |
| `closure_class`, `closure_reason` | enum code | column; `closure_reason` is subject to the built-in merge field rule below |
| `merged_into_readable` | boolean (built-in use only) | `EXISTS (SELECT 1 FROM record_link l JOIN case t ON t.tenant_id = l.tenant_id AND t.id = l.to_id WHERE l.tenant_id = r.tenant_id AND l.from_type = 'case' AND l.from_id = r.id AND l.link_type = 'merged_into' AND l.ended_at IS NULL AND allowed_case(t, read))`, the far-end shape; not offered to authors |
| `form.<field>` | typed by form version | `field_values` jsonb path with cast |
| `parties.<role>` | set of reference | `EXISTS (SELECT 1 FROM party_role pr WHERE pr.tenant_id = r.tenant_id AND pr.record_type = 'case' AND pr.record_id = r.id AND pr.role = '<role>' AND pr.party_id = $v AND pr.effective_from <= $now AND (pr.effective_to IS NULL OR pr.effective_to > $now))` |
| `implicated_users` | set of reference | see "Conflicts and implication" for the compiled form; used only by the built-in implication restriction |

Subject (`user`) fields come from the snapshot: `id`, `unit`, `unit_ancestors` (the closure ancestors of the user's unit, including the unit itself at depth 0), `directorate` (the nearest of those of kind `directorate`, absent when there is none), `party` (external subjects only), `groups`, `regions`, `duties`, `level`, `attributes.<name>`, `source` (local or directory), `delegation.active`, `sync.fresh`. Context fields: `now`, `channel`, `client_scope`, `action`. Team fields are read through a join from `r.owner_team_id` to `team` and, for unit teams, to `org_unit`: `kind` (unit or group), `unit.kind` (directorate, department, unit, branch), `unit.ancestors`.

Catalogues for the other root record types of the baseline, same pattern (POL-04 correspondence level, CAS-04):

| Resource type | Fields | Notes |
|---|---|---|
| `intake` | `receipt_id`, `state`, `source.channel`, `source.identity_mode`, `owner_team`, `received_at`, `screening.<field>` (latest `intake_screening` row), `parties.<role>` | A root record, not a child of the case it produced. |
| `communication` | `direction`, `channel_binding`, `owner_team`, `received_at`, `disposition`, `delivery_state`, `parties.<role>` (`sender`, `recipient`) | Actions `read`, `send`, `attach`. The original's content is a `file`, decided at file level. |
| `extract` | `source_record_type`, `source_record`, `audience_record_type`, `audience_record`, `audience_party`, `approved_at`, `approved_by` | Actions `read`, `send`. Internally a child of its audience record when set, else of its source record (below); externally granted by `audience_party = user.party`. |
| `institution_request` | `case` (parent), `institution_party`, `responder_party`, `sent_at`, `received_at`, `due_at`, `extract` | Actions `read`, `acknowledge`, `respond`, `upload` for the institution; internally a child of its case. |

### Decision order

A decision is computed per request, never reused across requests, in this order (POL-02).

1. **Active identity or channel capability.** The session is valid, the user is active in this tenant, the client scope covers the action (ADR 0007), and if a delegation is in use it is approved, started, not ended at the current time and not revoked (IAM-05). An unauthenticated request must arrive on a bound public channel, and then the only subject is that channel's capability set (intake submit, mailbox read with reference and secret). Failure here is a denial before any policy is read, logged with reason `no_identity`.
2. **Subject snapshot.** Built on every request from the user row, `group_membership` (rows valid at the current time), the group closure, `org_unit_closure`, the delegation rows valid at the current time, the user's validated attributes and the synchronization state. Nothing about the subject is cached between requests, so an end-dated membership, an expired delegation, a suspended account or a new sync run takes effect on the very next request, including one made through a direct link the user already holds (section 08 acceptance check). The snapshot is one value for the whole request and cannot differ per row. `user.unit` is the user's primary `org_unit_membership` valid at the current time, `user.unit_ancestors` its closure ancestors, and `user.directorate` the nearest of those, the unit itself included, whose kind is `directorate`; a user whose primary membership has ended or whose unit has no directorate ancestor has all three absent, so every grant leaf over them is unknown and never grants. Under a delegation, `user.id` binds the delegator's identifier (see "Delegation"). Dynamic memberships are not stored: every enabled `dynamic_membership_rule` is evaluated against the user's validated attributes while the snapshot is built, so a changed attribute moves the user in or out of the group on the next request. Stale directory synchronization (`sync.fresh` false) changes nothing in the snapshot: memberships are read as stored, ordinary access continues on the last good memberships, and protected access fails closed for directory-verified users inside the roster subquery under "Protected records" (IAM-04). Past the tenant's hard-failure threshold, step 1 denies every directory-verified user with reason `sync_hard_failure`, and directory-sourced memberships are left out of every snapshot, local users included. The snapshot is hashed; the hash and the snapshot are stored once per distinct hash (append-only) so a decision's evidence can be reproduced. An absent attribute is absent in the snapshot and binds as SQL `NULL`, never as an empty array or an empty string.
3. **Mandatory restrictions.** The built-in roster, implication and stale-synchronization restrictions (compiled forms under "Protected records" and "Conflicts and implication"), then authored rules of kind `restriction` for the resource type, such as identity separation (ANO-05) or a tenant feature switch. A restriction whose condition is true or unknown for the row excludes it.
4. **Explicit denials.** Rules of kind `denial` matching the action. A denial whose condition is true or unknown excludes the row.
5. **Grants.** The built-in roster grant, authored rules of kind `grant` matching the action, and emergency grants. The row is allowed only if at least one grant condition is definitely true.
6. **Deny by default.** No grant rule for the action and resource type means the predicate is `false`.

Steps 3 to 6 compile to one predicate:

```
allowed(row) := NOT coalesce(R(row), true)
            AND NOT coalesce(D(row), true)
            AND     coalesce(G(row), false)
```

`R` is the OR of restriction conditions, `D` the OR of denial conditions, `G` the OR of grant conditions, each a three-valued SQL boolean. When a kind has no rules its OR is emitted as `FALSE`, so no restrictions means nothing excluded, and no grants means nothing allowed. `coalesce(..., true)` on the exclusion side and `coalesce(..., false)` on the grant side is the whole of "missing or invalid data must never turn a restriction into a grant". A null country, a missing classification, an absent user attribute or an empty roster can only make the row less accessible.

The same predicate is used in four shapes:

| Use | Shape |
|---|---|
| Direct request | `SELECT ... FROM case r WHERE r.id = $id AND allowed(r)`; zero rows is returned as not-found (ADR 0007), so existence is hidden (T6). |
| List and search | `WHERE allowed(r) AND <user filters> ORDER BY <allowed sort>`. |
| Count and totals | `SELECT count(*) ... WHERE allowed(r)`; dashboards and work queues use the same predicate, so filtered totals cannot leak (POL-05). |
| Far end of a link | `EXISTS (SELECT 1 FROM <to_type> t WHERE t.tenant_id = l.tenant_id AND t.id = l.to_id AND allowed_<to_type>(t))`; links whose far end fails are absent (CAS-03, design doc 01). |

Background jobs, alerts and exports compute the predicate for the subject they act for: a notification is addressed to a recipient only if `allowed(recipient, read, record)` holds at send time, with the recipient's snapshot built at send time (RTE-04, SLA-04); an export job rebuilds the requesting user's snapshot when it runs and binds that one, so a grant lost between request and run is lost for the export too; a scheduled report runs as its owner with the owner's snapshot built at run time.

### Compilation per operator

The compiler walks the tree and emits a Drizzle `sql` fragment per node, with every operand bound as a parameter. `r` is the resource table alias. Each leaf yields a three-valued boolean; a `NULL` field or a `NULL` bound parameter yields `NULL` from every leaf except `is_empty`, and the `coalesce` at the top decides what `NULL` means for that rule kind. `EXISTS` alone would yield `FALSE`, not `NULL`, for an absent bound operand, which a restriction would read as "not excluded"; so every `EXISTS`-shaped leaf is emitted as `CASE WHEN $v IS NULL THEN NULL::boolean ELSE EXISTS (...) END`, and the tables below show the `EXISTS` part only. Every effective-dated child row is matched with `effective_from <= $now AND (effective_to IS NULL OR effective_to > $now)`, `$now` being the request's evaluation time bound once, so a future-dated row and a row that ended a second ago are both absent, in SQL and in the evaluator alike. The predicate never filters on the tenant setting, because row-level security has done that; subqueries do join `tenant_id` between the child table and `r` so the composite indexes of design doc 02 are used.

**Subject-only leaves.** A leaf whose field is `kind: 'user'` or `kind: 'context'` has no record column. The compiler evaluates it in memory against the snapshot before emitting SQL and substitutes a literal. Only `TRUE` and `FALSE` are simplified away (`TRUE AND x` to `x`, `FALSE AND x` to `FALSE`, `FALSE OR x` to `x`, `TRUE OR x` to `TRUE`, `NOT TRUE` to `FALSE`, `NOT FALSE` to `TRUE`). A leaf that folds to unknown is emitted as the literal `NULL::boolean` and is never removed or rewritten, because `NULL AND x` and `NULL OR x` do not simplify the same way under the two `coalesce` defaults: dropping the `NULL` would turn an unknown grant into a grant or an unknown restriction into no restriction. SQL then applies its own three-valued logic to the literal, which is exactly what the evaluator does. A rule whose whole condition folds to `FALSE` is dropped from `G`, `R` or `D`; one that folds to `TRUE` or `NULL` is kept as that literal. The fold result is a tri-state value per subject-only leaf, and the predicate text depends only on (policy version, action, resource type, delegation scope hash, fold vector), so caching stays effective.

| Operator | Compiled form | Notes |
|---|---|---|
| `and`, `or` | `(a AND b ...)`, `(a OR b ...)` | SQL three-valued logic matches the evaluator by construction. |
| `not` | `(NOT a)` | `NOT NULL` is `NULL`; the top-level `coalesce` resolves it. A `not` around a grant condition therefore never grants on missing data. |
| `eq` | `r.col = $v` | For jsonb paths: `(r.field_values->>'x')::type = $v`. |
| `neq` | `r.col <> $v` | `NULL <> x` is `NULL`, which is never a grant and always a restriction. The builder shows this rule to authors. |
| `lt`, `lte`, `gt`, `gte`, `between` | `r.col < $v`, `r.col BETWEEN $lo AND $hi` | Dates compared in UTC; the calendar is not involved. |
| `in` | `r.col = ANY($vals)` | `$vals` is a typed array parameter. A user-operand list that is absent binds `NULL`, so the leaf is `NULL`; a present but empty list binds `'{}'` and the leaf is `FALSE` even for a `NULL` column (spike finding). Literal lists are non-empty by validation. |
| `not_in` | `r.col <> ALL($vals)` | `NULL` column against a non-empty list stays `NULL`. `<> ALL('{}')` is `TRUE` even for a `NULL` column, so the validator rejects empty literal lists and the builder warns on `not_in` against a user attribute list, which grants everything the rule covers when the attribute is empty (spike finding). |
| `contains` on text | `r.col ILIKE '%' \|\| $escaped \|\| '%'` | Operand escaped for `%`, `_` and `\`. Allowed only on stably readable fields. |
| `contains` on a set field | `EXISTS (SELECT 1 FROM case_supporting_team s WHERE s.tenant_id = r.tenant_id AND s.case_id = r.id AND s.team_id = $v AND s.effective_from <= $now AND (s.effective_to IS NULL OR s.effective_to > $now))` | Set fields are child tables, so `contains` is an `EXISTS`. |
| `is_empty` | `(r.col IS NULL OR r.col = '')` or `NOT EXISTS (...)` for sets | The only leaf where `NULL` yields `true`. Used by restrictions such as "classification missing" to keep a case in screening scope. |
| `is_not_empty` | the negation, which is never `NULL` | |
| `within` (record field within a unit or group subtree) | `EXISTS (SELECT 1 FROM team t JOIN org_unit_closure c ON c.tenant_id = t.tenant_id AND c.descendant_id = t.org_unit_id WHERE t.tenant_id = r.tenant_id AND t.id = r.owner_team_id AND c.ancestor_id = $target)` | Owner columns reference `team` (design doc 01); the join reaches the unit. A group-owned team has no `org_unit_id`, so a unit `within` is `FALSE` for it, never unknown-as-grant. For a group target, the same shape over `team.group_id` and `group_closure`, which holds inherited paths only. |
| `field_to_user`, `cmp: eq` | `r.col = $user.path` | T3: `assignee = user.id`. |
| `field_to_user`, `cmp: in` | `r.col = ANY($user.path)` | T2: `country IN user.regions`. The user's regions are a snapshot array bound as one parameter with `sql.param` and a cast; absent binds `NULL` and the leaf is `NULL`; a present but empty list binds `'{}'` and the leaf is `FALSE` (spike finding). |
| `field_to_user`, `cmp: intersects` | `EXISTS (SELECT 1 FROM <set table> s WHERE s.tenant_id = r.tenant_id AND ... AND s.value = ANY($user.path))` | Supporting teams intersect the user's groups. |
| `field_to_user`, `cmp: within` | `EXISTS (SELECT 1 FROM team t JOIN org_unit_closure c ON c.tenant_id = t.tenant_id AND c.descendant_id = t.org_unit_id WHERE t.tenant_id = r.tenant_id AND t.id = r.owner_team_id AND c.ancestor_id = $user.directorate)` | IAM-01: the record's owner unit is inside the user's directorate. `$user.directorate` is one unit identifier from the snapshot, never the whole ancestor list, so a user placed at the root or in a unit above the directorates matches nothing; an absent value binds `NULL` and the `CASE` wrapper makes the leaf unknown, so the grant never fires. The user side is a bound parameter, so no join to user tables appears in the predicate. |
| any operator on a `user` or `context` field | folded in memory to `TRUE`, `FALSE` or `NULL` before emission | Audience, `user.groups contains G`, `user.level >= 3`, `context.channel = 'public'`. |
| any operator on a `team` field | `EXISTS (SELECT 1 FROM team t WHERE t.tenant_id = r.tenant_id AND t.id = r.owner_team_id AND <leaf on t>)` | Owner team attributes. |

Design choice behind the table: everything about the subject is bound as parameters from the snapshot or folded to a literal, and only record-side hierarchy touches a closure table. The predicate text therefore depends only on (policy version, action, resource type, delegation scope hash, fold vector), so it is compiled once and cached, and the prepared statement is reused with different parameters per request. The plan uses the `(tenant_id, ...)` indexes of design doc 02 and the leaf columns of the seeded policy (`protection`, `assignee_user_id`, `owner_team_id`, classification codes, form `country`).

### Control levels (POL-04)

Each level names a resource type, the row the predicate compiles against, and its actions.

| Level | Resource type and row | Actions |
|---|---|---|
| Module | `module`: one row per tenant and module name (`complaints`, `investigations`, `ethics`, `audit`, `reports`, `administration`); the navigation shows a module only if `allowed(subject, access, module row)`. | `access` |
| Record | the root record tables of design doc 01 (`case`, `intake`, `communication`, `trend_referral`, `party`, `identity`, `file`), one row each | `read` (also decides lists, counts and search), `update`, `assign`, `transfer`, `close`, `reopen`, `export` |
| Child record | a row whose parent is another record (table below); the parent's decision is its decision | the parent's `read` for reads, the parent's `update` for everything else |
| Field | field rules on a record's resource type, computed per row after the row decision | controls, plus `reveal_identity` for `approved_reveal` |
| File | `file` rows; the parent record's `read` decision must also hold at the moment of the request | `download`, `preview`, `upload` |
| Correspondence | `communication`, `extract` and `institution_request` rows, each with its own catalogue (above); an extract's catalogue includes `audience_party` so the grant for external subjects is `audience_party = user.party`, and an institution request's includes `institution_party` so the responder grant is `institution_party = user.party` | `read`, `send`, `attach`; `acknowledge`, `respond`, `upload` |
| Audit and holds | `audit_event` rows and `preservation_hold` rows | `read_audit`, `read_audit_sensitive`; `place_hold`, `release_hold` |
| Action | the record row, action verb | any verb in the action list |
| Transition | the record row, action `transition:<name>` as published in the workflow definition (WFL-01); the workflow engine asks this engine before every transition (WFL-03) | `transition:<name>` |
| Report | `report_definition` rows; a report's own data query appends `predicateFor(subject, read, <underlying type>)` so drill-downs, scheduled output and exports see the same rows (REP-05) | `run`, `schedule`, `export` |
| Export | action `export` on the record type or report, plus the field controls, which decide what the export contains | `export` |

**Child records.** A record that exists only inside another record has no grants of its own: its `read`, `download` and `preview` are decided by its parent's `read` predicate, and every other action on it (`update`, `attach`, `send`, `add`, `transition:<name>`) by its parent's `update` predicate. Compiled, the child's `G` is `EXISTS (SELECT 1 FROM <parent> p WHERE p.tenant_id = r.tenant_id AND p.id = r.<parent_column> AND allowed_<parent>(p, <mapped action>))`, with the parent's full predicate (its restrictions, denials and grants) inside, so a protected case protects every decision, exhibit and custody event beneath it (POL-03) and a user implicated on a case reaches none of its findings (T4). Authored restrictions, denials and field rules on the child type still apply on top; authored grants on a child type are allowed and are OR-ed with the parent grant, so a tenant can open a child wider than its parent only on purpose. Parent chains longer than one step are followed to the root record. Links are not parents: `record_link` rows explain a relationship and the far end is decided by its own predicate (CAS-03, section 22).

| Child type | Parent (column) | Root |
|---|---|---|
| `allegation` (case_id), `exhibit` (case_id), `finding` (case_id), `decision` (case_id), `review_request` (case_id), `safeguard` (case_id), `institution_request` (case_id), `case_roster`, `case_supporting_team`, `case_classification` | `case` | case |
| `allegation_subject` (allegation_id) | `allegation` | case |
| `exhibit_version`, `custody_event` (exhibit_id) | `exhibit` | case |
| `finding_version` (finding_id), `recommendation` (finding_id) | `finding` | case |
| `action` (recommendation_id), then `action_extension` (action_id) | `recommendation` | case |
| `notice`, `remedy` (decision_id) | `decision` | case |
| `intake_screening` (intake_id) | `intake` | intake |
| `extract` | its audience record (`audience_record_type`, `audience_record_id`) when set, else its source record | varies |
| `party_role`, `ownership_history`, `preservation_hold` (`record_type`, `record_id`) | the record they are on, compiled as one `EXISTS` per possible parent type guarded by `record_type` | varies |
| `identity_disclosure` (identity_id) | `identity` | identity |

`intake`, `communication`, `case`, `trend_referral`, `party`, `identity` and `file` are roots with their own grants. A `file` additionally requires its owner record's `read` at request time (file level above). The section 22 trace-back from a remedy to the receipt is therefore walkable by a case handler without any link conveying rights: remedy and decision follow the case; the intake is readable because conversion to exactly one case transfers the intake's ownership to the case owner (design doc 01, decision 58) and the baseline grants intakes by owner unit like cases; the receipt communication follows the same ownership transfer when attached to one matter; a communication split across matters is reached through the extract whose audience record is the case.

### Field controls and the serializer hook

Rules of kind `field` name a resource type, a field, a control and a condition over the record and the subject. For a row that passed the predicate, the engine computes the control for every field of the DTO by evaluating the field rules in memory with the shared evaluator against the loaded row and the snapshot, and takes the most restrictive applicable control. Fields without a rule default to the resource type's default control, which is `read_only` for a `read` grant and `editable` only where an `update` grant exists.

Unknown at field level (POL-02): a field rule whose condition evaluates to unknown is treated as applicable when its control is more restrictive than the control the field would otherwise have, and as not applicable when its control is less restrictive. Unknown therefore always moves a field toward `hidden`. The seeded identity rules are two: control `masked` with condition `NOT (user.groups contains identity_custodians)`, and control `approved_reveal` with audience `identity_custodians`. For a custodian the first folds to `FALSE` and the second applies, so the field is `approved_reveal`. For anyone else the first applies and wins. For a subject whose group set is unknown both are unknown, both count as applicable, and `masked` wins as the more restrictive. Because `approved_reveal` only shows the reveal affordance and the reveal is the action `reveal_identity` decided through steps 3 to 6 with a grant of audience `identity_custodians`, an unknown control can never disclose a value.

The serializer hook runs after the query and before the response: `hidden` fields are removed from the DTO, `masked` fields are replaced by a stable marker object `{ masked: true }` so the client renders a placeholder and never receives the value, `read_only` and `editable` are sent as values with the control map attached. The hook is the only path from a row to a response body: exports, previews, notifications, search results and generated documents call it with the subject they serve (POL-04, POL-05, ANO-06). The same hook validates writes: a request that changes a field whose control is not `editable` for the subject is rejected whole, before any write, with a problem detail that names the field and not its value (POL-05, WFL-03).

Why the evaluator and not SQL for field controls: a `CASE` expression per field per rule would make every list query carry the field policy, bloat the plan and still leave the DTO to be masked in code. Evaluating the already-loaded row with the same tree is cheap, keeps one definition of the operators, and is what the browser runs for authoring previews (POL-06). The compiler and the evaluator are tested for agreement: a property test generates trees and rows and asserts that SQL and the evaluator return the same three-valued result.

### Inference control

- **Stably readable fields.** Before a list runs, the engine computes, for each catalogue field of the resource type, whether any field rule could give the subject a control worse than `read_only` on some row: a rule counts if its condition, with the subject-only parts folded, is not `FALSE`. Fields with no such rule are stably readable for this subject. Only stably readable fields may appear in a sort, a filter, a `contains` leaf in a user-supplied filter, or a search. `masked` and `approved_reveal` count as not readable here, so an investigator cannot filter on a masked reporter name and read it off the count or the order (POL-05, ANO-05).
- **Sorting and filtering.** A list request's sort and filter fields must be in the allow-list (ADR 0007) and stably readable. Otherwise the request is rejected with the same error as an unknown field, so a field the subject cannot read cannot be probed through sort order or filter counts.
- **Search.** Full-text indexes are built per field class: ordinary fields, identity fields and protected narrative fields each have their own `tsvector` column (decision 47). The search predicate uses only the vectors of classes that are stably readable for the subject. Readability of a class is computed from the field rules of the resource type that owns the fields in it: the identity class on a `case` row is denormalized from `identity` records, so its readability comes from the `identity` resource type's rules, not from `case`'s. Identity text is therefore not searchable by an investigator even on a case they can read (ANO-05, section 03 acceptance check).
- **Counts.** Every count uses `allowed(r)`. Dashboards and reports additionally apply small-group suppression (REP-05), which is a reporting rule layered on this predicate, not a replacement.
- **Existence.** A denied direct request returns the same not-found shape and timing class as a missing record. Links to unreadable records are absent, not marked (T6, CAS-03).
- **Previews and downloads.** A file is served only after `allowed(subject, download, file)` and the parent record's read decision both hold at the moment of the request; a URL copied earlier confers nothing (section 09 acceptance check).

### Groups, membership and synchronization

- `group` rows and `group_edge(parent_group_id, child_group_id, inheritance)` form a directed acyclic graph. A trigger recomputes `group_closure` on edge change and rejects an edge that would create a cycle, directly or through any path (IAM-02).
- Inheritance is per edge: `inherited` means a grant that names the parent applies to members of the child; `isolated` means it does not (IAM-03). The closure stores only inherited paths, so the snapshot's effective group set is direct memberships plus closure ancestors over inherited edges. Every path is kept (`group_closure.path`) for the explanation (IAM-02).
- `group_membership(user_id, group_id, source, valid_from, valid_to, sync_run_id, approved_by)`. Sources: `local` (approved by a membership administrator), `directory` (LDAP or SCIM sync, decision 22), `dynamic` (a condition over validated user attributes, evaluated on every snapshot build and never stored as a row; the source value appears in explanations and in the access review, which evaluates the rule over the active users). Stored memberships are end-dated, never deleted.
- `directory_sync_run(started_at, finished_at, status, accounts_seen, suspended, changed, removed)`. Reconciliation suspends users absent from the directory, updates attributes, ends memberships that disappeared, and records which users it verified (`user.verified_by_sync_run_id`). A suspended user fails step 1 on the next request. `sync.fresh` in the snapshot is false when the last successful run is older than the tenant threshold; the UI flags it. The rule has two thresholds (IAM-04): below the stale threshold nothing changes; between the stale and the hard-failure threshold the snapshot is built from stored memberships as they are, so ordinary access continues on the last good memberships, and the only effect is inside `roster_ok`, where a roster row of a directory-verified user (`user.source = 'directory'`) counts as absent, so unverified protected access fails closed and local-account roster members are unaffected; past the hard-failure threshold step 1 denies every directory-verified user (`sync_hard_failure`) and directory-sourced memberships are excluded from every snapshot, so a local user who holds a grant only through a directory group loses it too. Nothing in this rule depends on the row, so it is consistent with the per-request snapshot.
- Group management is an administrative capability (`manage_group_membership`), distinct from any record grant. Adding a user as a subgroup manager gives that capability on that subgroup only, cannot add the manager themself to a group that carries a privileged grant without an independent approver, and never touches restrictions (IAM-03, IAM-06).
- The authoring preview for a group change evaluates the published policy for the affected users before and after the change and lists the grants that would appear or disappear (IAM-03).
- Group, edge, membership, dynamic rule and sync-run changes are audit events with prior and new values (REP-03).

### Conflicts and implication

`conflict_declaration(user_id, record_type, record_id, party_id, reason, declared_by, declared_at, ended_at, ended_by)` records that a user is conflicted on a record (`record_id` set, `party_id` null) or with respect to a party wherever it appears (`party_id` set, `record_id` null); it is owned by the `core` module. The implication set of a user for a case is: unended party roles `subject` or `implicated_officer` on the case, or on any allegation of the case, whose party links to the user (design doc 01), plus unended conflict declarations naming the user and either the case or any party with a role on the case. The built-in implication restriction excludes the user from every action on the record, whatever their groups, roster or delegation (T4, RTE-04, POL-03). Its compiled form:

```sql
EXISTS (SELECT 1 FROM party_role pr JOIN party p ON p.tenant_id = pr.tenant_id AND p.id = pr.party_id
        WHERE pr.tenant_id = r.tenant_id AND pr.role IN ('subject', 'implicated_officer')
          AND pr.effective_from <= $now AND (pr.effective_to IS NULL OR pr.effective_to > $now)
          AND p.user_id = $user.id
          AND (   (pr.record_type = 'case' AND pr.record_id = r.id)
               OR (pr.record_type = 'allegation' AND pr.record_id IN
                     (SELECT a.id FROM allegation a WHERE a.tenant_id = r.tenant_id AND a.case_id = r.id))))
OR EXISTS (SELECT 1 FROM conflict_declaration cd
           WHERE cd.tenant_id = r.tenant_id AND cd.user_id = $user.id
             AND cd.declared_at <= $now AND (cd.ended_at IS NULL OR cd.ended_at > $now)
             AND (   (cd.record_type = 'case' AND cd.record_id = r.id)
                  OR cd.party_id IN (SELECT pr2.party_id FROM party_role pr2
                                     WHERE pr2.tenant_id = r.tenant_id AND pr2.record_type = 'case'
                                       AND pr2.record_id = r.id
                                       AND pr2.effective_from <= $now AND (pr2.effective_to IS NULL OR pr2.effective_to > $now))))
```

Under a delegation the fragment is emitted twice, once with the delegator's identifier (which is what `user.id` binds) and once with the delegate's own identifier.

### Delegation

`delegation(delegator_id, delegate_id, purpose, approver_id, scope_condition, duties, starts_at, ends_at, revoked_at, revoked_by)`. Scope is a condition over records; duties are the actions the delegate may perform. When a delegate acts under a delegation, the snapshot is built from the delegator's memberships and attributes, filtered to the duties, and the scope condition is appended to every grant as an extra conjunct, so the delegate can never exceed the delegator's authorized scope (IAM-05). In that snapshot `user.id`, `user.unit`, `user.directorate` and every other subject field are the delegator's, so `assignee = user.id` reaches the delegator's assignments and not the delegate's; the delegate's own identifier appears only in the implication restriction, which is emitted for both, and in the audit event's `actor`. Acting under a delegation is an explicit switch for the request, and a request carries one subject: the delegate's own grants do not apply while acting as delegate, and the delegator's do not apply when acting as themself. Both implication sets apply: the delegate is excluded from records on which either the delegator or the delegate is implicated or conflicted. Delegations are read on every request and validity is a comparison against the current time, so an expiry needs no event: it takes effect on the next request including through an existing direct link (section 08 acceptance check). Creating, approving and revoking a delegation are audit events (REP-03); audit events written under a delegation carry `acting_for` (RUN-03).

### Separation of duties

Four capability sets inside the tenant, assigned through groups like any other grant but with a `privileged` flag: `manage_group_membership`, `approve_policy`, `administer_tenant`, and record access. `administer_tenant` is the tenant's technical operations: settings and feature switches, credentials, identity provider, directory synchronization, retention catalogue, calendars, forms, taxonomies and identifier series; it carries no record access, no policy approval and no membership administration. The platform operator of design doc 02 is outside this engine and holds none of the four. A policy version cannot be approved by its author where the tenant configures that rule. A privileged grant (membership in a group carrying `approve_policy`, roster membership on a protected case, an emergency grant) needs an approver who is not the requester. `membership_review(group_id, reviewer_id, reviewed_at, outcome, remediation)` records periodic reviews, with a reminder task raised by the review schedule (IAM-06). A workflow transition that requires an independent actor (AUD-05 verifier, WFL-04 approvals) asks this engine whether the actor is the same person as a named prior actor, through the `separation` check in design doc 04.

### Protected records

A case with `protection = 'protected'` is subject to the built-in roster restriction: the row is excluded unless the subject is in `case_roster` with effective dates covering now, with duties covering the action, and verified under the stale-sync rule above (POL-03). Supervisors, directorate heads and cross-directorate groups have no effect, because restrictions are evaluated before grants. The implication restriction excludes a subject for every action including read, whatever their groups (T4, RTE-04).

The roster restriction and the roster grant share one subquery. `roster_ok(r)` is:

```sql
EXISTS (SELECT 1 FROM case_roster cr JOIN "user" u ON u.tenant_id = cr.tenant_id AND u.id = cr.user_id
        WHERE cr.tenant_id = r.tenant_id AND cr.case_id = r.id AND cr.user_id = $user.id
          AND cr.effective_from <= $now AND (cr.effective_to IS NULL OR cr.effective_to > $now)
          AND $action = ANY(cr.duties)
          AND ($sync_fresh OR u.source = 'local'))
```

The restriction is `r.protection = 'protected' AND NOT roster_ok(r)`; under `coalesce(..., true)` an unknown protection flag or an unreadable roster excludes the row. The roster grant is `r.protection = 'protected' AND roster_ok(r)`, so a named member needs no other grant to perform the duties named on their roster row and nothing else. The stale-synchronization restriction is the `$sync_fresh OR u.source = 'local'` term inside `roster_ok`: it is a property of the request, not of the row, and it is the only place in the predicate where freshness matters (IAM-04). Child records of a protected case inherit the restriction through the parent predicate. `$action` is the action being decided; for lists it is `read`.

Re-evaluation (POL-03 "before and after"): a transition that changes ownership, classification, protection or roster runs the actor's decision on the record as it is (may the actor make this change) and then, inside the same transaction, on the record as it will be, for the actor and for the new owner or assignee. If the post-change decision excludes the new owner or assignee, the change is rejected with an explanation that names the restriction and not the record details (WFL-03). After commit, sessions holding the record open re-fetch on their next action and get a denial if their grant is gone; nothing is cached that could serve the old decision.

### Explanation, simulation, emergency access

- **Explain.** A decision returns an explanation: the rule identifiers that matched in each layer, the membership paths that satisfied a grant, the snapshot hash, the policy version and the evaluation time. The SQL predicate yields one boolean, so for a direct request the engine runs the in-memory evaluator over the loaded row to produce the explanation; the property test is what guarantees it names the branches the SQL decision used. Reviewers with the `explain_access` capability may request the explanation for any (user, record) pair; the request is itself an audit event (POL-06).
- **Review users with access.** For a record, the engine evaluates the published policy in memory for each user in the candidate set and lists those allowed, with paths. The candidate set is the members of the groups in the audiences of the grants for the resource type plus roster members, or every active user of the tenant when any grant for the type has no audience. Logged as an audit event.
- **Simulate.** A draft policy version is compiled and run against a chosen population (records matching a condition, users in given groups). The result is the set of (user, record, action) decisions that differ from the published version, counted and listed. The simulation writes an audit event with the draft version, the population and the actor (T7).
- **Emergency access.** `emergency_grant(user_id, record_type, record_id, purpose, approver_id, starts_at, ends_at, notified_to)` is an extra grant source read in step 5. It is subject to steps 3 and 4 like any grant, so it never bypasses a restriction or a denial. Granting it writes an outbox row that notifies the configured recipients (RUN-02; never an inline send) and an audit event; every use under it is an audit event citing it; it ends at `ends_at` with no further action (POL-06).

### Policy versions

`policy_version(tenant_id, number, status, author_id, approver_id, created_at, published_at, retired_at, based_on_version_id)` with statuses `draft`, `test`, `approved`, `published`, `retired`. Exactly one published version per tenant at a time. `policy_rule(policy_version_id, kind, resource_type, actions, audience, condition, field, control, label, order)` rows are immutable once the version leaves `draft`. Publishing requires `approve_policy` by a different user than the author where configured (IAM-06). Rollback publishes a new version whose rules are copied from an earlier one, `based_on_version_id` pointing back; nothing is edited in place. Submit, approve, publish, retire and rollback are audit events (REP-03). Every decision cites the version it used, so a decision taken under version 3 is explainable after version 4 is live (T7, section 10 acceptance check).

Every version, including drafts and the baseline, contains the built-in roster restriction, implication restriction, stale-synchronization restriction and roster grant, and one built-in field rule: `closure_reason` on `case` is `hidden` when `closure_reason = 'merged' AND NOT merged_into_readable`, so a merged source reads as an ordinary administrative closure to anyone who may not read the target (CAS-03, ORG-06, design doc 01); they are not rows a tenant can edit. The seeded baseline version additionally contains: the identity field rules (control `masked` with condition `NOT (user.groups contains identity_custodians)`, control `approved_reveal` with audience `identity_custodians`), a grant for action `reveal_identity` on `identity` with audience `identity_custodians`, the directorate grant of IAM-01 (`read`, `update` on complaints with `protection = 'ordinary'` whose owner unit is within `user.directorate`, so a user without a directorate gets nothing from it), the same `read` grant on `intake` and `communication` by owner unit within `user.directorate`, the screening grants (audience `intake_screening`: `read`, `update` on `intake` and `read`, `send`, `attach` on `communication` whose owner unit is within `user.unit`), the supervisor grant (audience `designated_supervisors`, `read` on complaints with `protection = 'ordinary'`), the external responder grants (`read` on `extract` with `audience_party = user.party`; `read`, `acknowledge`, `respond`, `upload` on `institution_request` with `institution_party = user.party`), the tenant administration grant (audience `tenant_administrators`, `administer_tenant`), a `read` grant on `trend_referral` with audience `[audit_planning, designated_supervisors]` (design doc 01), the extract grant for external subjects above, the module access grants matching those, and the public channel capability rules. Everything else is denied until the tenant publishes its own version.

### Evidence

Every decision writes one `audit_event` (design doc 01, ADR 0003) with `action` (the requested action, or `deny`), `object_type`, `object_id` (null for lists, which set `list_filter_hash` instead), `result`, `policy_version_id`, `subject_snapshot_hash`, `at`, `correlation_id` and `explanation` (rule identifiers and paths, compact JSON). The `Decision` returned to the caller carries `explanationRef`, the identifier of that audit event. Design doc 01's `audit_event` row lists these columns. Field controls applied are recorded as the control map, never the masked values. Export and search events record the structured filter, the field classes searched, a hash of any free-text term and the result count, never the term itself or the rows (REP-03, CLAUDE.md "secrets never logged"). `subject_snapshot(hash, snapshot, first_seen_at)` is append-only and stores each distinct snapshot once. Together these are the "policy version, memberships, evaluation time, decision explanation and redacted evidence" the section 10 acceptance check requires for every fixture, and they are what the fixture tests assert.

Retention of evidence (OPS-07, ADR 0003): `audit_event`, `subject_snapshot`, `simulation_run` and `policy_version` are record types in the retention catalogue of design doc 02. A snapshot is disposable only when no retained audit event references its hash, which the retention job checks before deleting; a retired policy version is disposable only when no retained audit event cites it. A preservation hold on a case holds the audit events about that case and, through them, the snapshots and versions they cite.

### Interface in `packages/contracts`

```ts
interface PolicyEngine {
  decide(subject: SubjectRef, action: Action, resource: ResourceRef, ctx: Context): Promise<Decision>;
  predicateFor(subject: SubjectRef, action: Action, resourceType: ResourceType, ctx: Context): Promise<SQL>;
  fieldControls(subject: SubjectRef, row: Row, resourceType: ResourceType, ctx: Context): ControlMap;
  stablyReadable(subject: SubjectRef, resourceType: ResourceType, ctx: Context): Set<FieldPath>;
  explain(subject: SubjectRef, action: Action, resource: ResourceRef, ctx: Context): Promise<Explanation>;
  simulate(draft: PolicyVersionId, population: Population): Promise<SimulationResult>;
}
```

`Decision` carries `allowed`, `policyVersionId`, `snapshotHash`, `evaluatedAt` and `explanationRef`. `predicateFor` is what every list repository appends; a repository that queries a tenant table without it fails a lint rule.

### Spike findings

The policy-to-SQL spike ran on 2026-12-28 on `spike/policy-sql` (decision 9): a 1,300-line TypeScript project with the zod condition tree, the compiler emitting Drizzle `sql` fragments, the in-memory evaluator, a minimal foundation schema under `FORCE ROW LEVEL SECURITY` with the design doc 02 `SELECT` policy, and Vitest against a Testcontainers PostgreSQL 16. Fourteen tests passed: T1 to T7 as named above, `IAM-04.stale-sync-fails-closed`, `IAM-01.directorate-boundary` with a root-level and a unit-less user, the `NULL`-operand restriction, set `contains` and `is_empty` over effective-dated rows, `AIG-04` isolation across two tenants and with no or an empty tenant setting, and `POL-01.compiler-evaluator-agreement` as a 250-run property test over random trees, rows and snapshots including `NULL` folds nested in `and`, `or` and `not`. The branch was deleted after this section was written. What it confirmed and what it changed:

- **The compilation table holds.** Every operator compiled as the table states; the `coalesce` formula, the subject-only fold with `NULL::boolean` kept, the `CASE WHEN $v IS NULL` guard on `EXISTS` leaves, the `team` to `org_unit_closure` join for `within` (a group-owned team yields `FALSE`), and the effective-date form all agreed with the evaluator on every generated case.
- **Empty lists are definite, not unknown (corrected above).** `x = ANY('{}')` is `FALSE` and `x <> ALL('{}')` is `TRUE` in PostgreSQL even when `x` is `NULL`. An absent user attribute binds `NULL` and makes the leaf unknown; a present but empty attribute binds `'{}'` and makes `in` false and `not_in` true. The evaluator now matches, and the builder warns on `not_in` against a user list because an empty list grants everything the rule covers.
- **Arrays need `sql.param`.** A JavaScript array interpolated into a Drizzle `sql` template is expanded to a placeholder list (`$1, $2`), not bound as one array; `sql.param(value)` binds it as one value and node-postgres serializes it as an array literal. Every bound parameter also carries an explicit cast (`$1::uuid`, `$2::text[]`), because a bare `NULL` parameter has no type and `$1 IS NULL` fails to plan without one.
- **Predicate as text plus parameters.** `PgDialect.sqlToQuery` turns the fragment into `{ sql, params }`, so the same predicate is appended to a Drizzle query, a raw `pg` query, a `count(*)`, an `EXPLAIN` and the far-end join of a link without re-compilation; parameter numbering restarts per statement, so the caller appends its own parameters after the predicate's.
- **Plan shape.** With the tenant setting bound, every table access in the plan carries `tenant_id = nullif(current_setting(...))::uuid` as an index condition, including inside the subqueries; the roster and implication subqueries were planned as hashed sub-plans (fetched once per statement for the bound user, hashed by case), which is the right shape for lists. Two costs showed: the roster subquery appears twice (restriction and grant) and PostgreSQL does not merge them, and the implication fragment's `party` lookup by `user_id` had no index. The foundation migration adds `party (tenant_id, user_id)` and `case_roster (tenant_id, user_id, case_id)`; the duplicate sub-plan is accepted for now and revisited with volume data (NFR-02).
- **Parameter count.** The P1 read predicate for M bound 16 parameters, `$now` four times among them. Acceptable; binding `now` once through a CTE is an optimization, not a correctness matter.
- **Row-level security behaved as designed doc 02 states.** As `app_role`, a connection with no tenant setting read zero rows, with an empty-string setting zero rows, and tenant B saw none of tenant A's rows under identical display identifiers; a direct request for A's row under B returned nothing, which the API maps to not-found.
- **Toolchain notes for the code phase (Platform).** Node 22.24 and pnpm 12.31 through `fnm`; Vitest 5 swallows `console.log` in run mode, so tests write diagnostics to files; `fast-check` 5 needs a namespace import; TypeScript 7.1 type-checked the project unchanged; the first `pnpm add` stops on ignored build scripts (`cpu-features`, `protobufjs`, `ssh2`, all optional natives pulled by Testcontainers) and `pnpm approve-builds` or an allow-list in the workspace `package.json` is needed once.
- **Not exercised, so still to prove in the first migration:** `SECURITY DEFINER` guard functions, the delete guard and `held()`, `set_config` inside a pooled connection under load, the partitioned audit table, the per-field-class search vectors, and field controls through the serializer hook (the spike had no API layer).

## Data model

All tables are tenant tables under the design doc 02 template.

| Table | Key columns | Append-only |
|---|---|---|
| `group` | `name`, `labels`, `privileged`, `source` | no |
| `group_edge` | `parent_group_id`, `child_group_id`, `inheritance` | rows end-dated |
| `group_closure` | `ancestor_group_id`, `descendant_group_id`, `path` | rebuilt by trigger |
| `group_membership` | `user_id`, `group_id`, `source`, `valid_from`, `valid_to`, `sync_run_id`, `approved_by` | rows end-dated |
| `dynamic_membership_rule` | `group_id`, `condition`, `enabled` | versioned |
| `directory_sync_run` | `started_at`, `finished_at`, `status`, counts | yes |
| `user` | adds `status`, `source`, `verified_by_sync_run_id` | no |
| `user_attribute` | `user_id`, `name`, `value`, `source`, `validated_at` | history yes |
| `conflict_declaration` | `user_id`, `record_type`, `record_id`, `party_id`, `reason`, `declared_by`, `declared_at`, `ended_at`, `ended_by` | rows end-dated |
| `delegation` | `delegator_id`, `delegate_id`, `purpose`, `approver_id`, `scope_condition`, `duties`, `starts_at`, `ends_at`, `revoked_at`, `revoked_by` | revocation is an update of two columns, logged |
| `module` | `name`, `enabled` | no |
| `report_definition` | `name`, `underlying_type`, `query`, `owner_user_id`, `version` | versioned |
| `policy_version` | `number`, `status`, `author_id`, `approver_id`, `published_at`, `retired_at`, `based_on_version_id` | immutable after draft |
| `policy_rule` | `policy_version_id`, `kind`, `resource_type`, `actions`, `audience`, `condition`, `field`, `control`, `label`, `order` | immutable after draft |
| `field_catalogue` | `resource_type`, `path`, `type`, `expression`, `field_class`, `form_version_id` | versioned with forms |
| `emergency_grant` | `user_id`, `record_type`, `record_id`, `purpose`, `approver_id`, `starts_at`, `ends_at`, `notified_to` | yes |
| `membership_review` | `group_id`, `reviewer_id`, `reviewed_at`, `outcome`, `remediation` | yes |
| `subject_snapshot` | `hash`, `snapshot`, `first_seen_at` | yes |
| `simulation_run` | `draft_version_id`, `population`, `actor_id`, `at`, `result_ref` | yes |
| `audit_event` | adds `policy_version_id`, `subject_snapshot_hash`, `explanation` | yes (design doc 01) |

Conditions are stored as the validated JSON tree. The compiled SQL is never stored; it is a deterministic function of the version, the delegation scope and the fold vector and is cached in process.

## Tenant isolation

Inherits design doc 02 without deviation: every table above is a tenant table, the predicate never filters on the tenant setting because row-level security has already applied it (subqueries join `tenant_id` between tables for index use only), and the compiled-predicate cache is keyed by `(tenant_id, policy_version_id, action, resource_type, delegation scope hash, fold vector)`. Snapshots, explanations and simulation results are tenant rows. The public channel capability is bound to one tenant's channel binding (ADR 0008).

## Access control

This engine is the access control. Its own administration is subject to itself: reading policies needs `read` on `policy_version`, authoring needs `author_policy`, publishing needs `approve_policy`, explaining others' access needs `explain_access`, group management needs `manage_group_membership`, and tenant configuration needs `administer_tenant`; all are grants in the published version and are denied by default. Denials of these actions are logged like any other. Links convey no rights: no operator in the condition tree walks `record_link`, and a far-end record is filtered by its own predicate.

## Failure modes

- **Snapshot cannot be built** (directory unavailable, attribute source failing): the request is denied with reason `subject_unresolved`; nothing is granted from a partial snapshot (POL-02).
- **Stale synchronization:** flagged; protected access by directory-verified users fails closed in `roster_ok` (IAM-04); ordinary access continues on the last good memberships; past the hard-failure threshold directory-verified users are denied at step 1 and directory memberships leave every snapshot.
- **Concurrent policy publication:** the unique partial index on one published version per tenant makes the second publish fail; it is retried after re-reading.
- **Decision during a version change:** a request compiles against the version that was published when its transaction started; the audit event cites that version. Two requests in flight may use two versions; both are explainable.
- **Replayed request:** decisions are side-effect free except for the audit event, which carries the correlation ID; a replay writes a second event and the same decision.
- **Restore from backup:** policy versions, memberships, snapshots and audit events restore together (ADR 0003); a decision made after the snapshot is lost with its audit row, which the restore reconciliation of OPS-04 reports.
- **Compiler and evaluator disagree:** caught by the property test in CI; at runtime the SQL predicate is authoritative for rows and the evaluator for field controls, and a disagreement in production is logged as a defect event.

## Configuration and versioning

Administrators with the right capabilities author rules in the visual builder, test them in simulation, submit for approval, publish, retire and roll back. Groups, edges, dynamic rules, delegations and thresholds (stale synchronization, hard failure, emergency access duration) are configured per tenant. Running requests pin to the published version at transaction start; decisions cite it forever.

## Tests

Each fixture is one seed package and one expected-decision table, run through the generated API client and through Playwright (ADR 0010). Every test asserts the decision and the evidence: policy version, snapshot hash and stored snapshot, evaluation time, explanation and the control map.

Fixture seed (section 10): group Fraud Review with an inheriting subgroup Fraud Review Levant and an isolated subgroup Fraud Review Archive; group Designated Supervisors; group Identity Custodians; user M in Fraud Review Levant with regions `[SY]`, directory-sourced; user S in Designated Supervisors, not in Fraud Review; user I1 in Identity Custodians, directory-verified, roster member of `PROT` with duties `[read, update]`; user I2, local account, roster member of `PROT` with duties `[read]`; cases: `F-SY` (Fraud, Syria, ordinary), `F-LB` (Fraud, Lebanon, ordinary, unassigned), `F-LB2` (Fraud, Lebanon, ordinary, unassigned), `SVC-SY` (Service, Syria), `F-XX` (Fraud, country empty), `PROT` (Fraud, Syria, protected, roster `[I1, I2]`), with a `related` link from `F-SY` to `PROT`. Every version carries the built-in roster restriction, implication restriction, stale-sync restriction and roster grant. Published policy, version P1: grant `read` on case, audience `[Fraud Review]`, condition `(form.country IN user.regions AND classification.category = 'fraud') OR assignee = user.id`; grant `read` on case, audience `[Designated Supervisors]`, condition `classification.category = 'fraud'`; grant `export` on case, audience `[Designated Supervisors]`, condition `classification.category = 'fraud'` (so the T6 export leg is a real grant that covers `PROT` but for the roster); the seeded identity field rules. Each fixture starts from this seed; changes made in one fixture do not carry into another. Version P0, used by T1 only, has a single authored grant with condition `classification.category = 'fraud'` and no audience; `PROT` stays protected under P0 because the roster restriction is built in.

| Test | Spec check | What it asserts |
|---|---|---|
| `POL-01.T1-one-field` | T1 | Under version P0, `F-SY` appears in list, count and direct request for any active user; `SVC-SY` is absent from the list, excluded from the count and returns not-found on direct request. |
| `POL-01.T2-and` | T2 | Under P1, M reads `F-SY`. `F-LB` is denied on direct request, absent from lists and counts. Explanation names the AND branch and M's membership path Fraud Review Levant to Fraud Review through the inherited edge. |
| `POL-01.T3-or` | T3 | Assign `F-LB` to M. M reads `F-LB`; M cannot update, export or transfer it (grant is read only); `F-LB2` stays denied. |
| `POL-02.T4-deny` | T4 | Add M as `implicated_officer` party on `F-SY` and add M to Designated Supervisors, whose grant also covers `F-SY`. M's open session's next request on `F-SY` is denied; the list no longer contains it; the explanation names the implication restriction. |
| `POL-02.T5-unknown` | T5 | Remove M's `regions` attribute, clear `F-SY`'s country and assignment. M is denied on `F-SY`, `F-XX`, `F-LB` and `F-LB2`. Assign `PROT` to M, so that the `assignee = user.id` branch of the Fraud Review grant is definitely true for M, then clear `PROT`'s classification: M is still denied and the explanation names the roster restriction as the matched rule. No branch yields a grant; the explanation shows unknown resolved to deny on each leaf. |
| `POL-03.T6-restricted` | T6 | S holds the supervisor fraud `read` and `export` grants, which cover `PROT` but for the roster. S searches for `PROT` by reference and text, exports fraud cases (the export runs under the `export` grant and contains the ordinary fraud cases), opens `F-SY`'s related matters, and reads the fraud count. `PROT` is in none of them, the count equals the count without `PROT`, the related list of `F-SY` is empty, and the direct request returns not-found with the same shape as a missing identifier. I1 and I2 read `PROT` through the roster grant alone; I2 cannot update it. |
| `POL-06.T7-change` | T7 | Draft version P2 adds a second grant rule, `read` on case, audience `[Fraud Review Levant]`, condition `form.country = 'LB' AND classification.category = 'fraud'` (a rule has one audience, so the extension is a new rule, not an edit of the Fraud Review grant). From the base seed, simulation over users M, S, I1, I2 and all seeded cases lists `(M, F-LB)` and `(M, F-LB2)` as the only newly allowed pairs; publish with an approver other than the author; M reads `F-LB`; roll back to P1 as P3; M is denied; both decisions cite their versions and the simulation is in the audit log. |
| `POL-02.regional-fraud-vs-domestic-edit` | Section 09 acceptance check | User with a regional fraud read grant and a separate domestic edit grant: editing a foreign fraud case, exporting protected fields and opening a direct file URL after removal are each denied and each denial is logged with its explanation. |
| `IAM-01.directorate-boundary-and-supervisor-view` | IAM-01, Annex A row 5 | Two directorates under one root and one supervisor: a directorate user reads only complaints owned within their own directorate; a user whose primary unit sits directly under the root, with no directorate ancestor, reads no complaint through the directorate grant; a user whose primary membership was end-dated yesterday reads none either; the supervisor reads ordinary complaints of both directorates and none of the protected ones; identity fields are masked for all. |
| `IAM-02.membership-removed-mid-session` | Section 08 acceptance check | Officer in two nested groups and a temporary assignment; one membership removed and the assignment expired during an active session; the next request through an existing direct link succeeds only within the remaining scope. |
| `IAM-05.delegation-expired-mid-session` | Section 08 acceptance check, IAM-05 | A delegation ends while the delegate has a record open; the next request is denied with no event having fired; `acting_for` appears on the earlier audit events only. |
| `IAM-05.delegator-implication-applies` | IAM-05 "Limit access to the delegator's authorized scope" | A delegate is denied a record on which the delegator is implicated, even inside the delegation scope. |
| `IAM-02.cycle-rejected` | IAM-02 | An edge that closes a cycle through three groups is rejected by the trigger. |
| `IAM-03.isolated-edge-blocks-inheritance` | IAM-03 | A grant with audience Fraud Review reaches M through the inherited edge and not a member of Fraud Review Archive through the isolated one; the preview shows the difference before saving. |
| `IAM-03.subgroup-manager-gains-no-access` | IAM-03 | Making a user subgroup manager grants no case read and the user cannot add themself to a privileged group without an approver. |
| `IAM-04.stale-sync-fails-closed` | IAM-04 | With the last sync older than the stale threshold, I1 (directory-verified) is denied on `PROT`; M is still allowed on `F-SY` through the last good memberships; I2 (local) is still allowed on `PROT`; the UI shows the stale flag. Past the hard-failure threshold, M and I1 are denied at step 1 with `sync_hard_failure`, I2 still reads `PROT`, and a local user whose only path to the Fraud Review grant is a directory-sourced membership is denied on `F-SY`. |
| `IAM-05.delegate-binds-delegator-id` | IAM-05 | A delegate acting for M reads `F-LB` after it is assigned to M, through `assignee = user.id`, and does not read a case assigned to the delegate themself while acting under the delegation; `actor` is the delegate and `acting_for` is M on the audit event. |
| `IAM-04.dynamic-membership-follows-attribute` | IAM-04 "dynamic membership by validated user attributes" | A dynamic rule puts users with validated attribute `duty = fraud` into Fraud Review; changing M's attribute removes M's access on the next request with no sync run and no stored membership row. |
| `POL-04.child-records-follow-parent` | POL-04, POL-03, CAS-03 | A decision, a remedy and a notice under `F-SY` are readable by exactly the users who read `F-SY`; the same records under `PROT` are readable by I1 and I2 only; a user implicated on `F-SY` reads none of its allegations; a `related` link from a readable case to an unreadable one yields nothing at the far end. |
| `CAS-03.trace-back-without-link-rights` | Section 22 acceptance check | A directorate handler of `F-SY` walks remedy to decision to case to intake to receipt communication, each step decided by that record's own predicate; a screening officer reads the intake and the communication of an unconverted report and not the case produced from another intake; nothing in either walk reads `record_link` for rights. |
| `CAS-04.external-responder-scope` | CAS-04 | An external user whose `party_account` maps to institution A reads, acknowledges, responds to and uploads on A's institution requests and the extracts addressed to A, and gets not-found on B's requests, on the parent case and on the source communication. |
| `IAM-04.suspended-account-loses-access` | IAM-04 "Reconcile suspended, changed and removed accounts" | A sync run that finds a user absent from the directory suspends the user; the user's next request fails at step 1 and is logged. |
| `IAM-06.no-self-approval` | IAM-06 | The author of a policy version cannot publish it; a privileged grant without an independent approver is rejected. |
| `IAM-06.membership-review-recorded` | IAM-06 "Review memberships periodically and record remediation" | A due review raises a task; recording it stores reviewer, outcome and remediation; an overdue review is visible to the policy approver. |
| `POL-03.reevaluation-on-ownership-change` | POL-03 "Reevaluate before and after" | Transferring `PROT` to a team whose new assignee is implicated is rejected with the restriction named and no record detail; transferring to an eligible roster member succeeds and the prior assignee is denied on the next request. |
| `POL-04.field-controls-most-restrictive` | Section 10 field policy | An investigator reads a case with identity fields masked; a custodian with an approved purpose reveals them and the reveal is logged with the matter; an ordinary export contains no identity field; an investigator can add an exhibit version but cannot alter version 0. |
| `POL-04.unknown-field-condition-masks` | POL-02 at field level | A user with no `duties` attribute gets identity fields masked under the custodian rule. |
| `POL-04.module-transition-report-levels` | POL-04 | A user without the `investigations` module grant sees no module and gets not-found on its routes; a transition the user lacks is refused with the unmet requirement named; a report runs with the same rows as the user's list. |
| `POL-05.hidden-field-sort-rejected` | POL-05 | Sorting or filtering a list by a field that is not stably readable for the subject, including a masked field, is rejected with the unknown-field error. |
| `POL-05.unauthorized-field-update-rejected` | POL-05 | An update that changes a `read_only` field is rejected whole, before any write. |
| `POL-05.search-excludes-hidden-classes` | POL-05, ANO-05 | Searching identity text as an investigator returns nothing, as a custodian returns the case; the search audit event holds a hash of the term, not the term. |
| `POL-05.notification-recipient-checked` | POL-05, RTE-04 | A notification about `PROT` is not sent to a recipient who fails its read decision at send time. |
| `POL-05.export-rebuilds-snapshot` | POL-05 "background jobs ... exports" | A membership removed between an export request and its run leaves the lost rows out of the export. |
| `POL-06.emergency-access-bounded` | POL-06 | An emergency grant with purpose, approver and end time lets the user read a record, writes an outbox notification and an audit event per use, stops at the end time, and never reads a record on which the user is implicated. |
| `POL-06.explain-and-review-logged` | POL-06 | Explaining a decision and listing users with access each produce an audit event with the actor and the target. |
| `POL-01.compiler-evaluator-agreement` | POL-01, POL-02 | Property test: for generated trees and rows, the SQL predicate and the evaluator return the same three-valued result, including subject-only leaves that fold to `NULL` nested inside `and`, `or` and `not` with record leaves, absent attributes bound as `NULL`, and the built-in fragments; and the evaluator's explanation names a matched grant branch exactly when SQL allows the row. |
| `REP-03.decision-evidence-retained` | Section 10 acceptance check | For every fixture run, the audit event carries policy version, snapshot hash resolving to a stored snapshot, evaluation time, explanation and control map, and contains no masked value or search text; publish, membership and delegation changes have their own events. |

## Open questions

| Question | Owner (section 21 role) | Needed by |
|---|---|---|
| Supervisor cross-directorate visibility: read of ordinary complaints only, or also of case files and correspondence (IAM-01). | Oversight heads | before the first migration |
| Who may see protected cases and who handles allegations against senior leadership; the alternate authority for conflicts (POL-03). | Oversight heads | before the first migration |
| Stale synchronization threshold and the hard-failure threshold (IAM-04). | IT and security | before the pilot |
| Recipients of emergency-access notifications and the maximum duration (POL-06). | Oversight heads | before the pilot |
| Whether the designated supervisor view is itself a protected capability needing independent approval (IAM-06). | Oversight heads | before the pilot |

## Decisions log

- 2026-12-27: first draft. Decisions 44 to 47 recorded in `docs/DECISIONS.md`: one predicate for every surface with fail-closed three-valued logic; one condition tree with two executors (SQL compiler for rows, evaluator for field controls and simulation); per-request subject snapshot bound as parameters and stored by hash as evidence; per-field-class search vectors. Spike findings pending the Node 22 toolchain.
- 2026-12-27: second `spec-reviewer` run, 14 findings, all applied: unknown folds emitted as a `NULL::boolean` literal and never simplified; control order `hidden > masked > approved_reveal > read_only > editable` with the reveal as a separate action; roster, implication and stale-sync restrictions and the roster grant made built-in with compiled SQL; `within` compiled through the `team` join; implication set covers allegation-level subjects and conflicts by party; T5 roster leg isolated by assigning `PROT` to S; T7 restated as a policy change; candidate set for access review covers audience-less grants; cache key includes the delegation scope; identity search class governed by the `identity` resource type's rules; catalogue and audit column names aligned with design doc 01; seed extended with `F-LB2`, I2 and named groups; explanation produced by the evaluator over the loaded row.
- 2026-12-27: `spec-reviewer` run, 18 findings, all applied: `user` field references and rule audiences added so a grant can be scoped to a group, folded in memory before SQL emission (decision 51); stably readable fields defined and sort, filter, contains and search limited to them, masked counted as unreadable; unknown field-rule conditions move toward hidden; snapshot cache removed, snapshot built every request, time-based validity for delegations and memberships, export jobs rebuild the snapshot at run; absent attributes bind `NULL`; empty rule kinds emit `FALSE`, validator rejects empty lists and groups; T5 removes the user's regions; T6 seed given a supervisor grant and a related link; IAM-01, POL-03 re-evaluation, POL-06 emergency and explain, IAM-04 suspension, IAM-06 review tests added; stale-sync "unverified" defined on users and memberships; POL-04 levels each given a resource type, row and actions; service subject removed; both implication sets under delegation; search terms hashed and administrative changes listed as audit events; evidence retention classes and hold behaviour; tenant join in subqueries stated; emergency notification through the outbox; `conflict_declaration` table added.
- 2026-12-28: `spike/policy-sql` ran and was deleted (decision 66): compilation table confirmed by T1 to T7 and a 250-run compiler-evaluator property test against PostgreSQL 16 with row-level security; empty-list semantics corrected for `in`, `not_in` and `field_to_user in`; `sql.param` and explicit casts for every bound parameter; `party (tenant_id, user_id)` and `case_roster (tenant_id, user_id, case_id)` indexes required; findings section written.
- 2026-12-28: built-in merge field rule and the `merged_into_readable`, `closure_class`, `closure_reason`, `closed_at` catalogue entries added for design doc 01's administrative closure (decision 64).
- 2026-12-27: the coordinating Claude session's review and an independent spec-reviewer pass found nine defects, all applied (decisions 56 to 59): `user.directorate` added to the snapshot and bound by the IAM-01 grant, with an absent directorate denying, and `EXISTS`-shaped leaves wrapped so an absent operand is unknown rather than false; the stale-synchronization rule restated as a per-request rule with the roster subquery as the only fail-closed point and the hard-failure behaviour stated (IAM-04); T5 uses M as `PROT`'s assignee; P1 seeds an `export` grant so the T6 export leg is real; T7's extension is a second grant rule; child records take their parent's decision with a parent table, catalogues for `intake`, `communication`, `extract` and `institution_request`, baseline grants for intake, communication, screening, external responders and tenant administration, and the intake ownership transfer on single conversion (design doc 01); `user.id` binds the delegator, an ended primary membership yields an absent unit, dynamic memberships are evaluated per snapshot; effective-date checks made uniform including `parties.<role>` and the implication fragment; `operate_platform` replaced by `administer_tenant` inside the tenant (IAM-06). Status stays Reviewed; the compilation table and fold rules remain to be confirmed by the `spike/policy-sql` spike, now unblocked.
