import { getCollection, render } from 'astro:content';
import type { ParkingRates } from './parking-calc';
import { withBase } from './url';

export type AirportTool = {
  id: string;
  iata: string;
  airportName: string;
  city: string;
  country: string;
  currency: string;
  checked: string;
  parkingHref: string;
  pageHref: string;
  rates: ParkingRates | null;
};

export async function airportsForTools(): Promise<AirportTool[]> {
  const entries = await getCollection('airports');
  const rows = await Promise.all(
    entries.map(async (entry) => {
      const { headings } = await render(entry);
      const parking = headings.find((h) => h.depth === 2 && /park/i.test(h.text));
      const pageHref = withBase(`airports/${entry.id}/`);
      return {
        id: entry.id,
        iata: entry.data.iata,
        airportName: entry.data.airportName,
        city: entry.data.city,
        country: entry.data.country,
        currency: entry.data.currency,
        checked: entry.data.lastChecked,
        pageHref,
        parkingHref: pageHref + (parking ? `#${parking.slug}` : ''),
        rates: entry.data.parkingRates ?? null,
      };
    }),
  );
  return rows.sort((a, b) => a.city.localeCompare(b.city) || a.iata.localeCompare(b.iata));
}
