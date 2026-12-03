# Lot & Lounge

Static Astro site: one page per airport covering official parking rates (with the date they were checked), the real total cost of a trip, cheaper park-and-ride and transit options, and lounges listed by terminal with access methods.

Live: https://lotandlounge.com/

## Develop

```bash
npm ci
npm run dev      # http://localhost:4321/lot-and-lounge/
npm run build    # outputs dist/
```

## Structure

- `src/content/airports/<iata>.md`: one Markdown file per airport (frontmatter schema in `src/content.config.ts`)
- `src/data/partners.json`: the **only** place outbound partner URLs live. A filled `affiliateUrl` is the tracked link. Parking Access keeps `{iata}` in `https://parkingaccess.com/go/{iata}?rfid=...` (never `/airports/{slug}?rfid=`, which drops tracking).
- `src/pages/`: home, airport template (`airports/[slug].astro`), about, privacy, affiliate disclosure, `sitemap.xml`, `robots.txt`
- `.github/workflows/deploy.yml`: builds and deploys to GitHub Pages on every push to `main`


## Analytics

The site can load [Umami](https://umami.is/) for cookieless pageviews and outbound partner-click events. Nothing is hardcoded: analytics stays disabled unless both `PUBLIC_UMAMI_WEBSITE_ID` and `PUBLIC_UMAMI_SCRIPT_URL` are set at build time (see `.env.example`).

For a production deploy, add those names as GitHub Actions repository variables. The workflow passes them through to `npm run build`. You can also set optional `PUBLIC_UMAMI_DOMAINS` (comma-separated hostnames). After Umami is live, create a read-only share URL in the website settings so the dashboard can be viewed without an admin login.

Do not commit a filled `.env`. Website IDs and script URLs appear in the public HTML once enabled, but they still should not be stored in the repo.

## Custom domain later

Set `SITE_URL` (e.g. `https://lotandlounge.com`) and `BASE_PATH` (`/`) in `.github/workflows/deploy.yml`, add `public/CNAME` with the domain, and configure the domain under Settings → Pages.

## Adding airports

See [PLAYBOOK.md](./PLAYBOOK.md).
