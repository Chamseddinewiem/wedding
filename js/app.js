/**
 * Chamseddine & Wiem — Personalized Wedding Invitation
 * Privacy-first URL personalization (no guest list stored in repo),
 * bilingual English (LTR) / Arabic (RTL) switching, and live countdown.
 */
(() => {
  'use strict';

  const CONFIG = {
    // Monday, 21 December 2026 at 18:00 Tunisia Time (CET, UTC+1)
    eventIso: '2026-12-21T18:00:00+01:00',
    mapsUrl: 'https://maps.google.com/?q=36.80977,10.09366',
    maxGuestLength: 80,
    storageLangKey: 'cw_wedding_lang'
  };

  const I18N = {
    en: {
      dir: 'ltr',
      pageTitle: (guest) =>
        guest ? `Wedding Invitation for ${guest} — Chamseddine & Wiem` : 'Chamseddine & Wiem — Wedding Invitation',
      monogram: 'C&W',
      monogramSpaced: 'C & W',
      envFor: 'Invitation For',
      envBtn: 'Open Invitation',
      envHint: '21 December 2026 · 18:00 · Palais Kobbet Ennhas',
      salutationPrefix: 'Dear',
      genericGuest: 'Honored Guest',
      inviteLine: 'You are warmly invited to celebrate the wedding of',
      coupleHtml: 'Chamseddine <span class="amp">&amp;</span> Wiem',
      labelDate: 'Date',
      valDate: 'Mon, 21 Dec 2026',
      labelTime: 'Time',
      labelVenue: 'Location',
      valVenue: 'Palais Kobbet Ennhas, Manouba',
      cdHeading: 'Counting Down',
      cdDays: 'Days',
      cdHours: 'Hrs',
      cdMins: 'Min',
      cdSecs: 'Sec',
      cdLiveMsg: 'The celebration has begun!',
      btnMaps: 'Open in Google Maps ↗',
      qrTitle: 'Scan for GPS Location',
      qrDesc: '53 Ave Habib Bourguiba, La Manouba',
      btnCopy: 'Copy Maps Link',
      closing: 'We look forward to celebrating with you.',
      toastCopied: 'Google Maps link copied!'
    },
    ar: {
      dir: 'rtl',
      pageTitle: (guest) =>
        guest ? `دعوة زفاف إلى ${guest} — شمس الدين و وئام` : 'شمس الدين و وئام — دعوة زفاف',
      monogram: 'ش و',
      monogramSpaced: 'ش · و',
      envFor: 'دعوة خاصة إلى',
      envBtn: 'افتح الدعوة',
      envHint: '21 ديسمبر 2026 · الساعة 18:00 · قصر قبة النحاس',
      salutationPrefix: 'ضيفنا العزيز',
      genericGuest: 'ضيفنا الكريم',
      inviteLine: 'نتشرف بدعوتكم لحضور حفل زفاف',
      coupleHtml: 'شمس الدين <span class="amp">و</span> وئام',
      labelDate: 'التاريخ',
      valDate: 'الإثنين 21 ديسمبر 2026',
      labelTime: 'الساعة',
      labelVenue: 'المكان',
      valVenue: 'قصر قبة النحاس، منوبة',
      cdHeading: 'العد التنازلي للحفل',
      cdDays: 'يوم',
      cdHours: 'ساعة',
      cdMins: 'دقيقة',
      cdSecs: 'ثانية',
      cdLiveMsg: 'أهلاً بكم في ليلة فرحتنا!',
      btnMaps: 'فتح الموقع في خرائط Google ↗',
      qrTitle: 'امسح الرمز للوصول للموقع',
      qrDesc: '53 شارع الحبيب بورقيبة، منوبة',
      btnCopy: 'نسخ رابط الموقع',
      closing: 'يسعدنا حضوركم ومشاركتنا فرحتنا.',
      toastCopied: 'تم نسخ رابط الموقع!'
    }
  };

  /**
   * Decode a URL-safe Base64 (UTF-8) token into a clean guest display name.
   * Works identically for Latin, French accented, and Arabic characters.
   */
  function decodeBase64UrlUtf8(token) {
    if (!token || typeof token !== 'string') return '';
    try {
      const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
      const padLength = (4 - (normalized.length % 4)) % 4;
      const padded = normalized + '='.repeat(padLength);
      const binary = atob(padded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    } catch {
      return '';
    }
  }

  /**
   * Sanitize guest name: strip control characters, normalize spaces, enforce length limit.
   * Always rendered via textContent (never innerHTML) to prevent XSS.
   */
  function sanitizeGuestName(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, CONFIG.maxGuestLength);
  }

  function extractGuestNameFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('g') || params.get('invite');
    if (encoded) {
      const decoded = sanitizeGuestName(decodeBase64UrlUtf8(encoded));
      if (decoded) return decoded;
    }
    const plain = params.get('name');
    if (plain) {
      return sanitizeGuestName(plain);
    }
    return '';
  }

  function detectInitialLanguage(guestName) {
    const params = new URLSearchParams(window.location.search);
    const urlLang = (params.get('lang') || '').toLowerCase();
    if (urlLang === 'ar' || urlLang === 'en') return urlLang;

    try {
      const saved = localStorage.getItem(CONFIG.storageLangKey);
      if (saved === 'ar' || saved === 'en') return saved;
    } catch {
      // Ignore storage access restrictions
    }

    // If the personalized guest name itself is written in Arabic script, start in Arabic
    if (guestName && /[\u0600-\u06FF]/.test(guestName)) {
      return 'ar';
    }
    return 'en';
  }

  const state = {
    guestName: extractGuestNameFromUrl(),
    lang: 'en',
    isEnvelopeOpen: false,
    toastTimer: null
  };

  function applyLanguage(lang, persist = true) {
    state.lang = lang === 'ar' ? 'ar' : 'en';
    const t = I18N[state.lang];

    document.documentElement.lang = state.lang;
    document.documentElement.dir = t.dir;
    document.title = t.pageTitle(state.guestName);

    if (persist) {
      try {
        localStorage.setItem(CONFIG.storageLangKey, state.lang);
      } catch {
        // Ignore storage restrictions
      }
    }

    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      const active = btn.getAttribute('data-lang-btn') === state.lang;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (typeof t[key] === 'string') {
        el.textContent = t[key];
      }
    });

    const coupleHeading = document.getElementById('couple-names-heading');
    if (coupleHeading) {
      coupleHeading.innerHTML = t.coupleHtml;
    }

    const displayGuest = state.guestName || t.genericGuest;
    document.querySelectorAll('.guest-name-display').forEach((el) => {
      el.textContent = displayGuest;
    });
  }

  /**
   * Lightweight 60fps Champagne-Gold Stardust & Ivory Petal burst
   * emanating from the wax seal when the guest opens the invitation.
   */
  function launchCelebrationBurst(originEl) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const canvas = document.getElementById('celebration-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let originX = width * 0.5;
    let originY = height * 0.44;
    if (originEl) {
      const rect = originEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        originX = rect.left + rect.width / 2;
        originY = rect.top + rect.height / 2;
      }
    }

    const palette = [
      '#D9B66B', // champagne gold
      '#F0D79A', // light gold foil
      '#B58E49', // burnished gold
      '#FAF2E2', // warm ivory petal
      '#EAD7B7'  // silk cream
    ];

    const particles = [];
    const count = width < 480 ? 52 : 68;

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 2.1 + Math.random() * 5.2;
      const kind = i % 5 === 0 ? 'star' : i % 3 === 0 ? 'petal' : 'dot';
      particles.push({
        x: originX + (Math.random() - 0.5) * 20,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (1.8 + Math.random() * 2.2),
        gravity: kind === 'petal' ? 0.042 : 0.055,
        drag: 0.978,
        size: kind === 'petal' ? 4.5 + Math.random() * 4.5 : kind === 'star' ? 4 + Math.random() * 3.5 : 1.8 + Math.random() * 2.6,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.14,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.05 + Math.random() * 0.06,
        color: palette[i % palette.length],
        alpha: 1,
        decay: 0.0085 + Math.random() * 0.0065,
        kind
      });
    }

    let rafId = null;

    function drawFourPointStar(x, y, r) {
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r);
      ctx.closePath();
      ctx.fill();
    }

    function frame() {
      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (p.alpha <= 0.01) continue;
        alive += 1;

        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.wobble += p.wobbleSpeed;
        p.x += p.vx + (p.kind === 'petal' ? Math.sin(p.wobble) * 0.45 : 0);
        p.y += p.vy;
        p.rotation += p.vRot;
        p.alpha = Math.max(0, p.alpha - p.decay);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.kind === 'star') {
          drawFourPointStar(0, 0, p.size);
        } else if (p.kind === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (alive > 0) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        if (rafId) window.cancelAnimationFrame(rafId);
      }
    }

    rafId = window.requestAnimationFrame(frame);
  }

  function openEnvelope() {
    if (state.isEnvelopeOpen) return;
    state.isEnvelopeOpen = true;

    const overlay = document.getElementById('envelope-overlay');
    const main = document.getElementById('invitation-main');
    const sealBtn = document.getElementById('wax-seal-btn');

    overlay.classList.add('is-opening');

    // Burst golden sparkles & ivory petals right as the wax seal breaks and flap unfolds
    window.setTimeout(() => {
      launchCelebrationBurst(sealBtn);
    }, 150);

    // Lift the envelope curtain after flap + rising letter peek finish
    window.setTimeout(() => {
      overlay.classList.add('is-opened');
      main.removeAttribute('aria-hidden');
      main.classList.add('is-revealed');
      window.setTimeout(() => {
        overlay.classList.add('hidden');
      }, 880);
    }, 680);
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 2800);
  }

  function copyMapsLink() {
    const text = CONFIG.mapsUrl;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(I18N[state.lang].toastCopied),
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    try {
      document.execCommand('copy');
      showToast(I18N[state.lang].toastCopied);
    } catch {
      showToast(text);
    }
    document.body.removeChild(input);
  }

  function startCountdown() {
    const targetMs = new Date(CONFIG.eventIso).getTime();
    const elDays = document.getElementById('cd-days');
    const elHours = document.getElementById('cd-hours');
    const elMins = document.getElementById('cd-mins');
    const elSecs = document.getElementById('cd-secs');
    const grid = document.getElementById('countdown-grid');
    const liveMsg = document.getElementById('countdown-live-msg');

    function tick() {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        grid.classList.add('hidden');
        liveMsg.classList.remove('hidden');
        return;
      }

      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);

      elDays.textContent = String(days).padStart(2, '0');
      elHours.textContent = String(hours).padStart(2, '0');
      elMins.textContent = String(mins).padStart(2, '0');
      elSecs.textContent = String(secs).padStart(2, '0');
    }

    tick();
    window.setInterval(tick, 1000);
  }

  function init() {
    state.lang = detectInitialLanguage(state.guestName);
    applyLanguage(state.lang, false);
    startCountdown();

    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyLanguage(btn.getAttribute('data-lang-btn'), true);
      });
    });

    const sealBtn = document.getElementById('wax-seal-btn');
    const openBtn = document.getElementById('open-envelope-btn');
    if (sealBtn) sealBtn.addEventListener('click', openEnvelope);
    if (openBtn) openBtn.addEventListener('click', openEnvelope);

    const copyBtn = document.getElementById('copy-map-btn');
    if (copyBtn) copyBtn.addEventListener('click', copyMapsLink);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
