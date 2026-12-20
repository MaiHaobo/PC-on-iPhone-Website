/**
 * liquid-refraction-entry.js — glisse-style refraction of the REAL page backdrop.
 *
 * The page backdrop is a looping VIDEO (shattered screen + cat eating a snack).
 * glisse's insight is "filter the content, not the backdrop": SVG displacement
 * via a normal CSS `filter: url()` works on WebKit/iOS, while `backdrop-filter:
 * url()` does not. So each small glass gets an inner copy that plays the SAME
 * video, aligned to show exactly the pixels behind the glass; the engine bends
 * that copy. What you see through the glass is the real moving backdrop — only
 * refracted. No fake texture, no grid. Large content cards are skipped (glisse's
 * VAST rule) so text stays crisp.
 *
 * Bundled by esbuild into liquid-glass.js (IIFE).
 */
import { createGlass } from './liquid-glass-engine.js';

(function () {
  'use strict';
  var DONE = 'data-lg-refract';
  var MARK = 'data-liquid-glass';
  var COPY = 'lg-refract-copy';
  var VCLASS = 'lg-refract-video';
  var copies = [];
  var listening = false;
  var master = null;          // the full-screen background <video>
  var videoSrc = null;        // resolved absolute URL of the copy video
  var VW = 0, VH = 0;         // intrinsic video size

  function cssVar(name) {
    return (getComputedStyle(document.documentElement).getPropertyValue(name) || '').trim();
  }
  function stripQuotes(s) { return s.replace(/^["']|["']$/g, ''); }

  // Resolve the copy video URL. Prefer --lg-video-copy, else derive from --lg-video.
  function resolveVideoSrc() {
    var copyVar = cssVar('--lg-video-copy');
    if (copyVar) return stripQuotes(copyVar);
    var full = cssVar('--lg-video');
    if (full) return stripQuotes(full);
    return '/PC-on-iPhone-Website/wallpaper-anim-small.webm';
  }

  // Ensure a full-screen background video exists (404 / standalone pages).
  function ensureMaster() {
    master = document.querySelector('.lg-bg-video');
    if (master) return master;
    master = document.createElement('video');
    master.className = 'lg-bg-video';
    master.setAttribute('aria-hidden', 'true');
    master.muted = true;
    master.loop = true;
    master.autoplay = true;
    master.playsInline = true;
    var base = stripQuotes(cssVar('--lg-video')) || '/PC-on-iPhone-Website/wallpaper-anim.webm';
    var s = document.createElement('source');
    s.src = base; s.type = 'video/webm'; master.appendChild(s);
    var s2 = document.createElement('source');
    s2.src = base.replace(/\.webm$/, '.mp4'); s2.type = 'video/mp4'; master.appendChild(s2);
    var parent = document.body || document.documentElement;
    parent.insertBefore(master, parent.firstChild);
    return master;
  }

  function playQuietly(v) {
    try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }

  // Reproduce `object-fit: cover` geometry for a VW x VH video in a vw x vh box.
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
      };
      probe.onerror = function () { VW = 780; VH = 1688; sync(); };
      probe.src = videoSrc;
    }
    sync();
  }

  function sync() {
    if (!VW || !VH) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var met = coverMetrics(vw, vh);
    for (var i = 0; i < copies.length; i++) {
      var rec = copies[i];
      if (!rec.el.isConnected) continue;
      var r = rec.el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      // The copy video is sized to the full cover frame and shifted by the
      // glass's viewport offset, so its pixels align with the master video's
      // fixed cover at the same spot. The engine then bends this copy.
      var v = rec.video;
      v.style.width = met.w + 'px';
      v.style.height = met.h + 'px';
      v.style.left = (met.ox - r.left) + 'px';
      v.style.top = (met.oy - r.top) + 'px';
    }
  }

  // Lock every copy's playhead to the master so refracted pixels match live.
  var lastSync = 0;
  function tick(now) {
    if (master && !master.paused && master.readyState >= 2) {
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

  function enhance(el) {
    if (el.hasAttribute(DONE) || el.__lgRefract) return;
    el.__lgRefract = true;
    if (!el.hasAttribute(MARK)) el.setAttribute(MARK, '');

    var cs = getComputedStyle(el);
    var radius = parseFloat(cs.borderTopLeftRadius) || 22;
    var strong = el.hasAttribute('data-lg-refract-strong');

    // Large content cards: skip refraction so their text stays crisp.
    var area = el.offsetWidth * el.offsetHeight;
    if (area > 80000 && !strong) {
      el.setAttribute(DONE, '');
      return;
    }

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
    el.setAttribute(DONE, '');

    try {
      var glass = createGlass(copy, {
        mode: 'content',
        fit: true,
        radius: radius,
        refraction: strong ? 28 : 17,
        bezel: 0.7,
        curvature: 4,
        chroma: 0.1,
        blur: 0,
        specular: 0.6,
        fallback: 'none'
      });
      el.__lgGlass = glass;
    } catch (e) {
      try { console.warn('[liquid-glass] refraction skipped:', e && e.message); } catch (_) {}
    }
    startListening();
    sync();
  }

  function init(opts) {
    opts = opts || {};
    ensureMaster();
    playQuietly(master);
    try {
      master.addEventListener('playing', function () {
        for (var i = 0; i < copies.length; i++) playQuietly(copies[i].video);
      });
    } catch (e) {}
    var sels = opts.selectors || [MARK];
    sels.forEach(function (s) {
      try { document.querySelectorAll(s).forEach(enhance); } catch (e) {}
    });
    try { document.querySelectorAll('[' + MARK + ']').forEach(enhance); } catch (e) {}
    measureVideo();
    sync();
  }

  var api = { init: init, enhance: enhance, sync: sync };
  window.liquidRefraction = api;
  window.liquidGlass = api;
})();
