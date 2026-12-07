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
- `src/infrastructure/`: adapters for the GW2 API and browser storage
- `src/ui/`: React: `main.tsx` wires everything up, `features/` holds the screens, `hooks/` the state
- `scripts/build-reward-index.mjs`: regenerates `src/content/rewardIndex.json` and `itemUses.json` (`npm run rewards`)
- `gw2-legendary-tracker.html`: the original single-file version, kept for now
