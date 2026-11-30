# buildr

A daily village-building puzzle for Reddit, built on Devvit Web for Reddit's Game of the Day hackathon.

Raise a little countryside village on a tilted 5×5 field. You're handed one material at a time (brick, stone, timber, glass or straw) and lay it on the field. When materials form a building's pattern they glow: tap them, tap again to build, then place the building on one of the freed plots.

- **20 buildings**, 6 available each day (2 core + 4 rotating). Every day's set includes a combo pair, a building with a special action, and a big 4-block building.
- **Combos**: buildings score bonus points when they sit side by side with their partners (Farmhouse + Barn +3, Windmill + Bakehouse +3, …). The Lantern Post gives +1 to every neighbour.
- **Special actions** from buildings: Swap two blocks (Workshop), Move a block (Stable), Toss your block (Compost Heap), Stash a block for later (Storehouse), Peek at the next block (Lookout), +1 Undo (Bell Tower).
- **Daily village**: same 30 blocks for everyone each day (UTC). Highest score wins; retry as often as you like, your best counts. One undo per attempt.
- **Normal**: endless blocks; reach 30 points before the field fills up.

## Play it locally (no Reddit account needed)

Requires Node 24.18+ (Devvit's requirement; 24.17 also works for the local preview).

```bash
npm install
npm run play
```

Then open http://localhost:5173/game.html. Scores are saved in your browser only.

## Run it on Reddit

```bash
npm run login   # once: links your Reddit account
npm run dev     # creates a private test subreddit + post and live-reloads
```

`npm run deploy` uploads a private build. Don't run `npm run launch` during the hackathon (it submits the app for public review).

## Project layout

| Path | What it is |
|---|---|
| `src/shared/game/` | Game rules: materials, buildings, recipe matching, scoring, seeded daily content. Pure functions, used by both client and server. |
| `src/shared/game/engine.test.ts` | Rule tests (`npm run test:unit`) |
| `src/client/game/App.tsx` | The game screen (board, side panel, start and end screens) |
| `src/client/game/art.tsx` | Hand-drawn SVG art for blocks and buildings |
| `src/client/game/sound.ts` | Synthesised sound effects (Web Audio, no files) |
| `src/client/splash.tsx` | Inline post preview with today's buildings and a Play button |
| `src/server/routes/api.ts` | `/api/daily` and `/api/daily/submit`. The server replays your moves to verify the score before it goes on the leaderboard (Redis sorted set per day). |
| `src/server/routes/scheduler.ts` | Posts a new daily village at 00:05 UTC |

## Commands

| Command | Does |
|---|---|
| `npm run play` | Local browser preview |
| `npm run test:unit` | Rule tests |
| `npm run test:types` | Type-check |
| `npm run lint` | Lint |
| `npm run build` | Build client + server |
| `npm run dev` | Playtest on Reddit |
