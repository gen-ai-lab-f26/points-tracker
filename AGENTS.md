# AGENTS.md: rules for your coding agent

Your agent reads this file first. Keep it short and current.

## Project

- **What this builds:** A personal points-and-miles deal tracker. Deals arrive by email in one Gmail inbox, a Google Apps Script parses them into a Google Sheet and scores them against each user's cards, miles and destinations, and a Next.js site shows the ranked feed, onboarding and route search.
- **Who it's for:** see `INTENT.md`
- **Stack:** Next.js 15 (`web/`, hosted on Vercel), Google Apps Script (`apps-script/Code.gs`, deployed as a web app), Google Sheets as the database, GitHub Actions for deploys.
- **Product Page:** `docs/index.md`, plain Markdown that GitHub Pages turns into the team's public page. Fill it only with facts from `INTENT.md` and `TEST_LOG.md`, and leave a [bracket] where the team has no answer yet.

## Commands

- **Install:** `cd web && npm install`
- **Run:** `cd web && npm run dev` (needs `web/.env.local` with `GAS_URL` and `GAS_TOKEN`; see `web/.env.example`)
- **Check:** `node tests/check.js` (runs the deal matcher in `apps-script/Code.gs` on fixed inputs)
- **Deploy:** push to `main`. Changes in `web/` deploy to Vercel and changes in `apps-script/` deploy to Apps Script automatically (`.github/workflows/`).

## Rules

1. **Plan first.** Before changing more than one file, propose a short plan and wait for a yes.
2. **Small changes.** One change at a time, small enough to explain in a sentence.
3. **Explain it.** Say what changed, why, what could break, and how you checked it.
4. **Check your work.** Run the checks and record the results in `TEST_LOG.md`. Never invent a result.
5. **No secrets in code.** Read keys from `.env`. Add new variable names to `.env.example`, never their values.
6. **Ask before acting on the world.** Don't send messages, spend money or publish anything without a person's OK.
7. **Stop when stuck.** If a fix fails twice, stop, say what failed, and ask before trying a third way.
