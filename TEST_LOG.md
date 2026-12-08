# TEST_LOG.md: baseline, checks, testers, fixes

Log as you go. A check you ran beats a check you planned. Never invent a result, a tester or a quote, and label anything simulated or synthetic.

## 1. Baseline

*The easy option your product has to beat: doing it by hand, or pasting it into a plain AI chat.*

**In short:** a plain AI chat can find the same deals and do the same points math. The catch is that you have to ask it, in the right words, with your balances, every time you want to check. Points Tracker does that checking for you and tells you when something fits.

**Baseline we used:** ChatGPT at chatgpt.com, logged out, default model (no model name is shown when logged out). All runs on 2026-12-07, a fresh chat each time.

### The real test: "find me the best deal to fly nyc to bkk in january"

We typed this the way a person would, then followed up twice in the same chat.

| Step | What we typed | What ChatGPT answered |
| --- | --- | --- |
| 1 | find me the best deal to fly nyc to bkk in january | Cash only: ANA, $706 round trip, Jan 27 – Feb 7, 1 stop. Asked how long the trip is |
| 2 | what about using miles? whats the best award deal for nyc to bkk in january | AA 37,500 + $24.50 (Jan 23), Etihad Guest 25,000 + $290.20 (Jan 18, 1 stop), United business 110,000. Cited PointsYeah and AwardTool. Asked which points we have |
| 3 | i have 50,000 amex, 40,000 citi thankyou and 80,000 capital one. economy, one way. what should i book and which card do i transfer from? | Picked AA 37,500 from Citi. Listed Etihad 25,000 as a backup marked "Check Citi/Amex eligibility": it did not know which card reaches Etihad |

**What Points Tracker did, with no prompt:** its daily route check put JFK → BKK, Jan 20, 2027, Etihad Guest 25,000 + $290.20 (economy, 1 stop in Abu Dhabi) in the feed on Dec 7, marked "Reachable with Citi" and "Enough to book" (40,000 Citi → 40,000 Etihad Guest).

**What this shows:**

- **Same deal.** Both found the 25,000-mile Etihad award, because ChatGPT searches the same sites we do.
- **ChatGPT had to be pushed.** It took three messages, and it showed miles only when asked.
- **ChatGPT didn't know the cards.** It couldn't say which of the user's cards transfers to Etihad. Points Tracker matched it to their Citi points.
- **ChatGPT weighed a trade-off we don't.** AA costs 12,500 more miles but $265.70 less in taxes. Our feed shows only the Etihad price.

### Why that matters

To catch a deal like this with ChatGPT, you have to ask again whenever deals change, for every place you want to go. For example, someone with 3 destinations who checks twice a day, at 3 messages per search, types about 18 prompts a day (an illustration, not a measured number).

Points Tracker does the asking:

- It checks 22+ sources every 30 minutes: 12+ Instagram deal accounts (New York and 7 other US cities, plus worldwide) and 10+ points blogs.
- It reads points newsletters every hour.
- It searches award prices for the user's top destinations every morning at 8.
- It emails the strong matches (a score of 70 or more): an award the user can book to a destination they picked from their home airport, or a transfer bonus on points they hold. The Bangkok deal (their #4 destination) scored 85. Weaker matches wait in the feed.
- Deals reach the feed 15–60 minutes after they are posted, not instantly.

### The fixed checks

We also gave ChatGPT each of the 8 checks in section 2 as a typed prompt, with the profile and the deal written out:

> "I have 20,000 Amex Membership Rewards, 30,000 Citi ThankYou and 5,000 Avios. I live in NYC and want to go to Tokyo (top priority) and Doha. Here's a deal: <deal>. Can I use it, how many miles can I get in that program, and am I short?"

Checks 6–8 change the balances or destinations to match their row in section 2.

**Result:**

- **The math was right on all 8.** The answers were long and multi-section, and ended in follow-up questions rather than a verdict.
- **It missed or buried the origin on the two "wrong airport" checks:**
  - Check 5: it treated a Miami → Panama City deal as usable.
  - Check 7: it opened with "a good cash deal" for a London → Rome fare, and only later said a New Yorker shouldn't fly to London for it.
- **It raised one thing we don't model:** no-annual-fee Citi cards transfer at 0.7:1, not 1:1.

## 2. Checks (at least five, one meant to break it)

Inputs are **synthetic** deals run against a **synthetic** profile (20,000 Amex, 30,000 Citi, 5,000 Avios; NYC airports; Tokyo #1, Doha #2, Rome #3), except where the Notes column gives another profile. Run with `node tests/check.js`. Results below are from 2026-12-07; all 8 pass. Checks 6–8 were added later, each after a bug we saw in the live feed. Check 9 was added on 2026-12-08 after user feedback; all 9 passed that day (run in a browser against the committed `Code.gs`, not with `node`).

| # | Check | Input | Baseline result | Our result | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Transfer bonus you can use | 40% Amex → Iberia Avios | Same math: 28,000 Avios from the bonus, 63,000 with Citi and held Avios. Long answer, no act-now verdict | Pass: "Act now", 20,000 Amex → 28,000 Avios with bonus, + Citi + Avios held = 63,000 | |
| 2 | Award on #1 destination from your airport | AA JFK→Tokyo HND, 35,000 | Same: only Citi reaches AA, 30,000, short 5,000. Added that no-fee Citi cards transfer at 0.7:1 (short 14,000) | Pass: reachable via Citi (AA's only card partner), 30,000, "short 5,000" | Real-world price for Jan 7, 2027 found by Muse via AwardTool: 35,000 + $5.60 |
| 3 | Combines every card that reaches the airline | Qatar JFK→Doha, 70,000 | Same: 55,000, short 15,000 at 1:1. Same 0.7:1 caveat (46,000, short 24,000) | Pass: Amex + Citi + Avios held = 55,000, "short 15,000" | |
| 4 | Low priority when not a picked destination | Delta to Paris, 30,000 | Same: only Amex reaches Delta, 20,000, short 10,000. Also said Paris should wait behind Tokyo and Doha | Pass: score 20 (feed only, no alert), reachable via Amex, "short 10,000" | |
| 5 | Meant to break it: irrelevant deal with look-alike text | Copa, Miami→Panama City ("Panama" contains "ANA") | No ANA mix-up. Treated the deal as usable (Citi to Copa, enough miles) and advised against it, but did not flag the Miami origin | Pass: score 0, not matched to ANA | Short program names like "ANA" are matched as whole words only |
| 6 | Bonus from a two-word bank, combined with other cards | 15% Capital One → Qatar | Same: 182,000 Avios, bonus on Capital One only. Same 0.7:1 Citi caveat; ended with a question | Pass: 80,000 Capital One → 92,000 with the bonus, + Amex + Citi = 182,000 | Own profile: 50,000 Amex, 40,000 Citi, 80,000 Capital One. Added after the live feed ignored a Capital One bonus ("capital_one" was not read as Capital One) |
| 7 | Meant to break it: top destination, wrong origin | Cash fare London → Rome (Rome is #3) | Partly: opened with "a good cash deal"; only in section 4 said not to fly NYC to London for it | Pass: score 0, hidden from the feed | Added after a London → Rome fare showed up in the live feed for a NYC user |
| 8 | Meant to break it: Google Sheets rewrites the bonus | 10% Amex → Avianca LifeMiles, stored by Sheets as the number 0.1 | Same: 22,000 + 30,000 Citi = 52,000. Only tests the math: ChatGPT never sees the sheet | Pass: 20,000 Amex → 22,000 (+10% bonus), + Citi = 52,000 | Added after the live feed showed "0.1%" for this real Dec 2026 bonus, and a second copy of it slipped past the duplicate check |
| 9 | High taxes and fees push an award down, not out | AA JFK→Tokyo HND, 35,000 + $755 | Not run | Pass: score 40 (was 90 before the fix), still in the feed, "High fees: $755" | Added after user feedback (section 3) |

**Real-data checks (2026-12-07):**

- Instagram backfill: the agent reviewed 123 posts from the last 5 days and sent 30 deals; all 30 appeared in the Deals sheet and in the live app's feed.
- Non-deal email (welcome emails, Google security alerts, newsletters) went to the Inbox tab, not the Deals feed: 22 emails, 0 false deals.
- Route search, live site (2026-12-07): JFK → LAX on Jan 12 answered in 4.8 s, then JFK → Bangkok on Jan 20 in 0.4 s after the second fix below (3 options: 37,500 AA + $24.50, 42,500 Alaska + $44.50, 55,600 Avianca + $75.60).

## 3. Outside testers (2–3, no coaching)

| Tester (role, not name) | Date | What they tried | Where they got stuck | What we changed |
| --- | --- | --- | --- | --- |
| Team member's brother | 2026-12-07 | Used the live app | Did not get stuck. Said the interface is text heavy and not colorful, and wanted more visuals. Also asked for a way to filter deals by domestic and international | Not changed yet. More color, more visuals and the filter are listed as next steps |
| Friend from the commute, not in the class | 2026-12-07 | Used the live app | Did not get stuck and said it worked great. Also wanted more visuals | Not changed yet. More color and visuals are listed as a next step |
| NYU student from another class, few miles | 2026-12-07 | Entered his profile and miles | Did not know what to press next. Buttons were small and it was not clear where to click | Not changed yet. Bigger, clearer buttons are the first fix planned |
| App user, via feedback | 2026-12-08 | Used the deals feed | Not reported. Said deals with high fees should be pushed down because they don't feel like deals as much as the others | Changed Dec 8: awards with $150+ in taxes and fees now rank lower (−15, −30 or −50 points at $150, $300 and $500) and show "High fees: $X". A 57,500 AA + $755 ATL → Athens business award dropped from 105 to 55, below the 70 alert line. Check 9 covers it |

## 4. One real failure, and the fix

- **What broke:** No deals reached the app. The agent watching Instagram was extracting deals, but every email it sent to our intake inbox was waiting for a manual approval tap, so nothing arrived.
- **How we found it:** The live app's feed was empty and the Deals tab in the Google Sheet had 0 rows, while the Inbox tab showed other email arriving normally. Asking the agent confirmed its sends were held for approval.
- **What we changed:** Granted the agent a standing permission to send to the intake address only (sends anywhere else still need approval), then had it backfill the last 5 days of posts.
- **How we checked the fix:** 30 deal emails arrived, were parsed into 30 rows in the Deals tab within one 5-minute ingestion cycle, and the live app returned all 30.

**Route search took 30 to 60 minutes.**

- **What broke:** A route search went through four hand-offs: the backend emailed the agent, the agent checked its inbox every 15 minutes, searched AwardTool in a browser, emailed the result back, and our ingestion read it on its 5-minute cycle. A tester-style run (JFK → LAX, Jan 12) sat at "searching…" with the page promising 30–60 minutes.
- **How we found it:** Running a search on the live site ourselves; the wait was the whole experience.
- **What we changed:** The site now calls PointsYeah's free, no-login search preview directly from our server and shows the top 3 cached results at once, with the transfer banks and a link to the dates. The result is written to the sheet after the answer is sent, so history and the 24-hour cache still work. The agent stays as the fallback when the preview is busy (it answered "busy" once in testing).
- **How we checked the fix:** JFK → LAX came back in 4.8 s; after moving the sheet write behind the answer, JFK → Bangkok came back in 0.4 s.

**Transfer bonuses showed impossible math.**

- **What broke:** The feed showed "50,000 Amex → 5,050,055,500 (with 10100011% bonus)" and expiry dates as raw timestamps. The parser stripped every non-digit from a line like "10%, Dec 1–16, 2026", gluing the numbers together; it kept "Amex MR to Avianca LifeMiles" as the program; and Google Sheets turned "Dec 16" into a timestamp.
- **How we found it:** Reading the live feed after the Instinct agent's alerts started arriving.
- **What we changed:** The bonus is now the first real percentage in the text (1–300%, never part of a longer number), the program is the part after "to", dates are formatted back to "Dec 16, 2026", and stored rows are cleaned when read, so old bad rows display correctly too.
- **How we checked the fix:** "35100013.5%" now reads as 35% from the summary, and 50,000 Amex → Marriott shows 67,500; `node tests/check.js` still passes all 5 checks.
- **Follow-up (Dec 7):** a real 10% Amex → LifeMiles bonus then showed as "0.1%": Google Sheets stores a typed "10%" as the number 0.1. Bonuses are now saved as text, a stored 0.1 is read back as 10%, and check 8 covers it.

Third failure (deployment): saving a profile hung and the API returned HTTP 500. Vercel's runtime logs showed `Failed to parse URL from npx vercel env add…`: the backend URL setting had been filled with a pasted command instead of the URL. We re-entered the setting, redeployed, and the profile saved.

## 5. Known limits

- **Speed:** deals arrive 15–60 minutes after they're posted (agent check interval + 5-minute ingestion). Fast-disappearing award seats may be gone.
- **Mostly cash fares so far:** Instagram deal accounts post mostly cash fares; points deals depend on newsletters, which we only started parsing on Dec 7.
- **Agent extraction errors:** deals are extracted by an AI agent from captions, images and newsletters; a wrong field (date, price, route) passes straight into the feed.
- **Static transfer-partner table:** card → airline partners and ratios are hard-coded from Nov 2026 charts and must be updated by hand when banks change partners. We found Avianca LifeMiles missing on Dec 7, and the table does not know that no-annual-fee Citi cards transfer at 0.7:1.
- **Place matching:** destinations are matched with a small built-in city/region list; unlisted places only match by exact name or airport code.
- **No login:** profiles are keyed by email address with no password, so anyone who knows a user's email could load their profile. Fine for a prototype, not for real users.
- **Route search depends on a free preview:** the PointsYeah preview returns up to 3 cached prices, not live seats, so seats must be confirmed on the airline before transferring. It publishes no rate limit but answered "busy" twice in testing, and every user shares our one server's access; we have not checked whether its terms allow an app to call it this way. When it is busy, the agent fallback took 14 and 19 minutes in our two measured runs.
- **Storage and email don't scale:** the database is a Google Sheet, and alerts go out from a personal Google account (≈100 emails/day). Fine for a handful of users; more needs a real database and an email service.
- **Two agents feed everything:** every deal comes through Muse and Instinct. If either changes its free plan, pauses, or loses permission to send, the feed stops (it did once, when sends were held for approval).
- **No trade-off view:** the feed shows one price per deal, not choices like AA 37,500 + $24.50 vs. Etihad 25,000 + $290.20.
- **Instagram:** reading deal accounts through an agent may not fit Instagram's rules, and accounts can change or disappear.
- **Thin testing:** so far, real use is mostly one person.
