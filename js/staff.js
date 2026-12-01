/* staff.html — type or paste any coupon code to check or redeem it (e.g. when a customer shows a screenshot). */
(function () {
  'use strict';

  var TEXT = {
    zh: {
      staffTitle: '店員核銷', staffSub: '輸入顧客的優惠代碼，查詢或核銷。',
      codeField: '優惠代碼', codePh: '例如 XMAS-7K3Q', pinField: '店員密碼',
      noteField: '備註（選填，例如：櫃台 A）', check: '查詢', redeemBtn: '核銷',
      needCode: '請輸入優惠代碼', needPin: '請輸入店員密碼',
      demoMode: '目前是「本機示範模式」（config.js 未設定 scriptUrl），無法記錄哪些代碼已使用。請依 README 設定 Google 試算表後再使用此頁。',
      back: '回到活動頁'
    },
    en: {
      staffTitle: 'Staff Redeem', staffSub: 'Enter the customer’s coupon code to check or redeem it.',
      codeField: 'Coupon code', codePh: 'e.g. XMAS-7K3Q', pinField: 'Staff PIN',
      noteField: 'Note (optional, e.g. Counter A)', check: 'Check', redeemBtn: 'Redeem',
      needCode: 'Please enter a coupon code', needPin: 'Please enter the staff PIN',
      demoMode: 'Local demo mode (no scriptUrl in config.js): used codes can’t be tracked. Set up the Google Sheet (see README) to use this page.',
      back: 'Back to promo page'
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var XP = window.XP, api = window.XPApi, root = document.getElementById('staff');
    if (!XP || !root) return;
    XP.uiExtend(TEXT);
    var h = XP.h, ui = XP.ui, PIN_KEY = 'xmasPromo:staffPin';

    function field(labelKey, input) {
      return h('label', { class: 'staff-field' }, [h('span', { class: 'staff-label', text: function () { return ui(labelKey); } }), input]);
    }
    var codeIn = h('input', { class: 'staff-code', attrs: { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'search', placeholder: function () { return ui('codePh'); } } });
    var pinIn = h('input', { class: 'pin-input', attrs: { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '12' } });
    var noteIn = h('input', { class: 'staff-note', attrs: { type: 'text', autocomplete: 'off', maxlength: '60' } });
    var err = h('p', { class: 'pin-err', attrs: { role: 'alert' } });
    var checkBtn = h('button', { class: 'btn btn-outline', attrs: { type: 'button' } }, [XP.icon('search'), h('span', { text: function () { return ui('check'); } })]);
    var redeemBtn = h('button', { class: 'btn btn-primary', attrs: { type: 'submit' } }, [XP.icon('check'), h('span', { text: function () { return ui('redeemBtn'); } })]);
    try { pinIn.value = window.sessionStorage.getItem(PIN_KEY) || ''; } catch (e) { /* ignore */ }

    var zh = h('button', { class: 'lang-btn', text: '中', attrs: { type: 'button', 'data-lang': 'zh' }, on: { click: function () { XP.setLang('zh'); } } });
    var en = h('button', { class: 'lang-btn', text: 'EN', attrs: { type: 'button', 'data-lang': 'en' }, on: { click: function () { XP.setLang('en'); } } });

    var form = h('form', { class: 'staff-card', attrs: { novalidate: true } }, [
      field('codeField', codeIn), field('pinField', pinIn), field('noteField', noteIn), err,
      h('div', { class: 'modal-btns' }, [checkBtn, redeemBtn])
    ]);

    root.appendChild(h('header', { class: 'topbar' }, [
      h('span', { class: 'brand' }, [XP.icon('lock'), h('span', { class: 'brand-name', text: function () { return ui('staffTitle'); } })]),
      h('div', { class: 'lang-toggle', attrs: { role: 'group' } }, [zh, en])
    ]));
    root.appendChild(h('main', { class: 'staff-main' }, [
      h('p', { class: 'eyebrow', text: function () { return XP.tr(XP.config.shop && XP.config.shop.name); } }),
      h('h1', { class: 'sec-title', text: function () { return ui('staffTitle'); } }),
      h('p', { class: 'staff-sub', text: function () { return ui('staffSub'); } }),
      api && api.enabled ? null : h('p', { class: 'staff-demo', text: function () { return ui('demoMode'); } }),
      form,
      h('a', { class: 'btn btn-text staff-back', attrs: { href: './' } }, [h('span', { text: function () { return '← ' + ui('back'); } })])
    ]));
    XP.setLang(XP.lang());

    if (!api || !api.enabled) {
      [codeIn, pinIn, noteIn, checkBtn, redeemBtn].forEach(function (el) { el.disabled = true; });
      return;
    }

    function busy(on, btn) {
      checkBtn.disabled = redeemBtn.disabled = on;
      btn.classList.toggle('is-busy', on);
    }
    function run(action, btn) {
      err.textContent = '';
      var code = api.normalize(codeIn.value), pin = pinIn.value.trim();
      if (!code) { err.textContent = ui('needCode'); codeIn.focus(); return; }
      if (!pin) { err.textContent = ui('needPin'); pinIn.focus(); return; }
      busy(true, btn);
      var req = action === 'redeem' ? api.redeem(code, pin, noteIn.value.trim()) : api.check(code, pin);
      req.then(function (r) {
        busy(false, btn);
        if (!r || !r.ok) {
          var e = r && r.error;
          err.textContent = e === 'bad_pin' ? ui('pinWrong') : e === 'locked' ? ui('locked') : ui('netError');
          if (e === 'bad_pin') { pinIn.value = ''; pinIn.focus(); }
          return;
        }
        try { window.sessionStorage.setItem(PIN_KEY, pin); } catch (x) { /* ignore */ }
        var kind = r.result === 'redeemed' ? 'ok'
          : (r.result === 'already_used' || r.status === 'used') ? 'used'
            : r.status === 'issued' ? 'valid' : 'invalid';
        window.XPResult.show(kind, code, r.usedAt, function () {
          if (kind === 'ok' || kind === 'used' || kind === 'invalid') { codeIn.value = ''; noteIn.value = ''; }
          codeIn.focus();
        });
      }, function () { busy(false, btn); err.textContent = ui('netError'); });
    }

    codeIn.addEventListener('input', function () {
      var p = codeIn.selectionStart, v = codeIn.value.toUpperCase();
      if (v !== codeIn.value) { codeIn.value = v; try { codeIn.setSelectionRange(p, p); } catch (e) { /* ignore */ } }
    });
    checkBtn.addEventListener('click', function () { run('check', checkBtn); });
    form.addEventListener('submit', function (e) { e.preventDefault(); run('redeem', redeemBtn); });
    codeIn.focus();
  });
})();
