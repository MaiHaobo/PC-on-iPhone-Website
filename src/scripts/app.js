/* ============================================================
   PC on iPhone — site behaviour (rebuilt v2)
   Nav, scroll effects, gallery filters, feedback form, i18n and
   the liquid-glass material.
   ============================================================ */
import { initI18n } from './i18n.js';
import { initLiquidGlass } from './liquid-glass.js';

function initMobileNav() {
  const nav = document.querySelector('.site-nav');
  const toggle = document.querySelector('.nav-toggle');
  if (!nav || !toggle) return;

  const syncMenuGlass = () => {
    const lg = window.liquidGlass;
    if (!lg || !lg.sync) return;
    // The panel slides in with a transform, so re-align the refracted copy
    // once it starts moving and again when the transition has settled.
    requestAnimationFrame(() => lg.sync());
    setTimeout(() => lg.sync(), 240);
  };

  const setOpen = (open) => {
    const changed = nav.dataset.open !== String(open);
    nav.dataset.open = String(open);
    toggle.setAttribute('aria-expanded', String(open));
    if (changed && open) syncMenuGlass();
  };

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(nav.dataset.open !== 'true');
  });

  nav.addEventListener('click', (e) => {
    if (e.target.closest('.nav-links a')) setOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });

  document.addEventListener('click', (e) => {
    if (!nav.contains(e.target)) setOpen(false);
  });
}

// On phones the nav links become a dropdown panel; give it the liquid-glass
// material only while it is laid out as that panel (desktop keeps a plain row).
function initNavMenuGlass() {
  const links = document.querySelector('.nav-links');
  if (!links) return;
  const mq = window.matchMedia('(max-width: 1040px)');

  const apply = () => {
    if (mq.matches) {
      if (links.classList.contains('glass')) return;
      links.classList.add('glass');
      if (window.liquidGlass && window.liquidGlass.init) window.liquidGlass.init();
    } else {
      if (!links.classList.contains('glass')) return;
      links.classList.remove('glass');
      links.removeAttribute('data-lg-ready');
      links.querySelectorAll(':scope > .lg-refract-copy, :scope > .lg-drawn').forEach((n) => n.remove());
    }
  };

  apply();
  if (mq.addEventListener) mq.addEventListener('change', apply);
  else if (mq.addListener) mq.addListener(apply);
}

function initNavShadow() {
  const wrap = document.querySelector('.site-nav-wrap');
  if (!wrap) return;
  let ticking = false;
  const update = () => {
    wrap.dataset.stuck = window.scrollY > 8 ? 'true' : 'false';
    ticking = false;
  };
  update();
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });
}

function initYear() {
  const year = String(new Date().getFullYear());
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = year; });
}

function initReveal() {
  const targets = document.querySelectorAll('[data-reveal]');
  if (!targets.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;

  targets.forEach((el) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(16px)';
    el.style.transition = 'opacity .55s ease, transform .55s cubic-bezier(.2,.7,.3,1)';
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'none';
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });

  targets.forEach((el) => observer.observe(el));

  // Safety net: never leave content hidden if the observer never fires.
  setTimeout(() => {
    targets.forEach((el) => {
      if (el.style.opacity === '0') {
        el.style.opacity = '1';
        el.style.transform = 'none';
        observer.unobserve(el);
      }
    });
  }, 2600);
}

function initGalleryFilters() {
  const buttons = Array.from(document.querySelectorAll('.filter-btn'));
  const items = Array.from(document.querySelectorAll('.gallery-item'));
  if (!buttons.length || !items.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter || 'all';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      items.forEach((item) => {
        item.hidden = !(filter === 'all' || item.dataset.category === filter);
      });
      if (window.liquidGlass && window.liquidGlass.sync) window.liquidGlass.sync();
    });
  });
}

function initFeedbackForm() {
  const form = document.getElementById('feedback-form');
  if (!form) return;
  const btn = document.getElementById('submit-btn');
  const status = document.getElementById('form-status');
  const messages = {
    sending: form.dataset.msgSending || 'Sending…',
    success: form.dataset.msgSuccess || 'Sent. Thank you!',
    error: form.dataset.msgError || 'Failed to send. Please try GitHub instead.',
    network: form.dataset.msgNetwork || 'Network error. Please try again.',
  };
  // Split so the raw address never appears in the HTML source for scrapers.
  const user = '3602246802';
  const domain = 'qq.com';
  const endpoint = `https://formsubmit.co/ajax/${user}@${domain}`;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (btn.disabled) return;
    const original = btn.textContent;
    btn.disabled = true;
    btn.style.opacity = '0.7';
    btn.textContent = messages.sending;
    status.className = 'form-status';
    status.textContent = '';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        status.classList.add('success');
        status.textContent = messages.success;
        form.reset();
      } else {
        status.classList.add('error');
        status.textContent = messages.error;
      }
    } catch (e) {
      status.classList.add('error');
      status.textContent = messages.network;
    } finally {
      btn.textContent = original;
      btn.style.opacity = '1';
      btn.disabled = false;
    }
  });
}

export function initSite() {
  initMobileNav();
  initNavMenuGlass(); // flag the mobile dropdown before the glass pass
  initNavShadow();
  initYear();
  initReveal();
  initGalleryFilters();
  initFeedbackForm();
  initI18n();          // may rebuild nav/footer language pickers
  initLiquidGlass();   // enhance everything, including those pickers
}
