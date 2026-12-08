# INTENT.md: one-page product brief

**Product:** Points Tracker · **Team:** Evan Hitchcock, Mustafa Mozawalla · **Product Page:** https://gen-ai-lab-f26.github.io/points-tracker/ · **Live app:** https://points-tracker-ivory.vercel.app

## 1. Who is it for?

- **The person:** NYC-based students and young professionals who hold one or more transferable-points credit cards (Amex, Chase, Citi, Capital One, Bilt) and want to use them for flights, but don't follow points blogs and Instagram deal accounts every day.
- **How you'll reach them to test:** Through our own network: a teammate's brother, a friend from the commute, and an NYU student from another class with few miles. All three tried the live app on Dec 7 (results in TEST_LOG.md, section 3).

## 2. Their workflow today, and with your product

- **Today (before):** Follow several Instagram deal accounts, points blogs and newsletters; notice a transfer bonus or award sale (often days late); work out by hand which of their cards transfer to that airline, at what ratio, and whether their balance is enough; search award sites route by route.
- **With your product (after):** Set up a profile once (cards, balances, airline miles, home airports, ranked destinations). Deals from Instagram deal accounts and newsletters are pulled in automatically, ranked for them, and show the math ("20,000 Amex → 28,000 Avios with the 40% bonus; short 5,000"). High-value matches arrive as an email. Routes that aren't in the feed can be requested and come back with the cheapest points option.

## 3. Your core claim

For someone with transferable points, Points Tracker surfaces the deals they can actually use, with the correct points math, faster and with less effort than following deal accounts and working it out by hand.

## 4. Why not just use a plain AI chat?

- A chat doesn't know today's deals: Points Tracker continuously ingests Instagram deal accounts and newsletters into a shared feed.
- A chat doesn't remember your cards, balances and destinations, and doesn't watch for you; Points Tracker matches every new deal against your saved profile and emails you only when it's worth acting on.
- The points math (which cards reach which airline, at what ratio, plus any bonus) is done by code from a transfer-partner table, not guessed by a model.

## 5. Where a person checks the AI

The app never transfers points, books, or spends anything. Every alert and route result is information; the user decides whether to transfer and book, on the bank's and airline's own sites. The agent's extracted deals are stored in a Google Sheet the team can inspect and correct.

## 6. What one run costs

- **Cost per run:** `$0.00`
- **How you measured it:** Every component runs on a free tier: Vercel Hobby (site), Google Apps Script + Sheets + Gmail (backend, database, intake inbox), Muse and Instinct (agents that watch Instagram, parse newsletters and run route searches; free per the team), and free PointsYeah / AwardTool / Going accounts. No paid model API is called anywhere in the code path, so a run costs nothing.
- **Per month at 50 users:** `$0` for AI and `$0` for hosting, since every part stays on a free tier. Free-tier limits would hit before any bill: about 100 alert emails a day from one personal Google account, and one agent account handling every route search. Past that, we would need a paid email service and a real database.

## 7. Your first 50 users

Plan (not yet tested): NYU students with travel cards, starting with the NYU Stern Entrepreneurial Exchange Group, then points/travel communities (r/awardtravel, r/churning). Longer term: partner with mid-size Instagram points creators, whose followers sign up through their link and get personalized versions of the deals the creator already posts.

## 8. Not building (yet)

- Booking or transferring points on the user's behalf
- Bank or airline account linking to read balances automatically (users type balances in)
- Hotel redemptions and non-NYC home airports beyond basic support

## 9. Riskiest assumption

That deals reach users while they are still bookable. Award seats and some fares disappear within hours, and our pipeline adds delay (agent checks every 15–30 min, ingestion every 5 min). If most alerts arrive too late to act on, the product fails.
