(function () {
  window.APP_VER = 'v659';
  const e = U.e, app = document.getElementById('app');
  const S = { items: [], ids: [], docs: [], lines: [], settings: {}, F: null, filter: 'all', q: '', iq: '', itype: '', sq: '', tplOpen: false };
  const A = window.A = window.A || {};
  const $ = s => document.querySelector(s);
  let LAST_LINES = null;   // v458: آخر بنود اترسمت لصفحة إذن — ملء الشاشة بترسم منها لو الحالة اتغيرت
  const PERF = { lineMap: new Map(), idMap: new Map(), photoUrls: new Map(), photoJobs: new Map(), timers: Object.create(null), resizeFrame: 0 };
  // سرعة التنقل: كل شاشة اتزرعت بنفس البيانات بتتحفظ كعُقد DOM جاهزة، والرجوع ليها بيلزقها بدل ما يتبني من الأول
  // كاش قصير لبيانات السيرفر اللي بتظهر في الرئيسية والإعدادات (من غير ما نستنى الشبكة كل مرة)
  const NETC = Object.create(null);
  const netCached = async (k, ttl, fn) => {
    const c = NETC[k];
    if (c && Date.now() - c.t < ttl) return c.v;
    const inflight = '~' + k;
    if (NETC[inflight]) return NETC[inflight];
    // v643: النتيجة الفاضية ما تتخزّنش — كانت بتفضل «مفيش نسخ لسه» دقيقتين (SET_TTL) بعد قراءة فشلت بدري
    const p = (async () => { try { const v = await fn(); if (Array.isArray(v) && !v.length) { delete NETC[k]; } else NETC[k] = { t: Date.now(), v }; return v; } catch (x) { return c ? c.v : null; } finally { delete NETC[inflight]; } })();
    NETC[inflight] = p;
    return p;
  };
  // بنسيب قوايم النسخ في الكاش عند تعديل المعدات (مش بتتغير بيه)، وبنمسح بس قوايم السلة
  const netDrop = () => { for (const k in NETC) if (/^(del|~del)/.test(k)) delete NETC[k]; };
  let __DV = 0;
  const STASH = new Map(); let STASH_KEY = '';
  // آخر مكان وقف عليه المستخدم في كل شاشة (بنحدّثه مع كل تمرير، فإعادة الرسم ما تضيّعوش)
  const KEEP_Y = {};
  // المتصفح بيرجّع مكان السكرول بنفسه عند الرجوع، وده كان بيعاند مكان البرنامج ويرجّع لأول الصفحة
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (x) { }
  // بنسجّل مكان الوقوف من تمرير المستخدم بس — مش من التمرير اللي بيحصل جوه الرسم
  // (لما الصفحة تترسم قصيرة لحظة، المتصفح بيرجّعها لصفر وده كان بيمسح المكان الصح)
  let PAINT_UNTIL = 0, USER_SCROLL = 0, TOUCH_T = 0;   // v554: وقت آخر لمسة حقيقية (تصحيح السكرول بيوقف عندها)
  // v554: وقت آخر سكرول عملناه إحنا (استرجاع) — عشان نستثنيه من تسجيل مكان الوقوف،
  // بدل ما نمنع التسجيل 1.5 ثانية كاملة (ده كان بيخلي اللي ينزل بسرعة بعد الرجوع يتسجل مكانه القديم)
  let PROG_AT = 0;
  const progScroll = y => { PROG_AT = Date.now(); try { window.scrollTo(0, y); } catch (x) { } };
  // مكان مطلوب الرجوع له بعد أي رسمة (رجوع من صفحة معدة) — أي إعادة رسم خلال الفترة دي تحترمه
  let WANT_Y = -1, WANT_HASH = '', WANT_UNTIL = 0;
  try {
    window.addEventListener('scroll', () => {
      if (!STASH_KEY) return;
      if (Date.now() - PROG_AT < 300) return;   // ده سكرول استرجاع مننا، مش تمرير المستخدم
      // قفزة لصفر جوه وقت الرسم = الصفحة كانت قصيرة لحظة، مش المستخدم
      if (Date.now() < PAINT_UNTIL && (window.scrollY || 0) === 0 && (KEEP_Y[STASH_KEY] || 0) > 40) return;
      KEEP_Y[STASH_KEY] = window.scrollY || 0; WANT_Y = -1; USER_SCROLL++;
    }, { passive: true });
  } catch (x) { }
  // أول ما المستخدم يلمس الشاشة أو يحرّكها، أي محاولة لإرجاع السكرول بتتلغي فورًا — حتى لو لسه في وقت الرسم.
  // ده كان سبب «الصفحة تطلع لفوق لوحدها وأنا بنزل».
  try {
    const cancelRestore = () => { USER_SCROLL++; WANT_Y = -1; TOUCH_T = Date.now(); };
    ['touchstart', 'touchmove', 'pointerdown', 'wheel', 'keydown'].forEach(ev => window.addEventListener(ev, cancelRestore, { passive: true }));
  } catch (x) { }
  // v441: الصورة اللي مش لاقية ملفها بتتعرض كـ«لا توجد صورة» (مفيش أيقونة مكسورة)
  try {
    window.NOIMG_URI = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#eef1f6"/><text x="120" y="127" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="15" fill="#9aa6bb">لا توجد صورة</text></svg>');
  } catch (x) { }
  const STASHABLE = /^#\/(home|docs|items|search|settings|types|ext)(\/|$)/;
  // ===== v554: طول أي قايمة ما يتغيرش وهي متشالة ومترجعة =====
  // الكروت اللي بره الشاشة عليها content-visibility:auto (app.css سطر 486)، فارتفاعها بيتحسب
  // تقديري (280px) لحد ما تترسم مرة. الارتفاع اللي اترسم بيتنسي لما الشاشة تتشال من الصفحة
  // وترجع تاني (STASH)، فكل الكروت اللي بره الشاشة ترجع بارتفاع تقديري، القايمة تبقى أقصر
  // من الأول بمئات البكسلات، والسكرول اللي بيتحط بعدها يبقى بعد آخر الصفحة فيقصّه المتصفح
  // — والمستخدم يرجع لموضع مختلف شوية.
  // الحل: قبل ما الشاشة تتشال، بنثبّت لكل عنصر عليه content-visibility ارتفاعه الحقيقي
  // كتقدير احتياطي، فطول الصفحة يفضل زي ما هو. (نفس سيلكتور القاعدة في app.css.)
  const CV_SEL = '.eqg>.eqc,.eqg>.big,#dl>.pc,.lst>.ln';
  // ارتفاع كل كارت وقت ما الشاشة اتشالت (بمفتاحه) — بنرجّعه لو الشاشة اتعاد رسمها بعد الرجوع
  let PIN = null;
  const pinKey = c => {
    try { const m = /#\/(?:equip|item|doc|ext\/item)\/([^'")\s]+)/.exec(c.getAttribute('onclick') || ''); if (m) return m[1]; } catch (x) { }
    return '';
  };
  const pinListHeights = () => {
    try {
      const cs = document.querySelectorAll(CV_SEL);
      if (!cs.length) return;
      // نفس الكلاس: الحشو والحدود بنقيسهم مرة واحدة، وكل القراءات قبل أي كتابة
      // (عشان مفيش إعادة رسم لكل كارت)
      const g = getComputedStyle(cs[0]);
      const pad = (parseFloat(g.paddingTop) || 0) + (parseFloat(g.paddingBottom) || 0) + (parseFloat(g.borderTopWidth) || 0) + (parseFloat(g.borderBottomWidth) || 0);
      const hs = [];
      for (let i = 0; i < cs.length; i++) hs.push(cs[i].dataset.cisp ? 0 : Math.round(cs[i].getBoundingClientRect().height - pad));
      PIN = {};
      for (let i = 0; i < cs.length; i++) {
        if (!(hs[i] > 0)) continue;
        PIN[pinKey(cs[i]) || ('#' + i)] = hs[i];
        cs[i].style.containIntrinsicSize = 'auto ' + hs[i] + 'px';
        cs[i].dataset.cisp = '1';
      }
    } catch (x) { }
  };
  // بعض الشاشات (زي الخارجي) بتعيد رسم القايمة بعد الرجوع: بنرجّع نفس الارتفاعات على الكروت الجديدة
  const pinReapply = () => {
    try {
      if (!PIN) return;
      const cs = document.querySelectorAll(CV_SEL);
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i]; if (c.dataset.cisp) continue;
        const h = PIN[pinKey(c) || ('#' + i)];
        if (!(h > 0)) continue;
        c.style.containIntrinsicSize = 'auto ' + h + 'px';
        c.dataset.cisp = '1';
      }
    } catch (x) { }
  };

  // ===== v554: الرجوع لنفس المكان بالمرساة (مش بالبكسل بس) =====
  // البكسل لوحده مش كفاية: طول القايمة بيتغير (كروت لسه ما اترسمتش، صور بتوصل متأخرة، إعادة رسم)،
  // فبنفتكر الكارت اللي كان واقف فوق الشاشة ومكانه بالنسبة لأعلى الشاشة، وبعد الرجوع بنستنى
  // لحد ما يبقى موجود ونظبط السكرول عليه — لحد ما الفرق يبقى صفر مرتين ورا بعض (بحد أقصى ٢ ثانية).
  const ANCH = {};
  const cardKeyOf = c => {
    try { const m = /#\/[^'")\s]+/.exec(c.getAttribute('onclick') || ''); return m ? m[0] : ''; } catch (x) { return ''; }
  };
  const listCards = () => { try { return [...document.querySelectorAll(CV_SEL)]; } catch (x) { return []; } };
  const anchNow = () => {
    try {
      const cs = listCards();
      let i = 0;
      while (i < cs.length && cs[i].getBoundingClientRect().bottom <= 0) i++;
      const c = cs[i]; if (!c) return null;
      return { k: cardKeyOf(c), off: Math.round(c.getBoundingClientRect().top * 10) / 10, n: i };
    } catch (x) { return null; }
  };
  const anchFind = a => {
    try {
      const cs = listCards();
      if (!cs.length) return null;
      if (a.k) for (let i = 0; i < cs.length; i++) if (cardKeyOf(cs[i]) === a.k) return cs[i];
      if (cs[a.n]) return cs[a.n];                 // الكارت مش موجود (اتشال/اتفلتر): أقرب واحد في نفس المكان
      return cs[cs.length - 1];
    } catch (x) { return null; }
  };
  const anchDelta = a => {
    const el = anchFind(a);
    return el ? (el.getBoundingClientRect().top - a.off) : null;
  };
  let ANCH_SEQ = 0;
  const anchRestore = key => {
    const a = ANCH[key]; if (!a) return;
    const seq = ++ANCH_SEQ;
    const clk = () => ((window.performance && performance.now) ? performance.now() : Date.now());
    const t0 = clk();
    let running = false, stable = 0, done = false, mo = null;
    const stop = () => { done = true; try { if (mo) mo.disconnect(); } catch (x) { } };
    const step = () => {
      running = false;
      if (done || seq !== ANCH_SEQ) return;
      if ((location.hash || '#/home') !== key) return stop();
      if (Date.now() - TOUCH_T < 400) return stop();        // المستخدم لمس الشاشة: منشدّوش
      const d = anchDelta(a);
      if (d == null) { if (clk() - t0 > 2000) return stop(); return schedule(); }
      if (Math.abs(d) < 0.5) { if (++stable >= 2) return; }  // ثبت: بنسيب المراقب شغال لحد ٢.٢ ثانية
      else { stable = 0; progScroll((window.scrollY || 0) + d); }
      if (clk() - t0 > 2000) return stop();
      schedule();
    };
    const schedule = () => { if (running || done) return; running = true; requestAnimationFrame(step); };
    schedule();
    // أي تغيير في الشاشة (كارت جديد/صورة/إعادة رسم) بيعيد المحاولة من غير مؤقت ثابت
    try {
      if (window.MutationObserver) {
        mo = new MutationObserver(() => {
          if (done || seq !== ANCH_SEQ) return;
          if (Date.now() - TOUCH_T < 400) return stop();
          try { pinReapply(); } catch (x) { }   // كروت جديدة بعد إعادة الرسم: نرجّع ارتفاعها زي ما كان
          stable = 0; schedule();
        });
        mo.observe(document.getElementById('app'), { childList: true, subtree: true, attributes: true, characterData: true });
        setTimeout(() => { try { if (mo) mo.disconnect(); } catch (x) { } }, 2200);
      }
    } catch (x) { }
  };
  const NEED_EQ = /^(items|equip|jard|report|shelves|shapes|scan|pscan|sn|search|overdue)$/;
  // أي موديل تاني بيعدل بيانات (زي المعدات) بينادي ده عشان الشاشات المحفوظة تتلغي
  try { window.__bumpData = () => { __DV++; STASH.clear(); netDrop(); }; } catch (x) { }
  const stashNow = () => {
    // مش بنحفظ الصفحة اللي احنا رايحينلها (إعادة رسم نفس الشاشة) عشان ما نرجعش لنسخة قديمة منها
    if (STASH_KEY === (location.hash || '#/home')) return;
    if (!STASH_KEY || !STASHABLE.test(STASH_KEY) || !app.firstChild) return;
    try { pinListHeights(); } catch (x) { }   // v554: طول القايمة يفضل زي ما هو على أي شاشة
    try { const a = anchNow(); if (a) ANCH[STASH_KEY] = a; } catch (x) { }   // v554: مرساة المكان
    const frag = document.createDocumentFragment(); const STASH_Y = (KEEP_Y[STASH_KEY] != null ? KEEP_Y[STASH_KEY] : (window.scrollY || 0));
    while (app.firstChild) frag.appendChild(app.firstChild);
    STASH.set(STASH_KEY, { dv: __DV, node: frag, y: STASH_Y });
    while (STASH.size > 8) STASH.delete(STASH.keys().next().value);
  };

  // توست بشكل أنضف: أيقونة + شريط وقت بيروح لوحده، وبيتشال أوتوماتيك (من غير زرار إغلاق)
  const TICON = {
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v6"/><circle cx="12" cy="17.4" r="1.1" fill="currentColor" stroke="none"/><path d="M10.3 4.2L2.6 18a2 2 0 001.7 3h15.4a2 2 0 001.7-3L13.7 4.2a2 2 0 00-3.4 0z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r="1.1" fill="currentColor" stroke="none"/></svg>'
  };
  // v444: إشعار قصير بيختفي لوحده بسرعة ومن غير زرار إغلاق (للإشعارات اللي مش محتاجة تدخّل)
  let TOAST_QUICK = false;
  function toastQuick(m, ms) { TOAST_QUICK = true; try { toast(m, ms); } finally { TOAST_QUICK = false; } }
  function toast(m, ms, actLbl, actFn) {
    // v440: الرسالة العادية تفضل 8 ثواني على الأقل، ورسالة الخطأ تفضل لحد ما المستخدم يقفلها
    // v655: مفيش «اتحفظ ✓» كاذبة — لو كتابة الطابور فشلت، الرسالة بتتغيّر للحقيقة (كل الشاشات)
    let s0 = String(m == null ? '' : m);
    try { if (window.DB && DB.honest) s0 = DB.honest(s0); } catch (x) { }
    const isErr = !TOAST_QUICK && /خطأ|فشل|فشلت|مقدرتش|مش قادر|مفيش نت|مفيش اتصال|مفيش جلسة|مرفوض|اترفض|ممنوع|متحمّل|ما اترفع|ما اتحفظ|ما اتسجل|ما اتحذف|مش اترفع|مش اتحفظ|مش بتتحفظ|مش متسجل|جرب تاني|جرّب تاني|وقف/.test(s0);
    // v504: كل الرسايل بتختفي لوحده في ٢٠٠٠ مللي كحد أقصى — الخطأ والعادي زي بعض.
    // (كانت قاعدة v440 بتخلّي رسالة الخطأ تفضل لحد ما محمد يدوس ×؛ هو طلب صريح إنها تختفي لوحدها)
    const CAP = 2000;
    let dur = +ms || 0;
    if (TOAST_QUICK) dur = Math.max(1200, dur);
    if (!dur) dur = CAP;
    if (dur > CAP) dur = CAP;
    try {
      const kind = /✓|اتحفظ|اتسجل|اتضاف|جاهز|خلص|تم |تمت/.test(s0) ? 'ok'
        : (/مفيش|مش |خطأ|مقدرتش|متحمّل|مرفوض|ممنوع|لسه/.test(s0) ? 'warn' : 'info');
      const old = document.querySelectorAll('.toast'); for (const o of old) { if (o.id === 'catbar') continue; try { o.remove(); } catch (x) { } }
      const t = document.createElement('div'); t.className = 'toast t-' + kind;
      t.innerHTML = '<span class=tic>' + (TICON[kind] || TICON.info) + '</span><span class=ttx></span><i class=tbar><b></b></i>';
      t.querySelector('.ttx').textContent = s0;
      if (actLbl && actFn) {
        const b = document.createElement('button'); b.className = 'tact'; b.textContent = actLbl;
        b.onclick = ev => { try { ev.stopPropagation(); actFn(); } catch (x) { } kill(); };
        t.appendChild(b);
      }
      const bar = t.querySelector('.tbar b');
      if (bar) { if (dur) bar.style.animationDuration = dur + 'ms'; else bar.style.display = 'none'; }
      let done = false;
      const kill = () => { if (done) return; done = true; clearTimeout(tm); try { t.classList.add('tout'); } catch (x) { } setTimeout(() => { try { t.remove(); } catch (x) { } }, 240); };
      document.body.appendChild(t);
      // رسالة الخطأ: زرار × صغير (نفس ستايل الإشعار، من غير أي تغيير في الشكل)
      if (isErr) {
        const x2 = document.createElement('button');
        x2.type = 'button'; x2.textContent = '×'; x2.setAttribute('aria-label', 'إغلاق');
        x2.style.cssText = 'margin-inline-start:8px;border:0;background:transparent;color:#9AA6B2;font:800 18px/1 system-ui;padding:0 4px;cursor:pointer;flex:none';
        x2.onclick = ev => { try { ev.stopPropagation(); } catch (x) { } kill(); };
        t.appendChild(x2);
      }
      const tm = dur ? setTimeout(kill, dur) : 0;
      t.addEventListener('click', kill);
    } catch (x) {
      const t = document.createElement('div'); t.className = 'toast'; t.textContent = String(m || '');
      document.body.appendChild(t); if (dur) setTimeout(() => t.remove(), dur);
    }
  }
  // أي عملية بتاخد وقت: بعد ثانية ونص بنطلّع شارة «بيشتغل…» عشان الشاشة ما تبانش واقفة
  // الشارة ما تقعدش على الشاشة للأبد: لو العملية علّقت (نت واقف) بتغيّر كلامها وبعدين تختفي لوحدها
  let BST = 0, BST2 = 0;
  const busyShow = () => { try { if (document.getElementById('busybar')) return; const d = document.createElement('div'); d.id = 'busybar'; d.style.cssText = 'position:fixed;z-index:2147483600;left:50%;transform:translateX(-50%);bottom:calc(110px + var(--nbh,0px));background:#0F1B2D;color:#fff;font:700 12.5px/1 system-ui;padding:11px 16px;border-radius:14px;box-shadow:0 8px 22px rgba(0,0,0,.3);direction:rtl'; d.textContent = 'بيشتغل…'; document.body.appendChild(d); clearTimeout(BST); clearTimeout(BST2); BST = setTimeout(() => { const b = document.getElementById('busybar'); if (b) b.textContent = (navigator.onLine === false ? 'مفيش نت… بنحاول' : 'لسه بيحاول…'); }, 12000); BST2 = setTimeout(() => { busyHide(); }, 45000); } catch (x) { } };
  const busyHide = () => { try { clearTimeout(BST); clearTimeout(BST2); BST = 0; BST2 = 0; const d = document.getElementById('busybar'); if (d) d.remove(); } catch (x) { } };
  async function guard(fn) {
    let t = setTimeout(busyShow, 1500);
    try { return await fn(); }
    catch (x) {
      console.error(x);
      try {
        // v632: «لو مفيش نت» ما تتقالش غير لو المشكلة شبكة فعلاً
        let m = String((x && x.message) || x || '');
        // v632: الرسالة الإنجليزي الداخلية ما توصلش لمحمد — بنستبدلها بالعربي
        if (/^offline: no client$/i.test(m.trim())) m = 'السيرفر مش جاهز دلوقتي — جرّب تاني بعد شوية';
        const notReady = /offline: no client|السيرفر مش جاهز|مش قادر أفتح جلسة|مش قادر أوصل لحساب المخزن/i.test(m);
        const net = !notReady && (!!(x && x.net === true) || /failed to fetch|network|timed out|timeout/i.test(m));
        alert('حصلت مشكلة: ' + m + (net ? '\nلو مفيش نت جرّب تاني لما يرجع.' : ''));
      } catch (y) { }
    }
    finally { clearTimeout(t); busyHide(); }
  }
  function applyData(r) {
    try { if ((r[0] || []).length || (r[2] || []).length) window.__READY = 1; } catch (x) { }
    S.items = r[0] || []; S.ids = r[1] || []; S.docs = r[2] || []; S.lines = r[3] || []; S.settings = r[4] || {};
    __DV++; STASH.clear(); netDrop(); try { window.__DV = __DV; } catch (x) { }
    PERF.lineMap.clear(); PERF.idMap.clear(); try { U.normClear && U.normClear(); } catch (x) { }
    for (const l of S.lines) { let a = PERF.lineMap.get(l.document_id); if (!a) PERF.lineMap.set(l.document_id, a = []); a.push(l); }
    for (const a of PERF.lineMap.values()) a.sort((x, y) => (x.line_no || 0) - (y.line_no || 0));
    for (const x of S.ids) { let a = PERF.idMap.get(x.item_id); if (!a) PERF.idMap.set(x.item_id, a = []); a.push(x); }
    try { Draft.prune(S.docs); } catch (x) { }
  }
  // last good copy of the data on this phone, so the next open shows it at once
  let BC_T = 0;
  function saveBootCache() {
    if (DB.mode !== 'cloud' || !DB.user) return;
    clearTimeout(BC_T);
    BC_T = setTimeout(() => {
      try {
        const json = JSON.stringify({ v: 1, ts: Date.now(), user: { id: DB.user.id, email: DB.user.email, user_metadata: DB.user.user_metadata }, ws: DB.ws, isAdmin: DB.isAdmin, items: S.items, ids: S.ids, docs: S.docs, lines: S.lines, settings: S.settings });
        // v501: نسختين — واحدة في localStorage بتتقرا فورًا وقت الفتح (بدون أي انتظار)، وواحدة في IndexedDB
        try { localStorage.setItem('sg_boot_ls', json); } catch (x) { }
        DB.kvPut('sg_boot_cache', json);
      } catch (x) { }
    }, 400);
  }
  // بصمة البيانات: بتتغير بس لما يحصل تعديل حقيقي — عشان التحديث ما يعيدش رسم الشاشة من غير داعي
  const sigOf = (items, ids, docs, lines, settings) => [items, ids, docs, lines].map(a => (a || []).length + ':' + (a || []).reduce((m, r) => { const t = r.updated_at || r.created_at || ''; return t > m ? t : m; }, '')).join('|') + '|' + JSON.stringify(settings || {}).length;
  const dataSig = () => sigOf(S.items, S.ids, S.docs, S.lines, S.settings);
  // الحفظ بيظهر على طول: بنحدّث نسخة الموبايل بنفس اللي اتكتب، والتحديث الكامل من السيرفر يكمل وراه
  const mergeRows = (arr, rows) => { const m = new Map(rows.map(r => [r.id, r])); const seen = new Set(); const out = arr.map(r => { if (m.has(r.id)) { seen.add(r.id); return Object.assign({}, r, m.get(r.id)); } return r; }); rows.forEach(r => { if (!seen.has(r.id)) out.push(r); }); return out; };
  const quickApply = (p) => { try { applyData([p.items || S.items, p.ids || S.ids, p.docs || S.docs, p.lines || S.lines, S.settings]); saveBootCache(); } catch (x) { } setTimeout(() => { reload(true).catch(() => { }); }, 3000); };
  let _reloadP = null, _reloadAt = 0;
  async function reload(bg, force) {
    // فيديو «50 طلب والسيرفر»: لو نفس السحب شغال منرجعش نبعته تاني، ولو لسه سحبنا من ثانية منسحبش تاني
    if (!force) {
      if (_reloadP) return _reloadP;
      if (bg && Date.now() - _reloadAt < 1200) return false;
    } else if (_reloadP) {
      // السحب من فوق بيفرض قراءة جديدة: بنستنى اللي شغال وبنبدأ قراءة بعدها،
      // مش بناخد نتيجة طلب بدأ قبل السحب
      const prev = _reloadP;
      try { await prev; } catch (x) { }
      if (_reloadP === prev) _reloadP = null;
    }
    const p = _reloadNow(bg, force);
    _reloadP = p;
    try { return await p; } finally { if (_reloadP === p) _reloadP = null; _reloadAt = Date.now(); }
  }
  async function _reloadNow(bg, force) {
    const L = bg && DB.raw ? DB.raw : DB;
    const before = dataSig();
    const r = await Promise.all([L.list('items', force), L.list('item_ids', force), L.list('documents', force), L.list('document_lines', force), L.getSettings()]);
    const after = sigOf(r[0], r[1], r[2], r[3], r[4]);
    // مفيش أي تغيير على السيرفر: منلمسش الشاشة ولا نعيد رسم الكروت والصور
    if (before === after && S.items) { saveBootCache(); return false; }
    applyData(r);
    saveBootCache();
    return true;
  }
  // v451: لو الخريطة الجاهزة لسه ما اتبنتش، نقرا البنود من البيانات نفسها بدل ما نرجع فاضي
  // v451: البنود تتقرا من البيانات نفسها لو الخريطة الجاهزة لسه ما اتبنتش أو فاضية،
  // عشان صفحة الإذن ما ترسمش فاضية في اللحظة اللي بعد الحفظ.
  const linesOf = id => {
    const m = PERF.lineMap.get(id);
    if (m && m.length) return m;
    const f = S.lines.filter(l => l.document_id === id && !l.deleted_at);
    return f.length ? f : (m || []);
  };
  const idsOf = id => PERF.idMap.get(id) || [];
  const sortDocs = a => a.slice().sort((x, y) => String(y.doc_date || '').localeCompare(String(x.doc_date || '')) || (parseInt(y.doc_no) || 0) - (parseInt(x.doc_no) || 0));

  function nav(on) {
    const IC = {"home": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 11l9-8 9 8\"/><path d=\"M5 10v10h14V10\"/></svg>", "docs": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 3h8l5 5v13H6z\"/><path d=\"M14 3v5h5\"/><path d=\"M9 13h6M9 17h6\"/></svg>", "items": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"4\" y=\"4\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"13\" y=\"4\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"4\" y=\"13\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"13\" y=\"13\" width=\"7\" height=\"7\" rx=\"1.5\"/></svg>", "search": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"M20 20l-4-4\"/></svg>", "ext": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 8h3l2-3h6l2 3h3v11H4z\"/><circle cx=\"12\" cy=\"13\" r=\"3.5\"/></svg>", "settings": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2\"/></svg>"};
    const t = [['home', 'الرئيسية'], ['items', 'المخزن'], ['ext', 'خارجي'], ['docs', 'العمليات'], ['settings', 'حسابي']]; if (on === 'search') on = 'home';
    // v445: الضغط على التاب بينفّذ النقلة بنفسه — لو إحنا أصلاً على نفس العنوان مفيش hashchange،
    // وكان التاب بيبان كأنه مش شغال لحد ما تدوس تاب تاني
    return '<div class="nav">' + t.map(x => `<a href="#/${x[0]}" onclick="try{A.go('#/${x[0]}')}catch(e){}" class="${on === x[0] ? 'on' : ''}"><i>${IC[x[0]]}</i>${x[1]}</a>`).join('') + '</div>';
  }
  const LOGO = '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-label="MAKHZAN"><rect width="512" height="512" rx="112" fill="#0F1B2D"/><g fill="#F59E0B"><rect x="100" y="88" width="30" height="336" rx="8"/><rect x="382" y="88" width="30" height="336" rx="8"/><rect x="100" y="176" width="312" height="24" rx="8"/><rect x="100" y="282" width="312" height="24" rx="8"/><rect x="100" y="388" width="312" height="24" rx="8"/></g><g fill="#fff"><rect x="150" y="118" width="76" height="58" rx="8"/><rect x="244" y="134" width="56" height="42" rx="8"/><rect x="318" y="108" width="46" height="68" rx="8"/><rect x="150" y="224" width="58" height="58" rx="8"/><rect x="226" y="204" width="90" height="78" rx="8"/><rect x="150" y="330" width="96" height="58" rx="8"/><rect x="268" y="316" width="70" height="72" rx="8"/></g></svg>';
  const LOGO_A = '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-label="MAKHZAN"><rect width="512" height="512" rx="112" fill="#0F1B2D"/><g class="sh" fill="#F59E0B"><rect x="100" y="88" width="30" height="336" rx="8"/><rect x="382" y="88" width="30" height="336" rx="8"/><rect x="100" y="176" width="312" height="24" rx="8"/><rect x="100" y="282" width="312" height="24" rx="8"/><rect x="100" y="388" width="312" height="24" rx="8"/></g><rect class="bx" style="--i:0" x="150" y="330" width="96" height="58" rx="8" fill="#fff"/><rect class="bx" style="--i:1" x="268" y="316" width="70" height="72" rx="8" fill="#fff"/><rect class="bx" style="--i:2" x="150" y="224" width="58" height="58" rx="8" fill="#fff"/><rect class="bx" style="--i:3" x="226" y="204" width="90" height="78" rx="8" fill="#fff"/><rect class="bx" style="--i:4" x="150" y="118" width="76" height="58" rx="8" fill="#fff"/><rect class="bx" style="--i:5" x="244" y="134" width="56" height="42" rx="8" fill="#fff"/><rect class="bx" style="--i:6" x="318" y="108" width="46" height="68" rx="8" fill="#fff"/></svg>';
  const SIG = '<div class=msig>' + LOGO + '</div>';
  const top = (h, p, x) => `<div class=top><h1>${e(h)}</h1>${p ? '<p>' + p + '</p>' : ''}${x ? `<button type=button class=tx aria-label="إغلاق" onclick="${x}">✕</button>` : ''}</div>` ;
  const TESTMODE = () => !!(window.ERP_CONFIG && window.ERP_CONFIG.TEST_MODE);
  let LAST_FULL = '';
  // v501: هياكل تحميل (skeleton) بدل الشاشة البيضا وقت التحميل — نفس بلوكات .skl المستخدمة في المخزن،
  // شكلها زي الشاشة اللي جاية (رأس + كروت + صفوف)، ومفيش أي تغيير في التصميم بعد ما البيانات توصل.
  // v501: هياكل تحميل (skeleton) بشكل الشاشة الحقيقية — نفس المكان ونفس المقاسات ونفس الاستدارات
  // لكل بلوك (بحث، كارت الاستلام/التسليم، الصفوف، آخر العمليات). مفيش أي كلام تحميل على الشاشة.
  const SKH = (w, h, r, extra) => `<span class=sk style="width:${w};height:${h}px;border-radius:${r || 8}px;${extra || ''}"></span>`;
  const skelHome = () => `<div class=hv>
<div class=hv-top><div><small>${SKH('66px', 11, 6)}</small><h1>${SKH('140px', 24, 8, 'margin-top:7px')}</h1></div><div class="hv-av sk" style="border-radius:12px;width:34px;height:34px;background:#e9edf4"></div></div>
<div class=hv-sr><span class=sk style="width:20px;height:20px;border-radius:10px;flex:none"></span><span class=sk style="width:190px;height:13px;border-radius:7px"></span></div>
<div class=hv-big>
<div class="hv-card in"><div class="hv-cic sk" style="background:rgba(255,255,255,.3)"></div><b>${SKH('72%', 20, 8)}</b><span>${SKH('94%', 12, 6, 'margin-top:9px')}</span></div>
<div class="hv-card out"><div class="hv-cic sk" style="background:rgba(255,255,255,.22)"></div><b>${SKH('72%', 20, 8)}</b><span>${SKH('94%', 12, 6, 'margin-top:9px')}</span></div>
</div>
<div class=hv-mini><div><span class=sk style="width:24px;height:24px;border-radius:8px;margin:0 auto"></span><span class=sk style="width:64px;height:11px;border-radius:6px;margin:9px auto 0"></span></div><div><span class=sk style="width:24px;height:24px;border-radius:8px;margin:0 auto"></span><span class=sk style="width:58px;height:11px;border-radius:6px;margin:9px auto 0"></span></div><div><span class=sk style="width:24px;height:24px;border-radius:8px;margin:0 auto"></span><span class=sk style="width:60px;height:11px;border-radius:6px;margin:9px auto 0"></span></div><div><span class=sk style="width:24px;height:24px;border-radius:8px;margin:0 auto"></span><span class=sk style="width:70px;height:11px;border-radius:6px;margin:9px auto 0"></span></div></div>
<div class=hv-st><div>${SKH('34px', 22, 7)}${SKH('48px', 11, 6, 'margin:8px auto 0')}</div><div>${SKH('34px', 22, 7)}${SKH('52px', 11, 6, 'margin:8px auto 0')}</div><div>${SKH('34px', 22, 7)}${SKH('58px', 11, 6, 'margin:8px auto 0')}</div></div>
<div class=hv-h>${SKH('92px', 15, 7)}<span class=sk style="width:58px;height:12px;border-radius:6px"></span></div>
<div class=hv-tl>
<div class=hv-it><div class="hv-dot sk"></div><div class=hv-c>${SKH('54px', 10, 5)}${SKH('82%', 15, 7, 'margin-top:8px')}<div class=hv-g>${SKH('58%', 10, 5, 'margin-top:7px')}</div></div></div>
<div class=hv-it><div class="hv-dot sk"></div><div class=hv-c>${SKH('54px', 10, 5)}${SKH('70%', 15, 7, 'margin-top:8px')}<div class=hv-g>${SKH('50%', 10, 5, 'margin-top:7px')}</div></div></div>
<div class=hv-it><div class="hv-dot sk"></div><div class=hv-c>${SKH('54px', 10, 5)}${SKH('76%', 15, 7, 'margin-top:8px')}<div class=hv-g>${SKH('44%', 10, 5, 'margin-top:7px')}</div></div></div>
</div>
<div class=hv-more><span class=sk style="height:34px;border-radius:12px"></span><span class=sk style="height:34px;border-radius:12px"></span><span class=sk style="height:34px;border-radius:12px"></span><span class=sk style="height:34px;border-radius:12px"></span><span class=sk style="height:34px;border-radius:12px"></span><span class=sk style="height:34px;border-radius:12px"></span><span class=sk style="height:34px;border-radius:12px"></span><span class=sk style="height:34px;border-radius:12px"></span></div>
</div><div id=bst class=sm style="display:none"></div>`;
  // شاشة الأذون: نفس الترويسة والبحث والشيبس وكروت الأذون
  const skelDocs = () => `<div class=dv>
<div class=dv-top><div><h1>${SKH('96px', 26, 8)}</h1><small style="display:block">${SKH('128px', 11, 6, 'margin-top:8px')}</small></div><div class=dv-plus></div></div>
<div class="dv-sr sk"></div>
<div class=dv-chips><span class=sk style="width:70px;height:32px;border-radius:16px"></span><span class=sk style="width:86px;height:32px;border-radius:16px"></span><span class=sk style="width:78px;height:32px;border-radius:16px"></span><span class=sk style="width:64px;height:32px;border-radius:16px"></span></div>
<div class=dv-sum><span class=sk style="width:64px;height:12px;border-radius:6px"></span><span class=sk style="width:74px;height:12px;border-radius:6px"></span></div>
<div class=eqg>
<div class=card>${SKH('70%', 16, 7)}${SKH('46%', 11, 6, 'margin-top:11px')}${SKH('62%', 11, 6, 'margin-top:8px')}</div>
<div class=card>${SKH('64%', 16, 7)}${SKH('42%', 11, 6, 'margin-top:11px')}${SKH('58%', 11, 6, 'margin-top:8px')}</div>
<div class=card>${SKH('74%', 16, 7)}${SKH('50%', 11, 6, 'margin-top:11px')}${SKH('66%', 11, 6, 'margin-top:8px')}</div>
<div class=card>${SKH('66%', 16, 7)}${SKH('44%', 11, 6, 'margin-top:11px')}${SKH('60%', 11, 6, 'margin-top:8px')}</div>
</div></div><div id=bst class=sm style="display:none"></div>`;
  const skelList = () => skelDocs();
  try { window.__SKEL = { home: skelHome, docs: skelDocs }; } catch (x) { }

  function setPage(html, on) {
    PAINT_UNTIL = Date.now() + 1500;
    // مكان الوقوف بيتحدد من ذاكرة الشاشة نفسها — مش من مكان الصفحة الحالية ولا من المتصفح
    // (ده اللي كان بيرجّع لأول الصفحة لجزء من الثانية عند الحذف أو الرجوع)
    const h = location.hash || '#/home';
    const y0 = (KEEP_Y[h] != null ? KEEP_Y[h] : 0);
    const anchA = ANCH[h] || null;
    stashNow(); document.body.classList.remove('lg');
    // بنحجز ارتفاع الصفحة القديم لحظة الرسم، عشان المتصفح ما يقصّرش السكرول ويقفز لفوق
    // (لو عندنا مرساة مش محتاجينه: الارتفاع الوهمي بيتشال بعد شوية فيقصّ السكرول من تاني)
    if (y0 > 0 && !anchA) { try { app.style.minHeight = (y0 + (window.innerHeight || 700)) + 'px'; } catch (x) { } }
    const FULL = (TESTMODE() ? '<div class=tmode>وضع الاختبار · البيانات على الموبايل بس (مفيش سيرفر)</div>' : '') + html + (on ? nav(on) : '');
    // فيديو «الشاشة بتتبني كلها مع أي تغيير»: نفس الشاشة بنفس المحتوى = مش بنهدم الـDOM ونبنيه من الأول
    if (FULL === LAST_FULL && app.firstElementChild) { STASH_KEY = h; return; }
    LAST_FULL = FULL;
    app.innerHTML = FULL;
    // v480: نحفظ رسمة الرئيسية — الفتحة الجاية بترسمها قبل ما الملفات الكبيرة تتحمّل
    try {
      const hh = (location.hash || '#/home').replace(/^#\/?/, '').split('/')[0];
      if (hh === 'home' && FULL.indexOf('hv-card') > -1 && FULL.length < 200000) localStorage.setItem('sg_home_html', FULL);
    } catch (x) { }
    if (y0 > 0 && !anchA) setTimeout(() => { try { app.style.minHeight = ''; } catch (x) { } }, 1800);
    STASH_KEY = h;
    // الشاشة ترسم الأول، وبعد أول إطار نحمّل الصور — عشان الضغطة تحس إنها فتحت على طول
    requestAnimationFrame(() => { try { hydrate(); } catch (x) { } });
    progScroll(y0);
    if (y0 > 0) {
      const tok = USER_SCROLL;
      // لو المستخدم مرّر بنفسه في الوقت ده، منشدّوش لفوق تاني
      const keep = () => { try { if (USER_SCROLL === tok && (location.hash || '#/home') === h) window.scrollTo(0, y0); } catch (x) { } };
      requestAnimationFrame(keep); setTimeout(keep, 60); setTimeout(keep, 250); setTimeout(keep, 700); setTimeout(keep, 1500);
    }
    if (anchA) { try { anchRestore(h); } catch (x) { } }
  }

  function shellMetrics() {
    try {
      const t = app.querySelector(':scope > .top'), n = app.querySelector(':scope > .nav'), r = document.documentElement.style;
      const sb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sbh')) || 0;
      if (t) { const h = Math.round(t.getBoundingClientRect().height); r.setProperty('--toph', (h > 0 ? h : sb) + 'px'); }
      else {
        const f = app.firstElementChild;
        const bg = f ? getComputedStyle(f).backgroundColor : '';
        const opaque = !!bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent';
        if (f && opaque) { f.style.paddingTop = sb + 'px'; r.setProperty('--toph', '0px'); }
        else { r.setProperty('--toph', sb + 'px'); }
      }
      if (n) { const h = Math.round(n.getBoundingClientRect().height); if (h > 0) r.setProperty('--navh', h + 'px'); }
    } catch (x) { }
  }
  async function hydrate(onlyLayout) {
    shellMetrics();
    if (!onlyLayout) {
      document.querySelectorAll('img[data-p]:not([data-loaded])').forEach(im => {
        const path = im.dataset.p; if (!path) return;
        // v631: صور الكروت بتاخد مصغّرة (320 بكسل) مفكوكة برّه الـmain thread — باقي الشاشات زي ما هي
        const th = !!im.dataset.th, ck = th ? (path + '#t') : path;
        const cached = PERF.photoUrls.get(ck);
        if (cached) { im.src = cached; im.dataset.loaded = '1'; return; }
        // العلامة بتتحط بعد ما الصورة توصل فعلاً، عشان اللي يفشل يتجرّب تاني في الرسمة اللي بعدها
        // الرسم بياخد من الموبايل بس. التحميل من السيرفر بيحصل من زرار التحميل، مش من فتح البرنامج
        if (!PERF.photoJobs.has(ck)) PERF.photoJobs.set(ck, Promise.resolve(th && DB.phThumb ? DB.phThumb(path) : (DB.phLocalOnly ? DB.phLocalOnly(path) : '')).then(u => { if (u) PERF.photoUrls.set(ck, u); return u || ''; }).catch(() => '').finally(() => { PERF.photoJobs.delete(ck); }));
        PERF.photoJobs.get(ck).then(u => {
          if (!im.isConnected) return;
          if (u) { im.src = u; im.dataset.loaded = '1'; try { const id0 = im.dataset.id; if (id0 && DB.phOkSet) DB.phOkSet(id0); } catch (x) { } return; }
          if (im.dataset.fb) { im.src = im.dataset.fb; im.dataset.loaded = '1'; im.removeAttribute('data-p'); return; }
          // الصورة مش راضية تتحمل: ما نسيبش الكارت فاضي في صمت — علامة واضحة ولمسة لإعادة المحاولة
          im.dataset.miss = '1';
          try { im.style.background = '#EEF1F6'; im.title = 'الصورة مش متحمّلة — اضغط لإعادة المحاولة'; } catch (x) { }
          im.onclick = ev => {
            try { ev.preventDefault(); ev.stopPropagation(); } catch (x) { }
            try { delete im.dataset.miss; delete im.dataset.loaded; im.onclick = null; im.style.background = ''; PERF.photoUrls.delete(ck); hydrate(); } catch (x) { }
          };
        });
      });
    }
    try { if (window.EQ_OWN) window.EQ_OWN(); } catch (x) { }
    document.querySelectorAll('.scale[data-fit]').forEach(sc => { const sh = sc.firstElementChild; if (!sh || sh.dataset.fitted === '1') return; A.fitSheet(sh, false); sh.style.zoom = '0.8'; sh.dataset.fitted = '1'; });
  }

  // ---------------- routing ----------------
  let LASTKEY = '', SHELF_Y = 0;
  // فيه إذن مفتوح فيه شغل حقيقي؟ (بنرجّعه لوحده لما يرجع لتبويب العمليات)
  const formHasWork = F => {
    if (!F || !F.doc) return false;
    if ((F.lines || []).some(l => l && ((l.description || '').trim() || (l.sn || '').trim()))) return true;
    const d = F.doc;
    return !!(String(d.doc_no || '').trim() || String(d.customer || '').trim() || String(d.eq_description || '').trim() || String(d.sys_no || '').trim());
  };
  const formHash = F => {
    const d = F.doc;
    if (!d.isNew && d.id) return '#/doc/' + d.id + '/edit';
    return '#/doc/new/' + d.doc_type + (d.wo_type ? '.' + d.wo_type : '');
  };
  let ROUTE_SEQ = 0;
  let BOOT_ROUTE = true;   // أول مرة الراوتر بيشتغل بعد فتح البرنامج
  async function route() {
    const routeSeq = ++ROUTE_SEQ;
    // البرنامج لسه بيفتح ومحمدش لمس حاجة: ما نرسمش كارت معدة/صنف/إذن خالص — مش نرجّع بعد ما يظهر
    try {
      // أول فتحة للبرنامج: مهما كان آخر مكان، ما نفتحش كارت لوحده. الكارت بيفتح بلمسة من محمد بس.
      if (BOOT_ROUTE && !window.__NAVGONE && /^#\/(equip|item)\/[^/]+$/.test(location.hash || '')) {
        history.replaceState(null, '', location.pathname + location.search + '#/items');
      } else if (window.__LAUNCH && !window.__TOUCHED && /^#\/(equip|item|doc)\//.test(location.hash || '')) {
        history.replaceState(null, '', location.pathname + location.search + '#/items');
      }
    } catch (x) { }
    BOOT_ROUTE = false;
    // التنقل ما يستناش الشبكة: مسودة الإذن بس هي اللي محتاجة السيرفر قبل الرسم، والباقي يكمّل في الخلفية
    if (!Draft._synced) {
      // v468: مفيش انتظار للسيرفر قبل الرسم. المسودة بتتزامن في الخلفية، ولو رجعت بعد ما الصفحة رسمت
      // بنعيد رسم الرئيسية مرة واحدة بس (وبس لو مفيش فورم مفتوح) — قبل كده أول ضغطة على كارت
      // في الرئيسية كانت بتستنى طلب السيرفر 4-5 ثواني.
      Draft._synced = true;
      try {
        Promise.resolve(Draft.sync()).then(() => {
          // v479: إعادة رسم الرئيسية بعد مزامنة المسودة كانت بتاكل أول ضغطة كمان.
          // بنعيد الرسم بس لو فيه مسودة ظهرت أو اختفت فعلاً (الكارت نفسه).
          try {
            const h = location.hash || '#/home';
            if (routeSeq !== ROUTE_SEQ || !/^#\/(home|docs)\/?$/.test(h) || (S.F && S.F.doc && S.F.doc.doc_type)) return;
            const had = !!document.getElementById('draftcard');
            const has = !!(Draft.all && Object.keys(Draft.all() || {}).length);
            if (had !== has) route();
          } catch (x) { }
        }).catch(() => { });
      } catch (x) { }
    }
    // لو المستخدم اختار تبويب تاني أثناء تجهيز المسودة، تجاهل التنقل القديم.
    if (routeSeq !== ROUTE_SEQ) return;
    const key = location.hash || '#/home';
    try { if (window.__NAVLOG) window.__NAVLOG(key, (LASTKEY === key ? 'same' : (window.__NAVWHY || 'hash'))); window.__NAVWHY = ''; } catch (x) { }
    // بنفتكر آخر حاجة كان عليها جوه تبويب العمليات (إذن مفتوح / معاينة إذن / اختيار نوع)
    if (/^#\/(doc|types)(\/|$)/.test(key)) S._lastDocs = key;
    if (key === '#/docs') {
      // لو جاي من بره التبويب (خانة تانية) نرجّعه لآخر حاجة وقف عليها. لو هو أصلاً جوه إذن وداس «العمليات» → القايمة
      const cameFromDoc = /^#\/(doc|types)(\/|$)/.test(LASTKEY || '');
      if (!S._docsList && !cameFromDoc && S._lastDocs && S._lastDocs !== '#/docs') { location.hash = S._lastDocs; return; }
      S._lastDocs = '#/docs';
    }
    if (key !== '#/docs') S._docsList = false;
    // شاشة البحث: النص يتمسح أول ما تسيبها، وكمان لما ترجع تلاقيها فاضية (بنلغي نسختها المحفوظة)
    if (key !== '#/search' && LASTKEY === '#/search') S.sq = '';
    if (key === '#/search' && LASTKEY !== '#/search') { S.sq = ''; try { STASH.delete('#/search'); } catch (x) { } }
    // remember where the shelf list was when an item is opened, and put him back there on return
    if (/^#\/equip\/[^/]+$/.test(key) && LASTKEY === '#/items') SHELF_Y = window.scrollY || 0;
    const backToShelf = key === '#/items' && /^#\/equip\//.test(LASTKEY) && SHELF_Y > 0 ? SHELF_Y : 0;
    LASTKEY = key;
    if (key !== STASH_KEY) {
      const st = STASH.get(key);
      if (st && st.dv === __DV) {
        stashNow(); STASH.delete(key);
        document.body.classList.remove('lg'); app.replaceChildren(st.node); shellMetrics();
        STASH_KEY = key; PAINT_UNTIL = Date.now() + 1500; netTint();
        // التبويب رجع من الكاش المحفوظ في الذاكرة (من غير رسم جديد): لازم نحاول نقرا بياناته من السيرفر برضه
        if (key.indexOf('#/ext') === 0 && window.Extras && window.Extras.reload) { try { window.Extras.reload(); } catch (x) { } }
        requestAnimationFrame(() => { try { hydrate(); } catch (x) { } });
        // بنرجّع المكان أكتر من مرة: الصفحة المحفوظة ساعات بتكون قصيرة (اتحفظت قبل ما القايمة تكمّل)
        // فالمتصفح بيرجّعها لصفر، وبعد ما الصور/الكروت تكمل بنرجّع المكان الصح
        const y = st.y || 0;
        if (y > 0) KEEP_Y[key] = y;
        WANT_Y = y; WANT_HASH = key; WANT_UNTIL = Date.now() + 4000;
        // بنطوّل الصفحة لحظيًا لارتفاع المكان المطلوب، عشان المتصفح ما يقصّرش السكرول ويرجّعه لفوق
        const wrap = document.getElementById('app');
        if (wrap && y > 0) { try { wrap.style.minHeight = (y + (window.innerHeight || 700)) + 'px'; } catch (x) { } setTimeout(() => { try { wrap.style.minHeight = ''; } catch (x) { } }, 900); }
        const tokR = USER_SCROLL;
        const put = () => { try { if (USER_SCROLL === tokR) progScroll(y); } catch (x) { } };
        put(); requestAnimationFrame(put); setTimeout(put, 90);
        // v554: تثبيت على الكارت اللي كان واقف فوق الشاشة (والبكسل اللي فوق ده احتياطي)
        try { pinReapply(); } catch (x) { }
        try { if (ANCH[key]) anchRestore(key); } catch (x) { }
        if (y > 0 && document.body.scrollHeight < y + window.innerHeight) {
          try { if (key === '#/items' && window.Equip) setTimeout(() => { try { Equip.main(); } catch (x) { } }, 120); } catch (x) { }
        }
        return;
      }
    }
    // نسلّم إطار للمتصفح الأول (زي addPostFrameCallback) — لمسة التاب تتّرسم قبل أي شغل تقيل
    try { await new Promise(r => requestAnimationFrame(() => r())); } catch (x) { }
    // مبنفضّيش الشاشة قبل ما الصفحة الجديدة تجهز — الصفحة القديمة تفضل ظاهرة لحد اللحظة اللي بنبدّل فيها
    const h = (location.hash || '#/home').replace(/^#\/?/, '').split('/');
    try {
      // slow network: equip.js may still be loading when the first screen is already drawn; wait for it instead of falling back to the old page
      if ((h[0] === 'items' || h[0] === 'equip') && !window.Equip) {
        if (h[0] === 'items') setPage('<div class=skl><div class=skl-h></div><div class=skl-b></div><div class=skl-b></div><div class=skl-b></div><div class=skl-b></div></div>', 'items');
        for (let i = 0; i < 1200 && !window.Equip; i++) {
          if (routeSeq !== ROUTE_SEQ) return;
          await new Promise(r => setTimeout(r, 100));
        }
        if (routeSeq !== ROUTE_SEQ || (location.hash || '#/home').replace(/^#\/?/, '').split('/')[0] !== h[0]) return;
      }
      // v437: أي شاشة محتاجة بيانات المعدات بتستناها هنا مرة واحدة بس (بدل تحميلها مع كل فتحة)
      // v448: تاب المخزن نفسه ما يستناش: القايمة بترسم فورًا من اللقطة المحفوظة (أو هيكل التحميل)
      // والبيانات بتوصل بعدها في الخلفية. الانتظار قبل أي رسم كان بيخلي أول ضغطة على التاب
      // من غير أي أثر لحد ما الشبكة ترد، فمحمد كان بيدوس مرتين وتلاتة. باقي الشاشات بتستنى زي ما هي.
      if (window.Equip && !(S.equip && S.equip.length) && NEED_EQ.test(h[0])) {
        if (h[0] === 'items') { try { Equip.load().catch(() => { }); } catch (x) { } }
        else {
          // v501: الشاشات اللي محتاجة بيانات المخزن بتطلع هيكل تحميل فورًا بدل ما الشاشة القديمة تفضل ثابتة
          try { const cachedEq = !!(window.DB && DB.cache && DB.cache('equipment').length); if (!(S.equip && S.equip.length) && !cachedEq) setPage(skelDocs(), 'docs'); } catch (x) { }
          try { await Promise.race([Equip.load(), new Promise(r => setTimeout(r, 8000))]); } catch (x) { }
          if (routeSeq !== ROUTE_SEQ) return;
        }
      }
      if (h[0] === 'home') return home();
      if (h[0] === 'docs') return docs();
      if (h[0] === 'types') return types(h[1]);
      if (h[0] === 'doc') { if (h[1] === 'new') return docForm(null, h[2] || 'delivery'); if (h[2] === 'edit') return docForm(h[1]); return docView(h[1]); }
      if (h[0] === 'items') {
        const r = window.Equip ? Equip.main() : items();
        if (backToShelf) {
          // الرجوع لمكان الوقوف: محاولات محدودة جدًا، وأي لمسة من المستخدم بتلغيها فورًا
          const t0 = Date.now(), sc0 = USER_SCROLL; let tries = 0;
          const iv = setInterval(() => {
            if (location.hash !== '#/items' || Date.now() - t0 > 1200 || USER_SCROLL > sc0 || ++tries > 8) return clearInterval(iv);
            progScroll(backToShelf);
            if (Math.abs(window.scrollY - backToShelf) < 4) clearInterval(iv);
          }, 120);
        }
        return r;
      }
      if (h[0] === 'item') return itemForm(h[1] === 'new' ? null : h[1]);
      if (h[0] === 'search') return search();
      if (h[0] === 'equip' && window.Equip) return Equip.go(h);
      if (h[0] === 'scan') return window.Vision ? Vision.scan() : home();
      if (h[0] === 'sn') return snPage();
      if (h[0] === 'ai' && window.MZAI) return MZAI.go(h);
      if (window.Extras && Extras.has(h[0])) return Extras.go(h);
      if (h[0] === 'settings') { const _o = settings(); setTimeout(() => { try { A.cacheSize(); } catch (x) { } }, 60); return _o; }
      return home();
    } catch (x) { console.error(x); app.innerHTML = '<div class=card>حصلت مشكلة في الشاشة: ' + e(x.message) + '</div>' + nav('home'); }
  }
  // هزة خفيفة عند الضغط على أي زر — إحساس إن الزرار استجاب
  // v501: وقت آخر لمسة حقيقية — أي تحديث في الخلفية بيستناه بدل ما يستبدل الشاشة تحت صبعه
  try {
    ['pointerdown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, () => { window.__LAST_TAP = Date.now(); }, { passive: true, capture: true }));
  } catch (x) { }
  try {
    document.addEventListener('pointerdown', ev => {
      const t = ev.target && ev.target.closest && ev.target.closest('.btn,button,.chip,.tab');
      if (!t) return;
      try { if (navigator.vibrate) navigator.vibrate(10); } catch (x) { }
    }, { passive: true });
  } catch (x) { }
  // لو نفس العنوان، لازم الشاشة ترسم تاني — وإلا الضغطة على كارت انت فاتحه بالفعل مش بتعمل حاجة
  let GOING = false;
  // فتح البرنامج من جديد ما يفتحش على كارت/إذن كان مفتوح قبل كده — يبدأ من المخزن
  try {
    const deep = /^#\/(equip|item|doc|types)(\/|$)/.test(location.hash || '');
    // أول فتحة للبرنامج (مش تنقّل جوه): نبدأ من المخزن دايمًا مهما كان آخر شاشة
    let fresh = false;
    try { fresh = !sessionStorage.getItem('sg_live'); sessionStorage.setItem('sg_live', '1'); } catch (x) { }
    if (deep && fresh) { history.replaceState(null, '', location.pathname + location.search + '#/items'); }
    else if (deep) { location.replace(location.pathname + location.search + '#/items'); }
  } catch (x) { }
  // ملاحظة: كان فيه هنا «رجوع تلقائي لقايمة المخزن بعد أي غياب 3 ثواني» — ده كان بيرجّع الكارت
  // لوحده لو الشاشة خفت أو الكيبورد فتح. الفتح على القايمة بقى مضمون من BOOT_ROUTE وقت الفتح بس.
  // (سجل التنقل تحت بيسجّل أي انتقال عشان لو حصل تاني نعرف مصدره)
  const NAVLOG_K = 'sg_navlog';
  const navLog = (to, why) => {
    try {
      const a = JSON.parse(localStorage.getItem(NAVLOG_K) || '[]');
      a.push({ t: new Date().toISOString().slice(11, 19), to: String(to || ''), why: String(why || '') });
      while (a.length > 40) a.shift();
      localStorage.setItem(NAVLOG_K, JSON.stringify(a));
    } catch (x) { }
  };
  window.__NAVLOG = navLog;
  A.navLogPage = () => {
    let a = [];
    try { a = JSON.parse(localStorage.getItem(NAVLOG_K) || '[]'); } catch (x) { }
    const rows = a.slice().reverse().map(x => `<div class=ln style="display:flex;gap:8px;padding:8px 2px;border-bottom:1px solid var(--line);font-size:12px"><span dir=ltr style="color:#6B7790;min-width:58px">${e(x.t)}</span><span dir=ltr style="flex:1;word-break:break-all">${e(x.to)}</span><span style="color:#9AA6B2">${e(x.why)}</span></div>`).join('');
    setPage(top('سجل التنقل', 'آخر 40 انتقال') + `<div class=card>${rows || '<div class=sm>مفيش حاجة</div>'}</div><button class="btn sec" onclick="localStorage.removeItem('sg_navlog');A.navLogPage()">امسح السجل</button><button class="btn sec" style="margin-top:8px" onclick="history.back()">رجوع</button>`, 'settings');
  };
  A.go = h => {
    try { window.__NAVGONE = true; window.__NAVWHY = 'go'; } catch (x) { }
    if (location.hash !== h) { location.hash = h; return; }
    // v501: الضغطة اللي بتيجي والانتقال شغال كانت بتتبلع خالص. بقت تتنفذ بعد ما الانتقال يخلص (مرة واحدة).
    if (GOING) { clearTimeout(A._goT); A._goT = setTimeout(() => { try { if ((location.hash || '') === h) { GOING = false; A.go(h); } } catch (x) { } }, 80); return; }
    GOING = true;
    // route بترجع وعد، فالعلامة تتشال لما الرسمة تخلص فعلاً (قبل كده كانت بتتشال فورًا والضغط المزدوج بيدخل مرتين)
    let p;
    try { p = route(); } catch (x) { GOING = false; return; }
    Promise.resolve(p).catch(() => { }).then(() => { GOING = false; });
  };
  // ---- شبكة أمان للتنقل: لو طبقة عالقة (شيت/معاينة/سحب-للتحديث) منعت اللمس على شريط الأزرار، نضّفها وروّح ----
  const navClean = () => {
    try { ['eqq', 'pdfPv'].forEach(id => { const n = document.getElementById(id); if (n) n.remove(); }); } catch (x) { }
    try { document.querySelectorAll('.qsh').forEach(n => n.remove()); } catch (x) { }
    try { const ap = document.getElementById('app'); if (ap) { ap.style.transform = ''; ap.classList.remove('ptr-anim'); } } catch (x) { }
    try { const pv = document.getElementById('ptr'); if (pv) { pv.classList.remove('run', 'pass'); pv.style.opacity = 0; pv.style.transform = ''; } } catch (x) { }
  };
  // شريط التنقل يعتمد على روابطه الأصلية فور اللمس، من غير مؤقت 450ms يعيد تنفيذ نقلة قديمة.

  // ---- أي خطأ في الشاشة يظهر في شريط أحمر بدل ما الصفحة تتجمّد من غير ما نعرف السبب ----
  // رسايل مش أخطاء حقيقية: تحديث الـ Service Worker، وقطع شبكة/إلغاء طلب بقصد (timeout).
  // مش بنعرضها في الشريط الأحمر عشان ما ترهبش المستخدم من غير سبب.
  const ERR_NOISE = /service\s*worker|serviceworker|failed to update|sw\.js|signal is aborted|abort|the operation was aborted|aborterror|failed to fetch|networkerror|load failed|resizeobserver|script error|play\(\)|cancelled|canceled|تم إلغاء/i;
  let ERR_LAST = '', ERR_LAST_AT = 0;
  // مفيش شريط أحمر خالص: الخطأ بيتسجل في الخلفية (آخر ١٠) عشان نلاقي سببه، والشاشة تفضل نضيفة
  const errLog = row => {
    try {
      const a = JSON.parse(localStorage.getItem('sg_errlog') || '[]');
      a.unshift(row);
      localStorage.setItem('sg_errlog', JSON.stringify(a.slice(0, 10)));
    } catch (x) { }
    // نفس الخطأ بيتبعت لسجل السيرفر (جدول app_errors) عشان نعرف سببه من غير تخمين
    try { if (window.DB && DB.logError) DB.logError(row); } catch (x) { }
  };
  const errBar = msg => {
    try {
      const t = String(msg || '');
      if (ERR_NOISE.test(t)) return;
      errLog({ t: t.slice(0, 300), at: new Date().toISOString(), v: String(window.APP_VER || '') });
      try { console.warn('[app error]', t); } catch (x) { }
    } catch (x) { }
  };
  try {
    window.addEventListener('error', ev => {
      const msg = (ev && ev.message) || 'خطأ غير معروف';
      try {
        if (ev && ev.filename) {
          const a = JSON.parse(localStorage.getItem('sg_errlog') || '[]');
          a.unshift({ t: String(msg).slice(0, 200), where: String(ev.filename).split('/').pop() + ':' + ev.lineno + ':' + ev.colno, at: new Date().toISOString(), v: String(window.APP_VER || '') });
          localStorage.setItem('sg_errlog', JSON.stringify(a.slice(0, 10)));
        }
      } catch (x) { }
      // نسخة ملفات متلخبطة (ملف جديد مع ملف قديم من الكاش): بنحدّث الصفحة مرة واحدة بدل ما نوريه خطأ
      if (/guard/i.test(msg) && /is not a function/i.test(msg)) {
        try {
          if (!sessionStorage.getItem('sgReload2')) {
            sessionStorage.setItem('sgReload2', '1');
            // التحديث من غير ما نمسح الكاش بيرجّع نفس الملف القديم ويفضل الخطأ — بنمسحه مرة واحدة قبل التحديث
            const go = () => { try { location.reload(); } catch (x) { } };
            try {
              if (window.caches && caches.keys) caches.keys().then(ks => Promise.all(ks.filter(k => k !== 'sigma-media').map(k => caches.delete(k)))).then(go).catch(go);
              else go();
            } catch (x) { go(); }
            return;
          }
        } catch (x) { }
      }
      try { errBar(msg); } catch (x) { }
    });
  } catch (x) { }
  try { window.addEventListener('unhandledrejection', ev => { try { const r = ev && ev.reason; errBar((r && (r.message || r)) || 'وعد فشل'); } catch (x) { } }); } catch (x) { }

  // the home avatar letter: green while the server is actually reachable. A real probe runs the moment the app opens,
  // then once a second while the dot is red and every 15s while it is green (2s timeout, never blocks the UI).
  // navigator.onLine stays an extra signal only.
  let NT = [], SRV = true, SRV_SEQ = 0;
  const BOOT_AT = Date.now();
  // النقطة الحمرا = وضع الأوفلاين بس. مبنربطهاش بـ navigator.onLine (أندرويد بيقول غلط) ولا بفحص السيرفر
  const netDown = () => (!!(window.DB && DB.offline && DB.offline())) || SRV === false;
  const netTint = () => {
    try {
      NT.forEach(clearTimeout); NT = [];
      const avs = [...document.querySelectorAll('.hv-av')];
      if (netDown()) { avs.forEach(x => { x.classList.remove('avok'); x.classList.add('off'); }); return; }
      if (!avs.some(x => x.classList.contains('off'))) { avs.forEach(x => x.classList.remove('avok')); return; }
      // connection is back: red dot stays a moment, turns green, then spins back into the letter
      NT.push(setTimeout(() => avs.forEach(x => x.classList.add('avok')), 120));
      NT.push(setTimeout(() => avs.forEach(x => x.classList.remove('off')), 450));
      NT.push(setTimeout(() => avs.forEach(x => x.classList.remove('avok')), 820));
    } catch (x) { }
  };
  // النت الحقيقي مش علامة الواي فاي: لو السيرفر مش بيرد (الباقة خلصت مثلاً) بنقولها بوضوح
  let NET_LAST = null, NET_SINCE = 0;
  const netSet = ok => {
    try {
      const v = ok !== false, now = Date.now();
      // v504: مفيش رسائل اتصال في أول ١٠ ثواني من فتح البرنامج، ومفيش رسالة إلا لو الحالة
      // استمرت ٢٠ ثانية على الأقل — يعني رجوع نت حقيقي مش إقلاع من الكاش.
      if (NET_LAST !== null && NET_LAST !== v) {
        const lasted = now - NET_SINCE, booted = now - BOOT_AT;
        if (booted > 10000 && lasted >= 20000) {
          try { toast(v ? 'الاتصال رجع ✓' : 'مشكلة في الاتصال — بنشتغل من الموبايل', v ? 1500 : 4000); } catch (e) { }
        }
      }
      if (NET_LAST !== v) NET_SINCE = now;
      NET_LAST = v;
      SRV = v; netTint();
    } catch (x) { }
  };
  // لو الصورة فشلت: جرّب النسخة الاحتياطية، وبعدين امسح الكاش وجيبها تاني مرة واحدة
  // لو الصورة فشلت: جرّب المسارات البديلة، وبعدين علامة صورة واضحة — من غير مربع مكسور
  A.phFail = function (el) {
    try {
      if (!el) return;
      if (!el.getAttribute('src')) return;
      const p = el.dataset.p || '';
      const L = (p && A._cands) ? A._cands(p) : [];
      const ci = (parseInt(el.dataset.ci || '0', 10) || 0) + 1;
      if (ci < L.length) { el.dataset.ci = String(ci); el.src = L[ci]; return; }
      const n = (parseInt(el.dataset.n || '0', 10) || 0) + 1;
      el.dataset.n = String(n);
      // جرّبنا كل حاجة: ندّي المحفوظ على الموبايل فرصة أخيرة، وبعدها علامة بدل الصورة
      if (n <= 2) { el.dataset.ci = '0'; el.removeAttribute('src'); el.removeAttribute('data-loaded'); try { hydrate(); } catch (x) { } return; }
      if (el.dataset.fb) { el.src = el.dataset.fb; el.removeAttribute('data-fb'); return; }
      // v447: نمسح النسخة المحفوظة ونجرب الشبكة مرة واحدة، وبعدها نسيبها لـretryMisses (٣ محاولات)
      const p0 = el.dataset.p || '';
      const u0 = (p0 && A._cands) ? (A._cands(p0)[0] || '') : '';
      const re0 = parseInt(el.dataset.re || '0', 10) || 0;
      if (u0 && re0 < 1) {
        el.dataset.re = '1';
        try { if ('caches' in window) caches.open('sigma-media').then(c => c.delete(u0)).catch(() => { }); } catch (x) { }
        try { el.dataset.loaded = '1'; el.src = u0 + '?r=' + Date.now(); } catch (x) { }
        return;
      }
      el.dataset.miss = '1';
    } catch (x) { }
  };
  // تحديث ذاتي: لو نزلت نسخة جديدة في الخلفية، الصفحة تتحدث لوحدها مرة واحدة بدل ما تقفل وتفتح مرتين
  try {
    if ('serviceWorker' in navigator) {
      const flag = 'sg_reloaded';
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        try {
          if (sessionStorage.getItem(flag)) return;
          sessionStorage.setItem(flag, '1');
          location.reload();
        } catch (x) { }
      });
      navigator.serviceWorker.getRegistration().then(r => { if (r) { try { r.update(); } catch (x) { } } }).catch(() => { });
    }
  } catch (x) { }
  // الضغط على حرف الـ ك في الرئيسية: يقلب بين أونلاين وأوفلاين
  let OFF_T = 0, OFF_TOLD = false, PEND_TOLD = false;
  let NETT_LAST = 0;
  // تفويض الضغط: لو الأيقونة اتعاد رسمها، الضغطة توصل برضه
  try {
    document.addEventListener('click', ev => {
      const a = ev.target && ev.target.closest && ev.target.closest('.hv-av');
      if (!a) return;
      try { A.netTgl(); } catch (x) { }
    }, true);
  } catch (x) { }
  // فحص حقيقي للسيرفر قبل ما نقول «أونلاين»: أي رد (حتى خطأ 4xx) معناه النت شغال
  const netProbe = async () => {
    try {
      const C = window.ERP_CONFIG || {};
      if (!C.SUPABASE_URL) return false;
      const ctl = new AbortController();
      const tm = setTimeout(() => { try { ctl.abort(); } catch (x) { } }, 6000);
      const r = await fetch(C.SUPABASE_URL + '/rest/v1/', { method: 'GET', cache: 'no-store', signal: ctl.signal, headers: { apikey: C.SUPABASE_ANON_KEY || '' } });
      clearTimeout(tm);
      return !!(r && (r.ok || r.status < 500));
    } catch (x) { return false; }
  };
  A.netTgl = () => {
    const now = Date.now();
    if (now - NETT_LAST < 700) return; NETT_LAST = now;
    try { toast(DB.offline() ? 'برجوعك أونلاين…' : 'بشغّل وضع الأوفلاين…', 1500); } catch (x) { }
    return guard(async () => {
    const paintAv = () => {
      try {
        const av = document.querySelector('.hv-av'); if (!av) return;
        const off = !!(window.DB && DB.offline && DB.offline());
        av.classList.remove('avok'); av.classList.toggle('off', off);
      } catch (x) { }
    };
    if (window.DB && DB.offline && DB.offline()) {
      // مش بنقول أونلاين غير لما السيرفر يرد فعلاً
      const up = await netProbe();
      if (!up) { paintAv(); toast('مفيش اتصال بالسيرفر — لسه على وضع الأوفلاين، والشغل محفوظ على الموبايل', 6000); home(); return; }
      DB.setOffline(false, true);
      paintAv();
      toast('انت على وضع الأونلاين ✓', 4000);
      setTimeout(() => { try { DB.flush().then(n => { if (n) toast('اترفع ' + n + ' حاجة على السيرفر ✓', 4000); }); } catch (x) { } }, 400);
    } else {
      DB.setOffline(true, true);
      paintAv();
      toast('انت على وضع الأوفلاين · كل حاجة بتتحفظ على الموبايل وهتترفع لما النت يرجع', 5000);
      try { DB.warm().then(n => { try { if (window.DB && DB.offline() && typeof route === 'function') route(); } catch (x) { } }).catch(() => { }); } catch (x) { }
    }
    home();
    });
  };
  // النت رجع والسيرفر رد: نطفي الأوفلاين ونرفع الطابور — من غير أي رسالة على الشاشة
  window.addEventListener('offrecover', () => {
    OFF_TOLD = false; PEND_TOLD = false;
    setTimeout(() => { try { DB.flush(true).catch(() => { }); } catch (x) { } }, 600);
    try { if (typeof route === 'function' && /^#\/(home|items)/.test(location.hash || '#/home')) route(); } catch (x) { }
  });
  // v539: مفيش رسالة «اتحفظ» من غير حفظ حقيقي. إعدادات/كاش داخلي مش بيعدّوا.
  // ولو في عناصر مستنية من قبل، بنقول الرقم مش إنها اتحفظت دلوقتي. ومرة واحدة في كل مرة يقطع النت.
  window.addEventListener('offsave', e => {
    const d = (e && e.detail) || {};
    const t = String(d.t || '');
    if (!t || t === 'settings' || t === 'app_kv') return;
    if (OFF_TOLD) return;
    OFF_TOLD = true;
    const n = (typeof DB.qLen === 'function' ? DB.qLen() : 0) || 0;
    try { toast(n > 1 ? ('محفوظ على الموبايل · ' + n + ' عنصر مستني الرفع') : 'محفوظ على الموبايل · هيترفع لما النت يرجع', 5000); } catch (x) { }
  });
  // أول ما البرنامج يفتح وهو مسجّل: بنرفع أي حاجة قديمة معلّقة لوحدنا من غير ما يدوس حاجة
  setTimeout(() => { try { if (window.DB && DB.flush && DB.user && !DB.offline()) DB.flush(true).catch(() => { }); } catch (x) { } }, 5000);
  // v559: عمود مش موجود في الداتابيز (زي documents.site) — بدل ما يتشال في صمت، تنبيه مرة واحدة
  try {
    window.addEventListener('erp:coldropped', ev => {
      const d = (ev && ev.detail) || {}; if (!d.col) return;
      const k = 'sg_colwarn_' + d.t + '_' + d.col;
      try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (x) { }
      const lbl = { site: 'الموقع', created_by: 'سجل المنشئ', created_by_name: 'اسم المنشئ', updated_by: 'سجل التعديل', updated_by_name: 'اسم آخر معدّل', doc_key: 'حماية التكرار' }[d.col] || d.col;
      try { toast('تنبيه: «' + lbl + '» مش بيتحفظ — العمود ' + d.t + '.' + d.col + ' مش موجود في قاعدة البيانات', 7000); } catch (x) { }
    });
  } catch (x) { }
  // v655: عملية رفضها السيرفر رفض نهائي وهي في الطابور الـnative — لازم تبان، مش تفضل معلّقة في صمت
  window.addEventListener('offbad', e => {
    try {
      const d = (e && e.detail) || {};
      const why = String(d.why || '').slice(0, 80);
      toast('حاجة في الطابور ما اترفعتش: ' + (why || 'السيرفر رفضها') + ' — رجعت مستنية', 8000);
    } catch (x) { }
  });
  window.addEventListener('offflush', e => {
    try {
      // v559: رسالة الطابور العامة ما تغطيش رسالة فشل الحفظ (٣ ثواني بعدها)
      if (window.__SAVEFAIL_AT && Date.now() - window.__SAVEFAIL_AT < 3000) return;
      const d = (e && e.detail) || {};
      if (d.done) toast('اترفع ' + d.done + ' حاجة على السيرفر ✓', 4500);
      // v503: مفيش رسائل إنجليزي على الشاشة — سبب الرفض يظهر بس لو كان رسالة عربية مفهومة
      if (d.left) { const er = String(d.err || ''); const ar = /[\u0600-\u06FF]/.test(er) ? ' · ' + er.slice(0, 70) : ''; toast('فاضل ' + d.left + ' حاجة مستنية الرفع' + ar, 8000); }
    } catch (x) { }
  });
  // مش بنحول أحمر غير لما السيرفر يفشل مرتين ورا بعض، عشان أول فحص على نت بطيء ميعملش وميض أوفلاين
  let SRV_FAIL = 0, SRV_BUSY = false, SRV_BUSY_AT = 0, SRV_OK_AT = 0;
  // نجاح أي فحص = النت رجع: بنطفي علامة الأوفلاين (إلا لو محمد اختارها بإيده) فالنقطة بتبقى خضرا على طول
  const srvAlive = () => {
    try {
      if (window.DB && DB.offline && DB.offline() && !(DB.offManual && DB.offManual())) {
        DB.setOffline(false);
        try { window.dispatchEvent(new Event('offrecover')); } catch (x) { }
      }
    } catch (x) { }
    SRV_FAIL = 0; SRV_OK_AT = Date.now(); netSet(true);
  };
  // v446: في أول ثانيتين ونص من الفتح، الفشل البطيء (شبكة بتسيء لحظة) مايتحسبش — بس الفشل السريع
  // (السيرفر/الشبكة مش موجودين خالص) بيتحسب، عشان النقطة تبقى حمرا فورًا لو السيرفر فعلاً واقف
  const srvFail = ms => {
    try {
      const quick = ms < 700;
      if (!quick && Date.now() - BOOT_AT < 2500) return;
      if (++SRV_FAIL >= 2) netSet(false);
    } catch (x) { }
  };
  const srvCheck = async () => {
    // بنفحص حتى لو أندرويد بيقول مفيش نت — العلامة دي ساعات بتفضل غلط
    if (!(window.ERP_CONFIG || {}).SUPABASE_URL) return false;
    // فحص عالق ما يقفلش المؤشر للأبد: لو عدّى 3 ثواني بنعتبره ميت ونكمل
    if (SRV_BUSY && Date.now() - SRV_BUSY_AT < 3000) return false;
    if (document.hidden) return false;
    // فيه طلب حقيقي نجح في آخر ثانيتين؟ يبقى مفيش داعي لفحص زيادة
    if (SRV_OK_AT && Date.now() - SRV_OK_AT < 2000) return true;
    SRV_BUSY = true; SRV_BUSY_AT = Date.now();
    const t0 = Date.now();
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => { try { ctl.abort(); } catch (x) { } }, 2000);
      // v444: الفحص على نقطة موجودة دايمًا في المشروع (/rest/v1/) بدل ملف ممكن يتمسح من التخزين
      const r = await fetch(window.ERP_CONFIG.SUPABASE_URL + '/rest/v1/', { method: 'HEAD', cache: 'no-store', signal: ctl.signal });
      clearTimeout(tm);
      // أي رد = النت شغال (حتى لو 401/404). النجاح بيتقبل دايمًا
      if (r) { srvAlive(); return true; }
      srvFail(Date.now() - t0); return false;
    } catch (x) { srvFail(Date.now() - t0); return false; }
    finally { SRV_BUSY = false; }
  };
  // any real failed call to the server flips the dot at once (success alone does not flip it back; the checker does, so it never flickers)
  const _fetch0 = window.fetch.bind(window);
  window.fetch = (u, o) => {
    const p = _fetch0(u, o);
    try {
      const url = typeof u === 'string' ? u : (u && u.url) || '';
      if (url.indexOf('supabase.co') >= 0) {
        p.then(r => { try { if (r && r.ok && (!SRV || (window.DB && DB.offline && DB.offline()))) srvAlive(); } catch (x) { } })
          .catch(x => { if (x && (x.name === 'AbortError' || /abort/i.test(String(x.message || '')))) return; if (++SRV_FAIL >= 2) netSet(false); });
      }
    } catch (x) { }
    return p;
  };
  window.addEventListener('lsfull', () => { try { toast('مساحة التخزين على الموبايل قربت تتملي — الكاش مش بيتحدث', 6000); } catch (x) { } });
  window.addEventListener('online', () => { srvCheck(); }); window.addEventListener('offline', netTint);
  // v446: بدل setInterval كل 60 ثانية: أول ما التطبيق يفتح بنسأل السيرفر فورًا، وبعدها لوب بيلف لوحده —
  // كل ثانية والنقطة حمرا (عشان تخضر أول ما السيرفر يرد)، وكل 15 ثانية وهي خضرا
  // كل ثانية بنبص: النقطة حمرا (أو فحص فشل مرة) → نسأل السيرفر كل ثانية، وهي خضرا → كل 15 ثانية بس
  let SRV_T = 0, SRV_OKPROBE = 0, SRV_OFF_AT = 0;
  const srvTick = async () => {
    let wait = 1000;
    try {
      const off = netDown();
      if (off) {
        // v501: أوفلاين = فحص خفيف كل ١٠ ثواني. قبل كده كان بيبعت طلب سيرفر كل ثانية والنت مقطوع،
        // والطلبات الفاشلة دي كانت بتزحم أي لمسة على الشاشة.
        if (Date.now() - SRV_OFF_AT >= 10000) { SRV_OFF_AT = Date.now(); srvCheck(); }
      } else if (!SRV_OKPROBE || (Date.now() - SRV_OKPROBE >= 15000)) {
        const ok = await srvCheck();
        if (ok) SRV_OKPROBE = Date.now();
      }
      const quiet = !netDown() && SRV_OKPROBE && (Date.now() - SRV_OKPROBE < 15000);
      wait = quiet ? 15000 : (netDown() ? 4000 : 1000);
    } catch (x) { wait = 1000; }
    SRV_T = setTimeout(srvTick, wait);
  };
  srvTick();
  // v468: أول لمسة والنت راجع = فحص فوري بدل ما نستنى اللفة الجاية (كانت بتاخد لحد 3 ثواني)
  let TOUCH_PROBE = 0;
  const probeNow = () => { try { if (!netDown()) return; const t = Date.now(); if (t - TOUCH_PROBE < 900) return; TOUCH_PROBE = t; srvCheck(); } catch (x) { } };
  ['touchstart', 'pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, probeNow, { passive: true, capture: true }));
  // v468: تجهيز CSS بتاع الـPDF (الخط + ستايل الورقة) في وقت فراغ بعد ما التطبيق يقوم،
  // عشان أول ضغطة على «طباعة PDF» متدفعش تمنه
  try {
    const warmPdf = () => { try { if (window.U && U.pdfWarm) U.pdfWarm(); } catch (x) { } };
    if (window.requestIdleCallback) requestIdleCallback(warmPdf, { timeout: 6000 }); else setTimeout(warmPdf, 3000);
  } catch (x) { }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { srvCheck(); try { clearTimeout(window.__ubT); window.__ubT = setTimeout(() => { try { checkBuild(); } catch (x) { } }, 4000); } catch (x) { } } });
  // (المؤقت الثابت اتشال — srvLoop فوق بيغطيه)
  // phone system back (called from the APK): go back one screen inside the app; at the home screen tell the APK to leave
  A.sysBack = () => {
    try {
      // ١) نازل لتحت؟ → أول الصفحة
      if ((window.scrollY || window.pageYOffset || 0) > 24) {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { window.scrollTo(0, 0); }
        return 'back';
      }
      const h = location.hash || '#/home';
      if (h === '#/home' || h === '#/' || h === '' || /login/.test(location.search)) return 'exit';
      const before = h;
      const parent = /^#\/equip\/[^/]+/.test(h) ? '#/items' : '#/home';
      try { window.__NAVWHY = 'sysback'; } catch (x) { }
      history.back();
      setTimeout(() => { if ((location.hash || '#/home') === before) location.hash = parent; }, 300);
      return 'back';
    } catch (x) { return 'exit'; }
  };
  const ownerName = () => {
    if (DB.mode === 'cloud') {
      const u = DB.user || {}, md = u.user_metadata || {};
      const n = (md.full_name || md.name || '').trim();
      if (n) return n;
    }
    return 'كني';
  };
  // ---------------- draft auto-save (local, offline) ----------------
  const DKEY = 'sg_drafts', AKEY = 'sg_autosave';
  const Draft = {
    on() { try { return localStorage.getItem(AKEY) !== '0'; } catch (x) { return true; } },
    // v645: «إيقاف» ما بيمسحش المسودات — بينقلها للسلة، وترجع بزرار استعادة زي أي مسودة محذوفة
    set(v) { try { localStorage.setItem(AKEY, v ? '1' : '0'); } catch (x) { } if (!v) { try { this.list().forEach(x => this.toTrash(x.type)); } catch (x) { } } },
    all() { try { return JSON.parse(localStorage.getItem(DKEY) || '{}') || {}; } catch (x) { return {}; } },
    write(o) { try { localStorage.setItem(DKEY, JSON.stringify(o)); } catch (x) { } try { DB.kvPut(DKEY, JSON.stringify(o)); } catch (x) { } },
    async sync() {
      try {
        const raw = await DB.kvGet(DKEY); if (!raw) return;
        const o = JSON.parse(raw) || {}, cur = this.all();
        let ch = false;
        Object.keys(o).forEach(k => { const a = o[k], b = cur[k]; if (a && (!b || (a.ts || 0) > (b.ts || 0))) { cur[k] = a; ch = true; } });
        if (ch) { try { localStorage.setItem(DKEY, JSON.stringify(cur)); } catch (x) { } }
      } catch (x) { }
    },
    key(F) { const d = ((F || S.F || {}).doc) || {}; if (!d.doc_type) return null; if (!d.isNew && d.id) return 'edit.' + d.id; return d.doc_type + (d.wo_type ? '.' + d.wo_type : ''); },
    save() {
      if (!this.on()) return;
      const F = S.F; if (!F || !F.doc) return;
      const k = this.key(F); if (!k) return;
      const sig = JSON.stringify(F.doc) + '|' + JSON.stringify(F.lines);
      if (sig === this._sig) return;
      const all = this.all();
      all[k] = { ts: Date.now(), type: k, F: { doc: F.doc, lines: F.lines, orig: F.orig || [] } };
      this.write(all); this._sig = sig;
    },
    // v560: الحفظ الفوري مع كل تغيير (كان 600ms مؤجّل، فأي reload في النص كان بيضيّع آخر سطر)
    touch() { try { this.save(); } catch (x) { } clearTimeout(this._t); this._t = setTimeout(() => { try { this.save(); } catch (x) { } }, 300); },
    // v432: المسودة تتمسح نهائي — من الذاكرة المحلية ومن نسخة الـIndexedDB.
    // قبل كده لو المفتاح مش موجود في localStorage (مساحة مليانة) كانت بترجع من غير ما تعمل حاجة،
    // والنسخة اللي في IndexedDB كانت ترجع تاني أول ما البرنامج يفتح (Draft.sync).
    clear(k) {
      if (!k) return;
      const all = this.all(); const had = all[k] ? (all[k].ts || 0) : 0;
      if (all[k]) delete all[k];
      this._sig = '';
      try { localStorage.setItem(DKEY, JSON.stringify(all)); } catch (x) { }
      // نسخة الـIndexedDB: نشيل المفتاح منها بس، من غير ما نمسح أي مسودة تانية
      try {
        Promise.resolve(DB.kvGet(DKEY)).then(raw => {
          let o = {}; try { o = raw ? (JSON.parse(raw) || {}) : {}; } catch (x) { o = {}; }
          if (!o[k]) return;
          if (had && (o[k].ts || 0) > had) return;   // فيه مسودة أحدث اتحفظت بعد كده — مش بنلمسها
          delete o[k];
          try { DB.kvPut(DKEY, JSON.stringify(o)); } catch (x) { }
        }).catch(() => { });
      } catch (x) { }
    },
    // v432: أي مسودة لإذن جديد اتسجل خلاص في الداتابيز تتشال — شبكة أمان لو الحفظ اتقطع في النص
    prune(docs) {
      try {
        if (!docs || !docs.length) return;
        const ids = new Set(docs.map(d => d && d.id).filter(Boolean));
        if (!ids.size) return;
        const all = this.all(); let ch = false;
        Object.keys(all).forEach(k => { const d = ((all[k] || {}).F || {}).doc || {}; if (d.isNew && d.id && ids.has(d.id)) { delete all[k]; ch = true; } });
        if (ch) { this._sig = ''; this.write(all); }
      } catch (x) { }
    },
    clearAll() { this.write({}); },
    list() { const all = this.all(); return Object.keys(all).map(k => all[k]).filter(x => x && x.F && x.F.doc).sort((a, b) => b.ts - a.ts); },
    take(k) { const all = this.all(); return all[k] || null; },
    trashAll() { try { return JSON.parse(localStorage.getItem('sg_drafts_trash') || '[]') || []; } catch (x) { return []; } },
    saveTrash(list) {
      let l = list.slice(0, 10000);            // safety ceiling only; drop the oldest beyond it
      for (; ;) {
        try { localStorage.setItem('sg_drafts_trash', JSON.stringify(l)); return l.length; }
        catch (e) { if (l.length <= 1) return 0; l = l.slice(0, Math.max(1, Math.floor(l.length * 0.8))); }
      }
    },
    toTrash(k) {
      const all = this.all(), x = all[k]; if (!x) return;
      const t = this.trashAll(); t.unshift(Object.assign({ deleted_at: Date.now() }, x));
      this.saveTrash(t);
      delete all[k]; this.write(all);
    },
    fromTrash(i) {
      const t = this.trashAll(), x = t[i]; if (!x) return;
      const all = this.all(); all[x.type] = { ts: Date.now(), type: x.type, F: x.F };
      this.write(all); t.splice(i, 1); this.saveTrash(t);
    }
  };
  window.addEventListener('resize', () => { try { shellMetrics(); } catch (x) { } });
  window.addEventListener('orientationchange', () => { setTimeout(() => { try { shellMetrics(); } catch (x) { } }, 250); });
  window.addEventListener('pagehide', () => { try { Draft.save(); } catch (x) { } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { try { Draft.save(); } catch (x) { } } });
  A.restoreDraft = k => {
    const x = Draft.take(k); if (!x || !x.F || !x.F.doc) return;
    S.F = JSON.parse(JSON.stringify(x.F)); S.F.keep = true;
    const d = S.F.doc;
    const h = String(k).indexOf('edit.') === 0 ? '#/doc/' + d.id + '/edit' : '#/doc/new/' + d.doc_type + (d.wo_type ? '.' + d.wo_type : '');
    if (location.hash === h) route(); else location.hash = h;
  };
  // ---- v430: الشيت/النافذة بتطلع من ناحية الزرار اللي اتداس عليه ----
  // بنسجل آخر نقطة لمس، وأي شيت/نافذة بتتفتح بتاخد نقطة أصلها من المكان ده (مش من نص الشاشة).
  // transform + opacity بس — مفيش blur ومفيش أي تغيير في الشكل أو الألوان.
  const POPPT = { x: 0, y: 0, t: 0 };
  try { window.addEventListener('pointerdown', ev => { POPPT.x = ev.clientX || 0; POPPT.y = ev.clientY || 0; POPPT.t = Date.now(); }, { capture: true, passive: true }); } catch (x) { }
  const popFrom = el => {
    try {
      if (!el) return;
      const box = (el.classList && el.classList.contains('qsh')) ? el.querySelector('.qbox') : (el.firstElementChild || el);
      if (!box) return;
      if (Date.now() - POPPT.t < 1500) {
        const r = box.getBoundingClientRect();
        if (r.width && r.height) {
          const ox = Math.max(0, Math.min(r.width, POPPT.x - r.left));
          const oy = Math.max(0, Math.min(r.height, POPPT.y - r.top));
          box.style.transformOrigin = Math.round(ox) + 'px ' + Math.round(oy) + 'px';
        }
      }
      box.classList.add('popin');
      if (box !== el) el.classList.add('popfade');
      // بعد ما الحركة تخلص بنشيل الكلاس: عشان العنصر ما يفضلش على طبقة رسم لوحده (نفس شكل النص بالظبط)
      const clear = ev => { try { if (ev.target === ev.currentTarget) ev.currentTarget.classList.remove('popin', 'popfade'); } catch (x) { } };
      box.addEventListener('animationend', clear);
      if (box !== el) el.addEventListener('animationend', clear);
    } catch (x) { }
  };
  window.popFrom = popFrom;

  // shared two-step delete dialog (buttons stacked: تأكيد on top, إلغاء under it)
  function askOnce(t1, m1, onYes) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(15,27,45,.55);display:flex;align-items:center;justify-content:center;padding:22px';
    wrap.innerHTML = '<div style="background:#fff;border-radius:18px;max-width:340px;width:100%;padding:18px 16px 12px;text-align:center;box-shadow:0 18px 50px rgba(15,27,45,.35)">'
      + '<div id=dct style="font-size:17px;font-weight:800;color:#0F1B2D;margin-bottom:6px"></div>'
      + '<div id=dcm style="font-size:13px;color:#475569;line-height:1.7;margin-bottom:14px"></div>'
      + '<button id=dc1 style="width:100%;border:0;border-radius:12px;background:#d92d3a;color:#fff;font-weight:800;font-size:16px;padding:13px;margin-bottom:8px">تأكيد</button>'
      + '<button id=dc2 style="width:100%;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#0F1B2D;font-weight:700;font-size:16px;padding:12px">إلغاء</button></div>';
    document.body.appendChild(wrap);
    popFrom(wrap);
    const q = id => wrap.querySelector('#' + id);
    q('dct').textContent = t1; q('dcm').innerHTML = m1;
    const close = () => { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
    q('dc2').onclick = close;
    q('dc1').onclick = () => { close(); onYes(); };
  }
  A.askOnce = askOnce;
  // تأكيد بالكود: الكود بيتأكد على السيرفر مش على الجهاز.
  // الحذف ما بيتمش غير لما السيرفر يرجع موافقة، ولو مفيش نت الحذف يتأجل.
  function askCode(t1, m1, onYes, onNo, lab) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(15,27,45,.55);display:flex;align-items:center;justify-content:center;padding:22px';
    wrap.innerHTML = '<div style="background:#fff;border-radius:18px;max-width:340px;width:100%;padding:18px 16px 14px;text-align:center;box-shadow:0 18px 50px rgba(15,27,45,.35)">'
      + '<div id=dct style="font-size:17px;font-weight:800;color:#0F1B2D;margin-bottom:6px"></div>'
      + '<div id=dcm style="font-size:13px;color:#475569;line-height:1.7;margin-bottom:12px"></div>'
      + '<div style="font-size:12px;font-weight:800;color:#8A5A00;background:#FFF1E0;border-radius:10px;padding:8px;margin-bottom:10px">اكتب كود المدير لتأكيد ' + (lab || 'الحذف') + '</div>'
      + '<input id=dcc inputmode=numeric placeholder="الكود" style="width:100%;box-sizing:border-box;border:1.5px solid #cbd5e1;border-radius:12px;padding:13px;font-size:18px;font-weight:800;text-align:center;letter-spacing:3px;font-family:inherit;margin-bottom:10px">'
      + '<div id=dce style="display:none;color:#d92d3a;font-size:12.5px;font-weight:800;margin-bottom:8px">الكود غلط</div>'
      + '<button id=dc1 style="width:100%;border:0;border-radius:12px;background:#d92d3a;color:#fff;font-weight:800;font-size:16px;padding:13px;margin-bottom:8px">تأكيد ' + (lab || 'الحذف') + '</button>'
      + '<button id=dc2 style="width:100%;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#0F1B2D;font-weight:700;font-size:16px;padding:12px">إلغاء</button></div>';
    document.body.appendChild(wrap);
    popFrom(wrap);
    const q = id => wrap.querySelector('#' + id);
    q('dct').textContent = t1; q('dcm').innerHTML = m1;
    const close = () => { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
    q('dc2').onclick = () => { close(); try { if (onNo) onNo(); } catch (x) { } };
    const inp = q('dcc'); try { inp.focus(); } catch (x) { }
    let busy = false;
    const fire = async () => {
      if (busy) return;
      const code = String(inp.value || '').replace(/[^0-9]/g, '');
      if (!code) { q('dce').style.display = 'block'; try { inp.select(); } catch (x) { } return; }
      busy = true;
      let ok = null;
      try { ok = await DB.verifyManagerCode(code); } catch (x) { ok = null; }
      busy = false;
      if (ok === true) { close(); onYes(); return; }
      const er = q('dce');
      if (er) { er.textContent = ok === false ? 'الكود غلط' : 'مش قادر يتأكد من الكود — الحذف ما اتعملش'; er.style.display = 'block'; }
      try { inp.value = ''; inp.select(); } catch (x) { }
    };
    q('dc1').onclick = fire;
    inp.onkeydown = ev => { if (ev.key === 'Enter') fire(); };
  }
  A.askCode = askCode;
  // ---------- v436: «الصنف موجود» ----------
  // المقارنة بالاسم (عربي/إنجليزي) أو رقم البارت بعد التطبيع: مسافات ورموز وحالة حروف.
  // السريال لوحده مش أساس المقارنة — بيفرق بس لو نفس الصنف ونفس السريال.
  const nkey = s => U.norm(s).replace(/[^\p{L}\p{N}]+/gu, '');
  const cardHash = x => ((S.equip || []).some(e => e.id === x.id) ? '#/equip/' : '#/item/') + x.id;
  // opt: {hash, onAlt, openLabel, altLabel}
  function dupBox(title, body, opt) {
    opt = opt || {};
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(15,27,45,.55);display:flex;align-items:center;justify-content:center;padding:22px';
    wrap.innerHTML = '<div style="background:#fff;border-radius:18px;max-width:340px;width:100%;padding:18px 16px 12px;text-align:center;box-shadow:0 18px 50px rgba(15,27,45,.35);direction:rtl">'
      + '<div style="font-size:17px;font-weight:800;color:#0F1B2D;margin-bottom:6px">' + e(title) + '</div>'
      + '<div style="font-size:13px;color:#475569;line-height:1.7;margin-bottom:14px">' + body + '</div>'
      + (opt.hash ? '<button id=db1 style="width:100%;border:0;border-radius:12px;background:#0F1B2D;color:#fff;font-weight:800;font-size:15px;padding:13px;margin-bottom:8px;font-family:inherit">' + e(opt.openLabel || 'افتح الصنف الموجود') + '</button>' : '')
      + (opt.onAlt ? '<button id=db3 style="width:100%;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#0F1B2D;font-weight:700;font-size:14px;padding:11px;margin-bottom:8px;font-family:inherit">' + e(opt.altLabel || 'كمّل') + '</button>' : '')
      + '<button id=db2 style="width:100%;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#0F1B2D;font-weight:700;font-size:15px;padding:12px;font-family:inherit">إلغاء</button></div>';
    document.body.appendChild(wrap);
    popFrom(wrap);
    const q = id => wrap.querySelector('#' + id);
    const close = () => { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
    q('db2').onclick = close;
    if (opt.hash) q('db1').onclick = () => { close(); A.go(opt.hash); };
    if (opt.onAlt) q('db3').onclick = () => { close(); opt.onAlt(); };
  }
  A.dupBox = dupBox;

  // ---------- موافقة طلب الشراء (PUF-10-01) ----------
  // الوصف بقى بحث: وانت بتكتب بيطلعلك الصنف الموجود بالكود والرصيد، وتختاره بضغطة
  A.dsug = (i, v) => {
    const box = document.getElementById('dsug' + i); if (!box) return;
    const q = String(v || '').trim();
    if (q.length < 2) { box.innerHTML = ''; return; }
    const qn = U.norm(q), cq = canon(q);
    const out = [];
    for (const it of (S.items || [])) {
      if (!it || !it.name) continue;
      let sc = simScore(q, it.name);
      if (U.norm(it.name) === qn) sc = 1.2;
      else if (cq.size) { const ci = canon(it.name + ' ' + (it.item_type || '')); let hit = 0; cq.forEach(t => { if (ci.has(t)) hit++; }); if (hit) sc = Math.max(sc, 0.55 + 0.45 * (hit / cq.size)); }
      if (sc >= 0.45) out.push([sc, it]);
    }
    out.sort((a, b) => b[0] - a[0]);
    const top = out.slice(0, 5);
    if (!top.length) { box.innerHTML = '<div class=sm style="padding:4px 2px">مفيش صنف بالاسم ده — هيتسجل صنف جديد.</div>'; return; }
    box.innerHTML = top.map(function (p) {
      const it = p[1];
      const code = (idsOf(it.id).filter(function (x) { return x.kind === 'SN' || x.kind === 'PN'; }).map(function (x) { return x.value; })[0]) || it.part_no || '';
      const bal = itemStock(it.id, it.name);
      return '<button type=button class=dsb onclick="A.dsPick(' + i + ',\'' + it.id + '\')"><b>' + e(it.name) + '</b>' + (code ? '<span class=sm dir=ltr>' + e(code) + '</span>' : '') + '<span style="margin-inline-start:auto;font-weight:800;font-size:12px;color:' + (bal > 0 ? '#15803D' : '#B91C1C') + '">' + (bal > 0 ? 'رصيد ' + bal : 'مفيش رصيد') + '</span></button>';
    }).join('');
  };
  A.dsPick = (i, id) => {
    const it = (S.items || []).find(function (x) { return x.id === id; }); if (!it) return;
    const l = S.F.lines[i]; if (!l) return;
    // v450: اختيار الصنف بيربط البند بالصنف بس — مش بيمسح الاسم اللي مكتوب.
    // قبل كده كان بيحط اسم الصنف (الإنجليزي) مكان النص العربي اللي اتقرى من الورقة.
    const had = String(l.description || '').trim();
    if (!had) l.description = it.name;
    l.item_id = it.id; Draft.touch();
    const tas = document.querySelectorAll('#lines textarea.ldesc');
    if (tas[i]) { tas[i].value = l.description; try { tas[i].classList.remove('yl'); } catch (x) { } }
    const box = document.getElementById('dsug' + i); if (box) box.innerHTML = '';
    const bal = itemStock(it.id, it.name);
    try { toast((had ? 'اتربط بصنف المخزن: ' + it.name + ' · ' : '') + (bal > 0 ? 'الرصيد الحالي: ' + bal : 'الصنف ده رصيده صفر')); } catch (x) { }
  };
  const apprAll = () => { S.settings = S.settings || {}; S.settings.appr = S.settings.appr || {}; return S.settings.appr; };
  const apprOf = id => apprAll()[id] || null;
  // بترجّع بعد ما الحفظ يخلص فعلاً: مفيش «اتسجل» غير لما الإعدادات تكون اتحفظت على السيرفر.
  const apprSet = async (id, patch) => {
    const o = apprAll(), before = o[id] ? Object.assign({}, o[id]) : null;
    o[id] = Object.assign({}, before || {}, patch);
    try { await DB.saveSettings(S.settings); return true; }
    catch (e) { if (before) o[id] = before; else delete o[id]; throw e; }
  };
  const APPR_TO = ['المدير', 'صاحب الشركة'];
  A.apprPick = id => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(15,27,45,.55);display:flex;align-items:flex-end;justify-content:center';
    wrap.innerHTML = '<div style="background:#fff;border-radius:18px 18px 0 0;width:100%;max-width:520px;padding:16px 16px calc(16px + var(--nbh,0px));direction:rtl">'
      + '<div style="font-size:16px;font-weight:800;color:#0F1B2D;margin-bottom:10px">هيتبعت لمين؟</div>'
      + APPR_TO.map((t, i) => '<button data-i="' + i + '" style="width:100%;border:1px solid #cbd5e1;border-radius:14px;background:#fff;color:#0F1B2D;font-weight:800;font-size:15px;padding:14px;margin-bottom:8px;font-family:inherit">' + t + '</button>').join('')
      + '<button data-c="1" style="width:100%;border:0;border-radius:14px;background:#F3F5F8;color:#475569;font-weight:700;font-size:15px;padding:13px;font-family:inherit">إلغاء</button></div>';
    document.body.appendChild(wrap);
    popFrom(wrap);
    const close = () => { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
    wrap.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.c) return close();
      const to = APPR_TO[+b.dataset.i]; close(); A.apprSend(id, to);
    });
  };
  A.apprSend = (id, to) => guard(async () => {
    const w0 = Date.now();   // v653
    try { await apprSet(id, { st: 'wait', to: to, at: new Date().toISOString() }); }
    catch (e) { return toast('مش قادر يسجل حالة الموافقة: ' + String((e && e.message) || e), 8000); }
    docView(id);
    const d = S.docs.find(x => x.id === id) || {};
    const sh = document.querySelector('#printRoot .sheet'); if (sh) A.fitSheet(sh, true);
    const nm = (d.doc_type || 'doc') + '_' + (d.doc_no || 'draft') + '_' + (d.doc_year || '') + (d.revision > 1 ? '_r' + d.revision : '') + '.pdf';
    toast(DB.saveMsg(w0, 'اتسجل: مستني موافقة ' + to));
    try { await U.pdfPreview(nm, document.getElementById('printRoot').innerHTML, true); } catch (x) { U.pdfFail(x); }
  });
  A.apprMark = (id, st) => guard(async () => {
    const w0 = Date.now();   // v653
    try { await apprSet(id, { st: st, dt: st ? new Date().toISOString() : null }); }
    catch (e) { return toast('مش قادر يسجل حالة الموافقة: ' + String((e && e.message) || e), 8000); }
    docView(id);
    toast(DB.saveMsg(w0, st === 'ok' ? 'اتسجل: اتوافق عليه' : st === 'no' ? 'اتسجل: مرفوض' : 'اتشالت الحالة'));
  });
  A.apprPhoto = async (inp, id) => guard(async () => {
    const f = inp.files[0]; if (!f) return;
    const w0 = Date.now();   // v653
    const b = await U.resizeImage(f, 1400); const p = await DB.uploadPhoto(b);
    try { await apprSet(id, { img: p }); }
    catch (e) { return toast('الصورة اترفعت بس مش قادر يسجلها في الموافقة: ' + String((e && e.message) || e), 8000); }
    docView(id); toast(DB.saveMsg(w0, 'الصورة اتحفظت'));
  });
  function apprCard(d) {
    const a = apprOf(d.id) || {}, st = a.st || '';
    const dt = a.dt ? U.fmtDate(String(a.dt).slice(0, 10)) : '';
    const at = a.at ? U.fmtDate(String(a.at).slice(0, 10)) : '';
    const days = (a.at && st === 'wait') ? Math.floor((Date.now() - new Date(a.at).getTime()) / 864e5) : 0;
    const PS = 'display:inline-block;border-radius:10px;padding:4px 11px;font-size:12px;font-weight:800;white-space:nowrap';
    const pill = st === 'ok' ? '<span style="' + PS + ';background:#E8F6EE;color:#15803d;border:1px solid #B7E3C8">اتوافق عليه ✓</span>'
      : st === 'no' ? '<span style="' + PS + ';background:#FDECEC;color:#b91c1c;border:1px solid #F3C3C3">مرفوض</span>'
        : st === 'wait' ? '<span style="' + PS + ';background:#FFF7E6;color:#8a5a00;border:1px solid #F5D08A">مستني موافقة</span>'
          : '<span style="' + PS + ';background:#F3F5F8;color:#556070;border:1px solid #E1E6EE">لسه ما اتبعتش</span>';
    const info = (a.to ? '<div class=fb><small>اتبعت لـ</small><b>' + e(a.to) + '</b></div>' : '')
      + (at ? '<div class=fb><small>تاريخ الإرسال</small><b>' + e(at) + '</b></div>' : '')
      + (dt ? '<div class=fb><small>تاريخ الرد</small><b>' + e(dt) + '</b></div>' : '');
    const sendBtn = '<button class="btn red" style="margin:6px 0" onclick="A.apprPick(\'' + d.id + '\')">' + (st ? 'إرسال تاني' : 'إرسال للموافقة') + '</button>';
    const photoBtn = '<button class="btn sec" style="margin:6px 0" onclick="document.getElementById(\'apin-' + d.id + '\').click()">صورة الرد</button>'
      + '<input id="apin-' + d.id + '" type=file accept="image/*" hidden onchange="A.apprPhoto(this,\'' + d.id + '\')">';
    const markBtns = st === 'wait' ? '<div class=row style="margin:0"><button class="btn red" style="margin:6px 0" onclick="A.apprMark(\'' + d.id + '\',\'ok\')">اتوافق عليه</button><button class="btn sec" style="margin:6px 0" onclick="A.apprMark(\'' + d.id + '\',\'no\')">مرفوض</button></div>' : '';
    const undo = (st === 'ok' || st === 'no') ? '<div style="text-align:center;margin-top:6px"><span class=sm style="text-decoration:underline;cursor:pointer" onclick="A.apprMark(\'' + d.id + '\',\'\')">إرجاع لمستني موافقة</span></div>' : '';
    const late = days >= 7 ? '<div class=sm style="color:#b91c1c;margin-top:6px">الطلب واقف من ' + days + ' يوم</div>' : '';
    const img = a.img ? '<div style="margin-top:8px"><b style="font-size:13px">رد المدير</b><img class=ph data-p="' + e(a.img) + '" style="height:auto;margin-top:6px;max-height:220px;object-fit:contain"></div>' : '';
    return '<div class=card><div class=hd><b>الموافقة</b>' + pill + '</div><div class=fgrid style="margin-top:8px">' + info + '</div>' + late
      + (st ? '<div class=row style="margin:0">' + sendBtn + photoBtn + '</div>' : sendBtn) + markBtns + undo + img + '</div>';
  }

  // v651: زرار «رجوع» تحت الإذن بقى زي ✕ بالظبط — إلغاء تام بيمسح المسودة (مش حفظ)
  A.backFromDoc = () => A.closeDoc();
  // v450: زر X في رأس الإذن: يقفل الشاشة ويرجّع لقايمة الأذون.
  // أي شغل لسه مكتوب بيتحفظ كمسودة الأول (زي ما بيحصل وانت بتكتب)، فمفيش حاجة بتضيع.
  // v650: زر ✕ = إلغاء تام. المسودة بتتمسح خالص (مش بتتحفظ ومش بتروح السلة)،
  // فمفيش كارت «استكمال» بيظهر بعد كده. الحفظ التلقائي نفسه شغال زي ما هو لو التطبيق اتقفل من غير ✕.
  A.closeDoc = () => {
    try { if (S.F) { const k = Draft.key(S.F); if (k) Draft.clear(k); } } catch (x) { }
    S.F = null; Extras.flags = null;
    A.go('#/docs');
  };
  A.draftTrash = () => {
    const F = S.F; if (!F || !F.doc) return;
    const k = Draft.key(F), t = F.doc.doc_type, w = F.doc.wo_type;
    try { if (k) Draft.toTrash(k); } catch (x) { }
    Draft._sig = ''; S.F = null; Extras.flags = null;
    docForm(null, t + (w ? '.' + w : ''));
    try { toast('المسودة اتشالت للسلة — بدأنا إذن جديد'); } catch (x) { }
  };
  A.dropDraft = k => {
    const x = Draft.take(k); if (!x) return;
    const n = (x.F.lines || []).filter(l => ((l.description || '') + '').trim()).length;
    const tt = (U.DOC_TYPES[(x.F.doc || {}).doc_type] || {}).title || k;
    askOnce('حذف المسودة', e(tt) + ' · ' + n + ' بند<br>سيتم نقل المسودة إلى السلة، ويمكن استعادتها من «السلة» في حسابي.',
      () => { Draft.toTrash(k); S.F = null; toast('تم نقل المسودة إلى السلة'); route(); });
  };
  A.draftToggle = () => { Draft.set(!Draft.on()); route(); };
  A.undraft = i => { Draft.fromTrash(i); toast('تمت استعادة المسودة'); route(); };
  A.trq = v => { S.trq = v; const box = document.getElementById('trlist'); if (box) box.innerHTML = trashList(S.trashDocs || [], S.trashItems || [], S.trashEquip || [], v, S.trN || 300); };
  A.trMore = () => { S.trN = (S.trN || 300) + 300; const box = document.getElementById('trlist'); if (box) box.innerHTML = trashList(S.trashDocs || [], S.trashItems || [], S.trashEquip || [], S.trq || '', S.trN); };
  A.trashView = id => { S.trashOpen = id; A.go('#/doc/' + id + '/edit'); };
  A.delAllDocs = () => {
    const n = S.docs.length; if (!n) return toast('مفيش أذون');
    askOnce('حذف كل الأذون', 'عدد الأذون: ' + n + '<br>سيتم نقلها كلها إلى السلة، ويمكن استعادتها.',
      () => guard(async () => { const w0 = Date.now(); for (const d of S.docs.slice()) { await DB.remove('documents', d.id); } await reload(); toast(DB.saveMsg(w0, 'تم نقل كل الأذون إلى السلة')); A.go('#/docs'); }));
  };
  function trashList(dd, di, de, q, limit) {
    S.trashDocs = dd; S.trashItems = di; S.trashEquip = de || [];
    const nq = (q || '').trim().toLowerCase();
    const f = x => !nq || [x.doc_no, x.customer, x.eq_description, (U.DOC_TYPES[x.doc_type] || {}).title, (U.DOC_TYPES[x.doc_type] || {}).ar].join(' ').toLowerCase().indexOf(nq) >= 0;
    const docs = dd.filter(f), items = di.filter(x => !nq || (x.name || '').toLowerCase().indexOf(nq) >= 0), eqp = (de || []).filter(x => !nq || (x.name_ar || '').toLowerCase().indexOf(nq) >= 0), dr = Draft.trashAll();
    const lim = limit || 300;
    let out = '';
    if (docs.length) out += docs.slice(0, lim).map(d => `<div class=ln onclick="A.trashView('${d.id}')" style="cursor:pointer">إذن ${e(d.doc_no || '—')} · ${e((U.DOC_TYPES[d.doc_type] || {}).title || '')} · ${e(d.customer || '')} <button class="btn sm sec" style="float:left;margin:0" onclick="event.stopPropagation();A.undel('documents','${d.id}')">استعادة</button></div>`).join('');
    if (items.length) out += items.slice(0, Math.max(0, lim - docs.length)).map(d => `<div class=ln>صنف ${e(d.name)} <button class="btn sm sec" style="float:left;margin:0" onclick="A.undel('items','${d.id}')">استعادة</button></div>`).join('');
    if (eqp.length) out += eqp.slice(0, Math.max(0, lim - docs.length - items.length)).map(d => `<div class=ln>معدة ${e(d.name_ar || '')} <button class="btn sm sec" style="float:left;margin:0" onclick="A.undel('equipment','${d.id}')">استعادة</button></div>`).join('');
    if (dr.length) out += '<div class=sm style="margin:8px 0 4px">مسودات محذوفة:</div>' + dr.map((x, i) => { const tt = (U.DOC_TYPES[((x.F || {}).doc || {}).doc_type] || {}).title || x.type; const n = ((x.F || {}).lines || []).filter(l => ((l.description || '') + '').trim()).length; return `<div class=ln>${e(tt)} · ${n} بند · ${new Date(x.deleted_at).toLocaleDateString('ar-EG')} <button class="btn sm sec" style="float:left;margin:0" onclick="A.undraft(${i})">استعادة</button></div>`; }).join('');
    if (!out) out = '<div class=sm>مفيش نتايج.</div>';
    const total = docs.length + items.length + eqp.length;
    if (total > lim) out += `<button class="btn sm sec" style="width:100%;margin-top:8px" onclick="A.trMore()">عرض المزيد (${total - lim})</button>`;
    return out;
  }

  // ---------------- home ----------------
  function ringsHtml(month, open) {
    const tot = S.docs.length || 1, R = 22, C = 2 * Math.PI * R;
    const ring = (n, frac, lab, go) => `<div class=rg${go ? ` onclick="A.go('${go}')"` : ''}><svg viewBox="0 0 56 56"><circle cx=28 cy=28 r=${R} class=bg /><circle cx=28 cy=28 r=${R} class=fg stroke-dasharray="${(C * Math.max(0, Math.min(1, frac))).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 28 28)" /></svg><b>${n}</b><span>${lab}</span></div>`;
    return `<div class=rings>${ring(S.items.length, 1, 'صنف', '#/items')}${ring(S.docs.length, 1, 'إذن', '#/docs')}${ring(month, month / tot, 'الشهر ده', '#/docs')}${ring(open, open / tot, 'عهدة', '#/docs')}</div>`;
  }
  function chartHtml() {
    const now = new Date(), ms = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); ms.push({ k: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), m: d.getMonth() + 1 }); }
    ms.forEach(x => x.n = S.docs.filter(d => (d.doc_date || '').slice(0, 7) === x.k).length);
    const mx = Math.max(1, ...ms.map(x => x.n)), W = 300, H = 110, bw = 30, gap = (W - bw * 6) / 5;
    const bars = ms.map((x, i) => { const h = Math.max(x.n ? 6 : 2, Math.round(x.n / mx * 80)), xx = i * (bw + gap); return `<rect x="${xx.toFixed(1)}" y="${90 - h}" width="${bw}" height="${h}" rx="7" class="${i === 5 ? 'cur' : ''}" /><text x="${(xx + bw / 2).toFixed(1)}" y="${84 - h}" class=v>${x.n || ''}</text><text x="${(xx + bw / 2).toFixed(1)}" y="106" class=m>${x.m}</text>`; }).join('');
    return `<div class=card><div class=hd><b>نشاط الأذون</b><span class=sm>آخر 6 شهور</span></div><svg class=bars viewBox="0 0 ${W} ${H}">${bars}</svg></div>`;
  }

  async function home() {
    // مسودة فاضية (مفيش بنود ولا بيانات) مش بنعرضها — كانت بتطلع كارت «إذن مفتوح · 0 بند» من غير فايدة
    const dr = Draft.list().filter(x => {
      const F = (x && x.F) || {}, L = F.lines || [], d = F.doc || {};
      // v432: الإذن ده اتسجل خلاص — مش بنعرضه كمسودة حتى لو فضلت نسخة قديمة
      if (d.isNew && d.id && (S.docs || []).some(s => s && s.id === d.id)) return false;
      return L.some(l => ((l && l.description) || '').trim()) || !!d.doc_no || !!d.customer || !!d.eq_description;
    });
    const draftCard = dr.length ? dr.map(x => {
      const tt = (U.DOC_TYPES[x.F.doc.doc_type] || {}).title || x.type;
      const n = x.F.lines.filter(l => ((l.description || '') + '').trim()).length;
      const isEd = String(x.type).indexOf('edit.') === 0;
      let when = ''; try { when = new Date(x.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { }
      const wo = x.F.doc.wo_type ? ((Forms.WO_TYPES[x.F.doc.wo_type] || {}).ar || '') : '';
      const title = (isEd ? 'تعديل ' : '') + tt + (x.F.doc.doc_no ? ' ' + x.F.doc.doc_no : '');
      const sub = (wo ? wo + ' · ' : '') + n + ' بنود';
      return `<div class=drB id=draftcard><div class=drB-top><span class=drB-tag>إذن محفوظ</span><span class=drB-time dir=ltr>${e(when)}</span></div><div class=drB-mid><b>${e(title)}</b><span>${e(sub)}</span></div><div class=drB-act><button class=drB-p onclick="A.restoreDraft('${x.type}')">استكمال</button><button class=drB-s onclick="A.dropDraft('${x.type}')">حذف</button></div></div>`;
    }).join('') : '';
    const ym = U.today().slice(0, 7), month = S.docs.filter(d => (d.doc_date || '').slice(0, 7) === ym).length;
    const open = S.docs.filter(d => d.doc_type === 'custody').length;
    // never wait for the server to draw the home screen: show the last known backup time now, refresh it behind
    let lb = null; try { lb = localStorage.getItem('sg_lb') || null; } catch (x) { }
    netCached('lastBackup', 60000, () => DB.lastBackupAt()).then(v => {
      // v642: ما نمسحش وقت النسخة لو الاستعلام رجع فاضي أو فشل — اللي اتعمل فعلًا هو الحقيقة
      try { if (v) localStorage.setItem('sg_lb', v); } catch (x) { }
      // v479: وقت النسخة الاحتياطية بيتحدث في الكارت نفسه — إعادة رسم الرئيسية كلها بعد ثانية من الفتح
      // كانت بتستبدل الصفحة تحت صباع محمد، فالضغطة اللي بيبدأها في اللحظة دي بتضيع وبيضطر يدوس تاني وتالت.
      if (v && v !== lb && (location.hash || '#/home').replace(/^#\/?/, '').split('/')[0] === 'home') {
        lb = v || null;
        // v501: مفيش استبدال لكارت تحت صبعه — بنستنى لحد ما يبطل يلمس
        if (Date.now() - (window.__LAST_TAP || 0) < 900) { try { setTimeout(() => { try { if ((location.hash || '#/home').indexOf('#/home') === 0) route(); } catch (x) { } }, 950); } catch (x) { } return; }
        const el = document.getElementById('bkcard');
        if (el) {
          const a2 = lb ? (Date.now() - new Date(lb)) / 36e5 : null;
          // v639: لو السبب إن مفيش اتصال بحساب المخزن، بنقول السبب بس — من غير «متأخرة… اعمل نسخة»
          const ns2 = !!(window.DB && DB.noSession && DB.noSession());
          const late2 = !ns2 && (a2 == null || a2 > 48);
          const t2 = lb ? `آخر نسخة احتياطية: ${new Date(lb).toLocaleString('ar-EG')}` : (ns2 ? 'النسخ واقفة — مفيش اتصال بحساب المخزن' : 'لسه مفيش نسخة احتياطية');
          el.style.borderColor = late2 ? '#ff6b76' : '';
          el.innerHTML = `<div class=sm>${e(t2)}</div>` + (late2 ? '<div class=sm style="color:#ff6b76">النسخة الاحتياطية متأخرة. دوس إعدادات واعمل نسخة.</div>' : '');
        }
      }
    }).catch(() => { });
    const noSess = !!(window.DB && DB.noSession && DB.noSession());
    const age = (lb || noSess) ? (lb ? (Date.now() - new Date(lb)) / 36e5 : null) : null;
    const bk = lb ? `آخر نسخة احتياطية: ${new Date(lb).toLocaleString('ar-EG')}` : (noSess ? 'النسخ واقفة — مفيش اتصال بحساب المخزن' : 'لسه مفيش نسخة احتياطية');
    const recent = sortDocs(S.docs).slice(0, 5);
    const dirk = t => ['entry', 'return'].includes(t) ? 'in' : 'out';
    const ops = recent.map(d => { const ls = linesOf(d.id).filter(l => !l.struck), l0 = ls[0] || {}, k = dirk(d.doc_type); return `<div class=op onclick="A.go('#/doc/${d.id}')"><span class="tpb ${k === 'in' ? 'i' : 'o'}">${e((U.DOC_TYPES[d.doc_type] || {}).ar || '')}</span><div><b>${e(l0.description || d.eq_description || d.customer || ('إذن ' + (d.doc_no || '')))}</b><span class=g>${e(d.doc_no || '')} · ${ls.length} بند${l0.sn ? ' · SN ' + e(l0.sn) : ''} · ${e(U.fmtDate(d.doc_date))}</span></div></div>`; }).join('');
    const nm = ownerName(), initial = 'K';
    const tl = recent.map(d => { const ls = linesOf(d.id).filter(l => !l.struck), l0 = ls[0] || {}, k = dirk(d.doc_type); return `<div class=hv-it onclick="A.go('#/doc/${d.id}')"><div class="hv-dot ${k === 'in' ? 'i' : 'o'}">${k === 'in' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 11l5 5 5-5"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9M7 13l5-5 5 5"/></svg>'}</div><div class=hv-c><span class=hv-k>${e(U.fmtDate(d.doc_date))}</span><b>${e(l0.description || d.eq_description || d.customer || ('إذن ' + (d.doc_no || '')))}</b><div class=hv-g>${e((U.DOC_TYPES[d.doc_type] || {}).ar || '')}${d.doc_no ? ' · ' + e(d.doc_no) : ''} · ${ls.length} بند${l0.sn ? ' · SN ' + e(l0.sn) : ''}</div></div></div>`; }).join('');
    setPage(`<div class=hv><div class=hv-top><div><small>المخزن الرئيسي</small><h1>أهلاً يا ${e(nm)}</h1></div><div class="hv-av${netDown() ? ' off' : ''}" onclick="A.netTgl()" role="button" aria-label="${netDown() ? 'أوفلاين' : 'متصل'}"><span class=av-b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h9.2a3.6 3.6 0 0 0 .3-7.2 5.1 5.1 0 0 0-9.8-1.1A3.9 3.9 0 0 0 7 18z"/><path class=av-sl d="M4.5 4.5 19.5 19.5"/></svg></span><span class="av-l lon">متصل</span><span class="av-l loff">أوفلاين</span></div></div>${draftCard}
<div class=hv-sr onclick="A.go('#/search')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><span>دوّر على صنف أو إذن أو SN</span></div>
<div class=hv-big><div class="hv-card in" onclick="A.psFor('entry')"><div class=hv-cic><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.6v12"/><path d="M5.6 8.8 12 15.2l6.4-6.4"/><path d="M5.4 20h13.2"/></svg></div><b>استلام</b><span>صوّر المعدة وسجّلها في المخزن</span></div><div class="hv-card out" onclick="A.psFor('delivery')"><div class=hv-cic><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21.4v-12"/><path d="M5.6 15.2 12 8.8l6.4 6.4"/><path d="M5.4 4h13.2"/></svg></div><b>تسليم</b><span>صوّر المعدة وسلّمها للعميل</span></div></div>
<input type=file id=impf accept=".xlsx" hidden onchange="A.importDoc(this)">
<div class=hv-mini><div onclick="A.go('#/scan')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg> تعرّف بالكاميرا</div><div onclick="try{Extras.qrWarm()}catch(e){};A.go('#/qr')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 14v6h-3"/></svg> مسح كود</div><div onclick="A.go('#/types')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg> إذن جديد</div><div onclick="A.go('#/sn')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6v12M8 6v12M12 6v12M16 6v12M20 6v12"/></svg> إذن بالسريال</div></div>
<div class=hv-st><div><b>${S.docs.length}</b><span>إذن</span></div><div><b>${month}</b><span>الشهر ده</span></div><div class=${open ? '' : 'hz'}><b>${open}</b><span>${open ? 'عهدة مفتوحة' : 'مفيش عهدة ✓'}</span></div></div>
${Extras.homeCards('alert')}
<div class=hv-h>آخر العمليات<a onclick="A.go('#/docs')">كل الأذون ›</a></div>
<div class=hv-tl>${tl || '<div class=sm style="padding:8px 0">لسه مفيش عمليات.</div>'}</div>
<div class=hv-more><span onclick="A.go('#/items')">المخزن</span><span onclick="A.go('#/report')">سجل الحركات</span><span onclick="A.go('#/overdue')">العهدة</span><span onclick="A.go('#/pscan')">مسح ورقة</span><span onclick="A.go('#/jard')">الجرد</span><span onclick="A.go('#/shapes')">بالشكل</span><span onclick="A.go('#/shelves')">الرفوف</span></div>
${Extras.homeCards('rest')}
<div class=card id=bkcard style="${(!noSess && (age == null || age > 48)) ? 'border-color:#ff6b76' : ''}"><div class=sm>${e(bk)}</div>${(!noSess && (age == null || age > 48)) ? '<div class=sm style="color:#ff6b76">النسخة الاحتياطية متأخرة. دوس إعدادات واعمل نسخة.</div>' : ''}</div></div>`, 'home');
  }
  A.pickImport = () => $('#impf').click();

  // ---------------- documents ----------------
  function types(sub) {
    if (sub === 'extwh') {
      const cards = U.EXWH_LOCS.map(l => `<div class=big style="padding:18px 6px" onclick="A.go('#/doc/new/extwh.${l.code}')"><span style="font-size:15px;color:var(--tx);font-weight:800;margin-top:0">${e(l.ar)}</span><span>${e(l.en)}</span></div>`).join('');
      return setPage(top('المخازن الخارجية', 'اختار الموقع (الرقم بيتقترح وتعدله)') + `<div class=card style="padding:10px 12px;cursor:pointer" onclick="A.go('#/types')"><span class=sm>‹ رجوع لكل الأنواع</span></div><div class=grid>${cards}</div>`, 'docs');
    }
    if (sub === 'wo') {
      const cards = Object.entries(Forms.WO_TYPES).map(([c, w]) => `<div class=big style="padding:18px 6px" onclick="A.go('#/doc/new/wo.${c}')"><span style="font-size:15px;color:var(--tx);font-weight:800;margin-top:0">${e(w.ar)}</span><span>${e(w.code)}</span></div>`).join('');
      return setPage(top('أمر شغل', 'اختار نوع أمر الشغل (الرقم بيتقترح وتعدله)') + `<div class=card style="padding:10px 12px;cursor:pointer" onclick="A.go('#/types')"><span class=sm>‹ رجوع لكل الأنواع</span></div><div class=grid>${cards}</div>`, 'docs');
    }
    const cards = Object.entries(U.DOC_TYPES).map(([k, v]) => k === 'wo'
      ? `<div class=big style="padding:18px 6px" onclick="A.go('#/types/wo')"><span style="font-size:15px;color:var(--tx);font-weight:800;margin-top:0">${v.ar}</span><span>${v.en}</span></div>`
      : k === 'extwh'
      ? `<div class=big style="padding:18px 6px" onclick="A.go('#/types/extwh')"><span style="font-size:15px;color:var(--tx);font-weight:800;margin-top:0">${v.ar}</span><span>${v.en}</span></div>`
      : `<div class=big style="padding:18px 6px" onclick="A.go('#/doc/new/${k}')"><span style="font-size:15px;color:var(--tx);font-weight:800;margin-top:0">${v.ar}</span><span>${v.en}</span></div>`).join('');
    setPage(top('إذن جديد', 'اختار نوع الورقة (الرقم بيتقترح وتعدله)') + `<div style="padding:0 16px 10px"><div class=card style="display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer" onclick="A.go('#/sn')"><div style="width:38px;height:38px;border-radius:12px;background:#0F1B2D;display:flex;align-items:center;justify-content:center;flex:none"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M4 6v12M8 6v12M12 6v12M16 6v12M20 6v12"/></svg></div><div style="flex:1"><b style="font-size:14px">ابدأ بالسريال</b><div class=sm style="margin:2px 0 0">اكتب أو امسح السريال، ونعبّي الإذن لوحده</div></div><span style="font-size:16px;color:#9AA6B2">‹</span></div></div>` + Extras.pscanCard() + '<div class=grid>' + cards + '</div>', 'docs');
  }
  function docText(d) { return [d.doc_no, d.sys_no, d.site, d.customer, d.eq_description, d.maintenance_name, d.warehouse_name, d.receiver, d.driver, (U.DOC_TYPES[d.doc_type] || {}).ar].concat(linesOf(d.id).map(l => [l.description, l.sn, l.pn].join(' '))).join(' '); }
  function docs() {
    // v501: أول فتحة ومفيش أذون محفوظة لسه؟ هيكل تحميل بدل شاشة فاضية — البيانات بتوصل وتعيد الرسم لوحدها
    // v501: الهيكل للحالة الباردة بس — لو الأذون محفوظة على الموبايل الشاشة بتفتح بمحتواها فورًا بدون أي هيكل
    if (!(S.docs || []).length && !window.__READY && DB.mode === 'cloud' && !DB.offline() && !(DB.cache && DB.cache('documents').length)) { setPage(skelDocs(), 'docs'); return; }
    let list = sortDocs(S.docs); if (S.filter !== 'all') list = list.filter(d => d.doc_type === S.filter);
    if (S.q) list = list.map(d => [d, U.fuzzy(S.q, docText(d))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const counts = docCounts();
    const revs = d => counts.get([d.doc_type, d.wo_type || '', d.doc_no, d.doc_year].join('|')) || 0;
    const ym = U.today().slice(0, 7), mo = S.docs.filter(d => (d.doc_date || '').slice(0, 7) === ym).length, cnt = k => S.docs.filter(d => d.doc_type === k).length;
    const types = Object.entries(U.DOC_TYPES), used = types.filter(([k]) => cnt(k) || S.filter === k), shown = S.dtAll ? types : used;
    // إذن مفتوح: كارت فوق القايمة عشان الرجوع من أي تبويب يلاقي شغله على طول
    const openD = Draft.list().filter(x => { const F = (x && x.F) || {}, L = F.lines || [], dd = F.doc || {}; return L.some(l => ((l && l.description) || '').trim()) || !!dd.doc_no || !!dd.customer || !!dd.eq_description; })[0];
    const resumeCard = '';
    setPage(`<div class=dv><div class=dv-top><div><h1>الأذون</h1><small>${S.docs.length} إذن · ${mo} الشهر ده</small></div><div class=dv-plus onclick="A.go('#/types')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div></div>
${resumeCard}
<div class=dv-sr><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id=dq placeholder="رقم الإذن، العميل، SN، صنف ..." value="${e(S.q)}" oninput="A.dq(this.value)"></div>
<div class=dv-chips><span class="${S.filter === 'all' ? 'on' : ''}" onclick="A.df('all')">الكل <em>${S.docs.length}</em></span>${shown.map(([k, v]) => `<span class="${S.filter === k ? 'on' : ''}" onclick="A.df('${k}')">${v.ar} <em>${cnt(k)}</em></span>`).join('')}<span class=more onclick="A.dtAll()">${S.dtAll ? 'أقل ▴' : 'كل الأنواع (' + types.length + ') ▾'}</span></div>
<div class=dv-sum><span>${list.length} إذن</span><span>الأحدث أولاً</span></div>
<div class=eqg id=dl>${docCards(list.slice(0, DOC_PG), revs)}</div>${list.length > DOC_PG ? '<div id=dlmore style="height:1px"></div>' : ''}
<div class=dv-acts><div class=dv-btn onclick="A.go('#/pscan')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>مسح ورقة جديدة</div><div class=dv-links><span onclick="A.go('#/report')">سجل الحركات</span><span onclick="A.go('#/overdue')">العهدة المفتوحة</span><span onclick="A.go('#/types')">+ إذن بإيدي</span></div></div>
<div class=dv-del onclick="A.delAllDocs()">مسح كل الأذون</div></div>`, 'docs');
    if (list.length > DOC_PG) docFill(list, DOC_PG, revs);
  }
  // قايمة الأذون بتترسم على مراحل: أول 30 إذن على طول، والباقي بعد ما الشاشة تبان
  // (كانت بترسم 300 إذن مرة واحدة، فالتبويب يتأخر ثانية على الموبايل)
  const DOC_PG = 30;
  let DOCFILL = 0;
  function docCounts() {
    const m = new Map();
    for (const x of S.docs) { const k = [x.doc_type, x.wo_type || '', x.doc_no, x.doc_year].join('|'); m.set(k, (m.get(k) || 0) + 1); }
    return m;
  }
  let DOC_IO = null;
  function docFill(list, from, revs) {
    const tok = ++DOCFILL;
    if (DOC_IO) { try { DOC_IO.disconnect(); } catch (x) { } DOC_IO = null; }
    const sent = document.getElementById('dlmore');
    let n = from;
    const fill = () => {
      if (tok !== DOCFILL) return;
      const box = document.getElementById('dl');
      if (!box || !box.isConnected) return;
      const end = Math.min(n + 20, list.length);
      box.insertAdjacentHTML('beforeend', docCards(list.slice(n, end), revs));
      n = end;
      if (n >= list.length) { const s2 = document.getElementById('dlmore'); if (s2) s2.remove(); if (DOC_IO) { DOC_IO.disconnect(); DOC_IO = null; } }
    };
    if (!sent || !('IntersectionObserver' in window)) { while (n < list.length) fill(); return; }
    DOC_IO = new IntersectionObserver(en => { if (en.some(x => x.isIntersecting)) fill(); }, { rootMargin: '600px 0px' });
    DOC_IO.observe(sent);
  }
  const TCOL = ['#7b8cc4', '#ff5d6a', '#6ee7a8', '#ffc857', '#b48cff', '#5bc8ff', '#ff8fd0', '#8a93b0'];
  // كروت الأذون: ورقة بلون النوع + الرقم في بُصّة + العميل + النوع والتاريخ
  const DOC_PAPER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h5"/></svg>';
  const docTone = t => (['entry', 'return'].includes(t) ? ['#F1F8F3', '#1F9D57'] : ['wo', 'pr', 'maintenance'].includes(t) ? ['#F2F5FC', '#2F5FCC'] : ['#FFF8EE', '#B4740B']);
  function docCards(list, revs) {
    return list.map(d => {
      const n = linesOf(d.id).length, tone = docTone(d.doc_type), who = d.site || d.customer;
      return `<div class=docc onclick="A.go('#/doc/${d.id}')"><div class=docc-pap style="background:${tone[0]};color:${tone[1]}">${DOC_PAPER}<span class=docc-no>${e(d.doc_no || '—')}</span></div><div class="docc-cu${who ? '' : ' e'}">${who ? e(who) : 'بدون عميل'}</div><span class=docc-ty style="background:${tone[0]};color:${tone[1]}">${e((U.DOC_TYPES[d.doc_type] || {}).ar || 'إذن')}</span><div class=docc-ft><span>${e(U.fmtDate(d.doc_date))}</span><span>${n} بند${d.revision > 1 ? ' · مراجعة ' + e(d.revision) : (revs(d) > 1 ? ' · له مراجعات' : '')}</span></div></div>`;
    }).join('') || '<div class=card style="grid-column:1/-1"><div class=sm>مفيش أذون بالشكل ده.</div></div>';
  }
  A.dq = v => { S.q = v; clearTimeout(PERF.timers.dq); PERF.timers.dq = setTimeout(() => { const box = $('#dl'); if (!box) return; const counts = new Map(); for (const x of S.docs) { const k = [x.doc_type, x.wo_type || '', x.doc_no, x.doc_year].join('|'); counts.set(k, (counts.get(k) || 0) + 1); } const revs = d => counts.get([d.doc_type, d.wo_type || '', d.doc_no, d.doc_year].join('|')) || 0; let list = sortDocs(S.docs); if (S.filter !== 'all') list = list.filter(d => d.doc_type === S.filter); if (v.trim()) list = list.map(d => [d, U.fuzzy(v, docText(d))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]); box.innerHTML = docCards(list.slice(0, DOC_PG), revs); if (list.length > DOC_PG) docFill(list, DOC_PG, revs); }, 180); };
  A.df = k => { S.filter = k; docs(); };
  A.dtAll = () => { S.dtAll = !S.dtAll; docs(); };

  function suggestNo(type, year, sub) { if (type === 'pr') return ''; const n = S.docs.filter(d => d.doc_type === type && d.doc_year == year && (type !== 'wo' || d.wo_type === sub)).map(d => parseInt(d.doc_no)).filter(x => !isNaN(x)); return n.length ? String(Math.max.apply(null, n) + 1) : ''; }
  function suggestSys() { return ''; }
  const blankLine = () => ({ id: DB.uid(), pr: 'S.B', description: '', qty: 1, meters: '', tons: '', sn: '', pn: '', struck: false });

  async function docForm(id, type, preset) {
    if (preset) { S.F = preset; S.F.keep = true; }
    else if (!id && S.F && S.F.keep && S.F.doc.isNew) { S.F.keep = false; }
    else if (!id) {
      // مسودة محفوظة لنفس النوع؟ نرجّعها زي ما هي بدل ما نبدأ شاشة فاضية تمسح شغله
      const tp1 = String(type).split('.'), t1 = tp1[0];
      const k1 = Draft.key({ doc: { doc_type: t1, wo_type: tp1[1], isNew: true } });
      let sv = null; try { sv = Draft.take(k1); } catch (x) { }
      if (sv && sv.F && sv.F.doc && sv.F.doc.isNew && ((sv.F.lines || []).some(l => (l.description || '').trim()) || sv.F.doc.doc_no || (sv.F.doc.customer || '').trim() || sv.F.doc.eq_description)) {
        S.F = JSON.parse(JSON.stringify(sv.F)); S.F.keep = true; Extras.flags = null;
        renderForm(); try { toast('رجّعتلك المسودة اللي كنت شغال عليها'); } catch (x) { } return;
      }
      const y = new Date().getFullYear(), tp = String(type).split('.'); type = tp[0];
      Extras.flags = null; S.F = { doc: { id: DB.uid(), isNew: true, doc_type: type, wo_type: (type === 'wo' || type === 'extwh') ? tp[1] : undefined, doc_year: y, doc_no: '', sys_no: suggestSys(), doc_date: U.today(), revision: 1, customer: '', eq_description: '', maintenance_name: '', warehouse_name: '', confirm_name: '', receiver: '', vehicle_no: '', driver: '', vehicle_note: '', receiver_sign: '', driver_sign: '' }, lines: [blankLine()], orig: [] }; if (type === 'wo' || type === 'pr') S.F.lines[0].pr = '';
    } else if (!S.F || S.F.doc.id !== id) {
      let sv2 = null; try { sv2 = Draft.take('edit.' + id); } catch (x) { }
      if (sv2 && sv2.F && sv2.F.doc && sv2.F.doc.id === id) { S.F = JSON.parse(JSON.stringify(sv2.F)); S.F.keep = true; Extras.flags = null; renderForm(); return; }
      const d = S.docs.find(x => x.id === id) || (S.trashDocs || []).find(x => x.id === id); if (!d) return A.go('#/docs');
      Extras.flags = null; S.F = { doc: Object.assign({}, d), lines: linesOf(id).map(l => Object.assign({}, l)), orig: linesOf(id).map(l => l.id) };
    }
    renderForm();
  }
  const hint = T => 'سيبه فاضي = ' + T.confirm_name;
  const kh = d => `<label style="display:flex;gap:6px;align-items:center"><input type=checkbox style="width:auto" ${d.khaled_on ? 'checked' : ''} onchange="A.f('khaled_on',this.checked)">${e(Forms.KHALED)} بيوقّع بدل ${e(Forms.HOSSAM)} (يتطبع تحت اسمه)</label>`;
  function nameCard(d, T) {
    const F = d.doc_type;
    if (F === 'wo') return `<div class=card><label>القسم (Department)</label><input value="${e(d.department || '')}" oninput="A.f('department',this.value)"><div class="row snrow"><div><label>نسّق بواسطة (Coordinated by)</label><input value="${e(d.coordinated_by || '')}" oninput="A.f('coordinated_by',this.value)"></div><div><label>طلب بواسطة (Requested By)</label><input value="${e(d.requested_by || '')}" oninput="A.f('requested_by',this.value)"></div></div><div class=row><div><label>CONFIRM (ثابت)</label><input value="${e(T.confirm_name)}" disabled></div><div><label>PAGE</label><input placeholder="1/1" value="${e(d.page_no || '')}" oninput="A.f('page_no',this.value)"></div></div><label>Responsible Sigma Base (${hint(T)})</label><input placeholder="${e(T.confirm_name)}" value="${e(d.responsible || '')}" oninput="A.f('responsible',this.value)">${kh(d)}</div>`;
    if (F === 'pr') return `<div class=card><label>R.S.B (${hint(T)})</label><input placeholder="${e(T.confirm_name)}" value="${e(d.rsb_name || '')}" oninput="A.f('rsb_name',this.value)">${kh(d)}<div class=row><div><label>CONFIRM (ثابت)</label><input value="${e(T.confirm_name)}" disabled></div><div><label>عنوان الخانة</label>${maintCtl(d)}<input style="margin-top:6px" value="${e(d.pr_maint || '')}" oninput="A.f('pr_maint',this.value)"></div></div></div>`;
    let h = `<div class=card><div class=row><div><label>عنوان الخانة</label>${maintCtl(d)}</div><div><label>WARE HOUSE</label><input value="${e(d.warehouse_name || '')}" oninput="A.f('warehouse_name',this.value)"></div></div><div class="row m2"><div><label id=m2lab>${line2Lab(d)}</label><input value="${e(d.maintenance_name2 || '')}" oninput="A.f('maintenance_name2',this.value)"></div><div><label>WARE HOUSE (السطر التاني - اختياري)</label><input value="${e(d.warehouse_name2 || '')}" oninput="A.f('warehouse_name2',this.value)"></div></div>
<label>CONFIRM (ثابت من القالب: ${e(T.confirm_name)})</label><input placeholder="سيبه فاضي لو نفس القالب" value="${e(d.confirm_name || '')}" oninput="A.f('confirm_name',this.value)">
<div class=row><div><label>المستلم</label><input value="${e(d.receiver || '')}" oninput="A.f('receiver',this.value)"></div><div><label>السائق</label><input value="${e(d.driver || '')}" oninput="A.f('driver',this.value)"></div></div>
<div class=row><div><label>توقيع المستلم</label><input value="${e(d.receiver_sign || '')}" oninput="A.f('receiver_sign',this.value)"></div><div><label>توقيع السائق</label><input value="${e(d.driver_sign || '')}" oninput="A.f('driver_sign',this.value)"></div></div>
<div class=row><div><label>رقم السيارة</label><input value="${e(d.vehicle_no || '')}" oninput="A.f('vehicle_no',this.value)"></div><div><label>بيان السيارة</label><input value="${e(d.vehicle_note || '')}" oninput="A.f('vehicle_note',this.value)"></div></div></div>`;
    if (F === 'return') {
      const a = h.indexOf('<div class="row m2">'), b = h.indexOf('<div class=row><div><label>المستلم</label>');
      if (a > 0 && b > a) h = h.slice(0, a) + h.slice(b);
    }
    return h;
  }
  function renderForm(keep) {
    const _y = keep ? window.scrollY : 0;
    const F = S.F, d = F.doc, dt = U.DOC_TYPES[d.doc_type] || {}; const T = Sheet.tpl(S.settings.template);
    const names = S.items.map(i => `<option value="${e(i.name)}">`).join('');
    const draftBar = '';   // من غير أي إشعار فوق الإذن
    const trashBar = (S.trashOpen && S.trashOpen === d.id) ? `<div class=card style="border:1.5px solid #F59E0B;background:#FFF8E7;margin:12px 14px 0"><div class=sm>الإذن ده في السلة. تقدر تعدله أو ترجّعه.</div><button class="btn sm" style="margin-top:6px" onclick="A.undel('documents','${d.id}')">استعادة الإذن</button></div>` : '';
    const _loc = d.doc_type === 'extwh' ? (U.exwhName(d.wo_type) || '') : '';
    setPage(top((d.isNew ? 'إذن جديد · ' : 'تعديل · ') + dt.ar + (_loc ? ' · ' + _loc : ''), 'كل حاجة تتعدل بعد الحفظ', 'A.closeDoc()') + `${draftBar}${trashBar}${Extras.banner()}${d.isNew && !(Extras.flags) ? `<div class=qrb style="margin:12px 14px 0" onclick="A.psFor('${d.doc_type}')"><i>${'<svg viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx=12 cy=13 r=3.5 /></svg>'}</i><span>املا الإذن من صورة الورقة</span></div>` : ''}
<div class=card><div class=row><div><label>رقم الإذن (NO)</label><input value="${e(d.doc_no)}" oninput="A.f('doc_no',this.value);A.chkNo()" ${d.doc_type === 'pr' ? '' : 'inputmode=numeric'}></div><div><label>السنة</label><input value="${e(d.doc_year)}" oninput="A.f('doc_year',this.value)" inputmode=numeric></div></div><div id=nodup></div>
<div class=row><div><label>رقم السيستم (تكتبه بنفسك)</label><input placeholder="اتركه فاضي" value="${e(d.sys_no || '')}" oninput="A.f('sys_no',this.value)"></div><div><label>التاريخ</label><input class="${Extras.fl('doc_date').trim()}" type=text inputmode=numeric placeholder="يوم/شهر/سنة" value="${e(U.fmtDate(d.doc_date))}" oninput="A.dateIn(this.value)" onchange="A.dateFix(this)" onblur="A.dateFix(this)"></div></div>
<label>الموقع</label><div class="sfld"><input id=siteinp class="${Extras.fl('site').trim()}" value="${e(d.site || '')}" placeholder="اكتب اسم الموقع أو دوس السهم" autocomplete=off oninput="A.siteType(this.value)" onfocus="A.siteOpen()"><span class="sfld-a" onclick="A.siteTog()">▾</span></div><div id=sitelist class=slist></div>
<label>${d.doc_type === 'return' ? 'من (العميل / الجهة)' : 'العميل'}</label><input class="${Extras.fl('customer').trim()}" value="${e(d.customer || '')}" oninput="A.f('customer',this.value)">
${d.doc_type === 'wo' ? '' : `<label>${d.doc_type === 'return' ? 'الى' : d.doc_type === 'pr' ? 'بيان (Description)' : 'بيان المعدة / العهدة'}</label><input class="${Extras.fl('eq_description').trim()}" value="${e(d.eq_description || '')}" oninput="A.f('eq_description',this.value)">`}</div>
<datalist id=inames>${names}</datalist>
<div class=card><div class=hd><b>البنود</b><span class=sm id=cnt>${F.lines.length} بند</span></div><div id=lines>${F.lines.map(lineHTML).join('')}</div>
${(d.doc_type === 'extwh' || String(d.warehouse_name || '').indexOf('خارجي') >= 0) ? `<button class="btn sm" onclick="A.pickStore('ext')">+ من المخزن الخارجي</button>` : `<button class="btn sm" onclick="A.pickStore('main')">+ من المخزن</button><button class="btn sm" onclick="A.pickStore('ext')">+ من المخزن الخارجي</button>`}<button class="btn sm sec" onclick="A.addLine()">+ بند يدوي</button><button class="btn sm sec" onclick="A.pasteLines()">لصق قائمة</button>
<div id=pastebox></div>
<div class=hd style="margin-top:8px"><span>الإجمالي</span><span class=mtot id=tot>${Sheet.totals(F.lines) || 0}</span></div><div class=sm id=words>${e(U.tafqeet(Sheet.totals(F.lines)))} فقط · قطعة لا غير</div></div>
${nameCard(d, T)}<div class=card><b>صورة الورقة الأصلية</b><div style="margin-top:6px">${d.photo_path ? `<img class=ph data-p="${e(d.photo_path)}">` : '<div class=sm>مفيش صورة</div>'}</div><input type=file accept="image/*" capture=environment style="margin-top:6px" onchange="A.docPhoto(this)"></div>
<button class=btn id=saveBtn onclick="A.saveDoc()">حفظ</button><button class="btn sec" onclick="A.backFromDoc()">رجوع</button>`, 'docs');
    try { setTimeout(() => { try { A.chkNo(); } catch (x) { } }, 30); } catch (x) { }
    if (keep) window.scrollTo(0, _y);
  }
  const prOther = l => !!l.prn || (l.pr && l.pr !== 'S.B' && l.pr !== 'W.H');
  const prCtl = (l, i) => `<div class=prc><select onchange="A.prSel(${i},this.value)"${prOther(l) ? ' style="visibility:hidden"' : ''}><option value="S.B"${!prOther(l) && l.pr !== 'W.H' ? ' selected' : ''}>S.B</option><option value="W.H"${!prOther(l) && l.pr === 'W.H' ? ' selected' : ''}>W.H</option><option value="N"${prOther(l) ? ' selected' : ''}>#</option></select>${prOther(l) ? `<input class=prn data-i=${i} inputmode=numeric placeholder="رقم" value="${e(l.pr || '')}" oninput="A.l(${i},'pr',this.value)"><button type=button class=prb onclick="A.prSel(${i},'S.B')">▾</button>` : ''}</div>`;
  A.prSel = (i, v) => { const l = S.F.lines[i]; if (v === 'N') { l.prn = true; l.pr = ''; } else { l.prn = false; l.pr = v; } renderForm(true); Draft.touch(); if (v === 'N') { const el = document.querySelector('.prn[data-i="' + i + '"]'); if (el) el.focus(); } };
  const MAINT_OPTS = ['MAINTENANCE', 'OPERATION'];
  // v649: ليبل خانة الاسم اللي تحت القايمة بيتغيّر مع اختيار عنوان الخانة
  const line2Lab = d => { const m = String(Sheet.mlabel(d) || '').trim(); return m ? m + ' - السطر الثاني اختياري' : 'السطر الثاني اختياري'; };
  // v649: ليبل الخانة اللي تحت القايمة بيتحدّث وهو بيكتب في «أخرى» من غير ما الشاشة تترسم تاني
  A.m2lab = v => { const el = document.getElementById('m2lab'); if (!el) return; const m = String(v || '').trim(); el.textContent = m ? m + ' - السطر الثاني اختياري' : 'السطر الثاني اختياري'; };
  const maintCtl = d => d.maint_custom
    ? `<div class=prc><select style="visibility:hidden"><option>${e(d.maint_label || '')}</option></select><input class=prn data-k=maint_label placeholder="اسم الخانة" value="${e(d.maint_label || '')}" oninput="A.f('maint_label',this.value);A.m2lab(this.value)"><button type=button class=prb onclick="A.maintSel('MAINTENANCE')">▾</button></div>`
    : `<div class=prc><select onchange="A.maintSel(this.value)" style="height:56px;box-sizing:border-box;width:100%;font-size:15px;padding-left:8px;padding-right:30px;-webkit-appearance:none;appearance:none;border:1px solid var(--line);border-radius:14px;background:#fff;color:inherit">${MAINT_OPTS.map(o => `<option${Sheet.mlabel(d) === o ? ' selected' : ''}>${o}</option>`).join('')}<option value="N">أخرى</option></select><button type=button class=prb style="pointer-events:none">▾</button></div>`;
  A.maintSel = v => { const d = S.F.doc; if (v === 'N') { d.maint_custom = true; d.maint_label = ''; } else { d.maint_custom = false; d.maint_label = v; } renderForm(true); Draft.touch(); if (v === 'N') { const el = document.querySelector('.prn[data-k=maint_label]'); if (el) el.focus(); } };
  const QTY_ORIG = (l, i) => `<div class=row><div class=prcell><label>P.R</label>${prCtl(l, i)}</div><div><label>عدد</label><input class="${Extras.fl('qty', i).trim()}" inputmode=decimal value="${e(l.qty == null ? '' : l.qty)}" oninput="A.l(${i},'qty',this.value)"></div><div><label>متر</label><input inputmode=decimal value="${e(l.meters || '')}" oninput="A.l(${i},'meters',this.value)"></div><div><label>ك/طن</label><input inputmode=decimal value="${e(l.tons || '')}" oninput="A.l(${i},'tons',this.value)"></div></div>
`;
  function qtyRow(l, i) {
    const t = S.F.doc.doc_type, Q = (lab, k, ex) => `<div><label>${lab}</label><input ${ex || 'inputmode=decimal'} class="${k === 'qty' ? Extras.fl('qty', i).trim() : ''}" value="${e(l[k] == null ? '' : l[k])}" oninput="A.l(${i},'${k}',this.value)"></div>`;
    if (t === 'wo') return `<div class=row>${Q('الكمية', 'qty')}${Q('الوحدة', 'unit', '')}<div><label>المنشأ</label><select onchange="A.l(${i},'origin',this.value)"><option value="">—</option><option${l.origin === 'CH' ? ' selected' : ''}>CH</option><option${l.origin === 'W' ? ' selected' : ''}>W</option></select></div></div><label>ملاحظات</label><input value="${e(l.notes || '')}" oninput="A.l(${i},'notes',this.value)">`;
    if (t === 'pr') return `<div class=row>${Q('عدد', 'qty')}${Q('متر', 'meters')}${Q('الخانة التالتة', 'tons')}</div>`;
    return QTY_ORIG(l, i);
  }
  function lineHTML(l, i) {
    return `<div class=line><span class=x onclick="A.delLine(${i})">✕</span><span class=sm>بند ${i + 1}</span>
<textarea rows=2 class="ldesc ${Extras.fl('description', i).trim()}" list=inames oninput="A.l(${i},'description',this.value)">${e(l.description)}</textarea><div class=dsug id="dsug${i}"></div>
${qtyRow(l, i)}
<div class="row snrow"><div><label>Serial Number</label><input value="${e(l.sn || '')}" oninput="A.l(${i},'sn',this.value)"></div><div><label>Part Number / Model Number</label><input value="${e(l.pn || '')}" oninput="A.l(${i},'pn',this.value)"></div></div>
<label style="display:flex;gap:6px;align-items:center"><input type=checkbox style="width:auto" ${l.struck ? 'checked' : ''} onchange="A.l(${i},'struck',this.checked)">بند مشطوب (يفضل ظاهر ومش بيتحسب)</label></div>`;
  }
  // v650: التاريخ معروض يوم/شهر/سنة (زي باقي الشاشات) والتخزين يفضل YYYY-MM-DD
  A.dateIn = v => {
    const d = S.F.doc; d.doc_date_txt = v;
    const iso = U.parseDate(v); if (iso) d.doc_date = iso;
    try { event.target.classList.remove('yl'); } catch (x) { }
    Extras.clr('doc_date'); Draft.touch();
  };
  // عند الخروج من الخانة: لو النص مفهوم بنظبطه على شكل يوم/شهر/سنة، ولو مش مفهوم بنرجّع التاريخ القديم
  A.dateFix = el => {
    try {
      const d = S.F.doc, v = (el && el.value != null) ? el.value : '';
      const iso = U.parseDate(v);
      if (iso) { d.doc_date = iso; d.doc_date_txt = ''; if (el) el.value = U.fmtDate(iso); }
      else if (String(v).trim()) { d.doc_date_txt = ''; if (el) el.value = U.fmtDate(d.doc_date); try { toast('التاريخ مش مفهوم — اكتبه يوم/شهر/سنة'); } catch (x) { } }
      else { d.doc_date = ''; if (el) el.value = ''; }
      Draft.touch();
    } catch (x) { }
  };
  A.f = (k, v) => { S.F.doc[k] = v; try { event.target.classList.remove('yl'); } catch (x) { } Extras.clr(k); Draft.touch(); };

  // ---------- المواقع (قايمة الشركة) ----------
  const SITE_SEED = [
    "SIGMA BASE",
    "SIGMA BASE قسم الصيانة",
    "SIGMA BASE قسم الكهرباء",
    "SIGMA BASE قسم الطلمبات",
    "SIGMA BASE قسم الانسترومنت",
    "SIGMA FREE ZONE",
    "SIGMA NESR 1",
    "SIGMA NESR 2",
    "SIGMA NESR 3",
    "SIGMA SAKR 1",
    "SIGMA - شركة سيجما مكتب المنشية",
    "الصخرة - The Rock",
    "سيجما للتوريدات - Sigma Supplies",
    "سيجما معرض الطلمبات المنشية - SIGMA PUMPS",
    "SIGMA BASE Maintenance - ورشة الصيانة سيجما بيز",
    "( AGIBA 54) عجيبة - مليحة (54)",
    "(AGIBA EMRY) عجيبة - إمري",
    "(ELALAMEN EAST ABU SANNAN) العلمين شرق أبو سنان",
    "KPC Rafeeqy - شركة خالدة تابع تنمية منطقة الرزاق",
    "WKN - WEST KANAYES N - غرب كنائس",
    "Norpetco 6 NRA - 6 نوربتكو",
    "NRQ X12 شركة خالدة منطقة الرزاق",
    "OMAN-OXY-اوكسي عمان",
    "PETRO SHAHD 3 - بتروشهد 3",
    "PetroSannan HG5 بتروسنان",
    "QAROUN BANI SWEIF/TMU0001 - قارون بني سويف",
    "ابو الغراديق DW3315",
    "ابو الغراديق X5 / ابو الغراديق X5-33",
    "الحمرا أويل - Elhamra Oil",
    "المنصوري الجهرا برج العرب للبترول (BORG ALARAB ALJAHRAA)",
    "بتروسنان العامة - PETRO SANNAN ELAMMA",
    "بتروسنان الغاز - PETRO SANNAN GAS",
    "بتروسنان كريمة 1 الزيت - PETRO SANNAN KARIMA 1 OIL",
    "خالدة - غرب كلابشة",
    "خالدة بريوني - Khalda Beruni",
    "خالدة تانجو -Khalda Tango",
    "شركة خالدة تابع تنمية منطقة الرزاق - لاديس",
    "شركة خالدة منطقة الرزاق - الرزاق(1)",
    "قارون بولت 12-1 Qarun bolt",
    "ABO ELgharadeq TMU 9",
    "قارون كرامة Karama Test Unit 0010",
    "KPC Test Unit 0010",
    "El-Hamra/2-1-2024/Job1-2024 Res (Moh.Fathy)",
    "Wepco/OPR#111-2022/Job2-2024 -Res (Mah.sobhy)",
    "TMU006/QPC- KPC/14 A(20)/Job3-2024- Res (Mah.sobhy)",
    "Frac chock/QPC 14 A(20)/Job4-2024- Res (Mah.sobhy)",
    "TAGOil/ TPEL-SO-006-23/JOb5-2024- Res (Moh.Fathy)",
    "Morocco MCF/20-4-2024/Job6-2024- Res (Moh.Hashem)",
    "El-Hamra/OPR#305/2024/Job8-2024 Res (Ah. Gamal)",
    "SDX / Oil – treatment/Job9-2024 Res (Moh.Hegazy)",
    "Alamein EAS-E1X/063-2023/Job10-2024 Res (Moh.Fathy)",
    "T.M.U007/Daleel-oman/Job11-2024 Res (Moh. Sheta)",
    "T.M.U002/NO. TPC 89-(23)/Job12-2024- Res (Mah.sobhy)",
    "RAZZAK/KPT 9-2009/Job13-2024 Res (Ah. Hamoda)",
    "Mahroussa/KPT 9-2009/Job 14-2024 Res (Moh.Fathy)",
    "Petroshahd/14-8-2024/Job15-2024 Res (Moh.Fathy)",
    "Zareef/TPC-95B(19)/Job 16-2024 Res (Moh.Fathy)",
    "WD K1X/ KPT 9-2009/ Job17-2024 Res (Moh.Fathy)",
    "Marina/MCO3-2024/Job18-2024 Res (Ah. Gamal)",
    "Aghar/TPC-95 B(19)/Job19-2024 Res (Moh.Fathy)",
    "Eshpetco/OP-6-24/job20-2024 RES(Moh-Fathy)",
    "Alamin EAS-Z / TPC-220 A(24) / Job21-2024 RES(Moh-Fathy)",
    "Petroshahd (SEP) / TPC-93 (23) / Job22-2024 RES (Moh-Fathy)",
    "Petroshahd (H.T) / TPC-93 (23) / Job23-2024 RES (Moh-Fathy)",
    "BOLT-113 / QPC 14 A (20) / Job24-2024 Res (Mah.sobhy)",
    "Libya / Mabruk Project/ Job25-2024 Res (Ah. Gamal)",
    "Tunisia (PGS) / DG-037 / Job26-2024) RES: (Mohamed Hashem)",
    "T.M.U 007 / 14 A (20)/ Job1-2025 RES:MAH:SOBHY-M.SHETA",
    "KSA(Petrojistik)/Compression Station/Job2-2025(under signature)RES:M.HASHEM",
    "El-Hamra(AEB#11)/OPR#305/2025/Job3-2025 RES:Mahmoud Fayez",
    "El-Hamra / TPC 126 A (22) / Job4-2025 (Ahmed Gaber)",
    "El-Hamra (YID#12) / OPR#305 / Job5-2025 (Mahmoud sobhy)",
    "Petroshahd / 9-3-2025 / Job6-2025 (Mahmoud sobhy)",
    "El-Hamra (YID#9) / OPR#305 / Job7-2025 (Mahmoud fayez)",
    "Fajr (PetroFarah)/TPC-95 B (19)/Job8-2025 (Moh-Fathy)",
    "Sultan S-1X / Khalda (ULPP) / Job9-2025",
    "AG Sag / Khalda (ULPP) / Job10-2025",
    "Petrofayoum / RIG 43 / Job11-2025 (Mahmoud sobhy)",
    "T.M.U 002 /Petrobel (16-7-2025)/ Job12-2025",
    "Libya / HWP ENERGY (Messla) / Job13-2025 Res (Ah. Gamal)",
    "PhPC (Glycol Treatment)/ops-25-2472/ job 14-2025 (محطه تحضير صقر 1 )(Mahmoud Sobhy)"
  ];
  const SITES_VER = 2;
  const siteN = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
  A.sites = () => {
    const st = S.settings;
    if (!Array.isArray(st.sites) || !st.sites.length) { st.sites = SITE_SEED.slice(); }
    // كل ما القايمة الأصلية تكبر: نضيف الناقص مرة واحدة بس (من غير ما نرجّع اللي انت مسحته بعد كده)
    if (st.sitesVer !== SITES_VER) {
      st.sitesVer = SITES_VER; let n = 0;
      SITE_SEED.forEach(x => { if (!st.sites.some(y => siteN(y) === siteN(x))) { st.sites.push(x); n++; } });
      if (n) DB.saveSettings(st).catch(() => { });
    }
    return st.sites;
  };
  A.siteMatch = t => { const n = siteN(t); if (!n) return ''; const a = A.sites(); let hit = a.find(x => siteN(x) === n); if (hit) return hit; hit = a.find(x => { const k = siteN(x); return k.length > 3 && (n.indexOf(k) >= 0 || k.indexOf(n) >= 0); }); return hit || ''; };
  A.siteClose = () => { const b = document.getElementById('sitelist'); if (b) { b.style.display = 'none'; b.innerHTML = ''; } };
  A.siteOff = () => { const st = S.settings; if (!Array.isArray(st.sitesOff)) st.sitesOff = []; return st.sitesOff; };
  A.siteIsOff = x => A.siteOff().indexOf(x) >= 0;
  // حفظ قايمة المواقع: مفيش رسالة غير بعد ما السيرفر يقبل، ولو رفض بنرجّع القايمة زي ما كانت
  const setSnap = () => JSON.stringify({ s: S.settings.sites || [], o: S.settings.sitesOff || [] });
  const setUndo = snap => () => { try { const j = JSON.parse(snap); S.settings.sites = j.s || []; S.settings.sitesOff = j.o || []; } catch (x) { } };
  const saveSet = async (okMsg, undo) => {
    const w0 = Date.now();   // v655: رسالة الحفظ من نتيجة الكتابة الفعلية
    try { await DB.saveSettings(S.settings); if (okMsg) toast(DB.saveMsg(w0, okMsg)); return true; }
    catch (e) {
      try { if (undo) undo(); } catch (x) { }
      toast('مش قادر يحفظ: ' + String((e && e.message) || e) + ' — التعديل اترجع زي ما كان', 8000);
      return false;
    }
  };
  A.siteToggle = async k => {
    const a = A.sites(), x = a[k]; if (!x) return;
    const snap = setSnap();
    const o = A.siteOff(), i = o.indexOf(x);
    if (i >= 0) o.splice(i, 1);
    else { o.push(x); if (S.F && S.F.doc && S.F.doc.site === x) { S.F.doc.site = ''; const inp = document.getElementById('siteinp'); if (inp) inp.value = ''; } }
    await saveSet('', setUndo(snap));
    A.siteList('');
  };
  A.siteList = q => {
    const box = document.getElementById('sitelist'); if (!box) return;
    const n = siteN(q), a = A.sites();
    const hits = n ? a.filter(x => siteN(x).indexOf(n) >= 0) : a;
    const rows = hits.map(x => { const k = a.indexOf(x), off = A.siteIsOff(x); return `<div class="srow${off ? ' off' : ''}"><span class=sn onclick="A.sitePick(${k})">${e(x)}</span><span class="so" onclick="A.siteToggle(${k})">${off ? '\u21ba' : '\u2298'}</span><span class=si onclick="A.siteEdit(${k})">\u270e</span><span class=sx onclick="A.siteDel(${k})">\u2715</span></div>`; }).join('');
    box.innerHTML = '<div class=sadd><input id=sitenew placeholder="موقع جديد" autocomplete=off><button type=button class="btn sm" onclick="A.siteAdd()">إضافة</button></div>' + (rows || '<div class=srow><span class=sm>مفيش موقع بالاسم ده — اكتبه فوق ودوس إضافة</span></div>') + '<div class=srst><span onclick="A.siteRestore()">رجّع المواقع الأصلية</span></div>';
    box.style.display = 'block';
  };
  A.siteOpen = () => { const el = document.getElementById('siteinp'); A.siteList(el ? el.value : ''); };
  A.siteTog = () => { const b = document.getElementById('sitelist'); if (b && b.style.display === 'block') { A.siteClose(); return; } A.siteList(''); };
  A.siteType = v => { S.F.doc.site = v; try { event.target.classList.remove('yl'); } catch (x) { } Extras.clr('site'); Draft.touch(); A.siteList(v); };
  A.sitePick = k => { const x = A.sites()[k]; if (!x) return; if (A.siteIsOff(x)) { try { toast('الموقع ده منتهي — مش بيتضاف لإذن جديد'); } catch (e) { } return; } S.F.doc.site = x; const el = document.getElementById('siteinp'); if (el) el.value = x; A.siteClose(); Draft.touch(); };
  A.siteAdd = async () => {
    const el = document.getElementById('sitenew'); const v = String((el && el.value) || '').replace(/\s+/g, ' ').trim(); if (!v) return;
    const snap = setSnap();
    const a = A.sites(); if (!a.some(x => siteN(x) === siteN(v))) a.push(v);
    const oo = A.siteOff(), oi = oo.indexOf(v); if (oi >= 0) oo.splice(oi, 1);
    S.F.doc.site = v; const inp = document.getElementById('siteinp'); if (inp) inp.value = v;
    await saveSet('اتضاف الموقع: ' + v, setUndo(snap));
    A.siteList(v);
  };
  A.siteEdit = async k => {
    const a = A.sites(), cur = a[k] || ''; if (!cur) return;
    const v = window.prompt('اسم الموقع', cur); if (v == null) return;
    const nv = String(v).replace(/\s+/g, ' ').trim(); if (!nv) return;
    const snap = setSnap();
    a[k] = nv; if (S.F.doc.site === cur) { S.F.doc.site = nv; const inp = document.getElementById('siteinp'); if (inp) inp.value = nv; }
    await saveSet('اتحفظ التعديل', setUndo(snap));
    A.siteList(nv);
  };
  A.siteDel = k => {
    const cur = A.sites()[k] || ''; if (!cur) return;
    A.askOnce('حذف موقع', 'هيتحذف «' + e(cur) + '» من القايمة نهائي.<br>لو العقد خلص بس عايزه يفضل مسجل، استخدم ⊘ بدل الحذف.', async () => {
      const snap = setSnap();
      const a = A.sites(), i = a.indexOf(cur); if (i >= 0) a.splice(i, 1);
      const o = A.siteOff(), oi = o.indexOf(cur); if (oi >= 0) o.splice(oi, 1);
      if (S.F && S.F.doc && S.F.doc.site === cur) { S.F.doc.site = ''; const inp = document.getElementById('siteinp'); if (inp) inp.value = ''; }
      await saveSet('اتشال الموقع', setUndo(snap)); A.siteList('');
    });
  };
  A.siteRestore = async () => {
    const a = A.sites(); let n = 0;
    const snap = setSnap();
    SITE_SEED.forEach(x => { if (!a.some(y => siteN(y) === siteN(x))) { a.push(x); n++; } });
    await saveSet(n ? 'رجّعت ' + n + ' موقع للقايمة' : 'القايمة كاملة أصلاً', setUndo(snap));
    A.siteList('');
  };
  A.l = (i, k, v) => { if (k === 'qty' && typeof v === 'string' && v.indexOf('-') >= 0) v = v.replace(/-/g, ''); S.F.lines[i][k] = v; if (k === 'description') { try { A.dsug(i, v); } catch (x) { } try { if (S.F.lines[i] && S.F.lines[i].ar0 && String(v || '').trim()) Extras.learnPair(S.F.lines[i].ar0, v); } catch (x) { } } try { event.target.classList.remove('yl'); } catch (x) { } Extras.clr(k, i); if (['qty', 'struck'].includes(k)) { const t = Sheet.totals(S.F.lines); $('#tot').textContent = t || 0; $('#words').textContent = U.tafqeet(t) + ' فقط · قطعة لا غير'; } Draft.touch(); };
  A.addLine = () => { S.F.lines.push(blankLine()); renderForm(); Draft.touch(); setTimeout(() => window.scrollTo(0, document.body.scrollHeight / 2), 50); };

  // اختيار البنود من المخزن (الرئيسي والخارجي) من جوه الإذن نفسه
  const PSN = r => { try { return (window.Equip && Equip.stockOf ? (Equip.stockOf(r) || []) : []).map(i => (S.item_ids || S.ids || []).filter(x => x.item_id === i.id && x.kind === 'SN').map(x => x.value)).reduce((a, b) => a.concat(b), []).filter(Boolean); } catch (x) { return []; } };
  const PDESC = r => String(r.descr || r.name_en || r.name_ar || '').trim();
  let PQ = '';

  // ---------- إذن بالسريال: اكتب/امسح السريال → نأكد المعدة → سلة → إذن واحد ----------
  const SNCK = 'sg_sn_cart', SNTK = 'sg_sn_type';
  const snCart = () => { try { const a = JSON.parse(localStorage.getItem(SNCK) || '[]'); return Array.isArray(a) ? a : []; } catch (x) { return []; } };
  const snCartSet = a => { try { localStorage.setItem(SNCK, JSON.stringify(a)); } catch (x) { } };
  const SNS = { q: '', last: null, type: 'delivery', none: false, multi: [] };
  const snN = v => String(v == null ? '' : v).toUpperCase().replace(/\s+/g, '');
  function snFind(q) {
    const n = snN(q); if (!n) return [];
    const out = [];
    (S.equip || []).forEach(r => {
      if (r.deleted_at) return;
      const sns = PSN(r);
      const hit = sns.filter(x => snN(x).indexOf(n) >= 0);
      // كمان البارت نمبر: المعدة اللي ملهاش سريال بتتلاقى بالـPN اللي على الملصق
      const pnHit = n.length >= 3 && snN(r.part_no || '').indexOf(n) >= 0;
      if (hit.length || pnHit) out.push({ k: 'eq', id: r.id, name: (r.name_ar || '') + (r.name_en ? ' - ' + r.name_en : ''), desc: PDESC(r), sn: hit[0] || '', pn: r.part_no || '', ph: r.photo_path || '', src: 'رئيسي' });
    });
    (S.items || []).forEach(i => {
      if (i.deleted_at) return;
      const ids = (S.ids || []).filter(x => x.item_id === i.id && x.kind === 'SN').map(x => x.value);
      const hit = ids.filter(x => snN(x).indexOf(n) >= 0);
      const pnHit = snN(i.part_no || '').indexOf(n) >= 0 && n.length >= 3;
      if (hit.length || pnHit) out.push({ k: 'it', id: i.id, name: i.name || '', desc: i.description || i.name || '', sn: hit[0] || '', pn: i.part_no || '', ph: i.photo_path || '', src: 'رئيسي' });
    });
    // v510: المخزن الخارجي كمان — نفس السريال/البارت، وكل نتيجة بيبان مصدرها (رئيسي / خارجي)
    try {
      const exs = (window.Extras && Extras.extItems) ? (Extras.extItems() || []) : [];
      exs.forEach(it => {
        if (!it || it.deleted_at) return;
        const ser = String(it.serial || '');
        const snHit = !!ser && snN(ser).indexOf(n) >= 0;
        const pnHit = n.length >= 3 && snN(it.part_no || it.model || '').indexOf(n) >= 0;
        if (snHit || pnHit) out.push({ k: 'ex', id: it.id, name: it.name_ar || '', name_en: it.name_en || '', desc: String(it.descr || it.name_en || it.name_ar || ''), sn: ser, pn: it.part_no || '', ph: it.photo_path || '', src: 'خارجي', site: String(it.site || '') });
      });
    } catch (x) { }
    return out.slice(0, 20);
  }
  const snIn = c => snCart().some(x => snN(x.sn || '') === snN(c.sn || '') && x.id === c.id);
  // v526: السريالات بتتسجل على البند للعرض بس — العداد حر ومش مربوط بعددها
  const snSers = x => {
    if (!x) return [];
    if (Array.isArray(x.sns)) return x.sns.map(v => String(v || '').trim()).filter(Boolean);
    const one = String(x.sn || '').trim();
    return one ? [one] : [];
  };
  const snIsSer = x => snSers(x).length > 0;
  // سريالات الصنف المتسجلة في النظام واللي لسه مش في السلة
  function snAvail(x) {
    if (!x) return [];
    const used = new Set();
    snCart().forEach(y => { if (y.id === x.id) snSers(y).forEach(v => used.add(snN(v))); });
    let all = [];
    try {
      if (x.k === 'eq') { const r = (S.equip || []).find(z => z.id === x.id); if (r) all = PSN(r); }
      else if (x.k === 'it') all = (S.ids || []).filter(z => z.item_id === x.id && z.kind === 'SN').map(z => z.value);
      else if (x.k === 'ex') { const it = (window.Extras && Extras.extItems ? (Extras.extItems() || []) : []).find(z => z && z.id === x.id); if (it && it.serial) all = [it.serial]; }
    } catch (e) { }
    return (all || []).filter(v => v && !used.has(snN(v)));
  }
  A.snLive = v => {
    const wasScan = !!SNS.scanOnce; SNS.scanOnce = false;
    SNS.q = v; SNS.none = false;
    const box = document.getElementById('snres'); if (!box) return;
    let res = snFind(v);
    // الباركود ساعات بيطلع كذا قيمة مع بعض (سريال، بارت، تاريخ) — بنجرب كل جزء لوحده
    if (!res.length && /[,;|\/\s]/.test(v)) {
      const toks = String(v).split(/[,;|\/\s]+/).filter(Boolean).sort((x, y) => y.length - x.length);
      for (const t of toks) { const r2 = snFind(t); if (r2.length) { res = r2; SNS.q = t; try { const i0 = document.getElementById('snsn'); if (i0) i0.value = t; } catch (e) { } break; } }
    }
    SNS.multi = res;
    SNS.none = !!(snN(v) && !res.length);
    // مسح باركود لصنف مش موجود → الفورم يفتح لوحده والبرنامج يقرا الاسم من نفس اللقطة
    if (wasScan && !res.length && snN(SNS.q)) { A.snNew(true); return; }
    box.innerHTML = !snN(v) ? '' : (res.length
      ? `<div class=card style="padding:8px 10px">${res.map((c, i) => `<div onclick="A.snPick(${i})" style="display:flex;align-items:center;gap:10px;padding:10px 4px;border-bottom:1px solid var(--line);cursor:pointer"><div style="flex:1;min-width:0"><b style="font-size:13.5px">${e(c.name)}</b><div class=sm style="font-size:11px;direction:ltr;text-align:right">${e(c.sn || c.pn || '')}</div><div style="margin-top:4px"><span class=chip style="margin:0;font-size:10.5px;padding:2px 8px;background:${c.src === 'خارجي' ? '#FFF3DC' : '#EEF2F7'};color:${c.src === 'خارجي' ? '#B26A00' : '#55606E'}">${e(c.src || 'رئيسي')}${c.site ? ' · ' + e(c.site) : ''}</span></div></div><span style="font-size:16px;color:#9AA6B2">‹</span></div>`).join('')}</div>`
      : `<div class=card><div class=sm style="text-align:center;padding:6px 0 10px">مفيش حاجة بالسريال/البارت ده في النظام</div><button class=btn style="margin:0" onclick="A.snNew(true)">سجّله كصنف جديد بالرقم ده</button></div>`);
  };
  A.snPick = i => { SNS.last = (SNS.multi || [])[i] || null; snPage(); };
  A.snOk = () => {
    const c = SNS.last; if (!c) return;
    if (snIn(c)) { toast('السريال ده في السلة خلاص'); return; }
    const a = snCart(); a.push(c); snCartSet(a);
    SNS.last = null; SNS.q = ''; toast('اتضافت للسلة ✓');
    snPage();
  };
  A.snDrop = i => { const a = snCart(); a.splice(i, 1); snCartSet(a); snPage(); };
  // v526: العداد حر — + و− شغالين دايمًا من غير أي سقف، وعدد البند في الإذن = الرقم اللي في العداد.
  // السريالات بتفضل زي ما هي (المتسجل بيظهر)، ولو العدد أكبر منها بيظهر سطر رمادي صغير تحت البند.
  A.snQty = (i, d) => {
    const a = snCart(); const x = a[i]; if (!x) return;
    let q = Math.max(1, parseInt(x.qty, 10) || 1);
    q = Math.min(999, Math.max(1, q + d));
    if (q === (parseInt(x.qty, 10) || 1)) return;
    x.qty = q; snCartSet(a);
    try {
      const el = document.getElementById('snq' + i); if (el) el.textContent = q;
      const hd = document.getElementById('snch'); if (hd) { const p = snCart().reduce((n, y) => n + Math.max(1, parseInt(y.qty, 10) || 1), 0); hd.textContent = a.length + ' بند' + (p > a.length ? ' · ' + p + ' قطعة' : ''); }
      const mn = document.getElementById('snm' + i);
      if (mn) { mn.style.color = q <= 1 ? '#C3CAD6' : '#0F1B2D'; mn.style.cursor = q <= 1 ? 'default' : 'pointer'; }
      const wn = document.getElementById('snw' + i);
      if (wn) { const n = snSers(x).length; wn.style.display = (n && q > n) ? 'block' : 'none'; if (n) wn.textContent = 'سريال ناقص — العدد ' + q + ' · المسجل ' + n; }
    } catch (x2) { snPage(); }
  };
  A.snTypeSel = v => { SNS.type = v; try { localStorage.setItem(SNTK, v); } catch (x) { } snPage(); };
  A.snLocSel = v => { SNS.loc = v; };
  A.snGo = () => {
    const a = snCart(); if (!a.length) { toast('السلة فاضية — امسح أو اكتب سريال الأول'); return; }
    let t = SNS.type || 'delivery';
    // المخازن الخارجية: لازم نعرف أي مخزن من الخمسة، وده بيتسجل في الإذن نفسه (wo_type)
    if (t === 'extwh') { const loc = SNS.loc || ((U.EXWH_LOCS || [])[0] || {}).code || ''; t = 'extwh.' + loc; }
    // v572: بند الإذن كان بياخد الوصف العربي (فلتر هواء) بدل الاسم الانجليزي.
    const ARRX = /[\u0600-\u06FF]/;
    const enOf = c => {
      const a1 = String(c.name || '').trim(), b1 = String(c.desc || '').trim(), e1 = String(c.name_en || '').trim();
      if (e1 && /[A-Za-z]/.test(e1) && !ARRX.test(e1)) return e1;
      const lat = v => /[A-Za-z]/.test(v) && !ARRX.test(v);
      if (lat(a1)) return a1;
      if (lat(b1)) return b1;
      return a1 || b1;
    };
    const lines = a.map(c => {
      const sers = snSers(c);
      return Object.assign(blankLine(), {
        description: enOf(c),
        sn: sers.length ? sers.join(' / ') : '',
        pn: c.pn || '',
        qty: Math.max(1, Math.min(999, parseInt(c.qty, 10) || 1))
      });
    });
    docForm(null, t, null).then(() => {
      if (!S.F || !S.F.doc) return;
      S.F.lines = lines.concat((S.F.lines || []).filter(l => (l.description || '').trim()));
      S.F.keep = true; renderForm(); Draft.touch();
      // نروح على مسار الإذن نفسه، وإلا أي تنقل يرجع لشاشة السريال ويضيّع الشغل
      const hh = '#/doc/new/' + t;
      if (location.hash !== hh) { try { location.hash = hh; } catch (x) { } }
      try { toast('اتفتح الإذن بـ ' + a.length + ' بند'); } catch (x) { }
    }).catch(() => { });
    snCartSet([]);
  };
  function snPage() {
    SNS.type = (() => { try { return localStorage.getItem(SNTK) || 'delivery'; } catch (x) { return 'delivery'; } })();
    const a = snCart();
    const c = SNS.last;
    const CAM = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>';
    const card = c ? `<div class=card>
      <span style="font-size:11px;font-weight:800;color:#8A5A00;background:#FFF1E0;display:inline-block;padding:4px 9px;border-radius:8px">آخر حاجة اتقرأت</span>
      <div style="display:flex;gap:11px;align-items:center;margin-top:10px"><div style="width:58px;height:58px;border-radius:14px;background:#EDEFF4;display:flex;align-items:center;justify-content:center;flex:none;overflow:hidden">${c.ph ? `<img data-p="${e(c.ph)}" style="width:100%;height:100%;object-fit:cover">` : '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9AA6B2" stroke-width="1.8"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>'}</div>
      <div style="flex:1;min-width:0"><b style="font-size:14.5px">${e(c.name)}</b><div class=sm style="font-size:11.5px;direction:ltr;text-align:right;margin-top:3px">${e(c.sn || c.pn || '')}</div></div></div>
      <div style="display:flex;gap:8px;margin-top:11px"><button class=btn style="margin:0;flex:1" onclick="A.snOk()">موافق ✓</button><button class="btn sec" style="margin:0;flex:1" onclick="A.snNo()">مش هي</button></div>
    </div>` : '';
    // v517: عداد كمية لكل بند في السلة (الرقم بيتحفظ في البند وينزل بيه الإذن)
    const pieces = a.reduce((n, x) => n + Math.max(1, parseInt(x.qty, 10) || 1), 0);
    const cart = `<div class=card style="padding:0;overflow:hidden">
      <div style="display:flex;align-items:center;padding:12px 14px;border-bottom:1px solid var(--line)"><b style="flex:1;font-size:14px">السلة</b><span class=sm id=snch style="margin:0">${a.length ? (a.length + ' بند' + (pieces > a.length ? ' · ' + pieces + ' قطعة' : '')) : 'فاضية'}</span></div>
      ${a.length ? a.map((x, i) => { const q = Math.max(1, parseInt(x.qty, 10) || 1); const ser = snIsSer(x), sers = snSers(x); return `<div style="display:flex;align-items:center;gap:9px;padding:11px 14px;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:0"><b style="font-size:13.5px">${e(x.name)}</b><div class=sm style="font-size:11px;direction:ltr;text-align:right;margin-top:2px">${e(sers.length > 1 ? (sers.length + ' سريال · ' + sers[0]) : (sers[0] || x.pn || ''))}</div>${(ser && q > sers.length) ? `<div id=snw${i} class=sm style="font-size:10.5px;color:#9AA6B2;margin-top:3px">سريال ناقص — العدد ${q} · المسجل ${sers.length}</div>` : `<div id=snw${i} class=sm style="font-size:10.5px;color:#9AA6B2;margin-top:3px;display:none"></div>`}</div><div style="display:flex;align-items:center;border:1px solid var(--line);border-radius:12px;background:#fff;flex:none;overflow:hidden"><span id=snp${i} onclick="A.snQty(${i},1)" style="width:30px;height:34px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:800;color:#0F1B2D;cursor:pointer">+</span><span id=snq${i} style="min-width:28px;text-align:center;font-size:14px;font-weight:800;color:#0F1B2D">${q}</span><span id=snm${i} onclick="A.snQty(${i},-1)" style="width:30px;height:34px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:800;color:${q <= 1 ? '#C3CAD6' : '#0F1B2D'};cursor:${q <= 1 ? 'default' : 'pointer'}">−</span></div><span onclick="A.snDrop(${i})" style="width:28px;height:28px;border-radius:9px;background:#F2F5FA;display:flex;align-items:center;justify-content:center;color:#C2410C;font-weight:800;cursor:pointer;flex:none">✕</span></div>`; }).join('')
        : '<div class=sm style="padding:18px 14px;text-align:center">اكتب السريال فوق أو امسحه بالكاميرا</div>'}
    </div>`;
    const opts = Object.entries(U.DOC_TYPES).map(([k, v]) => `<option value="${k}"${k === SNS.type ? ' selected' : ''}>${e(v.title || v.ar)}</option>`).join('');
    setPage(top('إذن بالسريال', 'اكتب السريال أو امسحه، ونأكد المعدة') +
      `<div style="padding:0 14px 4px"><div style="display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:11px 12px">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F1B2D" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input id=snsn value="${e(SNS.q)}" oninput="A.snLive(this.value)" onkeydown="if(event.key==='Enter'){A.snLive(this.value)}" placeholder="اكتب السريال أو PN..." style="flex:1;min-width:0;border:0;background:transparent;font-family:inherit;font-size:14px;font-weight:600;color:var(--tx);outline:none;text-align:right;padding:0">
        <div onclick="A.snScan()" style="width:40px;height:40px;border-radius:12px;background:#F59E0B;display:flex;align-items:center;justify-content:center;cursor:pointer">${CAM}</div>
      </div></div>
      <div id=snres style="padding:0 14px"></div>
      ${SNS.newF ? `<div style="padding:10px 14px 0"><div class=card>
        <div style="display:flex;align-items:center;gap:8px"><b style="flex:1;font-size:14px">صنف جديد</b>${SNS.reading ? '<span class=sm style="margin:0;color:#B45309;font-weight:800">بقرا الاسم من العلبة…</span>' : ''}</div>
        <label style="font-size:12px;font-weight:800;display:block;margin-top:10px">اسم الصنف (إنجليزي)</label>
        <input id=snname value="${e(SNS.newF.name)}" oninput="A.snNF('name',this.value)" dir=ltr style="width:100%;padding:13px;border:1px solid var(--line);border-radius:12px;background:var(--bg2);color:var(--tx);font-family:inherit;font-size:15px;margin-top:6px;text-align:left">
        <label style="font-size:12px;font-weight:800;display:block;margin-top:10px">الاسم بالعربي</label>
        <input id=sndesc value="${e(SNS.newF.desc)}" oninput="A.snNF('desc',this.value)" style="width:100%;padding:13px;border:1px solid var(--line);border-radius:12px;background:var(--bg2);color:var(--tx);font-family:inherit;font-size:15px;margin-top:6px">
        <label style="font-size:12px;font-weight:800;display:block;margin-top:10px">البارت / السريال</label>
        <input id=snpn value="${e(SNS.newF.pn)}" oninput="A.snNF('pn',this.value)" dir=ltr style="width:100%;padding:13px;border:1px solid var(--line);border-radius:12px;background:var(--bg2);color:var(--tx);font-family:inherit;font-size:15px;margin-top:6px;text-align:left">
        ${SNS.reading ? '' : '<label class="btn sec" style="margin:12px 0 0;display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;overflow:hidden">صوّر الملصق واملا الخانات<input type=file accept="image/*" capture="environment" onchange="A.snLabelPhoto(this)" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label>'}
        <div style="display:flex;gap:8px;margin-top:12px"><button class=btn style="margin:0;flex:1" onclick="A.snNewSave()">احفظ وضيف للسلة</button><button class="btn sec" style="margin:0;flex:1" onclick="A.snNewCancel()">إلغاء</button></div>
        ${(window.Vision && Vision.rawGet && Vision.rawGet()) ? '<div style="text-align:center;margin-top:10px"><span class=sm style="text-decoration:underline;cursor:pointer;font-size:11px;color:#6B7790" onclick="A.snCopyRaw()">انسخ آخر رد القراءة</span></div>' : ''}
      </div></div>` : ''}
      <div style="padding:10px 14px 0">${card}${cart}</div>
      <div style="padding:10px 14px 0"><div class=card style="padding:10px 12px"><label style="font-size:12px;font-weight:800">الفورم</label><select onchange="A.snTypeSel(this.value)" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--bg2);color:var(--tx);font-family:inherit;font-size:14px;font-weight:700;margin-top:6px">${opts}</select>
      ${SNS.type === 'extwh' ? `<label style="font-size:12px;font-weight:800;display:block;margin-top:10px">أي مخزن خارجي</label><select onchange="A.snLocSel(this.value)" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--bg2);color:var(--tx);font-family:inherit;font-size:14px;font-weight:700;margin-top:6px">${(U.EXWH_LOCS || []).map(l => `<option value="${l.code}"${l.code === (SNS.loc || ((U.EXWH_LOCS || [])[0] || {}).code) ? ' selected' : ''}>${e(l.ar)}</option>`).join('')}</select>` : ''}</div></div>
      <button class=btn style="margin:10px 14px 0" onclick="A.snGo()">كمّل الإذن${a.length ? ' (' + a.length + ')' : ''}</button><div style="height:110px"></div>`, 'docs');
    try { hydrate(); } catch (x) { }
    try { const i0 = document.getElementById('snsn'); if (i0 && SNS.q) { i0.focus(); } } catch (x) { }
  }
  A.snNo = () => { SNS.last = null; snPage(); };
  // v529: MAKHZAN AI بيفتح مسودة إذن من الكلام — نفس مسار «إذن بالسريال» بالظبط، ومسودة مش محفوظة.
  // ممنوع أي حفظ هنا: الحفظ زراره في شاشة الإذن بس.
  // v538: أوامر MAKHZAN AI على الإذن المفتوح — إضافة بند، حذف بند، تعديل كمية.
  // الكود بينفذ والتغيير بيظهر في الشاشة على طول، والحفظ لسه بضغطة كني.
  A.aiLine = function (op, name, qty) {
    try {
      if (!S.F || !S.F.lines) return { ok: false, why: 'مفيش إذن مفتوح' };
      const nm = String(name || '').trim();
      const qn = Math.max(1, Math.min(999, parseInt(qty, 10) || 1));
      if (op === 'add') {
        if (!nm) return { ok: false, why: 'مفيش اسم صنف' };
        const l = blankLine();
        l.description = nm; l.qty = qn;
        const empty = S.F.lines.findIndex(x => !String(x.description || '').trim());
        if (empty >= 0) S.F.lines[empty] = l; else S.F.lines.push(l);
        if (!S.F.lines.some(x => !String(x.description || '').trim())) S.F.lines.push(blankLine());
        renderForm(true); try { Draft.touch(); } catch (x) { }
        return { ok: true, qty: qn, n: S.F.lines.filter(x => String(x.description || '').trim()).length };
      }
      const key = U.norm(nm);
      let i = S.F.lines.findIndex(x => String(x.description || '').trim() && U.norm(x.description) === key);
      if (i < 0) i = S.F.lines.findIndex(x => String(x.description || '').trim() && key && U.norm(x.description).indexOf(key) >= 0);
      if (i < 0) return { ok: false, why: 'مفيش بند بالاسم ده في الإذن' };
      if (op === 'qty') {
        S.F.lines[i].qty = qn; renderForm(true); try { Draft.touch(); } catch (x) { }
        return { ok: true, qty: qn, name: S.F.lines[i].description };
      }
      if (op === 'del') {
        const n0 = S.F.lines[i].description;
        S.F.lines.splice(i, 1);
        if (!S.F.lines.length) S.F.lines.push(blankLine());
        renderForm(true); try { Draft.touch(); } catch (x) { }
        return { ok: true, name: n0 };
      }
      return { ok: false, why: 'أمر مش معروف' };
    } catch (x) { return { ok: false, why: String((x && x.message) || x) }; }
  };

  A.aiDraft = function (type, loc, lines, site, no) {
    const tp = String(type || 'delivery').split('.');
    let t = tp[0];
    if (t === 'extwh') t = 'extwh.' + (tp[1] || loc || ((U.EXWH_LOCS || [])[0] || {}).code || '');
    const ls = (lines || []).map(l => Object.assign(blankLine(), {
      description: l.description || l.name || '',
      sn: l.sn || '',
      pn: l.pn || '',
      qty: Math.max(1, Math.min(999, parseInt(l.qty, 10) || 1))
    })).filter(l => String(l.description || '').trim());
    docForm(null, t, null).then(() => {
      if (!S.F || !S.F.doc) return;
      // الموقع بيروح خانة «الموقع» نفسها (زي ما بيعمل بإيده) — والعميل يفضل فاضي
      if (site) S.F.doc.site = String(site);
      // v539: لو النوع المطلوب غير المسودة المفتوحة، بنحوّل المسودة للنوع الصح وبنحسب رقمه من جديد
      // (كانت المسودة القديمة بتفضل بنوعها ورقمها — فكان ممكن رقم قديم يتسرّب لإذن تاني)
      const wt = String(t).split('.'), wt0 = wt[0];
      if (String(S.F.doc.doc_type || '') !== wt0 || String(S.F.doc.wo_type || '') !== String(wt[1] || '')) {
        S.F.doc.doc_type = wt0;
        S.F.doc.wo_type = (wt0 === 'wo' || wt0 === 'extwh') ? wt[1] : undefined;
        S.F.doc.doc_no = '';
        S.F.orig = [];
      }
      // v539: رقم الإذن اللي كني قاله بالكلام — يتكتب زي ما هو، مش الرقم المقترح.
      // ولو مفيش رقم في كلامه، الرقم بيتحسب من جديد للنوع الحالي (عشان رقم مسودة قديمة ما يتسرّبش)
      if (no) S.F.doc.doc_no = String(no);
      else S.F.doc.doc_no = '';   // v650: مفيش رقم مقترح — محمد بيكتبه بنفسه
      // مسودة الشات بتحل محل أي مسودة قديمة لنفس النوع — البنود هي اللي في الأمر
      // مسودة بأمر من غير أصناف: الشاشة بتفتح ببند فاضي بدل ما نقول «مفيش بنود»
      S.F.lines = ls.length ? ls.concat([blankLine()]) : [blankLine()];
      S.F.keep = true; renderForm(); Draft.touch();
      const hh = '#/doc/new/' + t;
      if (location.hash !== hh) { try { location.hash = hh; } catch (x) { } }
      toast('مسودة إذن — راجعها واحفظها بنفسك');
    }).catch(() => { });
  };
  A.snPage = snPage;   // عشان الاختبار يقدر يرسم الشاشة من غير ما يفتحها من الأول
  // تسجيل صنف جديد بالرقم اللي اتقرا (باركود الشركة أو رقم مكتوب)
  // v431: الملصق بيرجع الاسم ورقم البارت في سطر واحد. الدالة دي بتفصلهم:
  // الاسم لوحده والبارت لوحده، من غير ما تلمس أي حاجة تانية.
  const PREF_RX = /(?:^|\s)(?:P\/?N|PART(?:\s*(?:NO|NUMBER))?|PART#|بارت|رقم\s*القطعة)\s*[:：\-]?\s*([A-Z0-9][A-Z0-9\/\.\-]{2,})/i;
  const TOKEN_RX = /^[A-Z0-9][A-Z0-9\/\.\-]{4,}$/i;
  function splitLabel(name, pn) {
    let nm = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    let p = String(pn == null ? '' : pn).replace(/\s+/g, ' ').trim();
    if (!p) {
      const m = PREF_RX.exec(nm);
      if (m) { p = m[1].trim(); nm = (nm.slice(0, m.index) + ' ' + nm.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
    }
    if (p) {
      const esc = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp('(^|\\s)' + esc + '(?=\\s|$)', 'i');
      const cut = nm.replace(rx, ' ').replace(/\s+/g, ' ').trim();
      if (cut) nm = cut;
    }
    if (!p && nm) {
      const toks = nm.split(' ');
      if (toks.length > 1) {
        let best = -1, bestLen = 0;
        for (let i = 0; i < toks.length; i++) {
          const t = toks[i].replace(/[(),;:]$/, '');
          if (!TOKEN_RX.test(t)) continue;
          const hasDigit = /\d/.test(t), hasAlpha = /[A-Z]/i.test(t), sep = /[-\/]/.test(t);
          const pureNum = hasDigit && !hasAlpha && !sep;
          if (!hasDigit || (!hasAlpha && !sep && t.length < 6)) continue;
          if (pureNum && t.length < 6) continue;
          if (t.length > bestLen) { best = i; bestLen = t.length; }
        }
        if (best >= 0) {
          const rest = toks.filter((x, i) => i !== best).join(' ').replace(/\s+/g, ' ').trim();
          if (rest) { p = toks[best].replace(/[(),;:]$/, ''); nm = rest; }
        }
      }
    }
    nm = nm.replace(/^(?:P\/?N|PART(?:\s*(?:NO|NUMBER))?|PART#|بارت)\s*[:：\-]?\s*/i, '').trim();
    return { name: nm, pn: p };
  }
  try { window.MZsplitLabel = splitLabel; } catch (x) { }

  // v434: الاسم العربي من قاموس مصطلحات المعدات (شغال أوفلاين). لو الكلمة مش في القاموس
  // ومفيش مفتاح قراءة مسجّل، الخانة تفضل فاضية من غير أي رسالة خطأ.
  const arFill = en => {
    const nm = String(en || '').trim();
    if (!nm) return '';
    let a = '';
    try { a = (window.QRar && QRar.of) ? QRar.of(nm) : ''; } catch (x) { a = ''; }
    if (a) return a;
    try {
      if (!window.Vision || !Vision.translateName || !Vision.key()) return '';
      if (navigator.onLine === false) return '';
      Vision.translateName(nm).then(ar => {
        ar = String(ar || '').trim();
        if (!ar || !SNS.newF || SNS.newF.desc) return;
        SNS.newF.desc = ar;
        try { const i = document.getElementById('sndesc'); if (i && !i.value) i.value = ar; } catch (x) { }
      }).catch(() => { });
    } catch (x) { }
    return '';
  };
  // v561: اسم الصنف الإنجليزي بيتستبدل بالكامل مع كل قراءة، ومفيش تكرار ولا لزق.
  // - أي جملة متكررة ورا بعض بتتشال (CAT OIL FILTER CAT OIL FILTER → CAT OIL FILTER)
  // - لو القراءة الجديدة نفس الموجود أو جزء منه، مفيش أي تغيير
  // - لو محمد كتب الاسم بإيده، القراءة بتظهر كاقتراح («استبدل») مش بتكتب فوقه
  // v571: السبب الجذري إن الاسم في شاشة «إذن بالسريال» بييجي من خانة name بتاعة الموديل
  // مباشرة (مش من nameFromLines)، فمكانش فيه أي حد بيمنع إن صنفين يتلزقوا في اسم واحد.
  // دلوقتي أي علامة تجارية تتكرر = صنف تاني بيبدأ، والاسم بيقف عندها.
  const NAME_BRANDS = /^(CAT|CATERPILLAR|PERKINS|CUMMINS|DONALDSON|CTP|FLEETGUARD|BOSCH|KSB|SCHNEIDER|GATES|SKF)$/;
  const dedupeName = v => {
    let t = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (!t) return '';
    let w = t.split(' ');
    const seen = {};
    for (let i = 0; i < w.length; i++) {
      const B = w[i].toUpperCase().replace(/[^A-Z]/g, '');
      if (!NAME_BRANDS.test(B)) continue;
      if (seen[B]) { w = w.slice(0, i); break; }   // CAT ... CAT = صنفين
      seen[B] = 1;
    }
    t = w.join(' ');
    for (let n = Math.min(6, Math.floor(w.length / 2)); n >= 2; n--) {
      for (let i = 0; i + 2 * n <= w.length; i++) {
        if (w.slice(i, i + n).join(' ') === w.slice(i + n, i + 2 * n).join(' ')) { w.splice(i + n, n); i--; }
      }
    }
    return w.slice(0, 8).join(' ').trim();
  };
  let NAME_TOUCH = false;
  const snSetName = v => {
    try {
      if (!SNS.newF) return;
      const inc = dedupeName(v); if (!inc) return;
      const cur = String(SNS.newF.name || '').trim();
      // v577: الشاشة بتقرا اكتر من مرة، والقراءة الاقصر كانت بتمسح الاسم الكامل
      // («CAT OIL FILTER» بتمسح «CAT HYDRAULIC OIL FILTER»). متكتبش فوق الاسم الا لو الجديد مش اقل كلمات.
      if (cur) {
        const wc = v => String(v || '').split(/\s+/).filter(Boolean).length;
        if (cur === inc || cur.indexOf(inc) >= 0) return;
        if (wc(inc) < wc(cur)) return;
      }
      if (NAME_TOUCH && cur) {                                        // مكتوب بإيده: اقتراح بس
        try { toast('الملصق قرا اسم تاني: ' + inc, 8000, 'استبدل', () => { SNS.newF.name = inc; NAME_TOUCH = false; try { snPage(); } catch (x) { } }); } catch (x) { }
        return;
      }
      SNS.newF.name = inc; NAME_TOUCH = false;                        // استبدال كامل، مش إضافة
      try { const i = document.getElementById('snname'); if (i) i.value = inc; } catch (x) { }
    } catch (x) { }
  };
  try { window.__snSetName = snSetName; } catch (x) { }
  // v431: بيملا خانات الصنف الجديد من اللي اتقرا من الملصق.
  // الاسم الإنجليزي لوحده، البارت في خانته لوحده، والعربي من القاموس لو موجود.
  function fillNewFromLabel(r) {
    if (!SNS.newF || !r) return;
    const sp = splitLabel(r.name, r.part_no);
    const pn = String(sp.pn || SNS.newF.pn || '').trim();
    if (pn) SNS.newF.pn = pn;
    const known = (lnameGet()[snN(pn)]) || '';
    if (sp.name) snSetName(sp.name);
    if (known) SNS.newF.desc = known;
    else if (sp.name && !SNS.newF.desc) SNS.newF.desc = arFill(sp.name);
  }

  A.snNew = auto => {
    // لو جاي من مسح ملصق، بناخد الاسم والبارت المفكوكين منه على طول
    const LB = SNS.label || {};
    // v431: السطر اللي اتقرا بيتقسم، الاسم لوحده والبارت لوحده
    const sp = splitLabel(LB.name, LB.pn);
    const lbName = sp.name, lbPn = sp.pn;
    const nm = lbName && !/^(?:PN|P\/N|PART|SN|S\/N|ZONE)\b/i.test(lbName) ? lbName : '';
    // البارت: اللي اتقرا من الملصق الأول، وبعده الكود الممسوح لو كان كود فعلاً (من غير مسافات)
    const rawQ = String(SNS.q || '').trim();
    const codeLike = rawQ && !/\s/.test(rawQ) ? rawQ : '';
    // v434: الاسم العربي في خانته تحت الإنجليزي — قاموس أوفلاين، ومفتاح القراءة احتياطي
    const known = (lbPn && lnameGet()[snN(lbPn)]) || '';
    SNS.newF = { name: '', pn: (lbPn || codeLike), desc: known || arFill(nm) }; NAME_TOUCH = false; if (nm) snSetName(nm);
    if (auto) { SNS.reading = true; snPage(); if (window.__snFrame) A.snReadFrame(); else SNS.reading = false; return; }
    snPage();
  };
  // يقرا الاسم والبارت من لقطة المسح نفسها
  // قاموس بيتعلم من محمد: البارت نمبر → الاسم العربي اللي هو كتبه
  const LNK = 'sg_lname';
  const lnameGet = () => { try { return JSON.parse(localStorage.getItem(LNK) || '{}') || {}; } catch (x) { return {}; } };
  const lnameSet = (pn, nm) => {
    const k = snN(pn); if (!k || !nm) return;
    try { const m = lnameGet(); m[k] = nm; localStorage.setItem(LNK, JSON.stringify(m)); } catch (x) { }
  };
  A.snReadFrame = () => guard(async () => {
    const d = window.__snFrame;
    if (!d || !window.Vision || !Vision.readLabel) { SNS.reading = false; snPage(); return; }
    if (!Vision.key()) { SNS.reading = false; toast('افتح «حسابي» وحط مفتاح القراءة مرة واحدة', 6000); snPage(); return; }
    try {
      const r = await Vision.readLabel(d);
      SNS.read = r;
      // v431: نفصل الاسم عن رقم البارت بدل ما السطر كله يتحط في الخانتين
      fillNewFromLabel(r);
    } catch (x) { try { toast('مقدرتش أقرا الاسم — اكتبه'); } catch (y) { } }
    SNS.reading = false; try { snPage(); } catch (y) { }
  });
  // v431: من شاشة مسح الكود، لو مفيش صنف مطابق: نفتح «صنف جديد» بالكود والملصق المقروء
  A.snFromCode = (code, openNew) => {
    const raw = String(code || '').trim();
    SNS.q = raw;
    SNS.scanOnce = !openNew;
    try { SNS.label = (window.QRtools && QRtools.parse) ? QRtools.parse(raw) : {}; } catch (x) { SNS.label = {}; }
    // v434: «سجّله كصنف جديد» بيفتح الخانات مليانة من تفصيل الملصق، من غير قراءة صورة
    if (openNew) {
      const L = SNS.label || {};
      SNS.q = String(L.pn || L.name || raw).trim();   // خانة البحث بالبارت، مش الملصق كله
      A.snNew(false);
    }
    A.go('#/sn');
    setTimeout(() => {
      try {
        const i = document.getElementById('snsn'); if (i) i.value = SNS.q;
        A.snLive(SNS.q);
      } catch (x) { }
    }, 250);
  };
  // v431: لو الكود مش متسجل، بيصوّر الملصق ويقراه ويملا الخانات، ومحمد يعدل ويحفظ
  A.snLabelPhoto = inp => guard(async () => {
    let url = '';
    try {
      const f = inp && inp.files && inp.files[0];
      if (!f) return;
      url = await new Promise((res, rej) => { const rd = new FileReader(); rd.onload = () => res(String(rd.result || '')); rd.onerror = rej; rd.readAsDataURL(f); });
    } catch (x) { toast('مقدرتش أقرا الصورة'); return; }
    finally { try { if (inp) inp.value = ''; } catch (x) { } }
    if (!url) return;
    if (!window.Vision || !Vision.readLabel) { toast('قراءة الملصق مش متاحة على النسخة دي'); return; }
    if (!Vision.key()) { toast('افتح «حسابي» وحط مفتاح القراءة مرة واحدة', 6000); return; }
    if (!SNS.newF) SNS.newF = { name: '', pn: '', desc: '' };
    SNS.reading = true; try { snPage(); } catch (x) { }
    try {
      const r = await Vision.readLabel(url);
      SNS.read = r;
      fillNewFromLabel(r);
      toast('اتقرا الملصق — راجعه واحفظ', 4000);
    } catch (x) { toast('مقدرتش أقرا الملصق — اكتب الخانات بنفسك'); }
    SNS.reading = false; try { snPage(); } catch (y) { }
  });
  // v563: تشخيص — ينسخ آخر رد خام من موديل القراءة (مع طول الصورة وأول البرومبت أو رسالة الخطأ)
  A.snCopyRaw = () => {
    let t = '';
    try { t = (window.Vision && Vision.rawText) ? Vision.rawText() : 'مفيش قراءة محفوظة'; } catch (x) { t = 'مفيش قراءة محفوظة'; }
    const done = () => { try { toast('اتنسخ — ابعته في الشات', 4000); } catch (x) { } };
    const fallback = () => {
      try {
        const ta = document.createElement('textarea'); ta.value = t;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand('copy'); ta.remove(); done();
      } catch (x) { try { toast('مقدرتش أنسخ — افتح الكونسول واكتب __rawRead()', 7000); } catch (y) { } }
    };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done).catch(fallback); return; } } catch (x) { }
    fallback();
  };
  try { window.__rawRead = () => (window.Vision && Vision.rawText ? Vision.rawText() : ''); } catch (x) { }
  A.snNewCancel = () => { SNS.newF = null; snPage(); };
  A.snNF = (k, v) => { if (SNS.newF) SNS.newF[k] = v; if (k === 'name') NAME_TOUCH = true; };
  A.snNewSave = () => guard(async () => {
    const f = SNS.newF || {};
    const nm = String(f.name || '').trim();
    if (!nm) { toast('اكتب اسم الصنف الأول'); return; }
    const it = { id: DB.uid(), name: nm, part_no: String(f.pn || '').trim(), description: String(f.desc || '').trim() || nm, item_type: '', model: '', size: '', created_at: DB.now ? DB.now() : undefined };
    // v629: رفض السيرفر ما يتقالش عليه «اتسجل» — بنوقف وبنقول السبب والفورم بيفضل زي ما هو
    const w0 = Date.now();   // v655: رسالة الحفظ من نتيجة الكتابة الفعلية
    try { await DB.saveMany('items', [it]); }
    catch (x) {
      try { toast('مش قادر أسجّل الصنف: ' + String((x && x.message) || x).slice(0, 90), 9000); } catch (y) { }
      return;
    }
    try { (S.items = S.items || []).push(it); } catch (x) { }
    // v434: موقع الملصق (ZONE 2 · S13-B2) بيتحفظ في خانة المكان بتاعة الصنف
    try {
      const LB = SNS.label || {}, loc = (window.QRtools && QRtools.loc) ? QRtools.loc(LB) : '';
      if (loc) {
        const row = { id: DB.uid(), item_id: it.id, kind: 'SHELF', value: loc };
        // بيتحط في الذاكرة على طول عشان كارت الصنف يوريه، وبعدين يتسجل على السيرفر
        try { (S.ids = S.ids || []).push(row); } catch (x) { }
        await DB.saveMany('item_ids', [row]);
      }
    } catch (x) { }
    const a = snCart(); a.push({ k: 'it', id: it.id, name: it.name, desc: it.description, sn: '', pn: it.part_no, ph: '' }); snCartSet(a);
    lnameSet(it.part_no, String(f.desc || '').trim() || nm);
    SNS.newF = null; SNS.q = ''; SNS.last = null;
    toast(DB.saveMsg(w0, 'اتسجل واتضاف للسلة ✓')); snPage();
  });
  // الكاميرا: بنفتح الماسح الموجود، وأول ما يقرا بنرجع للسريال ونبحث بيه على طول
  A.snScan = () => {
    // v561: زرار الكاميرا = «صنف جديد»: الخانات تتفضّى الأول (بتأكيد واحد بس لو فيها حاجة)،
    // وبعدين القراءة بتحط الاسم مرة واحدة في خانة فاضية. لو المستخدم قفل الكاميرا، الخانات زي ما هي.
    try {
      const f = SNS.newF || {};
      const has = String(f.name || '').trim() || String(f.desc || '').trim() || String(f.pn || '').trim();
      if (has) {
        if (!confirm('هتفضّي الخانات وتقرا صنف جديد — تكمل؟')) return;
        SNS.newF = { name: '', pn: '', desc: '' };
        NAME_TOUCH = false;
        try { ['snname', 'sndesc', 'snpn'].forEach(id => { const i = document.getElementById(id); if (i) i.value = ''; }); } catch (x) { }
        try { snPage(); } catch (x) { }
      }
    } catch (x) { }
    window.__snBack = t => {
      // الماسح بيرجّع الأجزاء المفكوكة (PN / الاسم / الرف) بدل النص كله
      const q = (t && typeof t === 'object') ? t : { raw: String(t || ''), pn: '', name: '', shelf: '', sn: '' };
      const key = String(q.pn || q.name || q.raw || '').trim();
      SNS.q = key; SNS.scanOnce = true;
      SNS.label = q;
      // نعبّي بيانات الصنف الجديد من الملصق
      try {
        if (SNS.newF) {
          if (q.pn && !SNS.newF.pn) SNS.newF.pn = q.pn;
          if (q.name) snSetName(q.name);
        }
      } catch (e) { }
      // لو الملصق فيه بارت أو اسم، ندوّر بيهم على طول ونقول له لقينا إيه
      try {
        const T = window.QRtools;
        if (T && (q.pn || q.name)) {
          const hits = T.find(q);
          if (hits.length === 1) {
            const r = hits[0].r, nm = (r.name_ar || r.name || r.name_en || '');
            const loc = (window.QRtools && QRtools.loc) ? QRtools.loc(q) : (q.shelf || '');
            const extra = (q.pn ? ' · ' + q.pn : '') + (loc ? ' · ' + loc : '');
            toast('لقيت: ' + nm + extra, 4000);
          } else if (!hits.length) {
            toast('مفيش صنف بالبارت ده — اكتبه أو سجّله جديد', 4000);
          }
        }
      } catch (e) { }
      A.go('#/sn');
      setTimeout(() => {
        try {
          const i = document.getElementById('snsn'); if (i) { i.value = SNS.q; A.snLive(SNS.q); }
          // مطابقة واحدة بس → تتضاف للسلة على طول، والاسم والبارت ظاهرين قدامه
          const m = SNS.multi || [];
          if (m.length === 1) { SNS.last = m[0]; A.snOk(); }
        } catch (x) { }
      }, 250);
    };
    A.go('#/qr');
  };

  // v629: البحث في شيت اختيار البنود (رئيسي + خارجي) بقى بنفس منطق بحث تبويب «خارجي» بالظبط:
  // نفس الحقول (الاسم/الكاتيجوري/الوصف/السريال/الموديل/رقم الشغل/الملاحظات/المقاسات) ونفس التطبيع العربي
  // (أ إ آ → ا، ى → ي، ة → ه، من غير تشكيل) — عشان سريال صنف الخارجي يتلاقى جوه الإذن زي ما بيتلاقى في التاب.
  const PK_DIMS_RX = /([0-9][0-9.,]*\s*[Xx×*]\s*[0-9][0-9.,]*(?:\s*[Xx×*]\s*[0-9][0-9.,]*)?)/;
  const pkDims = o => { try { const d = String((o && o.dims) || '').trim(); if (d) return d; const m = PK_DIMS_RX.exec(String((o && o.note) || '')); return m ? String(m[1]).replace(/\s+/g, ' ').trim() : ''; } catch (x) { return ''; } };
  const pkNorm = v => String(v == null ? '' : v).toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652]/g, '');
  // نص البحث لسطر في الشيت: الاسم + الوصف + السريالات + باقي حقول الصنف (زي exHay في الخارجي)
  // v634: سريال الصنف الخارجي (خانة واحدة) — بيستخدم في البحث وفي بند الإذن
  const extSns = r => { const s = String((r && r.serial) || '').trim(); return s ? [s] : []; };
  const pkHay = (name, d, sns, r) => pkNorm([name, d, (sns || []).join(' '), r && r.serial, r && r.category, r && r.function_text, r && r.model, r && r.job_no, r && r.note, r && r.part_no, pkDims(r)].filter(Boolean).join(' '));
  let EQ_REFRESHED = false;
  A.pickStore = (mode) => {
    PQ = '';
    // إذن المخازن الخارجية: البنود بتيجي من أصناف الخارجي بس، مش من المخزن الرئيسي
    const dd = (S.F && S.F.doc) || {};
    const isExtDoc = String(dd.doc_type || '') === 'extwh' || String(dd.warehouse_name || '').indexOf('خارجي') >= 0;
    // v510: زرارين — «+ من المخزن» (رئيسي) و«+ من المخزن الخارجي» (خارجي بس)
    const onlyExt = mode === 'ext' || isExtDoc;
    const mainOnly = mode === 'main' && !isExtDoc;
    // v512: القايمة بتبني نفسها من المصدر في أي وقت — عشان تتحدّث بعد التحميل من غير ما نقفل الشيت
    let list = [];
    const extSrc = () => (mainOnly || !(window.Extras && Extras.extItems)) ? [] : (Extras.extItems() || []);
    const build = () => {
      const eq = onlyExt ? [] : (S.equip || []).filter(r => !r.deleted_at);
      const ext = extSrc();
      const rows = [];
      eq.forEach(r => { const sns = PSN(r), nm = (r.name_ar || '') + (r.name_en ? ' - ' + r.name_en : ''), d = PDESC(r); rows.push({ kind: 'eq', r, name: nm, d, sns, hay: pkHay(nm, d, sns, r) }); });
      // v629: صنف الخارجي كان بيتحط بسريالات فاضية (sns: []) — فالسريال مكانش داخل نص البحث خالص
      // والبحث بالسريال جوه الإذن كان بيرجع «مفيش نتيجة». دلوقتي السريال (والباقي) داخل نص البحث.
      // v634: سريال الصنف الخارجي كان بيتحط فاضي (sns: []) فمكانش بينزل في بند الإذن — بقى بينزل
      ext.forEach(r => { const nm = r.name_ar || '', d = String(r.descr || r.name_en || r.name_ar || ''), sns = extSns(r); rows.push({ kind: 'ext', r, name: nm, d, sns, hay: pkHay(nm, d, sns, r) }); });
      list = rows; window.__PK = list; return list;
    };
    const card = (x) => {
      const r = x.r || {};
      // نفس دالة عرض صورة المعدة اللي في المخزن (مصدر واحد للحقيقة)
      const im = (window.Equip && Equip.img) ? Equip.img(r, 1, true)
        : r.photo_path ? `<img class=eqi ph data-p="${e(r.photo_path)}">`
          : '<div class="eqi eqn">لا توجد صورة</div>';
      return `<div class=eqc onclick="A.pickAdd(${list.indexOf(x)})">${im}<b>${e(x.name)}</b>${x.d && x.d !== x.name ? `<div class=sm style="font-size:11.5px;margin-top:2px" dir=ltr>${e(x.d.slice(0, 60))}</div>` : ''}<div style="margin-top:6px"><span class=chip style="margin:0;font-size:11.5px">+ ضيف البند</span></div></div>`;
    };
    let LOADING = false, LERR = '';
    const draw = () => {
      const el = document.getElementById('pklist');
      if (!el) return;
      if (LOADING) { el.innerHTML = '<div class="sm" style="padding:18px 2px;text-align:center">بيحمّل أصناف المخزن…</div>'; try { const c1 = document.getElementById('pkcnt'); if (c1) c1.textContent = '…'; } catch (x) { } return; }
      if (LERR) { el.innerHTML = '<div class=card style="margin:8px 0;padding:12px"><div class=sm style="text-align:center">' + e(LERR) + '</div><button class=btn style="margin:10px 0 0" onclick="A.pickRetry()">جرّب تاني</button></div>'; try { const c2 = document.getElementById('pkcnt'); if (c2) c2.textContent = ''; } catch (x) { } return; }
      const q = pkNorm(PQ.trim());
      const show = (q ? list.filter(x => (x.hay || pkHay(x.name, x.d, x.sns, x.r)).indexOf(q) >= 0) : list).slice(0, 5000);
      // v512: رقم حقيقي من القايمة نفسها — «٣٠٠ صنف» ولما يبحث «١٤ من ٣٠٠»
      try { const c0 = document.getElementById('pkcnt'); if (c0) c0.textContent = q ? (show.length + ' من ' + list.length) : (list.length + ' صنف'); } catch (x) { }
      // v513: كروت زي الخارجي بالظبط (نفس eqg/eqc) للرئيسي والخارجي
      el.innerHTML = show.length ? `<div class=eqg style="padding:2px 0">${show.map(card).join('')}</div>` : '<div class=sm style="padding:16px 2px">مفيش نتيجة.</div>';
      try { el.querySelectorAll('img[data-p]').forEach(im => { DB.photoLocal(im.dataset.p).then(u => { if (u) im.src = u; }).catch(() => { }); }); } catch (x) { }
    };
    const box = document.createElement('div');
    box.id = 'pksheet';
    box.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(15,27,45,.45);display:flex;align-items:flex-end';
    box.innerHTML = `<div style="background:#fff;width:100%;max-height:88vh;border-radius:18px 18px 0 0;padding:14px 16px 20px;box-sizing:border-box;display:flex;flex-direction:column"><div class=hd><b>${onlyExt ? 'ضيف من المخزن الخارجي' : 'ضيف من المخزن'}</b><span id=pkcnt class=sm style="margin-inline-start:8px;font-weight:800;color:#0F1B2D"></span><span class=sm style="cursor:pointer;margin-inline-start:auto" onclick="document.getElementById('pksheet').remove()">إغلاق ✕</span></div><input placeholder="ابحث بالاسم أو الوصف أو الـ SN" oninput="A.pickQ(this.value)" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--bg2);font-family:inherit;font-size:15px;margin:8px 0"><div id=pklist style="overflow:auto;flex:1"></div></div>`;
    document.body.appendChild(box);
    window.__PKDRAW = draw;
    // v512: لو المصدر فاضي وقت الفتح — بنحمّل الأول ونعرض «بيحمّل» بدل «مفيش أصناف»
    const load = (force) => {
      const empty = !list.length;
      // v512: مش بس لما تبقى فاضية — كمان لو لسه ما اتحمّلتش من السيرفر في الفتحة دي (القايمة القديمة بتقف عند ٢٠)
      const needMain = !onlyExt && (force || empty || !EQ_REFRESHED);
      const needExt = !mainOnly && (force || empty || !(window.Extras && Extras.extLoaded && Extras.extLoaded()));
      if (!needMain && !needExt) { build(); draw(); return; }
      if (empty) { LOADING = true; LERR = ''; draw(); }
      const jobs = [];
      if (needMain) jobs.push(Promise.resolve().then(() => (window.Equip && Equip.load) ? Equip.load() : null));
      if (needExt) jobs.push(Promise.resolve().then(() => (window.Extras && Extras.loadItems) ? Extras.loadItems() : null));
      const tmo = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000));
      Promise.race([Promise.all(jobs), tmo]).then(() => {
        LOADING = false; if (needMain) EQ_REFRESHED = true; build();
        if (!list.length) LERR = onlyExt ? 'مفيش أصناف في المخزن الخارجي لسه. ضيفهم من صفحة «خارجي».' : 'مفيش أصناف في المخزن.';
        draw();
      }).catch(() => { LOADING = false; LERR = 'مش قادر يحمّل أصناف المخزن. اتأكد من النت وجرّب تاني.'; draw(); });
    };
    A.pickRetry = () => { LERR = ''; load(true); };
    build(); draw();
    load(false);
  };
  A.pickQ = v => { PQ = v || ''; const el = document.getElementById('pklist'); if (!el) return; if (window.__PKDRAW) return window.__PKDRAW(); const q = pkNorm(PQ.trim()); const list = window.__PK || []; const show = (q ? list.filter(x => (x.hay || pkHay(x.name, x.d, x.sns, x.r)).indexOf(q) >= 0) : list).slice(0, 80); el.innerHTML = show.length ? show.map(x => `<div class=ln onclick="A.pickAdd(${list.indexOf(x)})" style="display:flex;gap:10px;align-items:center;padding:11px 2px;border-bottom:1px solid var(--line);cursor:pointer"><div style="flex:1;min-width:0"><b style="font-size:14px">${e(x.name)}</b>${x.d && x.d !== x.name ? `<div class=sm style="font-size:11.5px;margin-top:2px" dir=ltr>${e(x.d.slice(0, 70))}</div>` : ''}${x.sns.length ? `<div class=sm style="font-size:11px;margin-top:2px" dir=ltr>SN: ${e(x.sns.slice(0, 3).join(', '))}</div>` : ''}</div><span style="font-size:22px;color:#0F1B2D">+</span></div>`).join('') : '<div class=sm style="padding:16px 2px">مفيش نتيجة.</div>'; };
  A.pickAdd = idx => {
    const x = (window.__PK || [])[idx];
    if (!x) return;
    if (S.F.lines.length === 1 && !S.F.lines[0].description && !S.F.lines[0].sn) S.F.lines = [];
    const used = (S.F.lines || []).map(l => String(l.sn || ''));
    const sns = (x.sns || []).filter(s => used.indexOf(String(s)) < 0);
    // item_id مربوط بجدول items بس، فبنحطه لو الصنف موجود هناك فعلًا (مش id معدة أو صنف خارجي)
    const realItemId = (S.items || []).some(i => i.id === x.r.id) ? x.r.id : null;
    if (sns.length > 1) {
      sns.forEach(s => { const l = blankLine(); l.description = x.d || x.name; l.qty = 1; l.sn = s; l.item_id = realItemId; S.F.lines.push(l); });
      toast('اتضاف ' + sns.length + ' بند بالـ SN');
    } else {
      const l = blankLine(); l.description = x.d || x.name; l.qty = 1; l.sn = sns[0] || ''; l.item_id = realItemId;
      S.F.lines.push(l); toast('اتضاف ✓');
    }
    const box = document.getElementById('pksheet'); if (box) box.remove();
    renderForm(); Draft.touch();
  };
  A.delLine = i => {
    const ln = S.F.lines[i]; if (!ln) return;
    const nm = (ln.description || '').trim();
    askOnce('حذف البند', 'البند رقم ' + (i + 1) + (nm ? ' · ' + e(nm) : '') + '<br>سيُحذف من هذا الإذن فقط، ويمكنك التراجع فورًا.',
      () => { S.F.lines.splice(i, 1); if (!S.F.lines.length) S.F.lines.push(blankLine()); renderForm(true); Draft.touch();
        toast('تم حذف البند', 7000, 'تراجع', () => { S.F.lines.splice(i, 0, ln); renderForm(true); Draft.touch(); toast('تم استعادة البند'); }); });
  };
  A.pasteLines = () => { $('#pastebox').innerHTML = '<textarea id=pt rows=6 placeholder="كل سطر = بند (العدد بيبقى 1، تعدله بعد كده)"></textarea><button class="btn sm" onclick="A.doPaste()">أضف السطور</button>'; };
  A.doPaste = () => { const t = ($('#pt').value || '').split('\n').map(x => x.trim()).filter(Boolean); if (!t.length) return; if (S.F.lines.length === 1 && !S.F.lines[0].description) S.F.lines = []; t.forEach(x => { const l = blankLine(); l.description = x; S.F.lines.push(l); }); renderForm(true); Draft.touch(); };
  A.docPhoto = async inp => guard(async () => { const f = inp.files[0]; if (!f) return; const b = await U.resizeImage(f, 1600); S.F.doc.photo_path = await DB.uploadPhoto(b); renderForm(true); toast('الصورة اتحفظت'); });

  // ===== توحيد الوصف: منع إن نفس الصنف يتسجل بأسماء مختلفة =====
  const _bg = s => { const t = U.norm(s).replace(/[^0-9a-z\u0600-\u06FF]+/g, ' ').replace(/\s+/g, ' ').trim(); const o = []; for (let i = 0; i < t.length - 1; i++) o.push(t.slice(i, i + 2)); return o; };
  const simScore = (a, b) => { const A = _bg(a), B = _bg(b); if (!A.length || !B.length) return 0; const m = new Map(); A.forEach(x => m.set(x, (m.get(x) || 0) + 1)); let hit = 0; B.forEach(x => { const c = m.get(x) || 0; if (c > 0) { hit++; m.set(x, c - 1); } }); return (2 * hit) / (A.length + B.length); };
  const NEAR_MIN = 0.72;
  // قاموس المرادفات: نفس الكلمة اللي الناس بتكتبها بأشكال مختلفة (عربي/إنجليزي)
  const SYN = {
    'سيفتي': 'امان', 'safety': 'امان', 'امان': 'امان',
    'فالف': 'بلف', 'valve': 'بلف', 'صمام': 'بلف', 'بلف': 'بلف', 'بلفات': 'بلف',
    'كنترول': 'تحكم', 'control': 'تحكم', 'تحكم': 'تحكم',
    'جوان': 'جوان', 'جوانه': 'جوان', 'جاسكت': 'جوان', 'gasket': 'جوان',
    'كاوتش': 'كاوتش', 'رابر': 'كاوتش', 'rubber': 'كاوتش',
    'ماسوره': 'ماسوره', 'مواسير': 'ماسوره', 'بايب': 'ماسوره', 'pipe': 'ماسوره',
    'فلانشه': 'فلانشه', 'فلنجه': 'فلانشه', 'flange': 'فلانشه',
    'كوع': 'كوع', 'elbow': 'كوع',
    'نحاس': 'نحاس', 'copper': 'نحاس',
    'برنز': 'برنز', 'برونز': 'برنز', 'bronze': 'برنز',
    'ستانلس': 'ستانلس', 'استانلس': 'ستانلس', 'stainless': 'ستانلس',
    'بوصه': 'بوصه', 'انش': 'بوصه', 'inch': 'بوصه'
  };
  const STOPW = ['ال', 'و', 'في', 'من', 'علي', 'مع', 'او', 'الي', 'على'];
  const canon = s => {
    const out = new Set();
    String(U.norm(s)).split(/[^0-9a-z\u0600-\u06FF]+/).forEach(w => {
      if (!w || STOPW.indexOf(w) >= 0) return;
      const x = SYN[w] || SYN[w.replace(/^ال/, '')] || w.replace(/^ال/, '');
      if (x) out.add(x);
    });
    return out;
  };
  const nearItem = desc => {
    const d = String(desc || '').trim(); if (d.length < 3) return null;
    const dn = U.norm(d), cd = canon(d);
    let best = null, bs = 0;
    for (const it of (S.items || [])) {
      const nm = it.name || ''; if (!nm) continue;
      if (U.norm(nm) === dn) return { item: it, score: 1, exact: true };
      let sc = simScore(d, nm);
      const ci = canon(nm + ' ' + (it.item_type || ''));
      if (cd.size >= 2 && ci.size >= 2) {
        let sub = true, hit = 0;
        cd.forEach(t => { if (ci.has(t)) hit++; else sub = false; });
        const jac = hit / (cd.size + ci.size - hit);
        if (sub) sc = Math.max(sc, 0.8 + 0.2 * (hit / Math.max(cd.size, ci.size)));
        else if (jac >= 0.6) sc = Math.max(sc, 0.72 + 0.2 * jac);
      }
      if (sc > bs) { bs = sc; best = it; }
    }
    return (best && bs >= NEAR_MIN) ? { item: best, score: Math.min(bs, 1), exact: false } : null;
  };
  // مفيش خروج من غير رصيد: الرصيد = الدخول والمرتجع ناقص الصرف والعهدة والتسليم والفك
  const OUT_TYPES = ['delivery', 'custody', 'site', 'disassembly'];
  const isOutDoc = t => OUT_TYPES.indexOf(String(t)) >= 0;
  // نفس دالة الرصيد اللي الكارت والجرد بيستخدموها — مفيش حساب تاني هنا (v435)
  const itemOf = id => (S.items || []).find(x => x.id === id) || (S.equip || []).find(x => x.id === id) || null;
  const keyForLine = l => {
    const it = l.item_id ? itemOf(l.item_id) : null;
    const k = Extras.keyOf(it, (it && it.name_ar) ? Extras.relatedItems(it) : []);
    if (l.item_id) k.ids.add(l.item_id);
    const nm = U.norm(l.description); if (nm && nm.length >= 3) k.names.add(nm);
    if (l.sn) k.sns.add(U.norm(l.sn));
    return k;
  };
  const itemStock = (itemId, name, skipDocId) => {
    const it = itemId ? itemOf(itemId) : null;
    const k = Extras.keyOf(it, (it && it.name_ar) ? Extras.relatedItems(it) : []);
    if (itemId) k.ids.add(itemId);
    const nm = U.norm(name); if (nm && nm.length >= 3) k.names.add(nm);
    return Extras.balance(k, skipDocId ? { skipDoc: skipDocId } : null).net;
  };
  // بيرجّع الأصناف اللي رصيدها هيطلع بالسالب لو الحفظ أو الحذف ده حصل
  const negAfter = (docType, ls, skipDoc, deleting) => {
    const bad = [], seen = new Set();
    const pend = deleting ? [] : (ls || []).map(l => ({ doc_type: docType, description: l.description, qty: l.qty, sn: l.sn, item_id: l.item_id, struck: !!l.struck }));
    for (const l of (ls || [])) {
      if (l.struck || (!((l.description || '').trim()) && !l.sn)) continue;
      const k = keyForLine(l);
      const tag = [...k.ids].join(',') + '§' + [...k.names].join(',') + '§' + [...k.sns].join(',');
      if (seen.has(tag)) continue; seen.add(tag);
      const before = Extras.balance(k).net;
      const after = Extras.balance(k, { skipDoc: skipDoc, pending: pend }).net;
      if (after < 0 && after < before) bad.push({ name: String(l.description || l.sn || '').trim(), net: after });
    }
    return bad;
  };
  // زرار الحفظ بيقفل لحد ما الكتابة تخلص (نفس الزرار، من غير أي تغيير في الشكل)
  const saveBtnBusy = on => { try { const b = document.getElementById('saveBtn'); if (b) b.disabled = !!on; } catch (x) { } };
  // v515: رقم الإذن فريد على كل الأنواع (المحذوف في السلة مش بياخد الرقم)
  const noNorm = v => String(v == null ? '' : v).trim();
  // v633: الرقم بيتفحص في الشاشة + الكاش المحلي + طابور الرفع.
  // أوفلاين الإذن بيتحفظ في الطابور والكاش مش في السيرفر، فكان ممكن يتعمل إذنين بنفس الرقم
  // والسيرفر يرفض التاني بعد ما النت يرجع.
  function docsAllForNo() {
    const out = [], seen = new Set();
    const add = r => { if (!r || !r.id || seen.has(r.id)) return; seen.add(r.id); out.push(r); };
    (S.docs || []).forEach(add);
    try { ((window.DB && DB.cache) ? DB.cache('documents') : []).forEach(add); } catch (x) { }
    try {
      const q = JSON.parse(localStorage.getItem('sg_q') || '[]');
      (Array.isArray(q) ? q : []).forEach(op => {
        if (!op || op.t !== 'documents') return;
        if (op.row && op.row.id) add(op.row);
        else if (op.rows && op.rows.length) op.rows.forEach(add);
      });
    } catch (x) { }
    return out;
  }
  function noDup(no, selfId) {
    const n = noNorm(no); if (!n) return null;
    const list = docsAllForNo().filter(d => !d.deleted_at && d.id !== selfId && noNorm(d.doc_no) === n);
    return list.length ? list[0] : null;
  }
  function noFree(no, selfId) {
    const digits = String(no == null ? '' : no).replace(/[^\d]/g, '');
    if (!digits) return '';
    let x = parseInt(digits, 10) || 0;
    // v633: قايمة الأرقام المتاخدة بتتحسب مرة واحدة بدل ٥٠٠٠ مرة (كانت بتخلي الحفظ بطيء)
    const used = new Set();
    docsAllForNo().forEach(d => { if (!d.deleted_at && d.id !== selfId) used.add(noNorm(d.doc_no)); });
    for (let i = 0; i < 5000; i++) { x++; const s = String(x); if (!used.has(s)) return s; }
    return '';
  }
  A.chkNo = () => {
    const box = document.getElementById('nodup'); if (!box) return;
    const F = S.F; if (!F || !F.doc) { box.innerHTML = ''; return; }
    const d = F.doc, hit = noDup(d.doc_no, d.id);
    const sb = document.getElementById('saveBtn');
    if (!hit) { box.innerHTML = ''; try { if (sb) sb.disabled = false; } catch (x) { } return; }
    const dt = (U.DOC_TYPES && U.DOC_TYPES[hit.doc_type]) || {};
    const free = noFree(d.doc_no, d.id);
    box.innerHTML = '<div class="card" style="margin-top:8px;border:1.5px solid #F59E0B;background:#FFF8E7;padding:10px 12px">'
      + '<div style="font-weight:800;font-size:13.5px;color:#B45309">الرقم ده مش متاح — معمول بيه إذن قبل كده</div>'
      + '<div class="sm" style="margin-top:4px">' + e(dt.title || dt.ar || 'إذن') + (hit.doc_date ? ' · ' + e(U.fmtDate(hit.doc_date)) : '') + (hit.doc_year ? ' · ' + e(String(hit.doc_year)) : '') + '</div>'
      + (free ? '<button class="btn sm" style="margin-top:8px" onclick="A.useNo(\'' + free + '\')">استخدم الرقم ' + e(free) + '</button>' : '')
      + '</div>';
    try { if (sb) sb.disabled = true; } catch (x) { }
  };
  A.useNo = v => { try { S.F.doc.doc_no = String(v); renderForm(true); } catch (x) { } try { A.chkNo(); } catch (x) { } };
  A.saveDoc = () => guard(async () => {
    const F = S.F, d = Object.assign({}, F.doc); const isNew = !!d.isNew; delete d.isNew; const dk = Draft.key(F);
    if (d.doc_date_txt) { const _iso = U.parseDate(d.doc_date_txt); if (_iso) d.doc_date = _iso; }
    delete d.doc_date_txt;
    d.doc_year = parseInt(d.doc_year) || new Date().getFullYear(); d.doc_no = String(d.doc_no || '').trim();
    // v651: مفيش حفظ من غير رقم — مفيش حوار «تحفظه كمسودة بدون رقم؟» خالص
    if (!d.doc_no) {
      alert('اكتب رقم الإذن الأول.');
      try { const _el = document.querySelector('input[oninput*="doc_no"]'); if (_el) _el.focus(); } catch (x) { }
      return;
    }
    else { const _dup = noDup(d.doc_no, d.id); if (_dup) { try { A.chkNo(); } catch (x) { } const _t = ((U.DOC_TYPES && U.DOC_TYPES[_dup.doc_type]) || {}).title || 'إذن'; alert('الرقم ده مش متاح — معمول بيه إذن قبل كده\n' + _t + (_dup.doc_date ? ' · ' + U.fmtDate(_dup.doc_date) : '')); return; } }
    const lines = F.lines.filter(l => (l.description || '').trim() || l.sn);
    if (!lines.length) return alert('ضيف بند واحد على الأقل.');
    const nameMap = new Map((S.items || []).map(i => [U.norm(i.name), i.id]));
    // (١) الاسم المطابق بالظبط بيتوصل بصنفه في السجل على طول
    lines.forEach(l => { if (!l.item_id && l.description) { const id = nameMap.get(U.norm(l.description)); if (id) l.item_id = id; } });
    // (٢) الاسم القريب من صنف موجود: بنسأله قبل ما يتعمل صنف جديد مكرر
    for (const l of lines) {
      if (l.item_id || !(l.description || '').trim()) continue;
      const near = nearItem(l.description);
      if (!near || near.exact) continue;
      const pct = Math.round(near.score * 100);
      if (confirm('«' + String(l.description).trim() + '» قريب من الصنف الموجود «' + near.item.name + '» (تشابه ' + pct + '%).\n\nأربط البند بالصنف الموجود من غير ما أغيّر الاسم اللي مكتوب؟')) {
        // v450: ربط بس. النص اللي اتقرى أو اتكتب بيفضل زي ما هو — مش بنحط اسم الصنف الإنجليزي مكانه
        l.item_id = near.item.id;
      }
    }
    // (٣) العدد لازم يكون رقم موجب
    const badQty = [];
    for (const l of lines) {
      if (!((l.description || '').trim() || l.sn)) continue;
      const q = U.num(l.qty);
      if (q == null) { if (String(l.qty == null ? '' : l.qty).trim() !== '') badQty.push('• ' + String(l.description || l.sn).trim() + ' — العدد «' + l.qty + '» مش رقم'); continue; }
      if (q < 0) badQty.push('• ' + String(l.description || l.sn).trim() + ' — العدد بالسالب (' + q + ')');
      else if (!(q > 0)) badQty.push('• ' + String(l.description || l.sn).trim() + ' — العدد ناقص، اكتبه');
    }
    if (badQty.length) { alert('العدد لازم يكون رقم موجب:\n\n' + badQty.join('\n')); return; }
    // (٤) أي حركة تطلع الرصيد بالسالب بتتوقف: صرف، أو تعديل/شطب إذن دخول أو مرتجع (v435)
    const neg = negAfter(d.doc_type, lines, d.id, false);
    if (neg.length) {
      alert((isOutDoc(d.doc_type) ? 'مش هينفع تصرف أكتر من الرصيد:' : 'مش هينفع تحفظ: الرصيد هيطلع بالسالب:') + '\n\n' + neg.map(x => '• ' + x.name + ' — هيبقى ' + x.net).join('\n') + '\n\n' + (isOutDoc(d.doc_type) ? 'اعمل إذن دخول الأول، أو قلّل العدد.' : 'الإذن ده هو اللي بيسجل الدخول اللي بيغطي الصرف المسجل. سجّل دخول بديل الأول، أو رجّع العدد زي ما كان.'));
      return;
    }
    const same = S.docs.filter(x => x.id !== d.id && x.doc_type === d.doc_type && (x.wo_type || '') === (d.wo_type || '') && x.doc_no === d.doc_no && x.doc_year === d.doc_year && d.doc_no);
    if (same.length) {
      const maxRev = Math.max.apply(null, same.map(x => x.revision || 1).concat([d.revision || 1]));
      if (!confirm(`الرقم ${d.doc_no}/${d.doc_year} موجود قبل كده.\nتحفظه كمراجعة ${maxRev + 1} (القديم يفضل محفوظ)؟`)) return;
      if (isNew || d.revision <= maxRev) d.revision = maxRev + 1;
    }
    d.total_qty = Sheet.totals(lines);
    // سجل العمليات: مين أنشأ ومين آخر واحد عدّل (أعمدة جديدة nullable، ولو الجدول لسه مفيهاش بنحفظ عادي)
    const me = { id: (DB.user && DB.user.id) || null, name: ownerName() };
    if (isNew) { d.created_by = d.created_by || me.id; d.created_by_name = d.created_by_name || me.name; }
    // v656: بنمسك وقت آخر تعديل *قبل* ما نكتب الوقت الجديد — ده اللي قفل التعارض بيقارن بيه
    const __baseUpd = d.updated_at;
    d.updated_by = me.id; d.updated_by_name = me.name; d.updated_at = new Date().toISOString();
    const rows = lines.map((l, i) => ({ id: l.id, document_id: d.id, line_no: i + 1, pr: l.pr == null ? 'S.B' : l.pr, description: l.description, qty: U.num(l.qty), meters: U.num(l.meters), tons: U.num(l.tons), sn: l.sn || null, pn: l.pn || null, struck: !!l.struck, item_id: l.item_id || nameMap.get(U.norm(l.description)) || null, parent_line_id: l.parent_line_id || null })).map((r, k) => { const l = lines[k]; if (l.unit) r.unit = l.unit; if (l.origin) r.origin = l.origin; if (l.notes) r.notes = l.notes; return r; });
    delete d.created_at;
    const AUDF = ['created_by', 'created_by_name', 'updated_by', 'updated_by_name', 'updated_at'];
    const noAudit = () => { try { return localStorage.getItem('no_audit') === '1'; } catch (x) { return false; } };
    if (noAudit()) AUDF.forEach(k => { delete d[k]; });
    const keep = new Set(rows.map(r => r.id));
    const gone = F.orig.filter(oid => !keep.has(oid));
    const dRow = Object.assign({}, d, { created_at: d.created_at || new Date().toISOString() });
    const dSend = Object.assign({}, d);
    const writeAll = async () => {
      // v450: الإذن الأول وبعده بنوده — مش مع بعض.
      // قبل كده كانوا بيتبعتوا في نفس اللحظة، فساعات البنود توصل قبل الإذن نفسه والسيرفر يرفضها
      // (foreign key على document_id) ويقول «فيه بند مش موجود في المخزن». الضغطة التانية كانت بتنجح
      // لأن الإذن بقى موجود. الترتيب ده بيشيل السبب من أصله.
      await DB.save('documents', dSend, { isNew: isNew });
      await DB.saveMany('document_lines', rows);
      if (gone.length) await Promise.all(gone.map(oid => DB.remove('document_lines', oid)));
    };
    // الحفظ ما بيقولش «اتحفظ» غير بعد ما الكتابة تخلص: يا نجحت على السيرفر، يا استنت في الطابور، يا اترفضت.
    const q0 = Date.now();   // v655: وقت بداية الحفظ — رسالة الحفظ بتتقرأ من نتيجة الكتابة الفعلية
    // v432: المسودة تتشال قبل ما نستنى السيرفر — لو البرنامج اتقفل أو النت قطع في نص الحفظ،
    // الإذن يكون اتسجل والمسودة ما ترجعش تظهر تاني. ولو الحفظ ما تمّش بنرجّعها (في finally تحت).
    try { Draft.clear(dk); } catch (x) { }
    let settled = false;   // الإذن اتسجل فعلاً (على الموبايل في الطابور، أو على السيرفر)
    saveBtnBusy(true);
    // v450: الحفظ بقى فوري. الإذن وبنوده بيتسجلوا على الموبايل ويتحطوا في طابور الرفع في نفس اللحظة،
    // والشاشة بتروح للمعاينة على طول — من غير انتظار للشبكة ومن غير «النت بطيء… لسه بيحاول».
    // الرفع بيحصل في الخلفية: دلوقتي لو النت شغال، وأول ما يرجع لو مش شغال.
    // والبند ما بيتشالش من الطابور غير لما السيرفر يقبله فعلاً، فمفيش حفظ بيضيع.
    // v657: منع تعديل نفس الإذن من جهازين — بنقارن وقت آخر تعديل على السيرفر
    // بالوقت اللي الإذن اتفتح بيه. لو اتغيّر يبقى حد تاني عدّله بعدك.
    // أي فشل في الفحص (نت/سيرفر/مهلة) = الحفظ يكمّل عادي، مفيش رفض.
    if (!isNew && window.MZLock && window.MZFlags && MZFlags.on('optimistic_lock')) {
      try {
        const chk = await MZLock.checkBeforeSave(dSend, __baseUpd);
        if (chk && chk.conflict) {
          let when = '';
          try { if (chk.srvUpdatedAt) when = ' (آخر تعديل: ' + new Date(chk.srvUpdatedAt).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) + ')'; } catch (x) { }
          const open = confirm('الإذن ده اتعدل من جهاز تاني بعد ما فتحته' + when + '.\n\nلو حفظت نسختي، التعديل التاني هيتكتب فوقه.\n\nموافق = احفظ نسختي\nإلغاء = افتح الأحدث الأول (شغلك هيتحفظ كمسودة)');
          if (!open) { saveBtnBusy(false); if (S.F) { try { Draft.save(); } catch (x) { } } A.go('#/doc/' + d.id); return; }
        }
        if (chk && chk.rev != null) dSend.rev = chk.rev;
      } catch (x) { }
    }
    try {
      if (isNew && !dSend.doc_key) { const k = DB.docKey(dSend); if (k) dSend.doc_key = k; }
      settled = DB.queueSave('documents', dSend, rows, gone) !== false;
    } catch (e0) { settled = false; }
    if (!settled) {
      // مفيش طابور (مساحة الموبايل خلصت أو خطأ): بنكتب على السيرفر ونستنى، زي الأول بالظبط
      try {
        try { await writeAll(); settled = true; }
        catch (e1) {
          // الجدول لسه مفيهوش الأعمدة الجديدة: نحفظ من غيرها بدل ما الحفظ يفشل (وبنفتكرها عشان ما نكررهاش كل حفظ)
          const m1 = String((e1 && e1.message) || '');
          if (!noAudit() && (/عمود/.test(m1) || /column/i.test(m1))) {
            try { localStorage.setItem('no_audit', '1'); } catch (x) { }
            AUDF.forEach(k => { delete dSend[k]; });
            await writeAll();
            settled = true;
          } else throw e1;
        }
      } catch (e2) {
        // الإذن مسجل بالفعل على السيرفر: مش بندمج ومش بنكتب فوق حد — بنوقّف ونقول للمستخدم
        if (e2 && e2.dup) {
          saveBtnBusy(false);
          const f = (e2.dup && e2.dup.found) || null;
          const num = f && f.doc_no ? (' برقم ' + f.doc_no + (f.doc_year ? '/' + f.doc_year : '')) : '';
          const dt = f && f.doc_date ? (' بتاريخ ' + U.fmtDate(f.doc_date)) : '';
          const msg = 'الإذن ده مسجل بالفعل' + num + dt + '.\n\nموافق = افتح الإذن الموجود\nإلغاء = غيّر رقم المستند';
          if (f && f.id && confirm(msg)) {
            settled = true;
            S.F = null; Extras.flags = null;
            try { Draft.clear(dk); } catch (x) { }
            A.go('#/doc/' + f.id);
            return;
          }
          toast('الإذن مسجل بالفعل' + num + dt + ' — غيّر رقم المستند واحفظ تاني', 9000);
          try {
            const el = document.querySelector('input[oninput*="doc_no"]');
            if (el) { el.focus(); if (el.select) el.select(); }
          } catch (x) { }
          return;
        }
        // مفيش طابور ومفيش سيرفر: مفيش حاجة اتسجلت فعلاً — بنقولها بصراحة وما بنقولش «اتحفظ»
        saveBtnBusy(false);
        toast('مش قادر يحفظ دلوقتي: ' + String((e2 && e2.message) || e2 || ''), 8000);
        if (S.F) { try { Draft.save(); } catch (x) { } }
        return;
      }
    }
    quickApply({ docs: mergeRows(S.docs, [dRow]), lines: mergeRows(S.lines.filter(l => !gone.includes(l.id)), rows) });
    saveBtnBusy(false);
    // v559: «اتحفظ ✓» ما تطلعش غير لما السيرفر يقبل الصف فعلاً.
    // حفظ محلي في الطابور = «اتحفظ على الموبايل»، ورفض السيرفر = رسالة بالسبب والفورم يفضل مفتوح.
    const offNow = (() => { try { return !!(window.DB && DB.offline && DB.offline()) || navigator.onLine === false; } catch (x) { return false; } })();
    let srvOk = false, srvWhy = '';
    if (!offNow) {
      try { await DB.flush(); } catch (x) { }
      try {
        const left = (DB.pendingInfo ? DB.pendingInfo() : []).filter(p => p && p.t === 'documents' && p.id === d.id);
        srvOk = !left.length;
        srvWhy = left.length ? String(left[0].err || '') : '';
      } catch (x) { srvOk = false; }
      if (!srvOk) {
        window.__SAVEFAIL_AT = Date.now();
        S.F = F; S.F.keep = true;
        try { Draft.save(); } catch (x) { }
        toast('ما اتحفظش على السيرفر: ' + (srvWhy || 'سبب غير معروف') + ' — الشغل لسه على الموبايل', 9000);
        return;
      }
    }
    S.F = null; Extras.flags = null; Draft.clear(dk);
    // v655: «اتحفظ ✓» مش بتتقال لو الكتابة المحلية فشلت (سجل/طابور)
    // v658: الرسالة على حسب اللي حصل فعلًا: لو الرفع خلص = «اتحفظ ✓».
    // قبل كده كانت بتقول «اتحفظ على الموبايل» في كل حفظة (لأن كل حفظ بيدخل الطابور الأول)،
    // حتى وهو أونلاين والسيرفر استلم الصف في نفس اللحظة.
    const msg = (DB.saveToastMsg ? DB.saveToastMsg({ since: q0, srvOk: srvOk, offline: offNow }) : (srvOk ? 'اتحفظ ✓' : 'اتحفظت على الموبايل ✓ — هترفع لما النت يرجع'));
    toast(msg, srvOk ? 2400 : 4000);
    A.go('#/doc/' + d.id);
    setTimeout(() => { try { maybeUpd(); } catch (x) { } }, 800);
  });

  // stretch the blank ruled rows so the sheet fills the A4 page (screen preview and print/PDF alike)
  A.fitSheet = (sh, forPrint) => {
    const rows = sh.querySelectorAll('table.items tr.fillr');
    if (!rows.length) return;
    Array.prototype.forEach.call(rows, r => Array.prototype.forEach.call(r.children, td => { td.style.height = ''; }));
    const prevZoom = sh.style.zoom; sh.style.zoom = '1';
    let natural, target;
    if (forPrint) {
      let pm = document.getElementById('pmRoot');
      if (!pm) { pm = document.createElement('div'); pm.id = 'pmRoot'; document.body.appendChild(pm); }
      pm.innerHTML = ''; pm.appendChild(sh.cloneNode(true));
      natural = pm.firstElementChild.getBoundingClientRect().height;
      pm.innerHTML = '';
      target = 1123 - 37 - 14; // A4 at 96dpi, minus the print top margin and a small bottom gap
    } else {
      natural = sh.getBoundingClientRect().height;
      target = 1123;
    }
    sh.style.zoom = prevZoom;
    const extra = target - natural;
    if (!(extra > 2)) return;
    const add = extra / rows.length;
    Array.prototype.forEach.call(rows, r => Array.prototype.forEach.call(r.children, td => { td.style.height = (23.7 + add).toFixed(2) + 'px'; }));
  };
  A.sheetFull = id => {
    if (!((S.equip || []).length)) { ensureEquip().then(() => { try { A.sheetFull(id); } catch (x) { } }).catch(() => { }); return; }
    const d = S.docs.find(x => x.id === id) || (S.trashDocs || []).find(x => x.id === id); if (!d) return;
    const o = document.createElement('div'); o.className = 'pvfull';
    // v458: نفس مصدر المعاينة الصغيرة بالظبط. [] مش إجابة: لو الحالة فاضية بنرجع لآخر بنود اترسمت
    let ls = linesOf(id);
    if (!ls || !ls.length) ls = (LAST_LINES && LAST_LINES.id === id && LAST_LINES.lines.length) ? LAST_LINES.lines : (S.lines || []).filter(l => l.document_id === id && !l.deleted_at);
    o.innerHTML = '<button class=pvx>إغلاق</button><div class=pvin>' + Sheet.sheetHTML(d, ls, S.settings, printItem) + '</div>';
    document.body.appendChild(o);
    o.querySelector('.pvx').onclick = () => o.remove();
    const fsh = o.querySelector('.sheet');
    const base = Math.min(1, (window.innerWidth - 12) / 794);
    let pz = 1, pd0 = 0, pz0 = 1;
    const applyZ = () => { if (fsh) fsh.style.zoom = String(Math.max(0.25, Math.min(6, base * pz))); };
    if (fsh) { A.fitSheet(fsh, false); applyZ(); }
    // v468: التقريب بإصبعين رجع (كان شغال وبطَل) — بنزوّم الورقة نفسها والإيد بتسحب عادي
    const pdist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    o.addEventListener('touchstart', e => { if (e.touches.length === 2) { pd0 = pdist(e); pz0 = pz; } }, { passive: true });
    o.addEventListener('touchmove', e => { if (e.touches.length === 2 && pd0) { e.preventDefault(); pz = Math.max(0.6, Math.min(6, pz0 * pdist(e) / pd0)); applyZ(); } }, { passive: false });
    o.addEventListener('touchend', e => { if (e.touches.length < 2) pd0 = 0; }, { passive: true });
    document.body.style.overflow = 'hidden';
    const kill = () => { o.remove(); document.body.style.overflow = ''; window.removeEventListener('hashchange', kill); };
    o.querySelector('.pvx').onclick = kill;
    window.addEventListener('hashchange', kill);
  };
  // v560: الطباعة محتاجة أسماء المعدات. لو مش محمّلة، بنجيبها من الكاش المحلي،
  // ولو الكاش فاضي بنعيد التحميل من السيرفر (Equip.load لوحدها بترجع فورًا لو الوعد محفوظ).
  const ensureEquip = async () => {
    try {
      if ((S.equip || []).length) return;
      try { const rows = (window.DB && DB.cache) ? DB.cache('equipment') : []; if (rows && rows.length) S.equip = rows.filter(r => r && !r.deleted_at); } catch (x) { }
      if ((S.equip || []).length) return;
      if (window.Equip) { try { Equip.invalidate(); await Equip.load(); } catch (x) { } }
    } catch (x) { }
  };
  // v560: الصنف بتاع البند — عشان الطباعة تطبع الاسم الإنجليزي (والعربي يفضل على الشاشة).
  // الترتيب: item_id → رقم MN/PN اللي في البند → الاسم بعد التنظيف. لو مفيش أي حاجة، null.
  const printItem = l => {
    try {
      if (!l) return null;
      // v569: الأصناف الخارجية كانت مش داخلة البحث خالص — فبند من المخزن الخارجي بيطبع عربي.
      const eq = S.equip || [], it = S.items || [], ex = (window.Extras && Extras.extItems) ? (Extras.extItems() || []) : [];
      if (l.item_id) { const r = eq.find(x => x && x.id === l.item_id) || it.find(x => x && x.id === l.item_id) || ex.find(x => x && x.id === l.item_id); if (r) return r; }
      const codes = [l.pn, l.sn, (String(l.description || '').match(/(?:MN|PN)\s*:?\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]{2,})/i) || [])[1]]
        .filter(Boolean).map(x => U.norm(x));
      if (codes.length) {
        const hit = eq.find(x => x && codes.some(c => U.norm(x.part_no) === c || U.norm(x.serial) === c))
          || it.find(x => x && codes.some(c => U.norm(x.part_no) === c))
          || ex.find(x => x && codes.some(c => U.norm(x.part_no) === c || U.norm(x.serial) === c));
        if (hit) return hit;
        const row = (S.ids || []).find(z => z && z.value && codes.indexOf(U.norm(z.value)) >= 0);
        if (row) { const r = eq.find(x => x && x.id === row.item_id) || it.find(x => x && x.id === row.item_id) || ex.find(x => x && x.id === row.item_id); if (r) return r; }
      }
      const n = U.norm(l.description || '');
      if (n && n.length >= 3) {
        // v569: المطابقة بالاسم كانت بتشوف name_ar/name_en بس — descr وdescription كانوا خارجها.
        const nmOf = x => [U.norm(x.name_ar), U.norm(x.name_en), U.norm(x.name), U.norm(x.descr), U.norm(x.description)];
        const exact = eq.find(x => x && (U.norm(x.name_ar) === n || U.norm(x.name_en) === n)) || it.find(x => x && U.norm(x.name) === n)
          || ex.find(x => x && nmOf(x).some(v => v && v === n));
        if (exact) return exact;
        const part = eq.find(x => { const a = U.norm(x.name_ar), b = U.norm(x.name_en); return (a.length >= 3 && (a.indexOf(n) >= 0 || n.indexOf(a) >= 0)) || (b.length >= 3 && b.indexOf(n) >= 0); })
          || ex.find(x => nmOf(x).some(v => v && v.length >= 3 && (v.indexOf(n) >= 0 || n.indexOf(v) >= 0)));
        if (part) return part;
      }
      return null;
    } catch (x) { return null; }
  };
  async function docView(id) {
    if (id === 'first' && S.docs[0]) id = S.docs[0].id;
    // v560: الطباعة بتحتاج أسماء المعدات — بنستناها تتشحن قبل رسم الورقة (كانت بتطبع عربي لو المعدات لسه ما وصلتش)
    await ensureEquip();
    const d = S.docs.find(x => x.id === id); if (!d) return A.go('#/docs');
    const lines = linesOf(id), others = S.docs.filter(x => x.id !== id && x.doc_type === d.doc_type && (x.wo_type || '') === (d.wo_type || '') && x.doc_no === d.doc_no && x.doc_year === d.doc_year && d.doc_no).sort((a, b) => a.revision - b.revision);
    // v458: بنحتفظ بالبنود اللي الصفحة اترسمت بيها، عشان «ملء الشاشة» ترسم نفس الحاجة بالظبط
    if (lines && lines.length) LAST_LINES = { id: d.id, lines: lines.slice() };
    const html = Sheet.sheetHTML(d, lines, S.settings, printItem); $('#printRoot').innerHTML = `<div class=scale>${html}</div>`;
    try { if (window.U && U.pdfWarm) U.pdfWarm(); } catch (x) { }
    setPage(top((U.DOC_TYPES[d.doc_type] || {}).ar + ' · ' + (d.doc_no || '—'), (d.revision > 1 ? 'مراجعة ' + d.revision + ' · ' : '') + U.fmtDate(d.doc_date), 'A.closeDoc()') + `
<div class=card><div class=hd><b>بيانات الإذن</b><span class=ok>${e((U.DOC_TYPES[d.doc_type]||{}).en||'')}</span></div><div class=fgrid><div class=fb><small>رقم الإذن</small><b>${e(d.doc_no||'—')}</b></div><div class=fb><small>التاريخ</small><b>${e(U.fmtDate(d.doc_date))}</b></div><div class=fb><small>العميل</small><b>${e(d.customer||'—')}</b></div><div class=fb><small>عدد البنود</small><b>${lines.length}</b></div><div class=fb><small>المعدة</small><b>${e(d.eq_description||'—')}</b></div><div class=fb><small>رقم النظام</small><b>${e(d.sys_no||'—')}</b></div>${d.created_by_name ? `<div class=fb><small>أنشأه</small><b>${e(d.created_by_name)}</b></div>` : ''}${d.updated_by_name ? `<div class=fb><small>آخر تعديل</small><b>${e(d.updated_by_name)}</b></div>` : ''}</div></div>
${d.doc_type === 'pr' ? apprCard(d) : ''}<div class=row style="margin:0 14px"><button class="btn red" style="margin:6px 0" onclick="A.print()">طباعة PDF</button><button class="btn red" style="margin:6px 0" onclick="A.xlsx('${id}')">تصدير إكسيل</button></div>
<div class=card style="padding:8px"><div class=hd><b>معاينة الورقة</b><button class="btn sm sec" style="margin:0" onclick="A.sheetFull('${id}')">ملء الشاشة</button></div><div class="scale pvbox" data-fit>${html}</div><div class=sm style="margin-top:6px">اسحب الورقة لرؤية باقيها، أو افتحها ملء الشاشة وقرّب بإصبعين.</div></div>
<div class=row style="margin:0 14px"><button class="btn sec" style="margin:6px 0" onclick="A.go('#/doc/${id}/edit')">تعديل</button><button class="btn sec" style="margin:6px 0;color:#ff6b76;border-color:#ff6b76" onclick="A.delDoc('${id}')">حذف</button></div>
${d.photo_path ? `<div class=card><b>صورة الورقة الأصلية</b><img class=ph data-p="${e(d.photo_path)}" style="height:auto;margin-top:6px"></div>` : ''}
${others.length ? `<div class=card><b>نسخ تانية بنفس الرقم</b>${others.map(o => `<div class=ln onclick="A.go('#/doc/${o.id}')" style="cursor:pointer">مراجعة ${o.revision} · ${e(U.fmtDate(o.doc_date))} · ${linesOf(o.id).length} بند <span class=sm>(اتفتح للمقارنة)</span></div>`).join('')}</div>` : ''}`, 'docs');
  }
  A.print = () => guard(async () => {
    const sh = document.querySelector('#printRoot .sheet'); if (sh) A.fitSheet(sh, true);
    const id = (location.hash || '').split('/')[2], d = S.docs.find(x => x.id === id) || {};
    const name = `${d.doc_type || 'doc'}_${d.doc_no || 'draft'}_${d.doc_year || ''}${d.revision > 1 ? '_r' + d.revision : ''}.pdf`;
    try { await U.pdfPreview(name, document.getElementById('printRoot').innerHTML); }
    catch (x) { U.pdfFail(x); }
  });
  A.xlsx = id => guard(async () => { await ensureEquip(); const d = S.docs.find(x => x.id === id); const b = await Sheet.exportDocXlsx(d, linesOf(id), S.settings, printItem); U.download(b, `${d.doc_type}_${d.doc_no || 'draft'}_${d.doc_year}${d.revision > 1 ? '_r' + d.revision : ''}.xlsx`); });
  A.delDoc = id => {
    const d = S.docs.find(x => x.id === id) || {};
    const tt = (U.DOC_TYPES[d.doc_type] || {}).title || 'الإذن';
    const nn = d.doc_no ? (' · رقم ' + d.doc_no + '/' + (d.doc_year || '')) : '';
    askOnce('حذف الإذن', e(tt) + nn + '<br>سيتم نقل الإذن إلى السلة، ويمكن استعادته من «السلة» في حسابي.',
      () => guard(async () => {
        // v435: مش بنسمح بحذف إذن دخول/مرتجع لو ده هيطلّع رصيد صنف بالسالب
        const ls = (S.lines || []).filter(l => l.document_id === id);
        const neg = negAfter(d.doc_type, ls, id, true);
        if (neg.length) { alert('مش هينفع تمسح الإذن ده:\n\n' + neg.map(x => '• ' + x.name + ' — الرصيد هيبقى ' + x.net).join('\n') + '\n\nالإذن ده هو اللي بيسجل الدخول اللي بيغطي الصرف المسجل. سجّل دخول بديل الأول، وبعدها امسحه.'); return; }
        const w0 = Date.now(); await DB.remove('documents', id); await reload(); toast(DB.saveMsg(w0, 'تم نقل الإذن إلى السلة')); A.go('#/docs');
      }));
  };
  A.importDoc = inp => guard(async () => {
    const f = inp.files[0]; if (!f) return; const r = await Sheet.parseDocXlsx(await f.arrayBuffer());
    const y = r.doc.doc_year || new Date().getFullYear(), type = 'delivery';
    Extras.flags = null; S.F = { doc: Object.assign({ id: DB.uid(), isNew: true, doc_type: type, doc_year: y, doc_no: '', sys_no: '', doc_date: U.today(), revision: 1, customer: '', eq_description: '' }, r.doc), lines: r.lines.map(l => Object.assign(blankLine(), l)), orig: [] };
    toast('اتقرى ' + r.lines.length + ' بند. راجع واحفظ'); S.F.keep = true; if (location.hash === '#/doc/new/' + type) route(); else location.hash = '#/doc/new/' + type;
  });

  // ---------------- catalog ----------------
  function items() {
    let list = S.items.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
    const types = Array.from(new Set(S.items.map(i => i.item_type).filter(Boolean)));
    if (S.itype) list = list.filter(i => i.item_type === S.itype);
    if (S.iq) list = list.map(i => [i, U.fuzzy(S.iq, itemText(i))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    setPage(top('جميع المعدات', S.items.length + ' صنف') + `<div style="padding:10px 14px 0"><div class=sm style="margin:0 0 8px;line-height:1.7"><b>الأصناف (الصفحة دي):</b> اللي عندك في المخزن فعلاً، بالـ SN/PN وحركته ومكانه.</div><div style="margin-bottom:8px"><span class=chip onclick="A.go('#/equip')" style="margin:0">مكتبة المعدات ←</span> <span class=sm>شرح وصور للتعريف بالمعدة (مش مخزونك).</span></div>${Extras.qrBtn()}<input placeholder="اسم، موديل، مقاس، SN، PN ..." value="${e(S.iq)}" oninput="A.iq(this.value)"><div style="margin-top:6px"><span class="chip ${!S.itype ? 'on' : ''}" onclick="A.it('')">الكل</span>${types.map(t => `<span class="chip ${S.itype === t ? 'on' : ''}" data-t="${e(t)}" onclick="A.it(this.dataset.t)">${e(t)}</span>`).join('')}</div></div><div class=grid id=il>${itemCards(list)}</div><button class=btn onclick="A.go('#/item/new')">+ صنف جديد</button>`, 'items');
  }
  const itemText = i => [i.name, i.item_type, i.model, i.size, i.dims, i.part_no, i.description, i.used_for].concat(idsOf(i.id).map(x => x.value)).join(' ');
  function itemCards(list) {
    // v631: فهرس أرصدة واحد للرسمة كلها بدل ما كل كارت يلف على كل البنود (نفس الشكل بالظبط)
    try { if (window.Extras && Extras.begin) Extras.begin(); } catch (x) { }
    try {
      return list.map(i => `<div class=big style="padding:0;overflow:hidden;text-align:right" onclick="A.go('#/item/${i.id}')">${i.photo_path ? `<img class=ph data-p="${e(i.photo_path)}" data-th=1 loading=lazy decoding=async style="height:100px;border-radius:0">` : '<div class=ph style="height:100px;display:flex;align-items:center;justify-content:center;color:#5d6a8a"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="2" width="30"/><path d="M5 10h14M10 5v14"/></svg></div>'}<div style="padding:8px;font-size:12px;line-height:1.5"><b style="font-size:15px;border:0;color:inherit;padding:0">${e(i.name)}</b><br><span class=sm>${e([i.item_type, i.model, i.size].filter(Boolean).join(' · '))}</span>${Extras.stat(i)}</div></div>`).join('') || '<div class=card style="grid-column:1/3"><div class=sm>مفيش أصناف. ضيف أول صنف.</div></div>';
    } finally { try { if (window.Extras && Extras.end) Extras.end(); } catch (x) { } }
  }
  A.iq = v => { S.iq = v; clearTimeout(PERF.timers.iq); PERF.timers.iq = setTimeout(() => { let list = S.items.slice(); if (S.itype) list = list.filter(i => i.item_type === S.itype); if (v.trim()) list = list.map(i => [i, U.fuzzy(v, itemText(i))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]); const box = $('#il'); if (box) { box.innerHTML = itemCards(list); hydrate(); } }, 180); };
  A.it = t => { S.itype = t; items(); };

  let IF = null;
  async function itemForm(id) {
    const it = id ? S.items.find(x => x.id === id) : null; if (id && !it) return A.go('#/items');
    const pre = (!it && window.Equip && Equip.itPre) || {}, psec = (!it && window.Equip && Equip.itSec) || ''; if (window.Equip) { Equip.itPre = null; Equip.itSec = ''; }
    const allIds = it ? idsOf(id).map(x => Object.assign({}, x)) : [], secRow = allIds.find(x => x.kind === 'SECTION'), restIds = allIds.filter(x => x.kind !== 'SECTION');
    IF = { item: it ? Object.assign({}, it) : Object.assign({ id: DB.uid(), isNew: true, name: '', item_type: '', model: '', size: '', dims: '', part_no: '', description: '', used_for: '', used_for_general: true }, pre), ids: it ? restIds : [{ id: DB.uid(), kind: 'SN', value: '' }], origIds: it ? allIds.map(x => x.id) : [], sec: secRow ? secRow.value : psec, secId: secRow ? secRow.id : DB.uid() };
    renderItem();
  }
  function renderItem() {
    const i = IF.item; const mv = !i.isNew ? movements(i) : [];
    let qr = ''; if (!i.isNew && window.qrcode) { try { const q = qrcode(0, 'M'); q.addData('ERPITEM:' + i.id); q.make(); qr = q.createImgTag(4, 6); } catch (x) { } }
    setPage(top(i.isNew ? 'صنف جديد' : 'الصنف', 'الاسم والنوع والموديل والأرقام') + `${!i.isNew ? Extras.itemHead(i) : ''}
<div class=card><div>${i.photo_path ? `<img class=ph data-p="${e(i.photo_path)}">` : '<div class=sm>مفيش صورة</div>'}</div><input type=file accept="image/*" capture=environment style="margin-top:6px" onchange="A.itPhoto(this)">
<label>القسم</label><select onchange="IF.sec=this.value"><option value="">تلقائي (حسب الاسم)</option>${(window.Equip ? Equip.SECS : []).map(x => `<option${IF.sec === x[0] ? ' selected' : ''}>${x[0]}</option>`).join('')}</select><label>الاسم *</label><input value="${e(i.name)}" oninput="A.if('name',this.value)">
<div class=row><div><label>النوع</label><input list=tlist value="${e(i.item_type || '')}" oninput="A.if('item_type',this.value)"><datalist id=tlist>${(window.FITTINGS||[]).map(f=>'<option value="'+f[0]+' - '+f[1]+'">').join('')}${Array.from(new Set(S.items.map(x => x.item_type).filter(Boolean))).map(t => `<option value="${e(t)}">`).join('')}</datalist></div><div><label>الموديل</label><input value="${e(i.model || '')}" oninput="A.if('model',this.value)"></div></div>
<div class=row><div><label>المقاس</label><input value="${e(i.size || '')}" oninput="A.if('size',this.value)"></div><div><label>الأبعاد</label><input value="${e(i.dims || '')}" oninput="A.if('dims',this.value)"></div></div>
<label>Part No</label><input value="${e(i.part_no || '')}" oninput="A.if('part_no',this.value)" dir=ltr></div>
<div class=card><div class=hd><b>أرقام SN / PN / باركود</b><button class="btn sm sec" onclick="A.addId()">+ رقم</button></div>${IF.ids.map((x, k) => `<div class=row style="margin-top:6px"><select style="max-width:96px" onchange="A.idf(${k},'kind',this.value)">${['SN', 'PN', 'MN', 'BARCODE', 'SHELF'].map(o => `<option${x.kind === o ? ' selected' : ''}>${o}</option>`).join('')}</select><input dir=ltr value="${e(x.value)}" oninput="A.idf(${k},'value',this.value)"><span class=sm style="flex:0 0 24px;color:#ff6b76;cursor:pointer" onclick="A.delId(${k})">✕</span></div>`).join('')}</div>
<div class=card><label>الوصف</label><textarea oninput="A.if('description',this.value)">${e(i.description || '')}</textarea><label>بيتستخدم في إيه</label><textarea placeholder="اتركها فاضية لو مش متأكد" oninput="A.if('used_for',this.value)">${e(i.used_for || '')}</textarea><label style="display:flex;gap:6px;align-items:center"><input type=checkbox style="width:auto" ${i.used_for_general ? 'checked' : ''} onchange="A.if('used_for_general',this.checked)">معلومة عامة (مش مقروءة من الليبل)</label></div>
${qr ? `<div class=card style="text-align:center"><b>QR الصنف</b><div style="margin:8px">${qr}</div><div class=sm>اطبعه وألزقه على الصنف</div></div>` : ''}
${!i.isNew ? Extras.timeline(i) : ''}
<button class=btn onclick="A.saveItem()">حفظ</button>${i.isNew ? '' : Extras.labelBtn(i.id) + '<button class="btn sec" style="color:#ff6b76;border-color:#ff6b76" onclick="A.delItem()">حذف</button>'}<button class="btn sec" onclick="history.back()">رجوع</button>`, 'items');
  }
  function movements(i) {
    const sns = new Set(idsOf(i.id).map(x => U.norm(x.value)).filter(Boolean)); const nm = U.norm(i.name); const seen = new Set(), out = [];
    S.lines.forEach(l => { const hit = l.item_id === i.id || (l.sn && sns.has(U.norm(l.sn))) || (nm.length > 3 && U.norm(l.description) === nm); if (hit && !seen.has(l.document_id)) { const d = S.docs.find(x => x.id === l.document_id); if (d) { seen.add(d.id); out.push({ d }); } } });
    return out.sort((a, b) => String(b.d.doc_date).localeCompare(String(a.d.doc_date)));
  }
  A.if = (k, v) => { IF.item[k] = v; };
  A.idf = (k, f, v) => { IF.ids[k][f] = v; };
  A.addId = () => { IF.ids.push({ id: DB.uid(), kind: 'SN', value: '' }); renderItem(); };
  A.demoClear = () => askOnce('مسح بيانات التجربة', 'سيتم حذف بيانات التجربة من هذا الجهاز، ولا يمكن التراجع عن هذه الخطوة.', () => DB.resetDemo());
  A.delId = k => { const r = IF.ids[k]; if (!r) return; askOnce('حذف الرقم', 'سيُحذف الرقم ' + e(r.value || '') + ' من هذا الصنف.', () => { IF.ids.splice(k, 1); renderItem(); }); };
  A.itPhoto = inp => guard(async () => { const f = inp.files[0]; if (!f) return; IF.item.photo_path = await DB.uploadPhoto(await U.resizeImage(f, 1200)); renderItem(); toast('الصورة اتحفظت'); });
  A.saveItem = (force) => guard(async () => {
    const i = Object.assign({}, IF.item); const isNew = !!i.isNew; delete i.isNew; delete i.created_at;
    if (!i.name.trim()) return alert('اكتب اسم الصنف.');
    // المعيار عند محمد: السريال نمبر (والبارت لسه مستني تأكيده) — الاسم مش معيار، بيتغير براحته.
    if (!force) {
      const codes = IF.ids.map(x => ({ kind: x.kind, value: String(x.value || '').trim() })).filter(x => x.value && x.kind !== 'SECTION' && x.kind !== 'SHELF');
      // v436: السريال ما يتسجلش مرتين على كروت المخزن — حتى لو الاسم مختلف
      for (const c of codes) {
        if (c.kind !== 'SN') continue;
        const hit = (S.ids || []).find(z => z.item_id !== i.id && z.kind !== 'SECTION' && z.kind !== 'SHELF' && nkey(z.value) === nkey(c.value));
        if (!hit) continue;
        const o = (S.items || []).find(x => x.id === hit.item_id) || (S.equip || []).find(x => x.id === hit.item_id) || {};
        return dupBox('السريال ده مسجل', 'السريال <b dir=ltr>' + e(c.value) + '</b> مسجل عند <b>' + e(o.name || o.name_ar || o.name_en || 'صنف تاني') + '</b>.<br>مفيش تسجيل جديد بنفس السريال.', { hash: o.id ? cardHash(o) : null, openLabel: 'افتح الكارت' });
      }
      // البارت نمبر: لو موجود على صنف تاني، مفيش كارت جديد — بنفتح الموجود ونزوّد عليه
      const parts = codes.filter(c => c.kind === 'PN').map(c => c.value);
      if (i.part_no && String(i.part_no).trim()) parts.push(String(i.part_no).trim());
      for (const pv of parts) {
        const pk = nkey(pv);
        if (!pk) continue;
        const other = (S.items || []).filter(x => x.id !== i.id && !x.deleted_at).find(x => {
          if (x.part_no && nkey(x.part_no) === pk) return true;
          return (S.ids || []).some(z => z.item_id === x.id && z.kind === 'PN' && nkey(z.value) === pk);
        });
        if (!other) continue;
        return dupBox('الصنف موجود بالبارت ده', 'البارت <b dir=ltr>' + e(pv) + '</b> مسجل على <b>' + e(other.name || other.name_ar || other.name_en || '') + '</b>.<br>مفيش كارت جديد بنفس البارت — افتح الكارت وزوّد عليه العدد أو السريال.', { hash: cardHash(other), openLabel: 'افتح الكارت' });
      }
    }
    const q0 = Date.now();   // v655: وقت بداية الحفظ — رسالة الحفظ بتتقرأ من نتيجة الكتابة الفعلية
    await DB.save('items', i);
    const rows = IF.ids.filter(x => (x.value || '').trim()).map(x => ({ id: x.id, item_id: i.id, kind: x.kind, value: x.value.trim() })); if (IF.sec) rows.push({ id: IF.secId, item_id: i.id, kind: 'SECTION', value: IF.sec });
    await DB.saveMany('item_ids', rows); const keep = new Set(rows.map(r => r.id)); const gone = [...IF.origIds].filter(o => !keep.has(o)); await Promise.all(gone.map(o => DB.remove('item_ids', o)));
    quickApply({ items: mergeRows(S.items, [Object.assign({}, i, { created_at: i.created_at || new Date().toISOString() })]), ids: mergeRows(S.ids.filter(x => !gone.includes(x.id)), rows) });
    // v655: رسالة الحفظ من نتيجة الكتابة الحقيقية (سيرفر / طابور / سجل / فشل)
    toast(DB.saveMsg(q0, 'اتحفظ ✓')); A.go('#/items');
  });
  A.delItem = () => {
    const it = (IF && IF.item) || {};
    askCode('حذف الصنف', e(it.name || 'الصنف') + '<br>الحذف نهائي من قاعدة البيانات ومش هينفع ترجّعه.',
      () => guard(async () => { const w0 = Date.now(); await DB.remove('items', it.id); await reload(); toast(DB.saveMsg(w0, 'تم نقل الصنف إلى السلة')); A.go('#/items'); }));
  };

  // ---------------- search ----------------
  function search() {
    setPage(top('بحث', 'اسم، مقاس، SN، PN، باركود، رقم إذن، عميل (بيسامح في الغلط)') + `<div style="padding:12px 14px 0">${Extras.qrBtn()}<input id=sq autofocus placeholder="اكتب أي حاجة..." value="${e(S.sq)}" oninput="A.sq(this.value)"></div><div id=sr></div>`, 'search'); A.sq(S.sq);
  }
  A.sq = v => {
    S.sq = v; clearTimeout(PERF.timers.sq); PERF.timers.sq = setTimeout(() => {
    const out = $('#sr'); if (!out) return;
    if (!v.trim()) { out.innerHTML = '<div class=card><div class=sm>اكتب جزء من الاسم أو الرقم. مثال: redusr 4 أو 2338257.</div></div>'; return; }
    const it = S.items.map(i => [i, U.fuzzy(v, itemText(i))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 15);
    const dc = S.docs.map(d => [d, U.fuzzy(v, docText(d))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 15);
    const ln = S.lines.map(l => [l, U.fuzzy(v, [l.description, l.sn, l.pn].join(' '))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 15);
    out.innerHTML = (it.length ? `<div class=card><b>أصناف (${it.length})</b>${it.map(x => `<div class=ln onclick="A.go('#/item/${x[0].id}')" style="cursor:pointer"><b>${e(x[0].name)}</b> <span class=sm>${e([x[0].model, x[0].size].filter(Boolean).join(' · '))}</span> ${idsOf(x[0].id).filter(y => y.kind !== 'SECTION').slice(0, 2).map(y => `<span class="mono sm">${e(y.kind)}:${e(y.value)}</span>`).join(' ')}</div>`).join('')}</div>` : '') +
      (ln.length ? `<div class=card><b>بنود في الأذون (${ln.length})</b>${ln.map(x => { const d = S.docs.find(y => y.id === x[0].document_id); return d ? `<div class=ln onclick="A.go('#/doc/${d.id}')" style="cursor:pointer">${e(x[0].description)} ${x[0].sn ? `<span class="mono sm">SN:${e(x[0].sn)}</span>` : ''}<br><span class=sm>إذن ${e(d.doc_no || '')} · ${e((U.DOC_TYPES[d.doc_type] || {}).ar)} · ${e(U.fmtDate(d.doc_date))} · ${e(d.customer || '')}</span></div>` : ''; }).join('')}</div>` : '') +
      (dc.length ? `<div class=card><b>أذون (${dc.length})</b>${dc.map(x => `<div class=ln onclick="A.go('#/doc/${x[0].id}')" style="cursor:pointer"><b>${e(x[0].doc_no || '—')}</b> · ${e((U.DOC_TYPES[x[0].doc_type] || {}).ar)} · <span class=sm>${e(x[0].customer || '')}</span></div>`).join('')}</div>` : '') ||
      '<div class=card><div class=sm>مفيش نتيجة. جرّب كلمة أقصر.</div></div>';
    }, 180);
  };

  // ---------------- settings, backup, export ----------------
  const SET_TTL = 120000;
  const setLoad = () => Promise.all([
    netCached('backups', SET_TTL, () => DB.listBackups()),
    netCached('delDocs', SET_TTL, () => DB.listDeleted('documents')),
    netCached('delItems', SET_TTL, () => DB.listDeleted('items')),
    netCached('delEq', SET_TTL, () => DB.listDeleted('equipment'))
  ]);
  async function settings(second) {
    // الصفحة بتظهر فورًا؛ لو القوايم (النسخ والسلة) مش محملة بتتحمل في الخلفية وتتحدث لوحدها
    const NK = ['backups', 'delDocs', 'delItems', 'delEq'];
    let rr;
    if (!second && !NK.every(k => NETC[k] && Date.now() - NETC[k].t < SET_TTL)) {
      setLoad().then(() => { if (/^#\/settings/.test(location.hash || '')) settings(true); });
      rr = NK.map(k => NETC[k] ? NETC[k].v : null);
    } else rr = await setLoad();
    const [bl0, dd0, di0, de0] = rr;
    const bl = bl0 || [], dd = dd0 || [], di = di0 || [], de = de0 || [];
    const T = Sheet.tpl(S.settings.template);
    const lock = !S.tplOpen ? 'disabled' : '';
    let PEND = 0, PENDINFO = [];
    try { PEND = (window.DB && DB.pending) ? DB.pending() : 0; PENDINFO = (window.DB && DB.pendingInfo) ? DB.pendingInfo() : []; } catch (x) { PEND = 0; PENDINFO = []; }
    const pendCard = ''; // الكارت ده اتشال بناءً على طلبه: الرفع بيحصل لوحده
    const cards = `
${pendCard}${Extras.settingsCard()}
<div class=card><div class=hd><b>النسخ الاحتياطي</b><span class=sm>${(() => { let loc = null; try { const i = DB.backupLast(); loc = (i && (i.at || i.created_at)) || null; } catch (e) { } const all = [bl.length ? bl[0].created_at : null, loc].filter(Boolean).sort((x, y) => new Date(y) - new Date(x)); return all.length ? 'آخر: ' + new Date(all[0]).toLocaleString('ar-EG') : 'مفيش'; })()}</span></div>
<div class=sm style="margin:6px 0">نسخة تلقائية يومية + نسخة قبل أي استعادة. الأذون المحذوفة بتروح للسلة بس.</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0"><button class="btn sm" style="margin:0;padding:0 8px" onclick="A.backupNow()">نسخة دلوقتي</button><button class="btn sm sec" style="margin:0;padding:0 8px" onclick="A.fullExport()">تصدير كامل (ZIP)</button></div>
<div style="margin-top:8px"><b style="font-size:13px">استعادة</b>${bl.slice(0, 8).map(b => `<div class=ln style="display:flex;align-items:center;gap:10px"><div style="flex:1 1 auto;min-width:0"><div style="font-size:13.5px;white-space:nowrap">${new Date(b.created_at).toLocaleString('ar-EG')}</div><div class=sm style="margin-top:2px;line-height:1.35">${b.row_counts ? b.row_counts.documents + ' إذن · ' + b.row_counts.items + ' صنف' : ''}</div></div><button class="btn sm sec" style="flex:0 0 auto;margin:0" onclick="A.restore('${b.id}')">استعادة</button></div>`).join('') || (Array.isArray(bl) ? '<div class=sm>مفيش نسخ لسه.</div>' : '<div class=sm>مش قادر أجيب قايمة النسخ دلوقتي (النت أو الجلسة). اقفل وافتح الشاشة تاني.</div>')}
<div class=sm style="margin-top:6px">أو من ملف:</div><input type=file accept=".json,.zip" onchange="A.restoreFile(this)"></div></div>
<div class=card><div class=hd><b>قالب الطباعة (الثابت)</b><button class="btn sm sec" onclick="A.tplToggle()">${S.tplOpen ? 'قفل' : 'تعديل'}</button></div>
${['company_en', 'dept_en', 'branch', 'company_ar', 'dept_ar', 'confirm_name', 'receipt_phrase', 'footer_note'].map(k => `<label>${{ company_en: 'اسم الشركة EN', dept_en: 'القسم EN', branch: 'الفرع', company_ar: 'اسم الشركة AR', dept_ar: 'القسم AR', confirm_name: 'CONFIRM', receipt_phrase: 'جملة الاستلام', footer_note: 'ملحوظة آخر الورقة' }[k]}</label><textarea rows=1 ${lock} id=t_${k}>${e(T[k])}</textarea>`).join('')}
<div style="margin-top:6px"><label>اللوجو</label><img src="${e(S.settings.logo || 'logo.png')}" style="height:50px"><input type=file accept="image/*" ${lock} onchange="A.logo(this)"></div>
${S.tplOpen ? '<button class=btn onclick="A.saveTpl()">حفظ القالب</button>' : ''}</div>
<div class=card><b>إكسيل</b><div class=sm style="margin:4px 0">استيراد إذن بنفس ترتيب ورقة سيجما، أو الأصناف.</div>
<button class="btn sm" onclick="A.pickImport2()">استيراد إذن</button><button class="btn sm sec" onclick="A.itemsXlsx()">تصدير الأصناف</button><button class="btn sm sec" onclick="document.getElementById('impi').click()">استيراد أصناف</button>
<input type=file id=impf accept=".xlsx" hidden onchange="A.importDoc(this)"><input type=file id=impi accept=".xlsx" hidden onchange="A.importItems(this)"></div>
${window.Vision ? Vision.settingsCard() : ''}

<div class=card><b>السلة</b><div class=sm style="margin:4px 0 6px">${dd.length + di.length + de.length + Draft.trashAll().length} عنصر محذوف — يمكن استعادته</div>
<input id=trq placeholder="ابحث برقم الإذن أو النوع أو العميل" oninput="A.trq(this.value)" style="margin-bottom:8px">
<div id=trlist style="max-height:52vh;overflow:auto;-webkit-overflow-scrolling:touch;border:1px solid #eef1f6;border-radius:12px;padding:2px 6px">${trashList(dd, di, de, S.trq || '', S.trN || 300)}</div></div>

${window.MZAI ? MZAI.settingsCard() : ''}
${window.MZMon ? MZMon.settingsCard() : ''}
<div class=card style="text-align:center"><b>عن البرنامج</b><div class=sm style="margin:6px 0">MAKHZAN ERP · الإصدار 75 · بناء ${e(window.APP_VER || '')}</div><img src="sig.png" alt="توقيع" style="width:200px;max-width:72%;height:auto;display:block;margin:10px auto 2px"><div class=sm>توقيع المسؤول</div><div class=sm style="margin-top:8px;color:#8a94a6">برنامج المخزن · نسخة الموبايل · 2026</div></div>
<div class=card><b>الحفظ التلقائي للمسودات</b><div class=sm style="margin:4px 0">أي إذن جديد بيتحفظ لوحده على الموبايل وانت بتكتب، من غير نت. لو البرنامج اتقفل أو النت قطع، تفتحه تاني وتلاقي زرار يرجّعك لنفس النقطة.</div><div class=ln>الحالة: <b>${Draft.on() ? 'شغال' : 'متوقف'}</b><button class="btn sm ${Draft.on() ? 'sec' : ''}" style="float:left;margin:0" onclick="A.draftToggle()">${Draft.on() ? 'إيقاف' : 'تشغيل'}</button></div>${Draft.list().length ? `<div class=sm style="margin-top:6px">مسودات محفوظة دلوقتي: ${Draft.list().length}</div>` : '<div class=sm style="margin-top:6px">مفيش مسودات محفوظة دلوقتي.</div>'}</div>
`; setPage(A.acctPage(cards), 'settings');
  }
  A.syncNow = () => guard(async () => {
    toast('جارٍ رفع اللي مستني على السيرفر…', 8000);
    let n = 0;
    try { n = await DB.flush(true); } catch (x) { }
    const l = DB.pending ? DB.pending() : 0;
    let why = '';
    try { const pi = (DB.pendingInfo ? DB.pendingInfo() : []).filter(p => p.err); why = pi.length ? String(pi[0].err).slice(0, 90) : ''; } catch (x) { }
    toast(n ? ('اترفع ' + n + ' ✓' + (l ? ' · فاضل ' + l : '')) : (l ? ('لسه ' + l + ' · ' + (why || 'بيحاول لوحده')) : 'مفيش حاجة مستنية'), 6000);
    try { settings(true); } catch (x) { }
  });
  // ---------------- "حسابي": profile card + list rows (each row opens the same cards as before) ----------------
  const AI = {
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    xl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    bin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l1.9 5.1 5.1 1.9-5.1 1.9L12 16.6l-1.9-5.1L5 9.6l5.1-1.9z"/><path d="M18.6 14.2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z"/></svg>',
    disk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h7V3M8 15h8"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>'
  };
  const SECS = [['cloud', 'إدارة المستخدمين', 'user'], ['late', 'تنبيه العهدة المتأخرة', 'bell'], ['backup', 'النسخ الاحتياطي والاستعادة', 'save'], ['draft', 'الحفظ التلقائي للمسودات', 'disk'], ['tpl', 'قالب الطباعة', 'doc'], ['xl', 'إكسيل (استيراد وتصدير)', 'xl'], ['vision', 'التعرف على الصور', 'cam'], ['trash', 'السلة', 'bin'], ['ai', 'MAKHZAN AI', 'spark'], ['acct', 'الحساب والأمان', 'user'], ['about', 'عن البرنامج', 'user']];
  const SECK = { late: 'تنبيه العهدة', backup: 'النسخ الاحتياطي', tpl: 'قالب الطباعة', xl: 'إكسيل', vision: 'الصور', trash: 'السلة', acct: 'الحساب' };
  A.secT = k => {
    S.secOpen = S.secOpen || {}; S.secOpen[k] = !S.secOpen[k];
    const b = document.getElementById('acs_' + k), r = document.getElementById('acr_' + k);
    if (b) { try { b.hidden = !S.secOpen[k]; b.style.display = S.secOpen[k] ? '' : 'none'; } catch (x) { } }
    if (r) r.classList.toggle('on', !!S.secOpen[k]);
    try { if (S.secOpen[k] && b && b.scrollIntoView) setTimeout(() => { try { b.scrollIntoView({ block: 'nearest' }); } catch (x) { } }, 60); } catch (x) { }
  };
  A.acctPage = function (cards) {
    const tmp = document.createElement('div'); tmp.innerHTML = cards; const by = {};
    const kw = { late: ['تنبيه العهدة'], draft: ['الحفظ التلقائي'], about: ['عن البرنامج'], backup: ['النسخ الاحتياطي'], tpl: ['قالب الطباعة'], xl: ['إكسيل'], vision: ['تمييز الصور', 'التعرف على الصور'], trash: ['السلة'], ai: ['MAKHZAN AI'], acct: ['الحساب'] };
    Array.from(tmp.children).forEach(c => { const tx = (c.querySelector('b') || c).textContent || ''; const k = Object.keys(kw).find(k => kw[k].some(w => tx.indexOf(w) >= 0)); if (k) by[k] = (by[k] || '') + c.outerHTML; else by.other = (by.other || '') + c.outerHTML; });
    const cloud = DB.mode === 'cloud'; S.secOpen = S.secOpen || {}; by.cloud = A.cloudCard();
    const rows = SECS.filter(s => by[s[0]]).map(s => (s[0] === 'ai' && window.MZAI) ? MZAI.acctRow() : `<div class="acr${S.secOpen[s[0]] ? ' on' : ''}" id=acr_${s[0]} onclick="A.secT('${s[0]}')"><span class=aci>${AI[s[2]]}</span><span class=acl>${s[1]}</span><span class=acc>${AI.chev}</span></div><div class=acb id=acs_${s[0]} ${S.secOpen[s[0]] ? '' : 'hidden'} style="${S.secOpen[s[0]] ? '' : 'display:none'}">${by[s[0]]}</div>`).join('');
    return `<div class=top><h1>حسابي</h1></div>
<div class=acp><div class=acn>${e(ownerName())}</div><div class=acm>${cloud ? e((DB.user || {}).email || "") : 'مدير المخزن · نسخة تجريبية على الموبايل'}</div><div class=acpill>المخزن الرئيسي</div></div>
<div class=acg>${rows}</div>${by.other || ''}
<div class=aclo style="display:flex;gap:10px;align-items:stretch">${DB.mode === 'cloud' ? '<button onclick="A.chgPw()" style="flex:1;justify-content:center;background:#fff;color:#0F1B2D;border:1px solid #CBD3DF;padding:12px 10px;font-size:13.5px">تغيير كلمة السر</button>' : ''}<button onclick="A.logout()" style="flex:1;justify-content:center;padding:12px 10px;font-size:13.5px">${AI.out}<span>تسجيل خروج</span></button></div><div id=cachesz style="text-align:center;margin:12px 0 0;font-size:12px;color:#8a93a6">الكاش المحلي: …</div><div style="text-align:center;margin:6px 0 4px;font-size:12px;color:#8a93a6" onclick="A.navLogPage()">نسخة ${e(window.APP_VER || '')}</div>`;
  };
  // v514: مساحة الكاش اللي التطبيق واخدها فعلاً على التليفون (رقم حقيقي من المتصفح)
  A.errClear = () => { try { localStorage.removeItem('sg_errlog'); } catch (x) { } try { const b = document.getElementById('errbox'); if (b) b.remove(); } catch (x) { } };
  A.cacheSize = async () => {
    const fmt = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' ميجا' : (b >= 1024 ? Math.round(b / 1024) + ' كيلو' : Math.max(0, Math.round(b || 0)) + ' بايت');
    let bytes = 0;
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); bytes = (e && e.usage) ? e.usage : 0; } } catch (x) { }
    if (!bytes) {
      // احتياطي: مجموع النصوص المحفوظة في localStorage + IDB
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ''; const v = localStorage.getItem(k) || ''; bytes += (k.length + v.length) * 2; } } catch (x) { }
      try { for (const k of ['tblcache', 'extitems', 'sg_boot_cache', 'offq']) { const raw = await DB.kvGet(k); if (raw) bytes += String(raw).length * 2; } } catch (x) { }
    }
    const el = document.getElementById('cachesz');
    if (el) el.textContent = 'الكاش المحلي: ' + fmt(bytes);
    return bytes;
  };
  A.pickImport2 = () => document.getElementById('impf').click();
  A.tplToggle = () => { if (!S.tplOpen && !confirm('ده الجزء الثابت من ورقة سيجما. متأكد إنك عايز تعدله؟')) return; S.tplOpen = !S.tplOpen; settings(); };
  A.saveTpl = () => guard(async () => { const w0 = Date.now(); const t = {}; ['company_en', 'dept_en', 'branch', 'company_ar', 'dept_ar', 'confirm_name', 'receipt_phrase', 'footer_note'].forEach(k => t[k] = $('#t_' + k).value); S.settings.template = t; await DB.saveSettings(S.settings); S.tplOpen = false; toast(DB.saveMsg(w0, 'القالب اتحفظ')); settings(); });
  A.logo = inp => guard(async () => { const f = inp.files[0]; if (!f) return; const b = await U.resizeImage(f, 400); const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); S.settings.logo = url; await DB.saveSettings(S.settings); settings(); });
  // v640: «نسخة دلوقتي» بتعمل الاتنين على طول (السيرفر + الموبايل) — من غير أي سؤال
  A.backupNow = () => guard(async () => {
    await DB.makeBackup('manual');
    // v642: وقت النسخة يتسجل على الجهاز فورًا — البانر وكارت الإعدادات بيقروا من نفس الحقيقة دي
    try { DB.backupMark(new Date().toISOString()); } catch (e) { }
    try { await DB.backupPush(true); } catch (e) { }
    try { await bkPhoneFile(); } catch (e) { }
    try { localStorage.setItem('sg_lb', new Date().toISOString()); } catch (e) { }
    try { delete NETC.lastBackup; delete NETC.backups; } catch (e) { }
    toast('تم أخذ نسخة احتياطية ✓', 4000); settings();
  });
  const bkPhoneFile = async () => {
    const txt = DB.backupFile();
    if (!txt) throw new Error('مفيش بيانات');
    await U.download(new Blob([txt], { type: 'application/json' }), 'makhzan-queue-' + new Date().toISOString().slice(0, 10) + '.json');
  };
  A.restore = id => askOnce('استعادة نسخة احتياطية', 'هترجّع كل البيانات زي ما كانت في النسخة دي. اللي اتضاف بعدها هيروح للسلة. هيتعمل نسخة قبل الاستعادة تلقائي. تكمل؟', () => guard(async () => { const snap = await DB.getBackup(id); await DB.applySnapshot(snap); await reload(); toast('اتعملت استعادة ✓'); settings(); }));
  A.restoreFile = inp => guard(async () => { const f = inp.files[0]; if (!f) return; let txt; if (/\.zip$/i.test(f.name)) { await Lib.load('jszip'); const z = await JSZip.loadAsync(await f.arrayBuffer()); txt = await z.file('data.json').async('string'); } else txt = await f.text(); const snap = JSON.parse(txt); if (!snap.documents || !snap.items) { if (Array.isArray(snap.queue) || snap.drafts) { if (!confirm('ده ملف نسخة الطابور والمسودات. أرجّع اللي فيه؟')) return; const r = DB.backupMerge(snap); toast('اترجعت ' + ((r && r.ops) || 0) + ' عملية و' + ((r && r.drafts) || 0) + ' مسودة', 5000); try { DB.flush().catch(() => { }); } catch (e) { } settings(); return; } return alert('الملف مش نسخة صحيحة.'); } if (!confirm(`نسخة فيها ${snap.documents.length} إذن و${snap.items.length} صنف. تستعيدها؟`)) return; await DB.applySnapshot(snap); await reload(); toast('اتعملت استعادة ✓'); settings(); });
  A.undel = (t, id) => guard(async () => {
    await DB.restore(t, id);
    if (t === 'documents') await DB.restoreWhere('document_lines', 'document_id', id);
    if (t === 'items') await DB.restoreWhere('item_ids', 'item_id', id);
    await reload();
    toast('اترجع ✓');
    // الاستعادة بترجّعه للرئيسية على طول، من غير ما يقفل البرنامج ويفتحه
    try { if (location.hash && location.hash !== '#/' && location.hash !== '#') location.hash = '#/'; else await route(); } catch (x) { }
  });
  A.logout = async () => {
    // always end up on the login screen: clear every "already in" flag first, then try the server sign-out (never let a failure block it)
    sessionStorage.removeItem('sg_ok'); localStorage.setItem('sg_out', '1');
    try { DB.kvPut('sg_boot_cache', ''); } catch (x) { }
    try { await Promise.race([DB.logout(), new Promise(r => setTimeout(r, 2500))]); } catch (x) { }
    try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (x) { }
    const u = new URL(location.href); u.search = ''; u.hash = ''; location.replace(u.toString());
  };

  async function flatXlsx(headers, rows, name) { await Lib.load('exceljs'); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(name); ws.addRow(headers).font = { bold: true }; rows.forEach(r => ws.addRow(r)); ws.columns.forEach(c => c.width = 22); return new Blob([await wb.xlsx.writeBuffer()]); }
  A.itemsXlsx = () => guard(async () => { const rows = S.items.map(i => [i.name, i.item_type, i.model, i.size, i.dims, i.part_no, idsOf(i.id).filter(x => x.kind !== 'SECTION').map(x => x.kind + ':' + x.value).join(' | '), i.description, i.used_for]); U.download(await flatXlsx(['الاسم', 'النوع', 'الموديل', 'المقاس', 'الأبعاد', 'Part No', 'SN / PN', 'الوصف', 'بيتستخدم في'], rows, 'Items'), 'items.xlsx'); });
  A.importItems = inp => guard(async () => {
    const f = inp.files[0]; if (!f) return; await Lib.load('exceljs'); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer()); const ws = wb.worksheets[0]; const g = []; ws.eachRow((r, n) => { g[n] = []; for (let c = 1; c <= 12; c++) { let v = r.getCell(c).value; if (v && v.richText) v = v.richText.map(x => x.text).join(''); if (v && v.result != null) v = v.result; g[n].push(v == null ? '' : String(v).trim()); } });
    const h = g[1].map(U.norm); const ci = re => h.findIndex(x => re.test(x)); const c = { name: ci(/^(الاسم|name)/), type: ci(/^(النوع|type)/), model: ci(/^(الموديل|model)/), size: ci(/^(المقاس|size)/), dims: ci(/^(الابعاد|dim)/), pn: ci(/part/), sn: ci(/^sn|^pn|رقم/), desc: ci(/^(الوصف|desc)/), use: ci(/(بيتستخدم|used)/) };
    if (c.name < 0) return alert('لازم يبقى فيه عمود "الاسم" في أول صف.');
    let n = 0; const rows = [], idr = []; for (let r = 2; r < g.length; r++) { const x = g[r]; if (!x || !x[c.name]) continue; const id = DB.uid(); rows.push({ id, name: x[c.name], item_type: c.type >= 0 ? x[c.type] : '', model: c.model >= 0 ? x[c.model] : '', size: c.size >= 0 ? x[c.size] : '', dims: c.dims >= 0 ? x[c.dims] : '', part_no: c.pn >= 0 ? x[c.pn] : '', description: c.desc >= 0 ? x[c.desc] : '', used_for: c.use >= 0 ? x[c.use] : '', used_for_general: true }); if (c.sn >= 0 && x[c.sn]) x[c.sn].split('|').map(s => s.trim()).filter(Boolean).forEach(s => { const m = s.match(/^(SN|PN|MN|BARCODE)\s*[:：]\s*(.+)$/i); idr.push({ id: DB.uid(), item_id: id, kind: m ? m[1].toUpperCase() : 'SN', value: m ? m[2].trim() : s }); }); n++; }
    if (!n || !confirm(`هيضيف ${n} صنف. تكمل؟`)) return; const w0 = Date.now(); await DB.saveMany('items', rows); await DB.saveMany('item_ids', idr); await reload(); toast(DB.saveMsg(w0, n + ' صنف اتضافوا')); items();
  });
  A.fullExport = () => guard(async () => {
    toast('جارٍ تجهيز ملف التصدير…', 8000); await Lib.load('jszip'); const z = new JSZip(); const snap = DB.localSnapshot(); z.file('data.json', JSON.stringify(snap));
    z.file('items.xlsx', await flatXlsx(['الاسم', 'النوع', 'الموديل', 'المقاس', 'الأبعاد', 'Part No', 'SN / PN', 'الوصف', 'بيتستخدم في'], S.items.map(i => [i.name, i.item_type, i.model, i.size, i.dims, i.part_no, idsOf(i.id).filter(x => x.kind !== 'SECTION').map(x => x.kind + ':' + x.value).join(' | '), i.description, i.used_for]), 'Items'));
    z.file('all_lines.xlsx', await flatXlsx(['النوع', 'NO', 'السنة', 'مراجعة', 'التاريخ', 'العميل', 'بيان المعدة', 'بند', 'P.R', 'الوصف', 'عدد', 'متر', 'ك/طن', 'SN', 'PN'], S.docs.flatMap(d => linesOf(d.id).map(l => [(U.DOC_TYPES[d.doc_type] || {}).ar, d.doc_no, d.doc_year, d.revision, d.doc_date, d.customer, d.eq_description, l.line_no, l.pr, l.description, l.qty, l.meters, l.tons, l.sn, l.pn])), 'Lines'));
    // عدّ اللي ما اتحطش في الملف: التصدير ما يقولش «جاهز» وهو ناقص أذون
    const miss = [];
    for (const d of S.docs) {
      const nm = `permits/${d.doc_type}_${d.doc_no || 'draft'}_${d.doc_year}_r${d.revision || 1}.xlsx`;
      try { z.file(nm, await Sheet.exportDocXlsx(d, linesOf(d.id), S.settings, printItem)); }
      catch (x) { miss.push(nm + ' — ' + String((x && x.message) || x).slice(0, 80)); }
    }
    // v644: الصور مش في الزيب (بيانات بس). photo_path في data.json زي ما هو،
    // ولما يترجع الملف على تليفون تاني الصور بتتحمّل من السيرفر بالمسار ده.
    if (miss.length) z.file('missing.txt', 'مش موجود في التصدير (' + miss.length + '):\n' + miss.join('\n'));
    U.download(await z.generateAsync({ type: 'blob' }), 'sigma-store-export-' + U.today() + '.zip');
    toast(miss.length ? ('اتعمل التصدير، بس ناقص ' + miss.length + ' حاجة — قايمتها في missing.txt') : 'التصدير جاهز ✓', miss.length ? 9000 : 2400);
  });

  // ---------------- demo seed ----------------
  A.seed = (quiet) => guard(async () => {
    const L = ['شنطه عده صاح CAT AKL تايواني|1', 'شينيور 1150 وات APT 125MM/مم13 + 25 قطع سرعات (13-12.5-12-11.5-11-10.5-10)(9.5-9-8.5-8-7.5-7-6.5-6-5.5-5-4.5)|1', 'طقم ازي اوت الماني 5 قطع X5PCS|1', 'شنيور صغير 200 وات ELECTRIC MINI DRILL ABT + طقم حجاره جلخ|1', 'زرجينه شنابر|1', 'مفتاح ناحيه وناحيه (10-13-13-19-19)|5', 'فيلر بالبوصه (1.5:25)|1', 'فيلر بالميلي 1مم:0.5مم|1', 'لقمه 1/2 مشرشره (8-10-12)|3', 'يد لقمه 1/2 سينترك|1', 'بنز بيوز|1', 'بنز عازل 8|1', 'LASER TEMPERATURE GUN CROWN MN:CT44037 SN:24071900461|1', 'بنز كلابة 10|1', 'بنز كلابسات فتح 7|1', 'بنز كلابسات قفل 7|1', 'مفتاح زاوية (10-11)(12-13)(14-15)(16-17)(18-19)|5', 'طقم لقم 1/2 نجمه 15 قطعه (10-11-12-13-14-15-17-19-21-22-24-16-20-18)|1', 'طقم الن بالملي مسدس 9 قطع 1.5مم:10مم|1', 'طقم الن بالملي مسدس 9 قطع 1.16مم:3.8مم|1', 'ADAPTOR 1/2 TO 3/4|1', 'مفتاح ناحيه وناحيه (11-15-16-18)|4', 'بيه (8-10-17-19)|4', 'CDI WERAMETER 7112B مفتاح عزم 3/8 الماني|1'];
    const did = DB.uid(); await DB.save('documents', { id: did, doc_type: 'delivery', sys_no: '0027876', doc_no: '2673', doc_year: 2026, revision: 1, doc_date: '2026-11-04', customer: 'SIGMA BASE Maintenance - ورشة الصيانة سيجما بيز', eq_description: 'عهدة ابراهيم المغربي', maintenance_name: 'حسن الصافي', warehouse_name: 'علي جاد', warehouse_name2: 'محمد عبد الباسط', total_qty: 40 });
    await DB.saveMany('document_lines', L.map((t, i) => { const p = t.split('|'); return { document_id: did, line_no: i + 1, pr: 'S.B', description: p[0].replace(/ MN:\S+ SN:\S+/, ''), qty: +p[1], sn: /SN:(\S+)/.test(p[0]) ? p[0].match(/SN:(\S+)/)[1] : null, pn: /MN:(\S+)/.test(p[0]) ? p[0].match(/MN:(\S+)/)[1] : null }; }));
    const i1 = DB.uid(), i2 = DB.uid(); await DB.saveMany('items', [{ id: i1, name: 'E110 مؤشر تدفق', item_type: 'أجهزة قياس', model: 'E110-P-A...-ZB-1PF', description: 'Fluidwell Flow Rate Indicator / Totalizer', used_for: 'قياس وعدّ معدل التدفق على الخطوط', used_for_general: true }, { id: i2, name: 'فلانشة WN', item_type: 'فلانشات', model: 'DIN2633 PN16', size: '2-1/2"', description: 'Weld neck RF ST37.2', used_for_general: true }]);
    await DB.saveMany('item_ids', [{ item_id: i1, kind: 'SN', value: '2338257' }]); await reload(); if (quiet === true) return; toast('اتملت بيانات تجريبية'); A.go('#/home');
  });


  // ---------------- cloud status (URL + anon key come from config.js only) ----------------
  A.cloudCard = () => DB.mode === 'cloud' && DB.isAdmin ? `<div class=card><b>إدارة المستخدمين (مدير بس)</b><input id=ad_nm placeholder="اسم المستخدم" autocapitalize=off autocomplete=off><input id=ad_pw type=password placeholder="كلمة سر جديدة (8 حروف على الأقل)" autocomplete=new-password><button class="btn sm" onclick="A.adReset()">غيّر كلمة سره</button><button class="btn sm sec" onclick="A.adAdd()">ضيفه للمخزن</button><div class=sm>الحساب نفسه بيتعمل من لوحة Supabase، وبعدين تضيفه هنا.</div></div>` : '';
  A.adReset = () => guard(async () => { const n = $('#ad_nm').value.trim(), p = $('#ad_pw').value; if (!n || !p) return alert('اكتب الاسم وكلمة السر الجديدة.'); if (p.length < 8) return alert('كلمة السر 8 حروف على الأقل.'); if (!confirm('تغيّر كلمة سر "' + n + '"؟ هيتسجل خروجه من كل الأجهزة.')) return; await DB.adminReset(n, p); $('#ad_pw').value = ''; toast('كلمة السر اتغيّرت ✓'); });
  A.adAdd = () => guard(async () => { const n = $('#ad_nm').value.trim(); if (!n) return alert('اكتب اسم المستخدم.'); await DB.adminAdd(n); toast('اتضاف للمخزن ✓'); });

  // ---------------- login & boot ----------------
  const LOCK = {
    has: () => !!localStorage.getItem('sg_pin'),
    hash: async (pin) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sigma:' + pin)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); },
    bio: () => localStorage.getItem('sg_cred')
  };
  const FP = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#ff5d6a" stroke-width="1.6" stroke-linecap="round"><path d="M12 11v3.5c0 2-.5 3.5-1.5 5"/><path d="M8.5 9.5A4 4 0 0 1 16 11v2.5c0 1.8-.3 3.3-.9 4.8"/><path d="M5.5 10a6.5 6.5 0 0 1 13 1v2c0 1.5-.2 2.8-.6 4"/><path d="M5 14c0 1.3-.1 2.4-.4 3.5"/><path d="M8.5 14.5c0 1.5-.2 2.7-.6 3.8"/></svg>';
  const RING = '';
  // الدخول بزرار واحد: لو فيه بيانات جهاز في config.js الشاشة بتطلع من غير خانات
  const DEVICE = () => { const c = window.ERP_CONFIG || {}; return (c.DEVICE_USER && c.DEVICE_PASS) ? { u: String(c.DEVICE_USER).trim().toLowerCase(), p: String(c.DEVICE_PASS) } : null; };
  let LG_FIELDS = false;
  const lockName = () => { try { const n = ((S.settings && S.settings.nick) || '').trim(); if (n) return n; } catch (x) { } return 'كني'; };
  function loginScreen(msg) {
    document.body.classList.add('lg');
    const dev = DEVICE() && !LG_FIELDS;
    app.innerHTML = `<div class="lgp lkc2"><div class=lkc>
<div class=lkh><div class=msig><img src="icon-192.png" alt=""></div><b>MAKHZAN ERP</b></div>
<div class=lkg>أهلاً ${e(lockName())}</div>
<div class=lks>ادخل بالاسم وكلمة السر</div>
<div class=lgf>${dev ? '' : '<input id=nm placeholder="الاسم" autocomplete="username" autocapitalize=off><input id=pw type=password placeholder="كلمة السر" autocomplete="current-password" onkeydown="if(event.key===\'Enter\')A.doLogin()">'}<div class=lgb onclick="A.doLogin()">دخول</div>
${dev ? '' : '<div class=lgl><span onclick="A.forgot()">كلم مدير المخزن</span></div>'}</div>
</div><div class=lgn>${msg || 'البيانات محفوظة ومشفرة في قاعدة بيانات MAKHZAN ERP'}</div></div>`;
  }
  A.doLogin = () => guard(async () => {
    // lock after 5 wrong tries (30s, doubling, max 15 min). The server also rate-limits sign-ins.
    let lk = {}; try { lk = JSON.parse(localStorage.getItem('sg_lk') || '{}'); } catch (x) { }
    if (lk.until && Date.now() < lk.until) return toast('محاولات غلط كتير. استنى ' + Math.ceil((lk.until - Date.now()) / 1000) + ' ثانية');
    const dev = DEVICE(), nmEl = $('#nm'), pwEl = $('#pw'), oneTap = !nmEl && !pwEl && !!dev;
    try { await DB.login(oneTap ? dev.u : nmEl.value, oneTap ? dev.p : pwEl.value); }
    catch (x) {
      // لو الدخول التلقائي وقف (كلمة السر اتغيرت مثلاً) بنرجّع الخانات بدل ما يقفل عليه
      if (oneTap) { LG_FIELDS = true; loginScreen('الدخول التلقائي مش شغال دلوقتي. اكتب الاسم وكلمة السر.'); return; }
      const n = (lk.n || 0) + 1, o = { n }; if (n >= 5) o.until = Date.now() + Math.min(900, 30 * Math.pow(2, n - 5)) * 1000; localStorage.setItem('sg_lk', JSON.stringify(o)); throw new Error('الاسم أو كلمة السر غلط');
    }
    localStorage.removeItem('sg_lk'); localStorage.removeItem('sg_out'); sessionStorage.setItem('sg_ok', '1'); const u = new URL(location.href); u.search = ''; location.replace(u.toString()); });
  A.forgot = () => alert('مفيش استرجاع كلمة سر بنفسك. كلم مدير المخزن وهو يغيّرها لك.');
  function lockScreen(onOk, demo) {
    document.body.classList.add('lg'); let pin = '', tries = 0;
    const dots = () => '<i class=' + (pin.length > 0 ? 'on' : '') + '></i><i class=' + (pin.length > 1 ? 'on' : '') + '></i><i class=' + (pin.length > 2 ? 'on' : '') + '></i><i class=' + (pin.length > 3 ? 'on' : '') + '></i>';
    app.innerHTML = `<div class="lgp lk"><div class=lkc><div class=lkh><div class=msig><img src="icon-192.png" alt=""></div><b>MAKHZAN ERP</b></div><div class=lkg>أهلاً ${e(lockName())}</div><div class=lks>ادخل الـ PIN أو استخدم البصمة</div><div class=dots id=dots>${dots()}</div>
<div class=pad>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button onclick="A.pk('${n}')">${n}</button>`).join('')}<button class=fpb onclick="A.bio()">${FP}</button><button onclick="A.pk('0')">0</button><button class=ghost onclick="A.pk('c')">مسح</button></div>
<div class=lkx onclick="A.logout()">دخول بالاسم وكلمة السر</div></div></div>`;
    const ok = () => { sessionStorage.setItem('sg_ok', '1'); document.body.classList.remove('lg'); onOk(); };
    A.pk = async (k) => {
      if (k === 'c') pin = ''; else if (pin.length < 4) pin += k;
      $('#dots').innerHTML = dots();
      if (pin.length === 4) {
        const good = demo ? pin === '1234' : (await LOCK.hash(pin)) === localStorage.getItem('sg_pin');
        if (good) return ok();
        tries++; pin = ''; setTimeout(() => { $('#dots').innerHTML = dots(); }, 250); toast('PIN غلط');
        if (tries >= 5) { localStorage.setItem('sg_out', '1'); try { await DB.logout(); } catch (x) { } localStorage.removeItem('sg_pin'); localStorage.removeItem('sg_cred'); location.reload(); }
      }
    };
    A.bio = async () => {
      try {
        const id = LOCK.bio(); if (!id) return toast('البصمة مش متفعّلة. فعّلها من الإعدادات');
        const raw = Uint8Array.from(atob(id), c => c.charCodeAt(0));
        await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ id: raw, type: 'public-key' }], userVerification: 'required', timeout: 60000 } });
        ok();
      } catch (x) { toast('البصمة ماشتغلتش، استخدم الـ PIN'); }
    };
    if (LOCK.bio() && !demo) setTimeout(() => A.bio(), 400);
  }
  A.setPin = () => guard(async () => {
    const p = prompt('اكتب PIN من 4 أرقام'); if (p == null) return; if (!/^\d{4}$/.test(p)) return alert('لازم 4 أرقام');
    if (prompt('اكتب الـ PIN تاني للتأكيد') !== p) return alert('مش متطابق');
    localStorage.setItem('sg_pin', await LOCK.hash(p)); sessionStorage.setItem('sg_ok', '1');
    if (window.PublicKeyCredential && confirm('تفعّل فتح التطبيق بالبصمة كمان؟')) {
      try {
        const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'MAKHZAN' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'admin', displayName: 'كني' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
        localStorage.setItem('sg_cred', btoa(String.fromCharCode(...new Uint8Array(cred.rawId)))); toast('اتفعّلت البصمة');
      } catch (x) { toast('البصمة مش متاحة على الجهاز ده. الـ PIN شغال'); }
    } else toast('اتحفظ الـ PIN');
    route();
  });
  A.clearPin = () => { localStorage.removeItem('sg_pin'); localStorage.removeItem('sg_cred'); toast('اتشال الـ PIN'); route(); };
  A.chgPw = () => guard(async () => { const p = prompt('كلمة السر الجديدة (8 حروف على الأقل)'); if (!p) return; if (p.length < 8) return alert('قصيرة'); await DB.changePassword(p); toast('اتغيرت كلمة السر'); });

  // ---------- v437: التحديث بيوصل من أول فتحة من غير ما ننزّل كل الملفات كل مرة ----------
  // الصفحة بتفتح من الكاش فورًا. هنا بنسأل عن config.js بس (نص صغير) ولو رقم البناء اللي على
  // السيرفر مختلف عن الشغال، بنخلي الـSW يحدّث ملفاته وبنعمل reload مرة واحدة.
  const UPD_K = 'sg_upd_try';
  // ===== v560: ممنوع أي reload وفيه شغل مش متحفظ =====
  const UPD = { ready: false, build: '' };
  const hasWork = () => {
    try {
      const h = location.hash || '';
      if (/^#\/(doc\/(new|[^/]+\/edit)|item\/(new|[^/]+)|equip\/[^/]+\/edit)/.test(h)) return true;
      if (S.F && S.F.doc) return true;                       // فورم مفتوح = شغل جاري
      const ins = [...document.querySelectorAll('input,textarea,select')];
      if (ins.some(x => x && x.type !== 'hidden' && x.type !== 'checkbox' && x.type !== 'radio' && String(x.value || '').trim())) return true;
      const dr = (Draft.list ? Draft.list() : []).filter(x => { const F = (x && x.F) || {}, L = F.lines || [], d = F.doc || {}; return L.some(l => ((l && l.description) || '').trim()) || !!d.doc_no || !!d.customer || !!d.eq_description; });
      return dr.length > 0;
    } catch (x) { return false; }
  };
  function showBar(id, txt, lbl, fn, lbl2, fn2) {
    try {
      let b = document.getElementById(id);
      if (!b) {
        b = document.createElement('div'); b.id = id;
        b.style.cssText = 'position:fixed;left:10px;right:10px;bottom:calc(var(--navh,64px) + 12px);z-index:9998;background:#0F1B2D;color:#fff;border-radius:14px;padding:10px 12px;display:flex;align-items:center;gap:10px;font:600 12.5px/1.5 Cairo,sans-serif;box-shadow:0 10px 24px rgba(15,27,45,.28);direction:rtl';
        document.body.appendChild(b);
      }
      b.innerHTML = '<span style="flex:1">' + U.e(txt) + '</span>';
      if (lbl && fn) {
        const btn = document.createElement('button'); btn.textContent = lbl;
        btn.style.cssText = 'background:#F5B942;color:#0F1B2D;border:0;border-radius:10px;padding:8px 12px;font:800 12px Cairo,sans-serif;flex:none';
        btn.onclick = ev => { try { ev.stopPropagation(); } catch (x) { } try { fn(); } catch (x) { } };
        b.appendChild(btn);
      }
      // v574: إجراء تاني جنبه (زي «حذف») عشان الشريط ما يبقاش بيجبره على حاجة واحدة
      if (lbl2 && fn2) {
        const btn2 = document.createElement('button'); btn2.textContent = lbl2;
        btn2.style.cssText = 'background:transparent;color:#FF8A80;border:1px solid rgba(255,138,128,.55);border-radius:10px;padding:8px 12px;font:800 12px Cairo,sans-serif;flex:none';
        btn2.onclick = ev => { try { ev.stopPropagation(); } catch (x) { } try { fn2(); } catch (x) { } };
        b.appendChild(btn2);
      }
    } catch (x) { }
  }
  const hideBar = id => { try { const b = document.getElementById(id); if (b) b.remove(); } catch (x) { } };
  function showUpdBar() {
    showBar('updbar', 'فيه تحديث جاهز — هيتم بعد الحفظ', 'حدّث دلوقتي', () => {
      try { Draft.save(); } catch (x) { }              // المسودة الأول، فمفيش حاجة بتضيع
      hideBar('updbar');
      try { localStorage.setItem(UPD_K, UPD.build); } catch (x) { }
      try { location.reload(); } catch (x) { }
    });
  }
  const maybeUpd = () => {
    try {
      if (!UPD.ready) return;
      if (hasWork()) return;
      hideBar('updbar');
      setTimeout(() => { try { localStorage.setItem(UPD_K, UPD.build); location.reload(); } catch (x) { } }, 1200);
    } catch (x) { }
  };
  function showDraftBar() {
    // v578: محمد طلب إلغاء الشريط السفلي — كارت «إذن محفوظ» اللي في الرئيسية كفاية
    try { hideBar('draftbar'); } catch (x) { }
    return;
    try {
      if (/^#\/(doc|item)\//.test(location.hash || '')) return;   // الفورم نفسه بيرجّع المسودة
      const dr = (Draft.list ? Draft.list() : []).filter(x => { const F = (x && x.F) || {}, L = F.lines || [], d = F.doc || {}; return L.some(l => ((l && l.description) || '').trim()) || !!d.doc_no || !!d.customer || !!d.eq_description; });
      if (!dr.length) return;
      const x = dr[0]; let when = ''; try { when = new Date(x.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { }
      showBar('draftbar', 'فيه إذن محفوظ من ' + when + ' — تكمل؟', 'استكمال',
        () => { hideBar('draftbar'); try { A.restoreDraft(x.type); } catch (e) { } },
        'حذف', () => { hideBar('draftbar'); try { A.dropDraft(x.type); } catch (e) { } });
    } catch (x) { }
  }
  function checkBuild() {
    try { if ((localStorage.getItem(UPD_K) || '') === window.APP_VER) return; } catch (x) { }
    const go = async () => {
      let txt = '';
      // v501: مفيش فحص بناء والجهاز أوفلاين/الشبكة ميتة، ومهلة ٣ ثواني بدل ما الطلب يقعد في الطابور
      try { if (netDown()) return; } catch (x) { }
      try {
        const ctl = new AbortController();
        const tm = setTimeout(() => { try { ctl.abort(); } catch (x) { } }, 3000);
        const r = await fetch('config.js?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal }).finally(() => clearTimeout(tm));
        if (!r || !r.ok) return;
        txt = await r.text();
      } catch (x) { return; }
      const m = /BUILD\s*:\s*['"]([^'"]+)['"]/.exec(txt);
      const remote = m ? m[1] : '';
      if (!remote || remote === window.APP_VER) return;
      const doReload = () => { try { localStorage.setItem(UPD_K, remote); } catch (x) { } try { location.reload(); } catch (x) { } };
      // v560: فيه شغل مفتوح؟ مفيش reload — شريط صغير يقول إن التحديث مستني
      const reload = () => { if (hasWork()) { UPD.ready = true; UPD.build = remote; showUpdBar(); return; } doReload(); };
      const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!sw) return reload();
      let done = false;
      const onMsg = ev => { if (ev.data && ev.data.type === 'refreshed') { done = true; reload(); } };
      try { navigator.serviceWorker.addEventListener('message', onMsg); } catch (x) { return reload(); }
      try { sw.postMessage({ type: 'refresh', v: remote }); } catch (x) { return reload(); }
      setTimeout(() => { if (!done) reload(); }, 20000);
    };
    setTimeout(go, 2500);
  }
  try { window.__checkBuild = checkBuild; } catch (x) { }

  async function boot() {
    // v437: أول فتحة بعد أي تحديث بتعمل سحب كامل مرة واحدة (عشان مفيش صف قديم يفضل ناقص)
    try { if (localStorage.getItem('sg_seen_ver') !== window.APP_VER) { localStorage.removeItem('sg_sync_v437'); localStorage.removeItem('sg_sync_full'); localStorage.setItem('sg_seen_ver', window.APP_VER); } } catch (x) { }
    // أول 6 ثواني من الفتح: أي محاولة من الموبايل يرجّع كارت قديم بترجع للمخزن قبل الرسم
    try { window.__LAUNCH = true; setTimeout(() => { window.__LAUNCH = false; }, 6000); } catch (x) { }
    // البرنامج بيفتح على قايمة المعدات: لو الموبايل فتح على كارت معدة (من آخر مرة)، نرجّعه للقايمة قبل أي رسم
    try { if (/^#\/equip\/[^/]+$/.test(location.hash || '')) history.replaceState(null, '', location.pathname + location.search + '#/items'); } catch (x) { }
    // v501: الشاشة البيضا وقت التحميل بقت هيكل تحميل بنفس شكل الرئيسية (والـbst جواه عشان شاشة البداية تقفل زي ما هي)
    if (!window.__CACHED_HOME) app.innerHTML = skelHome();
    let bootStep = 'بداية التشغيل';
    const bstep = n => { bootStep = n; const el = document.getElementById('bst'); if (el) el.textContent = n; };
    DB.step = bstep;
    // watchdog: if boot hangs, say where instead of staying on the loading card
    setTimeout(() => { if (document.getElementById('bst')) { app.innerHTML = '<div class=card>التحميل اتأخر. آخر خطوة: ' + e(bootStep) + '<br><br><span class=chip onclick="location.reload()">إعادة المحاولة</span></div>'; } }, 25000);
    const noAcc = () => { document.body.classList.add('lg'); app.innerHTML = '<div class=lgp><div class=lgt><b>MAKHZAN ERP</b><span>الحساب ده مش مضاف للمخزن. كلم مدير المخزن.</span></div><div class=lgf><div class=lgb onclick="A.logout()">خروج</div></div></div>'; };
    // v501: مفيش بوابة أوفلاين في الفتح: البرنامج بيفتح من النسخة المحفوظة على الموبايل دايمًا،
    // والنت بقى للتحديث بعد الرسم — مش شرط للفتح.
    let snap = null;
    if (DB.mode === 'cloud' && !/login=1/.test(location.search) && !(localStorage.getItem('sg_out') && !DEVICE())) {
      // v501: النسخة المحفوظة بتتقرا من الجهاز الأول (IndexedDB محلي) — مفيش أي شبكة في المسار ده.
      // المهلة ٢.٥ ثانية أمان للتخزين نفسه بس (لو اتعلّق)، مش انتظار للسيرفر.
      let raw = null;
      // v501: التخزين المحلي المتزامن الأول — أسرع مسار وأكيد أوفلاين (مفيش أي انتظار)
      try { raw = localStorage.getItem('sg_boot_ls'); } catch (x) { }
      if (!raw) { try { raw = await Promise.race([DB.kvGet('sg_boot_cache'), new Promise(r => setTimeout(() => r(null), 2500))]); } catch (x) { raw = null; } }
      try { snap = raw ? JSON.parse(raw) : null; } catch (x) { snap = null; }
      if (!(snap && snap.v === 1 && snap.user && snap.ws && Array.isArray(snap.items))) snap = null;
    }
    if (!snap && DB.mode === 'cloud' && !/login=1/.test(location.search) && DEVICE()) snap = { v: 1, user: null, ws: null, isAdmin: false, items: [], ids: [], docs: [], lines: [], settings: {}, cold: true };
    if (snap) return fastBoot(snap, noAcc);
    bstep('اتصال بالسيرفر');
    let r = await DB.init().catch(x => { app.innerHTML = '<div class=card>مش قادر يتصل بالسيرفر: ' + e(x.message) + '<br>اتأكد من النت والإعدادات.</div>'; return null; });
    if (!r) return;
    // مفيش شاشة دخول: لو مفيش جلسة، البرنامج بيدخل لوحده ببيانات الجهاز من config.js
    // في وضع الجهاز (DEVICE_USER في config.js) مفيش شاشة دخول خالص: علامة الخروج القديمة بتتجاهل
    const devCfg = DEVICE();
    const explicit = /login=1/.test(location.search) || (!devCfg && !!localStorage.getItem('sg_out'));
    let silentFail = false;
    if (!explicit && (r.needLogin || r.noAccess)) {
      const dev = DEVICE();
      if (dev) {
        try {
          await DB.login(dev.u, dev.p);
          r = await DB.init().catch(() => null) || { ok: false, needLogin: true };
        } catch (x) { r = { ok: false, needLogin: true }; }
        if (r.needLogin) { LG_FIELDS = true; silentFail = true; }
        else { try { localStorage.removeItem('sg_out'); } catch (x) { } }
      }
    }
    if (r.noAccess) return noAcc();
    if (r.needLogin || explicit) { if (explicit) LG_FIELDS = true; return loginScreen(silentFail ? 'الدخول التلقائي مش شغال دلوقتي. اكتب الاسم وكلمة السر.' : ''); }
    // الـ PIN والبصمة اتشالوا خلاص: أي بيانات قديمة بتتشال والبرنامج بيفتح على طول
    try { localStorage.removeItem('sg_pin'); localStorage.removeItem('sg_cred'); } catch (x) { }
    sessionStorage.setItem('sg_ok', '1');
    bstep('تحميل البيانات');
    return start();
  }
  // demo only: remove duplicate copies of the two sample items (older builds re-seeded them); copies go to the trash, never hard-deleted
  async function dedupeDemo() {
    const seen = new Set(); let ch = false;
    for (const i of S.items.slice().sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))) {
      if (!['E110 مؤشر تدفق', 'فلانشة WN'].includes(i.name) || i.photo_path) continue;
      if (seen.has(i.name)) { await DB.remove('items', i.id); await DB.removeWhere('item_ids', 'item_id', i.id); ch = true; } else seen.add(i.name);
    }
    if (ch) await reload();
  }
  async function start() {
    document.body.classList.remove('lg');
    await reload();
    if (DB.mode === 'demo') { await dedupeDemo(); if (/seed=1/.test(location.search) && !S.docs.length && !S.items.length && !localStorage.getItem('sg_seeded')) { localStorage.setItem('sg_seeded', '1'); await A.seed(true); } }
    return startUi();
  }
  // open at once from the saved copy; sign-in and sync happen behind it and never block the screen
  async function fastBoot(snap, noAcc) {
    DB.user = snap.user; DB.ws = snap.ws; DB.isAdmin = !!snap.isAdmin;
    applyData([snap.items, snap.ids, snap.docs, snap.lines, snap.settings]);
    let done;
    DB._gate = new Promise(r => { done = r; });
    // v501: البوابة (اللي بتخلّي قراءات البيانات تستنى مزامنة الفتح) تتفتح بعد ٢.٥ ثانية بالكتير —
    // قبل كده أول ضغطة بعد الفتح كانت بتستنى المزامنة كلها (لحد ٣٠ ثانية) والشاشة مش بتتغير.
    let GATE_T = 0;
    // v501: أوفلاين = علامة التطبيق أو الجهاز نفسه — قبل كده الدالة دي كانت مستخدمة ومالهاش تعريف
    const offNow = () => { try { return !!(window.DB && DB.offline && DB.offline()) || navigator.onLine === false; } catch (x) { return false; } };
    const gateMax = () => { clearTimeout(GATE_T); GATE_T = setTimeout(() => { try { done(); DB._gate = null; } catch (x) { } }, 2500); };
    gateMax();
    document.body.classList.remove('lg');
    const ui = startUi();
    let SYNC_TRY = 0;
    const sync = async () => {
      // أوفلاين: مفيش أي محاولة اتصال؛ أول ما النت يرجع بنزامن لوحدنا
      if (offNow()) {
        try { netSet(false); } catch (x) { }
        clearTimeout(GATE_T); done(); DB._gate = null;
        window.addEventListener('online', () => { try { SYNC_TRY = 0; sync(); } catch (x) { } }, { once: true });
        return;
      }
      if (SYNC_TRY) { DB._gate = new Promise(r => { done = r; }); gateMax(); }
      let bad = '';
      // لو السيرفر ما ردّش في ثانيتين: الشاشة تفضل على الكاش اللي متعرض بالفعل،
      // والمؤشر يبقى «مفيش نت» بدل ما يفضل معلق من غير ما نعرف.
      let SLOW = false;
      const wd = setTimeout(() => {
        SLOW = true;
        // v446: الشاشة تقول «مفيش نت» من غير ما نصبغ النقطة حمرا من غير دليل — الفحص الحقيقي هو اللي يقرر
        try { srvCheck(); } catch (x) { }
        try { toastQuick('مفيش نت — بتشوف آخر نسخة محفوظة', 2500); } catch (x) { }
      }, 2000);
      try {
        let r = await DB.init().catch(() => null);
        if (!r || r.needLogin || r.noAccess) {
          const dev = DEVICE();
          if (dev) { try { await DB.login(dev.u, dev.p); r = await DB.init().catch(() => null); } catch (x) { r = null; if (/غلط/.test(String(x && x.message))) bad = 'pw'; } }
        }
        if (r && r.ok) {
          netSet(true);
          if (SLOW) { try { toast('النت رجع ✓', 1800); } catch (x) { } }
          try { localStorage.removeItem('sg_out'); } catch (x) { }
          sessionStorage.setItem('sg_ok', '1');
          const sig = dataSig();
          await reload(true);
          setTimeout(() => { try { setLoad(); } catch (x) { } }, 1500);
          if (dataSig() !== sig && STASHABLE.test(location.hash || '#/home') && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) {
            // v480: مش بنستبدل الصفحة تحت صباع محمد — لو فيه ضغطة في آخر ٩٠٠ مللي ثانية، بنستنى لحد ما تخلص
            const wt = (window.__LAST_TAP || 0) + 900 - Date.now();
            if (wt > 0) await new Promise(r => setTimeout(r, wt));
            STASH_KEY = ''; await route();
          }
        } else if (r && r.noAccess) { done(); return noAcc(); }
        else if (bad === 'pw') { done(); LG_FIELDS = true; return loginScreen('الدخول التلقائي مش شغال دلوقتي. اكتب الاسم وكلمة السر.'); }
        // مفيش رسائل: الحرف بيتحول أحمر لوحده، وبنحاول تاني في صمت
        else if (r && r.needLogin && !r.lib) {
          // v639: مفيش أي حاجة في الواجهة. بنحاول نجدد الجلسة في الهدوم، ولو فشل بنعلّم بس
          let revived = false;
          try { revived = await DB.revive(); } catch (x) { revived = false; }
          if (revived) { try { localStorage.removeItem('sg_out'); } catch (x) { } SYNC_TRY = 0; return sync(); }
          try { DB.setNoSession(true); } catch (x) { }
          SYNC_TRY = 20;
        }
        else if (!(r && r.ok)) { SYNC_TRY++; netSet(false); if (!offNow() && SYNC_TRY <= 12) setTimeout(sync, Math.min(60000, 5000 * Math.pow(2, Math.min(SYNC_TRY - 1, 4)))); }
      } catch (x) { console.warn('background sync', x); }
      clearTimeout(wd);
      clearTimeout(GATE_T); done(); DB._gate = null;
    };
    sync();
    return ui;
  }
  async function startUi() {
    window.addEventListener('hashchange', route);
    window.addEventListener('resize', () => { if (PERF.resizeFrame) cancelAnimationFrame(PERF.resizeFrame); PERF.resizeFrame = requestAnimationFrame(() => { PERF.resizeFrame = 0; hydrate(); }); }, { passive: true });
    // automatic backup if the last one is older than a day (server cron does it too when enabled)
    DB.step && DB.step('فتح الشاشة');
    // البرنامج بيفتح على قايمة المخزن دايمًا — مش على كارت معدة اتبقى من مرة فاتت
    try {
      const h0 = String(location.hash || '');
      if (/^#\/equip\/[^/]+\/?(edit)?$/.test(h0)) history.replaceState(null, '', location.pathname + location.search + '#/items');
    } catch (x) { }
    await route();
    setTimeout(() => { try { checkBuild(); } catch (x) { } }, 1500);
    setTimeout(() => { try { showDraftBar(); } catch (x) { } }, 900);
    // v437: نقرا الـembeddings من مكانها الجديد (لو موجود)، وبعدها ننقلها مرة واحدة من settings
    setTimeout(() => {
      try {
        if (!window.Local || !Local.hydrate) return;
        Local.hydrate().then(() => { try { if (window.DB && DB.migrateKV) DB.migrateKV(); } catch (x) { } }).catch(() => { });
      } catch (x) { }
    }, 5000);
    setTimeout(() => { try { window.Equip && Equip.warm && Equip.warm(); } catch (x) { } }, 0);
    // v476: موديل التعرّف بيتحمّل في الخلفية بعد ما الشاشة تفتح — مش وقت التصوير
    // v501: تحميل موديل التعرّف مرة واحدة لكل إصدار، ومش على شبكة ميتة (كان بيحاول مع كل فتحة بعد ١٥ ثانية)
    setTimeout(() => {
      try {
        if (!window.Vision || !Vision.warm) return;
        if (netDown()) return;
        if (localStorage.getItem('sg_vwarm') === window.APP_VER) return;
        localStorage.setItem('sg_vwarm', window.APP_VER);
        Vision.warm();
      } catch (x) { }
    }, 45000);
    try { window.__APP_UI = 1; } catch (x) { }
    // v480: لو محمد داس وهو لسه بيفتح، الضغطة اتنفذت هنا
    try { window.__replayTap && window.__replayTap(); } catch (x) { }
    try { window.__splashDone && window.__splashDone(); } catch (x) { }
    // v501: نسخة احتياطية تلقائية مرة واحدة في اليوم على الجهاز، وأوفلاين ما بتحاولش خالص.
    // قبل كده كانت بتحاول ترفع على السيرفر مع كل فتحة.
    setTimeout(() => {
      try {
        if (netDown()) return;
        const last = +(localStorage.getItem('sg_ab') || 0);
        if (Date.now() - last < 864e5) return;
        DB.lastBackupAt().then(lb => {
          if (lb && Date.now() - new Date(lb) <= 864e5) { try { localStorage.setItem('sg_ab', String(Date.now())); } catch (x) { } return; }
          if (netDown()) return;
          try { localStorage.setItem('sg_ab', String(Date.now())); } catch (x) { }
          return DB.makeBackup('auto');
        }).catch(x => console.warn('auto backup', x));
      } catch (x) { }
    }, 20000);
    // v437: مفيش تحميل للمعدات في الخلفية مع كل فتحة — بتتحمّل أول ما تفتح شاشة محتاجاها (route تحت)
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      // a new version takes over on the first open: when a new worker replaces the old one, reload once, only when nothing is in progress
      const hadCtl = !!navigator.serviceWorker.controller;
      let rl = false;
      const idle = () => {
        const a = document.activeElement, t = a && a.tagName;
        if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return false;
        if (/^#\/qr/.test(location.hash)) return false;
        if (document.querySelector('.sheet,.pvfull,.eqo,.eqx,video')) return false;
        return ![...document.querySelectorAll('input,textarea')].some(x => x.type !== 'hidden' && x.type !== 'checkbox' && x.type !== 'radio' && x.value);
      };
      const upd = (n) => {
        if (rl) return; let last = 0; try { last = +(localStorage.getItem('mk_upd') || 0); } catch (x) { }
        if (Date.now() - last < 120000) return;
        if (idle() && !hasWork()) { rl = true; try { localStorage.setItem('mk_upd', String(Date.now())); } catch (x) { } location.reload(); }
        else if (hasWork()) { UPD.ready = true; UPD.build = window.APP_VER || ''; try { showUpdBar(); } catch (x) { } }
        else if (n < 20) setTimeout(() => upd(n + 1), 3000);
      };
      if (hadCtl) navigator.serviceWorker.addEventListener('controllerchange', () => upd(0));
      navigator.serviceWorker.register('sw.js').then(r => {
        document.addEventListener('visibilitychange', () => { if (!document.hidden) { try { r.update(); } catch (x) { } } });
      }).catch(() => { });
    }
  }
  // APP بيتعرّف قبل boot: أي كود بيشتغل أثناء التشغيل (معدات، إضافات، تصوير) بيلاقي guard موجود
  // اللوجو (99 كيلو) مش محتاجينه غير في تصدير الإكسل — بنحمّله في الخلفية بعد ما الشاشة تفتح، عشان فتح البرنامج يبقى أسرع
  A.needLogo = () => new Promise(res => {
    if (window.LOGO_B64) return res(true);
    const sc = document.createElement('script');
    sc.src = 'logo.js'; sc.onload = () => res(true); sc.onerror = () => res(false);
    document.head.appendChild(sc);
  });
  setTimeout(() => { try { A.needLogo(); } catch (x) { } }, 2500);
  window.APP = { S, toast, guard, reload, setPage, top, route, go: A.go, sysBack: A.sysBack, blankLine, needLogo: A.needLogo, logo: LOGO, logoA: LOGO_A };
  // ---- البرنامج يفتح على قايمة المعدات مهما حصل ----
  // الموبايل ساعات بيرجّع آخر صفحة (كارت معدة) بعد ما الصفحة تكون فتحت، فالفحص بيتكرر أول 5 ثواني،
  // وبيشتغل بس لو محمد ما لمسش الشاشة — عشان لو هو اللي فتح الكارت بإيده يفضل زي ما هو.
  let USER_TOUCH = false;
  try {
    ['touchstart', 'pointerdown', 'keydown', 'wheel', 'mousedown'].forEach(ev =>
      document.addEventListener(ev, () => { USER_TOUCH = true; window.__TOUCHED = true; }, { passive: true, capture: true }));
  } catch (x) { }
  const killLaunchCard = () => {
    try {
      if (USER_TOUCH) return;
      if (!/^#\/(equip|item|doc)\/[^/]+/.test(location.hash || '')) return;
      history.replaceState(null, '', location.pathname + location.search + '#/items');
      try { if (typeof route === 'function') route(); } catch (x) { }
    } catch (x) { }
  };
  [150, 400, 800, 1400, 2200, 3200, 4500].forEach(t => setTimeout(killLaunchCard, t));

  // ---- ارتفاع الكيبورد للشيتات ولشاشة الدخول (مش بيلمس أي ضغط) ----
  (function () {
    const vv = window.visualViewport;
    if (!vv) return; // مفيش visualViewport: --kb يفضل 0 والسلوك زي ما هو
    const root = document.documentElement;
    // شاشة الدخول: لو زرار الدخول وقع تحت الكيبورد بنزحلق الشاشة بمقدار اللي اتقطع بس
    const keepBtn = () => {
      try {
        const p = document.querySelector('.lgp'); if (!p) return;
        const b = p.querySelector('.lgb'); if (!b) return;
        const vh = vv ? vv.height : (window.innerHeight || 0);
        const over = Math.ceil(b.getBoundingClientRect().bottom - (vh - 12));
        if (over > 0) p.scrollTop += over;
      } catch (x) { }
    };
    const setKb = () => {
      try {
        const h = Math.round((window.innerHeight || 0) - vv.height - (vv.offsetTop || 0));
        root.style.setProperty('--kb', (h > 0 ? h : 0) + 'px');
        keepBtn();
      } catch (x) { }
    };
    vv.addEventListener('resize', setKb);
    vv.addEventListener('scroll', setKb);
    document.addEventListener('focusout', setKb);
    setKb();
  })();

  // ---- أي لمسة بره خانة إدخال تقفل الكيبورد — بعد ما اللمسة تتنفّذ (bubble click) ----
  document.addEventListener('click', ev => {
    try {
      const t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"]')) return;
      const a = document.activeElement;
      if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      // بعد ما الـclick يخلص خالص (الزرار نفّذ الأول) — مش بين pointerdown و click
      setTimeout(() => { try { a.blur(); } catch (x) { } }, 0);
    } catch (x) { }
  }, false);

  boot();
})();



