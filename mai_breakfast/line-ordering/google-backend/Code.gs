/**
 * 北大麥香 線上點餐 — 後台程式（Google Apps Script）
 * 訂單會存進這個 Google 試算表的「訂單」分頁。
 *
 * ★ 請先把下面的密碼改成你自己的（店家接單畫面登入用）
 */
const ADMIN_PIN = '1234';

/**
 * （選填）取消訂單時，用官方帳號傳 LINE 訊息通知客人。
 * 貼上 Messaging API 的「Channel access token (long-lived)」即可開啟；留空 = 不傳。
 * 每則通知會用掉官方帳號每月免費訊息額度 1 則（只有取消時才傳）。
 */
const LINE_CHANNEL_TOKEN = '';
const SHOP_NAME = '北大麥香';
const SHOP_PHONE = '0966771422';

const TZ = 'Asia/Taipei';
const SHEET_NAME = '訂單';
const HEADERS = ['訂單ID', '日期', '號碼', '取餐編號', '用餐方式', '稱呼', '電話', '取餐時間',
  '餐點內容', '備註', '金額', '狀態', '下單時間', 'LINE名稱', 'LINE ID', '明細(系統用)', '取消原因'];
const COL = { id: 1, date: 2, number: 3, code: 4, type: 5, name: 6, phone: 7, pickup: 8, text: 9, note: 10, total: 11, status: 12, createdAt: 13, lineName: 14, lineId: 15, json: 16, reason: 17 };
const STATUS_TEXT = { new: '新訂單', cooking: '製作中', ready: '可取餐', done: '已完成', cancel: '已取消' };
const STATUS_KEY = Object.fromEntries(Object.entries(STATUS_TEXT).map(([k, v]) => [v, k]));
const SCAN_ROWS = 400;
const CUST_SHEET = '客人';
const CUST_HEADERS = ['LINE ID', 'LINE名稱', '稱呼', '電話', '常用用餐方式', '最後下單時間', '下單次數']; // 只讀最後幾列，速度比較快

/** 第一次使用：在編輯器上方選「setup」按執行，建立訂單分頁 */
function setup() {
  sheet_();
  custSheet_();
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('OPEN')) p.setProperty('OPEN', '1');
  if (!p.getProperty('SOLDOUT')) p.setProperty('SOLDOUT', '[]');
  Logger.log('設定完成！接下來請按「部署 → 新增部署作業」。');
}

function doGet() {
  return json_({ ok: true, message: '北大麥香點餐系統運作中' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    const fn = ACTIONS[req.action];
    if (!fn) throw new Error('未知的動作');
    return json_(Object.assign({ ok: true }, fn(req)));
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

const ACTIONS = {
  getState() {
    const h = hours_(), manual = manualOpen_(), inH = inHours_(h);
    return { open: manual && inH, closedReason: !manual ? 'manual' : (!inH ? 'hours' : ''),
      hoursText: hoursText_(h), hours: h, soldOut: soldOut_() };
  },

  placeOrder(req) {
    if (!isOpen_()) throw new Error(manualOpen_() ? '目前不是營業時間（' + hoursText_(hours_()) + '）' : '目前暫停接單，請稍後再試');
    const o = req.order || {};
    const type = o.type === 'dinein' ? 'dinein' : 'takeout';
    const name = clip_(o.name, 20);
    if (!name) throw new Error('請填寫稱呼');
    const items = (Array.isArray(o.items) ? o.items : []).slice(0, 40).map(i => ({
      id: clip_(i.id, 10), name: clip_(i.name, 40),
      opts: (Array.isArray(i.opts) ? i.opts : []).slice(0, 12).map(x => clip_(x, 20)),
      unit: Math.max(0, Math.min(1000, Math.round(Number(i.unit) || 0))),
      qty: Math.max(1, Math.min(20, Math.round(Number(i.qty) || 1))),
    }));
    if (!items.length) throw new Error('購物車是空的');
    const sold = soldOut_();
    const bad = items.find(i => sold.indexOf(i.id) >= 0);
    if (bad) throw new Error('「' + bad.name + '」剛剛賣完了，請移除後再送出');
    const total = items.reduce((a, i) => a + i.unit * i.qty, 0);
    const text = items.map(i => i.name + (i.opts.length ? '（' + i.opts.join('、') + '）' : '') + ' ×' + i.qty).join('\n');

    const uid = lineUserId_(req.accessToken);   // 由 LINE 驗證過的客人身分

    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const now = new Date();
      const date = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
      const props = PropertiesService.getScriptProperties();
      const number = Number(props.getProperty('SEQ_' + date) || 0) + 1;   // 每天從 1 號開始
      props.setProperty('SEQ_' + date, String(number));
      const code = (type === 'dinein' ? '內用' : '自取') + number;
      const id = Utilities.getUuid();
      // 前面加 ' 讓試算表把日期、時間、電話當成文字，不會自動轉格式
      sheet_().appendRow([id, "'" + date, number, code, type === 'dinein' ? '內用' : '外帶自取', safe_(name),
        txt_(clip_(o.phone, 15)), txt_(clip_(o.pickup, 10) || '盡快'), safe_(text), safe_(clip_(o.note, 200)), total,
        STATUS_TEXT.new, "'" + Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm:ss'),
        safe_(clip_(o.lineName, 40)), uid, JSON.stringify(items)]);
      if (uid) saveCustomer_(uid, clip_(o.lineName, 40), name, clip_(o.phone, 15), type, now);
      return { id, code, number, total };
    } finally {
      lock.releaseLock();
    }
  },

  // 用 LINE 身分找回客人上次填的稱呼、電話
  getCustomer(req) {
    const uid = lineUserId_(req.accessToken);
    if (!uid) return { customer: null };
    const r = findCustomer_(uid);
    if (!r) return { customer: null };
    return { customer: { name: String(r.values[2]), phone: String(r.values[3]),
      type: r.values[4] === '內用' ? 'dinein' : 'takeout' } };
  },

  getOrder(req) {
    const r = findRow_(req.id);
    if (!r) throw new Error('找不到訂單');
    const o = rowToOrder_(r.values);
    delete o.phone;
    return { order: o };
  },

  adminList(req) {
    checkPin_(req);
    const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    const orders = lastRows_().map(rowToOrder_).filter(o => o.date === today);
    const h = hours_();
    return { open: manualOpen_(), inHours: inHours_(h), hours: h, hoursText: hoursText_(h), soldOut: soldOut_(), orders };
  },

  adminSetStatus(req) {
    checkPin_(req);
    if (!STATUS_TEXT[req.status]) throw new Error('狀態錯誤');
    const r = findRow_(req.id);
    if (!r) throw new Error('找不到訂單');
    const before = r.values[COL.status - 1];
    const sh = sheet_();
    sh.getRange(r.row, COL.status).setValue(STATUS_TEXT[req.status]);
    if (req.status === 'cancel') {
      const reason = clip_(req.reason, 100);
      sh.getRange(r.row, COL.reason).setValue(safe_(reason));
      if (before !== STATUS_TEXT.cancel) notifyCancel_(String(r.values[COL.lineId - 1] || ''), String(r.values[COL.code - 1]), reason);
    } else if (before === STATUS_TEXT.cancel) {
      sh.getRange(r.row, COL.reason).setValue('');   // 恢復訂單就清掉原因
    }
    return {};
  },

  adminSetHours(req) {
    checkPin_(req);
    const t = x => /^\d\d:\d\d$/.test(String(x)) ? String(x) : null;
    const h = req.hours || {};
    const days = (Array.isArray(h.days) ? h.days : []).slice(0, 7).map(Boolean);
    while (days.length < 7) days.push(false);
    if (h.enabled && (!t(h.open) || !t(h.close) || t(h.open) >= t(h.close))) throw new Error('營業時間格式不對');
    PropertiesService.getScriptProperties().setProperty('HOURS', JSON.stringify({
      enabled: !!h.enabled, days, open: t(h.open) || '05:00', close: t(h.close) || '12:00' }));
    return {};
  },

  adminSetOpen(req) {
    checkPin_(req);
    PropertiesService.getScriptProperties().setProperty('OPEN', req.open ? '1' : '0');
    return {};
  },

  adminSetSoldOut(req) {
    checkPin_(req);
    const ids = (Array.isArray(req.soldOut) ? req.soldOut : []).map(x => clip_(x, 10)).slice(0, 300);
    PropertiesService.getScriptProperties().setProperty('SOLDOUT', JSON.stringify(ids));
    return {};
  },
};

// ---------- LINE 通知 ----------
function notifyCancel_(userId, code, reason) {
  if (!LINE_CHANNEL_TOKEN || !userId) return;
  try {
    UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + LINE_CHANNEL_TOKEN },
      payload: JSON.stringify({ to: userId, messages: [{ type: 'text',
        text: '【' + SHOP_NAME + '】很抱歉，您的訂單「' + code + '」已被店家取消，不用到店取餐，也不需要付款。\n' +
          (reason ? '原因：' + reason + '\n' : '') + '如有疑問請來電 ' + SHOP_PHONE + '，謝謝！' }] }),
    });
  } catch (e) { /* 通知失敗不影響取消 */ }
}

// ---------- 客人資料 ----------
function lineUserId_(token) {
  if (!token) return '';
  try {
    const res = UrlFetchApp.fetch('https://api.line.me/v2/profile', {
      headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) return '';
    return JSON.parse(res.getContentText()).userId || '';
  } catch (e) { return ''; }
}
function custSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CUST_SHEET);
  if (!sh) {
    sh = ss.insertSheet(CUST_SHEET);
    sh.appendRow(CUST_HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, CUST_HEADERS.length).setFontWeight('bold').setBackground('#f6d34a');
    sh.hideColumns(1);
  }
  return sh;
}
function findCustomer_(uid) {
  const sh = custSheet_();
  const last = sh.getLastRow();
  if (last < 2) return null;
  const values = sh.getRange(2, 1, last - 1, CUST_HEADERS.length).getValues();
  for (let i = 0; i < values.length; i++) if (values[i][0] === uid) return { row: i + 2, values: values[i] };
  return null;
}
function saveCustomer_(uid, lineName, name, phone, type, now) {
  const row = [uid, safe_(lineName), safe_(name), txt_(phone), type === 'dinein' ? '內用' : '外帶自取',
    "'" + Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm')];
  const r = findCustomer_(uid);
  if (r) custSheet_().getRange(r.row, 1, 1, 7).setValues([row.concat([Number(r.values[6] || 0) + 1])]);
  else custSheet_().appendRow(row.concat([1]));
}

// ---------- 小工具 ----------
function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (sh && sh.getRange(1, COL.reason).getValue() !== '取消原因') {
    sh.getRange(1, COL.reason).setValue('取消原因').setFontWeight('bold').setBackground('#f6d34a');
  }
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME, 0);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#f6d34a');
    sh.setColumnWidth(COL.text, 280);
    sh.hideColumns(COL.id); sh.hideColumns(COL.json);
  }
  return sh;
}
function lastRows_() {
  const sh = sheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const start = Math.max(2, last - SCAN_ROWS + 1);
  return sh.getRange(start, 1, last - start + 1, HEADERS.length).getValues();
}
function findRow_(id) {
  if (!id) return null;
  const sh = sheet_();
  const last = sh.getLastRow();
  if (last < 2) return null;
  const start = Math.max(2, last - SCAN_ROWS + 1);
  const values = sh.getRange(start, 1, last - start + 1, HEADERS.length).getValues();
  for (let i = values.length - 1; i >= 0; i--) {
    if (values[i][COL.id - 1] === id) return { row: start + i, values: values[i] };
  }
  return null;
}
function rowToOrder_(v) {
  const get = k => v[COL[k] - 1];
  const d = get('date');
  const created = get('createdAt');
  let items = [];
  try { items = JSON.parse(get('json')); } catch (e) {}
  return {
    id: get('id'),
    date: d instanceof Date ? Utilities.formatDate(d, TZ, 'yyyy-MM-dd') : String(d),
    number: Number(get('number')), code: String(get('code')),
    type: get('type') === '內用' ? 'dinein' : 'takeout',
    name: unsafe_(get('name')), phone: unsafe_(get('phone')),
    pickup: get('pickup') instanceof Date ? Utilities.formatDate(get('pickup'), TZ, 'HH:mm') : unsafe_(get('pickup')),
    note: unsafe_(get('note')), total: Number(get('total')),
    status: STATUS_KEY[get('status')] || 'new',
    createdAt: created instanceof Date ? created.toISOString()
      : new Date(String(created).replace(' ', 'T') + '+08:00').toISOString(),
    lineName: unsafe_(get('lineName')), items,
    cancelReason: unsafe_(get('reason')),
  };
}
// 線上點餐是否開放 = 手動開關是「開放」，而且（有設定營業時間的話）現在在營業時間內
function manualOpen_() { return PropertiesService.getScriptProperties().getProperty('OPEN') !== '0'; }
function isOpen_() { return manualOpen_() && inHours_(hours_()); }
function hours_() {
  try {
    const h = JSON.parse(PropertiesService.getScriptProperties().getProperty('HOURS') || 'null');
    if (h) return h;
  } catch (e) {}
  return { enabled: true, days: [false, true, true, true, true, true, true], open: '05:00', close: '12:00' };  // 預設：週一～六 05:00–12:00，週日公休
}
function inHours_(h) {
  if (!h.enabled) return true;
  const now = new Date();
  const day = Number(Utilities.formatDate(now, TZ, 'u')) % 7;   // 0 = 週日
  const hm = Utilities.formatDate(now, TZ, 'HH:mm');
  return !!h.days[day] && hm >= h.open && hm < h.close;
}
function hoursText_(h) {
  if (!h.enabled) return '';
  const names = '日一二三四五六', order = [1, 2, 3, 4, 5, 6, 0];
  const on = order.filter(d => h.days[d]), off = order.filter(d => !h.days[d]);
  if (!on.length) return '目前公休';
  // 連續的日子寫成「一～六」
  const idx = on.map(d => order.indexOf(d));
  const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  const dayText = on.length === 7 ? '每天' : (contiguous && on.length > 2 ? '週' + names[on[0]] + '～' + names[on[on.length - 1]] : '週' + on.map(d => names[d]).join('、'));
  return dayText + ' ' + h.open + '–' + h.close + (off.length && off.length < 7 ? '｜週' + off.map(d => names[d]).join('、') + '公休' : '');
}
function soldOut_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SOLDOUT') || '[]'); } catch (e) { return []; }
}
function checkPin_(req) { if (String(req.pin) !== String(ADMIN_PIN)) throw new Error('密碼錯誤'); }
function clip_(s, n) { return String(s == null ? '' : s).trim().slice(0, n); }
// 避免客人輸入的文字被試算表當成公式
function safe_(s) { s = String(s == null ? '' : s); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function txt_(s) { return s ? "'" + s : ''; }
function unsafe_(s) { return String(s == null ? '' : s); }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
