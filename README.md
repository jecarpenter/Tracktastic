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

## Layout

- `src/data.js`: featured goals (achievements, crafting steps, materials)
- `src/goals.js`: tracked-goal model (featured vs. player-built goals)
- `src/catalog.js`: achievement groups, categories and the searchable index (cached for a week)
- `src/maps.js`: map index and the rules that place each open objective on a map for the By map view
- `src/api.js`: GW2 API calls (definitions and account sync)
- `src/progress.js`: progress rules (API vs. manual ticks, summaries)
- `src/components/`: UI
- `gw2-legendary-tracker.html`: the original single-file version, kept for now
