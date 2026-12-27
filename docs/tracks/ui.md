# Track: UI shell

- **Key:** `ui`  ·  **Branch:** `track/ui`  ·  **Opens:** now, limited to component library, tokens, RTL and i18n until design doc 01 is Reviewed
- **Scope:** application frame, navigation, authentication screens, RTL and bilingual component library, design tokens, forms renderer for ORG-04 typed fields, accessibility baseline.
- **Spec sections:** NFR-04, ORG-04. **IDs:** NFR-04, ORG-04 (renderer side).
- **Design documents:** ADR 0006 (shadcn/ui, RTL approach) is written by Core from the agreed decision; this track writes `docs/design/ui-foundation.md` covering tokens, RTL rules, forms renderer and accessibility tests.

## Owned paths

`apps/web` (frame, routing, i18n setup), `packages/ui`.

## Provides

Component library, layout primitives that mirror correctly in RTL, forms renderer that takes a field definition and renders typed inputs with conditional visibility and server-side validation errors, i18n setup for Arabic and English, keyboard navigation and focus order conventions.

## Consumes

Field definitions and validation error shape from Core (contracts). Authentication flow from Platform adapters.

## Tasks

See the track's section in `../TASKS.md`.

## Open questions

| Question | Owner | Needed by |
|---|---|---|
| Whether the first customer has a design system or brand rules to follow | Sponsor | before M2 |
| Mobile layout requirements for external intake forms (NFR-04) | Intake lead | before intake track opens |
