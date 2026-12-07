# TEST_LOG.md: baseline, checks, testers, fixes

Log as you go. A check you ran beats a check you planned. Never invent a result, a tester or a quote, and label anything simulated or synthetic.

## 1. Baseline

*The easy option your product has to beat: doing it by hand, or pasting it into a plain AI chat.*

- **Baseline we used:** A plain AI chat given the same profile and deal as text. [Not run yet: paste the prompt below with each check's deal into the chat and record the answer.]
- **Model or tool:** [e.g. Claude / ChatGPT, model name]

Baseline prompt: "I have 20,000 Amex Membership Rewards, 30,000 Citi ThankYou and 5,000 Avios. I live in NYC and want to go to Tokyo (top priority) and Doha. Here's a deal: <deal>. Can I use it, how many miles can I get in that program, and am I short?"

## 2. Checks (at least five, one meant to break it)

Inputs are **synthetic** deals run against a **synthetic** profile (20,000 Amex, 30,000 Citi, 5,000 Avios; NYC airports; Tokyo #1, Doha #2). Run with `node tests/check.js`. Results below are from 2026-12-07.

| # | Check | Input | Baseline result | Our result | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Transfer bonus you can use | 40% Amex → Iberia Avios | [not run] | Pass: "Act now", 20,000 Amex → 28,000 Avios with bonus, + Citi + Avios held = 63,000 | |
| 2 | Award on #1 destination from your airport | AA JFK→Tokyo HND, 35,000 | [not run] | Pass: reachable via Citi (AA's only card partner), 30,000, "short 5,000" | Real-world price for Jan 7, 2027 found by Muse via AwardTool: 35,000 + $5.60 |
| 3 | Combines every card that reaches the airline | Qatar JFK→Doha, 70,000 | [not run] | Pass: Amex + Citi + Avios held = 55,000, "short 15,000" | |
| 4 | Low priority when not a picked destination | Delta to Paris, 30,000 | [not run] | Pass: score 20 (feed only, no alert), reachable via Amex, "short 10,000" | |
| 5 | Meant to break it: irrelevant deal with look-alike text | Copa, Miami→Panama City ("Panama" contains "ANA") | [not run] | Pass: score 0, not matched to ANA | Short program names like "ANA" are matched as whole words only |

**Real-data checks (2026-12-07):**

- Instagram backfill: the agent reviewed 123 posts from the last 5 days and sent 30 deals; all 30 appeared in the Deals sheet and in the live app's feed.
- Non-deal email (welcome emails, Google security alerts, newsletters) went to the Inbox tab, not the Deals feed: 22 emails, 0 false deals.

## 3. Outside testers (2–3, no coaching)

| Tester (role, not name) | Date | What they tried | Where they got stuck | What we changed |
| --- | --- | --- | --- | --- |
| [ ] | [ ] | [ ] | [ ] | [ ] |
| [ ] | [ ] | [ ] | [ ] | [ ] |
| [ ] | [ ] | [ ] | [ ] | [ ] |

## 4. One real failure, and the fix

- **What broke:** No deals reached the app. The agent watching Instagram was extracting deals, but every email it sent to our intake inbox was waiting for a manual approval tap, so nothing arrived.
- **How we found it:** The live app's feed was empty and the Deals tab in the Google Sheet had 0 rows, while the Inbox tab showed other email arriving normally. Asking the agent confirmed its sends were held for approval.
- **What we changed:** Granted the agent a standing permission to send to the intake address only (sends anywhere else still need approval), then had it backfill the last 5 days of posts.
- **How we checked the fix:** 30 deal emails arrived, were parsed into 30 rows in the Deals tab within one 5-minute ingestion cycle, and the live app returned all 30.

Second failure (deployment): saving a profile hung and the API returned HTTP 500. Vercel's runtime logs showed `Failed to parse URL from npx vercel env add…`: the backend URL setting had been filled with a pasted command instead of the URL. We re-entered the setting, redeployed, and the profile saved.

## 5. Known limits

- **Speed:** deals arrive 15–60 minutes after they're posted (agent check interval + 5-minute ingestion). Fast-disappearing award seats may be gone.
- **Mostly cash fares so far:** Instagram deal accounts post mostly cash fares; points deals depend on newsletters, which we only started parsing on Dec 7.
- **Agent extraction errors:** deals are extracted by an AI agent from captions, images and newsletters; a wrong field (date, price, route) passes straight into the feed.
- **Static transfer-partner table:** card → airline partners and ratios are hard-coded from Nov 2026 charts and must be updated by hand when banks change partners.
- **Place matching:** destinations are matched with a small built-in city/region list; unlisted places only match by exact name or airport code.
- **No login:** profiles are keyed by email address with no password, so anyone who knows a user's email could load their profile. Fine for a prototype, not for real users.
- **Scale:** the backend sends email from a personal Google account (≈100 emails/day), and every route request is handled by one agent account.
