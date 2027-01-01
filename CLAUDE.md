# Betty Jo's Mahjong

Build a personal tribute and a relaxing single-player Mahjong Solitaire game. Give the board priority. No powerups, ads, accounts, currencies, tracking, paid services, backend, remote runtime assets or elaborate effects. The one exception, chosen by Jon, is the private scoreboard: anonymous totals in `counter`, described in GAME-SPEC.md.

## Required reading

- [Game and daily play](GAME-SPEC.md) covers Q4–9, Q12–24, Q39, Q42–43 and Q46–52.
- [Appearance and interaction](DESIGN.md) covers Q1–3, Q10–11 and Q25–34.
- [Rules and generation](GAME-ENGINE.md) details Q5, Q7, Q14–16 and Q46.
- [Voice and dedication](MESSAGES.md) governs Q18 and Q35.
- [Expansion boundaries](ROADMAP.md) covers Q21–22, Q40–41.
- [Verification](TESTING.md) defines Q44.
- [Handoff and deployment](START-HERE.md) covers Q37–38.

## Build order • Q36 and Q45

Use React, strict TypeScript, Vite, SVG and plain CSS. Scaffold in place without overwriting documents. Use a supported Node LTS version and commit a lockfile. Keep dependencies small.

1. Implement and test the pure engine, Turtle, seeded daily deals and rule fixtures.
2. Draw or locally bundle licensed SVG faces and document attribution.
3. Render the responsive board, title and controls.
4. Wire all interactions, calendar, help and dialogs.
5. Implement saves, migration, backups and separate records.
6. Add sound and complete keyboard, touch and accessibility checks.
7. Bundle offline assets, manifest, service worker, icons and deployment configuration.
8. Test production builds, polish and deliver a README with commands, evidence and limitations.

Provide npm scripts for dev, test (single run), typecheck, test:e2e, build and preview. Include a manually triggered GitHub Pages workflow with read-only source access and Pages deployment permissions. Respect Vite base everywhere including worker scope, icons, manifest start URL and offline navigation. Use a static single page. Document Cloudflare Pages settings. Do not publish or connect accounts.

## Suggested skills

Use available TypeScript testing, browser automation, accessibility and PWA review skills where useful. Equivalent local tools are fine. Avoid placeholders, dead controls and unverified claims.
