import type { Locale } from '../data/meta';

export const BASE = import.meta.env.BASE_URL; // '/PC-on-iPhone-Website/'

/** Absolute site URL for an internal page key (index, features, …). */
export function pageHref(locale: Locale, key: string): string {
  const prefix = locale === 'en' ? 'en-GB/' : '';
  return `${BASE}${prefix}${key}.html`;
}

/** Resolve legacy relative links stored in the content JSON (./faq.html, ../features.html). */
export function resolveHref(href: string | undefined, locale: Locale): string {
  if (!href) return '#';
  if (/^(https?:|mailto:|tel:|ed2k:|#)/i.test(href)) return href;
  const file = href.replace(/^(\.\.\/|\.\/)/, '');
  const prefix = locale === 'en' ? 'en-GB/' : '';
  return `${BASE}${prefix}${file}`;
}

export function asset(path: string): string {
  return `${BASE}${path.replace(/^\//, '')}`;
}
