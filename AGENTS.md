# AGENTS.md

Guidance for AI coding agents (and humans) working on **rampart-web**, the website for the Rampart Old School RuneScape clan.

## Stack
Next.js (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4. Data comes from the Wise Old Man (WOM) API v2.
From v0.2: Postgres (Vercel Marketplace) with Drizzle ORM, and Auth.js with Discord sign-in. Members prove RSN ownership through the Dink RuneLite plugin. See `docs/decisions/0001-account-linking.md`.

## Commands
- `npm run dev` start dev server
- `npm run typecheck` and `npm run lint` must pass before finishing a task
- `npm run build` verify production build for larger changes

## Architecture (DDD, modular, layered)
Organised by feature module, then by layer:

    src/
      app/            Next.js routes only: compose UI, call use cases. No business logic.
        _components/    Feature UI shared by several routes (e.g. member icons). Route-only UI goes in <route>/_components/.
      composition/    Composition root (DI). The only place concrete classes are wired up.
      modules/<name>/
        domain/          Entities, value types, repository interfaces (ports). No framework or HTTP imports.
        application/     Use cases (one class each, one public `execute`). Depend on ports only.
        infrastructure/  Adapters: API clients, mappers, repository implementations.
      shared/         Cross-cutting: config, ui primitives, pure helpers.

Dependency rule: app -> application -> domain, and infrastructure -> domain. Domain never imports from outer layers.

## Rules
1. Pages never call `fetch` or WOM directly. Call a use case from `container`.
2. Never expose raw API types (`wom-types.ts`) outside `infrastructure/`. Map to domain types in a mapper.
3. New data source or feature = new port + adapter, not edits to existing classes (Open/Closed).
4. Constructor injection; depend on interfaces (Dependency Inversion).
5. One reason to change per file (Single Responsibility): client = HTTP, mapper = shape conversion, repository = orchestration, use case = intent.
6. Keep ports small and focused (Interface Segregation). Split a repository rather than growing it.
7. Server Components by default. Add `"use client"` only for interactivity, in small components.
8. Read env vars only through `shared/config/env.ts`.
9. Strict TypeScript: no `any`, no non-null `!` without a comment. Prefer `readonly` on domain types.
10. Use the `@/` import alias. No relative imports that climb out of a layer.
11. Infrastructure throws descriptive errors; `app/error.tsx` tells users what to do next.
12. UI copy: plain, sentence case, active verbs.

## Adding a feature (example: clan events)
1. Create `src/modules/events/{domain,application,infrastructure}`.
2. Define the entity and `EventRepository` port in `domain/`.
3. Write use cases in `application/`.
4. Implement the adapter in `infrastructure/`.
5. Wire it in `composition/container.ts`.
6. Add a route under `src/app/events/`.

## Design tokens
The look is 8-bit, like the OSRS interface: pixel fonts, hard 2px text shadows, notched pixel borders. Soft effects are limited to two: the blue glow behind the hero crest, and the gold wave glow on completed bingo lines (`.line-glow`). Animations switch off for reduced motion.
Colours are defined in `src/app/globals.css` (`@theme`), taken from the clan crest: obsidian, keep, granite, mortar, steel, limestone, rune, lightning, banner, brass, gain. Use tokens, not raw hex.
Fonts are the OSRS bitmap fonts in `src/shared/fonts/` (loaded once via `next/font/local`, exported from `index.ts`):
- `font-body` RuneScape Plain 12: paragraphs.
- `font-pixel` RuneScape Bold 12: labels, buttons, stats, player names.
- `font-quill` RuneScape Quill 8: headings and the wordmark.
Only use `text-pixel` (16px), `text-pixel-2x` (32px) and `text-pixel-3x` (48px); other sizes blur bitmap fonts.
Utilities: `.pixel-box` (notched, bevelled panel), `.pixel-btn` (button that presses in), `.pixel-rule` (title-bar rule used by `SectionHeading`; give each page one `level={1}` heading, and a `note` only when it adds information), `.text-shadow-pixel`, `.storm` (glow behind the crest), `.line-glow` (completed bingo line), `.blink` (urgent countdown), `StormBackdrop` (landing hero: pixel storm and castle, SVG only; lightning flashes are stepped, not faded), `.crest` (blends the crest's black background into the page). Use the full-quality crest `public/brand/rampart-crest.webp`; don't pixelate it.
Images and animations go in `public/sprites/` (or `brand/`, `guide/`, `loading/`, `icons/`), never in `public/account`, `public/bingo` or `public/admin`: those are member page paths, which the sign-in proxy (`src/proxy.ts`) or the pages themselves keep behind sign-in.
Loading: pages that load data on the server get a `loading.tsx` with `LoadingStopwatch` (the OSRS giant stopwatch, `public/loading/`) and a short label such as "Loading boards...". Static pages and plain forms don't need one.

## Decisions
Significant choices are recorded in `docs/decisions/NNNN-title.md` (context, decision, consequences). Read them before changing related code, and add one when making a new significant choice.

## Database
- Postgres (Neon) through Drizzle ORM. Each module keeps its tables in `modules/<name>/infrastructure/db/schema.ts` and builds its Drizzle client there from `shared/db/connection.ts`.
- Never edit applied migrations. Change the schema, run `npm run db:generate`, commit the new file in `drizzle/`, and test it with `npm run db:migrate` against your development branch.
- Every Vercel deploy applies migrations automatically (`scripts/vercel-build.sh`): previews on their own Neon branch, production on `main`. Keep migrations backwards compatible: the previous deploy keeps serving until the new one is live.
- Domain and application code never import Drizzle or the schema; repositories map rows to domain types.

## Accounts (v0.2)
- The `accounts` module owns users, linked accounts and link tokens. Pages and route handlers call its use cases; only its infrastructure talks to the database.
- Never store raw link tokens, passwords, emails or full Dink payloads. Store token hashes only.
- When the site starts storing something new about members, update `src/app/privacy/page.tsx` in the same PR.
- Auth.js is wired in `src/composition/auth.ts` (Discord only, scope `identify guilds.members.read`, no email). Server code gets the session with `auth()`; `session.user.id` is our `users.id` and `session.user.rank` the member's clan rank. Only Discord roles listed in `site.clanRankRoles` let someone sign in; ranks are re-checked daily. Keep public pages static: the header reads the session client-side (`UserMenu`).
- Dink requests arrive at `/api/dink/[token]` as JSON or `multipart/form-data` (`payload_json`). Validate them before use.

## Bingo (v0.3)
- See `docs/decisions/0002-bingo.md`. The `items` module owns the OSRS item catalog (imported from RuneLite and the OSRS Wiki, keyed by item id, one canonical id per name); the `bingo` module owns boards, tiles, teams and completions.
- Store item ids on tiles, never names or image URLs. Item icons come from `static.runelite.net/cache/item/icon/<id>.png` through the image service.
- Admin-only pages and actions use `requireAdmin()` (Officer and above).
- Board lifecycle (`domain/board.ts`): **draft** (hidden, editable) → **live** (squares locked from the start, `isLocked`; captains and Dink add drops until the end) → **ended** (live past `endsAt`: admins only, for late screenshots, `hasEnded`) → **finished** (final; the daily cron `/api/cron/daily` finishes boards `AUTO_FINISH_AFTER_HOURS` after the end). Back to draft only before drops exist on a started board (`canGoBackToDraft`).
- **Open boards** (`isOpen`, set by admins): anyone with the board's link can view it, add drops (typing who got it, source `open`) and undo, without signing in. The board page checks sign-in itself for other boards; the proxy only covers the `/bingo` list. Open drops still go through `AddTileProgress`.
- Dink `LOOT` counts toward running boards (see `docs/decisions/0003-dink-bingo-tracking.md`): `/api/dink/[token]` identifies the linked account (`IdentifyDinkAccount`), then `RecordDinkDrops` adds each item through `AddTileProgress` with source `dink`. Keep manual and Dink drops on that one path. `<Dink link>/config` is Dink's Dynamic Config URL (0006): it serves only `lootItemAllowlist`; never add other Dink settings to it.

## Out of scope for now
Automated tests. A Discord bot is proposed for v0.6 (`docs/decisions/0004-discord-bot.md`); build it only through that milestone, and for many Discord servers, not just Rampart's (0008).

## Future direction (proposed)
- A platform for many clans, with Rampart as the first clan (`docs/decisions/0008-platform-for-many-clans.md`): v0.7 Clans, v0.8 Clan sign-up, v1.0 Clan vs clan. Until v0.7 lands, the single-clan settings in `site.ts` stay as they are.
- Our own RuneLite plugin as a drop source next to Dink (`docs/decisions/0009-runelite-plugin.md`): v0.9. Build it only through that milestone.
