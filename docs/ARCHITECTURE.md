# Architecture

Tracktastic follows Clean Architecture, adapted to a browser-only React app. The idea is the same as on a
server: the rules of the game sit in the middle and know nothing about React, the GW2 API or
`localStorage`. Everything that talks to the outside world sits at the edge and depends inward.

```
            ┌──────────────────────────────────────────────┐
            │ ui  (React + MUI)        infrastructure      │  ← frameworks and I/O
            │   ┌──────────────────────────────────────┐   │
            │   │ application  (use cases, ports)      │   │  ← what the app does
            │   │   ┌──────────────────────────────┐   │   │
            │   │   │ content  (game data)         │   │   │
            │   │   │   ┌──────────────────────┐   │   │   │
            │   │   │   │ domain  (rules)      │   │   │   │  ← what's true in GW2
            │   │   │   └──────────────────────┘   │   │   │
            │   │   └──────────────────────────────┘   │   │
            │   └──────────────────────────────────────┘   │
            └──────────────────────────────────────────────┘
                 Dependencies only ever point inward.
```

## The layers

| Folder | Clean Architecture role | What lives here | May import |
| --- | --- | --- | --- |
| `src/domain` | Entities | Types (`model.ts`) and pure rules: progress, dependencies, builds, map placement, inventory advice | nothing outside itself |
| `src/content` | Entities (static data) | Featured goals, legendary recipes, build-kit lists, the generated JSON indexes | `domain` |
| `src/application` | Use cases + ports | `ports.ts` (the interfaces for the API and storage), account sync, catalogs, inventory loading, caching, `createServices` | `domain`, `content` |
| `src/infrastructure` | Adapters | `gw2Http.ts` (the `Gw2Api` port over `fetch`), `localStore.ts` (the `KeyValueStore` port over `localStorage`) | `application` (for the port types) |
| `src/ui` | Presentation | React components, hooks, theme. `main.tsx` is the composition root | `domain`, `content`, `application` (never `infrastructure`, except `main.tsx`) |

ESLint enforces the table (`no-restricted-imports` in `eslint.config.js`), so an inward-pointing import that
breaks the rule fails `npm run lint`.

## How it maps onto React

The parts of Clean Architecture that don't have an obvious home in a React app:

- **Use cases are plain functions, not hooks.** `application/` exports async functions such as
  `syncAccount(api, key, ids)`. They take their ports as arguments, so they run the same in a test with
  fakes as in the browser.
- **Ports are TypeScript interfaces.** `Gw2Api` and `KeyValueStore` in `application/ports.ts`. The
  application layer only knows these shapes; `infrastructure/` provides the real ones.
- **The composition root is `ui/main.tsx`.** It's the one file that imports the adapters, binds them to the
  use cases with `createServices(gw2Http, localStore)`, and hands the result to React through context.
- **Dependency injection is React context.** Components call `useServices()` (`ui/services.tsx`) to reach a
  use case. Swapping the API (a mock server, a test double) means changing one line in `main.tsx`.
- **Hooks are the controllers / presenters.** `ui/hooks/` (`useGoals`, `useAccount`, `useLoad`,
  `useStoredRecord`) own React state and effects and call into use cases. Components stay about layout.
- **Components are grouped by feature**, not by type: `ui/features/goals`, `map`, `inventory`, `manage`,
  `wardrobe`, `account`. Pieces used by several features live in `ui/shared`.
- **Presentation details stay in the UI.** The domain decides that an item's verdict is `sell`; the label
  "Sell" and its orange chip live in `ui/features/inventory/verdicts.ts`.

## Following a request through the layers

Ticking "Sync now":

1. `App.tsx` calls `sync()` from the `useAccount` hook.
2. `useAccount` calls `services.syncAccount(key, achievementIds)`.
3. `application/account.ts` asks the `Gw2Api` port for a dozen endpoints and shapes the answers into an
   `AccountSnapshot` (a domain type).
4. `infrastructure/gw2Http.ts` performs the actual `fetch` calls to `api.guildwars2.com`.
5. Back in the UI, `App` puts the snapshot in a `ProgressContext`, and components ask domain rules such as
   `goalSummary(ctx, goal)` what to show.

## Where new code goes

- A new rule about the game ("a goal is done when…") → `domain/`, with a test next to it.
- New static game data → `content/`.
- A new thing the app loads or saves → a function in `application/` that takes the ports it needs, added to
  `createServices`.
- A new external system (another API, IndexedDB) → a port in `application/ports.ts` plus an adapter in
  `infrastructure/`, wired up in `ui/main.tsx`.
- A new screen → a folder under `ui/features/`, with any state it shares pulled into a hook.

## Tests

`npm test` runs Vitest on `*.test.ts`. The domain is pure, so its tests need nothing but data
(`domain/testFixtures.ts` builds accounts and goals). Application tests replace the ports with in-memory fakes
(see `application/cache.test.ts`). `npm run check` runs typecheck, lint and tests together.
