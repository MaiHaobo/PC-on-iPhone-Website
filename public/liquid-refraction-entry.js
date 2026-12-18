/**
 * liquid-refraction-entry.js — integrates the cross-browser refraction engine
 * (createGlass) into the site's existing glass surfaces.
 *
 * Why an internal backdrop copy (Pattern C): Safari/WebKit cannot apply an SVG
 * displacement filter to `backdrop-filter`, so a glass pane over arbitrary DOM
 * can only frost there. But a glass pane that refracts an ALIGNED COPY of a
 * known backdrop works in every engine. Our page backdrop is a near-invisible
 * pastel glow, which has nothing for the lens to bend — so we give each glass
 * surface an internal, page-registered copy of that glow (with a faint grid to
 * make the bending legible). Result: real, visible refraction on iPhone.
 *
 * Bundled by esbuild into liquid-glass.js (IIFE) so existing <script src> tags
 * keep working on every page, including the standalone 404 / siri-wave pages.
 */
import { createGlass } from './liquid-glass-engine.js';

(function () {
  'use strict';
  var DONE = 'data-lg-refract';
  var MARK = 'data-liquid-glass';

  // The backdrop texture should read as a natural extension of the page, not a
  // test pattern. We keep it close to the page's own pale gradient and use only
  // very faint, single-colour hairlines: straight lines bending at the rim make
  // refraction legible without turning the glass into a loud checkerboard.
  var TEXTURE = [
    'radial-gradient(72% 120% at 8% -12%, rgba(140,166,255,.15), transparent 66%)',
    'radial-gradient(72% 120% at 92% 112%, rgba(156,200,255,.12), transparent 66%)',
    'repeating-linear-gradient(90deg, rgba(96,116,170,.13) 0 1px, transparent 1px 24px)',
    'repeating-linear-gradient(0deg, rgba(96,116,170,.10) 0 1px, transparent 1px 24px)',
    'linear-gradient(180deg, #f9fbff, #eef2fc)'
  ].join(', ');

  function darkTexture() {
    return [
      'radial-gradient(72% 120% at 8% -12%, rgba(120,150,255,.14), transparent 66%)',
      'radial-gradient(72% 120% at 92% 112%, rgba(140,190,255,.10), transparent 66%)',
      'repeating-linear-gradient(90deg, rgba(150,170,220,.14) 0 1px, transparent 1px 24px)',
      'repeating-linear-gradient(0deg, rgba(150,170,220,.11) 0 1px, transparent 1px 24px)',
      'linear-gradient(180deg, #1d2130, #141722)'
    ].join(', ');
  }

  function isDark(el) {
    // Per-element override for glass sitting on a dark surface inside a light page.
    if (el && el.hasAttribute('data-lg-dark')) return true;
    if (document.documentElement.getAttribute('data-theme') === 'dark') return true;
    if (document.documentElement.getAttribute('data-theme') === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  // Large glass panes are content containers (e.g. the profile card). iOS
  // keeps liquid glass on controls, not over body text: use a much fainter
  // texture there so text stays legible, while small controls get full lensing.
  function softTexture(dark) {
    return dark
      ? 'radial-gradient(72% 120% at 8% -12%, rgba(120,150,255,.09), transparent 70%),' +
        'radial-gradient(72% 120% at 92% 112%, rgba(140,190,255,.07), transparent 70%),' +
        'linear-gradient(180deg, #1d2130, #141722)'
      : 'radial-gradient(72% 120% at 8% -12%, rgba(140,166,255,.12), transparent 70%),' +
        'radial-gradient(72% 120% at 92% 112%, rgba(156,200,255,.10), transparent 70%),' +
        'linear-gradient(180deg, #f9fbff, #eef2fc)';
  }

  function enhance(el) {
    if (el.hasAttribute(DONE) || el.__lgRefract) return;
    el.__lgRefract = true;
    var cs = getComputedStyle(el);
    var radius = parseFloat(cs.borderTopLeftRadius) || 24;
    if (cs.position === 'static') el.style.position = 'relative';
    if (cs.overflow === 'visible') el.style.overflow = 'hidden';

    var rect = el.getBoundingClientRect();
    var isLarge = rect.width * rect.height > 90000; // ~300x300
    var dark = isDark(el);
    var tex = el.hasAttribute('data-lg-clear')
      ? softTexture(dark)
      : (isLarge ? softTexture(dark) : (dark ? darkTexture() : TEXTURE));

    var bd = document.createElement('div');
    bd.className = 'lg-refract-backdrop';
    bd.setAttribute('aria-hidden', 'true');
    bd.style.cssText = 'position:absolute;inset:0;z-index:0;pointer-events:none;' +
      'background:' + tex + ';background-size:100% 100%;';
    el.insertBefore(bd, el.firstChild);

    var tint = document.createElement('div');
    tint.className = 'lg-refract-tint';
    tint.setAttribute('aria-hidden', 'true');
    tint.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none;' +
      'background:' + (isDark(el) ? 'rgba(30,34,48,.20)' : 'rgba(255,255,255,.16)') + ';';
    el.appendChild(tint);

    // Keep the element's own content above the refracted layers.
    Array.prototype.forEach.call(el.children, function (c) {
      if (c === bd || c === tint) return;
      var p = getComputedStyle(c).position;
      if (p === 'static' || p === '') { c.style.position = 'relative'; c.style.zIndex = '2'; }
    });

    el.setAttribute(DONE, '');
    try {
      var glass = createGlass(bd, {
        fit: true,
        radius: radius,
        refraction: el.hasAttribute('data-lg-refract-strong') ? 18 : 12,
        bezel: el.hasAttribute('data-lg-rod') ? 1 : 0.62,
        curvature: el.hasAttribute('data-lg-rod') ? 2.5 : 4,
        chroma: 0.05,
        blur: 0.5,
        specular: 0.45,
        fallback: 'blur(14px) saturate(1.7)'
      });
      el.__lgGlass = glass;
    } catch (e) {
      // Fail safe: the tint + text are already in place; refraction is enhancement.
      try { console.warn('[liquid-glass] refraction skipped:', e && e.message); } catch (_) {}
    }
  }

  function init(opts) {
    opts = opts || {};
    var sels = opts.selectors || [MARK];
    sels.forEach(function (s) {
      try {
        document.querySelectorAll(s).forEach(enhance);
      } catch (e) {}
    });
    // Explicitly marked elements always join.
    try {
      document.querySelectorAll('[' + MARK + ']').forEach(enhance);
    } catch (e) {}
  }

  // Public API. Exposed under BOTH names so existing pages that call
  // window.liquidGlass.init(...) keep working unchanged.
  var api = { init: init, enhance: enhance };
  window.liquidRefraction = api;
  window.liquidGlass = api;
})();
