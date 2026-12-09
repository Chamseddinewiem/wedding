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

  function openEnvelope() {
    if (state.isEnvelopeOpen) return;
    state.isEnvelopeOpen = true;

    const overlay = document.getElementById('envelope-overlay');
    const main = document.getElementById('invitation-main');

    overlay.classList.add('is-opening');
    window.setTimeout(() => {
      overlay.classList.add('is-opened');
      main.removeAttribute('aria-hidden');
      main.classList.add('is-revealed');
      window.setTimeout(() => {
        overlay.classList.add('hidden');
      }, 740);
    }, 340);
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
