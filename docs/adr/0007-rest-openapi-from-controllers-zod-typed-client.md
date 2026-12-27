# 0007. REST with OpenAPI generated from the controllers, zod validation, typed client

- **Status:** Accepted 2026-12-27
- **Date:** 2026-12-27
- **Drivers:** OPS-03, OPS-06, POL-05, section 10 acceptance check (repeat every fixture with direct API calls). Decisions 27 and 35.

## Context

OPS-03 requires documented interfaces for Bank-designated systems. OPS-06 requires API clients restricted by scope and failures logged with correlation IDs. Section 10 requires every access fixture to be repeated through direct API calls, so the API is a tested surface, not an internal detail. POL-05 requires lists, counts, search and exports to be filtered on the server and forbids inference through filtered totals, which rules out letting clients compose their own queries.

## Decision

A REST JSON API served by NestJS, documented as OpenAPI 3.1 generated from the controllers and the zod schemas, with a typed client generated from that document for the staff application and the tests.

- Request and response schemas are zod definitions in `packages/contracts`. The API validates every request against them; nothing else reaches a handler.
- Endpoints are resource-shaped and versioned under `/v1`. Lists accept a fixed filter and sort grammar whose fields are an allow-list, so a client cannot sort by a hidden field (POL-05).
- Every error is a problem-details body with a correlation ID and no sensitive payload (OPS-06). Denials return the same shape as not-found where existence must stay hidden (POL-05, T6).
- API clients authenticate with scoped credentials. Scope is checked before the policy engine runs.
- The public intake API (ADR 0008) is a separate OpenAPI document generated from the public module alone, with its own generated client. `apps/public` depends only on that client, so no staff route or schema name reaches the public bundle.
- The generated clients are the only way `apps/web`, `apps/public` and the Playwright tests call the API.

## Alternatives considered

- **GraphQL.** Clients choose fields, nesting and aggregates, so POL-05 inference control (counts, hidden-field sorting, filtered totals) would have to be enforced inside a general query planner. Bank integrators expect REST under OPS-03. Lost on POL-05.
- **tRPC.** Excellent TypeScript ergonomics, but no documented interface for non-TypeScript consumers without an extra OpenAPI layer, which defeats the point. Lost on OPS-03.
- **gRPC.** Not browser-native and unfamiliar to bank integration teams. Lost on OPS-03.

## Consequences

- The Bank gets one documented, versioned interface, and the T1 to T7 fixtures run against it with the same client the UI uses.
- Zod schemas and Drizzle tables are two definitions of similar shapes. Follow-up: a contracts convention that derives DTOs from one source where possible, and a CI step that regenerates the client and fails on drift.
- Field masking (POL-04) must happen at serialization, after the policy decision. Follow-up: design doc 03-access-policy-engine specifies the serializer hook.
- Follow-up: pagination, filter grammar and error shape are written into `packages/contracts` before the first endpoint.
