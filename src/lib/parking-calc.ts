/** Price a stay from rates copied off an airport page. No estimated tariffs. */

export type RateBand = { through?: number; each: number };

export type RateStay = { days: number; total: number; from?: boolean };

export type ParkingOption = {
  name: string;
  note?: string;
  /** Flat charge for each day (or each 24-hour period) on the page. */
  perDay?: number;
  /** Marginal charge for each day. `through` is the last day number in the band; omit it on the final band. */
  bands?: RateBand[];
  /** Printed totals for specific lengths. A matching length wins over perDay and package. */
  stays?: RateStay[];
  /** Printed total that replaces perDay × 7. */
  weekTotal?: number;
  /** From this day number on, charge `each` instead of perDay. Day 7 of the head uses weekTotal when set. */
  afterDay?: { day: number; each: number };
  /** Printed package: `base` is the total at `minDays`, then `each` per extra day. */
  package?: { minDays: number; base: number; each: number };
  /** This 1-based day number is published as free. Other days use perDay. */
  freeDay?: number;
  /** Published pre-book "from" rate per day. A minimum, not a quote. */
  prebookFromPerDay?: number;
  /** Added once, not per day (a published per-transaction fee). */
  once?: number;
};

export type ParkingRates = {
  sourceUrl: string;
  sourceLabel: string;
  note?: string;
  options: ParkingOption[];
};

export function staySummary(days: number, rows: { name: string; q: Quote }[], format: (n: number) => string): string {
  const drive = rows.find((row) => row.q.driveUp != null);
  const from = rows.filter((row) => row.q.fromPrice != null).sort((a, b) => (a.q.fromPrice ?? 0) - (b.q.fromPrice ?? 0))[0];
  const parts = [`${days} ${days === 1 ? 'day' : 'days'}.`];
  if (drive?.q.driveUp != null) parts.push(`Lowest published drive-up total: ${drive.name}, ${format(drive.q.driveUp)}.`);
  else parts.push('No firm drive-up total is published for this length.');
  if (from?.q.fromPrice != null && (drive?.q.driveUp == null || from.q.fromPrice < drive.q.driveUp)) {
    parts.push(`Lowest pre-book from-rate: ${from.name}, from ${format(from.q.fromPrice)} (a minimum, not a quote).`);
  }
  return parts.join(' ');
}

export function sortQuotes<T extends { q: Quote }>(rows: T[]): T[] {
  const rank = (q: Quote) => (q.driveUp != null ? 0 : q.fromPrice != null ? 1 : 2);
  return [...rows].sort((a, b) => {
    const byRank = rank(a.q) - rank(b.q);
    if (byRank) return byRank;
    return (a.q.driveUp ?? a.q.fromPrice ?? Number.POSITIVE_INFINITY) - (b.q.driveUp ?? b.q.fromPrice ?? Number.POSITIVE_INFINITY);
  });
}

export type Quote = {
  driveUp: number | null;
  fromPrice: number | null;
  driveUpFormula: string | null;
  fromFormula: string | null;
  reason: string | null;
};

const PREFIX: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  THB: '฿',
  ZAR: 'R',
  HKD: 'HK$',
  JPY: '¥',
  KRW: '₩',
  SGD: 'S$',
  TWD: 'NT$',
  CHF: 'CHF ',
};

export function moneyCents(amount: number): number {
  return Math.round(amount * 100);
}

export function formatMoney(amount: number, currency: string): string {
  const zero = currency === 'JPY' || currency === 'KRW';
  const fraction = zero ? 0 : moneyCents(amount) % 100 === 0 ? 0 : 2;
  const num = amount.toLocaleString('en-US', { minimumFractionDigits: fraction, maximumFractionDigits: fraction });
  if (currency === 'DKK' || currency === 'AED') return `${num} ${currency}`;
  return `${PREFIX[currency] ?? `${currency} `}${num}`;
}

function fromCents(cents: number): number {
  return cents / 100;
}

function compress(amounts: number[], format: (n: number) => string): string {
  const runs: { n: number; each: number }[] = [];
  for (const each of amounts) {
    const last = runs[runs.length - 1];
    if (last && last.each === each) last.n += 1;
    else runs.push({ n: 1, each });
  }
  return runs.map((r) => (r.n === 1 ? format(r.each) : `${r.n} × ${format(r.each)}`)).join(' + ');
}

function withOnce(formula: string, once: number, format: (n: number) => string): string {
  return once ? `${formula} + ${format(once)} fee` : formula;
}

function unpublishedReason(opt: ParkingOption, days: number): string {
  const parts: string[] = [];
  if (opt.stays?.length) {
    const firm = [...new Set(opt.stays.filter((s) => !s.from).map((s) => s.days))].sort((a, b) => a - b);
    const from = [...new Set(opt.stays.filter((s) => s.from).map((s) => s.days))].sort((a, b) => a - b);
    if (firm.length) parts.push(`printed totals for ${firm.join(', ')} days`);
    if (from.length) parts.push(`"from" prices for ${from.join(', ')} days`);
  }
  if (opt.package) parts.push(`a package from day ${opt.package.minDays}`);
  if (!parts.length) return 'No published total for this length of stay.';
  return `No published total for ${days} ${days === 1 ? 'day' : 'days'}. The page gives ${parts.join(' and ')}. This tool does not fill the gap.`;
}

export function quoteOption(opt: ParkingOption, days: number, currency: string): Quote {
  const format = (n: number) => formatMoney(n, currency);
  const once = opt.once ?? 0;
  let driveUp: number | null = null;
  let driveUpFormula: string | null = null;
  let fromPrice: number | null = null;
  let fromFormula: string | null = null;
  let reason: string | null = null;

  const exact = opt.stays?.find((s) => s.days === days && !s.from);
  const fromStay = opt.stays?.find((s) => s.days === days && s.from);

  if (opt.bands?.length) {
    const amounts: number[] = [];
    let day = 1;
    for (let i = 0; i < opt.bands.length && day <= days; i++) {
      const band = opt.bands[i];
      const end = band.through ?? days;
      if (i < opt.bands.length - 1 && band.through == null) {
        reason = 'This rate band is missing an end day.';
        break;
      }
      while (day <= days && day <= end) {
        amounts.push(band.each);
        day += 1;
      }
    }
    if (!reason && amounts.length === days) {
      const cents = amounts.reduce((sum, n) => sum + moneyCents(n), 0) + moneyCents(once);
      driveUp = fromCents(cents);
      driveUpFormula = withOnce(compress(amounts, format), once, format);
    } else if (!reason) {
      reason = 'The published day bands do not cover a stay of this length.';
    }
  } else if (exact) {
    driveUp = fromCents(moneyCents(exact.total) + moneyCents(once));
    driveUpFormula = withOnce(`published total for ${days} ${days === 1 ? 'day' : 'days'}`, once, format);
  } else if (opt.package && days >= opt.package.minDays) {
    const extra = days - opt.package.minDays;
    driveUp = fromCents(moneyCents(opt.package.base) + extra * moneyCents(opt.package.each) + moneyCents(once));
    const head = `published ${opt.package.minDays}-day total of ${format(opt.package.base)}`;
    driveUpFormula = withOnce(extra ? `${head} + ${extra} × ${format(opt.package.each)}` : head, once, format);
  } else if (opt.perDay != null) {
    const per = opt.perDay;
    if (opt.afterDay && days >= opt.afterDay.day) {
      const headDays = opt.afterDay.day - 1;
      const headCents = headDays === 7 && opt.weekTotal != null ? moneyCents(opt.weekTotal) : headDays * moneyCents(per);
      const extra = days - headDays;
      driveUp = fromCents(headCents + extra * moneyCents(opt.afterDay.each) + moneyCents(once));
      const head =
        headDays === 7 && opt.weekTotal != null
          ? `published 7-day total of ${format(opt.weekTotal)}`
          : `${headDays} × ${format(per)}`;
      driveUpFormula = withOnce(`${head} + ${extra} × ${format(opt.afterDay.each)}`, once, format);
    } else if (days === 7 && opt.weekTotal != null) {
      driveUp = fromCents(moneyCents(opt.weekTotal) + moneyCents(once));
      driveUpFormula = withOnce(`published weekly total of ${format(opt.weekTotal)}`, once, format);
    } else if (opt.freeDay && days >= opt.freeDay) {
      const charged = days - 1;
      driveUp = fromCents(charged * moneyCents(per) + moneyCents(once));
      driveUpFormula = withOnce(`${charged} × ${format(per)} (day ${opt.freeDay} published as free)`, once, format);
    } else {
      driveUp = fromCents(days * moneyCents(per) + moneyCents(once));
      driveUpFormula = withOnce(`${days} × ${format(per)}`, once, format);
    }
  } else if (!fromStay) {
    reason = unpublishedReason(opt, days);
  }

  if (fromStay) {
    fromPrice = fromCents(moneyCents(fromStay.total));
    fromFormula = `published "from" price for ${days} ${days === 1 ? 'day' : 'days'} (not a quote for your dates)`;
  } else if (opt.prebookFromPerDay != null) {
    fromPrice = fromCents(days * moneyCents(opt.prebookFromPerDay));
    fromFormula = `${days} × ${format(opt.prebookFromPerDay)} pre-book "from" rate (a minimum, not a quote)`;
  }

  if (driveUp == null && fromPrice == null && !reason) reason = unpublishedReason(opt, days);

  return { driveUp, fromPrice, driveUpFormula, fromFormula, reason };
}

export type StayCount =
  | { ok: true; days: number; formula: string }
  | { ok: false; error: string };

/** Whole days from a number, or from dates. Times, when both are set, use ceil(hours / 24). */
export function countStay(input: {
  mode: 'days' | 'dates';
  days?: number;
  start?: string;
  end?: string;
  startTime?: string;
  endTime?: string;
}): StayCount {
  if (input.mode === 'days') {
    const days = input.days;
    if (days == null || !Number.isInteger(days) || days < 1 || days > 90) {
      return { ok: false, error: 'Enter a whole number of days from 1 to 90.' };
    }
    return { ok: true, days, formula: `${days} ${days === 1 ? 'day' : 'days'}, as entered. Each day uses the published daily or 24-hour figure.` };
  }
  if (!input.start || !input.end) return { ok: false, error: 'Enter both the departure date and the return date.' };
  const startParts = input.start.split('-').map(Number);
  const endParts = input.end.split('-').map(Number);
  if (startParts.length !== 3 || endParts.length !== 3 || startParts.some(Number.isNaN) || endParts.some(Number.isNaN)) {
    return { ok: false, error: 'Enter valid dates.' };
  }
  const bothTimes = Boolean(input.startTime && input.endTime);
  if (bothTimes) {
    const start = new Date(`${input.start}T${input.startTime}`);
    const end = new Date(`${input.end}T${input.endTime}`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return { ok: false, error: 'Enter valid dates and times.' };
    const hours = (end.getTime() - start.getTime()) / 36e5;
    if (hours <= 0) return { ok: false, error: 'The return must be after you leave the car.' };
    const days = Math.ceil(hours / 24);
    if (days > 90) return { ok: false, error: 'This tool prices stays up to 90 days.' };
    const shown = Math.round(hours * 10) / 10;
    return {
      ok: true,
      days,
      formula: `${shown} hours between the times you entered. Days = ceil(hours ÷ 24) = ${days}. Each started day uses the published daily or 24-hour figure.`,
    };
  }
  const startUtc = Date.UTC(startParts[0], startParts[1] - 1, startParts[2]);
  const endUtc = Date.UTC(endParts[0], endParts[1] - 1, endParts[2]);
  const diff = Math.round((endUtc - startUtc) / 86400000);
  if (diff < 0) return { ok: false, error: 'The return date must be on or after the departure date.' };
  const days = Math.max(1, diff);
  if (days > 90) return { ok: false, error: 'This tool prices stays up to 90 days.' };
  const formula =
    diff === 0
      ? 'Same calendar day, counted as 1 day at the published daily rate. Add times if you want each started 24-hour period instead.'
      : `Return date − departure date = ${days}. Add both times if the stay is not a whole number of days.`;
  return { ok: true, days, formula };
}
