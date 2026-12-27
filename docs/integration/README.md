# Integration catalogue

- **Track:** Platform. **Design document 09** (DOCUMENTATION_PLAN.md) grows from this file; one file per adapter joins it.
- **Covers:** OPS-03, OPS-06, OPS-01 (external connections), SUP-04, IAM-04, COM-01, SLA-04, RTE-02, AIG-01 to AIG-06, AID-05. Decisions 4, 22, 23, 36.

Every system outside the platform is reached through an adapter. An adapter is a package that
implements one of the interfaces below, is configured per tenant as data, and is listed in the
OPS-01 dependency list (`docs/ops/README.md`). Default is no adapter: a fresh installation makes
no outbound connection at all.

## Adapter categories

| Category | Package | Interface it implements | Concrete adapters planned | Used by |
|---|---|---|---|---|
| Directory | `packages/adapters-directory` | `DirectorySource`: list users and groups, read membership, map attributes to the org tree (IAM-04, ORG-01) | Active Directory over LDAP or LDAPS; SCIM 2.0 inbound if the customer offers it | Core sync job in the worker |
| Single sign-on | `packages/adapters-sso` | `IdentityProvider`: start sign-in, validate assertion or token, read claims, single logout (IAM-01, IAM-02) | SAML 2.0 (ADFS, Entra ID, Keycloak); OIDC (any conformant provider); local accounts as fallback and break-glass (decision 22) | api sign-in |
| Mail inbound | `packages/adapters-mail` | `MailboxSource`: poll a mailbox, fetch messages with attachments, mark processed, detect unavailability (COM-01, COM-02, ANO-01) | IMAP with IDLE or polling; Exchange Web Services; Microsoft Graph | Intake polling job in the worker |
| Mail outbound | `packages/adapters-mail` | `MailSender`: send a rendered message with attachments from an outbox row (RUN-02, SLA-04, RTE-02) | SMTP with STARTTLS or implicit TLS; Microsoft Graph sendMail | Outbox dispatcher in the worker |
| SMS | `packages/adapters-sms` | `SmsSender`: send a short message from an outbox row, report delivery state (SLA-04) | HTTP gateways per customer; a file-drop adapter for environments without a gateway | Outbox dispatcher |
| Bank exchange | `packages/adapters-exchange` (opens with the Intake or Workflow track) | `CaseExchange`: send a case extract to a responding institution and receive its reply (CAS-04, OPS-03) | Secure file exchange (SFTP with signed manifests); REST exchange when a counterpart API exists | Workflow, CAS-04 portal |
| AI gateway | `packages/ai-gateway` (AI track, after M3) | `ModelGateway`: chat completion, extraction, embedding, behind the per-tenant switch (AIG-01 to AIG-06) | OpenAI-compatible endpoint through LiteLLM Proxy or an equivalent the customer hosts | Extraction and assist features, review gate (AID-05) |

Interfaces live in `packages/contracts` (Core owns the file; Platform proposes it in a `contract/`
pull request, decision 18). Each interface has a `health()` method and a `describe()` method that
returns the dependency-list row for OPS-01.

## Per-tenant configuration shape

Configuration only, never per-tenant code (decision 23). An adapter instance is a row of tenant
data, versioned and published like every other configuration (ORG-04 pattern):

```
AdapterInstance {
  tenantId
  category        directory | sso | mail-inbound | mail-outbound | sms | exchange | ai-gateway
  adapterKey      which implementation, e.g. "ldap", "saml", "imap", "smtp", "graph"
  name            shown to administrators
  enabled         boolean; false stops polling and sending, keeps configuration
  version         integer; running jobs pin to the version they started with
  settings        JSON validated by the adapter's zod schema: hosts, ports, folders, mappings, timeouts
  credentialRef   reference into the credential store, never the secret itself
  scope           what this instance may touch: mailbox addresses, groups, sending domains, model purposes
  healthPolicy    probe interval, failure threshold before "unavailable", who is alerted
  owner           technical owner on the customer side (OPS-03), free text and contact
  createdBy, publishedAt, audit entries on every change (REP-02)
}
```

Rules:

- **Credentials** are stored encrypted with the tenant key (ADR 0004) in a separate table with no
  read API; the worker decrypts in memory at use. Logs and telemetry carry the `credentialRef`,
  never the value (OPS-06, engineering rule "secrets never logged").
- **Scope** is enforced by the adapter, not only by configuration: a mail adapter rejects a send
  from an address outside its sending domains, a directory adapter imports only the groups it is
  scoped to, an AI adapter refuses a purpose or data class the tenant did not approve (AIG-04).
- **Versions** pin: a running poll or send uses the settings version it started with. Publishing
  a new version takes effect at the next job.
- **One tenant, many instances** is allowed (two mailboxes, a primary and a fallback SMS gateway).
  Instances never cross tenants. The worker opens an adapter inside tenant context only.
- **Health** is probed on the adapter's interval and recorded as a tenant-visible status, with a
  denial-style audit entry when a probe fails (REP-03), so the section 17 acceptance check can be
  read from the record.

## Degraded-mode rule

The section 17 acceptance check disconnects the declared external services and verifies the
documented behaviour. The rule every adapter follows (AIG-01, OPS-01, SUP-04):

1. **The core keeps working.** Registration, routing, assignment, transitions, deadlines, audit,
   search and export never depend on an adapter. Loss of any external system changes how
   messages arrive and leave, never whether a case can be worked.
2. **Nothing is lost, nothing is duplicated.** Outbound work stays in the outbox with its stable
   execution ID until the adapter is back, then goes out once (RUN-02). Inbound mail stays on the
   server until it is stored and acknowledged, so a crash mid-poll re-reads rather than drops
   (COM-02 duplicate handling applies).
3. **The platform says so.** A failing probe sets the instance to `unavailable`, raises the
   configured alert, shows the state to administrators and records it in the audit. Deadlines
   that depend on a delivery (for example an acknowledgement not sent) still run; the breach is
   attributed to the unavailable channel in the record, not hidden.
4. **Degraded, not broken, for sign-in.** If the identity provider is unavailable, local
   fallback and break-glass accounts (decision 22) still sign in, with every use logged.
5. **AI is off by default and off is a full feature.** With no gateway configured the AI
   controls are hidden and every server path is blocked (AIG-01). Disabling a gateway cancels its
   queued work (AIG-02 behaviour, documented in the AI gateway file).
6. **Each adapter file states its degraded mode in one table**: what stops, what queues, what the
   user sees, what the administrator sees, how recovery is verified. That table is copied into
   the "Lost connectivity" column of the OPS-01 dependency list.

## Per-adapter file

One Markdown file per concrete adapter is added beside this README as it is built
(`ldap.md`, `saml.md`, `oidc.md`, `imap.md`, `ews.md`, `graph.md`, `smtp.md`, `sms-http.md`,
`exchange-sftp.md`, `ai-gateway.md`). Each uses the same headings:

1. Purpose and requirement IDs
2. Protocol, versions and the customer-side product it was tested against
3. Settings schema (the zod schema in prose) and scope fields
4. Credentials: type, rotation, where stored
5. Health probe
6. Degraded mode table
7. Interface test (OPS-03): the automated test name and the manual test, with fixture server used in CI
8. Dependency-list row for OPS-01
9. Open questions for the customer

## Open questions

Recorded in `docs/tracks/platform.md` and `docs/TASKS.md`: SSO protocol and identity provider,
mail protocol for the pilot tenant, and whether a bank exchange counterpart exists at the first
customer.
