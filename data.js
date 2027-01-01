// Data layer: cloud (Supabase) or demo (this phone only). Same API for both.
(function () {
  const C = window.ERP_CONFIG || {};
  const TABLES = ['items', 'item_ids', 'documents', 'document_lines'];
  if (!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY) || C.EQUIPMENT_TABLE) TABLES.push('equipment');
  // v656: لو ساعة الموبايل مظبوطة غلط، التواريخ اللي بنكتبها تطلع غلط (وترتيب الحركات يتلخبط).
  // perf.js بيقيس الفرق من رد السيرفر، وهنا بنصحّح بيه. لو مش مقاس أو الفرق بسيط = صفر.
  const now = () => {
    try {
      const sk = (window.MZPerf && MZPerf.skew) ? (+MZPerf.skew() || 0) : 0;
      return new Date(Date.now() + sk).toISOString();
    } catch (e) { return new Date().toISOString(); }
  };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  // TEST_MODE = وضع الاختبار: بيشتغل على الموبايل بس من غير شاشة دخول ومن غير سيرفر
  const TEST = !!C.TEST_MODE;
  const cloud = !TEST && !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  const DB = { mode: cloud ? 'cloud' : 'demo', ws: null, user: null, uid, now, TABLES };
  // عدد العمليات اللي اتحفظت على الموبايل ومستنية السيرفر.
  // الشاشة بتقارن الرقم قبل وبعد الحفظ، فتقول «اتحفظ على الموبايل» بدل «اتحفظ ✓» لما الكتابة ما وصلتش للسيرفر.
  DB.queuedCount = 0;
  let sb = null;

  // ---------- crash-safe mirror (IndexedDB) ----------
  // localStorage is what the app reads; a hard kill (phone off) can drop the last
  // writes before the browser flushes it to disk, so every write is mirrored to
  // IndexedDB, which is committed immediately. On boot the newest copy wins.
  const KV = (() => {
    let p = null;
    const open = () => p || (p = new Promise((res, rej) => {
      try { const r = indexedDB.open('makhzan_store', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); }
    }));
    return {
      put(k, v) { return open().then(db => new Promise(res => { let done = false; const finish = ok => { if (done) return; done = true; res(!!ok); }; try { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => finish(true); t.onerror = () => finish(false); t.onabort = () => finish(false); } catch (e) { finish(false); } })).catch(() => false); },
      get(k) { return open().then(db => new Promise(res => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); } catch (e) { res(null); } })).catch(() => null); }
    };
  })();
  // data: URL → ملف، بالكود من غير أي طلب شبكة.
  // مهم: CSP في index.html مش سامح fetch على data:، فكان بيرجع «Failed to fetch» على الموبايل.
  DB.dataBlob = function (url) {
    try {
      const s = String(url || '');
      const m = s.match(/^data:([^;,]*)(;base64)?,([\s\S]*)$/);
      if (!m) return null;
      const mime = m[1] || 'application/octet-stream';
      let bytes = null;
      if (m[2]) {
        const bin = atob(m[3].replace(/\s+/g, ''));
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      } else {
        const txt = decodeURIComponent(m[3]);
        bytes = new Uint8Array(txt.length);
        for (let i = 0; i < txt.length; i++) bytes[i] = txt.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    } catch (x) { return null; }
  };
  // أي رابط صورة → ملف: data: بالكود، وأي رابط تاني (نسبي أو remote) بـfetch عادي
  DB.urlBlob = async function (url) {
    const s = String(url || '');
    if (/^data:/i.test(s)) {
      const b = DB.dataBlob(s);
      if (!b) throw new Error('data URL مش مقروء');
      if (!b.size) throw new Error('data URL فاضي');
      return b;
    }
    const r = await fetch(s);
    if (!r || !r.ok) throw new Error('fetch فشل: ' + ((r && r.status) || ''));
    return r.blob();
  };

  // ترحيل مرة واحدة: النسخ القديمة من الصور كانت بتتكتب في localStorage وتملّي المساحة،
  // فلما تتملي كل العلامات (متحمّل/فشل/خلص) بتبوظ، فالزرار يرجع يعيد التحميل كل فتحة.
  // مهم: بننقل النسخة الأول لـ IndexedDB ونتأكد إنها اتسجلت، وبعدها بس نمسحها من localStorage.
  // مفيش مسح لأي صورة مش موجود لها نسخة تانية — صور محمد اللي رفعها ما بتضيعش.
  DB.phMigrate = async function () {
    try {
      if (localStorage.getItem('sg_ph_purge') === '3') return;
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        if (k.indexOf('phid:') === 0) keys.push(k);
        else if (k.indexOf('ph:') === 0 && k.slice(-2) !== ':t') keys.push(k);
      }
      for (const k of keys) {
        try {
          const val = localStorage.getItem(k);
          if (!val || val.indexOf('data:') !== 0) { try { localStorage.removeItem(k); } catch (e) { } continue; }
          const path = k.indexOf('phid:') === 0
            ? (localStorage.getItem(k.replace('phid:', 'phidp:')) || '')
            : k.slice(3);
          if (!path) continue; // مفيش مسار نربطه بيه: نسيبها زي ما هي
          let have = null;
          try { have = await KV.get('pb2:' + path); } catch (e) { have = null; }
          if (!have) {
            let bl = null;
            try { bl = await DB.urlBlob(val); } catch (e) { bl = null; }
            if (bl && bl.size) { try { await KV.put('pb2:' + path, bl); } catch (e) { } }
            try { have = await KV.get('pb2:' + path); } catch (e) { have = null; }
          }
          // اتأكدنا إن فيه نسخة في IndexedDB؟ ساعتها نمسح نسخة localStorage
          if (have) { try { localStorage.removeItem(k); } catch (e) { } }
        } catch (e) { }
      }
      try { localStorage.setItem('sg_ph_purge', '3'); } catch (e) { }
    } catch (e) { }
  };
  setTimeout(() => { try { DB.phMigrate(); } catch (e) { } }, 1500);
  DB.kvPut = (k, v) => KV.put(k, v);
  DB.kvGet = k => KV.get(k);

  // ---------- demo store ----------
  const KEY = 'erp_demo_v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  let D = load() || { t: { items: [], item_ids: [], documents: [], document_lines: [] }, settings: {}, backups: [], photos: {} };
  D.t = D.t || {}; ['items', 'item_ids', 'documents', 'document_lines', 'equipment'].forEach(k => { D.t[k] = D.t[k] || []; });
  const persist = () => {
    D._ts = Date.now();
    const json = JSON.stringify(D);
    try { localStorage.setItem(KEY, json); } catch (e) { alert('مساحة التخزين على الموبايل خلصت. اعمل نسخة احتياطية وامسح صور قديمة.'); }
    KV.put(KEY, json);
  };

  function chk(r) {
    if (r.error) {
      // the technical detail stays in the console; the screen gets a short generic message (no table/policy names)
      console.error('db', r.error.code, r.error.message);
      const c = String(r.error.code || ''), m = String(r.error.message || '');
      if (/no access/i.test(m)) throw new Error('الحساب ده مش مضاف للمخزن. كلم مدير المخزن.');
      if (c === '42501' || /row-level security|permission denied|JWT|not allowed|admins only/i.test(m)) throw new Error('مفيش صلاحية للعملية دي.');
      if (/password too short/i.test(m)) throw new Error('كلمة السر قصيرة (8 حروف على الأقل).');
      if (/user not found/i.test(m)) throw new Error('المستخدم ده مش موجود في المخزن.');
      // الأخطاء التقنية بقت بتتقال بشكل مفهوم بدل «مشكلة في الاتصال» اللي كانت بتضلل
      if (c === '23503' || /foreign key/i.test(m)) {
        const t = /document_lines/.test(m) ? 'صنف في البند مش موجود في المخزن الرئيسي، فالبند اترفض.' : 'في ربط ناقص في البيانات، فالحفظ اترفض.';
        throw new Error(t);
      }
      if (c === '23505' || /duplicate key/i.test(m)) throw new Error('البيانات دي متسجلة قبل كده (تكرار).');
      if (c === '23502' || /null value in column/i.test(m)) throw new Error('فيه خانة مطلوبة فاضية، فالحفظ اترفض.');
      if (c === 'PGRST204' || c === '42703' || /column .* does not exist|Could not find the/i.test(m)) throw new Error('نسخة السيرفر ناقصة عمود، فالحفظ اترفض.');
      if (c === '22P02' || /invalid input syntax/i.test(m)) throw new Error('فيه قيمة مكتوبة بشكل غلط (زي رقم مكان نص)، فالحفظ اترفض.');
      if (c === 'PGRST301' || c === '401' || /JWT expired|invalid JWT/i.test(m)) throw new Error('الجلسة انتهت. سجّل دخول تاني.');
      // v643: كود 20 = AbortError من المتصفح (الطلب اتقطع والسيرفر لسه شغال) — مش رفض من السيرفر
      if (c === '20' || /abort/i.test(m)) throw new Error('السيرفر لسه بيكمّل العملية — الطلب خد وقت أطول من المسموح. استنى شوية وشوف النتيجة قبل ما تجرّب تاني.');
      // v647: الخطأ اللي جاي من الشبكة (مش من السيرفر) مالوش «كود» أصلاً — نقولها صريحة بدل «كود ؟»
      if (!c && /fetch|network|load failed|failed to fetch|NetworkError|timed? ?out|ECONN|offline/i.test(m)) throw new Error('مفيش اتصال بالسيرفر — العملية ما وصلتش. جرّب تاني لما النت يرجع.');
      throw new Error('السيرفر رفض الحفظ (كود ' + (c || '؟') + '). جرّب تاني.');
    }
    return r.data;
  }

  // v635: حالة الجلسة — عشان الشاشة تقول «مفيش جلسة» بدل ما تقول «مفيش نت» وهي مش عارفة
  const NOSK = 'sg_nosess';
  DB.noSession = () => { try { return localStorage.getItem(NOSK) === '1'; } catch (e) { return false; } };
  DB.setNoSession = on => {
    try { if (on) localStorage.setItem(NOSK, '1'); else localStorage.removeItem(NOSK); } catch (e) { }
    try { window.dispatchEvent(new Event('sess')); } catch (e) { }
  };

  DB.init = async function () {
    try { await DB.loadCache(); } catch (e) { }
    // v655: إصلاح عند الفتح — ترقيم الطابور القديم، وأي عملية في السجل مش في الطابور بترجع للطابور
    try { qNorm(); } catch (e) { }
    try { await qRepairRun(); } catch (e) { }
    // v655: تأكيد/رفض اللي الـnative رفعه والتطبيق مقفول
    try { await qAck(); } catch (e) { }
    try { qReclaim(); } catch (e) { }
    if (!cloud) {
      DB.ws = 'demo'; DB.user = { email: 'demo@local' };
      try {
        const raw = await KV.get(KEY);
        if (raw) {
          const o = JSON.parse(raw);
          if (o && (o._ts || 0) > (D._ts || 0)) {
            D = o; D.t = D.t || {}; ['items', 'item_ids', 'documents', 'document_lines', 'equipment'].forEach(k => { D.t[k] = D.t[k] || []; });
            D.settings = D.settings || {}; D.backups = D.backups || []; D.photos = D.photos || {};
          }
        }
      } catch (e) { }
      return { ok: true };
    }
    const st = n => { try { DB.step && DB.step(n); } catch (x) { } };
    st('تحميل مكتبة السيرفر');
    try { await window.Lib.load('supabase'); } catch (x) { return { ok: false, needLogin: true, lib: true }; }
    // a stuck tab can hold the browser's auth lock forever and freeze every other tab: wait 6s at most, then go on without it
    let lockBroken = false;
    const lock = async (name, acquireTimeout, fn) => {
      if (lockBroken || !navigator.locks || !navigator.locks.request) return fn();
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 2500);
      try { return await navigator.locks.request(name, { signal: ac.signal }, async () => { clearTimeout(tm); return await fn(); }); }
      catch (x) { clearTimeout(tm); if (x && x.name === 'AbortError') { lockBroken = true; st('القفل متعلق، كملت من غيره'); return await fn(); } throw x; }
    };
    // a dead connection must fail with an error instead of waiting forever (uploads are left alone)
    const tfetch = (u, o) => {
      // أي طلب للسيرفر رد = النت شغال، فبنطفي علامة الأوفلاين لو كانت عالقة
      const alive = () => { try { if (DB.offline() && !DB.offManual()) { DB.setOffline(false); window.dispatchEvent(new Event('offrecover')); } } catch (x) { } };
      if (/\/storage\/v1\//.test(String(u && u.url || u))) return fetch(u, o).then(r => { if (r) alive(); return r; });
      // v501: ٦ ثواني بدل ٣٠ — الطلب الميت ما يعلّقش الشاشة، وبعدها بنرجع للكاش فورًا
      // v643: make_backup بيلقط الجداول كلها على السيرفر وبياخد أكتر من ٦ ثواني، فكان بيتقطع من هنا
      // والسيرفر يكمل ويكتب النسخة والتطبيق يقول «فشل» (AbortError كود 20). النسخة ليها ٦٠ ثانية.
      const LONG = /\/rest\/v1\/rpc\/make_backup(?:\?|$)/.test(String((u && u.url) || u || ''));
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), LONG ? 60000 : 6000);
      if (o && o.signal) o.signal.addEventListener('abort', () => ac.abort());
      return fetch(u, Object.assign({}, o, { signal: ac.signal })).then(r => { if (r) alive(); return r; }).finally(() => clearTimeout(tm));
    };
    // v636: الجلسة بتتحفظ في localStorage **الأول** (ده اللي سوبابيز بتستخدمه افتراضيًا وبيشتغل دايمًا)،
    // والخزنة المشفّرة بتاخد نسخة زيادة بس. قبل كده الخزنة كانت الأساس: لو رجعت فاضي أو '' أو قيمة
    // مش JSON صالح، سوبابيز تعتبر «مفيش جلسة» وتشيلها — وده اللي حصل مع محمد بعد دخول ناجح.
    const SECST = (function () {
      const vault = () => { try { const S = window.MakhzanSec; return (S && S.ready && S.ready()) ? S : null; } catch (e) { return null; } };
      const lsGet = k => { try { const v = localStorage.getItem(k); return (v == null || v === '') ? null : v; } catch (e) { return null; } };
      const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
      const okJson = v => { if (v == null || v === '') return false; const t = String(v).trim(); if (!t) return false; try { JSON.parse(t); return true; } catch (e) { return false; } };
      const vGet = k => { const S = vault(); if (!S) return null; try { const v = S.get(k); return okJson(v) ? String(v) : null; } catch (e) { return null; } };
      const vSet = (k, v) => { const S = vault(); if (!S) return; try { S.set(k, v); } catch (e) { } };
      const vDel = k => { const S = vault(); if (!S) return; try { S.del(k); } catch (e) { } };
      return {
        getItem(k) {
          const a = lsGet(k);
          if (a) return a;
          // النسخة النصية مش موجودة (أول تشغيل بعد تحديث، أو الجهاز مسحها): بنجرب الخزنة،
          // وبنسأل هل القيمة JSON صالح — أي حاجة تانية بتتجاهل عشان ما تتحسبش «مفيش جلسة» بالغلط.
          const b = vGet(k);
          if (b) { lsSet(k, b); return b; }
          return null;
        },
        setItem(k, v) {
          const ok = lsSet(k, v);
          // لو localStorage رفض (مساحة/وضع خاص) بنعتمد على الخزنة، وإلا بنحفظ النسختين
          if (!ok || okJson(v)) vSet(k, v);
        },
        removeItem(k) {
          try { localStorage.removeItem(k); } catch (e) { }
          vDel(k);
        }
      };
    })();
    sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { lock, storage: SECST, persistSession: true, autoRefreshToken: true }, global: { fetch: tfetch } });
    st('قراءة الجلسة');
    const s = (await SBN().auth.getSession()).data.session;
    if (!s) { try { DB.setNoSession(true); } catch (e) { } return { ok: false, needLogin: true }; }
    DB.user = s.user;
    st('تجهيز مساحة العمل');
    const b = await SBN().rpc('bootstrap_workspace', { p_name: 'Sigma' });
    if (b.error && /no access/i.test(b.error.message || '')) return { ok: false, noAccess: true };
    DB.ws = chk(b);
    try { const m = await SBN().from('members').select('role').eq('user_id', s.user.id).limit(1); DB.isAdmin = !!(m.data && m.data[0] && m.data[0].role === 'admin'); } catch (x) { DB.isAdmin = false; }
    try { DB.setNoSession(false); } catch (e) { }
    return { ok: true };
  };
  // login by NAME: the name maps to an internal email behind the scenes (Arabic names are hex-encoded)
  DB.nameToEmail = function (name) {
    name = String(name || '').trim().toLowerCase(); if (name.includes('@')) return name;
    // مفيش أي إيميل حقيقي في الملف المنشور: الاسم بيتحوّل لإيميل داخلي،
    // والأسماء الخاصة (زي KANY) بتيجي من دالة على السيرفر وقت الدخول (DB.emailFor).
    const AL = Object.assign({}, (C.LOGIN_ALIAS || {}));
    if (AL[name]) return String(AL[name]).trim().toLowerCase();
    if (/^[a-z0-9._-]+$/.test(name)) return name + '@sigma-store.app';
    return 'u' + Array.from(new TextEncoder().encode(name)).map(b => b.toString(16).padStart(2, '0')).join('') + '@sigma-store.app';
  };
  // الإيميل اللي بيتسجّل بيه الدخول. مفيش إيميل حقيقي في الكود:
  // أول حاجة بنسأل السيرفر (دالة login_email)، ولو مش موجودة أو مفيش نت بنرجع للقاعدة العادية.
  DB.emailFor = async function (name) {
    const nm = String(name || '').trim();
    if (nm.indexOf('@') > 0) return nm.toLowerCase();
    const key = 'sg_em_' + nm.toLowerCase();
    try { const v = localStorage.getItem(key); if (v && v.indexOf('@') > 0) return v; } catch (e) { }
    try {
      const r = await Promise.race([
        SBN().rpc('login_email', { p_name: nm }),
        new Promise(res => setTimeout(() => res(null), 2500))
      ]);
      const em = r && !r.error && typeof r.data === 'string' ? String(r.data).trim() : '';
      if (em && em.indexOf('@') > 0) { try { localStorage.setItem(key, em); } catch (e) { } return em.toLowerCase(); }
    } catch (e) { }
    return DB.nameToEmail(nm);
  };
  DB.login = async function (name, password) {
    if (!cloud) return;
    const r = await SBN().auth.signInWithPassword({ email: await DB.emailFor(name), password });
    if (r.error) {
      // only a real rejection of the name/password says "wrong"; a network error, timeout, rate limit or server error is not a wrong password
      const st = r.error.status, bad = (st === 400 || st === 401 || st === 403 || st === 422) && r.error.name !== 'AuthRetryableFetchError';
      if (!bad) { const x = new Error('مفيش اتصال بالسيرفر دلوقتي'); x.net = true; throw x; }
      throw new Error('الاسم أو كلمة السر غلط');
    }
    // v636: الدخول نجح — بس لازم نتأكد إن الجلسة اتخزنت على الجهاز فعلاً.
    // لو المخزن رفض (localStorage مليان)، بنفضّي كاش الجداول القديم (النسخة الحقيقية في IndexedDB)
    // وبنعيد كتابة الجلسة، بدل ما محمد يدخل ويكتشف بعد الـreload إنه برّه تاني.
    try {
      const hasTok = () => { try { return Object.keys(localStorage).some(k => /^sb-.*-auth-token/.test(k) && localStorage.getItem(k)); } catch (e) { return true; } };
      if (!hasTok()) {
        try { localStorage.removeItem(CK); } catch (e) { }
        // v645: الطابور ما يتمسحش من localStorage غير لو فيه نسخة في IndexedDB — لو مفيش، يتساب زي ما هو
        try { const q = await DB.kvGet('offq'); if (q) localStorage.removeItem(QK); } catch (e) { }
        const ss = (await SBN().auth.getSession()).data.session;
        if (ss && ss.access_token) { try { await SBN().auth.setSession({ access_token: ss.access_token, refresh_token: ss.refresh_token }); } catch (e) { } }
      }
      try { DB.setNoSession(false); } catch (e) { }
    } catch (e) { }
  };
  DB.changePassword = async function (pw) { if (!cloud) return; const r = await SBN().auth.updateUser({ password: pw }); if (r.error) throw new Error('مقدرتش أغيّر كلمة السر. جرّب كلمة أقوى أو سجّل دخول تاني.'); };
  // admin only (the server checks the role again; these are not hidden-button security)
  DB.adminAdd = async function (name) { return chk(await SBN().rpc('admin_add_member', { p_email: DB.nameToEmail(name) })); };
  DB.adminReset = async function (name, pw) { return chk(await SBN().rpc('admin_reset_password', { p_email: DB.nameToEmail(name), p_new: pw })); };
  // التحقق من كود المدير على السيرفر (مش على الجهاز).
  // بيرجع: true = السيرفر وافق، false = الكود غلط، null = مش قادر يتأكد
  // (مفيش نت أو الدالة مش موجودة). في حالة null الحذف ما بيتمش خالص.
  DB.verifyManagerCode = async function (code) {
    if (!cloud) return null;
    const c = String(code == null ? '' : code).trim();
    if (!c) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
    let r = null;
    try {
      r = await Promise.race([
        SBN().rpc('verify_manager_code', { p_code: c }),
        new Promise(res => setTimeout(() => res({ error: { message: 'timeout' } }), 8000))
      ]);
    } catch (x) { return null; }
    if (!r || r.error) {
      const m = String((r && r.error && r.error.message) || '');
      if (/timeout|fetch|network|aborted|abort/i.test(m)) return null;
      if (/could not find the function|does not exist|schema cache|pgrst202/i.test(m)) return null;
      return false;
    }
    return r.data === true;
  };
  DB.logout = async function () { if (cloud) await SBN().auth.signOut(); };

  // ---------- v437: سحب فرقي ----------
  // كل جدول بيتسجل آخر updated_at اتسحب منه، والمرة الجاية بنجيب اللي بعده بس بدل الجدول كله.
  // مرة كل 24 ساعة (أو أول مرة على الجهاز) بنعمل سحب كامل، عشان يمسك أي حذف نهائي.
  const SYNK = 'sg_sync_v437', FULLK = 'sg_sync_full', NO_DELTA = 'sg_nodelta';
  const jsGet = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (x) { return {}; } };
  const jsSet = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); } catch (x) { } };
  const FULL_EVERY = 24 * 3600 * 1000;

  // since = نقطة البداية (null = سحب كامل)
  async function cloudAll(t, withDeleted, since) {
    // v535: نفس سبب خطأ الحفظ — القراءة كانت بتنادي sb.from والكلاينت لسه null
    if (!(await sbReady())) { const e = new Error('offline: no client'); e.net = true; throw e; }
    let out = [], from = 0;
    for (;;) {
      let q = SBN().from(t).select('*').eq('workspace_id', DB.ws);
      if (!withDeleted) q = q.is('deleted_at', null);
      if (since) q = q.gte('updated_at', since);
      q = q.order(since ? 'updated_at' : 'created_at', { ascending: true }).range(from, from + 999);
      const d = chk(await q);
      out = out.concat(d);
      if (d.length < 1000) break;
      from += 1000;
    }
    return out;
  }

  // طلبات متكررة لنفس الجدول في نفس اللحظة بتشترك في طلب واحد (بدل ٣-٤ طلبات للسيرفر وقت الفتح)
  const INF = Object.create(null);
  const once = (k, fn) => {
    if (INF[k]) return INF[k];
    const p = Promise.resolve().then(fn);
    INF[k] = p;
    const clr = () => { if (INF[k] === p) delete INF[k]; };
    p.then(clr, clr);
    return p;
  };

  // ---------- وضع الأوفلاين (offline mode) ----------
  // The home avatar toggles it. Reads come from the last copy saved on the phone,
  // writes go to the phone and wait in a queue that is pushed when the connection is back.
  const OFFK = 'sg_off', QK = 'sg_q', CK = 'sg_cache', QTS = 'sg_q_ts';
  const lsJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  let LSFULL = 0;
  // v501: المساحة اتملت؟ بنمسح النسخ القديمة من الصور (ph:/phid:) الأول ونحاول تاني
  const pruneLs = () => {
    try { if (typeof DB.phTrim === 'function') DB.phTrim(); } catch (x) { }
    try {
      const ids = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('phid:') === 0) ids.push(k); }
      ids.slice(0, Math.max(1, Math.ceil(ids.length / 2))).forEach(k => { try { localStorage.removeItem(k); } catch (e) { } });
    } catch (x) { }
  };
  const lsW = (k, v) => {
    const put = () => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
    if (put()) return true;
    // v501: مفيش كتابة في صمت — نفضّي مكان من النسخ القديمة ونجرب تاني
    try { pruneLs(); } catch (x) { }
    if (put()) return true;
    // المساحة اتملت: بنقولها مرة واحدة بدل ما الكاش يوقف في صمت
    try { if (Date.now() - LSFULL > 600000) { LSFULL = Date.now(); window.dispatchEvent(new Event('lsfull')); } } catch (x) { }
    return false;
  };
  DB.offline = () => lsJ(OFFK, false) === true;
  // v501: الجهاز بيقول مفيش نت = أوفلاين على طول، من غير ما نستنى محاولة شبكة تفشل
  const syncOff = () => { try { if (typeof navigator !== 'undefined' && navigator.onLine === false && !DB.offline()) DB.setOffline(true); } catch (x) { } };
  // v655: العدد الحقيقي = اللي في الطابور + اللي اتسلّم للـnative ولسه ما اتأكدش
  DB.pending = () => {
    let n = 0;
    try { n = lsJ(QK, []).length; } catch (e) { }
    try {
      if (JRN && JRN.length) {
        const q = qGet();
        JRN.forEach(e => { const op = e && e.op; if (!op) return; if (!q.some(x => x.t === op.t && x.id === op.id && x.op === op.op)) n++; });
      }
    } catch (e) { }
    return n;
  };
  const qGet = () => lsJ(QK, []);
  // الطابور بيتكتب في مكانين: localStorage (سريع) و IndexedDB (بيتسجل على القرص فورًا لو الموبايل اتطفي)
  const qSet = a => {
    const t = Date.now(), ok = lsW(QK, a);
    // v629: بنسجّل وقت الكتابة، والنسخة الاحتياطية بتتحفظ بنفس الوقت — عشان نعرف مين الأحدث عند الفتح
    try { if (ok) localStorage.setItem(QTS, String(t)); } catch (e) { }
    try { KV.put('offq', JSON.stringify({ ts: t, a: a })); } catch (e) { }
    // v630: الطابور اتغير؟ بنجهز نسخة احتياطية بعد شوية (لو أونلاين)
    try { bkSoon(); } catch (e) { }
    return ok;
  };
  // v629: عند الفتح بناخد الأحدث بين نسخة localStorage ونسخة IndexedDB، مش بس لما localStorage يبقى فاضي
  try {
    KV.get('offq').then(v => {
      if (!v) return;
      let a = null, ts = 0;
      try {
        const o = JSON.parse(v);
        if (Array.isArray(o)) a = o;                                   // نسخة قديمة من غير وقت
        else if (o && Array.isArray(o.a)) { a = o.a; ts = +o.ts || 0; }
      } catch (e) { return; }
      if (!a || !a.length) return;
      let lts = 0; try { lts = +localStorage.getItem(QTS) || 0; } catch (e) { lts = 0; }
      if (ts > lts || (!lts && !qGet().length)) {
        try { lsW(QK, a); localStorage.setItem(QTS, String(ts || Date.now())); } catch (e) { }
      }
    });
  } catch (e) { }
  // v511: كاش الجداول بقى في IndexedDB (من غير حد ٥ ميجا) والقراءة من الذاكرة عشان الواجهة تفضل sync
  // قبل كده كان localStorage: مع ٣٠٠ صنف خارجي + الرئيسي + الأذون كان بيتعدّى الحد، فالكتابة كانت بترجع false
  // في صمت (cRows كان بيتجاهلها) — فالمخزن الرئيسي كان بيفضل فاضي أوفلاين والخارجي بيفضل نسخة قديمة.
  let CMEM = null, CLOADED = false, CWR = 0, CFAIL = 0, CPEND = null, CTIMER = 0;
  const cGet = () => { if (!CMEM) CMEM = lsJ(CK, {}); return CMEM; };
  // v655: سجل الكتابة (journal) — العملية والصف بيتكتبوا في مفتاح واحد في IndexedDB
  // قبل الكاش وقبل الطابور. ده اللي بيمنع «صف في الكاش ومش في الطابور» لو التطبيق اتقفل في النص.
  const JRNK = 'offj';
  let JRN = null, JRNP = Promise.resolve(true);
  // الكتابة مجمّعة (debounce): مئات الحفظ ورا بعض = كتابة واحدة بالنسخة الأخيرة.
  // قبل كده كل حفظ كان بيفتح transaction لوحده، فالطابور كان بيتقتل لو التطبيق اتقفل في النص.
  const flushCache = () => {
    const o = CPEND; if (!o) return Promise.resolve(true);
    CPEND = null;
    let str; try { str = JSON.stringify({ v: 1, t: o }); } catch (e) { CFAIL++; return Promise.resolve(false); }
    // v655: كاش الجداول ما يتكتبش على القرص قبل سجل الطابور — الترتيب ده هو الضمانة
    const put = () => {
      try {
        return KV.put('tblcache', str).then(ok => { if (ok === false) { CFAIL++; CPEND = CPEND || o; } return ok; }).catch(() => { CFAIL++; CPEND = CPEND || o; return false; });
      } catch (e) { CFAIL++; CPEND = CPEND || o; return Promise.resolve(false); }
    };
    return Promise.resolve(JRNP).catch(() => false).then(put);
  };
  DB.cacheFlush = flushCache;
  const cSet = o => {
    CMEM = o; CWR++; CPEND = o;
    if (!CTIMER) { try { CTIMER = setTimeout(() => { CTIMER = 0; flushCache(); }, 250); } catch (e) { CTIMER = 0; flushCache(); } }
    return true;
  };
  try {
    window.addEventListener('pagehide', () => { try { flushCache(); } catch (e) { } });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { try { flushCache(); } catch (e) { } } });
  } catch (e) { }
  DB.cacheStats = () => { const c = cGet(); return { writes: CWR, fails: CFAIL, tables: Object.keys(c).map(k => k + '=' + (Array.isArray(c[k]) ? c[k].length : 1)).join(' ') }; };
  // بيتنادى مرة واحدة في البداية (DB.init) قبل أي قراءة — بيرحّل نسخة localStorage القديمة لو مفيش نسخة في IndexedDB
  DB.loadCache = async () => {
    if (CLOADED) return cGet();
    CLOADED = true;
    try {
      const raw = await KV.get('tblcache');
      if (raw) { const o = JSON.parse(raw); if (o && o.t && typeof o.t === 'object') { if (!CWR) CMEM = o.t; return CMEM; } }
    } catch (e) { }
    CMEM = lsJ(CK, {});
    try {
      if (CMEM && Object.keys(CMEM).length) {
        const ok = await KV.put('tblcache', JSON.stringify({ v: 1, t: CMEM }));
        if (ok !== false) { try { localStorage.removeItem(CK); } catch (e) { } } // اتحول بنجاح: بنفضّي المساحة القديمة
      }
    } catch (e) { }
    return CMEM;
  };
  // نبدأ التحميل بدري (وقت تحميل الملف) مش وقت DB.init — عشان أول قراءة من الكاش تلاقي البيانات
  try { DB.loadCache(); } catch (e) { }
  // v501: الكتابة في كاش الجداول ما تفشلش في صمت: لو المساحة اتملت بنفضّي ونجرب تاني
  const cRows = (t, rows) => {
    const c = cGet(); c[t] = rows; let ok = cSet(c);
    if (ok === false) { try { pruneLs(); } catch (x) { } const c2 = cGet(); c2[t] = rows; ok = cSet(c2); }
    return ok;
  };
  // دمج اللي اتغير في النسخة المحلية (السحب الفرقي بيرجّع اللي اتعدل بس)
  const cMerge = (t, rows) => {
    const c = cGet(); const a = c[t] || [];
    const at = new Map(a.map((r, i) => [r.id, i]));
    for (const r of rows) { if (!r || !r.id) continue; const i = at.get(r.id); if (i == null) { at.set(r.id, a.length); a.push(r); } else a[i] = Object.assign({}, a[i], r); }
    c[t] = a; return cSet(c);
  };
  const cRow = (t, row) => { const c = cGet(); const a = c[t] || []; const i = a.findIndex(r => r.id === row.id); if (i >= 0) a[i] = Object.assign({}, a[i], row); else { row.created_at = row.created_at || now(); a.push(row); } c[t] = a; cSet(c); };
  // v629: بترجع نتيجة الكتابة عشان نعرف الصورة اتحفظت فعلًا ولا لأ
  const phPut = (name, data) => { try { return KV.put('ph:' + name, data); } catch (e) { return Promise.resolve(false); } };
  const phGetOne = async name => { try { return await KV.get('ph:' + name); } catch (e) { return null; } };
  // ===== v655: رقم ترتيب لكل عملية في الطابور =====
  // الطابور كان بيتقرا بترتيب المصفوفة، وأي إعادة إدخال كانت بتحط العملية في الآخر.
  // بقى لكل عملية رقم (seq) ثابت، والرفع بيمشي بالرقم — فالترتيب ما يبوظش مع إعادة المحاولة.
  const QSEQK = 'sg_q_seq';
  let QSEQ = -1;
  const seqRead = () => { try { return +localStorage.getItem(QSEQK) || 0; } catch (e) { return 0; } };
  const nextSeq = () => {
    if (QSEQ < 0) QSEQ = seqRead();
    QSEQ = Math.max(QSEQ, seqRead()) + 1;
    try { localStorage.setItem(QSEQK, String(QSEQ)); } catch (e) { }
    return QSEQ;
  };
  // الطابور القديم (اللي اتكتب قبل الأرقام): بياخد أرقامه بترتيبه الحالي مرة واحدة
  const qSort = a => a.slice().sort((x, y) => ((+x.seq || 0) - (+y.seq || 0)));
  const qNorm = () => {
    const a = qGet(); if (!a.length) return a;
    let max = seqRead(), ch = false;
    a.forEach(op => { if (!op) return; if (!(+op.seq > 0)) { op.seq = ++max; ch = true; } else if (+op.seq > max) max = +op.seq; });
    if (ch) { QSEQ = max; try { localStorage.setItem(QSEQK, String(max)); } catch (e) { } }
    // الترتيب في المصفوفة يتبع الأرقام دايمًا (مش ترتيب الإدخال)
    const b = qSort(a);
    const same = b.length === a.length && b.every((x, i) => x === a[i]);
    if (ch || !same) { qSet(b); return b; }
    return a;
  };
  // v629: بترجع نتيجة كتابة الطابور (false = الكتابة فشلت)
  const enq = op => {
    const a = qGet();
    const old = a.find(x => x && x.t === op.t && x.id === op.id && x.op === op.op);
    // نفس العملية بتتحفظ تاني: بتحتفظ بمكانها في الطابور (المحتوى بيتحدّث والترتيب ما يتلخبطش)
    if (old && +old.seq > 0) op.seq = +old.seq; else if (!(+op.seq > 0)) op.seq = nextSeq();
    const b = a.filter(x => !(x && x.t === op.t && x.id === op.id && x.op === op.op));
    b.push(op);
    const ok = qSet(b);
    if (ok === false) { try { DB.qFail = Date.now(); } catch (e) { } }
    return ok;
  };

  // ===== v655: كتابة واحدة (سجل → كاش → طابور) =====
  // المشكلة اللي بتتحل هنا: DB.save كان بيكتب الصف في الكاش، وبعده بيكتب العملية في الطابور.
  // لو التطبيق اتقفل بينهم، الصف يبقى في الكاش ومش في الطابور = عمره ما يترفع.
  // الحل: السجل (IndexedDB، مفتاح واحد فيه العملية والصف) بيتكتب الأول، وبعده الكاش والطابور.
  // ولو الطابور ما اتكتبش، السجل بيرجّع العملية للطابور أول ما التطبيق يفتح.
  const jrnGet = async () => {
    if (JRN) return JRN;
    let v = null;
    try { v = await KV.get(JRNK); } catch (e) { v = null; }
    JRN = Array.isArray(v) ? v : [];
    return JRN;
  };
  const jrnPut = a => { JRN = a; JRNP = Promise.resolve(KV.put(JRNK, a)).then(r => r !== false, () => false); return JRNP; };
  // السجل بيكبر مع كل حفظة أوفلاين — بنشيل منه اللي في الطابور فعلًا (مش محتاج نسخة) ونسيب اللي لسه في الخطر
  const jrnTrim = a => {
    if (a.length <= 200) return false;
    const q = new Set(qGet().map(o => String(o.t) + '|' + String(o.id) + '|' + String(o.op)));
    const out = []; let removed = 0;
    for (const e of a) {
      const op = e && e.op;
      const k = op ? (String(op.t) + '|' + String(op.id) + '|' + String(op.op)) : '';
      if (removed < 150 && q.has(k)) { removed++; continue; }
      out.push(e);
    }
    if (!removed) return false;
    a.length = 0; out.forEach(x => a.push(x));
    return true;
  };
  // العمليات اللي شايلة داتا كبيرة (الإعدادات/الـembeddings) مش بتتحفظ في السجل مرتين —
  // هي أصلًا في نسخة الطابور في IndexedDB، والسجل للصفوف العادية
  const jrnHeavy = op => { try { return !!(op && op.data && JSON.stringify(op.data).length > 400000); } catch (e) { return false; } };
  const jrnAdd = ops => {
    const list = (ops || []).filter(o => o && !jrnHeavy(o));
    if (!list.length) return Promise.resolve(true);
    const p = jrnGet().then(a => {
      const t = Date.now();
      list.forEach(op => {
        const i = a.findIndex(x => x && String(x.seq) === String(op.seq));
        const e = { seq: op.seq, at: t, op: op };
        if (i >= 0) a[i] = e; else a.push(e);
      });
      if (a.length > 500) a.splice(0, a.length - 500);
      jrnTrim(a);
      return jrnPut(a);
    }).catch(() => false);
    JRNP = p;
    return p;
  };
  // العملية اتأكدت على السيرفر (أو اتشالت بقرار): بتتشال من السجل
  const jrnDrop = seqs => {
    const s = (seqs || []).filter(x => x != null).map(String);
    if (!s.length || !JRN || !JRN.length) return Promise.resolve(true);
    const set = new Set(s);
    const b = JRN.filter(x => x && !set.has(String(x.seq)));
    if (b.length === JRN.length) return Promise.resolve(true);
    return jrnPut(b);
  };
  // نتيجة آخر كتابة محلية: server = على السيرفر، queued = في الطابور، journal = في السجل بس، fail = مفيش حاجة اتكتبت
  DB.lastWrite = null;
  const noteWrite = (list, st, qok) => {
    try { DB.lastWrite = { at: Date.now(), t: (list[0] && list[0].t) || '', state: st, qFail: !qok }; } catch (e) { }
  };
  // كتابة محلية متزامنة (للـAPI اللي بيرجّع boolean): السجل بيتكتب في الخلفية والكاش ما بيتسجّلش قبله
  const commitNow = (ops, apply) => {
    const list = (ops || []).filter(Boolean).map(op => { if (!(+op.seq > 0)) op.seq = nextSeq(); return op; });
    try { jrnAdd(list); } catch (e) { }
    try { if (apply) apply(); } catch (e) { }
    let qok = true;
    try { list.forEach(op => { if (enq(op) === false) qok = false; }); } catch (e) { qok = false; }
    const st = qok ? 'queued' : 'journal';
    noteWrite(list, st, qok);
    return st;
  };
  // نفس الحكاية بس بتستنى السجل يتكتب فعلًا قبل ما ترجّع
  const offCommit = async (ops, apply) => {
    const list = (ops || []).filter(Boolean).map(op => { if (!(+op.seq > 0)) op.seq = nextSeq(); return op; });
    let jok = false;
    try { jok = (await jrnAdd(list)) !== false; } catch (e) { jok = false; }
    try { if (apply) apply(); } catch (e) { }
    let qok = true;
    try { list.forEach(op => { if (enq(op) === false) qok = false; }); } catch (e) { qok = false; }
    const st = qok ? 'queued' : (jok ? 'journal' : 'fail');
    noteWrite(list, st, qok);
    // v655: لو فيه جسر native بيعرف يرفع صفوف، العملية تتسلّم له (تترفع والتطبيق مقفول)
    if (qok) { try { qHandoff(list); } catch (e) { } }
    return st;
  };
  // إصلاح عند الفتح: أي عملية في السجل مش في الطابور بترجع للطابور، وصفّها بيرجع للكاش.
  // الـupsert بالـid آمن، فإعادة الرفع ما بتعملش صف مكرر.
  const qRepairRun = async () => {
    let a = null;
    try { a = await jrnGet(); } catch (e) { return 0; }
    if (!a || !a.length) return 0;
    qNorm();
    const key = o => String(o.t) + '|' + String(o.id) + '|' + String(o.op);
    const have = new Set(qGet().map(key));
    const add = [], drop = [];
    for (const e of a) {
      const op = e && e.op;
      if (!op || !op.t || !op.id || !op.op) { if (e) drop.push(e.seq); continue; }
      if (!(+op.seq > 0)) op.seq = +e.seq || nextSeq();
      if (have.has(key(op))) continue;
      // الصف اتمسح بعد كده؟ ما نرجّعوش
      if (op.op === 'up' && op.row && op.row.id) {
        const c = (cGet()[op.t] || []).find(r => r && r.id === op.row.id);
        if (c && c.deleted_at) { drop.push(op.seq); continue; }
      }
      have.add(key(op));
      add.push(op);
    }
    if (drop.length) { try { await jrnDrop(drop); } catch (e) { } }
    if (!add.length) return 0;
    add.sort((x, y) => ((+x.seq || 0) - (+y.seq || 0)));
    let n = 0;
    for (const op of add) {
      try { if (op.row) cRow(op.t, op.row); else if (op.rows && op.rows.length) op.rows.forEach(r => cRow(op.t, r)); } catch (e) { }
      try { if (enq(op) !== false) n++; } catch (e) { }
    }
    if (n) { try { qNorm(); } catch (e) { } noteWrite(add, 'queued', true); }
    return n;
  };
  DB.qRepair = () => qRepairRun();
  // ---------- v655: رسالة الحفظ الحقيقية (لكل الشاشات) ----------
  DB.writeState = since => { const w = DB.lastWrite; return (w && w.at >= (+since || 0)) ? w : null; };
  DB.saveMsg = function (since, okMsg) {
    const w = DB.writeState(since);
    const st = w ? w.state : 'server';
    if (st === 'fail') return 'مش قادر أحفظ على الموبايل — المساحة على التليفون مليانة. فضّي مساحة وجرّب تاني';
    if (st === 'journal') return 'اتحفظ على الموبايل بس مكان الطابور مليان — فضّي مساحة وهو هيترفع لوحده';
    // v658: 'queued' = **اتحفظت**، مش «مستنية نت». كل حفظة بتعدي على الطابور الأول حتى وهو أونلاين،
    // فترجمة 'queued' لرسالة نت كانت بتطلع كلام غلط في كل حفظة. النت بيتقال بس لما الرفع يفشل فعلًا.
    if (st === 'queued') return okMsg || 'اتحفظ ✓';
    return okMsg || 'اتحفظ ✓';
  };
  DB.saveFail = since => { const w = DB.writeState(since); return !!(w && w.state === 'fail'); };
  // v658: رسالة الحفظ اللي الشاشة بتقولها — من الحقيقة مش من التخمين:
  //   • مكان الطابور مليان  → رسالة المساحة (فشل حقيقي)
  //   • الرفع خلص على السيرفر → «اتحفظ ✓»
  //   • التطبيق أوفلاين فعلاً (نفس حقيقة مؤشر «ك») → «اتحفظت على الموبايل ✓ — هترفع لما النت يرجع»
  //   • أونلاين والرفع ما خلصش → «لسه في الطابور» (مش بنقول «اتحفظ» ولا بنقول «مستنية نت»)
  DB.saveToastMsg = function (o) {
    o = o || {};
    const since = +o.since || 0;
    try { if (DB.saveFail(since)) return DB.saveMsg(since, ''); } catch (e) { }
    if (o.srvOk) return 'اتحفظ ✓';
    if (o.offline) return 'اتحفظت على الموبايل ✓ — هترفع لما النت يرجع';
    return 'الحفظ لسه في الطابور — هيتابع لوحده';
  };
  // شبكة أمان للشاشات اللي مش في الملفات دي: أي «اتحفظ/اتسجل» كاذبة بتتغيّر للحقيقة
  DB.honest = function (m) {
    const s = String(m == null ? '' : m);
    const w = DB.lastWrite;
    if (!w || !w.qFail || (Date.now() - w.at) > 6000) return s;
    if (!/✓|اتحفظ|اتسجل|اتضاف|اتحفظت/.test(s)) return s;
    if (/مش قادر|ما اتحفظ|فشل|هيتسجل|على الموبايل|المساحة/.test(s)) return s;
    return DB.saveMsg(w.at, s);
  };
  /* ===== v655: تسليم صفوف الجداول للجزء الـnative — عشان تترفع والتطبيق مقفول =====
     الجسر نسخة 3 (MakhzanUp.ver() >= 3) هو اللي بيعرف ياخد صف ويحطه في طابور الخدمة اللي بتشتغل
     من غير التطبيق، ويرجّع تأكيد (acked) أو رفض نهائي (bads). لو الجسر أقدم من كده مفيش أي تسليم،
     والسلوك يبقى زي v654 بالحرف. */
  const NAT = () => {
    try {
      const N = window.MakhzanUp;
      if (!N || typeof N.ver !== 'function' || typeof N.req !== 'function') return null;
      return N.ver() >= 3 ? N : null;
    } catch (e) { return null; }
  };
  // سقف زمني: لو الـnative ما ردّش على العملية في ٣٠ دقيقة، الـJS يسترجعها ويحاول بنفسه
  const HAND_TTL = 30 * 60 * 1000;
  // بتحوّل عملية من الطابور لطلب REST واحد يفهمه الـnative
  const natReq = op => {
    try {
      const C = window.ERP_CONFIG || {};
      const T = String((op && op.t) || '');
      if (!T || !op || !op.op) return null;
      const ws = String(DB.ws || '');
      const q1 = v => encodeURIComponent(String(v == null ? '' : v));
      const base = { url: String(C.SUPABASE_URL || ''), key: String(C.SUPABASE_ANON_KEY || '') };
      if (!base.url) return null;
      if (op.op === 'up') {
        const rows = op.rows ? op.rows.map(cleanRow) : cleanRow(op.row);
        if (!rows) return null;
        return Object.assign(base, { m: 'POST', p: 'rest/v1/' + T, b: JSON.stringify(rows), pr: 'resolution=merge-duplicates,return=minimal' });
      }
      if (op.op === 'patch') return Object.assign(base, { m: 'PATCH', p: 'rest/v1/' + T + '?id=eq.' + q1(op.id) + '&workspace_id=eq.' + q1(ws), b: JSON.stringify(op.cols || {}), pr: 'return=minimal' });
      if (op.op === 'del') return Object.assign(base, { m: 'PATCH', p: 'rest/v1/' + T + '?id=eq.' + q1(op.id) + '&workspace_id=eq.' + q1(ws), b: JSON.stringify({ deleted_at: op.val }), pr: 'return=minimal' });
      if (op.op === 'harddel') return Object.assign(base, { m: 'DELETE', p: 'rest/v1/' + T + '?id=eq.' + q1(op.id) + '&workspace_id=eq.' + q1(ws), b: '', pr: 'return=minimal' });
      if (op.op === 'delwhere') return Object.assign(base, { m: 'PATCH', p: 'rest/v1/' + T + '?' + q1(op.col) + '=eq.' + q1(op.val) + '&workspace_id=eq.' + q1(ws) + '&deleted_at=is.null', b: JSON.stringify({ deleted_at: now() }), pr: 'return=minimal' });
      if (op.op === 'settings') return Object.assign(base, { m: 'POST', p: 'rest/v1/settings', b: JSON.stringify({ workspace_id: ws, data: op.data, updated_at: now() }), pr: 'resolution=merge-duplicates,return=minimal' });
      if (op.op === 'kv') return Object.assign(base, { m: 'POST', p: 'rest/v1/app_kv', b: JSON.stringify({ workspace_id: ws, k: op.id, data: op.data, updated_at: now() }), pr: 'resolution=merge-duplicates,return=minimal' });
      return null;
    } catch (e) { return null; }
  };
  // العملية اتسلّمت للـnative: بنعلّمها في السجل بوقت التسليم (للسقف الزمني)
  const jrnMark = seqs => {
    if (!JRN || !JRN.length) return Promise.resolve(true);
    const set = new Set((seqs || []).map(String));
    let ch = false;
    JRN.forEach(e => { if (e && set.has(String(e.seq))) { e.handAt = Date.now(); ch = true; } });
    return ch ? jrnPut(JRN) : Promise.resolve(true);
  };
  // بتسلّم العمليات للـnative بالترتيب، وبتشيلها من طابور الـJS بعد ما تتكتب على القرص عنده
  const qHandoff = async ops => {
    const N = NAT(); if (!N || !cloud) return 0;
    const list = (ops || []).filter(o => o && o.op !== 'photo');
    if (!list.length) return 0;
    let tok = '', rtk = '';
    try { tok = await DB.sessionToken(); } catch (e) { tok = ''; }
    if (!tok) return 0;   // مفيش جلسة: الـnative مش هيعرف يرفع
    try { rtk = await DB.refreshToken(); } catch (e) { rtk = ''; }
    let n = 0;
    for (const op of list) {
      const r = natReq(op);
      if (!r) continue;
      const payload = { m: r.m, p: r.p, b: r.b, pr: r.pr, url: r.url, key: r.key, access: tok, refresh: rtk, seq: String(op.seq || ''), t: op.t };
      let ok = false;
      try { ok = N.req(JSON.stringify(payload)) === true; } catch (e) { ok = false; }
      if (!ok) continue;
      n++;
      try { qSet(qGet().filter(x => !(x && (String(x.seq) === String(op.seq) || (x.t === op.t && x.id === op.id && x.op === op.op))))); } catch (e) { }
      try { jrnMark([op.seq]); } catch (e) { }
    }
    return n;
  };
  const badToast = (n, why) => {
    let k = 0;
    const go = () => {
      try { if (window.APP && window.APP.toast) { window.APP.toast('حاجة في الطابور ما اترفعتش: ' + String(why || 'السيرفر رفضها').slice(0, 80) + ' — رجعت مستنية', 9000); return; } } catch (e) { }
      if (++k < 20) setTimeout(go, 600);
    };
    setTimeout(go, 400);
  };
  // نتيجة الـnative: تأكيد (نشيل من السجل) أو رفض نهائي (نرجّع للطابور بسبب واضح)
  const qAck = async () => {
    const N = NAT(); if (!N) return 0;
    let ack = [], bad = [];
    try { ack = JSON.parse(N.acked() || '[]'); } catch (e) { ack = []; }
    try { bad = JSON.parse(N.bads() || '[]'); } catch (e) { bad = []; }
    let n = 0;
    const acks = Array.isArray(ack) ? ack : [];
    if (acks.length) {
      const sq = acks.map(x => String(x && x.s != null ? x.s : x)).filter(Boolean);
      try { await jrnDrop(sq); } catch (e) { }
      try { qSet(qGet().filter(x => !(x && sq.indexOf(String(x.seq)) >= 0))); } catch (e) { }
      n += sq.length;
    }
    const bads = Array.isArray(bad) ? bad : [];
    if (!bads.length) return n;
    let J = null;
    try { J = await jrnGet(); } catch (e) { J = null; }
    const msgs = [];
    for (const b of bads) {
      const sq = String((b && b.s != null) ? b.s : '');
      const why = String((b && b.e) || 'السيرفر رفض العملية');
      const e = (J || []).find(x => x && String(x.seq) === sq);
      if (!e || !e.op) continue;
      const op = Object.assign({}, e.op);
      delete op.nextAt; delete op.att;
      op.err = why;
      op.bad = Math.max(5, (+op.bad || 0) + 1);
      op.stuck = true;            // مرفوض نهائي: يبان في الشاشة وما يعيدش لوحده
      op.last = Date.now();
      e.handAt = 0;
      try { if (enq(op) !== false) msgs.push(why); } catch (x) { }
    }
    if (msgs.length) {
      try { window.dispatchEvent(new CustomEvent('offbad', { detail: { n: msgs.length, why: msgs[0] } })); } catch (e) { }
      badToast(msgs.length, msgs[0]);
    }
    return n;
  };
  // سقف زمني: أي عملية اتسلّمت للـnative وما اتأكدتش في ٣٠ دقيقة ترجع لطابور الـJS ويحاول هو
  const qReclaim = () => {
    if (!JRN || !JRN.length) return 0;
    const t = Date.now();
    let n = 0, ch = false;
    for (const e of JRN) {
      if (!e || !e.handAt) continue;
      if (t - (+e.handAt) < HAND_TTL) continue;
      const op = e.op;
      if (!op) continue;
      e.handAt = 0; ch = true;
      try { if (enq(op) !== false) n++; } catch (x) { }
    }
    if (ch) { try { jrnPut(JRN); } catch (x) { } }
    return n;
  };
  DB.natHandoff = ops => qHandoff(ops);
  DB.natAck = () => qAck();
  DB.natReclaim = () => qReclaim();

  // v539: الرسالة لازم تعرف إيه اللي دخل الطابور — عشان الشاشة تفرّق بين شغل المستخدم وإعدادات داخلية
  const offFire = (t, id) => {
    let tt = t || '';
    if (!tt) { try { const q = qGet() || []; if (q.length) tt = q[q.length - 1].t || ''; } catch (e) { } }
    try { window.dispatchEvent(new CustomEvent('offsave', { detail: { t: tt, id: id || '' } })); } catch (e) { }
  };
  DB.qLen = () => { try { return (qGet() || []).length; } catch (x) { return 0; } };
  const cleanRow = r => {
    const o = Object.assign({}, r);
    delete o.img_inline; delete o.gallery; delete o.pend;
    // v437: روابط الصور المؤقتة (blob:/data:) عمرها ما تتحفظ على السيرفر — بتتولد على الجهاز كل مرة
    if (typeof o.img_thumb === 'string' && /^(blob:|data:)/.test(o.img_thumb)) delete o.img_thumb;
    if (typeof o.img_full === 'string' && /^(blob:|data:)/.test(o.img_full)) delete o.img_full;
    delete o._oldPhoto; delete o.isNew;
    // v474: Postgres بيرفض النص الفاضي "" في أعمدة date/timestamp/numeric
    // («invalid input syntax for type date: ""»). أي خانة فاضية في عمود من النوع ده بتتبعت null.
    const isBlank = v => v === '' || (typeof v === 'string' && !v.trim());
    const DATEK = /^(doc_date|date|due_date|next_date|last_date|from_date|to_date|issue_date|expiry_date|created_at|updated_at|deleted_at|moved_at|start_at|end_at|at|ts|time)$/i;
    const NUMK = /^(qty|qty_in|qty_out|total_qty|meters|tons|weight|length|width|height|price|cost|amount|total|rate|revision|doc_year|line_no|seq|days|count)$/i;
    for (const k of Object.keys(o)) {
      if ((DATEK.test(k) || NUMK.test(k)) && isBlank(o[k])) o[k] = null;
    }
    // created_at مطلوب (not null) في جداول زي document_lines. لو مش موجود بنحطه دلوقتي،
    // ولو الجدول مفيهوش العمود أصلاً الـ upHeal بيشيله لوحده.
    if (o.created_at == null) o.created_at = now();
    return o;
  };
  // v656: «جرّب تاني» لعنصر واحد بس — بنشيل عنه التعليق والانتظار ونسيبه يتحاول،
  // ولو العملية عند الـnative (السجل) بنرجّعها للطابور ونخلي الـJS يحاولها.
  DB.retryOp = function (t, id) {
    try {
      let hit = false;
      qSet(qGet().map(op => {
        if (!(op.t === t && op.id === id)) return op;
        hit = true;
        const c = Object.assign({}, op);
        delete c.stuck; delete c.bad; delete c.err; delete c.nextAt; delete c.att; delete c.dup;
        return c;
      }));
      try {
        if (JRN && JRN.length) {
          let ch = false;
          JRN.forEach(e => {
            const op = e && e.op;
            if (!op || !(op.t === t && op.id === id)) return;
            e.handAt = 0; ch = true; hit = true;
            if (!qGet().some(x => x.t === t && x.id === id)) {
              const back = Object.assign({}, op);
              delete back.err; delete back.stuck; delete back.nextAt; delete back.att;
              try { enq(back); } catch (x) { }
            }
          });
          if (ch) { try { jrnPut(JRN); } catch (x) { } }
        }
      } catch (e) { }
      if (hit) { try { Promise.resolve(DB.flush()).catch(() => { }); } catch (e) { } }
      return hit;
    } catch (e) { return false; }
  };
  DB.pendingInfo = () => {
    const a = qGet().map(op => ({ t: op.t, id: op.id, op: op.op, err: op.err || '', stuck: !!op.stuck }));
    // v655: اللي عند الـnative لسه ما اتأكدش بيتحسب كمان — عشان الشاشة ما تقولش «اتحفظ ✓» وهو مش على السيرفر
    try {
      if (JRN && JRN.length) {
        JRN.forEach(e => {
          const op = e && e.op; if (!op) return;
          if (a.some(x => x.t === op.t && x.id === op.id && x.op === op.op)) return;
          a.push({ t: op.t, id: op.id, op: op.op, err: op.err || '', stuck: !!op.stuck, native: true });
        });
      }
    } catch (e) { }
    return a;
  };
  // السيرفر بيرفض الصف لو فيه عمود مش موجود في الجدول (PGRST204).
  // بدل ما الصف يفضل مرفوض للأبد: بنشيل العمود الغلط ونعيد المحاولة لوحده لحد ما يعدّي.
  const colFromErr = m => { const t = String(m || ''); const x = /'([A-Za-z0-9_]+)' column/.exec(t) || /column "([A-Za-z0-9_]+)"/.exec(t) || /'([A-Za-z0-9_]+)'/.exec(t); return x ? x[1] : ''; };
  const hasCol = (row, col) => Array.isArray(row) ? row.some(r => r && Object.prototype.hasOwnProperty.call(r, col)) : !!(row && Object.prototype.hasOwnProperty.call(row, col));
  const dropCol = (row, col) => { if (Array.isArray(row)) return row.map(r => { const c = Object.assign({}, r); delete c[col]; return c; }); const c = Object.assign({}, row); delete c[col]; return c; };
  const upHeal = async (t, rows) => {
    let cur = rows, dropped = [];
    for (let k = 0; k < 8; k++) {
      const r = await SBN().from(t).upsert(cur);
      if (!r || !r.error) return { r: r, dropped: dropped };
      // v474: لو الرفض سببه نوع عمود (تاريخ/رقم) وفيه نص فاضي، نحوّله null ونعيد المحاولة
      // (شبكة أمان لأي عمود تاريخ/رقم مش موجود في القايمة اللي فوق)
      const _msg = String(r.error.message || r.error.details || r.error.hint || '');
      // v474: السيرفر رفض null لأن العمود NOT NULL → نبعت الصف من غير العمود ده خالص (يسيب الافتراضي)
      const _nn = /null value in column "([A-Za-z0-9_]+)"/i.exec(_msg);
      if (_nn && hasCol(cur, _nn[1])) { dropped.push(_nn[1] + '(not null)'); cur = dropCol(cur, _nn[1]); continue; }
      const _tm = /invalid input syntax for type\s+([a-z ]+)/i.exec(_msg);
      if (_tm) {
        const _ty = _tm[1].toLowerCase(), _isDate = /date|time/.test(_ty), _isNum = /int|numeric|double|real|decimal|float/.test(_ty);
        let _ch = false;
        const _fix = row => {
          const c = Object.assign({}, row);
          for (const k of Object.keys(c)) {
            if (typeof c[k] !== 'string' || c[k].trim()) continue;
            if (_isDate && /(date|_at$|^at$|time|day|month|year)/i.test(k)) { c[k] = null; _ch = true; }
            else if (_isNum && /(qty|num|no$|amount|price|cost|total|rate|count|year|revision|weight|tons|meters|length|width|height|days|seq)/i.test(k)) { c[k] = null; _ch = true; }
          }
          return c;
        };
        const _nxt = Array.isArray(cur) ? cur.map(_fix) : _fix(cur);
        if (_ch) { cur = _nxt; continue; }
      }
      const col = colFromErr(r.error.message || r.error.details || r.error.hint);
      if (!col || !hasCol(cur, col)) return { r: r, dropped: dropped };
      dropped.push(col); cur = dropCol(cur, col);
    }
    return { r: { error: { message: 'تعذر الحفظ' } }, dropped: dropped };
  };
  // v629: انتظار متزايد بين محاولات الرفع: 30 ثانية بتتضاعف لحد سقف 30 دقيقة، ومعاها jitter بسيط
  // عشان كذا عنصر ما يضربوش السيرفر في نفس اللحظة. الحساب من عدد محاولات العنصر (att).
  const UP_BASE = 30000, UP_CAP = 1800000;
  const backoffMs = n => {
    const d = Math.min(UP_CAP, UP_BASE * Math.pow(2, Math.max(0, +n || 0)));
    return Math.min(UP_CAP, d + Math.floor(Math.random() * Math.min(5000, Math.max(1, Math.round(d / 4)))));
  };
  // v629: لفة رفع واحدة بس في نفس الوقت — التايمر (25 ثانية) والأحداث كانوا بيعملوا لفتين فوق بعض.
  let FLUSHING = null;
  const flushRun = async function (force) {
    if (!cloud || DB.offline()) return 0;
    let a = qNorm(); if (!a.length) return 0;
    // v503: الطابور ما يبدأش رفع قبل ما كلاينت السيرفر يبقى موجود.
    // قبل كده: أول فتحة أوفلاين بتخلي sb = null، وأول ما النت يرجع الـflush بينادي sb.from
    // → "Cannot read properties of null (reading 'from')" والعناصر تفضل معلقة في الطابور.
    if (!sb) {
      try { await DB.init(); } catch (e) { }
      if (!sb) return 0;
    }
    // «ارفع دلوقتي» بيمسح علامة التعليق ويجرّب كل حاجة من جديد
    if (force) { a = a.map(o => { const c = Object.assign({}, o); delete c.stuck; delete c.bad; delete c.err; delete c.nextAt; delete c.att; delete c.dup; return c; }); qSet(a); }
    let done = 0;
    // v629: عمليات اتخطت اللفة دي — أي حذف/تعديل لنفس الصف يستنى الرفع بتاعه
    const skipped = new Set();
    const sk = o => { try { skipped.add(o.t + '|' + o.id); } catch (e) { } };
    // v655: الرفع بيمشي برقم الترتيب (seq) — الترتيب ما يبوظش لو عملية اتكتبت تاني
    for (const op of qSort(a)) {
      if (!sb) return done;   // v503: الكلاينت اختفى في النص — نوقف بهدوء بدل ما نعلّم العنصر فشل
      // المرفوض بيتعاد لوحده كل دقيقتين، مش بيقف مستني زرار
      if (op.stuck && !force && Date.now() - (+op.last || 0) < 120000) { sk(op); continue; }
      // v629: العنصر اللي لسه في وقت انتظاره ما يتحاولش دلوقتي
      if (!force && op.nextAt && +op.nextAt > Date.now()) { sk(op); continue; }
      // v629: إذن مكرر اتسجل قبل كده على السيرفر — مش بنعيده لوحده، بس «ارفع دلوقتي» لسه بيعيده.
      // ولو فيه حذف مستني لنفس الصف، الرفع بيتشال والحذف يتنفّذ بدل ما يفضل مستني للأبد.
      if (op.dup && !force) {
        if (op.op === 'up' && op.row && qGet().some(x => x.t === op.t && x.id === op.id && (x.op === 'del' || x.op === 'harddel'))) {
          qSet(qGet().filter(x => !(x.t === op.t && x.id === op.id && x.op === 'up')));
          try { jrnDrop([op.seq]); } catch (e) { }
          continue;
        }
        sk(op); continue;
      }
      // v629: الحذف/التعديل ما يسبقش رفع معلّق لنفس الصف
      if ((op.op === 'del' || op.op === 'harddel' || op.op === 'patch') && skipped.has(op.t + '|' + op.id)) continue;
      let r, err = '', netFail = false;
      try {
        if (op.op === 'up') { const h = await upHeal(op.t, op.rows ? op.rows.map(cleanRow) : cleanRow(op.row)); r = h.r; if (h.dropped.length && !(r && r.error)) { try { console.warn('اتشال عمود مش موجود: ' + h.dropped.join(',')); } catch (x) { } } }
        else if (op.op === 'del') r = await SBN().from(op.t).update({ deleted_at: op.val }).eq('id', op.id).eq('workspace_id', DB.ws);
        else if (op.op === 'harddel') r = await SBN().from(op.t).delete().eq('id', op.id).eq('workspace_id', DB.ws);
        else if (op.op === 'delwhere') r = await SBN().from(op.t).update({ deleted_at: now() }).eq(op.col, op.val).eq('workspace_id', DB.ws).is('deleted_at', null);
        else if (op.op === 'patch') r = await SBN().from(op.t).update(op.cols).eq('id', op.id).eq('workspace_id', DB.ws);
        else if (op.op === 'settings') r = await SBN().from('settings').upsert({ workspace_id: DB.ws, data: op.data, updated_at: now() });
        else if (op.op === 'kv') r = await SBN().from('app_kv').upsert({ workspace_id: DB.ws, k: op.id, data: op.data, updated_at: now() });
        else if (op.op === 'photo') {
          const src = op.data || (await phGetOne(op.name)); const bl = await DB.urlBlob(src);
          // فشل الرفع لازم يتسجل كخطأ: قبل كده كان بيتبلع والعملية بتتشال من الطابور كأنها نجحت
          try { await upRaw(op.name, bl); try { KV.put('ph:' + op.name, ''); } catch (e) { } }
          catch (e) { err = String((e && e.message) || e || 'الرفع فشل'); }
        }
        else { qSet(qGet().filter(x => x !== op)); try { jrnDrop([op.seq]); } catch (e) { } continue; }
      } catch (e) {
        // v503: خطأ «الكلاينت مش موجود» مش خطأ في العنصر نفسه — ما يتسجلش عليه ولا يعلّقه
        if (!sb || /reading 'from'|Cannot read propert.*null/i.test(String((e && e.message) || ''))) return done;
        err = String((e && e.message) || e || 'الشبكة');
        netFail = isNetErr(e);   // v629: الشبكة واقعة فعلاً؟ نوقف اللفة بدل ما نجرّب باقي العناصر
      }
      if (r && r.error) err = String(r.error.message || r.error.details || r.error.hint || r.error.code || 'مرفوض من السيرفر');
      if (err) {
        // السيرفر رفض: بنسجّل السبب ونكمّل الباقي بدل ما نوقف الطابور كله.
        // بعد 5 محاولات بنعلّمها «معلّقة» ومش بنعيدها لوحدها، لحد ما يدوس «ارفع دلوقتي».
        const net = !(r && r.error);
        // v629: الجلسة انتهت؟ رسالة عربية مفهومة بدل ما الطابور يفضل معلّق من غير سبب
        const auth = !!(r && r.error && isAuthErr(r.error));
        // v629: نفس رقم المستند مسجل قبل كده على السيرفر (doc_key) — مش هنفضل نعيده كل شوية
        const dup = !!(r && r.error && isDupErr(r.error));
        // v629: العنصر فشل — أي حذف/تعديل لنفس الصف يستنى لحد ما ينجح
        sk(op);
        if (op.op === 'up' && op.rows) op.rows.forEach(r2 => { if (r2 && r2.id) skipped.add(op.t + '|' + r2.id); });
        qSet(qGet().map(x => {
          if (!(x.t === op.t && x.id === op.id && x.op === op.op)) return x;
          const c = Object.assign({}, x, { err: dup ? 'الإذن ده مسجل بالفعل على السيرفر (نفس رقم المستند)' : auth ? 'الجلسة انتهت — سجّل دخول تاني والرفع هيكمّل لوحده' : err });
          if (dup) { c.dup = true; c.bad = (+x.bad || 0) + 1; c.last = Date.now(); }
          else if (!net) { c.bad = (+x.bad || 0) + 1; c.last = Date.now(); if (c.bad >= 5) c.stuck = true; }
          // v629: فشل شبكة — العنصر بياخد ميعاد جاي بانتظار متزايد بدل ما يتحاول كل لفة
          else { c.att = (+x.att || 0) + 1; c.nextAt = Date.now() + backoffMs(c.att - 1); }
          return c;
        }));
        // v629: الرفع وصل 5 رفض نهائي وفيه حذف مستني لنفس الصف؟
        // الحذف بيتنفّذ والرفع بيتشال من الطابور بدل ما الحذف يفضل مستني للأبد
        if (!net && !dup && op.op === 'up' && op.row
          && (+((qGet().find(x => x.t === op.t && x.id === op.id && x.op === 'up') || {}).bad) || 0) >= 5
          && qGet().some(x => x.t === op.t && x.id === op.id && (x.op === 'del' || x.op === 'harddel'))) {
          qSet(qGet().filter(x => !(x.t === op.t && x.id === op.id && x.op === 'up')));
          try { jrnDrop([op.seq]); } catch (e) { }
          skipped.delete(op.t + '|' + op.id);
          continue;
        }
        if (netFail) { try { qHandoff(qGet()); } catch (e) { } return done; }   // v629: النت واقع — الباقي بيتسلّم للـnative لو موجود
        continue;
      }
      done++;
      qSet(qGet().filter(x => !(x.t === op.t && x.id === op.id && x.op === op.op)));
      // v655: العملية اتأكدت على السيرفر — بتتشال من سجل الكتابة
      try { jrnDrop([op.seq]); } catch (e) { }
    }
    if (done) { try { Object.keys(INF).forEach(k => delete INF[k]); } catch (e) { } }
    const left = qGet();
    // v629: السبب المفهوم (عربي) أولى بالعرض من رسالة شبكة إنجليزي
    let why = (left[0] && left[0].err) || '';
    try { const ar = left.find(x => x && /[\u0600-\u06FF]/.test(String(x.err || ''))); if (ar) why = ar.err; } catch (e) { }
    try { window.dispatchEvent(new CustomEvent('offflush', { detail: { done: done, left: left.length, err: why } })); } catch (e) { }
    return done;
  };
  DB.flush = async function (force) {
    // v655: نتيجة الـnative الأول (تأكيد/رفض)، وبعدها السقف الزمني للعمليات المعلّقة عنده
    try { await qAck(); } catch (e) { }
    try { qReclaim(); } catch (e) { }
    // v655: فيه عمليات عند الـnative؟ نصحّي خدمته لو نايمة عشان تحاول تاني بسرعة
    try { const N = NAT(); if (N && typeof N.kick === 'function' && JRN && JRN.length) N.kick(); } catch (e) { }
    // v655: قبل أي رفع — أي عملية في السجل مش في الطابور بترجع للطابور (لو الطابور اتكتب بعدين)
    try { await qRepairRun(); } catch (e) { }
    // v629: لفة شغالة دلوقتي؟ النداء العادي بيرجع بنتيجتها، و«ارفع دلوقتي» بيستنى تخلص وياخد لفة كمان
    if (FLUSHING) {
      let n = 0;
      try { n = await FLUSHING; } catch (e) { }
      if (!force) return n;
    }
    FLUSHING = flushRun(force);
    try { return await FLUSHING; } finally { FLUSHING = null; }
  };
  // نسخة طازة من السيرفر تتخزن على الموبايل (بتتنادى في الخلفية لما يتقفل الأوفلاين)
  DB.warm = async function () {
    if (!cloud) return 0;
    let n = 0;
    for (const t of TABLES) { try { const rows = await cloudAll(t, false); cRows(t, rows); n += rows.length; } catch (e) { } }
    try { const d = await SBN().from('settings').select('data').eq('workspace_id', DB.ws).maybeSingle(); if (d && !d.error) { const c = cGet(); c._settings = (d.data && d.data.data) || {}; cSet(c); } } catch (e) { }
    return n;
  };
  // وضع اختاره محمد بنفسه: يفضل ثابت لحد ما هو يغيّره (الرجوع التلقائي ما يلغيهوش)
  const OFMK = 'sg_offm';
  DB.offManual = () => { try { return localStorage.getItem(OFMK) === '1'; } catch (x) { return false; } };
  DB.setOffline = (on, manual) => {
    lsW(OFFK, !!on);
    try { if (manual) { if (on) localStorage.setItem(OFMK, '1'); else localStorage.removeItem(OFMK); } } catch (x) { }
    if (!on) setTimeout(() => { DB.flush().catch(() => { }); }, 60);
  };
  try { setInterval(() => { if (cloud && !DB.offline() && DB.pending()) DB.flush().catch(() => { }); }, 25000); } catch (e) { }
  // من غير أي زرار: الجهاز مش متصل → أوفلاين على طول؛ النت رجع → رفع الطابور
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) DB.setOffline(true);
    window.addEventListener('offline', () => { try { DB.setOffline(true); } catch (e) { } });
    window.addEventListener('online', () => { try { DB.flush().catch(() => { }); } catch (e) { } try { bkSoon(); } catch (e) { } });
  } catch (e) { }

  // النسخة المحلية من الجداول (بتتكتب كل مرة بنقرا من السيرفر)
  DB.cache = t => (cGet()[t] || []).slice();

  // خطأ شبكة حقيقي بس هو اللي يخلي التطبيق أوفلاين.
  // أخطاء الصلاحيات أو الاستعلام أو السيرفر بتظهر برسالتها من غير ما تقلب التطبيق أوفلاين.
  const isNetErr = e => {
    try {
      const m = String((e && (e.message || e.name)) || e || '');
      if (e && (e.name === 'AbortError')) return true;
      return /failed to fetch|load failed|network|networkerror|timeout|timed out|offline|fetch failed|econn|enotfound|502|503|504/i.test(m);
    } catch (x) { return false; }
  };
  // v629: خطأ جلسة/توكن — عشان نقول «سجّل دخول تاني» بدل رسالة إنجليزي أو صمت
  const isAuthErr = e => {
    try {
      const c = String((e && e.code) || ''), m = String((e && (e.message || e.details)) || '');
      return c === 'PGRST301' || c === '401' || c === '403' || /jwt|token is expired|invalid claim|not authenticated|invalid api key/i.test(m);
    } catch (x) { return false; }
  };
  let OFF_PROBE = 0;
  // رجوع هادي من الأوفلاين: محاولة مرة كل ٣٠ ثانية؛ لو السيرفر رد بأي حاجة (حتى خطأ) يبقى النت رجع
  async function offlineRecover(t, force) {
    // السحب من فوق بيسأل السيرفر فورًا بدل ما يستنى الـ٣٠ ثانية
    if (!force && Date.now() - OFF_PROBE < 30000) return;
    OFF_PROBE = Date.now();
    try {
      const r = await SBN().from(t).select('id').limit(1);
      if (r && (r.data || r.error) && !DB.offManual()) DB.setOffline(false);
    } catch (e) { }
  }
  DB.list = async function (t, force) {
    if (!cloud) return D.t[t].filter(r => !r.deleted_at);
    syncOff();
    if (DB.offline()) {
      // v501: أوفلاين = كاش فورًا. فحص رجوع النت بيشتغل في الخلفية ومش بيعطّل القراءة ولا الزرار
      try { offlineRecover(t, force); } catch (x) { }
      return (cGet()[t] || []).filter(r => !r.deleted_at);
    }
    // نقطة البداية: فرقي لو عندنا آخر updated_at وعدّى أقل من 24 ساعة على آخر سحب كامل
    const nd = jsGet(NO_DELTA), sy = jsGet(SYNK), fu = jsGet(FULLK);
    let since = (!force && !nd[t] && sy[t] && (Date.now() - (+fu[t] || 0) < FULL_EVERY)) ? sy[t] : null;
    let rows = null, delta = !!since;
    try {
      // في السحب الفرقي بنجيب المحذوف كمان (deleted_at)، وإلا الصف اللي اتحذف على السيرفر
      // كان هيفضل ظاهر على الأجهزة التانية لحد السحب الكامل
      const fresh = await once('L:' + t + '|' + (since || 'full'), () => cloudAll(t, delta, since));
      if (delta) {
        const okMerge = cMerge(t, fresh);
        rows = (cGet()[t] || []).filter(r => !r.deleted_at);
        // الكاش ما اتكتبش (مساحة مليانة)؟ نلغي الفرقيات للجدول ده لحد ما سحب كامل ينجح
        if (okMerge === false) { delete sy[t]; jsSet(SYNK, sy); }
      } else {
        rows = fresh;
        const okRows = cRows(t, rows);
        if (okRows !== false) { fu[t] = Date.now(); jsSet(FULLK, fu); }
      }
      // آخر نقطة: أكبر updated_at رجع من السيرفر (مش ساعة الموبايل)
      let mx = '';
      for (const r of fresh) { const u = r && r.updated_at; if (u && u > mx) mx = String(u); }
      if (mx) { sy[t] = mx; jsSet(SYNK, sy); }
    } catch (e) {
      // العمود updated_at مش موجود في الجدول ده؟ نرجّع لسحب كامل ونسجّل إنه ما ينفعش معاه فرقي
      if (delta && !isNetErr(e)) {
        try {
          const full = await cloudAll(t, false);
          rows = full; cRows(t, rows);
          nd[t] = 1; jsSet(NO_DELTA, nd);
          let mx = '';
          for (const r of full) { const u = r && r.updated_at; if (u && u > mx) mx = String(u); }
          if (mx) { sy[t] = mx; jsSet(SYNK, sy); }
          fu[t] = Date.now(); jsSet(FULLK, fu);
        } catch (e2) { e = e2; }
      }
      if (rows == null) {
        const net = isNetErr(e);
        // انقطاع نت حقيقي: نشتغل من النسخة المحلية ونعلّم أوفلاين
        if (net) { try { DB.setOffline(true); } catch (x) { } }
        else { try { console.error('db list', t, e); } catch (x) { } }
        const cached = (cGet()[t] || []).filter(r => !r.deleted_at);
        // خطأ مش شبكة ومعندناش نسخة محلية: بنطلّع الخطأ بدل ما نعرض قايمة فاضية كدب
        if (!cached.length && !net) throw e;
        return cached;
      }
    }
    // صفوف مستنية حذف: ما نعرضهاش تاني قبل ما الحذف يوصل للسيرفر
    const dq = qGet().filter(x => x.t === t && (x.op === 'del' || x.op === 'harddel'));
    if (dq.length) rows = rows.filter(r => !dq.some(x => x.id === r.id));
    const p = qGet().filter(x => x.t === t && x.op === 'up' && x.row);
    if (!p.length) return rows;
    const m = rows.slice();
    p.forEach(x => { const i = m.findIndex(r => r.id === x.id); if (i >= 0) m[i] = Object.assign({}, m[i], x.row); else m.push(x.row); });
    return m;
  };
  DB.listDeleted = async function (t) {
    if (!cloud) return D.t[t].filter(r => r.deleted_at);
    syncOff();
    if (DB.offline()) return (cGet()[t] || []).filter(r => r.deleted_at);
    try {
      // الفلترة على السيرفر: بنجيب المحذوف بس (بدل ما نسحب الجدول كله بصفوفه الحية)
      const all = await once('LD:' + t, async () => chk(await SBN().from(t).select('*').eq('workspace_id', DB.ws)
        .not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(1000)));
      return all || [];
    } catch (e) {
      if (isNetErr(e)) { try { DB.setOffline(true); } catch (x) { } return (cGet()[t] || []).filter(r => r.deleted_at); }
      console.error('db listDeleted', t, e);
      return (cGet()[t] || []).filter(r => r.deleted_at);
    }
  };
  // السيرفر بيرفض الحفظ لو فيه عمود مش موجود في نسخته (بعد أي تحديث جداول).
  // بنقرا اسم العمود من رسالة الخطأ ونشيله ونحاول تاني، بدل ما الحفظ كله يترفض.
  const DROPPED = (() => { try { return JSON.parse(localStorage.getItem('sg_nocol') || '{}') || {}; } catch (x) { return {}; } })();
  // وقت آخر مرة العمود اترفض فيها: بعد يوم بنجرّبه تاني، عشان لو العمود اتضاف على السيرفر يرجع يتحفظ
  const NCT = (() => { try { return JSON.parse(localStorage.getItem('sg_nocol_t') || '{}') || {}; } catch (x) { return {}; } })();
  const droppedSave = () => { try { localStorage.setItem('sg_nocol', JSON.stringify(DROPPED)); localStorage.setItem('sg_nocol_t', JSON.stringify(NCT)); } catch (x) { } };
  const missCol = e => {
    try {
      const m = String((e && (e.message || e.details || e.hint)) || '');
      let x = m.match(/Could not find the '([^']+)' column/i);
      if (x) return x[1];
      x = m.match(/column (?:[\w"]+\.)?"?([A-Za-z0-9_]+)"?\s*(?:of relation "?[\w]+"?\s*)?does not exist/i);
      if (x) return x[1];
      return '';
    } catch (x) { return ''; }
  };
  const stripCol = (t, row, col) => {
    if (!col || !(col in row)) return false;
    delete row[col];
    (DROPPED[t] = DROPPED[t] || []).push(col);
    droppedSave();
    // v559: العمود اللي بيتشال بصمت بيتبلّغ عنه، عشان الشاشة تقول للمستخدم إن الحقل مش هيتحفظ
    try { window.dispatchEvent(new CustomEvent('erp:coldropped', { detail: { t: t, col: col } })); } catch (x) { }
    return true;
  };
  const preStrip = (t, row) => {
    const d = DROPPED[t]; if (!d || !d.length) return;
    const at = +NCT[t] || 0;
    // عدّى يوم؟ نجرّب الأعمدة تاني بدل ما تفضل متشالة للأبد
    if (!at || Date.now() - at > 86400000) { delete DROPPED[t]; delete NCT[t]; droppedSave(); return; }
    d.forEach(c => { try { delete row[c]; } catch (x) { } });
  };
  // مفتاح ثابت لكل إذن: نفس النوع + السنة + الرقم + المراجعة = نفس المفتاح.
  // لو الحفظ اتعاد (رفع متكرر، أو النت قطع والرد ضاع والسيرفر كان حفظ)، السيرفر بيرفض
  // التكرار بدل ما يتعمل إذن تاني.
  DB.docKey = function (row) {
    try {
      const r = row || {};
      const no = String(r.doc_no == null ? '' : r.doc_no).trim().toUpperCase();
      if (!no) return '';
      return [String(r.doc_type || ''), String(r.doc_year == null ? '' : r.doc_year),
        no, String(r.revision == null ? 1 : r.revision)].join('|');
    } catch (x) { return ''; }
  };
  // مفتاح ثابت لصنف المخزن: رقم القطعة لو موجود، وإلا الاسم + الموديل + المقاس.
  // عشان نفس الصنف ما يتكررش لو اتحفظ مرتين (رفع متكرر أو من جهازين).
  DB.itemKey = function (row) {
    try {
      const r = row || {};
      const pn = String(r.part_no == null ? '' : r.part_no).trim().toUpperCase();
      if (pn) return 'pn:' + pn;
      const nm = String(r.name == null ? '' : r.name).trim().toUpperCase();
      if (!nm) return '';
      return 'nm:' + nm + '|' + String(r.model == null ? '' : r.model).trim().toUpperCase()
        + '|' + String(r.size == null ? '' : r.size).trim().toUpperCase();
    } catch (x) { return ''; }
  };
  const isDupErr = e => {
    const m = String((e && (e.message || e.details)) || '');
    const c = String((e && e.code) || '');
    return (c === '23505' || /duplicate key/i.test(m)) && /doc_key|ux_documents_dockey/i.test(m);
  };
  async function dupError(row) {
    let found = null;
    try {
      const r = await SBN().from('documents').select('id,doc_no,doc_year,doc_date,doc_type')
        .eq('workspace_id', DB.ws).eq('doc_key', row.doc_key).limit(1);
      found = (r && r.data && r.data[0]) || null;
    } catch (x) { }
    const er = new Error('الإذن ده مسجل بالفعل' + (found && found.doc_no ? ' برقم ' + found.doc_no : ''));
    er.dup = { key: row.doc_key, found: found };
    return er;
  }
  // v535: «مش قادر يحفظ: Cannot read properties of null (reading 'from')»
  // السبب الجذري: التطبيق بيفتح وهو أوفلاين → مكتبة السيرفر ما بتتحمّلش → كلاينت sb بيفضل null.
  // لما النت يرجع، علامة الأوفلاين بتتشال (أو ما كانتش اتشالت أصلًا) فالقراءة/الحفظ بيروحوا على
  // sb.from على طول والكلاينت لسه null → TypeError. أي حفظ (استلام/صرف كمية، حذف صنف، تعديل بيانات)
  // كان بيقع بنفس الرسالة. دلوقتي بنجهّز الكلاينت مرة واحدة، ولو لسه مش موجود بنمشي على مسار
  // الأوفلاين بالظبط: حفظ على الموبايل + الطابور، والرفع لما الكلاينت يتجهز. مفيش رسالة خطأ للمستخدم.
  // v535: أي نداء لسه على sb وهو null كان بيرمي TypeError («reading 'from'») ومحدش بيلقطه
  // كخطأ شبكة. SBN بترمي خطأ شبكة مفهوم، فكل مسارات الـfallback (كاش/طابور/أوفلاين) تشتغل.
  const SBN = () => {
    if (!sb) { const e = new Error('offline: no client'); e.net = true; e.name = 'NetworkError'; throw e; }
    return sb;
  };
  async function sbReady() {
    if (sb) return true;
    try { await DB.init(); } catch (e) { }
    return !!sb;
  }
  // v632: تجهيز الكلاينت عند الطلب. قبل كده لو علم «أوفلاين» علق، أو التهيئة الأولانية فشلت،
  // sb بيفضل null ومفيش أي محاولة اتصال، فكل زرار بيرمي «offline: no client» ومحمد عنده نت.
  // دلوقتي بنحاول نبني الكلاينت فعلاً، ولو فشل بنقول السبب الحقيقي (نت ولا جلسة ولا صلاحيات).
  // v639: تجديد الجلسة في الهدوم — من غير أي رسالة ولا زرار. بنجرب refreshSession وبعدها تهيئة جديدة،
  // ولو نجح بنشيل علامة «مفيش اتصال» وما بنقولش أي حاجة للمستخدم.
  DB.revive = async function () {
    if (sb && DB.ws) { try { DB.setNoSession(false); } catch (e) { } return true; }
    try {
      if (sb && sb.auth && sb.auth.refreshSession) {
        const rr = await Promise.race([
          sb.auth.refreshSession().catch(() => null),
          new Promise(res => setTimeout(() => res(null), 8000))
        ]);
        const ss = rr && rr.data && rr.data.session;
        if (ss) { try { await DB.init(); } catch (e) { } }
      } else {
        try { await DB.init(); } catch (e) { }
      }
    } catch (e) { }
    if (sb && DB.ws) { try { DB.setNoSession(false); } catch (e) { } return true; }
    return false;
  };

  DB.ready = async function () {
    if (sb && DB.ws) return true;
    let r = null;
    try { r = await DB.init(); } catch (e) { r = null; }
    // v639: قبل ما نقول «مش قادر»، بنحاول نجدد الجلسة لوحدنا مرة
    if (!(sb && DB.ws)) { try { if (await DB.revive()) return true; } catch (e) { } }
    if (sb && DB.ws) {
      // الكلاينت اشتغل: علم الأوفلاين لو كان عالق بيتشال
      try { if (DB.offline() && !DB.offManual()) DB.setOffline(false); } catch (e) { }
      return true;
    }
    let off = false;
    try { off = (navigator.onLine === false); } catch (e) { off = false; }
    return { ok: false, off: off, needLogin: !!(r && r.needLogin), noAccess: !!(r && r.noAccess), lib: !!(r && r.lib) };
  };
  DB.readyOrThrow = async function () {
    const ok = await DB.ready();
    if (ok === true) return true;
    const net = !!(ok && ok.off);
    const msg = net ? 'مفيش نت على الموبايل — جرّب تاني لما يرجع'
      : (ok && ok.noAccess) ? 'الحساب ده مش مضاف للمخزن — كلم مدير المخزن'
        : (ok && ok.needLogin && ok.lib) ? 'مش قادر أفتح جلسة على السيرفر دلوقتي — جرّب تاني بعد شوية'
          : (ok && ok.needLogin) ? 'مش قادر أوصل لحساب المخزن — جرّب تاني بعد شوية'
          : 'السيرفر مش جاهز دلوقتي — جرّب تاني بعد شوية';
    const e = new Error(msg);
    e.net = net; e.name = net ? 'NetworkError' : 'NotReady';
    throw e;
  };

  DB.save = async function (t, row, opts) {
    syncOff();
    row = Object.assign({}, row);
    // v582: الحقول الداخلية (اللي بتبدأ بـ_) مش أعمدة في الداتابيز — كانت بتتبعت
    // فالسيرفر يرفضها ويطلع تنبيه «_phv مش بيتحفظ». بنشيلها هنا مرة واحدة لكل الجداول.
    try { Object.keys(row).forEach(k => { if (k.charAt(0) === '_') delete row[k]; }); } catch (x) { }
    row.id = row.id || uid();
    row.workspace_id = DB.ws;
    row.updated_at = now();
    if (t === 'documents' && !!(opts && opts.isNew) && !row.doc_key) {
      const k = DB.docKey(row); if (k) row.doc_key = k;
    }
    // مش بنبعت deleted_at فاضي: الحفظ المتأخر من نسخة قديمة كان بيرجّع الإذن الممسوح تاني
    if (row.deleted_at == null) delete row.deleted_at;
    if (!cloud) {
      const i = D.t[t].findIndex(r => r.id === row.id);
      if (i >= 0) D.t[t][i] = Object.assign({}, D.t[t][i], row); else { row.created_at = now(); D.t[t].push(row); }
      persist(); return row;
    }
    // v655: كاش + طابور في عملية واحدة (السجل الأول) — مفيش صف بيتحفظ في الكاش ومش في الطابور
    if (DB.offline() || !(await sbReady())) { await offCommit([{ t: t, id: row.id, op: 'up', row: row }], () => cRow(t, row)); DB.queuedCount++; offFire(); return row; }
    preStrip(t, row);
    try {
      for (let attempt = 0; attempt < 6; attempt++) {
        const r = await SBN().from(t).upsert(row).select().single();
        if (!r.error) return r.data;
        if (isDupErr(r.error)) { cRow(t, row); throw await dupError(row); }
        if (stripCol(t, row, missCol(r.error))) continue;
        return chk(r);
      }
      return chk(await SBN().from(t).upsert(row).select().single());
    } catch (e) {
      // النت قطع في نص الحفظ: الصف يتحفظ على الموبايل ويتحط في الطابور — مش بيضيع
      if (!isNetErr(e)) throw e;
      await offCommit([{ t: t, id: row.id, op: 'up', row: row }], () => cRow(t, row));
      DB.queuedCount++;
      try { DB.setOffline(true); } catch (x) { }
      offFire();
      return row;
    }
  };
  // تحديث أعمدة معيّنة بس من غير ما نلمس باقي الصف.
  // مش بنستخدم upsert هنا عشان الصف الناقص بيمسح حقول تانية في الداتابيز.
  DB.patch = async function (t, id, patchObj) {
    const p = Object.assign({}, patchObj || {});
    if (!cloud || !id) return { ok: false, err: 'off' };
    syncOff();
    // v501: أوفلاين = التعديل بيتطبق على نسخة الموبايل وبيترفع لوحده لما النت يرجع.
    // قبل كده كان بيرجع فشل، فعلامة «لا توجد صورة» وكل تعديل عمود واحد كان بيضيع أوفلاين.
    if (DB.offline() || !(await sbReady())) {
      const st = await offCommit([{ t: t, id: id, op: 'patch', cols: p }], () => {
        const c = cGet(); const a = c[t] || []; const i = a.findIndex(r => r.id === id);
        if (i >= 0) a[i] = Object.assign({}, a[i], p); else { const n = Object.assign({ id: id }, p); a.push(n); }
        c[t] = a; cSet(c);
      });
      offFire();
      // v655: لو الكتابة فشلت خلاص، ما نقولش «تم»
      return { ok: st !== 'fail', offline: true, state: st };
    }
    try {
      for (let a = 0; a < 4; a++) {
        if (!Object.keys(p).length) return { ok: false, nocol: true };
        const r = await SBN().from(t).update(p).eq('id', id).select().single();
        if (!r.error) return { ok: true, row: r.data };
        // العمود لسه مش موجود في الداتابيز: نشيله ونكمّل زي دلوقتي من غير ما نقع
        if (stripCol(t, p, missCol(r.error))) continue;
        return { ok: false, err: (r.error && (r.error.message || r.error.details)) || 'err' };
      }
      return { ok: false, err: 'retry' };
    } catch (e) {
      return { ok: false, err: String((e && e.message) || e || '') };
    }
  };
  DB.saveMany = async function (t, rows) {
    if (!rows.length) return [];
    rows = rows.map(r => { const o = Object.assign({}, r, { id: r.id || uid(), workspace_id: DB.ws, updated_at: now() }); if (o.deleted_at == null) delete o.deleted_at; return o; });
    if (!cloud) { rows.forEach(r => { const i = D.t[t].findIndex(x => x.id === r.id); if (i >= 0) D.t[t][i] = Object.assign({}, D.t[t][i], r); else { r.created_at = now(); D.t[t].push(r); } }); persist(); return rows; }
    if (DB.offline() || !(await sbReady())) { await offCommit([{ t: t, id: 'batch:' + uid(), op: 'up', rows: rows }], () => rows.forEach(r => cRow(t, r))); DB.queuedCount++; offFire(); return rows; }
    rows.forEach(r => preStrip(t, r));
    try {
      for (let i = 0; i < rows.length; i += 400) {
        let batch = rows.slice(i, i + 400);
        for (let attempt = 0; attempt < 6; attempt++) {
          const r = await SBN().from(t).upsert(batch);
          if (!r.error) break;
          const col = missCol(r.error);
          if (col && batch.some(x => col in x)) { batch.forEach(x => { try { delete x[col]; } catch (y) { } }); if ((DROPPED[t] || []).indexOf(col) < 0) (DROPPED[t] = DROPPED[t] || []).push(col); NCT[t] = Date.now(); droppedSave(); continue; }
          chk(r);
          break;
        }
      }
    } catch (e) {
      if (!isNetErr(e)) throw e;
      await offCommit([{ t: t, id: 'batch:' + uid(), op: 'up', rows: rows }], () => rows.forEach(r => cRow(t, r)));
      DB.queuedCount++;
      try { DB.setOffline(true); } catch (x) { }
      offFire();
    }
    return rows;
  };
  // حفظ في الخلفية: لو الشبكة سقطت في نص الحفظ، الشغل بيتحط في الطابور ويتسجل أول ما النت يرجع
  DB.queueSave = function (t, row, rows, gone) {
    try {
      const r0 = Object.assign({}, row, { workspace_id: DB.ws, updated_at: now() });
      if (!r0.id) r0.id = uid();   // v629: كل صف لازم ياخد مفتاحه من الموبايل قبل ما يدخل الطابور
      if (r0.deleted_at == null) delete r0.deleted_at;
      // v655: الإذن وبنوده في كتابة واحدة (سجل واحد) — مفيش حالة إذن اتحفظ وبنوده لأ
      const ops = [{ t: t, id: r0.id, op: 'up', row: r0 }];
      const rr = (rows && rows.length) ? rows.map(r => Object.assign({}, r, { workspace_id: DB.ws, updated_at: now() })) : [];
      rr.forEach(r => { if (!r.id) r.id = uid(); });
      if (rr.length) ops.push({ t: 'document_lines', id: 'batch:' + uid(), op: 'up', rows: rr });
      const gv = {};
      (gone || []).forEach(oid => { gv[oid] = now(); ops.push({ t: 'document_lines', id: oid, op: 'del', val: gv[oid] }); });
      const st = commitNow(ops, () => {
        cRow(t, r0);
        rr.forEach(r => cRow('document_lines', r));
        (gone || []).forEach(oid => cRow('document_lines', { id: oid, deleted_at: gv[oid] }));
      });
      // v629: لو الكتابة فشلت خلاص (مفيش طابور ومفيش سجل) بنرجع false — الحفظ يروح للسيرفر مباشرة
      if (st === 'fail') return false;
      DB.queuedCount++;
      offFire();
      return true;
    } catch (e) { return false; }
  };
  DB.setDeleted = async function (t, id, on) {
    const val = on ? now() : null;
    if (!cloud) { const r = D.t[t].find(x => x.id === id); if (r) r.deleted_at = val; persist(); return; }
    if (DB.offline() || !(await sbReady())) { await offCommit([{ t: t, id: id, op: 'del', val: val }], () => cRow(t, { id: id, deleted_at: val })); DB.queuedCount++; offFire(); return; }
    try {
      const r0 = await SBN().from(t).update({ deleted_at: val, updated_at: now() }).eq('id', id);
      if (!r0.error) return;
      if (!isNetErr(r0.error)) chk(r0);
      throw r0.error;
    } catch (e) {
      if (!isNetErr(e)) throw e;
      await offCommit([{ t: t, id: id, op: 'del', val: val }], () => cRow(t, { id: id, deleted_at: val }));
      DB.queuedCount++;
      try { DB.setOffline(true); } catch (x) { }
      offFire(); return;
    }
    chk(await SBN().from(t).update({ deleted_at: val }).eq('id', id).eq('workspace_id', DB.ws));
  };
  DB.remove = async function (t, id) { return DB.setDeleted(t, id, true); };
  // مسح نهائي من قاعدة البيانات (مش علامة محذوف) — بيتنادى بعد تأكيد الكود
  DB.hardDel = async function (t, id) {
    if (!id) return false;
    if (!cloud) { D.t[t] = (D.t[t] || []).filter(r => r.id !== id); persist(); return true; }
    if (DB.offline() || !(await sbReady())) { await offCommit([{ t: t, id: id, op: 'harddel' }], () => { const c = cGet(); (c[t] || []).forEach(r => { if (r.id === id) r.deleted_at = now(); }); cSet(c); }); offFire(); return true; }
    chk(await SBN().from(t).delete().eq('id', id).eq('workspace_id', DB.ws));
    return true;
  };
  DB.restore = async function (t, id) { return DB.setDeleted(t, id, false); };
  DB.removeWhere = async function (t, col, val) {
    if (!cloud) { D.t[t].forEach(r => { if (r[col] === val && !r.deleted_at) r.deleted_at = now(); }); persist(); return; }
    if (DB.offline() || !(await sbReady())) { await offCommit([{ t: t, id: 'where:' + col + ':' + val, op: 'delwhere', col: col, val: val }], () => { const c = cGet(); (c[t] || []).forEach(r => { if (r[col] === val && !r.deleted_at) r.deleted_at = val; }); cSet(c); }); offFire(); return; }
    chk(await SBN().from(t).update({ deleted_at: now() }).eq(col, val).eq('workspace_id', DB.ws).is('deleted_at', null));
  };
  DB.restoreWhere = async function (t, col, val) {
    if (!cloud) { D.t[t].forEach(r => { if (r[col] === val) r.deleted_at = null; }); persist(); return; }
    if (!(await sbReady())) return;   // v535: مفيش كلاينت = مفيش نداء على sb.from
    chk(await SBN().from(t).update({ deleted_at: null }).eq(col, val).eq('workspace_id', DB.ws));
  };

  // ---------- settings ----------
  // v437: بنسأل عن وقت آخر تعديل بس (طلب صغير). لو ما اتغيرش، بنستخدم النسخة اللي على الموبايل
  // من غير ما نسحب الـJSON كله — الـsettings فيه الإعدادات وvemb (embeddings) وبيبقى كبير.
  const SET_TS = 'sg_set_ts';
  DB.getSettings = async function () {
    if (!cloud) return D.settings || {};
    syncOff();
    if (DB.offline()) return cGet()._settings || {};
    return once('SET', async () => {
      const cached = cGet()._settings;
      const work = (async () => {
      let known = '';
      try { known = localStorage.getItem(SET_TS) || ''; } catch (x) { }
      try {
        const u = chk(await SBN().from('settings').select('updated_at').eq('workspace_id', DB.ws).maybeSingle());
        const ts = (u && u.updated_at) ? String(u.updated_at) : '';
        if (cached && ts && ts === known) return cached;
        const d = chk(await SBN().from('settings').select('data').eq('workspace_id', DB.ws).maybeSingle());
        const v = (d && d.data) || {};
        const c = cGet(); c._settings = v; cSet(c);
        try { if (ts) localStorage.setItem(SET_TS, ts); } catch (x) { }
        return v;
      } catch (e) {
        if (cached) return cached;
        throw e;
      }
      })();
      // v501: عندنا نسخة محلية؟ ما نستناش السيرفر أكتر من ٢.٥ ثانية — الشاشة تفتح فورًا والتحديث يكمل في الخلفية
      if (!cached) return work;
      return Promise.race([work, new Promise(r => setTimeout(() => r(cached), 2500))]).catch(() => cached);
    });
  };
  DB.saveSettings = async function (obj) {
    if (!cloud) { D.settings = obj; persist(); return; }
    syncOff();
    if (DB.offline() || !(await sbReady())) { await offCommit([{ t: 'settings', id: 'settings', op: 'settings', data: obj }], () => { const c = cGet(); c._settings = obj; cSet(c); }); offFire(); return; }
    try {
      chk(await SBN().from('settings').upsert({ workspace_id: DB.ws, data: obj, updated_at: now() }));
    } catch (e) {
      // v501: النت قطع في نص الحفظ — الإعدادات تتحفظ محليًا وتترفع لما يرجع بدل ما الحفظ يفشل
      if (!isNetErr(e)) throw e;
      await offCommit([{ t: 'settings', id: 'settings', op: 'settings', data: obj }], () => { const c = cGet(); c._settings = obj; cSet(c); });
      try { DB.setOffline(true); } catch (x) { }
      offFire();
    }
  };

  // ---------- v437: صفوف تخزين صغيرة خارج settings (app_kv) ----------
  // الجدول: create table app_kv (workspace_id uuid, k text, data jsonb, updated_at timestamptz default now(), primary key (workspace_id,k));
  // لو الجدول مش موجود: بنرجع لـsettings من غير أي خطأ (نفس السلوك القديم بالظبط).
  const KVOFF = 'sg_kvoff';
  const kvOff = () => { try { return localStorage.getItem(KVOFF) === '1'; } catch (x) { return false; } };
  const kvOffSet = v => { try { v ? localStorage.setItem(KVOFF, '1') : localStorage.removeItem(KVOFF); } catch (x) { } };
  const kvLocal = k => { const c = cGet(); return (c._kv || {})[k] || null; };
  const kvLocalSet = (k, v) => { const c = cGet(); c._kv = c._kv || {}; if (v == null) delete c._kv[k]; else c._kv[k] = v; cSet(c); };
  DB.getKV = async function (k) {
    if (!cloud) return (D.settings || {})[k] || null;
    const loc = kvLocal(k);
    if (DB.offline() || kvOff()) return loc || ((cGet()._settings || {})[k] || null);
    try {
      const r = await SBN().from('app_kv').select('data').eq('workspace_id', DB.ws).eq('k', k).maybeSingle();
      if (r && r.error) throw r.error;
      const v = (r && r.data && r.data.data) || null;
      if (v) kvLocalSet(k, v);
      return v || loc || ((cGet()._settings || {})[k] || null);
    } catch (e) {
      kvOffSet(true);   // الجدول مش موجود: منحاولش تاني في الجلسة دي
      return loc || ((cGet()._settings || {})[k] || null);
    }
  };
  DB.setKV = async function (k, v) {
    if (!cloud) { D.settings[k] = v; persist(); return true; }
    kvLocalSet(k, v);
    if (DB.offline() || !(await sbReady())) { await offCommit([{ t: 'app_kv', id: k, op: 'kv', data: v }], null); offFire(); return true; }
    if (kvOff()) return false;
    try {
      const r = await SBN().from('app_kv').upsert({ workspace_id: DB.ws, k: k, data: v, updated_at: now() });
      if (r && r.error) throw r.error;
      return true;
    } catch (e) { kvOffSet(true); return false; }
  };
  // ترحيل مرة واحدة: vemb من settings لـapp_kv — بشرط إن الكتابة اتأكدت، وبعدها بس بنمسحها من settings
  DB.migrateKV = async function () {
    if (!cloud || DB.offline() || kvOff()) return false;
    try {
      const st = Object.assign({}, S0settings());
      let moved = 0;
      for (const k of ['vemb', 'vemb_ext']) {
        if (!st[k]) continue;
        const ok = await DB.setKV(k, st[k]);
        if (!ok) return false;
        const back = await DB.getKV(k);
        if (!back || back._m !== st[k]._m) return false;
        delete st[k]; moved++;
      }
      if (moved) { await DB.saveSettings(st); try { window.dispatchEvent(new Event('settings')); } catch (x) { } }
      return moved > 0;
    } catch (e) { return false; }
  };
  function S0settings() { try { return (window.APP && window.APP.S && window.APP.S.settings) || cGet()._settings || {}; } catch (x) { return {}; } }

  // ---------- snapshot / backup / restore ----------
  DB.snapshot = async function () {
    const snap = {};
    for (const t of TABLES) snap[t] = cloud ? await cloudAll(t, true) : D.t[t].map(r => Object.assign({}, r));
    snap.settings = await DB.getSettings();
    return snap;
  };
  // v632: نسخة من اللي على الموبايل بالظبط — من غير أي طلب للسيرفر.
  // «تصدير كامل (ZIP)» كان بينادي snapshot اللي بيسحب كل الجداول من السيرفر، فما كانش يشتغل أوفلاين.
  DB.localSnapshot = function () {
    const snap = {};
    for (const t of TABLES) snap[t] = cloud ? (cGet()[t] || []).map(r => Object.assign({}, r)) : (D.t[t] || []).map(r => Object.assign({}, r));
    snap.settings = cloud ? (cGet()._settings || {}) : (D.settings || {});
    return snap;
  };
  DB.makeBackup = async function (kind) {
    if (!cloud) {
      const snap = await DB.snapshot();
      const id = uid();
      D.backups.push({ id, created_at: now(), kind: kind || 'manual', row_counts: { items: snap.items.length, documents: snap.documents.length, lines: snap.document_lines.length }, data: snap });
      const auto = D.backups.filter(b => b.kind === 'auto');
      if (auto.length > 14) { const drop = new Set(auto.slice(0, auto.length - 14).map(b => b.id)); D.backups = D.backups.filter(b => !drop.has(b.id)); }
      persist(); return id;
    }
    await DB.readyOrThrow();
    return chk(await SBN().rpc('make_backup', { p_ws: DB.ws, p_kind: kind || 'manual' }));
  };
  DB.listBackups = async function () {
    if (!cloud) return D.backups.map(b => ({ id: b.id, created_at: b.created_at, kind: b.kind, row_counts: b.row_counts })).reverse();
    await DB.readyOrThrow();   // v643: زي getBackup — ما نقراش قبل ما العميل والمساحة يبقوا جاهزين
    return chk(await SBN().from('backups').select('id,created_at,kind,row_counts').eq('workspace_id', DB.ws).order('created_at', { ascending: false }).limit(60));
  };
  DB.getBackup = async function (id) {
    if (!cloud) return (D.backups.find(b => b.id === id) || {}).data;
    await DB.readyOrThrow();
    return chk(await SBN().from('backups').select('data').eq('id', id).single()).data;
  };
  // Restore = put every row back as it was in the snapshot; rows created after it go to the trash (never hard-deleted).
  DB.applySnapshot = async function (snap) {
    await DB.makeBackup('before_restore');
    for (const t of TABLES) {
      const snapRows = (snap[t] || []).map(r => Object.assign({}, r));
      const ids = new Set(snapRows.map(r => r.id));
      const cur = cloud ? await cloudAll(t, true) : D.t[t].slice();
      const extra = cur.filter(r => !ids.has(r.id) && !r.deleted_at).map(r => Object.assign({}, r, { deleted_at: now() }));
      if (!cloud) { D.t[t] = snapRows.concat(extra.map(r => r)); const keep = new Map(D.t[t].map(r => [r.id, r])); D.t[t] = Array.from(keep.values()); continue; }
      // parents before children
      await DB.saveMany(t, snapRows.map(r => Object.assign({}, r, { workspace_id: DB.ws })));
      await DB.saveMany(t, extra);
    }
    if (snap.settings) await DB.saveSettings(snap.settings);
    if (!cloud) persist();
  };
  // v632: الرئيسية بتاخد أحدث نسخة من النظامين (جدول backups + نسخة الموبايل على الستوريدج).
  // قبل كده كانت بتقرا الجدول بس، فلو الطلب اتأخر أو فشل البانر يفضل شايف حالة قديمة.
  DB.lastBackupAt = async function () {
    let a = null, b = null;
    try { const l = await DB.listBackups(); a = (l && l.length) ? l[0].created_at : null; } catch (e) { a = null; }
    try { const i = DB.backupLast(); b = (i && (i.at || i.created_at)) || null; } catch (e) { b = null; }
    if (!a && !b) { try { const c = localStorage.getItem('sg_lb'); if (c) return c; } catch (e) { } }
    if (!a) return b || null;
    if (!b) return a;
    try { return (new Date(b).getTime() > new Date(a).getTime()) ? b : a; } catch (e) { return a; }
  };


  // الرفع بيتم باسم المستخدم المسجّل (توكن الجلسة) — مش بمفتاح البرنامج العام.
  // من غير جلسة مفيش رفع خالص: بنرفض ونقول للمستخدم يسجّل دخول تاني.
  const NO_SESSION = 'مش قادر أرفع الصورة — مفيش اتصال بحساب المخزن';
  // توكن الجلسة الحقيقي (access_token) — بيتجدد لوحده عن طريق supabase
  DB.sessionToken = async function () {
    try {
      if (!sb || !sb.auth) return '';
      const ss = (await SBN().auth.getSession()).data.session;
      return (ss && ss.access_token) ? String(ss.access_token) : '';
    } catch (e) { return ''; }
  };
  // الـrefresh token — الجسر الـnative بيجدّد بيه التوكن لوحده وهو في الخلفية
  DB.refreshToken = async function () {
    try {
      if (!sb || !sb.auth) return '';
      const ss = (await SBN().auth.getSession()).data.session;
      return (ss && ss.refresh_token) ? String(ss.refresh_token) : '';
    } catch (e) { return ''; }
  };
  // الرفع في الخلفية: الإشعار بيجي من السيستم بس — مفيش أي كارت أو شريط جوه التطبيق.
  // لو فيه صور مستنية من مرة فاتت، بنخلّي الجزء الـnative يكمّلها أول ما التطبيق يفتح.
  // v442: الجلسة الحقيقية المسجّلة بتتبعت للجسر الـnative، فالطابور بيرفع بالتوكن الشغال
  // (كان بيفضل بتوكن قديم محفوظ مع الصورة، فالصورة تفضل في الطابور والإشعار يرجع كل فتحة)
  DB.pushSession = async function () {
    try {
      if (!window.MakhzanUp || typeof window.MakhzanUp.setSession !== 'function') return false;
      const a = await DB.sessionToken(), r = await DB.refreshToken();
      if (!a) return false;
      window.MakhzanUp.setSession(a, r);
      return true;
    } catch (e) { return false; }
  };
  function upKick() {
    try {
      if (!window.MakhzanUp || typeof window.MakhzanUp.kick !== 'function') return;
      Promise.resolve(DB.pushSession()).then(() => { try { window.MakhzanUp.kick(); } catch (e) { } }, () => { try { window.MakhzanUp.kick(); } catch (e) { } });
    } catch (e) { }
  }
  // مراقبة الطابور: بنحدّث الجلسة باستمرار، ولو صورة اتشالت (رفض دائم) بنقول السبب مرة واحدة
  let UP_FAILED_SEEN = -1;
  const upWatch = async () => {
    try { await qAck(); } catch (e) { }
    try { qReclaim(); } catch (e) { }
    try {
      if (!window.MakhzanUp || typeof window.MakhzanUp.status !== 'function') return;
      try { await DB.pushSession(); } catch (e) { }
      const st = JSON.parse(window.MakhzanUp.status() || '{}') || {};
      const f = +st.failed || 0;
      if (UP_FAILED_SEEN < 0) { UP_FAILED_SEEN = f; return; }
      if (f > UP_FAILED_SEEN) {
        UP_FAILED_SEEN = f;
        const why = String(st.why || st.err || '').slice(0, 90);
        try { if (window.APP && window.APP.toast) window.APP.toast('صورة ما اترفعتش واتشالت من الطابور' + (why ? ': ' + why : ''), 8000); } catch (e) { }
      }
    } catch (e) { }
  };
  // حد أقصى 10 ميجا، ولازم يكون صورة فعلاً — رسالة عربية واضحة بدل ما يترفع أي حاجة
  const MAX_UP = 10 * 1024 * 1024;
  const chkImg = blob => {
    if (!blob || !blob.size) throw new Error('مفيش صورة تترفع');
    const t = String(blob.type || '').toLowerCase();
    if (!t) throw new Error('الملف ده مش صورة — اختار صورة من الكاميرا أو المعرض');
    if (t.indexOf('image/') !== 0) throw new Error('الملف ده مش صورة — اختار صورة (JPG أو PNG أو WebP)');
    if (blob.size > MAX_UP) throw new Error('الصورة أكبر من 10 ميجا — صغّرها وجرّب تاني');
  };
  const upRaw = async (path, blob) => {
    const C = window.ERP_CONFIG || {};
    const clean = String(path).replace(/^\/+/, '');
    chkImg(blob);
    // كل رفع لازم يكون بتوكن جلسة المستخدم — المفتاح العام لوحده مبقاش مسموح بيه على الباسكت
    const tok = await DB.sessionToken();
    if (!tok) { try { DB.setNoSession(true); } catch (e) { } throw new Error(NO_SESSION); }
    // جوه الـAPK: الرفع بيتسلم للجزء الـnative فيكمّل في الخلفية — بشرط إن الجسر نسخة 2
    // (النسخة 2 هي اللي بتاخد توكن الجلسة؛ النسخ القديمة كانت بتبعت المفتاح العام، فبنتجاهلها
    //  وبنرفع من الصفحة زي v406).
    try {
      if (window.MakhzanUp && typeof window.MakhzanUp.ver === 'function' && window.MakhzanUp.ver() >= 2
        && typeof window.MakhzanUp.queue === 'function' && blob && blob.size) {
        try { await DB.pushSession(); } catch (e) { }
        const b64 = await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result || '').split(',')[1] || ''); f.onerror = rej; f.readAsDataURL(blob); });
        if (b64) {
          window.MakhzanUp.queue(clean, b64, C.SUPABASE_URL, C.SUPABASE_ANON_KEY, tok, await DB.refreshToken());
          return path;
        }
      }
    } catch (e) { }
    const u = C.SUPABASE_URL + '/storage/v1/object/equip-img/' + clean;
    // v629: مهلة على رفع الصورة (دقيقتين) — الرفع المعلّق ما يعلّقش الطابور كله
    const ac = new AbortController(), tm = setTimeout(() => { try { ac.abort(); } catch (e) { } }, 120000);
    let r;
    try {
      r = await fetch(u, {
        method: 'POST',
        headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + tok, 'Content-Type': /\.webp$/i.test(clean) ? 'image/webp' : 'image/jpeg', 'x-upsert': 'true' },
        body: blob,
        signal: ac.signal
      });
    } finally { clearTimeout(tm); }
    if (!r.ok) throw new Error('upload ' + r.status);
    // نتأكد إن الملف وصل فعلاً: لو مش موجود على السيرفر، بنعتبر الرفع فشل ويفضل في الطابور
    try {
      const v = await fetch(C.SUPABASE_URL + '/storage/v1/object/public/equip-img/' + String(path).replace(/^\/+/, '') + '?v=' + Date.now(), { cache: 'no-store' });
      if (!v.ok) throw new Error('upload verify ' + v.status);
    } catch (e) { throw new Error('upload verify ' + ((e && e.message) || e)); }
    return path;
  };

  // نفس مسار الرفع متاح لباقي الملفات (صور المخزن الخارجي)
  DB.upRaw = upRaw;

  // ---------- سجل الأخطاء (جدول app_errors) ----------
  // كل خطأ بيتحفظ على الموبايل فورًا في طابور صغير، وبيتبعت للسيرفر في أول فرصة.
  // أي فشل هنا مش بيوقف التطبيق ولا بيطلع رسالة للمستخدم — السجل للصيانة بس.
  const ERRT = 'app_errors', ERRK = 'sg_errbox', ERRMISS = 'app_errors:';
  let ERR_BUSY = false, ERR_LAST_TRY = 0, ERR_TABLE_MISSING = false;
  const errBox = {
    get() { try { const a = JSON.parse(localStorage.getItem(ERRK) || '[]'); return Array.isArray(a) ? a : []; } catch (x) { return []; } },
    set(a) { try { localStorage.setItem(ERRK, JSON.stringify(a.slice(-60))); } catch (x) { } }
  };
  DB.logError = function (row) {
    try {
      const r = {
        id: uid(),
        kind: String((row && row.kind) || 'error').slice(0, 40),
        where_at: String((row && row.where) || '').slice(0, 200),
        message: String((row && row.t) || '').slice(0, 500),
        detail: String((row && row.detail) || '').slice(0, 2000),
        app_ver: String(window.APP_VER || ''),
        device: String((navigator && navigator.userAgent) || '').slice(0, 200),
        created_at: (row && row.at) || now()
      };
      const a = errBox.get(); a.push(r); errBox.set(a);
      DB.flushErrors();
      return r.id;
    } catch (x) { return ''; }
  };
  // بيبعت اللي في الطابور. بيتنده بعد كل خطأ، وبعد ما التطبيق يفتح، وبعد الرجوع أونلاين.
  DB.flushErrors = async function () {
    if (!cloud || ERR_BUSY || ERR_TABLE_MISSING) return 0;
    const a = errBox.get();
    if (!a.length) return 0;
    if (!DB.ws) return 0;
    if (Date.now() - ERR_LAST_TRY < 60000) return 0;
    ERR_BUSY = true; ERR_LAST_TRY = Date.now();
    let sent = 0;
    try {
      const rows = a.map(r => Object.assign({}, r, { workspace_id: DB.ws }));
      const res = await SBN().from(ERRT).insert(rows);
      if (!res || !res.error) {
        errBox.set([]); sent = rows.length;
      } else {
        const m = String(res.error.message || '');
        // الجدول لسه ما اتعملش: منحاولش تاني كل شوية وبنكمل شغل عادي
        if (/relation .*app_errors.* does not exist|schema cache/i.test(m)) ERR_TABLE_MISSING = true;
        else if (/column .* does not exist/i.test(m)) ERR_TABLE_MISSING = true;
      }
    } catch (x) { }
    ERR_BUSY = false;
    return sent;
  };

  // ---------- photos ----------
  DB.newPhotoName = function () { return 'ph/' + DB.ws + '/' + uid() + '.webp'; };
  // رفع في الخلفية: الحفظ ما بيستناش الرفع. لو النت قطع، الصورة بتتحط في الطابور وتترفع لوحدها
  // بترجّع { name, ok, queued, err } بدل اسم بس:
  //   ok     = الملف بقى على السيرفر فعلاً
  //   queued = محفوظ على الموبايل ومستني في طابور الرفع (المسار ينفع يتسجل في الصف)
  //   الاتنين false = مفيش أي نسخة اتحفظت، فالمسار ما يتسجلش في الصف
  // v629: الصورة نفسها بتتحفظ في IndexedDB، والطابور بياخد مفتاحها بس — مش base64 جوه localStorage.
  // ولو IndexedDB رفضت، بنرجع نحط الصورة جوه العنصر نفسه عشان ما تضيعش.
  const qPhoto = (name, dataUrl) => {
    // v655: الصورة كمان بتمر على نفس الكتابة الواحدة
    const st = commitNow([{ t: 'photos', id: name, op: 'photo', name: name }], null);
    const keep = () => { try { commitNow([{ t: 'photos', id: name, op: 'photo', name: name, data: dataUrl }], null); } catch (e) { } };
    try { Promise.resolve(phPut(name, dataUrl)).then(r => { if (r === false) keep(); }, keep); } catch (e) { keep(); }
    return st !== 'fail';
  };
  DB.uploadPhotoBg = function (blob, name, dataUrl) {
    name = name || DB.newPhotoName();
    const res = { name: name, ok: false, queued: false, err: '' };
    // أوفلاين: uploadPhoto نفسه بيحفظ نسخة محلية ويحوّلها للطابور
    if (DB.offline()) {
      return DB.uploadPhoto(blob, name).then(() => { res.queued = true; DB.queuedCount++; return res; })
        .catch(e => { res.err = String((e && e.message) || e); return res; });
    }
    return DB.uploadPhoto(blob, name).then(() => { res.ok = true; return res; }).catch(e => {
      res.err = String((e && e.message) || e);
      try { if (e && e.message === NO_SESSION && window.APP && window.APP.toast) window.APP.toast(NO_SESSION, 7000); } catch (x) { }
      try { if (dataUrl) { qPhoto(name, dataUrl); res.queued = true; DB.queuedCount++; } } catch (e2) { }
      try { offFire(); } catch (e2) { }
      return res;
    });
  };
  DB.uploadPhoto = async function (blob, name0) {
    chkImg(blob);
    const name = name0 || 'ph/' + DB.ws + '/' + uid() + '.jpg';
    if (!cloud) { const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); D.photos[name] = url; persist(); return name; }
    if (DB.offline() || !(await sbReady())) {
      const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
      qPhoto(name, url); offFire();
      return name;
    }
    await upRaw(name, blob);
    try { KV.put('pb2:' + name, blob); } catch (x) { }
    return name;
  };
  // تفريغ أي صف في قاعدة البيانات لسه بيشاور على نفس مسار الصورة (أمان زيادة بعد الحذف)
  DB.clearPhotoRefs = async function (path) {
    const cols = [['equipment', 'image_path'], ['items', 'photo_path'], ['documents', 'photo_path']];
    let n = 0;
    for (let i = 0; i < cols.length; i++) {
      const t = cols[i][0], c = cols[i][1];
      let rows = [];
      try { rows = (DB.cache ? DB.cache(t) : []) || []; } catch (e) { rows = []; }
      for (const r of rows) {
        if (!r || r.deleted_at) continue;
        const v = r[c];
        if (v == null) continue;
        let arr = null;
        if (Array.isArray(v)) arr = v.slice();
        else if (typeof v === 'string' && v.charAt(0) === '[') { try { const p2 = JSON.parse(v); if (Array.isArray(p2)) arr = p2; } catch (e) { } }
        let hit = false;
        if (arr) { if (arr.indexOf(path) >= 0) { arr = arr.filter(x => x !== path); hit = true; } }
        else if (String(v) === path) hit = true;
        if (!hit) continue;
        const row = Object.assign({}, r);
        row[c] = arr ? (arr.length ? (arr.length === 1 ? arr[0] : JSON.stringify(arr)) : null) : null;
        try { await DB.save(t, row); n++; } catch (e) { }
      }
    }
    return n;
  };
  // Delete a stored photo/file with the signed-in session (not the public key).
  // v584: حذف واحد بالمسار الصح بالظبط (اتأكدنا إنه مطابق للملف على السيرفر)،
  // ولو السيرفر رفض بنقول السبب اللي رجع منه بالنص بدل رسالة عامة.
  DB.delFile = async function (bucket, path) {
    try {
      if (!path || !cloud) return false;
      const C = window.ERP_CONFIG || {};
      const name = String(path).replace(/^\/+/, '');
      const tok = await DB.sessionToken();
      if (!tok) { try { if (window.APP && window.APP.toast) window.APP.toast(NO_SESSION, 7000); } catch (e) { } return false; }
      const base = C.SUPABASE_URL + '/storage/v1/object/';
      const H = { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + tok };
      const enc = x => x.split('/').map(encodeURIComponent).join('/');
      let why = '';
      for (const b of [bucket, bucket === 'equip-img' ? 'photos' : 'equip-img']) {
        let r = null;
        try { r = await fetch(base + b + '/' + enc(name), { method: 'DELETE', headers: H, cache: 'no-store' }); } catch (e) { r = null; }
        if (!r) { why = 'مفيش اتصال'; continue; }
        if (!r.ok) {
          let t = '';
          try { t = await r.text(); } catch (e) { }
          let msg = t;
          try { const j = JSON.parse(t); msg = j.message || j.error || t; } catch (e) { }
          const low = String(msg || '').toLowerCase();
          // v592: «Object not found» معناها الملف مش موجود أصلًا = الحذف حصل.
          // كانت بتطلع رسالة «الحذف اترفض» والملف ممسوح فعلًا.
          if (r.status === 404 || /not found|does not exist/.test(low)) {
            why = '';
            break;
          }
          why = r.status + ' — ' + String(msg || '').slice(0, 160);
          if (r.status === 400 && /bucket/i.test(low)) continue;
          break;
        }
        // اتقبل: نتأكد إن الملف راح فعلاً
        let still = false;
        try {
          const v = await fetch(base + 'authenticated/' + b + '/' + enc(name) + '?t=' + Date.now(), { method: 'HEAD', headers: H, cache: 'no-store' });
          still = !!(v && v.ok);
        } catch (e) { still = false; }
        if (still) { why = 'السيرفر قال تمام والملف لسه موجود'; break; }
        // (المسار العادي: الملف راح)
        try { await KV.put('pb2:' + name, null); } catch (e) { }
        try { localStorage.removeItem('ph:' + name); } catch (e) { }
        try { delete urlCache[name]; } catch (e) { }
        try { delete OBJURL[name]; } catch (e) { }
        try { await DB.clearPhotoRefs(name); } catch (e) { }
        return true;
      }
      if (!why) {
        // الملف مش موجود على السيرفر خلاص — ننضّف الكاش ونعتبرها نجحت
        try { await KV.put('pb2:' + name, null); } catch (e) { }
        try { localStorage.removeItem('ph:' + name); } catch (e) { }
        try { delete urlCache[name]; } catch (e) { }
        try { delete OBJURL[name]; } catch (e) { }
        try { await DB.clearPhotoRefs(name); } catch (e) { }
        return true;
      }
      try { console.warn('delFile', name, why); } catch (e) { }
      try { if (window.APP && window.APP.toast) window.APP.toast('الحذف اترفض: ' + why, 9000); } catch (e) { }
      return false;
    } catch (x) { return false; }
  };

  const urlCache = {};
  DB.photoUrl = async function (path) {
    if (!path) return '';
    // مسار كامل (زي صور المخزن الخارجي) بيتعرض زي ما هو — مش محتاج توقيع
    if (/^https?:\/\//i.test(String(path))) return String(path);
    if (!cloud) return D.photos[path] || '';
    { const v = await phGetOne(path); if (v) return v; }
    if (urlCache[path] && urlCache[path].exp > Date.now()) return urlCache[path].url;
    if (/^ph\//.test(String(path))) {
      const u = ((window.ERP_CONFIG || {}).SUPABASE_URL || '') + '/storage/v1/object/public/equip-img/' + String(path).replace(/^\/+/, '');
      urlCache[path] = { url: u, exp: Date.now() + 86400 * 1000 };
      return u;
    }
    const r = await SBN().storage.from('photos').createSignedUrl(path, 3600);
    if (r.error) {
      // مفيش صلاحية للرابط الموقّع: نجرب المخزن العام قبل ما نسيب الصورة فاضية
      const pub = ((window.ERP_CONFIG || {}).SUPABASE_URL || '') + '/storage/v1/object/public/photos/' + String(path).replace(/^\/+/, '');
      urlCache[path] = { url: pub, exp: Date.now() + 86400 * 1000 };
      return pub;
    }
    urlCache[path] = { url: r.data.signedUrl, exp: Date.now() + 3000 * 1000 };
    return r.data.signedUrl;
  };

  // تحميل صور الصفوف في الخلفية أول ما القايمة تفتح، عشان تبقى جاهزة قبل ما يدوس على أي معدة
  // بالتوازي مش واحدة ورا التانية، وأول اللي على الشاشة — عشان الصورة متتأخرش ثواني
  DB.warmPhotos = async function (rows, key) {
    const k = key || 'image_path';
    const list = (rows || []).map(r => r && r[k]).filter(Boolean).slice(0, 24);
    let i = 0;
    const worker = async () => {
      while (i < list.length) {
        const p = list[i++];
        try { const b = await KV.get('pb2:' + p); if (b) continue; await DB.photoLocal(p); } catch (x) { }
      }
    };
    try { await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]); } catch (x) { }
  };

  // تنزيل كل صور المخزن في الخلفية أول ما يفتح، مرة واحدة، عشان مفيش انتظار بعد كده
  // تنزيل صور المعدات في الخلفية: بيحاول تاني في كل فتحة لو فيه صور لسه مش على الموبايل
  let WARM_AT = 0;
  DB.warmAll = async function (rows, key) {
    const k = key || 'image_path';
    const list = (rows || []).map(r => r && r[k]).filter(Boolean);
    if (!list.length) return;
    if (Date.now() - WARM_AT < 60000) return;
    WARM_AT = Date.now();
    let i = 0;
    const one = async p => {
      try { const b = await KV.get('pb2:' + p); if (b) return; } catch (x) { }
      try {
        const u = await DB.photoUrl(p); if (!u) return;
        const r = await fetch(u);
        if (r && r.ok) { try { KV.put('pb2:' + p, await r.blob()); } catch (x) { } }
      } catch (x) { }
    };
    const worker = async () => { while (i < list.length) { await one(list[i++]); } };
    try { await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]); } catch (x) { }
  };
  // الصورة اللي المستخدم رفعها بتتحفظ على الموبايل أول ما تفتح مرة، فبتشتغل أوفلاين زي صور الكتالوج
  // رابط محلي للصورة الواحدة (بلوب) — بنستخدم نفس الرابط بدل ما نعمل واحد جديد كل مرة
  const OBJURL = Object.create(null);
  const blobUrl = (path, b) => {
    try { if (OBJURL[path]) return OBJURL[path]; } catch (x) { }
    try { const u = URL.createObjectURL(b); OBJURL[path] = u; return u; } catch (x) { return ''; }
  };
  DB.photoLocal = async function (path) {
    if (!path) return '';
    const key = String(path);
    // النسخة الدائمة أولاً. لا نعتمد على علامة phok وحدها، لأن العلامة ممكن تفضل بعد فقد ملف IndexedDB.
    try { const b = await KV.get('pb2:' + key); if (b && typeof b !== 'string') return blobUrl(key, b); } catch (x) { }
    // دعم صور الطابور القديمة المحفوظة كـ data URL في IndexedDB.
    try {
      const legacy = await phGetOne(key);
      if (typeof legacy === 'string' && /^data:image\//i.test(legacy)) return legacy;
      if (legacy && typeof legacy !== 'string') {
        try { await KV.put('pb2:' + key, legacy); } catch (x) { }
        const local = blobUrl(key, legacy);
        if (local) return local;
      }
    } catch (x) { }
    // أوفلاين: لا نحاول تنفيذ طلب شبكة.
    if (DB.offline() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return '';
    try {
      const u = await DB.photoUrl(key);
      if (!u) return '';
      if (/^data:image\//i.test(String(u))) return String(u);
      const r = await fetch(u, { cache: 'no-store' });
      if (!(r && r.ok)) return '';
      const ct = String(r.headers.get('content-type') || '').toLowerCase();
      if (ct && !ct.startsWith('image/')) return '';
      const bl = await r.blob();
      if (!bl || !bl.size || (bl.type && !/^image\//i.test(bl.type))) return '';
      // لا نعتبر الصورة محفوظة إلا بعد اكتمال كتابة الملف محلياً.
      await KV.put('pb2:' + key, bl);
      return blobUrl(key, bl) || '';
    } catch (x) {
      try { window.__phNetFail = true; } catch (y) { }
      return '';
    }
  };

  // قراءة محلية فقط. يدعم النسخ الجديدة والقديمة التي خزنت data URL.
  DB.phLocalOnly = async function (path) {
    if (!path) return '';
    const key = String(path);
    try {
      const b = await KV.get('pb2:' + key);
      if (b && typeof b !== 'string') return blobUrl(key, b);
    } catch (x) { }
    try {
      const legacy = await phGetOne(key);
      if (typeof legacy === 'string' && /^data:image\//i.test(legacy)) return legacy;
      if (legacy && typeof legacy !== 'string') {
        try { await KV.put('pb2:' + key, legacy); } catch (x) { }
        return blobUrl(key, legacy);
      }
    } catch (x) { }
    return '';
  };

  // حفظ نسخة محلية من أي صورة اترفعت، عشان تفتح من غير نت من أول لحظة
  // v631: صورة مصغّرة للكارت — بتتفك برّه الـmain thread وبمقاس صغير، وبتتكاش في الرام وعلى الجهاز.
  // قبل كده كارت القايمة كان بيعرض الصورة الأصلية (مثلاً 1600×1200 = 1.9 مليون بكسل لكل كارت)،
  // والفك بيحصل على الـmain thread وقت التمرير فالفرم بيقف. دلوقتي 320 بكسل عرض = 77 ألف بكسل.
  const TH_W = 320, TH_MEM = new Map();
  DB.phThumb = async function (path, w) {
    const key = String(path || ''); if (!key) return '';
    const W = +w || TH_W;
    const ck = 'th:' + key + ':' + W;
    try { const m = TH_MEM.get(ck); if (m) return m; } catch (e) { }
    try {
      const hit = await KV.get(ck);
      if (hit && typeof hit !== 'string' && hit.size) { const u = blobUrl(ck, hit); if (TH_MEM.size > 300) TH_MEM.clear(); TH_MEM.set(ck, u); return u; }
    } catch (e) { }
    let src = '';
    try { src = await DB.phLocalOnly(key); } catch (e) { src = ''; }
    if (!src) return '';
    let small = null;
    try {
      if (typeof createImageBitmap === 'function' && typeof document !== 'undefined' && document.createElement) {
        const blob = await (await fetch(src)).blob();
        const bmp = await createImageBitmap(blob, { resizeWidth: W, resizeQuality: 'low' });
        const cv = document.createElement('canvas');
        cv.width = bmp.width; cv.height = bmp.height;
        const cx = cv.getContext('2d');
        cx.drawImage(bmp, 0, 0);
        try { bmp.close(); } catch (e) { }
        small = await new Promise(res => { try { cv.toBlob(b => res(b || null), 'image/webp', 0.8); } catch (e) { res(null); } });
      }
    } catch (e) { small = null; }
    if (!small) return src;   // مفيش دعم/فشل: نرجع الأصل زي الأول
    try { await KV.put(ck, small); } catch (e) { }
    const u = blobUrl(ck, small);
    try { if (TH_MEM.size > 300) TH_MEM.clear(); if (u) TH_MEM.set(ck, u); } catch (e) { }
    return u || src;
  };
  DB.pbSave = function (key, blob) { try { return KV.put('pb2:' + key, blob); } catch (x) { } };
  DB.pbDel = function (key) { try { return KV.put('pb2:' + key, null); } catch (x) { } };
  // نسخة من الصورة تتكتب جوه الصفحة نفسها، فتظهر من غير أي طلب للسيرفر
  DB.phGet = function (path) { try { return localStorage.getItem('ph:' + path) || ''; } catch (x) { return ''; } };
  // لما المساحة تتملي: بنمسح الأقدم استخدامًا، مش نص المفاتيح عشوائي
  DB.phTrim = function () {
    try {
      const ks = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('ph:') === 0) ks.push({ k: k, n: parseInt(localStorage.getItem(k + ':t') || '0', 10) || 0 }); }
      ks.sort((a, b) => a.n - b.n);
      ks.slice(0, Math.max(1, Math.ceil(ks.length / 2))).forEach(x => { try { localStorage.removeItem(x.k); } catch (e) { } });
    } catch (x) { }
  };
  DB.phSave = function (path, dataUrl) {
    if (!path || !dataUrl || String(dataUrl).length < 40) return;
    try { localStorage.setItem('ph:' + path, dataUrl); try { localStorage.setItem('ph:' + path + ':t', String(Date.now())); } catch (e) { } }
    catch (x) { try { DB.phTrim(); localStorage.setItem('ph:' + path, dataUrl); } catch (e) { } }
  };
  const toData = blob => new Promise(res => { try { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => res(''); f.readAsDataURL(blob); } catch (x) { res(''); } });
  // نسخة الصورة محفوظة على الموبايل مربوطة بالصنف نفسه، فالقايمة بتعرضها فورًا من غير أي طلب
  // نسخة الصورة المحفوظة باسم المعدة مربوطة بمسار الصورة: لو المسار اتغير تبقى قديمة وتتشال
  DB.phIdGet = function (id, path) {
    try {
      if (!id) return '';
      const data = localStorage.getItem('phid:' + id) || '';
      if (!data) return '';
      const savedPath = localStorage.getItem('phidp:' + id) || '';
      if (path && savedPath !== path) { try { DB.phIdDel(id); } catch (x) { } try { if (DB.phFailDel) DB.phFailDel(id); } catch (x) { } return ''; }
      return data;
    } catch (x) { return ''; }
  };
  // النسخة المحلية مربوطة بمسار الصورة كمان: لو الصورة اتغيرت على السيرفر، النسخة القديمة بتترمي
  DB.phIdSave = function (id, dataUrl, path) {
    try { if (DB.phFailDel) DB.phFailDel(id); } catch (x) { }
    if (!id || !dataUrl) return;
    const put = () => { localStorage.setItem('phid:' + id, dataUrl); if (path) localStorage.setItem('phidp:' + id, path); };
    try { put(); }
    catch (x) { try { DB.phTrim(); put(); } catch (e) { } }
  };
  // علامة صغيرة: صورة الصنف محفوظة على الموبايل (البلوب نفسه في IndexedDB، هنا علامة بس)
  DB.phOkGet = function (id) { try { return id ? (localStorage.getItem('phok:' + id) || '') : ''; } catch (x) { return ''; } };
  DB.phOkSet = function (id) { try { if (id) localStorage.setItem('phok:' + id, '1'); } catch (x) { } };
  DB.phOkDel = function (id) { try { if (id) localStorage.removeItem('phok:' + id); } catch (x) { } };
  // v417: إعادة فحص الصور القديمة مرة واحدة. بعض الإصدارات كانت تحفظ علامة phok
  // رغم فقد ملف IndexedDB، أو تحفظ فشل مؤقت كأنه دائم. نمسح العلامتين لنعيد التحقق.
  try {
    if (localStorage.getItem('phok_verified_v419') !== '1') {
      const old = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        if (k.indexOf('phok:') === 0 || k.indexOf('phf:') === 0) old.push(k);
      }
      old.forEach(k => { try { localStorage.removeItem(k); } catch (x) { } });
      localStorage.setItem('phok_verified_v419', '1');
    }
  } catch (x) { }

  // علامة فشل: صورة معدة مش راضية تنزل — ما نرجعش نعرض زرار التحميل عليها كل شوية
  DB.phFailGet = function (id) { try { return id ? (parseInt(localStorage.getItem('phf:' + id) || '0', 10) || 0) : 0; } catch (x) { return 0; } };
  DB.phFailSet = function (id) { try { if (id) localStorage.setItem('phf:' + id, String(Date.now())); } catch (x) { } };
  DB.phFailDel = function (id) { try { if (id) localStorage.removeItem('phf:' + id); } catch (x) { } };
  DB.phIdDel = function (id) { try { if (id) { localStorage.removeItem('phid:' + id); localStorage.removeItem('phidp:' + id); } } catch (x) { } };
  DB.phIdPath = function (id) { try { return id ? (localStorage.getItem('phidp:' + id) || '') : ''; } catch (x) { return ''; } };
  // نسخة الصورة الكاملة المحفوظة بالمسار — بتتمسح لما الصورة تتشال
  DB.phDel = function (path) {
    if (!path) return;
    try { localStorage.removeItem('ph:' + path); localStorage.removeItem('ph:' + path + ':t'); } catch (x) { }
    // امسح النسخة الدائمة أيضاً، حتى لا تعود الصورة القديمة من IndexedDB بعد الاستبدال.
    try { KV.put('ph:' + path, null); KV.put('pb2:' + path, null); } catch (x) { }
    try { if (OBJURL[path]) { URL.revokeObjectURL(OBJURL[path]); delete OBJURL[path]; } } catch (x) { }
    try { delete urlCache[path]; } catch (x) { }
  };
  DB.inlineOwn = async function (row) {
    try {
      if (!row || !row.image_path) return '';
      const k = row.id || row.image_path;
      const had = DB.phIdGet(k, row.image_path); if (had) return had;
      const u = await DB.photoUrl(row.image_path); if (!u) return '';
      let bl = null;
      try { bl = await DB.urlBlob(u); } catch (x) { bl = null; }
      if (!bl || !bl.size) return '';
      // الصورة بتتحفظ في IndexedDB بس: النسخة التانية في localStorage كانت بتملي مساحة الموبايل
      try { await KV.put('pb2:' + row.image_path, bl); } catch (x) { }
      try { DB.phOkSet(k); } catch (x) { }
      return u;
    } catch (x) { return ''; }
  };
  // ---------- v630: نسخة احتياطية للطابور والمسودات ----------
  // الطابور والمسودات بيترفعوا كملف JSON في نفس الـStorage (equip-img/backup/...) كل ما الطابور يتغير وهو أونلاين،
  // وفيه كمان نسخة ينزلها على الموبايل بنفسه. الاستعادة يدوية دايمًا — مفيش أي استعادة تلقائية.
  const BKK = 'sg_bklast', DEVV = 'sg_dev', DKEYB = 'sg_drafts';
  // مسار ثابت للمساحة (مش مربوط بالجهاز): لو بيانات الموبايل اتمسحت، رقم الجهاز بيتغيّر
  // والنسخة القديمة كانت هتبقى مش موجودة. كده أي جهاز يلاقي آخر نسخة.
  const bkPath = () => 'backup/' + (DB.ws || 'ws') + '/latest.json';
  DB.devId = function () {
    try { let v = localStorage.getItem(DEVV); if (!v) { v = uid(); localStorage.setItem(DEVV, v); } return v; } catch (e) { return 'dev'; }
  };
  const bkBody = function () {
    let drafts = null;
    try { drafts = JSON.parse(localStorage.getItem(DKEYB) || 'null'); } catch (e) { drafts = null; }
    let q = qGet() || [], omit = false;
    try {
      if (JSON.stringify(q).length > 6000000) {
        // طابور قديم فيه صور مخزّنة جوه العنصر وحجمه كبير: بنشيل الصور ونقول كده في الملف
        q = q.map(o => { if (!o || !o.data) return o; const c = Object.assign({}, o); delete c.data; return c; });
        omit = true;
      }
    } catch (e) { }
    return { v: 1, at: now(), dev: DB.devId(), ws: DB.ws, ops: q.length, photos_omitted: omit, queue: q, drafts: drafts };
  };
  const putObj = async (path, text) => {
    const C = window.ERP_CONFIG || {};
    const tok = await DB.sessionToken();
    if (!tok) { try { DB.setNoSession(true); } catch (e) { } throw new Error(NO_SESSION); }
    const ac = new AbortController(), tm = setTimeout(() => { try { ac.abort(); } catch (e) { } }, 60000);
    let r;
    try {
      r = await fetch(C.SUPABASE_URL + '/storage/v1/object/equip-img/' + String(path).replace(/^\/+/, ''), {
        method: 'POST',
        headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', 'x-upsert': 'true' },
        body: text,
        signal: ac.signal
      });
    } finally { clearTimeout(tm); }
    if (!r || !r.ok) throw new Error('backup ' + ((r && r.status) || 'net'));
    return true;
  };
  const getObj = async path => {
    const C = window.ERP_CONFIG || {};
    const tok = await DB.sessionToken();
    if (!tok) { try { DB.setNoSession(true); } catch (e) { } throw new Error(NO_SESSION); }
    const ac = new AbortController(), tm = setTimeout(() => { try { ac.abort(); } catch (e) { } }, 20000);
    let r;
    try {
      r = await fetch(C.SUPABASE_URL + '/storage/v1/object/equip-img/' + String(path).replace(/^\/+/, ''), {
        headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + tok },
        cache: 'no-store',
        signal: ac.signal
      });
    } finally { clearTimeout(tm); }
    if (!r || !r.ok) throw new Error('backup ' + ((r && r.status) || 'net'));
    return JSON.parse(await r.text());
  };
  let BK_T = 0, BK_SIG = '', BK_BUSY = false, BK_AT = 0;
  DB.bkErr = '';
  DB.backupPush = async function (force) {
    if (!cloud || DB.offline() || !DB.ws) return false;
    if (BK_BUSY) return false;
    if (!force && BK_AT && Date.now() - BK_AT < 15000) return false;
    let body; try { body = bkBody(); } catch (e) { return false; }
    const sig = String(body.ops) + '|' + (body.queue || []).map(o => (o.t + ':' + o.id + ':' + o.op)).join(',') + '|' + JSON.stringify(body.drafts || {}).length;
    if (!force && sig === BK_SIG) return false;
    BK_BUSY = true;
    try {
      await putObj(bkPath(), JSON.stringify(body));
      BK_SIG = sig; BK_AT = Date.now(); DB.bkErr = '';
      try { localStorage.setItem(BKK, JSON.stringify({ at: body.at, ops: body.ops, drafts: body.drafts ? Object.keys(body.drafts).length : 0, dev: body.dev, omitted: !!body.photos_omitted })); } catch (e) { }
      return true;
    } catch (e) { DB.bkErr = String((e && e.message) || e || ''); return false; }
    finally { BK_BUSY = false; }
  };
  const bkSoon = () => {
    try {
      clearTimeout(BK_T);
      const w = Math.max(8000, 15000 - (Date.now() - BK_AT));
      BK_T = setTimeout(() => { try { DB.backupPush(); } catch (e) { } }, w);
    } catch (e) { }
  };
  DB.backupLast = function () { try { return JSON.parse(localStorage.getItem(BKK) || 'null'); } catch (e) { return null; } };
  // v642: وقت النسخة بيتسجل على الجهاز لحظة ما «نسخة دلوقتي» تنجح — عشان البانر ما يعتمدش على استعلام
  // تاني ممكن يفشل أو يرجع فاضي (جدول backups أو رفع ملف النسخة). اللي اتعمل فعلًا هو اللي بيتعرض.
  DB.backupMark = function (at, ops, drafts) {
    const t = at || now();
    try { localStorage.setItem(BKK, JSON.stringify({ at: t, ops: +ops || 0, drafts: +drafts || 0, local: true })); } catch (e) { }
    try { localStorage.setItem('sg_lb', t); } catch (e) { }
    return t;
  };
  DB.backupInfo = async function () {
    try {
      const o = await getObj(bkPath());
      if (!o || !o.at) return null;
      const info = { at: o.at, ops: (+o.ops || (o.queue || []).length), drafts: o.drafts ? Object.keys(o.drafts).length : 0, dev: o.dev || '', omitted: !!o.photos_omitted };
      try { localStorage.setItem(BKK, JSON.stringify(info)); } catch (e) { }
      return info;
    } catch (e) { DB.bkErr = String((e && e.message) || e || ''); return null; }
  };
  // v638: نفس الدمج بيتنفذ من نسخة السيرفر ومن ملف على الموبايل
  DB.backupMerge = function (o) {
    if (!o || !Array.isArray(o.queue)) throw new Error('مفيش نسخة في الملف');
    const key = x => x.t + '|' + x.id + '|' + x.op;
    const cur = qGet() || [], have = new Set(cur.map(key));
    let added = 0;
    o.queue.forEach(x => { if (!x || !x.t || !x.id || !x.op) return; if (have.has(key(x))) return; cur.push(x); have.add(key(x)); added++; });
    if (added) qSet(cur);
    let dAdd = 0;
    try {
      const curD = JSON.parse(localStorage.getItem(DKEYB) || '{}') || {};
      const inD = o.drafts || {};
      Object.keys(inD).forEach(k => { const a = inD[k], b = curD[k]; if (a && (!b || (a.ts || 0) > (b.ts || 0))) { curD[k] = a; dAdd++; } });
      if (dAdd) { try { localStorage.setItem(DKEYB, JSON.stringify(curD)); } catch (e) { } try { DB.kvPut(DKEYB, JSON.stringify(curD)); } catch (e) { } }
    } catch (e) { }
    return { ops: added, drafts: dAdd, at: o.at, omitted: !!o.photos_omitted };
  };
  DB.backupRestore = async function () {
    const o = await getObj(bkPath());
    if (!o || !Array.isArray(o.queue)) throw new Error('مفيش نسخة على السيرفر');
    return DB.backupMerge(o);
  };
  DB.backupFile = function () { return JSON.stringify(bkBody(), null, 1); };
  DB.resetDemo = function () { localStorage.removeItem(KEY); location.reload(); };
  DB._demoData = () => D;
  // fast boot: the app opens from the saved copy while sign-in and sync run in the background; any data call waits for that (DB._gate)
  DB.raw = { list: DB.list, getSettings: DB.getSettings };
  const NOGATE = new Set(['init', 'noSession', 'setNoSession', 'login', 'logout', 'nameToEmail', 'kvPut', 'kvGet', 'step', 'raw', 'resetDemo', 'uid', 'now', 'pbSave', 'pbDel', 'phGet', 'phSave', 'phTrim', 'phDel', 'phIdGet', 'phIdSave', 'phIdPath', 'photoLocal', 'photoUrl']);
  Object.keys(DB).forEach(k => {
    const f = DB[k]; if (typeof f !== 'function' || NOGATE.has(k)) return;
    DB[k] = function () { const a = arguments, g = DB._gate; return g ? g.then(() => f.apply(DB, a), () => f.apply(DB, a)) : f.apply(DB, a); };
  });
  // v632: التهيئة مرة واحدة بس. البوت بيعمل init وأول ضغطة على «نسخة دلوقتي» كانت بتعمل init تاني
  // (أو تلاقي الكلاينت لسه ما اتعملش فترمي offline: no client). دلوقتي النداءين بيستنوا نفس الوعد.
  let __initP = null;
  const __init0 = DB.init;
  DB.init = function () {
    if (__initP) return __initP;
    __initP = Promise.resolve().then(() => __init0()).then(r => {
      // لو الكلاينت ما اتعملش (المكتبة ما نزلتش، نت فصل، مهلة) → المحاولة الجاية تعيد التهيئة،
      // مش نفضل عالقين على أول فشل. لو الكلاينت اتعمل بنسيب الوعد متخزن.
      if (!sb || !DB.ws) __initP = null;
      return r;
    }, e => { __initP = null; throw e; });
    return __initP;
  };
  window.DB = DB;
  setTimeout(upKick, 1200);
  // v630: نطلب من المتصفح/أندرويد ما يمسحش بيانات التطبيق من نفسه، وأول نسخة احتياطية بعد الفتح
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch (e) { }
  setTimeout(() => { try { DB.backupPush(); } catch (e) { } }, 9000);
  setTimeout(() => { try { upWatch(); } catch (x) { } }, 2600);
  setInterval(() => { try { upWatch(); } catch (x) { } }, 20000);
  // الرجوع أونلاين: بنبعت سجل الأخطاء اللي اتجمّع والنت مقطوع
  try { window.addEventListener('online', () => { try { DB.flushErrors(); } catch (x) { } }); } catch (x) { }
})();




