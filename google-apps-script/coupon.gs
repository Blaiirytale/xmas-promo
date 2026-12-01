/**
 * Christmas promo — one-time coupon backend (Google Apps Script + Google Sheet)
 * ---------------------------------------------------------------------------
 * Sheet columns: code | created_at | status (issued/used) | used_at | staff_note
 *
 * Privacy: this script stores ONLY the random coupon code and timestamps.
 * It never reads or stores IP addresses, names, phone numbers, emails or any
 * other personal data (Apps Script web apps don't even expose the visitor IP).
 *
 * Setup (details in README.md):
 *   1. Create a Google Sheet → Extensions → Apps Script → paste this file.
 *   2. Edit the SETTINGS below (PIN, max coupons, end date).
 *   3. Run `setup` once (authorize when asked).
 *   4. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 *   5. Copy the Web app URL into config.js → coupon.scriptUrl.
 */

// ======================= SETTINGS =======================
var STAFF_PIN    = '2580';                          // staff PIN — only stored here, never in the web page
var MAX_COUPONS  = 100;                             // total codes that can be handed out
var CODE_PREFIX  = 'XMAS-';
var CODE_LENGTH  = 4;                               // XMAS-7K3Q
var PROMO_END    = '2026-12-25T22:00:00+08:00';     // no new codes / redemptions after this ('' = no limit)
var SHEET_NAME   = 'coupons';
// ========================================================

var ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';   // no 0/O, 1/I/L — easy to read aloud
var HEADERS = ['code', 'created_at', 'status', 'used_at', 'staff_note'];
var MAX_PIN_FAILS = 10;                             // then PIN checks are locked for 10 minutes

/** Run once from the editor: creates the sheet with headers. */
function setup() {
  var sh = sheet_();
  Logger.log('Ready: sheet "' + sh.getName() + '" in ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
}

function doGet(e) {
  // GET only allows the public, PIN-free actions (handy for a quick browser test of the URL).
  var p = (e && e.parameter) || {};
  var action = p.action || 'status';
  if (action !== 'status' && action !== 'peek') return json_({ ok: false, error: 'use_post' });
  return json_(handle_(p));
}

function doPost(e) {
  var req = {};
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { req = {}; }
  return json_(handle_(req));
}

function handle_(req) {
  try {
    switch (String(req.action || '')) {
      case 'status': return status_();
      case 'claim':  return claim_();
      case 'peek':   return peek_(req.code);
      case 'check':  return withPin_(req.pin, function () { return check_(req.code); });
      case 'redeem': return withPin_(req.pin, function () { return redeem_(req.code, req.note); });
      default:       return { ok: false, error: 'unknown_action' };
    }
  } catch (err) {
    console.error(err);
    return { ok: false, error: 'server_error' };
  }
}

// ---------- actions ----------

function status_() {
  var claimed = rows_().length;
  return { ok: true, max: MAX_COUPONS, claimed: claimed, remaining: Math.max(0, MAX_COUPONS - claimed), ended: ended_() };
}

function claim_() {
  if (ended_()) return { ok: false, error: 'expired' };
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var rows = rows_();
    if (rows.length >= MAX_COUPONS) return { ok: false, error: 'sold_out' };
    var taken = {};
    rows.forEach(function (r) { taken[r[0]] = true; });
    var code;
    do { code = newCode_(); } while (taken[code]);
    var now = new Date();
    sheet_().appendRow([code, now, 'issued', '', '']);
    SpreadsheetApp.flush();
    return { ok: true, code: code, createdAt: now.toISOString(), remaining: MAX_COUPONS - rows.length - 1 };
  } finally {
    lock.releaseLock();
  }
}

function peek_(code) {
  var hit = find_(code);
  if (!hit) return { ok: true, status: 'invalid' };
  return { ok: true, status: hit.status, usedAt: iso_(hit.usedAt) };
}

function check_(code) {
  var hit = find_(code);
  if (!hit) return { ok: true, status: 'invalid', result: 'invalid' };
  return { ok: true, status: hit.status, usedAt: iso_(hit.usedAt) };
}

function redeem_(code, note) {
  if (ended_()) return { ok: false, error: 'expired' };
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var hit = find_(code);
    if (!hit) return { ok: true, result: 'invalid' };
    if (hit.status === 'used') return { ok: true, result: 'already_used', usedAt: iso_(hit.usedAt) };
    var now = new Date();
    var cleanNote = String(note || '').replace(/[\r\n\t]/g, ' ').slice(0, 60);
    if (/^[=+\-@]/.test(cleanNote)) cleanNote = "'" + cleanNote;     // never let a note become a formula
    sheet_().getRange(hit.row, 3, 1, 3).setValues([['used', now, cleanNote]]);
    SpreadsheetApp.flush();
    return { ok: true, result: 'redeemed', usedAt: now.toISOString() };
  } finally {
    lock.releaseLock();
  }
}

// ---------- helpers ----------

/** PIN check with a global (not per-person) lockout after too many wrong tries. */
function withPin_(pin, fn) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('pin_fails') || 0);
  if (fails >= MAX_PIN_FAILS) return { ok: false, error: 'locked' };
  var real = PropertiesService.getScriptProperties().getProperty('STAFF_PIN') || STAFF_PIN;
  if (String(pin || '') !== String(real)) {
    cache.put('pin_fails', String(fails + 1), 600);
    return { ok: false, error: 'bad_pin' };
  }
  return fn();
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('yyyy/mm/dd hh:mm:ss');
    sh.getRange('D:D').setNumberFormat('yyyy/mm/dd hh:mm:ss');
  }
  return sh;
}

/** All data rows: [code, created_at, status, used_at, staff_note] */
function rows_() {
  var sh = sheet_();
  var n = sh.getLastRow() - 1;
  if (n <= 0) return [];
  return sh.getRange(2, 1, n, HEADERS.length).getValues().filter(function (r) { return r[0] !== ''; });
}

function find_(code) {
  code = normalize_(code);
  if (!code) return null;
  var sh = sheet_();
  var n = sh.getLastRow() - 1;
  if (n <= 0) return null;
  var vals = sh.getRange(2, 1, n, HEADERS.length).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).toUpperCase() === code) {
      return { row: i + 2, status: String(vals[i][2] || 'issued').toLowerCase(), usedAt: vals[i][3] };
    }
  }
  return null;
}

function normalize_(code) {
  return String(code || '').toUpperCase().replace(/\s+/g, '').slice(0, 32);
}

function newCode_() {
  var s = '';
  for (var i = 0; i < CODE_LENGTH; i++) s += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
  return CODE_PREFIX + s;
}

function ended_() {
  return !!PROMO_END && Date.now() >= new Date(PROMO_END).getTime();
}

function iso_(v) {
  return v instanceof Date ? v.toISOString() : (v ? String(v) : '');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
