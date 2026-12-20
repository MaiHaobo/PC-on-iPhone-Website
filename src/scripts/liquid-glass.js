/**
 * liquid-glass.js — one material, two optics backends, static wallpaper.
 *
 * The page paints a single fixed wallpaper <img class="bg-wallpaper">.
 * Every glass surface (cards, nav, buttons) refracts that same picture:
 *
 *  · WebKit / iOS Safari (WebGL2 available): glisse `createOpticLens` uploads
 *    the wallpaper as a texture and bends it with a shader; if the texture
 *    cannot be read directly, `createDrawnLens` paints it through a 2D canvas
 *    and keeps the lens. This is the iOS refraction path.
 *
 *  · Chromium / Firefox: an inner copy of the same wallpaper is aligned to the
 *    exact pixels behind each glass and bent with the SVG displacement engine.
 *
 * Because the backdrop is a still image there is no per-frame work: we only
 * re-align copies on scroll/resize. No legacy frosted CSS is layered on top.
 */
import { createGlass } from '../vendor/liquid-glass-engine.js';

const READY = 'data-lg-ready';
const GLASS_SELECTOR = [
  '.glass',
  '.btn',
  '.nav-cta',
  '.nav-toggle',
  '.lang-picker__btn',
  '.lang-switch',
].join(', ');

const TUNE = {
  depth: 0.34,
  bend: 0.7,
  dispersion: 0.55,
  blur: 0,
  zoom: 1.05,
  saturate: 1.35,
  rim: 0.16,
};

export function initLiquidGlass() {
  if (window.__lgInit) return;
  window.__lgInit = true;

  const GO = window.GlisseOptics || null;
  const bg = document.querySelector('.bg-wallpaper');
  let canWebGL = false;
  try {
    canWebGL = !!(GO && typeof GO.createOpticLens === 'function' && GO.drawsGlass && GO.drawsGlass());
  } catch (e) {
    canWebGL = false;
  }

  document.documentElement.dataset.lgBackend = canWebGL ? 'webgl' : 'svg';

  const copies = [];
  const lenses = [];
  let listening = false;

  /* ---------- shared geometry ---------- */
  function coverMetrics() {
    const box = bg ? bg.getBoundingClientRect() : null;
    const vw = box && box.width ? box.width : window.innerWidth;
    const vh = box && box.height ? box.height : window.innerHeight;
    const iw = bg && bg.naturalWidth ? bg.naturalWidth : 780;
    const ih = bg && bg.naturalHeight ? bg.naturalHeight : 1688;
    const s = Math.max(vw / iw, vh / ih);
    const w = iw * s;
    const h = ih * s;
    return { w, h, ox: (vw - w) / 2, oy: (vh - h) / 2 };
  }

  function sync() {
    if (canWebGL || !copies.length) return;
    const m = coverMetrics();
    for (const rec of copies) {
      if (!rec.el.isConnected) continue;
      const r = rec.el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const img = rec.img;
      img.style.width = m.w + 'px';
      img.style.height = m.h + 'px';
      img.style.left = (m.ox - r.left) + 'px';
      img.style.top = (m.oy - r.top) + 'px';
    }
  }

  function startListening() {
    if (listening) return;
    listening = true;
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    if (window.ResizeObserver) {
      try {
        const ro = new ResizeObserver(sync);
        ro.observe(document.body);
      } catch (e) {}
    }
  }

  /* ---------- WebKit / WebGL backend ---------- */
  function enhanceWebGL(el) {
    try {
      const optic = { tune: TUNE };
      if (GO.createDrawnLens && GO.drawsLens && GO.drawsLens()) {
        optic.instead = function () {
          return GO.createDrawnLens(el, bg, GO.GLASS);
        };
      }
      const lens = GO.createOpticLens(el, bg, GO.GLASS, optic);
      const rec = { el, lens, active: false };
      lenses.push(rec);
      el.__lgGlass = lens;

      const activate = () => {
        if (rec.active) return;
        try {
          lens.setActive(true);
          rec.active = true;
        } catch (e) {}
      };

      if (bg && bg.complete && bg.naturalWidth) activate();
      else if (bg) bg.addEventListener('load', activate, { once: true });
      // The optics backend may need a tick after layout before the lens can bind.
      requestAnimationFrame(activate);
      setTimeout(activate, 250);
    } catch (e) {
      console.warn('[liquid-glass] optic lens skipped:', e && e.message);
    }
  }

  /* ---------- Chromium / SVG backend ---------- */
  function enhanceSVG(el) {
    const copy = document.createElement('div');
    copy.className = 'lg-refract-copy';
    copy.setAttribute('aria-hidden', 'true');

    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.src = bg ? bg.currentSrc || bg.src : '';
    copy.appendChild(img);
    el.insertBefore(copy, el.firstChild);

    const rec = { el, copy, img };
    copies.push(rec);

    try {
      const cs = getComputedStyle(el);
      const radius = parseFloat(cs.borderTopLeftRadius) || 22;
      el.__lgGlass = createGlass(copy, {
        mode: 'content',
        fit: true,
        radius,
        refraction: 22,
        bezel: 0.7,
        curvature: 4,
        chroma: 0.1,
        blur: 0,
        specular: 0.35,
        fallback: 'none',
      });
    } catch (e) {
      console.warn('[liquid-glass] refraction skipped:', e && e.message);
    }
    sync();
  }

  /* ---------- chain ---------- */
  function enhance(el) {
    if (!el || el.hasAttribute(READY) || el.__lgPending) return;
    if (!el.offsetWidth || !el.offsetHeight) {
      el.__lgPending = true;
      const retry = () => {
        if (!el.isConnected) return;
        if (!el.offsetWidth || !el.offsetHeight) return;
        el.__lgPending = false;
        if (el.__lgRO) { try { el.__lgRO.disconnect(); } catch (e) {} el.__lgRO = null; }
        enhance(el);
      };
      if (window.ResizeObserver) {
        try {
          el.__lgRO = new ResizeObserver(retry);
          el.__lgRO.observe(el);
          return;
        } catch (e) {}
      }
      setTimeout(retry, 120);
      return;
    }

    el.setAttribute('data-liquid-glass', '');
    if (canWebGL) enhanceWebGL(el);
    else enhanceSVG(el);
    el.setAttribute(READY, '');
    startListening();
  }

  function enhanceTree(root) {
    if (!root) return;
    if (root.nodeType === 1) {
      try {
        if (root.matches(GLASS_SELECTOR)) enhance(root);
        root.querySelectorAll(GLASS_SELECTOR).forEach(enhance);
      } catch (e) {}
    }
  }

  function initTree() {
    document.querySelectorAll(GLASS_SELECTOR).forEach(enhance);
    sync();
  }

  // The background may finish loading after first paint; its natural size
  // changes the cover geometry, so realign once it is ready.
  if (bg) {
    if (bg.complete) initTree();
    else {
      bg.addEventListener('load', () => { sync(); }, { once: true });
      bg.addEventListener('load', initTree, { once: true });
      initTree();
    }
  } else {
    initTree();
  }

  // Language pickers and filter states are rebuilt at runtime.
  if (window.MutationObserver) {
    try {
      const mo = new MutationObserver((muts) => {
        for (const m of muts) {
          for (const node of m.addedNodes) {
            if (node.nodeType === 1) enhanceTree(node);
          }
        }
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
  }

  window.addEventListener('load', sync);
  window.liquidGlass = {
    init: initTree,
    sync,
    refresh: () => {
      document.querySelectorAll(`[${READY}]`).forEach((el) => el.removeAttribute(READY));
      initTree();
    },
  };
}
