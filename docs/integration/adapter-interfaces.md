# Adapter interfaces (proposal for `packages/contracts`)

- **Track:** Platform. **Status:** Draft 2026-12-27, for Core to place in `packages/contracts` once the tenant context type exists (decision 18).
- **Covers:** OPS-01, OPS-03, OPS-06, IAM-01, IAM-02, IAM-04, COM-01, COM-02, SLA-04, RTE-02, RUN-02, ANO-01. Companion to `README.md` in this directory.

Five interfaces, one per adapter category that opens before M3. Every adapter is constructed
inside tenant context and never outlives it. Two methods are common to all: `health()` runs the
probe described in the catalogue, and `describe()` returns the row the OPS-01 dependency list
prints (`docs/ops/README.md`), so the list is generated from running configuration and cannot
drift from it.

## Design rules the interfaces encode

1. **Tenant-bound construction.** An adapter factory receives the tenant context and the
   published `AdapterInstance` version; the instance cannot be re-pointed at another tenant.
2. **Credentials by reference.** Interfaces never carry secrets. The factory resolves
   `credentialRef` through the tenant credential store at construction and keeps the value in
   memory only.
3. **Idempotent sends.** `MailSender.send` and `SmsSender.send` take the outbox execution ID and
   must be safe to call twice with the same ID (RUN-02). An adapter that cannot deduplicate on the
   remote side returns the same `DeliveryReceipt` it stored for that ID.
4. **At-least-once reads with acknowledgement.** `MailboxSource.fetch` returns messages and a
   token; the caller stores the message, then calls `acknowledge(token)`. A crash between the two
   re-reads the message (COM-02 duplicate handling is the caller's job).
5. **Errors are typed.** Every method rejects with an `AdapterError` that says whether the failure
   is `unavailable` (retry later, counts toward the health threshold), `rejected` (permanent for
   this input, do not retry), `misconfigured` (stop and alert the administrator) or
   `scope_violation` (the request asked for something outside the instance's scope; logged as a
   denial, REP-03).
6. **No logging inside adapters.** Adapters return structured results; the caller logs with
   correlation IDs and without message bodies or credentials (OPS-06).

## Common types

```ts
import type { TenantContext } from "./tenant";          // Core's type, decision 41
import type { ExecutionId } from "./outbox";             // RUN-02 stable execution ID

export type AdapterCategory =
  | "directory" | "sso" | "mail-inbound" | "mail-outbound" | "sms" | "exchange" | "ai-gateway";

export interface AdapterInstanceRef {
  tenantId: string;
  instanceId: string;
  category: AdapterCategory;
  adapterKey: string;          // "ldap", "scim", "saml", "oidc", "local", "imap", "ews", "graph", "smtp", "sms-http", "sms-file"
  version: number;             // published configuration version the running job pinned to
}

/** One row of the OPS-01 dependency list, generated from live configuration. */
export interface DependencyRow {
  component: string;           // "Mail inbound: IMAP (finance-complaints@bank.example)"
  role: string;                // what breaks without it, one sentence
  version: string;             // protocol or product version seen at the last probe, or "unknown"
  licence: "n/a-external";     // external systems carry no licence row; the adapter package's own licence is in the image row
  source: string;              // host or endpoint, without credentials
  phonesHome: "no";            // adapters call only the configured endpoint
  lostConnectivity: string;    // the degraded-mode sentence from the adapter's catalogue file
  failurePoint: string;
  mitigation: string;
  owner: string | null;        // technical owner named by the customer (OPS-03), null until recorded
  evidence: string;            // last interface test name and date
}

export type HealthState = "healthy" | "degraded" | "unavailable" | "misconfigured";

export interface HealthReport {
  state: HealthState;
  checkedAt: Date;
  latencyMs?: number;
  detail?: string;             // never includes credentials or message content
}

export type AdapterErrorKind = "unavailable" | "rejected" | "misconfigured" | "scope_violation";

export class AdapterError extends Error {
  constructor(
    public readonly kind: AdapterErrorKind,
    message: string,
    public readonly retryAfterMs?: number,
    public readonly cause?: unknown,
  ) { super(message); this.name = "AdapterError"; }
}

export interface Adapter {
  readonly ref: AdapterInstanceRef;
  health(): Promise<HealthReport>;
  describe(): DependencyRow;
  close(): Promise<void>;
}

/** Every adapter package exports one factory per adapterKey; Core registers them by category. */
export interface AdapterFactory<TSettings, TAdapter extends Adapter> {
  readonly category: AdapterCategory;
  readonly adapterKey: string;
  readonly settingsSchema: import("zod").ZodType<TSettings>;   // validated at publish time
  create(ctx: TenantContext, ref: AdapterInstanceRef, settings: TSettings, credentials: ResolvedCredentials): Promise<TAdapter>;
}

/** Resolved in memory from credentialRef at construction; never serialised. */
export type ResolvedCredentials = Readonly<Record<string, string>>;
```

## DirectorySource (IAM-04, ORG-01)

Reads users and groups from Active Directory over LDAP or LDAPS, or accepts SCIM pushes. The
sync job in the worker diffs the result against tenant tables; the adapter never writes.

```ts
export interface DirectoryUser {
  externalId: string;          // objectGUID or SCIM id, stable across renames
  username: string;            // sAMAccountName or userName
  displayName: string;
  email?: string;
  attributes: Record<string, string | string[]>;   // only attributes in settings.attributeAllowList
  disabled: boolean;
  groupExternalIds: string[];
}

export interface DirectoryGroup {
  externalId: string;
  name: string;
  memberExternalIds: string[];
  parentExternalIds: string[];                    // nested groups, resolved by Core (decision 46 inherited edges)
}

export interface DirectoryPage<T> { items: T[]; nextCursor?: string; }

export interface DirectorySource extends Adapter {
  /** Groups the instance is scoped to; anything outside is never returned. */
  listGroups(cursor?: string): Promise<DirectoryPage<DirectoryGroup>>;
  /** Users who are members of a scoped group, directly or through nesting. */
  listUsers(cursor?: string): Promise<DirectoryPage<DirectoryUser>>;
  /** Optional incremental read when the directory supports it (uSNChanged, DirSync, SCIM events). */
  changesSince?(watermark: string): Promise<{ users: DirectoryUser[]; groups: DirectoryGroup[]; removedExternalIds: string[]; nextWatermark: string }>;
}
```

Scope: `settings.groupBaseDns` or `settings.scimGroupFilter`; `settings.attributeAllowList`.
Degraded: sync pauses, existing memberships stay in force with their last sync time shown
(IAM-04 freshness is part of the subject snapshot, decision 46).

## IdentityProvider (IAM-01, IAM-02)

SAML 2.0, OIDC, or local accounts. The api owns sessions; the adapter only proves identity.

```ts
export interface SignInStart {
  redirectUrl: string;         // where to send the browser
  state: string;               // opaque, stored server-side with an expiry
}

export interface Assertion {
  subjectExternalId: string;   // NameID or sub; matched to DirectoryUser.externalId or a tenant mapping rule
  username?: string;
  email?: string;
  displayName?: string;
  groups?: string[];           // only if the tenant chose provider groups over directory sync
  authenticatedAt: Date;
  authnStrength: "password" | "mfa" | "certificate" | "unknown";   // OPS-06 privileged access requires "mfa" or stronger
  sessionIndex?: string;       // for single logout
  raw: never;                  // the raw assertion is never exposed past validation
}

export interface IdentityProvider extends Adapter {
  startSignIn(returnTo: string): Promise<SignInStart>;
  /** Validates signature, audience, issuer, timestamps and replay; throws AdapterError("rejected") otherwise. */
  completeSignIn(callbackParams: Record<string, string>, state: string): Promise<Assertion>;
  startSignOut?(sessionIndex: string, returnTo: string): Promise<SignInStart>;
  /** Service-provider metadata or OIDC client details the customer registers on their side. */
  providerRegistrationInfo(): Promise<{ metadataXml?: string; redirectUris: string[]; entityId?: string }>;
}
```

Degraded: when `health()` is `unavailable`, the sign-in page offers the local fallback and
break-glass accounts (decision 22); every such sign-in is audited with the reason.

## MailboxSource (COM-01, COM-02, ANO-01)

IMAP, Exchange Web Services or Microsoft Graph. One instance per mailbox. The anonymous mailbox
(ANO-01) is an instance with `settings.anonymous = true`, which makes the adapter strip sender
identity before returning the message and never return raw headers.

```ts
export interface InboundAttachment {
  filename: string;
  contentType: string;
  sizeBytes: number;
  content: () => Promise<Uint8Array>;             // streamed on demand; the caller encrypts and stores it (ADR 0004)
}

export interface InboundMessage {
  providerMessageId: string;   // IMAP UID or Graph id, unique within the mailbox
  messageId?: string;          // RFC 5322 Message-ID, used for COM-02 duplicate detection
  inReplyTo?: string;
  references: string[];
  receivedAt: Date;
  from?: { address: string; name?: string };      // absent when settings.anonymous
  to: string[];
  subject: string;
  text?: string;
  html?: string;
  attachments: InboundAttachment[];
  headersAllowList: Record<string, string>;      // only headers named in settings.headerAllowList
}

export interface FetchResult {
  messages: InboundMessage[];
  tokens: string[];            // one per message, passed back to acknowledge()
  watermark?: string;          // next poll starts here
}

export interface MailboxSource extends Adapter {
  fetch(limit: number, watermark?: string): Promise<FetchResult>;
  /** Marks messages processed on the server (flag, move to a folder, or delete per settings.afterFetch). */
  acknowledge(tokens: string[]): Promise<void>;
}
```

Degraded: polling stops, the mailbox is marked `unavailable`, intake from other channels
continues, and the receipt clock for mail (SLA-01) is not started because nothing was received.
When the mailbox returns, messages are read from the server in arrival order and stamped with
their server receipt time, not the poll time (COM-01).

## MailSender (SLA-04, RTE-02, RUN-02)

SMTP or Microsoft Graph sendMail. Called only by the outbox dispatcher with the execution ID.

```ts
export interface OutboundAttachment { filename: string; contentType: string; content: Uint8Array; }

export interface OutboundMessage {
  executionId: ExecutionId;    // RUN-02: the same ID always produces at most one delivery
  from: string;                // must be within settings.sendingDomains or the call is a scope_violation
  to: string[];
  cc?: string[];
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;   // for example the case reference header used to thread replies
  attachments?: OutboundAttachment[];
}

export interface DeliveryReceipt {
  executionId: ExecutionId;
  acceptedAt: Date;
  providerMessageId?: string;
  state: "accepted" | "deferred";     // "deferred" when the relay queued it with a temporary failure
}

export interface MailSender extends Adapter {
  send(message: OutboundMessage): Promise<DeliveryReceipt>;
}
```

Degraded: the outbox row stays pending with its execution ID and is retried on the configured
schedule; the deadline that depends on the delivery keeps running and the breach, if any, is
attributed to the channel.

## SmsSender (SLA-04)

HTTP gateways, or a file-drop adapter for sites without one.

```ts
export interface SmsMessage {
  executionId: ExecutionId;
  to: string;                  // E.164; must match settings.allowedCountryPrefixes
  text: string;                // adapter splits or rejects per settings.maxSegments
  senderId?: string;           // must be in settings.senderIds
}

export interface SmsReceipt {
  executionId: ExecutionId;
  acceptedAt: Date;
  providerMessageId?: string;
  segments: number;
  state: "accepted" | "deferred";
}

export interface SmsDeliveryUpdate {
  providerMessageId: string;
  state: "delivered" | "failed" | "expired";
  at: Date;
  reason?: string;
}

export interface SmsSender extends Adapter {
  send(message: SmsMessage): Promise<SmsReceipt>;
  /** Optional: parse a provider delivery callback into typed updates; the api authenticates the callback first. */
  parseDeliveryCallback?(body: unknown, headers: Record<string, string>): Promise<SmsDeliveryUpdate[]>;
}
```

Degraded: same as mail. The file-drop adapter writes one file per message to a directory the
customer collects, and `health()` checks that the directory is writable.

## Tests every adapter ships (OPS-03)

| Test name pattern | Proves |
|---|---|
| `OPS-03.<key>.interface` | The adapter talks to a fixture server (OpenLDAP, Keycloak, Dovecot or GreenMail, Mailpit, a stub HTTP gateway) in Testcontainers |
| `OPS-03.<key>.scope` | A request outside the instance scope raises `scope_violation` and sends nothing |
| `RUN-02.<key>.idempotent` | Two `send` calls with one execution ID produce one delivery |
| `OPS-01.<key>.degraded` | With the fixture stopped, `health()` reports `unavailable`, the method raises `unavailable`, and `describe().lostConnectivity` is non-empty |
| `OPS-06.<key>.no-secrets` | Serialising the adapter, its errors and its receipts never contains the credential value |

## Open points for Core

- Where `TenantContext` and `ExecutionId` live and whether `AdapterInstanceRef` should carry the
  tenant context object rather than the id.
- Whether `DirectorySource.changesSince` and `SmsSender.parseDeliveryCallback` stay optional or
  become separate capability interfaces.
- The `Assertion.groups` path: decision 22 makes directory sync optional, so provider groups may
  be the only group source for some tenants; the policy engine's subject snapshot (decision 46)
  needs to say which source wins.
