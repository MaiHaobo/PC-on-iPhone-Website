/* 404 专用多语言引擎：独立 IIFE，供中/英 404 页面调用 */
import DICTS from "./i18n-data.js";

const LANGS = [
  { code: "zh-Hans", label: "简体中文", short: "简", url: "/PC-on-iPhone-Website/404.html?lang=zh-Hans" },
  { code: "zh-Hant", label: "繁體中文", short: "繁", url: "/PC-on-iPhone-Website/404.html?lang=zh-Hant" },
  { code: "zh-HK", label: "香港繁體", short: "港", url: "/PC-on-iPhone-Website/404.html?lang=zh-HK" },
  { code: "en", label: "English", short: "EN", url: "/PC-on-iPhone-Website/en-GB/404.html" },
  { code: "ja", label: "日本語", short: "日", url: "/PC-on-iPhone-Website/404.html?lang=ja" },
  { code: "ko", label: "한국어", short: "한", url: "/PC-on-iPhone-Website/404.html?lang=ko" },
  { code: "de", label: "Deutsch", short: "DE", url: "/PC-on-iPhone-Website/404.html?lang=de" },
  { code: "fr", label: "Français", short: "FR", url: "/PC-on-iPhone-Website/404.html?lang=fr" },
  { code: "es", label: "Español", short: "ES", url: "/PC-on-iPhone-Website/404.html?lang=es" },
  { code: "ru", label: "Русский", short: "RU", url: "/PC-on-iPhone-Website/404.html?lang=ru" },
  { code: "pl", label: "Polski", short: "PL", url: "/PC-on-iPhone-Website/404.html?lang=pl" },
  { code: "cs", label: "Čeština", short: "CS", url: "/PC-on-iPhone-Website/404.html?lang=cs" },
  { code: "uk", label: "Українська", short: "UK", url: "/PC-on-iPhone-Website/404.html?lang=uk" },
  { code: "bn", label: "বাংলা", short: "বাং", url: "/PC-on-iPhone-Website/404.html?lang=bn" },
];

// 模块加载即确定语言，供后续内联脚本生成动态文案时使用
function resolveLang() {
  const params = new URLSearchParams(location.search);
  let code = params.get("lang");
  const isEn = /\/en-GB\//.test(location.pathname);
  if (!code || code === "en") code = isEn ? "en" : (code || "zh-Hans");
  if (!LANGS.some((l) => l.code === code)) code = "zh-Hans";
  return code;
}
window.PC404Lang = resolveLang();

const SKIP = new Set(["SCRIPT", "STYLE", "SVG", "NOSCRIPT"]);
// 需要翻译的属性：搜索占位、无障碍标签、标题、按钮值
const ATTRS = ["placeholder", "aria-label", "title", "value"];
let originals = []; // 文本节点记录 {node, text}
let attrOriginals = []; // 属性记录 {el, attr, text}
const attrSeen = new WeakMap(); // 每个元素已记录的属性，跨调用去重

function capture(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const p = n.parentElement;
      if (!p || SKIP.has(p.tagName) || p.closest("[data-i18n-skip]")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const seen = new Set(originals.map((o) => o.node));
  let n;
  while ((n = w.nextNode())) {
    if (!seen.has(n)) { originals.push({ node: n, text: n.nodeValue }); seen.add(n); }
  }
  // 属性文案：跳过 data-i18n-skip 子树与语言选择器自身
  root.querySelectorAll("*").forEach((el) => {
    if (SKIP.has(el.tagName) || el.closest("[data-i18n-skip]")) return;
    let seen = attrSeen.get(el);
    if (!seen) { seen = new Set(); attrSeen.set(el, seen); }
    ATTRS.forEach((attr) => {
      if (seen.has(attr)) return;
      const v = el.getAttribute(attr);
      if (!v || !v.trim()) return;
      attrOriginals.push({ el, attr, text: v });
      seen.add(attr);
    });
  });
}

function apply(code) {
  const dict = DICTS[code];
  if (!dict) return;
  const t = (raw) => {
    const key = raw.trim();
    return dict[key] || raw;
  };
  originals.forEach((o) => {
    if (!o.node.isConnected) return;
    o.node.nodeValue = t(o.text);
  });
  attrOriginals.forEach((o) => {
    if (!o.el.isConnected) return;
    const v = t(o.text);
    if (v !== o.text) o.el.setAttribute(o.attr, v);
  });
}

// 供 404 页面脚本翻译 JS 动态生成的文案（搜索结果名/描述/空态）
window.PC404T = function (text, code) {
  const c = code || window.PC404Lang || "zh-Hans";
  const dict = DICTS[c];
  if (!dict || !text) return text;
  return dict[text.trim()] || text;
};

function picker(code) {
  const wrap = document.createElement("div");
  wrap.className = "lang-picker lang-picker--nav";
  wrap.setAttribute("data-i18n-skip", "");
  const cur = LANGS.find((l) => l.code === code) || LANGS[0];
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "lang-picker__btn";
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.8 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.8-3.9-9S9.4 5.6 12 3z"/></svg><span class="lang-picker__cur">' + cur.short + "</span>";
  const menu = document.createElement("div");
  menu.className = "lang-picker__menu";
  menu.setAttribute("role", "listbox");
  LANGS.forEach((l) => {
    const a = document.createElement("a");
    a.className = "lang-picker__item" + (l.code === code ? " is-active" : "");
    a.href = l.url;
    a.setAttribute("role", "option");
    a.setAttribute("lang", l.code);
    if (l.code === code) a.setAttribute("aria-selected", "true");
    a.textContent = l.label;
    menu.appendChild(a);
  });
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = wrap.classList.toggle("is-open");
    btn.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) { wrap.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { wrap.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); } });
  wrap.appendChild(btn);
  wrap.appendChild(menu);
  return wrap;
}

function injectStyles() {
  if (document.getElementById("i18n-picker-styles")) return;
  const s = document.createElement("style");
  s.id = "i18n-picker-styles";
  s.textContent = `
  .lang-picker{position:relative;flex:none}
  .lang-picker__btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:36px;padding:6px 12px;border:0;border-radius:999px;corner-shape:squircle;background:var(--lift,rgba(20,30,60,.05));color:var(--ink,#14161d);font:inherit;font-size:.82rem;font-weight:600;line-height:1;cursor:pointer;white-space:nowrap;transition:background-color .18s}
  .lang-picker__btn svg{width:15px;height:15px;flex:none}
  .lang-picker__menu{position:absolute;top:calc(100% + 10px);right:0;z-index:200;width:172px;max-height:min(60vh,420px);overflow-y:auto;padding:6px;border-radius:20px;corner-shape:squircle;background:var(--menu-bg,rgba(255,255,255,.97));backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);box-shadow:0 16px 44px rgba(0,0,0,.16),inset 0 0 0 1px var(--hairline,rgba(20,30,60,.14));opacity:0;visibility:hidden;transform:translateY(-6px);transition:opacity .18s,transform .18s,visibility .18s}
  .lang-picker.is-open .lang-picker__menu{opacity:1;visibility:visible;transform:none}
  .lang-picker__item{display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border-radius:12px;color:var(--ink-soft,rgba(20,22,29,.66));font-size:.88rem;font-weight:500;text-decoration:none;line-height:1.2}
  .lang-picker__item:hover{background:var(--lift,rgba(20,30,60,.05))}
  .lang-picker__item.is-active{color:var(--link,#0a6bdd);font-weight:700}
  .lang-picker__item.is-active::after{content:"✓";font-size:.8rem}
  @media (prefers-color-scheme:dark){.lang-picker__btn{background:rgba(255,255,255,.09);color:#f5f6fa}.lang-picker__menu{background:rgba(16,17,22,.97)}.lang-picker__item{color:rgba(245,246,250,.7)}}
  `;
  document.head.appendChild(s);
}

window.init404I18n = function () {
  injectStyles();
  const code = window.PC404Lang;

  if (code !== "en") {
    document.documentElement.lang = code === "zh-Hans" ? "zh-CN" : code;
    capture(document.body);
    apply(code);
    // document.title 也在词典里（"404 - 页面找不到 | PC on iPhone"）
    const dt = DICTS[code] && DICTS[code][document.title.trim()];
    if (dt) document.title = dt;
  }

  const old = document.querySelector(".site-nav .lang-switch");
  if (old) old.replaceWith(picker(code));
};
