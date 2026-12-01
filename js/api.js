/* Talks to the Google Apps Script coupon backend (google-apps-script/coupon.gs).
   Used by both index.html (coupon.js) and staff.html (staff.js).
   Only the random coupon code is ever sent — no names, phones, IPs or other personal data. */
(function () {
  'use strict';

  var C = (typeof CONFIG !== 'undefined' && CONFIG) || {};
  var url = (C.coupon && C.coupon.scriptUrl ? String(C.coupon.scriptUrl) : '').trim();

  function call(action, data) {
    var body = JSON.stringify(Object.assign({ action: action }, data || {}));
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var t = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : 0;
    // text/plain avoids a CORS preflight, which Apps Script can't answer
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body,
      redirect: 'follow',
      cache: 'no-store',
      credentials: 'omit',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).finally(function () { if (t) clearTimeout(t); });
  }

  function normalize(code) {
    return String(code || '').toUpperCase().replace(/[\s　]/g, '').replace(/[–—－]/g, '-');
  }

  window.XPApi = {
    enabled: url !== '',
    normalize: normalize,
    status: function () { return call('status'); },                       // {ok, max, claimed, remaining}
    claim: function () { return call('claim'); },                          // {ok, code, createdAt} | {ok:false, error:'sold_out'|'expired'}
    peek: function (code) { return call('peek', { code: normalize(code) }); },               // {ok, status:'issued'|'used'|'invalid', usedAt}
    check: function (code, pin) { return call('check', { code: normalize(code), pin: String(pin) }); },
    redeem: function (code, pin, note) {                                   // {ok, result:'redeemed'|'already_used'|'invalid', usedAt} | {ok:false, error:'bad_pin'|'locked'}
      return call('redeem', { code: normalize(code), pin: String(pin), note: note || '' });
    }
  };
})();
