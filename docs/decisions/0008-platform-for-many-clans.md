# 0008: A platform for many clans

- **Status:** Proposed
- **Date:** 2026-11-30
- **Release:** v0.7 Clans, v0.8 Clan sign-up, v1.0 Clan vs clan (#136)

## Context

The site is built for one clan. Rampart's settings live in code and config:

- `site.discordGuildId`, `site.clanRankRoles`, `site.adminRanks` and the rank icons decide who can sign in and who is an admin;
- `WOM_GROUP_ID` picks the Wise Old Man group for the members page;
- `site.clanName` is how Dink's `clanName` is matched;
- boards, teams and link requests don't belong to any clan, because there is only one.

The goal is a shared platform where any OSRS clan can sign in and use what Rampart has: bingo boards with automatic tracking, Discord sign-in by clan rank, RSN linking, and the Discord bot. Later, clans should be able to play bingo against each other. It should be free, funded by donations, with no subscription.

## Decision (proposed)

**Rampart becomes the first clan on the platform, not a special case.** We build for Rampart first and open up step by step.

### Clans as an entity (v0.7)

- A new `clans` module owns clans: name, slug, crest, Discord server id, the mapping of Discord roles to ranks, which ranks are admins, the Wise Old Man group id, and the in-game clan name.
- Rampart's settings move from `site.ts` and env into the database as the first clan. `site.ts` keeps only platform-wide settings.
- Boards, teams and link requests get a clan id. Linked accounts stay with the user: an RSN is proven once, whatever clan it plays for.
- A user can belong to several clans. Membership and rank are stored per clan and re-checked daily, as ranks are today, with the existing `guilds.members.read` scope (one lookup per clan server).
- Clan pages live under one domain by path, `/c/<slug>` (for example `/c/rampart`). One domain keeps sign-in cookies, the Discord redirect URL and Dink links simple. Subdomains can come later if clans ask for them.
- Admin checks (`requireAdmin()`) become per clan: an Officer in one clan is not an admin in another.
- Migrations stay backwards compatible: add the `clans` table, seed Rampart, add nullable clan ids, backfill them, then make them required in a later deploy.
- One or two friendly clans are onboarded by hand to prove the model before anything is self-service.

### Clan sign-up (v0.8)

- A clan leader signs in, invites the platform's Discord bot to their server, maps roles to ranks, connects their Wise Old Man group and uploads a crest. No one at Rampart has to do anything.
- The Discord bot from 0004 is **one platform bot that works in many servers**. Build v0.6 that way from the start (store the server per clan, never assume one guild), so it doesn't need rewriting here.
- The platform gets its own neutral name and domain before launch. Clans won't sign up at a Rampart address. Decide the name before buying a domain (#7).

### Design

- The 8-bit OSRS style (bitmap fonts, pixel borders, hard shadows) is the platform's look.
- The platform has its own identity: name, crest and colours. Clan pages show the clan's crest and may swap a few colour tokens, keeping the same fonts and pixel style.

### Bingo between clans (v1.0)

- A board can have clans as its sides instead of teams within one clan. Each clan manages its own players; both see the board.
- Competition between clans raises the stakes for cheating. Drops count only from trusted sources: Dink or our own plugin (0009) with a screenshot, and manual drops need the other side's admins to be able to see them. Our plugin should exist before this ships.

### Funding

- Free for clans, with an optional donation link. No paid features.
- Before asking for any money, check:
  - **Hosting terms and limits.** Vercel's Hobby plan is for non-commercial use, and Neon's free plan has usage limits. Moving to paid plans may be needed once there's real traffic or donations.
  - **Jagex's fan content policy.** The site uses Jagex's OSRS fonts and art. Read the policy on donations and fan sites before adding a donate button.
- Costs grow with loot traffic, not with page views. The edge filter (0007) and our plugin sending only drops that count (0009) are what keep the platform cheap.

## Consequences

- Most code paths gain a clan: pages, use cases, repositories and the Dink endpoint. The module layout supports this (a new `clans` module and a clan reference on what exists), but it touches a lot of files and needs careful migrations.
- Rampart keeps working throughout: it is a clan on the platform from the first migration.
- The Discord bot (v0.6) must be built for many servers.
- The privacy page must say which clan data is stored and that clan admins can see their members' linked accounts.
- AGENTS.md's single-clan rules (for example `site.clanRankRoles`) change once v0.7 lands.
- Choosing the platform name becomes a prerequisite for buying the domain.
