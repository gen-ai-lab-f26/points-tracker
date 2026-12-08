# Points Tracker

<!-- This file is your Product Page. Replace everything in [brackets] with your own words.
Your page updates about a minute after you commit. Never put an API key here: this page is public. -->

For NYC travelers with credit card points: a deal feed and alerts that only show the flight deals you can actually book with the cards and miles you have, with the points math done for you.

[See it work](#see-it-work) · [Try it](https://points-tracker-ivory.vercel.app) · [Code](https://github.com/gen-ai-lab-f26/points-tracker)

## Who it's for

**The person:** NYC-based students and young professionals with transferable-points cards (Amex, Chase, Citi, Capital One, Bilt) who want to use them for flights but don't follow points blogs and deal accounts daily.

**Today:** They follow Instagram deal accounts and newsletters, see transfer bonuses and award sales late, then work out by hand which card transfers to which airline, at what ratio, and whether they have enough.

**With Points Tracker:** They set up a profile once. Every new deal is matched against their cards, miles, airports and destinations, ranked, and shown with the math ("20,000 Amex → 28,000 Avios with the 40% bonus; short 5,000"). The best matches arrive by email.

## See it work

![The Points Tracker deal feed on Dec 7, 2026: a 12,500-mile American AAdvantage award from JFK, reachable with the user's Citi points, with the 16 oneworld airlines those miles can book](demo.png)

[Watch our 90-second demo video](https://drive.google.com/file/d/1r45GHKFnL7wGbG2U-QSpRGNBj-FNDmHJ/view?usp=sharing)

## How it works

1. **In:** the user's profile (cards, balances, airline miles, home airports, ranked destinations), plus deals from Instagram deal accounts and points newsletters, all collected in one Gmail inbox.
2. **AI:** an agent (Muse) reads new Instagram posts and newsletters, extracts each deal into a fixed format, and runs award searches for routes users request.
3. **Code checks:** a Google Apps Script parses those emails into a Google Sheet and scores every deal per user: destination priority, home airport, and how many miles they can reach using a card-to-airline transfer-partner table with real ratios. The model never does the points math.
4. **Person:** the app never transfers points or books. The user decides and acts on the bank's and airline's own sites.
5. **Out:** a ranked feed on the website, instant email alerts for high-value matches, and route-search results in about a second.

## Evidence

Baseline: a plain AI chat (ChatGPT, logged out) given the same profile and deal. It got the points math right on all five, but has to be handed the profile and deal every time, gives long answers instead of a verdict, and missed or buried origin problems (Miami → Panama City, London → Rome). The full log is in [TEST_LOG.md](https://github.com/gen-ai-lab-f26/points-tracker/blob/main/TEST_LOG.md).

| Check | Baseline | Points Tracker |
| --- | --- | --- |
| 40% Amex → Iberia bonus: value for this user | Pass | Pass |
| AA JFK→Tokyo award: reachable via Citi, short 5,000 | Pass | Pass |
| Qatar award: combines Amex + Citi + Avios held | Pass | Pass |
| Delta to an unpicked destination: feed only, no alert | Pass | Pass |
| Meant to break it: look-alike text ("Panama" vs "ANA") | Partly: no ANA mix-up, but missed the Miami origin | Pass |
| Capital One bonus combined with Amex and Citi (182,000 Qatar) | Pass | Pass |
| Meant to break it: top destination, wrong origin (London → Rome) | Partly: called it a good deal, flagged the origin later | Pass |
| Meant to break it: Sheets stores "10%" as 0.1 (LifeMiles bonus) | Pass on the math (never sees the sheet) | Pass |
| Award with $755 in taxes and fees: ranked lower, still shown | Not run | Pass |

**The real test.** Asked to "find me the best deal to fly nyc to bkk in january", ChatGPT returned a $706 cash fare. It showed miles only when asked again, and needed a third message with our balances. It then found the same 25,000-mile Etihad award that our daily route check had already put in the feed, but it could not say which card transfers to Etihad. **The difference is who does the asking:** ChatGPT finds deals when you prompt it, every time, for every destination. Points Tracker checks 22+ sources every 30 minutes and searches your top destinations every morning, then emails you the strong matches.

Checks use synthetic deals and a synthetic profile. On real data, 30 deals from 123 Instagram posts flowed into the live feed, and 22 non-deal emails produced 0 false deals.

### Outside testers

Three people outside the team tried the live app on Dec 7 without coaching. A teammate's brother and a friend from the commute didn't get stuck; both found it text-heavy and wanted more color and visuals. An NYU student from another class, with few miles, entered his profile and miles, then didn't know what to press next: the buttons were small and it wasn't clear where to click. Bigger, clearer buttons are the first fix planned.

On Dec 8, a user told us deals with high fees should be pushed down, because they don't feel like deals as much as the others. We changed the ranking the same day: awards with $150 or more in taxes and fees now rank lower and show "High fees: $X". A 57,500-mile AA business award from Atlanta to Athens with $755 in fees dropped from a score of 105 to 55, below the line that sends an email alert. It still shows in the feed.

### What broke, and what we changed

No deals reached the app at first: the agent's emails to our intake inbox were each waiting for a manual approval. We found it because the feed and the Deals sheet were empty while other mail arrived normally. We gave the agent standing permission to send to that one address, backfilled 5 days of posts, and 30 deals appeared in the feed within one ingestion cycle.

Route search took 30 to 60 minutes, because it passed through an agent's inbox and two polling cycles. We now call PointsYeah's free search preview straight from our server and keep the agent as a fallback: JFK → Bangkok came back in 0.4 seconds.

## What it costs

**Per run:** $0.00, because every part runs on a free tier (Vercel Hobby, Google Apps Script, Sheets and Gmail, Muse, free award-search accounts) and no paid model API is called.

**At 50 users:** $0 in fees, but we would hit free-tier limits first: about 100 alert emails a day from a personal Google account, and one agent account handling every route search.

## Our call

**Needs another round.**

The core idea works: Points Tracker found the same 25,000-mile Etihad award ChatGPT did, without being asked, and matched it to the user's cards. But route search depends on a free preview that returned "busy" twice in testing and falls back to an agent search that took 14–19 minutes. Storage (a Google Sheet) and email (one Gmail account, about 100 a day) would not hold up past a handful of users. Before real users, it needs a proper database and email service, a real login, and a backup if one of the two agents that feed it goes down.

Other limits: the agent can misread a deal, the card-to-airline table is updated by hand, the feed doesn't yet show trade-offs between options, reading Instagram through an agent may not fit Instagram's rules, and testing so far is thin. Details are in [TEST_LOG.md](https://github.com/gen-ai-lab-f26/points-tracker/blob/main/TEST_LOG.md).

## Build log

### Ideation & build studio · November 24

We started with the idea of something that helps travelers find the best deals before they're gone, by bringing the deals to them instead of making them search. We first researched scraping airline websites directly and found it was a tall task: rotating IP addresses, disguising the browser, and other work that would be hard and expensive.

Almost by accident, we asked our agents, Instinct and Muse, to find deals for us, and they could. We then saw that many of these deals are already posted on X, Instagram and points newsletters. We used Muse's Meta integrations to watch Instagram deal accounts, and Instinct's browser use to cover X and newsletters.

### Build studio · December 1

Next we had to store and use what the agents found. We set up one email account that Muse and Instinct send every credit card rewards and flight deal to, and a Google Apps Script that reads those emails and stores each deal in a Google Sheet. Much of the work here was deciding which details are useful and why.

### Build day · December 7

Until now, all the work was prompting Muse and Instinct and writing the Apps Script. We connected a GitHub repo to Vercel to host everything, built the website and the user experience (setup, the ranked deal feed, route search, profile), and put it in front of potential users to try.

### Final demo · December 8

Shipped: onboarding (cards, airline miles, airports, ranked destinations), a ranked deal feed with transfer math and the alliance airlines each program can book, email alerts, route search that answers in about a second (with an agent as fallback), Instagram, blog and newsletter ingestion, and auto-deploy from GitHub for both the site and the backend.

Next: bigger, clearer buttons and more visuals (what our testers asked for), show the trade-off between options (for NYC to Bangkok, AA at 37,500 miles + $24.50 vs. Etihad at 25,000 + $290.20), add a real login, account for no-annual-fee Citi cards transferring at 0.7:1, and add deal sources beyond New York.

## Who did what

Evan Hitchcock: the backend and ideation. Connected the agents that collect deals (Instagram, newsletters, Instinct) to the intake inbox and the Google Sheet, and worked out the transfer-bonus logic: which cards reach which airlines, at what ratio, and how bonuses add up.

Mustafa Mozawalla: user testing and the front end. Made sure the site was intuitive and easy to use, and went through every feature and capability so nothing went untested.

Models and tools used: Claude (build assistant), Muse (agent: Instagram watch, newsletter parsing, route searches), Instinct (agent), Next.js on Vercel, Google Apps Script + Sheets + Gmail, PointsYeah, AwardTool and Going (free tiers), GitHub Actions.
