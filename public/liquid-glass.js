(() => {
  // public/liquid-glass-engine.js
  var NS = "http://www.w3.org/2000/svg";
  var XLINK = "http://www.w3.org/1999/xlink";
  var NEUTRAL = 128;
  var MAP_CACHE_SIZE = 48;
  var DEFAULTS = Object.freeze({
    // Lens rectangle in CSS px, relative to the filtered element's border box.
    x: 0,
    y: 0,
    width: 120,
    height: 64,
    radius: 32,
    // Optics.
    refraction: 18,
    // maximum bend at the rim, CSS px
    bezel: 0.6,
    // curved rim width as a fraction of the lens half-size (min side); 1 = full dome
    curvature: 4,
    // rim profile exponent: 2 = circular, 4 = squircle-like, higher = steeper rim
    ior: 1.5,
    // index of refraction; shapes how quickly the bend fades from the rim inward
    invert: false,
    // false = convex lens (magnifies), true = concave (content pushed outward)
    chroma: 0.12,
    // colour fringe; blue bends (1 + chroma)x as far as red. 0 skips the extra passes
    blur: 0,
    // frost, CSS px
    specular: 0.45,
    // rim highlight 0..1. 0 skips the pass
    specularWidth: 2,
    // rim highlight width, CSS px
    lightAngle: -120,
    // degrees; 0 = light from the right, -90 = from the top. The lit rim is brightest, the far rim reflects dimly
    mapScale: 0
    // map pixels per CSS px; 0 = devicePixelRatio capped at 2
  });
  var MAP_KEYS = ["width", "height", "radius", "bezel", "curvature", "ior", "invert", "specular", "specularWidth", "lightAngle"];
  var engine = detectEngine();
  function detectEngine() {
    var _a;
    if (typeof navigator === "undefined") return "unknown";
    const brands = (_a = navigator.userAgentData) == null ? void 0 : _a.brands;
    if (brands == null ? void 0 : brands.some((b) => /Chromium/.test(b.brand))) return "blink";
    const ua = navigator.userAgent;
    if (/Firefox\//.test(ua)) return "gecko";
    if (/AppleWebKit\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua)) return "webkit";
    return /Chrome\//.test(ua) ? "blink" : "unknown";
  }
  var profileCache = /* @__PURE__ */ new Map();
  function profileTable(curvature, ior) {
    const key = `${curvature}|${ior}`;
    let table = profileCache.get(key);
    if (table) return table;
    const N = 512;
    table = new Float32Array(N + 1);
    let max = 0;
    for (let i = 0; i <= N; i++) {
      const s = Math.min(i / N, 1 - 1e-6);
      const a = Math.pow(1 - s, curvature);
      const slope = Math.pow(1 - s, curvature - 1) * Math.pow(Math.max(1 - a, 1e-9), 1 / curvature - 1);
      const theta = Math.atan(slope);
      const refracted = Math.asin(Math.sin(theta) / ior);
      const bend = Math.tan(theta - refracted);
      table[i] = bend;
      if (bend > max) max = bend;
    }
    for (let i = 0; i <= N; i++) table[i] /= max || 1;
    table[N] = 0;
    profileCache.set(key, table);
    return table;
  }
  function renderLensMap(options = {}, scale = 1) {
    const p = { ...DEFAULTS, ...options };
    const w = Math.max(2, Math.round(p.width * scale));
    const h = Math.max(2, Math.round(p.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(w, h);
    const px = image.data;
    const sx = p.width / w;
    const sy = p.height / h;
    const hw = p.width / 2;
    const hh = p.height / 2;
    const r = Math.max(0, Math.min(p.radius, hw, hh));
    const bezel = Math.max(0.5, p.bezel * Math.min(hw, hh));
    const table = profileTable(p.curvature, p.ior);
    const N = table.length - 1;
    const rimWidth = Math.max(0.5, p.specularWidth);
    const aa = Math.max(sx, sy);
    const angle = p.lightAngle * Math.PI / 180;
    const lx = Math.cos(angle);
    const ly = Math.sin(angle);
    const dir = p.invert ? -1 : 1;
    const qw = Math.ceil(w / 2);
    const qh = Math.ceil(h / 2);
    for (let j = 0; j < qh; j++) {
      const y = (j + 0.5) * sy - hh;
      for (let i = 0; i < qw; i++) {
        const x = (i + 0.5) * sx - hw;
        const qx = -x - (hw - r);
        const qy = -y - (hh - r);
        const ox = Math.max(qx, 0);
        const oy = Math.max(qy, 0);
        const corner = Math.hypot(ox, oy);
        const dist = corner + Math.min(Math.max(qx, qy), 0) - r;
        const alpha = Math.min(1, Math.max(0, 0.5 - dist / aa));
        if (alpha <= 0) continue;
        let nx;
        let ny;
        if (qx > 0 && qy > 0) {
          nx = ox / corner;
          ny = oy / corner;
        } else if (qx > qy) {
          nx = 1;
          ny = 0;
        } else {
          nx = 0;
          ny = 1;
        }
        const inset = Math.max(0, -dist);
        const s = inset / bezel;
        const m = s >= 1 ? 0 : table[Math.min(N, Math.round(s * N))];
        const bx = Math.round(127 * m * nx * dir);
        const by = Math.round(127 * m * ny * dir);
        const crisp = Math.max(0, 1 - inset / rimWidth);
        const glow = Math.max(0, 1 - inset / (rimWidth * 5));
        const rim = p.specular * (crisp * crisp + 0.3 * glow * glow);
        const a = Math.round(alpha * 255);
        const i2 = w - 1 - i;
        const j2 = h - 1 - j;
        write(px, (j * w + i) * 4, NEUTRAL + bx, NEUTRAL + by, rimLight(rim, -nx * lx - ny * ly), a);
        if (i2 !== i) write(px, (j * w + i2) * 4, NEUTRAL - bx, NEUTRAL + by, rimLight(rim, nx * lx - ny * ly), a);
        if (j2 !== j) write(px, (j2 * w + i) * 4, NEUTRAL + bx, NEUTRAL - by, rimLight(rim, -nx * lx + ny * ly), a);
        if (i2 !== i && j2 !== j) write(px, (j2 * w + i2) * 4, NEUTRAL - bx, NEUTRAL - by, rimLight(rim, nx * lx + ny * ly), a);
      }
    }
    ctx.putImageData(image, 0, 0);
    return { canvas, width: w, height: h, scale };
  }
  function rimLight(rim, facing) {
    const shade = 0.12 + 0.88 * (facing > 0 ? facing : -0.4 * facing);
    return NEUTRAL + Math.round(127 * Math.min(1, rim * shade));
  }
  function write(px, o, r, g, b, a) {
    px[o] = r;
    px[o + 1] = g;
    px[o + 2] = b;
    px[o + 3] = a;
  }
  var mapCache = /* @__PURE__ */ new Map();
  function mapKeyOf(p, scale) {
    return MAP_KEYS.map((k) => p[k]).join("|") + "|" + scale;
  }
  function lensMap(p, scale, key) {
    let entry = mapCache.get(key);
    if (entry) {
      mapCache.delete(key);
    } else {
      const url = renderLensMap(p, scale).canvas.toDataURL("image/png");
      entry = { key, url, decoded: false, ready: null };
      const img = new Image();
      img.src = url;
      entry.ready = img.decode().catch(() => {
      }).then(() => {
        entry.decoded = true;
      });
      if (mapCache.size >= MAP_CACHE_SIZE) mapCache.delete(mapCache.keys().next().value);
    }
    mapCache.set(key, entry);
    return entry;
  }
  var svgRoot = null;
  function defsNode() {
    if (svgRoot == null ? void 0 : svgRoot.isConnected) return svgRoot.firstChild;
    svgRoot = document.createElementNS(NS, "svg");
    svgRoot.setAttribute("aria-hidden", "true");
    svgRoot.setAttribute("width", "0");
    svgRoot.setAttribute("height", "0");
    svgRoot.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    svgRoot.appendChild(document.createElementNS(NS, "defs"));
    document.body.appendChild(svgRoot);
    return svgRoot.firstChild;
  }
  function node(name, attrs) {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  var CHANNELS = [
    "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
    "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
    "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
  ];
  function buildGraph(filter, p) {
    filter.replaceChildren();
    const lensRect = [];
    const add = (name, attrs, inLens) => {
      const n = node(name, attrs);
      filter.appendChild(n);
      if (inLens) lensRect.push(n);
      return n;
    };
    add("feFlood", { "flood-color": "rgb(128,128,128)", "flood-opacity": "1", result: "neutral" }, true);
    const image = add("feImage", { preserveAspectRatio: "none", result: "lensShape" }, true);
    add("feComposite", { in: "lensShape", in2: "neutral", operator: "over", result: "map" }, true);
    const aspect = engine === "webkit" ? add("feColorMatrix", { in: "map", type: "matrix", result: "bend" }, true) : null;
    const bendMap = aspect ? "bend" : "map";
    let source = "SourceGraphic";
    let blur = null;
    if (p.blur > 0) {
      blur = add("feGaussianBlur", { in: "SourceGraphic", result: "frosted" });
      source = "frosted";
    }
    const displace = [];
    if (p.chroma > 0) {
      CHANNELS.forEach((values, i) => {
        displace.push(add("feDisplacementMap", { in: source, in2: bendMap, xChannelSelector: "R", yChannelSelector: "G" }, true));
        add("feColorMatrix", { type: "matrix", values, result: `ch${i}` }, true);
      });
      add("feComposite", { in: "ch0", in2: "ch1", operator: "arithmetic", k1: 0, k2: 1, k3: 1, k4: 0, result: "rg" }, true);
      add("feComposite", { in: "rg", in2: "ch2", operator: "arithmetic", k1: 0, k2: 1, k3: 1, k4: 0, result: "refracted" }, true);
    } else {
      displace.push(
        add("feDisplacementMap", { in: source, in2: bendMap, xChannelSelector: "R", yChannelSelector: "G", result: "refracted" }, true)
      );
    }
    let lit = "refracted";
    if (p.specular > 0) {
      add("feColorMatrix", { in: "map", type: "matrix", values: `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 2 0 ${-(2 * NEUTRAL) / 255}`, result: "rim" }, true);
      add("feComposite", { in: "rim", in2: "refracted", operator: "arithmetic", k1: 0, k2: 1, k3: 1, k4: 0, result: "lit" }, true);
      lit = "lit";
    }
    add("feComposite", { in: lit, in2: "lensShape", operator: "in", result: "lens" }, true);
    add("feComposite", { in: "SourceGraphic", in2: "lensShape", operator: "out", result: "outside" });
    add("feComposite", { in: "lens", in2: "outside", operator: "over" });
    return { image, aspect, blur, displace, lensRect };
  }
  function bendScale(px, w, h) {
    if (engine === "webkit") {
      const m = Math.min(w, h);
      return { scale: 2 * px / m, kx: m / w, ky: m / h };
    }
    if (engine === "gecko") return { scale: 2 * px / Math.sqrt((w * w + h * h) / 2), kx: 1, ky: 1 };
    return { scale: 2 * px / w, kx: 1, ky: 1 };
  }
  function setRect(n, x, y, w, h) {
    n.setAttribute("x", x);
    n.setAttribute("y", y);
    n.setAttribute("width", w);
    n.setAttribute("height", h);
  }
  var uid = 0;
  function createGlass(target, options = {}) {
    var _a, _b;
    const base = `lg${++uid}`;
    const mode = (_a = options.mode) != null ? _a : "content";
    const fallback = (_b = options.fallback) != null ? _b : "none";
    const p = { ...DEFAULTS, ...pick(options) };
    const flags = { fit: !!options.fit, clip: !!options.clip, sync: !!options.sync, hidden: !!options.hidden };
    const useBackdropURL = mode === "backdrop" && engine === "blink";
    const active = mode !== "backdrop" || useBackdropURL;
    if (!active) {
      target.style.backdropFilter = fallback;
      target.style.webkitBackdropFilter = fallback;
    }
    const filter = node("filter", {
      filterUnits: "objectBoundingBox",
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      primitiveUnits: "objectBoundingBox",
      // sRGB keeps 128 meaning "no bend"; the default linearRGB would shift every pixel.
      "color-interpolation-filters": "sRGB"
    });
    if (active) defsNode().appendChild(filter);
    let graph = null;
    let structure = "";
    let wanted = "";
    let requested = 0;
    let shown = { key: "", seq: -1 };
    let version = 0;
    let frame = 0;
    let settleTimers = [];
    let destroyed = false;
    let box = { width: target.offsetWidth, height: target.offsetHeight };
    const observer = active ? new ResizeObserver(() => {
      box = { width: target.offsetWidth, height: target.offsetHeight };
      schedule();
    }) : null;
    observer == null ? void 0 : observer.observe(target);
    function settle() {
      settleTimers.forEach(clearTimeout);
      settleTimers = [60, 250].map((ms) => setTimeout(schedule, ms));
    }
    function show(entry, seq) {
      if (seq <= shown.seq || !graph) return false;
      graph.image.setAttribute("href", entry.url);
      graph.image.setAttributeNS(XLINK, "xlink:href", entry.url);
      shown = { key: entry.key, seq };
      settle();
      return true;
    }
    function flush() {
      frame = 0;
      if (destroyed || !active) return;
      if (flags.hidden) {
        if (useBackdropURL) target.style.backdropFilter = "";
        else target.style.filter = "";
        if (flags.clip) target.style.clipPath = "inset(50%)";
        return;
      }
      const W = box.width;
      const H = box.height;
      if (W < 1 || H < 1) return;
      if (flags.fit) {
        p.x = 0;
        p.y = 0;
        p.width = W;
        p.height = H;
      }
      if (p.width < 1 || p.height < 1) return;
      const s = `${p.chroma > 0}|${p.blur > 0}|${p.specular > 0}`;
      if (s !== structure) {
        graph = buildGraph(filter, p);
        structure = s;
        shown = { key: "", seq: -1 };
        wanted = "";
      }
      const dpr = window.devicePixelRatio || 1;
      const scale = p.mapScale > 0 ? p.mapScale : Math.min(dpr, 2);
      const snap = (v) => Math.round(v * dpr) / dpr;
      const x = snap(p.x);
      const y = snap(p.y);
      const w = snap(p.width);
      const h = snap(p.height);
      const key = mapKeyOf(p, scale);
      if (wanted !== key) {
        wanted = key;
        const entry = lensMap(p, scale, key);
        const seq = ++requested;
        if (entry.decoded) show(entry, seq);
        else entry.ready.then(() => !destroyed && show(entry, seq) && schedule());
      }
      if (flags.clip) {
        const r = Math.min(p.radius, w / 2, h / 2);
        target.style.clipPath = `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px round ${r}px)`;
      }
      if (!shown.key) return;
      for (const n of graph.lensRect) setRect(n, x / W, y / H, w / W, h / H);
      const { scale: k, kx, ky } = bendScale(p.refraction, W, H);
      const scales = graph.displace.length === 3 ? [k, k * (1 + p.chroma / 2), k * (1 + p.chroma)] : [k];
      graph.displace.forEach((n, i) => n.setAttribute("scale", scales[i]));
      if (graph.aspect) {
        graph.aspect.setAttribute("values", `${kx} 0 0 0 ${(1 - kx) / 2}  0 ${ky} 0 0 ${(1 - ky) / 2}  0 0 1 0 0  0 0 0 1 0`);
      }
      if (graph.blur) {
        graph.blur.setAttribute("stdDeviation", `${p.blur / W} ${p.blur / H}`);
        const pad = Math.ceil(p.refraction * (1 + p.chroma) + 3 * p.blur);
        setRect(graph.blur, (x - pad) / W, (y - pad) / H, (w + 2 * pad) / W, (h + 2 * pad) / H);
      }
      filter.id = `${base}-v${++version}`;
      const ref = `url(#${filter.id})`;
      if (useBackdropURL) target.style.backdropFilter = ref;
      else target.style.filter = ref;
    }
    function schedule() {
      if (flags.sync) flush();
      else if (!frame) frame = requestAnimationFrame(flush);
    }
    schedule();
    return {
      /** Merge new lens geometry / optics. Moving the lens never regenerates the map. */
      update(next = {}) {
        const changes = pick(next);
        const hidden = next.hidden === void 0 ? flags.hidden : !!next.hidden;
        if (hidden === flags.hidden && Object.keys(changes).every((k) => changes[k] === p[k])) return;
        Object.assign(p, changes);
        flags.hidden = hidden;
        schedule();
      },
      /** Apply pending changes now (e.g. before measuring or taking a screenshot). */
      flush() {
        if (frame) cancelAnimationFrame(frame);
        flush();
      },
      get params() {
        return { ...p };
      },
      get filterId() {
        return filter.id;
      },
      destroy() {
        destroyed = true;
        if (frame) cancelAnimationFrame(frame);
        settleTimers.forEach(clearTimeout);
        observer == null ? void 0 : observer.disconnect();
        filter.remove();
        target.style.filter = "";
        target.style.backdropFilter = "";
        target.style.webkitBackdropFilter = "";
        if (flags.clip) target.style.clipPath = "";
      }
    };
  }
  function pick(o) {
    const out = {};
    for (const k in DEFAULTS) if (o[k] !== void 0) out[k] = o[k];
    return out;
  }
  var reducedMotion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  // public/liquid-refraction-entry.js
  (function() {
    "use strict";
    var DONE = "data-lg-refract";
    var MARK = "data-liquid-glass";
    var COPY = "lg-refract-copy";
    var VCLASS = "lg-refract-video";
    var BUTTONS = "button:not(.filter-btn), .btn, .nav-cta, .nav-toggle, .lang-picker__btn, .lang-switch";
    var copies = [];
    var optics = [];
    var listening = false;
    var watching = false;
    var master = null;
    var videoSrc = null;
    var VW = 0, VH = 0;
    var useWebGL = false;
    var GO = null;
    function cssVar(name) {
      return (getComputedStyle(document.documentElement).getPropertyValue(name) || "").trim();
    }
    function stripQuotes(s) {
      return s.replace(/^["']|["']$/g, "");
    }
    function resolveVideoSrc() {
      var copyVar = cssVar("--lg-video-copy");
      if (copyVar) return stripQuotes(copyVar);
      var full = cssVar("--lg-video");
      if (full) return stripQuotes(full);
      return "/PC-on-iPhone-Website/wallpaper-anim-small.webm";
    }
    function ensureMaster() {
      master = document.querySelector(".lg-bg-video");
      if (master) return master;
      master = document.createElement("video");
      master.className = "lg-bg-video";
      master.setAttribute("aria-hidden", "true");
      master.setAttribute("data-glisse-backdrop", "");
      master.muted = true;
      master.loop = true;
      master.autoplay = true;
      master.playsInline = true;
      var base = stripQuotes(cssVar("--lg-video")) || "/PC-on-iPhone-Website/wallpaper-anim.webm";
      var s2 = document.createElement("source");
      s2.src = base.replace(/\.webm$/, ".mp4");
      s2.type = "video/mp4";
      master.appendChild(s2);
      var s = document.createElement("source");
      s.src = base;
      s.type = "video/webm";
      master.appendChild(s);
      var parent = document.body || document.documentElement;
      parent.insertBefore(master, parent.firstChild);
      return master;
    }
    function playQuietly(v) {
      try {
        var p = v.play();
        if (p && p.catch) p.catch(function() {
        });
      } catch (e) {
      }
    }
    function coverMetrics(vw, vh) {
      var s = Math.max(vw / VW, vh / VH);
      return { w: VW * s, h: VH * s, ox: (vw - VW * s) / 2, oy: (vh - VH * s) / 2 };
    }
    function measureVideo() {
      videoSrc = resolveVideoSrc();
      if (!VW || !VH) {
        var probe = document.createElement("video");
        probe.preload = "auto";
        probe.muted = true;
        probe.onloadedmetadata = function() {
          VW = probe.videoWidth || 780;
          VH = probe.videoHeight || 1688;
          sync();
          activateOptics();
        };
        probe.onerror = function() {
          VW = 780;
          VH = 1688;
          sync();
          activateOptics();
        };
        probe.src = videoSrc;
      } else {
        activateOptics();
      }
      sync();
    }
    function sync() {
      if (!VW || !VH) return;
      var vw = window.innerWidth, vh = window.innerHeight;
      if (master && master.getBoundingClientRect) {
        var mr = master.getBoundingClientRect();
        if (mr.width > 0 && mr.height > 0) {
          vw = mr.width;
          vh = mr.height;
        }
      }
      var met = coverMetrics(vw, vh);
      for (var i = 0; i < copies.length; i++) {
        var rec = copies[i];
        if (!rec.el.isConnected) continue;
        var r = rec.el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        var v = rec.video;
        v.style.width = met.w + "px";
        v.style.height = met.h + "px";
        v.style.left = met.ox - r.left + "px";
        v.style.top = met.oy - r.top + "px";
      }
    }
    var lastSync = 0;
    function tick(now) {
      if (master && !master.paused && master.readyState >= 2 && !useWebGL) {
        var t = master.currentTime;
        if (now - lastSync > 50) {
          for (var i = 0; i < copies.length; i++) {
            var v = copies[i].video;
            if (v.readyState >= 2 && Math.abs(v.currentTime - t) > 0.05) {
              try {
                v.currentTime = t;
              } catch (e) {
              }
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
      window.addEventListener("scroll", sync, { passive: true });
      window.addEventListener("resize", sync);
      requestAnimationFrame(tick);
    }
    function activateOptics() {
      if (!useWebGL || !GO) return;
      for (var i = 0; i < optics.length; i++) {
        var rec = optics[i];
        if (rec.active) continue;
        try {
          rec.lens.setActive(true);
          rec.active = true;
        } catch (e) {
          try {
            console.warn("[liquid-glass] optic lens activate failed:", e && e.message);
          } catch (_) {
          }
        }
      }
    }
    function enhanceWebGL(el, strong) {
      try {
        var tune = {
          depth: strong ? 0.42 : 0.34,
          bend: strong ? 0.85 : 0.7,
          dispersion: 0.55,
          blur: 0,
          zoom: 1.05,
          saturate: 1.35,
          rim: 0.16
        };
        var optic = { tune };
        if (GO.createDrawnLens && GO.drawsLens && GO.drawsLens()) {
          optic.instead = function() {
            return GO.createDrawnLens(el, master, GO.GLASS);
          };
        }
        var lens = GO.createOpticLens(el, master, GO.GLASS, optic);
        optics.push({ el, lens, active: false });
        el.__lgGlass = lens;
        if (master && master.readyState >= 2) {
          lens.setActive(true);
          optics[optics.length - 1].active = true;
        }
      } catch (e) {
        try {
          console.warn("[liquid-glass] optic lens skipped:", e && e.message);
        } catch (_) {
        }
      }
    }
    function enhanceSVG(el, radius, strong) {
      var copy = document.createElement("div");
      copy.className = COPY;
      copy.setAttribute("aria-hidden", "true");
      var v = document.createElement("video");
      v.className = VCLASS;
      v.setAttribute("aria-hidden", "true");
      v.muted = true;
      v.loop = true;
      v.autoplay = true;
      v.playsInline = true;
      v.preload = "auto";
      v.src = videoSrc || resolveVideoSrc();
      copy.appendChild(v);
      el.insertBefore(copy, el.firstChild);
      playQuietly(v);
      copies.push({ el, copy, video: v });
      try {
        var glass = createGlass(copy, {
          mode: "content",
          fit: true,
          radius,
          refraction: strong ? 30 : 22,
          bezel: 0.7,
          curvature: 4,
          chroma: 0.1,
          blur: 0,
          specular: 0.35,
          fallback: "none"
        });
        el.__lgGlass = glass;
      } catch (e) {
        try {
          console.warn("[liquid-glass] refraction skipped:", e && e.message);
        } catch (_) {
        }
      }
      sync();
    }
    function bindPress(el) {
      if (el.__lgBound) return;
      el.__lgBound = true;
      el.addEventListener("pointermove", function(e) {
        var r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        el.style.setProperty("--lg-x", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
        el.style.setProperty("--lg-y", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
      }, { passive: true });
      var down = function(e) {
        if (e.button === void 0 || e.button <= 0) el.setAttribute("data-lg-pressed", "");
      };
      var up = function() {
        el.removeAttribute("data-lg-pressed");
      };
      el.addEventListener("pointerdown", down, { passive: true });
      el.addEventListener("pointerup", up, { passive: true });
      el.addEventListener("pointercancel", up, { passive: true });
      el.addEventListener("pointerleave", up, { passive: true });
    }
    function waitForLayout(el) {
      if (el.__lgWait) return;
      el.__lgWait = true;
      var retry = function() {
        if (!el.offsetWidth || !el.offsetHeight) return;
        el.__lgWait = false;
        if (el.__lgRO) {
          try {
            el.__lgRO.disconnect();
          } catch (e) {
          }
          el.__lgRO = null;
        }
        enhance(el);
      };
      if (window.ResizeObserver) {
        try {
          el.__lgRO = new ResizeObserver(retry);
          el.__lgRO.observe(el);
          return;
        } catch (e) {
        }
      }
      window.addEventListener("resize", retry);
      el.__lgRetry = retry;
    }
    function enhance(el) {
      if (!el || el.hasAttribute(DONE) || el.__lgRefract) return;
      if (!el.hasAttribute(MARK)) el.setAttribute(MARK, "");
      var isButton = false;
      try {
        isButton = el.matches(BUTTONS);
      } catch (e) {
      }
      if (isButton) {
        if (!el.hasAttribute("data-lg-interactive")) el.setAttribute("data-lg-interactive", "");
        bindPress(el);
      }
      if (!el.offsetWidth || !el.offsetHeight) {
        waitForLayout(el);
        return;
      }
      el.__lgRefract = true;
      var cs = getComputedStyle(el);
      var radius = parseFloat(cs.borderTopLeftRadius) || 22;
      var strong = el.hasAttribute("data-lg-refract-strong");
      if (useWebGL) enhanceWebGL(el, strong);
      else enhanceSVG(el, radius, strong);
      el.setAttribute(DONE, "");
      startListening();
    }
    function enhanceMatches(root) {
      if (!root || root.nodeType !== 1) return;
      try {
        if (root.matches(BUTTONS)) enhance(root);
        var list = root.querySelectorAll(BUTTONS);
        for (var i = 0; i < list.length; i++) enhance(list[i]);
      } catch (e) {
      }
    }
    function watchDynamic() {
      if (watching || !window.MutationObserver) return;
      watching = true;
      try {
        var mo = new MutationObserver(function(muts) {
          for (var i = 0; i < muts.length; i++) {
            var added = muts[i].addedNodes;
            for (var j = 0; j < added.length; j++) {
              if (added[j].nodeType === 1) enhanceMatches(added[j]);
            }
          }
        });
        mo.observe(document.documentElement || document.body, { childList: true, subtree: true });
      } catch (e) {
      }
    }
    function init(opts) {
      opts = opts || {};
      GO = window.GlisseOptics || null;
      useWebGL = !!(GO && typeof GO.createOpticLens === "function" && GO.drawsGlass());
      ensureMaster();
      master.setAttribute("data-glisse-backdrop", "");
      playQuietly(master);
      try {
        master.addEventListener("playing", function() {
          for (var i = 0; i < copies.length; i++) playQuietly(copies[i].video);
          activateOptics();
        });
        master.addEventListener("loadeddata", activateOptics);
        master.addEventListener("canplay", activateOptics);
        master.addEventListener("timeupdate", activateOptics);
      } catch (e) {
      }
      var sels = (opts.selectors || [MARK]).slice();
      if (sels.indexOf(BUTTONS) < 0) sels.push(BUTTONS);
      sels.forEach(function(s) {
        try {
          document.querySelectorAll(s).forEach(enhance);
        } catch (e) {
        }
      });
      try {
        document.querySelectorAll("[" + MARK + "]").forEach(enhance);
      } catch (e) {
      }
      measureVideo();
      sync();
      watchDynamic();
    }
    var api = { init, enhance, sync };
    window.liquidRefraction = api;
    window.liquidGlass = api;
  })();
})();
