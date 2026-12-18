/*!
 * liquid-glass.js — Apple Liquid Glass rim light for the web.
 * A framework-free port of the rim-light algorithm behind glisse (0kzh/glisse, MIT).
 * It paints the lit, bent edge of real glass onto any element with a data-liquid-glass
 * attribute, using a canvas map cached per shape. No React, no SVG backdrop filter.
 *
 * Usage:
 *   <script src="liquid-glass.js"></script>
 *   <script>liquidGlass.init({ selectors: ['.glass', '.site-nav'] });</script>
 *
 * Config (via data attributes or init options):
 *   data-lg-shine="0.13"   rim brightness 0..1 (light page 0.3, dark 0.13 in Apple spec)
 *   data-lg-lit="corner"   "corner" (light from top-left) or "along" (top/bottom edges)
 *   data-lg-radius         overrides radius in px; otherwise computed border-radius is used
 *   data-lg-squircle       presence forces a squircle (exponent 4) edge
 */
(function (global) {
  "use strict";

  var RIM_WIDTH = 1.22;   // lit band width, px
  var EDGE_WIDTH = 0.5;   // hairline under the light, px
  var GLOW = 0.31;        // "along" glow peak
  var GLOW_FALL = 2.1;
  var GLOW_REACH = 7;
  var SQUARE = 10;        // exponent at which a corner reads square
  var MARK = "data-liquid-glass";

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  /* ---- shape: signed distance to a (s)quircle-cornered rounded rectangle ---- */
  function squarer(qx, qy, radius, exponent, edge) {
    // A superellipse x^e + y^e = r^e corner. From glisse (lens.ts): read the
    // point's distance from the curve's level, corrected by the level's
    // gradient length so it reads as true distance at the edge.
    var most = Math.max(qx, qy) || 1;
    var across = qx / most;
    var down = qy / most;
    var level = most * Math.pow(Math.pow(across, exponent) + Math.pow(down, exponent), 1 / exponent);
    var nx = Math.pow(across, exponent - 1);
    var ny = Math.pow(down, exponent - 1);
    var length = Math.hypot(nx, ny) || 1;
    var slope = length / Math.pow(level / most, exponent - 1);
    var depth = radius - level;
    var eased = depth > 0 ? slope + ((1 - slope) * depth) / radius : slope;
    edge.distance = -Math.min(radius, depth / eased);
    edge.x = nx / length;
    edge.y = ny / length;
  }

  function edgeOf(x, y, halfWidth, halfHeight, radius, exponent, edge) {
    var qx = Math.abs(x) - halfWidth + radius;
    var qy = Math.abs(y) - halfHeight + radius;
    if (qx > 0 && qy > 0) {
      if (exponent === 2 || radius <= 0) {
        var length = Math.hypot(qx, qy) || 1;
        edge.distance = length - radius;
        edge.x = qx / length;
        edge.y = qy / length;
      } else {
        squarer(qx, qy, radius, exponent, edge);
      }
    } else if (qx > qy) {
      edge.distance = qx - radius; edge.x = 1; edge.y = 0;
    } else {
      edge.distance = qy - radius; edge.x = 0; edge.y = 1;
    }
  }

  function shapeOf(el, radiusOverride, squircle) {
    var w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return null;
    var style = getComputedStyle(el);
    var r;
    if (radiusOverride != null && !isNaN(radiusOverride)) {
      r = radiusOverride;
    } else {
      var corner = style.borderTopLeftRadius || "0px";
      r = corner.indexOf("%") !== -1
        ? (Math.min(w, h) * parseFloat(corner)) / 100
        : (parseFloat(corner) || 0);
    }
    r = Math.min(w / 2, h / 2, Math.max(0, r));
    var exponent = squircle || (style.cornerShape && style.cornerShape.indexOf("squircle") !== -1) ? 4 : 2;
    return { width: w, height: h, radius: r, exponent: exponent };
  }

  /* ---- rim maps (port of glisse refraction.ts) ---- */
  function cornerMap(shape, shine, density, edgeColour) {
    var w = shape.width, h = shape.height, r = shape.radius, n = shape.exponent || 2;
    var cols = Math.max(1, Math.round(w * density));
    var rows = Math.max(1, Math.round(h * density));
    var data = new Uint8ClampedArray(cols * rows * 4);
    var hw = w / 2, hh = h / 2;
    var corner = clamp(r, 0, Math.min(hw, hh));
    var half = 0.5 / density;
    var at = { distance: 0, x: 0, y: 0 };
    var band = 2 * RIM_WIDTH + 2 / density;
    for (var row = 0; row < rows; row++) {
      var y = ((row + 0.5) / rows) * h - hh;
      var down = hh - Math.abs(y);
      var inner = down > band ? hw - Math.max(band, down < corner ? corner : 0) : 0;
      var from = inner > 0 ? Math.ceil(((hw - inner) / w) * cols) : cols;
      var to = cols - from;
      for (var col = 0; col < cols; col++) {
        if (col === from && to > from) col = to;
        var x = ((col + 0.5) / cols) * w - hw;
        edgeOf(x, y, hw, hh, corner, n, at);
        var depth = -at.distance;
        if (depth < -half || depth > 2 * RIM_WIDTH) continue;
        var nx = Math.sign(x) * at.x;
        var ny = Math.sign(y) * at.y;
        var facing = Math.abs(nx + ny);
        var along = Math.max(0, depth) / (RIM_WIDTH * Math.sqrt(Math.max(1, facing)));
        var cover = clamp((depth + half) * density, 0, 1);
        var lined = clamp((Math.min(EDGE_WIDTH, depth + half) - Math.max(0, depth - half)) * density, 0, 1);
        var light = along < 1 ? shine * Math.min(1, facing) ** 1.5 * (1 - along ** 1.5) * cover : 0;
        var line = (edgeColour ? edgeColour[3] : 0) * lined * (1 - light);
        var alpha = light + line;
        if (alpha <= 0) continue;
        var i = (row * cols + col) * 4;
        for (var c = 0; c < 3; c++) {
          data[i + c] = Math.round((255 * light + (edgeColour ? edgeColour[c] : 0) * line) / alpha);
        }
        data[i + 3] = Math.round(255 * alpha);
      }
    }
    return { cols: cols, rows: rows, data: data };
  }

  function alongMap(shape, shine, density, edgeColour) {
    var w = shape.width, h = shape.height, r = shape.radius, n = shape.exponent || 2;
    var cols = Math.max(1, Math.round(w * density));
    var rows = Math.max(1, Math.round(h * density));
    var data = new Uint8ClampedArray(cols * rows * 4);
    var hw = w / 2, hh = h / 2;
    var corner = clamp(r, 0, Math.min(hw, hh));
    var half = 0.5 / density;
    var at = { distance: 0, x: 0, y: 0 };
    var band = GLOW_REACH + 2 / density;
    for (var row = 0; row < rows; row++) {
      var y = ((row + 0.5) / rows) * h - hh;
      if (hh - Math.abs(y) > band) continue;
      for (var col = 0; col < cols; col++) {
        var x = ((col + 0.5) / cols) * w - hw;
        edgeOf(x, y, hw, hh, corner, n, at);
        var depth = -at.distance;
        if (depth < -half || depth > GLOW_REACH) continue;
        var facing = at.y; // top/bottom catch the light
        if (facing <= 0) continue;
        var inside = Math.max(0, depth);
        var along = inside / RIM_WIDTH;
        var line = along < 1 ? 1 - along ** 1.5 : 0;
        var glow = GLOW * Math.exp(-inside / GLOW_FALL) * (1 - inside / GLOW_REACH);
        var cover = clamp((depth + half) * density, 0, 1);
        var light = shine * facing ** 3 * Math.max(line, glow) * cover;
        // A dark hairline just inside the edge gives the glass a visible
        // outline on LIGHT backgrounds, where a white-only rim disappears.
        var lined = clamp((Math.min(EDGE_WIDTH, depth + half) - Math.max(0, depth - half)) * density, 0, 1);
        var hair = (edgeColour ? edgeColour[3] : 0) * lined * (1 - light) * cover;
        var alpha = light + hair;
        if (alpha <= 0) continue;
        var i = (row * cols + col) * 4;
        for (var c = 0; c < 3; c++) {
          data[i + c] = Math.round((255 * light + (edgeColour ? edgeColour[c] : 0) * hair) / alpha);
        }
        data[i + 3] = Math.round(255 * alpha);
      }
    }
    return { cols: cols, rows: rows, data: data };
  }

  var rimCache = {};

  function rimUrl(shape, shine, lit, density, edgeColour) {
    var key = [shape.width, shape.height, shape.radius, shape.exponent, shine, lit, density,
      edgeColour ? edgeColour.join(",") : ""].join("|");
    if (rimCache[key]) return rimCache[key];
    var map = lit === "along"
      ? alongMap(shape, shine, density, edgeColour)
      : cornerMap(shape, shine, density, edgeColour);
    var canvas = document.createElement("canvas");
    canvas.width = map.cols; canvas.height = map.rows;
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    var img = ctx.createImageData(map.cols, map.rows);
    img.data.set(map.data);
    ctx.putImageData(img, 0, 0);
    var url = canvas.toDataURL();
    rimCache[key] = url;
    return url;
  }

  /* ---- painting ---- */
  var palette = null;
  var registry = []; // { el, observer }

  function isDark(el) {
    if (document.documentElement.getAttribute("data-theme") === "dark") return true;
    if (document.documentElement.getAttribute("data-theme") === "light") return false;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function paint(el) {
    var cfg = el.__lg || {};
    var shape = shapeOf(el, cfg.radius, cfg.squircle);
    if (!shape) return;
    var style = getComputedStyle(el);
    var dark = isDark(el);
    // On light pages a white-only rim is invisible against white glass on a
    // white background. Use a stronger top highlight AND a dark hairline edge
    // (iOS 26 light liquid glass) so the outline actually reads. Dark pages
    // keep the subtle white rim Apple specifies.
    var shine = cfg.shine != null ? cfg.shine : (dark ? 0.16 : 0.5);
    var edgeColour = dark
      ? [255, 255, 255, 0.42]  // dark page: bright hairline
      : [34, 38, 52, 0.68];   // light page: dark hairline for contrast
    var lit = cfg.lit || "corner";
    var density = Math.min(global.devicePixelRatio || 1, 3);
    var url = rimUrl(shape, shine, lit, density, edgeColour);
    if (!url) return;
    el.style.setProperty("--lg-rim", 'url("' + url + '")');
    el.setAttribute("data-lg-rim", "");
    el.style.setProperty("--lg-shine", String(shine));
  }

  function readConfig(el) {
    var cfg = {};
    var s = el.getAttribute("data-lg-shine");
    if (s != null && !isNaN(parseFloat(s))) cfg.shine = clamp(parseFloat(s), 0, 1);
    var lit = el.getAttribute("data-lg-lit");
    if (lit === "along" || lit === "corner") cfg.lit = lit;
    var r = el.getAttribute("data-lg-radius");
    if (r != null && !isNaN(parseFloat(r))) cfg.radius = parseFloat(r);
    cfg.squircle = el.hasAttribute("data-lg-squircle");
    return cfg;
  }

  function watch(el) {
    if (el.__lgObserver) return;
    var ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(function () { paint(el); }) : null;
    if (ro) { ro.observe(el); el.__lgObserver = ro; }
  }

  function attach(el) {
    if (el.__lgAttached) return;
    el.__lgAttached = true;
    // The CSS material is scoped to [data-liquid-glass]; make sure any
    // element attached via init(selectors) carries the hook.
    if (!el.hasAttribute(MARK)) el.setAttribute(MARK, "");
    el.__lg = readConfig(el);
    // Interactive glass: pointer-following light via --lg-x / --lg-y
    if (el.hasAttribute("data-lg-interactive") || el.matches("button, a, .nav-cta, .social-btn, .nav-links a")) {
      el.addEventListener("pointermove", function (e) {
        var b = el.getBoundingClientRect();
        el.style.setProperty("--lg-x", (((e.clientX - b.left) / b.width) * 100).toFixed(1) + "%");
        el.style.setProperty("--lg-y", (((e.clientY - b.top) / b.height) * 100).toFixed(1) + "%");
      }, { passive: true });
      el.addEventListener("pointerdown", function () { el.setAttribute("data-lg-pressed", ""); });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
        el.addEventListener(evt, function () { el.removeAttribute("data-lg-pressed"); });
      });
    }
    paint(el);
    watch(el);
    registry.push(el);
  }

  var themeMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  if (themeMedia && themeMedia.addEventListener) {
    themeMedia.addEventListener("change", function () { registry.forEach(paint); });
  }

  var api = {
    /** Paint all matching elements now. */
    init: function (opts) {
      opts = opts || {};
      var selectors = opts.selectors || ["[data-liquid-glass]"];
      var root = opts.root || document;
      var nodes = [];
      selectors.forEach(function (sel) {
        try { root.querySelectorAll(sel).forEach(function (el) { nodes.push(el); }); } catch (e) {}
      });
      // Elements explicitly marked always join.
      root.querySelectorAll("[data-liquid-glass]").forEach(function (el) { if (nodes.indexOf(el) === -1) nodes.push(el); });
      nodes.forEach(attach);
      return api;
    },
    /** Attach a single element. */
    observe: function (el) { if (el) { if (!el.hasAttribute(MARK)) el.setAttribute(MARK, ""); attach(el); } return api; },
    /** Repaint everything (e.g. after theme change). */
    refresh: function () { registry.forEach(paint); return api; },
    /** Drop caches and detach. */
    destroy: function () {
      registry.forEach(function (el) { if (el.__lgObserver) { el.__lgObserver.disconnect(); delete el.__lgObserver; } });
      registry = []; rimCache = {}; return api;
    },
    version: "1.0.0"
  };

  global.liquidGlass = api;

  // Auto-init on DOM ready for elements explicitly marked data-liquid-glass.
  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }
  ready(function () {
    try { api.init({ selectors: ["[data-liquid-glass]"] }); } catch (e) {}
  });
})(window);
