import { countStay, formatMoney, quoteOption, sortQuotes, staySummary, type ParkingRates, type Quote } from '../lib/parking-calc';

type Airport = {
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

type Config = { airports: Airport[]; mode: 'page' | 'widget' };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function mount(root: HTMLElement) {
  const configId = root.dataset.config;
  const configNode = configId ? document.getElementById(configId) : null;
  if (!configNode?.textContent) return;
  const config = JSON.parse(configNode.textContent) as Config;
  const form = root.querySelector<HTMLFormElement>('form');
  const results = root.querySelector<HTMLElement>('[data-results]');
  const live = root.querySelector<HTMLElement>('[data-live]');
  const error = root.querySelector<HTMLElement>('[data-error]');
  const sourceDetail = root.querySelector<HTMLElement>('[data-source-detail]');
  if (!form || !results || !error || !live) return;

  const airportOf = (id: string) => config.airports.find((a) => a.id === id) ?? null;

  const read = () => {
    const data = new FormData(form);
    const airportId = String(data.get('airport') ?? config.airports[0]?.id ?? '');
    const mode = String(data.get('stay') ?? 'days');
    const daysRaw = String(data.get('days') ?? '').trim();
    const fareRaw = String(data.get('fare') ?? '').trim();
    return {
      airportId,
      stay: countStay({
        mode: mode === 'dates' ? 'dates' : 'days',
        days: daysRaw === '' ? undefined : Number(daysRaw),
        start: String(data.get('start') ?? ''),
        end: String(data.get('end') ?? ''),
        startTime: String(data.get('startTime') ?? ''),
        endTime: String(data.get('endTime') ?? ''),
      }),
      fareRaw,
    };
  };

  const paintSource = (airport: Airport | null) => {
    if (!sourceDetail) return;
    sourceDetail.replaceChildren();
    if (!airport) {
      sourceDetail.textContent = ' Choose an airport to use the rates copied from its page.';
      return;
    }
    sourceDetail.append(document.createTextNode(` Checked ${airport.checked}. `));
    if (airport.rates) {
      const link = el('a', undefined, airport.rates.sourceLabel);
      link.href = airport.rates.sourceUrl;
      link.rel = 'noopener';
      link.target = '_blank';
      sourceDetail.append(link, document.createTextNode('. '));
    }
    const guide = el('a', undefined, `${airport.iata} parking guide`);
    guide.href = airport.parkingHref;
    sourceDetail.append(guide, document.createTextNode('.'));
  };

  const paint = () => {
    const { airportId, stay, fareRaw } = read();
    const airport = airportOf(airportId);
    error.textContent = '';
    form.querySelectorAll<HTMLInputElement>('[aria-invalid="true"]').forEach((node) => node.removeAttribute('aria-invalid'));
    paintSource(airport);

    if (!stay.ok) {
      error.textContent = stay.error;
      const daysInput = form.querySelector<HTMLInputElement>('[name="days"]');
      const endInput = form.querySelector<HTMLInputElement>('[name="end"]');
      (daysInput ?? endInput)?.setAttribute('aria-invalid', 'true');
      live.textContent = '';
      results.replaceChildren();
      return;
    }

    let fare: number | null = null;
    if (fareRaw !== '') {
      const n = Number(fareRaw);
      if (!Number.isFinite(n) || n < 0) {
        error.textContent = 'Enter a one-way fare of zero or more, or leave it blank. This tool does not supply a rideshare price.';
        form.querySelector<HTMLInputElement>('[name="fare"]')?.setAttribute('aria-invalid', 'true');
        live.textContent = '';
        results.replaceChildren();
        return;
      }
      fare = n;
    }

    if (!airport) {
      live.textContent = 'Choose an airport.';
      results.replaceChildren();
      return;
    }
    if (!airport.rates) {
      live.textContent = `${airport.iata} does not have a daily rate on this site that can be copied without guessing.`;
      const p = el('p', 'pc-empty');
      p.append(document.createTextNode('Use the '));
      const a = el('a', undefined, 'parking section');
      a.href = airport.parkingHref;
      p.append(a, document.createTextNode(' and check the airport before you go.'));
      results.replaceChildren(p);
      return;
    }

    const money = (n: number) => formatMoney(n, airport.currency);
    const rows = sortQuotes(airport.rates.options.map((opt) => ({ opt, q: quoteOption(opt, stay.days, airport.currency) })));
    const lowest = rows.find((row) => row.q.driveUp != null);

    live.textContent = staySummary(stay.days, rows.map((row) => ({ name: row.opt.name, q: row.q })), money);

    const wrap = document.createDocumentFragment();
    const how = el('p', 'pc-formula', stay.formula);
    wrap.append(how);

    if (airport.rates.note) wrap.append(el('p', 'pc-note', airport.rates.note));

    const list = el('ol', 'pc-results');
    for (const row of rows) list.append(card(row.opt.name, row.opt.note, row.q, money, lowest?.opt.name === row.opt.name));
    wrap.append(list);

    if (fare != null) {
      const round = fare * 2;
      const box = el('div', 'pc-ride');
      const title = el('p', 'pc-ride-title', `Rideshare round trip: ${money(round)}`);
      const detail = el('p', undefined, `2 × ${money(fare)}, the one-way fare you entered. Tolls, tips and surge are only included if you typed them into that fare.`);
      box.append(title, detail);
      if (lowest?.q.driveUp != null) {
        const diff = lowest.q.driveUp - round;
        const cmp = el('p');
        const gap = money(Math.abs(diff));
        cmp.textContent =
          diff === 0
            ? `${lowest.opt.name} matches that round trip.`
            : `${lowest.opt.name} is ${gap} ${diff > 0 ? 'more' : 'less'} than that round trip.`;
        box.append(cmp);
        live.textContent += ` ${cmp.textContent}`;
      } else {
        live.textContent += ` Round trip at your fare: ${money(round)}.`;
      }
      wrap.append(box);
    }

    results.replaceChildren(wrap);
  };

  const toggleDates = () => {
    const dates = form.querySelector<HTMLElement>('[data-dates]');
    const days = form.querySelector<HTMLElement>('[data-days]');
    const useDates = form.querySelector<HTMLInputElement>('[name="stay"][value="dates"]')?.checked;
    if (dates) dates.hidden = !useDates;
    if (days) days.hidden = Boolean(useDates);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    paint();
  });
  form.addEventListener('input', () => {
    toggleDates();
    paint();
  });
  form.addEventListener('change', () => {
    toggleDates();
    paint();
  });

  const params = new URLSearchParams(location.search);
  const airportSelect = form.querySelector<HTMLSelectElement>('[name="airport"]');
  if (airportSelect && params.get('airport') && airportOf(params.get('airport')!)) airportSelect.value = params.get('airport')!;
  const daysInput = form.querySelector<HTMLInputElement>('[name="days"]');
  if (daysInput && params.get('days') && /^\d+$/.test(params.get('days')!)) daysInput.value = params.get('days')!;
  toggleDates();
  const queryDiffers = Boolean(params.get('airport') || params.get('days'));
  if (config.mode === 'page' || queryDiffers) paint();
}

function card(name: string, note: string | undefined, q: Quote, money: (n: number) => string, lowest: boolean) {
  const item = el('li', lowest ? 'pc-card is-low' : 'pc-card');
  const title = el('h3', 'pc-name', name);
  if (lowest) {
    title.append(document.createTextNode(' '));
    title.append(el('span', 'pc-badge', 'Lowest drive-up total'));
  }
  item.append(title);
  if (q.driveUp != null && q.driveUpFormula) {
    item.append(el('p', 'pc-price', money(q.driveUp)));
    item.append(el('p', 'pc-kind', 'Drive-up or published total'));
    item.append(el('p', 'pc-formula', q.driveUpFormula));
  }
  if (q.fromPrice != null && q.fromFormula) {
    const fromText = q.driveUp == null ? `From ${money(q.fromPrice!)}` : `Pre-book from ${money(q.fromPrice!)}`;
    item.append(el('p', q.driveUp == null ? 'pc-price' : 'pc-from', fromText));
    item.append(el('p', 'pc-formula', q.fromFormula));
  }
  if (q.driveUp == null && q.fromPrice == null && q.reason) item.append(el('p', 'pc-reason', q.reason));
  if (note) item.append(el('p', 'pc-note', note));
  return item;
}

export function mountParkingCalculators() {
  document.querySelectorAll<HTMLElement>('[data-parking-calc]').forEach(mount);
}
