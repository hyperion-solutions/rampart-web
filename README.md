# Rampart web

Website for **Rampart**, an Old School RuneScape clan for 1-45 Defence ironmen. Built with Next.js and powered by [Wise Old Man](https://wiseoldman.net).

**Live site:** https://rampart-web-alpha.vercel.app

## Run it locally

Requires Node 22 (see `.nvmrc`).

```bash
npm install
cp .env.example .env.local   # set WOM_GROUP_ID
npm run dev
```

### Database

Postgres on Neon, connected to the Vercel project.

- **Deploys:** migrations in `drizzle/` are applied automatically on every Vercel deploy (`scripts/vercel-build.sh`). Production uses the Neon `main` branch. Each preview deploy gets its own Neon branch (created and deleted by the Neon integration), so a PR's migration runs there first.
- **Local development:** use the Neon `development` branch, never the production database. Put its connection strings in Vercel as Development-only `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, then:

```bash
npx vercel login
npx vercel link                              # team hyperion, project rampart-web
npx vercel env pull .env.development.local   # writes the Development variables
npm run db:migrate                           # apply migrations to your dev branch
```

Production database values are marked sensitive in Vercel, so they can't be pulled to a laptop.

Preview branches are deleted automatically when their PR is merged or closed (`.github/workflows/neon-preview-cleanup.yml`). It needs the `NEON_API_KEY` secret and the `NEON_PROJECT_ID` variable in the GitHub repo. Neon's free plan has a branch limit, so if previews fail with "Resource provisioning failed", delete old `preview/...` branches in the Neon console.

Change the schema in `src/modules/<module>/infrastructure/db/schema.ts`, then run `npm run db:generate` and commit the new file in `drizzle/`. `npm run db:studio` opens a browser view of the data.

### Discord sign-in

Members sign in with Discord (Auth.js). Only members of the Rampart Discord server get in.

- **Discord app:** its OAuth2 redirects must include `http://localhost:3000/api/auth/callback/discord` and `https://rampart-web-alpha.vercel.app/api/auth/callback/discord`.
- **Vercel variables:** `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET` and `AUTH_SECRET` in all environments. Use the **same** `AUTH_SECRET` in Production and Preview.
- **Previews:** preview URLs change per deploy and can't all be registered with Discord, so Preview also sets `AUTH_REDIRECT_PROXY_URL=https://rampart-web-alpha.vercel.app/api/auth`. Production relays the Discord callback back to the preview.

### Discord bot

The bot posts bingo updates to Discord over the REST API (docs/decisions/0004-discord-bot.md). It's the bot user of the same Discord application used for sign-in.

- **Token:** Discord developer portal → the app → Bot → Reset Token. Add it to Vercel as `DISCORD_BOT_TOKEN` (Production and Preview, sensitive). Without it, nothing is posted.
- **Invite:** open `https://discord.com/oauth2/authorize?client_id=<AUTH_DISCORD_ID>&scope=bot&permissions=268536848` and pick the clan's server. That grants Manage Roles, Manage Channels, View Channels, Send Messages, Attach Files and Read Message History.
- **Channel:** set `bingoChannelId` in `src/shared/config/site.ts`, then use **Send test message** on /admin/bingo.

Before opening a pull request:

```bash
npm run typecheck && npm run lint && npm run build
```

## How we work

- `main` is production. Every merge deploys to Vercel.
- Branch per change (`feat/bingo-board`, `fix/gains-limit`), open a pull request, squash-merge once CI passes.
- Every pull request gets a Vercel preview link.
- Plan work on the hyperion-solutions org's **Rampart web** project board, using issues and milestones.

## Deployment

Hosted on Vercel at https://rampart-web-alpha.vercel.app. Environment variables (`WOM_GROUP_ID`, `WOM_API_BASE_URL`, `WOM_USER_AGENT`) are set in the Vercel project settings, never committed.

## Architecture

See [AGENTS.md](AGENTS.md) for the layering rules, design tokens and conventions.
