# Natter: every chat, one inbox, zero lost leads

> **Educational clone.** Natter is a portfolio project inspired by **[Intrawebix CRM](https://crm.intrawebix.com/en)**, an omnichannel messaging CRM that I found on **[BetaList](https://betalist.com/startups/intrawebix-crm)** (via the [BetaList United States page](https://betalist.com/regions/united-states)). It is not affiliated with or endorsed by Intrawebix. All code, copy, the name "Natter", the logo and the artwork are my own. No logos, images, trademarks or text from the original were copied.

## What the original does

Intrawebix CRM brings customer conversations from messengers (WhatsApp, Telegram, Instagram, Facebook Messenger, Viber and more) into one CRM, so a small sales team can turn chats into leads and deals, send quotes and close them without jumping between apps. This clone rebuilds that core loop end to end with my own design and implementation.

## Live demo

**https://intrawebix-crm-clone.vercel.app** (the expected URL once the repo is imported on Vercel)

You don't need to sign up. Each browser gets its own demo workspace, preloaded with seven sample conversations.

## Features

- **Shared inbox for 7 channels**: WhatsApp, Telegram, Instagram, Messenger, Viber, email and website chat, with unread counts, channel filters and a thread view where you can reply.
- **Chats become leads automatically**: "Send a test message" simulates a new inbound chat. Natter detects the intent (pricing, demo, order, support, invoice), estimates the deal value, creates a lead and assigns it round-robin to the team.
- **Reply hints**: a suggested reply for every conversation, based on the detected intent.
- **Pipeline board**: deals move through New → Qualified → Proposal → Negotiation → Won/Lost, with totals per stage.
- **Quotes**: build a quote with line items and VAT, then send it. The customer gets a public link.
- **Sign from the chat**: the public quote page (`/q/:token`) has a signature pad. Signing marks the deal as won and creates an invoice.
- **Insights**: conversion, response and revenue KPIs plus channel mix, all computed from your workspace data.
- **Try it live** on the landing page through the real API.

### Design and motion

A warm "cream and marker" look: cream paper, ink text, yellow, coral and teal accents, Bricolage Grotesque with Instrument Serif italics and JetBrains Mono HUD labels.

- An interactive canvas hero, the **chat funnel**: message bubbles from every channel drift in. Move the cursor to pull them, drag and fling one, and scroll to sort them into the pipeline.
- Mono HUD labels, a "Scroll to continue" cue, rise/wipe/pop scroll reveals, count-up numbers, a sticky "how it works" flow, a pricing toggle and a frosted nav that shrinks on scroll.
- View Transitions between app tabs, magnetic buttons, marquee strip.
- WCAG AA contrast, a skip link, keyboard-friendly controls, responsive from 360 px up, and full `prefers-reduced-motion` support.

Motion helpers (text effect, tilt, reveals) are my own small implementations inspired by the open-source [motion-primitives](https://motion-primitives.com/) patterns and components seen on [21st.dev](https://21st.dev/); smooth scroll is [Lenis](https://lenis.darkroom.engineering/) and animation uses [Motion](https://motion.dev/). No code was copied from the original product.

## Tech stack

| Layer | Tech |
| --- | --- |
| Client | React 18, TypeScript, Vite, React Router, Lenis, Motion, plain CSS |
| Server | Node 24, Express 4, Zod validation |
| Storage | SQLite via Node's built-in `node:sqlite`, stored at `/tmp/natter.db` and seeded on first use |
| Tests | Vitest + Supertest |
| Hosting | Vercel: static client plus one Express serverless function at `/api` |

**Honest note:** there are no real WhatsApp/Telegram connections. Inbound messages are simulated, and intent detection and reply hints are a transparent rules engine (`server/src/domain.ts`), so the demo is free, instant and testable. On Vercel, SQLite lives in the function's `/tmp`, so a fresh instance starts again from the seed data.

## Run locally

```bash
npm install
npm run dev        # API on :4100, web on :5180 (proxy /api)
npm test           # server tests
npm run lint       # type-check client + server
npm run build      # builds the client to client/dist
```

You don't need any environment variables. `.env.example` lists the optional `PORT` and `SQLITE_FILE`.

## Project layout

```
api/index.ts          # Vercel function entry: re-exports the Express app
server/src/app.ts     # Express app (all routes under /api/...), no listen()
server/src/index.ts   # local dev server (listen)
server/src/domain.ts  # channels, stages, intent detection, quote maths
server/src/store.ts   # inbox, leads, pipeline, quotes, signing, stats
client/               # React + Vite app
vercel.json           # classic static + /api rewrite layout
```

### API

`GET /api/health` · `GET /api/inbox` · `GET|PATCH /api/conversations/:id` · `POST /api/conversations/:id/messages` · `GET /api/conversations/:id/suggest` · `POST /api/simulate` · `GET /api/pipeline` · `GET|PATCH /api/deals/:id` · `POST /api/deals/:id/quotes` · `GET /api/quotes` · `POST /api/quotes/:id/send` · `GET /api/public/quotes/:token` · `POST /api/public/quotes/:token/sign` · `GET /api/stats` · `POST /api/reset`

## Deploy on Vercel

Import the repo with **Framework Preset: Other**, **Root Directory** left empty (`./`) and no build, output or install overrides. `vercel.json` sets everything (`npm run build` → `client/dist`, `/api/*` → the Express function). No env vars are needed.

## Screenshots

| Landing (desktop) | Landing (mobile) |
| --- | --- |
| ![Landing desktop](docs/screenshots/landing-desktop.png) | ![Landing mobile](docs/screenshots/landing-mobile.png) |

| Inbox | Pipeline |
| --- | --- |
| ![Inbox](docs/screenshots/inbox.png) | ![Pipeline](docs/screenshots/pipeline.png) |

| Quotes | Insights |
| --- | --- |
| ![Quotes](docs/screenshots/quotes.png) | ![Insights](docs/screenshots/insights.png) |

---

Built by **Payaswini N** ([GitHub](https://github.com/payaswini126) · [Portfolio](https://payaswini-portfolio-seven.vercel.app/)) as an educational clone. Credit for the original product idea goes to [Intrawebix CRM](https://crm.intrawebix.com/en).
