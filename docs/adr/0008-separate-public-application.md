# 0008. Separate public application for external and anonymous intake

- **Status:** Accepted 2026-12-27
- **Date:** 2026-12-27
- **Drivers:** ANO-02, ANO-03, ANO-04, ANO-06, INT-02, INT-03. Decisions 28 and 35.

## Context

ANO-02 requires an anonymous mailbox that works without registration, phone or email, and must never log the secret or expose internal case identifiers. ANO-04 requires no tracking scripts on anonymous pages, an inventory of every proxy, infrastructure and application log, and minimal network identifiers. ANO-03 requires rate limits and non-revealing errors. A staff application bundle carries route names, feature flags, internal identifiers and a session cookie, all of which an anonymous reporter must never receive.

## Decision

`apps/public` is a separate React application and a separate deployable, on its own hostname, served by a restricted API surface.

- The public application contains only external forms (INT-03), the anonymous mailbox (ANO-02) and status pages. Staff registration (INT-01) stays in the authenticated staff application.
- Each tenant's public forms and mailbox are reached through a tenant-specific hostname or path prefix. This is our design: it binds the host or path to one tenant's channel configuration, extending INT-02's binding of a form, mailbox or endpoint. The tenant is resolved from the channel, never from user input (ADR 0004), so rate limits and log inventories are per tenant.
- The public API has its own OpenAPI document and its own generated client (ADR 0007). `apps/public` never depends on the staff client. It ships no staff code, no analytics, no third-party script and no remote font or asset.
- It has no shared session with the staff application. Cookies are host-scoped. A staff session cannot be used on the public host and the reverse.
- The API it talks to is a separate NestJS module mounted on its own path or host, exposing only intake and mailbox endpoints, with its own rate limits (ANO-03). Internal identifiers never appear in its responses; the reporter sees a reference, never a case number (ANO-02).
- The anonymous secret is handled as a credential: hashed at rest, compared in constant time, absent from every log, URL and error. Reference-only resets are impossible by construction (ANO-03).
- Notifications, previews, downloads and filenames served on the public host exclude identity and revealing metadata (ANO-06).
- Logs for the public host are inventoried and retained per ANO-04 in design doc 06-intake-channels.

## Alternatives considered

- **Routes inside the staff application.** One build and one deploy, but the anonymous reporter downloads the staff bundle, shares the cookie domain, and every analytics or logging change to the staff app becomes an ANO-04 review. Lost on ANO-04 and attack surface.
- **A third-party form or survey service.** Reporter data leaves the Bank's hosts, which fails OPS-01's on-premises requirement, and ANO-04's log inventory cannot cover a third party's servers.
- **Static HTML forms posting to the API.** Enough for one-shot forms, but the anonymous mailbox is an interactive session with messages and files, and bilingual validation (NFR-04) needs the shared component library. This is a simplification of the chosen option, not an alternative to it.

## Consequences

- The ANO-04 log inventory and the no-tracking proof cover one small application instead of the whole staff UI.
- A second build and deploy, and a second hostname to configure in the reverse proxy and in TLS. Shared components come from `packages/ui` (ADR 0006).
- The public API module must never import staff modules. Follow-up: the same cross-package lint rule as ADR 0001.
- Follow-up: design doc 06-intake-channels specifies the secret life cycle end to end, the rate limits and the log inventory. The CAS-04 institution portal is an authenticated surface and is not placed on the anonymous host; its placement is decided in design doc 06-intake-channels.
