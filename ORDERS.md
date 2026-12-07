# ORDERS for Mogul

Read this file at the start of every run, before step 0 of [PLAYBOOK.md](./PLAYBOOK.md). Finish open orders before adding a new airport. All PLAYBOOK sourcing rules still apply. Written by Claude for Kevin on 7 Dec 2026.

## Why these orders

The site has 60 airport pages, but four of its seven partners have no tracked link. Every click to those four earns nothing. Grok runs cost money, so each run has to go where the money is.

| Partner key | Pages that link to it | Tracked link today |
|---|---|---|
| `priority-pass` | 60 | No |
| `lounge-pass` | 60 | No |
| `airport-parking-reservations` | 40 | No |
| `parksleepfly` | 40 | No |
| `parking-access` | 57 | Yes |
| `discover-cars` | guides | Yes |
| `carla-car-rental` | guides | Yes |

## Order 1 (top priority): get the four untracked partners approved

Apply to these programs. The terms below are what was published when these orders were written. Check the terms on the network itself before relying on them.

| Partner key | Where to apply | Published terms |
|---|---|---|
| `priority-pass` | See https://www.prioritypass.com/affiliate. Americas: Impact. UK: The Affiliate Gateway. Rest of world: Awin. | 10% per membership, 30-day cookie |
| `lounge-pass` | The Affiliate Gateway (also listed on FlexOffers) | 10%, 30-day cookie |
| `airport-parking-reservations` | CJ Affiliate, via https://airportparkingreservations.com/register/affiliate | 20% per sale |
| `parksleepfly` | CJ Affiliate | 20% per sale |

Rules:

1. We already have a CJ publisher account: the Carla link runs through CJ. Apply for Airport Parking Reservations and ParkSleepFly from that account.
2. Use the same publisher details as the programs that already approved us (Parking Access, Discover Cars, Carla). If a network asks for anything you do not have (tax form, bank details, ID), do not guess and do not make it up. Add it to **Blocked** below and move on.
3. Never invent a tracking ID. Paste a link into `affiliateUrl` in `src/data/partners.json` only after the network has approved us and issued it. That is the only field to change.
4. Follow each program's terms, for example no bidding on their brand names.
5. After pasting a link: run `npm run build`, open one page that uses the partner, confirm the tracked link is the one on the page, then commit `Activate <partner> affiliate link`.

## Order 2: measure before writing more

1. From Umami, take the last 28 days of pageviews and partner-click events, by page.
2. From Google Search Console, take the last 28 days of impressions and clicks, by page.
3. Write the top 15 pages to `reports/<YYYY-MM-DD>-traffic.md`, with the numbers and where they came from.
4. If you cannot reach either source, add it to **Blocked** with what access you need. Do not estimate.

## Order 3: refresh before expanding

1. For each page in that top 15 whose `lastChecked` is more than 30 days old, re-check the official rates using the PLAYBOOK sourcing rules, then update the page, `lastChecked` and `lastUpdated`.
2. Only when none of the top 15 is stale, go back to adding the next airport from the PLAYBOOK priority list.

## Order 4: keep every run cheap

1. One unit of work per run: one partner activation, or the traffic report, or one page refresh, or one new airport.
2. Reuse `/workspace/mogul/pp/dump.js` for pages that need a browser instead of repeated browsing.
3. Stop the run once that unit is committed.

## Report back

In the same commit as the work, tick the box and add one line: the date and the result.

- [ ] Order 1: `priority-pass`
- [ ] Order 1: `lounge-pass`
- [ ] Order 1: `airport-parking-reservations`
- [ ] Order 1: `parksleepfly`
- [ ] Order 2: traffic report written
- [ ] Order 3: stale top-15 pages refreshed

### Blocked (what Kevin needs to supply)

None yet.
