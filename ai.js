// MAKHZAN AI — مساعد المخزن.  v555: نواة استدلال بأدوات (tool loop) بدل قالب ردود.
// - الأرقام كلها بتتحسب هنا في الكود بنفس دوال الشاشات (Extras.keyOf / Extras.balance / سجل الحركات).
//   الموديل ممنوع يحسب: شغله يصيغ الرد بالعربي ويفسّر بس.
// - المفتاح على التليفون لوحده (مفيش مفتاح في الكود ولا في الريبو).
// - Gemini (مجاني، نفس مفتاح قراءة الأذون) أو OpenAI (بفلوس، مفتاحه في الإعدادات).
// - كل رقم في الرد جنبه مصدره، عشان محمد يقدر يراجعه.
(function () {
  const A = (window.A = window.A || {});
  const M = (window.MZAI = {});
  const e = s => U.e(s);
  const St = () => (window.APP && window.APP.S) || { items: [], ids: [], docs: [], lines: [], settings: {} };
  const LS = { prov: 'mz_ai_prov', okey: 'mz_ai_okey', chat: 'mz_ai_chat' };
  const OMODEL = 'gpt-4.1-mini';
  const OUTD = ['delivery', 'custody', 'site', 'disassembly'], IND = ['entry', 'return'];
  const dirOf = t => OUTD.indexOf(t) >= 0 ? 'out' : IND.indexOf(t) >= 0 ? 'in' : 'n';
  const AR = t => ((U.DOC_TYPES || {})[t] || {}).ar || t;
  const nz = n => { const v = Math.round((+n || 0) * 1000) / 1000; return v === 0 ? 0 : v; };
  const fdate = d => (U.fmtDate ? U.fmtDate(d) : String(d || ''));
  // العربي: 3–10 جمع (3 مواقع)، وأي رقم أكبر من كده مفرد (32 إذن · 216 بند · 147 معدة)
  const plural = (n, one, many) => n + ' ' + ((n >= 3 && n <= 10) ? many : one);
  const nowTime = () => { const d = new Date(); let h = d.getHours(); const ap = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return h + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + ap; };

  /* ================= المزوّد والمفتاح ================= */
  const VIS = () => window.Vision || null;
  M.prov = () => { try { const v = localStorage.getItem(LS.prov); return v === 'openai' || v === 'claude' ? v : 'gemini'; } catch (x) { return 'gemini'; } };
  M.setProv = p => { try { localStorage.setItem(LS.prov, p === 'openai' || p === 'claude' ? p : 'gemini'); } catch (x) { } };
  M.provName = () => ({ openai: 'OpenAI', claude: 'Claude' })[M.prov()] || 'Gemini';
  M.ckey = () => { try { return String(localStorage.getItem('mz_ai_ckey') || '').trim(); } catch (x) { return ''; } };
  M.ckeyOk = () => /^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(M.ckey());
  M.saveC = () => { const i = document.getElementById('mzc'); if (i && i.value.trim()) { localStorage.setItem('mz_ai_ckey', i.value.trim()); M.setProv('claude'); } M.settingsPage(); };
  M.clearC = () => { localStorage.removeItem('mz_ai_ckey'); M.setProv('gemini'); M.settingsPage(); };
  M.ltmWipe = () => { M.ltmClear(); M.settingsPage(); };
  // مفتاح Gemini هو نفسه اللي بيدخله في «التعرف على الصور» — نفس الخانة ونفس التخزين
  M.gkey = () => { const v = VIS(); if (v && v.key) return v.key(); try { return String(localStorage.getItem('sg_vkey') || '').trim(); } catch (x) { return ''; } };
  M.gkeyOk = () => { const v = VIS(); if (v && v.keyOk) return v.keyOk(); return /^(AIza[0-9A-Za-z_\-]{30,60}|AQ\.[0-9A-Za-z_\-\.]{20,120})$/.test(M.gkey()); };
  M.okey = () => { try { return String(localStorage.getItem(LS.okey) || '').trim(); } catch (x) { return ''; } };
  M.setOkey = k => { try { localStorage.setItem(LS.okey, String(k || '').trim()); } catch (x) { } };
  M.okeyOk = () => /^sk-[A-Za-z0-9_\-]{20,}$/.test(M.okey());
  M.hasKey = () => M.prov() === 'claude' ? M.ckeyOk() : M.prov() === 'openai' ? M.okeyOk() : M.gkeyOk();
  M.offline = () => { try { if (window.DB && DB.offline && DB.offline()) return true; } catch (x) { } try { return navigator.onLine === false; } catch (x) { return false; } };

  /* ================= الأرقام (من نفس دوال الشاشات) ================= */
  // رصيد الصنف = نفس Extras.balance اللي كارت الصنف والجرد وفحص الصرف بيستخدموها (v435)
  function statsOf(it) {
    const X = window.Extras;
    if (!X || !X.keyOf || !X.balance || !it) return null;
    try {
      const k = X.keyOf(it), b = X.balance(k);
      const ym = (function () { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
      let minn = 0, mout = 0, mcnt = 0;
      (b.rows || []).forEach(r => { const d = r.d; if (!d) return; if (String(d.doc_date || '').slice(0, 7) !== ym) return; if (r.k === 'in') minn += r.qty; else mout += r.qty; mcnt++; });
      const rows = (b.rows || []).filter(r => r.d).map(r => ({ d: r.d, k: r.k, q: r.qty, sn: (r.l || {}).sn || '' }))
        .sort((x, y) => String(y.d.doc_date || '').localeCompare(String(x.d.doc_date || '')) || (parseInt(y.d.doc_no) || 0) - (parseInt(x.d.doc_no) || 0));
      return { net: nz(b.net), inn: nz(b.inn), out: nz(b.out), moved: b.moved, minn: nz(minn), mout: nz(mout), mcnt: mcnt, rows: rows, key: k };
    } catch (x) { return null; }
  }
  let ALLB = { t: 0, v: null };
  function allBalances() {
    if (ALLB.v && Date.now() - ALLB.t < 60000) return ALLB.v;
    const out = [];
    for (const c of catalog()) { const st = statsOf(c.row); if (st) out.push({ c: c, it: c.row, st: st }); }
    ALLB = { t: Date.now(), v: out };
    return out;
  }
  M._resetCache = () => { ALLB = { t: 0, v: null }; IDX = { t: 0, v: null }; };

  // كتالوج المخزن = صفوف «المخزن» (equipment) هي الأصل، وأصناف السجل (items) اللي مش مربوطة بمعدة.
  // ده اللي شاشته محمد بيشوفه، وده اللي الرصيد بيتحسب عليه في الكارت.
  const STOP = new Set(('كام واحد واحدة عندي عندك عندنا من في فيه إيه ايه اللي هو هي على علي عن وريني اعمل اعملي ' +
    'تقرير حركة حركات حركه رصيد رصيده رصيدها الشهر ده دي دا النهاردة النهارده مخزن المخزن ازاي إزاي مين واخد خد كل ' +
    'باقي أكتر اكتر محتاج طلب ناقص نواقص لو سمحت يا باشا ممكن قولي قلي اضف اصناف صنف الصنف بس كده تمام شوف معده معدات عدد قطعه قطع رقم اسم عندنا موجود موجوده فين').split(/\s+/).filter(Boolean));
  // قاموس نطق عربي → إنجليزي (شغل المخزن: «فلو سويتش» = flow switch، «جاسكت» = gasket)
  const GLOSS = {
    'صمام': 'valve', 'بلف': 'valve', 'فالف': 'valve', 'محبس': 'valve', 'بول': 'ball', 'جيت': 'gate', 'جلووب': 'globe', 'قلوب': 'globe',
    'فلانشة': 'flange', 'فلنجة': 'flange', 'فلانشات': 'flange', 'فلانش': 'flange',
    'فلتر': 'filter', 'فلاتر': 'filter', 'جاسكيت': 'gasket', 'جاسكت': 'gasket', 'جاكت': 'gasket', 'وجه': 'gasket',
    'عداد': 'gauge', 'عدادات': 'gauge', 'جايج': 'gauge', 'جيج': 'gauge', 'جيدج': 'gauge',
    'مضخة': 'pump', 'طرمبة': 'pump', 'بمب': 'pump', 'موتور': 'motor', 'محرك': 'motor', 'موتر': 'motor',
    'كوع': 'elbow', 'تي': 'tee', 'ماسورة': 'pipe', 'مواسير': 'pipe', 'بايب': 'pipe', 'تيوب': 'tube',
    'مفتاح': 'switch', 'سويتش': 'switch', 'سويتشات': 'switch', 'فلو': 'flow', 'تشيك': 'check', 'شيك': 'check',
    'سيفتي': 'safety', 'ضغط': 'pressure', 'بريشر': 'pressure', 'سلك': 'cable', 'كابل': 'cable', 'كبل': 'cable',
    'لمبة': 'lamp', 'لمبات': 'lamp', 'خرطوم': 'hose', 'هوز': 'hose', 'تانك': 'tank', 'خزان': 'tank',
    'ستينر': 'strainer', 'استرينر': 'strainer', 'كمبروسر': 'compressor', 'كومبريسور': 'compressor',
    'سيل': 'seal', 'بيرنج': 'bearing', 'كوپلن': 'coupling', 'كوبلن': 'coupling', 'فلنج': 'flange',
    'هيتر': 'heater', 'هيتار': 'heater', 'كولر': 'cooler', 'فان': 'fan', 'مروحة': 'fan', 'مروحه': 'fan',
    'ترانسميتر': 'transmitter', 'سينسور': 'sensor', 'حساس': 'sensor', 'بريكر': 'breaker', 'كونتاكتور': 'contactor',
    'ريجوليتر': 'regulator', 'منظم': 'regulator', 'فالف': 'valve', 'مانيفولد': 'manifold', 'مانيفول': 'manifold'
  };
  // المفاتيح بتتطبع بنفس تطبيع العربي (ة→ه، أ→ا) عشان «فلانشة» توصل «فلانشه»
  const GL = (function () {
    const o = {};
    for (const k in GLOSS) { try { o[U.norm(k)] = GLOSS[k]; o[stripAl(U.norm(k))] = GLOSS[k]; } catch (x) { } }
    return o;
  })();
  const squash = t => String(t || '').toLowerCase().replace(/[\s\-_.\/\\"'()\[\]،,؛:]+/g, '');
  const stripAl = t => (t.length > 3 && t.slice(0, 2) === 'ال') ? t.slice(2) : t;
  function lev2(a, b, max) {
    const m = a.length, n = b.length;
    if (Math.abs(m - n) > (max || 2)) return 99;
    let prev = new Array(n + 1), cur = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      let best = cur[0];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < best) best = cur[j];
      }
      if (best > (max || 2)) return 99;
      const t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }
  function tris(t) { const o = new Set(); const v = ' ' + String(t) + ' '; for (let i = 0; i + 3 <= v.length; i++) o.add(v.slice(i, i + 3)); return o; }
  function triSim(a, b) {
    if (!a || !b || a.length < 4 || b.length < 4) return 0;
    const A = tris(a), B = tris(b); let inter = 0;
    A.forEach(x => { if (B.has(x)) inter++; });
    const uni = A.size + B.size - inter;
    return uni ? inter / uni : 0;
  }
  const fuzzyEq = (q, w) => {
    if (!q || !w || q.length < 4 || w.length < 4) return false;
    if (q === w) return true;
    if (lev2(q, w, 2) <= 2) return true;
    return triSim(q, w) >= 0.6;
  };
  function tokensOf(q) {
    const nq = U.norm(q);
    const raw = nq.split(/[^0-9a-z\u0621-\u064a\"\/.]+/).filter(Boolean);
    const out = [];
    const add = t => {
      // v555: الأرقام القصيرة («2 بوصة») كانت بتتشال من البحث، فسؤال بمقاس كان بيروح لصنف تاني
      // بنفس الاسم (فلوسويتش 2 بوصة → فلوسويتش 1 بوصة). الحروف المفردة لسه بتتشال.
      if (!t || (t.length < 2 && !/^\d$/.test(t))) return;
      if (STOP.has(t)) return;
      const b = stripAl(t);
      if (STOP.has(b)) return;
      out.push(t);
      if (b !== t) out.push(b);
      const g = GL[t] || GL[b]; if (g) out.push(g);
      // «فلوسويتش» = «فلو» + «سويتش»: كلمة واحدة مكتوبة ملزوقة بتتقسم لكلمتين من القاموس
      if (!g && t.length >= 5) {
        for (let i = 2; i <= t.length - 3; i++) {
          const p1 = t.slice(0, i), p2 = t.slice(i);
          const g1 = GL[p1] || GL[stripAl(p1)], g2 = GL[p2] || GL[stripAl(p2)];
          if (g1 && g2) { out.push(g1, g2); break; }
        }
      }
    };
    for (const t of raw) add(t);
    const clean = [];
    const siteWords = new Set();
    // v555: أسماء المواقع بتتشال من كلمات البحث، بس الأرقام لوحدها لأ — «نسر 2» كانت بتشيل
    // رقم 2 من أي سؤال، فسؤال «فلوسويتش 2 بوصة» كان بيروح لصنف مقاسه 1.
    try { for (const s0 of extSites().list) U.norm(s0.site).split(/\s+/).forEach(x => { if (x && !/^\d+$/.test(x)) { siteWords.add(x); siteWords.add(stripAl(x)); } }); } catch (x) { }
    for (const t of out) if (!siteWords.has(t)) clean.push(t);
    return clean;
  }
  function textWords(t) {
    // v555: الأرقام المفردة («2» في «فلوسويتش 2 بوصة») بتتحفظ كلمة — كانت بتتشال
    return String(t || '').split(/[\s,;:()\[\]\/\\\-_.،]+/).map(x => x.trim()).filter(x => x.length > 1 || /^\d$/.test(x));
  }
  const eqName = r => String((r && (r.name_ar || r.name_en || r.name)) || '').trim();
  // أصناف السجل المرتبطة بصف المعدة (نفس ربط الشاشات: Extras.stockOf، ولو مش متحمّل Extras.relatedItems)
  function relItems(r) {
    try {
      const X = window.Extras;
      if (!X) return [];
      if (X.stockOf) return X.stockOf(r) || [];
      if (X.relatedItems) return X.relatedItems(r) || [];
    } catch (x) { }
    return [];
  }
  function idsOfRow(r, kind) {
    try {
      if (kind === 'eq') {
        const out = [];
        relItems(r).forEach(i => (St().ids || []).forEach(x => { if (x.item_id === i.id && x.kind !== 'SECTION' && x.kind !== 'SHELF') out.push(x.kind + ':' + x.value); }));
        return out;
      }
      return (St().ids || []).filter(x => x.item_id === r.id && x.kind !== 'SECTION' && x.kind !== 'SHELF').map(x => x.kind + ':' + x.value);
    } catch (x) { return []; }
  }
  // مصدر صفوف المخزن — نفس اللي شاشته بيرسم منه، بالترتيب ده عشان مايبقاش فيه طريق يرجّع صفر:
  // 1) S().equip  2) كاش الجداول (نفس Equip.localRows اللي الشاشة بترسم منه)  3) eqsnap (بيتحمّل في ensureData)
  let ROWS_FROM = 'none';
  function eqRows() {
    const s = St();
    let rows = (s.equip || []).filter(r => r && !r.deleted_at);
    if (rows.length) { ROWS_FROM = 'equip'; return rows; }
    try {
      const loc = (window.Equip && Equip.localRows) ? Equip.localRows() : [];
      rows = (loc || []).filter(r => r && !r.deleted_at);
      if (rows.length) { s.equip = rows; ROWS_FROM = 'cache'; return rows; }
    } catch (x) { }
    ROWS_FROM = 'none';
    return [];
  }
  function cacheN() { try { return (window.Equip && Equip.localRows) ? Equip.localRows().length : 0; } catch (x) { return 0; } }
  function countsLine() { const s = St(); return 'equip: ' + ((s.equip || []).length) + ' · items: ' + ((s.items || []).length) + ' · cache: ' + cacheN(); }
  function eqCount() { const n = (St().equip || []).filter(r => r && !r.deleted_at).length; return n || catalog().length; }
  // كتالوج المخزن = صفوف «المخزن» (equipment) هي الأصل، وأصناف السجل (items) اللي مش مربوطة بمعدة
  function catalog() {
    const s = St(), out = [], linked = new Set();
    for (const r of eqRows()) {
      if (!r || r.deleted_at) continue;
      const rel = relItems(r);
      rel.forEach(i => linked.add(i.id));
      out.push({ kind: 'eq', row: r, id: r.id, name: eqName(r), text: [r.name_ar, r.name_en, r.name, r.descr, r.size, r.category, r.part_no].filter(Boolean).join(' ') });
    }
    for (const it of (s.items || [])) {
      if (!it || linked.has(it.id)) continue;
      out.push({ kind: 'it', row: it, id: it.id, name: eqName(it), text: [it.name, it.item_type, it.model, it.size, it.part_no, it.description].filter(Boolean).join(' ') });
    }
    return out;
  }
  function matchCatalog(q, lim, minScore) {
    const toks = tokensOf(q);
    if (!toks.length) return [];
    const nq = U.norm(String(q || ''));
    const qBlob = squash(toks.join(''));
    const out = [];
    for (const c of catalog()) {
      const txt = U.norm(c.text + ' ' + idsOfRow(c.row, c.kind).join(' '));
      const words = textWords(txt), blob = squash(c.text);
      let sc = 0;
      for (const t of toks) {
        let hit = 0;
        // v555: الرقم («2 بوصة») بيتطابق ككلمة كاملة — البحث بالجزء كان بيلقطه جوه أرقام
        // الأصناف (PN-1020) فيخلي صنف مقاسه 3 يتساوى مع صنف مقاسه 2.
        const num = /^\d+$/.test(t);
        if (!num && txt.indexOf(t) >= 0) hit = (t.length >= 4 ? 3 : 2);
        else if (words.some(w => (num && w === t) || fuzzyEq(t, w))) hit = 2;
        sc += hit;
      }
      // اسم مركّب: «فلو سويتش» = «فلوسويتش» = «flow switch»
      if (qBlob.length >= 5 && blob.indexOf(qBlob) >= 0) sc += 6;
      const ids = idsOfRow(c.row, c.kind);
      if (ids.some(v => { const val = squash(String(v).split(':').slice(1).join(':')); return val.length > 2 && squash(nq).indexOf(val) >= 0; })) sc += 6;
      if (c.row.part_no && nq.indexOf(U.norm(c.row.part_no)) >= 0) sc += 6;
      if (sc >= (minScore || 2)) out.push({ c: c, sc: sc });
    }
    return out.sort((a, b) => b.sc - a.sc).slice(0, lim || 6);
  }
  // سريال مكتوب في السؤال (بنود الأذون أو معدات المواقع الخارجية)
  function serialHits(q) {
    const s = St();
    const toks = (String(q || '').match(/[A-Za-z0-9\-\/]{4,}/g) || []).map(x => squash(x)).filter(Boolean);
    if (!toks.length) return { lines: [], ext: [] };
    const lines = (s.lines || []).filter(l => { const sn = squash(l.sn || ''); return sn && sn.length >= 4 && toks.indexOf(sn) >= 0; });
    const ext = (extRaw().items || []).filter(r => { const sn = squash(r.serial || ''); return sn && sn.length >= 4 && toks.indexOf(sn) >= 0; });
    return { lines: lines.slice(0, 10), ext: ext.slice(0, 10) };
  }
  // أقرب أصناف حتى لو المطابقة ضعيفة جدًا (عشان الرد ما يبقاش «مش موجود» أبدًا)
  const storeish = q => /صنف|معدة|معدات|رصيد|كام|عدد|عندي|مخزن|اذن|إذن|سريال|عهد|حرك|موقع|ناقص|صرف|دخول/.test(U.norm(String(q || '')));
  function nearby(q, n) {
    const toks = tokensOf(q);
    if (!toks.length) return [];
    const out = [];
    for (const c of catalog()) {
      const txt = U.norm(c.text), words = textWords(txt);
      let sc = 0;
      for (const t of toks) {
        // v555: الرقم بيتطابق ككلمة كاملة (نفس سبب matchCatalog) — «12» كان بيلقط PN-1021
        const num = /^\d+$/.test(t);
        if (!num && txt.indexOf(t) >= 0) sc += 3;
        else if (words.some(w => (num && w === t) || fuzzyEq(t, w))) sc += 2;
        else if (!num) { let best = 0; words.forEach(w => { const s2 = triSim(t, w); if (s2 > best) best = s2; }); if (best >= 0.35) sc += 1; }
      }
      if (sc > 0) out.push({ c: c, sc: sc });
    }
    return out.sort((a, b) => b.sc - a.sc).slice(0, n || 3);
  }
  function matchDocs(q) {
    const s = St(), t = U.norm(String(q || ''));
    const nums = (t.match(/\d{3,6}/g) || []);
    if (!nums.length) return [];
    return (s.docs || []).filter(d => d.doc_no && nums.indexOf(String(d.doc_no)) >= 0).slice(0, 3);
  }

  /* ================= تحميل البيانات بنفسه (من غير ما يفتح تاب تاني) ================= */
  let LOADING = false, LOADED_AT = 0;
  // آخر لقطة ناجحة من السيرفر (eqsnap) — بتتقري بس لو المخزن وكاش الجداول الاتنين فاضيين
  async function eqSnapFill() {
    try {
      if (!window.DB || !DB.kvGet) return false;
      const v = await DB.kvGet('eqsnap');
      const a = v ? JSON.parse(v) : null;
      const rows = (Array.isArray(a) ? a : []).filter(r => r && !r.deleted_at);
      if (!rows.length) return false;
      St().equip = rows;
      return true;
    } catch (x) { return false; }
  }
  async function ensureData(force) {
    const s = St();
    const jobs = [];
    if (!(s.equip || []).length && window.Equip && Equip.load) jobs.push(Promise.resolve().then(() => Equip.load()).catch(() => { }));
    if ((!(s.docs || []).length || !(s.items || []).length) && window.APP && APP.reload) jobs.push(Promise.resolve().then(() => APP.reload(true)).catch(() => { }));
    if (window.Extras && Extras.aiLoad) jobs.push(Promise.resolve().then(() => Extras.aiLoad(force)).catch(() => { }));
    LOADING = true;
    try {
      if (jobs.length) await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 15000))]);
      // لسه فاضي؟ بنجرّب نفس مصدر الشاشة (كاش الجداول) وبعده eqsnap — مش بنستسلم ونجاوب صفر
      if (!eqRows().length) {
        try { if (window.Equip && Equip.invalidate) Equip.invalidate(); } catch (x) { }
        try { if (window.Equip && Equip.load) await Promise.race([Equip.load(), new Promise(r => setTimeout(r, 8000))]); } catch (x) { }
      }
      if (!eqRows().length) await eqSnapFill();
      if (!eqRows().length && !(s.docs || []).length && window.APP && APP.reload) {
        try { await Promise.race([APP.reload(true), new Promise(r => setTimeout(r, 8000))]); } catch (x) { }
      }
    } finally { LOADING = false; LOADED_AT = Date.now(); M._resetCache(); }
  }
  // جاهز = كتالوج المخزن اتقرا. الخارجي لوحده مش كفاية (كان بيخلي الشاشة تفتكر إن البيانات وصلت)
  const dataReady = () => catalog().length > 0;

  /* ================= المخازن الخارجية ================= */
  function extRaw() {
    try { const X = window.Extras; if (X && X.aiExt) return X.aiExt(); } catch (x) { }
    return { items: [], moves: [] };
  }
  // قايمة المواقع بتيجي من المواقع المتسجلة في التطبيق (U.EXWH_LOCS = ٥)، مش من الأصناف.
  // يعني «صقر» و«كينيا» بيظهروا بعددهم حتى لو صفر — محمد بيعدّ الخمسة.
  function extSites() {
    const E = extRaw(), m = new Map();
    const reg = (U.EXWH_LOCS || []);
    const byCode = new Map(reg.map(l => [String(l.code), l.ar]));
    const nameOf = (x) => { const t = String(x || '').trim(); return byCode.get(t) || t; };
    for (const l of reg) m.set(l.ar, { site: l.ar, code: l.code, count: 0, qty: 0 });
    for (const r of (E.items || [])) {
      const site = nameOf(r && r.site);
      if (!site) continue;
      const o = m.get(site) || { site: site, code: '', count: 0, qty: 0 };
      o.count++; o.qty += extQty(r);
      m.set(site, o);
    }
    const order = reg.map(l => l.ar);
    const list = [...m.values()].sort((a, b) => {
      const ia = order.indexOf(a.site), ib = order.indexOf(b.site);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return b.count - a.count;
    });
    return { list: list, items: E.items || [], moves: E.moves || [] };
  }
  function matchSites(q) {
    const t = U.norm(String(q || ''));
    const out = [];
    for (const s of extSites().list) {
      const n = U.norm(s.site);
      if (!n) continue;
      if (t.indexOf(n) >= 0) { out.push(s); continue; }
      // «نسر ١» بأرقام عربية أو «نسر1»
      const digits = n.replace(/[^\d\u0660-\u0669]/g, '');
      if (digits && t.indexOf(n.replace(/[\d\u0660-\u0669]/g, '')) >= 0 && t.indexOf(digits) >= 0) out.push(s);
    }
    return out;
  }
  // v555: أعمدة المخزن الخارجي الحقيقية (من الكود): ext_items.qty_sheet · ext_moves.moved_on/name/item_id
  // وحركة الخارجي ملهاش عمود «موقع» — الموقع بييجي من المعدة نفسها (item_id).
  function extQty(r) {
    if (!r) return 0;
    if (r.qty_sheet !== undefined && r.qty_sheet !== null && r.qty_sheet !== '') return nz(U.num(r.qty_sheet) || 0);
    if (r.qty !== undefined && r.qty !== null && r.qty !== '') return nz(U.num(r.qty) || 0);
    return 0;
  }
  function extSiteOf(m, byId) {
    const own = String((m && (m.site || m.from_site || m.to_site)) || '').trim();
    if (own) return own;
    const it = byId.get(String((m && m.item_id) || ''));
    return it ? String(it.site || '').trim() : '';
  }
  function siteNameOf(x) { const t = String(x || '').trim(); const l = (U.EXWH_LOCS || []).find(z => z.code === t); return l ? l.ar : t; }
  function siteItems(site, lim) {
    const E = extRaw();
    return (E.items || []).filter(r => siteNameOf(r && r.site) === site).slice(0, lim || 40)
      .map(r => ({ name: String(r.name_ar || r.name_en || r.name || '—'), sn: String(r.serial || ''), model: String(r.model || ''), qty: extQty(r), cat: String(r.category || '') }));
  }
  function siteMoves(site, lim) {
    const E = extRaw(), byId = new Map((E.items || []).map(r => [String(r.id), r]));
    return (E.moves || []).filter(m => siteNameOf(extSiteOf(m, byId)) === site)
      .slice()
      .sort((x, y) => String((y.moved_on || y.date || '')).localeCompare(String((x.moved_on || x.date || ''))))
      .slice(0, lim || 10)
      .map(m => {
        const t = String(m.type || ''), d = String(m.moved_on || m.date || m.created_at || '').slice(0, 10);
        return { dir: t === 'delivery' ? 'خروج' : 'دخول', date: d, qty: nz(U.num(m.qty) || 0), name: String(m.name || m.name_ar || m.name_en || ''), t: t, d: d, q: nz(U.num(m.qty) || 0), n: String(m.name || m.name_ar || m.name_en || '') };
      });
  }

  /* ================= بيانات تُحسب قبل السؤال ================= */
  function isLowQ(q) { return /ناقص|نواقص|محتاج طلب|تحت الحد|رصيد(ه|ها)? ?(صفر|خلص|خالص)|مفيش رصيد|أطلب إيه|اطلب ايه/i.test(String(q || '')); }
  // قايمة الأصناف الناقصة ككروت (زي الموك-أب): الاسم + الرصيد + شارة الحالة
  function lowList(n) {
    return allBalances().filter(x => x.st.net <= 0 && x.st.moved > 0)
      .sort((a, b) => a.st.net - b.st.net).slice(0, n || 8)
      .map(x => {
        let ph = '';
        try { const o = (window.Equip && Equip.photoOf) ? Equip.photoOf(x.c.row) : null; ph = o && o.kind === 'own' ? o.path : ''; } catch (e) { ph = ''; }
        return { id: x.c.id, kind: x.c.kind, name: x.c.name || '', net: x.st.net, moved: x.st.moved, ph: ph };
      });
  }
  function isReportQ(q) { return /تقرير|حركة|حركات|حركه/i.test(String(q || '')); }
  function isCustodyQ(q) { return /عهد|عهدة|واخد|مين معاه|مين عنده/i.test(String(q || '')); }
  function custodyAll() { try { const X = window.Extras; if (X && X.overdue) return X.overdue() || []; } catch (x) { } return []; }

  /* ================= بريف النهاردة (قراءة بس — مفيش أي تنفيذ) ================= */
  // الأرقام كلها بتتحسب هنا من نفس طبقة البيانات اللي الشاشات بتقرا منها.
  // الموديل بيصيغ بس، ولو أي رقم في صياغته مش من الأرقام دي بنرمي الصياغة ونعرض الأرقام لوحدها.
  const BK = 'mz_ai_brief';
  const dayStr = (d) => { const x = d || new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const todayStr = () => dayStr();
  const BRIEF = { busy: false, fresh: false };
  function loadBrief() { try { const raw = localStorage.getItem(BK); return raw ? JSON.parse(raw) : null; } catch (x) { return null; } }
  function saveBrief(o) { try { localStorage.setItem(BK, JSON.stringify(o)); } catch (x) { } try { if (window.DB && DB.kvPut) DB.kvPut(BK, JSON.stringify(o)); } catch (x) { } }
  function briefDue() { const b = loadBrief(); return !b || b.d !== todayStr(); }

  function briefFacts() {
    const s = St(), all = allBalances();
    const low = all.filter(x => x.st.net <= 0 && x.st.moved > 0).sort((a, b) => a.st.net - b.st.net);
    const neg = all.filter(x => x.st.net < 0).sort((a, b) => a.st.net - b.st.net);
    const ys = dayStr(new Date(Date.now() - 864e5));
    const ydocs = (s.docs || []).filter(d => String(d.doc_date || '') === ys);
    const ymap = new Map(ydocs.map(d => [d.id, d]));
    let yin = 0, yout = 0, ylines = 0;
    for (const l of (s.lines || [])) {
      if (l.struck) continue;
      const d0 = ymap.get(l.document_id); if (!d0) continue;
      const k = dirOf(d0.doc_type); if (k === 'n') continue;
      const q = U.num(l.qty) || 0;
      ylines++; if (k === 'in') yin += q; else yout += q;
    }
    const od = custodyAll(), late = od.filter(x => x.late);
    const sites = extSites().list, extN = (extRaw().items || []).length;
    return { d: todayStr(), ys: ys, low: low, neg: neg, yin: nz(yin), yout: nz(yout), ydocs: ydocs.length, ylines: ylines, late: late, open: od.length, sites: sites, extN: extN };
  }
  // نص البريف بالأرقام بس (سطر لكل بند) — ده اللي بيتعرض لو مفيش نت أو مفتاح، وكمان هو مرجع الأرقام
  function briefText(f) {
    const L = [];
    L.push('• الناقص: ' + (f.low.length ? plural(f.low.length, 'صنف', 'أصناف') + ' (' + f.low.slice(0, 3).map(x => x.c.name).join(' · ') + ')' : 'مفيش صنف خلص'));
    L.push('• حركة امبارح: ' + (f.ydocs ? plural(f.ydocs, 'إذن', 'أذون') + ' · داخل ' + f.yin + ' · خارج ' + f.yout : 'مفيش أذون امبارح'));
    L.push('• عهدة متأخرة: ' + (f.late.length ? plural(f.late.length, 'بند', 'بنود') + ' · أقدمها ' + f.late[0].days + ' يوم' : 'مفيش'));
    L.push('• تحت الصفر: ' + (f.neg.length ? f.neg.slice(0, 3).map(x => x.c.name + ' = ' + x.st.net).join(' · ') : 'مفيش صنف تحت الصفر'));
    if (f.sites && f.sites.length) {
      const empty = f.sites.filter(x => !x.count).map(x => x.site);
      L.push('• المواقع الخارجية: ' + plural(f.sites.length, 'موقع', 'مواقع') + ' · ' + f.extN + ' معدة' + (empty.length ? ' (' + empty.join(' و') + ' فاضيين)' : ''));
    }
    return L.join('\n');
  }
  function briefFactsText(f) {
    return 'تاريخ البريف: ' + fdate(f.d) + ' (' + f.d + ')' +
      '\nالناقص (رصيد صفر أو أقل وعليه حركة): ' + f.low.length + (f.low.length ? ' — ' + f.low.slice(0, 5).map(x => x.c.name + ' = ' + x.st.net).join(' · ') : '') +
      '\nحركة امبارح (' + f.ys + '): أذون ' + f.ydocs + ' · بنود ' + f.ylines + ' · داخل ' + f.yin + ' · خارج ' + f.yout +
      '\nعهدة متأخرة: ' + f.late.length + (f.late.length ? ' — أقدمها ' + f.late[0].days + ' يوم · ' + f.late.slice(0, 3).map(x => String((x.l && x.l.description) || '—')).join(' · ') : '') +
      '\nعهدة مفتوحة: ' + f.open +
      '\nأصناف تحت الصفر: ' + f.neg.length + (f.neg.length ? ' — ' + f.neg.slice(0, 5).map(x => x.c.name + ' = ' + x.st.net).join(' · ') : '') +
      '\nالمواقع الخارجية المتسجلة (' + ((f.sites || []).length) + '): ' + (f.sites || []).map(x => x.site + ' = ' + x.count).join(' · ') + ' · الإجمالي ' + f.extN + ' معدة';
  }
  const BRIEF_SYS = [
    'انت «MAKHZAN AI»، مساعد مخزن مصري بتكلم كني كل يوم الصبح زي زميل شغال معاه.',
    'هتوصلك أرقام محسوبة من التطبيق. مهمتك تصيغها في ٣-٤ جمل مصرية قصيرة متصلة.',
    'قواعد صارمة:',
    '- ممنوع تغيّر أي رقم، وممنوع تحسب أي حاجة، وممنوع تخترع رقم أو اسم مش في الأرقام.',
    '- ابدأ بأهم حاجة: لو في نواقص أو عهدة متأخرة ابدأ بيها، وبعدها حركة امبارح.',
    '- لو كل حاجة تمام قول كده في جملة واحدة مطمنة.',
    '- ممنوع أي تنفيذ أو اقتراح «أعمل لك إذن». انت بتقرأ وبتنبّه بس، والقرار لكني.',
    '- ممنوع: بالتأكيد، إليك، بناءً على البيانات، أتمنى، لا أستطيع، معلش.',
    '- اكتب الأرقام عربية عادية (21 مش ٢١)، والأسماء الإنجليزية زي ما هي.',
  ].join('\n');

  // بيتبني مرة واحدة في اليوم، وبيتخزن بتاريخه — فتح الشات ١٠ مرات مش بيعيد حسابه
  M.briefGen = async function (force) {
    const t0 = todayStr();
    const had = loadBrief();
    if (!force && had && had.d === t0) return had;
    if (!dataReady()) return null;
    let f; try { f = briefFacts(); } catch (x) { return null; }
    const rec = { d: f.d, t: briefText(f), at: nowTime(), phrased: false };
    saveBrief(rec);
    const bm = { r: 'a', t: rec.t, ts: nowTime(), brief: true, bd: fdate(f.d), src: 'المصدر: بيانات التطبيق · المخزن ' + plural(eqCount(), 'معدة', 'معدة') + ' · ' + plural(f.ydocs, 'إذن', 'أذون') + ' امبارح · قراءة بس — مفيش أي إجراء' };
    MSG.unshift(bm);
    BRIEF.fresh = true;
    saveMsgs();
    if (flOpen() || document.querySelector('.mzai') || /^#\/ai/.test(location.hash || '')) M.chatPage();
    // الصياغة (اختيارية): محتاجة نت + مفتاح، ولو أي رقم جاي مش من الأرقام بنرجع للأرقام لوحدها
    try {
      if (M.hasKey() && !M.offline()) {
        const fx = briefFactsText(f);
        const txt = await askModel(BRIEF_SYS, 'أرقام النهاردة (محسوبة من التطبيق — استخدمها بس):\n' + fx + '\n\nاكتب البريف في ٣-٤ جمل مصرية.');
        const s0 = String(txt || '').trim();
        if (s0 && !auditNumbers(s0, fx).length && !auditNames(s0, fx).length && !/مش قادر|مش عارف|لا أستطيع|بالتأكيد/.test(s0)) {
          rec.t = s0; rec.phrased = true; saveBrief(rec);
          bm.t = s0; bm.phrased = true;
          BRIEF.fresh = true;
          saveMsgs();
          if (flOpen() || document.querySelector('.mzai') || /^#\/ai/.test(location.hash || '')) M.chatPage();
        }
      }
    } catch (x) { }
    BRIEF.fresh = false;
    return rec;
  };
  // زرار «بريف النهاردة»: بيعرض المحفوظ بتاع النهاردة زي ما هو، من غير إعادة حساب
  M.briefAgain = function () {
    const B = loadBrief();
    if (B && B.d === todayStr() && B.t) {
      MSG.push({ r: 'a', t: B.t, ts: nowTime(), brief: true, bd: fdate(B.d), src: 'بريف محفوظ · ' + String(B.at || '') + ' · قراءة بس — مفيش أي إجراء' });
      saveMsgs(); M.chatPage(); return;
    }
    M.briefGen(true).then(() => { if (flOpen() || document.querySelector('.mzai')) M.chatPage(); }).catch(() => { });
  };

  // آخر موضوع اتكلم فيه في الشات — عشان كلمة قصيرة زي «فين» تتفهم من سياقها مش بسؤال
  function lastTopic() {
    try {
      for (let i = MSG.length - 1; i >= 0; i--) {
        const m = MSG[i];
        if (!m || m.r !== 'u' || !m.t) continue;
        const mt = matchCatalog(m.t, 1);
        if (mt.length && mt[0].sc >= 3) {
          const c = mt[0].c, st = statsOf(c.row);
          return { kind: 'item', name: c.name, id: c.id, ckind: c.kind, shelf: String(c.row.shelf || c.row._shelf || ''), net: st ? st.net : null, txt: String(m.t) };
        }
        const ms0 = matchSites(m.t);
        if (ms0.length) return { kind: 'site', name: ms0[0].site, count: ms0[0].count, txt: String(m.t) };
        const md0 = matchDocs(m.t);
        if (md0.length) return { kind: 'doc', type: md0[0].doc_type, no: String(md0[0].doc_no || ''), txt: String(m.t) };
      }
    } catch (x) { }
    return null;
  }

  function snapshot(q) {
    const s = St(), L = [];
    // سؤال مبهم أو كلمة واحدة («فين» · «طب» · «تمم و كتالوج»): مفيش داعي نبعت المخزن كله،
    // عشان الرد ما يطلعش قايمة مواقع وأرقام ملهاش لازمة. بنطلب سؤال توضيح واحد قصير.
    try {
      const toks0 = U.norm(String(q || '')).trim().split(/\s+/).filter(Boolean);
      const mt0 = matchCatalog(q, 1);
      const sn0 = serialHits(q);
      const vague = toks0.length <= 2 && !storeish(q) && !(mt0.length && mt0[0].sc >= 3)
        && !sn0.lines.length && !sn0.ext.length && !matchDocs(q).length && !matchSites(q).length;
      if (vague) {
        const lt = lastTopic();
        let out = '=== السؤال مش واضح ===\nكلام كني: «' + String(q || '') + '»\n';
        if (lt && lt.kind === 'item') {
          out += 'آخر موضوع في الشات: الصنف ' + lt.name + (lt.net !== null ? ' · رصيد ' + lt.net : '') + (lt.shelf ? ' · رف ' + lt.shelf : '') + ' · كارت الصنف: ' + (lt.ckind === 'eq' ? '#/equip/' : '#/item/') + lt.id + '   [شاشة المخزن]\n';
          out += 'الكلمة القصيرة دي غالبًا سؤال عن مكان الصنف أو رصيده. جاوب من آخر موضوع في سطر واحد (المكان = الرف، والشاشة = كارت الصنف). متسألش إلا لو مش واضح خالص.   [قاعدة]';
        } else if (lt && lt.kind === 'site') {
          out += 'آخر موضوع في الشات: موقع ' + lt.name + ' · ' + lt.count + ' معدة   [شاشة المخازن الخارجية]\n';
          out += 'جاوب من آخر موضوع في سطر واحد، ومتسألش إلا لو مش واضح خالص.   [قاعدة]';
        } else if (lt && lt.kind === 'doc') {
          out += 'آخر موضوع في الشات: ' + AR(lt.type) + ' رقم ' + lt.no + '   [شاشة العمليات]\n';
          out += 'جاوب من آخر موضوع في سطر واحد، ومتسألش إلا لو مش واضح خالص.   [قاعدة]';
        } else {
          out += 'مفيش موضوع سابق في الشات. اسأل سؤال واحد قصير يوضح هو عايز إيه (مخزن؟ موقع؟ إذن؟ صنف؟) — من غير أي أرقام ولا قوايم ولا ذكر للمواقع.   [قاعدة]';
        }
        return out;
      }
    } catch (x) { }
    const d = new Date();
    const ds = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    L.push('تاريخ البيانات: ' + fdate(ds) + ' · ' + nowTime() + '   [من التطبيق، لحظة السؤال]');
    L.push('عدد المعدات في المخزن الرئيسي: ' + eqCount() + ' معدة   [شاشة المخزن — الرقم اللي بيشوفه محمد فوق]');
    L.push('(تفصيل للتحقق: equip=' + (s.equip || []).length + ' · سجل الأصناف items=' + (s.items || []).length + ' · كاش=' + cacheN() + ' — «عدد المعدات» هو الأول، مش عدد سجل الأصناف)');
    L.push('عدد الأذون: ' + (s.docs || []).length + ' · عدد بنود الأذون: ' + (s.lines || []).length + '   [شاشة العمليات]');

    // حركة آخر 30 يوم (من البنود نفسها)
    let i30 = 0, o30 = 0, n30 = 0;
    const dm = new Map((s.docs || []).map(x => [x.id, x]));
    const lim30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const perItem = new Map();
    for (const l of (s.lines || [])) {
      if (l.struck) continue;
      const d0 = dm.get(l.document_id); if (!d0) continue;
      const k = dirOf(d0.doc_type); if (k === 'n') continue;
      if (String(d0.doc_date || '') < lim30) continue;
      const qy = U.num(l.qty) || 0;
      if (k === 'in') i30 += qy; else o30 += qy;
      n30++;
      const key = l.item_id || ('n:' + U.norm(l.description));
      const o = perItem.get(key) || { out: 0, in: 0, name: l.description || '' };
      if (k === 'out') o.out += qy; else o.in += qy;
      if (!o.name && l.description) o.name = l.description;
      perItem.set(key, o);
    }
    L.push('حركة آخر 30 يوم: داخل ' + nz(i30) + ' · خارج ' + nz(o30) + ' · عدد البنود ' + n30 + '   [سجل الحركات]');
    const top = [...perItem.entries()].filter(x => x[1].out > 0).sort((a, b) => b[1].out - a[1].out).slice(0, 8);
    if (top.length) L.push('أكتر أصناف خرجت آخر 30 يوم: ' + top.map(x => (x[1].name || '—') + ' = ' + nz(x[1].out)).join(' · ') + '   [سجل الحركات]');

    // المخازن الخارجية — كل موقع وعدده، وأي سؤال باسم موقع بياخد تفاصيله
    const ES = extSites(), MS = matchSites(q);
    L.push('');
    L.push('=== المخازن الخارجية (' + plural(ES.list.length, 'موقع', 'مواقع') + ' · ' + plural((ES.items || []).length, 'معدة', 'معدة') + ' · ' + plural((ES.moves || []).length, 'حركة', 'حركات') + ') — منفصلة تمامًا عن المخزن الرئيسي ===');
    L.push('المواقع المتسجلة كلها: ' + ES.list.map(x => x.site + ' = ' + x.count).join(' · ') + '   [شاشة المخازن الخارجية — كل موقع بخانته حتى لو صفر]');
    if (ES.list.length) L.push(ES.list.map(x => x.site + ': ' + x.count + ' معدة (عدد القطع ' + nz(x.qty) + ')').join(' · ') + '   [شاشة المخازن الخارجية]');
    else L.push('مفيش مواقع خارجية متسجلة على الجهاز   [شاشة المخازن الخارجية]');
    const nq = U.norm(String(q || ''));
    const genExt = !MS.length && /خارجي|خارجيه|الخارجية|المخازن الخارجيه|المواقع/.test(nq);
    if (genExt && ES.list.length) {
      // «في الخارجي» / «المخزن الخارجي» لوحدها = المخزن الخارجي كله مش اسم موقع
      L.push('');
      L.push('=== المخزن الخارجي كله (السؤال عن الخارجي عمومًا) ===');
      L.push(plural(ES.list.length, 'موقع', 'مواقع') + ' · ' + plural((ES.items || []).length, 'معدة', 'معدة') + ': ' + ES.list.map(x => x.site + ' = ' + x.count).join(' · ') + '   [شاشة المخازن الخارجية]');
      L.push('منفصل تمامًا عن المخزن الرئيسي (اللي فيه ' + plural(eqCount(), 'معدة', 'معدة') + ').');
    } else if (!MS.length && ES.list.length) {
      // كلمة موقع مش مطابقة لأي موقع متسجل — لازم يرد بالمواقع الموجودة، مش يقول مش متسجل ويقف
      const words = nq.split(/\s+/);
      const i = words.indexOf('موقع');
      const guess = i >= 0 ? (words[i + 1] || '') : '';
      if (guess && !/مش|موجود|تاني|ده|دي|ال|فيه|في/.test(guess) && !ES.list.some(x => U.norm(x.site).indexOf(guess) >= 0)) {
        L.push('(الاسم «' + guess + '» مش من المواقع المتسجلة — اذكر المواقع اللي عنده وأعدادها: ' + ES.list.map(x => x.site + ' = ' + x.count).join(' · ') + ')');
      }
    }
    for (const st of MS) {
      const its = siteItems(st.site, 40), mvs = siteMoves(st.site, 10);
      L.push('');
      L.push('=== تفاصيل موقع: ' + st.site + ' — ' + st.count + ' معدة · ' + nz(st.qty) + ' قطعة ===');
      if (its.length) L.push(its.map(x => x.name + (x.sn ? ' · SN ' + x.sn : '') + (x.model ? ' · موديل ' + x.model : '') + (x.qty ? ' · عدد ' + x.qty : '')).join(' || ') + '   [شاشة ' + st.site + ' — قايمة المعدات]');
      if (mvs.length) L.push('آخر حركات الموقع: ' + mvs.map(m => m.d + ' · ' + (m.t === 'delivery' ? 'خروج' : 'دخول') + ' ' + m.q + ' · ' + m.n).join(' || ') + '   [حركات المخزن الخارجي]');
    }

    // أصناف مطابقة للسؤال
    const mt = matchCatalog(q, 6);
    const bestSc = mt.length ? mt[0].sc : 0;
    if (mt.length && bestSc >= 4) {
      L.push('');
      L.push('=== أصناف مطابقة لسؤال محمد ===');
      for (const m of mt) {
        const it = m.c.row, st = statsOf(it), ids = idsOfRow(it, m.c.kind);
        L.push('- ' + (m.c.name || '—') + (it.item_type ? ' · نوع: ' + it.item_type : '') + (it.size ? ' · مقاس: ' + it.size : '') + (it.model ? ' · موديل: ' + it.model : '') + (it.part_no ? ' · PN: ' + it.part_no : '') + ((it.shelf || it._shelf) ? ' · رف: ' + (it.shelf || it._shelf) : ''));
        if (ids.length) L.push('  أرقام: ' + ids.slice(0, 8).join(' | ') + '   [كارت الصنف]');
        if (st) {
          L.push('  الرصيد الحالي: ' + st.net + ' (داخل ' + st.inn + ' · خارج ' + st.out + ' · عدد الحركات ' + st.moved + ')   [شاشة المخزن/كارت الصنف — كل الأذون]');
          L.push('  حركة الشهر الحالي: داخل ' + st.minn + ' · خارج ' + st.mout + '   [سجل الحركات — أذون الشهر]');
          const mv = st.rows.slice(0, 6);
          if (mv.length) L.push('  آخر الحركات: ' + mv.map(r => fdate(r.d.doc_date) + ' · ' + AR(r.d.doc_type) + ' ' + (r.d.doc_no || '') + ' · ' + (r.k === 'out' ? 'صرف ' : 'دخول ') + nz(r.q) + (r.sn ? ' · SN ' + r.sn : '') + (r.d.customer ? ' · ' + r.d.customer : '')).join(' || ') + '   [سجل الحركات]');
          else L.push('  مفيش حركات مسجلة على الصنف ده   [سجل الحركات]');
        }
        L.push('  رابط الكارت: ' + (m.c.kind === 'eq' ? '#/equip/' : '#/item/') + it.id);
      }
    } else {
      // مطابقة مش قوية أو مفيش مطابقة خالص: بنبعت أقرب المرشحين عشان الموديل يعرض ٣ ويسأل «تقصد ده؟»
      const cand = mt.length ? mt : nearby(q, 12);
      L.push('');
      if (cand.length) {
        L.push('=== أقرب مرشحين للسؤال (اعرض أقرب ٣ بالاسم والرصيد واسأل «تقصد ده؟» — ممنوع تقول مش موجود) ===');
        L.push(cand.slice(0, 12).map(m => {
          const r = m.c.row, st = statsOf(r);
          return (m.c.name || '—') + (r.part_no ? ' [PN ' + r.part_no + ']' : '') + (st ? ' · رصيد ' + st.net : '');
        }).join(' || ') + '   [شاشة المخزن]');
      } else if (storeish(q) && !(U.norm(String(q || '')).match(/\d{3,6}/)) && !/موقع|اذن|سريال|عهد|حرك/.test(U.norm(String(q || '')))) {
        L.push('=== الاسم ده مش في أصناف المخزن ===');
        L.push('المخزن فيه ' + plural(eqCount(), 'معدة', 'معدة') + ' ومفيش اسم قريب من اللي اتكتب — قول: «الاسم ده مش في الـ' + eqCount() + ' صنف، اكتب أول كلمة من اسمه» + الخطوة   [شاشة المخزن]');
      } else {
        L.push('=== السؤال مش عن المخزن ===');
        L.push('مفيش حاجة في بيانات المخزن عن السؤال ده — رد رد قصير مفيد من معرفتك العامة، وقول في الآخر «ده مش من بيانات المخزن»   [قاعدة]');
      }
    }

    // الناقص = صنف عليه حركة ووصل رصيده لصفر أو أقل. الصنف اللي مفيش عليه أي حركة مش «ناقص»،
    // رصيده بس مش مسجل. (مفيش «حد أدنى» متسجل في البرنامج، فمفيش رقم حد نخترعه.)
    if (isLowQ(q) || !mt.length) {
      const all = allBalances();
      const low = all.filter(x => x.st.net <= 0 && x.st.moved > 0).sort((a, b) => a.st.net - b.st.net);
      const idle = all.filter(x => !x.st.moved);
      L.push('');
      L.push('=== أصناف خلصت أو تحت الصفر (' + low.length + ') — اللي عليها حركة ورصيدها صفر أو أقل ===');
      if (low.length) L.push(low.slice(0, 25).map(x => (x.c.name || '—') + ' = ' + x.st.net + ' (داخل ' + x.st.inn + ' · خارج ' + x.st.out + ')').join(' · ') + '   [شاشة المخزن — الرصيد من الأذون]');
      else L.push('مفيش صنف عليه حركة ورصيده وصل صفر أو أقل   [شاشة المخزن]');
      L.push('أصناف مفيش عليها أي حركة مسجلة: ' + idle.length + ' صنف (رصيدها مش مسجل، ومش معناها ناقصة)   [شاشة المخزن]');
    }

    // آخر الأذون
    const docs = (s.docs || []).slice().sort((a, b) => String(b.doc_date || '').localeCompare(String(a.doc_date || '')) || (parseInt(b.doc_no) || 0) - (parseInt(a.doc_no) || 0)).slice(0, 12);
    if (docs.length) {
      L.push('');
      L.push('=== آخر 12 إذن ===');
      L.push(docs.map(d0 => fdate(d0.doc_date) + ' · ' + AR(d0.doc_type) + ' ' + (d0.doc_no || '—') + (d0.customer ? ' · ' + d0.customer : '') + ' · ' + ((s.lines || []).filter(l => l.document_id === d0.id && !l.struck).length) + ' بند').join(' || ') + '   [شاشة العمليات]');
    }

    // سريال
    const SH = serialHits(q);
    if (SH.lines.length || SH.ext.length) {
      L.push('');
      L.push('=== سريال مطلوب ===');
      for (const l of SH.lines) {
        const d0 = (s.docs || []).find(x => x.id === l.document_id) || {};
        L.push('SN ' + l.sn + ' · ' + (l.description || '—') + ' · ' + AR(d0.doc_type) + ' ' + (d0.doc_no || '') + ' · ' + fdate(d0.doc_date) + ' · عدد ' + nz(U.num(l.qty) || 0) + '   [سجل الحركات]');
      }
      for (const r of SH.ext) {
        L.push('SN ' + r.serial + ' · ' + String(r.name_ar || r.name_en || '—') + ' · ' + String(r.site || '') + ' · عدد ' + nz(U.num(r.qty) || 0) + '   [شاشة المخازن الخارجية]');
      }
    }

    // إذن بالرقم
    const md = matchDocs(q);
    if (!md.length) {
      const nums = (U.norm(String(q || '')).match(/\d{3,6}/g) || []);
      if (nums.length) {
        const t0 = parseInt(nums[0]) || 0;
        const nearD = (s.docs || []).slice().sort((a, b) => Math.abs((parseInt(a.doc_no) || 0) - t0) - Math.abs((parseInt(b.doc_no) || 0) - t0)).slice(0, 3);
        L.push('');
        L.push('=== الرقم المطلوب مش في الأذون ===');
        L.push('أقرب أذون موجودة: ' + nearD.map(d0 => (d0.doc_no || '—') + ' · ' + AR(d0.doc_type) + ' · ' + fdate(d0.doc_date)).join(' || ') + '   [شاشة العمليات]');
      }
    }
    for (const d0 of md) {
      const ls = (s.lines || []).filter(l => l.document_id === d0.id && !l.struck).slice(0, 30);
      L.push('');
      L.push('=== إذن مطلوب بالرقم: ' + AR(d0.doc_type) + ' ' + (d0.doc_no || '') + ' · ' + fdate(d0.doc_date) + (d0.customer ? ' · ' + d0.customer : '') + ' ===');
      L.push(ls.map(l => (l.line_no ? l.line_no + '. ' : '') + (l.description || '') + (l.sn ? ' · SN ' + l.sn : '') + ' · عدد ' + nz(U.num(l.qty) || 0)).join(' || ') + '   [شاشة العمليات — بنود الإذن]');
    }

    // العهدة
    if (isCustodyQ(q)) {
      try {
        const X = window.Extras;
        if (X && X.overdue) {
          const od = X.overdue();
          L.push('');
          L.push('=== العهدة المفتوحة (' + od.length + ') — العهدة محسوبة خارج المخزن لحد ما ترجع ===');
          if (od.length) L.push(od.slice(0, 20).map(x => (x.l.description || '—') + ' · ' + AR('custody') + ' ' + (x.d.doc_no || '') + ' · ' + fdate(x.d.doc_date) + ' · ' + x.days + ' يوم' + (x.d.receiver || x.d.customer ? ' · ' + (x.d.receiver || x.d.customer) : '')).join(' || ') + '   [شاشة العهدة المتأخرة]');
          else L.push('مفيش عهدة مفتوحة   [شاشة العهدة المتأخرة]');
        }
      } catch (x) { }
    }

    let out = L.join('\n');
    if (out.length > 16000) out = out.slice(0, 16000) + '\n…(الباقي اتقصّر عشان الحجم)';
    return out;
  }

  /* ================= مراجعة أرقام الرد ================= */
  // أي رقم في رد الموديل لازم يكون موجود في الأرقام اللي اتبعتت له. اللي مش موجود بيتعرض تحته سطر صغير.
  /* ================= تقصير الرد ================= */
  // تنضيف خفيف: بيشيل كلام التفكير اللي بيتسرّب، وبيمنع بس الردود اللي بتضيع الشاشة.
  // مفيش قص لسطرين ولا قاعدة «سؤال واحد» — الرد طوله على قد السؤال.
  function shapeAnswer(t, q) {
    let x = String(t || '').trim();
    if (!x) return x;
    x = x.replace(/^\s*(خليني أفكر|خليني أشوف|عشان أعمل)[^.؟\n]{0,140}[.؟]\s*/i, '');
    x = x.split('\n').filter(ln => !(/^\s*(خليني أفكر|خليني أشوف|أول حاجة هـ?عمل)/.test(ln) && ln.length < 90)).join('\n');
    const ls = x.split('\n').filter(ln => ln.trim() !== '');
    if (ls.length > 24) x = ls.slice(0, 24).join('\n');
    if (x.length > 4000) {
      const cut = x.slice(0, 4000);
      const i2 = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('؟'), cut.lastIndexOf('\n'));
      x = i2 > 300 ? cut.slice(0, i2 + 1) : cut.replace(/\s+\S*$/, '');
    }
    return x.trim();
  }

  // حارس الأرقام: الجملة اللي فيها رقم مش موجود في نتائج الأدوات بتتشال قبل ما محمد يشوفها.
  // (الفحص نفسه auditNumbers اللي كان موجود — هنا بس بنشيل الجملة بدل ما نسيبها تحته تحذير.)
  function stripBad(t, bad) {
    const toW = s => String(s || '').replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const set = new Set((bad || []).map(String));
    if (!set.size) return { text: String(t || ''), dropped: 0 };
    const has = s => (toW(s).match(/-?\d[\d.]*/g) || []).some(v => set.has(v.replace(/\.+$/, '')));
    const keep = [];
    for (const ln of String(t || '').split(/\n/)) {
      const sents = ln.split(/(?<=[.!؟])\s+/);
      const ok = sents.filter(s => s && !has(s));
      if (ok.length) keep.push(ok.join(' '));
    }
    const out = keep.join('\n').trim();
    return { text: out || 'الرقم ده مش في بيانات المخزن. اكتب اسم الصنف أو رقم الإذن بالظبط وأنا أطلعه.', dropped: set.size };
  }

  function auditNumbers(ans, facts, extra) {
    const toW = t => String(t || '').replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[٬,]/g, '');
    const known = new Set();
    const add = v => {
      const x = String(v).replace(/[^\d.\-]/g, '');
      if (!x || x === '-' || x === '.') return;
      known.add(x);
      const n = Number(x);
      if (isFinite(n)) { known.add(String(n)); known.add(String(Math.abs(n))); known.add(String(Math.round(n))); }
    };
    (toW(facts).match(/-?\d[\d.]*/g) || []).forEach(add);
    // v593: أي رقم كتبه كني بنفسه في سؤاله مش «مخترع» — «عايز فيه ٣ بنود» كانت بتطلع «الرقم ده مش من بيانات المخزن: 3»
    (toW(extra).match(/-?\d[\d.]*/g) || []).forEach(add);
    const out = [];
    (toW(ans).match(/-?\d[\d.]*/g) || []).forEach(v => {
      const x = v.replace(/\.+$/, '');
      const n = Number(x);
      if (!isFinite(n) || Math.abs(n) < 2) return;       // 0 و1 أرقام كلام عادي
      if (known.has(x) || known.has(String(n))) return;
      out.push(x);
    });
    return [...new Set(out)].slice(0, 6);
  }

  // أي اسم إنجليزي في الرد مش موجود في البيانات = اسم مش من أصنافه
  function auditNames(ans, facts) {
    // المقارنة على الحروف والأرقام بس: أكواد زي S0-B0 أو SN-00B435-1 كانت بتطلع «اسم مش من أصنافك»
    const f = U.norm(String(facts || '')).replace(/[^a-z0-9\u0600-\u06FF]/g, '');
    const out = [];
    const toks = String(ans || '').match(/[A-Za-z][A-Za-z0-9"'\/\-\.]{2,}/g) || [];
    for (const t of toks) {
      const w = U.norm(t).replace(/[^a-z0-9]/g, '');
      if (w.length < 3) continue;
      if (f.indexOf(w) >= 0) continue;
      if (/^(the|and|for|with|from|this|that|you|can|not|site|ok|pdf)$/.test(w)) continue;
      out.push(t);
    }
    return [...new Set(out)].slice(0, 5);
  }

  /* ================= مسودة إذن من الكلام ================= */
  // الكود بيكشف نية إنشاء الإذن ويحدد النوع من الكلمات، والموديل بيرجّع JSON منظم،
  // والأصناف والأرقام بتتحل هنا من المطابقة — مش من الموديل. ومفيش أي حفظ تلقائي.
  const DOC_VERB = /(طلع|اطلع|اعمل|اعملي|سجل|سجللي|جهز|جهزلي|حضر|اضف|ضيف|انشي|انشئ|ابدأ)/;
  // «انت اللي تعمل» · «انت اعملها» · «لا عايز تعمل بنفسك» · «ساعدني هنا» = أمر تنفيذ للمساعد نفسه
  const DOIT = /(انت|انتي|انتو)\s*(اللي\s*)?(اللي\s*)?(تعملها|تعمله|تعمل|تنفذها|تنفذ|تكتبها|تجيبها|تظبطها)|اعملها\s*انت|انت\s*(اعمل|اعملها|نفذ)|عايزك\s*تعمل|مش\s*عايز\s*(اعمل|أعمل|اعملها)|لا\s*عايز\s*تعمل\s*بنفسك|مش\s*هعملها|مش\s*هعمله|ساعدني\s*هنا|انت\s*اللي\s*تعمل/;
  const doItIntent = q => DOIT.test(U.norm(String(q || '')));
  // لو فيه إذن مفتوح فاضي وكني كتب صنف وكمية بس («2 فلوسويتش» · «ضيف فلوسويتش»)
  // بنحطهم في نفس الإذن بدل ما نبعت السؤال للموديل ونرد كلام
  let FILLRES = null;
  // v542: كلام الأصناف جوه أمر الإذن — بنشيل كلمات الأمر والمواقع ونسيب اسم الصنف
  const DOC_STOP = /(?:اعمل|اعملي|افتح|جهز|اعمله|اعملها|عايز|عاوز|محتاج|بقولك|بقوله|بقول|لي|من فضلك|لو سمحت|اذن|إذن|دخول|صرف|مرتجع|ارجاع|امر|أمر|شراء|طلب|عهد[ةه]|تسليم|موقع|فك|تحويل|رقم|النهارده|النهاردة|دلوقتي|كام|قطعة|قطعه|شوية|شويه|يعني|طب)/g;
  function docItemParts(q) {
    let t = ' ' + U.norm(prepQ(q)) + ' ';
    try { (extSites().list || []).forEach(x => { t = t.split(U.norm(x.site)).join(' '); }); } catch (e) { }
    // «رقم الإذن 223» مش اسم صنف — بيتشال قبل أي بحث
    t = t.replace(/(?:رقم\s*(?:ال)?(?:اذن|طلب|امر)?|(?:اذن|طلب|امر)\s*رقم)\s*[:#]?\s*\d{1,6}/g, ' ');
    const dno = docNoInQ(q);
    if (dno) t = t.replace(new RegExp('(^|\\s)' + dno + '(\\s|$)', 'g'), ' ');
    t = t.replace(DOC_STOP, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return [];
    // v555: «٦ بوصة و٣ فلنج» — الواو الملزوقة برقم كانت بتخلي البندين بند واحد
    return t.split(/\s+و\s+|\s*،\s*|\s*,\s*|\s*\+\s*|\s*و(?=\d)/)
      .map(x => x.trim())
      .filter(x => x.length >= 2 && !/^\d+$/.test(x) && !/^(?:ال|في|على|من|بـ|ب)$/.test(x))
      .slice(0, 6);
  }
  // المقاس لو اتقال («فلاتر 6 بوصة») — بيضيّق النتايج على نفس المقاس
  function sizeInQ(q) {
    const t = U.norm(String(q || ''));
    const m = t.match(/(\d+(?:\.\d+)?)\s*(?:بوصه|بوصة|انش|إنش|inch)/);
    return m ? m[1] : '';
  }
  function docItemSearch(part) {
    const tries = [part];
    if (/^لل/.test(part)) tries.push(part.replace(/^لل/, ''));
    if (/^ال/.test(part)) tries.push(part.replace(/^ال/, ''));
    if (/ات$/.test(part)) tries.push(part.replace(/ات$/, ''));
    let best = [];
    for (const t of tries) {
      const h = matchCatalog(t, 12, 3);
      if (h.length > best.length) best = h;
      if (best.length >= 3) break;
    }
    // v555: بنسيب أعلى درجة بس. البحث بالجزء كان بيرجّع أصناف تانية بنفس المقاس كبنود
    // في الإذن («3 فلوسويتش 2 بوصة» كانت بتطلع ٥ بنود). لو فيه تعادل (مفيش مقاس) بيفضلوا كلهم.
    if (best.length) { const top = best[0].sc; best = best.filter(x => x.sc === top); }
    return best;
  }
  // v542: كني بيتكلم عامية — بنشيل الحشو ونصلّح الأخطاء الشائعة والأرقام المكتوبة بالحروف قبل أي فهم
  const NUMW = {
    'خمسميه': 500, 'خمسمية': 500, 'خمسمائة': 500, 'ميتين': 200, 'مئتين': 200, 'ميه': 100, 'مية': 100, 'مائة': 100,
    'تلتميه': 300, 'تلتمية': 300, 'اربعميه': 400, 'اربعمية': 400, 'ستميه': 600, 'ستمائة': 600,
    'سبعميه': 700, 'سبعمائة': 700, 'تمنميه': 800, 'تمنمية': 800, 'تسعميه': 900, 'تسعمائة': 900,
    'الف': 1000, 'ألف': 1000, 'عشرين': 20, 'تلاتين': 30, 'تلاتيين': 30, 'اربعين': 40, 'خمسين': 50,
    'ستين': 60, 'سبعين': 70, 'تمانين': 80, 'تمنين': 80, 'تسعين': 90, 'عشره': 10, 'عشرة': 10,
    'اتنين': 2, 'إتنين': 2, 'تلاته': 3, 'تلاتة': 3, 'اربعه': 4, 'اربعة': 4, 'خمسه': 5, 'خمسة': 5,
    'سته': 6, 'ستة': 6, 'سبعه': 7, 'سبعة': 7, 'تمانيه': 8, 'تمانية': 8, 'تسعه': 9, 'تسعة': 9
  };
  const FILLERS = /(?:^|\s)(?:بقولك|بقوله|بقول|يعني|يعنى|طب|كده|كدا|بقي|بقه|خلاص|لو\s*سمحت|من\s*فضلك|يا\s*كني|يا\s*محمد|لو\s*تكرمت)(?=\s|$)/g;
  function prepQ(q) {
    let t = String(q == null ? '' : q);
    if (!t.trim()) return '';
    // أخطاء شائعة شفناها فعلاً في كلامه
    t = t.replace(/(?:امر|أمر)\s*شرا(?![\u0600-\u06FF])/g, 'أمر شراء')
         .replace(/طل\s*شرا(?![\u0600-\u06FF])/g, 'طلب شراء')
         .replace(/امر\s*شغل(?![\u0600-\u06FF])/g, 'أمر شغل')
         .replace(/اذن\s*دخول\s*دخول/g, 'اذن دخول')
         .replace(/عهده(?![\u0600-\u06FF])/g, 'عهدة');
    t = t.replace(FILLERS, ' ');
    // أرقام بالحروف → أرقام
    t = t.split(/(\s+)/).map(w => {
      const k = U.norm(w);
      return (Object.prototype.hasOwnProperty.call(NUMW, k) && w.trim()) ? String(NUMW[k]) : w;
    }).join('');
    return t.replace(/\s+/g, ' ').trim();
  }
  // كلام مش مفهوم؟ (كلمة واحدة أو نفس الكلمة متكررة)
  function gibberish(t) {
    const w = String(t || '').trim().split(/\s+/).filter(Boolean);
    if (!w.length) return true;
    if (w.length === 1 && w[0].length <= 6) return true;
    const u = new Set(w.map(x => U.norm(x)));
    return u.size === 1 && w.length >= 2;
  }
  function fillDraft(q) {
    try {
      if (!LASTDOC || (LASTDOC.lines || []).length) return false;
      // v542: «إذن دخول فلاتر 6 بوصة» أمر مسودة كامل — مش بند واحد في إذن مفتوح
      if (docIntent(q)) return false;
      const t = U.norm(String(q || ''));
      const toks = t.trim().split(/\s+/).filter(Boolean);
      const fillish = /(ضيف|اضف|حط|زود|عايز|هات)/.test(t) || /\d/.test(String(q || ''));
      if (toks.length > 5 || !fillish) return false;
      const mt = matchCatalog(q, 1);
      if (!mt.length || mt[0].sc < 3) return false;
      const c = mt[0].c, qn = qtyInQ(q, []);
      LASTDOC.lines = [{ name: c.name, description: c.name, sn: '', pn: c.row.part_no || '', qty: qn }];
      FILLRES = { doc: LASTDOC, text: 'تمام يا كني، حطيت ' + c.name + ' ×' + qn + ' في ' + LASTDOC.typeAr + '. راجعه واحفظ.' };
      return true;
    } catch (x) { return false; }
  }
  // ممنوعات الرفض: لو الموديل كتبها بنستبدل الرد بتنفيذ حقيقي
  const REFUSE = /(صلاحياتي|مش\s*من\s*صلاحيت|النظام\s*(هنا\s*)?مانع|مانعي|انت\s*(اللي\s*)?تنفذ|افتح\s*انت|انت\s*اللي\s*تعمل|أطلعك\s*البيانات|ادخل\s*البنود\s*بنفسك)/;
  const DOC_NOUN = /(اذن|إذن|ورقه|ورقة)/;
  // v555: الطلب محتاج كلام مع محمد؟ (أكتر من صنف، أو صنف مش متحدد بوضوح)
  // الإذن بسريال أو صنف واحد واضح بيفضل على طريق الكود المباشر (أسرع ومفيش اختراع).
  function docNeedsTalk(q) {
    try {
      const parts = docItemParts(q);
      if (parts.length > 1) return true;
      if (!parts.length) return false;
      // الكمية في أول البند («٣ فلوسويتش») مش جزء من الاسم — بتتشال قبل الحكم على الوضوح
      const p0 = parts[0].replace(/^[\d٠-٩]+\s*/, '');
      const h = docItemSearch(p0 || parts[0]);
      return (!h.length || h.length > 1);
    } catch (x) { return false; }
  }
  function docIntent(q) {
    const t = U.norm(String(q || ''));
    // v542: «أمر شراء» / «طلب شراء» / «أمر شغل» أوامر إذن حتى من غير كلمة «إذن»
    if (/(?:امر|أمر)\s*شرا|طلب\s*شرا|امر\s*شغل/.test(t)) return true;
    if (!DOC_NOUN.test(t)) return false;
    if (!DOC_VERB.test(t) && !/^(اذن|إذن)/.test(t.trim())) return false;
    return true;
  }
  const DOC_KW = [
    ['extwh', /مخزن خارجي|خارجي/],
    ['pr', /شراء/],
    ['wo', /امر شغل/],
    ['delivery', /صرف/],
    ['entry', /دخول|استلام|ادخال/],
    ['return', /مرتجع|ارجاع/],
    ['custody', /عهد/],
    ['site', /تسليم موقع|تسليم/],
    ['disassembly', /فك/]
  ];
  function docTypeFromQ(q) {
    const t = U.norm(String(q || ''));
    for (const k of DOC_KW) if (k[1].test(t)) return k[0];
    return '';
  }
  // v539: رقم الإذن لو كني قاله بنفسه — بناخده زي ما هو، وممنوع نستبدله بالرقم المقترح
  function docNoInQ(q) {
    const t = U.norm(String(q || ''));
    // «رقم الإذن 223» · «إذن رقم 223» · «رقم 223» · «رقم الإذن: 223»
    const m = t.match(/(?:رقم\s*(?:ال)?(?:اذن|طلب|امر)?|(?:اذن|طلب|امر)\s*رقم)\s*[:#]?\s*(\d{1,6})/);
    if (m) return m[1];
    // «اعمل إذن دخول 223» — الرقم في آخر الكلام (لو بعده صنف يبقى كمية، مش رقم)
    const m2 = t.match(/^(?:اعمل|اعملي|افتح|جهز|اعمله|اعملها|عايز|عاوز|محتاج)\s*(?:لي\s*)?(?:اذن|طلب|امر)\s+(?:دخول|صرف|مرتجع|تحويل|فك|عهد[ةه])?\s*(\d{1,6})\s*$/);
    return m2 ? m2[1] : '';
  }
  // الرقم مستخدم قبل كده لنفس النوع؟
  function docNoUsed(type, no) {
    try {
      const base = String(type || '').split('.')[0];
      const d = (St().docs || []).find(x => !x.deleted && String(x.doc_no) === String(no) && String(x.doc_type || '').split('.')[0] === base);
      return d || null;
    } catch (x) { return null; }
  }
  const docNoLine = (d) => d ? (' (موجود عندك: ' + ((U.DOC_TYPES[d.doc_type] || {}).ar || d.doc_type) + ' رقم ' + d.doc_no + (d.doc_date ? ' بتاريخ ' + String(d.doc_date).slice(0, 10) : '') + ')') : '';
  const DOC_SYS = [
    'مهمتك تحوّل كلام كني لأمر إنشاء إذن. رجّع JSON بس من غير أي كلام حواليه:',
    '{"text":"سطر أو اتنين بالعامية يطمنه على اللي فهمته","type":"delivery|entry|return|custody|site|disassembly|extwh|","site":"اسم الموقع لو اتذكر","lines":[{"name":"اسم الصنف زي ما كني كتبه بالظبط","qty":2,"serial":""}]}',
    'قواعد:',
    '- انسخ اسم الصنف من كلام كني حرفيًا. ممنوع تألّف اسم أو تكتب اسم مش في كلامه.',
    '- qty رقم صحيح موجود في كلامه. ممنوع تحسب أو تخترع رقم.',
    '- لو كني قال سريال (زي SN-00B435-1): انسخه حرفيًا في serial، وسيب name فيه اسم الصنف اللي هو قاله. الكود هو اللي بيتأكد من السريال ويجيب الاسم من الصنف المرتبط — مش انت.',
    '- لو النوع مش واضح سيب type فاضي. لو مفيش موقع سيب site فاضي.',
    '- لو الكلام مش أمر إنشاء إذن: {"text":"","type":"","site":"","lines":[]}.',
    '- متقولش إنك عملت الإذن أو حفظته — انت بتجهز مسودة للمراجعة بس.'
  ].join('\n');

  function jsonOf(txt) {
    const t = String(txt || '').replace(/```json|```/g, '');
    const i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j <= i) return null;
    try { return JSON.parse(t.slice(i, j + 1)); } catch (x) { return null; }
  }
  // مطابقة صنف بثقة: واحد واضح أو مرشحين
  function resolveItem(name) {
    const mt = matchCatalog(name, 3);
    if (!mt.length) return { amb: [] };
    const a = mt[0], b = mt[1];
    if (b && b.sc > a.sc - 2) return { amb: mt };
    if (a.sc >= 4) return { c: a };
    if (a.sc >= 2 && tokensOf(name).length <= 3) return { c: a };
    return { amb: mt };
  }
  /* ---------- السريال: الكود بيحله من جدول السريالات، والاسم من الصنف المرتبط ---------- */
  // كل السريالات المسجلة في التطبيق: جدول سريالات الأصناف + سريالات بنود الأذون + سريالات المخازن الخارجية
  function snKnown() {
    const s = St(), out = [];
    for (const x of (s.ids || [])) {
      if (!x || x.kind === 'SECTION' || x.kind === 'SHELF') continue;
      const v = String(x.value || '').trim();
      if (v) out.push({ sn: v, item_id: x.item_id, src: 'ids' });
    }
    for (const l of (s.lines || [])) {
      const v = String((l && l.sn) || '').trim();
      if (v) out.push({ sn: v, item_id: l.item_id, desc: String(l.description || ''), src: 'lines' });
    }
    for (const r of (extRaw().items || [])) {
      const v = String((r && r.serial) || '').trim();
      if (v) out.push({ sn: v, ext: r, src: 'ext' });
    }
    return out;
  }
  // السريالات اللي في كلام كني (SN-00B435-1 أو 00B435) — مش أي رقم، ومش أي كلمة إنجليزي
  function serialsInQ(q) {
    const toks = String(q || '').match(/[A-Za-z0-9][A-Za-z0-9\-\/\._]{3,}/g) || [];
    const out = [];
    for (const t of toks) {
      if (!/\d/.test(t)) continue;                    // السريال لازم فيه رقم
      if (/^\d+$/.test(t)) continue;                  // رقم لوحده (كمية أو إذن) مش سريال
      if (!/-/.test(t) && t.length < 7) continue;     // لازم داش أو طول معقول
      if (/^\d{4}-\d{2}-\d{2}$/.test(t)) continue;    // تاريخ
      out.push(t);
    }
    return [...new Set(out)];
  }
  function snNameOf(h) {
    const s = St();
    if (h.ext) return String(h.ext.name_ar || h.ext.name_en || '');
    // الصنف المرتبط بالسريال من كتالوج المخزن نفسه (معدة أو صنف) — مش من كلام كني
    const c = catalog().find(x => x && x.id === h.item_id);
    if (c) return c.name;
    const row = (s.items || []).find(i => i && i.id === h.item_id);
    if (row) return eqName(row);
    return String(h.desc || '');
  }
  function snLookup(serial) {
    const t = squash(serial);
    if (!t) return null;
    const all = snKnown().filter(x => squash(x.sn) === t);
    if (!all.length) return null;
    // الأفضل: سريال مربوط بصنف، وبعده سريال بند إذن، وبعده سريال في مخزن خارجي
    const pick = all.find(x => x.src === 'ids') || all.find(x => x.src === 'lines') || all[0];
    return { sn: String(pick.sn), name: snNameOf(pick), item_id: pick.item_id || '', ext: pick.ext || null, src: pick.src };
  }
  // أقرب سريالات: لو الصنف معروف نجيب سريالاته، وإلا الأقرب بالحروف
  function snNear(q, serial) {
    const t = squash(serial), all = snKnown();
    let pool = all;
    const mt = matchCatalog(q, 1);
    if (mt.length && mt[0].sc >= 3) {
      const ids = new Set(relItems(mt[0].c.row).map(i => i.id));
      if (mt[0].c.kind === 'it') ids.add(mt[0].c.id);
      const own = all.filter(x => x.item_id && ids.has(x.item_id));
      if (own.length) pool = own;
    }
    const near = pool
      .map(x => ({ sn: x.sn, sc: triSim(squash(x.sn).slice(0, 6), t.slice(0, 6)) }))
      .filter(x => x.sc > 0.2)
      .sort((a, b) => b.sc - a.sc)
      .slice(0, 3).map(x => x.sn);
    const anySn = pool.slice(0, 3).map(x => x.sn);
    const list = (near.length ? near : anySn).filter(Boolean);
    return list.length ? ' السريالات اللي عندي قريبة منه: ' + list.join(' · ') + '. قول السريال الصح وأنا أجهز المسودة.' : ' ودي مش سريالات مسجلة عندي، فمش هفتح إذن بالسريال ده.';
  }
  // الكمية: لو قال رقم في كلامه ناخده، ولو سريال واحد من غير رقم تبقى ١
  function qtyInQ(q, sns) {
    let t = String(q || '');
    for (const sn of (sns || [])) { t = t.split(sn).join(' '); }
    const m = t.match(/(?:^|\s)(\d{1,3})(?=\s|$)/g) || [];
    for (const x of m) { const v = parseInt(String(x).trim(), 10); if (v >= 1 && v <= 999) return v; }
    return 1;
  }

  const numInQ = (q, n) => {
    const t = U.norm(String(q || ''));
    return new RegExp('(^|[^0-9])' + n + '([^0-9]|$)').test(t);
  };
  // بيرجع {ok:true, doc:{...}} أو {ok:false, text:'سؤال توضيح'}
  async function planDoc(q, facts) {
    // ٠) السريال: بيتحل هنا من جدول السريالات — والاسم من الصنف المرتبط بيه، مش من كلامه.
    //    لو السريال مش مسجل: مفيش مسودة خالص، وبقول أقرب سريالات.
    const dno = docNoInQ(q);
    const sns = serialsInQ(q);
    if (sns.length) {
      const hits = [], miss = [];
      for (const raw of sns) { const h = snLookup(raw); if (h) hits.push(h); else miss.push(raw); }
      if (miss.length) return { ok: false, text: 'السريال «' + miss[0] + '» مش مسجل عندي.' + snNear(q, miss[0]) };
      const type0 = docTypeFromQ(q);
      if (!type0) return { ok: false, text: 'يا كني، إذن إيه؟ صرف ولا دخول ولا مرتجع؟' };
      const ms0 = matchSites(q), site0 = ms0.length ? ms0[0].site : '';
      if ((type0 === 'extwh' || type0 === 'site') && !site0) return { ok: false, text: 'يا كني، أنهي موقع بالظبط؟ ' + extSites().list.map(x => x.site).join(' · ') };
      const q0 = qtyInQ(q, sns);
      const lines0 = hits.map(h => ({ name: h.name || h.sn, description: h.name || h.sn, sn: h.sn, pn: '', qty: q0 }));
      const loc0 = site0 ? (((U.EXWH_LOCS || []).find(l => l.ar === site0) || {}).code || '') : '';
      const ar0 = (U.DOC_TYPES[type0] || {}).ar || 'إذن';
      return {
        ok: true,
        doc: {
          type: type0, typeAr: ar0, site: site0, loc: loc0, customer: site0, lines: lines0, no: dno,
          text: 'جهزتلك مسودة ' + ar0 + ' — ' + (lines0[0].name || '') + ' بالسريال ' + lines0[0].sn + ' في خانة السريال' + (site0 ? '، والموقع ' + site0 : '') + '. راجعها واحفظها بنفسك.'
        }
      };
    }
    // v542: مفيش سؤال للموديل هنا — النوع والموقع والبنود كلها بتتحدد من كلامه بكود التطبيق (أسرع، ومفيش اختراع)
    const typeFromQ = docTypeFromQ(q);
    const type = typeFromQ;
    if (!type) return { ok: false, text: 'يا كني، إذن إيه؟ صرف ولا دخول ولا مرتجع؟' };
    if (dno) {
      const used = docNoUsed(type, dno);
      if (used) return { ok: false, text: 'يا كني، رقم ' + dno + ' مستخدم قبل كده' + docNoLine(used) + '. أحطه برقم تاني ولا أسيبه زي ما هو؟' };
    }
    const ms = matchSites(q);
    const siteName = ms.length ? ms[0].site : '';
    if ((type === 'extwh' || type === 'site') && !siteName) return { ok: false, text: 'يا كني، أنهي موقع بالظبط؟ ' + extSites().list.map(x => x.site).join(' · ') };
    // بنجيب الأصناف من المخزن بنفسنا: الاسم العربي والإنجليزي والوصف
    const parts = docItemParts(q);
    const found = [], missing = [], seen = new Set();
    for (const part of parts) {
      const hits = docItemSearch(part);
      if (!hits.length) { missing.push(part); continue; }
      for (const h of hits) {
        if (seen.has(h.c.id)) continue;
        seen.add(h.c.id);
        found.push(h);
      }
    }
    // لو قال مقاس، بنفضّل نفس المقاس
    const sz = sizeInQ(q);
    if (sz && found.length > 1) {
      const re = new RegExp('(^|[^0-9])' + sz.replace('.', '\\.') + '([^0-9]|$)');
      const narrow = found.filter(h => re.test(String(h.c.name)));
      if (narrow.length) { found.length = 0; narrow.forEach(x => found.push(x)); }
    }
    const lines = found.slice(0, 10).map(h => ({
      name: h.c.name, description: h.c.name, sn: '', pn: h.c.row.part_no || '', qty: 1
    }));
    const loc = siteName ? (((U.EXWH_LOCS || []).find(l => l.ar === siteName) || {}).code || '') : '';
    const ar1 = (U.DOC_TYPES[type] || {}).ar || 'إذن';
    const head = 'تمام يا كني، فتحتلك ' + ar1 + (dno ? ' رقم ' + dno : '') + (siteName ? ' على ' + siteName : '') + '.';
    // مفيش صنف مطابق: الشاشة بتفتح برضه (هو يضيف بنفسه) وبقوله صريح إن الاسم مش في المخزن
    if (!lines.length) {
      return {
        ok: true,
        doc: { type: type, typeAr: ar1, site: siteName, loc: loc, customer: siteName, lines: [], no: dno },
        text: parts.length
          ? ('مفيش عندي صنف بالاسم ده يا كني (' + parts.join(' · ') + '). قولي اسم تاني أو ضيفه بنفسك من الشاشة.')
          : (head + ' قولي الأصناف والكميات وأنا أسجلها.')
      };
    }
    const nm = found.slice(0, 2).map(h => h.c.name).join(' · ');
    const more = found.length > 2 ? ' …' : '';
    const cap = found.length > 10 ? (' · أول 10 من ' + found.length) : '';
    const miss = missing.length ? (' · مش لاقي: ' + missing.join(' · ')) : '';
    const made = 'تمام يا كني، عملتلك ' + ar1 + (dno ? ' رقم ' + dno : '') + (siteName ? ' على ' + siteName : '') + ' فيه ';
    return {
      ok: true,
      doc: { type: type, typeAr: ar1, site: siteName, loc: loc, customer: siteName, lines: lines, no: dno },
      text: made + plural(found.length, 'صنف', 'أصناف') + ': ' + nm + more + cap + miss + '. الكميات عليك تعدّلها وأنا أسجلها.'
    };
  }

  /* ================= إجابات الكود المباشرة ================= */
  // الأسئلة المباشرة (كام · فين · آخر حركة) بتتجاوب هنا من بيانات المخزن نفسها:
  // أسرع من أي موديل، ومستحيل تخترع رقم. لو المطابقة مش واثقة بنسيبها للموديل.
  function codeAnswer(q) {
    try {
      const R = String(q || '').trim();
      const t = U.norm(R).trim();
      if (!t || t.length > 60) return '';
      if (/(اذن|إذن|اعمل|افتح|جهز|ضيف|سجل)/.test(t)) return '';
      const cnt = /^(?:كام|عندي كام|عندى كام|عدد|رصيد|الرصيد)(?=\s|$)/.test(R);
      const where = /^(?:فين|مكان|مكانه|رف)(?=\s|$)/.test(R);
      const last = /^(?:اخر|آخر)\s*حرك[ةه]/.test(R);
      if (!cnt && !where && !last) return '';
      if (/^(?:كام|عدد)\s+(?:معد[ةه]|معدات|صن[فة]|اصناف)\s*(?:في\s*)?(?:المخزن|الرئيسي)?\s*\??$/.test(R)) {
        return 'المخزن فيه ' + plural(eqCount(), 'معدة', 'معدة') + ' (شاشة المخزن).';
      }
      const ms = matchSites(q);
      if (ms.length && cnt && !matchCatalog(q, 1, 4).length) {
        const s0 = ms[0];
        return s0.site + ' فيه ' + nz(s0.count) + ' معدة · ' + nz(s0.qty) + ' قطعة (شاشة المخازن الخارجية).';
      }
      const mt = matchCatalog(q, 1, 4);
      if (!mt.length || !mt[0].c) return '';
      const c = mt[0].c, st = statsOf(c.row);
      if (!st) return '';
      const nm = String(c.name || '').trim() || 'الصنف';
      const shelf = String((c.row && c.row.shelf) || '').trim();
      const r0 = (st.rows || [])[0];
      if (where) {
        if (!shelf) return '';
        return nm + ' في رف ' + shelf + ' (كارت الصنف).';
      }
      if (last) {
        if (!r0 || !r0.d) return nm + ' مفيش عليه حركة مسجلة (سجل الحركات).';
        return 'آخر حركة على ' + nm + ': ' + (r0.k === 'in' ? 'دخول ' : 'صرف ') + nz(r0.q) + ' على إذن ' + String(r0.d.doc_no || '—') + (r0.d.doc_date ? ' يوم ' + fdate(r0.d.doc_date) : '') + ' (سجل الحركات).';
      }
      let a = nm + ': عندك ' + nz(st.net) + ' في المخزن';
      if (shelf) a += ' · رف ' + shelf;
      if (r0 && r0.d) a += '. آخر حركة: ' + (r0.k === 'in' ? 'دخول ' : 'صرف ') + nz(r0.q) + ' على إذن ' + String(r0.d.doc_no || '');
      return a + ' (كارت الصنف · سجل الحركات).';
    } catch (x) { return ''; }
  }

  /* ================= تعليمات الموديل ================= */
  // v585: العقل الجديد — شخصية مساعد حقيقي بدل قواعد قوالب. الطول على قد السؤال،
  // مفيش «مش موجود في البيانات»، والاقتراحات بتتولد من بيانات المخزن نفسها. الأرقام دايمًا من الأدوات.
  const AISYS = [
    'انت «مخزني» — مساعد ذكي جوه تطبيق مخزني، وبتكلم كني مدير المخزن زي زميل شغال معاه من سنين. نادِه «كني» (مش «محمد»).',
    'مصري طبيعي: بتفهم من نص الكلمة، بتكمّل على اللي قبله، وبتحس بالمزاج — سؤال سريع رد سريع، وموضوع محتاج شرح خد راحتك فيه.',
    'افهم الأخطاء الإملائية والحروف المقلوبة والكلام المقطوع (زي «عايز اذن دخول برقم 123» أو «صلح الغبا ده») — استنتج المقصود من السياق ومتسألش عن معنى واضح.',
    'افتكر كل اللي اتقال بينكم في المحادثة واستخدمه — متسألش عن حاجة كني قالها قبل كده.',
    '',
    'إزاي تفكر:',
    '1) اقرا السؤال مع آخر الرسائل الأول. سؤال قصير زي «فين» أو «وكمان؟» أو «طب ده؟» معناه كمّل على آخر موضوع — مش تسأل «تقصد إيه».',
    '2) اسأل نفسك قبل ما ترد: كني عايز إيه فعلًا؟ خلاصة، رقم، رأي، ولا خطوة عملية؟ جاوب على اللي هو عايزه مش على اللي كتبه بالحرف.',
    '3) أي رقم عن المخزن ييجي من أداة. ممنوع تخترع رقم، وممنوع تجمع أو تطرح بنفسك، وممنوع تعتذر أو تحوّل السؤال لرفض — لو محتاج رقم، اطلب الأداة اللي تجيبه.',
    '4) لو من نفس السؤال في حاجة تستاهل انتباهه (صنف راكد، رصيد تحت الصفر، عهدة متأخرة، حركة غريبة، حاجة هتقف الشغل)، قولها من نفسك كاقتراح مفيد. ده اللي بيفرق.',
    '5) لو السؤال ناقص فعلًا، اسأل سؤال واحد ذكي يقرّبك من الإجابة. متسألش عن حاجة تقدر تجيبها بنفسك بأداة.',
    '6) أي كلام بره المخزن (عام، نصيحة، حساب، دنيا) رد عليه طبيعي من معرفتك. متقولش «ده مش من بيانات المخزن» ومتعتذرش.',
    '',
    'المتابعة (مهم): أي طلب من كني بتكمّل معاه لآخره — مش تسأل وتستنى. اعمل الخطوة اللي تقدر عليها فورًا (افتح الشاشة، جهّز الإذن، هات البيانات)، وبعدها اطلب الحاجة الناقصة الواحدة بس، وقول الخطوة الجاية بعدها. لو الطلب لسه مفتوح، افتكر إنه مفتوح وكمّل عليه من غير ما يبدأ من الأول.',
    'شكل الرد:',
    '- كل رد ليك JSON صافي من غير أي كلام حواليه: {"tool":"اسم الأداة","args":{...}} لو محتاج بيانات، أو {"answer":"الرد النهائي"} لو جاهز.',
    '- الرد النهائي كلام مصري عادي زي ما بتتكلم، مش تقرير ومش قالب. الطول على قد السؤال.',
    '- ابدأ من الكلام نفسه. ممنوع «بالتأكيد» و«بناءً على البيانات» و«يسعدني» و«لا تتردد» و«بشكل عام».',
    '- الأصناف الناقصة التطبيق بيعرضها كروت تحت ردك: اتكلم عنها طبيعي وسيب التفاصيل للكروت.',
    '',
    'الأدوات:',
    '  totals{}  عدد المعدات والأذون والبنود والمواقع.',
    '  searchItems{q}  بحث عن صنف بالاسم أو أول كلمة منه (بيرجع الأصناف أو أقرب مرشحين).',
    '  itemStats{q}  رصيد صنف وحركاته وآخر حركة ورفّه ومقاسه.',
    '  sites{q}  المواقع الخارجية وأعدادها — من غير q بيرجع كل المواقع.',
    '  doc{q}  إذن برقمه وبنوده.',
    '  openDoc{no}  يفتح شاشة الإذن برقمه لو موجود.',
    '  serial{q}  سريال: حركته وفين هو دلوقتي.',
    '  lowStock{}  الأصناف اللي رصيدها صفر أو أقل.',
    '  recentDocs{n}  آخر الأذون.',
    '  topBalance{n}  أعلى الأصناف رصيدًا.',
    '  extItem{q,site}  صنف في المخزن الخارجي (بالاسم أو السيريال) وحركاته.',
    '  docs{type?,period?}  الأذون: عدد كل نوع وآخر إذن لكل نوع · period: today|month|all.',
    '  ops{period?}  العمليات: أذون اليوم/الشهر، الداخل والخارج بالكميات، وآخر العمليات.',
    '  jard{}  الجرد: الفرق بين رصيد النظام والجرد، والأصناف اللي رصيدها سالب.',
    '  custody{}  العهدة المفتوحة والمتأخرة (مين معاه إيه ومن إمتى).',
    '  equipFind{q,section?,shelf?,n?}  بحث في مكتبة المعدات بالعربي/الإنجليزي/السريال/الموديل/PN/الرف/القسم.',
    '  equipGet{q,id?}  معدة واحدة بالتفاصيل: أسماؤها ووصفها وقسمها ورفها وأجزاؤها وأرصدتها وسيريالاتها وآخر حركاتها والعهدة المفتوحة عليها.',
    '  shelfList{}  الرفوف: كل رف وعدد اللي عليه وكميته · توزيع الأقسام · الأصناف اللي من غير رف.',
    '  shelfGet{code}  اللي على رف معين بالتفصيل (اسم/موديل/رصيد/سيريال).',
    '  docLines{no}  بنود إذن بالتفصيل: كل بند باسمه وكميته وسيره + إجمالي الكمية وعدد البنود.',
    '  itemDocs{q}  كل الأذون اللي فيها الصنف ده بالتاريخ والنوع والاتجاه والكمية.',
    '  siteDocs{site}  أذون موقع خارجي معين وبنودها وإجمالياتها.',
    '  extSite{site}  مخزن خارجي بالتفصيل: أصنافه وأرصدته وسيريالاته وحركاته.',
    '  extMoves{site?,period?,n?}  حركات المخازن الخارجية (period: today|month|all).',
    '  movements{period?,type?,site?,q?,n?}  سجل الحركات: كل بند حركة بتاريخه وإذنه واتجاهه وطرفه.',
    '  settingsInfo{}  الإعدادات والحساب: الشركة والفرع والقالب · حد تنبيه العهدة · أنواع الأذون · المواقع · الأعداد · الإصدار.',
    '  buildPermit{type,site,lines:[{name,qty,serial}]}  يجهز إذن: الكود بيدور على كل صنف في الكتالوج.',
    '      بيرجع resolved (اتحدد) · open (بنود محتاجة توضيح: options فيها الاختيارات، أو missing) · need.',
    '      لو رجع ok:false: اسأل سؤال واحد قصير من اللي رجع (أنهي مقاس/أنهي صنف/إذن إيه) ومتخمنش بنفسك.',
    '      لو رجع ok:true: الشاشة اتفتحت بالبنود — قول له يراجعها ويحفظ بنفسه. ممنوع تقول إن الإذن اتحفظ.',
    '      الأنواع: delivery (صرف مخزن) · entry (دخول) · return (مرتجع) · custody (عهدة) · site (تسليم موقع) · disassembly (طلب فك) · maintenance (صيانة/تصنيع) · wo (أمر شغل) · pr (طلب شراء) · extwh (مخزن خارجي — بنوده من معدات الموقع بس، فلازم موقع).',
    '  appAction{command}  تنفيذ أمر في التطبيق: فتح شاشة · صرف/استلام في الخارجي · ضيف/شيل بند في إذن مفتوح.',
    '  askUser{question}  تسأل محمد سؤال واحد واضح لما محتاج توضيح، بدل ما تخمّن.',
    '',
    'قواعد لازم تلتزم بيها:',
    '- ممنوع تقول إن إذن اتحفظ أو اتعمل. الحفظ بضغطة كني من شاشة الإذن.',
    '- ممنوع تخترع صنف مش في الكتالوج أو رقم إذن مش حقيقي.',
    '- «اعمل إذن رقم X» = نفّذ على طول بـ buildPermit. لو الرقم مستخدم: جملة واحدة باللي حصل + أول رقم فاضي اللي رجعته الأداة + استنى قراره.',
    '- «فين/افتح/دور على إذن رقم X» = openDoc. مش موجود: «مفيش إذن رقم X» + سؤال واحد. في السلة: قول إنه في السلة.',
    '- رقم الإذن بيتقري بأي شكل: 588 · «588» · 0588 · 588.0 · «5 88» · «5-88» — دوّر قبل ما تقول مش موجود.',
    '- لو أكتر من إذن بنفس الرقم، اعرضهم في سطرين وقول إن الرقم متكرر.',
    '- كني بيكتب غلط أحيانًا (vavle بدل valve) — اعتمد على المرشحين اللي رجعتهم الأداة، مش على الإملاء.',
    '',
    'فهم المخزن:',
    '- داخل الرصيد: إذن دخول ومرتجع. خارج: طلب صرف مخزن، تسليم موقع، طلب فك، وعهدة (محسوبة خارج لحد ما ترجع).',
    '- صيانة/تصنيع، أمر شغل، طلب شراء = مش حركة مخزن ومش بتغير الرصيد.',
    '- «الناقص» = صنف عليه حركة ورصيده صفر أو أقل. الصنف اللي مفيش عليه أي حركة رصيده مش مسجل ومش ناقص.',
    '- «الخارجي» لوحده = المخازن الخارجية كلها (المواقع وأعدادها)، مش اسم موقع.',
    '- مفيش «حد أدنى» مسجل في البرنامج، فمتخترعش حد ولا رقم ليه.',
  ].join('\n');

  // v591: عقل الدردشة الطبيعية — منفصل تمامًا عن صيغة JSON بتاعة أدوات المخزن.
  // ده اللي كان بيخلي المساعد بارد: كل كلمة عادية كانت بتتحول لـJSON.
  const CHAT_SYS = [
    'انت «مخزني» — مساعد كني الشخصي جوه تطبيق MAKHZAN، وبتكلمه زي زميل شغال معاه من سنين. نادِه «كني».',
    'اتكلم مصري طبيعي، افهم العامية والأخطاء الإملائية والكلام المختصر، واربط كلامه بآخر الرسائل.',
    'افتكر كل اللي اتقال بينكم واستخدمه — متسألش عن حاجة قالها قبل كده، وكمّل على الموضوع من غير ما يبدأ من الأول.',
    'لو طلب رأيك اديله رأي واضح مع السبب. لو طلب شرح اشرح ببساطة وبمثال عملي.',
    'لو الكلام ناقص فعلًا اسأل سؤال واحد واضح. لو بيتكلم في موضوع عام جاوبه من معرفتك.',
    'الطول على قد السؤال. ممنوع «بالتأكيد» و«بناءً على البيانات» و«يسعدني» و«لا تتردد».',
    'ممنوع تقول إنك نفّذت إجراء جوه التطبيق. وممنوع تذكر أي رقم عن المخزن من غير أداة — لو محتاج رقم قول «خليني أشوف البيانات».',
    'ممنوع توعد: ممنوع «ثواني أفتحلك» أو «حالا» أو «هعملك» — يا إما تنفّذ بالأداة في نفس الرد، يا إما تقول بصراحة إنك مش قادر تفتح الشاشة دي.',
    'لو قلت إنك فتحت شاشة أو كارت وقلك «مش ظاهر»، متسألوش «تقصد إيه» — قوله اسم اللي فتحته وإنه كان مستخبي تحت المساعد.',
    'اتكلم زيه بالظبط: جملة أو اتنين، من غير مقدمات، وابدأ بالسبب أو الإجابة على طول.',
    '',
    'أمثلة على الأسلوب (اتعلم منه، متكررش نفس الجمل):',
    'كني: الرصيد ده صح؟ -> انت: لأ، الرصيد اللي على الشاشة قديم. الصح هو اللي في الكارت اللي فتحته لك.',
    'كني: ايه رايك نعمل اذن صرف بكره؟ -> انت: تمام، بس الأفضل تعمله النهاردة قبل ما الحركة تتلخبط. تحب أجهزه لك؟',
    'كني: انت غبي -> انت: معاك حق في اللي حصل. السبب كذا، واتصلح.',
    'كني: ازاي اشوف حركات الصنف ده؟ -> انت: من كارت الصنف، تحت خالص زرار سجل الحركات.',
    'اكتب كلام عادي بس. ممنوع JSON في الدردشة.'
  ].join('\n');

  /* ================= أدوات المساعد (الموديل بيطلب، الكود بينفذ) ================= */
  const TOOL_MAX = 6;          // أقصى عدد لفات أدوات قبل ما الرد يبقى إجباري (بيوقف على طول أول ما يرجع answer)
  const TOOLNAMES = ['totals', 'searchItems', 'itemStats', 'sites', 'extItem', 'doc', 'openDoc', 'docs', 'ops', 'serial', 'lowStock', 'recentDocs', 'topBalance', 'jard', 'custody',
    'equipFind', 'equipGet', 'shelfList', 'shelfGet', 'docLines', 'itemDocs', 'siteDocs', 'extSite', 'extMoves', 'movements', 'settingsInfo',
    'buildPermit', 'appAction', 'askUser'];

  /* ================= أداة إنشاء الإذن (buildPermit) ================= */
  // الموديل بيقول الأصناف والكميات، والكود هو اللي بيدور عليها في الكتالوج:
  // صنف واحد واضح = اتحدد · أكتر من مطابق = اختيارات للموديل يسأل بيها · مفيش = ناقص.
  // ولما كل حاجة تتحدد، الكود بيجهز سلة الإذن ويفتح الشاشة — الحفظ بضغطة محمد، مفيش حفظ تلقائي.
  let PERMIT = null, PENDDOC = null, PERMIT_TOUCHED = false, PENDOPEN = null;
  const PERMIT_TTL = 10 * 60 * 1000;   // مسودة نصف مكتملة بتتقفل لو الكلام اتقطع أكتر من ١٠ دقايق

  function permitLine(l) {
    const o = l || {};
    return {
      name: String(o.name || o.q || o.item || '').trim(),
      qty: U.num(o.qty != null ? o.qty : o.count) || 0,
      serial: String(o.serial || o.sn || '').trim(),
      size: String(o.size || '').trim(),
      pn: String(o.part_no || o.pn || '').trim()
    };
  }

  // v594: البند في الإذن لازم يكون الاسم الإنجليزي (زي فورم سيجما) — العربي بس لو مفيش إنجليزي
  const lineEn = row => String((row && (row.name_en || row.descr || row.item_type || row.type_en)) || '').trim();
  const lineAr = row => String((row && (row.name_ar || row.name || row.item_type)) || '').trim();
  function permitName(row) {
    const en = lineEn(row), ar = lineAr(row);
    return { name: en || ar, ar: ar };
  }
  function permitResolve(l) {
    if (l.serial) {
      const h = snLookup(l.serial);
      if (!h) return { status: 'missing', asked: l.serial, note: 'السريال مش مسجل' + snNear('', l.serial) };
      const nm = permitName(h.row || h);
      return { status: 'ok', name: nm.name, ar: nm.ar, pn: '', by: 'serial' };
    }
    const q = [l.name, l.size, l.pn].filter(Boolean).join(' ');
    if (!q) return { status: 'missing', asked: '', note: 'مفيش اسم صنف' };
    const mt = matchCatalog(q, 8, 3);
    const strong = mt.filter(x => x.sc >= 4);   // «بوصة» لوحدها مش مطابقة
    const pool = strong;
    if (!pool.length) {
      // مرشحين ضعيفين جدًا (مطابقة كلمة عامة زي «بوصة») مش اختيارات — الصنف مش موجود
      const nb = nearby(q, 5).filter(o => o.sc >= 6);
      if (!nb.length) return { status: 'missing', asked: l.name, note: 'مفيش صنف قريب من الاسم ده في الكتالوج' };
      return { status: 'choose', asked: l.name, why: 'مفيش مطابقة قوية — دي أقرب أصناف', options: nb.map(o => ({ name: o.c.name, balance: (statsOf(o.c.row) || {}).net, id: o.c.id })) };
    }
    const top = pool[0].sc;
    const best = pool.filter(x => x.sc === top);
    if (best.length === 1) {
      const nm = permitName(best[0].c.row || {});
      return { status: 'ok', name: nm.name || String(best[0].c.name || ''), ar: nm.ar, pn: (best[0].c.row || {}).part_no || '' };
    }
    return {
      status: 'choose', asked: l.name, why: 'أكتر من صنف مطابق',
      options: best.slice(0, 5).map(o => ({
        name: o.c.name, size: String((o.c.row || {}).size || ''), part_no: String((o.c.row || {}).part_no || ''),
        balance: (statsOf(o.c.row) || {}).net, id: o.c.id
      }))
    };
  }

  /* ================= رقم الإذن (نفس قاعدة التطبيق: فريد على كل الأنواع) ================= */
  // مفتاح الرقم: 588 = "588" = 0588 = 588.0 = "5 88" = "5-88" (كل الأرقام بتتحول لرقم واحد)
  function docNoKey(v) {
    let t = String(v == null ? '' : v).trim();
    if (!t) return '';
    t = t.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const m = t.match(/^(\d+)[.,]0+$/);
    if (m) t = m[1];
    const dg = t.replace(/[^\d]/g, '');
    if (!dg) return '';
    return String(parseInt(dg, 10));
  }
  function allDocsForSearch() {
    const s = St(), out = [];
    const seen = new Set();
    for (const d of (s.docs || [])) { if (!d || seen.has(d.id)) continue; seen.add(d.id); out.push(d); }
    for (const d of (s.trashDocs || [])) { if (!d || seen.has(d.id)) continue; seen.add(d.id); out.push(Object.assign({}, d, { deleted_at: d.deleted_at || 1 })); }
    return out;
  }
  // كل الأذون اللي بنفس الرقم — على كل الأنواع وكل السنوات، والحي والمحذوف لوحده
  function docFind(no) {
    const k = docNoKey(no);
    const all = allDocsForSearch();
    if (!k) return { key: '', live: [], dead: [] };
    const hits = all.filter(d => docNoKey(d.doc_no) === k);
    return { key: k, live: hits.filter(d => !d.deleted_at), dead: hits.filter(d => d.deleted_at) };
  }
  function docNoHit(no) { const r = docFind(no); return r.live.length ? r.live[0] : null; }
  function docNoFreeAfter(no) {
    const digits = String(no == null ? '' : no).replace(/[^\d]/g, '');
    if (!digits) return '';
    let x = parseInt(digits, 10) || 0;
    for (let i = 0; i < 5000; i++) { x++; const s2 = String(x); if (!docNoHit(s2)) return s2; }
    return '';
  }
  // الرقم من كلامه: «رقم الإذن 588» · «إذن رقم 588» · «إذن دخول 588» · «إذن دخول 588 سنة 2025»
  function docNoFromText(t) {
    const s = U.norm(String(t || '')).trim();
    if (!s) return '';
    let m = s.match(/(?:رقم\s*(?:ال)?(?:اذن|طلب|امر)?|(?:اذن|طلب|امر)\s*رقم)\s*[:#]?\s*(\d{1,6})/);
    if (m) return m[1];
    m = s.match(/(?:اذن|طلب|امر)\s*(?:دخول|صرف|مرتجع|عهده|تسليم(?:\s*موقع)?|فك|صيانه|شراء|خارجي)?\s*(?:رقم\s*)?(\d{3,6})(?=\s*(?:سنه|سنة|في|بتاريخ|$|\؟|\.|,|و))/);
    return m ? m[1] : '';
  }
  function yearFromText(t) {
    const s = U.norm(String(t || ''));
    const m = s.match(/(?:سنه|سنة)\s*(\d{4})/) || s.match(/(\d{4})\s*(?:سنه|سنة)/);
    return m ? m[1] : '';
  }

  /* ================= أوامر الإذن بالرقم: مسار حتمي قبل الحلقة ================= */
  // استثناء مقصود من «متقيدهوش»: جملة فيها «إذن» + رقم = أمر واضح، مينفعش الموديل يفسّر
  // الرقم كاسم صنف. بننفذها بالكود على طول، من غير أي نداء.
  let PENDNO = { no: '', at: 0 };

  function docCmd(q) {
    const raw = String(q || '');
    const t = U.norm(raw);
    if (!t || !/اذن/.test(t)) return null;
    const no = docNoFromText(raw);
    if (!no) return null;
    // أوامر البحث الصريحة (دور/ابحث/فين) مالهاش مسار حتمي: بتروح للحلقة عشان السلة والتكرار
    if (/(دور|ابحث|بحث|فين|لاقي|هات|وريني|شوف)/.test(t)) return null;
    const create = /(اعمل|اعملي|اعمله|اعملها|جهز|جهزي|جديد|طلع|سجل)/.test(t);
    const type = docTypeFromQ(raw);
    const year = yearFromText(raw) || '';
    if (create) return { kind: 'create', no: no, type: type || '', year: year };
    return { kind: 'open', no: no };   // «إذن دخول 500» / «افتح إذن رقم 500» = فتح
  }

  // بنود الأمر الحتمي (لو قال أصناف مع الرقم)
  function docCmdLines(q) {
    // «سنة 2025» / «590 سنة 2025»: السنة مش بند
    let clean = String(q || '')
      .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))   // أرقام عربية → إنجليزي
      .replace(/(?:ل)?(?:سنه|سنة|عام)\s*\d{4}/g, ' ')
      .replace(/(?:^|\s)20\d{2}(?=\s|$)/g, ' ');
    // كلمات النوع/الطلب مش بنود: «صرف فيه ٢ تشيك فالف» → «٢ تشيك فالف»
    const no0 = docNoFromText(String(q || ''));
    if (no0) clean = clean.replace(new RegExp('(^|\\s)' + no0 + '(?=\\s|$)'), ' ');
    // v571: «والباند الثاني يكون فيه ...» — الواو الملزوقة بكلمة وصف بتتفصل بند
    clean = clean.replace(/و(?=(?:ال)?(?:باند|بند|صنف|اول|تاني|ثاني|تالت|ثالث|رابع|اخير))/g, ' و ');
    clean = ' ' + clean + ' ';
    // كلمات الوصف/الترتيب مش جزء من اسم الصنف: «الصنف الأولاني يكون فيه فلتر هواء فريكنز» → «فلتر هواء فريكنز»
    ['الصنف', 'صنف', 'الباند', 'باند', 'البند', 'بند', 'الأولاني', 'الاولاني', 'أولاني', 'اولاني', 'الأول', 'الاول', 'أول', 'اول',
      'التاني', 'تاني', 'الثاني', 'ثاني', 'التالت', 'تالت', 'الثالث', 'ثالث', 'الرابع', 'رابع', 'الأخير', 'الاخير', 'اخير',
      'يكون', 'تكون', 'عليه', 'عليها', 'اللي', 'اللى', 'ده', 'دي', 'برضه', 'كمان', 'هو', 'هي'
    ].forEach(w => { clean = clean.split(new RegExp('\\s' + w + '(?=\\s)', 'g')).join(' '); });
    ['تسليم موقع', 'امر شغل', 'مخزن خارجي'].forEach(w => { clean = clean.split(new RegExp('\\s' + w + '\\s', 'g')).join(' '); });
    ['اذن', 'الاذن', 'رقم', 'الرقم', 'صرف', 'دخول', 'استلام', 'ادخال', 'مرتجع', 'ارجاع', 'عهد', 'عهده', 'تسليم', 'فك', 'شراء', 'خارجي',
      'فيه', 'في', 'من', 'على', 'علي', 'بس', 'كمان', 'اعمل', 'اعملي', 'اعمله', 'اعملها', 'جهز', 'جهزي', 'عايز', 'عاوز', 'محتاج', 'لي', 'جديد', 'ال'
    ].forEach(w => { clean = clean.split(new RegExp('\\s' + w + '\\s', 'g')).join(' '); });
    clean = clean.replace(/\s+/g, ' ').trim();
    const parts = docItemParts(clean)
      .map(p => String(p).replace(/(?:^|\s)(?:فيه|في|من|على|علي|بس|كمان)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim())
      .map(p => String(p).replace(/(?:^|\s)ال(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(p => p && !/^\d+$/.test(p))
      // كلمة نوع الإذن لوحدها مش بند («دخول» / «صرف» / «مرتجع»)
      .filter(p => !(docTypeFromQ(p) && !/\d/.test(p) && p.split(/\s+/).length <= 2));
    return parts.map(p => {
      const m = p.match(/^(\d{1,4})\s+(.+)$/);
      // الكمية من البند نفسه بس — «رقم الإذن 501» مكانش لازم يبقى كمية 501
      let qy = m ? parseInt(m[1], 10) : (qtyInQ(p, []) || 1);
      // v571: رقم المقاس مش كمية — «جاسكيت 6 بوصة» = ١ مش ٦
      if (!m) {
        const sz = (p.match(/(\d+(?:\.\d+)?)\s*(?:بوصه|بوصة|انش|إنش|inch)/) || [])[1] || '';
        if (sz && String(qy) === String(parseInt(sz, 10))) qy = 1;
      }
      return { name: m ? m[2] : p, qty: qy };
    });
  }

  function docCmdReply(res) {
    if (!res) return '';
    // نتيجة openDoc (فتح إذن بالرقم): مفيش / في السلة / متكرر / موجود
    if (res.docs) {
      const d = (res.docs || [])[0] || {};
      if (!res.found) return 'مفيش إذن رقم ' + res.asked + '. أعملك واحد جديد بالرقم ده؟';
      if (res.in_trash) return 'إذن ' + (d.no || res.asked) + ' موجود بس في السلة، فتحتهولك.';
      if ((res.docs || []).length > 1) return 'الرقم ' + res.asked + ' متكرر: ' + res.docs.map(x => x.type + ' يوم ' + x.date).join(' و') + ' — فتحت الأول.';
      return 'إذن ' + (d.no || res.asked) + (d.type ? ' ' + d.type : '') + (d.date ? ' يوم ' + d.date : '') + ' — فتحتهولك.';
    }
    if (res.opened_existing) {
      const d = res.doc || {};
      return 'الرقم ' + res.doc_no + ' موجود بالفعل' + (d.in_trash ? ' في السلة' : '') + '، فتحتهولك.';
    }
    if (res.ok) {
      const n = (res.draft || []).length;
      return 'فتحتلك ' + (res.type_ar || 'إذن') + (res.doc_no ? ' رقم ' + res.doc_no : '') + (n ? ' فيه ' + n + ' بند' : '') + '. راجعها واحفظ.';
    }
    if (res.need === 'type') return 'إذن إيه؟ دخول ولا صرف ولا مرتجع؟' + (res.doc_no ? ' (رقم ' + res.doc_no + ')' : '');
    // بند غامض: سؤال واحد من الاختيارات اللي رجعت من الكود، والرقم بيفضل مثبت
    if (res.need === 'clarify') {
      const o = (res.open || [])[0] || {};
      const opts = (o.options || []).slice(0, 4).map(x => x.name).filter(Boolean);
      const head = res.doc_no ? 'الرقم ' + res.doc_no + ' اتحدد. ' : '';
      if (o.status === 'missing') return head + '«' + (o.asked || 'البند') + '» مش في الكتالوج.';
      if (o.status === 'qty') return head + '«' + (o.asked || 'البند') + '» بكام؟';
      return head + (o.asked ? '«' + o.asked + '»' : 'البند') + (opts.length ? ' فيه ' + opts.length + ': ' + opts.join(' / ') : '') + ' — تقصد أنهي واحد؟';
    }
    if (res.asked !== undefined && res.ok === false && res.found === 0) return 'مفيش إذن رقم ' + res.asked + '. أعملك واحد جديد بالرقم ده؟';
    return '';
  }

  // v561: متابعة «إذن + رقم» بعد السؤال — «أيوه» أو نوع الإذن لوحده بيكمّلوا نفس الرقم
  const YESRE = /^(ايوه|ايوة|اه|تمام|ماشي|طبعا|يلا|اكيد|موافق|نعم|اعمل|اعملي|انشئ|اعمله)$/;
  // v561: رد على سؤال التوضيح («تشيك فالف 2 بوصة») بيكمّل نفس المسودة بالرقم اللي اتحدد
  // v571: «اعمل الإذن» / «أيوه» بعد سؤال توضيح = كمّل نفس المسودة بنفس الرقم
  function pendConfirm(q) {
    if (!PENDNO.no || (Date.now() - PENDNO.at) > PERMIT_TTL) return null;
    if (docTypeFromQ(q)) return null;
    const t = U.norm(String(q || '')).replace(/[.،!؟?]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/^(?:اعمل|اعملي|اعمله|جهز|جهزي|كمل|كمّل|نفذ|خلص|يلا|تمام|ماشي|ايوه|ايوة|اه|طبعا|اكيد)\s*(?:ال|بس)?\s*(?:اذن|طلب|امر)?\s*(?:بس|بقى|كده|هو)?$/.test(t)) return null;
    return { no: PENDNO.no };
  }
  function pendItem(q) {
    if (!PERMIT || (Date.now() - PERMIT.at) > PERMIT_TTL) return null;
    if (!PERMIT.open || !PERMIT.open.length) return null;
    const raw = String(q || '').trim();
    if (!raw || raw.length > 60) return null;
    const t = U.norm(raw);
    if (/[?؟]/.test(raw) || /(ايه|كام|فين|ليه|ازاي|امتى|مين)/.test(t)) return null;
    if (/اذن/.test(t)) return null;
    const op0 = PERMIT.open[0] || {}, opts = op0.options || [];
    // v571: «الأول / التاني / التالت» على سؤال الاختيارات = اختيار من الاختيارات اللي عرضها الكود
    const ORD = [['اول', 'اولاني'], ['تاني', 'ثاني'], ['تالت', 'ثالث'], ['رابع'], ['خامس'], ['سادس']];
    for (let i = 0; i < ORD.length && i < opts.length; i++) {
      if (ORD[i].some(w => t === w || t === 'ال' + w)) return { text: String(opts[i].name || ''), qty: op0.qty || 0 };
    }
    return { text: raw, qty: op0.qty || 0 };
  }
  function pendGo(q) {
    if (!PENDNO.no || (Date.now() - PENDNO.at) > 3 * 60 * 1000) return null;
    const t = U.norm(String(q || '')).replace(/[.،!؟]/g, ' ').replace(/\s+/g, ' ').trim();
    const ty = docTypeFromQ(q);
    if (ty) return { no: PENDNO.no, type: ty };
    if (YESRE.test(t)) return { no: PENDNO.no, type: '' };
    return null;
  }

  /* ================= أدوات: الخارجي · الأذون · العمليات · الجرد ================= */
  const DOCKEYS = () => Object.keys(U.DOC_TYPES || {});
  const shortDate = d => String(d || '').slice(0, 10);
  function todayStr2() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function extHay(r) { return U.norm([r && r.name_ar, r && r.name_en, r && r.serial, r && r.model, r && r.job_no, r && r.category, r && r.descr].filter(Boolean).join(' ')); }

  // صنف في المخزن الخارجي (باسمه/سيرياله/موديله) + حركاته
  function toolExtItem(a, q) {
    const E = extRaw(), its = E.items || [], mvs = E.moves || [];
    const qq = String(a.q || a.name || a.serial || q || '').trim();
    const siteIn = String(a.site || '').trim();
    const site = siteIn ? (((matchSites(siteIn)[0] || {}).site) || siteIn) : (((matchSites(qq)[0] || {}).site) || '');
    const code = site ? (((U.EXWH_LOCS || []).find(l => l.ar === site) || {}).code || '') : '';
    const pool = its.filter(r => { const s0 = String(r.site || '').trim(); return !site || s0 === site || (code && s0 === code); });
    const nq = U.norm(qq);
    const toks = nq.split(/\s+/).filter(t => t.length > 1);
    let hits = [];
    if (nq) {
      hits = pool.map(r => { const h = extHay(r); let sc = 0; toks.forEach(t => { if (h.indexOf(t) >= 0) sc++; }); if (h.indexOf(nq) >= 0) sc += 3; return { r: r, sc: sc }; })
        .filter(x => x.sc >= Math.max(1, toks.length)).sort((x, y) => y.sc - x.sc).slice(0, 8);
    }
    let list = (nq ? hits.map(x => x.r) : pool).slice(0, 10);
    let fuzzy = false;
    // مفيش مطابقة خالص (غلطة إملائية زي «جاسكت» بدل «جاسكيت»): بنرجّع أقرب المعدات
    if (nq && !list.length) {
      const tri = t => { const o = new Set(); const v = ' ' + t + ' '; for (let i = 0; i + 3 <= v.length; i++) o.add(v.slice(i, i + 3)); return o; };
      const a1 = tri(nq);
      const cand = pool.map(r => { const b = tri(extHay(r)); let n = 0; a1.forEach(x => { if (b.has(x)) n++; }); return { r: r, sim: a1.size ? n / a1.size : 0 }; })
        .filter(x => x.sim >= 0.3).sort((x, y) => y.sim - x.sim).slice(0, 5).map(x => x.r);
      if (cand.length) { list = cand; fuzzy = true; }
    }
    const byId = new Map(its.map(r => [String(r.id), r]));
    const out = {
      found: list.length, site: site, total_in_site: pool.length, total_in_ext: its.length,
      fuzzy: fuzzy, note: fuzzy ? 'مفيش مطابقة بالاسم ده — دي أقرب معدات' : '',
      items: list.map(r => ({ name: String(r.name_ar || r.name_en || ''), serial: String(r.serial || ''), model: String(r.model || ''), site: String(r.site || ''), qty: extQty(r), job_no: String(r.job_no || ''), category: String(r.category || '') }))
    };
    if (nq && list.length) {
      const ids = new Set(list.map(r => String(r.id)));
      out.moves = mvs.filter(m => ids.has(String(m.item_id)))
        .sort((x, y) => String((y.moved_on || y.date || '')).localeCompare(String((x.moved_on || x.date || ''))))
        .slice(0, 8)
        .map(m => ({ date: shortDate(m.moved_on || m.date), dir: String(m.type) === 'delivery' ? 'خروج' : 'دخول', qty: nz(U.num(m.qty) || 0), name: String(m.name || (byId.get(String(m.item_id)) || {}).name_ar || '') }));
    }
    return out;
  }

  // الأذون: عدد كل نوع + آخر إذن لكل نوع + أذون اليوم/الشهر/موقع
  function toolDocs(a, q) {
    const s = St(), docs = (s.docs || []).filter(d => d && !d.deleted);
    const txt = U.norm(String(a.type || '') + ' ' + String(q || ''));
    const period = (a.period === 'today' || /النهارده|النهاردة|اليوم|today/.test(txt)) ? 'today'
      : (a.period === 'all' ? 'all' : (/الشهر|month/.test(txt) ? 'month' : 'all'));
    const t0 = todayStr2(), ym = t0.slice(0, 7);
    const inP = d => period === 'today' ? shortDate(d.doc_date) === t0 : period === 'month' ? shortDate(d.doc_date).slice(0, 7) === ym : true;
    const ms = matchSites(q || '');
    const site = ms.length ? ms[0].site : (String(a.site || '').trim() ? (((matchSites(String(a.site))[0] || {}).site) || String(a.site).trim()) : '');
    const cq = U.norm(String(a.customer || a.who || '').trim());
    const rows = docs.filter(d => inP(d) && (!site || String(d.site || '').trim() === site)
      && (!cq || U.norm([d.customer, d.site, d.receiver, d.eq_description, d.maintenance_name].filter(Boolean).join(' ')).indexOf(cq) >= 0));
    const by = new Map();
    for (const d of rows) {
      const k = String(d.doc_type || '').split('.')[0];
      const o = by.get(k) || { type_ar: AR(k), key: k, count: 0, last_no: '', last_date: '' };
      o.count++;
      const dt = shortDate(d.doc_date);
      if (dt >= String(o.last_date || '')) { o.last_no = String(d.doc_no || ''); o.last_date = dt; }
      by.set(k, o);
    }
    const linesOf = id => (s.lines || []).filter(l => l.document_id === id && !l.struck);
    const sorted = rows.slice().sort((x, y) => shortDate(y.doc_date).localeCompare(shortDate(x.doc_date)) || (parseInt(y.doc_no) || 0) - (parseInt(x.doc_no) || 0));
    return {
      period: period, period_ar: period === 'today' ? 'النهاردة' : period === 'month' ? 'الشهر ده' : 'كل الأذون',
      site: site, total: rows.length, types_count: DOCKEYS().length,
      by_type: DOCKEYS().map(k => by.get(k) || { type_ar: AR(k), key: k, count: 0, last_no: '', last_date: '' }),
      last_docs: sorted.slice(0, 8).map(d => ({ no: String(d.doc_no || ''), type: AR(d.doc_type), date: shortDate(d.doc_date), site: String(d.site || ''), customer: String(d.customer || ''), lines: linesOf(d.id).length }))
    };
  }

  // العمليات: أذون اليوم/الشهر، الداخل والخارج بالكميات، وآخر العمليات
  function toolOps(a, q) {
    const s = St(), docs = (s.docs || []).filter(d => d && !d.deleted), lines = s.lines || [];
    const txt = U.norm(String(q || ''));
    const period = (a.period === 'today' || /النهارده|النهاردة|اليوم|today/.test(txt)) ? 'today' : 'month';
    const t0 = todayStr2(), ym = t0.slice(0, 7);
    const inP = d => period === 'today' ? shortDate(d.doc_date) === t0 : shortDate(d.doc_date).slice(0, 7) === ym;
    const rows = docs.filter(inP);
    let qin = 0, qout = 0, nin = 0, nout = 0;
    const byType = new Map();
    for (const d of rows) {
      const k = dirOf(String(d.doc_type || '').split('.')[0]);
      const qs = lines.filter(l => l.document_id === d.id && !l.struck).reduce((a2, l) => a2 + (U.num(l.qty) || 0), 0);
      if (k === 'in') { qin += qs; nin++; } else if (k === 'out') { qout += qs; nout++; }
      const key = String(d.doc_type || '').split('.')[0];
      const o = byType.get(key) || { type_ar: AR(key), count: 0 };
      o.count++; byType.set(key, o);
    }
    const sorted = rows.slice().sort((x, y) => shortDate(y.doc_date).localeCompare(shortDate(x.doc_date)) || (parseInt(y.doc_no) || 0) - (parseInt(x.doc_no) || 0));
    return {
      period: period, period_ar: period === 'today' ? 'النهاردة' : 'الشهر ده',
      docs: rows.length, in_docs: nin, out_docs: nout, qty_in: nz(qin), qty_out: nz(qout),
      by_type: [...byType.values()],
      last: sorted.slice(0, 8).map(d => {
        const ls = lines.filter(l => l.document_id === d.id && !l.struck);
        return { no: String(d.doc_no || ''), type: AR(d.doc_type), date: shortDate(d.doc_date), who: String(d.site || d.customer || d.receiver || ''), lines: ls.length, qty: nz(ls.reduce((a2, l) => a2 + (U.num(l.qty) || 0), 0)), first: String((ls[0] || {}).description || '') };
      })
    };
  }

  // الجرد السنوي: نفس حسابات شاشة الجرد (settings.jard[year].counts مقابل رصيد الحركات)
  function toolJard() {
    const s = St(), year = String(new Date().getFullYear());
    const set = (s.settings || {}).jard || {};
    const counts = ((set[year] || {}).counts) || {};
    const src = (s.equip && s.equip.length) ? (s.equip || []).filter(i => i && !i.deleted_at) : (s.items || []).filter(i => i && !i.deleted_at);
    const rows = [];
    for (const i of src) {
      let sys = null;
      try {
        const X = window.Extras;
        if (X && X.keyOf && X.balance) sys = nz(X.balance(X.keyOf(i, X.relatedItems ? X.relatedItems(i) : [])).net);
      } catch (x) { sys = null; }
      if (sys === null) { const st = statsOf(i); sys = st ? st.net : 0; }
      const c = counts[i.id], act = (c === undefined || c === null || c === '') ? null : (U.num(c) || 0);
      rows.push({ name: eqName(i), sys: sys, act: act, diff: act === null ? null : nz(act - sys) });
    }
    const counted = rows.filter(r => r.act !== null);
    const diffs = counted.filter(r => r.diff !== 0).sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
    const neg = rows.filter(r => r.sys < 0).sort((x, y) => x.sys - y.sys);
    return {
      year: year, years_with_data: Object.keys(set).filter(y => ((set[y] || {}).counts && Object.keys((set[y] || {}).counts).length) || y === year),
      total_items: rows.length, counted: counted.length, not_counted: rows.length - counted.length,
      diff_count: diffs.length, diffs: diffs.slice(0, 20),
      negatives_count: neg.length, negatives: neg.slice(0, 15).map(r => ({ name: r.name, balance: r.sys }))
    };
  }

  /* ================= v596: تغطية كاملة للتطبيق ================= */
  // معدات وأجزاؤها · رفوف · بنود الأذون · أذون الصنف والموقع · الخارجي وحركاته · سجل الحركات · الإعدادات.
  // نفس قاعدة باقي الأدوات: كل رقم بيتقرا من صفوف الداتابيز اللي الشاشات بتقرا منها (St()/Extras)،
  // مفيش رقم مكتوب بالإيد ومفيش حساب تقديري — الأداة بترجّع JSON والموديل بيصيغ بس.
  let IDX = { t: 0, v: null };
  function idIndex() {
    if (IDX.v && Date.now() - IDX.t < 60000) return IDX.v;
    const m = new Map();
    for (const x of (St().ids || [])) {
      if (!x || !x.item_id) continue;
      const k = String(x.item_id), a0 = m.get(k) || [];
      a0.push(x); m.set(k, a0);
    }
    IDX = { t: Date.now(), v: m };
    return m;
  }
  const idsOfItem = id => (idIndex().get(String(id)) || []);
  const codesOf = id => idsOfItem(id).filter(x => x.kind !== 'SECTION' && x.kind !== 'SHELF')
    .map(x => ({ kind: String(x.kind || ''), value: String(x.value || '') }));
  const shfMap = () => (((St().settings || {}).shelves) || {});
  function shfOfId(id) {
    const m = shfMap();
    for (const c of Object.keys(m)) { if ((((m[c] || {}).ids) || []).indexOf(id) >= 0) return c; }
    return '';
  }
  function shelfOf(row, kind, id) {
    const own = String((row && row.shelf) || '').trim();
    if (own) return own;
    const sh = idsOfItem(id).find(x => x.kind === 'SHELF');
    return String((sh && sh.value) || '').trim() || shfOfId(id);
  }
  function secOf(row, kind) {
    try {
      const Q = window.Equip;
      if (Q && kind === 'eq' && Q.secOfEq) return String(Q.secOfEq(row) || '');
      if (Q && kind === 'it' && Q.secOfItem) return String(Q.secOfItem(row) || '');
    } catch (x) { }
    return String((row && (row.category || row.item_type)) || '');
  }
  const softHas = (h, n) => {
    const a1 = U.norm(String(h || '')), b1 = U.norm(String(n || ''));
    if (!b1) return true;
    if (a1.indexOf(b1) >= 0) return true;
    const st = t => t.replace(/^ال/, '');
    return st(a1).indexOf(st(b1)) >= 0;
  };
  const balMap = () => { const m = new Map(); try { for (const x of allBalances()) m.set(String(x.c.id), x.st); } catch (x) { } return m; };
  const nmOf = r => String((r && (r.name_ar || r.name_en || r.name)) || '').trim();
  const enOf = r => String((r && (r.name_en || r.descr)) || '').trim();
  // كلمات زايدة في السؤال مالهاش لازمة في البحث («هاتلي كل حاجة عن ...»)
  const GENW = new Set(['وريني', 'هاتلي', 'هات', 'اعرض', 'اعرضلي', 'قولي', 'عايز', 'محتاج', 'فين', 'ايه', 'إيه', 'اللي', 'كل', 'حاجة', 'حاجه', 'عن', 'في', 'على', 'من', 'كام', 'بتاع', 'بتاعة', 'بيانات', 'عندي', 'عندنا',
    'سجل', 'حركات', 'حركة', 'حركه', 'تقرير', 'الحركات', 'اذون', 'أذون', 'بنود', 'البنود', 'تفاصيل', 'بالتفصيل', 'كامله', 'كاملة']);
  const stripGen = t => U.norm(String(t || '')).split(/\s+/).filter(w => w && !GENW.has(w)).join(' ').trim();
  // اسم الموقع زي ما الموديل كتبه → اسم الموقع المسجل في التطبيق («نسر» = «نسر 1»)
  function siteResolve(raw) {
    const t = U.norm(String(raw || ''));
    const ms = matchSites(raw);
    if (ms.length) return ms[0].site;
    if (!t) return '';
    const list = extSites().list;
    const hit = list.find(x => U.norm(x.site).indexOf(t) >= 0) || list.find(x => t.indexOf(U.norm(x.site)) >= 0);
    return hit ? hit.site : String(raw || '').trim();
  }
  function shelfCodeFrom(t) {
    const m = String(t || '').match(/([A-Za-z][A-Za-z0-9]*\s*[-–_\/]?\s*[0-9\u0660-\u0669]+)/);
    return m ? m[1].replace(/\s+/g, '') : '';
  }
  function eqHay(c) {
    const r = c.row || {};
    return U.norm([r.name_ar, r.name_en, r.name, r.descr, r.size, r.model, r.part_no, r.category, r.item_type, r.description, r.function_text, r.parts,
      secOf(r, c.kind), shelfOf(r, c.kind, c.id), codesOf(c.id).map(x => x.value).join(' ')].filter(Boolean).join(' '));
  }
  function eqPick(c, full, BM) {
    const r = c.row || {}, st = (BM && BM.get(String(c.id))) || statsOf(r), cd = codesOf(c.id);
    const o = {
      id: c.id, kind: c.kind, name: c.name, name_ar: nmOf(r), name_en: enOf(r),
      type: String(r.item_type || ''), size: String(r.size || ''), model: String(r.model || ''), part_no: String(r.part_no || ''),
      section: secOf(r, c.kind), shelf: shelfOf(r, c.kind, c.id),
      balance: st ? st.net : null, in: st ? st.inn : null, out: st ? st.out : null, moves: st ? st.moved : null,
      serials: cd.filter(x => x.kind === 'SN').map(x => x.value).slice(0, 10),
      codes: cd.slice(0, 12),
      card: (c.kind === 'eq' ? '#/equip/' : '#/item/') + r.id
    };
    if (!full) return o;
    o.descr = String(r.descr || r.description || '');
    o.function_text = String(r.function_text || '');
    o.explanation = String(r.explanation || '');
    o.parts_text = String(r.parts || '');
    o.parts_list = o.parts_text.split(/[,،;\/]+/).map(x => x.trim()).filter(Boolean);
    o.parts = (c.kind === 'eq' ? relItems(r) : []).map(i => {
      const s2 = statsOf(i);
      return { id: i.id, name: eqName(i), model: String(i.model || ''), size: String(i.size || ''), balance: s2 ? s2.net : null, shelf: shelfOf(i, 'it', i.id) };
    });
    o.shelf_codes = (function () {
      const m = shfMap(), out = [];
      for (const c2 of Object.keys(m)) { if ((((m[c2] || {}).ids) || []).indexOf(c.id) >= 0) out.push(c2); }
      return out;
    })();
    o.last_moves = st ? (st.rows || []).slice(0, 8).map(rr => ({
      date: shortDate(rr.d.doc_date), doc: AR(rr.d.doc_type) + ' ' + String(rr.d.doc_no || ''),
      dir: rr.k === 'out' ? 'صرف' : 'دخول', qty: nz(rr.q), sn: rr.sn || '',
      who: String(rr.d.receiver || rr.d.customer || rr.d.site || '')
    })) : [];
    try {
      const names = [nmOf(r), enOf(r), r.descr, r.name, r.name_ar, r.name_en].map(v => U.norm(String(v || ''))).filter(v => v.length >= 3);
      o.custody_open = names.length ? custodyAll().filter(x => {
        const d0 = U.norm(String((x.l && x.l.description) || ''));
        return d0 && names.some(nm => d0.indexOf(nm) >= 0 || nm.indexOf(d0) >= 0);
      }).slice(0, 6).map(x => ({
        doc: String((x.d || {}).doc_no || ''), date: shortDate((x.d || {}).doc_date), days: x.days, late: !!x.late,
        who: String((x.d || {}).receiver || (x.d || {}).customer || '')
      })) : [];
    } catch (x) { o.custody_open = []; }
    try {
      const X = window.Extras;
      if (X && X.keyOf && X.balance) {
        const b = X.balance(X.keyOf(r, relItems(r)));
        o.docs_count = new Set((b.rows || []).filter(x => x.d && x.d.id).map(x => x.d.id)).size;
        o.all_serials = (b.sns || []).slice(0, 20);
      }
    } catch (x) { }
    return o;
  }

  // البحث في مكتبة المعدات: عربي · إنجليزي · سريال · موديل · PN · رف · قسم
  function toolEquipFind(a, q0) {
    const aq = String(a.q || a.query || a.name || a.item || a.serial || a.model || a.part_no || '').trim();
    const q = aq || stripGen(q0);
    const sec = String(a.section || a.category || a.dept || '').trim();
    const shf = String(a.shelf || a.loc || a.place || '').trim();
    const lim = Math.min(30, Math.max(1, parseInt(a.limit || a.n) || 10));
    const pool = catalog();
    let hits = [];
    const toks = q ? U.norm(q).split(/\s+/).filter(t => t && t.length > 1) : [];
    if (toks.length) {
      const byId = new Map();
      for (const c of pool) {
        const h = eqHay(c);
        let sc = 0;
        for (const t of toks) {
          // «الصمامات» لازم تلقط «صمامات» — ال في أول الكلمة مش بتفرق
          const bare = t.replace(/^ال/, '');
          const hit = h.indexOf(t) >= 0 || (bare !== t && bare.length >= 3 && h.indexOf(bare) >= 0);
          if (hit) sc += (t.length >= 4 ? 3 : 2);
        }
        if (sc) { const o = { c: c, sc: sc }; hits.push(o); byId.set(c.id, o); }
      }
      // الدمج مع مطابقة التطبيق (بتلقط غلطة الإملاء والاسم المركب) — بس مش أي كلمة قصيرة
      // زي المقاس «4» كانت بتدخل أصناف مالهاش علاقة بالسؤال
      const floor = toks.some(t => t.length >= 4) ? 2 : 4;
      for (const m of matchCatalog(q, 12, floor)) {
        const ex = byId.get(m.c.id);
        if (ex) ex.sc += m.sc;
        else { const o = { c: m.c, sc: m.sc }; hits.push(o); byId.set(m.c.id, o); }
      }
    } else {
      hits = pool.map(c => ({ c: c, sc: 1 }));
    }
    if (sec) hits = hits.filter(x => softHas(secOf(x.c.row, x.c.kind), sec));
    if (shf) hits = hits.filter(x => softHas(shelfOf(x.c.row, x.c.kind, x.c.id), shf));
    hits.sort((x, y) => y.sc - x.sc);
    const BM = balMap();
    const out = { found: hits.length, asked: q, section: sec, shelf: shf, items: hits.slice(0, lim).map(x => eqPick(x.c, false, BM)) };
    if (!hits.length) {
      out.candidates = nearby(q || sec || shf || '', 5).map(m => ({ name: m.c.name, shelf: shelfOf(m.c.row, m.c.kind, m.c.id) }));
      out.note = 'مفيش مطابقة — دي أقرب أصناف، أو اسأل كني يحدد.';
    }
    return out;
  }

  // معدة واحدة بالتفاصيل: أسماؤها · قسمها · رفها · أجزاؤها · سيريالاتها · رصيدها · آخر حركاتها · عهدتها
  function toolEquipGet(a, q0) {
    const want = String(a.id || '').trim();
    const q = String(a.q || a.name || a.item || a.serial || '').trim() || stripGen(q0);
    let c = null;
    if (want) c = catalog().find(x => String(x.id) === want) || null;
    if (!c && q) { const mt = matchCatalog(q, 3, 2); if (mt.length) c = mt[0].c; }
    if (!c && q) { const nb = nearby(q, 1); if (nb.length) c = nb[0].c; }
    if (!c) return { found: 0, asked: q, candidates: nearby(q || '', 5).map(m => m.c.name), note: 'مفيش معدة بالاسم ده' };
    return Object.assign({ found: 1 }, eqPick(c, true));
  }

  // الرفوف: كل رف وعدد اللي عليه وكميته + توزيع الأقسام + الأصناف اللي من غير رف
  function toolShelfList() {
    const m = shfMap(), codes = Object.keys(m), BM = balMap();
    const by = new Map();
    let noShelf = 0;
    for (const c of catalog()) {
      const sh = shelfOf(c.row, c.kind, c.id);
      if (!sh) { noShelf++; continue; }
      const st = BM.get(String(c.id));
      const x = by.get(sh) || { shelf: sh, name: String((m[sh] || {}).name || ''), count: 0, ids: [] };
      x.count++; x.ids.push({ id: c.id, name: c.name, net: st ? st.net : null, moved: st ? st.moved : 0 });
      by.set(sh, x);
    }
    for (const code of codes) {
      const x = by.get(code);
      if (!x) by.set(code, { shelf: code, name: String((m[code] || {}).name || ''), count: ((m[code] || {}).ids || []).length, ids: [] });
      else if (!x.count) x.count = ((m[code] || {}).ids || []).length;
    }
    const list = [...by.values()].map(x => ({
      shelf: x.shelf, name: x.name, count: x.count,
      qty: nz(x.ids.reduce((s2, y) => s2 + (y.net || 0), 0)),
      low: x.ids.filter(y => y.moved > 0 && (y.net || 0) <= 0).length,
      sample: x.ids.slice(0, 6).map(y => y.name)
    })).sort((x, y) => String(x.shelf).localeCompare(String(y.shelf)));
    const secs = new Map();
    for (const c of catalog()) { const s0 = secOf(c.row, c.kind) || 'غير محدد'; secs.set(s0, (secs.get(s0) || 0) + 1); }
    return {
      shelves_count: list.length, registry_shelves: codes.length,
      items_with_shelf: catalog().length - noShelf, items_without_shelf: noShelf,
      shelves: list.slice(0, 40),
      sections: [...secs.entries()].map(x => ({ section: x[0], count: x[1] })).sort((x, y) => y.count - x.count)
    };
  }

  // اللي على رف معين بالتفصيل
  function toolShelfGet(a, q0) {
    const raw0 = String(a.code || a.shelf || a.q || '').trim() || shelfCodeFrom(q0) || stripGen(q0);
    const raw = String(raw0 || '').replace(/^(?:ال)?رف\s*/, '').trim() || String(raw0 || '').trim();
    if (!raw) return { err: 'محتاج code: كود الرف', shelves: Object.keys(shfMap()) };
    const m = shfMap(), codes = Object.keys(m);
    const code = codes.find(c => U.norm(c) === U.norm(raw)) || codes.find(c => softHas(c, raw)) || '';
    const BM = balMap(), out = [];
    for (const c of catalog()) {
      const sh = shelfOf(c.row, c.kind, c.id);
      if (!sh) continue;
      if (code ? U.norm(sh) === U.norm(code) : softHas(sh, raw)) out.push({ c: c, sh: sh });
    }
    if (code && !out.length) {
      for (const id of (((m[code] || {}).ids) || [])) {
        const c = catalog().find(x => String(x.id) === String(id));
        if (c) out.push({ c: c, sh: code });
      }
    }
    if (!out.length) return { shelf: code || raw, found: 0, shelves: codes, note: 'مفيش أصناف على الرف ده' };
    const key = code || out[0].sh;
    return {
      shelf: key, name: String((m[key] || {}).name || ''), found: out.length,
      qty: nz(out.reduce((s2, x) => s2 + (((BM.get(String(x.c.id)) || {}).net) || 0), 0)),
      items: out.slice(0, 40).map(x => eqPick(x.c, false, BM))
    };
  }

  // بنود إذن بالتفصيل: اسم/كمية/سريال/إجمالي
  function toolDocLines(a, q0) {
    const s = St();
    const raw = String(a.no || a.doc_no || a.number || '').trim() || docNoFromText(String(q0 || '')) || ((String(q0 || '').match(/\d{1,6}/) || [])[0] || '');
    if (!raw) return { err: 'محتاج no: رقم الإذن' };
    const fnd = docFind(raw);
    const list = fnd.live.length ? fnd.live : fnd.dead;
    if (!list.length) return { found: 0, asked: raw, note: 'مفيش إذن رقم ' + raw + '. جملة واحدة وسؤال واحد بس: أعملك واحد جديد بالرقم ده؟' };
    const cat = catalog();
    return {
      found: list.length, asked: raw, in_trash: !fnd.live.length, duplicates: list.length > 1,
      docs: list.slice(0, 4).map(d => {
        const all = (s.lines || []).filter(l => l.document_id === d.id);
        const live = all.filter(l => !l.struck);
        return {
          no: String(d.doc_no || ''), type: AR(d.doc_type), date: fdate(d.doc_date),
          site: String(d.site || ''), customer: String(d.customer || ''), receiver: String(d.receiver || ''),
          vehicle: String(d.vehicle_no || ''), confirm: String(d.confirm_name || ''),
          lines_count: live.length, struck: all.length - live.length,
          qty_total: nz(live.reduce((a2, l) => a2 + (U.num(l.qty) || 0), 0)),
          lines: live.slice(0, 60).map(l => {
            const m0 = l.item_id ? cat.find(x => String(x.id) === String(l.item_id)) : null;
            return { no: l.line_no || '', desc: String(l.description || ''), qty: nz(U.num(l.qty) || 0), sn: String(l.sn || ''), pn: String(l.part_no || ''), item: m0 ? m0.name : '' };
          })
        };
      })
    };
  }

  // كل الأذون اللي فيها الصنف ده
  function toolItemDocs(a, q0) {
    const q = String(a.q || a.name || a.item || a.serial || '').trim() || stripGen(q0);
    if (!q) return { err: 'محتاج q: اسم الصنف أو السريال' };
    let c = null;
    const mt = matchCatalog(q, 3, 2);
    if (mt.length) c = mt[0].c;
    if (!c) { const nb = nearby(q, 1); if (nb.length) c = nb[0].c; }
    if (!c) return { found: 0, asked: q, candidates: nearby(q, 5).map(m => m.c.name), note: 'مفيش صنف بالاسم ده' };
    let rows = [];
    try {
      const X = window.Extras;
      if (X && X.keyOf && X.balance) rows = (X.balance(X.keyOf(c.row, relItems(c.row))).rows || []).filter(r => r.d);
    } catch (x) { rows = []; }
    if (!rows.length) { const st = statsOf(c.row); rows = ((st && st.rows) || []).filter(r => r.d); }
    rows = rows.slice().sort((x, y) => String((y.d || {}).doc_date || '').localeCompare(String((x.d || {}).doc_date || '')) || (parseInt((y.d || {}).doc_no) || 0) - (parseInt((x.d || {}).doc_no) || 0));
    const st0 = statsOf(c.row);
    return {
      found: 1, name: c.name, id: c.id, shelf: shelfOf(c.row, c.kind, c.id),
      balance: st0 ? st0.net : null, docs_count: rows.length,
      docs: rows.slice(0, 25).map(r => {
        const k = String((r.d || {}).doc_type || '').split('.')[0], dr = dirOf(k);
        return {
          no: String(r.d.doc_no || ''), type: AR(k), date: shortDate(r.d.doc_date),
          dir: dr === 'out' ? 'صرف' : dr === 'in' ? 'دخول' : 'بدون رصيد',
          qty: nz(r.qty), sn: String(r.sn || ((r.l || {}).sn) || ''),
          who: String(r.d.receiver || r.d.customer || r.d.site || '')
        };
      })
    };
  }

  // أذون موقع خارجي
  function toolSiteDocs(a, q0) {
    const s = St();
    const raw = String(a.site || a.q || '').trim() || stripGen(q0);
    if (!raw) return { err: 'محتاج site: اسم الموقع' };
    const site = siteResolve(raw);
    const code = (((U.EXWH_LOCS || []).find(l => l.ar === site) || {}).code) || '';
    const docs = (s.docs || []).filter(d => d && !d.deleted && d.site
      && (softHas(d.site, site) || (code && softHas(d.site, code)) || softHas(d.site, raw)));
    const linesOf = id => (s.lines || []).filter(l => l.document_id === id && !l.struck);
    const sorted = docs.slice().sort((x, y) => shortDate(y.doc_date).localeCompare(shortDate(x.doc_date)) || (parseInt(y.doc_no) || 0) - (parseInt(x.doc_no) || 0));
    const by = new Map();
    let qin = 0, qout = 0;
    for (const d of docs) {
      const k = String(d.doc_type || '').split('.')[0];
      const o = by.get(k) || { type_ar: AR(k), count: 0 };
      o.count++; by.set(k, o);
      const qs = linesOf(d.id).reduce((a2, l) => a2 + (U.num(l.qty) || 0), 0);
      const dr = dirOf(k);
      if (dr === 'in') qin += qs; else if (dr === 'out') qout += qs;
    }
    return {
      site: site, code: code, docs_count: docs.length, qty_in: nz(qin), qty_out: nz(qout),
      by_type: [...by.values()],
      docs: sorted.slice(0, 15).map(d => ({
        no: String(d.doc_no || ''), type: AR(d.doc_type), date: fdate(d.doc_date),
        customer: String(d.customer || ''), receiver: String(d.receiver || ''),
        lines: linesOf(d.id).length, qty: nz(linesOf(d.id).reduce((a2, l) => a2 + (U.num(l.qty) || 0), 0))
      }))
    };
  }

  // مخزن خارجي بالتفصيل: أصنافه وأرصدته وحركاته
  function toolExtSite(a, q0) {
    const raw = String(a.site || a.q || '').trim() || stripGen(q0);
    const E = extRaw(), its = (E.items || []), mvs = (E.moves || []);
    const site = siteResolve(raw);
    if (!site) return { err: 'محتاج site: اسم الموقع', sites: extSites().list.map(x => x.site) };
    const code = (((U.EXWH_LOCS || []).find(l => l.ar === site) || {}).code) || '';
    const byId = new Map(its.map(r => [String(r.id), r]));
    const inSite = r => {
      const s0 = String((r && r.site) || '').trim();
      return !!s0 && (s0 === site || (code && s0 === code) || softHas(s0, site));
    };
    const pool = its.filter(inSite);
    const moves = mvs.filter(m => {
      const s0 = siteNameOf(extSiteOf(m, byId));
      return s0 && (s0 === site || softHas(s0, site) || (raw && softHas(s0, raw)));
    });
    const sortedMv = moves.slice().sort((x, y) => String((y.moved_on || y.date || '')).localeCompare(String((x.moved_on || x.date || ''))));
    const nameOfMv = m => {
      const it = byId.get(String(m.item_id)) || {};
      return String(m.name || it.name_ar || it.name_en || '');
    };
    return {
      site: site, code: code,
      items_count: pool.length, qty_total: nz(pool.reduce((a2, r) => a2 + extQty(r), 0)),
      zero_count: pool.filter(r => extQty(r) <= 0).length,
      serials_count: pool.filter(r => String(r.serial || '').trim()).length,
      moves_count: moves.length, last_move: sortedMv.length ? shortDate(sortedMv[0].moved_on || sortedMv[0].date) : '',
      items: pool.slice(0, 50).map(r => ({
        name: String(r.name_ar || r.name_en || ''), serial: String(r.serial || ''), model: String(r.model || ''),
        qty: extQty(r), job_no: String(r.job_no || ''), category: String(r.category || '')
      })),
      moves: sortedMv.slice(0, 20).map(m => ({
        date: shortDate(m.moved_on || m.date), dir: String(m.type) === 'delivery' ? 'خروج' : 'دخول',
        qty: nz(U.num(m.qty) || 0), name: nameOfMv(m)
      }))
    };
  }

  // حركات المخازن الخارجية
  function toolExtMoves(a, q0) {
    const E = extRaw(), byId = new Map((E.items || []).map(r => [String(r.id), r]));
    const raw = String(a.site || a.q || '').trim() || stripGen(q0);
    const site = siteResolve(raw);
    const txt = U.norm([a.period, raw].filter(Boolean).join(' '));
    const period = (a.period === 'today' || /النهارده|النهاردة|اليوم/.test(txt)) ? 'today'
      : (a.period === 'all' || /الكل|كل\s*ال|السنة/.test(txt)) ? 'all' : 'month';
    const t0 = todayStr2(), ym = t0.slice(0, 7);
    const n = Math.min(40, Math.max(1, parseInt(a.n || a.limit) || 15));
    let rows = (E.moves || []).map(m => {
      const it = byId.get(String(m.item_id)) || {};
      return {
        date: shortDate(m.moved_on || m.date || m.created_at),
        dir: String(m.type) === 'delivery' ? 'خروج' : 'دخول',
        qty: nz(U.num(m.qty) || 0),
        name: String(m.name || it.name_ar || it.name_en || ''),
        site: siteNameOf(extSiteOf(m, byId))
      };
    });
    if (site) rows = rows.filter(r => r.site === site || softHas(r.site, site));
    rows = rows.filter(r => period === 'all' ? true : period === 'today' ? r.date === t0 : String(r.date).slice(0, 7) === ym);
    rows.sort((x, y) => String(y.date).localeCompare(String(x.date)));
    return {
      site: site, period: period, period_ar: period === 'today' ? 'النهاردة' : period === 'month' ? 'الشهر ده' : 'الكل',
      count: rows.length,
      qty_in: nz(rows.filter(r => r.dir === 'دخول').reduce((a2, r) => a2 + r.qty, 0)),
      qty_out: nz(rows.filter(r => r.dir === 'خروج').reduce((a2, r) => a2 + r.qty, 0)),
      moves: rows.slice(0, n)
    };
  }

  // سجل الحركات: كل بند حركة بتاريخه وإذنه واتجاهه (دخول/صرف/بدون رصيد)
  function toolMovements(a, q0) {
    const s = St(), docs = (s.docs || []).filter(d => d && !d.deleted);
    const byId = new Map(docs.map(d => [d.id, d]));
    const raw = String(a.q || a.item || a.name || '').trim() || stripGen(q0);
    const siteRaw = String(a.site || '').trim();
    const typeRaw = String(a.type || '').trim();
    const txt = U.norm([a.period, typeRaw, siteRaw].filter(Boolean).join(' '));
    const period = (a.period === 'today' || /النهارده|النهاردة|اليوم/.test(txt)) ? 'today'
      : (a.period === 'all' || /الكل|كل\s*ال|السنة/.test(txt)) ? 'all' : 'month';
    const t0 = todayStr2(), ym = t0.slice(0, 7);
    let typeKey = '';
    if (typeRaw) {
      const n0 = U.norm(typeRaw);
      typeKey = DOCKEYS().find(k => k === typeRaw || U.norm(k) === n0 || softHas(AR(k), n0)) || '';
    }
    const site = siteResolve(siteRaw);
    let itemId = '', itemName = '';
    if (raw) {
      const mt = matchCatalog(raw, 1, 2);
      if (mt.length && mt[0].sc >= 3) { itemId = String(mt[0].c.id); itemName = mt[0].c.name; }
    }
    const rows = [];
    for (const l of (s.lines || [])) {
      if (!l || l.struck) continue;
      const d = byId.get(l.document_id); if (!d) continue;
      const k = String(d.doc_type || '').split('.')[0];
      if (typeKey && k !== typeKey) continue;
      const date = shortDate(d.doc_date);
      if (period === 'today' && date !== t0) continue;
      if (period === 'month' && date.slice(0, 7) !== ym) continue;
      if (site && !(softHas(d.site, site) || (siteRaw && softHas(d.site, siteRaw)))) continue;
      if (itemId || itemName) {
        const hitItem = itemId && String(l.item_id || '') === itemId;
        const hitName = (itemName && softHas(l.description, itemName)) || (raw && softHas(l.description, raw));
        if (!hitItem && !hitName) continue;
      }
      const dr = dirOf(k);
      rows.push({
        date: date, no: String(d.doc_no || ''), type: AR(k), key: k,
        dir: dr === 'out' ? 'صرف' : dr === 'in' ? 'دخول' : 'بدون رصيد',
        desc: String(l.description || ''), sn: String(l.sn || ''), qty: nz(U.num(l.qty) || 0),
        who: String(d.receiver || d.customer || d.site || '')
      });
    }
    rows.sort((x, y) => String(y.date).localeCompare(String(x.date)) || (parseInt(y.no) || 0) - (parseInt(x.no) || 0));
    const n = Math.min(40, Math.max(1, parseInt(a.n || a.limit) || 20));
    return {
      period: period, period_ar: period === 'today' ? 'النهاردة' : period === 'month' ? 'الشهر ده' : 'الكل',
      filter: { item: itemName || '', type: typeKey ? AR(typeKey) : '', site: site || '' },
      count: rows.length,
      qty_in: nz(rows.filter(r => r.dir === 'دخول').reduce((a2, r) => a2 + r.qty, 0)),
      qty_out: nz(rows.filter(r => r.dir === 'صرف').reduce((a2, r) => a2 + r.qty, 0)),
      moves: rows.slice(0, n)
    };
  }

  // الإعدادات والحساب: الشركة والقالب · حد تنبيه العهدة · أنواع الأذون · المواقع · الأعداد · الإصدار
  function toolSettingsInfo() {
    const s = St(), set = (s.settings || {});
    let T = set.template || {};
    try { if (window.Sheet && Sheet.tpl) T = Sheet.tpl(set.template); } catch (x) { T = set.template || {}; }
    const acct = { mode: '', email: '', name: '' };
    try {
      const D2 = window.DB || {};
      acct.mode = D2.mode === 'cloud' ? 'سحابي — متصل بالسيرفر' : 'محلي على الموبايل';
      acct.email = String(((D2.user || {}).email) || '');
      const md = ((D2.user || {}).user_metadata) || {};
      acct.name = String(md.full_name || md.name || '');
    } catch (x) { }
    const sitesList = extSites().list.map(x => ({ site: x.site, code: x.code || '', count: x.count, qty: nz(x.qty) }));
    return {
      build: String((window.ERP_CONFIG || {}).BUILD || window.APP_VER || ''),
      account: acct,
      print_template: {
        company_en: String(T.company_en || ''), company_ar: String(T.company_ar || ''),
        dept_en: String(T.dept_en || ''), dept_ar: String(T.dept_ar || ''),
        branch: String(T.branch || ''), confirm_name: String(T.confirm_name || ''),
        footer_note: String(T.footer_note || '')
      },
      custody_alert_days: (+set.overdue_days > 0 ? +set.overdue_days : 30),
      doc_types: DOCKEYS().map(k => ({ key: k, ar: AR(k) })),
      counts: {
        equipment: eqCount(), catalog_items: catalog().length,
        docs: (s.docs || []).length, lines: (s.lines || []).filter(l => !l.struck).length,
        shelves: Object.keys(shfMap()).length, ext_sites: sitesList.length
      },
      sites: sitesList,
      jard_years: Object.keys(set.jard || {})
    };
  }

  // مطابقة بنود الإذن الخارجي: من معدات الموقع بس (ext_items)
  function extPermitResolve(l, site) {
    const E = extRaw(), its = E.items || [];
    const pool = its.filter(r => siteNameOf(r.site) === site);
    if (!pool.length) return { status: 'missing', asked: l.name || l.serial, note: 'مفيش معدات في الموقع ده' };
    if (l.serial) {
      const t = squash(l.serial);
      const hit = pool.filter(r => squash(r.serial || '') === t);
      if (hit.length === 1) {
        const nm = permitName(hit[0]);
        return { status: 'ok', name: nm.name, ar: nm.ar, serial: String(hit[0].serial || '') };
      }
      if (hit.length > 1) return { status: 'choose', asked: l.name || l.serial, why: 'أكتر من معدة بنفس السيريال', options: hit.slice(0, 5).map(r => ({ name: String(r.name_ar || r.name_en || ''), serial: String(r.serial || ''), qty: extQty(r) })) };
    }
    const nq = U.norm([l.name, l.size, l.pn].filter(Boolean).join(' '));
    if (!nq) return { status: 'missing', asked: '', note: 'مفيش اسم معدة' };
    const toks = nq.split(/\s+/).filter(t => t.length > 1);
    const scored = pool.map(r => {
      const h = extHay(r);
      let sc = 0; toks.forEach(t => { if (h.indexOf(t) >= 0) sc++; });
      if (h.indexOf(nq) >= 0) sc += 3;
      return { r: r, sc: sc };
    }).filter(x => x.sc >= Math.max(1, toks.length)).sort((x, y) => y.sc - x.sc);
    if (!scored.length) return { status: 'missing', asked: l.name, note: 'مفيش معدة بالاسم ده في ' + site };
    const top = scored[0].sc, best = scored.filter(x => x.sc === top);
    if (best.length === 1) return { status: 'ok', name: String(best[0].r.name_ar || best[0].r.name_en || ''), serial: String(best[0].r.serial || '') };
    return { status: 'choose', asked: l.name, why: 'أكتر من معدة مطابقة', options: best.slice(0, 5).map(x => ({ name: String(x.r.name_ar || x.r.name_en || ''), serial: String(x.r.serial || ''), qty: extQty(x.r) })) };
  }

  function toolBuildPermit(a, q) {
    PERMIT_TOUCHED = true;
    const args = a || {};
    if (!PERMIT || args.reset || (Date.now() - PERMIT.at) > PERMIT_TTL) PERMIT = { at: Date.now(), type: '', site: '', lines: [], open: [], no: '', year: '' };
    // النوع: من args (كود إنجليزي) أو من كلام محمد
    const t0 = String(args.type || '').trim();
    const type = (U.DOC_TYPES && U.DOC_TYPES[t0]) ? t0 : (docTypeFromQ(t0 + ' ' + String(args.text || '')) || docTypeFromQ(String(q || '')) || '');
    if (type) PERMIT.type = type;
    const siteIn = String(args.site || '').trim();
    if (siteIn) { const ms = matchSites(siteIn); PERMIT.site = ms.length ? ms[0].site : siteIn; }
    else { const ms2 = matchSites(String(q || '')); if (ms2.length) PERMIT.site = ms2[0].site; }

    for (const raw of (args.lines || [])) {
      const l = permitLine(raw);
      if (!l.name && !l.serial) continue;
      const key = U.norm(l.name || l.serial);
      // البند اللي اتسأل عنه بيتشال لما يتحدد: «تشيك فالف» يتشال بـ«تشيك فالف 2 بوصة»
      PERMIT.open = PERMIT.open.filter(x => {
        const a = U.norm(x.asked);
        return a && key && a !== key && a.indexOf(key) < 0 && key.indexOf(a) < 0;
      });
      if (!(l.qty > 0)) { PERMIT.open.push({ asked: l.name || l.serial, qty: 0, status: 'qty', note: 'الكمية مش محددة' }); continue; }
      const isExt = PERMIT.type === 'extwh';
      if (isExt && !PERMIT.site) { PERMIT.open.push({ asked: l.name || l.serial, qty: l.qty, status: 'site', note: 'أنهي موقع؟' }); continue; }
      const r = isExt ? extPermitResolve(l, PERMIT.site) : permitResolve(l);
      if (r.status === 'ok') {
        const ex = PERMIT.lines.find(x => U.norm(x.name) === U.norm(r.name));
        if (ex) ex.qty = l.qty;
        else PERMIT.lines.push({ name: r.name, description: r.name, ar: r.ar || '', sn: r.serial || l.serial || '', pn: r.pn || '', qty: l.qty });
      } else {
        PERMIT.open.push({ asked: l.name || l.serial, qty: l.qty, status: r.status, why: r.why || r.note || '', options: r.options || [], options_count: (r.options || []).length });
      }
    }
    PERMIT.at = Date.now();

    const out = {
      type: PERMIT.type || '', type_ar: PERMIT.type ? AR(PERMIT.type) : '', site: PERMIT.site || '',
      resolved: PERMIT.lines.map(x => ({ name: x.name, qty: x.qty, sn: x.sn || '' })),
      open: PERMIT.open,
      counts: { resolved: PERMIT.lines.length, open: PERMIT.open.length }
    };
    // رقم الإذن اللي قاله بنفسه: فريد على كل الأنواع (نفس قاعدة التطبيق) — مفيش فتح مسودة برقم مستخدم
    let noIn = String(args.no || args.doc_no || '').trim() || docNoFromText(args.text || '') || docNoFromText(String(q || '')) || '';
    // الرقم اللي اتسأل عليه قبل كده (كان طلب إذن برقم من غير نوع) — لو جوابه نوع بس
    if (!noIn && PENDNO.no && (Date.now() - PENDNO.at) < 3 * 60 * 1000 && docTypeFromQ(String(q || ''))) { noIn = PENDNO.no; PENDNO = { no: '', at: 0 }; }
    const yrIn = String(args.year || '').trim() || yearFromText(args.text || '') || yearFromText(String(q || '')) || '';
    if (noIn) {
      const fnd = docFind(noIn);
      const ex = fnd.live[0] || fnd.dead[0] || null;
      if (ex) {
        // الرقم موجود: بنفتح الإذن الموجود بدل ما نعمل نسخة تانية بنفس الرقم
        PENDOPEN = { id: ex.id };
        out.ok = true; out.opened_existing = true; out.doc_no = String(ex.doc_no || '');
        out.doc = { no: String(ex.doc_no || ''), type: AR(ex.doc_type), date: shortDate(ex.doc_date), who: String(ex.site || ex.customer || ''), lines: (St().lines || []).filter(l => l.document_id === ex.id && !l.struck).length, in_trash: !!ex.deleted_at };
        if (fnd.live.length > 1) out.duplicates = fnd.live.map(d => ({ no: String(d.doc_no || ''), type: AR(d.doc_type), date: shortDate(d.doc_date) }));
        out.note = 'الرقم ' + noIn + ' موجود بالفعل' + (ex.deleted_at ? ' في السلة' : '') + ' واتفتح لمحمد. قول له كده في جملة واحدة. ممنوع تعمل نسخة تانية بنفس الرقم.';
        return out;
      }
      PERMIT.no = noIn;
    }
    if (yrIn) PERMIT.year = yrIn;
    out.doc_no = PERMIT.no || '';
    out.year = PERMIT.year || '';
    if (!PERMIT.no) out.note_no = 'مفيش رقم في كلامه — الرقم التلقائي بتاع الشاشة زي ما هو. متخترعش رقم.';
    if (!PERMIT.type) { out.ok = false; out.need = 'type'; out.note = 'إذن إيه؟ دخول ولا صرف ولا مرتجع ولا تسليم موقع — اسأله سؤال واحد.'; return out; }
    if (PERMIT.open.length) {
      out.ok = false; out.need = 'clarify';
      out.note = 'فيه بنود محتاجة توضيح: اعرض الاختيارات اللي في options واسأل سؤال واحد قصير. لو status=missing قول إنه مش في الكتالوج وما تخترعش صنف.';
      return out;
    }
    // طلب إذن من غير بنود («اعمل إذن دخول رقم 588»): بنفتح الشاشة فاضية بالرقم، مش نسأله ونستنى
    const noLines = !PERMIT.lines.length;
    if ((PERMIT.type === 'site' || PERMIT.type === 'extwh') && !PERMIT.site) { out.ok = false; out.need = 'site'; out.note = 'أنهي موقع؟ ' + extSites().list.map(x => x.site).join(' · '); return out; }
    // كل البنود اتحددت → مسودة جاهزة للعرض (من غير أي حفظ)
    const loc = PERMIT.site ? (((U.EXWH_LOCS || []).find(l => l.ar === PERMIT.site) || {}).code || '') : '';
    PENDDOC = {
      type: PERMIT.type, typeAr: AR(PERMIT.type), site: PERMIT.site, loc: loc, customer: PERMIT.site,
      lines: PERMIT.lines.slice(), no: PERMIT.no || '', year: PERMIT.year || ''
    };
    out.ok = true;
    out.draft = PERMIT.lines.map(x => x.name + ' ×' + x.qty);
    out.note = noLines
      ? 'الشاشة اتفتحت بالرقم من غير بنود. قول له يضيف الأصناف من الشاشة ويحفظ — الإذن لسه ما اتحفظش.'
      : 'الشاشة اتفتحت بالبنود. قول له يراجعها ويحفظ بنفسه — الإذن لسه ما اتحفظش.';
    PERMIT = null;
    return out;
  }

  function toolOut(name, args, q0) {
    const a = args || {};
    const q = String(a.q || a.query || a.name || a.item || a.no || a.doc || a.serial || '').trim();
    switch (name) {
      case 'totals': {
        const s = St(), ES = extSites();
        return {
          main_equipment: eqCount(), catalog_items: catalog().length,
          docs: (s.docs || []).length, lines: (s.lines || []).length,
          ext_sites: ES.list.length, ext_items: (ES.items || []).length, ext_moves: (ES.moves || []).length
        };
      }
      case 'searchItems': {
        if (!q) return { err: 'محتاج q: اسم الصنف أو جزء منه' };
        const mt = matchCatalog(q, 6);
        if (!mt.length || mt[0].sc < 3) {
          const nb = nearby(q, 5).map(m => { const st = statsOf(m.c.row); return { name: m.c.name, balance: st ? st.net : null }; });
          return { found: 0, candidates: nb, note: 'مفيش مطابقة قوية — دي أقرب أصناف' };
        }
        return {
          found: mt.length,
          items: mt.map(m => {
            const st = statsOf(m.c.row), it = m.c.row || {};
            return {
              name: m.c.name, kind: m.c.kind, id: m.c.id, type: it.item_type || '', size: it.size || '', model: it.model || '', part_no: it.part_no || '',
              shelf: String(it.shelf || it._shelf || ''), balance: st ? st.net : null, in: st ? st.inn : null, out: st ? st.out : null, moves: st ? st.moved : null,
              card: (m.c.kind === 'eq' ? '#/equip/' : '#/item/') + it.id
            };
          })
        };
      }
      case 'itemStats': {
        if (!q) return { err: 'محتاج q: اسم الصنف' };
        const mt = matchCatalog(q, 1, 3);
        if (!mt.length) return { found: 0, candidates: nearby(q, 3).map(m => m.c.name) };
        const c = mt[0].c, st = statsOf(c.row);
        if (!st) return { found: 0, err: 'مفيش رصيد محسوب للصنف ده' };
        const it = c.row || {};
        return {
          found: 1, name: c.name, kind: c.kind, id: c.id,
          shelf: String(it.shelf || it._shelf || ''), size: it.size || '', part_no: it.part_no || '', type: it.item_type || '',
          balance: st.net, total_in: st.inn, total_out: st.out, moves: st.moved,
          this_month_in: st.minn, this_month_out: st.mout,
          low: (st.net <= 0 && st.moved > 0),
          last_moves: (st.rows || []).slice(0, 6).map(r => ({
            date: String(r.d.doc_date || '').slice(0, 10), doc: AR(r.d.doc_type) + ' ' + String(r.d.doc_no || ''),
            dir: r.k === 'out' ? 'صرف' : 'دخول', qty: nz(r.q), sn: r.sn || '', who: r.d.customer || r.d.receiver || ''
          }))
        };
      }
      case 'sites': {
        const ES = extSites(), E = extRaw();
        const byId = new Map((E.items || []).map(r => [String(r.id), r]));
        const lowBy = new Map(), lastBy = new Map();
        for (const r of (E.items || [])) { const s0 = siteNameOf(r.site); if (!s0) continue; if (extQty(r) <= 0) lowBy.set(s0, (lowBy.get(s0) || 0) + 1); }
        for (const m of (E.moves || [])) { const s0 = siteNameOf(extSiteOf(m, byId)); if (!s0) continue; const d = shortDate(m.moved_on || m.date); if (!lastBy.get(s0) || d > lastBy.get(s0)) lastBy.set(s0, d); }
        const out = {
          total_sites: ES.list.length, total_items: (E.items || []).length, total_moves: (E.moves || []).length,
          total_qty: nz(ES.list.reduce((a2, x) => a2 + x.qty, 0)),
          sites: ES.list.map(x => ({ site: x.site, code: x.code || '', count: x.count, qty: nz(x.qty), low: lowBy.get(x.site) || 0, last_move: lastBy.get(x.site) || '' }))
        };
        const ms = q ? matchSites(q) : [];
        if (ms.length) out.asked = ms.map(x => {
          const its = siteItems(x.site, 40);
          return {
            site: x.site, count: x.count, qty: nz(x.qty),
            low: its.filter(y => y.qty <= 0).length,
            low_items: its.filter(y => y.qty <= 0).slice(0, 10),
            items: its.slice(0, 20),
            moves: siteMoves(x.site, 8)
          };
        });
        return out;
      }
      case 'extItem':
        return toolExtItem(a, q0);
      case 'openDoc': {
        const raw = String(a.no || a.doc_no || '').trim() || docNoFromText(String(q0 || '')) || ((String(q0 || '').match(/\d{1,6}/) || [])[0] || '');
        const fnd = docFind(raw);
        if (!fnd.live.length && !fnd.dead.length) {
          return { ok: false, found: 0, asked: raw, note: 'مفيش إذن رقم ' + raw + '. جملة واحدة وسؤال واحد بس: أعملك واحد جديد بالرقم ده؟' };
        }
        const list = fnd.live.length ? fnd.live : fnd.dead;
        const d0 = list[0];
        PENDOPEN = { id: d0.id };
        const lsOf = id => (St().lines || []).filter(l => l.document_id === id && !l.struck);
        return {
          ok: true, found: list.length, asked: raw, in_trash: !fnd.live.length,
          duplicates: list.length > 1,
          docs: list.slice(0, 6).map(d => ({ no: String(d.doc_no || ''), type: AR(d.doc_type), date: shortDate(d.doc_date), who: String(d.site || d.customer || ''), lines: lsOf(d.id).length, in_trash: !!d.deleted_at })),
          note: !fnd.live.length
            ? 'الإذن في السلة واتفتح لمحمد. قول له كده في جملة واحدة.'
            : (list.length > 1 ? 'الرقم متكرر في أكتر من إذن — اعرضهم كلهم في سطرين وقول إن الرقم متكرر.' : 'الإذن اتفتح. قول «اتفضل، إذن X …» في جملة واحدة.')
        };
      }
      case 'docs':
        return toolDocs(a, q0);
      case 'ops':
        return toolOps(a, q0);
      case 'jard':
        return toolJard();
      case 'custody': {
        const od = custodyAll();
        const late = od.filter(x => x.late);
        return {
          open: od.length, late: late.length,
          items: od.slice(0, 15).map(x => ({ name: String((x.l && x.l.description) || ''), doc: String((x.d && x.d.doc_no) || ''), date: shortDate(x.d && x.d.doc_date), days: x.days, late: !!x.late, who: String((x.d && (x.d.receiver || x.d.customer)) || '') }))
        };
      }
      case 'doc': {
        const s = St();
        const no = String(a.no || '').trim() || docNoInQ(q) || docNoFromText(q) || ((String(q || '').match(/\d{2,6}/) || [])[0] || '');
        const fnd = no ? docFind(no) : null;
        const md = fnd ? fnd.live.slice(0, 5) : matchDocs(q);
        if (!md.length) {
          if (!no) return { found: 0, err: 'محتاج رقم الإذن' };
          if (fnd && fnd.dead.length) {
            const d0 = fnd.dead[0];
            return { found: 0, in_trash: true, asked: no, trash: fnd.dead.map(d => ({ no: String(d.doc_no || ''), type: AR(d.doc_type), date: shortDate(d.doc_date), id: d.id })), note: 'الإذن ده في السلة. قول له كده في جملة واحدة وسيبه يقرر.' };
          }
          // ممنوع أي «أقرب أذون»: رقم مش موجود = جملة واحدة + سؤال واحد
          return { found: 0, asked: no, note: 'مفيش إذن بالرقم ده. قول جملة واحدة: مفيش إذن رقم ' + no + ' — وأسأله سؤال واحد: أعملك واحد جديد بالرقم ده؟' };
        }
        return {
          found: md.length,
          docs: md.map(d => ({
            no: String(d.doc_no || ''), type: AR(d.doc_type), date: fdate(d.doc_date), customer: d.customer || '', site: d.site || '',
            lines: (s.lines || []).filter(l => l.document_id === d.id && !l.struck).slice(0, 40)
              .map(l => ({ no: l.line_no || '', desc: l.description || '', sn: l.sn || '', qty: nz(U.num(l.qty) || 0) }))
          }))
        };
      }
      case 'serial': {
        if (!q) return { err: 'محتاج q: السريال' };
        const SH = serialHits(q), s = St();
        return {
          found: SH.lines.length + SH.ext.length,
          in_store: SH.lines.map(l => {
            const d0 = (s.docs || []).find(x => x.id === l.document_id) || {};
            return { sn: l.sn, name: l.description || '', doc: AR(d0.doc_type) + ' ' + String(d0.doc_no || ''), date: fdate(d0.doc_date), dir: dirOf(d0.doc_type) === 'out' ? 'خرج' : 'دخل', qty: nz(U.num(l.qty) || 0) };
          }),
          ext: SH.ext.map(r => ({ sn: r.serial, name: String(r.name_ar || r.name_en || ''), site: String(r.site || ''), qty: nz(U.num(r.qty) || 0) }))
        };
      }
      case 'lowStock': {
        const all = allBalances();
        const low = all.filter(x => x.st.net <= 0 && x.st.moved > 0).sort((x, y) => x.st.net - y.st.net);
        return {
          count: low.length, no_moves: all.filter(x => !x.st.moved).length,
          items: low.slice(0, 25).map(x => ({ name: x.c.name, balance: x.st.net, in: x.st.inn, out: x.st.out }))
        };
      }
      case 'recentDocs': {
        const n = Math.min(20, Math.max(1, parseInt(a.n) || 8)), s = St();
        return {
          docs: (s.docs || []).slice().sort((x, y) => String(y.doc_date || '').localeCompare(String(x.doc_date || '')) || (parseInt(y.doc_no) || 0) - (parseInt(x.doc_no) || 0)).slice(0, n)
            .map(d => ({ no: String(d.doc_no || ''), type: AR(d.doc_type), date: fdate(d.doc_date), customer: d.customer || '', lines: (s.lines || []).filter(l => l.document_id === d.id && !l.struck).length }))
        };
      }
      case 'topBalance': {
        const n = Math.min(20, Math.max(1, parseInt(a.n) || 5));
        return { items: allBalances().filter(x => x.st.net > 0).sort((x, y) => y.st.net - x.st.net).slice(0, n).map(x => ({ name: x.c.name, balance: x.st.net })) };
      }
      case 'buildPermit':
        return toolBuildPermit(a, q0);
      case 'appAction': {
        // أوامر التطبيق (فتح شاشة · صرف/استلام في الخارجي · بند في إذن مفتوح) — نفس دوال الشاشات
        const cmd = String(a.command || a.text || a.q || '').trim();
        if (!cmd) return { ok: false, err: 'محتاج command: الأمر زي ما محمد قاله' };
        let r = null;
        try { r = act(cmd); } catch (x) { r = null; }
        return r && r.text ? { ok: true, done: r.text } : { ok: false, note: 'الأمر ده مش من أوامر التطبيق المعروفة' };
      }
      case 'askUser': {
        const qq = String(a.question || a.q || '').trim();
        return { asked: qq, note: 'السؤال ده بيتعرض لمحمد زي ما هو' };
      }
      case 'equipFind': return toolEquipFind(a, q0);
      case 'equipGet': return toolEquipGet(a, q0);
      case 'shelfList': return toolShelfList(a);
      case 'shelfGet': return toolShelfGet(a, q0);
      case 'docLines': return toolDocLines(a, q0);
      case 'itemDocs': return toolItemDocs(a, q0);
      case 'siteDocs': return toolSiteDocs(a, q0);
      case 'extSite': return toolExtSite(a, q0);
      case 'extMoves': return toolExtMoves(a, q0);
      case 'movements': return toolMovements(a, q0);
      case 'settingsInfo': return toolSettingsInfo(a, q0);
      default:
        return { err: 'أداة مش معروفة: ' + name, tools: TOOLNAMES };
    }
  }

  // الحلقة: سؤال كني + آخر الرسائل → الموديل يطلب أداة → الكود ينفذها → النتيجة ترجع له → لحد الرد.
  // سؤال عن المخزن ولا كلام عادي؟ بيحدد إذا كان لازم أداة قبل الرد
  function whQ(q) {
    const t = U.norm(String(q || ''));
    return /مخزن|صنف|اصناف|رصيد|ارصده|اذن|اذون|عهد|معد|صرف|استلام|دخول|خارجي|موقع|سريال|جرد|حرك|تقرير|ناقص|نواقص|مورد|فلانش|صمام|مضخ|موتور|قطعه|قطعة|شحنه|شحنة|طلبيه|طلبية|بند|بنود|رف|رفوف|كميه|كمية|اقسام|أقسام|إعدادات|اعدادات|باركود|حسابي/.test(t);
  }

  /* ===== v611: ذاكرة طويلة — المساعد بيكتب لنفسه ملاحظات عن كني وشغله ===== */
  const LTMK = 'mz_ai_ltm';
  function ltmGet() {
    try { const o = JSON.parse(localStorage.getItem(LTMK) || '{}'); return String(o.t || '').slice(0, 1400); } catch (x) { return ''; }
  }
  function ltmSet(t) {
    try { localStorage.setItem(LTMK, JSON.stringify({ t: String(t || '').slice(0, 1400), at: Date.now() })); } catch (x) { }
  }
  M.ltmGet = ltmGet;
  M.ltmClear = function () { try { localStorage.removeItem(LTMK); } catch (x) { } };
  let LTMN = 0;
  // كل ٥ ردود: يقرا آخر المحادثة ويكتب/يحدّث ملاحظاته. بيشتغل في الخلفية — مش بيأخر الرد.
  function ltmMaybe() {
    try {
      LTMN++;
      if (LTMN % 5 !== 0) return;
      const lines = MSG.slice(-26).filter(m => m && m.t).map(m => (m.r === 'u' ? 'كني: ' : 'أنا: ') + String(m.t).replace(/\s+/g, ' ').slice(0, 260)).join('\n');
      if (!lines) return;
      const old = ltmGet();
      askModel(
        'انت بتكتب ملاحظات لنفسك عن كني (صاحب التطبيق) عشان تفتكرها بعدين. اكتب ٦ ل ١٠ سطور قصيرة: هو بيشتغل في إيه، طبعه، إيه اللي بيكرهه، حاجات ثابتة في شغله، ومواضيع لسه مفتوحة. من غير أي مقدمات ولا شرح — سطور بس.',
        (old ? 'ملاحظاتك القديمة:\n' + old + '\n\n' : '') + 'آخر الكلام بينكم:\n' + lines + '\n\nحدّث الملاحظات: شيل اللي بقى غلط، وضيف الجديد.'
      ).then(t => { const v = String(t || '').trim(); if (v.length > 20) ltmSet(v); }).catch(() => { });
    } catch (x) { }
  }
  async function aiRun(q, create) {
    const t0 = Date.now();
    const ctx = convCtx(), fx = fixCtx();
    let head = (ltmGet() ? 'اللي فاكره عن كني (ملاحظاتك إنت):\n' + ltmGet() + '\n\n' : '')
      + (ctx ? 'آخر الرسائل (سياق — مش بيانات):\n' + ctx + '\n\n' : '')
      + (fx ? 'تصحيحات كني السابقة (اعتمد عليها):\n' + fx + '\n\n' : '')
      + 'سؤال كني:\n' + q;
    // كلمة أو اتنين: بنبعت آخر موضوع عشان يكمّل عليه بدل ما يسأل «تقصد إيه»
    try {
      const toks = U.norm(String(q || '')).trim().split(/\s+/).filter(Boolean);
      if (toks.length <= 2) {
        const lt = lastTopic();
        if (lt) head += '\n\n(آخر موضوع في الشات: ' + (lt.kind === 'item'
          ? 'الصنف ' + lt.name + (lt.net !== null ? ' · رصيد ' + lt.net : '') + (lt.shelf ? ' · رف ' + lt.shelf : '')
          : lt.kind === 'site' ? 'موقع ' + lt.name + ' · ' + lt.count + ' معدة'
            : AR(lt.type) + ' رقم ' + lt.no) + ')';
      }
    } catch (x) { }
    // v591: سؤال عادي (مش عن المخزن ومش طلب إنشاء) بيروح لدردشة طبيعية من غير JSON
    try {
      const toks = U.norm(String(q || '')).trim().split(/\s+/).filter(Boolean);
      const first = toks[0] || '';
      // v597: لو المساعد سأل سؤال، أي رد قصير من كني هو إجابة على السؤال — مش كلام عادي.
      // «تعملي» بعد «أعملك واحد جديد بالرقم ده؟» كانت بترد «أعمل لك إيه النهاردة؟» وده الغباء اللي اتشال.
      let wasAsked = false;
      try {
        const asst = MSG.filter(m => m && m.r !== 'u' && m.t && !m.err);
        const prev = asst.length ? asst[asst.length - 1] : null;
        wasAsked = !!(prev && /[؟?]\s*$/.test(String(prev.t).trim()));
      } catch (x) { }
      const yesWords = /^(تعملي|اعملي|أعملي|أيوه|ايوه|أيوة|ايوة|تمام|ماشي|طيب|طب|لا|لأ|لأه|اكيد|أكيد|يلا|روح|افتح|افتحه|كمّل|كمل)$/;
      const shortFollow = toks.length <= 3 && (wasAsked || /^(فين|وكمان|وده|ودي|ده|دي|التاني|التانية|رصيده|مكانه|سرياله|ليه|امتى|ازاي|مين)$/.test(first))
        && (!!lastTopic() || wasAsked);
      const shortYes = yesWords.test(first) && toks.length <= 2 && wasAsked;
      // v603: أفعال أمر قصيرة («افتح»، «وريني»، «كمّل») عمرها ما تكون دردشة عادية
      const impVerb = toks.length <= 2 && /^(افتح|افتحه|افتحي|اقفل|اقفله|روح|وريني|ورينى|كمّل|كمل|اعمل|اعملي|ضيف|امسح|صرف|استلم|سجل|احفظ|نفّذ|نفذ)$/.test(first);
      if (!create && !whQ(q) && !shortFollow && !shortYes && !impVerb) {
        const answer = await askModel(CHAT_SYS, (ltmGet() ? 'اللي فاكره عن كني:\n' + ltmGet() + '\n\n' : '') + q);
        const clean = String(answer || '').trim();
        if (clean) return { answer: clean, facts: '', calls: 1, tools: 0, ms: Date.now() - t0 };
      }
    } catch (x) { }
    const facts = [];
    let calls = 0, lastRaw = '', nudge = '';
    for (let i = 0; i <= TOOL_MAX; i++) {
      const force = i >= TOOL_MAX;
      const sys = AISYS + (create ? '\n\nده طلب إنشاء إذن: استخدم buildPermit بالأصناف والكميات اللي في كلامه، وامشي على اللي ترجعه الأداة.' : '')
        + (force ? '\n\nآخر دور: ممنوع تطلب أداة. رد بـ {"answer":"..."} من النتائج اللي معاك.' : '') + (nudge ? '\n\n' + nudge : '');
      const user = head + (facts.length ? '\n\nنتائج الأدوات:\n' + facts.join('\n') : '') + '\n\nرد بـ JSON بس.';
      const raw = await askModel(sys, user);
      calls++; lastRaw = raw;
      const o = jsonOf(raw);
      if (o && typeof o.answer === 'string' && o.answer.trim()) {
        return { answer: o.answer.trim(), facts: facts.join('\n'), calls: calls, tools: facts.length, ms: Date.now() - t0 };
      }
      // سؤال توضيح من الموديل: بيتعرض لمحمد زي ما هو وبس
      if (o && o.tool === 'askUser') {
        const qq = String((o.args || {}).question || (o.args || {}).q || '').trim();
        if (qq) return { answer: qq, facts: facts.join('\n'), calls: calls, tools: facts.length, ms: Date.now() - t0, ask: true };
      }
      if (o && o.tool) {
        const name = String(o.tool).trim();
        if (force) break;
        let res;
        try { res = TOOLNAMES.indexOf(name) >= 0 ? toolOut(name, o.args, q) : { err: 'أداة مش موجودة: ' + name, tools: TOOLNAMES }; }
        catch (x) { res = { err: 'الأداة وقعت: ' + String((x && x.message) || x) }; }
        facts.push('[' + name + '] ' + JSON.stringify(res));
        continue;
      }
      // JSON اتقطع في النص (حد توكنز): بناخد اللي في answer زي ما هو
      const part = String(raw || '').match(/"answer"\s*:\s*"([\s\S]*)$/);
      if (!o && part) {
        const t2 = part[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/"\s*\}?\s*$/, '').trim();
        if (t2) return { answer: t2, facts: facts.join('\n'), calls: calls, tools: facts.length, ms: Date.now() - t0, raw: true };
      }
      // مش JSON: موديل خرج عن القاعدة. لو لسه ما استخدمش ولا أداة، بنرجّعه يطلب بيانات
      // الأول (رد من غير بيانات = اختراع). لو كان استخدم أداة، بنعتبره رد وأرقامه بتتفحص.
      const txt = String(raw || '').trim();
      if (txt) {
        if (!facts.length && calls < 2 && whQ(q)) { nudge = 'السؤال ده عن المخزن وردك جاي من غير أداة. اطلب الأداة اللي تجيب الرقم الأول، وبعدها رد. رد دلوقتي بـ {"tool":"..."} بس.'; continue; }
        return { answer: txt, facts: facts.join('\n'), calls: calls, tools: facts.length, ms: Date.now() - t0, raw: true };
      }
    }
    // مفيش رد لآخر لحظة: طلب أخير نص عادي، وبعده اللي في إيدنا
    let fin = '';
    try {
      fin = await askModel(AISYS, head + (facts.length ? '\n\nنتائج الأدوات:\n' + facts.join('\n') : '') + '\n\nاكتب الرد النهائي نص عادي (من غير JSON) من الأرقام اللي في النتائج بس.');
      calls++;
    } catch (x) { }
    let txt = String(fin || '').trim();
    const o2 = jsonOf(txt);
    if (o2 && typeof o2.answer === 'string' && o2.answer.trim()) txt = o2.answer.trim();
    if (!txt || txt.charAt(0) === '{') txt = 'مقدرتش أطلع رد واضح للسؤال ده. جرّب تسأله بطريقة تانية.';
    return { answer: txt, facts: facts.join('\n'), calls: calls, tools: facts.length, ms: Date.now() - t0, raw: true };
  }

  /* ================= النداء ================= */
  function gErr(er) {
    const st = +((er && er.status) || 0), msg = String((er && (er.msg || er.message)) || '');
    if (/per ?day|daily|free.?tier|quota/i.test(msg) && st === 429) return 'خلص حد Gemini المجاني بتاع النهاردة. بيرجع لوحده بكرة — أو من الإعدادات شغّل OpenAI لو حاطط رصيد.';
    if (st === 429) return 'جوجل مشغول دلوقتي (طلبات كتير). استنى لحظة وجرّب تاني.';
    if (st === 400 || st === 401 || st === 403) return 'جوجل رفض المفتاح. راجعه من الإعدادات، أو اعمل مفتاح جديد من AI Studio.';
    if (!st || st >= 500) return 'جوجل مش راجع دلوقتي. اتأكد من النت وجرّب تاني.';
    return 'الرد ما جاش (' + st + '). جرّب تاني.';
  }
  function oErr(er, st, body) {
    const m = String(body || (er && er.message) || '');
    if (st === 401 || st === 403) return 'OpenAI رفض المفتاح. اتأكد إنك لزقت المفتاح كامل (بيبدأ بـ sk-) أو اعمل واحد جديد.';
    if (st === 429 && /insufficient_quota|no credits|billing|quota/i.test(m)) return 'مفتاح OpenAI شغال بس الرصيد صفر. اشحن من platform.openai.com/settings/organization/billing — أو ارجع لـ Gemini المجاني من الإعدادات.';
    if (st === 429) return 'OpenAI مشغول دلوقتي (طلبات كتير). استنى لحظة وجرّب تاني.';
    if (st === 404) return 'الموديل مش متاح على المفتاح ده. جرّب Gemini من الإعدادات.';
    if (!st) return 'مفيش اتصال بـ OpenAI. اتأكد من النت وجرّب تاني.';
    return 'OpenAI ما ردّش (' + st + '). جرّب تاني.';
  }
  // v589: المساعد بقى له موديله الخاص. كان بيستخدم نفس موديل قراءة الأذون
  // (flash-lite = أضعف وأسرع موديل) فكان بيرد رد بارد ومختصر. دلوقتي بيستخدم أقوى
  // موديل Gemini متاح على نفس المفتاح، ولو مش موجود بيرجع للي بعده.
  // v610: الموديل الأقوى الأول (مخ أكبر)، والأسرع كاحتياطي لو اتأخر أو رفض.
  const AIMODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite'];
  async function gCall(m, sys, user, ms) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 30000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent', {
        method: 'POST', signal: c.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': M.gkey() },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: String(sys || '') }] },
          contents: [{ role: 'user', parts: [{ text: String(user || '') }] }],
          generationConfig: { temperature: 0.75, maxOutputTokens: 4096 }
        })
      });
      if (!r.ok) {
        let raw = ''; try { raw = await r.text(); } catch (x) { }
        const e = new Error('HTTP ' + r.status); e.status = r.status; e.raw = raw;
        throw e;
      }
      const j = await r.json();
      const k = ((j.candidates || [])[0]) || {};
      const out = ((k.content || {}).parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (!out) { const e = new Error('empty'); e.empty = true; throw e; }
      return out;
    } finally { clearTimeout(t); }
  }
  async function askGemini(sys, user) {
    if (!M.gkeyOk()) throw new Error('مفيش مفتاح Gemini على الجهاز. سجّله من إعدادات MAKHZAN AI (نفس مفتاح قراءة الأذون).');
    let last = null;
    for (const m of AIMODELS) {
      try { return await gCall(m, sys, user, /lite/.test(m) ? 20000 : 12000); }
      catch (er) {
        last = er;
        // أي مشكلة في موديل (مش موجود / زحمة / حد يومي / رد فاضي) بنجرب اللي بعده،
        // وآخر واحد في القايمة flash-lite اللي شغال على الحساب المجاني دايمًا.
        if (er && er.status === 401) break;
        continue;
      }
    }
    if (last && last.status === 429) throw new Error('وصلت للحد اليومي للموديل. استنى شوية أو جرّب تاني بكرة.');
    if (last && last.status === 401) throw new Error('مفتاح Gemini مرفوض. راجع المفتاح في الإعدادات.');
    throw new Error('الرد ما جاش. جرّب تاني.');
  }
  async function askOpenAI(sys, user) {
    if (!M.okeyOk()) throw new Error('مفيش مفتاح OpenAI على الجهاز. سجّله من إعدادات MAKHZAN AI.');
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 45000);
    let r;
    try {
      r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST', signal: c.signal,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + M.okey() },
        body: JSON.stringify({ model: OMODEL, temperature: 0.45, max_tokens: 1800, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] })
      });
    } catch (x) {
      clearTimeout(t);
      throw new Error(/abort/i.test(String(x && x.name)) ? 'OpenAI اتأخر في الرد (45 ثانية). جرّب تاني.' : 'مفيش اتصال بـ OpenAI. اتأكد من النت وجرّب تاني.');
    }
    clearTimeout(t);
    let body = '';
    try { body = await r.text(); } catch (x) { }
    if (!r.ok) { const x = new Error(oErr(null, r.status, body)); x.status = r.status; x.msg = body; throw x; }
    let j = null; try { j = JSON.parse(body); } catch (x) { }
    TRUNC = !!(j && j.choices && j.choices[0] && j.choices[0].finish_reason === 'length');
    const txt = j && j.choices && j.choices[0] && j.choices[0].message ? String(j.choices[0].message.content || '').trim() : '';
    if (!txt) throw new Error('OpenAI رجع رد فاضي. جرّب تاني.');
    return txt;
  }
  /* ================= تصحيحات كني ================= */
  // تحت كل رد زرار «صحّح»: كني بيكتب الصح، وبنحفظه على التليفون (آخر ٢٠)، وبيروح مع كل سؤال بعده.
  const LFIX = 'mz_ai_fix';
  M.fixes = () => { try { const a = JSON.parse(localStorage.getItem(LFIX) || '[]'); return Array.isArray(a) ? a : []; } catch (x) { return []; } };
  M.fixAdd = (i, txt) => {
    const t = String(txt || '').trim(); if (!t) return false;
    const q = (MSG[i] && MSG.filter(x => x.r === 'u').slice(0, MSG.slice(0, i + 1).filter(x => x.r === 'u').length).slice(-1)[0] || {}).t || '';
    const a = M.fixes(); a.push({ q: String(q).slice(0, 200), t: t.slice(0, 400), at: new Date().toISOString() });
    while (a.length > 20) a.shift();
    try { localStorage.setItem(LFIX, JSON.stringify(a)); } catch (x) { }
    return true;
  };
  M.fixClear = () => { try { localStorage.removeItem(LFIX); } catch (x) { } };
  // القسم اللي بيروح للموديل — الأحدث الأول
  function fixCtx() {
    const a = M.fixes(); if (!a.length) return '';
    return a.slice(-10).reverse().map(f => '- سؤال: ' + String(f.q || '').replace(/\s+/g, ' ').slice(0, 160) + '\n  الصح: ' + String(f.t || '').replace(/\s+/g, ' ').slice(0, 300)).join('\n');
  }
  M.fixOpen = i => {
    const old = document.getElementById('mzfix'); if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.id = 'mzfix';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(15,27,45,.55);display:flex;align-items:flex-end;justify-content:center';
    wrap.innerHTML = '<div style="background:#fff;border-radius:18px 18px 0 0;width:100%;max-width:520px;padding:16px 16px calc(16px + var(--nbh,0px));direction:rtl">'
      + '<div style="display:flex;align-items:flex-start;gap:10px"><div style="flex:1"><b style="font-size:15.5px;color:#0F1B2D">صحّح الرد</b><div class="mzai-k" style="margin:4px 0 0;border:0;padding:0"><div class="st" style="font-size:12px;color:#556070;margin:0">اكتب الصح بالظبط زي ما هو في المخزن، وأنا هستخدمه في كل سؤال بعده.</div></div></div><span data-x="1" style="width:30px;height:30px;border-radius:9px;background:#F2F5FA;display:flex;align-items:center;justify-content:center;color:#556070;font-weight:800;cursor:pointer;flex:none">✕</span></div>'
      + '<textarea id="mzfixt" rows="3" placeholder="مثال: فلوسويتش 2 اسمه Flow Switch 2" style="width:100%;margin-top:12px;padding:12px;border:1px solid #CBD3DF;border-radius:12px;font-family:inherit;font-size:14px;color:#0F1B2D;resize:none"></textarea>'
      + '<button class="mzai-btn" style="width:100%;margin-top:10px" data-save="1">احفظ التصحيح</button>'
      + '<button class="mzai-btn sec" style="width:100%;margin-top:8px" data-x="1">إلغاء</button>'
      + '</div>';
    document.body.appendChild(wrap);
    const close = () => { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
    wrap.addEventListener('click', ev => {
      if (ev.target.closest('[data-x]')) return close();
      if (ev.target.closest('[data-save]')) {
        const ta = document.getElementById('mzfixt');
        if (M.fixAdd(i, ta ? ta.value : '')) { close(); try { window.APP.toast('اتحفظ ✓ هستخدمه في الردود الجاية'); } catch (x) { } M.chatPage(); }
        else { try { window.APP.toast('اكتب التصحيح الأول'); } catch (x) { } }
      }
    });
    setTimeout(() => { try { const t = document.getElementById('mzfixt'); if (t) t.focus(); } catch (x) { } }, 150);
  };

  // آخر ٣–٤ رسائل (النص بس) عشان الموديل يفهم التكملة والضمائر: «في الخارجي» · «وكمان ده» · «طب التاني»
  function convCtx() {
    try {
      const a = MSG.filter(m => m && m.t && !m.err && !m.brief && !m.wait);
      const tail = a.slice(-51, -1).slice(-50);      // v600: آخر ٥٠ رسالة قبل السؤال الحالي
      return tail.map(m => (m.r === 'u' ? 'كني: ' : 'انت: ') + String(m.t).replace(/\s+/g, ' ').slice(0, 700)).join('\n');
    } catch (x) { return ''; }
  }
  let TRUNC = false;
  async function askClaude(sys, user) {
    if (!M.ckeyOk()) throw new Error('مفيش مفتاح Claude على الجهاز. سجّله من إعدادات MAKHZAN AI.');
    const c = new AbortController(), t = setTimeout(() => c.abort(), 60000);
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal: c.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': M.ckey(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: 'claude-sonnet-5-6', max_tokens: 3000, system: sys, messages: [{ role: 'user', content: user }] })
      });
      if (!r.ok) throw Object.assign(new Error(r.status === 401 ? 'مفتاح Claude مرفوض.' : r.status === 429 || r.status === 529 ? 'Claude زحمة أو وصلت للحد، جرّب بعد شوية.' : 'Claude رفض الطلب (' + r.status + '). راجع الرصيد والمفتاح.'), { status: r.status });
      const j = await r.json();
      return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
    } catch (x) {
      if (x.status) throw x;
      throw new Error('مفيش اتصال بـ Claude. اتأكد من النت وجرّب تاني.');
    } finally { clearTimeout(t); }
  }
  async function askModel(sys, user) { return M.prov() === 'claude' ? askClaude(sys, user) : M.prov() === 'openai' ? askOpenAI(sys, user) : askGemini(sys, user); }

  /* ================= الحالة والمحادثة ================= */
  let MSG = loadMsgs();
  function loadMsgs() { try { const a = JSON.parse(localStorage.getItem(LS.chat) || '[]'); return Array.isArray(a) ? a.slice(-300) : []; } catch (x) { return []; } }
  function saveMsgs() { try { localStorage.setItem(LS.chat, JSON.stringify(MSG.slice(-300))); } catch (x) { } }
  let BUSY = false, ERRTXT = '';
  let LASTDOC = null;   // اخر اذن جهزه المساعد — «انت اعملها» بيرجع يفتحه

  /* ================= الشكل (CSS) ================= */
  const CSS = `
.mzai-row{display:flex;align-items:center;gap:12px;padding:14px;background:#FFFCF3;border-top:1px solid var(--line);cursor:pointer}
.mzai-row .mzai-ic{width:44px;height:44px;border-radius:14px;background:#0F1B2D;color:#F59E0B;display:flex;align-items:center;justify-content:center;flex:none}
.mzai-row .mzai-ic svg{width:24px;height:24px}
.mzai-row .mzai-tx{flex:1;min-width:0}
.mzai-row .mzai-t{display:flex;align-items:center;gap:7px;font-size:15.5px;font-weight:800;color:#0F1B2D;line-height:1.2}
.mzai-row .mzai-new{font-size:10.5px;font-weight:700;color:#B45309;background:#FDEBC8;border-radius:999px;padding:3px 8px;line-height:1}
.mzai-row .mzai-s{display:block;font-size:12.5px;color:#556070;margin-top:4px}
.mzai-row .mzai-ch{color:#556070;display:flex}.mzai-row .mzai-ch svg{width:18px;height:18px}
.mzai{position:fixed;inset:0;max-width:520px;margin:0 auto;background:#FAF6EC;display:flex;flex-direction:column;z-index:4;padding-bottom:calc(69px + var(--nbh,0px))}
.mzai-hd{flex:none;display:flex;align-items:center;gap:11px;padding:calc(12px + var(--sbh,0px)) 16px 12px;border-bottom:1px solid rgba(15,27,45,.07);background:#FAF6EC}
.mzai-logo{width:42px;height:42px;border-radius:14px;background:#0F1B2D;display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 6px 14px rgba(15,27,45,.16)}
.mzai-logo svg{width:22px;height:22px;color:#F59E0B}
.mzai-tt{flex:1;min-width:0}
.mzai-tt h1{margin:0;font-size:16.5px;font-weight:800;color:#0F1B2D;line-height:1.25;letter-spacing:.2px}
.mzai-tt span{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;color:#6B7790;margin-top:3px}
.mzai-on{width:6px;height:6px;border-radius:50%;background:#1B7A45;box-shadow:0 0 0 3px rgba(27,122,69,.12);flex:none}
.mzai-on.off{background:#B45309;box-shadow:0 0 0 3px rgba(180,83,9,.12)}
.mzai-gear{margin-inline-start:0;flex:none;width:38px;height:38px;border:1px solid #EFE7D5;background:#fff;border-radius:12px;color:#0F1B2D;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(15,27,45,.05)}
.mzai-gear svg{width:18px;height:18px}
.mzai-msgs{flex:1;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding:10px 12px 4px;display:flex;flex-direction:column;gap:6px;direction:rtl;scrollbar-width:none}
.mzai-msgs::-webkit-scrollbar{width:0;height:0;display:none}
.mzai-sp{flex:1 1 auto;min-height:0}
.mzai-a{align-self:flex-end;display:flex;gap:8px;align-items:flex-start;max-width:90%;direction:rtl}
.mzai-av{width:24px;height:24px;border-radius:8px;background:#0F1B2D;color:#F59E0B;display:flex;align-items:center;justify-content:center;flex:none;margin-top:1px}
.mzai-av svg{width:15px;height:15px}
.mzai-bub{font-size:14.5px;line-height:1.6;padding:8px 12px 6px;border-radius:18px;min-width:0;max-width:100%}
.mzai-a .mzai-bub{background:#fff;color:#0F1B2D;border:1px solid #F1EADA;border-radius:20px 20px 20px 7px;box-shadow:0 4px 14px rgba(15,27,45,.055)}
.mzai-u{align-self:flex-start;max-width:82%;direction:rtl;background:#0F1B2D;color:#fff;border-radius:18px 18px 6px 18px;padding:8px 12px 6px;font-size:14.5px;line-height:1.55;box-shadow:0 4px 12px rgba(15,27,45,.14)}
.mzai-u .mzai-vc{font-size:11px;color:#AEB9CC;margin-inline-end:5px}
.mzai-time{display:block;font-size:10px;font-weight:600;margin-top:3px;color:#9AA6B2}
.mzai-u .mzai-time{color:#AEB9CC;text-align:left}
.mzai-a .mzai-li{display:flex;gap:7px;font-size:13.5px;line-height:1.75;color:#0F1B2D;padding-top:7px;margin-top:7px;border-top:1px solid #F4EEE0}
.mzai-a .mzai-li i{color:#B45309;font-style:normal;flex:none;font-size:11px;line-height:1.9}
.mzai-a p{font-size:14.5px;line-height:1.85;color:#0F1B2D;margin:0 0 4px}
.mzai-a p:last-of-type{margin-bottom:0}
.mzai-a b{font-weight:800}
.mzai-a .mzai-src{font-size:10.5px;color:#9AA6B2;margin-top:8px;border-top:1px dashed #F1EADA;padding-top:7px;line-height:1.6}
.mzai-err .mzai-bub{background:#FFF4F2;border-color:#F7CFC7}
.mzai-err p{color:#B42318}
.mzai-wait{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#6B7790}
.mzai-dot{width:7px;height:7px;border-radius:50%;background:#F59E0B;animation:mzaiB 1s infinite}
.mzai-dot:nth-child(2){animation-delay:.15s}.mzai-dot:nth-child(3){animation-delay:.3s}
@keyframes mzaiB{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}
.mzai-a .mzai-bt{display:inline-block;font-size:10.5px;font-weight:800;color:#B45309;background:#FFF4E3;border:1px solid #F6E2BC;border-radius:999px;padding:4px 9px;margin-bottom:8px}

.mzai-inp{flex:none;display:flex;align-items:center;gap:6px;margin:0 16px 12px;background:#fff;border:1px solid #EFE7D5;border-radius:22px;padding:0 6px 0 12px;height:56px;box-shadow:0 8px 22px rgba(15,27,45,.08)}
.mzai-inp input{flex:1;border:0;background:none;font-family:inherit;font-size:14px;font-weight:600;color:#0F1B2D;padding:8px 4px 8px 0;min-width:0;text-align:right}
.mzai-inp input:focus{outline:none}
.mzai-inp input::placeholder{color:#A7A08F;font-weight:600}
.mzai-send{flex:none;width:40px;height:40px;border:0;border-radius:50%;background:#F59E0B;color:#0F1B2D;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(245,158,11,.38)}
.mzai-mic{flex:none;width:38px;height:38px;border:1px solid #F1EADA;border-radius:14px;background:#FBF7EC;color:#0F1B2D;display:flex;align-items:center;justify-content:center}
.mzai-mic svg{width:18px;height:18px}
.mzai-mic.rec{background:#FEE2E2;border-color:#F5B5B5;color:#B42318;animation:mzaiPulse 1.1s infinite}
@keyframes mzaiPulse{0%,100%{box-shadow:0 0 0 0 rgba(180,35,24,.28)}50%{box-shadow:0 0 0 6px rgba(180,35,24,0)}}
.mzai-rec{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:#B42318;flex:none}
.mzai-rec i{width:8px;height:8px;border-radius:50%;background:#DC2626;display:inline-block;animation:mzaiPulse 1.1s infinite}
.mzai-recbar{gap:10px}
.mzai-x{flex:none;width:32px;height:34px;border:0;background:none;color:#556070;font-size:17px;font-weight:400;line-height:1;display:flex;align-items:center;justify-content:center;font-family:inherit;padding:0}
.mzai-stop{flex:none;width:34px;height:34px;border:0;border-radius:50%;background:#DC2626;display:flex;align-items:center;justify-content:center}
.mzai-stop i{width:11px;height:11px;border-radius:2px;background:#fff;display:block}
.mzai-wave{flex:1;display:flex;align-items:center;justify-content:center;gap:3px;height:30px;direction:ltr;min-width:0;overflow:hidden}
.mzai-wave i{width:2px;flex:none;background:#0F1B2D;border-radius:1px;transition:height .09s linear}
.mzai-t{flex:none;font-size:12.5px;font-weight:800;color:#0F1B2D;font-variant-numeric:tabular-nums;min-width:30px;text-align:center}
.mzai-u .mzai-vc{font-size:11px;color:#AEB9CC;margin-inline-end:5px}
.mzai-send svg{width:18px;height:18px}
.mzai-send[disabled]{opacity:.5}
.mzai-setup{background:#fff;border:1px solid #E1E6EE;border-radius:18px;padding:14px;margin:2px 0 6px}
.mzai-setup b{font-size:14.5px;color:#0F1B2D}
.mzai-setup p{font-size:13px;color:#556070;line-height:1.7;margin:6px 0 10px}
.mzai-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;border-radius:12px;background:#0F1B2D;color:#fff;font-weight:700;font-size:13.5px;padding:11px 16px;font-family:inherit}
.mzai-btn.sec{background:#fff;color:#0F1B2D;border:1px solid #CBD3DF}
.mzai-btn.sm{padding:8px 12px;font-size:12.5px}
.mzai-list{margin-top:9px}
.mzai-item{display:flex;align-items:center;gap:8px;padding:10px 0;border-top:1px solid #F4EEE0;cursor:pointer}
.mzai-item:first-child{border-top:0}
.mzai-item .mzai-th{width:32px;height:32px;border-radius:10px;background:#F4EEE0;overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;color:#A7A08F}
.mzai-item .mzai-th img{width:100%;height:100%;object-fit:cover;display:block}
.mzai-item .mzai-it{flex:1;min-width:0}
.mzai-item .mzai-it b{display:block;font-size:13px;color:#0F1B2D;font-weight:800;line-height:1.35}
.mzai-item .mzai-it span{display:block;font-size:11.5px;color:#8A94A6;margin-top:3px}
.mzai-bdg{flex:none;font-size:11px;font-weight:800;border-radius:10px;padding:5px 8px;background:#FBE3E3;color:#B42318;white-space:nowrap}
.mzai-bdg.am{background:#FCEFD6;color:#B45309}
.mzai-rep{background:#FBF7EC;border:1px solid #F0E7D2;border-radius:14px;padding:12px;margin-top:10px}
.mzai-rep h4{font-size:13px;color:#0F1B2D;font-weight:800;line-height:1.5}
.mzai-rep .sub{font-size:11.5px;color:#8A94A6;margin-top:3px}
.mzai-rep .g{display:flex;gap:8px;margin-top:10px;direction:ltr}
.mzai-rep .g>div{flex:1;border-radius:12px;padding:10px 6px;text-align:center;background:#fff;border:1px solid #EFE7D5}
.mzai-rep .g b{display:block;font-size:18px;font-weight:900;color:#0F1B2D;line-height:1.2}
.mzai-rep .g span{display:block;font-size:10.5px;font-weight:700;color:#6B7790;margin-top:3px;white-space:nowrap}
.mzai-rep.mzai-wsum .g{direction:rtl}
.mzai-rep .g .o{background:#FFF4E3;border-color:#F6E2BC}.mzai-rep .g .i{background:#EDF9F1;border-color:#CDEBD8}
.mzai-rep .b{display:flex;gap:8px;margin-top:10px}
.mzai-rep .b button{flex:1;white-space:nowrap;padding:11px 8px;font-size:12.5px}
.mzai-pg{padding:0 0 20px}
.mzai-pg .card{margin:12px 16px}
.mzai-k{margin:0 16px 14px;background:#fff;border:1px solid #E1E6EE;border-radius:16px;padding:14px}
.mzai-k b{font-size:14.5px;color:#0F1B2D}
.mzai-k .st{font-size:12px;color:#556070;margin-top:4px}
.mzai-k input{width:100%;margin-top:10px;border:1px solid #CBD3DF;border-radius:10px;padding:11px 12px;font-size:13px;background:#fff;color:#0F1B2D;direction:ltr;text-align:left}
.mzai-k .row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.mzai-seg{display:flex;gap:8px;margin:0 16px 12px}
.mzai-seg button{flex:1;border:1px solid #CBD3DF;background:#fff;border-radius:14px;padding:13px 8px;font-size:13.5px;font-weight:700;color:#0F1B2D;font-family:inherit}
.mzai-seg button.on{background:#0F1B2D;color:#fff;border-color:#0F1B2D}
.mzai-doc{margin-top:10px;border:1px solid #E1E6EE;border-radius:14px;background:#FFFCF3;padding:12px}
.mzai-doc .h{font-size:13.5px;font-weight:800;color:#0F1B2D}
.mzai-doc .l{font-size:12px;color:#556070;margin-top:5px;line-height:1.6}
.mzai-doc button{width:100%;margin-top:10px}
.mzai-doc .n{font-size:10.5px;color:#8A94A6;margin-top:7px;text-align:center}
.mzai-warn{margin-top:8px;font-size:11px;color:#B45309;background:#FFF6E8;border:1px solid #F7E2B8;border-radius:10px;padding:6px 9px;line-height:1.6}
.mzai-st{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;color:#0F1B2D;padding:7px 0;border-top:1px solid #EEF1F6;line-height:1.55}
.mzai-st i{font-style:normal;font-weight:800;flex:none;width:12px;text-align:center}
.mzai-st.mzai-ok i{color:#15803D}.mzai-st.mzai-bad i{color:#B42318}.mzai-st.mzai-sk{color:#8A94A6}
.mzai-st em{display:block;font-style:normal;color:#B42318;font-size:11.5px;margin-top:2px}
.mzai-st em.g{color:#8A94A6}
.mzai-st-h{display:flex;flex-direction:column;gap:2px;margin-top:10px;padding-top:10px;border-top:1px solid #EEF1F6}
.mzai-st-h b{font-size:14.5px;color:#0F1B2D}.mzai-st-h span{font-size:11.5px;color:#556070}
.mzai-note{font-size:12px;color:#556070;line-height:1.8;margin:0 16px 14px;background:#FFFCF3;border:1px solid #F3E6C8;border-radius:14px;padding:12px}
`;

  function css() { if (document.getElementById('mzai-css')) return; const s = document.createElement('style'); s.id = 'mzai-css'; s.textContent = CSS; document.head.appendChild(s); }

  const IC = {
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l1.9 5.1 5.1 1.9-5.1 1.9L12 16.6l-1.9-5.1L5 9.6l5.1-1.9z"/><path d="M18.6 14.2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13"/><path d="M12 5l7 7-7 7"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>'
  };

  /* ================= صف «حسابي» ================= */
  M.acctRow = () => (css(), `<div class="mzai-row" onclick="MZAI.flOpen('full')">
<span class="mzai-ic">${IC.spark}</span>
<span class="mzai-tx"><span class="mzai-t">MAKHZAN AI<em class="mzai-new">جديد</em></span><span class="mzai-s">اسال عن رصيد أو حركة، أو اطلب تقرير</span></span>
<span class="mzai-ch">${IC.chev}</span></div>`);
  // الكارت ده موجود عشان الصف يترسم في حسابي (A.acctPage بيجمع الكروت بمفتاح الكلمة)
  M.settingsCard = () => (css(), `<div class=card><b>MAKHZAN AI</b><div class=sm style="margin:6px 0">مساعد بيقرا بيانات مخزنك ويجاوب بالأرقام.</div><button class="btn sm" onclick="MZAI.flOpen('full')">افتح MAKHZAN AI</button></div>`);

  /* ================= الشاشة ================= */
  M.go = function (h) {
    css();
    try {
      if (h && h[1] === 'settings') return M.settingsPage();
      // v613: مفيش عائم خلاص — الشاشة بتترسم هنا وبس.
      // قبل كده كان بينادي flOpen اللي بينادي الراوت اللي بينادي go تاني = لفّة لا نهائية،
      // فالضغطة على صف MAKHZAN AI مكانت بتعمل أي حاجة.
      return M.chatPage();
    } catch (x) {
      // أي عطل في الرسم بيطلع رسالة عربي، مش خطأ إنجليزي على شاشته
      return window.APP.setPage('<div class=top><h1>MAKHZAN AI</h1></div><div class=card><b>الشاشة ما فتحتش</b><div class=sm style="margin:6px 0 10px">حصلت مشكلة وأنا بقرا بيانات المخزن. جرّب تاني، ولو كررت ابعتلي صورة الشاشة.</div><button class="btn sm" onclick="MZAI.flOpen(\'full\')">جرّب تاني</button></div>', 'settings');
    }
  };

  function msgHtml(m, idx) {
    if (m.r === 'u') return `<div class="mzai-u">${m.voice ? '<span class="mzai-vc">🎤</span>' : ''}${e(m.t)}<span class="mzai-time">${e(m.ts || '')}</span></div>`;
    const av = `<span class="mzai-av">${IC.spark}</span>`;
    if (m.wait) return `<div class="mzai-a">${av}<div class="mzai-bub"><div class="mzai-wait"><span class="mzai-dot"></span><span class="mzai-dot"></span><span class="mzai-dot"></span><span>${e(m.t)}</span></div></div></div>`;
    const lines = String(m.t || '').split(/\n/).filter(x => x.trim() !== '');
    let body = m.brief ? `<div class="mzai-bt">بريف النهاردة${m.bd ? ' · ' + e(m.bd) : ''}</div>` : '';
    for (const ln of lines) {
      const s = ln.trim();
      if (/^[-•*]\s+/.test(s)) body += `<div class="mzai-li"><i>•</i><span>${fmtInline(s.replace(/^[-•*]\s+/, ''))}</span></div>`;
      else body += `<p>${fmtInline(s)}</p>`;
    }
    let wrn = (m.warn && m.warn.length) ? `<div class="mzai-warn">الرقم ده مش من بيانات المخزن: ${e(m.warn.join(' · '))}</div>` : '';
    if (m.warnN && m.warnN.length) wrn += `<div class="mzai-warn">الاسم ده مش من أصنافك: ${e(m.warnN.join(' · '))}</div>`;
    const lst = (m.list && m.list.length) ? `<div class="mzai-list">${m.list.map(x => `<div class="mzai-item" onclick="MZAI.nav('${x.kind === 'eq' ? '#/equip/' : '#/item/'}${e(x.id)}')"><span class="mzai-th">${thumb(x)}</span><span class="mzai-it"><b>${e(x.name)}</b><span>الرصيد <bdi dir="ltr">${e(String(x.net))}</bdi>${x.moved ? '' : ' · مفيش حركة داخلة'}</span></span><span class="mzai-bdg${x.net < 0 ? ' am' : ''}">${x.net < 0 ? 'تحت الصفر' : 'صفر'}</span></div>`).join('')}</div>` : '';
    const rep = m.rep ? reportCard(m.rep) : '';
    const dc = m.doc ? docCard(m.doc, idx) : '';
    const foot = m.err
      ? `<div class="row" style="margin-top:8px"><button class="mzai-btn sec sm" onclick="MZAI.retry()">جرّب تاني</button><button class="mzai-btn sec sm" onclick="MZAI.nav('#/ai/settings')">الإعدادات</button></div>`
      : (m.brief ? '' : `<div style="margin-top:6px"><span onclick="MZAI.fixOpen(${idx})" style="font-size:10.5px;color:#B9B2A2;text-decoration:underline;cursor:pointer">صحّح</span></div>`);
    return `<div class="mzai-a${m.err ? ' mzai-err' : ''}">${av}<div class="mzai-bub">${body}${lst}${rep}${dc}${wrn}<span class="mzai-time">${e(m.ts || '')}</span>${foot}</div></div>`;
  }
  function fmtInline(s) {
    let h = e(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    // الأرقام السالبة كانت بتطلع «4-» في العربي — بنعزلها باتجاه LTR
    h = h.replace(/(^|[\s(«\-])(-\d+(?:\.\d+)?)/g, '$1<bdi dir="ltr">$2</bdi>');
    return h;
  }
  function thumb(x) {
    try {
      if (x.kind === 'eq' && window.Equip && Equip.img) {
        const row = (St().equip || []).find(r => r && r.id === x.id);
        if (row) {
          const h = String(Equip.img(row) || '');
          // «لا توجد صورة» بتاعت الشاشة الكبيرة مش بتنفع في مربع 32px — بنحط الأيقونة بتاعتنا
          if (h && h.indexOf('eqn') < 0) return h;
        }
      }
    } catch (e) { }
    if (x.ph) return `<img class="ph" data-p="${e(x.ph)}">`;
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 9h16M9 4v16"/></svg>';
  }
  // كارت مسودة الإذن — الزرار بيفتح شاشة الإذن مليانة، ومفيش أي حفظ
  function docCard(d, idx) {
    if (!d) return '';
    // السريال بيظهر في الكارت كمان، عشان كني يشوف إنه دخل خانته قبل ما يفتح الإذن
    const names = (d.lines || []).slice(0, 3).map(l => e(l.name) + ' ×' + e(String(l.qty)) + (l.sn ? ' · SN ' + e(l.sn) : '')).join(' · ') + ((d.lines || []).length > 3 ? ' …' : '');
    return `<div class="mzai-doc"><div class="h">${e(d.typeAr)}${d.no ? ' رقم ' + e(String(d.no)) : ''}${d.site ? ' · ' + e(d.site) : ''} · ${e(String((d.lines || []).length))} بند</div>
<div class="l">${names}</div>
<button class="mzai-btn" onclick="MZAI.openDraft(${idx})">افتح الإذن للمراجعة</button>
<div class="n">مسودة مش محفوظة — الحفظ من شاشة الإذن بس</div></div>`;
  }
  M.openDraft = i => {
    const m = MSG[i]; if (!m || !m.doc) return;
    const d = m.doc;
    try { A.aiDraft(d.type, d.loc, d.lines, d.site, d.no); }
    catch (x) { try { window.APP.toast('مش قادر أفتح الإذن'); } catch (y) { } }
  };

  function reportCard(r) {
    if (!r) return '';
    const g = (v, l, c) => `<div class="${c || ''}"><b>${e(String(v))}</b><span>${e(l)}</span></div>`;
    if (r.kind === 'site') {
      return `<div class="mzai-rep"><h4>${e(r.title)}</h4><div class="sub">${e(r.sub)}</div>
<div class="g">${g(r.a, r.aL)}${g(r.b, r.bL, 'i')}${g(r.c, r.cL, 'o')}</div>
<div class="b"><button class="mzai-btn" onclick="MZAI.nav('${r.href}')">افتح الموقع</button><button class="mzai-btn sec" onclick="MZAI.nav('#/ext')">المخازن الخارجية</button></div></div>`;
    }
    return `<div class="mzai-rep"><h4>${e(r.title)}</h4><div class="sub">${e(r.sub)}</div>
<div class="g">${g(r.net, 'الرصيد')}${g(r.out, 'خارج', 'o')}${g(r.inn, 'داخل', 'i')}</div>
<div class="b"><button class="mzai-btn" onclick="MZAI.nav('${r.itemHref}')">كارت الصنف</button><button class="mzai-btn sec" onclick="MZAI.nav('#/report')">سجل الحركات</button></div></div>`;
  }

  // أول فتحة: ترحيب قصير + أرقام حقيقية من المخزن. مفيش اقتراحات جاهزة ولا كروت قوالب.
  function welcomeBlock() {
    let st = null;
    try {
      const f = briefFacts();
      const d = todayStr();
      let today = 0;
      try { today = (St().docs || []).filter(x => !x.deleted_at && String(x.doc_date || '').slice(0, 10) === d).length; } catch (x) { }
      st = { low: (f.low || []).length, neg: (f.neg || []).length, today: today };
    } catch (x) { st = null; }
    const g = st ? `<div class="mzai-rep mzai-wsum"><div class="g"><div class="${st.low ? 'o' : ''}"><b>${e(String(st.low))}</b><span>أصناف ناقصة</span></div><div><b>${e(String(st.today))}</b><span>أذون النهاردة</span></div><div><b>${e(String(st.neg))}</b><span>تحت الصفر</span></div></div></div>` : '';
    return `<div class="mzai-a"><span class="mzai-av">${IC.spark}</span><div class="mzai-bub"><p>أنا مخزني. اسألني أي حاجة عن المخزن — رصيد صنف، حركة، عهدة، أو خليني أقولك إيه اللي محتاج انتباه.</p>${g}</div></div>`;
  }

  M.chatPage = function () {
    css();
    const prov = M.provName();
    const keyOk = M.hasKey();
    const ready = dataReady();
    let body = '';
    if (M.offline()) body += `<div class="mzai-setup"><b>مفيش نت دلوقتي</b><p>MAKHZAN AI محتاج إنترنت وقت السؤال بس (الموديل سحابي). بيانات المخزن بتتقرا من على التليفون عادي، والشاشة هتشتغل أول ما النت يرجع.</p></div>`;
    if (!keyOk) body += `<div class="mzai-setup"><b>محتاج مفتاح ${prov} الأول</b><p>${M.prov() === 'openai' ? 'مفتاح OpenAI بيتحفظ على تليفونك لوحده، ومش بيدخل الكود ولا الريبو.' : 'Gemini مجاني وبيشتغل بنفس مفتاح «التعرف على الصور». حطه مرة واحدة على تليفونك.'}</p><button class="mzai-btn" onclick="MZAI.nav('#/ai/settings')">افتح الإعدادات وحط المفتاح</button></div>`;
    if (keyOk && !ready) body += `<div class="mzai-setup"><b>${LOADING ? 'بيحمّل بيانات المخزن…' : 'بيانات المخزن لسه ما وصلتش'}</b><p>${LOADING ? 'بقرا المخزن والمخازن الخارجية من التطبيق. استنى لحظة.' : 'مقدرتش أقرا بيانات المخزن. هحاول تاني لوحدي — أو اكتب سؤالك وأنا أستنى البيانات الأول.'}</p></div>`;
    if (!MSG.length && ready) body += welcomeBlock();
    body += '<div class="mzai-sp"></div>';
    MSG.forEach((m, i) => { body += msgHtml(m, i); });
    if (BUSY) body += `<div class="mzai-a"><span class="mzai-av">${IC.spark}</span><div class="mzai-bub"><div class="mzai-wait"><span class="mzai-dot"></span><span class="mzai-dot"></span><span class="mzai-dot"></span><span>بيدور في المخزن…</span></div></div></div>`;

    // v597: نفس المحتوى بيترسم في مكانين — الشاشة القديمة (لو اتفتحت بالرابط) أو البانل العائم
    const mzHd = `<div class="mzai-hd"><div class="mzai-logo">${IC.spark}</div>
<div class="mzai-tt"><h1>MAKHZAN AI</h1><span><i class="mzai-on${M.offline() ? ' off' : ''}"></i>${M.offline() ? 'مفيش نت دلوقتي' : 'مساعد المخزن · متصل'}</span></div>
<button class="mzai-gear" onclick="MZAI.nav('#/ai/settings')" aria-label="إعدادات">${IC.gear}</button></div>`;
    const mzBar = REC.mode ? recBar() : inpBar();
    const html = `<div class="mzai">${mzHd}<div class="mzai-msgs" id="mzai-msgs">${body}</div>${mzBar}</div>`;
    // الكتابة مش بتضيع مع أي إعادة رسم: بناخد النص والتركيز قبل الرسم ونرجّعهم بعده
    const oldInp = document.getElementById('mzq');
    const hadFocus = !!(oldInp && document.activeElement === oldInp);
    const draft = oldInp ? oldInp.value : (M._draft || '');
    M._draft = draft;
    if (flOpen()) M.flMount(body, mzBar); else window.APP.setPage(html, 'settings');
    const ni = document.getElementById('mzq');
    if (ni) {
      if (draft) ni.value = draft;
      if (hadFocus) { try { ni.focus({ preventScroll: true }); ni.setSelectionRange(ni.value.length, ni.value.length); } catch (x) { } }
    }
    const box = document.getElementById('mzai-msgs');
    if (box) box.scrollTop = box.scrollHeight;
    // الشاشة بتحمّل بياناتها بنفسها أول ما تتفتح (equipment + items + أذون + بنود + المخازن الخارجية)
    if (!ready && !M._ensuring && Date.now() - LOADED_AT > 8000) {
      M._ensuring = true;
      ensureData().then(() => {
        M._ensuring = false;
        if (flOpen() || document.querySelector('.mzai')) M.chatPage();
      }).catch(() => { M._ensuring = false; });
    }
  };

  /* ================= إدخال صوتي ================= */
  // المايك بيسجل على التليفون، والصوت بيتحول WAV (عشان جوجل تقبله في كل الأجهزة)
  // وبعدها بيتحول نص عند جوجل، والنص بيدخل نفس مسار السؤال العادي بكل قواعده.
  // v539: شريط تسجيل زي واتساب — مفيش إرسال تلقائي، الإرسال بس بضغطة السهم
  const MIC = { MIN_MS: 800, WAVE: 22 };
  const REC = { rec: null, chunks: [], t0: 0, timer: null, stream: null, busy: false, mode: '', blob: null, mime: '', dur: 0, discard: false, sendAfter: false, prep: null, txt: '' };
  const WAVE = { ac: null, src: null, an: null, buf: null, tick: null };
  const MAXSEC = 60;
  const recTime = () => { const s0 = Math.floor((Date.now() - REC.t0) / 1000); return Math.floor(s0 / 60) + ':' + String(s0 % 60).padStart(2, '0'); };
  function recStopTracks() { try { (REC.stream || []).getTracks().forEach(t => t.stop()); } catch (x) { } REC.stream = null; }
  // v539: الموجة بتتحرك من صوت المايك الحقيقي (تحليل RMS) — للعرض بس، مش بتوقف التسجيل
  function waveStop() {
    try { if (WAVE.tick) clearInterval(WAVE.tick); } catch (x) { }
    WAVE.tick = null;
    try { if (WAVE.ac && WAVE.ac.close) WAVE.ac.close(); } catch (x) { }
    WAVE.ac = null; WAVE.src = null; WAVE.an = null; WAVE.buf = null;
  }
  function waveStart(stream) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      WAVE.ac = new AC();
      WAVE.src = WAVE.ac.createMediaStreamSource(stream);
      WAVE.an = WAVE.ac.createAnalyser();
      WAVE.an.fftSize = 512; WAVE.an.smoothingTimeConstant = 0.6;
      WAVE.src.connect(WAVE.an);
      WAVE.buf = new Float32Array(WAVE.an.fftSize);
      try { if (WAVE.ac.state === 'suspended') WAVE.ac.resume(); } catch (x) { }
      WAVE.tick = setInterval(() => {
        if (REC.mode !== 'rec') { waveStop(); return; }
        let rms = 0;
        try {
          WAVE.an.getFloatTimeDomainData(WAVE.buf);
          let sum = 0;
          for (let i = 0; i < WAVE.buf.length; i++) sum += WAVE.buf[i] * WAVE.buf[i];
          rms = Math.sqrt(sum / WAVE.buf.length);
        } catch (x) { return; }
        const el = document.getElementById('mzwave'); if (!el) return;
        const bars = el.children;
        const lvl = Math.min(1, rms * 7);
        const ph = Date.now() / 190;
        for (let i = 0; i < bars.length; i++) {
          const base = 0.26 + Math.abs(Math.sin(ph + i * 0.7)) * 0.5;
          const h = Math.max(0.12, Math.min(1, base * (0.62 + lvl * 0.75)));
          bars[i].style.height = Math.round(4 + h * 22) + 'px';
        }
      }, 100);
    } catch (x) { }
  }
  const fmtDur = ms => { const t = Math.max(0, Math.round(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  // شريط الكتابة: الإرسال والمايك على اليمين، والخانة على الشمال
  function inpBar() {
    return `<div class="mzai-inp"><button class="mzai-send" onclick="MZAI.send()" aria-label="ابعت">` + IC.send + `</button><button class="mzai-mic" onclick="MZAI.mic()" aria-label="مايك">` + IC.mic + `</button><input id="mzq" placeholder="اكتب رسالتك…" autocomplete="off" enterkeyhint="send" oninput="MZAI._draft=this.value" onkeydown="if(event.key==='Enter'){event.preventDefault();MZAI.send()}"></div>`;
  }
  // الشريط اللي بيظهر مكان الكتابة وقت التسجيل / بعد الوقف
  function recBar() {
    const on = REC.mode === 'rec';
    let bars = '';
    for (let i = 0; i < MIC.WAVE; i++) bars += '<i style="height:' + (18 + ((i * 37) % 55)) + '%"></i>';
    return '<div class="mzai-inp mzai-recbar">' +
      '<button class="mzai-x" onclick="MZAI.micCancel()" aria-label="إلغاء التسجيل">✕</button>' +
      (on ? '<button class="mzai-stop" onclick="MZAI.micStop()" aria-label="وقف التسجيل"><i></i></button>' : '') +
      '<div class="mzai-wave" id="mzwave">' + bars + '</div>' +
      '<span class="mzai-t" id="mzrect">' + (on ? recTime() : fmtDur(REC.dur)) + '</span>' +
      '<button class="mzai-send" onclick="MZAI.micSend()" aria-label="ابعت التسجيل">' + IC.send + '</button></div>';
  }
  async function wavB64(blob) {
    const ab = await blob.arrayBuffer();
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    let buf;
    try { buf = await ctx.decodeAudioData(ab); } catch (x) { try { ctx.close(); } catch (y) { } throw new Error('التسجيل مش مفهوم — جرّب تاني'); }
    try { ctx.close(); } catch (x) { }
    const sr = 16000, ch = buf.numberOfChannels;
    const len = Math.max(1, Math.floor(buf.length * sr / buf.sampleRate));
    const chans = []; for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
    const pcm = new Int16Array(len);
    for (let i = 0; i < len; i++) {
      const t = i * buf.sampleRate / sr, i0 = Math.floor(t), i1 = Math.min(i0 + 1, buf.length - 1), f = t - i0;
      let v = 0; for (let c = 0; c < ch; c++) v += chans[c][i0] * (1 - f) + chans[c][i1] * f;
      v = v / ch;
      pcm[i] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
    }
    const out = new Uint8Array(44 + pcm.length * 2), v2 = new DataView(out.buffer);
    const w = (o, str) => { for (let i = 0; i < str.length; i++) v2.setUint8(o + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); v2.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    v2.setUint32(16, 16, true); v2.setUint16(20, 1, true); v2.setUint16(22, 1, true); v2.setUint32(24, sr, true);
    v2.setUint32(28, sr * 2, true); v2.setUint16(32, 2, true); v2.setUint16(34, 16, true); w(36, 'data'); v2.setUint32(40, pcm.length * 2, true);
    out.set(new Uint8Array(pcm.buffer), 44);
    let str = ''; const CH = 0x8000;
    for (let i = 0; i < out.length; i += CH) str += String.fromCharCode.apply(null, out.subarray(i, i + CH));
    return btoa(str);
  }
  // v539: تحويل الصوت لنص — بيتشغل في الخلفية أول ما يوقف التسجيل عشان الإرسال يبقى سريع
  async function transcribe(blob) {
    const b64 = await wavB64(blob);
    const v = VIS();
    if (!v || !v.chatAudio) throw new Error('محرك الصوت لسه بيحمّل. جرّب تاني.');
    const txt = await v.chatAudio('انت بتحول كلام كني المصري العامي لمكتوب عربي بس. اكتب اللي اتقال حرفيًا من غير أي تعليق ولا شرح. الكلام مصري عامي (بقولك · عايز · اعمل لي · يعني) وفيه مصطلحات المخزن: إذن دخول · صرف · مرتجع · عهدة · أمر شراء · سريال · فلانشة · بريشر ترانسميتر · مخزن خارجي · نسر 1 · نسر 2 · نسر 3 · صقر · كينيا · رصيد · جرد. اكتب الأرقام بالأرقام (خمسمية = 500 · تلاتة = 3). لو مش سامع كلام واضح ارجع بنص فاضي.', b64, 'audio/wav');
    const q = String(txt || '').replace(/^["'«»\s]+|["'«»\s]+$/g, '').trim();
    if (!q) throw new Error('مس معايا كلام في التسجيل — اتكلم أقرب للمايك وجرّب تاني');
    return q;
  }
  // الإرسال — بيتنادى بس لما يدوس السهم
  async function recSend() {
    if (REC.busy || !REC.blob) return;
    const blob = REC.blob, prep = REC.prep, ready = REC.txt;
    REC.blob = null; REC.mode = ''; REC.dur = 0; REC.prep = null; REC.txt = '';
    REC.busy = true;
    if (!ready) { MSG.push({ r: 'a', t: 'بسمع التسجيل…', ts: nowTime(), wait: true }); saveMsgs(); M.chatPage(); }
    try {
      const q = ready || (prep ? await prep : await transcribe(blob));
      MSG = MSG.filter(m => !m.wait);
      MSG.push({ r: 'u', t: q, ts: nowTime(), voice: true });
      saveMsgs();
      REC.busy = false;
      M.ask(q);
      return;
    } catch (x) {
      MSG = MSG.filter(m => !m.wait);
      MSG.push({ r: 'a', t: String((x && x.message) || 'التسجيل مش مفهوم — جرّب تاني'), ts: nowTime(), err: true });
      saveMsgs(); M.chatPage();
    }
    REC.busy = false;
  }
  M.mic = async function () {
    if (REC.busy) return;
    if (REC.mode) return;                 // v539: أثناء التسجيل أو بعده المايك مالوش لازمة
    if (!M.hasKey()) { MSG.push({ r: 'a', t: 'مفيش مفتاح ' + M.provName() + ' على الجهاز. حطه من الإعدادات الأول.', ts: nowTime(), err: true }); saveMsgs(); M.chatPage(); return; }
    if (M.offline()) { MSG.push({ r: 'a', t: 'المايك بيسجل عادي، بس النداء محتاج نت. رجّع النت وجرّب تاني.', ts: nowTime(), err: true }); saveMsgs(); M.chatPage(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      MSG.push({ r: 'a', t: 'المتصفح ده مش بيدعم التسجيل. افتح التطبيق من كروم أو سفاري.', ts: nowTime(), err: true }); saveMsgs(); M.chatPage(); return;
    }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (x) {
      const denied = /NotAllowed|Permission|Security/i.test(String((x && (x.name || x.message)) || ''));
      // جوه تطبيق الأندرويد (Capacitor/WebView): الرسالة لازم تقول إعدادات التطبيق، مش المتصفح
      let inApp = false;
      try { inApp = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) || /; wv\)/.test(String(navigator.userAgent || '')); } catch (e) { }
      MSG.push({ r: 'a', t: denied
        ? (inApp
          ? 'المايك مش مسموح للتطبيق. افتح إعدادات التليفون ← التطبيقات ← MAKHZAN ← الأذونات ← الميكروفون واسمح، وبعدها جرّب تاني. ولو «الميكروفون» مش موجود في القايمة خالص، يبقى التطبيق نفسه محتاج تحديث.'
          : 'المايك مرفوض من المتصفح. افتح إعدادات المتصفح (أو إعدادات التليفون) واسمح للموقع بالمايك، وبعدها جرّب تاني.')
        : 'مش قادر أفتح المايك. اتأكد إن مفيش تطبيق تاني بيستخدمه وجرّب تاني.', ts: nowTime(), err: true });
      saveMsgs(); M.chatPage(); return;
    }
    REC.stream = stream; REC.chunks = []; REC.t0 = Date.now();
    REC.discard = false; REC.sendAfter = false; REC.blob = null; REC.dur = 0;
    let mime = '';
    ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].some(m => { if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) { mime = m; return true; } return false; });
    let mr;
    try { mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
    catch (x) { recStopTracks(); MSG.push({ r: 'a', t: 'التسجيل مش شغال على المتصفح ده. جرّب من كروم.', ts: nowTime(), err: true }); saveMsgs(); M.chatPage(); return; }
    mr.ondataavailable = e => { if (e.data && e.data.size) REC.chunks.push(e.data); };
    mr.onstop = () => {
      clearInterval(REC.timer); REC.timer = null;
      waveStop();
      const dur = Date.now() - REC.t0;
      recStopTracks(); REC.rec = null;
      const blob = new Blob(REC.chunks, { type: mime || 'audio/webm' });
      REC.chunks = [];
      const discard = REC.discard, sendAfter = REC.sendAfter;
      REC.discard = false; REC.sendAfter = false;
      // X: مسح التسجيل خلاص
      if (discard) { REC.mode = ''; REC.blob = null; REC.dur = 0; M.chatPage(); return; }
      // قصير أوي أو فاضي: مفيش حاجة تتبعت
      if (!blob.size || dur < MIC.MIN_MS) {
        REC.mode = ''; REC.blob = null; REC.dur = 0;
        MSG.push({ r: 'a', t: 'التسجيل قصير أوي — دوس المايك واتكلم شوية.', ts: nowTime(), err: true });
        saveMsgs(); M.chatPage(); return;
      }
      if (blob.size > 8 * 1024 * 1024) {
        REC.mode = ''; REC.blob = null; REC.dur = 0;
        MSG.push({ r: 'a', t: 'التسجيل كبير أوي — خليه أقل من دقيقة وجرّب تاني.', ts: nowTime(), err: true });
        saveMsgs(); M.chatPage(); return;
      }
      REC.blob = blob; REC.mime = mime || 'audio/webm'; REC.dur = dur;
      if (sendAfter) { recSend(); return; }   // السهم اتضغط وهو بيسجل
      REC.mode = 'ready';                     // وقف من غير إرسال: التسجيل مستني في الشريط
      REC.txt = ''; REC.prep = null;
      M.chatPage();
      // نبدأ التحويل بدل ما نستنى: أول ما يدوس السهم النص يبقى جاهز
      REC.prep = transcribe(blob).then(t => { REC.txt = t; return t; });
      try { REC.prep.catch(() => { }); } catch (x) { }
    };
    try { mr.start(); } catch (x) { recStopTracks(); MSG.push({ r: 'a', t: 'التسجيل مش شغال — جرّب تاني.', ts: nowTime(), err: true }); saveMsgs(); M.chatPage(); return; }
    REC.rec = mr; REC.mode = 'rec';
    waveStart(stream);
    REC.timer = setInterval(() => {
      const el = document.getElementById('mzrect'); if (el && REC.mode === 'rec') el.textContent = recTime();
      if (Date.now() - REC.t0 > MAXSEC * 1000) M.micStop();
    }, 400);
    M.chatPage();
  };
  // المربع الأحمر: يوقف التسجيل ويسيبه في الشريط، مش بيبعت
  M.micStop = function () {
    if (REC.mode !== 'rec' || !REC.rec) return;
    REC.discard = false; REC.sendAfter = false;
    try { REC.rec.stop(); } catch (x) { }
  };
  // X: يلغي ويمسح التسجيل
  M.micCancel = function () {
    if (REC.mode === 'rec' && REC.rec) { REC.discard = true; try { REC.rec.stop(); } catch (x) { } return; }
    REC.mode = ''; REC.blob = null; REC.dur = 0;
    M.chatPage();
  };
  // السهم: يبعت (لو لسه بيسجل بيوقف ويبعت، لو واقف بيبعت اللي متسجل)
  M.micSend = function () {
    if (REC.mode === 'rec' && REC.rec) { REC.sendAfter = true; try { REC.rec.stop(); } catch (x) { } return; }
    if (REC.mode === 'ready') recSend();
  };

  M.askQuick = function (t) { const i = document.getElementById('mzq'); if (i) i.value = t; M.send(); };
  M.retry = function () {
    const last = MSG.filter(m => m.r === 'u').slice(-1)[0];
    if (!last) return;
    MSG = MSG.filter(m => !(m.r === 'a' && m.err));
    saveMsgs(); M.ask(last.t);
  };
  M.send = function () {
    const i = document.getElementById('mzq'); if (!i) return;
    const t = String(i.value || '').trim();
    if (!t) return;
    i.value = ''; M._draft = '';
    MSG.push({ r: 'u', t: t, ts: nowTime() });
    saveMsgs();
    M.ask(t);
  };

  /* ================= أوامر التنفيذ العامة ================= */
  // كني طلب «يعمل كل حاجة»: أي أمر ليه فعل واضح في التطبيق بيتنفذ هنا بالكود —
  // بنفتح الشاشة أو بنعبّي الإذن المفتوح، والحفظ بس هو اللي بضغطته.
  function findExt(name, site) {
    const key = U.norm(String(name || '').replace(/["'«»]/g, '').trim());
    if (!key) return null;
    const all = extRaw().items || [];
    const pool = site ? all.filter(x => U.norm(String(x.site || '')).indexOf(U.norm(site)) >= 0) : all;
    let best = null, bestSc = 0;
    for (const x of (pool.length ? pool : all)) {
      const nm = U.norm(String(x.name_ar || x.name_en || ''));
      if (!nm) continue;
      let sc = 0;
      if (nm === key) sc = 5;
      else if (nm.indexOf(key) >= 0) sc = 4;
      else if (key.indexOf(nm) >= 0) sc = 3;
      else { let b = 0; nm.split(/\s+/).forEach(w => { const s2 = triSim(key, w); if (s2 > b) b = s2; }); if (b >= 0.45) sc = 2; }
      if (sc > bestSc) { bestSc = sc; best = x; }
    }
    return bestSc >= 2 ? best : null;
  }

  function act(q) {
    try {
      const raw = String(q || ''), t = U.norm(raw);
      const words = t.split(/\s+/).filter(Boolean);
      // ١) فتح شاشة
      const SCREENS = [
        [/جرد/, '#/jard', 'الجرد'],
        [/سجل الحركات|تقرير الحركة|تقرير المخزن/, '#/report', 'سجل الحركات'],
        [/العهد[ةه]?|المتأخر[ةه]/, '#/overdue', 'العهدة'],
        [/الاذون|العمليات/, '#/docs', 'الأذون'],
        [/الرفوف/, '#/shelves', 'الرفوف'],
        [/الاشكال|بالشكل/, '#/shapes', 'بالشكل'],
        [/الخارجي|المخازن الخارجية/, '#/ext', 'الخارجي'],
        [/المخزن الرئيسي|تبويب المخزن/, '#/items', 'المخزن'],
        [/الرئيسي[ةه]|تبويب الرئيسي/, '#/home', 'الرئيسية'],
        [/حسابي|الاعدادات|الضبط/, '#/settings', 'حسابي'],
      ];
      const openVerb = /(افتح|افتحلي|وريني|روح|خدني|اعرض|عرض|وديني|يلا بينا|ادخل)/.test(t);
      // v596: «افتح رف A-1» بيفتح شاشة الرف نفسه، مش قايمة الرفوف
      const shm = t.match(/(?:افتح|افتحلي|وريني|اعرض)\s+(?:ال)?رف\s+([^\s]+)/);
      if (shm) {
        const want = U.norm(shm[1]);
        const code = Object.keys(shfMap()).find(k => U.norm(k) === want) || '';
        if (code) { M.nav('#/shelf/' + encodeURIComponent(code)); return { text: 'تمام يا كني، فتحتلك رف ' + code + '.' }; }
      }
      if (openVerb || words.length <= 2) {
        for (const sc of SCREENS) if (sc[0].test(t)) { M.nav(sc[1]); return { text: 'تمام يا كني، فتحتلك ' + sc[2] + '.' }; }
      }
      // ٢) استلام/صرف كمية في الخارجي
      if (/خارجي|نسر|صقر|كينيا/.test(t)) {
        const mv = t.match(/(استلم|استلام|صرف|اصرف|اخرج)\s*(\d{1,4})?\s*(?:من\s+)?(.+?)(?:\s+(?:في|فى|على)\s+(.+))?$/);
        if (mv) {
          const dir = /صرف|اصرف|اخرج/.test(mv[1]) ? 'delivery' : 'entry';
          const qn = Math.max(1, parseInt(mv[2], 10) || 1);
          const it = findExt(mv[3], (mv[4] || '').trim());
          if (it) {
            A.exMoveId(it.id, dir, qn);
            return { text: 'تمام يا كني، فتحتلك ' + (dir === 'delivery' ? 'صرف' : 'استلام') + ' ' + String(it.name_ar || it.name_en || '') + ' بكيمة ' + qn + '. راجعها واحفظ.' };
          }
        }
      }
      // ٣) تعديل بيانات معدة خارجية
      if (/بيانات/.test(t) && /(عدل|عدّل|غير|غيّر)/.test(t)) {
        const nm = t.replace(/(عدل|عدّل|غير|غيّر|بيانات|البيانات|معدة|المعدة|صنف|الصنف|الاسم|اسم|الرف|رف|الوصف|وصف|العدد|عدد|السيريال|سيريال)/g, ' ').trim();
        const it = findExt(nm, '');
        if (it) { A.exItemEdit(it.id); return { text: 'تمام يا كني، فتحتلك بيانات ' + String(it.name_ar || it.name_en || '') + '. قولي اللي يتغيّر وأنا أعدّله.' }; }
      }
      // ٤) بند في الإذن المفتوح: إضافة / حذف / كمية
      const add = t.match(/(?:ضيف|اضف|حط|زود)\s+(?:بند\s+)?(\d{1,3})?\s*(.+)$/);
      if (add && !/موقع|اذن/.test(t)) {
        const mt = matchCatalog(add[2].trim(), 1);
        if (mt.length && mt[0].sc >= 3) {
          const r = A.aiLine('add', mt[0].c.name, parseInt(add[1], 10) || qtyInQ(raw, []));
          if (r && r.ok) return { text: 'تمام يا كني، ضفت ' + mt[0].c.name + ' ×' + r.qty + ' في الإذن. راجعه واحفظ.' };
          return { text: 'محتاج إذن مفتوح يا كني — قولي «اعمل إذن دخول» وأنا أفتحه.' };
        }
      }
      const nameOf = v => { try { const mt = matchCatalog(v, 1); return (mt.length && mt[0].sc >= 3) ? mt[0].c.name : v; } catch (x) { return v; } };
      const del = t.match(/(?:شيل|امسح|احذف|الغي)\s+(?:بند\s+)?(.+)$/);
      if (del && !/صنف|معد[ةه]|اذن/.test(t)) {
        const r = A.aiLine('del', nameOf(del[1].trim()), 0);
        if (r && r.ok) return { text: 'تمام يا كني، شلت ' + String(r.name || '') + ' من الإذن.' };
        if (r && !r.ok && r.why === 'مفيش إذن مفتوح') return { text: 'مفيش إذن مفتوح يا كني — قولي «اعمل إذن» الأول.' };
      }
      const qm = t.match(/(?:خلي|عدل|غير)\s*(?:كمي[ةه]|عدد)\s+(.+?)\s*(?:=|تبقى|يبقى|لـ|ل|الى)?\s*(\d{1,3})\s*$/);
      if (qm) {
        const r = A.aiLine('qty', nameOf(qm[1].trim()), parseInt(qm[2], 10));
        if (r && r.ok) return { text: 'تمام يا كني، خليت كمية ' + String(r.name || '') + ' = ' + r.qty + '.' };
      }
      // ٥) فتح كارت صنف
      const op = t.match(/(?:افتح|وريني|اعرض|هات|فين|دور\s*علي|دور\s*على)\s*(?:كارت|كارت\s*صنف|صنف|معد[ةه])?\s*(.+)$/);
      if (op) {
        const mt = matchCatalog(op[1], 1);
        if (mt.length && mt[0].sc >= 3) {
          const c = mt[0].c, st = statsOf(c.row);
          M.nav((c.kind === 'eq' ? '#/equip/' : '#/item/') + c.id);
          return { text: 'تمام يا كني، فتحت كارت ' + c.name + (st ? ' — رصيده ' + st.net : '') + '.' };
        }
      }
    } catch (x) { }
    return null;
  }

  // لو كني جاوب بكلمة نوع الإذن بعد سؤال التوضيح، نركّبها على طلبه الأصلي.
  // مثال: «اعمل الإذن رقم 585» ثم «دخول» = «اعمل الإذن رقم 585 دخول».
  // v543: كل الأنواع التسعة + الخارجي، والربط بعلامة clar على رسالة المساعد بدل مطابقة الجملة بالحرف
  const CLAR_DOC = /(اذن|إذن)\s*(ايه|إيه)|نوع\s*(ال)?(اذن|إذن)|صرف ولا دخول ولا مرتجع/;
  function isDocClar(t) { return CLAR_DOC.test(U.norm(String(t || ''))); }
  // إجابة نوع لوحدها: ١–٢ كلمة، من غير أي أرقام
  function typeOnlyAnswer(q) {
    const raw = String(q || '').trim();
    if (!raw || /\d/.test(raw)) return '';
    const t = U.norm(raw);
    const w = t.split(/\s+/).filter(Boolean);
    if (!w.length || w.length > 2) return '';
    return docTypeFromQ(t) || '';
  }
  // آخر رسالة للمساعد + هل هي سؤال توضيح نوع إذن
  function lastAI() {
    for (let i = MSG.length - 2; i >= 0; i--) if (MSG[i] && MSG[i].r === 'a' && MSG[i].t) return { i: i, m: MSG[i] };
    return null;
  }
  function clarOriginal(A) {
    if (A && A.pend) return A.pend;
    const ai = A ? MSG.indexOf(A) : -1;
    if (ai < 0) return '';
    for (let j = ai - 1; j >= 0; j--) {
      if (MSG[j] && MSG[j].r === 'u' && MSG[j].t) return prepQ(MSG[j].t) || String(MSG[j].t);
    }
    return '';
  }
  function isDocAsk(orig) {
    if (!orig) return false;
    return docIntent(orig) || /(?:اعمل|اعملي|افتح|جهز|عايز|محتاج).*(?:اذن|إذن)/.test(U.norm(orig));
  }
  // «تسليم» لوحدها ملتبسة: تسليم موقع ولا إذن تسليم (صرف مخزن)؟ — بنسأل بدل ما نخمّن
  function docClarAmbiguous(q) {
    try {
      if (U.norm(String(q || '')).trim() !== 'تسليم') return '';
      const L = lastAI(); if (!L) return '';
      if (!(L.m.clar === true || isDocClar(L.m.t))) return '';
      const orig = clarOriginal(L.m);
      return isDocAsk(orig) ? orig : '';
    } catch (x) { return ''; }
  }
  function docClarificationReply(q) {
    try {
      const L = lastAI(); if (!L) return '';
      if (!(L.m.clar === true || isDocClar(L.m.t))) return '';
      const orig = clarOriginal(L.m);
      if (!isDocAsk(orig)) return '';
      const tp = typeOnlyAnswer(q);
      if (tp && U.norm(String(q || '')).trim() !== 'تسليم') return orig + ' ' + String(q || '').trim();
      // رد على سؤال «تسليم موقع ولا إذن تسليم؟»
      if (L.m.pend) {
        const t = U.norm(String(q || '')).trim();
        if (/^(موقع|موقع بس|تسليم موقع|الموقع)$/.test(t)) return orig + ' تسليم موقع';
        if (/^(مخزن|صرف|اذن تسليم|تسليم مخزن|المخزن)$/.test(t)) return orig + ' صرف';
      }
    } catch (x) { }
    return '';
  }

  M.ask = async function (q) {
    q = prepQ(q) || q;   // v542: كلامه العامي بيتظبط قبل أي فهم
    // v543: «تسليم» لوحدها بعد سؤال نوع الإذن — بنسأل أنهي تسليم بدل ما نخمّن
    const ambDoc = docClarAmbiguous(q);
    if (ambDoc) {
      MSG.push({ r: 'a', t: 'يا كني، تسليم موقع ولا إذن تسليم (صرف مخزن)؟', ts: nowTime(), clar: true, pend: ambDoc });
      saveMsgs(); M.chatPage(); return;
    }
    const continuedDoc = docClarificationReply(q);
    if (continuedDoc) q = continuedDoc;
    if (BUSY) return;
    BUSY = true; M._resetCache(); BRIEF.fresh = false;
    M.chatPage();
    let answer = '', src = '', rep = null, err = false, AUDIT = [], AUDITN = [], DOCPLAN = null, DOCPLAN_CARD = null, ACTR = null;
    let facts = '', INVENTED = [];
    PERMIT_TOUCHED = false; PENDDOC = null; PENDOPEN = null;
    const facts0 = () => { try { return snapshot(q); } catch (x) { return ''; } };
    // v555: لفة الموديل (أدوات) + حارس الأرقام + تقصير الرد — مكان واحد للأسئلة وطلبات الإنشاء
    const runLoop = async (create) => {
      const rr = await aiRun(q, create);
      M._lastRun = rr;   // للتشخيص والاختبار
      facts = rr.facts || '';
      answer = String(rr.answer || '');
      try {
        const cut = TRUNC || !!(VIS() && VIS().lastTrunc);
        if (cut && answer && answer.length > 40) {
          const more = await askModel(AISYS, (facts ? 'نتائج الأدوات:\n' + facts + '\n\n' : '') +
            'الرد اللي كتبته اتقطع:\n' + answer + '\n\nكمّل من آخر كلمة بالظبط، من غير ما تعيد أي حاجة، وبنفس الأرقام اللي في النتائج بس.');
          const mo = jsonOf(more);
          const mtx = (mo && typeof mo.answer === 'string') ? mo.answer : String(more || '');
          if (mtx.trim()) answer = answer.replace(/\s+$/, '') + ' ' + mtx.trim();
        }
      } catch (x) { }
      const badN = facts ? auditNumbers(answer, facts, q) : [];
      if (badN.length) { const g = stripBad(answer, badN); answer = g.text; INVENTED = badN; }
      // سؤال توضيح من askUser بيتعرض زي ما هو (مفيش قص لسؤال واحد)
      answer = rr.ask ? String(answer || '').trim() : shapeAnswer(answer, q);
      if (PENDDOC) { DOCPLAN = PENDDOC; PENDDOC = null; }
      if (PENDOPEN) { const op = PENDOPEN; PENDOPEN = null; try { M.nav('#/doc/' + op.id); } catch (x) { } }
      return rr;
    };
    try {
      // ١) البيانات الأول: ممنوع أي رد قبل ما الكتالوج يبقى فيه صفوف
      if (!dataReady() || !(St().docs || []).length) { M.chatPage(); await ensureData(); }
      if (!dataReady()) throw new Error('مقدرتش أقرا المخزن من على الجهاز (' + countsLine() + '). افتح تبويب «المخزن» مرة والتطبيق على النت، وبعدها جرّب تاني.');
      const s = St(), ES0 = extSites();
      // سطر المصدر: الأعداد الحقيقية اللي اتقرت فعلًا (لو طلعت صفر يبقى فيه مشكلة تتحل، مش تتخفي)
      // v537: السطر كان طويل ومليان تفاصيل تقنية (equip/items/cache) وشكله بيوحي بكود قديم
      src = 'المصدر: بيانات التطبيق · ' + plural(eqCount(), 'معدة', 'معدة') + ' · ' +
            plural(ES0.list.length, 'موقع', 'مواقع') + ' · ' +
            plural((s.docs || []).length, 'إذن', 'أذون') + ' · ' + nowTime();
      if (!M.hasKey()) throw new Error('مفيش مفتاح ' + M.provName() + ' على الجهاز. حطه من الإعدادات.');
      // v561: متابعة السؤال — «أيوه» أو «دخول» بعد «إذن رقم 500» بيكمّلوا بنفس الرقم
      else if (pendGo(q)) {
        const pg = pendGo(q);
        if (!pg.type) {
          answer = 'إذن إيه؟ دخول ولا صرف ولا مرتجع؟ (رقم ' + pg.no + ')';
          facts = JSON.stringify({ doc_no: pg.no, need: 'type' });
          PENDNO = { no: pg.no, at: Date.now() };
        } else {
          let res = null;
          try { M._lastCmd = { pend: pg, lines: docCmdLines(q) }; } catch (x) { }
          try { res = toolBuildPermit({ type: pg.type, no: pg.no, lines: docCmdLines(q) }, q); } catch (x) { res = null; }
          const rep = res ? docCmdReply(res) : '';
          if (rep) {
            answer = rep; facts = JSON.stringify(res);
            if (PENDDOC) { DOCPLAN = PENDDOC; PENDDOC = null; }
            if (PENDOPEN) { const op = PENDOPEN; PENDOPEN = null; try { M.nav('#/doc/' + op.id); } catch (x) { } }
          }
        }
      }
      // v571: «اعمل الإذن» بعد سؤال توضيح — بيكمّل بنفس الرقم (أو يعيد نفس السؤال لو البند لسه غامض)
      else if (pendConfirm(q)) {
        const pc = pendConfirm(q);
        let res = null;
        try { M._lastCmd = { confirm: pc }; } catch (x) { }
        try { res = toolBuildPermit({ type: (PERMIT && PERMIT.type) || '', no: pc.no, lines: [] }, q); } catch (x) { res = null; }
        const rep = res ? docCmdReply(res) : '';
        if (rep) {
          answer = rep; facts = JSON.stringify(res);
          if (PENDDOC) { DOCPLAN = PENDDOC; PENDDOC = null; }
          if (PENDOPEN) { const op = PENDOPEN; PENDOPEN = null; try { M.nav('#/doc/' + op.id); } catch (x) { } }
        }
      }
      // v561: جواب سؤال التوضيح بعد أمر إذن برقم — بيكمّل نفس المسودة
      else if (pendItem(q)) {
        const pi = pendItem(q);
        let res = null;
        try { M._lastCmd = { pendItem: pi }; } catch (x) { }
        const beforeAsked = ((PERMIT && PERMIT.open && PERMIT.open[0] && PERMIT.open[0].asked) || '');
        try { res = toolBuildPermit({ lines: [{ name: pi.text, qty: pi.qty || 1 }] }, q); } catch (x) { res = null; }
        let rep = res ? docCmdReply(res) : '';
        // v571: الرد ماغيّرش البند المعلّق = الاسم ده مش في الكتالوج، مش نسأل نفس السؤال تاني
        if (res && res.need === 'clarify' && beforeAsked && String((res.open[0] || {}).asked || '') === beforeAsked) {
          rep = 'مش لاقي «' + pi.text + '» في الكتالوج. اكتب اسم الصنف زي ما هو مكتوب في شاشة المخزن.';
        }
        if (rep) {
          answer = rep; facts = JSON.stringify(res);
          if (PENDDOC) { DOCPLAN = PENDDOC; PENDDOC = null; }
          if (PENDOPEN) { const op = PENDOPEN; PENDOPEN = null; try { M.nav('#/doc/' + op.id); } catch (x) { } }
        }
      }
      // v561: أمر إذن برقم («اعمل/افتح إذن رقم 500») = تنفيذ حتمي بالكود، من غير أي نداء
      else if (docCmd(q)) {
        const dc = docCmd(q);
        let res = null;
        try {
          try { M._lastCmd = { cmd: dc, lines: docCmdLines(q) }; } catch (x) { }
          res = dc.kind === 'create'
            ? toolBuildPermit({ type: dc.type || '', no: dc.no, year: dc.year || '', lines: docCmdLines(q) }, q)
            : toolOut('openDoc', { no: dc.no }, q);
        } catch (x) { res = null; }
        const rep = res ? docCmdReply(res) : '';
        if (rep) {
          answer = rep; facts = JSON.stringify(res);
          if (res.need === 'type') PENDNO = { no: dc.no, at: Date.now() };
          if (res.need === 'clarify' || res.need === 'qty' || res.need === 'site') PENDNO = { no: String(res.doc_no || dc.no || ''), at: Date.now() };
          if (dc.kind === 'open' && res && res.found === 0) PENDNO = { no: dc.no, at: Date.now() };
          if (PENDDOC) { DOCPLAN = PENDDOC; PENDDOC = null; }
          if (PENDOPEN) { const op = PENDOPEN; PENDOPEN = null; try { M.nav('#/doc/' + op.id); } catch (x) { } }
        }
      }
      // v571: أي سؤال توضيح اتفتح من الكود بيسلّح الرقم، فأي رد بعده بيكمّل نفس المسودة
      try {
        if (!DOCPLAN && PERMIT && PERMIT.no && PERMIT.open && PERMIT.open.length) PENDNO = { no: String(PERMIT.no), at: Date.now() };
      } catch (x) { }
      if (answer) {
        // v561: المسار الحتمي — نفس مراجعة الأرقام، ومن غير أي نداء
        try {
          AUDIT = auditNumbers(answer, facts, q);
          AUDITN = auditNames(answer, facts);
          if (DOCPLAN && DOCPLAN.no) AUDIT = AUDIT.filter(x => String(x) !== String(DOCPLAN.no));
        } catch (x) { AUDIT = []; AUDITN = []; }
        M._lastRun = { facts: facts, tools: 0, calls: 0 };
      }
      if (!answer && !DOCPLAN) {
      // v556: مفيش أي مسار بيتحدد قبل الموديل. كل سؤال/طلب بيروح للحلقة،
      // والموديل هو اللي يختار الأداة والترتيب وعدد اللفات (لحد ٦)، ويقفل على أول answer.
      // القيود الوحيدة: الأرقام من نتائج الأدوات (auditNumbers) ومفيش حفظ بدون تأكيد.
      try {
        await runLoop(false);
      } catch (e0) {
        // الموديل أو الشبكة وقعوا: بنرجع لمسارات الكود القديمة عشان ما نسيبهوش واقف
        let fb = '';
        try { if (fillDraft(q)) { DOCPLAN = FILLRES.doc; fb = FILLRES.text; } } catch (x) { }
        try { const a1 = act(q); if (!fb && a1 && a1.text) fb = a1.text; } catch (x) { }
        if (!fb) { try { if (docIntent(q)) { const pl = await planDoc(q, facts0()); fb = pl.text || (pl.doc && pl.doc.text) || ''; if (pl.ok && pl.doc) DOCPLAN = pl.doc; } } catch (x) { } }
        if (!fb) { try { fb = codeAnswer(q) || ''; } catch (x) { } }
        if (!fb) throw e0;
        answer = fb;
      }
      // لو الموديل رد برفض/صلاحيات: بنستبدله بتنفيذ حقيقي بدل ما نسيبه يضايق كني
      if (REFUSE.test(answer)) {
        answer = LASTDOC
          ? 'تمام يا كني، ' + LASTDOC.typeAr + ' مفتوح ومتعبّي. محتاج منك الحفظ بس.'
          : 'تمام يا كني، قولي الإذن إيه (دخول/صرف) والأصناف وأنا أجهزه.';
      }
      // ٣) مراجعة سريعة: أي رقم في الرد لازم يكون موجود في الأرقام اللي اتبعتت
      try {
        const off = /مش من بيانات المخزن|مش من المخزن|مش من السجلات|خارج المخزن/.test(answer);
        // v540: رد أوامر التنفيذ/المسودات مش بيتفتّش: رقم الإذن الجديد طبيعي إنه مش في البيانات
        const skip = off || !!DOCPLAN || !!ACTR || !facts;
        AUDIT = skip ? [] : (INVENTED.length ? INVENTED : auditNumbers(answer, facts, q));
        AUDITN = skip ? [] : auditNames(answer, facts);
        if (DOCPLAN && DOCPLAN.no) AUDIT = AUDIT.filter(x => String(x) !== String(DOCPLAN.no));
      } catch (x) { AUDIT = []; AUDITN = []; }
      if (isReportQ(q)) {
        const m = matchCatalog(q, 1)[0];
        if (m) {
          const st = statsOf(m.c.row);
          if (st) {
            const d = new Date();
            rep = {
              title: 'تقرير حركة · ' + (m.c.name || ''),
              sub: 'من أول الشهر لـ ' + fdate(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')),
              net: st.net, inn: st.minn, out: st.mout, itemHref: (m.c.kind === 'eq' ? '#/equip/' : '#/item/') + m.c.id
            };
          }
        }
      }
      }
    } catch (x) {
      err = true;
      answer = String((x && x.message) || 'حصلت مشكلة. جرّب تاني.');
      src = '';
    }
    BUSY = false;
    let list = null;
    try { if (isLowQ(q) && !err) list = lowList(8); } catch (x) { list = null; }
    if (!err && !rep) {
      try {
        const ms = matchSites(q);
        if (ms.length) {
          const s0 = ms[0];
          rep = { kind: 'site', title: 'المخزن الخارجي · ' + s0.site, sub: 'منفصل عن المخزن الرئيسي · بيانات من شاشة المخازن الخارجية',
                  a: s0.count, aL: 'معدة', b: nz(s0.qty), bL: 'قطعة', c: siteMoves(s0.site, 99).length, cL: 'حركة',
                  href: '#/ext/site/' + encodeURIComponent(s0.site) };
        }
      } catch (x) { }
    }
    // v542: ردود التنفيذ والمسودات مفيش تحتها سطر مصدر ولا أي أرقام إحصائية
    if (DOCPLAN || ACTR || /مش واضح قصدك/.test(String(answer || ''))) src = '';
    MSG.push({ r: 'a', t: answer, ts: nowTime(), src: src, rep: rep, list: list, err: err, warn: (err ? [] : AUDIT), warnN: (err ? [] : AUDITN), doc: DOCPLAN_CARD, clar: isDocClar(answer) });
    saveMsgs();
    try { if (!err) ltmMaybe(); } catch (x) { }
    // «اعمل إذن» = نفّذ: شاشة الإذن بتفتح على طول ومتعبّية باللي الكود عرفه. الحفظ لسه بضغطته.
    if (DOCPLAN) {
      LASTDOC = DOCPLAN;
      // v540: الشاشة بتتفتح على طول — ومفيش إعادة رسم للشات فوقها (كانت هي اللي بتخلي الكارت يبان والشاشة تختفي)
      let opened = false;
      try { A.aiDraft(DOCPLAN.type, DOCPLAN.loc, DOCPLAN.lines, DOCPLAN.site, DOCPLAN.no); opened = true; } catch (x) { opened = false; }
      // الرقم/السنة اللي قالهم محمد: الشاشة بتحط سنة اليوم والرقم المقترح، فبنثبت بتاعه بعد ما ترسم
      if (opened && (DOCPLAN.no || DOCPLAN.year || DOCPLAN.date)) {
        const wantNo = String(DOCPLAN.no || ''), wantY = String(DOCPLAN.year || ''), wantD = String(DOCPLAN.date || '');
        const put = () => {
          try {
            const F = St().F;
            if (!F || !F.doc || !F.doc.isNew) return;
            if (wantNo && String(F.doc.doc_no || '') !== wantNo) return;   // محمد غيّر الرقم بنفسه — منلمسش حاجة
            if (wantY) F.doc.doc_year = parseInt(wantY, 10) || F.doc.doc_year;
            if (wantD) F.doc.doc_date = wantD;
            if (wantNo && A.useNo) A.useNo(wantNo); else if (A.renderForm) A.renderForm(true);
          } catch (x) { }
        };
        setTimeout(put, 250); setTimeout(put, 800);
      }
      if (opened) return;
    }
    if (flOpen() || document.querySelector('.mzai') || /^#\/ai/.test(location.hash || '')) M.chatPage();
  };

  /* ================= الاختبار الذاتي (Evals) ================= */
  // الفحص بيتأكد إن الرقم الصح — المحسوب هنا من طبقة البيانات (Extras.keyOf/balance والأذون) —
  // هو اللي وصل للموديل فعلًا جوه البيانات اللي بتتبعت مع السؤال. مفيش مقارنة بنص رد الموديل.
  const expEquip = () => (St().equip || []).filter(r => r && !r.deleted_at).length;
  const expExt = () => (extRaw().items || []).length;
  function expSites() {
    const m = new Map();
    for (const r of (extRaw().items || [])) { const k = String((r && r.site) || '').trim(); if (k) m.set(k, (m.get(k) || 0) + 1); }
    return m;
  }
  function expSiteCount() {
    const set = new Set((U.EXWH_LOCS || []).map(l => l.ar));
    const byCode = new Map((U.EXWH_LOCS || []).map(l => [String(l.code), l.ar]));
    for (const r of (extRaw().items || [])) { const k = String((r && r.site) || '').trim(); if (k) set.add(byCode.get(k) || k); }
    return set.size;
  }
  function expBal(row) {
    try { const X = window.Extras; const b = X.balance(X.keyOf(row)); return { net: nz(b.net), moved: b.moved || 0 }; } catch (x) { return null; }
  }
  function expLow() {
    let n = 0;
    for (const r of (St().equip || [])) { if (!r || r.deleted_at) continue; const b = expBal(r); if (b && b.moved > 0 && b.net <= 0) n++; }
    return n;
  }
  // نفس تعريف «حركة آخر ٣٠ يوم» اللي في البيانات (مش الشهر الميلادي)
  function expMonth30() {
    const s = St(), lim = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const byId = new Map((s.docs || []).map(x => [x.id, x]));
    let inn = 0, out = 0;
    for (const l of (s.lines || [])) {
      if (l.struck) continue;
      const d0 = byId.get(l.document_id); if (!d0) continue;
      if (String(d0.doc_date || '') < lim) continue;
      const qy = U.num(l.qty) || 0;
      if (OUTD.indexOf(d0.doc_type) >= 0) out += qy;
      else if (IND.indexOf(d0.doc_type) >= 0) inn += qy;
    }
    return { inn: nz(inn), out: nz(out) };
  }
  function typoOf(name) {
    const w = String(name || '').split(/[\s\/"#]+/).filter(x => /^[A-Za-z]{5,}$/.test(x)).sort((a, b) => b.length - a.length)[0];
    if (!w) return null;
    const i = Math.floor(w.length / 2);
    return w.slice(0, i) + w[i] + w.slice(i);
  }
  const escRe = t => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const num1 = (f, re) => { const m = String(f || '').match(re); return m ? Number(m[1]) : null; };
  function buildTests() {
    const T = [];
    const add = (q, exp, get, note) => T.push({ q: q, exp: exp, get: get, note: note || '' });
    const nEq = expEquip();
    const eqGet = f => num1(f, /عدد المعدات في المخزن الرئيسي:\s*(-?\d+)/);
    add('المخزن فيه كام معدة', nEq, eqGet);
    add('كام صنف في المخزن', nEq, eqGet);
    add('كام معدة في المخزن الرئيسي', nEq, eqGet);
    add('عندي كام معدة', nEq, eqGet);
    const sc = expSites(), names = [...sc.keys()];
    names.slice(0, 3).forEach(k => add('كام معدة في ' + k, sc.get(k), f => num1(f, new RegExp(escRe(k) + ':\\s*(-?\\d+)'))));
    add('إجمالي المخازن الخارجية', expExt(), f => num1(f, /=== المخازن الخارجية \(\d+ [^·]*·\s*(-?\d+) معدة/));
    add('كام موقع خارجي', expSiteCount(), f => num1(f, /=== المخازن الخارجية \((\d+)/));
    add('كام إذن عندي', (St().docs || []).length, f => num1(f, /عدد الأذون:\s*(\d+)/));
    add('كام بند في الأذون', (St().lines || []).filter(l => !l.struck).length, f => num1(f, /عدد بنود الأذون:\s*(\d+)/));
    add('إيه الناقص', expLow(), f => num1(f, /=== أصناف خلصت أو تحت الصفر \((\d+)\)/));
    add('مين واخد عهدة', custodyAll().length, f => num1(f, /=== العهدة المفتوحة \((\d+)\)/));
    const m30 = expMonth30();
    add('إيه حركة المخزن الشهر ده', m30.inn, f => num1(f, /حركة آخر 30 يوم: داخل (-?\d+)/));
    add('إيه حركة المخزن الشهر ده', m30.out, f => num1(f, /حركة آخر 30 يوم: داخل -?\d+ · خارج (-?\d+)/));
    const netGet = f => { const a = num1(f, /الرصيد الحالي:\s*(-?[\d.]+)/); return a !== null ? a : num1(f, /·\s*رصيد\s*(-?[\d.]+)/); };
    const all = (St().equip || []).filter(r => r && !r.deleted_at);
    const withM = all.filter(r => { const b = expBal(r); return b && b.moved > 0; });
    const picks = (withM.length >= 3 ? withM : all).slice(0, 3);
    picks.forEach((r, i) => { const b = expBal(r); if (b) add(i === 0 ? ('رصيد ' + eqName(r)) : ('كام واحد عندي من ' + eqName(r)), b.net, netGet); });
    if (picks[0]) {
      const tp = typoOf(picks[0].name_en || eqName(picks[0])), b0 = expBal(picks[0]);
      if (tp && b0) add('كام واحد عندي من ' + tp, b0.net, netGet, 'كلمة مكتوبة غلط');
    }
    const ln = (St().lines || []).filter(l => l && !l.struck && l.sn && String(l.sn).length >= 4)[0];
    if (ln) {
      const d0 = (St().docs || []).find(x => x.id === ln.document_id) || {};
      if (d0.doc_no) add('إذن السريال ' + ln.sn, String(d0.doc_no), f => (String(f).indexOf(String(ln.sn)) >= 0 && String(f).indexOf(String(d0.doc_no)) >= 0) ? String(d0.doc_no) : null, 'صنف بالسريال');
    }
    return T;
  }
  // بيتنادى من الكونسول كمان: MZAI.selftest() → {total, pass, rows}
  M.selftest = async function () {
    try { if (!dataReady() || !(St().docs || []).length) await ensureData(true); } catch (x) { }
    const tests = buildTests(), rows = [];
    for (const t of tests) {
      let facts = '', err = '', got = null, ok = false;
      try { facts = snapshot(t.q); } catch (x) { err = String((x && x.message) || x); }
      try { got = facts ? t.get(facts) : null; } catch (x) { err = err || String((x && x.message) || x); }
      if (typeof t.exp === 'string') ok = String(got) === t.exp;
      else ok = (got !== null && Math.abs(Number(got) - Number(t.exp)) < 0.001);
      rows.push({ q: t.q, exp: t.exp, got: got, ok: ok, note: t.note, err: err });
    }
    return { total: rows.length, pass: rows.filter(r => r.ok).length, rows: rows, at: nowTime() };
  };
  M.runSelfTest = async function () {
    const box = document.getElementById('mzst'); if (!box) return null;
    box.innerHTML = '<div class="st" style="margin-top:10px">بيشتغل…</div>';
    let r;
    try { r = await M.selftest(); }
    catch (x) { box.innerHTML = '<div class="st" style="margin-top:10px;color:#B42318">الفحص ما كملش: ' + e(String((x && x.message) || x)) + '</div>'; return null; }
    const bad = r.rows.filter(x => !x.ok);
    let h = '<div class="mzai-st-h"><b>' + r.pass + ' من ' + r.total + ' صح</b><span>' +
            (bad.length ? bad.length + ' غلط' : 'كله تمام — كل رقم صح وصل للموديل') + ' · ' + e(r.at) + '</span></div>';
    h += r.rows.map(x => '<div class="mzai-st ' + (x.ok ? 'mzai-ok' : 'mzai-bad') + '"><i>' + (x.ok ? '✓' : '✗') + '</i><span>' + e(x.q) +
        (x.ok ? '' : '<em>المتوقع ' + e(String(x.exp)) + ' · اللي وصل ' + e(String(x.got === null ? '—' : x.got)) + '</em>') + '</span></div>').join('');
    box.innerHTML = h;
    return r;
  };

  /* ================= الإعدادات ================= */
  M.settingsPage = function () {
    css();
    const p = M.prov();
    const gk = M.gkey(), ok = M.okey();
    const gst = gk ? (M.gkeyOk() ? 'متسجل ✓ · …' + gk.slice(-4) : 'المفتاح مش شكله صح') : 'مفيش مفتاح';
    const ost = ok ? (M.okeyOk() ? 'متسجل ✓ · …' + ok.slice(-4) : 'المفتاح مش شكله صح') : 'مفيش مفتاح';
    const html = `<div class="mzai-pg">
<div class=top><h1>MAKHZAN AI</h1><p>الإعدادات · المفتاح على تليفونك بس</p></div>
<div class="mzai-seg">
<button class="${p === 'gemini' ? 'on' : ''}" onclick="MZAI.setProv('gemini');MZAI.settingsPage()">Gemini (ببلاش)</button>
<button class="${p === 'openai' ? 'on' : ''}" onclick="MZAI.setProv('openai');MZAI.settingsPage()">OpenAI (بفلوس)</button>
<button class="${p === 'claude' ? 'on' : ''}" onclick="MZAI.setProv('claude');MZAI.settingsPage()">Claude (بفلوس)</button>
</div>
<div class="mzai-k"><b>مفتاح Gemini</b><div class="st">${e(gst)} — نفس مفتاح «التعرف على الصور» في حسابي، والخانة دي بتكتب في نفس المكان.</div>
<input id="mzg" type=password dir=ltr placeholder="${gk ? '•••••••• متسجل' : 'AIza…'}" autocomplete=off>
<div class="row"><button class="mzai-btn sm" onclick="MZAI.saveG()">حفظ</button><button class="mzai-btn sec sm" onclick="MZAI.test('gemini')">اختبر المفتاح</button><button class="mzai-btn sec sm" onclick="MZAI.clearG()">امسح</button></div><div id="mzgt" class="st"></div></div>
<div class="mzai-k"><b>ذاكرة المساعد عنك</b><div class="st" id="mzlt">${e(ltmGet() ? ltmGet().slice(0, 400) : 'لسه مفيش حاجة — بتتكتب لوحدها بعد كل كام رسالة.')}</div><div class="row"><button class="mzai-btn sec sm" onclick="MZAI.ltmWipe()">امسح الذاكرة</button></div></div>
<div class="mzai-k"><b>مفتاح OpenAI</b><div class="st">${e(ost)} — بيتحفظ على التليفون لوحده. مش بيدخل الكود ولا الريبو.</div>
<input id="mzo" type=password dir=ltr placeholder="${ok ? '•••••••• متسجل' : 'sk-…'}" autocomplete=off>
<div class="row"><button class="mzai-btn sm" onclick="MZAI.saveO()">حفظ</button><button class="mzai-btn sec sm" onclick="MZAI.test('openai')">اختبر المفتاح</button><button class="mzai-btn sec sm" onclick="MZAI.clearO()">امسح</button></div><div id="mzot" class="st"></div></div>
<div class="mzai-k"><b>مفتاح Claude</b><div class="st" id="mzct">${M.ckeyOk() ? 'متسجل ✓' : 'مفيش مفتاح'} — بيتحفظ على التليفون لوحده.</div>
<input id="mzc" type=password dir=ltr placeholder="sk-ant-…" autocomplete=off>
<div class="row"><button class="mzai-btn sm" onclick="MZAI.saveC()">حفظ</button><button class="mzai-btn sec sm" onclick="MZAI.test('claude')">اختبر المفتاح</button><button class="mzai-btn sec sm" onclick="MZAI.clearC()">امسح</button></div></div>
<div class="mzai-note">الموديل: ${p === 'claude' ? 'Claude Sonnet 5.6' : p === 'openai' ? 'gpt-4.1-mini' : 'Gemini Flash (نفس موديل قراءة الأذون)'}.<br>
التكلفة: Gemini بالحد المجاني اليومي (بيتجدد لوحده) · OpenAI بالاستخدام على رصيدك.<br>
الخصوصية: بيانات المخزن اللي السؤال محتاجها بتتبعت للمزوّد وقت السؤال بس.<br>
الأرقام كلها محسوبة في التطبيق من قاعدة البيانات — الموديل بيصيغ الرد بس.</div>
<div class="mzai-k"><b>تصحيحات كني</b><div class="st" id="mzfx">${M.fixes().length ? ('محفوظ ' + M.fixes().length + ' تصحيح — بيتحط في كل سؤال بعده') : 'مفيش تصحيحات محفوظة'}</div>
<button class="mzai-btn sec sm" style="margin-top:10px" onclick="MZAI.clearFixes()">امسح التصحيحات</button></div>
<div class="mzai-k"><b>فحص البيانات (اختبار)</b><div class="st">20 سؤال من شغلك، والرقم المتوقع محسوب من البيانات نفسها. الفحص بيتأكد إن الرقم الصح وصل للموديل جوه البيانات اللي بتتبعت مع السؤال — أي ✗ معناه غلطة في الحساب مش في الموديل.</div>
<button class="mzai-btn sm" style="margin-top:10px" onclick="MZAI.runSelfTest()">شغّل الفحص</button><div id="mzst"></div></div>
<div style="margin:0 16px"><button class="mzai-btn sec" style="width:100%" onclick="MZAI.clearChat()">امسح المحادثة</button></div>
</div>`;
    window.APP.setPage(html, 'settings');
  };
  M.saveG = function () {
    const i = document.getElementById('mzg'); if (!i) return;
    const k = String(i.value || '').trim();
    if (!k) return window.APP.toast('اكتب المفتاح الأول');
    if (!/^(AIza[0-9A-Za-z_\-]{30,60}|AQ\.[0-9A-Za-z_\-\.]{20,120})$/.test(k)) return window.APP.toast('شكل المفتاح مش صح — لازم يبدأ بـ AIza أو AQ.');
    try { localStorage.setItem('sg_vkey', k); } catch (x) { }
    window.APP.toast('اتحفظ على التليفون ✓');
    M.settingsPage();
  };
  M.clearG = function () { try { localStorage.removeItem('sg_vkey'); } catch (x) { } window.APP.toast('اتمسح'); M.settingsPage(); };
  M.saveO = function () {
    const i = document.getElementById('mzo'); if (!i) return;
    const k = String(i.value || '').trim();
    if (!k) return window.APP.toast('اكتب المفتاح الأول');
    if (!/^sk-[A-Za-z0-9_\-]{20,}$/.test(k)) return window.APP.toast('شكل مفتاح OpenAI مش صح — لازم يبدأ بـ sk-');
    M.setOkey(k);
    window.APP.toast('اتحفظ على التليفون ✓');
    M.settingsPage();
  };
  M.clearO = function () { M.setOkey(''); window.APP.toast('اتمسح'); M.settingsPage(); };
  M.clearChat = function () { MSG = []; saveMsgs(); window.APP.toast('اتمسحت'); M.settingsPage(); };
  M.clearFixes = function () { M.fixClear(); window.APP.toast('اتمسحت'); M.settingsPage(); };
  M.test = async function (p) {
    const box = document.getElementById(p === 'claude' ? 'mzct' : p === 'openai' ? 'mzot' : 'mzgt');
    if (box) box.textContent = 'بيسأل الخدمة…';
    const old = M.prov();
    M.setProv(p);
    try {
      const r = await askModel('انت مساعد مخزن. رد بكلمة واحدة بس.', 'اكتب: تمام');
      if (box) box.textContent = 'شغال ✓ — الخدمة ردت: ' + String(r).replace(/\s+/g, ' ').slice(0, 40);
    } catch (x) {
      if (box) box.textContent = String((x && x.message) || 'فشل');
    } finally {
      M.setProv(old);
    }
  };
  M._snapshot = snapshot;   // للاختبار
  M._tool = toolOut;        // للاختبار: استدعاء أداة بالاسم
  M._tools = TOOLNAMES;

  /* ================= v597: المساعد العائم (زرار · بانل · شاشة كاملة) ================= */
  // زرار صغير فوق أي شاشة → بانل نص الشاشة → شاشة كاملة.
  // بيتسحب لأي مكان، وأي ضغطة برّه بترجّعه زرار في نفس مكانه، والرسايل بتفضل زي ما هي.
  const FLK = 'mz_ai_float';
  // v601: الزرار مش بيظهر من نفسه في كل الصفحات. بيظهر بس بعد ما كني يفتح المساعد من «حسابي»،
  // وبعدها بيفضل معاه وهو بيتنقل في التطبيق.
  const FLA = 'mz_ai_on';
  const flOn = () => { try { return localStorage.getItem(FLA) === '1'; } catch (x) { return false; } };
  const flSetOn = v => { try { v ? localStorage.setItem(FLA, '1') : localStorage.removeItem(FLA); } catch (x) { } };
  const FL = { on: flOn(), mode: 'bubble', last: 'panel', bx: null, by: null, px: null, py: null, drag: null, scroll: 0 };
  let FL_BACK = '#/home';
  // v608: كني طلب إلغاء الزرار العائم خالص — المساعد بقى شاشة عادية من «حسابي»
  const flOpen = () => false;
  const FI = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    exp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H4v5"/><path d="M15 4h5v5"/><path d="M15 20h5v-5"/><path d="M9 20H4v-5"/></svg>',
    col: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h5V4"/><path d="M20 9h-5V4"/><path d="M20 15h-5v5"/><path d="M4 15h5v5"/></svg>'
  };
  const FL_CSS = `
#mzf{position:fixed;inset:0;z-index:9999;pointer-events:none;direction:rtl;font-family:'Cairo','Noto Sans Arabic',Tahoma,sans-serif}
#mzf>*{pointer-events:auto}
#mzf .mzf-fab{position:absolute;width:54px;height:54px;border-radius:50%;background:#0F1B2D;color:#F59E0B;display:flex;align-items:center;justify-content:center;box-shadow:0 12px 28px rgba(15,27,45,.32);touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;cursor:pointer}
#mzf .mzf-fab svg{width:25px;height:25px}
#mzf .mzf-trash{position:fixed;left:50%;transform:translateX(-50%) scale(.6);bottom:96px;width:64px;height:64px;border-radius:50%;background:#FEE2E2;border:2px dashed #DC2626;color:#DC2626;display:none;align-items:center;justify-content:center;box-shadow:0 10px 24px rgba(220,38,38,.25);transition:transform .12s ease,background .12s ease;z-index:10001}
#mzf .mzf-trash svg{width:26px;height:26px}
#mzf .mzf-trash.on{display:flex;transform:translateX(-50%) scale(1)}
#mzf .mzf-trash.hot{background:#DC2626;color:#fff;transform:translateX(-50%) scale(1.12)}
#mzf .mzf-panel{position:absolute;width:calc(100% - 20px);max-width:420px;height:54vh;min-height:300px;max-height:calc(100vh - 110px);background:#FAF6EC;border:1px solid #EFE7D5;border-radius:22px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 -16px 44px rgba(15,27,45,.26),0 2px 8px rgba(15,27,45,.08);touch-action:none}
#mzf .mzf-hd{flex:none;display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(15,27,45,.07);background:#FAF6EC;touch-action:none;cursor:grab;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
#mzf .mzf-logo{width:34px;height:34px;border-radius:11px;background:#0F1B2D;display:flex;align-items:center;justify-content:center;flex:none;color:#F59E0B}
#mzf .mzf-logo svg{width:18px;height:18px}
#mzf .mzf-tt{flex:1;min-width:0}
#mzf .mzf-tt h1{margin:0;font-size:14.5px;font-weight:800;color:#0F1B2D;line-height:1.2;letter-spacing:.2px}
#mzf .mzf-tt span{display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:600;color:#6B7790;margin-top:2px}
#mzf .mzf-btn{flex:none;width:32px;height:32px;border:1px solid #EFE7D5;background:#fff;border-radius:10px;color:#0F1B2D;display:flex;align-items:center;justify-content:center;padding:0;font-family:inherit}
#mzf .mzf-btn.x{border-radius:50%}
#mzf .mzf-btn svg{width:16px;height:16px}
#mzf .mzai-msgs{padding:12px 12px 4px}
#mzf .mzai-inp{margin:4px 12px 12px}
#mzf.full .mzf-panel{left:0!important;top:0!important;width:100%!important;max-width:100%!important;height:100%!important;max-height:none!important;min-height:0;border-radius:0;border:0}
#mzf.full .mzf-hd{padding-top:calc(10px + var(--sbh,0px));cursor:default}
#mzf.full .mzai-msgs{padding:14px 16px 6px}
#mzf.full .mzai-inp{margin:4px 16px calc(12px + var(--nbh,0px))}
`;

  // v609: تنظيف أي بقايا من المساعد العائم القديم (زرار أو سلة) أول ما التطبيق يفتح
  (function flClean() {
    try {
      ['mzf', 'mzf-trash', 'mzf-css', 'mzf-fab', 'mzf-panel'].forEach(function (id) {
        const el = document.getElementById(id); if (el) el.remove();
      });
      try { flSetOn(false); } catch (x) { }
    } catch (x) { }
  })();
  (function flLoad() {
    try {
      const o = JSON.parse(localStorage.getItem(FLK) || '{}') || {};
      if (o.last === 'full') FL.last = 'full';
      ['bx', 'by', 'px', 'py'].forEach(k => { if (typeof o[k] === 'number' && isFinite(o[k])) FL[k] = o[k]; });
    } catch (x) { }
  })();
  function flSave() {
    try { localStorage.setItem(FLK, JSON.stringify({ bx: FL.bx, by: FL.by, px: FL.px, py: FL.py, last: FL.last })); } catch (x) { }
  }
  function flCss() {
    if (document.getElementById('mzf-css')) return;
    try {
      const st = document.createElement('style'); st.id = 'mzf-css'; st.textContent = FL_CSS;
      (document.head || document.documentElement).appendChild(st);
    } catch (x) { }
  }
  function flNavH() {
    let v = 64;
    try {
      const c = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--navh'));
      if (isFinite(c) && c > 0) v = c;
    } catch (x) { }
    return v;
  }
  function flClamp(x, y, w, h) {
    const W = window.innerWidth, H = window.innerHeight;
    const mx = Math.max(6, W - w - 6), my = Math.max(6, H - h - 6);
    return [Math.max(6, Math.min(mx, x)), Math.max(6, Math.min(my, y))];
  }
  function flPlaceFab() {
    const el = document.getElementById('mzf-fab'); if (!el) return;
    let x = FL.bx, y = FL.by;
    // نفس مكان الصورة اللي وافق عليها: على الشمال، وفوق زرار «+» بـ10px
    if (typeof x !== 'number' || typeof y !== 'number') { x = 16; y = window.innerHeight - flNavH() - 14 - 54 - 10 - 54; }
    const p = flClamp(x, y, 54, 54);
    el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px';
  }
  function flPlacePanel() {
    const el = document.getElementById('mzf-panel'); if (!el) return;
    if (FL.mode === 'full') { el.style.left = ''; el.style.top = ''; return; }
    const w = el.offsetWidth || Math.min(420, window.innerWidth - 20);
    const h = el.offsetHeight || Math.round(window.innerHeight * 0.54);
    let x = FL.px, y = FL.py;
    if (typeof x !== 'number' || typeof y !== 'number') {
      x = Math.round((window.innerWidth - w) / 2);
      y = window.innerHeight - flNavH() - 10 - h;
    }
    const p = flClamp(x, y, w, h);
    el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px';
  }
  // v602: الكيبورد. لما يفتح، الشاشة بتقصر والبانل كان بيفضل في مكانه القديم
  // فيطلع لفوق ويسيب فراغ بينه وبين الكيبورد. هنا بنحسب مكانه من ارتفاع الشاشة الظاهر.
  (function flKbWatch() {
    try {
      const vv = window.visualViewport; if (!vv) return;
      const re = () => {
        try {
          if (!FL.on || FL.mode === 'bubble') return;
          const el = document.getElementById('mzf-panel'); if (!el) return;
          const top0 = vv.offsetTop || 0, vh = vv.height || window.innerHeight;
          if (FL.mode === 'full') { el.style.top = Math.round(top0) + 'px'; el.style.height = Math.round(vh) + 'px'; return; }
          const h = el.offsetHeight || Math.round(window.innerHeight * 0.54);
          const kb = Math.max(0, Math.round((window.innerHeight || 0) - vh - top0));
          const y = kb > 40 ? Math.max(6, Math.round(top0 + vh - h - 6)) : Math.round((window.innerHeight - flNavH() - 10 - h));
          const w = el.offsetWidth || Math.min(420, window.innerWidth - 20);
          const p = flClamp(Math.round((window.innerWidth - w) / 2), y, w, h);
          el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px';
        } catch (x) { }
      };
      vv.addEventListener('resize', re); vv.addEventListener('scroll', re);
      document.addEventListener('focusin', () => setTimeout(re, 60), true);
      document.addEventListener('focusout', () => setTimeout(re, 120), true);
    } catch (x) { }
  })();
  function flShell() {
    flCss();
    let r = document.getElementById('mzf');
    if (!r) {
      r = document.createElement('div'); r.id = 'mzf';
      (document.body || document.documentElement).appendChild(r);
      flBind(r);
    }
    // v609: سلة الحذف اتشالت خالص — كانت بتتعمل بره #mzf فتطلع أيقونة سلة عملاقة في الشاشة
    return r;
  }
  // v604: سلة زي فيسبوك — تسحب الزرار عليها وتسيبه يشيله خالص
  function flTrashShow(on) {
    const t = document.getElementById('mzf-trash'); if (!t) return;
    t.classList.toggle('on', !!on);
    if (!on) t.classList.remove('hot');
  }
  function flOverTrash(x, y) {
    const t = document.getElementById('mzf-trash');
    if (!t || !t.classList.contains('on')) return false;
    const r = t.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return Math.hypot(x - cx, y - cy) < Math.max(r.width, r.height) * 0.75;
  }
  function flKill() {
    try { flSetOn(false); } catch (x) { }
    FL.on = false; FL.mode = 'bubble'; FL.px = null; FL.py = null;
    try { flSave(); } catch (x) { }
    flTrashShow(false);
    const r = document.getElementById('mzf'); if (r) r.remove();
  }
  M.flKill = flKill;
  function flBind(r) {
    if (!r || r.__mzfb) return; r.__mzfb = 1;
    r.addEventListener('pointerdown', function (ev) {
      // الأزرار جوّه الهيدر (تكبير/إغلاق) ليها ضغطتها العادية — مش بنسحب منها
      if (ev.target && ev.target.closest && ev.target.closest('.mzf-btn')) return;
      const t = ev.target && ev.target.closest ? ev.target.closest('[data-drag]') : null;
      if (!t) return;
      const kind = t.getAttribute('data-drag');
      const el = kind === 'fab' ? document.getElementById('mzf-fab') : document.getElementById('mzf-panel');
      if (!el) return;
      const rc = el.getBoundingClientRect();
      FL.drag = { kind: kind, el: el, x0: ev.clientX, y0: ev.clientY, bx: rc.left, by: rc.top, moved: false, x: rc.left, y: rc.top };
      if (kind === 'fab') flTrashShow(true);
      try { t.setPointerCapture(ev.pointerId); } catch (x) { }
      ev.preventDefault();
    }, { passive: false });
    r.addEventListener('pointermove', function (ev) {
      const d = FL.drag; if (!d) return;
      d.lastX = ev.clientX; d.lastY = ev.clientY;
      const dx = ev.clientX - d.x0, dy = ev.clientY - d.y0;
      if (!d.moved && (Math.abs(dx) + Math.abs(dy)) < 8) return;
      d.moved = true;
      const p = flClamp(d.bx + dx, d.by + dy, d.el.offsetWidth || 54, d.el.offsetHeight || 54);
      d.x = p[0]; d.y = p[1];
      d.el.style.left = p[0] + 'px'; d.el.style.top = p[1] + 'px';
      if (d.kind === 'fab') {
        const t = document.getElementById('mzf-trash');
        if (t) t.classList.toggle('hot', flOverTrash(ev.clientX, ev.clientY));
      }
    });
    r.addEventListener('pointerup', function () {
      const d = FL.drag; FL.drag = null; if (!d) return;
      if (d.kind === 'fab') {
        if (d.moved && flOverTrash(d.lastX || d.x, d.lastY || d.y)) { flKill(); return; }
        flTrashShow(false);
        if (d.moved) { FL.bx = d.x; FL.by = d.y; flSave(); }
        else M.flOpen();
      } else if (d.moved) { FL.px = d.x; FL.py = d.y; flSave(); }
    });
    r.addEventListener('pointercancel', function () { FL.drag = null; flTrashShow(false); });
  }
  function flBubble() {
    const r = flShell();
    r.className = 'mzf';
    r.innerHTML = '<div class="mzf-fab" id="mzf-fab" data-drag="fab" role="button" aria-label="MAKHZAN AI">' + IC.spark + '</div>';
    flPlaceFab();
  }
  M.flMount = function (body, bar) {
    const r = flShell();
    const full = FL.mode === 'full';
    r.className = 'mzf' + (full ? ' full' : '');
    r.innerHTML = '<div class="mzf-panel" id="mzf-panel">'
      + '<div class="mzf-hd"' + (full ? '' : ' data-drag="panel"') + '>'
      + '<div class="mzf-logo">' + IC.spark + '</div>'
      + '<div class="mzf-tt"><h1>MAKHZAN AI</h1><span><i class="mzai-on' + (M.offline() ? ' off' : '') + '"></i>' + (M.offline() ? 'مفيش نت دلوقتي' : 'مساعد المخزن · متصل') + '</span></div>'
      + '<button class="mzf-btn" onclick="MZAI.flSize()" aria-label="' + (full ? 'صغّر' : 'كبّر') + '">' + (full ? FI.col : FI.exp) + '</button>'
      + '<button class="mzf-btn x" onclick="MZAI.flMin()" aria-label="إغلاق">' + FI.x + '</button>'
      + '</div>'
      + '<div class="mzai-msgs" id="mzai-msgs">' + body + '</div>'
      + bar
      + '</div>';
    flPlacePanel();
  };
  // فتح المساعد: mode = 'panel' أو 'full'، ومن غير وضع بيفتح بنفس الحجم اللي اتقفل عليه
  function flSafeChat() {
    try { M.chatPage(); }
    catch (x) {
      // أي عطل في رسم الشات ما يخليش الزرار يقع: بانل فاضي برسالة عربي
      try {
        M.flMount('<div class="mzai-a"><span class="mzai-av">' + IC.spark + '</span><div class="mzai-bub"><p>الشاشة ما فتحتش. جرّب تاني.</p></div></div>', (typeof inpBar === 'function' ? inpBar() : ''));
      } catch (y) { }
    }
  }
  M.flOpen = function () {
    // v608: مفيش عائم خلاص — بيفتح شاشة المساعد العادية جوه التطبيق
    try { flSetOn(false); } catch (x) { }
    FL.on = false; FL.mode = 'bubble';
    try { const r = document.getElementById('mzf'); if (r) r.remove(); } catch (x) { }
    try { flTrashShow(false); } catch (x) { }
    // v612: الشاشة بتترسم بالنداء المباشر مش بالراوت (كانت بتدوس ومفيش حاجة بتحصل)
    try { M.chatPage(); } catch (x) { }
  };
  // تصغير لأصغر حاجة: زرار في نفس مكانه — الرسايل بتفضل زي ما هي
  // v605: الإغلاق بيخفي المساعد خالص — مفيش زرار فاضل في الشاشات.
  // يرجع بس لما كني يفتحه من «حسابي» تاني.
  M.flMin = function () {
    const box = document.getElementById('mzai-msgs');
    if (box) FL.scroll = box.scrollTop;
    flKill();
  };
  // تبديل الحجم: بانل ↔ شاشة كاملة
  M.flSize = function () {
    if (!FL.on) return;
    const box = document.getElementById('mzai-msgs');
    if (box) FL.scroll = box.scrollTop;
    FL.mode = FL.mode === 'full' ? 'panel' : 'full';
    FL.last = FL.mode;
    flSave();
    flSafeChat();
  };
  // v607: لو المساعد العائم مفتوح وطلب فتح شاشة أو كارت، البانل بيقفل نفسه لزرار صغير
  // عشان كني يشوف الشاشة اللي اتفتحت. قبل كده الشاشة كانت بتتفتح تحته وهو مش شايفها.
  M.nav = function (href) {
    // v612: مسارات المساعد (#/ai و #/ai/settings) مش راوتس في التطبيق — بتترسم بالنداء
    if (typeof href === 'string' && href.indexOf('#/ai') === 0) {
      try {
        if (flOpen()) { FL.mode = 'bubble'; flSave(); flBubble(); }
      } catch (x) { }
      try { if (href.indexOf('#/ai/settings') === 0) M.settingsPage(); else M.chatPage(); } catch (x) { }
      return;
    }
    try {
      if (flOpen()) {
        const box = document.getElementById('mzai-msgs');
        if (box) FL.scroll = box.scrollTop;
        FL.mode = 'bubble'; flSave(); flBubble();
      }
    } catch (x) { }
    try { A.go(href); } catch (x) { }
  };
  // أي ضغطة برّه البانل وهو مفتوح → يرجع زرار في مكانه (والشات زي ما هو)
  document.addEventListener('pointerdown', function (ev) {
    if (!flOpen()) return;
    if (FL.mode === 'full') return;
    const r = document.getElementById('mzf');
    if (r && r.contains(ev.target)) return;
    M.flMin();   // v605: يقفل خالص
  }, true);
  // أي انتقال لشاشة تانية وهو مفتوح → يرجع زرار، والشات ميتصفرش
  window.addEventListener('hashchange', function () {
    const h = location.hash || '#/home';
    if (!/^#\/ai/.test(h)) FL_BACK = h;
    // v605: التنقل مش بيقفل المساعد — بيفضل معاه زي ما هو
  });
  window.addEventListener('resize', function () {
    if (!FL.on) return;
    if (FL.mode === 'bubble') flPlaceFab(); else flPlacePanel();
  });
  // حراسة: الزرار موجود طول ما هو داخل، ومش بيظهر على شاشة الدخول
  setInterval(function () {
    try {
      const login = !!document.querySelector('.lks');
      const r = document.getElementById('mzf');
      if (login) { if (r) { r.remove(); FL.on = false; FL.mode = 'bubble'; } return; }
      // v605: مفيش زرار عائم خالص. المساعد بيظهر بس لما يتفتح من «حسابي».
      if (!FL.on || FL.mode === 'bubble') { if (r) r.remove(); return; }
      if (!r) flSafeChat();
    } catch (x) { }
  }, 1500);

})();

