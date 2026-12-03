import partners from '../data/partners.json';

export type Partner = {
  key: string;
  name: string;
  /** URL to link to: the tracked affiliate link if one is set, else the plain official URL. */
  url: string;
  kind: string;
  blurb: string;
  /** True only when `affiliateUrl` has been filled in in partners.json. */
  affiliate: boolean;
  /** False when the tracked URL needs an airport code and none was passed. Do not render `url` in that case. */
  linkable: boolean;
  /** Optional store/demo links (app partners only). */
  playUrl?: string;
  demoUrl?: string;
};

/** Every partner link on the site carries these rel values, affiliate or not. */
export const PARTNER_REL = 'sponsored nofollow noopener';

const IATA_TOKEN = '{iata}';

export function getPartner(key: string, iata?: string): Partner {
  const p = (partners as Record<string, any>)[key];
  if (!p || key.startsWith('_')) throw new Error(`Unknown partner key "${key}". Add it to src/data/partners.json first.`);
  const affiliateUrl = typeof p.affiliateUrl === 'string' ? p.affiliateUrl.trim() : '';
  const plain = typeof p.url === 'string' ? p.url.trim() : '';
  const code = typeof iata === 'string' ? iata.trim().toLowerCase() : '';
  const templated = affiliateUrl.includes(IATA_TOKEN);
  const codeOk = /^[a-z]{3}$/.test(code);
  let url = plain;
  let linkable = true;
  if (templated && codeOk) url = affiliateUrl.replaceAll(IATA_TOKEN, code);
  else if (templated) linkable = false;
  else if (affiliateUrl) url = affiliateUrl;
  return {
    key,
    name: p.name,
    kind: p.kind,
    blurb: p.blurb,
    url,
    affiliate: affiliateUrl !== '',
    linkable,
    ...(p.playUrl ? { playUrl: p.playUrl } : {}),
    ...(p.demoUrl ? { demoUrl: p.demoUrl } : {}),
  };
}

export function allPartners(): Partner[] {
  return Object.keys(partners).filter((k) => !k.startsWith('_')).map((key) => getPartner(key));
}

const GENERIC_EVENT_HOSTS = new Set([
  'play.google.com',
  'apps.apple.com',
  'itunes.apple.com',
]);

function hostnameOf(value: string): string | null {
  try {
    const host = new URL(value.replaceAll('{iata}', 'iata')).hostname.replace(/^www\./, '').toLowerCase();
    return host || null;
  } catch {
    return null;
  }
}

/** Registrable hostnames from partners.json, excluding generic app stores. Used by the outbound click listener. */
export function partnerHostnames(): string[] {
  const hosts = new Set<string>();
  for (const [key, raw] of Object.entries(partners as Record<string, any>)) {
    if (key.startsWith('_') || !raw || typeof raw !== 'object') continue;
    for (const field of ['url', 'affiliateUrl', 'playUrl', 'demoUrl']) {
      const value = typeof raw[field] === 'string' ? raw[field].trim() : '';
      if (!value) continue;
      const host = hostnameOf(value);
      if (host && !GENERIC_EVENT_HOSTS.has(host)) hosts.add(host);
    }
  }
  return [...hosts].sort();
}

/** Attributes for Umami CSS-style event tracking on partner links. */
export function umamiEventAttrs(partnerKey: string, extra: Record<string, string> = {}): Record<string, string> {
  const attrs: Record<string, string> = {
    'data-umami-event': 'affiliate-click',
    'data-umami-event-partner': partnerKey.slice(0, 50),
  };
  for (const [name, value] of Object.entries(extra)) {
    const cleaned = value.trim().slice(0, 50);
    if (cleaned) attrs[`data-umami-event-${name}`] = cleaned;
  }
  return attrs;
}
