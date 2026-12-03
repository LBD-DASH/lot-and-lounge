import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { absUrl } from '../lib/url';
import { holidayLastMod } from '../lib/holiday';

export const GET: APIRoute = async ({ site }) => {
  const airports = await getCollection('airports');
  const guides = await getCollection('guides');
  const latestGuide = guides.reduce((m, g) => (g.data.lastUpdated > m ? g.data.lastUpdated : m), new Date(0));
  const latest = airports.reduce((m, a) => (a.data.lastUpdated > m ? a.data.lastUpdated : m), new Date(0));
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const urls = [
    { loc: absUrl('', site), lastmod: day(latest) },
    { loc: absUrl('holiday-airport-guide/', site), lastmod: holidayLastMod(airports.map((a) => a.data.lastUpdated)) },
    ...airports.map((a) => ({ loc: absUrl(`airports/${a.id}/`, site), lastmod: day(a.data.lastUpdated) })),
    { loc: absUrl('guides/', site), lastmod: day(latestGuide) },
    ...guides.map((g) => ({ loc: absUrl(`guides/${g.id}/`, site), lastmod: day(g.data.lastUpdated) })),
    { loc: absUrl('checklist/', site) },
    { loc: absUrl('tools/', site), lastmod: '2026-12-03' },
    { loc: absUrl('tools/parking-cost-calculator/', site), lastmod: '2026-12-03' },
    { loc: absUrl('tools/when-to-leave/', site), lastmod: '2026-12-03' },
    { loc: absUrl('about/', site) },
    { loc: absUrl('affiliate-disclosure/', site) },
    { loc: absUrl('privacy/', site) },
  ];
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n') +
    `\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
