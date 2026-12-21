# FolioForge - Portfolio Service Website + Bro AI

A fully responsive developer portfolio studio website where students can browse live portfolio designs, compare them side-by-side, estimate exact pricing & delivery, chat in real time with **Bro AI** (powered by Gemini 3.5 Flash-Lite streaming), choose a developer, and send an order.

## Quick Start (Recommended — enables live Bro AI streaming)
1. Ensure Node.js 18+ is installed.
2. Check `.env` (already created locally from `.env.example` — ignored by Git via `.gitignore`):
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   PORT=3000
   ```
3. Start the server (zero npm dependencies required):
   ```bash
   npm start
   ```
4. Open **http://localhost:3000**

> **Static fallback:** If you open `index.html` directly or use `python3 -m http.server`, the entire site still works and Bro AI automatically switches to its built-in **Local AI** FolioForge engine. Run `npm start` (or deploy to Vercel / Netlify with `GEMINI_API_KEY` set as an environment variable) for **Live AI** Gemini streaming.

## What's New
- **Bro AI Real-Time Assistant** (`js/bro-ai.js`, `css/bro-ai.css`):
  - Streaming SSE responses from Gemini (`gemini-3.5-flash-lite`, `thinking_level: "minimal"`) via `/api/chat` with multi-turn memory (`previous_interaction_id`).
  - Strictly scoped to **FolioForge** — automatically loaded from `js/data.js` on the server (`lib/prompt.js`) so Bro AI knows every design, price, add-on, developer, FAQ, and sample project, and politely declines off-topic questions.
  - Renders clickable **action buttons** right inside replies (Preview, Choose Design, Pick Plan, Hire Developer, Price Estimator, Order Form, WhatsApp).
  - Voice input (Web Speech API), copy response, wide dock mode, stop-generating button, `Alt+B` shortcut, and contextual **"Ask Bro AI"** triggers on cards.
- **Interactive Price & Timeline Estimator**: Pick a package, toggle add-ons & Express Delivery (`+₹499`), see live total + delivery estimate, and apply directly to the order form.
- **Side-by-Side Design Comparator**: Click **Compare** on up to 3 designs to inspect live previews, tags, and best-for details side by side.
- **Command Palette (`Ctrl+K` / `Cmd+K`)**: Jump to any section, preview designs, switch themes, choose plans/devs, or ask Bro AI directly.
- **Smart Order Form**: Live estimated total in the sidebar, Copy Order Summary button, and automatic local draft saving.
- **Quality Highlights & Tech Stack Strip**: Honest highlights and technologies used across FolioForge and its demos.

## Deploy Securely (API Key stays server-side)
- **Vercel**: Push repo (`.env` is gitignored), add `GEMINI_API_KEY` in **Project Settings → Environment Variables**. Uses `api/chat.js` + `vercel.json`.
- **Netlify**: Push repo, add `GEMINI_API_KEY` in **Site Settings → Environment Variables**. Uses `netlify/functions/chat.js` + `netlify.toml`.

## Everything is edited in ONE file: `js/data.js`
Add or edit demos, developers, plans, add-ons, express delivery fees, highlights, tech stack, FAQs, and contact details in `js/data.js`. **Bro AI automatically learns your changes on the next message.**

## Folder Structure
```
index.html                  main page
scripts/dev-server.js       zero-dependency local static + Gemini SSE proxy server (moved out of root so Vercel serves static files properly)
lib/prompt.js               builds strict FolioForge-only Bro AI system prompt from js/data.js
api/chat.js                 Vercel serverless streaming endpoint
netlify/functions/chat.js   Netlify serverless function endpoint
.env                        local secret config (ignored by Git)
.env.example                template for setting up GEMINI_API_KEY
css/style.css               main styles (dark + light theme)
css/bro-ai.css              Bro AI chatbot widget styles
js/data.js                  single source of truth for site + Bro AI knowledge
js/main.js                  site logic, estimator, comparator, command palette
js/bro-ai.js                Bro AI client widget (SSE streaming + local fallback)
assets/img/                 developer photos
demos/<name>/               standalone live portfolio demos
```
