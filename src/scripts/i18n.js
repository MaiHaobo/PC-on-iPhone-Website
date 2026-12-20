/* ============================================================
   PC on iPhone — 多语言引擎
   ------------------------------------------------------------
   · 13 种语言：简体/繁体(台)/繁体(港)/英/日/韩/德/法/西/俄/波/捷/乌/孟
   · 英文由独立的 en-GB 目录承载（SEO 友好），其余语言即时替换 DOM
   · 语言偏好存 localStorage，可用 ?lang= 覆盖（便于分享与转发）
   ============================================================ */
import DICTS from "./i18n-data.js";
import EXTRA from "./i18n-extra.js";

// Copy added by the v2 rebuild is merged into the shared dictionary.
for (const lang of Object.keys(EXTRA)) {
  DICTS[lang] = Object.assign(DICTS[lang] || {}, EXTRA[lang]);
}

/* 语言清单：code 用于 URL/存储，label 显示给用户，en 走独立目录 */
const LANGS = [
  { code: "zh-Hans", label: "简体中文", short: "简", enGB: false },
  { code: "zh-Hant", label: "繁體中文", short: "繁", enGB: false },
  { code: "zh-HK", label: "香港繁體", short: "港", enGB: false },
  { code: "en", label: "English", short: "EN", enGB: true },
  { code: "ja", label: "日本語", short: "日", enGB: false },
  { code: "ko", label: "한국어", short: "한", enGB: false },
  { code: "de", label: "Deutsch", short: "DE", enGB: false },
  { code: "fr", label: "Français", short: "FR", enGB: false },
  { code: "es", label: "Español", short: "ES", enGB: false },
  { code: "ru", label: "Русский", short: "RU", enGB: false },
  { code: "pl", label: "Polski", short: "PL", enGB: false },
  { code: "cs", label: "Čeština", short: "CS", enGB: false },
  { code: "uk", label: "Українська", short: "UK", enGB: false },
  { code: "bn", label: "বাংলা", short: "বাং", enGB: false },
];

const STORE_KEY = "pc-on-iphone-lang";
const DEFAULT_LANG = "zh-Hans";

/* 当前页面是否是英文目录页 */
function isEnglishPage() {
  return /(^|\/)en-GB\//.test(location.pathname);
}

/* 当前页面文件名（用于英文目录互相跳转） */
function currentFileName() {
  const name = location.pathname.split("/").pop() || "index.html";
  return /\.html?$/.test(name) ? name : "index.html";
}

/* 读取当前语言：URL 参数 > localStorage > 页面默认 */
function getLang() {
  const params = new URLSearchParams(location.search);
  const q = params.get("lang");
  if (q && LANGS.some((l) => l.code === q)) return q;
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved && LANGS.some((l) => l.code === saved)) return saved;
  } catch (e) {}
  return isEnglishPage() ? "en" : DEFAULT_LANG;
}

/* 语言切换目标 URL */
function langUrl(lang) {
  const cur = currentFileName();
  if (lang.enGB) {
    // 跳到英文目录对应页
    if (isEnglishPage()) return cur;
    return `../en-GB/${cur}`;
  }
  // 其它语言：留在中文页，带 lang 参数
  if (isEnglishPage()) {
    return `../${cur}?lang=${encodeURIComponent(lang.code)}`;
  }
  const u = new URL(location.href);
  u.searchParams.set("lang", lang.code);
  return u.pathname + u.search + u.hash;
}

/* 把一段文本按词典翻译；不在词典里就原样返回 */
function translateText(text) {
  const dict = DICTS[currentLang];
  if (!dict) return text;
  const key = text.trim();
  return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : text;
}

/* 遍历 DOM 文本节点替换；跳过脚本、样式、SVG、语言选择器自身 */
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "SVG", "NOSCRIPT", "CODE", "PRE"]);
function applyDict(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const p = node.parentElement;
      if (!p) return NodeFilter.FILTER_REJECT;
      if (SKIP_TAGS.has(p.tagName)) return NodeFilter.FILTER_REJECT;
      if (p.closest("[data-i18n-skip]")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes = [];
  let n;
  while ((n = walker.nextNode())) nodes.push(n);
  nodes.forEach((node) => {
    const translated = translateText(node.nodeValue);
    if (translated !== node.nodeValue) node.nodeValue = translated;
  });

  // 处理属性型文案
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const k = el.getAttribute("data-i18n-placeholder");
    if (DICTS[currentLang] && DICTS[currentLang][k]) el.placeholder = DICTS[currentLang][k];
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    const k = el.getAttribute("data-i18n-aria");
    if (DICTS[currentLang] && DICTS[currentLang][k]) el.setAttribute("aria-label", DICTS[currentLang][k]);
  });
}

/* 生成语言选择器（胶囊下拉） */
function buildLangPicker(current) {
  const wrap = document.createElement("div");
  wrap.className = "lang-picker";
  wrap.setAttribute("data-i18n-skip", "");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "lang-picker__btn";
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  const cur = LANGS.find((l) => l.code === current) || LANGS[0];
  btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.8 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.8-3.9-9S9.4 5.6 12 3z"/></svg><span class="lang-picker__cur">${cur.short}</span>`;

  const menu = document.createElement("div");
  menu.className = "lang-picker__menu";
  menu.setAttribute("role", "listbox");
  LANGS.forEach((l) => {
    const a = document.createElement("a");
    a.className = "lang-picker__item" + (l.code === current ? " is-active" : "");
    a.href = langUrl(l);
    a.setAttribute("role", "option");
    a.setAttribute("lang", l.code);
    if (l.code === current) a.setAttribute("aria-selected", "true");
    a.textContent = l.label;
    if (!l.enGB && !isEnglishPage()) {
      // 中文基座页：即时切换，不跳转，仅替换 DOM + 更新地址栏
      a.addEventListener("click", (e) => {
        e.preventDefault();
        switchLang(l.code);
      });
    }
    // en-GB 页上的非英文选项走默认 href 跳转回中文基座页
    menu.appendChild(a);
  });

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = wrap.classList.toggle("is-open");
    btn.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", (e) => {
    if (!wrap.contains(e.target)) {
      wrap.classList.remove("is-open");
      btn.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      wrap.classList.remove("is-open");
      btn.setAttribute("aria-expanded", "false");
    }
  });

  wrap.appendChild(btn);
  wrap.appendChild(menu);
  return wrap;
}

/* 即时切换语言（仅非英文） */
function switchLang(code) {
  if (!DICTS[code]) return;
  currentLang = code;
  try {
    localStorage.setItem(STORE_KEY, code);
  } catch (e) {}
  const u = new URL(location.href);
  u.searchParams.set("lang", code);
  history.replaceState(null, "", u.pathname + u.search + u.hash);
  document.documentElement.lang = code === "zh-Hans" ? "zh-CN" : code;

  // 重建选择器状态（保留 nav / footer 修饰类）
  document.querySelectorAll(".lang-picker").forEach((old) => {
    const fresh = buildLangPicker(code);
    if (old.classList.contains("lang-picker--nav")) fresh.classList.add("lang-picker--nav");
    if (old.classList.contains("lang-picker--footer")) fresh.classList.add("lang-picker--footer");
    old.replaceWith(fresh);
  });
  // 恢复正文（先还原到中文原文，再套用新语言），避免多次叠加翻译
  restoreAndApply();
}

let currentLang = DEFAULT_LANG;

/* 记录原文，保证反复切换不叠加（数组记录 {node, text}，可遍历） */
let originals = [];
function captureOriginals(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const p = node.parentElement;
      if (!p || SKIP_TAGS.has(p.tagName) || p.closest("[data-i18n-skip]")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const seen = new Set(originals.map((o) => o.node));
  let n;
  while ((n = walker.nextNode())) {
    if (!seen.has(n)) {
      originals.push({ node: n, text: n.nodeValue });
      seen.add(n);
    }
  }
}

function restoreAndApply() {
  // 先把所有已知节点还原为原文
  originals.forEach((o) => {
    if (o.node.isConnected) o.node.nodeValue = o.text;
  });
  captureOriginals(document.body);
  applyDict(document.body);
}

/* 主入口 */
export function initI18n() {
  currentLang = getLang();

  // 英文目录页：由 en-GB 独立承载，不做 DOM 翻译，只更新语言选择器链接
  if (isEnglishPage()) {
    document.documentElement.lang = "en-GB";
    injectPickers("en");
    return;
  }

  document.documentElement.lang = currentLang === "zh-Hans" ? "zh-CN" : currentLang;
  if (currentLang !== "zh-Hans" && currentLang !== "en") {
    captureOriginals(document.body);
    applyDict(document.body);
  }
  injectPickers(currentLang);
}

/* 把页面里现有的语言按钮替换成统一选择器 */
function injectPickers(current) {
  const navSwitch = document.querySelector(".site-nav .lang-switch");
  const footerSwitch = document.querySelector(".lang-switch--footer");

  if (navSwitch) {
    const picker = buildLangPicker(current);
    picker.classList.add("lang-picker--nav");
    navSwitch.replaceWith(picker);
  }
  if (footerSwitch) {
    const picker = buildLangPicker(current);
    picker.classList.add("lang-picker--footer");
    footerSwitch.replaceWith(picker);
  }
}
