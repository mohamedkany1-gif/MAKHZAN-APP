// perf.js — v653
// قياس السرعة بالأرقام بدل الإحساس (بنود ٣، ١٠، ٢٠، ٢١، ٢٢، ٢٤).
//   • زمن فتح كل شاشة: من تغيير العنوان لحد أول رسم فعلي (نفس اللحظة اللي العين بتشوفها).
//   • زمن كل طلب للسيرفر: p50/p95/p99 وأسوأ ١٪ (tail) وأبطأ ١٠ حالات.
//   • زمن أول فتح للتطبيق (boot).
//   • الذاكرة: عيّنة كل ٣٠ ثانية، وميل النمو (لو بيكبر باستمرار = تسريب).
//   • فرق ساعة الموبايل عن السيرفر: بناخده من هيدر Date في أي رد، والتواريخ بتتصحح بيه.
// كل الأرقام بتتخزن على الجهاز (آخر ٢٤٠ شاشة و٤٠٠ طلب) — مفيش أي حاجة بتتبعت لحد.
(function () {
  if (!window.MZFlags || !MZFlags.on('perf')) { window.MZPerf = null; return; }
  var K = 'mz_perf';
  var MAX_S = 240, MAX_A = 400, MAX_H = 120;

  var D = load();
  function load() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') o = {};
    if (!Array.isArray(o.s)) o.s = [];
    if (!Array.isArray(o.a)) o.a = [];
    if (!Array.isArray(o.h)) o.h = [];
    if (!Array.isArray(o.u)) o.u = [];
    return o;
  }
  var saveT = 0;
  function save(now) {
    // الكتابة مش مع كل عيّنة — كل ٣ ثواني بالكتير
    if (now && Date.now() - saveT < 3000) return;
    saveT = Date.now();
    try {
      if (D.s.length > MAX_S) D.s = D.s.slice(-MAX_S);
      if (D.a.length > MAX_A) D.a = D.a.slice(-MAX_A);
      if (D.h.length > MAX_H) D.h = D.h.slice(-MAX_H);
      if (D.u.length > MAX_A) D.u = D.u.slice(-MAX_A);
      localStorage.setItem(K, JSON.stringify(D));
    } catch (e) { }
  }

  // ---------- أدوات حسابية ----------
  function sorted(a) { return a.slice().sort(function (x, y) { return x - y; }); }
  function pct(a, p) {
    if (!a.length) return 0;
    var s = sorted(a), i = Math.ceil((p / 100) * s.length) - 1;
    return s[Math.max(0, Math.min(s.length - 1, i))];
  }
  function tail(a) { // متوسط أسوأ ١٪ — الحالات الشاذة البطيئة
    if (!a.length) return 0;
    var s = sorted(a), n = Math.max(1, Math.ceil(s.length * 0.01)), sum = 0;
    for (var i = s.length - n; i < s.length; i++) sum += s[i];
    return Math.round(sum / n);
  }
  function round(n) { return Math.round((+n || 0) * 10) / 10; }

  // ---------- الشاشات ----------
  var navAt = 0, navKey = '';
  function screen(key, ms) {
    if (!(ms >= 0) || ms > 120000) return;
    D.s.push({ k: String(key || '').slice(0, 40), ms: Math.round(ms), t: Date.now() });
    save();
  }
  function afterPaint(fn) {
    try {
      requestAnimationFrame(function () { requestAnimationFrame(fn); });
    } catch (e) { setTimeout(fn, 32); }
  }
  try {
    window.addEventListener('hashchange', function () {
      navAt = (window.performance && performance.now) ? performance.now() : Date.now();
      navKey = (location.hash || '#/home');
      afterPaint(function () {
        if (!navAt) return;
        var t = ((window.performance && performance.now) ? performance.now() : Date.now()) - navAt;
        navAt = 0;
        screen(navKey, t);
      });
    });
  } catch (e) { }

  // أول فتح: من بداية التحميل لحد أول رسم جاهز
  try {
    var bootAt = (window.performance && performance.now) ? performance.now() : Date.now();
    window.addEventListener('load', function () {
      afterPaint(function () {
        var t = ((window.performance && performance.now) ? performance.now() : Date.now()) - bootAt;
        D.boot = { ms: Math.round(t), t: Date.now() };
        screen('#boot', t);
        save(true);
      });
    }, { once: true });
  } catch (e) { }

  // ---------- فرق الساعة ----------
  var skews = [];
  function captureDate(res, rtt) {
    try {
      var h = res && res.headers && res.headers.get && res.headers.get('date');
      if (!h) return;
      var srv = Date.parse(h);
      if (!isFinite(srv)) return;
      // السيرفر بيقيس بالثانية، فنصّح بنص زمن الرحلة
      var off = srv - (Date.now() - Math.max(0, (rtt || 0) / 2));
      skews.push(off);
      if (skews.length > 5) skews.shift();
    } catch (e) { }
  }
  function skew() {
    if (!MZFlags.on('skew_fix') || !skews.length) return 0;
    var s = sorted(skews);
    var med = s[Math.floor(s.length / 2)];
    // فرق أقل من ثانيتين = طبيعي، مش بنلمسه
    return Math.abs(med) < 2000 ? 0 : Math.round(med);
  }
  function serverNow() { return Date.now() + skew(); }

  // ---------- طلبات السيرفر ----------
  var base = '';
  try { base = String((window.ERP_CONFIG || {}).SUPABASE_URL || ''); } catch (e) { }
  function apiPath(u) {
    var s = String(u || '');
    s = s.replace(base, '');
    s = s.replace(/^\/rest\/v1\//, '').replace(/^\/storage\/v1\//, 'st:').replace(/^\/auth\/v1\//, 'auth:');
    s = s.split('?')[0];
    return s.slice(0, 48) || '?';
  }
  function api(p, ms, ok) {
    D.a.push({ p: p, ms: Math.round(ms), ok: ok ? 1 : 0, t: Date.now() });
    save();
  }
  // بنلفّ fetch نفسه: أي طلب (من أي ملف) بيتقاس من غير ما نلمس كود التطبيق
  if (window.fetch && !window.fetch.__mz) {
    var of = window.fetch;
    var wrapped = function (input, init) {
      var url = (typeof input === 'string') ? input : ((input && input.url) || '');
      var isSb = !!base && url.indexOf(base) === 0;
      if (!isSb) return of.apply(this, arguments);
      var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
      var self = this, args = arguments;
      return of.apply(self, args).then(function (r) {
        var ms = ((window.performance && performance.now) ? performance.now() : Date.now()) - t0;
        try { api(apiPath(url), ms, !!(r && r.ok)); captureDate(r, ms); } catch (e) { }
        return r;
      }, function (e) {
        var ms = ((window.performance && performance.now) ? performance.now() : Date.now()) - t0;
        try { api(apiPath(url), ms, false); } catch (x) { }
        throw e;
      });
    };
    wrapped.__mz = true;
    window.fetch = wrapped;
  }

  // ---------- الرفع ----------
  // زمن اللفة اللي رفعت العناصر فعلًا + عدد العناصر — من monitor.js
  function upload(ms, n, ok) {
    try {
      D.u.push({ ms: Math.round(ms), n: +n || 0, ok: ok ? 1 : 0, t: Date.now() });
      save(true);
    } catch (e) { }
  }

  // ---------- الذاكرة ----------
  function heapNow() {
    try {
      var m = performance.memory;
      return m ? Math.round(m.usedJSHeapSize / 1048576 * 10) / 10 : null; // ميجا
    } catch (e) { return null; }
  }
  var heapTimer = setInterval(function () {
    var h = heapNow();
    if (h == null) return;
    D.h.push({ m: h, t: Date.now() });
    save(true);
  }, 30000);
  try { if (heapTimer && heapTimer.unref) heapTimer.unref(); } catch (e) { }

  function heapTrend() {
    var a = D.h.slice(-20).map(function (x) { return x.m; });
    if (a.length < 4) return { samples: a.length, now: a.length ? a[a.length - 1] : null, delta: null, leak: false };
    var first = a[0], last = a[a.length - 1];
    var delta = Math.round((last - first) * 10) / 10;
    // نمو أكبر من ٣٠٪ وأكبر من ٨ ميجا عبر ٢٠ عيّنة = علامة تسريب محتاجة بص
    return { samples: a.length, now: last, first: first, delta: delta, leak: (last > first * 1.3 && delta > 8) };
  }

  // ---------- التقرير ----------
  function stats() {
    var sm = D.s.map(function (x) { return x.ms; });
    var am = D.a.map(function (x) { return x.ms; });
    var byScreen = {};
    D.s.forEach(function (x) {
      var b = byScreen[x.k] || (byScreen[x.k] = []);
      b.push(x.ms);
    });
    var screens = Object.keys(byScreen).map(function (k) {
      return { k: k, n: byScreen[k].length, p50: pct(byScreen[k], 50), p95: pct(byScreen[k], 95), p99: pct(byScreen[k], 99), max: Math.max.apply(null, byScreen[k]) };
    }).sort(function (a, b) { return b.p95 - a.p95; });
    var slow = D.a.slice().sort(function (a, b) { return b.ms - a.ms; }).slice(0, 10).map(function (x) { return { p: x.p, ms: x.ms, ok: !!x.ok, t: x.t }; });
    var fails = D.a.filter(function (x) { return !x.ok; }).length;
    var um = D.u.map(function (x) { return x.ms; });
    var ups = {
      n: um.length, p50: pct(um, 50), p95: pct(um, 95), p99: pct(um, 99), tail: tail(um),
      max: um.length ? Math.max.apply(null, um) : 0,
      lastMs: um.length ? um[um.length - 1] : 0,
      lastN: D.u.length ? D.u[D.u.length - 1].n : 0,
      fails: D.u.filter(function (x) { return !x.ok; }).length
    };
    return {
      screens: { n: sm.length, p50: pct(sm, 50), p95: pct(sm, 95), p99: pct(sm, 99), tail: tail(sm), max: sm.length ? Math.max.apply(null, sm) : 0, list: screens.slice(0, 8) },
      api: { n: am.length, p50: pct(am, 50), p95: pct(am, 95), p99: pct(am, 99), tail: tail(am), max: am.length ? Math.max.apply(null, am) : 0, fails: fails, slowest: slow },
      boot: D.boot || null,
      uploads: ups,
      heap: heapTrend(),
      skew: skew(),
      since: D.a.length ? D.a[0].t : null
    };
  }

  window.MZPerf = {
    stats: stats, screen: screen, api: api, upload: upload, pct: pct, tail: tail,
    skew: skew, serverNow: serverNow, heap: heapNow, heapTrend: heapTrend,
    raw: function () { return D; }, clear: function () { D = { s: [], a: [], h: [], u: [] }; save(true); }
  };
})();
