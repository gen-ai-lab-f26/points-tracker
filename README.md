# Points Tracker

> **One line:** For NYC travelers with credit card points: a deal feed and alerts that only show the flight deals you can actually book with the cards and miles you have, with the points math done for you.

- **Team:** Evan Hitchcock, Mustafa Mozawalla
- **Product Page:** `https://gen-ai-lab-f26.github.io/points-tracker/`
- **Live app or demo:** https://points-tracker-ivory.vercel.app

## Start here

1. **Turn on your Product Page:** Settings → Pages → Deploy from a branch → main → /docs → Save. About a minute later it's live at the address above.
2. **Add your teammates:** Settings → Collaborators and teams → Add people, with the Write role.
3. **Start [`INTENT.md`](./INTENT.md) during Week 5 (November 24):** who it's for, their workflow today, and your riskiest assumption.
4. **Build the smallest version that runs on a real case,** and start testing it early.
5. **Log your checks and testers in [`TEST_LOG.md`](./TEST_LOG.md) as you go,** not the night before.
6. **Keep your Product Page current** in [`docs/index.md`](./docs/index.md). It's plain text: replace everything in [brackets].

## What's in this repo

| Path | What it's for | Hand in? |
| --- | --- | --- |
| [`docs/index.md`](./docs/index.md) | Public Product Page: pitch, demo, evidence | Its link |
| [`INTENT.md`](./INTENT.md) | One-page product brief | Yes |
| [`TEST_LOG.md`](./TEST_LOG.md) | Baseline, five checks, testers, fixes | Yes |
| [`AGENTS.md`](./AGENTS.md) | Rules the coding agent reads first | |
| [`web/`](./web) | Next.js site (onboarding, deal feed, route search), hosted on Vercel | |
| [`apps-script/`](./apps-script) | Google Apps Script backend: email ingestion, deal scoring, alerts, API | |
| [`tests/check.js`](./tests/check.js) | Repeatable checks for the deal matcher | |
| [`.github/workflows/`](./.github/workflows) | Auto-deploy: `web/` → Vercel, `apps-script/` → Apps Script | |

The [Final Project brief](https://www.icerynk.com/c/fa26-tech-ub-41-7w2-001/content/final-project-ai-product-and-demo) in Icerynk has the rubric and the submission box.

## Running it

```bash
# site
cd web && npm install
cp .env.example .env.local   # fill in GAS_URL and GAS_TOKEN
npm run dev

# checks (from the repo root)
node tests/check.js
```

Deploys are automatic: push to `main`. Changes in `web/` go to Vercel, changes in `apps-script/` go to Apps Script.
