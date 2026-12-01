/* Builds the page from CONFIG, handles language + shared helpers (window.XP). */
(function () {
  'use strict';

  var C = (typeof CONFIG !== 'undefined' && CONFIG) || {};
  var LANG_KEY = 'xmasPromo:lang';
  var SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------- UI text (both languages) ---------- */
  var UI = {
    zh: {
      langLabel: '切換語言',
      endsIn: '倒數', day: '天', days: '天', ended: '活動已結束',
      specialsEyebrow: 'Christmas Specials',
      couponEyebrow: 'A Gift for You', couponTitle: '送你一份聖誕禮物',
      couponIntro: '拆開禮物，刮出代碼，結帳時出示給店員即可使用。',
      tapToUnwrap: '點我拆禮物', unwrapHint: '裡面有一張給你的優惠券',
      codeLabel: '優惠代碼', scratch: '刮開看代碼', reveal: '直接顯示代碼',
      validUntil: '有效期限', showStaff: '出示給店員', staffOnly: '店員專用：標記為已使用',
      used: '已使用', usedAt: '使用時間', expired: '已過期', expiredNote: '本次活動已結束，謝謝你的支持！',
      fsHint: '請將此畫面出示給店員', fsLive: '即時畫面 · 時間持續跳動', close: '關閉',
      pinTitle: '店員確認', pinPrompt: '請店員輸入店員密碼，確認後此優惠券將無法再次使用。',
      pinLabel: '店員密碼', pinWrong: '密碼不正確，請再試一次', confirm: '確認核銷', cancel: '取消',
      usedToast: '已核銷，謝謝光臨！',
      infoEyebrow: 'Visit Us', infoTitle: '來店資訊',
      address: '地址', openMap: '在 Google 地圖開啟', hours: '營業時間', phone: '電話', call: '撥打',
      instagram: 'Instagram', line: '加入 LINE', reserve: '線上訂位',
      shareEyebrow: 'Share the Joy', shareTitle: '分享給一起過節的朋友',
      share: '分享給朋友', copyLink: '複製連結', copied: '已複製連結！', copyFail: '無法自動複製，請手動複製網址',
      lineShare: '用 LINE 分享', websiteBy: '網站製作', music: '背景音樂',
      photoAlt: '照片'
    },
    en: {
      langLabel: 'Change language',
      endsIn: 'Ends in', day: 'day', days: 'days', ended: 'This promotion has ended',
      specialsEyebrow: 'Seasonal Menu',
      couponEyebrow: 'A Gift for You', couponTitle: 'Unwrap Your Coupon',
      couponIntro: 'Unwrap the gift, scratch for your code, and show it to our staff at checkout.',
      tapToUnwrap: 'Tap to unwrap your coupon', unwrapHint: 'There’s a little something inside',
      codeLabel: 'Coupon code', scratch: 'Scratch here', reveal: 'Reveal code',
      validUntil: 'Valid until', showStaff: 'Show to staff', staffOnly: 'Staff only: mark as used',
      used: 'USED', usedAt: 'Used at', expired: 'EXPIRED', expiredNote: 'This promotion has ended. Thank you!',
      fsHint: 'Please show this screen to our staff', fsLive: 'Live screen · clock is running', close: 'Close',
      pinTitle: 'Staff check', pinPrompt: 'Staff: enter the staff PIN. The coupon can’t be used again after this.',
      pinLabel: 'Staff PIN', pinWrong: 'Wrong PIN, please try again', confirm: 'Mark as used', cancel: 'Cancel',
      usedToast: 'Marked as used. Thank you!',
      infoEyebrow: 'Visit Us', infoTitle: 'Find Us',
      address: 'Address', openMap: 'Open in Google Maps', hours: 'Hours', phone: 'Phone', call: 'Call',
      instagram: 'Instagram', line: 'Add on LINE', reserve: 'Reserve a table',
      shareEyebrow: 'Share the Joy', shareTitle: 'Share with a friend',
      share: 'Share with a friend', copyLink: 'Copy link', copied: 'Link copied!', copyFail: 'Couldn’t copy — please copy the address manually',
      lineShare: 'Share on LINE', websiteBy: 'Website by', music: 'Music',
      photoAlt: 'photo'
    }
  };

  var SIZES = { hero: '1200 × 1500', item: '800 × 800' };

  /* ---------- state + helpers ---------- */
  var state = { lang: 'zh' };
  var bindings = [];
  var langListeners = [];

  function storeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }

  function has(v) {
    if (v == null || v === false) return false;
    if (typeof v === 'string') return v.trim() !== '';
    if (typeof v === 'object') {
      return Object.keys(v).some(function (k) { return typeof v[k] === 'string' && v[k].trim() !== ''; });
    }
    return true;
  }

  function tr(v) {
    if (v == null) return '';
    if (typeof v === 'string' || typeof v === 'number') return String(v);
    return v[state.lang] || v[C.defaultLang] || v.zh || v.en || '';
  }

  function ui(key) {
    var o = C.ui && C.ui[state.lang] && C.ui[state.lang][key];
    return o || UI[state.lang][key] || UI.zh[key] || key;
  }
  function uiExtend(d) {
    ['zh', 'en'].forEach(function (l) { if (d[l]) Object.keys(d[l]).forEach(function (k) { UI[l][k] = d[l][k]; }); });
  }

  function bindText(el, fn) { bindings.push({ el: el, fn: fn }); el.textContent = fn(); return el; }
  function bindAttr(el, attr, fn) { bindings.push({ el: el, fn: fn, attr: attr }); el.setAttribute(attr, fn()); return el; }

  function applyBindings() {
    bindings = bindings.filter(function (b) { return b.el.isConnected; });
    bindings.forEach(function (b) {
      var v = b.fn();
      if (b.attr) b.el.setAttribute(b.attr, v); else b.el.textContent = v;
    });
  }

  /* h('div', {class, text, attrs:{}, on:{}}, [children]) — text may be a function (re-evaluated on language change) */
  function h(tag, o, kids) {
    var el = document.createElement(tag);
    o = o || {};
    if (o.class) el.className = o.class;
    if (o.text != null) {
      if (typeof o.text === 'function') bindText(el, o.text); else el.textContent = o.text;
    }
    if (o.attrs) {
      Object.keys(o.attrs).forEach(function (k) {
        var v = o.attrs[k];
        if (v == null || v === false) return;
        if (typeof v === 'function') bindAttr(el, k, v); else el.setAttribute(k, v === true ? '' : v);
      });
    }
    if (o.on) Object.keys(o.on).forEach(function (k) { el.addEventListener(k, o.on[k]); });
    (kids || []).forEach(function (k) { if (k) el.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return el;
  }

  function svgUse(id, cls) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('class', cls || 'ic');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    var u = document.createElementNS(SVGNS, 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }
  function icon(name) { return svgUse('i-' + name, 'ic'); }

  var TZ = 'Asia/Taipei';
  function parts(date) {
    var out = {};
    try {
      new Intl.DateTimeFormat('en-US', {
        timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      }).formatToParts(date).forEach(function (p) { out[p.type] = p.value; });
    } catch (e) {
      out = { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(),
        hour: pad(date.getHours()), minute: pad(date.getMinutes()), second: pad(date.getSeconds()), weekday: '' };
    }
    return out;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WD_ZH = { Sun: '日', Mon: '一', Tue: '二', Wed: '三', Thu: '四', Fri: '五', Sat: '六' };

  /* opts: {time, seconds, weekday} — always shown in Taiwan time */
  function fmtDate(date, opts) {
    opts = opts || {};
    var p = parts(date), s;
    if (state.lang === 'zh') {
      s = p.year + '/' + p.month + '/' + p.day;
      if (opts.weekday && WD_ZH[p.weekday]) s += '（' + WD_ZH[p.weekday] + '）';
    } else {
      s = (opts.weekday && p.weekday ? p.weekday + ', ' : '') + MONTHS[+p.month - 1] + ' ' + p.day + ', ' + p.year;
    }
    if (opts.time) s += ' ' + p.hour + ':' + p.minute + (opts.seconds ? ':' + p.second : '');
    return s;
  }
  function fmtTime(date) { var p = parts(date); return p.hour + ':' + p.minute + ':' + p.second; }

  var reducedMotion = function () {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  var toastTimer;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  }

  /* Scroll lock + focus return for overlays */
  var lockCount = 0;
  function lockScroll(on) {
    lockCount = Math.max(0, lockCount + (on ? 1 : -1));
    document.documentElement.classList.toggle('is-locked', lockCount > 0);
  }

  /* ---------- illustrated pine branch (generated once into the sprite) ---------- */
  function buildPineSymbol() {
    var defs = document.querySelector('svg defs');
    if (!defs || document.getElementById('d-pine')) return;
    var sym = document.createElementNS(SVGNS, 'symbol');
    sym.setAttribute('id', 'd-pine');
    sym.setAttribute('viewBox', '0 0 220 90');
    var dark = [], light = [];

    function q(p0, p1, p2, t) {
      var a = 1 - t;
      return [a * a * p0[0] + 2 * a * t * p1[0] + t * t * p2[0], a * a * p0[1] + 2 * a * t * p1[1] + t * t * p2[1]];
    }
    function twig(p0, p1, p2, len, step, seed) {
      var d = [];
      d.push('M' + p0[0] + ' ' + p0[1] + 'Q' + p1[0] + ' ' + p1[1] + ' ' + p2[0] + ' ' + p2[1]);
      var i = 0;
      for (var t = 0.04; t <= 1.001; t += step) {
        var p = q(p0, p1, p2, t), n = q(p0, p1, p2, Math.min(1, t + 0.01));
        var ang = Math.atan2(n[1] - p[1], n[0] - p[0]);
        var L = len * (1 - 0.55 * t) * (0.85 + 0.3 * (((i * 7 + seed) % 5) / 5));
        [-1, 1].forEach(function (side) {
          var a = ang + side * 0.95;
          var x = p[0] + Math.cos(a) * L, y = p[1] + Math.sin(a) * L;
          (i % 2 ? light : dark).push('M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'L' + x.toFixed(1) + ' ' + y.toFixed(1));
        });
        i++;
      }
      return d.join('');
    }
    var stems = '';
    stems += twig([4, 72], [100, 70], [214, 22], 17, 0.032, 1);
    stems += twig([70, 64], [92, 40], [108, 22], 10, 0.09, 2);
    stems += twig([140, 46], [168, 50], [190, 58], 9, 0.1, 3);
    stems += twig([40, 70], [54, 82], [74, 86], 9, 0.11, 4);

    sym.innerHTML =
      '<path d="' + stems + '" stroke="#5a3d2b" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".75"/>' +
      '<path d="' + dark.join('') + '" stroke="var(--secondary)" stroke-width="1.7" fill="none" stroke-linecap="round"/>' +
      '<path d="' + light.join('') + '" stroke="var(--secondary)" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".62"/>' +
      '<g fill="var(--primary)"><circle cx="118" cy="62" r="3.6"/><circle cx="124.5" cy="66" r="3.1"/><circle cx="117" cy="69" r="2.8"/></g>' +
      '<g fill="#fff" opacity=".45"><circle cx="117" cy="61" r="1"/><circle cx="123.6" cy="65" r=".9"/></g>';
    defs.appendChild(sym);
  }

  /* ---------- photos with neat placeholders ---------- */
  function placeholder(src, kind) {
    var name = (src || '').replace(/^.*\//, '');
    var ph = h('div', { class: 'ph', attrs: { 'aria-hidden': 'true' } }, [
      icon('photo'),
      src ? h('span', { class: 'ph-name', text: src }) : null,
      src && SIZES[kind] ? h('span', { class: 'ph-size', text: SIZES[kind] }) : null
    ]);
    ph.title = name;
    return ph;
  }

  function photo(src, altFn, kind) {
    var wrap = h('div', { class: 'photo photo--' + kind });
    if (!has(src)) {
      wrap.classList.add('is-missing');
      wrap.appendChild(placeholder('', kind));
      return wrap;
    }
    var img = document.createElement('img');
    bindAttr(img, 'alt', altFn);
    img.decoding = 'async';
    if (kind === 'hero') img.setAttribute('fetchpriority', 'high'); else img.loading = 'lazy';
    img.addEventListener('load', function () { wrap.classList.add('is-loaded'); });
    img.addEventListener('error', function () {
      img.remove();
      wrap.classList.add('is-missing');
      wrap.appendChild(placeholder(src, kind));
    });
    img.src = src;
    wrap.appendChild(img);
    return wrap;
  }

  function sectionHead(eyebrowFn, titleFn, light) {
    return h('header', { class: 'sec-head' + (light ? ' sec-head--light' : '') }, [
      h('p', { class: 'eyebrow', text: eyebrowFn }),
      h('h2', { class: 'sec-title', text: titleFn }),
      divider()
    ]);
  }

  function divider() {
    return h('div', { class: 'divider', attrs: { 'aria-hidden': 'true' } }, [
      h('span', { class: 'divider-line' }), svgUse('d-sparkle', 'divider-star'), h('span', { class: 'divider-line' })
    ]);
  }

  /* ---------- sections ---------- */
  function buildTopbar() {
    var shop = C.shop || {};
    var logoBox = h('span', { class: 'logo' });
    var mono = function () { return (tr(shop.name) || '★').trim().charAt(0); };
    if (has(shop.logo)) {
      var img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.addEventListener('error', function () { img.remove(); logoBox.classList.add('is-mono'); logoBox.appendChild(bindText(h('span'), mono)); });
      img.src = shop.logo;
      logoBox.appendChild(img);
    } else {
      logoBox.classList.add('is-mono');
      logoBox.appendChild(bindText(h('span'), mono));
    }

    var zhBtn = h('button', { class: 'lang-btn', text: '中', attrs: { type: 'button', lang: 'zh-Hant', 'data-lang': 'zh', 'aria-label': '中文' } });
    var enBtn = h('button', { class: 'lang-btn', text: 'EN', attrs: { type: 'button', lang: 'en', 'data-lang': 'en', 'aria-label': 'English' } });
    [zhBtn, enBtn].forEach(function (b) { b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); }); });

    return h('header', { class: 'topbar' }, [
      h('a', { class: 'brand', attrs: { href: '#top' } }, [logoBox, h('span', { class: 'brand-name', text: function () { return tr(shop.name); } })]),
      h('div', { class: 'lang-toggle', attrs: { role: 'group', 'aria-label': function () { return ui('langLabel'); } } }, [zhBtn, enBtn])
    ]);
  }

  function buildHero() {
    var hero = C.hero || {};
    var cd = h('p', { class: 'countdown', attrs: { 'aria-live': 'off' } });
    var section = h('section', { class: 'hero', attrs: { id: 'top' } }, [
      h('div', { class: 'hero-frame' }, [
        photo(hero.photo, function () { return tr(C.shop && C.shop.name) + ' ' + ui('photoAlt'); }, 'hero'),
        h('div', { class: 'hero-vignette' }),
        h('div', { class: 'hero-copy' }, [
          has(hero.title) ? h('h1', { class: 'hero-title', text: function () { return tr(hero.title); } }) : null,
          has(hero.subtitle) ? h('p', { class: 'hero-sub', text: function () { return tr(hero.subtitle); } }) : null
        ])
      ]),
      svgUse('d-pine', 'pine pine--left'),
      svgUse('d-pine', 'pine pine--right'),
      h('div', { class: 'ornaments', attrs: { 'aria-hidden': 'true' } }, [
        svgUse('d-ornament', 'orn orn--1'), svgUse('d-ornament', 'orn orn--2'), svgUse('d-ornament', 'orn orn--3')
      ]),
      has(C.promoEndISO) ? cd : null
    ]);
    if (has(C.promoEndISO) && window.XPCountdown) window.XPCountdown.start(cd, C.promoEndISO);
    return section;
  }

  function buildSpecials() {
    var list = (C.specials || []).filter(function (s) { return s && (has(s.name) || has(s.photo)); });
    if (!list.length) return null;
    var grid = h('div', { class: 'specials' });
    list.forEach(function (s) {
      var card = h('article', { class: 'card' }, [
        photo(s.photo, function () { return tr(s.name); }, 'item'),
        has(s.tag) ? h('span', { class: 'ribbon', text: function () { return tr(s.tag); } }) : null,
        h('div', { class: 'card-body' }, [
          has(s.name) ? h('h3', { class: 'card-name', text: function () { return tr(s.name); } }) : null,
          has(s.price) ? h('p', { class: 'card-price', text: function () { return tr(s.price); } }) : null
        ])
      ]);
      // gentle lift on tap
      card.addEventListener('pointerdown', function () { card.classList.add('is-tapped'); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
        card.addEventListener(ev, function () { setTimeout(function () { card.classList.remove('is-tapped'); }, 180); });
      });
      grid.appendChild(card);
    });
    return h('section', { class: 'sec sec--specials reveal', attrs: { id: 'specials' } }, [
      sectionHead(function () { return ui('specialsEyebrow'); },
        function () { return tr(C.specialsTitle) || (state.lang === 'zh' ? '聖誕限定' : 'Christmas Specials'); }),
      grid
    ]);
  }

  function buildCoupon() {
    if (!C.coupon || !window.XPCoupon) return null;
    var stage = h('div', { class: 'coupon-stage' });
    var sec = h('section', { class: 'sec sec--coupon reveal', attrs: { id: 'coupon' } }, [
      svgUse('d-pine', 'pine pine--coupon-l'),
      svgUse('d-pine', 'pine pine--coupon-r'),
      sectionHead(function () { return ui('couponEyebrow'); }, function () { return ui('couponTitle'); }, true),
      h('p', { class: 'sec-intro', text: function () { return ui('couponIntro'); } }),
      stage
    ]);
    window.XPCoupon.mount(stage);
    return sec;
  }

  function btnLink(href, iconName, labelFn, cls, external) {
    var a = h('a', { class: 'btn ' + (cls || ''), attrs: { href: href } }, [icon(iconName), h('span', { text: labelFn })]);
    if (external) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  }

  function buildInfo() {
    var s = C.shop || {};
    var rows = [];
    if (has(s.address)) {
      var map = has(s.mapLink) ? s.mapLink
        : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(tr(s.address.zh ? { zh: s.address.zh } : s.address));
      rows.push(h('div', { class: 'info-row' }, [
        h('span', { class: 'info-ic' }, [icon('pin')]),
        h('div', { class: 'info-main' }, [
          h('p', { class: 'info-label', text: function () { return ui('address'); } }),
          h('p', { class: 'info-value', text: function () { return tr(s.address); } }),
          btnLink(map, 'out', function () { return ui('openMap'); }, 'btn-text', true)
        ])
      ]));
    }
    if (has(s.hours)) {
      rows.push(h('div', { class: 'info-row' }, [
        h('span', { class: 'info-ic' }, [icon('clock')]),
        h('div', { class: 'info-main' }, [
          h('p', { class: 'info-label', text: function () { return ui('hours'); } }),
          h('p', { class: 'info-value', text: function () { return tr(s.hours); } })
        ])
      ]));
    }
    if (has(s.phone)) {
      var tel = 'tel:' + String(s.phone).replace(/[^\d+]/g, '');
      rows.push(h('a', { class: 'info-row info-row--link', attrs: { href: tel } }, [
        h('span', { class: 'info-ic' }, [icon('phone')]),
        h('div', { class: 'info-main' }, [
          h('p', { class: 'info-label', text: function () { return ui('phone'); } }),
          h('p', { class: 'info-value info-phone', text: s.phone })
        ]),
        h('span', { class: 'info-call', text: function () { return ui('call'); } })
      ]));
    }

    var btns = [];
    if (has(s.reserveLink)) btns.push(btnLink(s.reserveLink, 'calendar', function () { return ui('reserve'); }, 'btn-primary btn-wide', true));
    if (has(s.instagram)) btns.push(btnLink(s.instagram, 'ig', function () { return ui('instagram'); }, 'btn-outline', true));
    if (has(s.line)) btns.push(btnLink(s.line, 'line', function () { return ui('line'); }, 'btn-outline btn-line', true));

    var halves = btns.filter(function (b) { return !b.classList.contains('btn-wide'); });
    if (halves.length === 1) halves[0].classList.add('btn-wide');
    if (!rows.length && !btns.length) return null;
    return h('section', { class: 'sec sec--info reveal', attrs: { id: 'info' } }, [
      sectionHead(function () { return ui('infoEyebrow'); }, function () { return ui('infoTitle'); }),
      rows.length ? h('div', { class: 'info-card' }, rows) : null,
      btns.length ? h('div', { class: 'info-btns' }, btns) : null
    ]);
  }

  function shareUrl() {
    if (has(C.siteUrl)) return C.siteUrl;
    return location.href.split('#')[0];
  }
  function shareText() {
    return [tr(C.shop && C.shop.name), tr(C.hero && C.hero.title)].filter(Boolean).join('｜');
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = h('textarea', { attrs: { readonly: true } });
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  function buildShare() {
    var fallback = h('div', { class: 'share-fallback' }, [
      h('button', {
        class: 'btn btn-outline', attrs: { type: 'button' },
        on: {
          click: function () {
            copyText(shareUrl()).then(function () { toast(ui('copied')); }, function () { toast(ui('copyFail') + '\n' + shareUrl()); });
          }
        }
      }, [icon('link'), h('span', { text: function () { return ui('copyLink'); } })]),
      bindAttr(btnLink('#', 'line', function () { return ui('lineShare'); }, 'btn-outline btn-line', true), 'href', function () {
        return 'https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(shareUrl()) + '&text=' + encodeURIComponent(shareText());
      })
    ]);
    var canShare = typeof navigator.share === 'function';
    if (canShare) fallback.hidden = true;

    var main = h('button', {
      class: 'btn btn-primary btn-lg btn-wide', attrs: { type: 'button' },
      on: {
        click: function () {
          if (!canShare) { fallback.hidden = false; return; }
          navigator.share({ title: shareText(), text: shareText(), url: shareUrl() }).catch(function (err) {
            if (!err || err.name !== 'AbortError') fallback.hidden = false;
          });
        }
      }
    }, [icon('share'), h('span', { text: function () { return ui('share'); } })]);

    return h('section', { class: 'sec sec--share reveal', attrs: { id: 'share' } }, [
      sectionHead(function () { return ui('shareEyebrow'); }, function () { return ui('shareTitle'); }),
      canShare ? main : null,
      fallback
    ]);
  }

  function buildFooter() {
    var cr = C.credit || {};
    var credit = null;
    if (has(cr.name)) {
      credit = h('p', { class: 'credit' }, [
        h('span', { text: function () { return ui('websiteBy') + ' '; } }),
        has(cr.link) ? h('a', { text: function () { return tr(cr.name); }, attrs: { href: cr.link, target: '_blank', rel: 'noopener' } })
          : h('span', { text: function () { return tr(cr.name); } }),
        has(cr.instagram) ? h('span', { class: 'credit-sep', text: ' · ', attrs: { 'aria-hidden': 'true' } }) : null,
        has(cr.instagram) ? h('a', {
          text: '@' + String(cr.instagram).replace(/^@/, ''),
          attrs: { href: 'https://instagram.com/' + encodeURIComponent(String(cr.instagram).replace(/^@/, '')), target: '_blank', rel: 'noopener' }
        }) : null
      ]);
    }
    return h('footer', { class: 'footer' }, [
      svgUse('d-pine', 'pine pine--footer'),
      has(C.footerNote) ? h('p', { class: 'footer-note', text: function () { return tr(C.footerNote); } }) : null,
      has(C.shop && C.shop.name) ? h('p', { class: 'footer-shop', text: function () { return '© ' + new Date().getFullYear() + ' ' + tr(C.shop.name); } }) : null,
      credit
    ]);
  }

  function buildMusic() {
    if (!has(C.music)) return null;
    var audio = null;
    var btn = h('button', {
      class: 'music-btn', attrs: { type: 'button', 'aria-pressed': 'false', 'aria-label': function () { return ui('music'); } },
      on: {
        click: function () {
          if (!audio) { audio = new Audio(C.music); audio.loop = true; audio.volume = 0.5; audio.preload = 'none'; }
          if (audio.paused) {
            audio.play().then(function () { btn.setAttribute('aria-pressed', 'true'); btn.classList.add('is-on'); }, function () { /* blocked or missing */ });
          } else {
            audio.pause(); btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('is-on');
          }
        }
      }
    }, [icon('music')]);
    return btn;
  }

  /* ---------- theme + language ---------- */
  function applyTheme() {
    var t = C.theme || {};
    var root = document.documentElement.style;
    ['primary', 'secondary', 'accent', 'paper'].forEach(function (k) { if (has(t[k])) root.setProperty('--' + k, t[k]); });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta && has(t.paper)) meta.setAttribute('content', t.paper);
  }

  function setLang(lang, silent) {
    if (lang !== 'zh' && lang !== 'en') lang = 'zh';
    state.lang = lang;
    document.documentElement.lang = lang === 'zh' ? 'zh-Hant-TW' : 'en';
    document.querySelectorAll('.lang-btn').forEach(function (b) {
      var on = b.getAttribute('data-lang') === lang;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var title = [tr(C.shop && C.shop.name), tr(C.hero && C.hero.title)].filter(Boolean).join('｜');
    if (title) document.title = title;
    if (silent) return;
    storeSet(LANG_KEY, lang);
    applyBindings();
    langListeners.forEach(function (fn) { try { fn(lang); } catch (e) { /* keep going */ } });
  }

  function initialLang() {
    var m = /[?&]lang=(zh|en)\b/.exec(location.search);
    if (m) return m[1];
    var saved = storeGet(LANG_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
    return C.defaultLang === 'en' ? 'en' : 'zh';
  }

  function setupReveal() {
    var els = document.querySelectorAll('.reveal');
    if (reducedMotion() || !('IntersectionObserver' in window)) {
      els.forEach(function (e) { e.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------- public helpers for the other modules ---------- */
  window.XP = {
    config: C, has: has, tr: tr, ui: ui, uiExtend: uiExtend, h: h, icon: icon, svgUse: svgUse,
    bindText: bindText, bindAttr: bindAttr,
    onLang: function (fn) { langListeners.push(fn); },
    setLang: setLang,
    lang: function () { return state.lang; },
    fmtDate: fmtDate, fmtTime: fmtTime, toast: toast, lockScroll: lockScroll,
    reducedMotion: reducedMotion, storeGet: storeGet, storeSet: storeSet
  };

  function init() {
    applyTheme();
    state.lang = initialLang();
    buildPineSymbol();

    var app = document.getElementById('app');
    if (!app) { setLang(state.lang, true); return; }   // e.g. staff.html builds its own UI
    var main = h('main', { class: 'main' }, [buildHero(), buildSpecials(), buildCoupon(), buildInfo(), buildShare()]);
    [buildTopbar(), main, buildFooter(), buildMusic(),
      h('div', { class: 'toast', attrs: { id: 'toast', role: 'status', 'aria-live': 'polite' } })
    ].forEach(function (el) { if (el) app.appendChild(el); });

    setLang(state.lang, true);
    applyBindings();
    setupReveal();
    if (window.XPSnow) window.XPSnow.start(document.getElementById('snow'));
    document.documentElement.classList.add('is-ready');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
