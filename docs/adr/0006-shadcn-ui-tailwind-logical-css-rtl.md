# 0006. shadcn/ui with Tailwind, logical CSS properties for right-to-left

- **Status:** Accepted 2026-12-27
- **Date:** 2026-12-27
- **Drivers:** NFR-04, POL-04, ANO-04. Decisions 24 and 26.

## Context

NFR-04 requires Arabic right-to-left and English left-to-right for forms, templates, search and export, tested for mixed-language names and identifiers, keyboard navigation, focus order, labels, validation messages and mobile layouts. Every tenant gets both languages (decision 24), so direction is a runtime property of the session, not a build flag. POL-04 requires hidden, masked, read-only, editable and approved-reveal states on fields, so form components must render those states uniformly. ANO-04 forbids tracking scripts on anonymous pages, so UI dependencies must not load anything remote.

## Decision

Use shadcn/ui components, which are Radix primitives copied into our repository and styled with Tailwind, plus TanStack Table for lists. Direction comes from the `dir` attribute on the document and from logical CSS properties only.

- Components live in `packages/ui` as source we own, shared by `apps/web` and `apps/public`.
- Spacing, alignment and positioning use logical utilities only: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`. The physical utilities (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`) are banned by a lint rule.
- `dir` and `lang` are set on `<html>` from the active language. Directional icons (chevrons, arrows) flip with direction; symbols (checks, warnings) do not.
- Form fields receive their POL-04 state (hidden, masked, read-only, editable, approved reveal) from the API and render it in the shared field component, never per screen.
- Fonts with full Arabic coverage are bundled with the application. No font or script is loaded from a third party.

## Alternatives considered

- **Ant Design 5.** Built-in RTL through a provider and a large component set, but CSS-in-JS at runtime, a heavy bundle, and a visual language that is hard to make the institution's own. Lost on bundle size and control.
- **Mantine.** Good RTL support and accessible components, but its own styling system beside Tailwind and a thinner data-table story. Lost on having two styling systems.
- **MUI.** RTL needs a stylis plugin and Emotion; heavy, and the same control issue as Ant. Lost on weight.
- **Components from scratch.** Full control but keyboard navigation, focus management and screen-reader semantics, all tested under NFR-04, would be ours to build. Radix gives them. Lost on cost.

## Consequences

- We own the component source: no dependency can change behavior or load a remote asset under us, which keeps ANO-04 provable.
- We maintain the component copies when upstream fixes land.
- RTL correctness depends on the lint rule and on tests in both directions. Follow-up: UI track sets up tokens, the lint rule and a RTL proof page; Playwright runs the acceptance flows in Arabic and English (ADR 0010).
- Follow-up: the field-state contract between API and the field component is defined in design doc 03-access-policy-engine and the forms renderer waits for design doc 01-domain-model.
