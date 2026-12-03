import { formatLeaveTime, PARKING_BUFFERS, planLeave, type ParkingBufferId } from '../lib/leave-time';

type Airport = { id: string; iata: string; airportName: string; parkingHref: string };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function mountLeaveCalculators() {
  document.querySelectorAll<HTMLElement>('[data-leave-calc]').forEach((root) => {
    const configNode = document.getElementById(root.dataset.config ?? '');
    const form = root.querySelector<HTMLFormElement>('form');
    const results = root.querySelector<HTMLElement>('[data-results]');
    const live = root.querySelector<HTMLElement>('[data-live]');
    const error = root.querySelector<HTMLElement>('[data-error]');
    if (!configNode?.textContent || !form || !results || !error || !live) return;
    const airports = (JSON.parse(configNode.textContent) as { airports: Airport[] }).airports;
    const byId = new Map(airports.map((a) => [a.id, a]));

    let submitted = false;
    const paint = () => {
      error.textContent = '';
      const data = new FormData(form);
      const flightRaw = String(data.get('flight') ?? '');
      const driveRaw = String(data.get('drive') ?? '').trim();
      const parking = String(data.get('parking') ?? '') as ParkingBufferId;
      const flight = new Date(flightRaw);
      const drive = Number(driveRaw);
      const complete = Boolean(flightRaw) && !Number.isNaN(flight.getTime()) && Boolean(PARKING_BUFFERS[parking]) && driveRaw !== '';
      if (!complete && !submitted) {
        live.textContent = '';
        results.replaceChildren();
        return;
      }
      if (!flightRaw || Number.isNaN(flight.getTime())) {
        error.textContent = 'Enter the flight departure time from your ticket.';
        live.textContent = '';
        results.replaceChildren();
        return;
      }
      if (!PARKING_BUFFERS[parking]) {
        error.textContent = 'Choose a parking type.';
        live.textContent = '';
        results.replaceChildren();
        return;
      }
      if (driveRaw === '' || !Number.isInteger(drive) || drive < 0 || drive > 720) {
        error.textContent = 'Enter the drive in whole minutes, from 0 to 720.';
        live.textContent = '';
        results.replaceChildren();
        return;
      }
      const plan = planLeave({
        flight,
        international: data.get('haul') === 'international',
        bags: data.get('bags') === 'yes',
        parking,
        driveMin: drive,
      });
      const airport = byId.get(String(data.get('airport') ?? ''));
      live.textContent = `Leave home ${formatLeaveTime(plan.leave)}. ${plan.formula} This is a guide, not a guarantee.`;
      const wrap = document.createDocumentFragment();
      wrap.append(el('p', 'pc-kicker', 'Suggested leave-home time'));
      wrap.append(el('p', 'wl-time', formatLeaveTime(plan.leave)));
      wrap.append(el('p', 'pc-formula', plan.formula));
      wrap.append(el('p', 'pc-note', `${plan.totalMinutes} minutes before departure. This is a guide, not a guarantee.`));
      const list = el('ol', 'wl-steps');
      for (const step of plan.steps) {
        const item = el('li');
        const strong = el('strong', undefined, step.label);
        item.append(strong);
        if (step.minutes) item.append(document.createTextNode(` · ${step.minutes} min`));
        item.append(el('span', undefined, formatLeaveTime(step.at)));
        item.append(el('span', 'pc-note', step.detail));
        list.append(item);
      }
      wrap.append(list);
      const park = el('p');
      if (airport) {
        park.append(document.createTextNode('Parking at this airport: '));
        const a = el('a', undefined, `${airport.airportName} (${airport.iata})`);
        a.href = airport.parkingHref;
        park.append(a, document.createTextNode('.'));
      } else {
        park.textContent = 'Choose an airport to open its parking guide.';
      }
      wrap.append(park);
      results.replaceChildren(wrap);
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      submitted = true;
      paint();
    });
    form.addEventListener('input', paint);
    form.addEventListener('change', paint);

    const params = new URLSearchParams(location.search);
    const select = form.querySelector<HTMLSelectElement>('[name="airport"]');
    const requested = params.get('airport');
    if (select && requested && byId.has(requested)) select.value = requested;
  });
}
