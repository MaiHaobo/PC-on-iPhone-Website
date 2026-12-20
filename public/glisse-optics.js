"use strict";
var GlisseOptics = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ../../tmp/glisse-src/bridge2.js
  var bridge2_exports = {};
  __export(bridge2_exports, {
    GLASS: () => GLASS,
    createDrawnLens: () => createDrawnLens,
    createOpticLens: () => createOpticLens,
    depthOf: () => depthOf,
    drawsGlass: () => drawsGlass,
    drawsLens: () => drawsLens,
    drawsWhole: () => drawsWhole,
    shapeOf: () => shapeOf,
    tuning: () => tuning
  });

  // ../../tmp/glisse-src/src/internal/lens.ts
  var clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  var erf = (x) => Math.tanh(1.7724538509 * x);
  function squarer(x, y, radius, exponent, edge) {
    const most = Math.max(x, y);
    const across = x / most;
    const down = y / most;
    const level = most * (across ** exponent + down ** exponent) ** (1 / exponent);
    const nx = across ** (exponent - 1);
    const ny = down ** (exponent - 1);
    const length = Math.hypot(nx, ny);
    const slope2 = length / (level / most) ** (exponent - 1);
    const depth = radius - level;
    const eased = depth > 0 ? slope2 + (1 - slope2) * depth / radius : slope2;
    edge.distance = -Math.min(radius, depth / eased);
    edge.x = nx / length;
    edge.y = ny / length;
  }
  function edgeOf(x, y, halfWidth, halfHeight, radius, exponent, edge) {
    const qx = Math.abs(x) - halfWidth + radius;
    const qy = Math.abs(y) - halfHeight + radius;
    if (qx > 0 && qy > 0) {
      if (exponent === 2 || radius <= 0) {
        const length = Math.hypot(qx, qy);
        edge.distance = length - radius;
        edge.x = qx / length;
        edge.y = qy / length;
      } else squarer(qx, qy, radius, exponent, edge);
    } else if (qx > qy) {
      edge.distance = qx - radius;
      edge.x = 1;
      edge.y = 0;
    } else {
      edge.distance = qy - radius;
      edge.x = 0;
      edge.y = 1;
    }
  }
  var measured = { distance: 0, x: 0, y: 0 };
  function distance(x, y, halfWidth, halfHeight, radius, exponent = 2) {
    if (exponent !== 2) {
      edgeOf(x, y, halfWidth, halfHeight, radius, exponent, measured);
      return measured.distance;
    }
    const qx = Math.abs(x) - halfWidth + radius;
    const qy = Math.abs(y) - halfHeight + radius;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
  }
  function outline({ width, height, radius, exponent = 2 }) {
    let path = "";
    const corners = [
      [width - radius, radius, 1, -1],
      [width - radius, height - radius, 1, 1],
      [radius, height - radius, -1, 1],
      [radius, radius, -1, -1]
    ];
    corners.forEach(([x, y, across, down], corner) => {
      for (let step = 0; step <= 32; step++) {
        const angle = (corner % 2 ? step : 32 - step) / 32 * (Math.PI / 2);
        const [u, v] = [Math.cos(angle) ** (2 / exponent), Math.sin(angle) ** (2 / exponent)];
        path += `${path ? "L" : "M"}${(x + across * radius * u).toFixed(2)} ${(y + down * radius * v).toFixed(2)}`;
      }
    });
    return `${path}Z`;
  }
  function arc(sag, half) {
    const radius = (half * half + sag * sag) / (2 * sag);
    let sum = 0;
    for (let i = 0; i <= 200; i++) {
      const x = i / 200 * half;
      const slope2 = x / Math.sqrt(radius * radius - x * x);
      sum += i === 0 || i === 200 ? slope2 / 2 : slope2;
    }
    const mean = sum / 200;
    return { radius, scale: mean > 0 ? 0.5 / mean : 1 };
  }
  var slope = (x, { radius, scale }) => {
    const inside = Math.min(x, 0.999 * radius);
    return inside / Math.sqrt(radius * radius - inside * inside) * scale;
  };
  var BEZEL = (() => {
    const samples = new Float32Array(256);
    let most = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = Math.max(4e-3, i / (samples.length - 1));
      const surface = (1 - (1 - t) ** 4) ** 0.25;
      const incident = Math.atan((1 - t) ** 3 / surface ** 3);
      const refracted = Math.asin(Math.sin(incident) / 1.5);
      samples[i] = Math.tan(incident - refracted) * (0.6 + surface);
      most = Math.max(most, samples[i]);
    }
    return samples.map((sample) => sample / most);
  })();
  function bezel(t) {
    const at = clamp(t, 0, 1) * (BEZEL.length - 1);
    const lower = Math.floor(at);
    const a = BEZEL[lower];
    return a + (BEZEL[Math.min(lower + 1, BEZEL.length - 1)] - a) * (at - lower);
  }
  function depthOf({ width, height }, options) {
    const depth = options.depth * (options.relative ? Math.min(width, height) : 1);
    return options.maxDepth === void 0 ? depth : Math.min(depth, options.maxDepth);
  }
  function puller(shape, options) {
    var _a;
    const halfWidth = shape.width / 2;
    const halfHeight = shape.height / 2;
    const radius = clamp(shape.radius, 0, Math.min(halfWidth, halfHeight));
    const exponent = (_a = shape.exponent) != null ? _a : 2;
    const depth = depthOf(shape, options);
    if (options.bezel) {
      const round = clamp(Math.max(radius, depth), 0, Math.min(halfWidth, halfHeight));
      return (x, y, pull) => {
        pull.edge = distance(x, y, halfWidth, halfHeight, radius, exponent);
        pull.x = pull.y = pull.amount = 0;
        if (pull.edge >= 0 || depth <= 0 || -pull.edge >= depth) return;
        const qx = Math.abs(x) - halfWidth + round;
        const qy = Math.abs(y) - halfHeight + round;
        if (qx > 0 && qy > 0) {
          const most = Math.max(qx, qy);
          const towardsX = exponent === 2 ? qx : (qx / most) ** (exponent - 1);
          const towardsY = exponent === 2 ? qy : (qy / most) ** (exponent - 1);
          const length = Math.hypot(towardsX, towardsY);
          pull.x = Math.sign(x) * towardsX / length;
          pull.y = Math.sign(y) * towardsY / length;
        } else if (qx > qy) pull.x = Math.sign(x);
        else pull.y = Math.sign(y);
        pull.amount = bezel(-pull.edge / depth);
      };
    }
    const dome = options.dome * (options.relative ? Math.min(shape.width, shape.height) : 1);
    const { splay } = options;
    const innerWidth2 = Math.max(0, halfWidth - depth);
    const innerHeight2 = Math.max(0, halfHeight - depth);
    const innerRadius = clamp(radius, 0, Math.min(innerWidth2, innerHeight2));
    const ramp = depth > 0 ? 1 / (depth * Math.SQRT2) : 1e6;
    const sag = Math.max(0.01, Math.min(dome, Math.min(halfWidth, halfHeight) - 1));
    const across = dome > 0 ? arc(sag, halfWidth) : null;
    const down = dome > 0 ? arc(sag, halfHeight) : null;
    const reach = 0.5 * Math.min(halfWidth, halfHeight);
    return (x, y, pull) => {
      pull.edge = distance(x, y, halfWidth, halfHeight, radius, exponent);
      pull.x = pull.y = pull.amount = 0;
      if (pull.edge >= 0) return;
      const ax = Math.abs(x);
      const ay = Math.abs(y);
      let dx = across ? Math.sign(x) * slope(ax, across) : clamp(x / halfWidth, -1, 1);
      let dy = down ? Math.sign(y) * slope(ay, down) : clamp(y / halfHeight, -1, 1);
      if (splay < 1 && reach > 0) {
        const keepX = Math.max(0, 1 - (halfHeight - ay) / reach) * (1 - splay);
        const keepY = Math.max(0, 1 - (halfWidth - ax) / reach) * (1 - splay);
        if (keepX > 1e-3 || keepY > 1e-3) {
          const before = Math.hypot(dx, dy);
          dx *= 1 - keepX;
          dy *= 1 - keepY;
          const after2 = Math.hypot(dx, dy);
          if (after2 > 1e-3) {
            dx *= before / after2;
            dy *= before / after2;
          }
        }
      }
      pull.x = dx;
      pull.y = dy;
      pull.amount = 0.5 * (1 + erf(distance(x, y, innerWidth2, innerHeight2, innerRadius, exponent) * ramp));
    };
  }
  var bends = ({ edge, amount }) => Math.min(1, amount * 20, -edge);
  function lensField(shape, options, density) {
    const { width, height } = shape;
    const columns = Math.max(1, Math.round(width * density));
    const rows = Math.max(1, Math.round(height * density));
    const data = new Float32Array(columns * rows * 4);
    const pullAt = puller(shape, options);
    const pull = { edge: 0, x: 0, y: 0, amount: 0 };
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        pullAt((column + 0.5) / columns * width - width / 2, (row + 0.5) / rows * height - height / 2, pull);
        if (pull.edge >= 0) continue;
        const i = (row * columns + column) * 4;
        data[i] = pull.x * pull.amount;
        data[i + 1] = pull.y * pull.amount;
        data[i + 2] = Math.max(0, bends(pull));
        data[i + 3] = clamp(-pull.edge, 0, 1);
      }
    }
    return { columns, rows, data };
  }
  var boxUnits = () => /AppleWebKit\//.test(navigator.userAgent) && !/Chrom(?:e|ium)\//.test(navigator.userAgent);
  var SHAPES = /* @__PURE__ */ new Map([
    ["round", 1],
    ["squircle", 2],
    ["square", Infinity],
    ["bevel", 0],
    ["scoop", -1],
    ["notch", -Infinity]
  ]);
  function squareness(style) {
    var _a;
    const shape = style.getPropertyValue("corner-top-left-shape").trim();
    const named = SHAPES.get(shape);
    if (named !== void 0) return named;
    const k = (_a = /^superellipse\(\s*(.+?)\s*\)$/.exec(shape)) == null ? void 0 : _a[1];
    if (!k) return 1;
    if (k.endsWith("infinity")) return k.startsWith("-") ? -Infinity : Infinity;
    const value = parseFloat(k);
    return Number.isFinite(value) ? value : 1;
  }
  var SQUARE = 10;
  function shapeOf(glass, style = getComputedStyle(glass)) {
    const width = glass.offsetWidth;
    const height = glass.offsetHeight;
    if (!width || !height) return null;
    const corner = style.borderTopLeftRadius;
    const k = squareness(style);
    const radius = k >= SQUARE ? 0 : Math.min(width / 2, height / 2, corner.endsWith("%") ? Math.min(width, height) * parseFloat(corner) / 100 : parseFloat(corner) || 0);
    return k > 1 && radius > 0 ? { width, height, radius, exponent: 2 ** k } : { width, height, radius };
  }
  var REFRACTION = "data-glisse-refraction";
  var flat = (glass) => {
    var _a;
    return ((_a = glass.closest(`[${REFRACTION}]`)) == null ? void 0 : _a.getAttribute(REFRACTION)) === "off";
  };
  function tuning(style, shape, options) {
    var _a;
    const page = parseFloat(style.getPropertyValue("--lg-lens-shine")) || 0;
    const tuned = options.strengthProperty ? parseFloat(style.getPropertyValue(options.strengthProperty)) : NaN;
    const own = page > 0 ? (_a = options.darkStrength) != null ? _a : options.strength : options.strength;
    const strength = Number.isFinite(tuned) ? tuned : own;
    const split2 = options.dispersionProperty ? parseFloat(style.getPropertyValue(options.dispersionProperty)) : NaN;
    const dispersion = Number.isFinite(split2) ? Math.max(0, split2) : options.dispersion;
    const reach = strength * (options.bezel ? depthOf(shape, options) : Math.min(shape.width, shape.height));
    return { reach, dispersion, page };
  }
  function whenIdle(callback) {
    if ("requestIdleCallback" in window) {
      const handle2 = requestIdleCallback(callback, { timeout: 500 });
      return () => cancelIdleCallback(handle2);
    }
    const handle = setTimeout(callback, 50);
    return () => clearTimeout(handle);
  }
  var MASKING = ["image", "position", "size", "repeat", "composite"];
  function mask(element, layers) {
    for (const part of MASKING) {
      element.style.removeProperty(`-webkit-mask-${part}`);
      element.style.removeProperty(`mask-${part}`);
    }
    if (!layers) return;
    const values = { ...layers, repeat: "no-repeat", composite: "exclude" };
    for (const part of MASKING) {
      element.style.setProperty(`-webkit-mask-${part}`, part === "composite" ? "xor" : values[part]);
      element.style.setProperty(`mask-${part}`, values[part]);
    }
  }

  // ../../tmp/glisse-src/src/internal/optics.ts
  var MEDIA = /^(IMG|VIDEO|CANVAS)$/;
  var VERTEX = `#version 300 es
out vec2 st;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  st = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;
  var FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D under;
uniform vec2 size;
uniform float radius;
uniform float curve;
uniform float turn;
uniform float depth;
uniform float bend;
uniform float split;
uniform float zoom;
uniform float soft;
uniform float finest;
uniform vec2 origin;
uniform vec2 span;
uniform float saturation;
uniform float gain;
uniform vec3 light;
uniform vec4 tint;
uniform float backed;
uniform int count;
uniform vec4 boxes[4];
uniform float rounds[4];
uniform float curves[4];
uniform vec4 paints[4];
in vec2 st;
out vec4 colour;

// A coarse level read once shows its texels as blocks. Nine readings a texel
// apart, weighted as a Gaussian, one level finer, are as soft and smooth.
vec3 media(vec2 point, float level) {
  vec2 uv = (origin + point) / span;
  if (level < 0.5) return textureLod(under, uv, level).rgb;
  float finer = max(level - 1.0, 0.0);
  vec2 step_ = exp2(finer) / vec2(textureSize(under, 0));
  vec3 sum = textureLod(under, uv, finer).rgb * 4.0;
  sum += (textureLod(under, uv + vec2(step_.x, 0.0), finer).rgb + textureLod(under, uv - vec2(step_.x, 0.0), finer).rgb +
          textureLod(under, uv + vec2(0.0, step_.y), finer).rgb + textureLod(under, uv - vec2(0.0, step_.y), finer).rgb) * 2.0;
  sum += textureLod(under, uv + step_, finer).rgb + textureLod(under, uv - step_, finer).rgb +
         textureLod(under, uv + vec2(step_.x, -step_.y), finer).rgb + textureLod(under, uv + vec2(-step_.x, step_.y), finer).rgb;
  return sum / 16.0;
}

// The way a corner's curve faces where it passes through a point, the curve
// being x^e + y^e = 1: e is 2 for a circle's and more for a squarer one, as
// CSS's corner-shape has it (see lens.ts). The larger of the two is brought
// to 1 first, as a high power of a small number is nothing at all.
vec2 facing(vec2 at, float e) {
  return normalize(pow(at / max(at.x, at.y), vec2(e - 1.0)));
}

// The point of that curve in line with a point, from the corner's centre.
vec2 onto(vec2 at, float e) {
  float most = max(at.x, at.y);
  return at / (most * pow(pow(at.x / most, e) + pow(at.y / most, e), 1.0 / e));
}

// How far outside a rounded box's edge a point is, given how far past the
// centre of its nearest corner it is, the corner being r across. In a corner
// squarer than a circle's there's no formula for it: from the point of the
// curve it's in line with, it's a few steps along the curve to the nearest.
float outside(vec2 corner, float r, float e) {
  if (e == 2.0 || r <= 0.0 || corner.x <= 0.0 || corner.y <= 0.0)
    return length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - r;
  vec2 at = corner / r;
  vec2 near = onto(at, e);
  for (int i = 0; i < 6; i++) {
    vec2 along = facing(near, e).yx * vec2(-1.0, 1.0);
    near = onto(max(near + along * dot(at - near, along), 1e-6), e);
  }
  return sign(dot(at - near, facing(near, e))) * distance(at, near) * r;
}

// What's under the glass at a point: the media, if there is any, then each
// layer over it, a rounded box of one colour, softened as far as the frost.
vec4 seen(vec2 point, float level) {
  vec4 shown = backed > 0.5 ? vec4(media(point, level), 1.0) : vec4(0.0);
  float feather = max(1.0, exp2(soft) * 0.5);
  for (int i = 0; i < 4; i++) {
    if (i >= count) break;
    float away = outside(abs(point - boxes[i].xy) - boxes[i].zw + rounds[i], rounds[i], curves[i]);
    float cover = clamp(0.5 - away / feather, 0.0, 1.0) * paints[i].a;
    shown = shown * (1.0 - cover) + vec4(paints[i].rgb * cover, cover);
  }
  return shown;
}

void main() {
  vec2 point = st * size;
  vec2 from = point - size * 0.5;
  float edge = outside(abs(from) - size * 0.5 + radius, radius, curve);

  // The way in from the rim, turned smoothly round each corner.
  vec2 round = abs(from) - size * 0.5 + turn;
  vec2 out_ = round.x > 0.0 && round.y > 0.0
    ? sign(from) * (curve == 2.0 ? normalize(round) : facing(round, curve))
    : round.x > round.y ? vec2(sign(from.x), 0.0) : vec2(0.0, sign(from.y));

  float x = clamp(-edge / max(depth, 0.001), 0.0, 1.0);
  float pull = bend * (1.0 - sqrt((2.0 - x) * x));
  vec2 base = size * 0.5 + from / zoom - out_ * pull;
  vec2 spread = out_ * pull * split;
  // What's bent is also squeezed, so it's read a little softer.
  float level = max(0.0, finest + soft);

  vec4 shown;
  if (dot(spread, spread) < 0.04) {
    shown = seen(base, level);
  } else {
    // Read as softly as the readings are apart, so the colours run into each other and don't band.
    float wide = max(level, finest + log2(max(length(spread) / 3.0, 1.0)));
    vec4 a = seen(base + spread, wide);
    vec4 b = seen(base + spread * 0.6667, wide);
    vec4 c = seen(base + spread * 0.3333, wide);
    vec4 d = seen(base, wide);
    vec4 e = seen(base - spread * 0.3333, wide);
    vec4 f = seen(base - spread * 0.6667, wide);
    vec4 g = seen(base - spread, wide);
    shown = vec4(
      (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
      (b.g * 0.3333 + c.g * 0.6667 + d.g + e.g * 0.6667 + f.g * 0.3333) / 3.0,
      (e.b * 0.3333 + f.b * 0.6667 + g.b) * 0.5,
      (a.a + b.a + c.a + d.a + e.a + f.a + g.a) / 7.0
    );
  }

  // Colours are held times their alpha.
  shown.rgb = min(shown.rgb * gain, shown.a);
  float grey = dot(shown.rgb, vec3(0.2126, 0.7152, 0.0722));
  shown.rgb = clamp(mix(vec3(grey), shown.rgb, saturation), 0.0, shown.a);
  shown = shown * (1.0 - tint.a) + vec4(tint.rgb * tint.a, tint.a);

  // The rim catches the light as the system's key and fill highlights do: a
  // fine line along the edge and a soft glow inside it, brightest where they
  // face the light from the upper left and, less, its echo from the lower right.
  if (light.y > 0.0) {
    float line = clamp(1.0 + edge / light.x, 0.0, 1.0);
    float glow = clamp(1.0 + edge / light.z, 0.0, 1.0);
    float key = clamp(dot(out_, vec2(-0.7071, -0.7071)), 0.0, 1.0);
    float fill = clamp(dot(out_, vec2(0.7071, 0.7071)), 0.0, 1.0);
    float lit = light.y * (0.3 + 0.7 * max(key, 0.6 * fill)) * max(line * line, 0.45 * glow * glow);
    shown = shown * (1.0 - lit) + vec4(lit);
  }
  colour = shown * clamp(0.5 - edge, 0.0, 1.0);
}`;
  var UNIFORMS = [
    "size",
    "radius",
    "curve",
    "turn",
    "depth",
    "bend",
    "split",
    "zoom",
    "soft",
    "finest",
    "origin",
    "span",
    "saturation",
    "gain",
    "light",
    "tint",
    "backed",
    "count",
    "boxes",
    "rounds",
    "curves",
    "paints"
  ];
  var shared;
  var losses = 0;
  var made = 0;
  function stage() {
    if (shared !== void 0) return shared;
    shared = null;
    if (typeof document === "undefined") return null;
    try {
      shared = build();
    } catch (e) {
    }
    return shared;
  }
  function build() {
    var _a, _b, _c;
    const canvas = document.createElement("canvas");
    const gl = (_a = canvas.getContext) == null ? void 0 : _a.call(canvas, "webgl2", { antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
    const pen = (_c = (_b = document.createElement("canvas")).getContext) == null ? void 0 : _c.call(_b, "2d", { willReadFrequently: true });
    if (!gl || !pen) return null;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT]
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, "under"), 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.SCISSOR_TEST);
    canvas.addEventListener(
      "webglcontextlost",
      () => {
        if (document.visibilityState !== "hidden") losses = performance.now() - made > 1e4 ? 1 : losses + 1;
        shared = losses > 3 ? null : void 0;
        for (const source of sources.values()) source.texture = null;
      },
      { once: true }
    );
    made = performance.now();
    const blank = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.viewport(0, 0, 1, 1);
    gl.scissor(0, 0, 1, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pen.drawImage(canvas, 0, 0);
    gl.deleteTexture(blank);
    const at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));
    return { canvas, gl, at, largest: Math.min(Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096, 8192), pen };
  }
  var KEPT = 3e4;
  var sources = /* @__PURE__ */ new Map();
  function natural(media) {
    const [width, height] = media instanceof HTMLImageElement ? [media.naturalWidth, media.naturalHeight] : media instanceof HTMLVideoElement ? [media.videoWidth, media.videoHeight] : [media.width, media.height];
    if (!width || !height) return null;
    if (media instanceof HTMLImageElement && !media.complete) return null;
    if (media instanceof HTMLVideoElement && media.readyState < 2) return null;
    return [width, height];
  }
  var showing = ({ media, shot }, frame) => media instanceof HTMLImageElement ? decodedAs(media) : media instanceof HTMLVideoElement ? shot != null ? shot : media.currentTime : frame;
  var decodes = /* @__PURE__ */ new WeakMap();
  function decodedAs(picture) {
    const of = picture.currentSrc || picture.src;
    if (typeof picture.decode !== "function") return of;
    let decode = decodes.get(picture);
    if ((decode == null ? void 0 : decode.of) !== of) {
      const made2 = { of, done: false };
      decodes.set(picture, decode = made2);
      const settle = () => void (made2.done = true);
      picture.decode().then(settle, settle);
    }
    return decode.done ? of : `${of} `;
  }
  function watch(source) {
    const video = source.media;
    if (video instanceof HTMLCanvasElement) return;
    const loaded = () => {
      if (!source.barred) return;
      source.barred = false;
      const again = [...source.again];
      source.again.clear();
      for (const draw of again) draw();
    };
    const event = video instanceof HTMLVideoElement ? "loadeddata" : "load";
    video.addEventListener(event, loaded);
    source.unwatch = () => video.removeEventListener(event, loaded);
    if (!(video instanceof HTMLVideoElement) || !video.requestVideoFrameCallback) return;
    source.shot = 0;
    const next = () => {
      if (!source.held) return;
      source.shot++;
      video.requestVideoFrameCallback(next);
    };
    video.requestVideoFrameCallback(next);
  }
  function refresh(on, source, frame) {
    if (source.barred) return false;
    if (source.frame === frame) return !!source.texture;
    source.frame = frame;
    const { media } = source;
    if (!media.isConnected) return !!source.texture;
    if (media instanceof HTMLCanvasElement) painted = true;
    const own = natural(media);
    if (!own) return !!source.texture;
    const shows = showing(source, frame);
    if (source.texture && shows === source.shows) return true;
    const { gl } = on;
    if (!source.texture) {
      source.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, source.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else gl.bindTexture(gl.TEXTURE_2D, source.texture);
    try {
      const fits = Math.min(1, on.largest / own[0], on.largest / own[1]);
      if (fits < 1) {
        const paper = on.pen.canvas;
        paper.width = Math.floor(own[0] * fits);
        paper.height = Math.floor(own[1] * fits);
        on.pen.drawImage(media, 0, 0, paper.width, paper.height);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
        [source.width, source.height] = [paper.width, paper.height];
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, media);
        [source.width, source.height] = own;
      }
    } catch (e) {
      source.barred = true;
      gl.deleteTexture(source.texture);
      source.texture = null;
      for (const lens of source.lenses) lens.bar();
      return false;
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    source.shows = shows;
    source.version++;
    return true;
  }
  function amountOf(filter, name) {
    var _a;
    const [, amount, percent2] = (_a = new RegExp(`${name}\\(\\s*([\\d.]+)(%?)\\s*\\)`).exec(filter)) != null ? _a : [];
    return amount ? parseFloat(amount) / (percent2 ? 100 : 1) : 1;
  }
  function finishOf(style) {
    const filter = style.getPropertyValue("--lg-filter");
    if (filter.trim()) return { gain: amountOf(filter, "brightness"), saturation: amountOf(filter, "saturate") };
    const gain = parseFloat(style.getPropertyValue("--lg-gain"));
    const saturation = parseFloat(style.getPropertyValue("--lg-saturate"));
    return { gain: Number.isFinite(gain) ? gain : 1, saturation: Number.isFinite(saturation) ? saturation : 1.5 };
  }
  function placed(media, own, style) {
    const box = media.getBoundingClientRect();
    const fit = style.objectFit;
    if (fit === "fill" || !fit) return box;
    const across = box.width / own[0];
    const down = box.height / own[1];
    let scale = fit === "cover" ? Math.max(across, down) : fit === "contain" ? Math.min(across, down) : 1;
    if (fit === "none" || fit === "scale-down") {
      const laid = media.offsetWidth ? box.width / media.offsetWidth : 1;
      scale = fit === "none" ? laid : Math.min(laid, across, down);
    }
    const width = own[0] * scale;
    const height = own[1] * scale;
    const [x = "50%", y = "50%"] = style.objectPosition.split(" ");
    const along = (value, free, laid) => value.endsWith("%") ? free * parseFloat(value) / 100 : (parseFloat(value) || 0) * laid;
    return new DOMRect(
      box.x + along(x, box.width - width, media.offsetWidth ? box.width / media.offsetWidth : 1),
      box.y + along(y, box.height - height, media.offsetHeight ? box.height / media.offsetHeight : 1),
      width,
      height
    );
  }
  var lenses = /* @__PURE__ */ new Set();
  var ticking = 0;
  var frames = 0;
  var painted = false;
  var LATER = -1;
  var after;
  function later() {
    if (!after) {
      after = new MessageChannel();
      after.port1.onmessage = () => {
        if (ticking === LATER) ticking = lenses.size ? requestAnimationFrame(tick) : 0;
      };
    }
    ticking = LATER;
    after.port2.postMessage(0);
  }
  function tick() {
    frames++;
    painted = false;
    const on = stage();
    if (on) {
      for (const lens of lenses) lens.draw(on, frames);
    } else {
      for (const lens of [...lenses]) lens.bar(true);
      lenses.clear();
    }
    if (!lenses.size) ticking = 0;
    else if (painted && typeof MessageChannel !== "undefined") later();
    else ticking = requestAnimationFrame(tick);
  }
  var colours = /* @__PURE__ */ new Map();
  var swatch;
  function parse(colour) {
    let parsed = colours.get(colour);
    if (parsed) return parsed;
    if (swatch === void 0) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      swatch = canvas.getContext("2d", { willReadFrequently: true });
    }
    const pen = swatch;
    if (!pen) return [0, 0, 0, 0];
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = "#0000";
    pen.fillStyle = colour;
    pen.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = pen.getImageData(0, 0, 1, 1).data;
    parsed = [r / 255, g / 255, b / 255, a / 255];
    if (colours.size > 64) colours.clear();
    colours.set(colour, parsed);
    return parsed;
  }
  var drawsWhole = (source) => MEDIA.test(source.tagName) && !!stage();
  var drawsGlass = () => !!stage();
  function bevel(style, shape, options) {
    const share = parseFloat(style.getPropertyValue("--lg-glass-depth"));
    return Number.isFinite(share) ? Math.max(0, Math.min(1, share)) * Math.min(shape.width, shape.height) / 2 : depthOf(shape, options);
  }
  var hole = (shape) => `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${shape.width} ${shape.height}' preserveAspectRatio='none'>${shape.exponent ? `<path d='${outline(shape)}'/>` : `<rect width='${shape.width}' height='${shape.height}' rx='${shape.radius}'/>`}</svg>`
  )}")`;
  function createOpticLens(glass, media, options, optic = {}) {
    var _a;
    const { layers, replaces, tune, instead } = optic;
    let other = null;
    const layer = document.createElement("i");
    layer.className = "lg-drawn";
    layer.setAttribute("aria-hidden", "true");
    const canvas = document.createElement("canvas");
    const to = canvas.getContext("2d");
    layer.append(canvas);
    let source = media ? sources.get(media) : void 0;
    if (media && !source) {
      source = { media, texture: null, width: 0, height: 0, shows: void 0, frame: -1, version: 0, barred: false, lenses: /* @__PURE__ */ new Set(), held: 0, again: /* @__PURE__ */ new Set() };
      sources.set(media, source);
    }
    if (source && !source.held++) {
      clearTimeout(source.spare);
      (_a = source.unwatch) == null ? void 0 : _a.call(source);
      watch(source);
    }
    const from = source != null ? source : null;
    const ready = whenIdle(() => {
      if (gone || matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)").matches) return;
      const on = stage();
      if (on && from && !from.texture && media instanceof HTMLImageElement) refresh(on, from, frames);
    });
    const boxes2 = new Float32Array(16);
    const rounds = new Float32Array(4);
    const curves = new Float32Array(4);
    const paints = new Float32Array(16);
    let active = false;
    let gone = false;
    let shape = null;
    let depth = 0;
    let bend = 0;
    let dispersion = 0;
    let blur = 0;
    let saturation = 1.5;
    let gain = 1;
    let zoom = 1;
    let last = "";
    let was = "";
    let cut = "";
    let masked = "";
    let style = null;
    let fit = null;
    const read = () => {
      var _a2, _b, _c;
      style = getComputedStyle(glass);
      fit = media ? getComputedStyle(media) : null;
      shape = shapeOf(glass, style);
      if (!shape) return;
      if (tune) {
        depth = tune.depth * Math.min(shape.width, shape.height) / 2;
        const bends2 = !flat(glass);
        bend = bends2 ? tune.bend * depth : 0;
        ({ dispersion, blur } = tune);
        saturation = (_a2 = tune.saturate) != null ? _a2 : 1.5;
        gain = 1;
        zoom = bends2 ? (_b = tune.zoom) != null ? _b : 1 : 1;
      } else {
        depth = bevel(style, shape, options);
        const tuned = tuning(style, shape, options);
        bend = tuned.reach / Math.max(depthOf(shape, options), 1e-3) * depth * 0.5;
        dispersion = tuned.dispersion;
        const frost = parseFloat(style.getPropertyValue("--lg-blur"));
        blur = Number.isFinite(frost) ? frost : 3;
        ({ gain, saturation } = finishOf(style));
        const grown = parseFloat(style.getPropertyValue("--lg-glass-zoom"));
        zoom = Number.isFinite(grown) ? Math.max(0.25, Math.min(8, grown)) : 1;
      }
      cut = replaces ? hole(shape) : "";
      const now = [shape.width, shape.height, shape.radius, (_c = shape.exponent) != null ? _c : 2, depth, bend, dispersion, blur, saturation, gain, zoom].join("|");
      if (now === was) return;
      was = now;
      last = "";
      masked = "";
    };
    const show = (on) => {
      if (on) {
        if (layer.parentNode !== glass) glass.prepend(layer);
      } else {
        layer.remove();
        glass.removeAttribute("data-drawn");
      }
    };
    const retry = () => {
      if (gone || !other) return;
      other.setActive(false);
      other.destroy();
      other = null;
      if (!active) return;
      active = false;
      lens.setActive(true);
    };
    const drawn = {
      bar(lost) {
        if (layers && !lost) return;
        show(false);
        if (replaces) mask(replaces);
        masked = "";
        from == null ? void 0 : from.lenses.delete(drawn);
        lenses.delete(drawn);
        if (other || !instead) return;
        other = instead();
        if (!lost) from == null ? void 0 : from.again.add(retry);
        if (active) other.setActive(true);
      },
      draw(on, frame) {
        var _a2, _b, _c, _d, _e, _f, _g;
        if (!to || !shape || !style) return;
        if (glass.offsetWidth !== shape.width || glass.offsetHeight !== shape.height) {
          read();
          if (!shape) return;
        }
        const at = glass.getBoundingClientRect();
        if (!at.width || !at.height || at.bottom < 0 || at.right < 0 || at.top > innerHeight || at.left > innerWidth) return;
        if (((_a2 = layer.checkVisibility) == null ? void 0 : _a2.call(layer)) === false) return;
        const density = Math.min(devicePixelRatio || 1, 2);
        let box = at;
        const backing = from && !(from.barred && layers) ? from : null;
        if (backing && media && fit) {
          if (!refresh(on, backing, frame)) return;
          const own = natural(media);
          if (!own) return;
          box = placed(media, own, fit);
          if (!box.width || !box.height) return;
        }
        if (layer.parentNode !== glass) show(true);
        if (replaces && !backing) {
          const behind = replaces.getBoundingClientRect();
          const unit = replaces.offsetWidth ? behind.width / replaces.offsetWidth : 1;
          const position = `${((at.x - behind.x) / unit).toFixed(2)}px ${((at.y - behind.y) / unit).toFixed(2)}px, 0 0`;
          const size = `${(at.width / unit).toFixed(2)}px ${(at.height / unit).toFixed(2)}px, 100% 100%`;
          if (position + size !== masked) {
            masked = position + size;
            mask(replaces, { image: `${cut}, linear-gradient(#000, #000)`, position, size });
          }
        }
        let count = 0;
        for (const each of (_b = layers == null ? void 0 : layers()) != null ? _b : []) {
          if (count === 4) break;
          const its = each.getBoundingClientRect();
          if (!its.width || !its.height) continue;
          const look = getComputedStyle(each);
          const [r, g, b, a] = parse(look.backgroundColor);
          const alpha = a * (parseFloat(look.opacity) || 0);
          if (alpha <= 0) continue;
          const grown = each.offsetWidth ? its.width / each.offsetWidth : 1;
          boxes2.set(
            [
              (its.x + its.width / 2 - at.x) * density,
              (its.y + its.height / 2 - at.y) * density,
              its.width / 2 * density,
              its.height / 2 * density
            ],
            count * 4
          );
          const cornered = shapeOf(each, look);
          rounds[count] = ((_c = cornered == null ? void 0 : cornered.radius) != null ? _c : 0) * grown * density;
          curves[count] = (_d = cornered == null ? void 0 : cornered.exponent) != null ? _d : 2;
          paints.set([r, g, b, alpha], count * 4);
          count++;
        }
        const tint = style.backgroundColor;
        const key = [
          (at.x - box.x).toFixed(2),
          (at.y - box.y).toFixed(2),
          at.width.toFixed(2),
          at.height.toFixed(2),
          box.width.toFixed(2),
          box.height.toFixed(2),
          density,
          depth,
          bend,
          dispersion,
          blur,
          tint,
          backing == null ? void 0 : backing.version,
          count,
          count ? boxes2.subarray(0, count * 4).join() + rounds.subarray(0, count).join() + curves.subarray(0, count).join() + paints.subarray(0, count * 4).join() : ""
        ].join("|");
        if (key === last) return;
        last = key;
        const width = Math.round(at.width * density);
        const height = Math.round(at.height * density);
        const { gl, at: set } = on;
        const roomy = (side) => Math.ceil(side * 1.25 / 64) * 64;
        if (on.canvas.width < width) on.canvas.width = roomy(width);
        if (on.canvas.height < height) on.canvas.height = roomy(height);
        const scale = Math.min(at.width, at.height) / Math.min(shape.width, shape.height) * density;
        const round = Math.min(Math.max(shape.radius, depth), Math.min(shape.width, shape.height) / 2);
        gl.viewport(0, 0, width, height);
        gl.scissor(0, 0, width, height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, (_e = backing == null ? void 0 : backing.texture) != null ? _e : null);
        gl.uniform1f(set.backed, backing ? 1 : 0);
        gl.uniform1i(set.count, count);
        if (count) {
          gl.uniform4fv(set.boxes, boxes2);
          gl.uniform1fv(set.rounds, rounds);
          gl.uniform1fv(set.curves, curves);
          gl.uniform4fv(set.paints, paints);
        }
        gl.uniform2f(set.size, width, height);
        gl.uniform1f(set.radius, shape.radius * scale);
        gl.uniform1f(set.curve, (_f = shape.exponent) != null ? _f : 2);
        gl.uniform1f(set.turn, round * scale);
        gl.uniform1f(set.depth, depth * scale);
        gl.uniform1f(set.bend, bend * scale);
        gl.uniform1f(set.split, 0.2 * dispersion);
        gl.uniform1f(set.zoom, zoom);
        gl.uniform2f(set.origin, (at.x - box.x) * density, (at.y - box.y) * density);
        gl.uniform2f(set.span, box.width * density, box.height * density);
        const texels = from ? Math.max(from.width / (box.width * density), from.height / (box.height * density)) : 1;
        gl.uniform1f(set.finest, Math.log2(Math.max(texels, 1e-3)));
        gl.uniform1f(set.soft, Math.log2(Math.max(1, 2.5 * blur * scale)));
        gl.uniform1f(set.saturation, saturation);
        gl.uniform1f(set.gain, gain);
        gl.uniform3f(set.light, 1.5 * density, (_g = tune == null ? void 0 : tune.rim) != null ? _g : 0, Math.max(1.5 * density, 0.07 * Math.min(width, height)));
        gl.uniform4f(set.tint, ...parse(tint));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        } else to.clearRect(0, 0, width, height);
        to.drawImage(on.canvas, 0, on.canvas.height - height, width, height, 0, 0, width, height);
        if (!glass.hasAttribute("data-drawn")) glass.setAttribute("data-drawn", "whole");
      }
    };
    const lens = {
      setActive(next) {
        if (next === active) return;
        active = next;
        if (instead && !other && (layers ? !stage() : from == null ? void 0 : from.barred)) {
          other = instead();
          if (stage()) from == null ? void 0 : from.again.add(retry);
        }
        if (other) return other.setActive(next);
        if (active) {
          if ((from == null ? void 0 : from.barred) && !layers || !stage()) return;
          read();
          show(true);
          from == null ? void 0 : from.lenses.add(drawn);
          lenses.add(drawn);
          drawn.draw(stage(), frames);
          ticking || (ticking = requestAnimationFrame(tick));
        } else {
          show(false);
          if (replaces) mask(replaces);
          masked = "";
          from == null ? void 0 : from.lenses.delete(drawn);
          lenses.delete(drawn);
        }
      },
      update(amount) {
        other == null ? void 0 : other.update(amount);
      },
      refit() {
        if (other) other.refit();
        else if (active) read();
      },
      destroy() {
        if (gone) return;
        gone = true;
        ready();
        lens.setActive(false);
        other == null ? void 0 : other.destroy();
        from == null ? void 0 : from.again.delete(retry);
        if (!from || !media || --from.held > 0) return;
        from.spare = setTimeout(() => {
          var _a2;
          if (from.held) return;
          (_a2 = from.unwatch) == null ? void 0 : _a2.call(from);
          if (from.texture && shared) shared.gl.deleteTexture(from.texture);
          from.texture = null;
          if (sources.get(media) === from) sources.delete(media);
        }, KEPT);
      }
    };
    return lens;
  }

  // ../../tmp/glisse-src/src/internal/drawn.ts
  var drawsLens = () => boxUnits() && !!stage2();
  var clamp2 = (value, min, max) => Math.min(max, Math.max(min, value));
  var VERTEX2 = `#version 300 es
out vec2 uv;
out vec2 st;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  uv = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5;
  st = (corner + 1.0) * 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;
  var BEND = `#version 300 es
precision highp float;
uniform sampler2D under;
uniform sampler2D field;
uniform vec2 size;
uniform vec2 window;
uniform vec2 origin;
uniform float scale;
uniform float reach;
uniform float split;
in vec2 st;
out vec4 colour;

vec4 at(vec2 point) {
  vec2 from = (origin + point * scale) / window;
  if (any(lessThan(from, vec2(0.0))) || any(greaterThan(from, vec2(1.0)))) return vec4(0.0);
  return texture(under, from);
}

void main() {
  vec2 point = st * size;
  vec2 pull = texture(field, st).rg * reach;
  vec4 red = at(point - pull * (1.0 + 0.2 * split));
  vec4 green = at(point - pull * (1.0 + 0.1 * split));
  vec4 blue = at(point - pull);
  colour = vec4(red.r, green.g, blue.b, (red.a + green.a + blue.a) / 3.0);
}`;
  var SOFTEN = `#version 300 es
precision highp float;
uniform sampler2D under;
uniform vec2 stride;
in vec2 st;
out vec4 colour;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -8; i <= 8; i++) {
    float x = float(i) * 0.375;
    float weight = exp(-0.5 * x * x);
    sum += texture(under, st + stride * x) * weight;
    total += weight;
  }
  colour = sum / total;
}`;
  var FINISH = `#version 300 es
precision highp float;
uniform sampler2D under;
uniform sampler2D field;
uniform float saturation;
uniform float gain;
uniform vec4 tint;
in vec2 uv;
out vec4 colour;
void main() {
  vec4 lens = texture(field, uv);
  vec4 seen = texture(under, uv);
  seen.rgb = min(seen.rgb * gain, seen.a);
  float grey = dot(seen.rgb, vec3(0.2126, 0.7152, 0.0722));
  seen.rgb = clamp(mix(vec3(grey), seen.rgb, saturation), 0.0, seen.a);
  seen.rgb = seen.rgb * (1.0 - tint.a) + tint.rgb * tint.a * seen.a;
  colour = seen * min(lens.b, lens.a);
}`;
  var shared2;
  function stage2() {
    if (shared2 !== void 0) return shared2;
    shared2 = null;
    if (typeof document === "undefined") return null;
    try {
      shared2 = build2();
    } catch (e) {
    }
    return shared2;
  }
  function build2() {
    var _a, _b;
    const canvas = document.createElement("canvas");
    const paper = document.createElement("canvas");
    const gl = (_a = canvas.getContext) == null ? void 0 : _a.call(canvas, "webgl2", { antialias: false, depth: false, stencil: false });
    const pen = (_b = paper.getContext) == null ? void 0 : _b.call(paper, "2d");
    if (!gl || !pen) return null;
    const step = (fragment, ...names) => {
      const program = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, VERTEX2],
        [gl.FRAGMENT_SHADER, fragment]
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
      gl.useProgram(program);
      gl.uniform1i(gl.getUniformLocation(program, "under"), 0);
      gl.uniform1i(gl.getUniformLocation(program, "field"), 1);
      return { program, at: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) };
    };
    const bend = step(BEND, "size", "window", "origin", "scale", "reach", "split");
    const soften = step(SOFTEN, "stride");
    const finish = step(FINISH, "saturation", "gain", "tint");
    if (!bend || !soften || !finish) return null;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.SCISSOR_TEST);
    const under = texture(gl);
    const frame = gl.createFramebuffer();
    canvas.addEventListener("webglcontextlost", () => {
      shared2 = void 0;
    });
    const largest = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;
    return { canvas, gl, bend, soften, finish, under, largest, drawn: /* @__PURE__ */ new Map(), frame, paper, pen };
  }
  function texture(gl) {
    const made2 = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made2);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made2;
  }
  var percent = (value, fallback) => (value == null ? void 0 : value.endsWith("%")) ? parseFloat(value) / 100 : value === "left" || value === "top" ? 0 : value === "right" || value === "bottom" ? 1 : fallback;
  function rounded(pen, box, radius) {
    pen.beginPath();
    if (radius > 0 && pen.roundRect) pen.roundRect(box.x, box.y, box.width, box.height, Math.min(radius, box.width / 2, box.height / 2));
    else pen.rect(box.x, box.y, box.width, box.height);
  }
  function place(pen, media, across, down, box, fit, position, radius) {
    if (!across || !down || !box.width || !box.height) return;
    let width = box.width;
    let height = box.height;
    const cover = Math.max(box.width / across, box.height / down);
    const contain = Math.min(box.width / across, box.height / down);
    const scale = fit === "cover" ? cover : fit === "contain" ? contain : fit === "scale-down" ? Math.min(1, contain) : fit === "none" ? 1 : 0;
    if (scale) {
      width = across * scale;
      height = down * scale;
    }
    const [x, y] = position.split(" ");
    pen.save();
    rounded(pen, box, radius);
    pen.clip();
    pen.drawImage(media, box.x + (box.width - width) * percent(x, 0.5), box.y + (box.height - height) * percent(y, 0.5), width, height);
    pen.restore();
  }
  function split(list) {
    const parts = [];
    let depth = 0;
    let from = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i] === "(") depth++;
      else if (list[i] === ")") depth--;
      else if (list[i] === "," && !depth) {
        parts.push(list.slice(from, i).trim());
        from = i + 1;
      }
    }
    parts.push(list.slice(from).trim());
    return parts;
  }
  var SIDES = { top: 0, right: 90, bottom: 180, left: 270 };
  function gradient(pen, value, box) {
    var _a, _b;
    const inner = (_a = /^linear-gradient\((.*)\)$/s.exec(value)) == null ? void 0 : _a[1];
    if (!inner) return null;
    const stops = split(inner);
    let angle = 180;
    const first = stops[0];
    if (/^-?[\d.]+deg$/.test(first)) {
      angle = parseFloat(first);
      stops.shift();
    } else if (first.startsWith("to ")) {
      const [a, b] = first.slice(3).split(" ");
      if (b === void 0) angle = (_b = SIDES[a]) != null ? _b : 180;
      else {
        const across = a === "left" || b === "left" ? -1 : 1;
        const up = a === "top" || b === "top" ? 1 : -1;
        angle = Math.atan2(across * box.height, up * box.width) * 180 / Math.PI;
      }
      stops.shift();
    }
    const radians = angle * Math.PI / 180;
    const dx = Math.sin(radians);
    const dy = -Math.cos(radians);
    const half = (Math.abs(box.width * dx) + Math.abs(box.height * dy)) / 2;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const made2 = pen.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
    const placed2 = stops.map((stop) => {
      const at = /^(.*?)\s+(-?[\d.]+)(%|px)$/.exec(stop);
      return at ? { colour: at[1], at: at[3] === "%" ? parseFloat(at[2]) / 100 : parseFloat(at[2]) / (2 * half) } : { colour: stop, at: NaN };
    });
    if (placed2.length < 2) return null;
    if (Number.isNaN(placed2[0].at)) placed2[0].at = 0;
    if (Number.isNaN(placed2.at(-1).at)) placed2.at(-1).at = 1;
    for (let i = 1; i < placed2.length; i++) {
      if (!Number.isNaN(placed2[i].at)) continue;
      let next = i;
      while (Number.isNaN(placed2[next].at)) next++;
      for (let k = i; k < next; k++) placed2[k].at = placed2[i - 1].at + (placed2[next].at - placed2[i - 1].at) * (k - i + 1) / (next - i + 1);
    }
    try {
      let last = 0;
      for (const stop of placed2) made2.addColorStop(last = clamp2(Math.max(stop.at, last), 0, 1), stop.colour);
    } catch (e) {
      return null;
    }
    return made2;
  }
  var images = /* @__PURE__ */ new Map();
  function image(url, loaded) {
    let made2 = images.get(url);
    if (!made2) {
      made2 = new Image();
      made2.crossOrigin = "anonymous";
      made2.src = url;
      images.set(url, made2);
    }
    if (!made2.complete) made2.addEventListener("load", loaded, { once: true });
    return made2;
  }
  var INKED = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "fill-opacity", "stroke-opacity"];
  function drawing(element, style) {
    const copy = element.cloneNode(true);
    const originals = [element, ...element.querySelectorAll("*")];
    const copies = [copy, ...copy.querySelectorAll("*")];
    originals.forEach((original, i) => {
      const look = original === element ? style : getComputedStyle(original);
      for (const name of INKED) copies[i].style.setProperty(name, look.getPropertyValue(name));
    });
    const box = element.getBoundingClientRect();
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", String(box.width || 1));
    copy.setAttribute("height", String(box.height || 1));
    for (const name of ["width", "height", "transform", "translate", "rotate", "scale"]) copy.style.removeProperty(name);
    copy.style.color = style.color;
    return `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  }
  var transparent = (colour) => colour === "transparent" || /,\s*0\)$|\/\s*0\)$/.test(colour);
  function boxes(element, style, alpha, changed, pieces) {
    var _a;
    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    const colour = style.backgroundColor;
    const layer = split(style.backgroundImage).at(-1);
    const url = (_a = /^url\(["']?(.*?)["']?\)$/.exec(layer)) == null ? void 0 : _a[1];
    const picture = url ? image(url, changed) : null;
    const filled = !transparent(colour);
    if (filled || layer !== "none") {
      const size = style.backgroundSize.split(",").at(-1).trim();
      const position2 = style.backgroundPosition.split(",").at(-1).trim();
      pieces.push({
        element,
        alpha,
        media: picture != null ? picture : void 0,
        paint(pen, box) {
          if (filled) {
            pen.fillStyle = colour;
            rounded(pen, box, radius);
            pen.fill();
          }
          if (picture) {
            if (!this.barred && picture.complete && picture.naturalWidth) {
              const fit2 = size === "cover" || size === "contain" ? size : size === "auto" ? "none" : "fill";
              place(pen, picture, picture.naturalWidth, picture.naturalHeight, box, fit2, position2, radius);
            }
            return;
          }
          const fill = gradient(pen, layer, box);
          if (!fill) return;
          pen.fillStyle = fill;
          rounded(pen, box, radius);
          pen.fill();
        }
      });
    }
    const fit = style.objectFit;
    const position = style.objectPosition;
    if (element instanceof HTMLImageElement) {
      if (!element.complete) element.addEventListener("load", changed, { once: true });
      pieces.push({
        element,
        alpha,
        media: element,
        paint(pen, box) {
          if (!this.barred && element.complete && element.naturalWidth) {
            place(pen, element, element.naturalWidth, element.naturalHeight, box, fit, position, radius);
          }
        }
      });
    } else if (element instanceof HTMLVideoElement) {
      pieces.push({
        element,
        alpha,
        media: element,
        live: () => `${element.currentTime}|${element.readyState}`,
        paint(pen, box) {
          if (!this.barred && element.readyState >= 2) {
            place(pen, element, element.videoWidth, element.videoHeight, box, fit, position, radius);
          }
        }
      });
    } else if (element instanceof SVGSVGElement) {
      const picture2 = image(drawing(element, style), changed);
      pieces.push({
        element,
        alpha,
        paint(pen, box) {
          if (picture2.complete && picture2.naturalWidth) pen.drawImage(picture2, box.x, box.y, box.width, box.height);
        }
      });
    } else if (element instanceof HTMLCanvasElement) {
      let frame = 0;
      pieces.push({
        element,
        alpha,
        media: element,
        // A canvas doesn't say when it's drawn on, so it's taken to be, each frame.
        live: () => frame++,
        paint(pen, box) {
          if (!this.barred && element.width && element.height) {
            place(pen, element, element.width, element.height, box, "fill", position, radius);
          }
        }
      });
    }
  }
  function words(node, style, pen, origin) {
    var _a, _b;
    const found = [];
    const range = document.createRange();
    const metrics = pen.measureText("x");
    const ascent = (_a = metrics.fontBoundingBoxAscent) != null ? _a : metrics.actualBoundingBoxAscent;
    const descent = (_b = metrics.fontBoundingBoxDescent) != null ? _b : metrics.actualBoundingBoxDescent;
    const upper = style.textTransform === "uppercase";
    const lower = style.textTransform === "lowercase";
    let word = null;
    let right = 0;
    let top = 0;
    let at = 0;
    for (const letter of node.data) {
      range.setStart(node, at);
      range.setEnd(node, at += letter.length);
      const box = range.getClientRects()[0];
      if (!box || !box.width || !letter.trim()) {
        word = null;
        continue;
      }
      if (word && (Math.abs(box.top - top) > box.height / 2 || box.left < right - 1)) word = null;
      if (!word) {
        const baseline = box.top + (box.height - ascent - descent) / 2 + ascent;
        found.push(word = { text: "", x: box.left - origin.left, y: baseline - origin.top });
        top = box.top;
      }
      word.text += upper ? letter.toUpperCase() : lower ? letter.toLowerCase() : letter;
      right = box.right;
    }
    return found;
  }
  function text(node, parent, style, alpha, pen, pieces) {
    if (!node.data.trim()) return;
    const box = parent.getBoundingClientRect();
    const grown = parent instanceof HTMLElement && parent.offsetHeight ? box.height / parent.offsetHeight : 1;
    const font = `${style.fontStyle} ${style.fontWeight} ${parseFloat(style.fontSize) * grown}px ${style.fontFamily}`;
    const spacing = style.letterSpacing === "normal" ? "0px" : `${parseFloat(style.letterSpacing) * grown}px`;
    const colour = style.webkitTextFillColor || style.color;
    pen.font = font;
    const found = words(node, style, pen, box);
    if (!found.length || transparent(colour)) return;
    pieces.push({
      element: parent,
      alpha,
      paint(to, box2) {
        to.font = font;
        to.fillStyle = colour;
        to.textBaseline = "alphabetic";
        if ("letterSpacing" in to) to.letterSpacing = spacing;
        for (const word of found) to.fillText(word.text, box2.x + word.x, box2.y + word.y);
        if ("letterSpacing" in to) to.letterSpacing = "0px";
      }
    });
  }
  var scenes = /* @__PURE__ */ new Map();
  function scene(source) {
    var _a, _b, _c;
    const found = scenes.get(source);
    if (found) return found;
    const made2 = {
      source,
      lenses: /* @__PURE__ */ new Set(),
      pieces: [],
      stale: true,
      version: 0,
      measured: -1,
      from: new DOMRect(),
      boxes: [],
      key: "",
      whole: null,
      stop() {
      }
    };
    const mark = () => {
      made2.stale = true;
    };
    const observer = new MutationObserver((records) => {
      if (records.some((record) => !(record.target instanceof Element) || !record.target.closest(".lg-drawn"))) mark();
    });
    observer.observe(source, { subtree: true, childList: true, characterData: true, attributes: true });
    const resizes = new ResizeObserver(mark);
    resizes.observe(source);
    window.addEventListener("resize", mark);
    source.addEventListener("load", mark, true);
    (_b = (_a = document.fonts) == null ? void 0 : _a.addEventListener) == null ? void 0 : _b.call(_a, "loadingdone", mark);
    const theme = new MutationObserver(mark);
    theme.observe(document.documentElement, { attributes: true });
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    (_c = scheme.addEventListener) == null ? void 0 : _c.call(scheme, "change", mark);
    made2.stop = () => {
      var _a2, _b2, _c2;
      theme.disconnect();
      (_a2 = scheme.removeEventListener) == null ? void 0 : _a2.call(scheme, "change", mark);
      observer.disconnect();
      resizes.disconnect();
      window.removeEventListener("resize", mark);
      source.removeEventListener("load", mark, true);
      (_c2 = (_b2 = document.fonts) == null ? void 0 : _b2.removeEventListener) == null ? void 0 : _c2.call(_b2, "loadingdone", mark);
      const { whole } = made2;
      if (whole && whole.of === shared2) whole.of.gl.deleteTexture(whole.texture);
      made2.whole = null;
    };
    scenes.set(source, made2);
    return made2;
  }
  function survey(made2, pen) {
    made2.stale = false;
    made2.version++;
    const pieces = made2.pieces = [];
    const changed = () => {
      made2.version++;
    };
    const visit = (element, alpha) => {
      const style = getComputedStyle(element);
      if (style.display === "none" || element.classList.contains("lg-drawn")) return;
      alpha *= parseFloat(style.opacity) || 0;
      if (alpha <= 0) return;
      const shown = style.visibility !== "hidden";
      if (shown) boxes(element, style, alpha, changed, pieces);
      if (element instanceof SVGSVGElement) return;
      for (const child of element.childNodes) {
        if (child instanceof Element) visit(child, alpha);
        else if (shown && child instanceof Text) text(child, element, style, alpha, pen, pieces);
      }
    };
    visit(made2.source, 1);
  }
  function measure(made2, frame, pen) {
    if (made2.measured === frame) return;
    made2.measured = frame;
    if (made2.stale) survey(made2, pen);
    const from = made2.from = made2.source.getBoundingClientRect();
    let key = `${made2.version}`;
    made2.boxes = made2.pieces.map((piece) => {
      const box = piece.element.getBoundingClientRect();
      key += `|${(box.x - from.x).toFixed(2)},${(box.y - from.y).toFixed(2)},${box.width.toFixed(2)},${box.height.toFixed(2)}`;
      if (piece.live) key += `,${piece.live()}`;
      return box;
    });
    made2.key = key;
  }
  function readable(media) {
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const pen = probe.getContext("2d");
    try {
      pen.drawImage(media, 0, 0, 1, 1);
      pen.getImageData(0, 0, 1, 1);
      return true;
    } catch (e) {
      return false;
    }
  }
  function paintInto(on, made2, target, left, top, density, across, down, near) {
    const { gl, pen, paper } = on;
    const from = made2.from;
    if (paper.width !== across || paper.height !== down) {
      paper.width = across;
      paper.height = down;
    }
    const paint = () => {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, across, down);
      pen.setTransform(density, 0, 0, density, -left * density, -top * density);
      pen.save();
      pen.beginPath();
      pen.rect(from.x, from.y, from.width, from.height);
      pen.clip();
      made2.pieces.forEach((piece, i) => {
        const box = made2.boxes[i];
        if (near && (box.right < near.left || box.left > near.right || box.bottom < near.top || box.top > near.bottom)) return;
        pen.globalAlpha = piece.alpha;
        piece.paint(pen, box);
      });
      pen.restore();
    };
    const upload = () => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
    };
    paint();
    try {
      upload();
      return true;
    } catch (e) {
      for (const piece of made2.pieces) if (piece.media && !piece.barred) piece.barred = !readable(piece.media);
      paper.width = across;
      paint();
      try {
        upload();
        return true;
      } catch (e2) {
        return false;
      }
    }
  }
  var WHOLE = 1 << 23;
  function paintWhole(on, made2, density) {
    const { width, height } = made2.from;
    if (!width || !height || made2.pieces.some((piece) => piece.live)) return null;
    const finest = Math.min(density, on.largest / Math.max(width, height), Math.sqrt(WHOLE / (width * height)));
    if (finest < Math.min(density, 2)) return null;
    const key = `${made2.key}|${finest}`;
    let whole = made2.whole;
    if ((whole == null ? void 0 : whole.of) === on && whole.key === key) return whole;
    if ((whole == null ? void 0 : whole.of) !== on) whole = made2.whole = { texture: texture(on.gl), of: on, key: "", density: 0, across: 0, down: 0 };
    whole.key = "";
    whole.density = finest;
    whole.across = Math.ceil(width * finest);
    whole.down = Math.ceil(height * finest);
    if (!paintInto(on, made2, whole.texture, made2.from.x, made2.from.y, finest, whole.across, whole.down, null)) return null;
    on.paper.width = on.paper.height = 0;
    whole.key = key;
    return whole;
  }
  var lenses2 = /* @__PURE__ */ new Set();
  var ticking2 = 0;
  var frames2 = 0;
  function tick2() {
    frames2++;
    for (const lens of lenses2) lens.draw(frames2);
    ticking2 = lenses2.size ? requestAnimationFrame(tick2) : 0;
  }
  var fields = /* @__PURE__ */ new Map();
  function parse2(pen, colour) {
    var _a;
    pen.fillStyle = "#0000";
    pen.fillStyle = colour;
    const value = String(pen.fillStyle);
    if (value.startsWith("#")) {
      const [r2, g2, b2] = [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16) / 255);
      return [r2, g2, b2, 1];
    }
    const [r = 0, g = 0, b = 0, a = 1] = ((_a = value.match(/[\d.]+/g)) != null ? _a : []).map(Number);
    return [r / 255, g / 255, b / 255, a];
  }
  function createDrawnLens(glass, content, options) {
    const made2 = scene(content);
    const layer = document.createElement("i");
    layer.className = "lg-drawn";
    layer.setAttribute("aria-hidden", "true");
    const canvas = document.createElement("canvas");
    const to = canvas.getContext("2d");
    layer.append(canvas);
    let active = false;
    let shape = null;
    let reach = 0;
    let dispersion = 0;
    let blur = 0;
    let fieldKey = "";
    let field = null;
    let fieldOf = null;
    let last = "";
    let was = "";
    const read = () => {
      var _a;
      const style = getComputedStyle(glass);
      shape = shapeOf(glass, style);
      if (!shape) return;
      ({ reach, dispersion } = tuning(style, shape, options));
      const frost = parseFloat(style.getPropertyValue("--lg-blur"));
      blur = Number.isFinite(frost) ? frost : 3;
      const density = Math.min(devicePixelRatio || 1, 2);
      const key = [shape.width, shape.height, shape.radius, (_a = shape.exponent) != null ? _a : 2, density, JSON.stringify(options)].join("|");
      if (key !== fieldKey) field = null;
      fieldKey = key;
      const now = [key, reach, dispersion, blur].join("|");
      if (now === was) return;
      was = now;
      last = "";
    };
    const pull = (on) => {
      if (field && fieldOf === on) return field;
      let drawn2 = fields.get(fieldKey);
      if (!drawn2) {
        if (fields.size > 32) fields.clear();
        const density = Math.min(devicePixelRatio || 1, 2);
        fields.set(fieldKey, drawn2 = lensField(shape, options, density));
      }
      const { gl } = on;
      gl.activeTexture(gl.TEXTURE1);
      field = texture(gl);
      fieldOf = on;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, drawn2.columns, drawn2.rows, 0, gl.RGBA, gl.FLOAT, drawn2.data);
      return field;
    };
    const drawn = {
      draw(frame) {
        const on = stage2();
        if (!on || !to || !shape) return;
        if (layer.parentNode !== glass) glass.prepend(layer);
        const at = glass.getBoundingClientRect();
        if (!at.width || !at.height || at.bottom < 0 || at.right < 0 || at.top > innerHeight || at.left > innerWidth) return;
        measure(made2, frame, on.pen);
        const density = Math.min(devicePixelRatio || 1, 3);
        const scale = Math.min(at.width, at.height) / Math.min(shape.width, shape.height);
        const pulled = reach * scale / 2;
        const frost = blur * scale;
        const margin = Math.ceil(pulled * (1 + 0.2 * dispersion)) + 1;
        const finished = getComputedStyle(glass);
        const tint = finished.backgroundColor;
        const { gain, saturation } = finishOf(finished);
        const from = made2.from;
        const key = [
          (at.x - from.x).toFixed(2),
          (at.y - from.y).toFixed(2),
          at.width.toFixed(2),
          at.height.toFixed(2),
          density,
          pulled,
          dispersion,
          frost,
          tint,
          gain,
          saturation,
          fieldKey,
          made2.key
        ].join("|");
        if (key === last) return;
        last = key;
        const { gl, pen } = on;
        let under;
        let span;
        let origin;
        let finer = 1;
        const whole = paintWhole(on, made2, density);
        if (whole) {
          under = whole.texture;
          span = [whole.across, whole.down];
          origin = [(at.x - from.x) * whole.density, (at.y - from.y) * whole.density];
          finer = whole.density / density;
        } else {
          const across = Math.ceil((at.width + 2 * margin) * density);
          const down = Math.ceil((at.height + 2 * margin) * density);
          const near = new DOMRect(at.x - margin, at.y - margin, at.width + 2 * margin, at.height + 2 * margin);
          if (!paintInto(on, made2, on.under, near.x, near.y, density, across, down, near)) return;
          under = on.under;
          span = [across, down];
          origin = [margin * density, margin * density];
        }
        const width = Math.round(at.width * density);
        const height = Math.round(at.height * density);
        if (on.canvas.width < width || on.canvas.height < height) {
          on.canvas.width = Math.max(on.canvas.width, width);
          on.canvas.height = Math.max(on.canvas.height, height);
        }
        const sized = `${width}|${height}`;
        let steps = on.drawn.get(sized);
        if (!steps) {
          if (on.drawn.size >= 16) {
            for (const set of on.drawn.values()) for (const each of set) gl.deleteTexture(each);
            on.drawn.clear();
          }
          steps = [texture(gl), texture(gl), texture(gl)];
          for (const each of steps) {
            gl.bindTexture(gl.TEXTURE_2D, each);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          }
          on.drawn.set(sized, steps);
        }
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pull(on));
        gl.activeTexture(gl.TEXTURE0);
        gl.viewport(0, 0, width, height);
        gl.scissor(0, 0, width, height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, on.frame);
        let seen = under;
        const into = (step, target) => {
          gl.useProgram(step.program);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
          gl.bindTexture(gl.TEXTURE_2D, seen);
          seen = target;
          return step.at;
        };
        const bent = into(on.bend, steps[0]);
        gl.uniform2f(bent.size, width, height);
        gl.uniform2f(bent.window, ...span);
        gl.uniform2f(bent.origin, ...origin);
        gl.uniform1f(bent.scale, finer);
        gl.uniform1f(bent.reach, pulled * density);
        gl.uniform1f(bent.split, dispersion);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const deviation = frost * density;
        if (deviation >= 0.2) {
          gl.uniform2f(into(on.soften, steps[1]).stride, deviation / width, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.uniform2f(into(on.soften, steps[2]).stride, 0, deviation / height);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(on.finish.program);
        gl.bindTexture(gl.TEXTURE_2D, seen);
        gl.uniform1f(on.finish.at.saturation, saturation);
        gl.uniform1f(on.finish.at.gain, gain);
        gl.uniform4f(on.finish.at.tint, ...parse2(pen, tint));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        } else to.clearRect(0, 0, width, height);
        to.drawImage(on.canvas, 0, on.canvas.height - height, width, height, 0, 0, width, height);
      }
    };
    const lens = {
      setActive(next) {
        if (next === active) return;
        active = next;
        if (active) {
          read();
          glass.prepend(layer);
          glass.setAttribute("data-drawn", "");
          made2.lenses.add(drawn);
          lenses2.add(drawn);
          drawn.draw(frames2);
          ticking2 || (ticking2 = requestAnimationFrame(tick2));
        } else {
          layer.remove();
          glass.removeAttribute("data-drawn");
          made2.lenses.delete(drawn);
          lenses2.delete(drawn);
        }
      },
      update() {
      },
      refit() {
        if (active) read();
      },
      destroy() {
        lens.setActive(false);
        if (field && fieldOf && fieldOf === shared2) fieldOf.gl.deleteTexture(field);
        field = null;
        if (made2.lenses.size) return;
        made2.stop();
        scenes.delete(content);
      }
    };
    return lens;
  }

  // ../../tmp/glisse-src/bridge2.js
  var GLASS = {
    strength: 2,
    strengthProperty: "--lg-glass-bend",
    dispersion: 0.6,
    dispersionProperty: "--lg-glass-dispersion",
    depth: 0.3,
    maxDepth: 36,
    dome: 0,
    splay: 1,
    relative: true,
    bezel: true,
    paintsLight: true
  };
  return __toCommonJS(bridge2_exports);
})();
