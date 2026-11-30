# buildr

A daily village-building puzzle for Reddit, built on Devvit Web for Reddit's Game of the Day hackathon.

Lay the block you're given on a 6×6 plot. When blocks form a building's pattern they light up: tap them, tap again to combine, then place the building on one of the freed plots. Different buildings next to each other earn bonus points.

- **Daily village**: everyone gets the same 40 blocks each day (UTC). Two core buildings (Workshop, Hearth Home) are always available; two more rotate daily. Highest score wins. Retry as often as you like; your best score counts.
- **Normal**: endless blocks. Reach 40 points to clear the village before the plot fills up.

You only ever see the block you're holding, never the ones coming next. Tap a plot or drag the block onto it. You get one undo per attempt (button or Z).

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
