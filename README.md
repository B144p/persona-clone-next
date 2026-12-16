# persona-clone-next

Next.js frontend for the "Virtual Me" persona chat bot — a public, no-signup
chat with an AI clone of the owner. The backend (NestJS, owns all LLM calls)
lives in the sibling repo `persona-clone-nest`.

## Stack

- Next.js 16 (App Router, TypeScript), Tailwind CSS 4, shadcn/ui (Base UI)
- `@tanstack/react-query` for server-prefetched, client-hydrated data
- No client-side LLM calls — talks only to the NestJS backend
- Plain React state; the session lives in memory (a refresh starts fresh, by design)

## Features

- Replies arrive as chat bubbles, texted one at a time: the first shows as soon
  as the backend answers, each later one after a 1–3 s "typing…" delay scaled
  to its length. The composer stays locked until the whole reply is shown.
- The browser never holds bubbles it hasn't shown yet — `app/api/chat` route
  handlers proxy to the backend and release one bubble per request, carrying
  the rest in an encrypted token (see "How a reply is revealed" below)
- Intro message + suggested question chips from `GET /config` (never hardcoded),
  fetched by the page on the server (`features/config/server/index.ts`) so
  they're in the first paint. Cached for 5 min with a 5 s timeout — a cold or
  down backend renders the page without them instead of blocking it.
  Prefetched into a `QueryClient` and dehydrated (`app/page.tsx`);
  `ChatProvider` reads it with `useConfig()` (`features/config/client/index.ts`),
  so the client only reads the hydrated cache and never fetches it itself.
  See "Feature folders" below.
- The browser never talks to Nest directly: `/config` is fetched server-side
  and `POST /chat` goes through `app/api/chat`
- "Talk to the real me" popover (email + LinkedIn from env)
- 1,000-char input cap with live counter, session cap disables input
- Friendly on-brand error states for 429 / 400 / network failures
- "Waking the server up..." hint if the first bubble takes > 8 s (Render cold start)
- Always-visible disclaimer: AI clone, limited memory, may be wrong

## How a reply is revealed

```
browser ──POST /api/chat──▶ app/api/chat/route.ts ──POST /chat──▶ NestJS
        ◀── bubble 1 + remaining + token + nextDelayMs ──  { messages: [...] }
  (show "typing…" for nextDelayMs)
browser ──POST /api/chat/next { token }──▶ app/api/chat/next/route.ts
        ◀── bubble 2 + remaining + a fresh token ...  until remaining = 0
```

- The backend answers with the whole reply as `messages: string[]`. The route
  handler returns only the first bubble. It seals the rest into an AES-256-GCM
  token (`lib/bubble-token.ts`), so the browser can't read ahead.
- The token rides with the client rather than sitting in server memory. That's
  because Vercel runs route handlers as serverless functions, and a later request
  may not reach the same instance. A tampered, malformed or expired token
  (2 min) answers `410`.
- `nextDelayMs` is computed server-side from the *next* bubble's length
  (`lib/typing-delay.ts`, clamped to 1–3 s), because the client doesn't have
  its text yet.
- The route handler forwards the visitor's `X-Forwarded-For` and `User-Agent`.
  Without that, the backend's per-IP rate limits would count every visitor as
  this server.
- When the history is resent, a reply's bubbles are folded back into one assistant
  message, joined with a blank line. That matches how the backend logs them.

## Local development

```bash
cp .env.example .env.local   # set owner email/LinkedIn; API_URL defaults to :3001
npm install
npm run dev                  # http://localhost:3000
```

The backend must be running (see `persona-clone-nest/README.md`).

## Env

```
API_URL=                   # NestJS base URL, server-only. Defaults to http://localhost:3001;
                           #   required in production
BUBBLE_TOKEN_SECRET=       # required, server-only — `openssl rand -hex 32`
PROXY_SECRET=              # required, server-only — same value as the backend's
NEXT_PUBLIC_OWNER_EMAIL=
NEXT_PUBLIC_OWNER_LINKEDIN=
```

`BUBBLE_TOKEN_SECRET` encrypts a reply's not-yet-shown bubbles. The app fails the
first chat message loudly without it rather than falling back to a guessable key.

## Deploy

Vercel (free tier): import this repo and set the env vars above.
`API_URL` should point at the Render backend URL (without it the server falls
back to localhost and the page renders with no intro), and `BUBBLE_TOKEN_SECRET` should be a fresh random value, not your local
one. Deploy together with the backend: this frontend expects the backend's JSON
bubble reply on `POST /chat`, not the old SSE stream.

## Feature folders

Data-loading features live under `features/<feature>/`, split into a
`server/` surface (touches Nest) and a `client/` surface (reads the hydrated
cache), following `features/config/` as the reference:

```
features/config/
  keys.ts         # the query-key factory, e.g. configKeys.all
  types.ts        # types shared by both surfaces
  server/
    index.ts      # getConfig() + prefetchConfig() — touches Nest directly
  client/
    index.ts      # useConfig() — client hook, reads the hydrated cache
```

For more than one operation, split each surface further into one file per
operation (`server/list.ts`, `server/detail.ts`, `client/list.ts`,
`client/create.ts`, …) and re-export them from that surface's `index.ts`.

Rules that keep the backend hidden (see above) as this grows:

- Anything that imports `lib/backend.ts` (`API_URL`) lives under a feature's
  `server/` folder, with `import "server-only"` at the top of its
  `index.ts`. That guard is transitive — it also fires for any file that
  imports `lib/backend.ts` directly — so an accidental import from client
  code fails the build instead of leaking the URL into the browser bundle.
  Import a feature's server surface by its own path (`@/features/config/server`,
  see `app/page.tsx`); a feature has no single root barrel that mixes both
  surfaces.
- Hooks are one per file, always prefixed `use` (`useConfig`, and for a
  future feature: `useThingList`, `useThingDetail`, `useCreateThing`,
  `useUpdateThing`) so `react-hooks/rules-of-hooks` can actually check them.
  A grouped facade (`const { list, detail } = useThing()`) hides the
  sub-hooks from that lint rule.
- Server pages: `getQueryClient()` → `prefetchQuery` (or a feature's own
  `prefetchX` helper, like `prefetchConfig`) → wrap children in
  `<HydrationBoundary state={dehydrate(queryClient)}>`.
- Client hooks that only need what the server already prefetched use
  `queryFn: skipToken` — no client-side fetch at all, as `client/index.ts`
  does.
- A hook that needs to refetch or mutate from the client points its
  `queryFn`/`mutationFn` at this app's own `app/api/<feature>` route, never
  at Nest directly. Not needed for the live chat reveal, which is inherently
  client-side and stateful (confirmed while designing ladder #09).
- A sub-feature nests the same shape: `features/<feature>/<sub_feature>/`.

Hiding the backend isn't a security control by itself — it only makes the
backend's address harder to casually discover. It doesn't replace rate
limiting, and it doesn't stop a bot that already knows or guesses the URL.

## Roadmap / TODO

**Security / traffic — noted, not the current focus:**

- Rate limiting already exists, just not in this repo: `persona-clone-nest`'s
  guard layer (per-IP/day/session caps, input-length cap) is the actual
  defense against abuse. Nothing to add here for that.
- **`robots.txt` should be added** (`public/robots.txt`). It won't stop a
  scraper that ignores it — no enforcement, purely voluntary — but it costs
  nothing and keeps well-behaved crawlers (Google, Bing, link-preview bots)
  from indexing a chat endpoint that was never meant to be indexed.
- Optional, lower priority for now: Cloudflare (or another WAF) in front of
  the domain, and/or Turnstile/CAPTCHA on the chat input — the real defenses
  against sustained bot/spam traffic, already flagged as a "not built in v1"
  contingency in `persona-clone-nest`'s README. Deliberately deferred, not
  forgotten.
