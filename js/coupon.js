/* Gift box → unwrap → ticket coupon → scratch → show to staff → staff redeem.
   Two modes:
   - Remote (CONFIG.coupon.scriptUrl set): unique one-time code per phone, checked in Google Sheet.
   - Local demo (scriptUrl ""): shared code from config, PIN checked in the page (honor system). */
(function () {
  'use strict';

  var TEXT = {
    zh: {
      soldOut: '優惠券已全數領取完畢', soldOutNote: '謝謝你的熱情！歡迎直接來店享用聖誕限定。',
      preparing: '正在為你準備禮物…', netError: '連線失敗，請檢查網路後再試一次', retry: '再試一次',
      remaining: '限量 {max} 張・還剩 {n} 張', limited: '限量 {max} 張，送完為止',
      redeemed: '兌換成功', redeemedSub: '優惠已套用，祝你聖誕快樂！',
      alreadyUsed: '已於 {t} 使用過', alreadyUsedTitle: '這張優惠券已使用過',
      invalid: '無效代碼', invalidSub: '查無此優惠代碼，請確認後再試',
      locked: '嘗試次數過多，請 10 分鐘後再試', checking: '確認中…', tapToClose: '關閉',
      expiredTitle: '活動已結束', validUnused: '有效代碼・尚未使用', validUnusedSub: '可以兌換，請按「核銷」'
    },
    en: {
      soldOut: 'All coupons claimed', soldOutNote: 'Thank you for the love! Our Christmas specials are still waiting for you.',
      preparing: 'Preparing your gift…', netError: 'Connection problem — please try again', retry: 'Try again',
      remaining: '{n} of {max} left', limited: 'Only {max} coupons — while they last',
      redeemed: 'Redeemed ✓', redeemedSub: 'Discount applied. Merry Christmas!',
      alreadyUsed: 'Already used at {t}', alreadyUsedTitle: 'This coupon was already used',
      invalid: 'Invalid code', invalidSub: 'This code doesn’t exist. Please check and try again.',
      locked: 'Too many tries — please wait 10 minutes', checking: 'Checking…', tapToClose: 'Close',
      expiredTitle: 'This promotion has ended', validUnused: 'Valid · not used yet', validUnusedSub: 'Good to go — tap “Redeem” to use it'
    }
  };

  var XP, C, cfg, api, remote, KEY, stage, endTime;
  var st = { code: '', opened: false, scratched: false, usedAt: null };
  var soldOut = false, status = null, busy = false, scratch = null;

  function hash(s) { var x = 0; for (var i = 0; i < s.length; i++) { x = ((x << 5) - x + s.charCodeAt(i)) | 0; } return (x >>> 0).toString(36); }
  function fill(str, map) { return str.replace(/\{(\w+)\}/g, function (_, k) { return map[k] != null ? map[k] : ''; }); }

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) { var d = JSON.parse(raw); if (d && typeof d === 'object') Object.keys(st).forEach(function (k) { if (k in d) st[k] = d[k]; }); }
    } catch (e) { /* storage blocked or corrupt */ }
  }
  function save() {
    var d = { code: st.code, opened: st.opened, scratched: st.scratched };
    if (st.usedAt && (remote || cfg.oneTimePerDevice !== false)) d.usedAt = st.usedAt;
    try { window.localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
  }

  function code() { return remote ? st.code : String(cfg.code || ''); }
  function expired() { return !isNaN(endTime) && Date.now() >= endTime; }

  /* Taiwan-time "14:32" (or "12/3 14:32" if not today) */
  function shortTime(iso) {
    var XP = window.XP;   // also used by staff.html, where mount() never runs
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var t = XP.fmtTime(d).slice(0, 5);
    return XP.fmtDate(d) === XP.fmtDate(new Date()) ? t : XP.fmtDate(d).replace(/^\d{4}\//, '').replace(/, \d{4}$/, '') + ' ' + t;
  }

  /* ---------- rendering ---------- */
  function render(stampAnim) {
    stage.innerHTML = '';
    scratch = null;
    if (st.usedAt || (st.opened && code())) {
      var ticket = buildTicket(stampAnim);
      stage.appendChild(ticket);
      var acts = buildActions();
      if (acts) stage.appendChild(acts);
      initScratch(ticket);
    } else if (expired()) {
      stage.appendChild(notice('expiredTitle', 'expiredNote'));
    } else if (soldOut) {
      stage.appendChild(notice('soldOut', 'soldOutNote'));
    } else {
      stage.appendChild(buildGift());
    }
  }

  function notice(titleKey, noteKey) {
    return XP.h('div', { class: 'coupon-notice' }, [
      XP.svgUse('d-star', 'notice-star'),
      XP.h('p', { class: 'notice-title', text: function () { return XP.ui(titleKey); } }),
      XP.h('p', { class: 'notice-note', text: function () { return XP.ui(noteKey); } })
    ]);
  }

  function bowSVG() {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'gift-bow');
    s.setAttribute('viewBox', '0 0 120 64');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML =
      '<g class="bow-l"><path d="M58 36C40 6 6 6 12 30c4 15 30 12 46 6z"/><path class="bow-tail" d="M55 38L38 62l9-2 4 4 9-26z"/><path class="bow-fold" d="M54 34C40 18 22 16 20 26"/></g>' +
      '<g class="bow-r"><path d="M62 36C80 6 114 6 108 30c-4 15-30 12-46 6z"/><path class="bow-tail" d="M65 38l17 24-9-2-4 4-9-26z"/><path class="bow-fold" d="M66 34c14-16 32-18 34-8"/></g>' +
      '<ellipse class="bow-knot" cx="60" cy="36" rx="8.5" ry="7.5"/>';
    return s;
  }

  function hintText() {
    var max = (status && status.max) || cfg.maxCoupons;
    if (remote && status && typeof status.remaining === 'number') return fill(XP.ui('remaining'), { n: status.remaining, max: status.max });
    if (remote && max) return fill(XP.ui('limited'), { max: max });
    return XP.ui('unwrapHint');
  }

  function buildGift() {
    var sparks = XP.h('span', { class: 'gift-sparks', attrs: { 'aria-hidden': 'true' } });
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2, r = 90 + (i % 3) * 26;
      var sp = XP.svgUse(i % 2 ? 'd-sparkle' : 'd-star', 'spark');
      sp.style.setProperty('--dx', Math.round(Math.cos(a) * r) + 'px');
      sp.style.setProperty('--dy', Math.round(Math.sin(a) * r - 30) + 'px');
      sp.style.setProperty('--d', (i % 4) * 40 + 'ms');
      sparks.appendChild(sp);
    }
    var hint = XP.h('p', { class: 'gift-hint', text: hintText });
    var btn = XP.h('button', {
      class: 'gift', attrs: { type: 'button', 'aria-label': function () { return XP.ui('tapToUnwrap'); } }
    }, [
      XP.h('span', { class: 'gift-glow' }),
      XP.h('span', { class: 'gift-box' }, [
        XP.h('span', { class: 'gift-body' }, [XP.h('span', { class: 'rib rib-v' }), XP.h('span', { class: 'rib rib-h' })]),
        XP.h('span', { class: 'gift-lid' }, [XP.h('span', { class: 'rib rib-v' })]),
        bowSVG()
      ]),
      sparks
    ]);
    var wrap = XP.h('div', { class: 'gift-wrap' }, [
      btn,
      XP.h('p', { class: 'gift-cta', text: function () { return XP.ui('tapToUnwrap'); } }),
      hint
    ]);
    btn.addEventListener('click', function () { openGift(wrap, hint); });
    return wrap;
  }

  function openGift(wrap, hint) {
    if (busy) return;
    busy = true;
    if (remote && !st.code) {
      wrap.classList.add('is-waiting');
      hint.textContent = XP.ui('preparing');
      api.claim().then(function (r) {
        if (r && r.ok && r.code) { st.code = r.code; unwrap(wrap); return; }
        busy = false;
        if (r && r.error === 'sold_out') { soldOut = true; render(); return; }
        if (r && r.error === 'expired') { endTime = Date.now(); render(); return; }
        throw new Error((r && r.error) || 'bad response');
      }).catch(function () {
        busy = false;
        wrap.classList.remove('is-waiting');
        hint.textContent = hintText();
        XP.toast(XP.ui('netError'));
      });
    } else {
      unwrap(wrap);
    }
  }

  function unwrap(wrap) {
    st.opened = true;
    save();
    if (XP.reducedMotion()) { busy = false; render(); return; }
    wrap.classList.remove('is-waiting');
    wrap.classList.add('is-opening');
    setTimeout(function () {
      wrap.classList.add('is-leaving');
      var ticket = buildTicket(false);
      ticket.classList.add('ticket-rise');
      stage.appendChild(ticket);
      var acts = buildActions();
      if (acts) { acts.classList.add('actions-rise'); stage.appendChild(acts); }
      initScratch(ticket);
      setTimeout(function () {
        wrap.remove();
        ticket.classList.remove('ticket-rise');
        busy = false;
      }, 1100);
    }, 900);
  }

  function buildTicket(stampAnim) {
    var used = !!st.usedAt, exp = !used && expired();
    var showScratch = !used && !exp && !st.scratched;
    var codeSpan = XP.h('span', { class: 'code', text: code(), attrs: { 'aria-hidden': showScratch ? 'true' : null } });
    var box = XP.h('div', { class: 'code-box' }, [codeSpan]);
    if (showScratch) box.appendChild(XP.h('canvas', { class: 'scratch', attrs: { 'aria-hidden': 'true' } }));

    var t = XP.h('article', { class: 'ticket' + (used ? ' is-used' : '') + (exp ? ' is-expired' : '') }, [
      XP.h('div', { class: 'ticket-top' }, [
        XP.h('p', { class: 'ticket-shop', text: function () { return XP.tr(C.shop && C.shop.name); } }),
        XP.h('h3', { class: 'ticket-title', text: function () { return XP.tr(cfg.title); } }),
        XP.has(cfg.offer) ? XP.h('p', { class: 'ticket-offer', text: function () { return XP.tr(cfg.offer); } }) : null
      ]),
      XP.h('div', { class: 'ticket-perf', attrs: { 'aria-hidden': 'true' } }),
      XP.h('div', { class: 'ticket-bottom' }, [
        XP.h('p', { class: 'ticket-label', text: function () { return XP.ui('codeLabel'); } }),
        box,
        showScratch ? XP.h('button', {
          class: 'reveal-btn', text: function () { return XP.ui('reveal'); }, attrs: { type: 'button' },
          on: { click: function () { if (scratch) scratch.finish(); } }
        }) : null,
        isNaN(endTime) ? null : XP.h('p', { class: 'ticket-valid', text: function () { return XP.ui('validUntil') + '：' + XP.fmtDate(new Date(endTime), { time: true }); } }),
        XP.has(cfg.terms) ? XP.h('p', { class: 'ticket-terms', text: function () { return XP.tr(cfg.terms); } }) : null
      ])
    ]);
    if (used) t.appendChild(stamp('used', st.usedAt, stampAnim));
    else if (exp) t.appendChild(stamp('expired', null, stampAnim));
    return t;
  }

  function stamp(kind, iso, anim) {
    return XP.h('div', { class: 'stamp stamp--' + kind + (anim ? ' stamp-in' : ''), attrs: { role: 'img', 'aria-label': function () { return XP.ui(kind); } } }, [
      XP.h('span', { class: 'stamp-main', text: function () { return XP.ui(kind); } }),
      iso ? XP.h('span', { class: 'stamp-time', text: function () { return XP.fmtDate(new Date(iso), { time: true }); } }) : null
    ]);
  }

  function buildActions() {
    if (st.usedAt) return null;
    if (expired()) return XP.h('p', { class: 'coupon-note', text: function () { return XP.ui('expiredNote'); } });
    return XP.h('div', { class: 'coupon-actions' }, [
      XP.h('button', { class: 'btn btn-gold btn-lg btn-wide js-show', attrs: { type: 'button' }, on: { click: openFullscreen } },
        [XP.icon('expand'), XP.h('span', { text: function () { return XP.ui('showStaff'); } })]),
      XP.h('button', { class: 'btn-staff js-staff', attrs: { type: 'button' }, on: { click: openPin } },
        [XP.icon('lock'), XP.h('span', { text: function () { return XP.ui('staffOnly'); } })])
    ]);
  }

  /* ---------- scratch-to-reveal ---------- */
  function initScratch(ticket) {
    var cv = ticket.querySelector('canvas.scratch');
    if (!cv) return;
    var box = cv.parentNode, ctx = cv.getContext('2d', { willReadFrequently: true });
    var w = box.offsetWidth || 260, hh = box.offsetHeight || 72;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr);
    ctx.scale(dpr, dpr);
    var down = false, last = null, moves = 0, touched = false, done = false;

    function paint() {
      var css = getComputedStyle(document.documentElement);
      var accent = css.getPropertyValue('--accent').trim() || '#E9C46A';
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, hh);
      ctx.fillStyle = accent; ctx.fillRect(0, 0, w, hh);
      var g = ctx.createLinearGradient(0, 0, w, hh);
      g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(0.35, 'rgba(255,255,255,0)');
      g.addColorStop(0.55, 'rgba(255,255,255,.35)'); g.addColorStop(0.75, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(255,255,255,.25)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
      ctx.fillStyle = 'rgba(80,55,10,.10)';
      for (var i = 0; i < 140; i++) { ctx.fillRect((i * 97) % w, (i * 53) % hh, 1.4, 1.4); }
      ctx.fillStyle = 'rgba(70,45,5,.78)';
      ctx.font = '600 15px ' + (XP.lang() === 'zh' ? '"Noto Sans TC"' : 'Inter') + ', sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✦  ' + XP.ui('scratch') + '  ✦', w / 2, hh / 2);
    }
    function pt(e) {
      var r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (w / r.width), y: (e.clientY - r.top) * (hh / r.height) };
    }
    function line(a, b) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 30; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x + 0.01, b.y); ctx.stroke();
    }
    function cleared() {
      try {
        var d = ctx.getImageData(0, 0, cv.width, cv.height).data, clear = 0, n = 0;
        for (var i = 3; i < d.length; i += 64) { n++; if (d[i] < 128) clear++; }
        return n ? clear / n : 0;
      } catch (e) { return 1; }
    }
    function finish() {
      if (done) return;
      done = true;
      st.scratched = true; save();
      cv.classList.add('is-cleared');
      var c = box.querySelector('.code'); if (c) c.removeAttribute('aria-hidden');
      var rb = ticket.querySelector('.reveal-btn'); if (rb) rb.remove();
      box.classList.add('is-revealed');
      setTimeout(function () { cv.remove(); }, 450);
    }

    cv.addEventListener('pointerdown', function (e) {
      down = true; touched = true; last = pt(e);
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      line(last, last); e.preventDefault();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!down || done) return;
      var p = pt(e); line(last, p); last = p;
      if (++moves % 6 === 0 && cleared() > 0.5) finish();
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      cv.addEventListener(ev, function () { down = false; if (!done && cleared() > 0.45) finish(); });
    });

    paint();
    // repaint once web fonts are ready (if untouched) so the label uses the right font
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!touched && !done) paint(); });
    scratch = { paint: paint, finish: finish, untouched: function () { return !touched && !done; } };
  }

  /* ---------- overlays ---------- */
  function overlay(cls, labelFn, kids, onClose) {
    var prev = document.activeElement;
    var el = XP.h('div', { class: 'overlay ' + cls, attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': labelFn } }, kids);
    function close() {
      if (!el.isConnected) return;
      document.removeEventListener('keydown', onKey);
      el.remove();
      XP.lockScroll(false);
      if (onClose) onClose();
      if (prev && prev.focus && prev.isConnected) prev.focus();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    document.body.appendChild(el);
    XP.lockScroll(true);
    el.close = close;
    return el;
  }

  var fsEl = null;
  function openFullscreen() {
    if (!st.scratched) { st.scratched = true; save(); if (scratch) scratch.finish(); }
    var clockT = 0, wake = null;
    var time = XP.h('span', { class: 'fs-time' }), date = XP.h('span', { class: 'fs-date' });
    function tick() { var n = new Date(); time.textContent = XP.fmtTime(n); date.textContent = XP.fmtDate(n, { weekday: true }); }
    var closeBtn = XP.h('button', { class: 'fs-close', attrs: { type: 'button', 'aria-label': function () { return XP.ui('close'); } } }, [XP.icon('close')]);
    fsEl = overlay('fs', function () { return XP.tr(cfg.title); }, [
      closeBtn,
      XP.h('p', { class: 'fs-hint', text: function () { return XP.ui('fsHint'); } }),
      XP.h('div', { class: 'fs-card' }, [
        XP.h('span', { class: 'fs-sheen', attrs: { 'aria-hidden': 'true' } }),
        XP.h('p', { class: 'fs-shop', text: function () { return XP.tr(C.shop && C.shop.name); } }),
        XP.h('p', { class: 'fs-title', text: function () { return XP.tr(cfg.title); } }),
        XP.h('p', { class: 'fs-offer', text: function () { return XP.tr(cfg.offer); } }),
        XP.h('p', { class: 'fs-code', text: code() }),
        XP.h('div', { class: 'fs-live' }, [XP.h('span', { class: 'live-dot', attrs: { 'aria-hidden': 'true' } }), time, date]),
        XP.h('p', { class: 'fs-note', text: function () { return XP.ui('fsLive'); } })
      ]),
      XP.h('button', { class: 'btn-staff btn-staff--fs js-staff', attrs: { type: 'button' }, on: { click: openPin } },
        [XP.icon('lock'), XP.h('span', { text: function () { return XP.ui('staffOnly'); } })])
    ], function () {
      clearInterval(clockT);
      if (wake && wake.release) wake.release().catch(function () {});
      fsEl = null;
    });
    closeBtn.addEventListener('click', function () { fsEl && fsEl.close(); });
    tick();
    clockT = setInterval(tick, 250);
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { wake = l; }, function () {}); } catch (e) { /* ignore */ }
    closeBtn.focus();
  }

  function openPin() {
    var input = XP.h('input', {
      class: 'pin-input',
      attrs: { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '12', id: 'pin-input', enterkeyhint: 'done' }
    });
    var err = XP.h('p', { class: 'pin-err', attrs: { role: 'alert' } });
    var okBtn = XP.h('button', { class: 'btn btn-primary', attrs: { type: 'submit' } }, [XP.h('span', { text: function () { return XP.ui('confirm'); } })]);
    var cancel = XP.h('button', { class: 'btn btn-outline', attrs: { type: 'button' } }, [XP.h('span', { text: function () { return XP.ui('cancel'); } })]);
    var form = XP.h('form', { class: 'modal', attrs: { novalidate: true } }, [
      XP.h('p', { class: 'modal-title', text: function () { return XP.ui('pinTitle'); } }),
      XP.h('p', { class: 'modal-text', text: function () { return XP.ui('pinPrompt'); } }),
      XP.h('p', { class: 'modal-code', text: code() }),
      XP.h('label', { class: 'pin-label', text: function () { return XP.ui('pinLabel'); }, attrs: { for: 'pin-input' } }),
      input, err,
      XP.h('div', { class: 'modal-btns' }, [cancel, okBtn])
    ]);
    var m = overlay('modal-back', function () { return XP.ui('pinTitle'); }, [form]);
    cancel.addEventListener('click', function () { m.close(); });
    m.addEventListener('click', function (e) { if (e.target === m) m.close(); });

    function fail(msg) {
      err.textContent = msg;
      okBtn.disabled = false;
      okBtn.firstChild.textContent = XP.ui('confirm');
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
      input.value = ''; input.focus();
    }
    function done(r) {
      if (!r || !r.ok) {
        var e = r && r.error;
        if (e === 'bad_pin') return fail(XP.ui('pinWrong'));
        if (e === 'locked') return fail(XP.ui('locked'));
        if (e === 'expired') { m.close(); if (fsEl) fsEl.close(); endTime = Date.now(); render(); return; }
        return fail(XP.ui('netError'));
      }
      m.close();
      if (fsEl) fsEl.close();
      if (r.result === 'redeemed' || r.result === 'already_used') {
        st.usedAt = r.usedAt || new Date().toISOString();
        st.opened = true; save();
        render(true);
        showResult(r.result === 'redeemed' ? 'ok' : 'used', st.usedAt);
      } else {
        showResult('invalid');
      }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var pin = input.value.trim();
      if (!pin) { input.focus(); return; }
      err.textContent = '';
      okBtn.disabled = true;
      okBtn.firstChild.textContent = XP.ui('checking');
      if (remote) {
        api.redeem(code(), pin).then(done, function () { done(null); });
      } else {
        setTimeout(function () {
          done(pin === String(cfg.staffPin) ? { ok: true, result: 'redeemed', usedAt: new Date().toISOString() } : { ok: false, error: 'bad_pin' });
        }, 250);
      }
    });
    setTimeout(function () { input.focus(); }, 30);
  }

  /* Big green / red result screen. kind: ok | used | invalid */
  function showResult(kind, iso) {
    window.XPResult.show(kind, code(), iso);
  }

  /* Shared with staff.html */
  window.XPResult = {
    show: function (kind, theCode, iso, onClose) {
      var X = window.XP;
      var title = kind === 'valid' ? function () { return X.ui('validUnused'); }
        : kind === 'ok' ? function () { return X.ui('redeemed'); }
        : kind === 'used' ? function () { return fill(X.ui('alreadyUsed'), { t: shortTime(iso) }); }
          : function () { return X.ui('invalid'); };
      var sub = kind === 'valid' ? function () { return X.ui('validUnusedSub'); }
        : kind === 'ok' ? function () { return X.ui('redeemedSub'); }
        : kind === 'used' ? function () { return X.ui('alreadyUsedTitle'); }
          : function () { return X.ui('invalidSub'); };
      var mark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      mark.setAttribute('viewBox', '0 0 52 52');
      mark.setAttribute('class', 'result-mark');
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<circle cx="26" cy="26" r="24"/>' + (kind === 'ok' || kind === 'valid' ? '<path d="M15 27l7 7 15-16"/>' : '<path d="M18 18l16 16M34 18L18 34"/>');
      var closeBtn = X.h('button', { class: 'btn result-close', attrs: { type: 'button' } }, [X.h('span', { text: function () { return X.ui('tapToClose'); } })]);
      var el = overlay('result result--' + (kind === 'ok' ? 'ok' : kind === 'valid' ? 'valid' : 'bad'), title, [
        mark,
        X.h('p', { class: 'result-title', text: title }),
        X.h('p', { class: 'result-sub', text: sub }),
        theCode ? X.h('p', { class: 'result-code', text: theCode }) : null,
        kind === 'ok' && iso ? X.h('p', { class: 'result-time', text: function () { return X.fmtDate(new Date(iso), { time: true, seconds: true }); } }) : null,
        closeBtn
      ], onClose);
      closeBtn.addEventListener('click', function () { el.close(); });
      closeBtn.focus();
      return el;
    }
  };

  /* ---------- mount ---------- */
  window.XPCoupon = {
    mount: function (el) {
      XP = window.XP; C = XP.config; cfg = C.coupon || {}; api = window.XPApi;
      remote = !!(api && api.enabled);
      stage = el;
      endTime = new Date(C.promoEndISO).getTime();
      KEY = 'xmasPromo:coupon:' + (remote ? 'r' + hash(String(cfg.scriptUrl)) : 'l' + hash(String(cfg.code || '')));
      load();
      if (!remote) st.code = '';
      render();

      if (remote) {
        if (st.code && !st.usedAt) {
          api.peek(st.code).then(function (r) {
            if (!r || !r.ok) return;
            if (r.status === 'used') { st.usedAt = r.usedAt || new Date().toISOString(); save(); render(); }
            else if (r.status === 'invalid') { st = { code: '', opened: false, scratched: false, usedAt: null }; save(); render(); }
          }).catch(function () { /* offline: keep local state */ });
        } else if (!st.code && !expired()) {
          api.status().then(function (r) {
            if (!r || !r.ok) return;
            status = r;
            if (r.remaining <= 0) { soldOut = true; render(); }
            else { var hint = stage.querySelector('.gift-hint'); if (hint && !busy) hint.textContent = hintText(); }
          }).catch(function () { /* ignore */ });
        }
      }

      document.addEventListener('xp:ended', function () { if (!busy) render(); });
      XP.onLang(function () {
        if (scratch && scratch.untouched()) scratch.paint();
        var hint = stage.querySelector('.gift-hint'); if (hint && !busy) hint.textContent = hintText();
      });
    }
  };

  /* register strings (main.js loads first, so XP exists here) */
  XP = window.XP;
  if (window.XP && window.XP.uiExtend) window.XP.uiExtend(TEXT);
  else document.addEventListener('DOMContentLoaded', function () { if (window.XP) window.XP.uiExtend(TEXT); });
})();
