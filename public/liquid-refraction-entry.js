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

  // The backdrop texture: the site's pastel glow + a faint grid so the lens
  // bending is actually perceptible. Kept low-contrast to match the design.
  var TEXTURE = [
    'radial-gradient(40% 92% at 16% 12%, rgba(255,178,96,.55), transparent 60%)',
    'radial-gradient(44% 96% at 84% 24%, rgba(92,180,255,.55), transparent 60%)',
    'radial-gradient(56% 104% at 58% 100%, rgba(116,236,186,.45), transparent 62%)',
    'repeating-linear-gradient(90deg, rgba(84,106,184,.16) 0 1.4px, transparent 1.4px 32px)',
    'repeating-linear-gradient(0deg, rgba(186,110,170,.12) 0 1.4px, transparent 1.4px 32px)',
    'linear-gradient(180deg, #eef2fd, #e6ecfa)'
  ].join(', ');

  function darkTexture() {
    return [
      'radial-gradient(40% 92% at 16% 12%, rgba(255,150,70,.30), transparent 60%)',
      'radial-gradient(44% 96% at 84% 24%, rgba(70,150,255,.32), transparent 60%)',
      'radial-gradient(56% 104% at 58% 100%, rgba(80,220,170,.24), transparent 62%)',
      'repeating-linear-gradient(90deg, rgba(150,170,230,.14) 0 1.4px, transparent 1.4px 32px)',
      'repeating-linear-gradient(0deg, rgba(210,150,200,.10) 0 1.4px, transparent 1.4px 32px)',
      'linear-gradient(180deg, #1a1d28, #141722)'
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
      ? 'radial-gradient(40% 92% at 16% 12%, rgba(255,150,70,.14), transparent 60%),' +
        'radial-gradient(44% 96% at 84% 24%, rgba(70,150,255,.16), transparent 60%),' +
        'radial-gradient(56% 104% at 58% 100%, rgba(80,220,170,.12), transparent 62%),' +
        'linear-gradient(180deg, #1a1d28, #141722)'
      : 'radial-gradient(40% 92% at 16% 12%, rgba(255,178,96,.22), transparent 60%),' +
        'radial-gradient(44% 96% at 84% 24%, rgba(92,180,255,.22), transparent 60%),' +
        'radial-gradient(56% 104% at 58% 100%, rgba(116,236,186,.16), transparent 62%),' +
        'linear-gradient(180deg, #f2f5fd, #eaf0fb)';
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
        refraction: el.hasAttribute('data-lg-refract-strong') ? 30 : 22,
        bezel: el.hasAttribute('data-lg-rod') ? 1 : 0.62,
        curvature: el.hasAttribute('data-lg-rod') ? 2.5 : 4,
        chroma: 0.15,
        blur: 0.5,
        specular: 0.5,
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
