(function(){var __defs={},__cache={};var process={env:{}};
function __require(n){var k=n.replace(/^\.\//,'');if(k==='path')return {join:function(){return [].slice.call(arguments).join('/')},basename:function(x){return String(x).split('/').pop()},normalize:function(x){return x}};if(k==='crypto'||k==='fs'||k==='http')return {};if(__cache[k])return __cache[k].exports;var m={exports:{}};__cache[k]=m;__defs[k](m,m.exports,__require);return m.exports}
__defs["db"]=function(module,exports,require){
// Browser stand-in for lib/db.js: an in-memory SQLite (sql.js) read model filled from Supabase.
var SQLJS = null, cur = null;
var BLOCKING = ['Confirmed', 'In Preparation', 'Out for Delivery'];
var STATUSES = ['New Inquiry', 'Under Review', 'Quotation Sent', 'Awaiting Deposit', 'Confirmed', 'In Preparation', 'Out for Delivery', 'Completed', 'Cancelled'];
var DDL = "\nCREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);\nCREATE TABLE IF NOT EXISTS products (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  slug TEXT UNIQUE NOT NULL,\n  name_ar TEXT NOT NULL, name_en TEXT NOT NULL,\n  desc_ar TEXT DEFAULT '', desc_en TEXT DEFAULT '',\n  flower_type TEXT DEFAULT 'rose',\n  height_cm INTEGER DEFAULT 150, diameter_cm INTEGER DEFAULT 60,\n  colors TEXT DEFAULT '[]',\n  materials_ar TEXT DEFAULT '', materials_en TEXT DEFAULT '',\n  base_ar TEXT DEFAULT '', base_en TEXT DEFAULT '',\n  venue_ar TEXT DEFAULT '', venue_en TEXT DEFAULT '',\n  use_ar TEXT DEFAULT '', use_en TEXT DEFAULT '',\n  occasions TEXT DEFAULT '[]',\n  price_egp INTEGER NOT NULL DEFAULT 0,\n  rental_days INTEGER NOT NULL DEFAULT 1,\n  stock_qty INTEGER NOT NULL DEFAULT 1,\n  visible INTEGER NOT NULL DEFAULT 1,\n  featured INTEGER NOT NULL DEFAULT 0,\n  popular INTEGER NOT NULL DEFAULT 0,\n  is_sample INTEGER NOT NULL DEFAULT 1,\n  sort INTEGER NOT NULL DEFAULT 0,\n  images TEXT DEFAULT '[]',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n);\nCREATE TABLE IF NOT EXISTS packages (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  code TEXT UNIQUE NOT NULL,\n  name_ar TEXT NOT NULL, name_en TEXT NOT NULL,\n  roses INTEGER NOT NULL, price_egp INTEGER NOT NULL,\n  includes_ar TEXT DEFAULT '[]', includes_en TEXT DEFAULT '[]',\n  excludes_ar TEXT DEFAULT '[]', excludes_en TEXT DEFAULT '[]',\n  highlight INTEGER DEFAULT 0, sort INTEGER DEFAULT 0\n);\nCREATE TABLE IF NOT EXISTS bookings (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  ref TEXT UNIQUE NOT NULL,\n  status TEXT NOT NULL DEFAULT 'New Inquiry',\n  kind TEXT NOT NULL DEFAULT 'catalog',\n  customer_name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT DEFAULT '',\n  occasion TEXT DEFAULT '',\n  event_date TEXT NOT NULL, return_date TEXT NOT NULL,\n  start_time TEXT DEFAULT '', end_time TEXT DEFAULT '',\n  address TEXT DEFAULT '', area TEXT DEFAULT '',\n  colors TEXT DEFAULT '', services TEXT DEFAULT '', budget TEXT DEFAULT '',\n  notes TEXT DEFAULT '', wizard TEXT DEFAULT '',\n  ref_images TEXT DEFAULT '[]',\n  est_total INTEGER, est_note TEXT DEFAULT '',\n  quote_amount INTEGER, quote_note TEXT DEFAULT '',\n  deposit_amount INTEGER DEFAULT 0, deposit_paid INTEGER DEFAULT 0,\n  insurance_amount INTEGER DEFAULT 0, insurance_paid INTEGER DEFAULT 0,\n  transport_cost INTEGER DEFAULT 0, install_cost INTEGER DEFAULT 0,\n  admin_notes TEXT DEFAULT '',\n  lang TEXT DEFAULT 'ar',\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP\n);\nCREATE INDEX IF NOT EXISTS idx_bookings_dates ON bookings(event_date, return_date, status);\nCREATE TABLE IF NOT EXISTS booking_items (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,\n  product_id INTEGER NOT NULL REFERENCES products(id),\n  qty INTEGER NOT NULL DEFAULT 1,\n  unit_price INTEGER NOT NULL DEFAULT 0\n);\nCREATE TABLE IF NOT EXISTS status_log (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,\n  status TEXT NOT NULL, note TEXT DEFAULT '', actor TEXT DEFAULT 'system',\n  at TEXT DEFAULT CURRENT_TIMESTAMP\n);\nCREATE TABLE IF NOT EXISTS admins (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n);\nCREATE TABLE IF NOT EXISTS sessions (\n  token TEXT PRIMARY KEY, admin_id INTEGER NOT NULL, csrf TEXT NOT NULL,\n  expires INTEGER NOT NULL\n);\nCREATE TABLE IF NOT EXISTS gallery (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  category TEXT NOT NULL, title_ar TEXT DEFAULT '', title_en TEXT DEFAULT '',\n  file TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP\n);\nCREATE TABLE IF NOT EXISTS testimonials (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  name TEXT NOT NULL, text_ar TEXT DEFAULT '', text_en TEXT DEFAULT '',\n  approved INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP\n);\n";
function fresh() { if (cur) cur.close(); cur = new SQLJS.Database(); cur.exec(DDL); }
function bindArgs(args) {
  if (args.length === 1 && args[0] && typeof args[0] === 'object' && !Array.isArray(args[0])) { var o = {}; for (var k in args[0]) o['@' + k] = args[0][k] === undefined ? null : args[0][k]; return o; }
  return args.map(function (v) { return v === undefined ? null : (typeof v === 'boolean' ? (v ? 1 : 0) : v); });
}
function rows(sql, args) {
  var st = cur.prepare(sql);
  try { if (args.length) st.bind(bindArgs(args)); var out = []; while (st.step()) out.push(st.getAsObject()); return out; } finally { st.free(); }
}
var db = {
  prepare: function (sql) {
    return {
      all: function () { return rows(sql, [].slice.call(arguments)); },
      get: function () { return rows(sql, [].slice.call(arguments))[0]; },
      run: function () { var a = [].slice.call(arguments); var st = cur.prepare(sql); try { if (a.length) st.bind(bindArgs(a)); st.step(); } finally { st.free(); } return { changes: cur.getRowsModified() }; },
    };
  },
  exec: function (sql) { cur.exec(sql); },
};
function bulk(table, list) {
  if (!list || !list.length) return;
  var cols = Object.keys(list[0]);
  var st = cur.prepare('INSERT OR REPLACE INTO ' + table + '(' + cols.join(',') + ') VALUES(' + cols.map(function () { return '?'; }).join(',') + ')');
  try {
    list.forEach(function (r) { st.run(cols.map(function (c) { var v = r[c]; return v == null ? null : (typeof v === 'object' ? JSON.stringify(v) : v); })); });
  } finally { st.free(); }
}
var DEFAULT_SETTINGS = {
  whatsapp_number: '', brand_email: '', min_notice_days: '2', max_ref_images: '3',
  service_areas: JSON.stringify(['فيصل', 'الهرم', 'المناطق القريبة من الجيزة']),
  delivery_note_ar: 'التوصيل والتركيب والتأمين تُحسب بصورة منفصلة حسب الطلب والموقع.',
  delivery_note_en: 'Delivery, installation and insurance are priced separately per order and location.',
  est_install_from: '0',
};
function getSetting(key) { var r = db.prepare('SELECT value FROM settings WHERE key=?').get(key); return r ? r.value : (DEFAULT_SETTINGS[key] ?? ''); }
function setSetting() { }
function allSettings() { var o = Object.assign({}, DEFAULT_SETTINGS); db.prepare('SELECT key,value FROM settings').all().forEach(function (r) { o[r.key] = r.value; }); return o; }
function reservedQty(productId, start, end, excludeBookingId) {
  var ph = BLOCKING.map(function () { return '?'; }).join(',');
  return db.prepare('SELECT COALESCE(SUM(bi.qty),0) q FROM booking_items bi JOIN bookings b ON b.id=bi.booking_id WHERE bi.product_id=? AND b.id<>? AND b.status IN (' + ph + ') AND b.event_date<=? AND b.return_date>=?')
    .get.apply(null, [productId, excludeBookingId || 0].concat(BLOCKING, [end, start])).q;
}
function availableQty(product, start, end, excludeBookingId) { return Math.max(0, product.stock_qty - reservedQty(product.id, start, end, excludeBookingId || 0)); }
function seedIfEmpty() { }
module.exports = { db: db, DATA_DIR: '', getSetting: getSetting, setSetting: setSetting, allSettings: allSettings, reservedQty: reservedQty, availableQty: availableQty, seedIfEmpty: seedIfEmpty, BLOCKING: BLOCKING, STATUSES: STATUSES,
  _init: function (S) { SQLJS = S; }, _fresh: fresh, _bulk: bulk };

};
__defs["util"]=function(module,exports,require){
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function jparse(s, d) { if (d === undefined) d = []; if (Array.isArray(s) || (s && typeof s === 'object')) return s; try { var v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } }
function cairoToday() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
function addDays(iso, n) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
var isDate = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s; };
var isTime = function (s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(s); };
function csvCell(v) { var s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
module.exports = { esc: esc, jparse: jparse, cairoToday: cairoToday, addDays: addDays, isDate: isDate, isTime: isTime, csvCell: csvCell };

};
__defs["art"]=function(module,exports,require){
'use strict';
// Procedural SVG illustrations used as clearly-labelled placeholders until real photos are uploaded.
const HEX = {
  'Ivory': '#EFE3CE', 'Dusty Rose': '#D9A5A5', 'Burgundy': '#702D42', 'Peach': '#EDB596', 'Butter Yellow': '#EBD38A', 'Custom Colors': '#C9B8A6',
};
const BG = '#F4EBDD', BROWN = '#80634E', OLIVE = '#727B56', CHAR = '#282522';

function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function shade(h, amt) { // amt -1..1
  const c = hex2rgb(h).map(v => amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  return '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function rng(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const f = n => Math.round(n * 10) / 10;

function petal(cx, cy, len, wid, ang, fill, stroke, pointed) {
  const d = pointed
    ? `M0 0 C ${f(wid)} ${f(-len * .35)} ${f(wid * .55)} ${f(-len * .85)} 0 ${f(-len)} C ${f(-wid * .55)} ${f(-len * .85)} ${f(-wid)} ${f(-len * .35)} 0 0 Z`
    : `M0 0 C ${f(wid * 1.15)} ${f(-len * .2)} ${f(wid * 1.05)} ${f(-len * .95)} 0 ${f(-len)} C ${f(-wid * 1.05)} ${f(-len * .95)} ${f(-wid * 1.15)} ${f(-len * .2)} 0 0 Z`;
  return `<path d="${d}" transform="translate(${f(cx)} ${f(cy)}) rotate(${f(ang)})" fill="${fill}" stroke="${stroke}" stroke-width="0.8" stroke-opacity=".35"/>`;
}

function bloom(type, cx, cy, R, base, rand) {
  let out = '';
  const dark = shade(base, -0.28), mid = shade(base, -0.1), light = shade(base, 0.18);
  const ring = (n, len, wid, off, fill, pointed) => { for (let i = 0; i < n; i++) out += petal(cx, cy, len, wid, (360 / n) * i + off + (rand() - .5) * 8, fill, dark, pointed); };
  if (type === 'dahlia') {
    ring(18, R, R * .17, 0, dark, true); ring(16, R * .84, R * .17, 11, mid, true);
    ring(14, R * .66, R * .16, 5, base, true); ring(12, R * .5, R * .15, 14, light, true); ring(8, R * .32, R * .14, 3, shade(base, .3), true);
  } else if (type === 'ranunculus') {
    ring(14, R, R * .3, 0, mid, false); ring(13, R * .84, R * .27, 12, base, false); ring(12, R * .68, R * .24, 5, light, false);
    ring(10, R * .52, R * .21, 18, base, false); ring(8, R * .38, R * .18, 9, light, false); ring(6, R * .24, R * .14, 2, mid, false);
  } else if (type === 'peony') {
    ring(9, R, R * .46, 0, mid, false); ring(9, R * .86, R * .42, 20, base, false); ring(8, R * .7, R * .38, 8, light, false);
    ring(8, R * .54, R * .33, 27, base, false); ring(6, R * .38, R * .27, 15, light, false); ring(5, R * .22, R * .2, 3, mid, false);
  } else { // rose
    ring(6, R, R * .5, 0, mid, false); ring(6, R * .84, R * .46, 30, base, false); ring(5, R * .68, R * .4, 14, light, false);
    ring(5, R * .52, R * .34, 40, base, false); ring(4, R * .36, R * .26, 20, light, false); ring(3, R * .2, R * .17, 5, mid, false);
    out += `<path d="M${f(cx - R * .12)} ${f(cy)} q ${f(R * .12)} ${f(-R * .14)} ${f(R * .24)} 0" fill="none" stroke="${dark}" stroke-width="1.2" opacity=".5"/>`;
  }
  return out;
}

function defs(id) {
  return `<defs><linearGradient id="fl${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E7D8C1"/><stop offset="1" stop-color="#D9C7AB"/></linearGradient>
  <radialGradient id="gl${id}" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#FBF6EC"/><stop offset="1" stop-color="${BG}"/></radialGradient></defs>`;
}

function human(x, floorY, px) { // 170cm silhouette scaled to px per cm
  const h = 170 * px, hd = h * .13;
  return `<g fill="${CHAR}" opacity=".82"><circle cx="${f(x)}" cy="${f(floorY - h + hd / 2)}" r="${f(hd / 2)}"/>
  <path d="M${f(x - h * .11)} ${f(floorY - h * .86)} Q${f(x)} ${f(floorY - h * .9)} ${f(x + h * .11)} ${f(floorY - h * .86)} L${f(x + h * .09)} ${f(floorY - h * .5)} L${f(x + h * .08)} ${f(floorY)} L${f(x + h * .01)} ${f(floorY)} L${f(x)} ${f(floorY - h * .42)} L${f(x - h * .01)} ${f(floorY)} L${f(x - h * .08)} ${f(floorY)} L${f(x - h * .09)} ${f(floorY - h * .5)} Z"/></g>`;
}

function flowerSVG({ slug = 'x', type = 'rose', colors = ['Ivory'], height = 160, diameter = 70, view = 'main', label = '' }) {
  const rand = rng(slug + view);
  const base = HEX[colors[0]] || HEX.Ivory;
  const second = colors[1] ? (HEX[colors[1]] || base) : null;
  const W = 600, H = 800, floor = 735;
  const px = Math.min(3.25, 640 / Math.max(height, 100));
  const bR = (diameter * px) / 2;
  const stemTopY = floor - (height - diameter / 2) * px;
  const cx = 300;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label.replace(/"/g, '')}">${defs(slug)}`;
  if (view === 'detail') {
    const R = 270; const cy = 400;
    s += `<rect width="${W}" height="${H}" fill="url(#gl${slug})"/>` + bloom(type, 300, cy, R, base, rand);
    if (second) s += `<circle cx="300" cy="400" r="${R * .25}" fill="${HEX[colors[1]]}" opacity=".35"/>`;
    s += `<text x="300" y="770" text-anchor="middle" font-family="Cormorant Garamond,serif" font-size="22" fill="${BROWN}" letter-spacing="3">PETAL DETAIL · ILLUSTRATION</text></svg>`;
    return s;
  }
  if (view === 'base') {
    s += `<rect width="${W}" height="${H}" fill="${BG}"/><g stroke="${BROWN}" fill="none" stroke-width="2.5">
      <line x1="300" y1="120" x2="300" y2="600"/><line x1="300" y1="600" x2="180" y2="690"/><line x1="300" y1="600" x2="420" y2="690"/><line x1="300" y1="600" x2="300" y2="700"/>
      <rect x="120" y="690" width="360" height="24" rx="3" fill="#D9C7AB"/><circle cx="300" cy="600" r="14" fill="${BG}"/></g>
      <g stroke="${OLIVE}" stroke-width="1.4" fill="none" stroke-dasharray="5 5"><line x1="520" y1="120" x2="520" y2="714"/></g>
      <text x="505" y="420" font-family="IBM Plex Sans Arabic,sans-serif" font-size="20" fill="${OLIVE}" text-anchor="end" transform="rotate(-90 505 420)">${height} cm</text>
      <circle cx="300" cy="110" r="46" fill="${base}" stroke="${shade(base, -.3)}" opacity=".9"/>
      <text x="300" y="770" text-anchor="middle" font-family="Cormorant Garamond,serif" font-size="22" fill="${BROWN}" letter-spacing="3">FRAME &amp; BASE · SCHEMATIC</text></svg>`;
    return s;
  }
  // main / scale scene: arched niche in an architectural wall
  s += `<rect width="${W}" height="${H}" fill="${BG}"/>
    <path d="M110 ${floor} V300 A190 190 0 0 1 490 300 V${floor} Z" fill="url(#gl${slug})" stroke="${BROWN}" stroke-opacity=".25" stroke-width="2"/>
    <path d="M70 ${floor} V270 A230 230 0 0 1 530 270 V${floor}" fill="none" stroke="${BROWN}" stroke-opacity=".18" stroke-width="1.5"/>
    <rect x="0" y="${floor}" width="${W}" height="${H - floor}" fill="url(#fl${slug})"/>
    <ellipse cx="300" cy="${floor + 6}" rx="${f(bR * 1.1)}" ry="9" fill="${CHAR}" opacity=".12"/>`;
  const sx = view === 'scale' ? 360 : 300;
  s += `<g stroke="${OLIVE}" stroke-width="${f(Math.max(3, diameter * px * .03))}" fill="none" stroke-linecap="round"><path d="M${sx} ${floor} C ${sx - 12} ${f(floor - height * px * .4)} ${sx + 10} ${f(floor - height * px * .7)} ${sx} ${f(stemTopY)}"/></g>`;
  s += `<path d="M${sx} ${f(floor - height * px * .3)} q ${f(-bR * .8)} ${f(-bR * .1)} ${f(-bR * .9)} ${f(-bR * .6)} q ${f(bR * .7)} ${f(bR * .05)} ${f(bR * .9)} ${f(bR * .6)}z" fill="${OLIVE}" opacity=".85"/>
        <path d="M${sx} ${f(floor - height * px * .45)} q ${f(bR * .8)} ${f(-bR * .1)} ${f(bR * .9)} ${f(-bR * .6)} q ${f(-bR * .7)} ${f(bR * .05)} ${f(-bR * .9)} ${f(bR * .6)}z" fill="${shade(OLIVE, -.15)}" opacity=".85"/>`;
  s += `<rect x="${sx - 70}" y="${floor - 8}" width="140" height="10" rx="2" fill="${BROWN}" opacity=".75"/>`;
  s += bloom(type, sx, stemTopY, bR, base, rand);
  if (view === 'scale') {
    s += human(210, floor, px);
    s += `<g stroke="${BROWN}" stroke-width="1" stroke-dasharray="4 4"><line x1="120" y1="${f(stemTopY - bR)}" x2="560" y2="${f(stemTopY - bR)}"/></g>
      <text x="565" y="${f(stemTopY - bR - 8)}" text-anchor="end" font-family="IBM Plex Sans Arabic,sans-serif" font-size="18" fill="${BROWN}">${height} cm</text>
      <text x="210" y="${floor + 34}" text-anchor="middle" font-family="IBM Plex Sans Arabic,sans-serif" font-size="16" fill="${CHAR}">170 cm</text>`;
  }
  s += `<text x="300" y="785" text-anchor="middle" font-family="Cormorant Garamond,serif" font-size="20" fill="${BROWN}" letter-spacing="3">${view === 'scale' ? 'SCALE WITH A 170 CM PERSON' : 'ILLUSTRATION · PLACEHOLDER'}</text></svg>`;
  return s;
}

function heroSVG() {
  // a very wide arch gallery scene with a tall rose
  const rand = rng('hero');
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Giant rose in an arched architectural space">
  <defs><linearGradient id="hw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EADFCB"/><stop offset="1" stop-color="#F8F1E4"/></linearGradient>
  <linearGradient id="hf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2D2B8"/><stop offset="1" stop-color="#CDBA9C"/></linearGradient>
  <radialGradient id="hg" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#FFF8EA"/><stop offset="1" stop-color="#F0E4D0" stop-opacity="0"/></radialGradient></defs>
  <rect width="1200" height="900" fill="url(#hw)"/>`;
  [[80, 250], [900, 250]].forEach(([x]) => { s += `<path d="M${x} 800 V420 A110 110 0 0 1 ${x + 220} 420 V800Z" fill="#F4EBDD" stroke="${BROWN}" stroke-opacity=".15" stroke-width="2"/>`; });
  s += `<path d="M390 800 V330 A210 210 0 0 1 810 330 V800Z" fill="url(#hg)" stroke="${BROWN}" stroke-opacity=".25" stroke-width="2"/>
  <path d="M350 800 V320 A250 250 0 0 1 850 320 V800" fill="none" stroke="${BROWN}" stroke-opacity=".15" stroke-width="2"/>
  <rect y="800" width="1200" height="100" fill="url(#hf)"/><ellipse cx="600" cy="808" rx="190" ry="12" fill="${CHAR}" opacity=".13"/>
  <path d="M600 800 C 590 640 612 520 600 360" stroke="${OLIVE}" stroke-width="9" fill="none" stroke-linecap="round"/>
  <path d="M600 660 q-90 -14 -120 -80 q90 6 120 80z" fill="${OLIVE}" opacity=".9"/><path d="M600 590 q90 -14 118 -78 q-88 6 -118 78z" fill="#5f6846" opacity=".9"/>`;
  s += bloom('rose', 600, 340, 190, '#D9A5A5', rand);
  s += `<g fill="${CHAR}" opacity=".8"><circle cx="905" cy="613" r="14"/><path d="M885 632 Q905 622 925 632 L920 720 L918 800 L908 800 L905 740 L902 800 L892 800 L890 720Z"/></g></svg>`;
  return s;
}

function logoMark(color = '#702D42') {
  return `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><g fill="none" stroke="${color}" stroke-width="1.4"><circle cx="20" cy="20" r="3"/><path d="M20 17c-6-2-8-9-4-12 4 1 6 6 4 12z"/><path d="M23 20c2-6 9-8 12-4-1 4-6 6-12 4z"/><path d="M20 23c6 2 8 9 4 12-4-1-6-6-4-12z"/><path d="M17 20c-2 6-9 8-12 4 1-4 6-6 12-4z"/></g></svg>`;
}

module.exports = { flowerSVG, heroSVG, logoMark, HEX };

};
__defs["booking"]=function(module,exports,require){
'use strict';
const crypto = require('crypto');
const { db, getSetting, availableQty, reservedQty, BLOCKING, STATUSES } = require('./db');
const { jparse, isDate, isTime, cairoToday, addDays } = require('./util');

const OCCASIONS = [
  ['engagement', 'خطوبة', 'Engagement'], ['wedding', 'زفاف', 'Wedding'], ['store-opening', 'افتتاح محل', 'Store opening'],
  ['birthday', 'عيد ميلاد', 'Birthday'], ['photoshoot', 'جلسة تصوير', 'Photoshoot'], ['other', 'مناسبة أخرى', 'Other occasion'],
];
const COLORS = [['Ivory', 'عاجي', 'Ivory'], ['Dusty Rose', 'وردي غباري', 'Dusty Rose'], ['Burgundy', 'عنابي', 'Burgundy'], ['Peach', 'خوخي', 'Peach'], ['Butter Yellow', 'أصفر زبدي', 'Butter Yellow'], ['Custom Colors', 'ألوان مخصصة', 'Custom Colors']];
const SERVICES = [['rental', 'تأجير فقط', 'Rental only'], ['install', 'تأجير وتركيب', 'Rental & installation'], ['styling', 'تأجير وتنسيق كامل', 'Rental & full styling'], ['custom', 'تصميم خاص', 'Bespoke design']];
const STATUS_AR = {
  'New Inquiry': 'استفسار جديد', 'Under Review': 'قيد المراجعة', 'Quotation Sent': 'تم إرسال عرض السعر', 'Awaiting Deposit': 'بانتظار العربون',
  'Confirmed': 'مؤكد', 'In Preparation': 'قيد التجهيز', 'Out for Delivery': 'في الطريق للتوصيل', 'Completed': 'مكتمل', 'Cancelled': 'ملغي',
};
const label = (list, code, lang) => { const r = list.find(x => x[0] === code); return r ? (lang === 'en' ? r[2] : r[1]) : code; };

function normPhone(p) {
  let s = String(p || '').replace(/[\s\-().]/g, '');
  // Arabic-Indic digits
  s = s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  if (/^(\+?20|0)?1[0125]\d{8}$/.test(s)) { s = s.replace(/^\+?20/, '').replace(/^0/, ''); return '+20' + s; }
  if (/^\+\d{8,15}$/.test(s)) return s;
  return null;
}

// ----- estimate (single source of truth for wizard pricing) -----
function estimate(w) {
  const pk = Object.fromEntries(db.prepare('SELECT * FROM packages').all().map(p => [p.code, p]));
  const lines = []; const reasons = []; let rental = 0; let manual = false;
  const n = Math.max(1, Math.min(50, parseInt(w.custom_count) || 1));
  if (w.roses === 'one') { rental = pk.touch.price_egp; lines.push({ k: 'touch', n: 1, amount: rental }); }
  else if (w.roses === 'three') {
    const p = w.tier === 'luxe' ? pk.luxe : pk.trio; rental = p.price_egp; lines.push({ k: p.code, n: 3, amount: rental });
  } else if (w.roses === 'custom') { rental = pk.touch.price_egp * n; manual = true; reasons.push('custom_group'); lines.push({ k: 'custom', n, amount: rental }); }
  if ((w.colors || []).includes('Custom Colors')) { manual = true; reasons.push('custom_colors'); }
  const h = parseInt(w.height_cm) || 0;
  if (h > 200) { manual = true; reasons.push('height'); }
  if (['install', 'styling', 'custom'].includes(w.service)) { manual = true; reasons.push('service_' + w.service); }
  if (w.service === 'custom') { reasons.push('bespoke'); }
  return { rental_estimate: rental, manual, reasons: [...new Set(reasons)], lines, excludes_delivery: true };
}

function genRef() {
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const d = cairoToday().replace(/-/g, '').slice(2);
  for (let i = 0; i < 20; i++) {
    let s = ''; for (let j = 0; j < 4; j++) s += alpha[crypto.randomInt(alpha.length)];
    const ref = `AD-${d}-${s}`;
    if (!db.prepare('SELECT 1 FROM bookings WHERE ref=?').get(ref)) return ref;
  }
  throw new Error('ref generation failed');
}

const clamp = (s, n) => String(s ?? '').trim().slice(0, n);

/** Validate + create a booking request. Returns {ok, ref} or {ok:false, errors}. */
function createBooking(f, refImages, lang) {
  const errors = {};
  const name = clamp(f.customer_name, 80);
  if (name.length < 2) errors.customer_name = 'name';
  const phone = normPhone(f.phone);
  if (!phone) errors.phone = 'phone';
  const email = clamp(f.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'email';
  const event_date = clamp(f.event_date, 10);
  const minNotice = parseInt(getSetting('min_notice_days')) || 0;
  if (!isDate(event_date)) errors.event_date = 'date';
  else if (event_date < addDays(cairoToday(), minNotice)) errors.event_date = 'notice';
  let return_date = clamp(f.return_date, 10) || event_date;
  if (!isDate(return_date)) errors.return_date = 'date';
  else if (isDate(event_date) && return_date < event_date) errors.return_date = 'before';
  else if (isDate(event_date) && return_date > addDays(event_date, 30)) errors.return_date = 'toolong';
  const start_time = clamp(f.start_time, 5), end_time = clamp(f.end_time, 5);
  if (start_time && !isTime(start_time)) errors.start_time = 'time';
  if (end_time && !isTime(end_time)) errors.end_time = 'time';
  if (!errors.start_time && !errors.end_time && start_time && end_time && return_date === event_date && end_time <= start_time) errors.end_time = 'endbefore';
  const kind = f.kind === 'custom' ? 'custom' : 'catalog';
  const occasion = OCCASIONS.some(o => o[0] === f.occasion) ? f.occasion : '';
  if (!occasion) errors.occasion = 'occasion';
  const area = clamp(f.area, 80), address = clamp(f.address, 300);
  if (!area) errors.area = 'area';
  if (address.length < 5) errors.address = 'address';
  const notes = clamp(f.notes, 2000), budget = clamp(f.budget, 60);
  const colors = clamp(Array.isArray(f.colors) ? f.colors.join(', ') : f.colors, 200);
  const services = clamp(Array.isArray(f.services) ? f.services.join(', ') : f.services, 200);

  // items: from JSON array or qty_<slug> fields
  const wanted = new Map();
  if (Array.isArray(f.items)) for (const it of f.items) wanted.set(String(it.slug), (wanted.get(String(it.slug)) || 0) + (parseInt(it.qty) || 0));
  for (const k of Object.keys(f)) if (k.startsWith('qty_')) { const q = parseInt(f[k]) || 0; if (q > 0) wanted.set(k.slice(4), q); }
  const items = [];
  for (const [slug, qty] of wanted) {
    if (qty <= 0) continue;
    const p = db.prepare('SELECT * FROM products WHERE slug=? AND visible=1').get(slug);
    if (!p) { errors.items = 'product'; continue; }
    if (qty > 10) { errors.items = 'qty'; continue; }
    items.push({ p, qty });
  }
  if (kind === 'catalog' && !items.length && !errors.items) errors.items = 'none';
  let wizard = null, est = null;
  if (kind === 'custom') {
    wizard = typeof f.wizard === 'string' ? jparse(f.wizard, null) : f.wizard;
    if (!wizard || typeof wizard !== 'object') errors.wizard = 'wizard'; else { est = estimate(wizard); wizard = JSON.stringify(wizard).slice(0, 4000); }
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  // availability against confirmed bookings (does not reserve anything)
  if (items.length) {
    const unavailable = [];
    for (const { p, qty } of items) { const av = availableQty(p, event_date, return_date); if (qty > av) unavailable.push({ slug: p.slug, available: av }); }
    if (unavailable.length) return { ok: false, errors: { items: 'unavailable' }, unavailable };
  }
  const ref = genRef();
  db.exec('BEGIN');
  try {
    const r = db.prepare(`INSERT INTO bookings(ref,kind,customer_name,phone,email,occasion,event_date,return_date,start_time,end_time,address,area,colors,services,budget,notes,wizard,ref_images,est_total,est_note,lang)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(ref, kind, name, phone, email, occasion, event_date, return_date, start_time, end_time, address, area, colors, services, budget, notes, wizard || '', JSON.stringify(refImages || []),
      est ? est.rental_estimate : items.reduce((a, i) => a + i.p.price_egp * i.qty, 0), est ? JSON.stringify(est) : '', lang === 'en' ? 'en' : 'ar');
    const id = Number(r.lastInsertRowid);
    for (const { p, qty } of items) db.prepare('INSERT INTO booking_items(booking_id,product_id,qty,unit_price) VALUES(?,?,?,?)').run(id, p.id, qty, p.price_egp);
    db.prepare('INSERT INTO status_log(booking_id,status,note,actor) VALUES(?,?,?,?)').run(id, 'New Inquiry', '', 'customer');
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return { ok: true, ref };
}

function bookingItems(id) {
  return db.prepare('SELECT bi.*, p.name_ar, p.name_en, p.slug FROM booking_items bi JOIN products p ON p.id=bi.product_id WHERE bi.booking_id=?').all(id);
}

/** Check whether moving booking to a blocking status would double-book. Returns array of conflicts. */
function conflictsFor(bookingId) {
  const b = db.prepare('SELECT * FROM bookings WHERE id=?').get(bookingId);
  const out = [];
  for (const it of db.prepare('SELECT bi.*, p.stock_qty, p.name_ar FROM booking_items bi JOIN products p ON p.id=bi.product_id WHERE bi.booking_id=?').all(bookingId)) {
    const reserved = reservedQty(it.product_id, b.event_date, b.return_date, bookingId);
    if (reserved + it.qty > it.stock_qty) out.push({ product: it.name_ar, want: it.qty, stock: it.stock_qty, reserved });
  }
  return out;
}

/** Atomic status change; blocks conflicting confirmations. */
function setStatus(id, status, note, actor) {
  if (!STATUSES.includes(status)) return { ok: false, error: 'bad_status' };
  db.exec('BEGIN IMMEDIATE');
  try {
    const b = db.prepare('SELECT * FROM bookings WHERE id=?').get(id);
    if (!b) { db.exec('ROLLBACK'); return { ok: false, error: 'not_found' }; }
    if (BLOCKING.includes(status) && !BLOCKING.includes(b.status)) {
      const c = conflictsFor(id);
      if (c.length) { db.exec('ROLLBACK'); return { ok: false, error: 'conflict', conflicts: c }; }
    }
    db.prepare("UPDATE bookings SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(status, id);
    db.prepare('INSERT INTO status_log(booking_id,status,note,actor) VALUES(?,?,?,?)').run(id, status, clamp(note, 500), actor || 'admin');
    db.exec('COMMIT');
    return { ok: true };
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

function summaryText(b, items, lang) {
  const ar = lang !== 'en';
  const L = [];
  L.push(ar ? `طلب حجز رقم ${b.ref} | أزهار دِثَار` : `Booking request ${b.ref} | Azhar Dithar`);
  L.push((ar ? 'الاسم: ' : 'Name: ') + b.customer_name);
  L.push((ar ? 'المناسبة: ' : 'Occasion: ') + label(OCCASIONS, b.occasion, lang));
  L.push((ar ? 'التاريخ: ' : 'Date: ') + b.event_date + (b.return_date !== b.event_date ? ' → ' + b.return_date : '') + (b.start_time ? ` ${b.start_time}` : '') + (b.end_time ? `-${b.end_time}` : ''));
  L.push((ar ? 'المكان: ' : 'Location: ') + [b.area, b.address].filter(Boolean).join(' - '));
  if (items.length) { L.push(ar ? 'المنتجات:' : 'Items:'); items.forEach(i => L.push(`- ${ar ? i.name_ar : i.name_en} × ${i.qty}`)); }
  if (b.colors) L.push((ar ? 'الألوان: ' : 'Colours: ') + b.colors);
  if (b.services) L.push((ar ? 'الخدمات: ' : 'Services: ') + b.services);
  if (b.est_total != null) L.push((ar ? 'التقدير المبدئي للإيجار: ' : 'Indicative rental estimate: ') + b.est_total + ' EGP' + (ar ? ' (بدون التوصيل والتركيب والتأمين)' : ' (excl. delivery, installation, insurance)'));
  L.push(ar ? 'الحالة: طلب بانتظار مراجعة الفريق، وليس حجزاً مؤكداً.' : 'Status: awaiting team review, not a confirmed booking.');
  return L.join('\n');
}

module.exports = { OCCASIONS, COLORS, SERVICES, STATUS_AR, label, normPhone, estimate, createBooking, bookingItems, conflictsFor, setStatus, summaryText };

};
__defs["views"]=function(module,exports,require){
'use strict';
const { db, getSetting, allSettings, availableQty } = require('./db');
const { esc, jparse } = require('./util');
const { OCCASIONS, COLORS, SERVICES, STATUS_AR, label, bookingItems, summaryText } = require('./booking');
const { logoMark, HEX } = require('./art');

const SITE = process.env.SITE_URL || '';
const TYPES = [['rose', 'ورد جوري', 'Rose'], ['peony', 'فاوانيا', 'Peony'], ['ranunculus', 'رانونكولس', 'Ranunculus'], ['dahlia', 'داليا', 'Dahlia']];
const HEIGHTS = [['lt150', 'حتى 150 سم', 'Up to 150 cm'], ['150-180', '150 إلى 180 سم', '150 to 180 cm'], ['gt180', 'أكثر من 180 سم', 'Over 180 cm']];
const PRICES = [['lt300', 'حتى 300 جنيه', 'Up to 300 EGP'], ['300-400', '300 إلى 400 جنيه', '300 to 400 EGP'], ['gt400', 'أكثر من 400 جنيه', 'Over 400 EGP']];
const money = (n, lang) => (lang === 'en' ? '' : '') + Number(n).toLocaleString('en-US') + (lang === 'en' ? ' EGP' : ' ج.م');
const wa = (num, text) => `https://wa.me/${String(num).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

function ctx(req, lang) {
  const settings = allSettings();
  const pj = k => { try { return JSON.parse(settings[k] || '{}') || {}; } catch (e) { return {}; } };
  const oa = pj('texts_ar'), oe = pj('texts_en');
  const clean = s => String(s).replace(/<\s*script[\s\S]*?<\s*\/\s*script\s*>/gi, '').replace(/\son\w+\s*=/gi, ' data-x=').replace(/javascript:/gi, '');
  const T = (ar, en) => (lang === 'en' ? (oe[en] !== undefined ? clean(oe[en]) : en) : (oa[ar] !== undefined ? clean(oa[ar]) : ar));
  return { lang, T, dir: lang === 'en' ? 'ltr' : 'rtl', path: req.pathname, settings };
}

function productImages(p) {
  const up = jparse(p.images).map(n => ({ src: `${n}`, real: true }));
  const art = v => ({ src: `/art/${p.slug}/${v}.svg?v=${encodeURIComponent(p.height_cm + '-' + p.diameter_cm + '-' + p.colors)}`, real: false });
  return up.length ? [...up, art('scale'), art('base')] : [art('main'), art('detail'), art('scale'), art('base')];
}
const cover = p => productImages(p)[0];

function layout(c, { title, desc, body, bodyClass = '', extraHead = '', noindex = false, stickyBar = null, scripts = [] }) {
  const { T, lang, dir, settings } = c;
  const waNum = settings.whatsapp_number;
  const nav = [['/collection', T('المجموعة', 'Collection')], ['/occasions', T('المناسبات', 'Occasions')], ['/flowers', T('موسوعة الورد', 'Flowers')], ['/catalog', T('الألبومات', 'Albums')], ['/story', T('قصتنا', 'Story')], ['/custom', T('تصميم خاص', 'Bespoke')], ['/pricing', T('الأسعار', 'Pricing')], ['/consultation', T('استشارة', 'Consultation')]];
  const other = lang === 'en' ? 'ar' : 'en';
  const fullTitle = title ? `${title} | ${T('أزهار دِثَار', 'Azhar Dithar')}` : T('أزهار دِثَار | ورود عملاقة للإيجار وتنسيق المناسبات', 'Azhar Dithar | Giant floral art rentals & event styling');
  const description = desc || T('ورود عملاقة مصنوعة يدوياً من ورق كريب إيطالي وفوم EVA للإيجار في القاهرة والجيزة، مع تصميم مخصص وتنسيق للمناسبات.', 'Handmade giant flowers from Italian crepe paper and EVA foam, available to rent in Cairo and Giza, with bespoke design and event styling.');
  return `<!doctype html><html lang="${lang}" dir="${dir}" data-theme="${esc(settings.theme || 'sage')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(fullTitle)}</title><meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : ''}
<meta property="og:title" content="${esc(fullTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta property="og:image" content="${SITE}/art/hero.svg">
<meta name="theme-color" content="#F4EBDD"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/naskh.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/css/fonts.css"><link rel="stylesheet" href="/css/style.css?v=3"><link rel="stylesheet" href="/css/luxe.css?v=1795825624632">${extraHead}</head>
<body class="${bodyClass}"${settings.bg_url ? ` style="--bgimg:url('${esc(settings.bg_url)}')"` : ''}><a class="skip" href="#main">${T('انتقلي إلى المحتوى', 'Skip to content')}</a>
<header class="hdr" id="hdr"><div class="wrap hdr-in">
<a class="brand" href="/" aria-label="AZHAR DITHAR">${settings.logo_url ? `<img class="brand-logo" src="${esc(settings.logo_url)}" alt="AZHAR DITHAR">` : logoMark()}<span class="brand-t"><b>AZHAR DITHAR</b><i>أزهار دِثَار</i></span></a>
<nav class="nav" id="nav" aria-label="${T('التنقل الرئيسي', 'Main navigation')}">${nav.map(([h, l]) => `<a href="${h}"${c.path === h || (h !== '/' && c.path.startsWith(h + '/')) ? ' aria-current="page"' : ''}>${l}</a>`).join('')}<a href="/track">${T('تتبعي طلبك', 'Track order')}</a></nav>
<div class="hdr-act"><a class="lang" href="/lang/${other}?next=${encodeURIComponent(c.path === '/lang' ? '/' : (c.qs ? c.path + '?' + c.qs : c.path))}" hreflang="${other}">${lang === 'en' ? 'العربية' : 'EN'}</a>
<a class="cartlink" href="/booking" aria-label="${T('سلة الحجز', 'Booking basket')}"><span class="cart-ic" aria-hidden="true">◇</span><span class="cart-n" id="cartN" hidden>0</span></a>
<a class="btn btn-sm hide-m" href="/booking">${T('احجزي الآن', 'Book now')}</a>
<button class="burger" id="burger" aria-label="${T('القائمة', 'Menu')}" aria-expanded="false" aria-controls="nav"><span></span><span></span></button></div></div></header>
<main id="main">${body}</main>
<footer class="ftr"><div class="wrap ftr-grid"><div><div class="brand">${logoMark('#F4EBDD')}<span class="brand-t"><b>AZHAR DITHAR</b><i>أزهار دِثَار</i></span></div>
<p class="ftr-tag">${T('نصنع للّحظات أزهاراً لا تُنسى.', 'We make flowers for moments you will not forget.')}</p></div>
<div><h4>${T('استكشفي', 'Explore')}</h4>${nav.map(([h, l]) => `<a href="${h}">${l}</a>`).join('')}<a href="/faq">${T('الأسئلة الشائعة', 'FAQ')}</a><a href="/work">${T('أعمالنا', 'Our work')}</a><a href="/partners">${T('شركاؤنا', 'Partners')}</a><a href="/policies">${T('سياسة المتجر والمنصة', 'Store & platform policy')}</a><a href="/disputes">${T('حل النزاعات', 'Dispute resolution')}</a><a href="/trust">${T('الإيجار والتأمين', 'Rental & insurance')}</a><a href="/credits">${T('مصادر الصور', 'Photo credits')}</a></div>
<div><h4>${T('نخدم', 'We serve')}</h4><p>${esc(jparse(settings.service_areas).join('، '))}</p><p class="muted">${T('القاهرة الكبرى، مصر', 'Greater Cairo, Egypt')}</p>
${waNum ? `<a class="wa-link" href="${wa(waNum, T('مرحباً أزهار دِثَار، أريد الاستفسار عن الحجز.', 'Hello Azhar Dithar, I would like to ask about a booking.'))}" rel="noopener">${T('واتساب', 'WhatsApp')}</a>` : ''}</div></div>
<div class="wrap ftr-bot"><span>© ${new Date().getFullYear()} AZHAR DITHAR</span><span>${T('الحجز طلب يخضع لمراجعة الفريق ولا يتم الدفع إلكترونياً.', 'A booking is a request reviewed by our team. No online payment is taken.')}</span></div></footer>
${stickyBar !== null ? stickyBar : `<div class="stickybar" role="region" aria-label="${T('حجز سريع', 'Quick booking')}"><a class="btn" href="/booking">${T('احجزي الآن', 'Book now')}</a>${waNum ? `<a class="btn btn-ghost" href="${wa(waNum, T('مرحباً أزهار دِثَار، أحتاج مساعدة في الحجز.', 'Hello Azhar Dithar, I need help with a booking.'))}" rel="noopener">${T('واتساب', 'WhatsApp')}</a>` : ''}</div>`}
<script type="application/json" id="ad-data">${JSON.stringify({ lang, wa: waNum || '', i18n: i18n(lang) }).replace(/</g, '\\u003c')}</script>
<script src="/js/app.js?v=3" defer></script>${scripts.map(s => `<script src="${s}?v=3" defer></script>`).join('')}</body></html>`;
}

function i18n(lang) {
  const en = lang === 'en';
  return {
    required: en ? 'Please fill this field.' : 'يرجى تعبئة هذا الحقل.',
    name: en ? 'Please enter your name.' : 'يرجى كتابة الاسم.',
    phone: en ? 'Enter a valid mobile number, e.g. 010 1234 5678.' : 'أدخلي رقم جوال صحيح، مثل 01012345678.',
    email: en ? 'Enter a valid email or leave it empty.' : 'أدخلي بريداً صحيحاً أو اتركيه فارغاً.',
    date: en ? 'Choose a valid date.' : 'اختاري تاريخاً صحيحاً.',
    notice: en ? 'This date is too soon. Please choose a later date.' : 'هذا التاريخ قريب جداً. اختاري تاريخاً لاحقاً.',
    before: en ? 'Return date cannot be before the event date.' : 'تاريخ الاستلام لا يسبق تاريخ المناسبة.',
    toolong: en ? 'Rental period is too long for an online request. Contact us.' : 'مدة الإيجار طويلة لطلب إلكتروني، تواصلي معنا.',
    time: en ? 'Use a valid time.' : 'اختاري وقتاً صحيحاً.',
    endbefore: en ? 'End time must be after the start time.' : 'وقت الانتهاء يجب أن يكون بعد وقت البداية.',
    occasion: en ? 'Choose the occasion.' : 'اختاري نوع المناسبة.',
    area: en ? 'Enter the area.' : 'أدخلي المنطقة.',
    address: en ? 'Enter the address (at least a few words).' : 'أدخلي العنوان (بضع كلمات على الأقل).',
    none: en ? 'Add at least one design to your request.' : 'أضيفي تصميماً واحداً على الأقل إلى طلبك.',
    product: en ? 'One of the selected designs is no longer available.' : 'أحد التصاميم المختارة لم يعد متاحاً.',
    qty: en ? 'Maximum quantity per design is 10.' : 'الحد الأقصى للكمية 10 لكل تصميم.',
    unavailable: en ? 'Some designs are already reserved on these dates. Please change the date or quantity.' : 'بعض التصاميم محجوزة في هذه التواريخ. غيّري التاريخ أو الكمية.',
    wizard: en ? 'Please complete the design steps.' : 'يرجى إكمال خطوات التصميم.',
    generic: en ? 'Something went wrong. Please try again or contact us on WhatsApp.' : 'حدث خطأ. حاولي مرة أخرى أو تواصلي معنا عبر واتساب.',
    ratelimit: en ? 'Too many requests. Please wait a while and try again.' : 'طلبات كثيرة. انتظري قليلاً ثم أعيدي المحاولة.',
    sending: en ? 'Sending…' : 'جارٍ الإرسال…',
    checking: en ? 'Checking availability…' : 'جارٍ التحقق من التوفر…',
    avail: en ? 'Available on your dates' : 'متاح في تاريخك',
    avail_n: en ? 'available' : 'قطع متاحة',
    taken: en ? 'Already reserved on these dates' : 'محجوز في هذا التاريخ',
    pickdate: en ? 'Pick a date to check availability' : 'اختاري التاريخ للتحقق من التوفر',
    stepX: en ? 'Step' : 'الخطوة',
    of: en ? 'of' : 'من',
    next: en ? 'Next' : 'التالي', back: en ? 'Back' : 'السابق', send: en ? 'Send booking request' : 'أرسلي طلب الحجز',
    draft: en ? 'We restored a draft saved on this device only.' : 'استعدنا مسودة محفوظة على هذا الجهاز فقط.',
    clearDraft: en ? 'Clear draft' : 'مسح المسودة',
    chooseOne: en ? 'Please choose an option to continue.' : 'اختاري خياراً للمتابعة.',
    chooseColor: en ? 'Choose at least one colour.' : 'اختاري لوناً واحداً على الأقل.',
    needHeight: en ? 'Enter a height between 60 and 300 cm.' : 'أدخلي ارتفاعاً بين 60 و300 سم.',
    manual: en ? 'This request needs a manual assessment, so we do not show a final price. You will receive a quotation after review.' : 'هذا الطلب يحتاج تقييماً يدوياً، لذلك لا نعرض سعراً نهائياً. سيصلك عرض سعر بعد المراجعة.',
    estLabel: en ? 'Indicative rental estimate' : 'تقدير مبدئي لجزء الإيجار',
    estNote: en ? 'Excludes delivery, installation and refundable insurance, which are priced separately.' : 'لا يشمل التوصيل والتركيب والتأمين المسترد، وتُحسب بصورة منفصلة.',
    from: en ? 'from' : 'ابتداءً من',
    imgBig: en ? 'Maximum 3 images, 4 MB each, JPG/PNG/WebP.' : 'حتى 3 صور، 4 ميجا لكل صورة، بصيغة JPG أو PNG أو WebP.',
    imgBad: en ? 'One of the images is too large or not a JPG, PNG or WebP.' : 'إحدى الصور كبيرة أو ليست JPG أو PNG أو WebP.',
    added: en ? 'Added to your basket' : 'أُضيف إلى سلة الحجز',
    compareMax: en ? 'You can compare two designs at a time.' : 'يمكنك مقارنة تصميمين فقط في المرة الواحدة.',
    compare: en ? 'Compare' : 'قارني', compareGo: en ? 'Compare selected' : 'قارني المختار',
    r_custom_group: en ? 'Custom group of flowers' : 'مجموعة مخصصة من الورود',
    r_custom_colors: en ? 'Custom colours' : 'ألوان مخصصة',
    r_height: en ? 'Height above 200 cm' : 'ارتفاع أعلى من 200 سم',
    r_service_install: en ? 'Installation service' : 'خدمة التركيب',
    r_service_styling: en ? 'Full styling service' : 'خدمة التنسيق الكامل',
    r_service_custom: en ? 'Bespoke design' : 'تصميم خاص',
    r_bespoke: en ? 'Bespoke design' : 'تصميم خاص',
    copy: en ? 'Copied' : 'تم النسخ',
  };
}

// ---------- components ----------
function availBadge(c, p, start, end) {
  const { T } = c;
  if (p.stock_qty <= 0) return `<span class="av av-no">${T('غير متاح حالياً', 'Currently unavailable')}</span>`;
  if (start) {
    const n = availableQty(p, start, end || start);
    return n > 0 ? `<span class="av av-yes">${T('متاح في تاريخك', 'Available on your dates')}${n < 3 ? ` · ${T(`${n} فقط`, `${n} left`)}` : ''}</span>` : `<span class="av av-no">${T('محجوز في هذا التاريخ', 'Reserved on these dates')}</span>`;
  }
  return `<span class="av av-ask">${T('اختاري التاريخ للتحقق من التوفر', 'Pick a date to check availability')}</span>`;
}
const colorDots = list => `<span class="dots">${list.map(n => `<i style="background:${HEX[n] || '#ccc'}" title="${esc(n)}"></i>`).join('')}</span>`;
const colorName = (n, lang) => label(COLORS, n, lang);

function productCard(c, p, opts = {}) {
  const { T, lang } = c;
  const name = lang === 'en' ? p.name_en : p.name_ar;
  const img = cover(p);
  const cols = jparse(p.colors);
  return `<article class="pcard ${opts.big ? 'pcard-big' : ''}" data-slug="${esc(p.slug)}">
<a class="pimg" href="/product/${esc(p.slug)}" tabindex="-1" aria-hidden="true"><img src="${img.src}" alt="${esc(name)}" loading="lazy" width="600" height="800">${p.is_sample ? `<span class="tag">${T('تصميم تجريبي', 'Sample design')}</span>` : ''}</a>
<div class="pbody"><div class="pmeta"><span>${esc(label(TYPES, p.flower_type, lang))}</span><span>${p.height_cm} ${T('سم', 'cm')}</span></div>
<h3><a href="/product/${esc(p.slug)}">${esc(name)}</a></h3>
<p class="pdesc">${esc(lang === 'en' ? p.desc_en : p.desc_ar)}</p>
<div class="prow">${colorDots(cols)}<span class="price">${money(p.price_egp, lang)} <small>/ ${p.rental_days} ${T(p.rental_days === 1 ? 'يوم' : 'أيام', p.rental_days === 1 ? 'day' : 'days')}</small></span></div>
${availBadge(c, p, opts.start, opts.end)}
<div class="pact"><a class="btn btn-sm btn-ghost" href="/product/${esc(p.slug)}">${T('عرض التفاصيل', 'View details')}</a><a class="btn btn-sm" href="/booking?product=${esc(p.slug)}${opts.start ? `&date=${opts.start}` : ''}" data-add="${esc(p.slug)}">${T('احجزي هذا التصميم', 'Book this design')}</a></div>
<label class="cmp"><input type="checkbox" data-compare="${esc(p.slug)}"> <span>${T('قارني', 'Compare')}</span></label></div></article>`;
}

function section(cls, inner) { return `<section class="sec ${cls}"><div class="wrap">${inner}</div></section>`; }
const shead = (num, kicker, title, sub = '') => `<header class="shead"><span class="num">${num}</span><div><p class="kick">${kicker}</p><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div></header>`;

// ---------- pages ----------
function homeOld(c) {
  const { T, lang, settings } = c;
  const featured = db.prepare('SELECT * FROM products WHERE visible=1 AND featured=1 ORDER BY sort LIMIT 3').all();
  const popular = db.prepare('SELECT p.*, COALESCE(x.n,0) n FROM products p LEFT JOIN (SELECT bi.product_id, SUM(bi.qty) n FROM booking_items bi JOIN bookings b ON b.id=bi.booking_id WHERE b.status NOT IN (\'Cancelled\') GROUP BY bi.product_id) x ON x.product_id=p.id WHERE p.visible=1 ORDER BY n DESC, p.popular DESC, p.sort LIMIT 4').all();
  const gallery = db.prepare('SELECT * FROM gallery ORDER BY id DESC LIMIT 6').all();
  const tests = db.prepare('SELECT * FROM testimonials WHERE approved=1 ORDER BY id DESC LIMIT 3').all();
  const steps = [T('اكتشفي التصاميم', 'Discover the designs'), T('اختاري الورود', 'Choose your flowers'), T('حددي موعد المناسبة', 'Set the event date'), T('أرسلي طلب الحجز', 'Send your request'), T('نستكمل معك التفاصيل والتسعير', 'We confirm details and pricing'), T('تأكيد الحجز والعربون', 'Confirmation and deposit'), T('التجهيز والتوصيل', 'Preparation and delivery'), T('الاستلام بعد المناسبة', 'Collection after the event')];
  const body = `
<section class="hero"><img class="hero-img" src="/art/hero.svg" alt="${T('وردة عملاقة في مساحة معمارية بأقواس', 'A giant rose in an arched architectural space')}" fetchpriority="high">
<div class="hero-veil"></div><div class="wrap hero-in"><p class="kick light">${T('تأجير ورود عملاقة وتنسيق مناسبات', 'Giant floral art rental & event styling')}</p>
<h1>${T('ليست مجرد أزهار...<br><em>إنها تفاصيل تصنع ذاكرة.</em>', 'Not just flowers…<br><em>details that make a memory.</em>')}</h1>
<div class="hero-cta"><a class="btn btn-light" href="/collection">${T('اكتشفي مجموعتنا', 'Discover our collection')}</a><a class="btn btn-outline-light" href="/design">${T('صممي تجربتك', 'Design your experience')}</a></div></div></section>
<div class="band"><div class="wrap band-in"><span>${T('صناعة يدوية من ورق كريب إيطالي وفوم EVA', 'Handmade from Italian crepe paper and EVA foam')}</span><span>${T('هياكل معدنية وقواعد قابلة للفك والنقل', 'Metal frames and detachable, portable bases')}</span><span>${T('ارتفاعات تصل إلى مترين', 'Heights up to two metres')}</span><span>${T('الطلب لا يصبح حجزاً إلا بتأكيد الفريق', 'A request becomes a booking only when our team confirms')}</span></div></div>
${section('', shead('01', T('المجموعة المختارة', 'Featured collection'), T('قطع تقف وحدها', 'Pieces that stand alone'), T('كل تصميم صُنع ليكون عنصراً مركزياً في المكان.', 'Each design is made to be the focal point of a space.')) +
    `<div class="feat">${featured.map((p, i) => productCard(c, p, { big: i === 0 })).join('')}</div><p class="more"><a href="/collection">${T('عرض المجموعة كاملة', 'See the full collection')} <span aria-hidden="true">${lang === 'en' ? '→' : '←'}</span></a></p>`)}
${section('alt', shead('02', T('طريقة عملنا', 'How we work'), T('من الورق إلى الحضور', 'From paper to presence')) + `<div class="split"><p class="lead">${T('نصنع كل وردة يدوياً من ورق كريب إيطالي وفوم EVA، ونثبّتها على هيكل معدني بقاعدة قابلة للفك، لتصل إلى مكان مناسبتك وتُركَّب بسهولة وتعود بعدها إلينا.', 'Each flower is handmade from Italian crepe paper and EVA foam, mounted on a metal frame with a detachable base, so it arrives at your venue, goes up easily and comes back to us afterwards.')}</p>
<ol class="process"><li><b>${T('التصميم', 'Design')}</b><span>${T('نرسم الشكل واللون والمقاس', 'Shape, colour and size are drawn up')}</span></li><li><b>${T('الصناعة اليدوية', 'Handcraft')}</b><span>${T('طيّ وتشكيل البتلات واحدة واحدة', 'Petals folded and shaped one by one')}</span></li><li><b>${T('الهيكل', 'Frame')}</b><span>${T('هيكل معدني وقاعدة تُفك للنقل', 'A metal frame and a base that comes apart for transport')}</span></li><li><b>${T('التسليم', 'Delivery')}</b><span>${T('توصيل وتركيب عند الطلب', 'Delivery and installation on request')}</span></li></ol></div>`)}
${section('', shead('03', T('الأكثر طلباً', 'Most requested'), T('اختيارات العميلات', 'Client favourites'), T('الترتيب يعتمد على طلبات الحجز المسجلة في النظام.', 'Ranked by the booking requests recorded in the system.')) + `<div class="grid4">${popular.map(p => productCard(c, p)).join('')}</div>`)}
${section('alt', shead('04', T('المناسبات', 'Occasions'), T('مناسبات نصنع لها الأزهار', 'Occasions we make flowers for')) + `<ul class="occ">${OCCASIONS.map(([k, ar, en]) => `<li><a href="/collection?occasion=${k}"><span>${T(ar, en)}</span><i aria-hidden="true">${lang === 'en' ? '→' : '←'}</i></a></li>`).join('')}</ul>`)}
<section class="sec custom"><div class="wrap split"><div><span class="num">05</span><p class="kick">Custom Floral Design</p><h2>${T('صممي وردتك بنفسك', 'Design your own flowers')}</h2><p class="lead">${T('اختاري المناسبة والألوان والارتفاع والخدمة في سبع خطوات، وتصلك ملخصاً بالتقدير المبدئي. ما يحتاج تقييماً يدوياً لا نعطيه سعراً نهائياً.', 'Choose the occasion, colours, height and service in seven steps and get a summary with an indicative estimate. Anything that needs a manual assessment never gets a final price.')}</p><a class="btn" href="/design">${T('ابدئي التصميم', 'Start designing')}</a></div>
<ol class="steps7">${[T('المناسبة', 'Occasion'), T('الورود', 'Flowers'), T('الألوان', 'Colours'), T('المقاس', 'Size'), T('الخدمة', 'Service'), T('الإلهام', 'Inspiration'), T('الملخص', 'Summary')].map(x => `<li>${x}</li>`).join('')}</ol></div></section>
${section('', shead('06', T('كيف تتم عملية التأجير؟', 'How does renting work?'), T('ثمان خطوات واضحة', 'Eight clear steps')) + `<ol class="eight">${steps.map((s, i) => `<li><b>${i + 1}</b><span>${s}</span></li>`).join('')}</ol><p class="more"><a href="/how-it-works">${T('التفاصيل', 'Details')} <span aria-hidden="true">${lang === 'en' ? '→' : '←'}</span></a></p>`)}
${section('alt', shead('07', T('صور من الأعمال', 'From our work'), T('أعمالنا', 'Our work')) + (gallery.length ? `<div class="gal">${gallery.map(g => `<figure><img src="${esc(g.file)}" alt="${esc(lang === 'en' ? g.title_en : g.title_ar)}" loading="lazy"><figcaption>${esc(lang === 'en' ? g.title_en : g.title_ar)}</figcaption></figure>`).join('')}</div>` : `<div class="empty"><p>${T('نضيف هنا صور المناسبات الحقيقية بعد تنفيذها. لا نعرض صوراً لا تخصنا.', 'Real photos from our events will be added here after each one. We do not show images that are not ours.')}</p></div>`))}
${tests.length ? section('', shead('08', T('شهادات العميلات', 'Client words'), T('ما قالته عميلاتنا', 'What clients said')) + `<div class="tests">${tests.map(t => `<blockquote><p>${esc(lang === 'en' ? (t.text_en || t.text_ar) : (t.text_ar || t.text_en))}</p><cite>${esc(t.name)}</cite></blockquote>`).join('')}</div>`) : ''}
<section class="cta-final"><div class="wrap"><p class="kick light">${T('مناسبتك تستحق', 'Your occasion deserves it')}</p><h2>${T('احجزي موعدك الآن', 'Reserve your date now')}</h2><p>${T('أرسلي طلبك، ونراجع التوفر والتفاصيل ونعود إليك بعرض سعر.', 'Send your request. We check availability and details and come back with a quotation.')}</p><a class="btn btn-light" href="/booking">${T('ابدئي طلب الحجز', 'Start a booking request')}</a></div></section>`;
  return layout(c, { body, bodyClass: 'home' });
}

function collection(c, q) {
  const { T, lang } = c;
  const where = ['visible=1']; const args = [];
  if (q.type && TYPES.some(t => t[0] === q.type)) { where.push('flower_type=?'); args.push(q.type); }
  if (q.color && COLORS.some(t => t[0] === q.color)) { where.push('colors LIKE ?'); args.push(`%"${q.color}"%`); }
  if (q.occasion && OCCASIONS.some(t => t[0] === q.occasion)) { where.push('occasions LIKE ?'); args.push(`%"${q.occasion}"%`); }
  if (q.height === 'lt150') where.push('height_cm<150'); else if (q.height === '150-180') where.push('height_cm BETWEEN 150 AND 180'); else if (q.height === 'gt180') where.push('height_cm>180');
  if (q.price === 'lt300') where.push('price_egp<=300'); else if (q.price === '300-400') where.push('price_egp BETWEEN 301 AND 400'); else if (q.price === 'gt400') where.push('price_egp>400');
  const orderBy = { price_asc: 'price_egp ASC', price_desc: 'price_egp DESC', height: 'height_cm DESC' }[q.sort] || 'sort ASC, id ASC';
  let rows = db.prepare(`SELECT * FROM products WHERE ${where.join(' AND ')} ORDER BY ${orderBy}`).all(...args);
  const { isDate, addDays } = require('./util');
  const start = isDate(q.date || '') ? q.date : '';
  const sel = (name, list, cur, ph) => `<label class="f"><span>${ph}</span><select name="${name}"><option value="">${T('الكل', 'All')}</option>${list.map(([k, ar, en]) => `<option value="${k}"${cur === k ? ' selected' : ''}>${T(ar, en)}</option>`).join('')}</select></label>`;
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">THE COLLECTION</p><h1>${T('المجموعة', 'The Collection')}</h1><p class="lead">${T('تصاميم تجريبية قابلة للاستبدال بصور ومخزون حقيقي من لوحة الإدارة. التوفر يُحسب من قاعدة الحجوزات.', 'Sample designs, replaced with real photos and stock from the admin panel. Availability is calculated from the booking database.')}</p></div></div>
<div class="wrap"><form class="filters" method="get" action="/collection" aria-label="${T('تصفية المنتجات', 'Filter products')}">
${sel('color', COLORS.slice(0, 5), q.color, T('اللون', 'Colour'))}${sel('type', TYPES, q.type, T('نوع الزهرة', 'Flower'))}${sel('height', HEIGHTS, q.height, T('الارتفاع', 'Height'))}${sel('occasion', OCCASIONS, q.occasion, T('المناسبة', 'Occasion'))}${sel('price', PRICES, q.price, T('السعر', 'Price'))}
<label class="f"><span>${T('تاريخ المناسبة', 'Event date')}</span><input type="date" name="date" value="${esc(start)}" min="${require('./util').cairoToday()}"></label>
${sel('sort', [['price_asc', 'السعر: الأقل أولاً', 'Price: low to high'], ['price_desc', 'السعر: الأعلى أولاً', 'Price: high to low'], ['height', 'الأطول أولاً', 'Tallest first']], q.sort, T('الترتيب', 'Sort'))}
<div class="f f-act"><button class="btn btn-sm" type="submit">${T('تطبيق', 'Apply')}</button><a class="btn btn-sm btn-ghost" href="/collection">${T('مسح', 'Reset')}</a></div></form>
<p class="count" role="status">${T(`${rows.length} تصميم`, `${rows.length} designs`)}</p>
${rows.length ? `<div class="grid3">${rows.map(p => productCard(c, p, { start, end: start })).join('')}</div>` : `<div class="empty"><p>${T('لا توجد تصاميم تطابق هذه التصفية.', 'No designs match these filters.')}</p><a class="btn btn-ghost" href="/collection">${T('عرض الكل', 'Show all')}</a><a class="btn" href="/design">${T('صممي وردتك الخاصة', 'Design your own')}</a></div>`}</div>
<div class="comparebar" id="cmpbar" hidden><span id="cmpTxt"></span><a class="btn btn-sm btn-light" id="cmpGo" href="/compare">${T('قارني المختار', 'Compare selected')}</a><button class="btn btn-sm btn-outline-light" id="cmpClr" type="button">${T('إلغاء', 'Clear')}</button></div>`;
  return layout(c, { title: T('المجموعة', 'Collection'), desc: T('تصفحي ورود دِثَار العملاقة للإيجار حسب اللون والنوع والارتفاع والمناسبة والسعر.', 'Browse Dithar giant flowers for rental by colour, type, height, occasion and price.'), body });
}

function compare(c, a, b) {
  const { T, lang } = c;
  const ps = [a, b].filter(Boolean);
  const rows = [
    [T('الصورة', 'Image'), p => `<img src="${cover(p).src}" alt="" width="200" height="266">`],
    [T('الاسم', 'Name'), p => `<a href="/product/${esc(p.slug)}">${esc(lang === 'en' ? p.name_en : p.name_ar)}</a>`],
    [T('نوع الزهرة', 'Flower'), p => esc(label(TYPES, p.flower_type, lang))],
    [T('الارتفاع', 'Height'), p => `${p.height_cm} ${T('سم', 'cm')}`], [T('القطر', 'Diameter'), p => `${p.diameter_cm} ${T('سم', 'cm')}`],
    [T('الألوان', 'Colours'), p => jparse(p.colors).map(x => esc(colorName(x, lang))).join('، ')],
    [T('الخامات', 'Materials'), p => esc(lang === 'en' ? p.materials_en : p.materials_ar)],
    [T('سعر الإيجار', 'Rental price'), p => money(p.price_egp, lang)], [T('مدة الإيجار', 'Rental period'), p => `${p.rental_days} ${T('يوم', 'day(s)')}`],
    [T('التوفر', 'Availability'), p => availBadge(c, p)],
    ['', p => `<a class="btn btn-sm" href="/booking?product=${esc(p.slug)}">${T('احجزي هذا التصميم', 'Book this design')}</a>`],
  ];
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">COMPARE</p><h1>${T('مقارنة التصميمين', 'Compare designs')}</h1></div></div><div class="wrap">${ps.length < 2 ? `<div class="empty"><p>${T('اختاري تصميمين من المجموعة للمقارنة.', 'Pick two designs from the collection to compare.')}</p><a class="btn" href="/collection">${T('إلى المجموعة', 'To the collection')}</a></div>` :
    `<div class="tbl-wrap"><table class="cmp-t"><tbody>${rows.map(([h, f]) => `<tr><th scope="row">${h}</th>${ps.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}</div>`;
  return layout(c, { title: T('مقارنة', 'Compare'), body, noindex: true });
}

function product(c, p) {
  const { T, lang } = c;
  const name = lang === 'en' ? p.name_en : p.name_ar;
  const imgs = productImages(p);
  const cols = jparse(p.colors); const occ = jparse(p.occasions);
  const related = db.prepare('SELECT * FROM products WHERE visible=1 AND id<>? ORDER BY (flower_type=?) DESC, ABS(price_egp-?) ASC, sort LIMIT 3').all(p.id, p.flower_type, p.price_egp);
  const spec = [
    [T('نوع الزهرة', 'Flower'), esc(label(TYPES, p.flower_type, lang))], [T('الارتفاع', 'Height'), `${p.height_cm} ${T('سم', 'cm')}`], [T('القطر', 'Diameter'), `${p.diameter_cm} ${T('سم', 'cm')}`],
    [T('الخامات', 'Materials'), esc(lang === 'en' ? p.materials_en : p.materials_ar)], [T('القاعدة والهيكل', 'Base & frame'), esc(lang === 'en' ? p.base_en : p.base_ar)],
    [T('متطلبات المكان', 'Venue requirements'), esc(lang === 'en' ? p.venue_en : p.venue_ar)], [T('الاستخدام', 'Use'), esc(lang === 'en' ? p.use_en : p.use_ar)],
    [T('مدة الإيجار', 'Rental period'), `${p.rental_days} ${T('يوم', 'day(s)')}`],
    [T('المناسبات', 'Occasions'), occ.map(o => esc(label(OCCASIONS, o, lang))).join('، ')],
    [T('التوصيل والتركيب', 'Delivery & installation'), esc(lang === 'en' ? c.settings.delivery_note_en : c.settings.delivery_note_ar)],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name, description: lang === 'en' ? p.desc_en : p.desc_ar, image: imgs.map(i => SITE + i.src), offers: { '@type': 'Offer', priceCurrency: 'EGP', price: p.price_egp, availability: p.stock_qty > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } };
  const sticky = `<div class="stickybar stick-prod"><div class="sp-info"><b>${esc(name)}</b><span>${money(p.price_egp, lang)} / ${p.rental_days} ${T('يوم', 'day(s)')}</span></div><a class="btn" id="stickyBook" href="/booking?product=${esc(p.slug)}" data-add="${esc(p.slug)}">${T('احجزي هذه الوردة', 'Book this flower')}</a></div>`;
  const body = `<div class="wrap pdp"><nav class="crumbs" aria-label="breadcrumb"><a href="/">${T('الرئيسية', 'Home')}</a> / <a href="/collection">${T('المجموعة', 'Collection')}</a> / <span>${esc(name)}</span></nav>
<div class="pdp-grid"><div class="gallery" id="gallery"><button class="gmain" type="button" data-zoom="0" aria-label="${T('تكبير الصورة', 'Zoom image')}"><img id="gmainImg" src="${imgs[0].src}" alt="${esc(name)}" width="600" height="800"></button>
<ul class="thumbs">${imgs.map((im, i) => `<li><button type="button" data-thumb="${i}" data-src="${im.src}" aria-label="${T('صورة', 'Image')} ${i + 1}"${i === 0 ? ' aria-current="true"' : ''}><img src="${im.src}" alt="" loading="lazy" width="120" height="160"></button></li>`).join('')}</ul>
${imgs.some(i => !i.real) ? `<p class="fine">${T('الرسومات توضيحية مؤقتة حتى تُرفع صور حقيقية من لوحة الإدارة.', 'Illustrations are temporary until real photos are uploaded from the admin panel.')}</p>` : ''}</div>
<div class="pinfo"><p class="kick">${esc(label(TYPES, p.flower_type, lang))}${p.is_sample ? ` · ${T('تصميم تجريبي', 'Sample design')}` : ''}</p><h1>${esc(name)}</h1><p class="lead">${esc(lang === 'en' ? p.desc_en : p.desc_ar)}</p>
<div class="pprice"><span>${money(p.price_egp, lang)}</span><small>${T('سعر الإيجار', 'Rental price')} · ${p.rental_days} ${T('يوم', 'day(s)')}</small></div>
<p class="fine">${T('التوصيل والتركيب والتأمين المسترد لا تدخل في هذا السعر.', 'Delivery, installation and refundable insurance are not included in this price.')}</p>
<div class="f"><span>${T('الألوان المتاحة', 'Available colours')}</span><div class="swatches">${cols.map(n => `<span class="sw"><i style="background:${HEX[n] || '#ccc'}"></i>${esc(colorName(n, lang))}</span>`).join('')}</div></div>
<form class="availchk" id="availForm" data-slug="${esc(p.slug)}"><label class="f"><span>${T('تاريخ المناسبة', 'Event date')}</span><input type="date" id="availDate" min="${require('./util').cairoToday()}"></label><button class="btn btn-sm btn-ghost" type="submit">${T('تحققي من التوفر', 'Check availability')}</button></form>
<p class="availres" id="availRes" role="status" aria-live="polite">${p.stock_qty > 0 ? T('اختاري التاريخ للتحقق من التوفر.', 'Pick a date to check availability.') : T('هذا التصميم غير متاح حالياً.', 'This design is currently unavailable.')}</p>
<a class="btn btn-lg" href="/booking?product=${esc(p.slug)}" data-add="${esc(p.slug)}">${T('احجزي هذه الوردة', 'Book this flower')}</a>
<p class="fine">${T('الطلب لا يصبح حجزاً مؤكداً إلا بعد مراجعة الفريق.', 'The request is a confirmed booking only after our team reviews it.')}</p></div></div>
<section class="specs"><h2>${T('التفاصيل', 'Details')}</h2><dl>${spec.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
<section class="pairs"><h2>${T('يمكن تنسيقها مع', 'Pairs well with')}</h2><div class="grid3">${related.map(r => productCard(c, r)).join('')}</div></section></div>
<dialog id="lightbox" aria-label="${T('عرض الصورة', 'Image viewer')}"><button type="button" id="lbClose" aria-label="${T('إغلاق', 'Close')}">×</button><button type="button" id="lbPrev" aria-label="prev">‹</button><img id="lbImg" alt=""><button type="button" id="lbNext" aria-label="next">›</button></dialog>`;
  return layout(c, { title: name, desc: lang === 'en' ? p.desc_en : p.desc_ar, body, stickyBar: sticky, extraHead: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`, scripts: ['/js/product.js'] });
}

function pricing(c) {
  const { T, lang } = c;
  const pk = db.prepare('SELECT * FROM packages ORDER BY sort').all();
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">PRICING &amp; PACKAGES</p><h1>${T('الباقات والأسعار', 'Packages & pricing')}</h1><p class="lead">${T('أسعار إطلاق تجريبية قابلة للتغيير. ما يشمله كل سعر وما لا يشمله مكتوب أمامك.', 'Launch prices, subject to change. What each price includes and excludes is written out below.')}</p></div></div>
<div class="wrap"><div class="pkgs">${pk.map(p => `<article class="pkg ${p.highlight ? 'pkg-hi' : ''}"><p class="kick">${p.roses} ${T(p.roses === 1 ? 'وردة' : 'ورود', p.roses === 1 ? 'flower' : 'flowers')}</p><h2>${esc(lang === 'en' ? p.name_en : p.name_ar)}</h2><p class="pk-price">${Number(p.price_egp).toLocaleString('en-US')} <small>EGP</small></p>
<h3>${T('يشمل', 'Includes')}</h3><ul class="ul-in">${jparse(lang === 'en' ? p.includes_en : p.includes_ar).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
<h3>${T('لا يشمل', 'Does not include')}</h3><ul class="ul-ex">${jparse(lang === 'en' ? p.excludes_en : p.excludes_ar).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
<a class="btn ${p.highlight ? '' : 'btn-ghost'}" href="/design?pkg=${esc(p.code)}">${T('اختاري هذه الباقة', 'Choose this package')}</a></article>`).join('')}</div>
<aside class="note"><h3>${T('التوصيل والتركيب والتأمين', 'Delivery, installation and insurance')}</h3><p>${esc(lang === 'en' ? c.settings.delivery_note_en : c.settings.delivery_note_ar)}</p><p>${T('تظهر هذه البنود في عرض السعر بعد مراجعة موقعك وموعدك.', 'These items appear in your quotation after we review your location and date.')}</p></aside>
<p class="more"><a href="/trust">${T('شروط الإيجار والتأمين والإلغاء', 'Rental, insurance and cancellation terms')} <span aria-hidden="true">${lang === 'en' ? '→' : '←'}</span></a></p></div>`;
  return layout(c, { title: T('الباقات والأسعار', 'Pricing'), body });
}

function howItWorks(c) {
  const { T } = c;
  const st = [
    [T('اكتشفي التصاميم', 'Discover the designs'), T('تصفحي المجموعة وقارني بين تصميمين.', 'Browse the collection and compare two designs.')],
    [T('اختاري الورود', 'Choose your flowers'), T('أضيفي ما يعجبك إلى سلة الحجز أو صممي طلباً خاصاً.', 'Add favourites to your basket or build a bespoke request.')],
    [T('حددي موعد المناسبة', 'Set the event date'), T('نتحقق من التوفر من سجل الحجوزات المؤكدة.', 'We check availability against confirmed bookings.')],
    [T('أرسلي طلب الحجز', 'Send your request'), T('تحصلين على رقم مرجعي. الطلب لا يعد حجزاً مؤكداً بعد.', 'You get a reference number. The request is not yet a confirmed booking.')],
    [T('نستكمل معك التفاصيل والتسعير', 'We complete details and pricing'), T('نراجع المكان والتوصيل والتركيب ونرسل عرض سعر.', 'We review the venue, delivery and installation and send a quotation.')],
    [T('تأكيد الحجز والعربون', 'Confirmation and deposit'), T('بعد قبولك العرض وتسجيل العربون يصبح الحجز مؤكداً.', 'Once you accept the quotation and the deposit is recorded, the booking is confirmed.')],
    [T('التجهيز والتوصيل', 'Preparation and delivery'), T('نجهز القطع ونوصلها في الموعد المتفق عليه.', 'We prepare the pieces and deliver at the agreed time.')],
    [T('الاستلام بعد انتهاء المناسبة', 'Collection after the event'), T('نستلم القطع بعد الفحص ونرد التأمين المسترد وفق الشروط.', 'We collect and inspect the pieces and return the refundable insurance per the terms.')],
  ];
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">HOW IT WORKS</p><h1>${T('كيف تتم عملية التأجير؟', 'How does renting work?')}</h1></div></div><div class="wrap"><ol class="journey">${st.map(([a, b], i) => `<li><span class="jn">${String(i + 1).padStart(2, '0')}</span><span class="jline" aria-hidden="true"></span><div><h3>${a}</h3><p>${b}</p></div></li>`).join('')}</ol>
<div class="cta-row"><a class="btn" href="/booking">${T('ابدئي طلب الحجز', 'Start a booking request')}</a><a class="btn btn-ghost" href="/track">${T('تتبعي طلبك', 'Track your order')}</a></div></div>`;
  return layout(c, { title: T('كيف يتم الحجز', 'How it works'), body });
}

function journal(c, q) {
  const { T, lang } = c;
  const cats = [['Weddings', 'حفلات الزفاف', 'Weddings'], ['Engagements', 'الخطوبة', 'Engagements'], ['Store Openings', 'افتتاح المحلات', 'Store Openings'], ['Floral Art', 'فن الزهور', 'Floral Art'], ['Behind The Scenes', 'خلف الكواليس', 'Behind The Scenes']];
  const cur = cats.some(x => x[0] === q.cat) ? q.cat : '';
  const rows = cur ? db.prepare('SELECT * FROM gallery WHERE category=? ORDER BY id DESC').all(cur) : db.prepare('SELECT * FROM gallery ORDER BY id DESC').all();
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">GALLERY / JOURNAL</p><h1>${T('المعرض والمجلة', 'Gallery & Journal')}</h1><p class="lead">${T('مساحة لصور أعمالنا الحقيقية ومشروعاتنا.', 'A space for the real photos of our work and projects.')}</p></div></div>
<div class="wrap"><nav class="tabs" aria-label="${T('التصنيفات', 'Categories')}"><a href="/journal"${!cur ? ' aria-current="true"' : ''}>${T('الكل', 'All')}</a>${cats.map(([k, ar, en]) => `<a href="/journal?cat=${encodeURIComponent(k)}"${cur === k ? ' aria-current="true"' : ''}>${T(ar, en)}</a>`).join('')}</nav>
${rows.length ? `<div class="gal gal-lg">${rows.map(g => `<figure><img src="${esc(g.file)}" alt="${esc(lang === 'en' ? g.title_en : g.title_ar)}" loading="lazy"><figcaption><span>${esc((cats.find(x => x[0] === g.category) || [])[lang === 'en' ? 2 : 1] || '')}</span> ${esc(lang === 'en' ? g.title_en : g.title_ar)}</figcaption></figure>`).join('')}</div>` :
    `<div class="empty"><p>${T('لم تُنشر أعمال بعد. سنضيف هنا الصور الحقيقية فقط بعد تنفيذ كل مناسبة.', 'No work published yet. Only real photos are added here, after each event.')}</p><a class="btn" href="/design">${T('صممي تجربتك', 'Design your experience')}</a></div>`}</div>`;
  return layout(c, { title: T('المعرض', 'Journal'), body });
}

function trust(c) {
  const { T, lang } = c;
  const areas = jparse(c.settings.service_areas).join('، ');
  const S = [
    ['materials', T('جودة الخامات', 'Materials & build'), T('كل قطعة مصنوعة يدوياً من ورق كريب إيطالي وفوم EVA فوق هيكل معدني. لكل تصميم قاعدة قابلة للفك لتسهيل النقل.', 'Every piece is handmade from Italian crepe paper and EVA foam on a metal frame. Each design has a detachable base for easier transport.')],
    ['care', T('طريقة العناية بالورود', 'Care'), T('القطع من الورق والفوم، لذلك نوصي بإبعادها عن اللهب والشموع ومصادر الحرارة، وعن الماء والرطوبة والمطر، وعن الشمس المباشرة لفترات طويلة. لا تحمّلي الوردة أو تسندي عليها.', 'The pieces are paper and foam, so please keep them away from flames, candles and heat sources, from water, damp and rain, and from long direct sun. Do not lean on or hang things from the flower.')],
    ['terms', T('شروط الإيجار', 'Rental terms'), T('تُحدد مدة الإيجار لكل تصميم في صفحته. يُؤكد الحجز بعد مراجعة الفريق وقبول عرض السعر وتسجيل العربون. أوقات التسليم والاستلام تُتفق عليها في عرض السعر.', 'The rental period is stated on each design page. A booking is confirmed after team review, acceptance of the quotation and recording of the deposit. Delivery and collection times are agreed in the quotation.')],
    ['insurance', T('التأمين المسترد', 'Refundable insurance'), T('يُحدد مبلغ التأمين في عرض السعر، ويُرد بعد استلام القطع وفحصها وفق شروط التلف والفقد.', 'The insurance amount is stated in the quotation and is returned after the pieces are collected and inspected, subject to the damage and loss terms.')],
    ['cancellation', T('سياسة الإلغاء', 'Cancellation policy'), T('شروط الإلغاء واسترداد العربون تُذكر في عرض السعر قبل دفع أي مبلغ، حتى تكون واضحة قبل التأكيد.', 'Cancellation and deposit terms are written in the quotation before any payment, so they are clear before you confirm.')],
    ['damage', T('التلف والفقد', 'Damage & loss'), T('تُفحص القطع عند التسليم وعند الاستلام. التلف أو الفقد الناتج عن الاستخدام يُخصم من التأمين وفق تقدير الفريق، ويُوضح لكِ.', 'Pieces are inspected at delivery and at collection. Damage or loss caused during use is deducted from the insurance as assessed by our team, and explained to you.')],
    ['delivery', T('التوصيل والاستلام', 'Delivery & collection'), esc(lang === 'en' ? c.settings.delivery_note_en : c.settings.delivery_note_ar)],
    ['areas', T('المناطق التي نخدمها', 'Areas we serve'), T(`نخدم ${areas}. للمناطق الأخرى اذكري عنوانك في الطلب وسنؤكد الإمكانية.`, `We serve ${areas}. For other areas, give your address in the request and we will confirm.`)],
  ];
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">TRUST &amp; POLICIES</p><h1>${T('الشروط والثقة', 'Policies & trust')}</h1></div></div><div class="wrap trust"><nav class="toc" aria-label="toc">${S.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}<a href="/faq">${T('الأسئلة الشائعة', 'FAQ')}</a></nav><div>${S.map(([id, t, x]) => `<section id="${id}"><h2>${t}</h2><p>${x}</p></section>`).join('')}</div></div>`;
  return layout(c, { title: T('الشروط والثقة', 'Policies'), body });
}

function faq(c) {
  const { T } = c;
  const F = [
    [T('هل الطلب يعني أن الحجز تأكد؟', 'Does sending a request confirm my booking?'), T('لا. الطلب ينتظر مراجعة الفريق، ويصبح الحجز مؤكداً بعد عرض السعر وتسجيل العربون.', 'No. The request waits for our team to review it. It becomes confirmed after the quotation and the deposit.')],
    [T('هل أدفع عبر الموقع؟', 'Do I pay on the website?'), T('لا. لا يوجد دفع إلكتروني ولا نحفظ بيانات بطاقات. تفاصيل العربون تصلك مع عرض السعر.', 'No. There is no online payment and we never store card details. Deposit details come with your quotation.')],
    [T('كيف أعرف أن التصميم متاح في موعدي؟', 'How do I know a design is free on my date?'), T('اختاري التاريخ في المجموعة أو في صفحة التصميم، فنقارنه بسجل الحجوزات المؤكدة.', 'Choose the date on the collection or design page and we compare it with confirmed bookings.')],
    [T('هل الأسعار تشمل التوصيل؟', 'Do prices include delivery?'), T('لا. التوصيل والتركيب والتأمين تُحسب بصورة منفصلة حسب الطلب.', 'No. Delivery, installation and insurance are priced separately per order.')],
    [T('هل أستطيع طلب لون أو مقاس غير موجود؟', 'Can I ask for a colour or size not listed?'), T('نعم من صفحة صمّمي وردتك. هذه الطلبات تحتاج تقييماً يدوياً ولا يظهر لها سعر نهائي مسبقاً.', 'Yes, from the design page. These requests need a manual assessment and have no final price up front.')],
    [T('هل يمكن استخدام الورود في الخارج؟', 'Can the flowers be used outdoors?'), T('الاستخدام الداخلي هو الأصل. الاستخدام الخارجي يُراجَع مع الفريق لكل تصميم قبل التأكيد.', 'Indoor use is the default. Outdoor use is reviewed with our team per design before confirmation.')],
    [T('كيف أتابع طلبي؟', 'How do I follow my order?'), T('من صفحة تتبع الطلب بالرقم المرجعي ورقم الجوال المستخدم في الطلب.', 'On the tracking page with your reference number and the mobile number used in the request.')],
    [T('ما بياناتي التي تُحفظ؟', 'What data do you keep?'), T('الاسم والجوال والتفاصيل اللازمة للحجز والصور المرجعية التي ترفعينها، وتظهر للإدارة فقط. لا نستخدم أدوات تتبع إعلانية.', 'Your name, mobile, booking details and any reference images you upload, visible to our team only. We use no advertising trackers.')],
  ];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: F.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">FAQ</p><h1>${T('الأسئلة الشائعة', 'Frequently asked questions')}</h1></div></div><div class="wrap faq">${F.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
  return layout(c, { title: T('الأسئلة الشائعة', 'FAQ'), body, extraHead: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` });
}

// ----- design wizard -----
function design(c, q) {
  const { T, lang } = c;
  const pk = Object.fromEntries(db.prepare('SELECT * FROM packages').all().map(p => [p.code, p]));
  const preRoses = q.pkg === 'touch' ? 'one' : (q.pkg === 'trio' || q.pkg === 'luxe') ? 'three' : '';
  const radio = (name, v, l, sub = '', checked = false) => `<label class="opt"><input type="radio" name="${name}" value="${v}"${checked ? ' checked' : ''}><span><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  const stepsT = [T('المناسبة', 'Occasion'), T('الورود', 'Flowers'), T('الألوان', 'Colours'), T('المقاس', 'Size'), T('الخدمات', 'Services'), T('الإلهام', 'Inspiration'), T('الملخص', 'Summary')];
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">DESIGN YOUR FLOWERS</p><h1>${T('صمّمي وردتك', 'Design your flowers')}</h1><p class="lead">${T('سبع خطوات لتكوين طلبك. ما يحتاج تقييماً يدوياً لن نعطيه سعراً نهائياً.', 'Seven steps to shape your request. Anything that needs a manual assessment never gets a final price.')}</p></div></div>
<div class="wrap wiz"><noscript><p class="alert">${T('يتطلب المصمم تفعيل JavaScript. يمكنك استخدام صفحة الحجز العادية.', 'The designer needs JavaScript. You can use the regular booking page instead.')} <a href="/booking">${T('صفحة الحجز', 'Booking page')}</a></p></noscript>
<ol class="wiz-prog" id="wizProg" aria-label="${T('تقدم الخطوات', 'Progress')}">${stepsT.map((s, i) => `<li data-p="${i + 1}"><b>${i + 1}</b><span>${s}</span></li>`).join('')}</ol>
<div id="draftNote" class="draft" hidden></div>
<form id="wizForm" novalidate enctype="multipart/form-data" autocomplete="on">
<input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<fieldset class="wstep" data-step="1"><legend>${T('الخطوة 1: اختاري المناسبة', 'Step 1: Choose the occasion')}</legend><div class="opts">${OCCASIONS.map(([k, ar, en]) => radio('occasion', k, T(ar, en))).join('')}</div></fieldset>
<fieldset class="wstep" data-step="2" hidden><legend>${T('الخطوة 2: اختاري الورود', 'Step 2: Choose the flowers')}</legend><div class="opts">
${radio('roses', 'one', T('وردة واحدة', 'One flower'), T(`لمسة دِثَار: ${pk.touch.price_egp} EGP`, `Dithar Touch: ${pk.touch.price_egp} EGP`), preRoses === 'one')}
${radio('roses', 'three', T('ثلاث وردات', 'Three flowers'), T(`من ${pk.trio.price_egp} EGP`, `from ${pk.trio.price_egp} EGP`), preRoses === 'three')}
${radio('roses', 'custom', T('مجموعة مخصصة', 'Custom group'), T('تحتاج تقييماً يدوياً', 'Needs manual assessment'))}</div>
<div class="sub" id="tierBox" hidden><p class="f-l">${T('فئة الثلاث وردات', 'Tier for three flowers')}</p><div class="opts">${radio('tier', 'trio', T('ثلاثية دِثَار', 'Dithar Trio'), `${pk.trio.price_egp} EGP`, q.pkg !== 'luxe')}${radio('tier', 'luxe', T('دِثَار الفاخرة', 'Dithar Luxe'), `${pk.luxe.price_egp} EGP`, q.pkg === 'luxe')}</div></div>
<div class="sub" id="customBox" hidden><label class="f"><span>${T('عدد الورود التقريبي', 'Approximate number of flowers')}</span><input type="number" name="custom_count" min="2" max="50" value="5" inputmode="numeric"></label></div></fieldset>
<fieldset class="wstep" data-step="3" hidden><legend>${T('الخطوة 3: اختاري الألوان', 'Step 3: Choose the colours')}</legend><div class="opts opts-col">${COLORS.map(([k, ar, en]) => `<label class="opt opt-c"><input type="checkbox" name="colors" value="${k}"><i style="background:${HEX[k]}"></i><span><b>${T(ar, en)}</b>${k === 'Custom Colors' ? `<small>${T('تحتاج تقييماً يدوياً', 'Needs manual assessment')}</small>` : ''}</span></label>`).join('')}</div>
<div class="sub" id="customColorBox" hidden><label class="f"><span>${T('صفي الألوان التي تريدينها', 'Describe the colours you want')}</span><input type="text" name="custom_colors" maxlength="120"></label></div></fieldset>
<fieldset class="wstep" data-step="4" hidden><legend>${T('الخطوة 4: حددي المقاس أو الارتفاع', 'Step 4: Set the size or height')}</legend>
<label class="f"><span>${T('الارتفاع المطلوب (سم)', 'Required height (cm)')}: <output id="hOut">160</output></span><input type="range" id="hRange" min="60" max="300" step="5" value="160"></label>
<label class="f"><span>${T('أو اكتبيه بالسنتيمتر', 'Or type it in centimetres')}</span><input type="number" name="height_cm" id="hNum" min="60" max="300" value="160" inputmode="numeric"></label>
<p class="fine">${T('مجموعتنا تصل إلى 200 سم. ما يزيد على ذلك يحتاج تقييماً يدوياً. اذكري المقاسات الأخرى في الملاحظات.', 'Our collection goes up to 200 cm. Anything taller needs a manual assessment. Mention other dimensions in the notes.')}</p></fieldset>
<fieldset class="wstep" data-step="5" hidden><legend>${T('الخطوة 5: اختاري الخدمات', 'Step 5: Choose the services')}</legend><div class="opts">${SERVICES.map(([k, ar, en]) => radio('service', k, T(ar, en), k === 'rental' ? '' : T('تحتاج تقييماً يدوياً', 'Needs manual assessment'))).join('')}</div></fieldset>
<fieldset class="wstep" data-step="6" hidden><legend>${T('الخطوة 6: ملاحظاتك وصورة مرجعية', 'Step 6: Notes and a reference image')}</legend>
<label class="f"><span>${T('ملاحظاتك', 'Your notes')}</span><textarea name="notes" rows="5" maxlength="2000"></textarea></label>
<label class="f"><span>${T('ارفعي صورة مرجعية (اختياري)', 'Upload a reference image (optional)')}</span><input type="file" name="ref" id="refFile" accept="image/jpeg,image/png,image/webp" multiple><small>${T('حتى 3 صور، 4 ميجا لكل صورة. تظهر للإدارة فقط.', 'Up to 3 images, 4 MB each. Visible to our team only.')}</small></label><div id="refPrev" class="refprev"></div></fieldset>
<fieldset class="wstep" data-step="7" hidden><legend>${T('الخطوة 7: ملخص الطلب والسعر التقديري', 'Step 7: Summary and indicative estimate')}</legend>
<div id="sumBox" class="sumbox" aria-live="polite"></div>
<h3 class="h3">${T('بياناتك وموعدك', 'Your details and date')}</h3>${contactFields(c, 'w_')}
<p class="fine">${T('بإرسال الطلب توافقين على استخدام بياناتك للرد على طلبك فقط. الطلب ليس حجزاً مؤكداً.', 'By sending, you agree we use your details only to reply to your request. It is not a confirmed booking.')}</p></fieldset>
<p class="err" id="wizErr" role="alert" hidden></p>
<div class="wiz-nav"><button class="btn btn-ghost" type="button" id="wBack" hidden>${T('السابق', 'Back')}</button><button class="btn" type="button" id="wNext">${T('التالي', 'Next')}</button><button class="btn" type="submit" id="wSend" hidden>${T('أرسلي طلب الحجز', 'Send booking request')}</button></div></form></div>`;
  return layout(c, { title: T('صمّمي وردتك', 'Design your flowers'), desc: T('صممي وردتك العملاقة خطوة بخطوة: المناسبة، الألوان، الارتفاع، والخدمات.', 'Design your giant flower step by step: occasion, colours, height and services.'), body, scripts: ['/js/wizard.js'], stickyBar: '' });
}

function contactFields(c, p = '') {
  const { T } = c;
  const { cairoToday, addDays } = require('./util');
  const min = addDays(cairoToday(), parseInt(c.settings.min_notice_days) || 0);
  const fld = (name, label, attrs, hint = '') => `<label class="f" data-f="${name}"><span>${label}</span><input id="${p}${name}" name="${name}" ${attrs}><small class="ferr" role="alert" hidden></small>${hint ? `<small>${hint}</small>` : ''}</label>`;
  return `<div class="cols2">${fld('customer_name', T('الاسم', 'Full name'), 'type="text" required maxlength="80" autocomplete="name"')}
${fld('phone', T('رقم الهاتف (واتساب)', 'Mobile (WhatsApp)'), 'type="tel" required inputmode="tel" autocomplete="tel" dir="ltr" placeholder="010 1234 5678"')}
${fld('email', T('البريد الإلكتروني (اختياري)', 'Email (optional)'), 'type="email" maxlength="120" autocomplete="email" dir="ltr"')}
${fld('event_date', T('تاريخ المناسبة', 'Event date'), `type="date" required min="${min}"`)}
${fld('start_time', T('وقت بداية المناسبة', 'Event start time'), 'type="time"')}
${fld('end_time', T('وقت انتهاء الإيجار', 'Rental end time'), 'type="time"')}
${fld('return_date', T('تاريخ الاستلام (إن اختلف)', 'Collection date (if different)'), `type="date" min="${min}"`)}
${fld('area', T('المنطقة', 'Area'), 'type="text" required maxlength="80" list="areaList" autocomplete="address-level2"')}
</div><datalist id="areaList">${jparse(c.settings.service_areas).map(a => `<option value="${esc(a)}">`).join('')}</datalist>
${fld('address', T('العنوان', 'Address'), 'type="text" required maxlength="300" autocomplete="street-address"')}
${fld('budget', T('الميزانية التقريبية (اختياري)', 'Approximate budget (optional)'), 'type="text" maxlength="60"')}`;
}

function booking(c, q) {
  const { T, lang } = c;
  const prods = db.prepare('SELECT * FROM products WHERE visible=1 AND stock_qty>0 ORDER BY sort').all();
  const pre = q.product || '';
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">BOOKING REQUEST</p><h1>${T('طلب حجز', 'Booking request')}</h1><p class="lead">${T('أرسلي الطلب ونراجع التوفر والتفاصيل. الطلب ليس حجزاً مؤكداً ولا يوجد دفع إلكتروني.', 'Send the request and we review availability and details. It is not a confirmed booking and there is no online payment.')}</p></div></div>
<div class="wrap"><noscript><p class="alert">${T('يتطلب إرسال الطلب تفعيل JavaScript. تواصلي معنا عبر واتساب.', 'Sending requires JavaScript. Contact us on WhatsApp.')}</p></noscript>
<div id="draftNote" class="draft" hidden></div>
<form id="bookForm" class="bform" novalidate enctype="multipart/form-data" data-pre="${esc(pre)}">
<input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<section class="bsec"><h2><span class="num">1</span>${T('المناسبة والتاريخ', 'Occasion and date')}</h2>
<label class="f" data-f="occasion"><span>${T('نوع المناسبة', 'Occasion')}</span><select name="occasion" id="b_occasion" required><option value="">${T('اختاري', 'Choose')}</option>${OCCASIONS.map(([k, ar, en]) => `<option value="${k}">${T(ar, en)}</option>`).join('')}</select><small class="ferr" role="alert" hidden></small></label>
${contactFields(c, 'b_')}</section>
<section class="bsec"><h2><span class="num">2</span>${T('التصاميم والكميات', 'Designs and quantities')}</h2>
<p class="fine" id="availHint">${T('بعد اختيار التاريخ نتحقق من توفر كل تصميم من سجل الحجوزات المؤكدة.', 'After you pick a date we check each design against confirmed bookings.')}</p>
<div class="items" id="items">${prods.map(p => `<div class="item" data-slug="${esc(p.slug)}" data-price="${p.price_egp}" data-name="${esc(lang === 'en' ? p.name_en : p.name_ar)}"><img src="${cover(p).src}" alt="" width="72" height="96" loading="lazy"><div class="it-t"><b>${esc(lang === 'en' ? p.name_en : p.name_ar)}</b><span>${money(p.price_egp, lang)} · ${p.height_cm} ${T('سم', 'cm')}</span><span class="av av-ask" data-av>${T('اختاري التاريخ للتحقق', 'Pick a date to check')}</span></div>
<div class="qty" role="group" aria-label="${T('الكمية', 'Quantity')}"><button type="button" data-q="-1" aria-label="-">−</button><input type="number" name="qty_${esc(p.slug)}" value="0" min="0" max="10" inputmode="numeric" aria-label="${T('الكمية', 'Quantity')}"><button type="button" data-q="1" aria-label="+">+</button></div></div>`).join('')}</div>
${prods.length ? '' : `<p class="empty">${T('لا توجد تصاميم متاحة حالياً. استخدمي صمّمي وردتك.', 'No designs are available right now. Use the design tool.')}</p>`}
<small class="ferr" id="itemsErr" role="alert" hidden></small>
<label class="f"><span>${T('الألوان المطلوبة', 'Colours')}</span><input type="text" name="colors" maxlength="200"></label></section>
<section class="bsec"><h2><span class="num">3</span>${T('الخدمات والملاحظات', 'Services and notes')}</h2><div class="opts">${SERVICES.map(([k, ar, en]) => `<label class="opt"><input type="checkbox" name="services" value="${en}"><span><b>${T(ar, en)}</b></span></label>`).join('')}</div>
<label class="f"><span>${T('ملاحظات', 'Notes')}</span><textarea name="notes" rows="4" maxlength="2000"></textarea></label>
<label class="f"><span>${T('صور مرجعية (اختياري)', 'Reference images (optional)')}</span><input type="file" name="ref" id="refFile" accept="image/jpeg,image/png,image/webp" multiple><small>${T('حتى 3 صور، 4 ميجا لكل صورة. تظهر للإدارة فقط.', 'Up to 3 images, 4 MB each. Visible to our team only.')}</small></label><div id="refPrev" class="refprev"></div></section>
<aside class="bsum" aria-label="${T('ملخص', 'Summary')}"><h3>${T('ملخص الطلب', 'Request summary')}</h3><ul id="sumList"><li class="muted">${T('لم تُضف تصاميم بعد', 'No designs added yet')}</li></ul><p class="sumtot" id="sumTot" hidden></p><p class="fine">${T('التوصيل والتركيب والتأمين غير مشمولة.', 'Delivery, installation and insurance are not included.')}</p></aside>
<p class="err" id="bErr" role="alert" hidden></p>
<div class="bsubmit"><p class="fine">${T('بإرسال الطلب توافقين على استخدام بياناتك للرد على طلبك فقط.', 'By sending, you agree we use your details only to reply to your request.')}</p><button class="btn btn-lg" type="submit" id="bSend">${T('أرسلي طلب الحجز', 'Send booking request')}</button></div></form></div>`;
  return layout(c, { title: T('طلب حجز', 'Booking request'), body, scripts: ['/js/booking.js'], stickyBar: '' });
}

function success(c, b, items) {
  const { T, lang, settings } = c;
  const text = summaryText(b, items, lang);
  const waNum = settings.whatsapp_number;
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">${T('تم استلام طلبك', 'Request received')}</p><h1>${T('شكراً لكِ', 'Thank you')}</h1></div></div><div class="wrap success">
<div class="refbox"><span>${T('رقمك المرجعي', 'Your reference')}</span><b id="refNo" dir="ltr">${esc(b.ref)}</b></div>
<p class="lead">${T('طلبك الآن بانتظار مراجعة الفريق وليس حجزاً مؤكداً. سنتواصل معك لاستكمال التفاصيل والتسعير. احتفظي بالرقم المرجعي لتتبع الحالة.', 'Your request is awaiting team review and is not a confirmed booking. We will contact you to complete details and pricing. Keep the reference number to track its status.')}</p>
<pre class="sumpre" id="sumPre">${esc(text)}</pre>
<div class="cta-row">${waNum ? `<a class="btn" href="${wa(waNum, text)}" rel="noopener">${T('أرسلي الملخص عبر واتساب', 'Send summary via WhatsApp')}</a>` : `<p class="fine">${T('رقم واتساب غير مُعد بعد. انسخي الملخص واحتفظي به.', 'WhatsApp number is not set up yet. Copy the summary and keep it.')}</p>`}
<button class="btn btn-ghost" type="button" id="copySum">${T('نسخ الملخص', 'Copy summary')}</button><button class="btn btn-ghost" type="button" data-print="1">${T('طباعة', 'Print')}</button><a class="btn btn-ghost" href="/track">${T('تتبعي الطلب', 'Track the order')}</a></div></div>`;
  return layout(c, { title: T('تم استلام الطلب', 'Request received'), body, noindex: true });
}

function track(c, result, form = {}) {
  const { T, lang } = c;
  let res = '';
  if (result === 'notfound') res = `<p class="err" role="alert">${T('لم نجد طلباً بهذه البيانات. تأكدي من الرقم المرجعي ورقم الجوال.', 'We could not find a request with these details. Check the reference and mobile number.')}</p>`;
  else if (result === 'limit') res = `<p class="err" role="alert">${T('محاولات كثيرة. انتظري قليلاً.', 'Too many attempts. Please wait a while.')}</p>`;
  else if (result) {
    const b = result.b; const log = result.log; const items = result.items;
    const flow = ['New Inquiry', 'Under Review', 'Quotation Sent', 'Awaiting Deposit', 'Confirmed', 'In Preparation', 'Out for Delivery', 'Completed'];
    const idx = flow.indexOf(b.status);
    res = `<section class="tr-res"><h2 dir="ltr">${esc(b.ref)}</h2><p class="stbadge st-${b.status.replace(/\s/g, '')}">${esc(lang === 'en' ? b.status : STATUS_AR[b.status])}</p>
${b.status === 'Cancelled' ? '' : `<ol class="tl" aria-label="${T('مراحل الطلب', 'Order stages')}">${flow.map((s, i) => `<li class="${i < idx ? 'done' : i === idx ? 'cur' : ''}"${i === idx ? ' aria-current="step"' : ''}>${esc(lang === 'en' ? s : STATUS_AR[s])}</li>`).join('')}</ol>`}
<dl class="kv"><div><dt>${T('المناسبة', 'Occasion')}</dt><dd>${esc(label(OCCASIONS, b.occasion, lang))}</dd></div><div><dt>${T('التاريخ', 'Date')}</dt><dd dir="ltr">${esc(b.event_date)}${b.return_date !== b.event_date ? ' → ' + esc(b.return_date) : ''}</dd></div>
${items.length ? `<div><dt>${T('المنتجات', 'Items')}</dt><dd>${items.map(i => `${esc(lang === 'en' ? i.name_en : i.name_ar)} × ${i.qty}`).join('<br>')}</dd></div>` : ''}
${b.quote_amount != null ? `<div><dt>${T('عرض السعر', 'Quotation')}</dt><dd><b>${money(b.quote_amount, lang)}</b>${b.quote_note ? `<br>${esc(b.quote_note)}` : ''}</dd></div>` : ''}
${b.deposit_amount ? `<div><dt>${T('العربون المطلوب', 'Deposit')}</dt><dd>${money(b.deposit_amount, lang)} · ${b.deposit_paid ? T('تم تسجيله', 'recorded') : T('لم يُسجل بعد', 'not yet recorded')}</dd></div>` : ''}
${b.insurance_amount ? `<div><dt>${T('التأمين المسترد', 'Refundable insurance')}</dt><dd>${money(b.insurance_amount, lang)} · ${b.insurance_paid ? T('تم تسجيله', 'recorded') : T('لم يُسجل بعد', 'not yet recorded')}</dd></div>` : ''}
${(b.transport_cost || b.install_cost) ? `<div><dt>${T('التوصيل والتركيب', 'Delivery & installation')}</dt><dd>${b.transport_cost ? `${T('توصيل', 'Delivery')}: ${money(b.transport_cost, lang)}<br>` : ''}${b.install_cost ? `${T('تركيب', 'Installation')}: ${money(b.install_cost, lang)}` : ''}</dd></div>` : ''}</dl>
<h3>${T('سجل الحالة', 'Status history')}</h3><ul class="log">${log.map(l => `<li><span dir="ltr">${esc(l.at.slice(0, 16))}</span> ${esc(lang === 'en' ? l.status : STATUS_AR[l.status])}</li>`).join('')}</ul></section>`;
  }
  const body = `<div class="pagehead"><div class="wrap"><p class="kick">TRACK</p><h1>${T('تتبعي طلبك', 'Track your order')}</h1></div></div><div class="wrap narrow"><form method="post" action="/track" class="trform"><label class="f"><span>${T('الرقم المرجعي', 'Reference number')}</span><input name="ref" required dir="ltr" value="${esc(form.ref || '')}" placeholder="AD-261130-ABCD" autocomplete="off"></label>
<label class="f"><span>${T('رقم الجوال المستخدم في الطلب', 'Mobile number used in the request')}</span><input name="phone" required type="tel" dir="ltr" value="${esc(form.phone || '')}" autocomplete="tel"></label><button class="btn" type="submit">${T('عرض الحالة', 'Show status')}</button></form>${res}</div>`;
  return layout(c, { title: T('تتبع الطلب', 'Track order'), body, noindex: true });
}

function notFound(c) {
  const { T } = c;
  return layout(c, { title: '404', noindex: true, body: `<div class="pagehead"><div class="wrap"><p class="kick">404</p><h1>${T('الصفحة غير موجودة', 'Page not found')}</h1><p class="lead">${T('ربما انتقلت الصفحة أو أُزيل التصميم.', 'The page may have moved or the design was removed.')}</p><div class="cta-row"><a class="btn" href="/">${T('الرئيسية', 'Home')}</a><a class="btn btn-ghost" href="/collection">${T('المجموعة', 'Collection')}</a></div></div></div>` });
}

// ===== LUXE redesign pages (injected into views.js scope by build.js) =====
// PHOTO NOTE: every photo below is addressed by name. To swap in the studio's own album,
// replace the file of the same name in assets/own/ (or edit the PH map). Stock = assets/stock/.
const CREDITS = [
 {
  "file": "s00.jpg",
  "title": "Bridal bouquet (Unsplash).jpg",
  "license": "CC0",
  "author": "Tamara Menzi itstamaramenzi",
  "page": "https://commons.wikimedia.org/wiki/File:Bridal_bouquet_(Unsplash).jpg"
 },
 {
  "file": "s01.jpg",
  "title": "Bride holding a large bouquet (Unsplash).jpg",
  "license": "CC0",
  "author": "Sweet Ice Cream Photography sweeticecreamphotograp",
  "page": "https://commons.wikimedia.org/wiki/File:Bride_holding_a_large_bouquet_(Unsplash).jpg"
 },
 {
  "file": "s02.jpg",
  "title": "Pastel rose bouquet (Unsplash).jpg",
  "license": "CC0",
  "author": "Jez Timms jeztimms",
  "page": "https://commons.wikimedia.org/wiki/File:Pastel_rose_bouquet_(Unsplash).jpg"
 },
 {
  "file": "s03.jpg",
  "title": "Pink Bouquet (Unsplash).jpg",
  "license": "CC0",
  "author": "O.C. Gonzalez ocvisual",
  "page": "https://commons.wikimedia.org/wiki/File:Pink_Bouquet_(Unsplash).jpg"
 },
 {
  "file": "s04.jpg",
  "title": "Romantic Bouquet (Unsplash).jpg",
  "license": "CC0",
  "author": "R Kong edwise",
  "page": "https://commons.wikimedia.org/wiki/File:Romantic_Bouquet_(Unsplash).jpg"
 },
 {
  "file": "s06.jpg",
  "title": "Peony vase (Unsplash).jpg",
  "license": "CC0",
  "author": "Alexandra Seinet alexseinet",
  "page": "https://commons.wikimedia.org/wiki/File:Peony_vase_(Unsplash).jpg"
 },
 {
  "file": "s08.jpg",
  "title": "White orchids (Unsplash).jpg",
  "license": "CC0",
  "author": "Joanna Kosinska joannakosinska",
  "page": "https://commons.wikimedia.org/wiki/File:White_orchids_(Unsplash).jpg"
 },
 {
  "file": "s11.jpg",
  "title": "Pink carnation bouquets (Unsplash).jpg",
  "license": "CC0",
  "author": "Lizzie amianyuhua",
  "page": "https://commons.wikimedia.org/wiki/File:Pink_carnation_bouquets_(Unsplash).jpg"
 },
 {
  "file": "s13.jpg",
  "title": "Red rose (Unsplash).jpg",
  "license": "CC0",
  "author": "Tj Holowaychuk tjholowaychuk",
  "page": "https://commons.wikimedia.org/wiki/File:Red_rose_(Unsplash).jpg"
 },
 {
  "file": "s14.jpg",
  "title": "Elegant dinner table (Unsplash).jpg",
  "license": "CC0",
  "author": "Annie Spratt anniespratt",
  "page": "https://commons.wikimedia.org/wiki/File:Elegant_dinner_table_(Unsplash).jpg"
 },
 {
  "file": "s15.jpg",
  "title": "Flowers in a church aisle (Unsplash).jpg",
  "license": "CC0",
  "author": "Annie Spratt anniespratt",
  "page": "https://commons.wikimedia.org/wiki/File:Flowers_in_a_church_aisle_(Unsplash).jpg"
 },
 {
  "file": "s16.jpg",
  "title": "Aisle for a Wedding (Unsplash).jpg",
  "license": "CC0",
  "author": "Shardayyy Photography shardayyy",
  "page": "https://commons.wikimedia.org/wiki/File:Aisle_for_a_Wedding_(Unsplash).jpg"
 },
 {
  "file": "s17.jpg",
  "title": "Pink hydrangea clusters (Unsplash).jpg",
  "license": "CC0",
  "author": "Veri Ivanova veri_ivanova",
  "page": "https://commons.wikimedia.org/wiki/File:Pink_hydrangea_clusters_(Unsplash).jpg"
 },
 {
  "file": "s20.jpg",
  "title": "Bride with a regal bouquet (Unsplash).jpg",
  "license": "CC0",
  "author": "Beatriz Pérez Moya beatriz_perez",
  "page": "https://commons.wikimedia.org/wiki/File:Bride_with_a_regal_bouquet_(Unsplash).jpg"
 },
 {
  "file": "s21.jpg",
  "title": "Touching the bouquet (Unsplash).jpg",
  "license": "CC0",
  "author": "Drew Coffman drewcoffman",
  "page": "https://commons.wikimedia.org/wiki/File:Touching_the_bouquet_(Unsplash).jpg"
 },
 {
  "file": "s22.jpg",
  "title": "The Bouquet (Unsplash).jpg",
  "license": "CC0",
  "author": "Sweet Ice Cream Photography sweeticecreamphotograp",
  "page": "https://commons.wikimedia.org/wiki/File:The_Bouquet_(Unsplash).jpg"
 }
];
const THEMES = [
 {
  "id": "sage",
  "ar": "حديقة المريمية",
  "en": "Sage Garden",
  "season": "spring",
  "paper": "#F7F4EC",
  "ink": "#2B3A30",
  "accent": "#5E7A60",
  "accent2": "#C9A89B",
  "band": "#A9B58F",
  "dark": "#2E4034"
 },
 {
  "id": "blush",
  "ar": "فاوانيا وردية",
  "en": "Blush Peony",
  "season": "spring",
  "paper": "#FBF3F0",
  "ink": "#4A2B33",
  "accent": "#B9657A",
  "accent2": "#E8B9B0",
  "band": "#E9C6C3",
  "dark": "#5A2D3B"
 },
 {
  "id": "hydrangea",
  "ar": "هيدرانجيا بنفسجية",
  "en": "Lilac Hydrangea",
  "season": "spring",
  "paper": "#F6F3F8",
  "ink": "#35304A",
  "accent": "#7B63A8",
  "accent2": "#BFA9D6",
  "band": "#CFC3E3",
  "dark": "#3D3359"
 },
 {
  "id": "lily",
  "ar": "زنبق الشروق",
  "en": "Lily Sunrise",
  "season": "summer",
  "paper": "#FFF6EC",
  "ink": "#4A3027",
  "accent": "#D9774F",
  "accent2": "#F2B98F",
  "band": "#F4C9A8",
  "dark": "#5B3326"
 },
 {
  "id": "dahlia",
  "ar": "داليا ذهبية",
  "en": "Golden Dahlia",
  "season": "summer",
  "paper": "#FFFAEB",
  "ink": "#3E3414",
  "accent": "#B8860B",
  "accent2": "#E7C04F",
  "band": "#EBD37A",
  "dark": "#4A3C10"
 },
 {
  "id": "poppy",
  "ar": "خشخاش الشمس",
  "en": "Sun Poppy",
  "season": "summer",
  "paper": "#FFF7EE",
  "ink": "#3D2A1E",
  "accent": "#D9531E",
  "accent2": "#F0A04B",
  "band": "#F3B77A",
  "dark": "#4A2412"
 },
 {
  "id": "crimson",
  "ar": "قرمزي الخريف",
  "en": "Autumn Crimson",
  "season": "autumn",
  "paper": "#FAF1EC",
  "ink": "#3B1F1C",
  "accent": "#A52A2A",
  "accent2": "#D98B6A",
  "band": "#D9A48F",
  "dark": "#4A1C1C"
 },
 {
  "id": "rust",
  "ar": "فاوانيا الصدأ",
  "en": "Rust Peony",
  "season": "autumn",
  "paper": "#FBF2E8",
  "ink": "#43291A",
  "accent": "#B5601F",
  "accent2": "#E0A15F",
  "band": "#E3B98A",
  "dark": "#4D2D14"
 },
 {
  "id": "plum",
  "ar": "غسق الخوخ الأرجواني",
  "en": "Plum Dusk",
  "season": "autumn",
  "paper": "#F7F0F5",
  "ink": "#3A2236",
  "accent": "#7F3F7A",
  "accent2": "#C28BBC",
  "band": "#D3B0CE",
  "dark": "#4A2548"
 },
 {
  "id": "wine",
  "ar": "كاميليا الشتاء",
  "en": "Winter Camellia",
  "season": "winter",
  "paper": "#F7EFEF",
  "ink": "#2F1A1D",
  "accent": "#7A1F34",
  "accent2": "#C98A96",
  "band": "#D7AAB2",
  "dark": "#3F1420"
 },
 {
  "id": "orchid",
  "ar": "أوركيد ثلجي",
  "en": "Snow Orchid",
  "season": "winter",
  "paper": "#FAFAF8",
  "ink": "#26282B",
  "accent": "#6D6A75",
  "accent2": "#C7B8A3",
  "band": "#DAD6CF",
  "dark": "#2C2E33"
 },
 {
  "id": "rose",
  "ar": "ندى الورد",
  "en": "Rose Dew",
  "season": "winter",
  "paper": "#FBF1F1",
  "ink": "#3A1218",
  "accent": "#B3133D",
  "accent2": "#E58BA0",
  "band": "#E8B5BF",
  "dark": "#4A0F1E"
 }
];
const phSrc = (n) => (/^s\d\d$/.test(n) ? `/assets/stock/${n}.jpg` : `/assets/own/${n}.jpg`);
const ph = (n, alt, cls = '') => `<figure class="ph ${/^s\d\d$/.test(n) ? 'ph-stock' : 'ph-ref'} ${cls}"><img src="${phSrc(n)}" alt="${esc(alt)}" loading="lazy"><i class="ph-b">${/^s\d\d$/.test(n) ? '\u0645\u0639\u0627\u064a\u0646\u0629' : '\u0635\u0648\u0631\u0629 \u0645\u0631\u062c\u0639\u064a\u0629'}</i></figure>`;
const glyph = (hex, n = 8) => { let p = ''; for (let i = 0; i < n; i++) p += `<ellipse cx="50" cy="28" rx="11" ry="24" transform="rotate(${i * 360 / n} 50 50)" fill="${hex}" fill-opacity=".78"/>`; return `<svg viewBox="0 0 100 100" class="gly" aria-hidden="true">${p}<circle cx="50" cy="50" r="9" fill="#F6F0E4" fill-opacity=".9"/></svg>`; };
const arrow = (lang) => (lang === 'en' ? '\u2192' : '\u2190');
const lux = (cls, inner) => `<section class="sec ${cls}"><div class="wrap">${inner}</div></section>`;
const head = (kick, title, sub = '') => `<header class="lh"><p class="kick">${kick}</p><h2>${title}</h2><span class="orn" aria-hidden="true">\u2740</span>${sub ? `<p class="lsub">${sub}</p>` : ''}</header>`;
const phead = (kick, title, sub = '') => `<div class="pagehead lux-ph"><div class="wrap"><p class="kick">${kick}</p><h1>${title}</h1><span class="orn" aria-hidden="true">\u2740</span>${sub ? `<p class="lead">${sub}</p>` : ''}</div></div>`;

const FLOWERS = [
  ['rose', '\u0627\u0644\u0648\u0631\u062f \u0627\u0644\u062c\u0648\u0631\u064a', 'Rose', ['#C94F6D', '#E7B7BC', '#F3E9DA', '#8E2B45'], '\u0623\u062d\u0645\u0631\u060c \u0648\u0631\u062f\u064a \u063a\u0628\u0627\u0631\u064a\u060c \u0639\u0627\u062c\u064a\u060c \u0639\u0646\u0627\u0628\u064a', 'Red, dusty pink, ivory, burgundy', '\u0623\u0643\u062b\u0631 \u0627\u0644\u0632\u0647\u0648\u0631 \u0631\u0645\u0632\u064a\u0629 \u0644\u0644\u062d\u0628 \u0648\u0627\u0644\u0641\u062e\u0627\u0645\u0629. \u062a\u0646\u0627\u0633\u0628 \u0627\u0644\u0632\u0641\u0627\u0641 \u0648\u0627\u0644\u062e\u0637\u0648\u0628\u0629 \u0648\u0643\u0644 \u0645\u0646\u0627\u0633\u0628\u0629 \u062a\u0631\u064a\u062f\u064a\u0646\u0647\u0627 \u0631\u0627\u0642\u064a\u0629 \u062f\u0648\u0646 \u0645\u0628\u0627\u0644\u063a\u0629.', 'The classic symbol of love and elegance. Right for weddings, engagements and any occasion you want to feel refined.', null],
  ['peony', '\u0627\u0644\u0641\u0627\u0648\u0627\u0646\u064a\u0627', 'Peony', ['#E8A9B6', '#B02A5B', '#F6EDE2', '#E89A6B'], '\u0648\u0631\u062f\u064a\u060c \u0641\u0648\u0634\u064a\u060c \u0639\u0627\u062c\u064a\u060c \u0643\u0648\u0631\u0627\u0644', 'Pink, magenta, ivory, coral', '\u0628\u062a\u0644\u0627\u062a\u0647\u0627 \u0627\u0644\u0645\u0645\u062a\u0644\u0626\u0629 \u062a\u0645\u0644\u0623 \u0627\u0644\u0645\u0643\u0627\u0646 \u0628\u0646\u0639\u0648\u0645\u0629. \u0627\u062e\u062a\u064a\u0647\u0627 \u0644\u0644\u0642\u0637\u0629 \u0627\u0644\u0645\u0631\u0643\u0632\u064a\u0629 \u0627\u0644\u062d\u0627\u0644\u0645\u0629.', 'Full, soft petals that fill a space with tenderness. Choose it for a dreamy focal piece.', 'peony-trio'],
  ['poppy', '\u0627\u0644\u062e\u0634\u062e\u0627\u0634', 'Poppy', ['#D9382B', '#F08A24', '#F2C230', '#F4F1EA'], '\u0623\u062d\u0645\u0631\u060c \u0628\u0631\u062a\u0642\u0627\u0644\u064a\u060c \u0623\u0635\u0641\u0631\u060c \u0623\u0628\u064a\u0636', 'Red, orange, yellow, white', '\u0628\u062a\u0644\u0627\u062a \u0648\u0631\u0642\u064a\u0629 \u0631\u0642\u064a\u0642\u0629 \u0648\u0644\u0648\u0646 \u062c\u0631\u064a\u0626. \u0623\u0641\u0636\u0644 \u062e\u064a\u0627\u0631 \u0644\u0644\u0635\u0648\u0631 \u0648\u0644\u0644\u062d\u0636\u0648\u0631 \u0627\u0644\u0645\u0644\u0641\u062a \u0641\u064a \u0627\u0644\u0645\u062d\u0644\u0627\u062a \u0648\u0627\u0644\u0645\u0646\u0627\u0633\u0628\u0627\u062a \u0627\u0644\u0645\u0631\u062d\u0629.', 'Thin, papery petals in bold colour. The best choice for photos and for eye-catching shops and joyful events.', 'poppy-pair'],
  ['ranunculus', '\u0627\u0644\u0631\u0627\u0646\u0648\u0646\u0643\u0644\u0633', 'Ranunculus', ['#F3A27E', '#F6D7B8', '#F0BFC6', '#F2D14B'], '\u062e\u0648\u062e\u064a\u060c \u0628\u0646\u062f\u0642\u064a\u060c \u0648\u0631\u062f\u064a \u0641\u0627\u062a\u062d\u060c \u0623\u0635\u0641\u0631 \u0632\u0628\u062f\u064a', 'Peach, cream, light pink, butter yellow', '\u0637\u0628\u0642\u0627\u062a \u0643\u062b\u064a\u0631\u0629 \u0645\u0646 \u0627\u0644\u0628\u062a\u0644\u0627\u062a \u0627\u0644\u0631\u0642\u064a\u0642\u0629 \u0628\u0634\u0643\u0644 \u062d\u0644\u064a\u0629 \u0645\u0646\u062a\u0638\u0645\u0629. \u0645\u0645\u062a\u0627\u0632\u0629 \u0644\u0644\u0623\u0644\u0648\u0627\u0646 \u0627\u0644\u0646\u0627\u0639\u0645\u0629 \u0648\u0644\u0644\u062c\u0644\u0633\u0627\u062a \u0627\u0644\u0647\u0627\u062f\u0626\u0629.', 'Many fine layers in a neat rosette. Lovely for soft palettes and calm gatherings.', null],
  ['dahlia', '\u0627\u0644\u062f\u0627\u0644\u064a\u0627', 'Dahlia', ['#F2A900', '#D7263D', '#C9A0DC', '#F7E7CE'], '\u0630\u0647\u0628\u064a\u060c \u0642\u0631\u0645\u0632\u064a\u060c \u0628\u0646\u0641\u0633\u062c\u064a \u0641\u0627\u062a\u062d\u060c \u0643\u0631\u064a\u0645\u064a', 'Gold, crimson, lilac, cream', '\u0647\u0646\u062f\u0633\u0629 \u0628\u062a\u0644\u0627\u062a \u0645\u062f\u0647\u0634\u0629 \u062a\u0634\u0628\u0647 \u0627\u0644\u0641\u0646 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064a. \u062a\u0646\u0627\u0633\u0628 \u0645\u0646 \u062a\u062d\u0628 \u0627\u0644\u062a\u0641\u0627\u0635\u064a\u0644 \u0627\u0644\u0645\u0646\u0638\u0645\u0629.', 'Petal geometry that reads like architecture. For those who love ordered detail.', 'dahlia-yellow'],
  ['lily', '\u0627\u0644\u0632\u0646\u0628\u0642', 'Lily', ['#F4A6A0', '#E4572E', '#FFF6EA', '#C0392B'], '\u0648\u0631\u062f\u064a\u060c \u0628\u0631\u062a\u0642\u0627\u0644\u064a \u0645\u062d\u0645\u0631\u060c \u0623\u0628\u064a\u0636\u060c \u0623\u062d\u0645\u0631', 'Pink, burnt orange, white, red', '\u0637\u0648\u0644 \u0648\u0631\u0634\u0627\u0642\u0629 \u062a\u0646\u0627\u0633\u0628 \u0627\u0644\u0645\u062f\u0627\u062e\u0644 \u0648\u0627\u0644\u0645\u0646\u0635\u0627\u062a. \u062a\u0636\u064a\u0641 \u0627\u0631\u062a\u0641\u0627\u0639\u0627\u064b \u062f\u0648\u0646 \u0623\u0646 \u062a\u0634\u063a\u0644 \u0639\u0631\u0636\u0627\u064b.', 'Height and grace for entrances and stages. Adds altitude without taking floor space.', 'lily-peach'],
  ['hibiscus', '\u0627\u0644\u0643\u0631\u0643\u062f\u064a\u0647', 'Hibiscus', ['#D62839', '#F6EDE2', '#F28DA6', '#F08A24'], '\u0623\u062d\u0645\u0631\u060c \u0623\u0628\u064a\u0636\u060c \u0648\u0631\u062f\u064a\u060c \u0628\u0631\u062a\u0642\u0627\u0644\u064a', 'Red, white, pink, orange', '\u0627\u0633\u062a\u0648\u0627\u0626\u064a\u0629 \u0648\u0645\u0634\u0631\u0642\u0629. \u062a\u062e\u062a\u0627\u0631\u064a\u0647\u0627 \u0644\u0644\u0635\u064a\u0641 \u0648\u0644\u0644\u062c\u0644\u0633\u0627\u062a \u0627\u0644\u0645\u0641\u062a\u0648\u062d\u0629 \u0648\u0644\u0644\u0645\u062f\u0627\u062e\u0644 \u0627\u0644\u062d\u064a\u0648\u064a\u0629.', 'Tropical and bright. Pick it for summer, open-air gatherings and lively entrances.', 'hibiscus-red'],
  ['hollyhock', '\u0627\u0644\u062e\u0637\u0645\u064a\u0629', 'Hollyhock', ['#D63384', '#F4B6C9', '#FFF1F3', '#8E3B7A'], '\u0641\u0648\u0634\u064a\u060c \u0648\u0631\u062f\u064a\u060c \u0623\u0628\u064a\u0636\u060c \u062e\u0645\u0631\u064a', 'Magenta, pink, white, plum', '\u0633\u0627\u0642 \u0637\u0648\u064a\u0644 \u0645\u0644\u064a\u0621 \u0628\u0627\u0644\u0623\u0632\u0647\u0627\u0631 \u064a\u0631\u0633\u0645 \u062e\u0637\u0627\u064b \u0639\u0645\u0648\u062f\u064a\u0627\u064b \u0623\u0646\u064a\u0642\u0627\u064b \u0639\u0644\u0649 \u0627\u0644\u062c\u062f\u0627\u0631 \u0623\u0648 \u0628\u062c\u0627\u0646\u0628 \u0627\u0644\u0642\u0648\u0633.', 'A tall stem of blooms that draws an elegant vertical line beside a wall or an arch.', 'hollyhock-pink'],
  ['lisianthus', '\u0627\u0644\u0644\u064a\u0632\u064a\u0627\u0646\u062b\u0633', 'Lisianthus', ['#7B4B94', '#E8D9F1', '#F6EDE2', '#A9B8A0'], '\u0628\u0646\u0641\u0633\u062c\u064a\u060c \u0644\u0627\u0641\u0646\u062f\u0631\u060c \u0623\u0628\u064a\u0636\u060c \u0623\u062e\u0636\u0631 \u0645\u0631\u064a\u0645\u064a', 'Purple, lavender, white, sage', '\u0634\u0643\u0644 \u0645\u062a\u0645\u0648\u062c \u0634\u0628\u064a\u0647 \u0628\u0627\u0644\u062d\u0631\u064a\u0631. \u064a\u0639\u0637\u064a \u0623\u062c\u0648\u0627\u0621 \u0647\u0627\u062f\u0626\u0629 \u0648\u0645\u0644\u0643\u064a\u0629 \u0645\u0639\u0627\u064b.', 'A silky, ruffled form that feels calm and regal at once.', 'lisianthus-purple'],
  ['cosmos', '\u0627\u0644\u0643\u0648\u0632\u0645\u0648\u0633', 'Cosmos', ['#E85D9A', '#F6B7CE', '#FFFFFF', '#B3245E'], '\u0641\u0648\u0634\u064a\u060c \u0648\u0631\u062f\u064a\u060c \u0623\u0628\u064a\u0636\u060c \u0639\u0646\u0627\u0628\u064a', 'Hot pink, blush, white, wine', '\u062e\u0641\u064a\u0641\u0629 \u0648\u0645\u0631\u062d\u0629 \u0648\u062a\u062f\u062e\u0644 \u0641\u064a \u062a\u0631\u0643\u064a\u0628\u0627\u062a \u0627\u0644\u062d\u062f\u0627\u0626\u0642 \u0627\u0644\u0631\u064a\u0641\u064a\u0629.', 'Light and cheerful, at home in cottage-garden arrangements.', 'cosmos-window'],
  ['tulip', '\u0627\u0644\u062a\u0648\u0644\u064a\u0628', 'Tulip', ['#E63F5B', '#F7D046', '#F6EDE2', '#9B5DE5'], '\u0623\u062d\u0645\u0631\u060c \u0623\u0635\u0641\u0631\u060c \u0623\u0628\u064a\u0636\u060c \u0628\u0646\u0641\u0633\u062c\u064a', 'Red, yellow, white, violet', '\u062e\u0637\u0648\u0637 \u0646\u0638\u064a\u0641\u0629 \u0648\u0645\u0646\u062d\u0646\u064a\u0627\u062a \u0628\u0633\u064a\u0637\u0629. \u062a\u0646\u0627\u0633\u0628 \u0627\u0644\u062a\u0635\u0627\u0645\u064a\u0645 \u0627\u0644\u0645\u0639\u0627\u0635\u0631\u0629 \u0648\u0627\u0644\u0645\u062d\u0644\u0627\u062a.', 'Clean lines and simple curves. Suits contemporary designs and shops.', null],
  ['hydrangea', '\u0627\u0644\u0623\u0643\u0627\u0644\u064a\u0641\u0627', 'Hydrangea', ['#9D8CC9', '#BFD7EA', '#E8B4C8', '#F6EDE2'], '\u0628\u0646\u0641\u0633\u062c\u064a\u060c \u0623\u0632\u0631\u0642 \u0647\u0627\u062f\u0626\u060c \u0648\u0631\u062f\u064a\u060c \u0623\u0628\u064a\u0636', 'Lilac, powder blue, blush, white', '\u0643\u062a\u0644\u0629 \u0643\u0628\u064a\u0631\u0629 \u0645\u0646 \u0627\u0644\u0623\u0644\u0648\u0627\u0646 \u0627\u0644\u0646\u0627\u0639\u0645\u0629 \u062a\u0645\u0644\u0623 \u0627\u0644\u0641\u0631\u0627\u063a \u0628\u0633\u0647\u0648\u0644\u0629.', 'A big mass of soft colour that fills space with ease.', null],
  ['orchid', '\u0627\u0644\u0623\u0648\u0631\u0643\u064a\u062f', 'Orchid', ['#F6F1E7', '#C77DBA', '#7A4E9E', '#E8A9B6'], '\u0623\u0628\u064a\u0636\u060c \u0623\u0631\u062c\u0648\u0627\u0646\u064a\u060c \u0628\u0646\u0641\u0633\u062c\u064a\u060c \u0648\u0631\u062f\u064a', 'White, orchid, violet, pink', '\u062a\u0639\u0628\u0631 \u0639\u0646 \u0627\u0644\u0631\u0642\u064a \u0648\u0627\u0644\u0646\u062f\u0631\u0629. \u0645\u062b\u0627\u0644\u064a\u0629 \u0644\u0644\u0645\u0633\u0627\u062d\u0627\u062a \u0627\u0644\u0641\u0627\u062e\u0631\u0629 \u0648\u0627\u0644\u0645\u0643\u0627\u062a\u0628.', 'Speaks of refinement and rarity. Ideal for upscale spaces and offices.', null],
  ['carnation', '\u0627\u0644\u0642\u0631\u0646\u0641\u0644', 'Carnation', ['#E05C7B', '#F6EDE2', '#8E1B3A', '#F4B183'], '\u0648\u0631\u062f\u064a\u060c \u0623\u0628\u064a\u0636\u060c \u0646\u0628\u064a\u062f\u064a\u060c \u062e\u0648\u062e\u064a', 'Rose, white, wine, peach', '\u062d\u0648\u0627\u0641\u0647 \u0627\u0644\u0645\u0645\u0648\u062c\u0629 \u062a\u0636\u064a\u0641 \u0645\u0644\u0645\u0633\u0627\u064b \u0631\u0642\u064a\u0642\u0627\u064b \u0648\u062a\u0646\u0627\u0633\u0628 \u0627\u0644\u0645\u0646\u0627\u0633\u0628\u0627\u062a \u0627\u0644\u0639\u0627\u0626\u0644\u064a\u0629.', 'Ruffled edges add a delicate texture. Good for family occasions.', null],
  ['calla', '\u0643\u0627\u0644\u0627 (\u0632\u0646\u0628\u0642 \u0627\u0644\u0645\u0627\u0621)', 'Calla lily', ['#F6F1E7', '#F2B705', '#C94F6D', '#2F4A3C'], '\u0623\u0628\u064a\u0636\u060c \u0623\u0635\u0641\u0631\u060c \u062a\u0648\u062a\u064a\u060c \u0623\u062e\u0636\u0631 \u062f\u0627\u0643\u0646', 'White, yellow, berry, deep green', '\u0645\u0646\u062d\u0646\u0649 \u0648\u0627\u062d\u062f \u064a\u0643\u0641\u064a \u0644\u0631\u0633\u0645 \u062d\u0636\u0648\u0631 \u0623\u0646\u064a\u0642 \u0648\u0645\u0639\u0627\u0635\u0631.', 'A single curve is enough to draw a sleek, modern presence.', 'calla-held'],
  ['gerbera', '\u0627\u0644\u062c\u064a\u0631\u0628\u064a\u0631\u0627', 'Gerbera', ['#F26B38', '#F7C948', '#E8579B', '#FFFFFF'], '\u0628\u0631\u062a\u0642\u0627\u0644\u064a\u060c \u0623\u0635\u0641\u0631\u060c \u0641\u0648\u0634\u064a\u060c \u0623\u0628\u064a\u0636', 'Orange, yellow, hot pink, white', '\u0645\u0634\u0631\u0642\u0629 \u0648\u062f\u0627\u0626\u0645\u0627\u064b \u0645\u0628\u062a\u0633\u0645\u0629. \u062a\u0646\u0627\u0633\u0628 \u0623\u0639\u064a\u0627\u062f \u0627\u0644\u0645\u064a\u0644\u0627\u062f \u0648\u0627\u0644\u0645\u0646\u0627\u0633\u0628\u0627\u062a \u0627\u0644\u062e\u0641\u064a\u0641\u0629.', 'Bright and always smiling. Right for birthdays and light-hearted events.', null],
  ['sunflower', '\u062f\u0648\u0627\u0631 \u0627\u0644\u0634\u0645\u0633', 'Sunflower', ['#F2B705', '#8A5A2B', '#F08A24', '#F7DE7A'], '\u0623\u0635\u0641\u0631 \u0630\u0647\u0628\u064a\u060c \u0628\u0646\u064a\u060c \u0628\u0631\u062a\u0642\u0627\u0644\u064a \u062f\u0627\u0641\u0626', 'Golden yellow, brown, warm orange', '\u062f\u0641\u0621 \u0648\u062a\u0641\u0627\u0624\u0644. \u062a\u0646\u0627\u0633\u0628 \u062c\u0644\u0633\u0627\u062a \u0627\u0644\u0646\u0647\u0627\u0631 \u0648\u0627\u0644\u062a\u062e\u0631\u062c \u0648\u0627\u0644\u0628\u062f\u0627\u064a\u0627\u062a \u0627\u0644\u062c\u062f\u064a\u062f\u0629.', 'Warmth and optimism. Suits daytime sessions, graduations and fresh starts.', null],
  ['iris', '\u0627\u0644\u0633\u0648\u0633\u0646', 'Iris', ['#4B5FC4', '#7E57C2', '#F6E27A', '#F6EDE2'], '\u0623\u0632\u0631\u0642 \u0645\u0644\u0643\u064a\u060c \u0628\u0646\u0641\u0633\u062c\u064a\u060c \u0623\u0635\u0641\u0631\u060c \u0623\u0628\u064a\u0636', 'Royal blue, violet, yellow, white', '\u0627\u0644\u0644\u0648\u0646 \u0627\u0644\u0623\u0632\u0631\u0642 \u0627\u0644\u0645\u0644\u0643\u064a \u0627\u0644\u0646\u0627\u062f\u0631 \u0628\u064a\u0646 \u0627\u0644\u0632\u0647\u0648\u0631 \u064a\u0639\u0637\u064a \u0639\u0645\u0642\u0627\u064b \u0644\u0644\u062a\u0635\u0645\u064a\u0645.', 'The rare royal blue among flowers gives a design depth.', null],
  ['agapanthus', '\u0627\u0644\u0623\u063a\u0627\u0628\u0627\u0646\u062b\u0633', 'Agapanthus', ['#8E7CC3', '#6C8EBF', '#F6EDE2'], '\u0628\u0646\u0641\u0633\u062c\u064a\u060c \u0623\u0632\u0631\u0642\u060c \u0623\u0628\u064a\u0636', 'Violet, blue, white', '\u0643\u0631\u0629 \u0645\u0646 \u0627\u0644\u0646\u062c\u0648\u0645 \u0627\u0644\u0635\u063a\u064a\u0631\u0629 \u0639\u0644\u0649 \u0633\u0627\u0642 \u0637\u0648\u064a\u0644\u0629\u060c \u0644\u0627\u0631\u062a\u0641\u0627\u0639 \u0645\u0646\u0638\u0645 \u0648\u0645\u0646\u0638\u0631 \u062d\u062f\u0627\u0626\u0642\u064a.', 'A sphere of small stars on a tall stem, for neat height and a garden feel.', 'garden-mix'],
  ['anemone', '\u0627\u0644\u0623\u0646\u0645\u0648\u0646\u0629', 'Anemone', ['#F6F1E7', '#2B2B35', '#C94F6D', '#6A5ACD'], '\u0623\u0628\u064a\u0636 \u0628\u0642\u0644\u0628 \u062f\u0627\u0643\u0646\u060c \u0623\u062d\u0645\u0631\u060c \u0628\u0646\u0641\u0633\u062c\u064a', 'White with dark centre, red, violet', '\u062a\u0628\u0627\u064a\u0646 \u0645\u0646 \u0627\u0644\u0642\u0644\u0628 \u0627\u0644\u062f\u0627\u0643\u0646 \u0648\u0627\u0644\u0628\u062a\u0644\u0627\u062a \u0627\u0644\u0646\u0627\u0639\u0645\u0629\u060c \u0645\u0645\u062a\u0627\u0632\u0629 \u0644\u0644\u0635\u0648\u0631 \u0627\u0644\u0641\u0646\u064a\u0629.', 'The contrast of dark centre and soft petals photographs beautifully.', 'poppy-white'],
  ['magnolia', '\u0627\u0644\u0645\u0627\u063a\u0646\u0648\u0644\u064a\u0627', 'Magnolia', ['#F6EDE2', '#E8B4C8', '#C77D9A'], '\u0643\u0631\u064a\u0645\u064a\u060c \u0648\u0631\u062f\u064a \u062e\u062c\u0648\u0644\u060c \u0648\u0631\u062f\u064a \u063a\u0627\u0645\u0642', 'Cream, shy pink, deep pink', '\u0643\u0628\u064a\u0631\u0629 \u0648\u0647\u0627\u062f\u0626\u0629 \u0648\u0645\u0644\u0643\u064a\u0629 \u0627\u0644\u0645\u0644\u0645\u0633. \u0645\u0646\u0627\u0633\u0628\u0629 \u0644\u0644\u0645\u0646\u0627\u0633\u0628\u0627\u062a \u0627\u0644\u0631\u0633\u0645\u064a\u0629 \u0627\u0644\u0647\u0627\u062f\u0626\u0629.', 'Large, quiet and regal. For calm, formal occasions.', null],
  ['camellia', '\u0627\u0644\u0643\u0627\u0645\u064a\u0644\u064a\u0627', 'Camellia', ['#F6F1E7', '#D94F70', '#F2B6C2'], '\u0623\u0628\u064a\u0636\u060c \u0623\u062d\u0645\u0631 \u0648\u0631\u062f\u064a\u060c \u0648\u0631\u062f\u064a \u0641\u0627\u062a\u062d', 'White, rosy red, light pink', '\u0623\u0646\u0627\u0642\u0629 \u0643\u0644\u0627\u0633\u064a\u0643\u064a\u0629 \u0642\u062f\u064a\u0645\u0629\u060c \u062a\u0636\u064a\u0641 \u0644\u0645\u0633\u0629 \u0641\u0646\u062f\u0642\u064a\u0629 \u0647\u0627\u062f\u0626\u0629.', 'Old-world elegance that adds a quiet, hotel-lobby touch.', null],
  ['lotus', '\u0627\u0644\u0644\u0648\u062a\u0633', 'Lotus', ['#F6C6D0', '#F6F1E7', '#E58FA8', '#A9B8A0'], '\u0648\u0631\u062f\u064a \u0646\u0627\u0639\u0645\u060c \u0623\u0628\u064a\u0636\u060c \u0623\u062e\u0636\u0631 \u0645\u0631\u064a\u0645\u064a', 'Soft pink, white, sage', '\u0631\u0645\u0632 \u0627\u0644\u0646\u0642\u0627\u0621 \u0648\u0627\u0644\u0628\u062f\u0627\u064a\u0627\u062a\u060c \u0648\u0647\u064a \u0645\u0646 \u0631\u0645\u0648\u0632 \u0627\u0644\u062d\u0636\u0627\u0631\u0629 \u0627\u0644\u0645\u0635\u0631\u064a\u0629 \u0627\u0644\u0642\u062f\u064a\u0645\u0629.', 'A symbol of purity and new beginnings, and a motif of ancient Egypt.', null],
];

const OCC = [
  ['wedding', '\u0627\u0644\u0632\u0641\u0627\u0641', 'Weddings', '\u0645\u0645\u0631\u0627\u062a \u0648\u0623\u0642\u0648\u0627\u0633 \u0648\u062e\u0644\u0641\u064a\u0627\u062a \u0643\u0648\u0634\u0629 \u0628\u0623\u0632\u0647\u0627\u0631 \u0628\u062d\u062c\u0645 \u0627\u0644\u0625\u0646\u0633\u0627\u0646\u060c \u062a\u0628\u0642\u0649 \u0641\u064a \u0627\u0644\u0635\u0648\u0631 \u0643\u0644 \u0639\u0645\u0631\u0643\u0645\u0627.', 'Aisles, arches and a kosha backdrop in human-scale flowers that stay in your photos for life.', 's01'],
  ['engagement', '\u0627\u0644\u062e\u0637\u0648\u0628\u0629', 'Engagements', '\u0644\u0645\u0633\u0629 \u0631\u0642\u064a\u0642\u0629 \u0645\u0646 \u0627\u0644\u0641\u0627\u0648\u0627\u0646\u064a\u0627 \u0648\u0627\u0644\u0648\u0631\u062f \u0639\u0646\u062f \u0627\u0644\u0645\u062f\u062e\u0644 \u0648\u062d\u0648\u0644 \u0645\u0643\u0627\u0646 \u0627\u0644\u062c\u0644\u0648\u0633.', 'A tender touch of peonies and roses at the entrance and around the seating.', 's21'],
  ['katb', '\u0643\u062a\u0628 \u0627\u0644\u0643\u062a\u0627\u0628', 'Katb el-Ketab', '\u062a\u0646\u0633\u064a\u0642 \u0647\u0627\u062f\u0626 \u0648\u0645\u0645\u064a\u0632 \u0644\u0644\u062c\u0644\u0633\u0629 \u0627\u0644\u0639\u0627\u0626\u0644\u064a\u0629 \u0645\u0639 \u0631\u0643\u0646 \u0635\u0648\u0631 \u0623\u0646\u064a\u0642.', 'A calm, refined setup for the family sitting with a tasteful photo corner.', 's15'],
  ['henna', '\u0644\u064a\u0644\u0629 \u0627\u0644\u062d\u0646\u0629', 'Henna night', '\u0623\u0644\u0648\u0627\u0646 \u062f\u0627\u0641\u0626\u0629 \u0645\u0646 \u0627\u0644\u0628\u0631\u062a\u0642\u0627\u0644\u064a \u0648\u0627\u0644\u0630\u0647\u0628\u064a \u0648\u0627\u0644\u0623\u062d\u0645\u0631 \u0628\u062e\u0644\u0641\u064a\u0629 \u0627\u062d\u062a\u0641\u0627\u0644\u064a\u0629.', 'Warm oranges, golds and reds in a festive backdrop.', 'poppy-backdrop'],
  ['bridal', '\u062d\u0641\u0644 \u0627\u0644\u0639\u0631\u0648\u0633 \u0627\u0644\u0645\u0642\u0628\u0644\u0629', 'Bridal shower', '\u0648\u0631\u0648\u062f \u0648\u0631\u062f\u064a\u0629 \u0648\u062e\u0644\u0641\u064a\u0629 \u0644\u0644\u0635\u0648\u0631 \u0645\u0639 \u0627\u0644\u0635\u062f\u064a\u0642\u0627\u062a.', 'Pink blooms and a photo backdrop for the girls.', 's00'],
  ['birthday', '\u0623\u0639\u064a\u0627\u062f \u0627\u0644\u0645\u064a\u0644\u0627\u062f', 'Birthdays', '\u0623\u0644\u0648\u0627\u0646 \u0645\u0631\u062d\u0629 \u0648\u0634\u0643\u0644 \u062a\u062d\u0628\u064a\u0646\u0647 \u0644\u0644\u0637\u0627\u0648\u0644\u0629 \u0648\u0627\u0644\u0643\u0639\u0643\u0629 \u0648\u0631\u0643\u0646 \u0627\u0644\u0635\u0648\u0631.', 'Playful colour, with the table, the cake and a photo corner.', 'balloon-corner'],
  ['baby', '\u0627\u0633\u062a\u0642\u0628\u0627\u0644 \u0645\u0648\u0644\u0648\u062f \u0648\u0627\u0644\u0633\u0628\u0648\u0639', 'Baby welcome', '\u0623\u0644\u0648\u0627\u0646 \u0628\u0627\u0633\u062a\u064a\u0644 \u0646\u0627\u0639\u0645\u0629 \u0648\u0632\u0647\u0648\u0631 \u062e\u0641\u064a\u0641\u0629 \u062a\u0631\u062d\u0628 \u0628\u0627\u0644\u0642\u0627\u062f\u0645 \u0627\u0644\u062c\u062f\u064a\u062f.', 'Soft pastels and light blooms that welcome the new arrival.', 'peony-peach'],
  ['graduation', '\u062d\u0641\u0644\u0627\u062a \u0627\u0644\u062a\u062e\u0631\u062c', 'Graduations', '\u0623\u0644\u0648\u0627\u0646 \u0645\u0634\u0631\u0642\u0629 \u0648\u062e\u0644\u0641\u064a\u0629 \u062a\u062d\u0645\u0644 \u0627\u0633\u0645 \u0627\u0644\u062e\u0631\u064a\u062c\u0629 \u0644\u0644\u0635\u0648\u0631 \u0627\u0644\u062a\u0630\u0643\u0627\u0631\u064a\u0629.', 'Bright colours and a backdrop carrying the graduate name for keepsake photos.', 'dahlia-yellow'],
  ['store', '\u0627\u0641\u062a\u062a\u0627\u062d \u0627\u0644\u0645\u062d\u0644\u0627\u062a', 'Store openings', '\u0645\u062f\u062e\u0644 \u0644\u0627 \u064a\u064f\u0646\u0633\u0649 \u0648\u0648\u0631\u0648\u062f \u0639\u0645\u0644\u0627\u0642\u0629 \u0639\u0644\u0649 \u0627\u0644\u0648\u0627\u062c\u0647\u0629 \u062a\u062c\u0630\u0628 \u0627\u0644\u0645\u0627\u0631\u0629.', 'An unforgettable entrance and giant blooms on the frontage that draw passers-by.', 'welcome-display'],
  ['brand', '\u0625\u0637\u0644\u0627\u0642 \u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062a \u0648\u0627\u0644\u0641\u0639\u0627\u0644\u064a\u0627\u062a', 'Brand launches & events', '\u062e\u0644\u0641\u064a\u0627\u062a \u0648\u0645\u0646\u0635\u0627\u062a \u0628\u0647\u0648\u064a\u0629 \u0627\u0644\u0639\u0644\u0627\u0645\u0629 \u0648\u0623\u0644\u0648\u0627\u0646\u0647\u0627.', 'Backdrops and stages in the brand identity and colours.', 'stage-purple'],
  ['photo', '\u062c\u0644\u0633\u0627\u062a \u0627\u0644\u062a\u0635\u0648\u064a\u0631', 'Photoshoots', '\u0642\u0637\u0639 \u062a\u0639\u0637\u064a \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0642\u064a\u0627\u0633\u0627\u064b \u0648\u062d\u0643\u0627\u064a\u0629.', 'Pieces that give a picture scale and a story.', 'pink-yellow-car'],
  ['ramadan', '\u0631\u0645\u0636\u0627\u0646 \u0648\u0627\u0644\u0623\u0639\u064a\u0627\u062f', 'Ramadan & Eid', '\u0623\u062c\u0648\u0627\u0621 \u062f\u0627\u0641\u0626\u0629 \u0644\u0644\u0645\u0627\u0626\u062f\u0629 \u0648\u0644\u0644\u0627\u0633\u062a\u0642\u0628\u0627\u0644 \u0648\u0644\u0644\u0645\u062f\u062e\u0644.', 'A warm atmosphere for the table, the welcome and the entrance.', 's14'],
  ['mother', '\u0639\u064a\u062f \u0627\u0644\u0623\u0645 \u0648\u0627\u0644\u0647\u062f\u0627\u064a\u0627', 'Mother day & gifts', '\u0647\u062f\u064a\u0629 \u062a\u0628\u0642\u0649 \u0648\u0644\u0627 \u062a\u0630\u0628\u0644: \u0632\u0647\u0631\u0629 \u0648\u0631\u0642\u064a\u0629 \u0628\u062d\u062c\u0645 \u062a\u0632\u064a\u0646 \u0627\u0644\u063a\u0631\u0641\u0629.', 'A gift that stays and never wilts: a paper bloom sized to dress a room.', 'bouquet-held'],
  ['salon', '\u0627\u0644\u0635\u0627\u0644\u0648\u0646\u0627\u062a \u0648\u0627\u0644\u0628\u0648\u062a\u064a\u0643\u0627\u062a', 'Salons & boutiques', '\u062a\u0632\u064a\u064a\u0646 \u062f\u0627\u0626\u0645 \u0623\u0648 \u0645\u0648\u0633\u0645\u064a \u0644\u0644\u0648\u0627\u062c\u0647\u0629 \u0648\u0627\u0644\u0627\u0633\u062a\u0642\u0628\u0627\u0644 \u0648\u0631\u0643\u0646 \u0627\u0644\u0635\u0648\u0631.', 'Permanent or seasonal dressing for the front, the reception and the photo corner.', 'cascade-yellow-white'],
  ['balcony', 'البلكونات والمنازل', 'Balconies & homes', 'زهور لا تحتاج ريّاً ولا تذبل، لزاوية مميزة في البيت أو البلكونة.', 'Flowers that need no watering and never wilt, for a signature corner at home or on the balcony.', 'garden-mix'],
];

const STYLES = [
  ['arch', 'الأقواس الزهرية', 'Floral arches', 'قوس يؤطر العروسين أو المدخل، بأزهار عملاقة على جانبيه.', 'An arch that frames the couple or the entrance, with giant blooms at its sides.', 'garden-installation'],
  ['backdrop', 'خلفيات الجدران', 'Backdrop walls', 'جدار كامل من الأزهار لركن الصور أو منصة الكوشة.', 'A full wall of flowers for the photo corner or the kosha stage.', 'wall-white-bloom'],
  ['standing', 'الأزهار الواقفة', 'Free-standing giants', 'ساق وقاعدة قابلة للفك وزهرة بحجم الإنسان، تقف وحدها في أي زاوية.', 'A stem, a detachable base and a human-sized bloom that stands alone in any corner.', 'peony-pink-tall'],
  ['entrance', 'مداخل متقابلة', 'Entrance pairs', 'زوج متناظر من الأزهار الطويلة على جانبي الباب.', 'A symmetrical pair of tall blooms either side of the door.', 'lily-orange-backdrop'],
  ['corner', 'ركن الصور', 'Photo corners', 'خلفية صغيرة مغلقة بأرضية خضراء ومساحة للوقوف.', 'A small enclosed setting with a green floor and room to stand.', 'corner-colorful'],
  ['cascade', 'شلالات الأزهار', 'Floral cascades', 'تدفق من الأزهار من الأعلى إلى الأرض، قطعة مسرحية.', 'A flow of flowers from above to the ground, a theatrical piece.', 'cascade-yellow-white'],
  ['stage', 'تأطير المنصات', 'Stage framing', 'أزهار على حافة المنصة أو خلف المتحدث.', 'Flowers along the stage edge or behind the speaker.', 'stage-purple'],
  ['table', 'مراكز الطاولات', 'Table centrepieces', 'أحجام صغيرة ومتوسطة للمائدة، بنفس لغة القطع الكبيرة.', 'Small and medium pieces for the table, in the same language as the large ones.', 's14'],
  ['bouquet', 'الباقات', 'Bouquets', 'باقة يد لا تذبل، تبقى ذكرى بعد المناسبة.', 'A hand bouquet that never wilts and stays as a keepsake.', 'bouquet-held'],
  ['hanging', 'المعلّقات', 'Hanging pieces', 'أزهار معلقة من السقف أو من الحبال لمساحات بسقف عالٍ.', 'Flowers hung from the ceiling or strings, for high-ceilinged spaces.', 'poppy-pink-strings'],
];

// ---------- pages ----------
function homeLux(c) {
  const { T, lang, settings } = c;
  const featured = db.prepare('SELECT * FROM products WHERE visible=1 AND featured=1 ORDER BY sort LIMIT 3').all();
  const hero = settings.hero_url || '/assets/own/garden-installation.jpg';
  const offers = [
    [T('تأجير الزهور العملاقة', 'Giant flower rental'), T('قطع جاهزة بارتفاعات حتى مترين، بقواعد قابلة للفك، تصل إلى مكانك وتعود بعد مناسبتك.', 'Ready pieces up to two metres tall, with detachable bases, delivered to your venue and collected after your event.'), 'peony-trio', '/collection'],
    [T('تصميم خاص', 'Bespoke design'), T('نرسم زهرتك: النوع واللون والمقاس، للبيع أو للصالونات أو البلكونات أو كهدية.', 'We draw your flower: type, colour and size, for sale, salons, balconies or as a gift.'), 'poppy-orange-close', '/custom'],
    [T('تنسيق المناسبات', 'Event styling'), T('خلفيات وممرات ومداخل وركن صور، بتنسيق متكامل من التصميم إلى التركيب.', 'Backdrops, aisles, entrances and photo corners, styled from design to installation.'), 'garden-installation', '/occasions'],
  ];
  const body = `
<section class="hero2" style="--hero:url('${esc(hero)}')"><div class="hero2-in"><p class="kick light">${T('استوديو الزهور الورقية العملاقة', 'Giant paper-flower atelier')}</p>
<h1>${T('حيث تصبح الأزهار فنًّا', 'Where flowers become art')}</h1>
<p>${T('ورود عملاقة مصنوعة يدويًا من ورق الكريب الإيطالي، لمناسباتك في القاهرة والجيزة.', 'Giant handmade flowers from Italian crepe paper, for your occasions in Cairo and Giza.')}</p>
<a class="btn btn-light" href="/consultation">${T('احجزي استشارة', 'Book a consultation')}</a><a class="tl-link" href="/catalog">${T('تصفحي الألبومات', 'Browse albums')}</a></div></section>
<div class="band"><div class="wrap band-in"><span>${T('ورق كريب إيطالي وفوم EVA', 'Italian crepe paper and EVA foam')}</span><span>${T('هياكل معدنية وقواعد قابلة للفك', 'Metal frames and detachable bases')}</span><span>${T('ارتفاعات تصل إلى مترين', 'Heights up to two metres')}</span><span>${T('لا ذبول ولا موسم', 'No wilting, no season')}</span></div></div>
${lux('', `<div class="statement"><p class="kick">${T('عن الاستوديو', 'About the atelier')}</p><h2>${T('زهور تشكّل إحساس اليوم، لا شكله فقط', 'Flowers that shape how the day feels, not just how it looks')}</h2><span class="orn" aria-hidden="true">\u2740</span><p>${T('نبدأ من ورقة ونصل إلى زهرة بحجم الإنسان. كل قطعة تُطوى وتُشكَّل بتلةً بتلة بيد الاستوديو.', 'We start from a sheet of paper and arrive at a bloom the size of a person. Every piece is folded and shaped petal by petal by the atelier.')}</p><a class="more-l" href="/story">${T('قصتنا', 'Our story')} ${arrow(lang)}</a></div>`)}
${lux('alt', head(T('ما نقدمه', 'What we offer'), T('ثلاث طرق لتزيين لحظتك', 'Three ways to dress your moment')) + `<div class="offer">${offers.map(o => `<div>${ph(o[2], o[0])}<h3>${o[0]}</h3><p>${o[1]}</p><a class="more-l" href="${o[3]}">${T('اعرفي أكثر', 'Learn more')} ${arrow(lang)}</a></div>`).join('')}</div>`)}
<section class="sec bandsec"><div class="wrap">${ph('poppy-white', T('خشخاش أبيض', 'White poppy'))}<div class="bm"><p class="kick">${T('بصمتنا', 'Our signature')}</p><h2>${T('حيث تصنع الأزهار حضورًا', 'Where flowers make a statement')}</h2><p>${T('قطعة واحدة كبيرة تكفي لتتحول الزاوية إلى مشهد.', 'One large piece is enough to turn a corner into a scene.')}</p><a class="btn" href="/flowers">${T('موسوعة الورد', 'Flower encyclopedia')}</a></div>${ph('lily-red', T('زنبق أحمر', 'Red lily'))}</div></section>
<section class="consult"><div class="consult-card"><p class="kick">${T('الخطوة الأولى', 'The first step')}</p><h2>${T('استفسار واستشارة أولية', 'Inquire and initial consultation')}</h2><span class="orn" aria-hidden="true">\u2740</span><p>${T('أخبرينا عن مناسبتك، ونرد بتصور مبدئي وتقدير للتكلفة، دون أي التزام.', 'Tell us about your event and we reply with an initial concept and a cost estimate, with no commitment.')}</p><a class="btn" href="/consultation">${T('احجزي استشارتك', 'Book your consultation')}</a></div></section>
${lux('', `<div class="split">${ph('garden-mix', T('تنسيق حديقة', 'Garden styling'))}<div><p class="kick">${T('خدمة كاملة', 'Full service')}</p><h2>${T('تنسيق مناسبات متكامل', 'Full-service event styling')}</h2><p>${T('من الفكرة إلى التركيب والاستلام: نصمم ونصنع ونوصل ونركّب، وأنتِ تستمتعين بمناسبتك.', 'From idea to installation and collection: we design, make, deliver and install, while you enjoy your event.')}</p><p><a class="btn" href="/occasions">${T('المناسبات والأنماط', 'Occasions and styles')}</a></p></div></div>`)}
${lux('alt', head(T('الألبومات', 'Albums'), T('من الكتالوج', 'From the catalogue')) + `<div class="mosaic">${['stage-purple', 'peony-burgundy', 'poppy-red-trio', 'lily-peach', 'cascade-yellow-white'].map(n => ph(n, T('زهور ورقية عملاقة', 'Giant paper flowers'))).join('')}</div><p class="more" style="text-align:center"><a href="/catalog">${T('كل الألبومات', 'All albums')} ${arrow(lang)}</a></p>`)}
${lux('', head(T('المجموعة', 'The collection'), T('قطع جاهزة للإيجار', 'Pieces ready to rent'), T('أمثلة بأسعار تجريبية. الصور الحالية رسومات توضيحية حتى يضيف الاستوديو صوره.', 'Sample pieces at launch prices. Current images are illustrations until the atelier adds its photos.')) + `<div class="feat">${featured.map((p, i) => productCard(c, p, { big: i === 0 })).join('')}</div><p class="more"><a href="/collection">${T('المجموعة كاملة', 'Full collection')} ${arrow(lang)}</a></p>`)}
${lux('alt', head(T('موسوعة الورد', 'Flower encyclopedia'), T('كل زهرة ولها سبب', 'Every flower has a reason')) + `<div class="gl">${FLOWERS.slice(0, 4).map(f => flowerCard(c, f)).join('')}</div><p class="more" style="text-align:center"><a href="/flowers">${T('كل الزهور', 'All flowers')} ${arrow(lang)}</a></p>`)}
${lux('', `<div class="split"><div><p class="kick">${T('ماذا نضيف لكل مناسبة', 'What we add to every occasion')}</p><h2>${T('احكي لنا قصتك', 'Tell us your story')}</h2><p>${T('الزفاف يحتاج الارتفاع والمشهد، والافتتاح يحتاج الهوية، وعيد الميلاد يحتاج المرح. نضيف ما ينقص المكان.', 'A wedding needs height and scene, an opening needs identity, a birthday needs play. We add what the place is missing.')}</p><a class="more-l" href="/story">${T('اقرئي المزيد', 'Read more')} ${arrow(lang)}</a></div><div class="mini">${ph('peony-rose-pink', T('فاوانيا وردية', 'Pink peony'))}${ph('poppy-yellow', T('خشخاش أصفر', 'Yellow poppy'))}</div></div>`)}
${lux('alt', head(T('المناسبات', 'Occasions'), T('زهور لكل مناسبة', 'Flowers for every occasion')) + `<ul class="olist">${OCC.map(o => `<li><a href="/occasions#${o[0]}">${T(o[1], o[2])} <span aria-hidden="true">${arrow(lang)}</span></a></li>`).join('')}</ul>`)}
${lux('', head(T('شركاؤنا', 'Partners'), T('نبني شبكة شركاء', 'Building a partner network')) + `<div class="pslots">${[T('قاعات', 'Venues'), T('مصورون', 'Photographers'), T('منسقو مناسبات', 'Planners'), T('علامات', 'Brands'), T('صالونات', 'Salons')].map(s => `<div class="pslot"><span aria-hidden="true">\u273f</span><h3>${s}</h3><p>${T('قريبًا', 'Coming')}</p></div>`).join('')}</div>`)}
<section class="cta-final"><div class="wrap"><p class="kick light">${T('ابدئي الحكاية', 'Begin the story')}</p><h2>${T('استشارة قصيرة، وتصور واضح لمناسبتك', 'A short consultation, a clear picture of your event')}</h2><a class="btn btn-light" href="/consultation">${T('احجزي استشارتك', 'Book your consultation')}</a> <a class="btn btn-outline-light" href="/booking">${T('أو ابدئي طلب حجز', 'or start a booking request')}</a></div></section>`;
  return layout(c, { body, bodyClass: 'home luxe' });
}

function flowerCard(c, f) {
  const { T } = c;
  const [k, ar, en, hex, car, cen, wa_, we, img] = f;
  return `<article class="fl" id="${k}">${img ? ph(img, T(ar, en)) : `<div class="fl-g" style="background:${hex[0]}22">${glyph(hex[0], 9)}${glyph(hex[1] || hex[0], 6)}</div>`}
<div class="fl-b"><h3>${T(ar, en)}${c.lang === 'en' ? '' : ` <small>${en}</small>`}</h3><div class="dots">${hex.map(h => `<i style="background:${h}"></i>`).join('')}</div><p class="fl-c">${T(car, cen)}</p><p><b>${T('لماذا تختارينها؟', 'Why choose it?')}</b> ${T(wa_, we)}</p></div></article>`;
}

function pFlowers(c) {
  const { T } = c;
  const body = phead('FLOWER ENCYCLOPEDIA', T('موسوعة الورد', 'Flower encyclopedia'), T('كل زهرة نصنعها بالألوان التي تناسبها، مع سبب اختيارها. الألوان قابلة للتعديل في التصميم الخاص.', 'Every flower we make, in the colours that suit it, with the reason to choose it. Colours are adjustable in bespoke design.')) +
    `<div class="wrap"><div class="gl">${FLOWERS.map(f => flowerCard(c, f)).join('')}</div><p class="fine">${T('الصور المرجعية للشكل العام فقط. تصاميم الاستوديو تُضاف مع أول ألبوم.', 'Reference photos show the general look only. The studio own designs are added with the first album.')}</p><div class="cta-row"><a class="btn" href="/design">${T('صممي بالزهور التي اخترتِ', 'Design with your flowers')}</a></div></div>`;
  return layout(c, { title: T('موسوعة الورد', 'Flowers'), body, bodyClass: 'luxe' });
}

function pOccasions(c) {
  const { T } = c;
  const body = phead('OCCASIONS & STYLES', T('مناسبات وأنماط تنسيق', 'Occasions & arrangement styles'), T('اختاري المناسبة ثم النمط. وما لا تجدينه هنا نصممه لكِ.', 'Pick the occasion, then the style. Anything you do not find here we design for you.')) +
    `<div class="wrap">${head(T('المناسبات', 'Occasions'), T('خمس عشرة مناسبة', 'Fifteen occasions'))}<div class="oc">${OCC.map(o => `<article class="oc-c" id="${o[0]}">${ph(o[5], T(o[1], o[2]))}<div><h3>${T(o[1], o[2])}</h3><p>${T(o[3], o[4])}</p><a href="/design">${T('صممي لهذه المناسبة', 'Design for this occasion')} ${arrow(c.lang)}</a></div></article>`).join('')}</div>
${head(T('أنماط التنسيق', 'Arrangement styles'), T('عشرة أنماط', 'Ten styles'))}<div class="oc">${STYLES.map(o => `<article class="oc-c" id="${o[0]}">${ph(o[5], T(o[1], o[2]))}<div><h3>${T(o[1], o[2])}</h3><p>${T(o[3], o[4])}</p></div></article>`).join('')}</div></div>`;
  return layout(c, { title: T('المناسبات', 'Occasions'), body, bodyClass: 'luxe' });
}

function pStory(c) {
  const { T } = c;
  const adds = [
    [T('الزفاف والخطوبة', 'Weddings & engagements'), T('نضيف الارتفاع والمشهد: أقواس وممرات وخلفية تحمل الصور.', 'We add height and scene: arches, aisles and a backdrop that carries the photos.')],
    [T('الافتتاحات والعلامات', 'Openings & brands'), T('نضيف الهوية: ألوان العلامة وقطعة تتحول إلى توقيع المكان.', 'We add identity: the brand colours and a piece that becomes the signature of the place.')],
    [T('الأعياد والمناسبات العائلية', 'Birthdays & family occasions'), T('نضيف الدفء والمرح وركن صور يريده الجميع.', 'We add warmth, play and a photo corner everyone wants.')],
    [T('البيوت والبلكونات', 'Homes & balconies'), T('نضيف قطعة تبقى بلا ري ولا ذبول.', 'We add a piece that stays with no watering and no wilting.')],
  ];
  const body = phead('OUR STORY', T('قصتنا: لماذا الورد؟', 'Our story: why flowers?'), T('الورد لغة لا تحتاج ترجمة.', 'Flowers are a language that needs no translation.')) +
    `<div class="wrap story"><div class="split"><div><h2>${T('من الورقة إلى الحضور', 'From paper to presence')}</h2><p>${T('بدأنا من سؤال بسيط: لماذا يذبل أجمل ما في المناسبة بعد يومين؟ فاخترنا الورق. ورق كريب إيطالي نطويه ونشكله بتلة بتلة، وفوم EVA للأوراق والتفاصيل، على هيكل معدني بقاعدة تفك للنقل.', 'We started from a simple question: why does the most beautiful part of an event wilt in two days? So we chose paper. Italian crepe paper folded and shaped petal by petal, EVA foam for leaves and details, on a metal frame with a base that comes apart for transport.')}</p><p>${T('وبالنسبة للورد تحديدًا، هو الزهرة التي يفهمها الجميع: حب وفخامة وبدايات. وحولها نبني الباقة الكاملة: الفاوانيا والخشخاش والزنبق والداليا وغيرها.', 'And the rose in particular is the flower everyone understands: love, luxury and beginnings. Around it we build the full palette: peonies, poppies, lilies, dahlias and more.')}</p></div>
<div class="mini">${ph('peony-burgundy', T('فاوانيا عنابية', 'Burgundy peonies'))}${ph('poppy-yellow', T('خشخاش أصفر', 'Yellow poppy'))}</div></div>
${head(T('ماذا نضيف لكل مناسبة؟', 'What we add to each occasion'), T('نضيف ما ينقص المكان', 'We add what the place is missing'))}<div class="adds">${adds.map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</div>
<div class="cta-row"><a class="btn" href="/consultation">${T('احجزي استشارة', 'Book a consultation')}</a></div></div>`;
  return layout(c, { title: T('قصتنا', 'Our story'), body, bodyClass: 'luxe' });
}

const ALBUMS = [
  ['peonies', 'الفاوانيا', 'Peonies', ['peony-trio', 'peony-burgundy', 'peony-pink-tall', 'peony-magenta', 'peony-orange', 'peony-peach', 'peony-purple', 'peony-lawn', 'peony-red-garden', 'peony-rose-pink']],
  ['poppies', 'الخشخاش', 'Poppies', ['poppy-pair', 'poppy-orange-tall', 'poppy-white', 'poppy-red-close', 'poppy-yellow', 'poppy-orange-close', 'poppy-crimson', 'poppy-red-trio', 'poppy-bouquet', 'poppy-orange-garden']],
  ['lilies', 'الزنبق والكركديه', 'Lilies & hibiscus', ['lily-peach', 'lily-red', 'lily-orange-backdrop', 'hibiscus-red', 'hollyhock-pink', 'lisianthus-purple', 'dahlia-yellow', 'cosmos-window']],
  ['installations', 'التركيبات والخلفيات', 'Installations & backdrops', ['garden-installation', 'garden-mix', 'cascade-yellow-white', 'stage-purple', 'poppy-backdrop', 'wall-white-bloom', 'corner-colorful', 'flower-tower', 'welcome-display', 'pink-yellow-car']],
];
function pCatalog(c) {
  const { T } = c;
  const body = phead('CATALOGUE & ALBUMS', T('الكتالوج والألبومات', 'Catalogue & albums'), T('ألبومات حسب نوع الزهرة والتركيب. الصور الحالية مرجعية وتُستبدل بأعمال الاستوديو.', 'Albums by flower type and installation. Current photos are references and will be replaced by the studio own work.')) +
    `<div class="wrap"><nav class="tabs">${ALBUMS.map(a => `<a href="#${a[0]}">${T(a[1], a[2])}</a>`).join('')}</nav>${ALBUMS.map(a => `<section id="${a[0]}" class="alb">${head(T('ألبوم', 'Album'), T(a[1], a[2]))}<div class="mason">${a[3].map(n => ph(n, T(a[1], a[2]))).join('')}</div></section>`).join('')}</div>`;
  return layout(c, { title: T('الألبومات', 'Albums'), body, bodyClass: 'luxe' });
}

function pWork(c) {
  const { T } = c;
  const gallery = db.prepare('SELECT * FROM gallery ORDER BY id DESC').all();
  const body = phead('OUR WORK', T('أعمالنا المنجزة', 'Our completed work'), T('هنا تُنشر أعمالنا الحقيقية مع تاريخها ونوع مناسبتها، بعد موافقة أصحابها.', 'Our real work is published here with its date and occasion type, with the clients consent.')) +
    `<div class="wrap">${gallery.length ? `<div class="gal gal-lg">${gallery.map(g => `<figure><img src="/uploads/public/${esc(g.file)}" alt="${esc(c.lang === 'en' ? g.title_en : g.title_ar)}" loading="lazy"><figcaption>${esc(c.lang === 'en' ? g.title_en : g.title_ar)}</figcaption></figure>`).join('')}</div>` : `<div class="empty"><p><b>${T('سيُضاف أول ألبوم قريبًا.', 'The first album is coming soon.')}</b></p><p>${T('لا نعرض هنا أعمالًا لم ننفذها. إلى أن تصل صور الاستوديو، شاهدي ألبومات الإلهام المرجعية.', 'We do not show work we have not done. Until the studio photos arrive, see the reference inspiration albums.')}</p><a class="btn" href="/catalog">${T('ألبومات الإلهام', 'Inspiration albums')}</a></div>`}
<div class="mason ref-row">${['garden-installation', 'stage-purple', 'cascade-yellow-white', 'poppy-backdrop'].map(n => ph(n, T('صورة مرجعية', 'Reference'))).join('')}</div><p class="fine">${T('الصور أعلاه مرجعية للإلهام وليست أعمال الاستوديو، وستُستبدل.', 'The images above are inspiration references, not studio work, and will be replaced.')}</p></div>`;
  return layout(c, { title: T('أعمالنا', 'Our work'), body, bodyClass: 'luxe' });
}

function pPartners(c) {
  const { T } = c;
  const slots = [T('قاعات الأفراح', 'Wedding venues'), T('المصورون', 'Photographers'), T('منسقو المناسبات', 'Event planners'), T('المحلات والعلامات', 'Shops & brands')];
  const body = phead('PARTNERS', T('شركاؤنا', 'Our partners'), T('نبني شبكة من القاعات والمصورين والمنسقين نعمل معهم.', 'We are building a network of venues, photographers and planners to work with.')) +
    `<div class="wrap"><div class="pslots">${slots.map(s => `<div class="pslot"><span aria-hidden="true">✿</span><h3>${s}</h3><p>${T('مكان شريك قادم', 'Partner slot, coming')}</p></div>`).join('')}</div><p class="lead">${T('لم نعلن عن شركاء بعد، وسيُكتب اسم كل شريك هنا بعد الاتفاق معه.', 'No partners are announced yet. Each partner name will be added here after we agree with them.')}</p>
<div class="cta-row"><a class="btn" href="/consultation">${T('تقدمي كشريك', 'Become a partner')}</a></div></div>`;
  return layout(c, { title: T('شركاؤنا', 'Partners'), body, bodyClass: 'luxe' });
}

function pCustom(c) {
  const { T } = c;
  const U = [
    ['sale', T('للبيع', 'For sale'), T('قطعة تُصنع لك وتبقى ملكك: لغرفة أو واجهة أو هدية.', 'A piece made for you to keep: for a room, a window or a gift.'), 'peony-trio'],
    ['salon', T('للصالونات والمحلات', 'For salons & shops'), T('واجهة أو ركن استقبال بهويتك وألوانك.', 'A frontage or reception corner in your identity and colours.'), 'welcome-display'],
    ['balcony', T('للبلكونات والمنازل', 'For balconies & homes'), T('زهور لا تحتاج ريّاً ولا تتأثر بالموسم.', 'Flowers that need no watering and ignore the season.'), 'garden-mix'],
    ['gift', T('للهدايا', 'As gifts'), T('زهرة ورقية بحجم يملأ الغرفة، هدية لا تذبل.', 'A paper bloom sized to fill a room, a gift that never wilts.'), 'bouquet-held'],
  ];
  const body = phead('BESPOKE DESIGN', T('التصميم الخاص', 'Bespoke design'), T('أخبرينا ما تتخيلين ونرسمه ونصنعه.', 'Tell us what you imagine and we draw and make it.')) +
    `<div class="wrap"><div class="oc">${U.map(u => `<article class="oc-c" id="${u[0]}">${ph(u[3], u[1])}<div><h3>${u[1]}</h3><p>${u[2]}</p></div></article>`).join('')}</div>
<p class="lead">${T('ما يحتاج تقييمًا يدويًا (مقاس خاص أو ألوان خاصة أو تركيب) لا نعطيه سعرًا نهائيًا قبل المراجعة.', 'Anything that needs manual assessment (special size, colours or installation) gets no final price before review.')}</p><div class="cta-row"><a class="btn" href="/design">${T('ابدئي التصميم', 'Start designing')}</a><a class="btn btn-ghost" href="/consultation">${T('أو احجزي استشارة', 'or book a consultation')}</a></div></div>`;
  return layout(c, { title: T('التصميم الخاص', 'Bespoke design'), body, bodyClass: 'luxe' });
}

function pConsult(c) {
  const { T, settings } = c;
  const waNum = settings.whatsapp_number;
  const st = [T('تخبرينا بالمناسبة والموعد والمكان.', 'You tell us the occasion, date and venue.'), T('نراجع الأفكار والألوان والمقاسات معك.', 'We go through ideas, colours and sizes with you.'), T('نرسل تصورًا مبدئيًا وتقديرًا للتكلفة.', 'We send an initial concept and a cost estimate.'), T('تقررين، ولا التزام قبل عرض السعر.', 'You decide, with no commitment before the quotation.')];
  const body = phead('CONSULTATION', T('احجزي استشارة', 'Book a consultation'), T('جلسة قصيرة نتعرف فيها على مناسبتك قبل أي التزام.', 'A short session to understand your event before any commitment.')) +
    `<div class="wrap"><ol class="journey">${st.map((s, i) => `<li><span class="jn">0${i + 1}</span><span class="jline" aria-hidden="true"></span><div><h3>${s}</h3></div></li>`).join('')}</ol>
<div class="note"><p>${T('الاستشارة تتم عبر نموذج التصميم: اختاري الخدمة "تصميم خاص" واذكري أنك تريدين استشارة في الملاحظات، وسنحدد معك موعد الجلسة. لا يؤخذ أي دفع عبر الموقع.', 'Consultations go through the design form: choose the "bespoke" service and say in the notes that you want a consultation, and we will set a session time with you. No payment is taken on the site.')}</p></div>
<div class="cta-row"><a class="btn" href="/design">${T('ابدئي الطلب', 'Start the request')}</a>${waNum ? `<a class="btn btn-ghost" href="${wa(waNum, T('مرحباً أزهار دِثَار، أريد حجز استشارة.', 'Hello Azhar Dithar, I would like to book a consultation.'))}" rel="noopener">${T('واتساب', 'WhatsApp')}</a>` : ''}</div></div>`;
  return layout(c, { title: T('الاستشارة', 'Consultation'), body, bodyClass: 'luxe' });
}

function pPolicies(c) {
  const { T } = c;
  const S = [
    ['store', T('سياسة المتجر', 'Store policy'), [
      T('الطلب ليس حجزًا مؤكدًا. يصبح مؤكدًا بعد مراجعة الفريق وقبول عرض السعر وتسجيل العربون.', 'A request is not a confirmed booking. It is confirmed after team review, acceptance of the quotation and the deposit being recorded.'),
      T('الأسعار المنشورة تجريبية وقابلة للتغيير. السعر النهائي يُكتب في عرض السعر.', 'Published prices are launch prices and may change. The final price is written in the quotation.'),
      T('الإلغاء واسترداد العربون وفق ما يُكتب في عرض السعر قبل أي دفع.', 'Cancellation and deposit refunds follow the quotation, written before any payment.'),
      T('تُفحص القطع عند التسليم والاستلام، ويُخصم أي تلف ناتج عن الاستخدام من التأمين بعد توضيحه لك.', 'Pieces are inspected at delivery and collection. Damage caused during use is deducted from the insurance after being explained to you.')]],
    ['platform', T('سياسة المنصة', 'Platform policy'), [
      T('الموقع لا يستقبل أي دفع ولا بيانات بطاقات.', 'The site takes no payment and no card data.'),
      T('نحفظ فقط ما يلزم لتنفيذ الطلب: الاسم والهاتف وتفاصيل المناسبة والعنوان.', 'We store only what is needed to fulfil the request: name, phone, event details and address.'),
      T('لا نبيع بياناتك ولا نشاركها إلا مع من يلزم للتوصيل والتركيب.', 'We do not sell your data and share it only with whoever is needed for delivery and installation.'),
      T('صور الألبومات الحالية مرجعية للإلهام، وليست أعمال الاستوديو، وستُستبدل.', 'The current album photos are inspiration references, not studio work, and will be replaced.')]],
  ];
  const body = phead('POLICIES', T('سياسة المتجر والمنصة', 'Store & platform policy'), T('نكتب الشروط بوضوح قبل أن تحتاجي إليها.', 'We write the terms clearly before you need them.')) +
    `<div class="wrap trust"><nav class="toc"><a href="#store">${T('سياسة المتجر', 'Store policy')}</a><a href="#platform">${T('سياسة المنصة', 'Platform policy')}</a><a href="/disputes">${T('حل النزاعات', 'Dispute resolution')}</a><a href="/trust">${T('الإيجار والتأمين والتوصيل', 'Rental, insurance, delivery')}</a><a href="/credits">${T('مصادر الصور', 'Photo credits')}</a></nav><div>${S.map(([id, t, ls]) => `<section id="${id}"><h2>${t}</h2><ul>${ls.map(x => `<li>${x}</li>`).join('')}</ul></section>`).join('')}<p class="fine">${T('هذه صيغة أولية يعتمدها الاستوديو قبل الإطلاق الرسمي.', 'This is a first draft the studio confirms before the official launch.')}</p></div></div>`;
  return layout(c, { title: T('السياسات', 'Policies'), body, bodyClass: 'luxe' });
}

function pDisputes(c) {
  const { T } = c;
  const st = [
    [T('تحدثي معنا أولًا', 'Talk to us first'), T('أخبرينا بالمشكلة برقم الطلب، وغالبًا نحلها في نفس اليوم.', 'Tell us the problem with your order reference. We usually fix it the same day.')],
    [T('شكوى مكتوبة', 'A written complaint'), T('أرسلي وصفًا وصورًا خلال 48 ساعة من التسليم أو الاستلام.', 'Send a description and photos within 48 hours of delivery or collection.')],
    [T('المراجعة', 'Review'), T('نراجع الحالة والصور وسجل الطلب ونرد خلال ثلاثة أيام عمل.', 'We review the case, photos and order record and reply within three working days.')],
    [T('الحل', 'Resolution'), T('إصلاح القطعة أو استبدالها أو خصم أو رد جزء من المبلغ، بحسب الحالة.', 'Repair, replacement, a discount or a partial refund, depending on the case.')],
    [T('إن لم نتفق', 'If we do not agree'), T('يمكن الاستعانة بوسيط محايد يتفق عليه الطرفان قبل أي إجراء آخر.', 'A neutral mediator agreed by both sides can be used before any other step.')],
  ];
  const body = phead('DISPUTE RESOLUTION', T('حل النزاعات', 'Dispute resolution'), T('خطوات واضحة وعادلة إن حدث خلاف.', 'Clear, fair steps if a disagreement happens.')) +
    `<div class="wrap"><ol class="journey">${st.map(([a, b], i) => `<li><span class="jn">0${i + 1}</span><span class="jline" aria-hidden="true"></span><div><h3>${a}</h3><p>${b}</p></div></li>`).join('')}</ol><p class="fine">${T('هذه صيغة أولية يعتمدها الاستوديو قبل الإطلاق الرسمي.', 'This is a first draft the studio confirms before the official launch.')}</p><div class="cta-row"><a class="btn btn-ghost" href="/track">${T('تتبعي طلبك', 'Track your order')}</a></div></div>`;
  return layout(c, { title: T('حل النزاعات', 'Disputes'), body, bodyClass: 'luxe' });
}

function pCredits(c) {
  const { T } = c;
  const body = phead('PHOTO CREDITS', T('مصادر الصور', 'Photo credits'), T('كل صورة على الموقع معلّمة: "مرجعية" أو "معاينة". كلها مؤقتة.', 'Every photo on the site is labelled: "reference" or "preview". All are temporary.')) +
    `<div class="wrap"><section><h2>${T('صور مرجعية', 'Reference photos')}</h2><p>${T('صور زهور ورقية عملاقة جمعتها صاحبة الاستوديو كمرجع للإلهام. ليست أعمال الاستوديو، وستُحذف عند وصول الألبوم الخاص.', 'Giant paper-flower photos the studio owner collected as inspiration. They are not studio work and will be removed when the studio own album arrives.')}</p></section>
<section><h2>${T('صور معاينة مجانية', 'Free preview stock')}</h2><p>${T('صور باقات وزفاف من ويكيميديا كومنز بترخيص CC0 أو ملكية عامة، للمعاينة فقط.', 'Bouquet and wedding photos from Wikimedia Commons under CC0 or public domain, for preview only.')}</p><ul class="cr">${CREDITS.map(x => `<li><img src="/assets/stock/${x.file}" alt="" loading="lazy"><span>${esc(x.title)}<br>${esc(x.author)} · ${esc(x.license)}<br><a href="${esc(x.page)}" rel="noopener">${T('الصفحة الأصلية', 'Source page')}</a></span></li>`).join('')}</ul></section></div>`;
  return layout(c, { title: T('مصادر الصور', 'Credits'), body, bodyClass: 'luxe' });
}

const LUXE = { THEMES, home: homeLux, flowers: pFlowers, occasions: pOccasions, story: pStory, catalog: pCatalog, work: pWork, partners: pPartners, custom: pCustom, consultation: pConsult, policies: pPolicies, disputes: pDisputes, credits: pCredits };

module.exports = { LUXE, ctx, layout, home: homeLux, collection, compare, product, pricing, howItWorks, journal, trust, faq, design, booking, success, track, notFound, productImages, money, wa, TYPES };

};
__defs["admin"]=function(module,exports,require){
'use strict';
const THEMES=[
 {
  "id": "sage",
  "ar": "حديقة المريمية",
  "en": "Sage Garden",
  "season": "spring",
  "paper": "#F7F4EC",
  "ink": "#2B3A30",
  "accent": "#5E7A60",
  "accent2": "#C9A89B",
  "band": "#A9B58F",
  "dark": "#2E4034"
 },
 {
  "id": "blush",
  "ar": "فاوانيا وردية",
  "en": "Blush Peony",
  "season": "spring",
  "paper": "#FBF3F0",
  "ink": "#4A2B33",
  "accent": "#B9657A",
  "accent2": "#E8B9B0",
  "band": "#E9C6C3",
  "dark": "#5A2D3B"
 },
 {
  "id": "hydrangea",
  "ar": "هيدرانجيا بنفسجية",
  "en": "Lilac Hydrangea",
  "season": "spring",
  "paper": "#F6F3F8",
  "ink": "#35304A",
  "accent": "#7B63A8",
  "accent2": "#BFA9D6",
  "band": "#CFC3E3",
  "dark": "#3D3359"
 },
 {
  "id": "lily",
  "ar": "زنبق الشروق",
  "en": "Lily Sunrise",
  "season": "summer",
  "paper": "#FFF6EC",
  "ink": "#4A3027",
  "accent": "#D9774F",
  "accent2": "#F2B98F",
  "band": "#F4C9A8",
  "dark": "#5B3326"
 },
 {
  "id": "dahlia",
  "ar": "داليا ذهبية",
  "en": "Golden Dahlia",
  "season": "summer",
  "paper": "#FFFAEB",
  "ink": "#3E3414",
  "accent": "#B8860B",
  "accent2": "#E7C04F",
  "band": "#EBD37A",
  "dark": "#4A3C10"
 },
 {
  "id": "poppy",
  "ar": "خشخاش الشمس",
  "en": "Sun Poppy",
  "season": "summer",
  "paper": "#FFF7EE",
  "ink": "#3D2A1E",
  "accent": "#D9531E",
  "accent2": "#F0A04B",
  "band": "#F3B77A",
  "dark": "#4A2412"
 },
 {
  "id": "crimson",
  "ar": "قرمزي الخريف",
  "en": "Autumn Crimson",
  "season": "autumn",
  "paper": "#FAF1EC",
  "ink": "#3B1F1C",
  "accent": "#A52A2A",
  "accent2": "#D98B6A",
  "band": "#D9A48F",
  "dark": "#4A1C1C"
 },
 {
  "id": "rust",
  "ar": "فاوانيا الصدأ",
  "en": "Rust Peony",
  "season": "autumn",
  "paper": "#FBF2E8",
  "ink": "#43291A",
  "accent": "#B5601F",
  "accent2": "#E0A15F",
  "band": "#E3B98A",
  "dark": "#4D2D14"
 },
 {
  "id": "plum",
  "ar": "غسق الخوخ الأرجواني",
  "en": "Plum Dusk",
  "season": "autumn",
  "paper": "#F7F0F5",
  "ink": "#3A2236",
  "accent": "#7F3F7A",
  "accent2": "#C28BBC",
  "band": "#D3B0CE",
  "dark": "#4A2548"
 },
 {
  "id": "wine",
  "ar": "كاميليا الشتاء",
  "en": "Winter Camellia",
  "season": "winter",
  "paper": "#F7EFEF",
  "ink": "#2F1A1D",
  "accent": "#7A1F34",
  "accent2": "#C98A96",
  "band": "#D7AAB2",
  "dark": "#3F1420"
 },
 {
  "id": "orchid",
  "ar": "أوركيد ثلجي",
  "en": "Snow Orchid",
  "season": "winter",
  "paper": "#FAFAF8",
  "ink": "#26282B",
  "accent": "#6D6A75",
  "accent2": "#C7B8A3",
  "band": "#DAD6CF",
  "dark": "#2C2E33"
 },
 {
  "id": "rose",
  "ar": "ندى الورد",
  "en": "Rose Dew",
  "season": "winter",
  "paper": "#FBF1F1",
  "ink": "#3A1218",
  "accent": "#B3133D",
  "accent2": "#E58BA0",
  "band": "#E8B5BF",
  "dark": "#4A0F1E"
 }
];
const TEXTS=[["المجموعة","Collection"],["المناسبات","Occasions"],["موسوعة الورد","Flowers"],["الألبومات","Albums"],["قصتنا","Story"],["تصميم خاص","Bespoke"],["الأسعار","Pricing"],["استشارة","Consultation"],["أزهار دِثَار","Azhar Dithar"],["أزهار دِثَار | ورود عملاقة للإيجار وتنسيق المناسبات","Azhar Dithar | Giant floral art rentals & event styling"],["ورود عملاقة مصنوعة يدوياً من ورق كريب إيطالي وفوم EVA للإيجار في القاهرة والجيزة، مع تصميم مخصص وتنسيق للمناسبات.","Handmade giant flowers from Italian crepe paper and EVA foam, available to rent in Cairo and Giza, with bespoke design and event styling."],["انتقلي إلى المحتوى","Skip to content"],["التنقل الرئيسي","Main navigation"],["تتبعي طلبك","Track order"],["سلة الحجز","Booking basket"],["احجزي الآن","Book now"],["القائمة","Menu"],["نصنع للّحظات أزهاراً لا تُنسى.","We make flowers for moments you will not forget."],["استكشفي","Explore"],["الأسئلة الشائعة","FAQ"],["أعمالنا","Our work"],["شركاؤنا","Partners"],["سياسة المتجر والمنصة","Store & platform policy"],["حل النزاعات","Dispute resolution"],["الإيجار والتأمين","Rental & insurance"],["مصادر الصور","Photo credits"],["نخدم","We serve"],["القاهرة الكبرى، مصر","Greater Cairo, Egypt"],["مرحباً أزهار دِثَار، أريد الاستفسار عن الحجز.","Hello Azhar Dithar, I would like to ask about a booking."],["واتساب","WhatsApp"],["الحجز طلب يخضع لمراجعة الفريق ولا يتم الدفع إلكترونياً.","A booking is a request reviewed by our team. No online payment is taken."],["حجز سريع","Quick booking"],["مرحباً أزهار دِثَار، أحتاج مساعدة في الحجز.","Hello Azhar Dithar, I need help with a booking."],["غير متاح حالياً","Currently unavailable"],["متاح في تاريخك","Available on your dates"],["محجوز في هذا التاريخ","Reserved on these dates"],["اختاري التاريخ للتحقق من التوفر","Pick a date to check availability"],["تصميم تجريبي","Sample design"],["سم","cm"],["عرض التفاصيل","View details"],["احجزي هذا التصميم","Book this design"],["قارني","Compare"],["اكتشفي التصاميم","Discover the designs"],["اختاري الورود","Choose your flowers"],["حددي موعد المناسبة","Set the event date"],["أرسلي طلب الحجز","Send your request"],["نستكمل معك التفاصيل والتسعير","We confirm details and pricing"],["تأكيد الحجز والعربون","Confirmation and deposit"],["التجهيز والتوصيل","Preparation and delivery"],["الاستلام بعد المناسبة","Collection after the event"],["وردة عملاقة في مساحة معمارية بأقواس","A giant rose in an arched architectural space"],["تأجير ورود عملاقة وتنسيق مناسبات","Giant floral art rental & event styling"],["ليست مجرد أزهار...<br><em>إنها تفاصيل تصنع ذاكرة.</em>","Not just flowers…<br><em>details that make a memory.</em>"],["اكتشفي مجموعتنا","Discover our collection"],["صممي تجربتك","Design your experience"],["صناعة يدوية من ورق كريب إيطالي وفوم EVA","Handmade from Italian crepe paper and EVA foam"],["هياكل معدنية وقواعد قابلة للفك والنقل","Metal frames and detachable, portable bases"],["ارتفاعات تصل إلى مترين","Heights up to two metres"],["الطلب لا يصبح حجزاً إلا بتأكيد الفريق","A request becomes a booking only when our team confirms"],["المجموعة المختارة","Featured collection"],["قطع تقف وحدها","Pieces that stand alone"],["كل تصميم صُنع ليكون عنصراً مركزياً في المكان.","Each design is made to be the focal point of a space."],["عرض المجموعة كاملة","See the full collection"],["طريقة عملنا","How we work"],["من الورق إلى الحضور","From paper to presence"],["نصنع كل وردة يدوياً من ورق كريب إيطالي وفوم EVA، ونثبّتها على هيكل معدني بقاعدة قابلة للفك، لتصل إلى مكان مناسبتك وتُركَّب بسهولة وتعود بعدها إلينا.","Each flower is handmade from Italian crepe paper and EVA foam, mounted on a metal frame with a detachable base, so it arrives at your venue, goes up easily and comes back to us afterwards."],["التصميم","Design"],["نرسم الشكل واللون والمقاس","Shape, colour and size are drawn up"],["الصناعة اليدوية","Handcraft"],["طيّ وتشكيل البتلات واحدة واحدة","Petals folded and shaped one by one"],["الهيكل","Frame"],["هيكل معدني وقاعدة تُفك للنقل","A metal frame and a base that comes apart for transport"],["التسليم","Delivery"],["توصيل وتركيب عند الطلب","Delivery and installation on request"],["الأكثر طلباً","Most requested"],["اختيارات العميلات","Client favourites"],["الترتيب يعتمد على طلبات الحجز المسجلة في النظام.","Ranked by the booking requests recorded in the system."],["مناسبات نصنع لها الأزهار","Occasions we make flowers for"],["صممي وردتك بنفسك","Design your own flowers"],["اختاري المناسبة والألوان والارتفاع والخدمة في سبع خطوات، وتصلك ملخصاً بالتقدير المبدئي. ما يحتاج تقييماً يدوياً لا نعطيه سعراً نهائياً.","Choose the occasion, colours, height and service in seven steps and get a summary with an indicative estimate. Anything that needs a manual assessment never gets a final price."],["ابدئي التصميم","Start designing"],["المناسبة","Occasion"],["الورود","Flowers"],["الألوان","Colours"],["المقاس","Size"],["الخدمة","Service"],["الإلهام","Inspiration"],["الملخص","Summary"],["كيف تتم عملية التأجير؟","How does renting work?"],["ثمان خطوات واضحة","Eight clear steps"],["التفاصيل","Details"],["صور من الأعمال","From our work"],["نضيف هنا صور المناسبات الحقيقية بعد تنفيذها. لا نعرض صوراً لا تخصنا.","Real photos from our events will be added here after each one. We do not show images that are not ours."],["شهادات العميلات","Client words"],["ما قالته عميلاتنا","What clients said"],["مناسبتك تستحق","Your occasion deserves it"],["احجزي موعدك الآن","Reserve your date now"],["أرسلي طلبك، ونراجع التوفر والتفاصيل ونعود إليك بعرض سعر.","Send your request. We check availability and details and come back with a quotation."],["ابدئي طلب الحجز","Start a booking request"],["الكل","All"],["المجموعة","The Collection"],["تصاميم تجريبية قابلة للاستبدال بصور ومخزون حقيقي من لوحة الإدارة. التوفر يُحسب من قاعدة الحجوزات.","Sample designs, replaced with real photos and stock from the admin panel. Availability is calculated from the booking database."],["تصفية المنتجات","Filter products"],["اللون","Colour"],["نوع الزهرة","Flower"],["الارتفاع","Height"],["السعر","Price"],["تاريخ المناسبة","Event date"],["الترتيب","Sort"],["تطبيق","Apply"],["مسح","Reset"],["لا توجد تصاميم تطابق هذه التصفية.","No designs match these filters."],["عرض الكل","Show all"],["صممي وردتك الخاصة","Design your own"],["قارني المختار","Compare selected"],["إلغاء","Clear"],["تصفحي ورود دِثَار العملاقة للإيجار حسب اللون والنوع والارتفاع والمناسبة والسعر.","Browse Dithar giant flowers for rental by colour, type, height, occasion and price."],["الصورة","Image"],["الاسم","Name"],["القطر","Diameter"],["الخامات","Materials"],["سعر الإيجار","Rental price"],["مدة الإيجار","Rental period"],["يوم","day(s)"],["التوفر","Availability"],["مقارنة التصميمين","Compare designs"],["اختاري تصميمين من المجموعة للمقارنة.","Pick two designs from the collection to compare."],["إلى المجموعة","To the collection"],["مقارنة","Compare"],["القاعدة والهيكل","Base & frame"],["متطلبات المكان","Venue requirements"],["الاستخدام","Use"],["التوصيل والتركيب","Delivery & installation"],["احجزي هذه الوردة","Book this flower"],["الرئيسية","Home"],["تكبير الصورة","Zoom image"],["صورة","Image"],["الرسومات توضيحية مؤقتة حتى تُرفع صور حقيقية من لوحة الإدارة.","Illustrations are temporary until real photos are uploaded from the admin panel."],["التوصيل والتركيب والتأمين المسترد لا تدخل في هذا السعر.","Delivery, installation and refundable insurance are not included in this price."],["الألوان المتاحة","Available colours"],["تحققي من التوفر","Check availability"],["اختاري التاريخ للتحقق من التوفر.","Pick a date to check availability."],["هذا التصميم غير متاح حالياً.","This design is currently unavailable."],["الطلب لا يصبح حجزاً مؤكداً إلا بعد مراجعة الفريق.","The request is a confirmed booking only after our team reviews it."],["يمكن تنسيقها مع","Pairs well with"],["عرض الصورة","Image viewer"],["إغلاق","Close"],["الباقات والأسعار","Packages & pricing"],["أسعار إطلاق تجريبية قابلة للتغيير. ما يشمله كل سعر وما لا يشمله مكتوب أمامك.","Launch prices, subject to change. What each price includes and excludes is written out below."],["يشمل","Includes"],["لا يشمل","Does not include"],["اختاري هذه الباقة","Choose this package"],["التوصيل والتركيب والتأمين","Delivery, installation and insurance"],["تظهر هذه البنود في عرض السعر بعد مراجعة موقعك وموعدك.","These items appear in your quotation after we review your location and date."],["شروط الإيجار والتأمين والإلغاء","Rental, insurance and cancellation terms"],["الباقات والأسعار","Pricing"],["تصفحي المجموعة وقارني بين تصميمين.","Browse the collection and compare two designs."],["أضيفي ما يعجبك إلى سلة الحجز أو صممي طلباً خاصاً.","Add favourites to your basket or build a bespoke request."],["نتحقق من التوفر من سجل الحجوزات المؤكدة.","We check availability against confirmed bookings."],["تحصلين على رقم مرجعي. الطلب لا يعد حجزاً مؤكداً بعد.","You get a reference number. The request is not yet a confirmed booking."],["نستكمل معك التفاصيل والتسعير","We complete details and pricing"],["نراجع المكان والتوصيل والتركيب ونرسل عرض سعر.","We review the venue, delivery and installation and send a quotation."],["بعد قبولك العرض وتسجيل العربون يصبح الحجز مؤكداً.","Once you accept the quotation and the deposit is recorded, the booking is confirmed."],["نجهز القطع ونوصلها في الموعد المتفق عليه.","We prepare the pieces and deliver at the agreed time."],["الاستلام بعد انتهاء المناسبة","Collection after the event"],["نستلم القطع بعد الفحص ونرد التأمين المسترد وفق الشروط.","We collect and inspect the pieces and return the refundable insurance per the terms."],["تتبعي طلبك","Track your order"],["كيف يتم الحجز","How it works"],["المعرض والمجلة","Gallery & Journal"],["مساحة لصور أعمالنا الحقيقية ومشروعاتنا.","A space for the real photos of our work and projects."],["التصنيفات","Categories"],["لم تُنشر أعمال بعد. سنضيف هنا الصور الحقيقية فقط بعد تنفيذ كل مناسبة.","No work published yet. Only real photos are added here, after each event."],["المعرض","Journal"],["جودة الخامات","Materials & build"],["كل قطعة مصنوعة يدوياً من ورق كريب إيطالي وفوم EVA فوق هيكل معدني. لكل تصميم قاعدة قابلة للفك لتسهيل النقل.","Every piece is handmade from Italian crepe paper and EVA foam on a metal frame. Each design has a detachable base for easier transport."],["طريقة العناية بالورود","Care"],["القطع من الورق والفوم، لذلك نوصي بإبعادها عن اللهب والشموع ومصادر الحرارة، وعن الماء والرطوبة والمطر، وعن الشمس المباشرة لفترات طويلة. لا تحمّلي الوردة أو تسندي عليها.","The pieces are paper and foam, so please keep them away from flames, candles and heat sources, from water, damp and rain, and from long direct sun. Do not lean on or hang things from the flower."],["شروط الإيجار","Rental terms"],["تُحدد مدة الإيجار لكل تصميم في صفحته. يُؤكد الحجز بعد مراجعة الفريق وقبول عرض السعر وتسجيل العربون. أوقات التسليم والاستلام تُتفق عليها في عرض السعر.","The rental period is stated on each design page. A booking is confirmed after team review, acceptance of the quotation and recording of the deposit. Delivery and collection times are agreed in the quotation."],["التأمين المسترد","Refundable insurance"],["يُحدد مبلغ التأمين في عرض السعر، ويُرد بعد استلام القطع وفحصها وفق شروط التلف والفقد.","The insurance amount is stated in the quotation and is returned after the pieces are collected and inspected, subject to the damage and loss terms."],["سياسة الإلغاء","Cancellation policy"],["شروط الإلغاء واسترداد العربون تُذكر في عرض السعر قبل دفع أي مبلغ، حتى تكون واضحة قبل التأكيد.","Cancellation and deposit terms are written in the quotation before any payment, so they are clear before you confirm."],["التلف والفقد","Damage & loss"],["تُفحص القطع عند التسليم وعند الاستلام. التلف أو الفقد الناتج عن الاستخدام يُخصم من التأمين وفق تقدير الفريق، ويُوضح لكِ.","Pieces are inspected at delivery and at collection. Damage or loss caused during use is deducted from the insurance as assessed by our team, and explained to you."],["التوصيل والاستلام","Delivery & collection"],["المناطق التي نخدمها","Areas we serve"],["الشروط والثقة","Policies & trust"],["الشروط والثقة","Policies"],["هل الطلب يعني أن الحجز تأكد؟","Does sending a request confirm my booking?"],["لا. الطلب ينتظر مراجعة الفريق، ويصبح الحجز مؤكداً بعد عرض السعر وتسجيل العربون.","No. The request waits for our team to review it. It becomes confirmed after the quotation and the deposit."],["هل أدفع عبر الموقع؟","Do I pay on the website?"],["لا. لا يوجد دفع إلكتروني ولا نحفظ بيانات بطاقات. تفاصيل العربون تصلك مع عرض السعر.","No. There is no online payment and we never store card details. Deposit details come with your quotation."],["كيف أعرف أن التصميم متاح في موعدي؟","How do I know a design is free on my date?"],["اختاري التاريخ في المجموعة أو في صفحة التصميم، فنقارنه بسجل الحجوزات المؤكدة.","Choose the date on the collection or design page and we compare it with confirmed bookings."],["هل الأسعار تشمل التوصيل؟","Do prices include delivery?"],["لا. التوصيل والتركيب والتأمين تُحسب بصورة منفصلة حسب الطلب.","No. Delivery, installation and insurance are priced separately per order."],["هل أستطيع طلب لون أو مقاس غير موجود؟","Can I ask for a colour or size not listed?"],["نعم من صفحة صمّمي وردتك. هذه الطلبات تحتاج تقييماً يدوياً ولا يظهر لها سعر نهائي مسبقاً.","Yes, from the design page. These requests need a manual assessment and have no final price up front."],["هل يمكن استخدام الورود في الخارج؟","Can the flowers be used outdoors?"],["الاستخدام الداخلي هو الأصل. الاستخدام الخارجي يُراجَع مع الفريق لكل تصميم قبل التأكيد.","Indoor use is the default. Outdoor use is reviewed with our team per design before confirmation."],["كيف أتابع طلبي؟","How do I follow my order?"],["من صفحة تتبع الطلب بالرقم المرجعي ورقم الجوال المستخدم في الطلب.","On the tracking page with your reference number and the mobile number used in the request."],["ما بياناتي التي تُحفظ؟","What data do you keep?"],["الاسم والجوال والتفاصيل اللازمة للحجز والصور المرجعية التي ترفعينها، وتظهر للإدارة فقط. لا نستخدم أدوات تتبع إعلانية.","Your name, mobile, booking details and any reference images you upload, visible to our team only. We use no advertising trackers."],["الأسئلة الشائعة","Frequently asked questions"],["الخدمات","Services"],["صمّمي وردتك","Design your flowers"],["سبع خطوات لتكوين طلبك. ما يحتاج تقييماً يدوياً لن نعطيه سعراً نهائياً.","Seven steps to shape your request. Anything that needs a manual assessment never gets a final price."],["يتطلب المصمم تفعيل JavaScript. يمكنك استخدام صفحة الحجز العادية.","The designer needs JavaScript. You can use the regular booking page instead."],["صفحة الحجز","Booking page"],["تقدم الخطوات","Progress"],["الخطوة 1: اختاري المناسبة","Step 1: Choose the occasion"],["الخطوة 2: اختاري الورود","Step 2: Choose the flowers"],["وردة واحدة","One flower"],["ثلاث وردات","Three flowers"],["مجموعة مخصصة","Custom group"],["تحتاج تقييماً يدوياً","Needs manual assessment"],["فئة الثلاث وردات","Tier for three flowers"],["ثلاثية دِثَار","Dithar Trio"],["دِثَار الفاخرة","Dithar Luxe"],["عدد الورود التقريبي","Approximate number of flowers"],["الخطوة 3: اختاري الألوان","Step 3: Choose the colours"],["صفي الألوان التي تريدينها","Describe the colours you want"],["الخطوة 4: حددي المقاس أو الارتفاع","Step 4: Set the size or height"],["الارتفاع المطلوب (سم)","Required height (cm)"],["أو اكتبيه بالسنتيمتر","Or type it in centimetres"],["مجموعتنا تصل إلى 200 سم. ما يزيد على ذلك يحتاج تقييماً يدوياً. اذكري المقاسات الأخرى في الملاحظات.","Our collection goes up to 200 cm. Anything taller needs a manual assessment. Mention other dimensions in the notes."],["الخطوة 5: اختاري الخدمات","Step 5: Choose the services"],["الخطوة 6: ملاحظاتك وصورة مرجعية","Step 6: Notes and a reference image"],["ملاحظاتك","Your notes"],["ارفعي صورة مرجعية (اختياري)","Upload a reference image (optional)"],["حتى 3 صور، 4 ميجا لكل صورة. تظهر للإدارة فقط.","Up to 3 images, 4 MB each. Visible to our team only."],["الخطوة 7: ملخص الطلب والسعر التقديري","Step 7: Summary and indicative estimate"],["بياناتك وموعدك","Your details and date"],["بإرسال الطلب توافقين على استخدام بياناتك للرد على طلبك فقط. الطلب ليس حجزاً مؤكداً.","By sending, you agree we use your details only to reply to your request. It is not a confirmed booking."],["السابق","Back"],["التالي","Next"],["أرسلي طلب الحجز","Send booking request"],["صممي وردتك العملاقة خطوة بخطوة: المناسبة، الألوان، الارتفاع، والخدمات.","Design your giant flower step by step: occasion, colours, height and services."],["الاسم","Full name"],["رقم الهاتف (واتساب)","Mobile (WhatsApp)"],["البريد الإلكتروني (اختياري)","Email (optional)"],["وقت بداية المناسبة","Event start time"],["وقت انتهاء الإيجار","Rental end time"],["تاريخ الاستلام (إن اختلف)","Collection date (if different)"],["المنطقة","Area"],["العنوان","Address"],["الميزانية التقريبية (اختياري)","Approximate budget (optional)"],["طلب حجز","Booking request"],["أرسلي الطلب ونراجع التوفر والتفاصيل. الطلب ليس حجزاً مؤكداً ولا يوجد دفع إلكتروني.","Send the request and we review availability and details. It is not a confirmed booking and there is no online payment."],["يتطلب إرسال الطلب تفعيل JavaScript. تواصلي معنا عبر واتساب.","Sending requires JavaScript. Contact us on WhatsApp."],["المناسبة والتاريخ","Occasion and date"],["نوع المناسبة","Occasion"],["اختاري","Choose"],["التصاميم والكميات","Designs and quantities"],["بعد اختيار التاريخ نتحقق من توفر كل تصميم من سجل الحجوزات المؤكدة.","After you pick a date we check each design against confirmed bookings."],["اختاري التاريخ للتحقق","Pick a date to check"],["الكمية","Quantity"],["لا توجد تصاميم متاحة حالياً. استخدمي صمّمي وردتك.","No designs are available right now. Use the design tool."],["الألوان المطلوبة","Colours"],["الخدمات والملاحظات","Services and notes"],["ملاحظات","Notes"],["صور مرجعية (اختياري)","Reference images (optional)"],["ملخص","Summary"],["ملخص الطلب","Request summary"],["لم تُضف تصاميم بعد","No designs added yet"],["التوصيل والتركيب والتأمين غير مشمولة.","Delivery, installation and insurance are not included."],["بإرسال الطلب توافقين على استخدام بياناتك للرد على طلبك فقط.","By sending, you agree we use your details only to reply to your request."],["تم استلام طلبك","Request received"],["شكراً لكِ","Thank you"],["رقمك المرجعي","Your reference"],["طلبك الآن بانتظار مراجعة الفريق وليس حجزاً مؤكداً. سنتواصل معك لاستكمال التفاصيل والتسعير. احتفظي بالرقم المرجعي لتتبع الحالة.","Your request is awaiting team review and is not a confirmed booking. We will contact you to complete details and pricing. Keep the reference number to track its status."],["أرسلي الملخص عبر واتساب","Send summary via WhatsApp"],["رقم واتساب غير مُعد بعد. انسخي الملخص واحتفظي به.","WhatsApp number is not set up yet. Copy the summary and keep it."],["نسخ الملخص","Copy summary"],["طباعة","Print"],["تتبعي الطلب","Track the order"],["تم استلام الطلب","Request received"],["لم نجد طلباً بهذه البيانات. تأكدي من الرقم المرجعي ورقم الجوال.","We could not find a request with these details. Check the reference and mobile number."],["محاولات كثيرة. انتظري قليلاً.","Too many attempts. Please wait a while."],["مراحل الطلب","Order stages"],["التاريخ","Date"],["المنتجات","Items"],["عرض السعر","Quotation"],["العربون المطلوب","Deposit"],["تم تسجيله","recorded"],["لم يُسجل بعد","not yet recorded"],["توصيل","Delivery"],["تركيب","Installation"],["سجل الحالة","Status history"],["الرقم المرجعي","Reference number"],["رقم الجوال المستخدم في الطلب","Mobile number used in the request"],["عرض الحالة","Show status"],["تتبع الطلب","Track order"],["الصفحة غير موجودة","Page not found"],["ربما انتقلت الصفحة أو أُزيل التصميم.","The page may have moved or the design was removed."],["تأجير الزهور العملاقة","Giant flower rental"],["قطع جاهزة بارتفاعات حتى مترين، بقواعد قابلة للفك، تصل إلى مكانك وتعود بعد مناسبتك.","Ready pieces up to two metres tall, with detachable bases, delivered to your venue and collected after your event."],["تصميم خاص","Bespoke design"],["نرسم زهرتك: النوع واللون والمقاس، للبيع أو للصالونات أو البلكونات أو كهدية.","We draw your flower: type, colour and size, for sale, salons, balconies or as a gift."],["تنسيق المناسبات","Event styling"],["خلفيات وممرات ومداخل وركن صور، بتنسيق متكامل من التصميم إلى التركيب.","Backdrops, aisles, entrances and photo corners, styled from design to installation."],["استوديو الزهور الورقية العملاقة","Giant paper-flower atelier"],["حيث تصبح الأزهار فنًّا","Where flowers become art"],["ورود عملاقة مصنوعة يدويًا من ورق الكريب الإيطالي، لمناسباتك في القاهرة والجيزة.","Giant handmade flowers from Italian crepe paper, for your occasions in Cairo and Giza."],["احجزي استشارة","Book a consultation"],["تصفحي الألبومات","Browse albums"],["ورق كريب إيطالي وفوم EVA","Italian crepe paper and EVA foam"],["هياكل معدنية وقواعد قابلة للفك","Metal frames and detachable bases"],["لا ذبول ولا موسم","No wilting, no season"],["عن الاستوديو","About the atelier"],["زهور تشكّل إحساس اليوم، لا شكله فقط","Flowers that shape how the day feels, not just how it looks"],["نبدأ من ورقة ونصل إلى زهرة بحجم الإنسان. كل قطعة تُطوى وتُشكَّل بتلةً بتلة بيد الاستوديو.","We start from a sheet of paper and arrive at a bloom the size of a person. Every piece is folded and shaped petal by petal by the atelier."],["قصتنا","Our story"],["ما نقدمه","What we offer"],["ثلاث طرق لتزيين لحظتك","Three ways to dress your moment"],["اعرفي أكثر","Learn more"],["خشخاش أبيض","White poppy"],["بصمتنا","Our signature"],["حيث تصنع الأزهار حضورًا","Where flowers make a statement"],["قطعة واحدة كبيرة تكفي لتتحول الزاوية إلى مشهد.","One large piece is enough to turn a corner into a scene."],["موسوعة الورد","Flower encyclopedia"],["زنبق أحمر","Red lily"],["الخطوة الأولى","The first step"],["استفسار واستشارة أولية","Inquire and initial consultation"],["أخبرينا عن مناسبتك، ونرد بتصور مبدئي وتقدير للتكلفة، دون أي التزام.","Tell us about your event and we reply with an initial concept and a cost estimate, with no commitment."],["احجزي استشارتك","Book your consultation"],["تنسيق حديقة","Garden styling"],["خدمة كاملة","Full service"],["تنسيق مناسبات متكامل","Full-service event styling"],["من الفكرة إلى التركيب والاستلام: نصمم ونصنع ونوصل ونركّب، وأنتِ تستمتعين بمناسبتك.","From idea to installation and collection: we design, make, deliver and install, while you enjoy your event."],["المناسبات والأنماط","Occasions and styles"],["من الكتالوج","From the catalogue"],["زهور ورقية عملاقة","Giant paper flowers"],["كل الألبومات","All albums"],["المجموعة","The collection"],["قطع جاهزة للإيجار","Pieces ready to rent"],["أمثلة بأسعار تجريبية. الصور الحالية رسومات توضيحية حتى يضيف الاستوديو صوره.","Sample pieces at launch prices. Current images are illustrations until the atelier adds its photos."],["المجموعة كاملة","Full collection"],["كل زهرة ولها سبب","Every flower has a reason"],["كل الزهور","All flowers"],["ماذا نضيف لكل مناسبة","What we add to every occasion"],["احكي لنا قصتك","Tell us your story"],["الزفاف يحتاج الارتفاع والمشهد، والافتتاح يحتاج الهوية، وعيد الميلاد يحتاج المرح. نضيف ما ينقص المكان.","A wedding needs height and scene, an opening needs identity, a birthday needs play. We add what the place is missing."],["اقرئي المزيد","Read more"],["فاوانيا وردية","Pink peony"],["خشخاش أصفر","Yellow poppy"],["زهور لكل مناسبة","Flowers for every occasion"],["نبني شبكة شركاء","Building a partner network"],["قاعات","Venues"],["مصورون","Photographers"],["منسقو مناسبات","Planners"],["علامات","Brands"],["صالونات","Salons"],["قريبًا","Coming"],["ابدئي الحكاية","Begin the story"],["استشارة قصيرة، وتصور واضح لمناسبتك","A short consultation, a clear picture of your event"],["أو ابدئي طلب حجز","or start a booking request"],["لماذا تختارينها؟","Why choose it?"],["كل زهرة نصنعها بالألوان التي تناسبها، مع سبب اختيارها. الألوان قابلة للتعديل في التصميم الخاص.","Every flower we make, in the colours that suit it, with the reason to choose it. Colours are adjustable in bespoke design."],["الصور المرجعية للشكل العام فقط. تصاميم الاستوديو تُضاف مع أول ألبوم.","Reference photos show the general look only. The studio own designs are added with the first album."],["صممي بالزهور التي اخترتِ","Design with your flowers"],["مناسبات وأنماط تنسيق","Occasions & arrangement styles"],["اختاري المناسبة ثم النمط. وما لا تجدينه هنا نصممه لكِ.","Pick the occasion, then the style. Anything you do not find here we design for you."],["خمس عشرة مناسبة","Fifteen occasions"],["صممي لهذه المناسبة","Design for this occasion"],["أنماط التنسيق","Arrangement styles"],["عشرة أنماط","Ten styles"],["الزفاف والخطوبة","Weddings & engagements"],["نضيف الارتفاع والمشهد: أقواس وممرات وخلفية تحمل الصور.","We add height and scene: arches, aisles and a backdrop that carries the photos."],["الافتتاحات والعلامات","Openings & brands"],["نضيف الهوية: ألوان العلامة وقطعة تتحول إلى توقيع المكان.","We add identity: the brand colours and a piece that becomes the signature of the place."],["الأعياد والمناسبات العائلية","Birthdays & family occasions"],["نضيف الدفء والمرح وركن صور يريده الجميع.","We add warmth, play and a photo corner everyone wants."],["البيوت والبلكونات","Homes & balconies"],["نضيف قطعة تبقى بلا ري ولا ذبول.","We add a piece that stays with no watering and no wilting."],["قصتنا: لماذا الورد؟","Our story: why flowers?"],["الورد لغة لا تحتاج ترجمة.","Flowers are a language that needs no translation."],["من الورقة إلى الحضور","From paper to presence"],["بدأنا من سؤال بسيط: لماذا يذبل أجمل ما في المناسبة بعد يومين؟ فاخترنا الورق. ورق كريب إيطالي نطويه ونشكله بتلة بتلة، وفوم EVA للأوراق والتفاصيل، على هيكل معدني بقاعدة تفك للنقل.","We started from a simple question: why does the most beautiful part of an event wilt in two days? So we chose paper. Italian crepe paper folded and shaped petal by petal, EVA foam for leaves and details, on a metal frame with a base that comes apart for transport."],["وبالنسبة للورد تحديدًا، هو الزهرة التي يفهمها الجميع: حب وفخامة وبدايات. وحولها نبني الباقة الكاملة: الفاوانيا والخشخاش والزنبق والداليا وغيرها.","And the rose in particular is the flower everyone understands: love, luxury and beginnings. Around it we build the full palette: peonies, poppies, lilies, dahlias and more."],["فاوانيا عنابية","Burgundy peonies"],["ماذا نضيف لكل مناسبة؟","What we add to each occasion"],["نضيف ما ينقص المكان","We add what the place is missing"],["الكتالوج والألبومات","Catalogue & albums"],["ألبومات حسب نوع الزهرة والتركيب. الصور الحالية مرجعية وتُستبدل بأعمال الاستوديو.","Albums by flower type and installation. Current photos are references and will be replaced by the studio own work."],["ألبوم","Album"],["أعمالنا المنجزة","Our completed work"],["هنا تُنشر أعمالنا الحقيقية مع تاريخها ونوع مناسبتها، بعد موافقة أصحابها.","Our real work is published here with its date and occasion type, with the clients consent."],["سيُضاف أول ألبوم قريبًا.","The first album is coming soon."],["لا نعرض هنا أعمالًا لم ننفذها. إلى أن تصل صور الاستوديو، شاهدي ألبومات الإلهام المرجعية.","We do not show work we have not done. Until the studio photos arrive, see the reference inspiration albums."],["ألبومات الإلهام","Inspiration albums"],["صورة مرجعية","Reference"],["الصور أعلاه مرجعية للإلهام وليست أعمال الاستوديو، وستُستبدل.","The images above are inspiration references, not studio work, and will be replaced."],["قاعات الأفراح","Wedding venues"],["المصورون","Photographers"],["منسقو المناسبات","Event planners"],["المحلات والعلامات","Shops & brands"],["شركاؤنا","Our partners"],["نبني شبكة من القاعات والمصورين والمنسقين نعمل معهم.","We are building a network of venues, photographers and planners to work with."],["مكان شريك قادم","Partner slot, coming"],["لم نعلن عن شركاء بعد، وسيُكتب اسم كل شريك هنا بعد الاتفاق معه.","No partners are announced yet. Each partner name will be added here after we agree with them."],["تقدمي كشريك","Become a partner"],["للبيع","For sale"],["قطعة تُصنع لك وتبقى ملكك: لغرفة أو واجهة أو هدية.","A piece made for you to keep: for a room, a window or a gift."],["للصالونات والمحلات","For salons & shops"],["واجهة أو ركن استقبال بهويتك وألوانك.","A frontage or reception corner in your identity and colours."],["للبلكونات والمنازل","For balconies & homes"],["زهور لا تحتاج ريّاً ولا تتأثر بالموسم.","Flowers that need no watering and ignore the season."],["للهدايا","As gifts"],["زهرة ورقية بحجم يملأ الغرفة، هدية لا تذبل.","A paper bloom sized to fill a room, a gift that never wilts."],["التصميم الخاص","Bespoke design"],["أخبرينا ما تتخيلين ونرسمه ونصنعه.","Tell us what you imagine and we draw and make it."],["ما يحتاج تقييمًا يدويًا (مقاس خاص أو ألوان خاصة أو تركيب) لا نعطيه سعرًا نهائيًا قبل المراجعة.","Anything that needs manual assessment (special size, colours or installation) gets no final price before review."],["أو احجزي استشارة","or book a consultation"],["تخبرينا بالمناسبة والموعد والمكان.","You tell us the occasion, date and venue."],["نراجع الأفكار والألوان والمقاسات معك.","We go through ideas, colours and sizes with you."],["نرسل تصورًا مبدئيًا وتقديرًا للتكلفة.","We send an initial concept and a cost estimate."],["تقررين، ولا التزام قبل عرض السعر.","You decide, with no commitment before the quotation."],["جلسة قصيرة نتعرف فيها على مناسبتك قبل أي التزام.","A short session to understand your event before any commitment."],["الاستشارة تتم عبر نموذج التصميم: اختاري الخدمة \"تصميم خاص\" واذكري أنك تريدين استشارة في الملاحظات، وسنحدد معك موعد الجلسة. لا يؤخذ أي دفع عبر الموقع.","Consultations go through the design form: choose the \"bespoke\" service and say in the notes that you want a consultation, and we will set a session time with you. No payment is taken on the site."],["ابدئي الطلب","Start the request"],["مرحباً أزهار دِثَار، أريد حجز استشارة.","Hello Azhar Dithar, I would like to book a consultation."],["الاستشارة","Consultation"],["سياسة المتجر","Store policy"],["الطلب ليس حجزًا مؤكدًا. يصبح مؤكدًا بعد مراجعة الفريق وقبول عرض السعر وتسجيل العربون.","A request is not a confirmed booking. It is confirmed after team review, acceptance of the quotation and the deposit being recorded."],["الأسعار المنشورة تجريبية وقابلة للتغيير. السعر النهائي يُكتب في عرض السعر.","Published prices are launch prices and may change. The final price is written in the quotation."],["الإلغاء واسترداد العربون وفق ما يُكتب في عرض السعر قبل أي دفع.","Cancellation and deposit refunds follow the quotation, written before any payment."],["تُفحص القطع عند التسليم والاستلام، ويُخصم أي تلف ناتج عن الاستخدام من التأمين بعد توضيحه لك.","Pieces are inspected at delivery and collection. Damage caused during use is deducted from the insurance after being explained to you."],["سياسة المنصة","Platform policy"],["الموقع لا يستقبل أي دفع ولا بيانات بطاقات.","The site takes no payment and no card data."],["نحفظ فقط ما يلزم لتنفيذ الطلب: الاسم والهاتف وتفاصيل المناسبة والعنوان.","We store only what is needed to fulfil the request: name, phone, event details and address."],["لا نبيع بياناتك ولا نشاركها إلا مع من يلزم للتوصيل والتركيب.","We do not sell your data and share it only with whoever is needed for delivery and installation."],["صور الألبومات الحالية مرجعية للإلهام، وليست أعمال الاستوديو، وستُستبدل.","The current album photos are inspiration references, not studio work, and will be replaced."],["نكتب الشروط بوضوح قبل أن تحتاجي إليها.","We write the terms clearly before you need them."],["الإيجار والتأمين والتوصيل","Rental, insurance, delivery"],["هذه صيغة أولية يعتمدها الاستوديو قبل الإطلاق الرسمي.","This is a first draft the studio confirms before the official launch."],["السياسات","Policies"],["تحدثي معنا أولًا","Talk to us first"],["أخبرينا بالمشكلة برقم الطلب، وغالبًا نحلها في نفس اليوم.","Tell us the problem with your order reference. We usually fix it the same day."],["شكوى مكتوبة","A written complaint"],["أرسلي وصفًا وصورًا خلال 48 ساعة من التسليم أو الاستلام.","Send a description and photos within 48 hours of delivery or collection."],["المراجعة","Review"],["نراجع الحالة والصور وسجل الطلب ونرد خلال ثلاثة أيام عمل.","We review the case, photos and order record and reply within three working days."],["الحل","Resolution"],["إصلاح القطعة أو استبدالها أو خصم أو رد جزء من المبلغ، بحسب الحالة.","Repair, replacement, a discount or a partial refund, depending on the case."],["إن لم نتفق","If we do not agree"],["يمكن الاستعانة بوسيط محايد يتفق عليه الطرفان قبل أي إجراء آخر.","A neutral mediator agreed by both sides can be used before any other step."],["خطوات واضحة وعادلة إن حدث خلاف.","Clear, fair steps if a disagreement happens."],["حل النزاعات","Disputes"],["كل صورة على الموقع معلّمة: \"مرجعية\" أو \"معاينة\". كلها مؤقتة.","Every photo on the site is labelled: \"reference\" or \"preview\". All are temporary."],["صور مرجعية","Reference photos"],["صور زهور ورقية عملاقة جمعتها صاحبة الاستوديو كمرجع للإلهام. ليست أعمال الاستوديو، وستُحذف عند وصول الألبوم الخاص.","Giant paper-flower photos the studio owner collected as inspiration. They are not studio work and will be removed when the studio own album arrives."],["صور معاينة مجانية","Free preview stock"],["صور باقات وزفاف من ويكيميديا كومنز بترخيص CC0 أو ملكية عامة، للمعاينة فقط.","Bouquet and wedding photos from Wikimedia Commons under CC0 or public domain, for preview only."],["الصفحة الأصلية","Source page"],["مصادر الصور","Credits"],["الورد الجوري","Rose"],["أحمر، وردي غباري، عاجي، عنابي","Red, dusty pink, ivory, burgundy"],["أكثر الزهور رمزية للحب والفخامة. تناسب الزفاف والخطوبة وكل مناسبة تريدينها راقية دون مبالغة.","The classic symbol of love and elegance. Right for weddings, engagements and any occasion you want to feel refined."],["الفاوانيا","Peony"],["وردي، فوشي، عاجي، كورال","Pink, magenta, ivory, coral"],["بتلاتها الممتلئة تملأ المكان بنعومة. اختيها للقطة المركزية الحالمة.","Full, soft petals that fill a space with tenderness. Choose it for a dreamy focal piece."],["الخشخاش","Poppy"],["أحمر، برتقالي، أصفر، أبيض","Red, orange, yellow, white"],["بتلات ورقية رقيقة ولون جريئ. أفضل خيار للصور وللحضور الملفت في المحلات والمناسبات المرحة.","Thin, papery petals in bold colour. The best choice for photos and for eye-catching shops and joyful events."],["الرانونكلس","Ranunculus"],["خوخي، بندقي، وردي فاتح، أصفر زبدي","Peach, cream, light pink, butter yellow"],["طبقات كثيرة من البتلات الرقيقة بشكل حلية منتظمة. ممتازة للألوان الناعمة وللجلسات الهادئة.","Many fine layers in a neat rosette. Lovely for soft palettes and calm gatherings."],["الداليا","Dahlia"],["ذهبي، قرمزي، بنفسجي فاتح، كريمي","Gold, crimson, lilac, cream"],["هندسة بتلات مدهشة تشبه الفن المعماري. تناسب من تحب التفاصيل المنظمة.","Petal geometry that reads like architecture. For those who love ordered detail."],["الزنبق","Lily"],["وردي، برتقالي محمر، أبيض، أحمر","Pink, burnt orange, white, red"],["طول ورشاقة تناسب المداخل والمنصات. تضيف ارتفاعاً دون أن تشغل عرضاً.","Height and grace for entrances and stages. Adds altitude without taking floor space."],["الكركديه","Hibiscus"],["أحمر، أبيض، وردي، برتقالي","Red, white, pink, orange"],["استوائية ومشرقة. تختاريها للصيف وللجلسات المفتوحة وللمداخل الحيوية.","Tropical and bright. Pick it for summer, open-air gatherings and lively entrances."],["الخطمية","Hollyhock"],["فوشي، وردي، أبيض، خمري","Magenta, pink, white, plum"],["ساق طويل مليء بالأزهار يرسم خطاً عمودياً أنيقاً على الجدار أو بجانب القوس.","A tall stem of blooms that draws an elegant vertical line beside a wall or an arch."],["الليزيانثس","Lisianthus"],["بنفسجي، لافندر، أبيض، أخضر مريمي","Purple, lavender, white, sage"],["شكل متموج شبيه بالحرير. يعطي أجواء هادئة وملكية معاً.","A silky, ruffled form that feels calm and regal at once."],["الكوزموس","Cosmos"],["فوشي، وردي، أبيض، عنابي","Hot pink, blush, white, wine"],["خفيفة ومرحة وتدخل في تركيبات الحدائق الريفية.","Light and cheerful, at home in cottage-garden arrangements."],["التوليب","Tulip"],["أحمر، أصفر، أبيض، بنفسجي","Red, yellow, white, violet"],["خطوط نظيفة ومنحنيات بسيطة. تناسب التصاميم المعاصرة والمحلات.","Clean lines and simple curves. Suits contemporary designs and shops."],["الأكاليفا","Hydrangea"],["بنفسجي، أزرق هادئ، وردي، أبيض","Lilac, powder blue, blush, white"],["كتلة كبيرة من الألوان الناعمة تملأ الفراغ بسهولة.","A big mass of soft colour that fills space with ease."],["الأوركيد","Orchid"],["أبيض، أرجواني، بنفسجي، وردي","White, orchid, violet, pink"],["تعبر عن الرقي والندرة. مثالية للمساحات الفاخرة والمكاتب.","Speaks of refinement and rarity. Ideal for upscale spaces and offices."],["القرنفل","Carnation"],["وردي، أبيض، نبيدي، خوخي","Rose, white, wine, peach"],["حوافه المموجة تضيف ملمساً رقيقاً وتناسب المناسبات العائلية.","Ruffled edges add a delicate texture. Good for family occasions."],["كالا (زنبق الماء)","Calla lily"],["أبيض، أصفر، توتي، أخضر داكن","White, yellow, berry, deep green"],["منحنى واحد يكفي لرسم حضور أنيق ومعاصر.","A single curve is enough to draw a sleek, modern presence."],["الجيربيرا","Gerbera"],["برتقالي، أصفر، فوشي، أبيض","Orange, yellow, hot pink, white"],["مشرقة ودائماً مبتسمة. تناسب أعياد الميلاد والمناسبات الخفيفة.","Bright and always smiling. Right for birthdays and light-hearted events."],["دوار الشمس","Sunflower"],["أصفر ذهبي، بني، برتقالي دافئ","Golden yellow, brown, warm orange"],["دفء وتفاؤل. تناسب جلسات النهار والتخرج والبدايات الجديدة.","Warmth and optimism. Suits daytime sessions, graduations and fresh starts."],["السوسن","Iris"],["أزرق ملكي، بنفسجي، أصفر، أبيض","Royal blue, violet, yellow, white"],["اللون الأزرق الملكي النادر بين الزهور يعطي عمقاً للتصميم.","The rare royal blue among flowers gives a design depth."],["الأغابانثس","Agapanthus"],["بنفسجي، أزرق، أبيض","Violet, blue, white"],["كرة من النجوم الصغيرة على ساق طويلة، لارتفاع منظم ومنظر حدائقي.","A sphere of small stars on a tall stem, for neat height and a garden feel."],["الأنمونة","Anemone"],["أبيض بقلب داكن، أحمر، بنفسجي","White with dark centre, red, violet"],["تباين من القلب الداكن والبتلات الناعمة، ممتازة للصور الفنية.","The contrast of dark centre and soft petals photographs beautifully."],["الماغنوليا","Magnolia"],["كريمي، وردي خجول، وردي غامق","Cream, shy pink, deep pink"],["كبيرة وهادئة وملكية الملمس. مناسبة للمناسبات الرسمية الهادئة.","Large, quiet and regal. For calm, formal occasions."],["الكاميليا","Camellia"],["أبيض، أحمر وردي، وردي فاتح","White, rosy red, light pink"],["أناقة كلاسيكية قديمة، تضيف لمسة فندقية هادئة.","Old-world elegance that adds a quiet, hotel-lobby touch."],["اللوتس","Lotus"],["وردي ناعم، أبيض، أخضر مريمي","Soft pink, white, sage"],["رمز النقاء والبدايات، وهي من رموز الحضارة المصرية القديمة.","A symbol of purity and new beginnings, and a motif of ancient Egypt."],["الزفاف","Weddings"],["ممرات وأقواس وخلفيات كوشة بأزهار بحجم الإنسان، تبقى في الصور كل عمركما.","Aisles, arches and a kosha backdrop in human-scale flowers that stay in your photos for life."],["الخطوبة","Engagements"],["لمسة رقيقة من الفاوانيا والورد عند المدخل وحول مكان الجلوس.","A tender touch of peonies and roses at the entrance and around the seating."],["كتب الكتاب","Katb el-Ketab"],["تنسيق هادئ ومميز للجلسة العائلية مع ركن صور أنيق.","A calm, refined setup for the family sitting with a tasteful photo corner."],["ليلة الحنة","Henna night"],["ألوان دافئة من البرتقالي والذهبي والأحمر بخلفية احتفالية.","Warm oranges, golds and reds in a festive backdrop."],["حفل العروس المقبلة","Bridal shower"],["ورود وردية وخلفية للصور مع الصديقات.","Pink blooms and a photo backdrop for the girls."],["أعياد الميلاد","Birthdays"],["ألوان مرحة وشكل تحبينه للطاولة والكعكة وركن الصور.","Playful colour, with the table, the cake and a photo corner."],["استقبال مولود والسبوع","Baby welcome"],["ألوان باستيل ناعمة وزهور خفيفة ترحب بالقادم الجديد.","Soft pastels and light blooms that welcome the new arrival."],["حفلات التخرج","Graduations"],["ألوان مشرقة وخلفية تحمل اسم الخريجة للصور التذكارية.","Bright colours and a backdrop carrying the graduate name for keepsake photos."],["افتتاح المحلات","Store openings"],["مدخل لا يُنسى وورود عملاقة على الواجهة تجذب المارة.","An unforgettable entrance and giant blooms on the frontage that draw passers-by."],["إطلاق العلامات والفعاليات","Brand launches & events"],["خلفيات ومنصات بهوية العلامة وألوانها.","Backdrops and stages in the brand identity and colours."],["جلسات التصوير","Photoshoots"],["قطع تعطي الصورة مقياساً وحكاية.","Pieces that give a picture scale and a story."],["رمضان والأعياد","Ramadan & Eid"],["أجواء دافئة للمائدة وللاستقبال وللمدخل.","A warm atmosphere for the table, the welcome and the entrance."],["عيد الأم والهدايا","Mother day & gifts"],["هدية تبقى ولا تذبل: زهرة ورقية بحجم تزين الغرفة.","A gift that stays and never wilts: a paper bloom sized to dress a room."],["الصالونات والبوتيكات","Salons & boutiques"],["تزيين دائم أو موسمي للواجهة والاستقبال وركن الصور.","Permanent or seasonal dressing for the front, the reception and the photo corner."],["البلكونات والمنازل","Balconies & homes"],["زهور لا تحتاج ريّاً ولا تذبل، لزاوية مميزة في البيت أو البلكونة.","Flowers that need no watering and never wilt, for a signature corner at home or on the balcony."],["الأقواس الزهرية","Floral arches"],["قوس يؤطر العروسين أو المدخل، بأزهار عملاقة على جانبيه.","An arch that frames the couple or the entrance, with giant blooms at its sides."],["خلفيات الجدران","Backdrop walls"],["جدار كامل من الأزهار لركن الصور أو منصة الكوشة.","A full wall of flowers for the photo corner or the kosha stage."],["الأزهار الواقفة","Free-standing giants"],["ساق وقاعدة قابلة للفك وزهرة بحجم الإنسان، تقف وحدها في أي زاوية.","A stem, a detachable base and a human-sized bloom that stands alone in any corner."],["مداخل متقابلة","Entrance pairs"],["زوج متناظر من الأزهار الطويلة على جانبي الباب.","A symmetrical pair of tall blooms either side of the door."],["ركن الصور","Photo corners"],["خلفية صغيرة مغلقة بأرضية خضراء ومساحة للوقوف.","A small enclosed setting with a green floor and room to stand."],["شلالات الأزهار","Floral cascades"],["تدفق من الأزهار من الأعلى إلى الأرض، قطعة مسرحية.","A flow of flowers from above to the ground, a theatrical piece."],["تأطير المنصات","Stage framing"],["أزهار على حافة المنصة أو خلف المتحدث.","Flowers along the stage edge or behind the speaker."],["مراكز الطاولات","Table centrepieces"],["أحجام صغيرة ومتوسطة للمائدة، بنفس لغة القطع الكبيرة.","Small and medium pieces for the table, in the same language as the large ones."],["الباقات","Bouquets"],["باقة يد لا تذبل، تبقى ذكرى بعد المناسبة.","A hand bouquet that never wilts and stays as a keepsake."],["المعلّقات","Hanging pieces"],["أزهار معلقة من السقف أو من الحبال لمساحات بسقف عالٍ.","Flowers hung from the ceiling or strings, for high-ceilinged spaces."],["الفاوانيا","Peonies"],["الخشخاش","Poppies"],["الزنبق والكركديه","Lilies & hibiscus"],["التركيبات والخلفيات","Installations & backdrops"]];
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { db, DATA_DIR, getSetting, setSetting, allSettings, reservedQty, BLOCKING, STATUSES } = require('./db');
const { esc, jparse, parseCookies, parseRequest, safeEq, hashPassword, verifyPassword, saveImage, rateLimit, rateLimitPeek, csvCell, cairoToday, isDate } = require('./util');
const { OCCASIONS, COLORS, STATUS_AR, SERVICES, label, bookingItems, conflictsFor, setStatus, normPhone } = require('./booking');
const { TYPES, wa, productImages } = require('./views');

const SESSION_MS = 8 * 3600e3;
const TOKEN_FILE = path.join(DATA_DIR, 'setup-token.txt');

function setupToken() {
  if (db.prepare('SELECT COUNT(*) c FROM admins').get().c > 0) { try { fs.unlinkSync(TOKEN_FILE); } catch { } return null; }
  if (!fs.existsSync(TOKEN_FILE)) fs.writeFileSync(TOKEN_FILE, crypto.randomBytes(12).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(TOKEN_FILE, 'utf8').trim();
}

function getSession(req) {
  const t = parseCookies(req.headers.cookie).ad_sess;
  if (!t) return null;
  const s = db.prepare('SELECT s.*, a.username FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token=?').get(t);
  if (!s || s.expires < Date.now()) { if (s) db.prepare('DELETE FROM sessions WHERE token=?').run(t); return null; }
  return s;
}
function cookieFlags(req) { return 'HttpOnly; SameSite=Strict; Path=/admin' + ((req.headers['x-forwarded-proto'] === 'https' || process.env.COOKIE_SECURE === '1') ? '; Secure' : ''); }

function page(title, body, s, flash = '') {
  const nav = [['/admin', 'لوحة التحكم'], ['/admin/bookings', 'الحجوزات'], ['/admin/calendar', 'الحجوزات القادمة'], ['/admin/products', 'المنتجات'], ['/admin/content', 'المعرض والشهادات'], ['/admin/appearance', 'المظهر والثيمات'], ['/admin/texts', 'النصوص'], ['/admin/settings', 'الإعدادات']];
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} | إدارة أزهار دِثَار</title>
<link rel="stylesheet" href="/css/fonts.css"><link rel="stylesheet" href="/css/style.css?v=3"><link rel="stylesheet" href="/css/admin.css?v=3"><script src="/js/admin.js" defer></script></head><body class="adm">
${s ? `<header class="adm-h"><b>AZHAR DITHAR · الإدارة</b><nav>${nav.map(([h, l]) => `<a href="${h}">${l}</a>`).join('')}<a href="/" target="_blank" rel="noopener">الموقع ↗</a></nav>
<form method="post" action="/admin/logout"><input type="hidden" name="_csrf" value="${s.csrf}"><button class="btn btn-sm btn-ghost" type="submit">خروج (${esc(s.username)})</button></form></header>` : ''}
<main class="adm-m">${flash ? `<p class="flash" role="status">${esc(flash)}</p>` : ''}<h1>${esc(title)}</h1>${body}</main></body></html>`;
}
const csrf = s => `<input type="hidden" name="_csrf" value="${s.csrf}">`;
const fmt = n => Number(n || 0).toLocaleString('en-US');
const fld = (name, lab, val = '', attrs = '') => `<label class="f"><span>${lab}</span><input name="${name}" value="${esc(val)}" ${attrs}></label>`;

function redirect(res, loc, cookie) { res.writeHead(303, { Location: loc, ...(cookie ? { 'Set-Cookie': cookie } : {}) }); res.end(); }
function send(res, html, status = 200, headers = {}) { res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...headers }); res.end(html); }

function slugify(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'design'; }

async function handle(req, res, url, ip) {
  const p = url.pathname.replace(/^\/admin/, '') || '/';
  const method = req.method;
  const adminCount = 1;

  // ---- setup (first owner account) ----
  if (p === '/setup') {
    if (adminCount > 0) return redirect(res, '/admin/login');
    if (method === 'GET') return send(res, page('إنشاء حساب الإدارة', `<p class="fine">أول مرة تشغيل: أدخلي رمز الإعداد من الملف <code>data/setup-token.txt</code> على الخادم، ثم اختاري اسم مستخدم وكلمة مرور خاصة بكِ.</p>
<form method="post" class="aform">${fld('token', 'رمز الإعداد', '', 'required autocomplete="off" dir="ltr"')}${fld('username', 'اسم المستخدم', '', 'required minlength="3" maxlength="40" autocomplete="username" dir="ltr"')}${fld('password', 'كلمة المرور (10 أحرف على الأقل)', '', 'required minlength="10" type="password" autocomplete="new-password"')}<button class="btn" type="submit">إنشاء الحساب</button></form>`, null));
    if (!rateLimit('setup:' + ip, 8, 3600e3)) return send(res, page('محاولات كثيرة', '<p>حاولي لاحقاً.</p>', null), 429);
    const { fields: f } = await parseRequest(req);
    const tok = setupToken();
    if (!tok || !safeEq(String(f.token || '').trim(), tok)) return send(res, page('رمز غير صحيح', '<p>رمز الإعداد غير صحيح. <a href="/admin/setup">رجوع</a></p>', null), 403);
    const user = String(f.username || '').trim(); const pw = String(f.password || '');
    if (!/^[A-Za-z0-9_.-]{3,40}$/.test(user) || pw.length < 10) return send(res, page('بيانات غير صالحة', '<p>اسم المستخدم 3 إلى 40 حرفاً لاتينياً أو أرقاماً، وكلمة المرور 10 أحرف على الأقل. <a href="/admin/setup">رجوع</a></p>', null), 400);
    const { salt, hash } = hashPassword(pw);
    db.prepare('INSERT INTO admins(username,salt,hash) VALUES(?,?,?)').run(user, salt, hash);
    try { fs.unlinkSync(TOKEN_FILE); } catch { }
    return redirect(res, '/admin/login');
  }
  if (adminCount === 0) return redirect(res, '/admin/setup');

  // ---- login / logout ----
  if (p === '/login') {
    if (method === 'GET') return send(res, page('تسجيل الدخول', `<form method="post" class="aform">${fld('username', 'اسم المستخدم', '', 'required autocomplete="username" dir="ltr"')}${fld('password', 'كلمة المرور', '', 'required type="password" autocomplete="current-password"')}<button class="btn" type="submit">دخول</button></form>`, null));
    if (!rateLimitPeek('login:' + ip, 8, 15 * 60e3)) return send(res, page('محاولات كثيرة', '<p>تم إيقاف المحاولات مؤقتاً. حاولي بعد 15 دقيقة.</p>', null), 429);
    const { fields: f } = await parseRequest(req);
    const a = db.prepare('SELECT * FROM admins WHERE username=?').get(String(f.username || '').trim());
    // constant-ish time: always run scrypt
    const ok = a ? verifyPassword(String(f.password || ''), a.salt, a.hash) : (verifyPassword('x', '00', '00'), false);
    if (!ok) { rateLimit('login:' + ip, 8, 15 * 60e3); return send(res, page('تسجيل الدخول', `<p class="err">بيانات الدخول غير صحيحة.</p><form method="post" class="aform">${fld('username', 'اسم المستخدم', '', 'required autocomplete="username" dir="ltr"')}${fld('password', 'كلمة المرور', '', 'required type="password"')}<button class="btn" type="submit">دخول</button></form>`, null), 401); }
    const tok = crypto.randomBytes(32).toString('hex'), cs = crypto.randomBytes(16).toString('hex');
    db.prepare('INSERT INTO sessions(token,admin_id,csrf,expires) VALUES(?,?,?,?)').run(tok, a.id, cs, Date.now() + SESSION_MS);
    return redirect(res, '/admin', `ad_sess=${tok}; Max-Age=${SESSION_MS / 1000}; ${cookieFlags(req)}`);
  }

  // ---- everything below requires a session ----
  const s = req.session;
  if (!s) return redirect(res, '/admin/login');
  let form = null;
  if (method === 'POST') {
    form = await parseRequest(req);
    if (!safeEq(String(form.fields._csrf || ''), s.csrf)) return send(res, page('طلب غير صالح', '<p>انتهت صلاحية النموذج. أعيدي تحميل الصفحة.</p>', s), 403);
  }
  const F = form ? form.fields : {};
  const flash = url.searchParams.get('m') || '';
  let m;

  if (p === '/logout' && method === 'POST') { db.prepare('DELETE FROM sessions WHERE token=?').run(s.token); return redirect(res, '/admin/login', `ad_sess=; Max-Age=0; ${cookieFlags(req)}`); }

  if (p === '/file' || p.startsWith('/file/')) {
    const name = path.basename(p.slice(6));
    const fp = path.join(DATA_DIR, 'uploads', 'private', name);
    if (!/^[a-f0-9]{28}\.(jpg|png|webp)$/.test(name) || !fs.existsSync(fp)) return send(res, 'not found', 404);
    const ext = name.split('.').pop();
    res.writeHead(200, { 'Content-Type': { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[ext], 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    return fs.createReadStream(fp).pipe(res);
  }

  // ---- dashboard ----
  if (p === '/' && method === 'GET') {
    const cnt = Object.fromEntries(db.prepare('SELECT status, COUNT(*) c FROM bookings GROUP BY status').all().map(r => [r.status, r.c]));
    const today = cairoToday();
    const up = db.prepare(`SELECT * FROM bookings WHERE status IN ('Confirmed','In Preparation','Out for Delivery') AND return_date>=? ORDER BY event_date LIMIT 8`).all(today);
    const top = db.prepare(`SELECT p.name_ar, SUM(bi.qty) n FROM booking_items bi JOIN bookings b ON b.id=bi.booking_id JOIN products p ON p.id=bi.product_id WHERE b.status<>'Cancelled' GROUP BY p.id ORDER BY n DESC LIMIT 5`).all();
    const rev = db.prepare(`SELECT COALESCE(SUM(quote_amount),0) s FROM bookings WHERE status IN ('Confirmed','In Preparation','Out for Delivery','Completed')`).get().s;
    const body = `<div class="stats">${['New Inquiry', 'Under Review', 'Quotation Sent', 'Awaiting Deposit', 'Confirmed', 'Completed'].map(k => `<a class="stat" href="/admin/bookings?status=${encodeURIComponent(k)}"><b>${cnt[k] || 0}</b><span>${STATUS_AR[k]}</span></a>`).join('')}<div class="stat"><b>${fmt(rev)}</b><span>قيمة عروض الحجوزات المؤكدة (ج.م)</span></div></div>
<div class="cols2"><section><h2>الحجوزات القادمة</h2>${up.length ? `<table class="t"><tbody>${up.map(b => `<tr><td dir="ltr">${b.event_date}</td><td><a href="/admin/bookings/${b.id}">${esc(b.ref)}</a></td><td>${esc(b.customer_name)}</td><td>${STATUS_AR[b.status]}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">لا توجد حجوزات مؤكدة قادمة.</p>'}</section>
<section><h2>الأكثر طلباً</h2>${top.length ? `<ol>${top.map(t => `<li>${esc(t.name_ar)} <b>${t.n}</b></li>`).join('')}</ol>` : '<p class="muted">لا بيانات بعد.</p>'}</section></div>
<p><a class="btn" href="/admin/export.csv">تصدير الحجوزات CSV</a></p>`;
    return send(res, page('لوحة التحكم', body, s, flash));
  }

  // ---- bookings list ----
  if (p === '/bookings' && method === 'GET') {
    const st = url.searchParams.get('status') || ''; const qq = (url.searchParams.get('q') || '').trim();
    const where = []; const args = [];
    if (STATUSES.includes(st)) { where.push('status=?'); args.push(st); }
    if (qq) { where.push('(ref LIKE ? OR customer_name LIKE ? OR phone LIKE ?)'); args.push(`%${qq}%`, `%${qq}%`, `%${qq}%`); }
    const rows = db.prepare(`SELECT * FROM bookings ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 300`).all(...args);
    const body = `<form class="afilter" method="get"><select name="status"><option value="">كل الحالات</option>${STATUSES.map(x => `<option value="${x}"${st === x ? ' selected' : ''}>${STATUS_AR[x]}</option>`).join('')}</select><input name="q" value="${esc(qq)}" placeholder="بحث بالرقم أو الاسم أو الجوال"><button class="btn btn-sm" type="submit">بحث</button></form>
${rows.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>المرجع</th><th>العميلة</th><th>الجوال</th><th>تاريخ المناسبة</th><th>النوع</th><th>الحالة</th><th>التقدير</th></tr></thead><tbody>${rows.map(b => `<tr><td><a href="/admin/bookings/${b.id}" dir="ltr">${esc(b.ref)}</a></td><td>${esc(b.customer_name)}</td><td dir="ltr">${esc(b.phone)}</td><td dir="ltr">${b.event_date}</td><td>${b.kind === 'custom' ? 'تصميم خاص' : 'كتالوج'}</td><td><span class="stbadge st-${b.status.replace(/\s/g, '')}">${STATUS_AR[b.status]}</span></td><td>${b.est_total != null ? fmt(b.est_total) : '-'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">لا توجد طلبات.</p>'}`;
    return send(res, page('الحجوزات', body, s, flash));
  }

  if ((m = /^\/bookings\/(\d+)$/.exec(p)) && method === 'GET') {
    const b = db.prepare('SELECT * FROM bookings WHERE id=?').get(m[1]);
    if (!b) return send(res, page('غير موجود', '<p>الطلب غير موجود.</p>', s), 404);
    const items = bookingItems(b.id); const log = db.prepare('SELECT * FROM status_log WHERE booking_id=? ORDER BY id').all(b.id);
    const conf = BLOCKING.includes(b.status) ? [] : conflictsFor(b.id);
    const imgs = jparse(b.ref_images); const wiz = jparse(b.wizard, null); const est = jparse(b.est_note, null);
    const waNum = String(b.phone).replace(/\D/g, '');
    const quoteMsg = `مرحباً ${b.customer_name}، بخصوص طلبك ${b.ref} لدى أزهار دِثَار.${b.quote_amount != null ? ` عرض السعر: ${fmt(b.quote_amount)} ج.م.` : ''}${b.quote_note ? ' ' + b.quote_note : ''}`;
    const body = `<p><a href="/admin/bookings">← كل الحجوزات</a></p>
<div class="cols2"><section class="box"><h2><span dir="ltr">${esc(b.ref)}</span> <span class="stbadge st-${b.status.replace(/\s/g, '')}">${STATUS_AR[b.status]}</span></h2>
<dl class="kv"><div><dt>العميلة</dt><dd>${esc(b.customer_name)}</dd></div><div><dt>الجوال</dt><dd dir="ltr">${esc(b.phone)} · <a href="https://wa.me/${waNum}?text=${encodeURIComponent(quoteMsg)}" target="_blank" rel="noopener">واتساب</a></dd></div>${b.email ? `<div><dt>البريد</dt><dd dir="ltr">${esc(b.email)}</dd></div>` : ''}
<div><dt>المناسبة</dt><dd>${esc(label(OCCASIONS, b.occasion, 'ar'))}</dd></div><div><dt>التاريخ</dt><dd dir="ltr">${b.event_date} → ${b.return_date} ${esc(b.start_time)}${b.end_time ? ' - ' + esc(b.end_time) : ''}</dd></div>
<div><dt>العنوان</dt><dd>${esc(b.area)} - ${esc(b.address)}</dd></div>${b.colors ? `<div><dt>الألوان</dt><dd>${esc(b.colors)}</dd></div>` : ''}${b.services ? `<div><dt>الخدمات</dt><dd>${esc(b.services)}</dd></div>` : ''}${b.budget ? `<div><dt>الميزانية</dt><dd>${esc(b.budget)}</dd></div>` : ''}${b.notes ? `<div><dt>ملاحظات</dt><dd>${esc(b.notes).replace(/\n/g, '<br>')}</dd></div>` : ''}
<div><dt>المنتجات</dt><dd>${items.length ? items.map(i => `${esc(i.name_ar)} × ${i.qty} (${fmt(i.unit_price)})`).join('<br>') : '-'}</dd></div>
${wiz ? `<div><dt>تفاصيل المصمم</dt><dd>${esc(wiz.roses || '')}${wiz.tier ? ' / ' + esc(wiz.tier) : ''} · ارتفاع ${esc(wiz.height_cm || '')} سم · ${esc((wiz.colors || []).join('، '))}${wiz.custom_colors ? ' (' + esc(wiz.custom_colors) + ')' : ''} · ${esc(label(SERVICES, wiz.service, 'ar'))}</dd></div>` : ''}
${est ? `<div><dt>التقدير للعميلة</dt><dd>${fmt(est.rental_estimate)} ج.م${est.manual ? ' · <b>يحتاج تقييماً يدوياً</b>' : ''}</dd></div>` : (b.est_total != null ? `<div><dt>مجموع الكتالوج</dt><dd>${fmt(b.est_total)} ج.م</dd></div>` : '')}
${imgs.length ? `<div><dt>صور مرجعية</dt><dd class="refimgs">${imgs.map(n => `<a href="${esc(n)}" target="_blank" rel="noopener"><img src="${esc(n)}" alt="صورة مرجعية" width="90" height="90"></a>`).join('')}</dd></div>` : ''}</dl>
${conf.length ? `<p class="err"><b>تعارض:</b> ${conf.map(c => `${esc(c.product)} (مطلوب ${c.want}، محجوز ${c.reserved} من ${c.stock})`).join('، ')}. لن يُسمح بتأكيد هذا الطلب قبل حل التعارض.</p>` : ''}
<h3>سجل الحالة</h3><ul class="log">${log.map(l => `<li><span dir="ltr">${esc(l.at.slice(0, 16))}</span> ${STATUS_AR[l.status]} ${l.note ? '· ' + esc(l.note) : ''} <small>(${esc(l.actor)})</small></li>`).join('')}</ul></section>
<div class="side">
<section class="box"><h3>الحالة</h3><form method="post" action="/admin/bookings/${b.id}/status" class="aform">${csrf(s)}<select name="status">${STATUSES.map(x => `<option value="${x}"${b.status === x ? ' selected' : ''}>${STATUS_AR[x]}</option>`).join('')}</select><input name="note" placeholder="ملاحظة (اختياري)" maxlength="300"><button class="btn btn-sm" type="submit">تحديث الحالة</button></form>
<form method="post" action="/admin/bookings/${b.id}/status" class="inline">${csrf(s)}<input type="hidden" name="status" value="Under Review"><button class="btn btn-sm btn-ghost" ${['New Inquiry'].includes(b.status) ? '' : 'disabled'}>قبول للمراجعة</button></form>
<form method="post" action="/admin/bookings/${b.id}/status" class="inline" data-confirm="رفض وإلغاء هذا الطلب؟">${csrf(s)}<input type="hidden" name="status" value="Cancelled"><input type="hidden" name="note" value="رفض الطلب"><button class="btn btn-sm btn-danger" ${b.status === 'Cancelled' ? 'disabled' : ''}>رفض الطلب</button></form></section>
<section class="box"><h3>عرض السعر</h3><form method="post" action="/admin/bookings/${b.id}/quote" class="aform">${csrf(s)}${fld('quote_amount', 'المبلغ (ج.م)', b.quote_amount ?? '', 'type="number" min="0" required')}<label class="f"><span>ما يشمله العرض</span><textarea name="quote_note" rows="3" maxlength="500">${esc(b.quote_note)}</textarea></label><button class="btn btn-sm" type="submit">حفظ وإرسال عرض السعر</button></form><p class="fine">يظهر العرض للعميلة في صفحة التتبع، ويمكنك إرساله بالواتساب من الرابط أعلاه.</p></section>
<section class="box"><h3>العربون والتأمين والتكاليف</h3><form method="post" action="/admin/bookings/${b.id}/payments" class="aform">${csrf(s)}${fld('deposit_amount', 'العربون المطلوب', b.deposit_amount, 'type="number" min="0"')}<label class="chk"><input type="checkbox" name="deposit_paid" value="1"${b.deposit_paid ? ' checked' : ''}> تم استلام العربون</label>${fld('insurance_amount', 'مبلغ التأمين المسترد', b.insurance_amount, 'type="number" min="0"')}<label class="chk"><input type="checkbox" name="insurance_paid" value="1"${b.insurance_paid ? ' checked' : ''}> تم استلام التأمين</label>${fld('transport_cost', 'تكلفة النقل', b.transport_cost, 'type="number" min="0"')}${fld('install_cost', 'تكلفة التركيب', b.install_cost, 'type="number" min="0"')}<button class="btn btn-sm" type="submit">حفظ</button></form></section>
<section class="box"><h3>ملاحظات داخلية</h3><form method="post" action="/admin/bookings/${b.id}/notes" class="aform">${csrf(s)}<textarea name="admin_notes" rows="3" maxlength="2000">${esc(b.admin_notes)}</textarea><button class="btn btn-sm" type="submit">حفظ</button></form></section></div></div>`;
    return send(res, page('طلب ' + b.ref, body, s, flash));
  }

  if ((m = /^\/bookings\/(\d+)\/(status|quote|payments|notes)$/.exec(p)) && method === 'POST') {
    const id = Number(m[1]); const b = db.prepare('SELECT * FROM bookings WHERE id=?').get(id);
    if (!b) return send(res, page('غير موجود', '<p>الطلب غير موجود.</p>', s), 404);
    const back = `/admin/bookings/${id}`; const int = v => Math.max(0, Math.min(10000000, parseInt(v) || 0));
    if (m[2] === 'status') {
      const r = setStatus(id, String(F.status), String(F.note || ''), s.username);
      if (!r.ok && r.error === 'conflict') return redirect(res, back + '?m=' + encodeURIComponent('لا يمكن التأكيد: يوجد حجز مؤكد متعارض لنفس القطع في هذه التواريخ.'));
      return redirect(res, back + '?m=' + encodeURIComponent(r.ok ? 'تم تحديث الحالة' : 'تعذر التحديث'));
    }
    if (m[2] === 'quote') {
      const amt = parseInt(F.quote_amount); if (!(amt >= 0)) return redirect(res, back + '?m=' + encodeURIComponent('أدخلي مبلغاً صحيحاً'));
      db.prepare('UPDATE bookings SET quote_amount=?, quote_note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(amt, String(F.quote_note || '').slice(0, 500), id);
      if (['New Inquiry', 'Under Review'].includes(b.status)) setStatus(id, 'Quotation Sent', 'تم تسجيل عرض السعر', s.username);
      return redirect(res, back + '?m=' + encodeURIComponent('تم حفظ عرض السعر'));
    }
    if (m[2] === 'payments') {
      db.prepare('UPDATE bookings SET deposit_amount=?, deposit_paid=?, insurance_amount=?, insurance_paid=?, transport_cost=?, install_cost=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
        .run(int(F.deposit_amount), F.deposit_paid ? 1 : 0, int(F.insurance_amount), F.insurance_paid ? 1 : 0, int(F.transport_cost), int(F.install_cost), id);
      return redirect(res, back + '?m=' + encodeURIComponent('تم الحفظ'));
    }
    db.prepare('UPDATE bookings SET admin_notes=? WHERE id=?').run(String(F.admin_notes || '').slice(0, 2000), id);
    return redirect(res, back + '?m=' + encodeURIComponent('تم الحفظ'));
  }

  if (p === '/calendar' && method === 'GET') {
    const rows = db.prepare(`SELECT * FROM bookings WHERE status NOT IN ('Cancelled','Completed') AND return_date>=? ORDER BY event_date, id`).all(cairoToday());
    const by = {}; rows.forEach(b => (by[b.event_date] ||= []).push(b));
    const body = Object.keys(by).length ? Object.entries(by).map(([d, bs]) => `<section class="box"><h2 dir="ltr">${d}</h2><table class="t"><tbody>${bs.map(b => `<tr><td><a href="/admin/bookings/${b.id}" dir="ltr">${esc(b.ref)}</a></td><td>${esc(b.customer_name)}</td><td>${esc(b.area)}</td><td>${bookingItems(b.id).map(i => esc(i.name_ar) + '×' + i.qty).join('، ') || 'تصميم خاص'}</td><td><span class="stbadge st-${b.status.replace(/\s/g, '')}">${STATUS_AR[b.status]}</span></td></tr>`).join('')}</tbody></table></section>`).join('') : '<p class="muted">لا توجد حجوزات قادمة.</p>';
    return send(res, page('الحجوزات القادمة', body, s));
  }

  // ---- products ----
  if (p === '/products' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM products ORDER BY sort, id').all();
    const body = `<p><a class="btn" href="/admin/products/new">+ إضافة منتج</a></p><div class="tbl-wrap"><table class="t"><thead><tr><th></th><th>الاسم</th><th>السعر</th><th>الكمية</th><th>ظاهر</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td><img src="${productImages(r)[0].src}" alt="" width="40" height="53"></td><td><a href="/admin/products/${r.id}">${esc(r.name_ar)}</a>${r.is_sample ? ' <small class="tagi">تجريبي</small>' : ''}</td><td>${fmt(r.price_egp)}</td><td>${r.stock_qty}</td><td>${r.visible ? 'نعم' : '<b>مخفي</b>'}</td>
<td><form method="post" action="/admin/products/${r.id}/toggle" class="inline">${csrf(s)}<button class="btn btn-sm btn-ghost">${r.visible ? 'إخفاء' : 'إظهار'}</button></form></td></tr>`).join('')}</tbody></table></div>`;
    return send(res, page('المنتجات', body, s, flash));
  }
  if ((m = /^\/products\/(new|\d+)$/.exec(p)) && method === 'GET') {
    const isNew = m[1] === 'new';
    const r = isNew ? { id: '', name_ar: '', name_en: '', desc_ar: '', desc_en: '', flower_type: 'rose', height_cm: 150, diameter_cm: 60, colors: '[]', materials_ar: 'ورق كريب إيطالي، فوم EVA، هيكل معدني', materials_en: 'Italian crepe paper, EVA foam, metal frame', base_ar: 'قاعدة معدنية قابلة للفك والنقل', base_en: 'Detachable, portable metal base', venue_ar: '', venue_en: '', use_ar: 'للاستخدام الداخلي.', use_en: 'Indoor use.', occasions: '[]', price_egp: 350, rental_days: 1, stock_qty: 1, visible: 1, featured: 0, popular: 0, is_sample: 0, images: '[]' } : db.prepare('SELECT * FROM products WHERE id=?').get(m[1]);
    if (!r) return send(res, page('غير موجود', '<p>المنتج غير موجود.</p>', s), 404);
    const cols = jparse(r.colors), occ = jparse(r.occasions), imgs = jparse(r.images);
    const body = `<form method="post" action="/admin/products/save" enctype="multipart/form-data" class="aform wide">${csrf(s)}<input type="hidden" name="id" value="${r.id}">
<div class="cols2">${fld('name_ar', 'الاسم بالعربية', r.name_ar, 'required maxlength="100"')}${fld('name_en', 'الاسم بالإنجليزية', r.name_en, 'required maxlength="100" dir="ltr"')}
<label class="f"><span>الوصف بالعربية</span><textarea name="desc_ar" rows="3" maxlength="600">${esc(r.desc_ar)}</textarea></label><label class="f"><span>الوصف بالإنجليزية</span><textarea name="desc_en" rows="3" maxlength="600" dir="ltr">${esc(r.desc_en)}</textarea></label>
<label class="f"><span>نوع الزهرة</span><select name="flower_type">${TYPES.map(t => `<option value="${t[0]}"${r.flower_type === t[0] ? ' selected' : ''}>${t[1]}</option>`).join('')}</select></label>
${fld('price_egp', 'سعر الإيجار (ج.م)', r.price_egp, 'type="number" min="0" required')}${fld('height_cm', 'الارتفاع (سم)', r.height_cm, 'type="number" min="30" max="400" required')}${fld('diameter_cm', 'القطر (سم)', r.diameter_cm, 'type="number" min="10" max="300" required')}
${fld('rental_days', 'مدة الإيجار (أيام)', r.rental_days, 'type="number" min="1" max="30" required')}${fld('stock_qty', 'عدد القطع المتاحة', r.stock_qty, 'type="number" min="0" max="99" required')}
${fld('materials_ar', 'الخامات (عربي)', r.materials_ar)}${fld('materials_en', 'الخامات (إنجليزي)', r.materials_en, 'dir="ltr"')}${fld('base_ar', 'القاعدة والهيكل (عربي)', r.base_ar)}${fld('base_en', 'القاعدة والهيكل (إنجليزي)', r.base_en, 'dir="ltr"')}
${fld('venue_ar', 'متطلبات المكان (عربي)', r.venue_ar)}${fld('venue_en', 'متطلبات المكان (إنجليزي)', r.venue_en, 'dir="ltr"')}${fld('use_ar', 'الاستخدام داخلي/خارجي (عربي)', r.use_ar)}${fld('use_en', 'الاستخدام (إنجليزي)', r.use_en, 'dir="ltr"')}</div>
<fieldset class="chkset"><legend>الألوان المتاحة</legend>${COLORS.slice(0, 5).map(c => `<label class="chk"><input type="checkbox" name="colors" value="${c[0]}"${cols.includes(c[0]) ? ' checked' : ''}> ${c[1]}</label>`).join('')}</fieldset>
<fieldset class="chkset"><legend>المناسبات</legend>${OCCASIONS.map(c => `<label class="chk"><input type="checkbox" name="occasions" value="${c[0]}"${occ.includes(c[0]) ? ' checked' : ''}> ${c[1]}</label>`).join('')}</fieldset>
<fieldset class="chkset"><legend>الظهور</legend><label class="chk"><input type="checkbox" name="visible" value="1"${r.visible ? ' checked' : ''}> ظاهر في الموقع</label><label class="chk"><input type="checkbox" name="featured" value="1"${r.featured ? ' checked' : ''}> ضمن المجموعة المختارة</label><label class="chk"><input type="checkbox" name="popular" value="1"${r.popular ? ' checked' : ''}> أكثر طلباً (عند تعادل الطلبات)</label><label class="chk"><input type="checkbox" name="is_sample" value="1"${r.is_sample ? ' checked' : ''}> بيانات تجريبية (تظهر شارة «تصميم تجريبي»)</label></fieldset>
<fieldset class="chkset"><legend>الصور</legend>${imgs.length ? `<div class="refimgs">${imgs.map(n => `<label class="imgsel"><img src="${esc(n)}" alt="" width="90" height="120"><span class="chk"><input type="checkbox" name="remove_img" value="${esc(n)}"> حذف</span></label>`).join('')}</div>` : '<p class="muted">لا توجد صور مرفوعة، تظهر رسومات توضيحية مؤقتة.</p>'}<label class="f"><span>رفع صور (JPG/PNG/WebP، 4 ميجا لكل صورة)</span><input type="file" name="img" accept="image/jpeg,image/png,image/webp" multiple></label></fieldset>
<button class="btn" type="submit">حفظ المنتج</button></form>
${isNew ? '' : `<form method="post" action="/admin/products/${r.id}/delete" data-confirm="حذف المنتج نهائياً؟ يُفضّل الإخفاء بدلاً من الحذف.">${csrf(s)}<button class="btn btn-sm btn-danger">حذف المنتج</button></form>`}`;
    return send(res, page(isNew ? 'منتج جديد' : 'تعديل: ' + r.name_ar, body, s, flash));
  }
  if (p === '/products/save' && method === 'POST') {
    const num = (v, lo, hi, d) => { const n = parseInt(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
    const arr = v => (Array.isArray(v) ? v : v ? [v] : []);
    const name_ar = String(F.name_ar || '').trim().slice(0, 100), name_en = String(F.name_en || '').trim().slice(0, 100);
    if (!name_ar || !name_en) return redirect(res, '/admin/products?m=' + encodeURIComponent('الاسم مطلوب بالعربية والإنجليزية'));
    const colors = arr(F.colors).filter(c => COLORS.some(x => x[0] === c)); const occasions = arr(F.occasions).filter(c => OCCASIONS.some(x => x[0] === c));
    const flower_type = TYPES.some(t => t[0] === F.flower_type) ? F.flower_type : 'rose';
    const t = x => String(F[x] || '').trim().slice(0, 300);
    const vals = { name_ar, name_en, desc_ar: String(F.desc_ar || '').slice(0, 600), desc_en: String(F.desc_en || '').slice(0, 600), flower_type, height_cm: num(F.height_cm, 30, 400, 150), diameter_cm: num(F.diameter_cm, 10, 300, 60), colors: JSON.stringify(colors),
      materials_ar: t('materials_ar'), materials_en: t('materials_en'), base_ar: t('base_ar'), base_en: t('base_en'), venue_ar: t('venue_ar'), venue_en: t('venue_en'), use_ar: t('use_ar'), use_en: t('use_en'), occasions: JSON.stringify(occasions),
      price_egp: num(F.price_egp, 0, 1e7, 0), rental_days: num(F.rental_days, 1, 30, 1), stock_qty: num(F.stock_qty, 0, 99, 0), visible: F.visible ? 1 : 0, featured: F.featured ? 1 : 0, popular: F.popular ? 1 : 0, is_sample: F.is_sample ? 1 : 0 };
    let id = parseInt(F.id) || 0; let imgs = [];
    if (id) { const old = db.prepare('SELECT images FROM products WHERE id=?').get(id); if (!old) return send(res, page('غير موجود', '<p>المنتج غير موجود.</p>', s), 404); imgs = jparse(old.images); const rm = arr(F.remove_img); imgs = imgs.filter(n => !rm.includes(n)); }
    let bad = 0;
    for (const f of form.files.filter(f => f.field === 'img').slice(0, 8)) { const r = saveImage(f, 'public'); if (r.name) imgs.push(r.name); else bad++; }
    vals.images = JSON.stringify(imgs);
    if (id) {
      db.prepare(`UPDATE products SET ${Object.keys(vals).map(k => k + '=@' + k).join(',')} WHERE id=@id`).run({ ...vals, id });
    } else {
      let slug = slugify(name_en), n = 1; while (db.prepare('SELECT 1 FROM products WHERE slug=?').get(slug)) slug = slugify(name_en) + '-' + (++n);
      const r = db.prepare(`INSERT INTO products(slug,${Object.keys(vals).join(',')},sort) VALUES(@slug,${Object.keys(vals).map(k => '@' + k).join(',')},(SELECT COALESCE(MAX(sort),0)+1 FROM products))`).run({ ...vals, slug });
      id = Number(r.lastInsertRowid);
    }
    return redirect(res, `/admin/products/${id}?m=` + encodeURIComponent('تم الحفظ' + (bad ? ` (تعذر رفع ${bad} صورة: الحجم أو النوع غير مسموح)` : '')));
  }
  if ((m = /^\/products\/(\d+)\/(toggle|delete)$/.exec(p)) && method === 'POST') {
    const id = Number(m[1]);
    if (m[2] === 'toggle') { db.prepare('UPDATE products SET visible=1-visible WHERE id=?').run(id); return redirect(res, '/admin/products?m=' + encodeURIComponent('تم التحديث')); }
    if (db.prepare('SELECT 1 FROM booking_items WHERE product_id=?').get(id)) return redirect(res, '/admin/products?m=' + encodeURIComponent('لا يمكن حذف منتج له حجوزات. أخفيه بدلاً من ذلك.'));
    db.prepare('DELETE FROM products WHERE id=?').run(id); return redirect(res, '/admin/products?m=' + encodeURIComponent('تم الحذف'));
  }

  // ---- gallery & testimonials ----
  if (p === '/content' && method === 'GET') {
    const g = db.prepare('SELECT * FROM gallery ORDER BY id DESC').all(); const t = db.prepare('SELECT * FROM testimonials ORDER BY id DESC').all();
    const cats = ['Weddings', 'Engagements', 'Store Openings', 'Floral Art', 'Behind The Scenes'];
    const body = `<section class="box"><h2>إضافة صورة إلى المعرض</h2><p class="fine">أضيفي صور أعمال حقيقية فقط.</p><form method="post" action="/admin/gallery/add" enctype="multipart/form-data" class="aform">${csrf(s)}<select name="category">${cats.map(c => `<option>${c}</option>`).join('')}</select>${fld('title_ar', 'العنوان بالعربية', '', 'maxlength="120"')}${fld('title_en', 'العنوان بالإنجليزية', '', 'maxlength="120" dir="ltr"')}<input type="file" name="img" accept="image/jpeg,image/png,image/webp" required><button class="btn btn-sm">رفع</button></form>
<div class="refimgs">${g.map(x => `<form method="post" action="/admin/gallery/${x.id}/delete" class="imgsel">${csrf(s)}<img src="${esc(x.file)}" alt="" width="90" height="90"><small>${esc(x.category)}</small><button class="btn btn-sm btn-danger">حذف</button></form>`).join('')}</div></section>
<section class="box"><h2>شهادات العميلات</h2><p class="fine">أضيفي شهادات حقيقية فقط بموافقة صاحبتها. لا يظهر القسم في الموقع قبل إضافة شهادة.</p><form method="post" action="/admin/testimonials/add" class="aform">${csrf(s)}${fld('name', 'اسم العميلة (كما تريد أن يظهر)', '', 'required maxlength="60"')}<label class="f"><span>النص بالعربية</span><textarea name="text_ar" rows="3" maxlength="500"></textarea></label><label class="f"><span>النص بالإنجليزية (اختياري)</span><textarea name="text_en" rows="3" maxlength="500" dir="ltr"></textarea></label><button class="btn btn-sm">إضافة</button></form>
<ul>${t.map(x => `<li>${esc(x.name)}: ${esc(x.text_ar || x.text_en)} <form method="post" action="/admin/testimonials/${x.id}/delete" class="inline">${csrf(s)}<button class="btn btn-sm btn-danger">حذف</button></form></li>`).join('')}</ul></section>`;
    return send(res, page('المعرض والشهادات', body, s, flash));
  }
  if (p === '/gallery/add' && method === 'POST') {
    const cats = ['Weddings', 'Engagements', 'Store Openings', 'Floral Art', 'Behind The Scenes'];
    const f = form.files.find(f => f.field === 'img'); const r = f ? saveImage(f, 'public') : { error: 'type' };
    if (!r.name) return redirect(res, '/admin/content?m=' + encodeURIComponent('تعذر رفع الصورة: النوع أو الحجم غير مسموح'));
    db.prepare('INSERT INTO gallery(category,title_ar,title_en,file) VALUES(?,?,?,?)').run(cats.includes(F.category) ? F.category : cats[3], String(F.title_ar || '').slice(0, 120), String(F.title_en || '').slice(0, 120), r.name);
    return redirect(res, '/admin/content?m=' + encodeURIComponent('تمت الإضافة'));
  }
  if ((m = /^\/gallery\/(\d+)\/delete$/.exec(p)) && method === 'POST') { db.prepare('DELETE FROM gallery WHERE id=?').run(m[1]); return redirect(res, '/admin/content?m=' + encodeURIComponent('تم الحذف')); }
  if (p === '/testimonials/add' && method === 'POST') {
    const name = String(F.name || '').trim().slice(0, 60); if (!name || !(F.text_ar || F.text_en)) return redirect(res, '/admin/content?m=' + encodeURIComponent('الاسم والنص مطلوبان'));
    db.prepare('INSERT INTO testimonials(name,text_ar,text_en) VALUES(?,?,?)').run(name, String(F.text_ar || '').slice(0, 500), String(F.text_en || '').slice(0, 500));
    return redirect(res, '/admin/content?m=' + encodeURIComponent('تمت الإضافة'));
  }
  if ((m = /^\/testimonials\/(\d+)\/delete$/.exec(p)) && method === 'POST') { db.prepare('DELETE FROM testimonials WHERE id=?').run(m[1]); return redirect(res, '/admin/content?m=' + encodeURIComponent('تم الحذف')); }

    // ---- appearance: themes, logo, hero, background ----
  if (p === '/appearance' && method === 'GET') {
    const st = allSettings(); const cur = st.theme || 'sage';
    const SE = { spring: 'ربيع', summer: 'صيف', autumn: 'خريف', winter: 'شتاء' };
    const asset = (key, lab, hint) => `<div class="f"><span>${lab}</span>${st[key] ? `<img src="${esc(st[key])}" alt="" style="max-height:90px;max-width:260px;object-fit:contain;background:#eee"><label class="chk"><input type="checkbox" name="rm_${key}" value="1"> إزالة الحالية</label>` : '<small>لا يوجد (يُستخدم الافتراضي)</small>'}<input type="file" name="${key}" accept="image/png,image/jpeg,image/webp"><small>${hint}</small></div>`;
    const body = `<form method="post" action="/admin/appearance" enctype="multipart/form-data" class="aform">${csrf(s)}
<section class="box"><h2>الثيمات (12)</h2><p class="fine">اختاري ثيماً يغير الألوان وصورة الخلفية للموقع كله. التغيير يظهر فوراً للزوار.</p>
<div class="themes">${THEMES.map(t => `<label class="theme${t.id === cur ? ' on' : ''}"><input type="radio" name="theme" value="${t.id}"${t.id === cur ? ' checked' : ''}><span class="tsw"><i style="background:${t.paper}"></i><i style="background:${t.accent}"></i><i style="background:${t.accent2}"></i><i style="background:${t.band}"></i><i style="background:${t.dark}"></i></span><b>${esc(t.ar)}</b><small>${esc(t.en)} · ${SE[t.season]}</small></label>`).join('')}</div></section>
<section class="box"><h2>الشعار والصور</h2>${asset('logo_url', 'اللوقو (PNG شفاف أفضل)', 'يظهر في أعلى كل صفحة بدل الرمز الافتراضي. حتى 3 ميجا.')}${asset('hero_url', 'صورة الغلاف الرئيسية للصفحة الأولى', 'أفقية وعالية الدقة أفضل.')}${asset('bg_url', 'خلفية الموقع (تحل محل خلفية الثيم)', 'صورة ورد حقيقية عالية الدقة، تثبت كخلفية الهاتف والمحتوى يتحرك فوقها.')}</section>
<button class="btn">حفظ المظهر</button></form>
<style>.themes{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:.8rem}.theme{border:2px solid #ccc;padding:.7rem;display:flex;flex-direction:column;gap:.2rem;cursor:pointer;background:#fff}.theme.on,.theme:has(input:checked){border-color:#222;box-shadow:0 0 0 2px #222 inset}.theme input{position:absolute;opacity:0}.tsw{display:flex}.tsw i{flex:1;height:26px}</style>`;
    return send(res, page('المظهر والثيمات', body, s, flash));
  }
  if (p === '/texts' && method === 'GET') {
    const st = allSettings(); let oa = {}, oe = {}; try { oa = JSON.parse(st.texts_ar || '{}'); } catch (e) { } try { oe = JSON.parse(st.texts_en || '{}'); } catch (e) { }
    const rows = TEXTS.map((r, i) => `<div class="trow" data-q="${esc((r[0] + ' ' + r[1]).toLowerCase())}"><input type="hidden" name="oa_${i}" value="${esc(r[0])}"><input type="hidden" name="oe_${i}" value="${esc(r[1])}"><label class="f"><span>عربي</span><textarea name="a_${i}" rows="2">${esc(oa[r[0]] !== undefined ? oa[r[0]] : r[0])}</textarea></label><label class="f"><span>English</span><textarea name="e_${i}" rows="2" dir="ltr">${esc(oe[r[1]] !== undefined ? oe[r[1]] : r[1])}</textarea></label></div>`).join('');
    const body = `<p class="fine">كل نص في الموقع يظهر هنا. عدّلي أي نص واضغطي حفظ في الأسفل. للعودة للنص الأصلي أعيدي كتابته كما كان أو افرغي الخانة. تدعم النصوص وسوم HTML البسيطة مثل &lt;br&gt; و &lt;em&gt;. عناوين المنتجات ووصفها تُعدَّل من صفحة المنتجات.</p>
<input type="search" id="tq" placeholder="ابحثي في النصوص..." style="width:100%;margin:.6rem 0 1rem" oninput="var v=this.value.toLowerCase();document.querySelectorAll('.trow').forEach(function(r){r.style.display=r.dataset.q.indexOf(v)>-1?'':'none'})">
<form method="post" action="/admin/texts" class="aform">${csrf(s)}<input type="hidden" name="n" value="${TEXTS.length}"><div class="trows">${rows}</div><div style="position:sticky;bottom:0;background:#F7F1E6;padding:.8rem 0"><button class="btn">حفظ كل التعديلات</button></div></form>
<style>.trow{display:grid;grid-template-columns:1fr 1fr;gap:1rem;border-bottom:1px solid #ddd;padding:.5rem 0}.trow textarea{width:100%}@media(max-width:700px){.trow{grid-template-columns:1fr}}</style>`;
    return send(res, page('النصوص', body, s, flash));
  }

  // ---- settings ----
  if (p === '/settings' && method === 'GET') {
    const st = allSettings(); const pk = db.prepare('SELECT * FROM packages ORDER BY sort').all();
    const body = `<section class="box"><h2>إعدادات عامة</h2><form method="post" action="/admin/settings" class="aform">${csrf(s)}${fld('whatsapp_number', 'رقم واتساب (بالصيغة الدولية، مثال: 201012345678)', st.whatsapp_number, 'inputmode="tel" dir="ltr" maxlength="20"')}<p class="fine">اتركيه فارغاً حتى تُدخلي الرقم الحقيقي. لا يُعرض أي رقم افتراضي.</p>
${fld('min_notice_days', 'أقل عدد أيام قبل المناسبة لقبول الطلب', st.min_notice_days, 'type="number" min="0" max="60"')}
<label class="f"><span>المناطق المخدومة (واحدة في كل سطر)</span><textarea name="service_areas" rows="4">${esc(jparse(st.service_areas).join('\n'))}</textarea></label>
<label class="f"><span>ملاحظة التوصيل (عربي)</span><textarea name="delivery_note_ar" rows="2" maxlength="300">${esc(st.delivery_note_ar)}</textarea></label><label class="f"><span>ملاحظة التوصيل (إنجليزي)</span><textarea name="delivery_note_en" rows="2" maxlength="300" dir="ltr">${esc(st.delivery_note_en)}</textarea></label><button class="btn">حفظ</button></form></section>
<section class="box"><h2>الباقات والأسعار</h2>${pk.map(x => `<form method="post" action="/admin/packages/${x.id}" class="aform inl">${csrf(s)}<b>${esc(x.name_ar)}</b>${fld('price_egp', 'السعر (ج.م)', x.price_egp, 'type="number" min="0" required')}<button class="btn btn-sm">حفظ</button></form>`).join('')}<p class="fine">تؤثر هذه الأسعار على التقدير المبدئي في مصمم الورود وصفحة الباقات.</p></section>
<section class="box"><h2>تغيير كلمة المرور</h2><form method="post" action="/admin/password" class="aform">${csrf(s)}${fld('current', 'كلمة المرور الحالية', '', 'type="password" required autocomplete="current-password"')}${fld('next', 'الجديدة (10 أحرف على الأقل)', '', 'type="password" required minlength="10" autocomplete="new-password"')}<button class="btn btn-sm">تغيير</button></form></section>`;
    return send(res, page('الإعدادات', body, s, flash));
  }
  if (p === '/settings' && method === 'POST') {
    const num = String(F.whatsapp_number || '').replace(/[^\d]/g, '');
    if (num && (num.length < 8 || num.length > 15)) return redirect(res, '/admin/settings?m=' + encodeURIComponent('رقم واتساب غير صحيح'));
    setSetting('whatsapp_number', num);
    setSetting('min_notice_days', Math.max(0, Math.min(60, parseInt(F.min_notice_days) || 0)));
    setSetting('service_areas', JSON.stringify(String(F.service_areas || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 30).map(x => x.slice(0, 60))));
    setSetting('delivery_note_ar', String(F.delivery_note_ar || '').slice(0, 300)); setSetting('delivery_note_en', String(F.delivery_note_en || '').slice(0, 300));
    return redirect(res, '/admin/settings?m=' + encodeURIComponent('تم حفظ الإعدادات'));
  }
  if ((m = /^\/packages\/(\d+)$/.exec(p)) && method === 'POST') {
    db.prepare('UPDATE packages SET price_egp=? WHERE id=?').run(Math.max(0, Math.min(1e7, parseInt(F.price_egp) || 0)), m[1]); return redirect(res, '/admin/settings?m=' + encodeURIComponent('تم تحديث السعر'));
  }
  if (p === '/password' && method === 'POST') {
    const a = db.prepare('SELECT * FROM admins WHERE id=?').get(s.admin_id);
    if (!verifyPassword(String(F.current || ''), a.salt, a.hash) || String(F.next || '').length < 10) return redirect(res, '/admin/settings?m=' + encodeURIComponent('تعذر التغيير: تحققي من كلمة المرور الحالية وطول الجديدة'));
    const { salt, hash } = hashPassword(String(F.next));
    db.prepare('UPDATE admins SET salt=?, hash=? WHERE id=?').run(salt, hash, a.id);
    db.prepare('DELETE FROM sessions WHERE admin_id=? AND token<>?').run(a.id, s.token);
    return redirect(res, '/admin/settings?m=' + encodeURIComponent('تم تغيير كلمة المرور'));
  }

  if (p === '/export.csv' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM bookings ORDER BY id').all();
    const head = ['ref', 'status', 'kind', 'customer_name', 'phone', 'email', 'occasion', 'event_date', 'return_date', 'start_time', 'end_time', 'area', 'address', 'items', 'colors', 'services', 'budget', 'est_total', 'quote_amount', 'deposit_amount', 'deposit_paid', 'insurance_amount', 'insurance_paid', 'transport_cost', 'install_cost', 'notes', 'created_at'];
    const out = [head.join(',')].concat(rows.map(b => head.map(h => csvCell(h === 'items' ? bookingItems(b.id).map(i => `${i.name_en} x${i.qty}`).join('; ') : b[h])).join(',')));
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="azhar-bookings.csv"', 'Cache-Control': 'no-store' });
    return res.end('\ufeff' + out.join('\r\n'));
  }
  return send(res, page('غير موجود', '<p>الصفحة غير موجودة.</p>', s), 404);
}

module.exports = { handle, setupToken };

module.exports.page=page;module.exports.fld=fld;module.exports.csrf=csrf;

};
// ===== Azhar Dithar browser runtime: static site + Supabase =====
(function () {
'use strict';
var BASE = window.AZ_BASE || '', SB = window.AZ_SB_URL, KEY = window.AZ_SB_KEY;
var DB = __require('./db'), U = __require('./util'), V = __require('./views'), B = __require('./booking'), ADM = __require('./admin'), ART = __require('./art');
var db = DB.db, esc = U.esc, jparse = U.jparse;
var AUTHK = 'az_sb';
var _fetch = window.fetch.bind(window);

// ---------- Supabase helpers ----------
function getAuth() { try { return JSON.parse(localStorage.getItem(AUTHK)); } catch (e) { return null; } }
async function token() {
  var a = getAuth(); if (!a) return null;
  if (a.expires_at * 1000 < Date.now() + 60000) {
    var r = await _fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: a.refresh_token }) });
    if (!r.ok) { localStorage.removeItem(AUTHK); return null; }
    var j = await r.json();
    a = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + j.expires_in, email: a.email };
    localStorage.setItem(AUTHK, JSON.stringify(a));
  }
  return a.access_token;
}
async function sb(method, path, opt) {
  opt = opt || {};
  var h = { apikey: KEY, 'Content-Type': 'application/json' };
  if (opt.token) h.Authorization = 'Bearer ' + opt.token;
  if (opt.prefer) h.Prefer = opt.prefer;
  var r = await _fetch(SB + '/rest/v1/' + path, { method: method, headers: h, body: opt.body === undefined ? undefined : JSON.stringify(opt.body) });
  var txt = await r.text(); var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { }
  if (!r.ok) { var err = new Error((j && (j.message || j.hint)) || ('HTTP ' + r.status)); err.status = r.status; throw err; }
  return j;
}
var rpc = function (fn, args, tok) { return sb('POST', 'rpc/' + fn, { body: args || {}, token: tok }); };

// ---------- local read model ----------
async function loadPublic() {
  var res = await Promise.all([sb('GET', 'azhar_settings?select=*'), sb('GET', 'azhar_products?select=*&visible=eq.1&order=sort,id'), sb('GET', 'azhar_packages?select=*&order=sort'),
    sb('GET', 'azhar_gallery?select=*&order=id'), sb('GET', 'azhar_testimonials?select=*&order=id'), rpc('azhar_reservations')]);
  DB._fresh();
  DB._bulk('settings', res[0]); DB._bulk('products', res[1]); DB._bulk('packages', res[2]); DB._bulk('gallery', res[3]); DB._bulk('testimonials', res[4]);
  var seen = {}, bks = [], its = [];
  (res[5] || []).forEach(function (r) {
    if (!seen[r.booking_id]) { seen[r.booking_id] = 1; bks.push({ id: r.booking_id, ref: 'r' + r.booking_id, status: r.status, customer_name: '', phone: '', event_date: r.event_date, return_date: r.return_date }); }
    its.push({ booking_id: r.booking_id, product_id: r.product_id, qty: r.qty, unit_price: 0 });
  });
  DB._bulk('bookings', bks); DB._bulk('booking_items', its);
}
async function loadAdmin(tok) {
  var o = { token: tok };
  var res = await Promise.all(['azhar_settings', 'azhar_products?order=sort,id', 'azhar_packages?order=sort', 'azhar_gallery?order=id', 'azhar_testimonials?order=id', 'azhar_bookings?order=id', 'azhar_booking_items', 'azhar_status_log?order=id'].map(function (t) { return sb('GET', t + (t.indexOf('?') > -1 ? '&' : '?') + 'select=*', o); }));
  DB._fresh();
  ['settings', 'products', 'packages', 'gallery', 'testimonials', 'bookings', 'booking_items', 'status_log'].forEach(function (t, i) { DB._bulk(t, res[i]); });
}

// ---------- rendering ----------
function langOf() { return localStorage.getItem('az_lang') === 'en' ? 'en' : 'ar'; }
var svgCache = {};
function dataSvg(s) { return 'data:image/svg+xml;utf8,' + encodeURIComponent(s); }
function fix(html) {
  html = html.replace(/\/art\/hero\.svg/g, function () { return svgCache.hero || (svgCache.hero = dataSvg(ART.heroSVG())); });
  html = html.replace(/\/favicon\.svg/g, function () { return svgCache.fav || (svgCache.fav = dataSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#F4EBDD"/>' + ART.logoMark().replace(/<\/?svg[^>]*>/g, '') + '</svg>')); });
  html = html.replace(/\/art\/([a-z0-9-]+)\/(main|detail|scale|base)\.svg(\?[^"'\s)]*)?/g, function (m, slug, view) {
    var pr = db.prepare('SELECT * FROM products WHERE slug=?').get(slug); if (!pr) return m;
    var k = slug + view + pr.height_cm + pr.diameter_cm + pr.colors;
    return svgCache[k] || (svgCache[k] = dataSvg(ART.flowerSVG({ slug: pr.slug, type: pr.flower_type, colors: jparse(pr.colors), height: pr.height_cm, diameter: pr.diameter_cm, view: view, label: pr.name_en })));
  });
  html = html.replace(/((?:href|src|action|data-src|data-href)=")\/(?!\/)/g, '$1' + BASE + '/');
  return html;
}
function show(html) { document.open(); document.write(fix(html)); document.close(); install(); window.scrollTo(0, 0); }
function go(path) { location.href = BASE + path; }

async function routePublic(p, q) {
  var lang = langOf(); var c = V.ctx({ pathname: p }, lang); c.qs = new URLSearchParams(q).toString(); var m;
  if (p === '/') return V.home(c);
  var LX = { '/occasions': 'occasions', '/flowers': 'flowers', '/catalog': 'catalog', '/story': 'story', '/custom': 'custom', '/consultation': 'consultation', '/work': 'work', '/partners': 'partners', '/policies': 'policies', '/disputes': 'disputes', '/credits': 'credits' };
  if (LX[p]) return V.LUXE[LX[p]](c);
  if (p === '/collection') return V.collection(c, q);
  if (p === '/compare') { var g = function (s) { return s && db.prepare('SELECT * FROM products WHERE slug=? AND visible=1').get(s); }; return V.compare(c, g(q.a), g(q.b)); }
  if ((m = /^\/product\/([a-z0-9-]+)$/.exec(p))) { var pr = db.prepare('SELECT * FROM products WHERE slug=? AND visible=1').get(m[1]); return pr ? V.product(c, pr) : V.notFound(c); }
  if (p === '/pricing') return V.pricing(c);
  if (p === '/how-it-works') return V.howItWorks(c);
  if (p === '/journal') return V.journal(c, q);
  if (p === '/trust') return V.trust(c);
  if (p === '/faq') return V.faq(c);
  if (p === '/design') return V.design(c, q);
  if (p === '/booking') return V.booking(c, q);
  if (p === '/track') return V.track(c, null, {});
  if (p === '/booking/done') {
    var d = null; try { d = JSON.parse(sessionStorage.getItem('az_done')); } catch (e) { }
    if (d && d.b && d.b.ref === q.ref) return V.success(c, d.b, d.items || []);
    return V.notFound(c);
  }
  return V.notFound(c);
}

async function main() {
  var p = location.pathname; if (BASE && p.indexOf(BASE) === 0) p = p.slice(BASE.length);
  p = p.replace(/\/index\.html$/, '').replace(/\/+$/, '') || '/';
  var q = Object.fromEntries(new URL(location.href).searchParams);
  var lm = /^\/lang\/(ar|en)$/.exec(p);
  if (lm) { localStorage.setItem('az_lang', lm[1]); var nx = q.next || '/'; if (!/^\/(?!\/)/.test(nx)) nx = '/'; return go(nx); }
  try {
    if (p === '/admin' || p.indexOf('/admin/') === 0) return await adminGet(p, q);
    await loadPublic();
    show(await routePublic(p, q));
  } catch (e) {
    console.error(e);
    show('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>خطأ</title><body style="font-family:sans-serif;padding:3rem;text-align:center;background:#F4EBDD"><h1>تعذر تحميل الصفحة</h1><p>Could not load the page. Check your connection and <a href="' + location.href + '">try again</a>.</p></body>');
  }
}

// ---------- images ----------
function toBlob(file, max, qual) {
  return createImageBitmap(file).then(function (bm) {
    var s = Math.min(1, max / Math.max(bm.width, bm.height)); var cv = document.createElement('canvas'); cv.width = Math.round(bm.width * s); cv.height = Math.round(bm.height * s);
    cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
    return new Promise(function (res) { cv.toBlob(res, 'image/jpeg', qual); });
  });
}
function blobToDataUrl(b) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.readAsDataURL(b); }); }
var OKTYPE = /^image\/(jpeg|png|webp)$/;
async function uploadPublic(file, tok) {
  if (!OKTYPE.test(file.type) || file.size > 12 * 1048576) return null;
  var blob = await toBlob(file, 1100, 0.82); var name = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)) + '.jpg';
  var r = await _fetch(SB + '/storage/v1/object/azhar-img/' + name, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'image/jpeg' }, body: blob });
  if (!r.ok) return null;
  return SB + '/storage/v1/object/public/azhar-img/' + name;
}

// ---------- API shim used by the page scripts ----------
function jres(o, status) { return new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json' } }); }
async function formToObj(fd) {
  var f = {}, files = [];
  fd.forEach(function (v, k) { if (v instanceof File) { if (v.size) files.push({ field: k, file: v }); return; } if (f[k] === undefined) f[k] = v; else if (Array.isArray(f[k])) f[k].push(v); else f[k] = [f[k], v]; });
  return { fields: f, files: files };
}
async function api(path, url, opt) {
  var method = (opt && opt.method || 'GET').toUpperCase();
  if (path === '/api/availability') {
    var start = url.searchParams.get('start') || '', end = url.searchParams.get('end') || start;
    if (!U.isDate(start) || !U.isDate(end) || end < start || end > U.addDays(start, 30)) return jres({ ok: false, error: 'date' }, 400);
    if (start < U.cairoToday()) return jres({ ok: false, error: 'past' }, 400);
    var slug = url.searchParams.get('slug');
    var rows = slug ? db.prepare('SELECT * FROM products WHERE visible=1 AND slug=?').all(slug) : db.prepare('SELECT * FROM products WHERE visible=1').all();
    var out = {}; rows.forEach(function (r) { out[r.slug] = { available: DB.availableQty(r, start, end), stock: r.stock_qty }; });
    return jres({ ok: true, start: start, end: end, items: out });
  }
  if (path === '/api/estimate' && method === 'POST') { var w = JSON.parse(opt.body || '{}'); return jres(Object.assign({ ok: true }, B.estimate(w || {}))); }
  if (path === '/api/bookings' && method === 'POST') {
    var body = await formToObj(opt.body); var f = body.fields;
    if (f.website) return jres({ ok: true, ref: 'AD-000000-XXXX', redirect: BASE + '/' });
    var t = parseInt(f._t); if (!t || Date.now() - t < 2500 || Date.now() - t > 48 * 3600e3) return jres({ ok: false, errors: { _: 'generic' } }, 400);
    var items = []; Object.keys(f).forEach(function (k) { if (k.indexOf('qty_') === 0) { var qn = parseInt(f[k]) || 0; if (qn > 0) items.push({ slug: k.slice(4), qty: qn }); } });
    var imgs = [];
    var max = parseInt(DB.getSetting('max_ref_images')) || 3;
    for (var i = 0; i < Math.min(max, body.files.filter(function (x) { return x.field === 'ref'; }).length); i++) {
      var fl = body.files.filter(function (x) { return x.field === 'ref'; })[i].file;
      if (!OKTYPE.test(fl.type) || fl.size > 4194304) return jres({ ok: false, errors: { ref: 'imgBad' } }, 400);
      try { imgs.push(await blobToDataUrl(await toBlob(fl, 800, 0.7))); } catch (e) { return jres({ ok: false, errors: { ref: 'imgBad' } }, 400); }
    }
    var j2 = function (v) { return Array.isArray(v) ? v.join(', ') : v; };
    var payload = { customer_name: f.customer_name, phone: f.phone, email: f.email, occasion: f.occasion, event_date: f.event_date, return_date: f.return_date, start_time: f.start_time, end_time: f.end_time,
      address: f.address, area: f.area, colors: j2(f.colors), services: j2(f.services), budget: f.budget, notes: f.notes, kind: f.kind, wizard: f.wizard, items: items, ref_images: imgs };
    Object.keys(payload).forEach(function (k) { if (payload[k] === undefined) delete payload[k]; });
    var r;
    try { r = await rpc('azhar_create_booking', { f: payload, p_lang: langOf() }); } catch (e) { return jres({ ok: false, errors: { _: 'generic' } }, 500); }
    if (!r.ok) return jres({ ok: false, errors: r.errors, unavailable: r.unavailable }, r.errors && r.errors.items === 'unavailable' ? 409 : (r.errors && r.errors._ === 'ratelimit' ? 429 : 422));
    sessionStorage.setItem('az_done', JSON.stringify({ b: r.booking, items: r.items }));
    return jres({ ok: true, ref: r.ref, redirect: BASE + '/booking/done?ref=' + encodeURIComponent(r.ref) });
  }
  return jres({ ok: false }, 404);
}
window.fetch = function (u, opt) {
  var url; try { url = new URL(u, location.href); } catch (e) { return _fetch(u, opt); }
  if (url.origin === location.origin) { var p = url.pathname; if (BASE && p.indexOf(BASE) === 0) p = p.slice(BASE.length); if (p.indexOf('/api/') === 0) return api(p, url, opt); }
  return _fetch(u, opt);
};

// ---------- admin ----------
function loginPage(msg) {
  return ADM.page('تسجيل الدخول', (msg ? '<p class="err">' + esc(msg) + '</p>' : '') + '<form method="post" action="/admin/login" class="aform">' + ADM.fld('email', 'البريد الإلكتروني', '', 'required type="email" autocomplete="username" dir="ltr"') + ADM.fld('password', 'كلمة المرور', '', 'required type="password" autocomplete="current-password"') + '<button class="btn" type="submit">دخول</button></form>', null);
}
async function adminGet(p, q) {
  var sub = p.replace(/^\/admin/, '') || '/';
  var tok = await token();
  if (!tok) { if (sub !== '/login') return go('/admin/login'); return show(loginPage()); }
  if (sub === '/login' || sub === '/setup') return go('/admin');
  var me = await sb('GET', 'azhar_admins?select=user_id', { token: tok });
  if (!me.length) { return show(ADM.page('غير مصرح', '<p class="err">هذا الحساب ليس لديه صلاحية الإدارة.</p><form method="post" action="/admin/logout"><button class="btn btn-sm">خروج</button></form>', null)); }
  await loadAdmin(tok);
  var cap = { status: 200, headers: {}, body: '' };
  var res = { writeHead: function (s, h) { cap.status = s; Object.assign(cap.headers, h || {}); }, setHeader: function (k, v) { cap.headers[k] = v; }, end: function (b) { cap.body = b || ''; }, headersSent: false };
  var email = (getAuth() || {}).email || 'admin';
  var req = { method: 'GET', headers: {}, session: { csrf: 'x', username: email, admin_id: 1, token: 't' } };
  await ADM.handle(req, res, { pathname: '/admin' + (sub === '/' ? '' : sub), searchParams: new URLSearchParams(q) }, 'x');
  if (cap.status === 303) return go(cap.headers.Location);
  var ct = cap.headers['Content-Type'] || '';
  if (ct.indexOf('text/csv') === 0) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([cap.body], { type: 'text/csv' })); a.download = 'azhar-bookings.csv'; document.body.appendChild(a); a.click();
    return go('/admin/bookings');
  }
  show(cap.body);
}
var enc = encodeURIComponent;
function msgGo(path, m) { go(path + '?m=' + enc(m)); }
function num(v, lo, hi, d) { var n = parseInt(v); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; }
function arr(v) { return Array.isArray(v) ? v : v ? [v] : []; }
function slugify(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'design'; }
async function adminPost(p, fd) {
  var sub = p.replace(/^\/admin/, '') || '/';
  var F = (await formToObj(fd)); var files = F.files; F = F.fields; var m;
  if (sub === '/login') {
    var r = await _fetch(SB + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: String(F.email || '').trim(), password: String(F.password || '') }) });
    if (!r.ok) return show(loginPage('بيانات الدخول غير صحيحة.'));
    var j = await r.json();
    localStorage.setItem(AUTHK, JSON.stringify({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + j.expires_in, email: String(F.email).trim() }));
    return go('/admin');
  }
  if (sub === '/logout') { localStorage.removeItem(AUTHK); return go('/admin/login'); }
  var tok = await token(); if (!tok) return go('/admin/login');
  var O = { token: tok }; var email = (getAuth() || {}).email || 'admin';
  try {
    await loadAdmin(tok);
    if ((m = /^\/bookings\/(\d+)\/(status|quote|payments|notes)$/.exec(sub))) {
      var id = Number(m[1]); var b = db.prepare('SELECT * FROM bookings WHERE id=?').get(id); var back = '/admin/bookings/' + id;
      if (!b) return msgGo('/admin/bookings', 'الطلب غير موجود');
      var int = function (v) { return Math.max(0, Math.min(10000000, parseInt(v) || 0)); }; var now = new Date().toISOString();
      if (m[2] === 'status') {
        var r2 = await rpc('azhar_set_status', { p_id: id, p_status: String(F.status), p_note: String(F.note || ''), p_actor: email }, tok);
        if (!r2.ok && r2.error === 'conflict') return msgGo(back, 'لا يمكن التأكيد: يوجد حجز مؤكد متعارض لنفس القطع في هذه التواريخ.');
        return msgGo(back, r2.ok ? 'تم تحديث الحالة' : 'تعذر التحديث');
      }
      if (m[2] === 'quote') {
        var amt = parseInt(F.quote_amount); if (!(amt >= 0)) return msgGo(back, 'أدخلي مبلغاً صحيحاً');
        await sb('PATCH', 'azhar_bookings?id=eq.' + id, Object.assign({ body: { quote_amount: amt, quote_note: String(F.quote_note || '').slice(0, 500), updated_at: now } }, O));
        if (['New Inquiry', 'Under Review'].indexOf(b.status) > -1) await rpc('azhar_set_status', { p_id: id, p_status: 'Quotation Sent', p_note: 'تم تسجيل عرض السعر', p_actor: email }, tok);
        return msgGo(back, 'تم حفظ عرض السعر');
      }
      if (m[2] === 'payments') {
        await sb('PATCH', 'azhar_bookings?id=eq.' + id, Object.assign({ body: { deposit_amount: int(F.deposit_amount), deposit_paid: F.deposit_paid ? 1 : 0, insurance_amount: int(F.insurance_amount), insurance_paid: F.insurance_paid ? 1 : 0, transport_cost: int(F.transport_cost), install_cost: int(F.install_cost), updated_at: now } }, O));
        return msgGo(back, 'تم الحفظ');
      }
      await sb('PATCH', 'azhar_bookings?id=eq.' + id, Object.assign({ body: { admin_notes: String(F.admin_notes || '').slice(0, 2000) } }, O));
      return msgGo(back, 'تم الحفظ');
    }
    if (sub === '/products/save') {
      var name_ar = String(F.name_ar || '').trim().slice(0, 100), name_en = String(F.name_en || '').trim().slice(0, 100);
      if (!name_ar || !name_en) return msgGo('/admin/products', 'الاسم مطلوب بالعربية والإنجليزية');
      var COL = B.COLORS, OCC = B.OCCASIONS, TY = V.TYPES;
      var t = function (x) { return String(F[x] || '').trim().slice(0, 300); };
      var vals = { name_ar: name_ar, name_en: name_en, desc_ar: String(F.desc_ar || '').slice(0, 600), desc_en: String(F.desc_en || '').slice(0, 600),
        flower_type: TY.some(function (x) { return x[0] === F.flower_type; }) ? F.flower_type : 'rose', height_cm: num(F.height_cm, 30, 400, 150), diameter_cm: num(F.diameter_cm, 10, 300, 60),
        colors: JSON.stringify(arr(F.colors).filter(function (c) { return COL.some(function (x) { return x[0] === c; }); })),
        materials_ar: t('materials_ar'), materials_en: t('materials_en'), base_ar: t('base_ar'), base_en: t('base_en'), venue_ar: t('venue_ar'), venue_en: t('venue_en'), use_ar: t('use_ar'), use_en: t('use_en'),
        occasions: JSON.stringify(arr(F.occasions).filter(function (c) { return OCC.some(function (x) { return x[0] === c; }); })),
        price_egp: num(F.price_egp, 0, 1e7, 0), rental_days: num(F.rental_days, 1, 30, 1), stock_qty: num(F.stock_qty, 0, 99, 0), visible: F.visible ? 1 : 0, featured: F.featured ? 1 : 0, popular: F.popular ? 1 : 0, is_sample: F.is_sample ? 1 : 0 };
      var pid = parseInt(F.id) || 0, imgs = [];
      if (pid) { var old = db.prepare('SELECT images FROM products WHERE id=?').get(pid); if (!old) return msgGo('/admin/products', 'المنتج غير موجود'); var rm = arr(F.remove_img); imgs = jparse(old.images).filter(function (n) { return rm.indexOf(n) < 0; }); }
      var bad = 0, imf = files.filter(function (x) { return x.field === 'img'; }).slice(0, 8);
      for (var i = 0; i < imf.length; i++) { var u = await uploadPublic(imf[i].file, tok); if (u) imgs.push(u); else bad++; }
      vals.images = JSON.stringify(imgs);
      if (pid) { await sb('PATCH', 'azhar_products?id=eq.' + pid, Object.assign({ body: vals }, O)); }
      else {
        var slug = slugify(name_en), n = 1; while (db.prepare('SELECT 1 FROM products WHERE slug=?').get(slug)) slug = slugify(name_en) + '-' + (++n);
        vals.slug = slug; vals.sort = (db.prepare('SELECT COALESCE(MAX(sort),0)+1 s FROM products').get().s);
        var row = await sb('POST', 'azhar_products', Object.assign({ body: vals, prefer: 'return=representation' }, O)); pid = row[0].id;
      }
      return msgGo('/admin/products/' + pid, 'تم الحفظ' + (bad ? ' (تعذر رفع ' + bad + ' صورة: الحجم أو النوع غير مسموح)' : ''));
    }
    if ((m = /^\/products\/(\d+)\/(toggle|delete)$/.exec(sub))) {
      var pi = Number(m[1]);
      if (m[2] === 'toggle') { var cr = db.prepare('SELECT visible FROM products WHERE id=?').get(pi); await sb('PATCH', 'azhar_products?id=eq.' + pi, Object.assign({ body: { visible: cr && cr.visible ? 0 : 1 } }, O)); return msgGo('/admin/products', 'تم التحديث'); }
      if (db.prepare('SELECT 1 FROM booking_items WHERE product_id=?').get(pi)) return msgGo('/admin/products', 'لا يمكن حذف منتج له حجوزات. أخفيه بدلاً من ذلك.');
      await sb('DELETE', 'azhar_products?id=eq.' + pi, O); return msgGo('/admin/products', 'تم الحذف');
    }
    if (sub === '/gallery/add') {
      var cats = ['Weddings', 'Engagements', 'Store Openings', 'Floral Art', 'Behind The Scenes'];
      var gf = files.find(function (x) { return x.field === 'img'; }); var gu = gf ? await uploadPublic(gf.file, tok) : null;
      if (!gu) return msgGo('/admin/content', 'تعذر رفع الصورة: النوع أو الحجم غير مسموح');
      await sb('POST', 'azhar_gallery', Object.assign({ body: { category: cats.indexOf(F.category) > -1 ? F.category : cats[3], title_ar: String(F.title_ar || '').slice(0, 120), title_en: String(F.title_en || '').slice(0, 120), file: gu } }, O));
      return msgGo('/admin/content', 'تمت الإضافة');
    }
    if ((m = /^\/gallery\/(\d+)\/delete$/.exec(sub))) { await sb('DELETE', 'azhar_gallery?id=eq.' + Number(m[1]), O); return msgGo('/admin/content', 'تم الحذف'); }
    if (sub === '/testimonials/add') {
      var nm = String(F.name || '').trim().slice(0, 60); if (!nm || !(F.text_ar || F.text_en)) return msgGo('/admin/content', 'الاسم والنص مطلوبان');
      await sb('POST', 'azhar_testimonials', Object.assign({ body: { name: nm, text_ar: String(F.text_ar || '').slice(0, 500), text_en: String(F.text_en || '').slice(0, 500) } }, O));
      return msgGo('/admin/content', 'تمت الإضافة');
    }
    if ((m = /^\/testimonials\/(\d+)\/delete$/.exec(sub))) { await sb('DELETE', 'azhar_testimonials?id=eq.' + Number(m[1]), O); return msgGo('/admin/content', 'تم الحذف'); }
    if (sub === '/appearance') {
      var kv2 = [], th = String(F.theme || ''), failed = 0;
      if (th) { if (!((V.LUXE.THEMES || []).some(function (t) { return t.id === th; }))) return msgGo('/admin/appearance', 'ثيم غير معروف'); kv2.push({ key: 'theme', value: th }); }
      ['logo_url', 'hero_url', 'bg_url'].forEach(function (k) { if (F['rm_' + k]) kv2.push({ key: k, value: '' }); });
      for (var ai = 0; ai < files.length; ai++) {
        var fk = files[ai].field; if (['logo_url', 'hero_url', 'bg_url'].indexOf(fk) < 0) continue;
        var au = await uploadAsset(files[ai].file, tok);
        if (au) { kv2 = kv2.filter(function (x) { return x.key !== fk; }); kv2.push({ key: fk, value: au }); } else failed++;
      }
      if (kv2.length) await sb('POST', 'azhar_settings?on_conflict=key', Object.assign({ body: kv2, prefer: 'resolution=merge-duplicates' }, O));
      return msgGo('/admin/appearance', failed ? 'تم الحفظ، لكن تعذر رفع ملف (png أو jpg أو webp حتى 3 ميغابايت)' : 'تم حفظ المظهر');
    }
    if (sub === '/texts') {
      var cur = await sb('GET', 'azhar_settings?select=key,value&key=in.(texts_ar,texts_en)', O) || [], ma = {}, me = {};
      cur.forEach(function (r) { try { var o = JSON.parse(r.value) || {}; if (r.key === 'texts_ar') ma = o; else me = o; } catch (e) { } });
      var n = Math.min(parseInt(F.n) || 0, 2000);
      for (var ti = 0; ti < n; ti++) {
        var oa = F['oa_' + ti], oe = F['oe_' + ti]; if (oa === undefined) continue;
        var na = String(F['a_' + ti] === undefined ? oa : F['a_' + ti]).slice(0, 2000), ne = String(F['e_' + ti] === undefined ? oe : F['e_' + ti]).slice(0, 2000);
        if (na === oa) delete ma[oa]; else ma[oa] = na;
        if (ne === oe) delete me[oe]; else me[oe] = ne;
      }
      await sb('POST', 'azhar_settings?on_conflict=key', Object.assign({ body: [{ key: 'texts_ar', value: JSON.stringify(ma) }, { key: 'texts_en', value: JSON.stringify(me) }], prefer: 'resolution=merge-duplicates' }, O));
      return msgGo('/admin/texts', 'تم حفظ النصوص');
    }
    if (sub === '/settings') {
      var wn = String(F.whatsapp_number || '').replace(/[^\d]/g, '');
      if (wn && (wn.length < 8 || wn.length > 15)) return msgGo('/admin/settings', 'رقم واتساب غير صحيح');
      var kv = [['whatsapp_number', wn], ['min_notice_days', String(num(F.min_notice_days, 0, 60, 0))],
        ['service_areas', JSON.stringify(String(F.service_areas || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 30).map(function (x) { return x.slice(0, 60); }))],
        ['delivery_note_ar', String(F.delivery_note_ar || '').slice(0, 300)], ['delivery_note_en', String(F.delivery_note_en || '').slice(0, 300)]].map(function (x) { return { key: x[0], value: x[1] }; });
      await sb('POST', 'azhar_settings?on_conflict=key', Object.assign({ body: kv, prefer: 'resolution=merge-duplicates' }, O));
      return msgGo('/admin/settings', 'تم حفظ الإعدادات');
    }
    if ((m = /^\/packages\/(\d+)$/.exec(sub))) { await sb('PATCH', 'azhar_packages?id=eq.' + Number(m[1]), Object.assign({ body: { price_egp: num(F.price_egp, 0, 1e7, 0) } }, O)); return msgGo('/admin/settings', 'تم تحديث السعر'); }
    if (sub === '/password') {
      var nx = String(F.next || '');
      var chk = await _fetch(SB + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, password: String(F.current || '') }) });
      if (!chk.ok || nx.length < 10) return msgGo('/admin/settings', 'تعذر التغيير: تحققي من كلمة المرور الحالية وطول الجديدة');
      var up = await _fetch(SB + '/auth/v1/user', { method: 'PUT', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: nx }) });
      return msgGo('/admin/settings', up.ok ? 'تم تغيير كلمة المرور' : 'تعذر تغيير كلمة المرور');
    }
  } catch (e) { console.error(e); return msgGo('/admin', 'حدث خطأ: ' + (e.message || '').slice(0, 120)); }
  return go('/admin');
}

async function uploadAsset(file, tok) {
  if (!OKTYPE.test(file.type) || file.size > 3 * 1048576) return null;
  var ext = file.type === 'image/png' ? '.png' : file.type === 'image/webp' ? '.webp' : '.jpg';
  var name = 'site-' + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)) + ext;
  var r = await _fetch(SB + '/storage/v1/object/azhar-img/' + name, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': file.type }, body: file });
  if (!r.ok) return null;
  return SB + '/storage/v1/object/public/azhar-img/' + name;
}

// ---------- form interception ----------
async function onSubmit(ev) {
  {
    var form = ev.target; if (!form || form.tagName !== 'FORM' || ev.defaultPrevented) return;
    if ((form.method || 'get').toLowerCase() !== 'post') return;
    var path = new URL(form.action || location.href, location.href).pathname; if (BASE && path.indexOf(BASE) === 0) path = path.slice(BASE.length);
    if (path.indexOf('/admin') === 0) { ev.preventDefault(); var fd = new FormData(form); var btn = form.querySelector('button'); if (btn) btn.disabled = true; return adminPost(path, fd); }
    if (path === '/track') {
      ev.preventDefault(); var f = Object.fromEntries(new FormData(form)); var c = V.ctx({ pathname: '/track' }, langOf());
      var r; try { r = await rpc('azhar_track', { p_ref: f.ref, p_phone: f.phone }); } catch (e) { r = null; }
      var html = r ? V.track(c, { b: r.b, items: r.items, log: r.log }, f) : V.track(c, 'notfound', f);
      return show(html);
    }
  }
}
function install() { document.addEventListener('submit', onSubmit); }
window.AZRT = { init: async function (SQL) { DB._init(SQL); install(); await main(); } };
})();

})();
