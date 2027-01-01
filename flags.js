// flags.js — v653
// مفاتيح تشغيل/إيقاف الميزات + النشر التدريجي (canary).
// الفكرة: أي ميزة جديدة تتولد مقفولة، وتتفعّل من غير ما نرفع نسخة جديدة.
//   • الافتراضي في الكود (DEFAULTS) — بيشتغل أوفلاين ومن أول لحظة.
//   • flags.json على الموقع — بيتقرأ في الخلفية وبيغيّر الافتراضي لكل الناس.
//   • تجاوز محلي على الجهاز (localStorage) — للتجربة على موبايل واحد بس.
//   • rollout: نسبة 0–100 — كل جهاز بياخد نفس القرار دايمًا (نفس الرقم)، فالنشر التدريجي بيبقى ثابت مش عشوائي كل فتحة.
(function () {
  var LS = 'mz_flags', ID = 'mz_did';

  // الميزات الجديدة كلها مقفولة لحد ما تتجرب. اللي شغال من زمان بيفضل شغال.
  var DEFAULTS = {
    alerts: true,          // تنبيهات الفشل (بند ١ و٤)
    perf: true,            // قياس السرعة (بند ٣ و٢٠–٢٢)
    skew_fix: true,        // تصحيح فرق ساعة الموبايل (بند ٢٤)
    queue_panel: true,     // لوحة العناصر المعلّقة في الطابور (بند ٦)
    net_limit: true,       // تنظيم الطلبات وقت الزحمة (بند ٩)
    health: true,          // فحص الصحة والمونيتور (بند ٢ و٥)
    optimistic_lock: false, // منع تعديل نفس الإذن من جهازين — محتاج SQL خطوة ٢
    row_lock: false         // قفل السجل وقت التعديل — محتاج SQL خطوة ٣
  };

  var remote = {};        // { flags: {...}, rollout: {...} } من flags.json
  var local = read();

  function read() { try { var o = JSON.parse(localStorage.getItem(LS) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } }
  function write() { try { localStorage.setItem(LS, JSON.stringify(local)); } catch (e) { } }

  // رقم ثابت للجهاز: من نفس الرقم اللي التطبيق بيستخدمه، وإلا نعمل واحد
  function deviceId() {
    try {
      if (window.DB && typeof DB.devId === 'function') { var d = DB.devId(); if (d) return String(d); }
    } catch (e) { }
    var v = '';
    try { v = localStorage.getItem(ID) || ''; } catch (e) { }
    if (!v) {
      v = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      try { localStorage.setItem(ID, v); } catch (e) { }
    }
    return v;
  }

  // FNV-1a — رقم 0..99 ثابت لكل (جهاز + مفتاح)
  function bucketFor(name) {
    var s = deviceId() + '|' + name, h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return h % 100;
  }

  function on(name) {
    if (local && Object.prototype.hasOwnProperty.call(local, name)) return !!local[name];
    if (remote.flags && Object.prototype.hasOwnProperty.call(remote.flags, name)) return !!remote.flags[name];
    var pct = remote.rollout && remote.rollout[name];
    if (pct != null && isFinite(+pct)) return bucketFor(name) < Math.max(0, Math.min(100, +pct));
    return !!DEFAULTS[name];
  }

  function set(name, val) { local[name] = !!val; write(); fire(); }
  function clear(name) { if (name) delete local[name]; else local = {}; write(); fire(); }
  function fire() { try { window.dispatchEvent(new CustomEvent('mzflags')); } catch (e) { } }

  function all() {
    var out = {};
    for (var k in DEFAULTS) out[k] = on(k);
    return out;
  }

  // قراءة flags.json مرة واحدة (من غير ما نعطّل فتح التطبيق)
  function loadRemote() {
    try {
      fetch('flags.json?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r && r.ok ? r.json() : null; })
        .then(function (j) { if (j && typeof j === 'object') { remote = j; fire(); } })
        .catch(function () { });
    } catch (e) { }
  }

  window.MZFlags = {
    DEFAULTS: DEFAULTS, on: on, set: set, clear: clear, all: all,
    device: deviceId, bucket: bucketFor, remote: function () { return remote; },
    local: function () { return read(); }
  };
  try { if (window.addEventListener) window.addEventListener('load', loadRemote, { once: true }); } catch (e) { }
})();
