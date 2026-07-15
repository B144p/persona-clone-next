# persona-clone-next

Next.js frontend for the "Virtual Me" persona chat bot — a public, no-signup
chat with an AI clone of the owner. The backend (NestJS, owns all LLM calls)
lives in the sibling repo `persona-clone-nest`.

## Stack

- Next.js 16 (App Router, TypeScript), Tailwind CSS 4, shadcn/ui (Base UI)
- No client-side LLM calls — talks only to the NestJS backend
- Plain React state; the session lives in memory (a refresh starts fresh, by design)

## Features

- Streaming chat (consumes the backend's SSE `token`/`done`/`error` events)
- Intro message + suggested question chips from `GET /config` (never hardcoded)
- "Talk to the real me" popover (email + LinkedIn from env)
- 1,000-char input cap with live counter, session cap disables input
- Friendly on-brand error states for 429 / 400 / network failures
- "Waking the server up..." hint if the first token takes > 8 s (Render cold start)
- Always-visible disclaimer: AI clone, limited memory, may be wrong

## Local development

```bash
cp .env.example .env.local   # set owner email/LinkedIn; API URL defaults to :3001
npm install
npm run dev                  # http://localhost:3000
```

The backend must be running (see `persona-clone-nest/README.md`).

## Env

```
NEXT_PUBLIC_API_URL=       # NestJS base URL
NEXT_PUBLIC_OWNER_EMAIL=
NEXT_PUBLIC_OWNER_LINKEDIN=
```

## Deploy

Vercel (free tier): import this repo, set the three env vars above with
`NEXT_PUBLIC_API_URL` pointing at the Render backend URL.
