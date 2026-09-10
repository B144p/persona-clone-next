# persona-clone-next

Next.js frontend for the "Virtual Me" persona chat bot — a public, no-signup
chat with an AI clone of the owner. The backend (NestJS, owns all LLM calls)
lives in the sibling repo `persona-clone-nest`.

## Stack

- Next.js 16 (App Router, TypeScript), Tailwind CSS 4, shadcn/ui (Base UI)
- No client-side LLM calls — talks only to the NestJS backend
- Plain React state; the session lives in memory (a refresh starts fresh, by design)

## Features

- Replies arrive as chat bubbles, texted one at a time: the first shows as soon
  as the backend answers, each later one after a 1–3 s "typing…" delay scaled
  to its length. The composer stays locked until the whole reply is shown.
- The browser never holds bubbles it hasn't shown yet — `app/api/chat` route
  handlers proxy to the backend and release one bubble per request, carrying
  the rest in an encrypted token (see "How a reply is revealed" below)
- Intro message + suggested question chips from `GET /config` (never hardcoded)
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
cp .env.example .env.local   # set owner email/LinkedIn; API URL defaults to :3001
npm install
npm run dev                  # http://localhost:3000
```

The backend must be running (see `persona-clone-nest/README.md`).

## Env

```
NEXT_PUBLIC_API_URL=       # NestJS base URL, as the browser sees it (GET /config only)
API_URL=                   # NestJS base URL, as this app's server sees it (POST /chat,
                           #   via app/api/chat). Optional — falls back to NEXT_PUBLIC_API_URL
BUBBLE_TOKEN_SECRET=       # required, server-only — `openssl rand -hex 32`
NEXT_PUBLIC_OWNER_EMAIL=
NEXT_PUBLIC_OWNER_LINKEDIN=
```

`BUBBLE_TOKEN_SECRET` encrypts a reply's not-yet-shown bubbles. The app fails the
first chat message loudly without it rather than falling back to a guessable key.

## Deploy

Vercel (free tier): import this repo and set the env vars above.
`NEXT_PUBLIC_API_URL` (and `API_URL`, if set) should point at the Render backend
URL, and `BUBBLE_TOKEN_SECRET` should be a fresh random value, not your local
one. Deploy together with the backend: this frontend expects the backend's JSON
bubble reply on `POST /chat`, not the old SSE stream.
