// ============================================
//  與後台（Google 試算表）溝通，不用改
//  CONFIG.API_URL 留空時 = 試用模式，資料只存在本機瀏覽器
// ============================================
const STATUS = {
  new: '新訂單', cooking: '製作中', ready: '可取餐', done: '已完成', cancel: '已取消',
};

const API = {
  demo: !CONFIG.API_URL,
  async call(action, data = {}) {
    if (this.demo) return DemoBackend.handle(Object.assign({ action }, JSON.parse(JSON.stringify(data))));
    const res = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action }, data)),
    });
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || '發生錯誤');
    return j;
  },
};

// ---- 試用模式：用瀏覽器 localStorage 模擬 Google 試算表後台 ----
const DemoBackend = {
  PIN: '1234',
  load(k, d) { try { return JSON.parse(localStorage.getItem('demo_' + k)) ?? d; } catch (e) { return d; } },
  save(k, v) { localStorage.setItem('demo_' + k, JSON.stringify(v)); },
  today() {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' }).format(new Date());
  },
  defHours() { return { enabled: true, days: [false, true, true, true, true, true, true], open: '05:00', close: '12:00' }; },
  inHours(h) {
    if (!h || !h.enabled) return true;
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Taipei', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
    const hm = p.hour + ':' + p.minute;
    return !!h.days[day] && hm >= h.open && hm < h.close;
  },
  hoursText(h) {
    if (!h || !h.enabled) return '';
    const names = '日一二三四五六', order = [1, 2, 3, 4, 5, 6, 0];
    const on = order.filter(d => h.days[d]), off = order.filter(d => !h.days[d]);
    if (!on.length) return '目前公休';
    const idx = on.map(d => order.indexOf(d));
    const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
    const dayText = on.length === 7 ? '每天' : (contiguous && on.length > 2 ? '週' + names[on[0]] + '～' + names[on[on.length - 1]] : '週' + on.map(d => names[d]).join('、'));
    return dayText + ' ' + h.open + '–' + h.close + (off.length && off.length < 7 ? '｜週' + off.map(d => names[d]).join('、') + '公休' : '');
  },

  checkPin(r) { if (String(r.pin) !== this.PIN) throw new Error('密碼錯誤'); },
  handle(r) {
    const s = this.load('settings', { open: true, soldOut: [] });
    const orders = this.load('orders', []);
    switch (r.action) {
      case 'getState': {
        const h = s.hours || this.defHours(), inH = this.inHours(h);
        return { ok: true, open: s.open && inH, closedReason: !inH ? 'hours' : (!s.open ? 'manual' : ''),
          hoursText: this.hoursText(h), hours: h, soldOut: s.soldOut };
      }
      case 'placeOrder': {
        if (!s.open) throw new Error('目前暫停接單，請稍後再試');
        if (!this.inHours(s.hours || this.defHours())) throw new Error('目前不是營業時間（' + this.hoursText(s.hours || this.defHours()) + '）');
        const date = this.today();
        const seq = this.load('seq', {});
        seq[date] = (seq[date] || 0) + 1;
        this.save('seq', seq);
        const o = r.order;
        const total = o.items.reduce((a, i) => a + i.unit * i.qty, 0);
        const order = {
          id: Math.random().toString(36).slice(2) + Date.now().toString(36),
          date, number: seq[date], code: (o.type === 'dinein' ? '內用' : '自取') + seq[date],
          type: o.type, name: o.name, phone: o.phone, pickup: o.pickup, note: o.note,
          items: o.items, total, status: 'new', createdAt: new Date().toISOString(), lineName: o.lineName || '',
        };
        orders.push(order);
        this.save('orders', orders);
        return { ok: true, id: order.id, code: order.code, number: order.number, total };
      }
      case 'getOrder': {
        const o = orders.find(x => x.id === r.id);
        if (!o) throw new Error('找不到訂單');
        return { ok: true, order: o };
      }
      case 'adminList':
        this.checkPin(r);
        { const h = s.hours || this.defHours();
          return { ok: true, open: s.open, inHours: this.inHours(h), hours: h, hoursText: this.hoursText(h),
            soldOut: s.soldOut, orders: orders.filter(o => o.date === this.today()) }; }
      case 'adminSetStatus': {
        this.checkPin(r);
        const o = orders.find(x => x.id === r.id);
        if (o) { o.status = r.status; o.cancelReason = r.status === 'cancel' ? String(r.reason || '').slice(0, 100) : ''; this.save('orders', orders); }
        return { ok: true };
      }
      case 'adminSetHours': this.checkPin(r); s.hours = r.hours; this.save('settings', s); return { ok: true };
      case 'adminSetOpen': this.checkPin(r); s.open = !!r.open; this.save('settings', s); return { ok: true };
      case 'adminSetSoldOut': this.checkPin(r); s.soldOut = r.soldOut || []; this.save('settings', s); return { ok: true };
    }
    throw new Error('未知的動作');
  },
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function lineText(i) {
  return i.name + (i.opts && i.opts.length ? '（' + i.opts.join('、') + '）' : '');
}
