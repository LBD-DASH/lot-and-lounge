import dealsFile from '../data/deals.json';

/** First published date of the holiday hub (YYYY-MM-DD). */
export const HOLIDAY_GUIDE_PUBLISHED = '2026-12-03';

export type PublishedParking = { label: string; price: string };

export type Deal = {
  airport: string;
  title: string;
  description: string;
  url: string;
  source: string;
  checked: string;
};

/**
 * Cheapest official option already stored on an airport page.
 * Returns null when that structured pair is missing or blank. Never invents a figure.
 */
export function publishedParking(
  cheapest: { label?: string | null; price?: string | null } | null | undefined,
): PublishedParking | null {
  if (!cheapest) return null;
  const label = typeof cheapest.label === 'string' ? cheapest.label.trim() : '';
  const price = typeof cheapest.price === 'string' ? cheapest.price.trim() : '';
  if (!label || !price) return null;
  return { label, price };
}

/** Later of the hub's publish date and the newest airport page. */
export function holidayLastMod(dates: Date[]): string {
  let latest = HOLIDAY_GUIDE_PUBLISHED;
  for (const d of dates) {
    const iso = d.toISOString().slice(0, 10);
    if (iso > latest) latest = iso;
  }
  return latest;
}

export function formatIsoDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const DEAL_KEYS = ['airport', 'title', 'description', 'url', 'source', 'checked'] as const;

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parseDeal(item: unknown, index: number): Deal {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new Error(`src/data/deals.json: deal ${index + 1} must be an object`);
  }
  const o = item as Record<string, unknown>;
  const deal = {} as Deal;
  for (const key of DEAL_KEYS) {
    const value = o[key];
    if (typeof value !== 'string' || !value.trim()) {
      throw new Error(`src/data/deals.json: deal ${index + 1} needs a non-empty "${key}"`);
    }
    deal[key] = value.trim();
  }
  let url: URL;
  try {
    url = new URL(deal.url);
  } catch {
    throw new Error(`src/data/deals.json: deal ${index + 1} url is not a valid URL`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`src/data/deals.json: deal ${index + 1} url must be http or https`);
  }
  if (!isIsoDate(deal.checked)) {
    throw new Error(`src/data/deals.json: deal ${index + 1} checked must be a real date as YYYY-MM-DD`);
  }
  return deal;
}

/** Accepts a bare array, or an object whose deals array is the list. Keys starting with _ are notes. */
export function readDeals(raw: unknown): Deal[] {
  if (Array.isArray(raw)) return raw.map(parseDeal);
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const unexpected = Object.keys(obj).filter((k) => k !== 'deals' && k !== 'readme' && !k.startsWith('_'));
    if (unexpected.length) {
      throw new Error(`src/data/deals.json: unexpected keys: ${unexpected.join(', ')}`);
    }
    if (!Array.isArray(obj.deals)) {
      throw new Error('src/data/deals.json needs a "deals" array, or the file should be an array');
    }
    return obj.deals.map(parseDeal);
  }
  throw new Error('src/data/deals.json must be a deals array, or an object with a deals array');
}

export function loadDeals(): Deal[] {
  return readDeals(dealsFile);
}
