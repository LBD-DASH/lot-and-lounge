import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';
import { quoteOption, moneyCents, countStay } from '../src/lib/parking-calc.ts';
import { planLeave } from '../src/lib/leave-time.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'src/content/airports');
const data = JSON.parse(readFileSync(new URL('./parking-rates.json', import.meta.url), 'utf8'));

/** Page totals: [driveUp, fromPrice]. null means that column is not published for this length. */
const CHECKS = {
  ams: {
    'P3 Long Term Unsheltered': { 1: [59.5, null], 2: [100, null], 7: [180, null] },
    'P3 Long Term Sheltered': { 1: [59.5, null], 2: [110, null], 7: [190, null] },
    'P1 (same prices as pick-up and drop-off)': { 1: [59.5, null], 2: [119, null], 7: [619, null] },
  },
  atl: {
    'ATL Select uncovered': { 7: [105, null] },
    'Park-Ride': { 7: [105, null] },
    'ATL Select covered': { 7: [140, null] },
    'Economy': { 7: [140, null] },
    'Daily (domestic)': { 7: [210, null] },
    'ATL West Deck': { 7: [210, null] },
    'International Park-Ride': { 7: [210, null] },
    'ATL Select oversized': { 7: [280, null] },
    'Hourly (domestic)': { 1: [50, null], 2: [125, null], 7: [500, null] },
    'International Hourly': { 1: [70, null], 7: [670, null] },
  },
  aus: { 'Economy Parking': { 7: [98, null] }, 'H Lot / Overflow Parking': { 7: [98, null] }, 'Blue Garage': { 7: [182, null] }, 'Red Garage': { 7: [245, null] } },
  bkk: { 'Long-term parking, Zone A or D': { 7: [980, null] }, 'Zones 2–7': { 7: [1750, null] } },
  bna: { 'Economy Lot B': { 7: [168, null] }, 'Economy Lot C': { 7: [168, null] }, 'Terminal Garage 1 and 2': { 7: [252, null] }, 'Valet Parking': { 7: [336, null] } },
  bos: {
    'Economy Parking Garage': { 7: [259, null] },
    'Central and Terminal B garages': { 7: [322, null] },
    'Advance Parking Reservation': { 7: [203, null] },
    'Logan Express parking, Danvers, Framingham or Woburn': { 7: [49, null] },
    'Logan Express parking, Braintree weekday': { 7: [63, null] },
    'Logan Express parking, Braintree weekend': { 7: [21, null] },
  },
  bwi: { 'Long Term Parking (Lots A and B)': { 7: [77, null] }, 'Express Parking': { 7: [98, null] }, 'Daily Garage': { 7: [112, null] }, 'Hourly Garage': { 7: [210, null] } },
  cdg: {
    'Economy: PR ECO, PX ECO': { 1: [50, null], 6: [175, null], 7: [195, null], 10: [255, null], 30: [555, null] },
    'Close to the terminals: P1, PAB, PEF, P3, PG': { 1: [60, null], 2: [95, null], 7: [270, null], 8: [300, null] },
    'PCD (renovated, 2C and 2D)': { 1: [62, null], 2: [97, null], 7: [272, null] },
    'Motorbikes in P1, PAB and PEF': { 7: [111, null], 6: [168, null] },
  },
  cle: { 'Curbside Valet': { 7: [259, null] } },
  clt: {
    'Long Term Lot 1': { 7: [98, null] },
    'Long Term Lot 2': { 7: [98, null] },
    'Daily North Lot': { 7: [126, null] },
    'Express Deck Self-Park': { 7: [168, null] },
    'Express Deck Preferred': { 7: [168, null] },
    'Daily Decks': { 7: [196, null] },
    'Hourly Deck': { 7: [245, null] },
    Valet: { 7: [350, null] },
  },
  cph: {
    'Budget P19, online': { 7: [null, 499], 6: [null, null] },
    'Budget P17, online': { 7: [null, 549] },
    'Budget P15, online': { 7: [null, 599] },
    'Standard P11 or P12, online': { 7: [null, 899] },
    'Standard P1, online': { 7: [null, 1199] },
    'Standard+ without a booking': { 7: [1625, null], 6: [1950, null] },
    'Direct without a booking': { 7: [2250, null] },
  },
  cpt: {
    'P-5 Long Stay': { 6: [null, null], 7: [504, null], 8: [576, null] },
    'Parkade 3 and 4 (shade)': { 1: [160, null], 7: [1480, null] },
    'Parkade 1 and 2': { 1: [230, null], 7: [2030, null] },
  },
  dca: { 'Economy Lot': { 7: [175, null] }, 'Parking 1 (Terminal 1)': { 7: [245, null] }, 'Parking 2 (Terminal 2)': { 7: [245, null] } },
  den: { 'Pikes Peak shuttle lot': { 7: [70, null] }, 'West Economy / East Economy': { 7: [140, null] }, 'West Garage / East Garage': { 7: [245, null] }, 'Premium Reserve': { 7: [315, null] } },
  dfw: {
    'Remote North or South, TollTag': { 7: [98, null] },
    'Remote North or South, card': { 7: [112, null] },
    'Express North uncovered, TollTag': { 7: [140, null] },
    'Express North uncovered, card': { 7: [154, null] },
    'Express North covered, TollTag': { 7: [161, null] },
    'Express North covered, card': { 7: [175, null] },
    'Terminal garages, TollTag': { 7: [259, null] },
    'Terminal garages, card': { 7: [280, null] },
    Valet: { 7: [385, null] },
  },
  dtw: { 'Green Lot': { 7: [140, null] }, 'Big Blue Deck': { 7: [161, null] }, 'McNamara Parking Garage': { 7: [224, null] }, 'McNamara Valet': { 7: [357, null] } },
  dub: { 'Holiday Blue': { 7: [140, null] }, 'Express Red': { 7: [175, null] }, 'Short-term car parks (T1 and T2)': { 7: [350, null] } },
  dxb: {
    'Terminal 2 Car Park B, Economy': { 1: [70, null], 7: [370, null] },
    'Terminal 1 Car Park B, Economy': { 7: [535, null] },
    'Terminal 1 Car Park A, Premium': { 7: [725, null] },
    'Terminal 2 Car Park A, Premium': { 7: [725, null] },
    'Terminal 3, all levels': { 7: [725, null] },
  },
  ewr: {
    'P6 Economy Parking': { 7: [245, 210] },
    'P4 Daily Parking': { 7: [420, 280] },
    'Terminal A Short-Term': { 7: [455, 350] },
    'Terminals B and C Short-Term': { 7: [490, 350] },
  },
  fll: { 'Overflow Lot': { 7: [70, null] }, 'Long-Term': { 7: [140, null] }, 'Curbside Valet': { 7: [210, null] }, 'Short-Term': { 7: [252, null] } },
  fra: {
    'Terminal Parking, drive-up': { 1: [43, null], 6: [258, null], 7: [258, null], 8: [271, null] },
    'Business Parking, drive-up': { 7: [294, null], 8: [312, null] },
    'eParking Terminal, drive-up': { 7: [294, null] },
    'Holiday Parking, online example': { 7: [null, 64], 14: [null, 95] },
    'Terminal Parking, online example': { 7: [null, 99], 14: [null, 178] },
    'Weekend Special, Terminal Parking': { 2: [null, 55], 7: [null, null] },
    'Weekend Special, Business Parking': { 2: [null, 66], 7: [null, null] },
  },
  hkg: {
    'Car Park 3 or 4, long-term offer': { 2: [512, null], 3: [470, null], 7: [1494, null] },
    'Car Park 3 or 4, daily rate': { 7: [1792, null] },
  },
  hnd: {
    'Any lot, regular period': { 5: [12400, null], 7: [16400, null] },
    'Any lot, crowded period': { 5: [15000, null], 7: [19800, null] },
  },
  hnl: { 'Terminal 1, Terminal 2 or International garage': { 7: [203, null] } },
  iad: {
    'Economy Parking Lot': { 7: [140, null] },
    'Parking Garages 1 and 2': { 7: [175, null] },
    'Valet, Service Center drop-off': { 7: [273, null] },
    'Terminal Parking': { 7: [280, null] },
    'Valet, curbside drop-off': { 7: [315, null] },
  },
  iah: { 'Terminal garages': { 7: [175, null] }, Valet: { 7: [245, null] } },
  icn: { 'Long-term, including T1 Parking Tower': { 7: [63000, null] }, Reserved: { 7: [63000, null] }, 'Short-term': { 7: [168000, null] } },
  ind: {
    'Economy Parking': { 7: [63, null] },
    'Park & Walk': { 7: [98, null] },
    'Terminal Garage (daily)': { 7: [161, null] },
    Valet: { 7: [224, null] },
  },
  jfk: {
    'Long-Term Lot': { 7: [315, 245] },
    'Federal Circle Station Lot': { 7: [null, 315] },
    'Terminal 8 Red Lot': { 7: [490, 392] },
    'Terminal 5 Yellow Lot': { 7: [525, 413] },
    'Terminal 4 Blue Lot': { 7: [574, 462] },
  },
  jnb: {
    'Pre-booked, 5 or more days ahead': { 7: [504, null] },
    'MSP2 long stay (Level -1)': { 3: [540, null], 4: [288, null], 5: [360, null], 7: [504, null] },
    MSP2: { 7: [1260, null] },
    'Basements or MSP1': { 7: [1540, null] },
    'Parkade 2 South levels 3 and 4': { 7: [1530, null] },
    'Pre-booked area without a booking': { 7: [2340, null] },
  },
  las: {
    Economy: { 7: [98, null] },
    Remote: { 7: [98, null] },
    'Long Term': { 7: [140, null] },
    'Terminal 3 reservation': { 7: [161, null] },
    'Terminal 1 reservation': { 7: [210, null] },
    Valet: { 7: [238, null] },
    'Short Term garages': { 7: [266, null] },
  },
  lax: {
    'Metro park-and-ride': { 7: [21, null] },
    'Van Nuys FlyAway parking': { 7: [42, null] },
    'LAX Budget': { 7: [140, null] },
    'LAX Economy': { 7: [245, null] },
    'Central Terminal Area garages, General': { 7: [420, null] },
    'CTA Premium': { 7: [490, null] },
    'CTA Valet': { 7: [525, null] },
  },
  lga: {
    'Prepaid Economy Parking': { 7: [null, 280] },
    'Terminal A Parking': { 7: [525, 350] },
    'Terminal B Parking': { 7: [560, 385] },
    'Terminal C Parking': { 7: [623, 420] },
  },
  lgw: {
    'Long Stay': { 1: [38, null], 7: [230, null] },
    'Short Stay': { 7: [490, null] },
    'Premium Short Stay': { 7: [612.5, null] },
  },
  lhr: {
    'Park & Ride': { 1: [50, null], 7: [290, null] },
    'Terminal Parking': { 7: [700, null] },
    'T5 Fast Track / overheight': { 7: [805, null] },
  },
  mco: {
    'North, South or West Park Place Economy': { 7: [98, null] },
    'Surface Lot Discovery': { 7: [140, null] },
    'Garages A, B, C and Terminal Top': { 7: [168, null] },
    'Parking Garage C, reserved': { 7: [224, null] },
    Valet: { 7: [245, null] },
  },
  mdw: { 'Economy Parking': { 7: [105, null] }, 'Terminal Garage, Daily': { 7: [301, null] } },
  mia: { 'Economy Park & Ride': { 7: [84.35, null] }, 'Garages (Dolphin, Flamingo, Ibis)': { 7: [175, null] }, Valet: { 7: [273, null] } },
  msp: { 'Quick Ride Ramp': { 7: [133, null] }, 'Value Parking': { 7: [161, null] }, 'Daily Parking (Terminal 1 ramps)': { 7: [210, null] }, 'Valet at Terminal 1': { 7: [385, null] } },
  msy: { 'Economy Garage': { 7: [84, null] }, 'Surface Lot': { 7: [140, null] }, 'Long Term': { 7: [154, null] }, 'Short Term': { 7: [182, null] }, Valet: { 7: [252, null] } },
  muc: {
    'Online booking': { 7: [null, 59.99], 4: [null, null] },
    'Economy: P41, P43, P44, P50, P90': { 1: [34, null], 4: [null, null], 7: [107, null], 14: [160, null] },
    'Terminal: P1, P3, P4, P20': { 7: [250, null], 14: [337, null] },
    'Terminal: P5, P7, P26, P35': { 7: [250, null] },
  },
  nrt: {
    'P-3 or P-5': { 5: [7850, null], 7: [9850, null] },
    'P-1 or P-2 (and cargo area)': { 5: [10500, null], 7: [12500, null] },
  },
  oak: { Economy: { 7: [126, null] }, Daily: { 7: [182, null] }, Hourly: { 7: [252, null] }, Premier: { 7: [280, null] } },
  ord: {
    'Economy Lots G and H': { 7: [112, null] },
    'Economy Lot F (covered)': { 7: [210, null] },
    'Main Garage levels 2–6, Lots B and C': { 7: [301, null] },
    'Terminal 5 Garage and Lot D': { 7: [301, null] },
    'Main Garage, Level 1 (hourly)': { 7: [553, null] },
  },
  pdx: {
    Economy: { 6: [90, null], 7: [90, null], 8: [105, null] },
    'Long-Term garage': { 7: [168, null] },
    'Short-Term garage': { 7: [210, null] },
    Valet: { 7: [315, null] },
  },
  phl: {
    'Economy Lot': { 7: [126, null] },
    'Garage (upper levels)': { 7: [224, null] },
    'Short-Term (ground level)': { 1: [54, null], 7: [null, null] },
  },
  pit: {
    'Shuttle Lot': { 7: [84, 56] },
    'Terminal Lot': { 7: [196, 126] },
    'Terminal Garage': { 7: [266, 196] },
    'PIT Executive': { 7: [null, 245] },
  },
  phx: {
    'West Economy Park & Walk': { 7: [70, null] },
    'East Economy Lot': { 7: [112, null] },
    '24th Street Station': { 7: [112, null] },
    'West Economy Garage': { 7: [133, null] },
    'East Economy Garages A and B': { 7: [133, null] },
    'Terminal 3 Garage': { 7: [231, null] },
    'Terminal 4 Garage': { 7: [231, null] },
    'Premium Parking': { 7: [259, null] },
    'Valet Parking': { 7: [301, null] },
  },
  rdu: {
    'ParkRDU Economy': { 7: [101.5, null] },
    'ParkRDU Express': { 7: [129.5, null] },
    'ParkRDU Central': { 7: [161, null] },
    'ParkRDU Premier': { 7: [241.5, null] },
  },
  san: { 'Terminal 1 Parking Plaza': { 7: [280, null] }, 'Terminal 2 Parking Plaza': { 7: [280, null] }, 'Valet Parking': { 7: [420, null] } },
  sea: { 'General Parking': { 1: [37, null], 7: [222, null], 8: [296, null] }, 'Reserved Parking': { 7: [329, null] } },
  sfo: { 'Long-Term Parking': { 7: [189, null] }, 'International Garage A or G': { 7: [259, null] }, 'Domestic Garage': { 7: [287, null] }, ParkFAST: { 7: [490, null] } },
  sin: { 'Hub & Spoke': { 7: [403.2, null] }, 'T2, T3, T4 car parks, or T1/Jewel general parking': { 7: [436.8, null] } },
  sjc: {
    'Economy Lot 1': { 7: [133, null] },
    'Terminal A Garage (Hourly Lot 2)': { 7: [175, null] },
    'Daily Lot 4': { 7: [217, null] },
    'Hourly and Daily Lot 5': { 7: [217, null] },
    'Terminal B Garage (Hourly Lot 3)': { 7: [287, null] },
  },
  slc: {
    'Long-Term Economy': { 7: [98, null] },
    'Lot E': { 7: [175, null] },
    'Hourly Garage, levels 2 to 5': { 7: [315, null] },
    'Daily Garage, levels 2 and 3': { 7: [315, null] },
    'Premium Reserved, Garage level 2': { 7: [455, null] },
  },
  stl: { 'Lot D': { 7: [77, null] }, 'Lot C uncovered': { 7: [84, null] }, 'Lot C covered': { 7: [105, null] }, 'Terminal 1 Garage': { 7: [217, null] }, 'Terminal 2 Garage': { 7: [231, null] } },
  tpa: { 'Economy Parking': { 7: [154, null] }, 'Long Term Garage': { 7: [182, null] }, 'Short Term Garage': { 7: [224, null] } },
  tpe: { 'Small vehicles': { 7: [3430, null] }, 'Large vehicles': { 7: [6860, null] } },
  zrh: {
    'Online booking': { 7: [null, 94] },
    P6: { 1: [56, null], 3: [null, null], 4: [138, null], 7: [195, null], 14: [328, null] },
    'P1 / P2 / P3 / P4': { 1: [56, null], 2: [99, null], 4: [160, null], 7: [247, null], 14: [450, null] },
  },
};

function same(actual, expected) {
  if (expected == null) return actual == null;
  return moneyCents(actual) === moneyCents(expected);
}

function checkRates(airports, label) {
  const errors = [];
  for (const [id, rates] of Object.entries(airports)) {
    const spec = CHECKS[id];
    if (!spec) {
      errors.push(`${label} ${id}: missing checks`);
      continue;
    }
    for (const opt of rates.options) {
      const rows = spec[opt.name];
      if (!rows) {
        errors.push(`${label} ${id} / ${opt.name}: no expected totals`);
        continue;
      }
      if (!rows[7]) errors.push(`${label} ${id} / ${opt.name}: no 7-day check`);
      for (const [days, pair] of Object.entries(rows)) {
        const q = quoteOption(opt, Number(days), 'USD');
        if (!same(q.driveUp, pair[0]) || !same(q.fromPrice, pair[1])) {
          errors.push(`${label} ${id} / ${opt.name} / ${days}d: got drive ${q.driveUp} from ${q.fromPrice}, expected ${pair[0]} / ${pair[1]} (${q.driveUpFormula || q.reason})`);
        }
        if (q.driveUp == null && q.fromPrice == null && !q.reason) errors.push(`${label} ${id} / ${opt.name}: blank result`);
      }
    }
    for (const name of Object.keys(spec)) {
      if (!rates.options.some((o) => o.name === name)) errors.push(`${label} ${id}: check for unknown option ${name}`);
    }
  }
  for (const id of Object.keys(CHECKS)) {
    if (!airports[id]) errors.push(`${label}: checks for missing airport ${id}`);
  }
  return errors;
}

const files = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -1).slice(0, -2));
const rated = new Set(Object.keys(data.airports));
const skip = new Set(data.skip);
for (const id of files) {
  if (!rated.has(id) && !skip.has(id)) throw new Error(`No rates and not skipped: ${id}`);
  if (rated.has(id) && skip.has(id)) throw new Error(`${id} is both rated and skipped`);
}
for (const id of rated) {
  const text = readFileSync(join(dir, `${id}.md`), 'utf8');
  if (!text.includes(data.airports[id].sourceUrl)) throw new Error(`${id} source URL is not on the page: ${data.airports[id].sourceUrl}`);
}

let errors = checkRates(data.airports, 'json');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const stay7 = countStay({ mode: 'dates', start: '2026-12-01', end: '2026-12-08' });
const staySame = countStay({ mode: 'days', days: 0 });
const stayHours = countStay({ mode: 'dates', start: '2026-12-01', end: '2026-12-03', startTime: '06:00', endTime: '06:01' });
if (!stay7.ok || stay7.days !== 7) throw new Error('date count');
if (staySame.ok) throw new Error('zero days should fail');
if (!stayHours.ok || stayHours.days !== 3) throw new Error(`hour count ${stayHours.ok ? stayHours.days : stayHours.error}`);

const flight = new Date(2026, 11, 3, 18, 0, 0);
const plan = planLeave({ flight, international: false, bags: true, parking: 'economy', driveMin: 40 });
if (plan.totalMinutes !== 225) throw new Error(`leave minutes ${plan.totalMinutes}`);
if (plan.leave.getHours() !== 14 || plan.leave.getMinutes() !== 15) throw new Error(`leave clock ${plan.leave.toString()}`);

function readRatesFromMarkdown() {
  const out = {};
  for (const id of rated) {
    const text = readFileSync(join(dir, `${id}.md`), 'utf8');
    const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)?.[1];
    if (!fm) throw new Error(`${id}: no frontmatter`);
    const parsed = parse(fm);
    if (!parsed.parkingRates) throw new Error(`${id}: parkingRates missing`);
    if (!text.includes(parsed.parkingRates.sourceUrl)) throw new Error(`${id}: source URL missing from the page`);
    out[id] = parsed.parkingRates;
  }
  const stn = readFileSync(join(dir, 'stn.md'), 'utf8');
  if (/\nparkingRates:/.test(stn)) throw new Error('stn should not have structured rates');
  return out;
}

if (!process.argv.includes('--write')) {
  errors = checkRates(readRatesFromMarkdown(), 'markdown');
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`Checked ${rated.size} airports against the published page totals.`);
  process.exit(0);
}

for (const [id, rates] of Object.entries(data.airports)) {
  const path = join(dir, `${id}.md`);
  const text = readFileSync(path, 'utf8');
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) throw new Error(`${id}: no frontmatter`);
  let fm = match[1];
  const idx = fm.indexOf('\nparkingRates:');
  if (idx !== -1) fm = fm.slice(0, idx).trimEnd();
  const yaml = stringify({ parkingRates: rates }, { lineWidth: 100 }).trimEnd();
  const rest = text.slice(match[0].length);
  writeFileSync(path, `---\n${fm}\n\n${yaml}\n---\n${rest}`);
}

errors = checkRates(readRatesFromMarkdown(), 'markdown');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const stn = readFileSync(join(dir, 'stn.md'), 'utf8');
if (stn.includes('parkingRates:')) throw new Error('stn should not have structured rates');
console.log(`Wrote parkingRates for ${rated.size} airports. Skipped: ${[...skip].join(', ')}.`);
