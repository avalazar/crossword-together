# Crossword Together

A little app for playing the **USA Today** crossword with someone in real time —
you both type into the same grid, and each person's selected word lights up in
their own color. Built to replace the shared-play feature newspapers removed.

- **Live co-op:** shared fill + presence over WebSockets
- **Colored cursors:** each player gets a color (blue, rose, …); you see their
  current word tinted in their color, and they see yours
- **Any day's puzzle:** pick today or any past date from the calendar
- **Check / reveal** and a **solve timer**
- **Invite links:** start a game, send the link, they join — no account needed

## How it fits together

| Piece | Tech | Where it runs |
|------|------|---------------|
| Web app (UI, puzzle fetch/parse) | Next.js 16 + React 19 | Vercel |
| Realtime rooms (shared grid + cursors) | PartyServer on a Durable Object | Cloudflare Worker |
| Puzzles | USA Today uclick XML feed, fetched on demand by date | — |

Puzzles come from `https://picayune.uclick.com/comics/usaon/data/usaon{YYMMDD}-data.xml`,
which is free and date-addressable, so **no database or cron job is needed** —
today and every past day are fetched live and cached.

## Local development

Run the web app and the realtime worker in two terminals:

```bash
npm install
npm run dev         # Next.js on http://localhost:3000 (or 3001)
npm run party:dev   # PartyServer worker on http://localhost:8787
```

Open the app, click **Start a game**, pick a name, and share the URL.

**Testing two players on one machine:** browser tabs share `localStorage`
(and therefore identity) per origin, so open the second player at
`http://127.0.0.1:3000/...` while the first uses `http://localhost:3000/...`.
They're different origins (separate identities) but the same room.

## Deploy

### 1. Realtime worker → Cloudflare (free tier)

SQLite-backed Durable Objects run on the free Workers plan.

```bash
npx wrangler login        # one-time, opens the browser
npm run party:deploy      # wrangler deploy
```

Note the deployed URL, e.g. `crossword-together.<your-subdomain>.workers.dev`.

### 2. Web app → Vercel

1. Push this repo to GitHub and import it at [vercel.com/new](https://vercel.com/new)
   (Next.js is auto-detected).
2. Add an environment variable:
   - `NEXT_PUBLIC_PARTY_HOST` = your worker host **without protocol**, e.g.
     `crossword-together.<your-subdomain>.workers.dev`
3. Deploy. Link it from your portfolio, or add a custom domain
   (e.g. `crossword.yoursite.com`) in Vercel.

That's it. The worker handles realtime; the Next.js app serves the UI and
fetches puzzles.

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build (what Vercel runs) |
| `npm run party:dev` | Run the realtime worker locally (wrangler) |
| `npm run party:deploy` | Deploy the worker to Cloudflare |
| `npm run lint` | ESLint |

## Project layout

```
src/
  app/
    page.tsx                     Landing (today + calendar)
    play/[date]/[room]/page.tsx  A shared game room
    api/puzzle/[date]/route.ts   On-demand puzzle JSON (dev/fallback)
  components/
    Crossword.tsx                The grid, input, clues, check/reveal, timer
    PlayRoom.tsx                 Name gate + realtime wiring + invite bar
    Calendar.tsx                 Date picker for past puzzles
    Landing.tsx                  Home screen
  lib/crossword/
    parseUsaToday.ts             USA Today XML -> Puzzle model
    fetchUsaToday.ts             Server-side fetch by date
    engine.ts                    Grid navigation / word mapping
    useRoom.ts                   Client realtime hook (partysocket)
    protocol.ts                  Shared client/worker message types
    players.ts                   Color palette
    identity.ts                  Per-browser id + name (accounts can replace later)
server/
  index.ts                       PartyServer room (Durable Object)
wrangler.jsonc                   Worker config (Durable Object + migration)
```

## Roadmap ideas

- Accounts / logins (browser-persisted) for stable identity, color, and history
- More free puzzle sources (Crosshare, etc.)
- Shared timer and a little chat
