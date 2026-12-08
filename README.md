# Tracktastic

A Guild Wars 2 goal tracker. Pick what you're working toward (a featured goal like the legendary trinkets
**Aurora** and **Vision**, or any set of achievements: mounts, collections, legendaries…) and switch between
your tracked goals to tick off what's left. Progress syncs from the official GW2 API.

Built with React, MUI and Vite. Everything runs in the browser: the API key and manual ticks stay in the
browser's local storage and the key is only ever sent to `api.guildwars2.com`.

## Run it

Requires Node.js.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Build and host

```bash
npm run build
```

`dist/` is a static site (built with a relative base path), so it can be dropped onto GitHub Pages,
Netlify, Vercel, Cloudflare Pages or any static host.

## Account sync

Goals, manual ticks and map overrides can follow a player's GW2 account between browsers. They are saved
by a small Cloudflare Worker in `worker/`, one JSON document per account in Workers KV. The app sends it a
short-lived GW2 subtoken limited to the `account` permission; the Worker asks the GW2 API which account that
is. The player's API key itself only ever goes to api.guildwars2.com.

The app finds the Worker through `SYNC_URL` in `src/infrastructure/syncHttp.ts` (empty turns sync off). For
local development, run the Worker with `npm run dev` in `worker/` and put
`VITE_SYNC_URL=http://localhost:8787` in `.env.development.local`.

Deploy it from `worker/`:

```bash
npm install
npx wrangler login
npx wrangler kv namespace create SYNC   # put the id it prints into wrangler.toml
npx wrangler deploy                     # prints the Worker's URL for SYNC_URL
```

The Worker only answers the origins listed in `ALLOWED_ORIGINS` in `wrangler.toml`.

## API key

Create one at https://account.arena.net/applications with: account, progression, inventories, characters,
wallet, unlocks.

## Develop

```bash
npm run check   # typecheck, lint (including the layer rules) and tests
npm test        # tests only
```

## Layout

The code follows Clean Architecture; [ARCHITECTURE.md](ARCHITECTURE.md) explains the layers and how they map
onto React.

- `src/domain/`: the game rules and types, pure TypeScript (progress, dependencies, builds, maps, inventory advice)
- `src/content/`: static game data (featured goals, legendary recipes, generated indexes)
- `src/application/`: use cases (account sync, catalogs, inventory) and the ports they use
- `src/infrastructure/`: adapters for the GW2 API, browser storage and the sync service
- `worker/`: the Cloudflare Worker that stores synced goals and ticks per GW2 account
- `src/ui/`: React: `main.tsx` wires everything up, `features/` holds the screens, `hooks/` the state
- `scripts/build-reward-index.mjs`: regenerates `src/content/rewardIndex.json` and `itemUses.json` (`npm run rewards`)
- `gw2-legendary-tracker.html`: the original single-file version, kept for now
