/** Published parking rates copied from src/content/airports. Numbers are already on those pages. */
export const SKIP = ['stn'];

const b = (through, each) => (through == null ? { each } : { through, each });

export const RATES = {
  ams: {
    sourceUrl: 'https://www.schiphol.nl/en/parking/parking-rates-without-a-reservation/',
    sourceLabel: 'Schiphol parking rates without a reservation',
    note: 'Drive-up rates. The 24–48 hour column is the total for that stay, then a per-day charge. Schiphol says booking ahead is often cheaper. The page does not mention VAT.',
    options: [
      { name: 'P3 Long Term Unsheltered', bands: [b(1, 59.5), b(2, 40.5), b(null, 16)], note: '0–24 hours €59.50, 24–48 hours €100, then €16 per additional day.' },
      { name: 'P3 Long Term Sheltered', bands: [b(1, 59.5), b(2, 50.5), b(null, 16)], note: '0–24 hours €59.50, 24–48 hours €110, then €16 per additional day.' },
      { name: 'P1 (and pick-up / drop-off)', bands: [b(1, 59.5), b(2, 59.5), b(null, 100)], note: '0–24 hours €59.50, 24–48 hours €119, then €100 per additional day. 48-hour maximum, or that €100 daily charge.' },
    ],
  },
  atl: {
    sourceUrl: 'https://www.atl.com/parking/',
    sourceLabel: 'ATL official parking rates',
    note: 'Daily rates on atl.com/parking. ATL does not say on that page whether taxes are included.',
    options: [
      { name: 'ATL Select uncovered', perDay: 15 },
      { name: 'Park-Ride', perDay: 15 },
      { name: 'ATL Select covered', perDay: 20 },
      { name: 'Economy', perDay: 20 },
      { name: 'Daily (domestic)', perDay: 30 },
      { name: 'ATL West Deck', perDay: 30 },
      { name: 'International Park-Ride', perDay: 30 },
      { name: 'ATL Select oversized', perDay: 40 },
      { name: 'Hourly (domestic)', perDay: 50, bands: undefined, note: 'Use bands', },
    ],
  },
};
