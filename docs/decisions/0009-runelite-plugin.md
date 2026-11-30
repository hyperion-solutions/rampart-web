# 0009: Our own RuneLite plugin

- **Status:** Proposed
- **Date:** 2026-11-30
- **Release:** v0.9 RuneLite plugin (#136)

## Context

Bingo tracks drops through Dink (0003): members paste a Dink link into Primary Webhook URLs and turn Loot on. It works, but Dink is a general notifier, not built for bingo:

- At Min Loot Value 0 it sends every kill, all the time. We filter at the edge (0007) and serve an allowlist (0006), but members still send far more than we need.
- Members can't see the board in game: what's left, what their team has, which drop would count.
- Setup is several steps in someone else's settings panel, and the Dynamic Config merges item lists unless members tick Overwrite Item Lists.

AGENTS.md listed "our own RuneLite plugin" as out of scope. This record proposes bringing it in scope after the platform work (0008), and before bingo between clans, where tracking must be hard to fake.

## Decision (proposed)

Build an open-source RuneLite plugin, published on the Plugin Hub, as **another drop source next to Dink**. Dink stays supported as the fallback.

### What it does

- **Link with a code:** the member copies a code from the site into the plugin. It identifies their user, as the Dink link does today, and the plugin checks the logged-in RSN against their linked accounts.
- **Paste a board:** the member (or their clan, through the link) picks a board. The plugin pulls its tiles, item ids and the team's progress from the site.
- **In-game panel:** the board, the team's progress, and what's still needed.
- **Send only drops that count:** the plugin compares each drop with the board's item ids and sends only matches, with a screenshot. No allowlist to maintain, no edge filtering needed for plugin users.
- **Drop highlights:** a drop that counts for the board is marked in game.

### How it fits the site

- A new endpoint under `/api/plugin/` with its own validation. Drops go through the same path as manual and Dink drops: `AddTileProgress` with source `plugin`. Scoring never depends on where a drop came from.
- The plugin talks only to our API, with the member's code. It never stores passwords or anything beyond the code and the chosen board.
- The API is versioned, because plugin updates reach players slowly.

### What we accept

- It's a second codebase in Java, in its own repository.
- Every update is reviewed by RuneLite before it reaches the Plugin Hub, so fixes are slow. The site must stay compatible with older plugin versions.
- The Plugin Hub shows players a warning on plugins that send data to a third-party server. The plugin page must explain what is sent and why.
- RuneLite and Jagex rules can change. Check the Plugin Hub rules before starting, and keep the plugin to tracking and display, nothing that automates play.

## Consequences

- Less traffic and lower costs for members on the plugin, since only drops that count are sent.
- A better bingo experience in game, and stronger proof for bingo between clans (0008).
- Dink support stays, so members who don't install the plugin aren't left out. Both sources must produce the same results.
- The privacy page must cover what the plugin sends.
- AGENTS.md's "Out of scope" section points to this record instead.
