// monitor.js — v656
// المراقبة والتنبيهات + تنظيم الطلبات + منع تعارض الأجهزة.
//   MZMon  : حالة التطبيق (طابور، معلّق، أخطاء، جلسة) + شريحة تنبيه + ورقة تفاصيل + كارت في الإعدادات
//   MZNet  : سقف لعدد الطلبات اللي بتروح للسيرفر في نفس اللحظة، بترتيب
//   MZLock : منع تعديل نفس الإذن من جهازين
// الشكل كله من نفس مفردات التطبيق: .toast (الشريحة) و.qsh/.qbox (الورقة) و.card/.ln/.sm/.btn (الكارت).
// كل حاجة هنا ملفوفة بـ try/catch: أي خطأ في المونيتور مايقفلش التطبيق.
(function () {
  var C = window.ERP_CONFIG || {};
  var MONK = 'mz_mon', ALERTK = 'mz_alert', HIDEK = 'mz_hide';

  function ls(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function jget(k, d) { try { var o = JSON.parse(ls(k, '')); return (o && typeof o === 'object') ? o : d; } catch (e) { return d; } }
  function jset(k, o) { try { lsSet(k, JSON.stringify(o)); } catch (e) { } }
  function flag(n) { try { return !!(window.MZFlags && MZFlags.on(n)); } catch (e) { return false; } }
  function fmt(ts) {
    try { return ts ? new Date(ts).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—'; } catch (e) { return '—'; }
  }
  function say(m, ms) {
    try { if (window.APP && APP.toast) { APP.toast(m, ms || 6000); return; } } catch (e) { }
    try { console.log(m); } catch (e) { }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ===================== سقف الطلبات وقت الزحمة =====================
  (function netLimit() {
    if (!flag('net_limit')) return;
    if (!window.fetch || window.fetch.__mzNet) return;
    var MAX = 4, running = 0, q = [];
    var of = window.fetch;
    function pump() {
      while (running < MAX && q.length) {
        var job = q.shift();
        if (job.aborted) continue;
        running++;
        (function (j) {
          var p;
          try { p = of.call(window, j.input, j.init); } catch (e) { p = Promise.reject(e); }
          p.then(j.res, j.rej).then(function () { running--; pump(); }, function () { running--; pump(); });
        })(job);
      }
    }
    var wrapped = function (input, init) {
      var url = (typeof input === 'string') ? input : ((input && input.url) || '');
      if (!C.SUPABASE_URL || url.indexOf(C.SUPABASE_URL) !== 0) return of.apply(this, arguments);
      return new Promise(function (res, rej) {
        var job = { input: input, init: init, res: res, rej: rej };
        var sig = init && init.signal;
        if (sig) {
          if (sig.aborted) { var e1 = new Error('aborted'); e1.name = 'AbortError'; return rej(e1); }
          try {
            sig.addEventListener('abort', function () {
              job.aborted = true;
              var e2 = new Error('aborted'); e2.name = 'AbortError'; rej(e2);
            });
          } catch (e) { }
        }
        q.push(job); pump();
      });
    };
    wrapped.__mzNet = true;
    window.fetch = wrapped;
  })();

  // ===================== قياس زمن الرفع =====================
  (function flushTiming() {
    try {
      if (!window.DB || typeof DB.flush !== 'function' || DB.flush.__mzT) return;
      var of = DB.flush;
      var wrapped = function (force) {
        var t0 = Date.now();
        var p = of.apply(DB, arguments);
        try {
          return Promise.resolve(p).then(function (n) {
            try { if (window.MZPerf && MZPerf.upload && (+n || 0) > 0) MZPerf.upload(Date.now() - t0, +n, true); } catch (e) { }
            return n;
          }, function (e) {
            try { if (window.MZPerf && MZPerf.upload) MZPerf.upload(Date.now() - t0, 0, false); } catch (x) { }
            throw e;
          });
        } catch (e) { return p; }
      };
      wrapped.__mzT = true;
      DB.flush = wrapped;
    } catch (e) { }
  })();

  // ===================== منع تعديل نفس الإذن من جهازين =====================
  // قفل التعارض: بنقارن وقت آخر تعديل على السيرفر بالوقت اللي الإذن اتفتح بيه.
  // سبب استخدام الوقت مش رقم المراجعة: الرقم بيتزوّد على السيرفر (تريجر)، فالجهاز اللي حفظ
  // لسه شايف الرقم القديم — وده كان هيعمل «تعارض وهمي» مع نفسه في كل حفظة تانية.
  // وقت آخر تعديل بنكتبه إحنا، وبيتخزن في الكاش مع الصف، فمقارنته مطابقة ومستقرة.
  var LOCK = {
    // doc      = الصف اللي هنحفظه
    // baseUpd  = قيمة updated_at وقت ما الإذن اتفتح (قبل ما نكتب الوقت الجديد)
    checkBeforeSave: async function (doc, baseUpd) {
      try {
        if (!flag('optimistic_lock')) return null;              // المفتاح مقفول: صفر طلبات
        if (!doc || !doc.id) return null;                       // مفيش صف: مفيش مقارنة
        if (window.DB && DB.offline && DB.offline()) return null; // أوفلاين: الحفظ يكمّل عادي
        var tok = '';
        try { tok = await DB.sessionToken(); } catch (e) { tok = ''; }
        if (!tok) return null;                                   // مفيش جلسة: الحفظ يكمّل (هيتحفظ في الطابور)
        var u = C.SUPABASE_URL + '/rest/v1/documents?select=rev,updated_at&id=eq.' + encodeURIComponent(doc.id) + '&limit=1';
        var r = await fetch(u, { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + tok } });
        // السيرفر رد بخطأ أو الطلب قطع → **الحفظ يكمّل** عادي، ونسجّل إن المقارنة ما تمّتش للمراجعة
        if (!r || !r.ok) { noteUnchecked(doc, r ? ('HTTP ' + r.status) : 'مفيش رد'); return null; }
        var rows = await r.json();
        if (!Array.isArray(rows)) { noteUnchecked(doc, 'رد غير متوقع'); return null; }
        var srv = rows[0];
        if (!srv) return null;                                   // الصف لسه ما اترفعش للسيرفر: مفيش تعارض
        var conflict = false;
        if (baseUpd && srv.updated_at) conflict = String(srv.updated_at) !== String(baseUpd);
        else if (srv.rev != null && doc.rev != null) conflict = +srv.rev !== +doc.rev;
        return { conflict: conflict, rev: srv.rev != null ? +srv.rev : null, srvUpdatedAt: srv.updated_at || null, mine: doc.rev != null ? +doc.rev : null };
      } catch (e) {
        // أي خطأ (نت قطع في نص الفحص / مهلة / تحليل) → الحفظ يكمّل
        noteUnchecked(doc, String((e && e.message) || e));
        return null;
      }
    }
  };
  // تسجيل «مقارنة ما تمّتش» — مرة كل ١٠ دقايق بالكتير، عشان سجل الأخطاء ما يتزحمش
  function noteUnchecked(doc, why) {
    try {
      var k = 'mz_locklog';
      var last = +ls(k, 0) || 0;
      if (Date.now() - last < 10 * 60 * 1000) return;
      lsSet(k, String(Date.now()));
      if (window.DB && DB.logError) {
        DB.logError({ kind: 'conflict-unchecked', where: 'MZLock', t: 'تعارض مش متحقق منه: ' + String(why).slice(0, 80), detail: 'doc=' + (doc && doc.id) + ' — الحفظ كمّل عادي' });
      }
    } catch (e) { }
  }

  // ===================== أخطاء مفهومة =====================
  var TABLES = { documents: 'جدول الأذون', document_lines: 'بنود الأذون', items: 'جدول الأصناف', item_ids: 'جدول السيريالات', photos: 'جدول الصور', equipment: 'جدول المعدات', settings: 'الإعدادات', app_kv: 'إعدادات التطبيق', app_errors: 'سجل الأخطاء' };
  function humanErr(t, raw) {
    var str = String(raw || '').trim();
    if (!str) return '';
    var l = str.toLowerCase();
    if (/permission denied|insufficient privilege|42501/.test(l)) {
      var m = /table\s+"?([a-z_]+)"?/.exec(l);
      var name = m ? TABLES[m[1]] : '';
      return name ? ('مش مسموح أكتب في ' + name) : 'مش مسموح بالكتابة';
    }
    if (/jwt|token|session|not authenticated|\b401\b/.test(l)) return 'الجلسة انتهت — سجّل دخول تاني';
    if (/\b413\b|too large|payload too|entity too large/.test(l)) return 'الملف أكبر من المسموح';
    if (/quota|storage full|insufficient storage|no space/.test(l)) return 'مساحة التخزين اتملت';
    if (/duplicate|doc_key|unique|23505/.test(l)) return 'الإذن ده متسجل قبل كده';
    if (/abort|timed? ?out|timeout/.test(l)) return 'السيرفر اتأخر — هيحاول تاني لوحده';
    if (/failed to fetch|networkerror|network|offline|econn/.test(l)) return 'النت قطع في نص الرفع';
    if (/\b5\d\d\b/.test(l)) return 'السيرفر رد بخطأ — هيترفع لوحده لما يهدى';
    if (/\b4\d\d\b/.test(l)) return 'السيرفر رفض العملية';
    return 'الرفع ما نجحش';
  }
  // سطر عربي مفهوم فوق + النص التقني تحته صغير
  function errBlock(raw, extra) {
    var human = humanErr('', raw), tech = String(raw || '').trim(), out = '';
    if (human) out += '<div style="color:#8a5a00;font-weight:700;margin-top:3px">' + esc(human) + '</div>';
    if (tech && tech !== human) out += '<div class="sm" style="margin-top:2px;word-break:break-word" dir="ltr">' + esc(tech.slice(0, 140)) + '</div>';
    if (extra) out += '<div class="sm" style="margin-top:2px">' + esc(extra) + '</div>';
    return out;
  }
  function stateWord(t, stuck) {
    var fem = (t === 'photos' || t === 'items' || t === 'equipment');
    if (stuck) return fem ? 'معلّقة' : 'معلّق';
    return fem ? 'مستنية' : 'مستني';
  }
  function label(t) {
    return ({ documents: 'إذن', document_lines: 'بنود إذن', items: 'صنف', item_ids: 'سيريال', photos: 'صورة', equipment: 'معدة', ext_items: 'صنف خارجي', settings: 'إعدادات', app_kv: 'إعداد' })[t] || String(t || '');
  }

  // ===================== المراقبة والتنبيهات =====================
  var MZ = { lastOk: null, lastPending: -1, srvErrs: [], srvAt: 0, srvState: '', retry: 0 };
  var memo = jget(MONK, {});
  if (memo.lastOk) MZ.lastOk = memo.lastOk;

  function errBox() {
    try { var a = JSON.parse(localStorage.getItem('sg_errbox') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function val(v, dflt) { return (v && typeof v.then === 'function') ? dflt : v; }
  function arr(v) { return (v && typeof v.then === 'function') ? null : (Array.isArray(v) ? v : []); }
  var lastState = { pending: 0, items: [] };

  function state() {
    var s = { pending: 0, items: [], stuck: [], lastErr: '', lastSaveFail: 0, offline: false, noSession: false, lastOk: MZ.lastOk, errs: [], waiting: false };
    try {
      var pv = val((window.DB && DB.pending) ? DB.pending() : 0, null);
      if (pv == null) { s.waiting = true; s.pending = lastState.pending; }
      else s.pending = +pv || 0;
    } catch (e) { }
    try {
      var pi = arr((window.DB && DB.pendingInfo) ? DB.pendingInfo() : []);
      if (pi == null) { s.waiting = true; s.items = lastState.items; }
      else s.items = pi;
      s.stuck = s.items.filter(function (p) { return p && p.stuck; });
      var withErr = s.items.filter(function (p) { return p && p.err; });
      s.lastErr = withErr.length ? String(withErr[0].err || '') : '';
      lastState = { pending: s.pending, items: s.items };
    } catch (e) { }
    try { s.lastSaveFail = +window.__SAVEFAIL_AT || 0; } catch (e) { }
    try { s.offline = !!val((window.DB && DB.offline && DB.offline()) || false, false); } catch (e) { }
    try { s.noSession = !!val((window.DB && DB.noSession && DB.noSession()) || false, false); } catch (e) { }
    s.errs = errBox();
    return s;
  }

  function problem(s) {
    if (s.stuck.length === 1) return { n: 1, text: 'حاجة مش عارفة تترفع' };
    if (s.stuck.length === 2) return { n: 2, text: 'حاجتين مش مرفوعين' };
    if (s.stuck.length > 2) return { n: s.stuck.length, text: s.stuck.length + ' حاجات مش مرفوعة' };
    if (s.noSession) return { n: 1, text: 'الجلسة انتهت — سجّل دخول تاني' };
    if (s.lastSaveFail && Date.now() - s.lastSaveFail < 30 * 60 * 1000) return { n: 1, text: 'آخر حفظ ما وصلش للسيرفر' };
    if (s.pending > 0 && s.offline) return { n: s.pending, text: s.pending + ' حاجة مستنية النت' };
    if (s.pending > 0) return { n: s.pending, text: s.pending + ' حاجة في الطابور' };
    if (s.errs.length) return { n: s.errs.length, text: 'فيه ' + s.errs.length + ' خطأ متسجل' };
    var fresh = (MZ.srvErrs || []).filter(function (e) { return e && e.created_at && Date.now() - (Date.parse(e.created_at) || 0) < 60 * 60 * 1000; });
    if (fresh.length) return { n: fresh.length, text: 'فيه ' + fresh.length + ' خطأ على السيرفر في آخر ساعة' };
    return null;
  }

  // الشريحة = توست التطبيق بالحرف: نفس الكلاس .toast ومكوّناته (.tic / .ttx / .tact)،
  // بس مكانه فوق شريط التبويبات ومش بيختفي لوحده لأن المشكلة لسه موجودة.
  function banner() {
    try {
      var s = state(), p = problem(s);
      var el = document.getElementById('mzbanner');
      if (!p) { if (el) el.remove(); return; }
      var hide = jget(HIDEK, {});
      if (hide.sig === p.text && Date.now() - (+hide.at || 0) < 6 * 3600 * 1000) { if (el) el.remove(); return; }
      if (!el) {
        el = document.createElement('div');
        el.id = 'mzbanner';
        el.className = 'toast';
        el.style.cssText = 'top:auto;bottom:calc(var(--navh,96px) + 10px);z-index:9997;cursor:pointer;min-width:0;width:calc(100% - 24px);max-width:calc(100% - 24px)';
        el.onclick = function () { open(); };
        document.body.appendChild(el);
      }
      el.innerHTML = '<div class="tic" style="background:#FFF4E5;color:#D97706">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>'
        + '</div>'
        + '<div class="ttx">' + esc(p.text) + '</div>'
        + '<button class="tact" type="button">اعرض</button>';
      try {
        var act = el.querySelector('.tact');
        if (act) act.onclick = function (ev) { ev.stopPropagation(); open(); };
      } catch (e) { }
    } catch (e) { }
  }

  // الورقة: مبنية بكلام التطبيق نفسه — .qsh / .qbox / .qhd / .qx / .btn
  function open() {
    try {
      var old = document.getElementById('mzsheet'); if (old) old.remove();
      var s = state();
      var items = (s.items || []).slice(0, 30).map(function (p) {
        return '<div class="ln" style="display:flex;align-items:center;gap:10px">'
          + '<div style="flex:1 1 auto;min-width:0"><b>' + esc(label(p.t)) + '</b> · ' + esc(stateWord(p.t, !!p.stuck)) + errBlock(p.err) + '</div>'
          + '<button class="btn sm sec" style="margin:0;width:auto;flex:0 0 auto" data-t="' + esc(p.t) + '" data-id="' + esc(p.id) + '" onclick="MZA.retryOne(this.getAttribute(\'data-t\'),this.getAttribute(\'data-id\'),this)">جرّب تاني</button>'
          + '</div>';
      }).join('') || '<div class="sm">الطابور فاضي ✓</div>';

      var mobErrs = (s.errs || []).slice(-5).reverse().map(function (e) {
        return '<div class="ln">' + errBlock(e.message || e.t, String(e.where_at || e.where || '').slice(0, 60)) + '</div>';
      }).join('') || '<div class="sm">مفيش أخطاء مسجلة ✓</div>';

      var srvErrs = (MZ.srvErrs || []).map(function (e) {
        return '<div class="ln">' + errBlock(e.message || e.kind, fmt(Date.parse(e.created_at)) + (e.where_at ? ' · ' + String(e.where_at).slice(0, 40) : '')) + '</div>';
      }).join('') || '<div class="sm">' + (MZ.srvAt ? 'مفيش أخطاء على السيرفر ✓' : srvNote()) + '</div>';

      var pf = (window.MZPerf && MZPerf.stats) ? MZPerf.stats() : null;
      var perf = pf ? '<div class="ln">فتح الشاشات: متوسط <b>' + pf.screens.p50 + 'ms</b> · أسوأ 5% <b>' + pf.screens.p95 + 'ms</b> · أسوأ 1% <b>' + pf.screens.tail + 'ms</b></div>'
        + '<div class="ln">طلبات السيرفر: متوسط <b>' + pf.api.p50 + 'ms</b> · أسوأ 1% <b>' + pf.api.tail + 'ms</b> · فشل <b>' + pf.api.fails + '</b></div>'
        + (pf.uploads && pf.uploads.n ? '<div class="ln">الرفع: متوسط <b>' + pf.uploads.p50 + 'ms</b> · آخر رفعة <b>' + pf.uploads.lastMs + 'ms</b></div>' : '') : '';

      var box = document.createElement('div');
      box.id = 'mzsheet';
      box.className = 'qsh';
      box.onclick = function (ev) { if (ev.target === box) box.remove(); };
      box.innerHTML = '<div class="qbox">'
        + '<div class="qhd"><b>حالة الرفع</b><button class="qx" onclick="document.getElementById(\'mzsheet\').remove()">✕</button></div>'
        + '<div class="ln">مستني في الطابور: <b>' + s.pending + '</b></div>'
        + '<div class="ln">معلّق: <b>' + s.stuck.length + '</b></div>'
        + '<div class="ln">آخر رفع ناجح: <b>' + fmt(s.lastOk) + '</b></div>'
        + '<div class="ln">النت: <b>' + (s.offline ? 'مقفول/واقع' : 'شغال') + '</b></div>'
        + (s.lastSaveFail ? '<div class="ln">آخر حفظ فشل: <b>' + fmt(s.lastSaveFail) + '</b></div>' : '')
        + '<div class="sm" style="margin:14px 0 2px;font-weight:800;color:var(--tx)">العناصر</div>' + items
        + '<div class="sm" style="margin:14px 0 2px;font-weight:800;color:var(--tx)">آخر الأخطاء على الموبايل</div>' + mobErrs
        + '<div class="sm" style="margin:14px 0 2px;font-weight:800;color:var(--tx)">آخر أخطاء السيرفر</div>' + srvErrs
        + (perf ? '<div class="sm" style="margin:14px 0 2px;font-weight:800;color:var(--tx)">السرعة</div>' + perf : '')
        + '<button class="btn" onclick="MZA.retry()">ارفع الكل</button>'
        + '<button class="btn sec" onclick="MZA.ping()">اختبر الاتصال</button>'
        + '<button class="btn sec" onclick="MZA.hide()">قفل التنبيه ٦ ساعات</button>'
        + '</div>';
      document.body.appendChild(box);
    } catch (e) { }
  }

  function srvNote() {
    if (MZ.srvState === 'noauth') return 'محتاج تسجيل دخول عشان يقرا سجل السيرفر';
    if (MZ.srvState === 'denied') return 'مش قادر أقرا سجل السيرفر — الصلاحيات مانعة القراءة';
    if (MZ.srvState === 'error') return 'القراءة فشلت — هيعيد المحاولة لوحده';
    return 'بيقرا…';
  }

  function alertOnce(sig, msg) {
    try {
      var a = jget(ALERTK, {});
      if (a.sig === sig && Date.now() - (+a.at || 0) < 30 * 60 * 1000) return;
      jset(ALERTK, { sig: sig, at: Date.now() });
      say(msg, 8000);
    } catch (e) { }
  }

  function check() {
    try {
      var s = state();
      if (MZ.lastPending >= 0 && s.pending < MZ.lastPending) { MZ.lastOk = Date.now(); jset(MONK, { lastOk: MZ.lastOk }); }
      MZ.lastPending = s.pending;
      if (flag('alerts')) {
        if (s.stuck.length) alertOnce('stuck:' + s.stuck.length, s.stuck.length + ' حاجة مش عارفة تترفع — اضغط على الشريحة');
        else if (s.lastSaveFail && Date.now() - s.lastSaveFail < 2 * 60 * 1000) alertOnce('savefail:' + s.lastSaveFail, 'الحفظ ما وصلش للسيرفر — الشغل محفوظ على الموبايل');
      }
      banner();
      if (s.waiting) { clearTimeout(MZ.retry); MZ.retry = setTimeout(check, 2000); }
      return s;
    } catch (e) { return null; }
  }

  async function ping() {
    var t0 = Date.now();
    try {
      var tok = ''; try { tok = await DB.sessionToken(); } catch (e) { }
      var r = await fetch(C.SUPABASE_URL + '/rest/v1/?limit=0', { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (tok || C.SUPABASE_ANON_KEY) } });
      return { ok: !!(r && r.ok), ms: Date.now() - t0, code: r ? r.status : 0 };
    } catch (e) { return { ok: false, ms: Date.now() - t0, code: 0, err: String(e && e.message || e) }; }
  }

  function retry() {
    try {
      var sh = document.getElementById('mzsheet'); if (sh) sh.remove();
      say('بجرب أرفع اللي مستني…', 6000);
      Promise.resolve(DB.flush(true)).then(function (n) {
        say(n ? ('اترفع ' + n + ' ✓') : 'لسه مفيش حاجة اترفعت — شوف السبب في الحالة', 7000);
        setTimeout(check, 800);
      }, function () { say('الرفع ما نجحش — شوف السبب في الحالة', 7000); });
    } catch (e) { }
  }

  function retryOne(t, id, btn) {
    try {
      if (!t || !id) return;
      if (btn) { btn.disabled = true; btn.textContent = 'بيحاول…'; }
      var ok = (window.DB && DB.retryOp) ? DB.retryOp(t, id) : false;
      if (!ok) { if (btn) { btn.disabled = false; btn.textContent = 'مش موجود'; } return; }
      setTimeout(function () {
        var s = state();
        var still = (s.items || []).some(function (p) { return p.t === t && p.id === id && p.stuck; });
        if (btn) { btn.disabled = false; btn.textContent = still ? 'لسه معلّقة' : 'تم ✓'; }
        check();
      }, 2500);
    } catch (e) { }
  }

  // أخطاء السيرفر (app_errors) — آخر ٥، بتوكن الجلسة
  async function loadServerErrors() {
    try {
      if (!flag('alerts')) return;
      if (window.DB && DB.offline && DB.offline()) return;
      var tok = ''; try { tok = await DB.sessionToken(); } catch (e) { tok = ''; }
      if (!tok) { MZ.srvState = 'noauth'; return; }
      var u = C.SUPABASE_URL + '/rest/v1/app_errors?select=kind,where_at,message,created_at&order=created_at.desc&limit=5';
      var r = await fetch(u, { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + tok } });
      if (!r || !r.ok) { MZ.srvState = (r && (r.status === 401 || r.status === 403)) ? 'denied' : 'error'; return; }
      var rows = await r.json();
      if (!Array.isArray(rows)) { MZ.srvState = 'error'; return; }
      MZ.srvState = 'ok';
      MZ.srvErrs = rows;
      MZ.srvAt = Date.now();
      try { banner(); } catch (e) { }
      try { if (document.getElementById('mzsheet')) { open(); var b = document.querySelector('#mzsheet .qbox'); if (b) b.scrollTop = 0; } } catch (e) { }
    } catch (e) { MZ.srvState = 'error'; }
  }

  // الكارت: .card + .hd + .ln + .sm + .btn sm (نفس كروت الإعدادات)
  function settingsCard() {
    try {
      var s = state(), p = problem(s);
      var pf = (window.MZPerf && MZPerf.stats) ? MZPerf.stats() : null;
      var heap = pf && pf.heap ? pf.heap : null;
      var rows = ''
        + '<div class=ln>الطابور: <b>' + s.pending + '</b>' + (s.stuck.length ? ' · <b style="color:#8a5a00">' + s.stuck.length + ' معلّق</b>' : '') + '</div>'
        + '<div class=ln>آخر رفع ناجح: <b>' + fmt(s.lastOk) + '</b></div>'
        + (s.lastSaveFail ? '<div class=ln>آخر حفظ فشل: <b>' + fmt(s.lastSaveFail) + '</b></div>' : '')
        + (pf ? '<div class=ln>فتح الشاشة: متوسط <b>' + pf.screens.p50 + 'ms</b> · أسوأ 1% <b>' + pf.screens.tail + 'ms</b></div>'
          + '<div class=ln>طلبات السيرفر: متوسط <b>' + pf.api.p50 + 'ms</b> · أسوأ 1% <b>' + pf.api.tail + 'ms</b>' + (pf.api.fails ? ' · فشل <b>' + pf.api.fails + '</b>' : '') + '</div>'
          + (pf.uploads && pf.uploads.n ? '<div class=ln>الرفع: متوسط <b>' + pf.uploads.p50 + 'ms</b> · آخر رفعة <b>' + pf.uploads.lastMs + 'ms</b></div>' : '') : '')
        + (heap && heap.now != null ? '<div class=ln>الذاكرة: <b>' + heap.now + ' ميجا</b>' + (heap.leak ? ' · <b style="color:#8a5a00">بتزيد</b>' : '') + '</div>' : '')
        + (MZ.srvErrs && MZ.srvErrs.length
          ? '<div class=ln>' + (MZ.srvErrs.length === 1 ? 'خطأ واحد على السيرفر' : (MZ.srvErrs.length === 2 ? 'خطأين على السيرفر' : 'آخر ' + MZ.srvErrs.length + ' أخطاء على السيرفر')) + '</div>'
          : '')
        + (p ? '<div class=sm style="margin-top:8px;color:#8a5a00">' + esc(p.text) + '</div>' : '<div class=sm style="margin-top:8px;color:#15803d">كله تمام ✓</div>');
      return '<div class=card><div class=hd><b>الحالة والسرعة</b><span class=sm>' + (window.MZVER ? MZVER.build : '') + '</span></div>'
        + '<div class=sm style="margin:6px 0 10px">أرقام حقيقية من جهازك: زمن فتح الشاشات، زمن السيرفر، والطابور.</div>'
        + rows
        + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">'
        + '<button class="btn sm" style="margin:0;padding:0 8px" onclick="MZA.retry()">ارفع دلوقتي</button>'
        + '<button class="btn sm sec" style="margin:0;padding:0 8px" onclick="MZA.open()">التفاصيل</button>'
        + '<button class="btn sm sec" style="margin:0;padding:0 8px" onclick="MZA.ping()">اختبر الاتصال</button>'
        + '<button class="btn sm sec" style="margin:0;padding:0 8px" onclick="MZA.perfReset()">صفّر الأرقام</button>'
        + '</div></div>';
    } catch (e) { return ''; }
  }

  window.MZA = {
    open: open, retry: retry, retryOne: retryOne, check: check,
    ping: function () { ping().then(function (r) { say('السيرفر: ' + (r.ok ? ('سليم · ' + r.ms + 'ms') : ('مش رد (' + (r.code || r.err || '') + ')')), 6000); }); },
    perfReset: function () { try { MZPerf.clear(); say('اتصفّرت الأرقام', 4000); } catch (e) { } },
    hide: function () {
      try {
        var p = problem(state());
        jset(HIDEK, { sig: p ? p.text : '', at: Date.now() });
        var sh = document.getElementById('mzsheet'); if (sh) sh.remove();
        var b = document.getElementById('mzbanner'); if (b) b.remove();
        say('هيظهر تاني لو ظهرت مشكلة جديدة', 4000);
      } catch (e) { }
    }
  };
  window.MZMon = { state: state, check: check, banner: banner, open: open, settingsCard: settingsCard, ping: ping, problem: problem, serverErrors: function () { return MZ.srvErrs; }, loadServerErrors: loadServerErrors };
  window.MZLock = LOCK;

  function boot() {
    setTimeout(check, 4000);
    setInterval(check, 60000);
    try { window.addEventListener('online', function () { setTimeout(check, 1500); }); } catch (e) { }
    try { window.addEventListener('offline', function () { setTimeout(check, 1500); }); } catch (e) { }
    setTimeout(loadServerErrors, 9000);
    setInterval(loadServerErrors, 5 * 60 * 1000);
    try {
      setInterval(function () {
        if (window.__SAVEFAIL_AT && Date.now() - window.__SAVEFAIL_AT < 20000) check();
      }, 15000);
    } catch (e) { }
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot, { once: true }); }
  else boot();
})();
