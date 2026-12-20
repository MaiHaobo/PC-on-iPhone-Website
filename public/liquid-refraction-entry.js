/**
 * liquid-refraction-entry.js — glisse-style refraction of the REAL page backdrop.
 *
 * The page backdrop is a looping VIDEO (shattered screen + cat eating a snack).
 * Two refraction backends, both showing the real pixels behind the glass:
 *
 *  1. WebKit / iOS Safari / any browser with WebGL2 — glisse's `optics` backend.
 *     The video is uploaded as a WebGL texture and a shader bends the part under
 *     each glass through its bevel (with dispersion, frost and tint). This is
 *     the ONLY way Safari bends a backdrop: it cannot filter a backdrop with an
 *     SVG filter, and filtering HTML with one is prohibitively slow. If a video
 *     texture can't be read directly, glisse's `drawn` backend takes over: it
 *     paints the video frame into a 2D canvas, uploads THAT as a texture and
 *     bends it under the lens. That second path is what keeps refraction alive
 *     on iOS. Requires the separate `glisse-optics.js` script.
 *
 *  2. Chromium / others — the SVG `filter: url()` backend. Each glass gets an
 *     inner copy playing the SAME video, aligned to the exact pixels behind it;
 *     the engine bends that copy. No fake texture, no grid.
 *
 * Large content cards are skipped (glisse's VAST rule) so text stays crisp.
 * Every interactive control (buttons, CTAs, pills) gets `data-liquid-glass`
 * plus the pointer-following highlight the stylesheet expects.
 * Bundled by esbuild into liquid-glass.js (IIFE).
 */
import { createGlass } from './liquid-glass-engine.js';

(function () {
  'use strict';
  var DONE = 'data-lg-refract';
  var MARK = 'data-liquid-glass';
  var COPY = 'lg-refract-copy';
  var VCLASS = 'lg-refract-video';
  var BUTTONS = 'button:not(.filter-btn), .btn, .nav-cta, .nav-toggle, .lang-picker__btn, .lang-switch';
  var copies = [];              // SVG backend records
  var optics = [];              // WebGL backend lenses
  var listening = false;
  var watching = false;
  var master = null;            // the full-screen background <video>
  var videoSrc = null;          // resolved absolute URL of the copy video
  var VW = 0, VH = 0;           // intrinsic video size
  var useWebGL = false;         // picked once at init
  var GO = null;                // window.GlisseOptics

  function cssVar(name) {
    return (getComputedStyle(document.documentElement).getPropertyValue(name) || '').trim();
  }
  function stripQuotes(s) { return s.replace(/^["']|["']$/g, ''); }

  function resolveVideoSrc() {
    var copyVar = cssVar('--lg-video-copy');
    if (copyVar) return stripQuotes(copyVar);
    var full = cssVar('--lg-video');
    if (full) return stripQuotes(full);
    return '/PC-on-iPhone-Website/wallpaper-anim-small.webm';
  }

  function ensureMaster() {
    master = document.querySelector('.lg-bg-video');
    if (master) return master;
    master = document.createElement('video');
    master.className = 'lg-bg-video';
    master.setAttribute('aria-hidden', 'true');
    master.setAttribute('data-glisse-backdrop', '');
    master.muted = true;
    master.loop = true;
    master.autoplay = true;
    master.playsInline = true;
    var base = stripQuotes(cssVar('--lg-video')) || '/PC-on-iPhone-Website/wallpaper-anim.webm';
    // MP4 (H.264) first: iOS Safari plays it everywhere; WebM/VP9 is the
    // smaller copy for browsers that take it.
    var s2 = document.createElement('source');
    s2.src = base.replace(/\.webm$/, '.mp4'); s2.type = 'video/mp4'; master.appendChild(s2);
    var s = document.createElement('source');
    s.src = base; s.type = 'video/webm'; master.appendChild(s);
    var parent = document.body || document.documentElement;
    parent.insertBefore(master, parent.firstChild);
    return master;
  }

  function playQuietly(v) {
    try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }

  function coverMetrics(vw, vh) {
    var s = Math.max(vw / VW, vh / VH);
    return { w: VW * s, h: VH * s, ox: (vw - VW * s) / 2, oy: (vh - VH * s) / 2 };
  }

  function measureVideo() {
    videoSrc = resolveVideoSrc();
    if (!VW || !VH) {
      var probe = document.createElement('video');
      probe.preload = 'auto'; probe.muted = true;
      probe.onloadedmetadata = function () {
        VW = probe.videoWidth || 780;
        VH = probe.videoHeight || 1688;
        sync();
        activateOptics();
      };
      probe.onerror = function () { VW = 780; VH = 1688; sync(); activateOptics(); };
      probe.src = videoSrc;
    } else { activateOptics(); }
    sync();
  }

  function sync() {
    if (!VW || !VH) return;
    // Use the master video's own box (it is 100lvh tall, taller than the
    // visible viewport while iOS toolbars are shown) so the refracting copies
    // stay pixel-aligned with the backdrop that is actually painted.
    var vw = window.innerWidth, vh = window.innerHeight;
    if (master && master.getBoundingClientRect) {
      var mr = master.getBoundingClientRect();
      if (mr.width > 0 && mr.height > 0) { vw = mr.width; vh = mr.height; }
    }
    var met = coverMetrics(vw, vh);
    for (var i = 0; i < copies.length; i++) {
      var rec = copies[i];
      if (!rec.el.isConnected) continue;
      var r = rec.el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var v = rec.video;
      v.style.width = met.w + 'px';
      v.style.height = met.h + 'px';
      v.style.left = (met.ox - r.left) + 'px';
      v.style.top = (met.oy - r.top) + 'px';
    }
  }

  // Lock every SVG copy's playhead to the master so refracted pixels match live.
  var lastSync = 0;
  function tick(now) {
    if (master && !master.paused && master.readyState >= 2 && !useWebGL) {
      var t = master.currentTime;
      if (now - lastSync > 50) {
        for (var i = 0; i < copies.length; i++) {
          var v = copies[i].video;
          if (v.readyState >= 2 && Math.abs(v.currentTime - t) > 0.05) {
            try { v.currentTime = t; } catch (e) {}
          }
        }
        lastSync = now;
      }
    }
    requestAnimationFrame(tick);
  }

  function startListening() {
    if (listening) return;
    listening = true;
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    requestAnimationFrame(tick);
  }

  // ---- WebGL backend (WebKit / iOS Safari) -------------------------------
  function activateOptics() {
    if (!useWebGL || !GO) return;
    for (var i = 0; i < optics.length; i++) {
      var rec = optics[i];
      if (rec.active) continue;
      try {
        rec.lens.setActive(true);
        rec.active = true;
      } catch (e) {
        try { console.warn('[liquid-glass] optic lens activate failed:', e && e.message); } catch (_) {}
      }
    }
  }

  function enhanceWebGL(el, strong) {
    try {
      // Clear liquid glass: bend the real backdrop, no frost, low tint, only a
      // thin rim highlight. A frosted/white-tinted face reads as the old glass
      // panel sitting on top of the refraction.
      var tune = {
        depth: strong ? 0.42 : 0.34,
        bend: strong ? 0.85 : 0.7,
        dispersion: 0.55,
        blur: 0,
        zoom: 1.05,
        saturate: 1.35,
        rim: 0.16
      };
      var optic = { tune: tune };
      // iOS Safari often refuses a direct video texture upload; glisse's drawn
      // backend paints the frame through a 2D canvas instead and keeps the
      // lens bending. Wire it as the automatic fallback (same as glisse does).
      if (GO.createDrawnLens && GO.drawsLens && GO.drawsLens()) {
        optic.instead = function () { return GO.createDrawnLens(el, master, GO.GLASS); };
      }
      var lens = GO.createOpticLens(el, master, GO.GLASS, optic);
      optics.push({ el: el, lens: lens, active: false });
      el.__lgGlass = lens;
      if (master && master.readyState >= 2) {
        lens.setActive(true);
        optics[optics.length - 1].active = true;
      }
    } catch (e) {
      try { console.warn('[liquid-glass] optic lens skipped:', e && e.message); } catch (_) {}
    }
  }

  // ---- SVG backend (Chromium / others) ----------------------------------
  function enhanceSVG(el, radius, strong) {
    var copy = document.createElement('div');
    copy.className = COPY;
    copy.setAttribute('aria-hidden', 'true');
    var v = document.createElement('video');
    v.className = VCLASS;
    v.setAttribute('aria-hidden', 'true');
    v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
    v.preload = 'auto';
    v.src = videoSrc || resolveVideoSrc();
    copy.appendChild(v);
    el.insertBefore(copy, el.firstChild);
    playQuietly(v);
    copies.push({ el: el, copy: copy, video: v });
    try {
      var glass = createGlass(copy, {
        mode: 'content', fit: true, radius: radius,
        refraction: strong ? 30 : 22, bezel: 0.7, curvature: 4,
        chroma: 0.1, blur: 0, specular: 0.35, fallback: 'none'
      });
      el.__lgGlass = glass;
    } catch (e) {
      try { console.warn('[liquid-glass] refraction skipped:', e && e.message); } catch (_) {}
    }
    sync();
  }

  // Pointer-following sheen + press feedback on interactive glass (CSS reads
  // --lg-x / --lg-y and [data-lg-pressed]; see liquid-glass.css).
  function bindPress(el) {
    if (el.__lgBound) return;
    el.__lgBound = true;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      el.style.setProperty('--lg-x', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      el.style.setProperty('--lg-y', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
    }, { passive: true });
    var down = function (e) {
      if (e.button === undefined || e.button <= 0) el.setAttribute('data-lg-pressed', '');
    };
    var up = function () { el.removeAttribute('data-lg-pressed'); };
    el.addEventListener('pointerdown', down, { passive: true });
    el.addEventListener('pointerup', up, { passive: true });
    el.addEventListener('pointercancel', up, { passive: true });
    el.addEventListener('pointerleave', up, { passive: true });
  }

  function waitForLayout(el) {
    if (el.__lgWait) return;
    el.__lgWait = true;
    var retry = function () {
      if (!el.offsetWidth || !el.offsetHeight) return;
      el.__lgWait = false;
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
    window.addEventListener('resize', retry);
    el.__lgRetry = retry;
  }

  function enhance(el) {
    if (!el || el.hasAttribute(DONE) || el.__lgRefract) return;
    if (!el.hasAttribute(MARK)) el.setAttribute(MARK, '');
    var isButton = false;
    try { isButton = el.matches(BUTTONS); } catch (e) {}
    if (isButton) {
      if (!el.hasAttribute('data-lg-interactive')) el.setAttribute('data-lg-interactive', '');
      bindPress(el);
    }
    if (!el.offsetWidth || !el.offsetHeight) { waitForLayout(el); return; }
    el.__lgRefract = true;

    var cs = getComputedStyle(el);
    var radius = parseFloat(cs.borderTopLeftRadius) || 22;
    var strong = el.hasAttribute('data-lg-refract-strong');

    // Every glass surface — including large cards — gets the real refraction.
    // Text stays crisp because it sits in the DOM above the refraction layer.
    if (useWebGL) enhanceWebGL(el, strong);
    else enhanceSVG(el, radius, strong);

    el.setAttribute(DONE, '');
    startListening();
  }

  // Controls rebuilt by scripts (language pickers, filters) must be picked up
  // again — otherwise they fall back to plain text on a transparent pill.
  function enhanceMatches(root) {
    if (!root || root.nodeType !== 1) return;
    try {
      if (root.matches(BUTTONS)) enhance(root);
      var list = root.querySelectorAll(BUTTONS);
      for (var i = 0; i < list.length; i++) enhance(list[i]);
    } catch (e) {}
  }

  function watchDynamic() {
    if (watching || !window.MutationObserver) return;
    watching = true;
    try {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            if (added[j].nodeType === 1) enhanceMatches(added[j]);
          }
        }
      });
      mo.observe(document.documentElement || document.body, { childList: true, subtree: true });
    } catch (e) {}
  }

  function init(opts) {
    opts = opts || {};
    GO = window.GlisseOptics || null;
    useWebGL = !!(GO && typeof GO.createOpticLens === 'function' && GO.drawsGlass());

    ensureMaster();
    master.setAttribute('data-glisse-backdrop', '');
    playQuietly(master);
    try {
      master.addEventListener('playing', function () {
        for (var i = 0; i < copies.length; i++) playQuietly(copies[i].video);
        activateOptics();
      });
      master.addEventListener('loadeddata', activateOptics);
      master.addEventListener('canplay', activateOptics);
      master.addEventListener('timeupdate', activateOptics);
    } catch (e) {}

    var sels = (opts.selectors || [MARK]).slice();
    if (sels.indexOf(BUTTONS) < 0) sels.push(BUTTONS);
    sels.forEach(function (s) {
      try { document.querySelectorAll(s).forEach(enhance); } catch (e) {}
    });
    try { document.querySelectorAll('[' + MARK + ']').forEach(enhance); } catch (e) {}
    measureVideo();
    sync();
    watchDynamic();
  }

  var api = { init: init, enhance: enhance, sync: sync };
  window.liquidRefraction = api;
  window.liquidGlass = api;
})();
