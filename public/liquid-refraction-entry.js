/**
 * liquid-refraction-entry.js — glass that refracts the REAL content behind it.
 *
 * Design (matching glisse's core idea): we never fabricate a backdrop. The
 * glass stays transparent and shows whatever is actually behind it through
 * `backdrop-filter`. That layer is then bent by an SVG displacement filter:
 *
 *   - Chromium: `backdrop-filter: url(#lens)` bends the live backdrop — real
 *     geometric refraction of the true content behind the glass.
 *   - WebKit / Gecko (Safari, every iOS browser): `backdrop-filter: url()` is
 *     unsupported, so createGlass falls back to a plain blur — still the real
 *     content behind the glass, just without the geometric bending.
 *
 * No injected texture copies, no grids: the backdrop is always the page itself.
 * Bundled by esbuild into liquid-glass.js (IIFE) so existing <script src> tags
 * keep working on every page, including the standalone 404 / siri-wave pages.
 */
import { createGlass } from './liquid-glass-engine.js';

(function () {
  'use strict';
  var DONE = 'data-lg-refract';
  var MARK = 'data-liquid-glass';

  function enhance(el) {
    if (el.hasAttribute(DONE) || el.__lgRefract) return;
    el.__lgRefract = true;

    // Let liquid-glass.css supply the material (transparent tint, lit rim,
    // shadow). Elements such as `.glass` don't carry this attribute in HTML,
    // so add it here — that stylesheet is what removes the OLD opaque frost.
    if (!el.hasAttribute(MARK)) el.setAttribute(MARK, '');

    var cs = getComputedStyle(el);
    var radius = parseFloat(cs.borderTopLeftRadius) || 22;
    var strong = el.hasAttribute('data-lg-refract-strong');

    el.setAttribute(DONE, '');
    try {
      var glass = createGlass(el, {
        mode: 'backdrop', // refract the real backdrop (Chromium); blur fallback elsewhere
        fit: true,
        radius: radius,
        refraction: strong ? 16 : 11,
        bezel: 0.62,
        curvature: 4,
        chroma: 0.06,
        blur: 3,
        specular: 0.4,
        fallback: 'blur(18px) saturate(1.6) brightness(1.02)'
      });
      el.__lgGlass = glass;
    } catch (e) {
      // Fail safe: the CSS tint + rim still read as glass without refraction.
      try { console.warn('[liquid-glass] backdrop refraction skipped:', e && e.message); } catch (_) {}
    }
  }

  function init(opts) {
    opts = opts || {};
    var sels = opts.selectors || [MARK];
    sels.forEach(function (s) {
      try { document.querySelectorAll(s).forEach(enhance); } catch (e) {}
    });
    try { document.querySelectorAll('[' + MARK + ']').forEach(enhance); } catch (e) {}
  }

  // Public API. Exposed under BOTH names so existing pages that call
  // window.liquidGlass.init(...) keep working unchanged.
  var api = { init: init, enhance: enhance };
  window.liquidRefraction = api;
  window.liquidGlass = api;
})();
