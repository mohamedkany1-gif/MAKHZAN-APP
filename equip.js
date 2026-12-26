
// Equipment library: picture + name + function + short explanation.
(function () {
  const H = () => window.APP, S = () => H().S, e = s => U.e(s), A = (window.A = window.A || {});

  // أي عملية طويلة بتعدي من هنا. لو نسخة البرنامج اتلخبطت (ملف قديم مع ملف جديد) ومفيش guard،
  // بنعمل تحديث للصفحة مرة واحدة بدل ما نرمي خطأ للمستخدم.
  const G = fn => {
    const g = (window.APP || {}).guard;
    if (typeof g === 'function') return g(fn);
    try { if (!sessionStorage.getItem('sgReload1')) { sessionStorage.setItem('sgReload1', '1'); location.reload(); } } catch (x) { }
    return Promise.resolve().then(fn).catch(err => { try { console.error(err); } catch (y) { } });
  };
  const Q = window.Equip = {};
  let EF = null, q = '', GI = 0, GII = 0;
  let PAINTED = false;   // v468: على مستوى الملف — كانت متعرّفة جوه Q.main ومستخدمة في مكان تاني
  const TB = 'equipment';

  // المعدة ممكن يكون ليها أكتر من صورة: الأولى هي صورة المعدة، والباقي صور الأجزاء الداخلية.
  // بتتخزن في نفس العمود image_path: صورة واحدة = نص عادي، أكتر من واحدة = مصفوفة JSON.
  const PH = r => {
    if (!r) return [];
    // الكاش مربوط بقيمة image_path: لو الصورة اتسجلت بعدين، بيتحسب من جديد.
    // وكاش فاضي مش بيتصدّق أبدًا — ده اللي كان بيخلي صورة المستخدم ما تظهرش خالص.
    const v0 = r.image_path;
    if (r._ph && r._ph.length && r._phv === v0) return r._ph;
    const v = v0;
    let a = [];
    if (Array.isArray(v)) a = v.filter(x => typeof x === 'string' && x);
    else if (typeof v === 'string') {
      const t = v.trim();
      if (t.charAt(0) === '[') {
        try { const j = JSON.parse(t); if (Array.isArray(j)) a = j.filter(x => typeof x === 'string' && x); else a = [t]; }
        catch (x) { a = [t]; }
      } else if (t) a = [t];
    }
    r._ph = a;
    if (a.length) r.image_path = a[0];
    r._phv = r.image_path;
    return a;
  };
  // لو المستخدم شال صورة الصنف بنفسه، صورة الكتالوج القديمة ما ترجعش تظهر مكانها
  const NOPH = id => { try { return !!(id && localStorage.getItem('noph:' + id)); } catch (x) { return false; } };
  const NOPH_SET = (id, on) => { try { if (!id) return; on ? localStorage.setItem('noph:' + id, '1') : localStorage.removeItem('noph:' + id); } catch (x) { } };
  // المصدر الحقيقي للحالة: no_photo على صف المعدة في الداتابيز، فبتفضل مع أي موبايل وبعد مسح بيانات التطبيق.
  // localStorage ('noph:<id>') بقى كاش سريع بس، وبيشتغل لو العمود لسه ما اتضافش في الداتابيز.
  // أصناف الكتالوج المدمجة مالهاش صف مضمون في جدول المعدات، فعلامتها بتتخزن في إعدادات الحساب
  // (settings.eqNoPhotoSeeds = مفاتيح seed_key) — بتتزامن مع السيرفر وبتتخزن في الكاش للأوفلاين.
  const SEED_NOPH_LIST = () => { try { const a = (S().settings || {}).eqNoPhotoSeeds; return Array.isArray(a) ? a : null; } catch (x) { return null; } };
  const SEED_NOPH = k => {
    if (!k) return false;
    const a = SEED_NOPH_LIST();
    if (a) return a.indexOf(k) >= 0;   // الإعدادات وصلت من السيرفر: هي الحكم
    try { const c = JSON.parse(localStorage.getItem('eqnophs') || '[]'); return Array.isArray(c) && c.indexOf(k) >= 0; } catch (x) { return false; }
  };
  const SEED_NOPH_SET = (k, on) => {
    if (!k) return;
    try {
      const st = Object.assign({}, S().settings || {});
      const a = Array.isArray(st.eqNoPhotoSeeds) ? st.eqNoPhotoSeeds.slice() : [];
      const x = a.indexOf(k);
      if (on && x < 0) a.push(k);
      if (!on && x >= 0) a.splice(x, 1);
      st.eqNoPhotoSeeds = a;
      try { S().settings = st; } catch (e) { }
      try { localStorage.setItem('eqnophs', JSON.stringify(a)); } catch (e) { }
      try { const p = DB.saveSettings ? DB.saveSettings(st) : null; if (p && p.catch) p.catch(() => { }); } catch (e) { }
    } catch (e) { }
  };
  const NOPH_R = r => {
    if (!r) return false;
    if (r.seed_key && SEED_NOPH(r.seed_key)) return true;
    if (r.no_photo === true) return true;
    if (r.no_photo === false) return false;
    return NOPH(r.id);
  };
  const NOPH_MARK = (id, on) => { try { ((S() && S().equip) || []).forEach(r => { if (r && r.id === id) r.no_photo = !!on; }); } catch (x) { } };
  // الحفظ: الداتابيز الأول (المصدر الحقيقي) + الكاش المحلي للعرض السريع
  const NOPH_SAVE = (id, on, seedKey) => {
    try { NOPH_SET(id, on); NOPH_MARK(id, on); } catch (x) { }
    try { if (seedKey) SEED_NOPH_SET(seedKey, on); } catch (x) { }
    try {
      if (!id || String(id).startsWith('seed-') || !DB.patch) return;
      DB.patch(TB, id, { no_photo: !!on }).then(res => {
        try { if (res && res.ok && res.row && ('no_photo' in res.row)) localStorage.setItem('nophm:' + id, '1'); } catch (x) { }
      }).catch(() => { });
    } catch (x) { }
  };
  // ترحيل: أي علامة شيل متخزنة على الموبايل بتترفع للداتابيز/الإعدادات أول فتحة.
  // بيقعد يحاول كل فتحة لحد ما تنجح (علامة nophm:<id>)، ولو العمود مش موجود بيسيب الحالة على الموبايل زي دلوقتي.
  let NOPH_RUN = false, NOPH_NOCOL = false;
  const NOPH_SYNC = async () => {
    if (NOPH_RUN || !DB.ws) return;
    NOPH_RUN = true;
    try {
      const ids = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('noph:') === 0) ids.push(k.slice(5)); }
      const seedAdd = [];
      for (const id of ids) {
        if (!id) continue;
        // صنف كتالوج: مفتاحه بيروح للإعدادات مش لصف في جدول المعدات
        if (String(id).startsWith('seed-')) { seedAdd.push(id.slice(5)); continue; }
        if (NOPH_NOCOL || !DB.patch) continue;
        try { if (localStorage.getItem('nophm:' + id) === '1') continue; } catch (x) { }
        const r = await DB.patch(TB, id, { no_photo: true });
        if (r && r.ok && r.row && ('no_photo' in r.row)) { try { localStorage.setItem('nophm:' + id, '1'); } catch (x) { } }
        else if (r && r.nocol) NOPH_NOCOL = true;   // العمود لسه مش موجود: نسيب الحالة على الموبايل زي دلوقتي
      }
      // صف في الداتابيز معلّم من الموبايل وليه seed_key: نضمّن مفتاحه في الإعدادات كمان
      ((S() && S().equip) || []).forEach(r => {
        try { if (r && r.seed_key && (r.no_photo === true || NOPH(r.id))) seedAdd.push(r.seed_key); } catch (x) { }
      });
      if (seedAdd.length) {
        const st = Object.assign({}, S().settings || {});
        const a = Array.isArray(st.eqNoPhotoSeeds) ? st.eqNoPhotoSeeds.slice() : [];
        let ch = false;
        seedAdd.forEach(k => { if (k && a.indexOf(k) < 0) { a.push(k); ch = true; } });
        if (ch) {
          st.eqNoPhotoSeeds = a;
          try { S().settings = st; } catch (x) { }
          try { localStorage.setItem('eqnophs', JSON.stringify(a)); } catch (x) { }
          try { const p = DB.saveSettings ? DB.saveSettings(st) : null; if (p && p.catch) p.catch(() => { }); } catch (x) { }
        }
        seedAdd.forEach(k => { try { if (k) localStorage.setItem('nophm:seed-' + k, '1'); } catch (x) { } });
      }
      // القايمة اللي في السيرفر هي الحكم: نحدّث كاش الأوفلاين بيها
      try { const a = SEED_NOPH_LIST(); if (a) localStorage.setItem('eqnophs', JSON.stringify(a)); } catch (x) { }
      // الصفوف المعلّمة في الداتابيز: نحدّث الكاش المحلي عشان تفضل متشالة على الجهاز ده كمان
      ((S() && S().equip) || []).forEach(r => {
        try {
          if (!r || !r.id) return;
          if (r.no_photo === true) localStorage.setItem('noph:' + r.id, '1');
          else if (r.no_photo === false) localStorage.removeItem('noph:' + r.id);
        } catch (x) { }
      });
    } catch (x) { } finally { NOPH_RUN = false; }
  };
  // الوميض: تاب المخزن بيرسم نسخة محفوظة (snapshot) قبل ما العلامات تتطبق، فصورة الصنف المشيل
  // بتظهر لجزء من الثانية وتختفي. بنطبق العلامات على النسخة نفسها قبل عرضها.
  const SEEDMAP_SAVE = () => {
    try {
      const m = {};
      ((S() && S().equip) || []).forEach(r => { if (r && r.id && r.seed_key) m[r.id] = r.seed_key; });
      localStorage.setItem('sg_eqseed', JSON.stringify(m));
    } catch (x) { }
  };
  const SEEDMAP = () => { try { return JSON.parse(localStorage.getItem('sg_eqseed') || '{}') || {}; } catch (x) { return {}; } };
  const NOPH_ANY_ROW = () => {
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ''; if (k.indexOf('noph:') === 0) return true; } } catch (x) { }
    return false;
  };
  Q.nophSnap = snap => {
    if (!snap) return snap;
    const flags = SEED_NOPH_LIST() || [];
    if (!flags.length && !NOPH_ANY_ROW()) return snap;   // مفيش أي صنف مشيل: النسخة تتعرض زي ما هي
    const map = SEEDMAP();
    // مفاتيح كتالوج مشيله ومعرفناش نربط صفوف النسخة بيها؟ ما نعرضش النسخة أصلاً بدل ما نومّض
    if (flags.length && !Object.keys(map).length) return '';
    try {
      return String(snap).replace(/<div class=eqc[\s\S]*?(?=<div class=eqc|$)/g, card => {
        const m = card.match(/A\.go\('#\/equip\/([^']+)'\)/);
        if (!m) return card;
        const id = m[1];
        const key = (String(id).indexOf('seed-') === 0) ? String(id).slice(5) : (map[id] || '');
        const hidden = NOPH(id) || (key && SEED_NOPH(key));
        if (!hidden) return card;
        return card.replace(/<img\b[^>]*>/, '<div class="eqi eqn">لا توجد صورة</div>');
      });
    } catch (x) { return snap; }
  };
  const PHW = r => {
    const a = ((r && r._ph) || []).filter(Boolean);
    r.image_path = a.length ? (a.length === 1 ? a[0] : JSON.stringify(a)) : null;
    r._phv = r.image_path;
    return r.image_path;
  };
  const normEq = l => { (l || []).forEach(PH); return l; };

  const SECS = [['كهرباء', 'قسم الكهرباء'], ['فلانشات ووصلات', 'قسم الفلانشات والوصلات'], ['قياس', 'قسم القياس'], ['صمامات', 'قسم الصمامات'], ['مضخات', 'قسم المضخات'], ['معدات بئر', 'قسم معدات البئر'], ['حفر وطين وإنتاج', 'قسم الحفر والطين والإنتاج'], ['أخرى', 'أخرى']];
  Q.SECS = SECS;

  const KEYSEC = {
    pump_jack: 'حفر وطين وإنتاج',
    double_diaphragm_pump: 'مضخات',
    centrifugal_pump: 'مضخات',
    shale_shaker: 'حفر وطين وإنتاج',
    well_test_separator: 'حفر وطين وإنتاج',
    xmas_tree: 'معدات بئر',
    wellhead: 'معدات بئر',
    annular_bop: 'معدات بئر',
    ram_bop: 'معدات بئر'
  };

  const RX = [
    ['كهرباء', /كهرب|مولد|generator|ترانس|transformer|لوحة|ريلاي|relay|overload|اوفر لود|أوفر لود|contactor|كونتاكتور|breaker|قاطع|فيوز|fuse|كابل|cable|موتور|motor|phase|فاز|مفتاح تحكم|plc|inverter|انفرتر/i],
    ['فلانشات ووصلات', /فلانش|flange|وصل|union|يونيون|tee|تيه|كوع|elbow|nipple|نيبل|reducer|ريديوسر|plug|بلج|cap|غطا|coupling|كوبلن|وصلة|ماسورة|ماسوره|pipe|gasket|جوان/i],
    ['قياس', /قياس|مؤشر|ضغط|gauge|transmitter|flow|تدفق|عداد|meter|ميزان|حرار|thermo|level|منسوب|indicator/i],
    ['صمامات', /صمام|valve|بوابه|بوابة|كروي/i],
    ['مضخات', /مضخ|طلمب|pump/i],
    ['معدات بئر', /bop|wellhead|tree|شجرة|بئر|casing|tubing/i],
    ['حفر وطين وإنتاج', /طين|حفر|شيكر|shaker|separator|فاصل|drill|mud/i]
  ];

  const secKnown = v => SECS.find(x => x[0] === String(v || '').trim());

  Q.secOfEq = r => {
    if (r.seed_key && KEYSEC[r.seed_key]) return KEYSEC[r.seed_key];
    if (secKnown(r.category)) return r.category.trim();
    const t = [r.name_ar, r.name_en, r.category].join(' ');
    if (r.category === 'صمامات') return 'صمامات';
    if (r.category === 'معدات بئر') return 'معدات بئر';
    const m = RX.find(x => x[1].test(t));
    return m ? m[0] : 'أخرى';
  };

  Q.secOfItem = i => {
    const x = (S().ids || []).find(y => y.item_id === i.id && y.kind === 'SECTION');
    if (x && secKnown(x.value)) return x.value;
    const m = RX.find(y => y[1].test([i.item_type, i.name].join(' ')));
    return m ? m[0] : 'أخرى';
  };

  const nm = v => U.norm(v);
  const SSR = /ستانلس|stainless/i;

  Q.isSS = r => SSR.test([r.name_ar, r.name_en].join(' '));

  // v435: نفس تعريف الرصيد في extras.js — الأصناف اللي ليها نفس اسم المعدة
  Q.stockOf = r => Extras.relatedItems(r);

  const typeLn = r => Q.isSS(r) ? '<div class=eqty>نوع: ستانلس</div>' : '';

  const stBadge = i => {
    const k = Extras.stock(i);
    if (!k.n) return '<span class="stb none">مفيش حركة</span>';
    return k.last && k.last.k === 'out'
      ? '<span class="stb out">خرج</span>'
      : '<span class="stb in">في المخزن</span>';
  };

  // v581: الرف بقى سطر لوحده على الكارت (شيب) بدل ما يكون ملزوق في سطر الرصيد
  const stLine = i => {
    const k = Extras.stock(i);
    return k.n ? `الرصيد ${k.net}` : 'صنف مخزون';
  };
  const shelfChip = i => {
    try {
      const k = Extras.stock(i);
      if (!k || !k.shelf) return '';
      return `<div style="margin-top:6px"><span style="display:inline-flex;align-items:center;gap:6px;background:#EEF3FB;border:1px solid #DCE5F2;border-radius:9px;padding:3px 8px"><span style="font:800 10.5px Cairo,sans-serif;color:#41506B">الرف</span><b dir="ltr" style="font:800 11px Cairo,sans-serif;color:#0F1B2D">${e(k.shelf)}</b></span></div>`;
    } catch (x) { return ''; }
  };

  const itCard = i => `<div class=eqc onclick="A.go('#/item/${i.id}')">${i.photo_path ? `<img class="eqi ph" data-p="${e(i.photo_path)}" onerror="A.phFail(this)">` : '<div class="eqi eqn">لا توجد صورة</div>'}<b>${e(i.name)}</b><small style="direction:rtl">${e([i.item_type, i.model, i.size].filter(Boolean).join(' · '))}</small>${shelfChip(i)}<p>${stLine(i)}</p><div style="margin-top:6px"><span class="stb none">مخزون</span></div></div>`;

  // v435: نفس رقم الجرد بالظبط — نفس الدالة ونفس المفاتيح
  const qtyOf = r => {
    const st = Q.stockOf(r);
    const k = Extras.balance(Extras.keyOf(r, st));
    return { st, moved: k.moved, net: k.net, sns: k.sns };
  };

  const eqCard = r => {
    const q = qtyOf(r);
    const b = q.moved
      ? (q.net > 0
        ? `<span class="stb in">العدد</span> <b style="font-size:16px">${q.net}</b>`
        : `<span class="stb out">خرج</span> <span class=sm>الرصيد ${q.net}</span>`)
      : '<span class="stb none">مفيش رصيد مسجل</span>';

    return `<div class=eqc onclick="A.go('#/equip/${r.id}')">${(r.gallery && r.gallery.length > 1 ? r.gallery.length : PH(r).length) > 1 ? `<span class=eqgc>${(r.gallery && r.gallery.length > 1 ? r.gallery.length : PH(r).length)} صور</span>` : ''}${img(r, 1, true)}<b>${e(r.name_ar)}${r.name_en ? ` - <bdi dir=ltr style="color:#6b7790;font-weight:600;font-size:13px;display:inline-block;max-width:100%">${e(r.name_en)}</bdi>` : ''}</b>${typeLn(r)}${String(r.shelf||'').trim() ? `<div style="font-size:12px;color:#6b7790;margin-top:2px">الرف: <bdi dir=ltr>${e(String(r.shelf).trim())}</bdi></div>` : ''}<p>${e(r.function_text || '')}</p><div style="margin-top:6px">${b}</div><button class="btn sm" style="margin:8px 0 0;width:100%" onclick="event.stopPropagation();A.eqMoveId('${r.id}')">${q.moved ? '+ استلام كمية' : '+ سجّل الكمية'}</button></div>`;
  };

  let SEC = '', MQ = '';

  // last painted shelf list: the tab shows it at once on the next visit, then refreshes itself
  const SNAP = 'erp_items_snap_v2';
  // النسخة القديمة (v1) كان فيها صور الكتالوج محفوظة جواها، فبتتشال مرة واحدة
  try { localStorage.removeItem('erp_items_snap_v1'); } catch (x) { }
  // v445: اللقطة الفاضية ما تمسحش لقطة فيها كروت — دي كانت بتخلي المخزن يفتح فاضي أوفلاين
  const snapSave = html => {
    try {
      if (MQ || SEC || html.length >= 300000) return;
      const old = localStorage.getItem(SNAP) || '';
      if (!(html.match(/class=eqc/g) || []).length && (old.match(/class=eqc/g) || []).length) return;
      localStorage.setItem(SNAP, html);
    } catch (x) { }
  };
  const page = (t, p, body, isList) => {
    // الرسمة المتأخرة ما ترسمش فوق شاشة تانية — بس الشرط ده ما يمنعش صفحة المعدة إنها ترسم
    // (كان بيخلي الكارت ما يفتحش لحد ما رسمة المخزن تخلص، والمستخدم يفتحه من تاني ضغطة)
    // قايمة المخزن ما ترسمش وهي مش الشاشة الحالية: تحديث الصور في الخلفية كان بيرسمها
    // فوق صفحة المعدة اللي المستخدم فتحها، فالكارت كان بيرجع للمخزن ومش بيفتح غير من تاني مرة
    if (isList && location.hash !== '#/items') return;
    const html = H().top(t, p) + body;
    // same markup as what is already on screen (the cached snapshot): do not redraw, keep scroll and taps
    const ap0 = document.getElementById('app');
    // ده للقايمة بس (نفس اللقطة اللي على الشاشة) — صفحة المعدة عمرها ما تتخطى،
    // وإلا كانت بتتخزن كـ«نفس الشكل» والقايمة اللي على الشاشة تفضل مكانها والكارت ما يفتحش
    if (isList && ap0 && ap0.__eqHtml === html && ap0.querySelector('#eql')) { Q._painted = true; return; }
    // launch warm-up: only build the cached snapshot, draw nothing
    if (Q._dry && !Q._cur) { snapSave(html); return; }
    // typing in the search box: swap only the results, so the box keeps focus and the keyboard (Arabic input) is not restarted on every key
    try {
      const ai = document.activeElement;
      if (Q._srch && ai && ai.matches && ai.matches('input[placeholder^="ابحث"]') && ap0 && ap0.contains(ai) && ap0.querySelector('#eql')) {
        const tp = document.createElement('div'); tp.innerHTML = html;
        const nl = tp.querySelector('#eql');
        if (nl) {
          ap0.querySelector('#eql').innerHTML = nl.innerHTML;
          const os = ap0.querySelector('#eqsent'), ns = tp.querySelector('#eqsent');
          if (os && !ns) os.remove(); else if (!os && ns) ap0.querySelector('#eql').insertAdjacentElement('afterend', ns);
          ap0.__eqHtml = null; return;
        }
      }
    } catch (x) { }
    H().setPage(html, 'items');
    if (ap0) ap0.__eqHtml = html;
    snapSave(html);
  };

  const PHFB = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#eef1f6"/><g fill="none" stroke="#9aa6bb" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><rect x="30" y="34" width="60" height="52" rx="7"/><circle cx="47" cy="51" r="5"/><path d="M31 79l16-16 12 12 9-9 15 13"/></g></svg>');

  A.eqImgFail = el => { try { const d = document.createElement('div'); d.className = 'eqi eqn'; d.textContent = 'لا توجد صورة'; el.replaceWith(d); } catch (x) { try { el.style.display = 'none'; } catch (y) { } } };
  // روابط الصورة المحتملة — بنجربها بالترتيب لو الأول مش موجود
  // (المسار ممكن يكون ph/... أو اسم ملف لوحده أو رابط موقّع قديم انتهت صلاحيته)
  const CAND = Object.create(null);
  const cands = p => {
    const out = [];
    try {
      const s0 = String(p || '').trim();
      if (!s0) return out;
      const base = ((window.ERP_CONFIG || {}).SUPABASE_URL || '');
      if (/^https?:/i.test(s0)) {
        const m = s0.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/([^?]+)/);
        if (m && base) out.push(base + '/storage/v1/object/public/' + m[1] + '/' + m[2]);
        out.push(s0);
        return out;
      }
      const rel = s0.replace(/^\/+/, '');
      if (!base) return out;
      if (/^ph\//.test(rel)) { out.push(base + '/storage/v1/object/public/equip-img/' + rel); }
      else {
        out.push(base + '/storage/v1/object/public/equip-img/' + rel);
        out.push(base + '/storage/v1/object/public/photos/' + rel);
        // اسم ملف لوحده: مكانه الطبيعي جوه مجلد المخزن بتاعه
        const bn = rel.split('/').pop();
        if (rel.indexOf('/') < 0) {
          const ws = (window.DB && DB.ws) || '';
          if (ws) out.push(base + '/storage/v1/object/public/equip-img/ph/' + ws + '/' + bn);
        }
      }
    } catch (x) { }
    return out;
  };
  const pubUrl = p => {
    try {
      const s0 = String(p || '').trim(); if (!s0) return '';
      const L = CAND[s0] = cands(s0);
      return L.length ? L[0] : '';
    } catch (x) { return ''; }
  };
  A._cands = cands;
  // ===== مصدر واحد لصورة المعدة =====
  // 1) مسار الصورة في الصف (image_path)  2) صورة الكتالوج كـ fallback لحد ما الترحيل يربط الصفوف
  // 3) مفيش صورة. العلامات والكاش المحلي بيتقروا هنا بس، فمفيش مكان تاني بيقرر صورة المعدة.
  Q.photoOf = r => {
    if (!r) return { kind: 'none', path: '', url: '' };
    // الأولوية الأولى: الصنف متعلّم «صورته اتشالت» → مفيش صورة خالص،
    // حتى لو فيه image_path قديم (الترحيل ممكن يكون كتبه قبل ما المستخدم يشيل الصورة)
    if (NOPH_R(r)) return { kind: 'none', path: '', url: '' };
    const p = PH(r)[0] || (r.photo_path ? String(r.photo_path) : '');
    if (p) return { kind: 'own', path: p, url: pubUrl(p) };
    if (NOPH_R(r)) return { kind: 'none', path: '', url: '' };
    return { kind: 'none', path: '', url: '' };
  };
  // ===== v447: صور المخزن تتخزن أوفلاين لوحدها =====
  // اللي بيتعرض أونلاين بيتحفظ في كاش الـSW، والباقي (تحت الشاشة أو صورة لسه اتضافت) بيتحمّل في الخلفية بالراحة
  const PRE = { done: new Set(), q: [], busy: false, sig: '' };
  const mediaCache = () => (('caches' in window) ? caches.open('sigma-media') : Promise.reject(new Error('no caches')));
  const netOK = () => { try { return !(navigator.onLine === false) && !(window.DB && DB.offline && DB.offline()); } catch (x) { return false; } };
  Q.imgUrls = () => {
    const out = [];
    try { for (const r of (S().equip || [])) { const o = Q.photoOf(r); if (!o || o.kind !== 'own') continue; const u = o.url || pubUrl(o.path); if (u) out.push(u); } } catch (x) { }
    return out;
  };
  const prePump = async () => {
    if (PRE.busy) return;
    PRE.busy = true;
    try {
      const c = await mediaCache();
      while (PRE.q.length) {
        if (!netOK()) return;                      // وقف لحد ما النت يرجع
        const u = PRE.q.shift();
        if (!u || PRE.done.has(u)) continue;
        try {
          const hit = await c.match(u, { ignoreSearch: true });
          if (!hit) { const r = await fetch(u, { cache: 'no-store' }); if (r && r.ok) await c.put(u, r.clone()); }
          PRE.done.add(u);
        } catch (x) { }
        await new Promise(r => setTimeout(r, 300)); // بالراحة: مفيش ضغط على النت ولا على الواجهة
      }
    } catch (x) { } finally { PRE.busy = false; }
  };
  Q.precache = () => {
    try {
      if (!('caches' in window)) return;
      const urls = Q.imgUrls();
      if (!urls.length) return;
      const sig = urls.join('|');
      if (sig === PRE.sig) return;                  // نفس الصور: مفيش داعي نعيد
      PRE.sig = sig;
      for (const u of urls) if (!PRE.done.has(u) && PRE.q.indexOf(u) < 0) PRE.q.push(u);
      setTimeout(() => { try { prePump(); } catch (x) { } }, 1200);
    } catch (x) { }
  };
  // إعادة محاولة اللي فشل (٣ مرات بالكتير) — بتمسح النسخة المحفوظة الأول عشان الكاش القديم ما يفضلش يرجّع صورة مكسورة
  Q.retryMisses = async () => {
    try {
      if (!netOK()) return;
      for (const im of [...document.querySelectorAll('img[data-miss]')]) {
        const n = parseInt(im.dataset.rty || '0', 10) || 0;
        if (n >= 3) continue;
        const p = im.dataset.p || ''; if (!p) continue;
        const u = (A._cands ? A._cands(p)[0] : '') || ''; if (!u) continue;
        im.dataset.rty = String(n + 1);
        delete im.dataset.miss; delete im.dataset.n; delete im.dataset.ci;
        try { im.style.background = ''; im.title = ''; } catch (x) { }
        try { const c = await mediaCache(); await c.delete(u); } catch (x) { }
        try { im.dataset.loaded = '1'; im.src = u + '?r=' + Date.now(); } catch (x) { }
      }
    } catch (x) { }
  };
  try { window.addEventListener('online', () => setTimeout(() => { try { Q.retryMisses(); Q.precache(); } catch (x) { } }, 900)); } catch (x) { }
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { try { Q.retryMisses(); } catch (x) { } }, 900); }); } catch (x) { }

  const img = (r, th, noCat) => {
    const o = Q.photoOf(r);
    if (o.kind === 'own') {
      const mp = o.path;
      // النسخة المحلية مربوطة بمسار الصورة؛ لو المسار اتغير يبقى دي نسخة قديمة تتشال
      const L = (DB.phIdGet ? DB.phIdGet(r.id, mp) : '') || (DB.phGet ? DB.phGet(mp) : '');
      if (L) return `<img class="eqi ph" src="${e(L)}">`;
      // v442: الصورة بقت رابط على السيرفر — بتتعرض على طول من غير ما تتنزّل الأول
      const U = o.url || pubUrl(mp);
      if (U) return `<img class="eqi ph" src="${e(U)}" data-p="${e(mp)}" data-loaded="1" onerror="A.phFail(this)">`;
      return `<img class="eqi ph" data-p="${e(mp)}" data-ci="0" data-id="${e(r.id)}" data-fb="${e(PHFB)}" onerror="A.phFail(this)">`;
    }
    // الصنف اللي صورته اتشالت: نص صريح («لا توجد صورة») مش أيقونة تحميل
    if (NOPH_R(r)) return '<div class="eqi eqn">لا توجد صورة</div>';
    return r.pend ? '<div class="eqi eqn" style="opacity:.4"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 15l-5-5L5 21"/></svg></div>' : '<div class="eqi eqn">لا توجد صورة</div>';
  };
  Q.img = img;   // نفس الرسمة بتتستخدم في أي شاشة تانية (زي اختيار المعدة في الإذن)

  // رابط صورة الكتالوج لصف — الترحيل بيستخدمه عشان يربط كل معدة بمسار حقيقي في التخزين
  const withT = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

  // v501: نسخة محلية خاصة بجدول المعدات — بتتحفظ بعد أي سحب ناجح، ومبتتمسحش لو السيرفر فشل أو رجع فاضي.
  // بتتخزن في IndexedDB (مكان واسع) وفي localStorage كخط تاني، وبتتقرا الأول أوفلاين.
  const EQLK = 'sg_eq_local', EQLV = 'eq_local';
  const eqLocalRead = async () => {
    let rows = [];
    try { const v = JSON.parse(localStorage.getItem(EQLK) || 'null'); if (Array.isArray(v) && v.length) rows = v; } catch (x) { }
    if (!rows.length) {
      try { const v = await DB.kvGet(EQLV); const a = v ? JSON.parse(v) : null; if (Array.isArray(a) && a.length) rows = a; } catch (x) { }
    }
    return rows;
  };
  const eqLocalWrite = rows => {
    if (!rows || !rows.length) return;
    const clean = rows.map(r => { const o = Object.assign({}, r); delete o._ph; delete o._phv; delete o.img_inline; delete o.gallery; return o; });
    try { localStorage.setItem(EQLK, JSON.stringify(clean)); } catch (x) { }
    try { DB.kvPut(EQLV, JSON.stringify(clean)); } catch (x) { }
  };
  // بتملا S().equip من النسخة المحلية: كاش الجداول الأول (سريع)، وبعده النسخة الخاصة
  const eqLocalFill = async () => {
    let rows = [];
    try { rows = (DB.cache ? DB.cache(TB) : []).filter(r => r && !r.deleted_at); } catch (x) { rows = []; }
    if (!rows.length) rows = await eqLocalRead();
    if (rows.length) { S().equip = normEq(rows); return true; }
    return false;
  };

  // ===== v501: نسخة الأصناف المحلية =====
  // الصفوف بتتكتب بعد أي سحب ناجح، وبتتقرا الأول قبل أي شبكة، ومبتتمسحش لو السيرفر فشل أو رجع فاضي.
  const EQSNAP = 'eqsnap';
  const eqSnapGet = async () => { try { const v = await DB.kvGet(EQSNAP); const a = v ? JSON.parse(v) : null; return Array.isArray(a) ? a : []; } catch (x) { return []; } };
  const eqSnapPut = rows => { try { if (rows && rows.length) DB.kvPut(EQSNAP, JSON.stringify(rows)); } catch (x) { } };
  Q.localRows = () => {
    try { return (DB.cache ? DB.cache(TB) : []).filter(r => r && !r.deleted_at); } catch (x) { return []; }
  };
  const offNowQ = () => { try { return !!(window.DB && DB.offline && DB.offline()) || navigator.onLine === false; } catch (x) { return false; } };

  Q.load = () => {
    if (Q._loadPromise) return Q._loadPromise;

    // ١) المحلي الأول: اللي في الذاكرة، وإلا كاش الجداول — الرسم بيحصل بيه على طول
    const have = !!(S().equip && S().equip.length);
    if (!have) {
      const local = Q.localRows();
      if (local.length) S().equip = normEq(local.slice());
    }
    if (!S().equip) S().equip = [];
    const fast = !!(S().equip && S().equip.length);

    // ٢) التحديث من السيرفر في الخلفية
    const net = (async () => {
      if (offNowQ()) {
        Q.offline = true;
        if (!S().equip.length) {
          const snap = await eqSnapGet();
          if (snap.length) S().equip = normEq(snap.filter(r => r && !r.deleted_at));
        }
        try { NOPH_SYNC(); } catch (x) { }
        try { SEEDMAP_SAVE(); } catch (x) { }
        if (!S().equip.length) Q._loadPromise = null;
        return;
      }
      try {
        const rows0 = await withT(DB.list(TB), 8000);
        const fresh = normEq(rows0 || []);
        if (fresh.length) { S().equip = fresh; eqSnapPut(fresh); Q.offline = false; }
        else if (!S().equip.length) { Q.offline = true; }
        if (!fresh.length && (window.DB && DB.offline && DB.offline())) Q.offline = true;
      } catch (x) {
        Q.offline = true;
      }
      try { NOPH_SYNC(); } catch (x) { }
      try { SEEDMAP_SAVE(); } catch (x) { }
      try { if (!Q.offline) localStorage.setItem('sg_eq_seeded', '1'); } catch (x) { }
      if (!S().equip.length) Q._loadPromise = null;
    })().catch(x => {
      Q._loadPromise = null;
      throw x;
    });

    Q._loadPromise = net;

    if (fast) {
      net.then(() => { try { Q._main && Q._main(); } catch (x) { } }).catch(() => { });
      return Promise.resolve();
    }
    return (async () => {
      const snap = await eqSnapGet();
      if (snap.length && !S().equip.length) {
        S().equip = normEq(snap.filter(r => r && !r.deleted_at));
        try { Q._main && Q._main(); } catch (x) { }
      }
      return net;
    })();
  };

  // الصور بتوصل بعد فتح التطبيق، فلما توصل نرسم تاني
  window.addEventListener('equipthumb', function () {
    try { Q.patchImgs && Q.patchImgs(); Q._main && Q._main(); } catch (x) { }
  });

  // Call this after any equipment create, edit or delete.
  // تحميل مسبق في الخلفية (بيملأ الكاش بس)
  Q.preload = () => Q.load().catch(() => { });

  Q.invalidate = () => {
    Q._loadPromise = null;
    try { window.__bumpData && window.__bumpData(); } catch (e) { }
  };

  const NEEDROWS = () => (S().equip || []).filter(r => r && PH(r).length);

  // v442: مفيش ملفات صور في التطبيق — كل صورة بتتحل من image_path بتاع الصف
  Q.loadAllImgs = async () => { };
  Q.media = () => Promise.resolve(false);
  Q.patchImgs = () => { };
  Q.mediaCheck = () => Promise.resolve();
  Q.retryMissing = async () => { };
  Q.loadImg = async () => true;
  Q.secImgs = async () => { };

  Q.warm = async () => {
    try {
      // تخزين دائم: نطلب من الموبايل ما يمسحش صور المخزن لو المساحة قلت
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (x) { }
      if (Q._cur) return;
      let have = ''; try { have = localStorage.getItem(SNAP) || ''; } catch (x) { }
      if (have) { return; }   // v437: مفيش تحميل في الخلفية — الشاشة اللي محتاجة المعدات بتستناها
      Q._dry = true;
      await Q._main();
      Q._dry = false;
      Q.media();
    } catch (x) { } finally { Q._dry = false; }
  };

  // never leave a blank page: show a loading card with the tab bar at once, and a readable error with retry if loading fails or hangs
  Q.main = async function () {
    const h0 = location.hash, mine = {};
    PAINTED = false;
    Q._cur = h0; Q._tok = mine;
    let tm;
    try {
      const ap = document.getElementById('app');
      let snap = ''; try { snap = localStorage.getItem(SNAP) || ''; } catch (x) { }
      try { snap = Q.nophSnap(snap); } catch (x) { }   // العلامات تتطبق قبل العرض: مفيش وميض صورة
      PAINTED = !!snap;
      if (ap && location.hash === h0) { ap.__eqHtml = snap; } if (ap && location.hash === h0) H().setPage(snap || '<div class=skl><div class=skl-h></div><div class=skl-b></div><div class=skl-b></div><div class=skl-b></div><div class=skl-b></div></div>', 'items');
      setTimeout(() => { try { Q.media(); } catch (x) { } }, 0); // الصور المصغّرة تتطلب مع أول رسمة حتى لو الشاشة جاية من الكاش
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      await Promise.race([Q._main(), new Promise((_, rj) => { tm = setTimeout(() => rj(new Error('تحميل المخزن اتأخر')), 30000); })]);
    } catch (x) {
      console.error('equip main', x);
      Q._loadPromise = null;
      if (location.hash === h0 && !PAINTED) H().setPage('<div class=card>مش قادر يفتح المخزن: ' + String((x && x.message) || x).replace(/[<>&]/g, '') + '<br><br><span class=chip onclick="location.reload()">إعادة المحاولة</span></div>', 'items');
    } finally {
      clearTimeout(tm);
      if (Q._tok === mine) Q._cur = null;
    }
  };

  Q._main = async function () {


    // صور الأقسام بتتحمّل بعد ما الكروت ترسم — واللي عليها الدور بس

    await Q.load();

    const eq = S().equip.slice().sort(
      (a, b) => (a.sort ?? 999) - (b.sort ?? 999) ||
        String(a.name_ar).localeCompare(String(b.name_ar), 'ar')
    );

    const its = S().items.slice().sort(
      (a, b) => String(a.name).localeCompare(String(b.name), 'ar')
    );

    const linked = new Set();
    eq.forEach(r => Q.stockOf(r).forEach(i => linked.add(i.id)));

    const ent = eq.map(r => ({
      k: 'e',
      r,
      sec: Q.secOfEq(r),
      t: text(r) + ' ' + qtyOf(r).sns.join(' ')
    })).concat(
      its.filter(i => !(MQ && linked.has(i.id))).map(i => ({
        k: 'i',
        i,
        sec: Q.secOfItem(i),
        t: [i.name, i.item_type, i.model, i.size, i.part_no, i.description]
          .concat(S().ids.filter(x => x.item_id === i.id).map(x => x.value))
          .join(' ')
      }))
    );

    const inQ = ent.filter(x => !MQ || U.fuzzy(MQ, x.t) > 0);
    const cnt = k => inQ.filter(x => !k || x.sec === k).length;
    const shown = inQ.filter(x => !SEC || x.sec === SEC);
    const secName = (SECS.find(x => x[0] === SEC) || [])[1];

    const chips = `<div class=fscroll style="padding:10px 0 0"><span class="fc ${!SEC ? 'on' : ''}" onclick="A.eqS('')">الكل<em>${cnt('')}</em></span>${SECS.map(x => `<span class="fc ${SEC === x[0] ? 'on' : ''}" onclick="A.eqS('${x[0]}')">${e(x[0])}<em>${cnt(x[0])}</em></span>`).join('')}</div>`;

    const PG = 20, card1 = x => x.k === 'e' ? eqCard(x.r) : itCard(x.i);
    Q._more = shown.length > PG ? { list: shown, n: PG, card: card1 } : null;
    try { const vis = shown.slice(0, PG).map(x => x.sec); setTimeout(() => { try { secImgs(vis); } catch (e) { } }, 400); } catch (e) { }
    // أوفلاين والصفوف مش موجودة في الكاش؟ نسيب آخر قايمة معروضة على الشاشة بدل ما نمسحها بقايمة فاضية
    // v577: كان بيرجع قبل Q.progressive() فالقايمة القديمة تقف عند 20 كارت في وضع الاوفلاين
    if (!shown.length && PAINTED && (Q.offline || (window.DB && DB.offline && DB.offline()))) { try { Q.progressive(); } catch (e) { } return; }
    const body = shown.length
      ? shown.slice(0, PG).map(card1).join('')
      : `<div class=card style="grid-column:1/-1"><div class=sm style="margin-bottom:8px">${MQ ? 'مفيش نتيجة. جرّب كلمة أقصر.' : (secName ? e(secName) + ' فاضي لسه.' : 'لسه مفيش معدات.')} ضيف أول معدة هنا.</div></div>`;

    page(
      'المخزن',
      `${eq.length + its.length} معدة في المخزن`,
      `<div style="padding:10px 14px 0"><div class=sm style="line-height:1.7;margin-bottom:8px">كل اللي في المخزن في مكان واحد، مقسوم أقسام: الصورة والشرح، والرصيد والـ SN/PN والرف. أي معدة هنا بتتعامل كأنها في المخزن، وبتقارن بيها الصورة لما تصوّر.</div>${Extras.qrBtn()}<input placeholder="ابحث: اسم، SN، PN، مقاس..." value="${e(MQ)}" oninput="A.eqM(this.value)">${chips}</div><div class=eqg id=eql style="margin-top:8px">${body}</div>${Q._more ? '<div id=eqsent style="height:1px"></div>' : ''}${ADD_FAB}`
      , true
    );
    // الصور اللي متخزنة على الموبايل بتوصل أسرع من رسم القايمة، فبتتلزق هنا بعد الرسم على طول.
    // (كانت بتتحمّل قبل ما الصفوف تتولد، فما كانتش بتتلزق على حاجة والقايمة تفضل من غير صور)

    try { Q.patchImgs(); } catch (x) { }
    Q.progressive();
    // v447: بعد ما القايمة ترسم، نحمّل صور المخزن الباقية في الخلفية (أونلاين بس وبالراحة)
    try { Q.precache(); } catch (x) { }
  };

  // زرار إضافة عايم فوق شريط التنقل — بيفتح شيت فيه الاختيارين، فمش محتاج تنزل لآخر القايمة
  const ADD_FAB = '<div id=addfab onclick="A.addMenu()" style="position:fixed;left:16px;bottom:calc(var(--navh,64px) + 14px);z-index:9998;width:54px;height:54px;border-radius:50%;background:#0F1B2D;box-shadow:0 12px 28px rgba(15,27,45,.30);display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F5B942" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div>';
  A.addMenu = () => {
    try { const o0 = document.getElementById('addmenu'); if (o0) o0.remove(); } catch (x) { }
    const o = document.createElement('div'); o.id = 'addmenu';
    o.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(15,27,45,.42)';
    o.innerHTML = '<div style="position:absolute;left:0;right:0;bottom:0;background:#fff;border-radius:22px 22px 0 0;padding:10px 14px calc(20px + var(--sbh,0px));box-shadow:0 -10px 30px rgba(15,27,45,.18);direction:rtl">'
      + '<div style="width:42px;height:5px;border-radius:3px;background:#D7DCE6;margin:4px auto 14px"></div>'
      + '<div onclick="A.addPick(1)" style="display:flex;align-items:center;gap:12px;padding:14px;border:1.5px solid #E6EAF1;border-radius:16px;margin-bottom:10px;cursor:pointer">'
      + '<div style="width:40px;height:40px;border-radius:12px;background:#0F1B2D;display:flex;align-items:center;justify-content:center;flex:none"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F5B942" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div>'
      + '<div style="flex:1"><div style="font:800 14.5px/1.4 Cairo,sans-serif;color:#0F1B2D">معدة جديدة</div><div style="font:500 12px/1.5 Cairo,sans-serif;color:#6B7790">بصورة واسم وقسم</div></div>'
      + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9AA6B2" stroke-width="2.2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></div>'
      + '<div onclick="A.addPick(2)" style="display:flex;align-items:center;gap:12px;padding:14px;border:1.5px solid #E6EAF1;border-radius:16px;cursor:pointer">'
      + '<div style="width:40px;height:40px;border-radius:12px;background:#F2F5FA;display:flex;align-items:center;justify-content:center;flex:none"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0F1B2D" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg></div>'
      + '<div style="flex:1"><div style="font:800 14.5px/1.4 Cairo,sans-serif;color:#0F1B2D">صنف مخزون (بـ SN/PN)</div><div style="font:500 12px/1.5 Cairo,sans-serif;color:#6B7790">من غير صورة، بالرصيد والرقم</div></div>'
      + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9AA6B2" stroke-width="2.2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></div></div>';
    o.onclick = ev => { if (ev.target === o) o.remove(); };
    document.body.appendChild(o);
  };
  A.addPick = n => {
    try { const o = document.getElementById('addmenu'); if (o) o.remove(); } catch (x) { }
    if (n === 1) { try { A.eqNew(); } catch (x) { } } else { try { A.itNew(); } catch (x) { } }
  };

  // progressive render: the first 20 cards at once, the rest as the user scrolls
  Q.progressive = () => {
    if (Q._io) { try { Q._io.disconnect(); } catch (x) { } Q._io = null; }
    if (Q._sc) { try { window.removeEventListener('scroll', Q._sc); } catch (x) { } Q._sc = null; }
    const st0 = Q._more, g0 = document.getElementById('eql');
    if (!st0 || !g0) return;
    // v575: السنتينل مش بيكون موجود دايما وقت النداء (الصفحة بتترسم أو بترجع من الكاش)،
    // وكانت القايمة بتقف عند 20 كارت ومتنزلش. بنحاول تاني، وبنحط احتياطي على السكرول.
    let tries = 0;
    const arm = () => {
      const sent = document.getElementById('eqsent');
      if (!sent) { if (++tries <= 30) { try { requestAnimationFrame(arm); } catch (e) { setTimeout(arm, 30); } } return; }
      hook(sent);
    };
    const hook = sent => {
      const st = st0, g = g0;
    const fill = () => {
      if (Q._more !== st || !g.isConnected) return;
      const end = Math.min(st.n + 20, st.list.length);
      const chunk = st.list.slice(st.n, end);
      g.insertAdjacentHTML('beforeend', chunk.map(st.card).join(''));
      st.n = end;
      try { secImgs(chunk.map(x => x.sec)); } catch (e) { }
      // مفيش dispatchEvent('resize') هنا: كان بيشغّل قياس الواجهة ويعيد حساب المتغيّرات
      // في الصفحة تتحرك تحت صباع المستخدم وهو بينزل — ده كان سبب الهزة
      if (st.n >= st.list.length) { sent.remove(); if (Q._io) { Q._io.disconnect(); Q._io = null; } }
    };
    // احتياطي: لو السنتينل ما اترصدش لاي سبب، السكرول نفسه بيكمل
    Q._sc = () => {
      try {
        if (Q._more !== st || st.n >= st.list.length) return;
        const r = sent.getBoundingClientRect();
        if (r.top < (window.innerHeight || 800) + 900) fill();
      } catch (e) { }
    };
    try { window.addEventListener('scroll', Q._sc, { passive: true }); } catch (e) { }
    if (!('IntersectionObserver' in window)) { while (st.n < st.list.length) fill(); return; }
    Q._io = new IntersectionObserver(en => { if (en.some(x => x.isIntersecting)) fill(); }, { rootMargin: '600px 0px' });
    Q._io.observe(sent);
    };
    arm();
  };

  A.eqS = v => {
    SEC = v;
    Q.main().then(() => {
      const c = document.querySelector('.fscroll .fc.on');
      if (c) c.scrollIntoView({ inline: 'center', block: 'nearest' });
    });
  };

  // Debounce search to avoid rebuilding the entire page for each keystroke.
  let SEARCH_TIMER = 0;

  A.eqM = v => {
    MQ = v;
    clearTimeout(SEARCH_TIMER);

    SEARCH_TIMER = setTimeout(() => {
      const i0 = document.querySelector('input[placeholder^="ابحث"]');
      if (i0 && document.activeElement === i0 && document.getElementById('eql') && /^#\/items/.test(location.hash)) {
        Q._srch = true;
        Q._main().then(() => { try { Q.progressive(); } catch (x) { } }).catch(() => { }).finally(() => { Q._srch = false; });
        return;
      }
      Q.main().then(() => {
        const i = document.querySelector('input[placeholder^="ابحث"]');
        if (i) {
          i.focus();
          i.setSelectionRange(v.length, v.length);
        }
      });
    }, 140);
  };

  A.eqNew = () => {
    Q.prefill = SEC && SEC !== 'أخرى' ? { category: SEC } : {};
    A.go('#/equip/new');
  };

  A.itNew = () => {
    Q.itSec = SEC && SEC !== 'أخرى' ? SEC : '';
    A.go('#/item/new');
  };

  A.eqSnAdd = id => {
    const r = (S().equip || []).find(x => x.id === id);
    if (!r) return;

    const old = document.getElementById('eqq');
    if (old) old.remove();

    const d = document.createElement('div');
    d.id = 'eqq';
    d.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:99;display:flex;align-items:flex-end;justify-content:center';

    d.innerHTML = `<div style="background:#fff;width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:16px 16px 22px;box-sizing:border-box"><b style="font-size:16px">${e(r.name_ar)}</b><div class=sm style="margin:4px 0 8px">أضف أرقام تسلسلية للكمية المسجلة. الكمية مش بتتغير.</div><label>رقم تسلسلي (SN)</label><textarea id=eqqs dir=ltr rows=4 placeholder="واحد في كل سطر، أو افصل بفاصلة"></textarea><button class=btn onclick="A.eqSnSave('${r.id}')">حفظ</button><button class="btn sec" onclick="document.getElementById('eqq').remove()">إلغاء</button></div>`;

    d.addEventListener('click', ev => {
      if (ev.target === d) d.remove();
    });

    document.body.appendChild(d);
  };

  A.eqSnSave = id => G(async () => {
    const r = (S().equip || []).find(x => x.id === id);
    if (!r) return;

    const sns = String((document.getElementById('eqqs') || {}).value || '')
      .split(/[\n,،;]+/)
      .map(x => x.trim())
      .filter(Boolean);

    if (!sns.length) return H().toast('اكتب رقم واحد على الأقل');

    let it = Q.stockOf(r)[0];

    if (!it) {
      it = { id: DB.uid(), name: r.name_ar, item_type: r.name_ar };
      await DB.save('items', it);
    }

    const have = new Set(
      S().ids.filter(x => x.item_id === it.id).map(x => U.norm(x.value))
    );

    const rows = sns
      .filter(s => !have.has(U.norm(s)))
      .map(s => ({ id: DB.uid(), item_id: it.id, kind: 'SN', value: s }));

    if (rows.length) await DB.saveMany('item_ids', rows);

    const q = document.getElementById('eqq');
    if (q) q.remove();

    await H().reload();
    H().toast('اتضافت ' + rows.length + ' SN');
    Q.main();
  });

  A.eqMoveId = id => {
    const r = (S().equip || []).find(x => x.id === id);
    if (!r) return;

    const old = document.getElementById('eqq');
    if (old) old.remove();

    const d = document.createElement('div');
    d.id = 'eqq';
    d.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:99;display:flex;align-items:flex-end;justify-content:center';

    d.innerHTML = `<div style="background:#fff;width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:16px 16px 22px;box-sizing:border-box"><b style="font-size:16px">${e(r.name_ar)}</b><div class=sm style="margin:4px 0 8px">سجّل اللي عندك بس. الرقم التسلسلي اختياري.</div><label>الكمية (إجباري)</label><input id=eqqn type=number inputmode=numeric min=0 placeholder="مثلاً 3"><label>رقم تسلسلي (SN) - اختياري، تقدر تضيفه بعدين</label><textarea id=eqqs dir=ltr rows=3 placeholder="واحد في كل سطر، أو افصل بفاصلة"></textarea><div class=sm style="margin:4px 0">الكمية بتتسجل دايماً. لو لسه ملقيتش الأرقام التسلسلية سيبها فاضية وتضيفها بعدين من كارت المعدة.</div><button class=btn onclick="A.eqQtyGo('${r.id}')">متابعة لإذن الاستلام</button><button class="btn sec" onclick="document.getElementById('eqq').remove()">إلغاء</button></div>`;

    d.addEventListener('click', ev => {
      if (ev.target === d) d.remove();
    });

    document.body.appendChild(d);
    setTimeout(() => {
      const i = document.getElementById('eqqn');
      if (i) i.focus();
    }, 50);
  };

  A.eqQtyGo = id => {
    const r = (S().equip || []).find(x => x.id === id);
    if (!r) return;

    const n = parseInt((document.getElementById('eqqn') || {}).value, 10);
    const sns = String((document.getElementById('eqqs') || {}).value || '')
      .split(/[\n,،;]+/)
      .map(x => x.trim())
      .filter(Boolean);

    if (!Number.isFinite(n) || n <= 0) {
      return H().toast('اكتب الكمية الأول (إجباري)');
    }

    const qty = n;
    const q = document.getElementById('eqq');
    if (q) q.remove();

    const B = () => H().blankLine();
    const L = [];
    const dsc = String(r.descr || r.name_en || r.name_ar || '').trim();

    // لو مفيش SN مكتوب، نجيبه أوتوماتيك من الأرقام المسجلة على المعدة
    let auto = [];
    if (!sns.length) {
      try {
        auto = (Q.stockOf(r) || []).map(i => (S().item_ids || S().ids || []).filter(x => x.item_id === i.id && x.kind === 'SN').map(x => x.value)).reduce((a, b) => a.concat(b), []).filter(Boolean);
      } catch (x) { auto = []; }
    }

    if (auto.length && auto.length === qty) {
      auto.forEach(s => L.push(Object.assign(B(), { description: dsc, qty: 1, sn: s, item_id: r.id })));
    } else if (auto.length) {
      L.push(Object.assign(B(), { description: dsc, qty, sn: auto.join(', '), item_id: r.id }));
    } else if (sns.length > 1 && sns.length === qty) {
      sns.forEach(s => L.push(Object.assign(B(), { description: dsc, qty: 1, sn: s, item_id: r.id })));
    } else {
      L.push(Object.assign(B(), { description: dsc, qty, sn: sns.join(', '), item_id: r.id }));
    }

    A.eqMove('entry', r.name_ar, '', L);
  };

  A.eqMove = (t, name, sn, linesOverride) => {
    const h = H();
    Extras.flags = null;

    h.S.F = {
      doc: {
        id: DB.uid(),
        isNew: true,
        doc_type: t,
        doc_year: new Date().getFullYear(),
        doc_no: '',
        sys_no: '',
        doc_date: U.today(),
        revision: 1,
        customer: '',
        eq_description: '',
        maintenance_name: '',
        warehouse_name: '',
        confirm_name: '',
        receiver: '',
        vehicle_no: '',
        driver: '',
        vehicle_note: ''
      },
      lines: linesOverride || [
        Object.assign(h.blankLine(), {
          description: name,
          sn: sn || ''
        })
      ],
      orig: [],
      keep: true
    };

    location.hash = '#/doc/new/' + t;
  };

  const text = r => [
    r.name_ar,
    r.name_en,
    r.function_text,
    r.explanation,
    r.parts
  ].join(' ');

  const cards = list => list.length
    ? list.map(r => `<div class=eqc onclick="A.go('#/equip/${r.id}')">${PH(r).length > 1 ? `<span class=eqgc>${PH(r).length} صور</span>` : ''}${img(r, 1, true)}<b>${e(r.name_ar)}</b><small>${e(r.name_en || '')}</small><p>${e(r.function_text || '')}</p></div>`).join('')
    : '<div class=card>مفيش معدات بالاسم ده</div>';

  async function list() {
    A.go('#/items');
  }

  // مرة واحدة لكل صف: صورة المستخدم تتكتب جوه الصف، فالقايمة متستناش حاجة بعد كده
  let OWNQ = false;
  async function ownAll() {
    if (OWNQ) return; OWNQ = true;
    try {
      const rows = (S().equip || []).filter(r => {
        const p0 = r && PH(r)[0];
        return !!(r && p0 && !((DB.phIdGet && DB.phIdGet(r.id, p0)) || (DB.phOkGet && DB.phOkGet(r.id))));
      });
      for (const r of rows) {
        const p0 = PH(r)[0];
        // علامة phok لا تُكتب إلا بعد التحقق من وجود الملف المحلي فعلياً.
        const d = await (DB.phLocalOnly ? DB.phLocalOnly(p0) : '');
        if (!d) continue;
        try { if (DB.phOkSet) DB.phOkSet(r.id); } catch (x) { }
        try {
          document.querySelectorAll('img[data-p]').forEach(im => {
            if (im.dataset.p === p0) { im.src = d; im.removeAttribute('data-p'); im.dataset.loaded = '1'; }
          });
        } catch (x) { }
      }
    } catch (x) { }
    OWNQ = false;
  }
  try { window.EQ_OWN = ownAll; } catch (x) { }
  A.eqq = v => {
    q = v;
    const l = S().equip.filter(r => !v || U.fuzzy(v, text(r)) > 0);
    const _eql = document.getElementById('eql'); if (!_eql) return;
    _eql.innerHTML = cards(l);

    try {
      for (const i of document.querySelectorAll('#eql img[data-p]')) {
        try { const u = await (DB.photoLocal ? DB.photoLocal(i.dataset.p) : DB.photoUrl(i.dataset.p)); if (u && i.isConnected) i.src = u; } catch (x) { }
      }
    } catch (x) {}
    try { ownAll(); } catch (x) { }
  };

  async function view(id) {
    if (location.hash.split('/')[2] !== id) return;
    if (location.hash.split('/')[2] !== Q.lastId) {
      GI = 0; GII = 0;
      Q.lastId = location.hash.split('/')[2];
    }

    // الرسم من اللي عندنا على طول (الكاش) والتحديث يكمّل في الخلفية — مفيش تعليق الشاشة مستنية الشبكة
    if (!(S().equip && S().equip.length)) { try { await Q.load(); } catch (x) { } }
    else { try { Q.load(); } catch (x) { } }
    try { Q.media(); } catch (x) { }

    const r = (S().equip || []).find(x => x.id === id);
    if (!r) return A.go('#/items');

    const parts = (Array.isArray(r.parts) ? r.parts : String(r.parts || '').split(/[،,]/))
      .map(x => x.trim())
      .filter(Boolean);

    const phs = PH(r);
    const ins = phs.slice(1);
    const seedG = !!(r.gallery && r.gallery.length);
    const g = seedG
      ? r.gallery.map(x => x.photo ? x : Object.assign({}, x, {
          photo: pubUrl(x.path || x.image_path || '')
        }))
      : (ins.length ? [{ label: 'صورة حقيقية', path: phs[0] }, { label: 'الأجزاء الداخلية', path: ins[0] }] : null);

    const c = g ? (g[GI] || g[0]) : r;
    Q.gN = g ? g.length : 0;

    if (location.hash.split('/')[2] !== id) return;
    const ownPath = (!seedG && g && GI === 1) ? (ins[GII] || ins[0]) : (c && c.path);
    // صور الكتالوج اتشالت من صفحة المعدة كمان (بطلب محمد ١٢-١٢): الشكل يبقى واحد بره وجوه —
    // صور المستخدم بس، ولو مفيش تبقى «لا توجد صورة».
    const big = g ? (ownPath ? Object.assign({}, r, { image_path: ownPath, _ph: [ownPath], img_inline: null, img_thumb: null }) : Object.assign({}, r, { img_inline: null, img_thumb: null, img_full: null })) : r;
    const addTile = `<label style="width:62px;height:62px;border:1px dashed #9AA6B2;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:24px;line-height:1;color:#6B7790;cursor:pointer;flex:none;background:var(--bg2)"><input type=file accept="image/*" multiple hidden onchange="A.eqAddIn(this,'${r.id}')">+</label>`;
    const thumbs = (!seedG && g && GI === 1) ? `<div style="display:flex;gap:8px;overflow-x:auto;margin:10px 0 0">${ins.map((pp, i) => `<img data-p="${e(pp)}" onclick="A.eqIn(${i})" style="width:62px;height:62px;object-fit:cover;border-radius:12px;border:2px solid ${i === GII ? '#0F1B2D' : 'var(--line)'};background:#fff;cursor:pointer;flex:none">`).join('')}${addTile}</div>` : '';

    page(
      r.name_ar,
      e(r.name_en || ''),
      `<div class="card eqd"><div class=eqz onclick="A.eqZoom(this)">${img(big)}${(big.img_inline || r.image_path) ? '<span class=eqh>اضغط للتكبير</span>' : ''}</div>${g && g.length > 1 ? `<div class=eqt>${g.map((x, i) => `<span class="chip ${i === GI ? 'on' : ''}" onclick="A.eqG(${i})">${e(x.label)}</span>`).join('')}</div>${thumbs}` : ''}${(c.credit && ownPath) ? `<div class=eqcr>صورة: ${e(c.credit)}${c.license ? ' · ' + e(c.license) : ''}${c.source_url ? ` · <a href="${e(c.source_url)}" target=_blank rel=noopener>المصدر</a>` : ''}</div>` : ''}<h3>${e(r.name_ar)}${r.name_en ? ` - <bdi dir=ltr style="color:#6b7790;display:inline-block;max-width:100%">${e(r.name_en)}</bdi>` : ''}</h3>${typeLn(r)}<label>الوظيفة</label><p>${e(r.function_text || '—')}</p><label>شرح مختصر</label><p>${e(r.explanation || '—')}</p>${r.descr ? `<label>الوصف</label><p dir=ltr style="text-align:left">${e(r.descr)}</p>` : ''}${parts.length ? `<label>الأجزاء</label><div>${parts.map(p => `<span class=chip>${e(p)}</span>`).join('')}</div>` : ''}</div>${stockBlock(r)}<button class=btn onclick="A.go('#/equip/${r.id}/edit')">تعديل</button><button class="btn sec" onclick="A.go('#/items')">رجوع للمخزن</button>`
    );
  }

  function stockBlock(r) {
    const st = Q.stockOf(r);
    const nm1 = e(r.name_ar).replace(/'/g, '');
    const q0 = qtyOf(r);
    const k0 = st.length ? Extras.stock(st[0]) : null;
    const shelf = String(r.shelf || '').trim() || (k0 && k0.shelf) || '';
    const pn = (st.length && st[0].part_no) || r.part_no || '';
    const sns = q0.sns || [];
    const net = q0.moved ? q0.net : 0;

    const grid = `<div class=eqgrid>
<div class=eqt2><small>الرصيد</small><b>${net}</b></div>
<div class=eqt2><small>أرقام SN</small><b>${sns.length || '—'}</b></div>
<div class=eqt2><small>PN</small><b dir=ltr style="font-size:18px">${pn ? e(pn) : '—'}</b></div>
<div class=eqt2><small>مكان الرف</small><b style="font-size:18px">${shelf ? e(shelf) : '—'}</b></div>
</div>`;

    // v647: الأربع أزرار بنفس المقاس والشكل — شبكة عمودين لكل صف
    // v647: الأربع أزرار شكل واحد — نفس الحجم ونفس الشكل، صفين متساويين
    const acts = `<div class=eqchips style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><span class="chip on" style="margin:0;text-align:center" onclick="A.eqMove('entry','${nm1}')">+ استلام</span><span class=chip style="margin:0;text-align:center" onclick="A.eqMove('delivery','${nm1}')">+ صرف</span></div>
${sns.length ? `<div class=eqchips>${sns.map(x => `<span class="chip dir=ltr">${e(x)}</span>`).join('')}</div>` : ''}
<div class=eqchips style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px"><span class=chip style="margin:0;text-align:center" onclick="A.eqSnAdd('${r.id}')">+ أضف SN</span><span class=chip style="margin:0;text-align:center" onclick="A.eqAddStock('${r.id}')">تعديل PN والرف</span></div>`;

    const rows = st.length ? `<div class=eqrows>${st.map(i => {
      const k = Extras.stock(i);
      const ids = S().ids.filter(x => x.item_id === i.id && x.kind !== 'SECTION' && x.kind !== 'SHELF');
      return `<div class=eqrow><div class=eqrl><b>${e(i.name)}</b><span>الرصيد ${k.net}${k.shelf ? ' · رف ' + e(k.shelf) : ''}</span>${ids.length ? `<span class=eqids>${ids.map(x => `<span class="chip dir=ltr">${e(x.kind)}: ${e(x.value)}</span>`).join('')}</span>` : ''}</div><button class="btn sm sec" style="margin:0" onclick="A.go('#/item/${i.id}')">فتح</button></div>`;
    }).join('')}</div>` : '';

    return `<div class=card><div class=hd><b>المخزون</b></div>${grid}${acts}${rows}</div>`;
  }

  A.eqAddStock = id => {
    const r = (S().equip || []).find(x => x.id === id);
    if (!r) return;

    Q.itPre = {
      name: r.name_ar,
      item_type: r.name_ar,
      description: (r.descr || r.function_text || '')
    };

    Q.itSec = Q.secOfEq(r);
    A.go('#/item/new');
  };

  A.eqG = i => {
    GI = i; GII = 0;
    view(location.hash.split('/')[2]);
  };

  // بيسأل النت بجد ويقول السبب الصح: مفيش نت، ولا فيه نت والسيرفر مش مستجيب
  async function netSay() {
    if (navigator.onLine === false) return 'مفيش نت على الموبايل. وصّل النت وجرّب تاني.';
    const u = ((window.ERP_CONFIG || {}).SUPABASE_URL || '');
    if (!u) return 'مش قادر أوصل للسيرفر. جرّب تاني.';
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(u + '/rest/v1/', { method: 'GET', cache: 'no-store', signal: ctl.signal, headers: { apikey: (window.ERP_CONFIG || {}).SUPABASE_ANON_KEY || '' } });
      clearTimeout(t);
      if (r.ok || r.status < 500) return 'النت شغال، بس السيرفر مش راضي يحمّل البيانات دلوقتي. جرّب تاني بعد شوية.';
      return 'فيه نت، والسيرفر واقع دلوقتي. جرّب تاني بعد شوية.';
    } catch (x) {
      return 'فيه نت، بس الطلب ما وصلش للسيرفر. جرّب تاني.';
    }
  }

  A.eqIn = i => {
    GII = i;
    view(location.hash.split('/')[2]);
  };

  // ضيف صور أجزاء داخلية من كارت المعدة نفسه (نفس اختيار الصور المتعدد)
  A.eqAddIn = (inp, id) => G(async () => {
    const fl = Array.prototype.slice.call(inp.files || []);
    if (!fl.length) return;
    const row = (S().equip || []).find(x => x.id === id);
    if (!row) return;
    const a = PH(row).slice();
    const start = a.length;
    const want = Math.min(fl.length, 10);
    let n = 0, upErr = '';
    for (const f of fl.slice(0, 10)) {
      try {
        const bl = await U.resizeImage(f, 900);
        if (!DB.newPhotoName || !DB.uploadPhotoBg) { a.push(await DB.uploadPhoto(bl)); n++; continue; }
        const p2 = DB.newPhotoName();
        // المسار ما يتضافش للصف غير لما يكون فيه نسخة اتحفظت (على السيرفر أو في الطابور)
        const up = await DB.uploadPhotoBg(bl, p2, '');
        if (!up || (!up.ok && !up.queued)) { upErr = (up && up.err) || upErr; continue; }
        a.push(p2); n++;
      } catch (x) { upErr = String((x && x.message) || x || ''); }
    }
    if (!n) return H().toast('الصور ما اترفعتش: ' + (upErr || 'جرّب تاني'), 8000);
    row._ph = a; PHW(row);
    try { await DB.save(TB, row); }
    catch (x) { return H().toast('مش قادر يحفظ: ' + String((x && x.message) || x), 8000); }
    Q.invalidate();
    inp.value = '';
    GII = start;
    view(id);
    H().toast(n < want ? ('اتضافت ' + n + ' صورة، و' + (want - n) + ' ما اترفعتش' + (upErr ? ': ' + String(upErr).slice(0, 60) : '')) : ('اتضافت ' + n + ' صورة ✓'), n < want ? 8000 : 2400);
  });

  // خانة العدد في تعديل معدة: بنسجل الفرق حركة تلقائية (استلام أو صرف) في الخلفية
  // عشان الرصيد اللي بيتحسب من الأذون يفضل مطابق للكارت، من غير ما المستخدم يعمل إذن بإيده
  const eqQtyDoc = async (r, type, qty) => {
    const now = new Date();
    const d = {
      id: DB.uid(), doc_type: type, doc_year: now.getFullYear(), doc_no: '', sys_no: '',
      doc_date: U.today(), revision: 1, customer: '', eq_description: '', maintenance_name: '',
      warehouse_name: '', confirm_name: '', receiver: '', created_at: now.toISOString(), total_qty: qty
    };
    // v435: بنكتب الاسم اللي المعدة بتتعرف بيه فعلاً، وبنربط بالصنف بس لو الاسم مطابق بالحرف
    // (قبل كده كان بياخد أول صنف اسمه فيه اسم المعدة، فكان ممكن الحركة تتحسب على صنف تاني)
    const nmv = String(r.name_ar || r.name_en || r.descr || '').trim();
    if (!nmv || !(qty > 0)) return;
    const st = (Q.stockOf(r) || []).find(x => U.norm(x.name) === U.norm(nmv)) || null;
    const line = {
      id: DB.uid(), document_id: d.id, line_no: 1, pr: 'S.B',
      description: nmv, qty: qty, meters: 0, tons: 0,
      sn: null, pn: null, struck: false, item_id: st ? st.id : null, parent_line_id: null
    };
    try { const s = S(); s.documents.push(d); s.lines.push(line); } catch (x) { }
    try { await DB.save('documents', d); await DB.saveMany('document_lines', [line]); }
    catch (e) { try { DB.queueSave('documents', d, [line], []); } catch (x) { } }
  };

  async function form(id) {
    await Q.load();

    const r = id ? (S().equip || []).find(x => x.id === id) : null;
    if (id && !r) return A.go('#/items');

    EF = r
      ? Object.assign({}, r)
      : Object.assign({
          id: DB.uid(),
          isNew: true,
          name_ar: '',
          name_en: '',
          function_text: '',
          explanation: '',
          parts: '',
          category: 'أخرى'
        }, Q.prefill || {});

    Q.prefill = null;
    try {
      const it0 = r ? Q.stockOf(r)[0] : null;
      const sh0 = it0 ? (S().ids || S().item_ids || []).find(x => x.item_id === it0.id && x.kind === 'SHELF') : null;
      EF._shelf0 = String((r && r.shelf) || (sh0 ? sh0.value : '') || '');
      EF._shelf = EF._shelf0;
    } catch (x) { EF._shelf0 = EF._shelf = ''; }
    try { EF._qty = (r && !r.isNew) ? (qtyOf(r).net || '') : ''; } catch (x) { EF._qty = ''; }
    draw();
  }

  function draw() {
    const r = EF;

    page(
      r.isNew ? 'إضافة معدة' : 'تعديل معدة',
      'صورة المعدة لوحدها على خلفية بيضاء',
      `<div class=card>${img(r)}<label>صورة المعدة</label><input type=file accept="image/*" multiple onchange="A.eqPhoto(this)"><div class=sm style="margin-top:6px;line-height:1.7">اضغط مطوّل على الصورة وعلّم اللي انت عايزه: أول صورة تبقى صورة المعدة، والباقي صور الأجزاء الداخلية.</div>${(PH(r).length || r.img_inline) ? `<button class="btn red" style="margin-top:8px" onclick="A.eqPhotoDel()">امسح صورة المعدة</button>` : ''}${PH(r).slice(1).length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${PH(r).slice(1).map((pp, i) => `<div style="position:relative"><img data-p="${e(pp)}" style="width:58px;height:58px;object-fit:cover;border-radius:12px;background:#fff;border:1px solid var(--line)"><span onclick="A.eqMoreDel(${i})" style="position:absolute;top:-6px;left:-6px;width:20px;height:20px;border-radius:50%;background:#C0392B;color:#fff;font-size:11px;line-height:20px;text-align:center;cursor:pointer">✕</span></div>`).join('')}</div>` : ''}<label>القسم</label><select onchange="EQF('category',this.value)">${SECS.map(x => `<option${Q.secOfEq(r) === x[0] ? ' selected' : ''}>${x[0]}</option>`).join('')}</select><label>الاسم بالعربي</label><input value="${e(r.name_ar)}" oninput="EQF('name_ar',this.value)"><label>العدد</label><input inputmode=numeric placeholder="مثال: 3" value="${e(r._qty == null ? '' : r._qty)}" oninput="EQF('_qty',this.value)"><div class=sm style="margin-top:6px;line-height:1.6">الرقم ده بيتسجل استلام تلقائي، فكارت المعدة والرصيد يفضلوا مظبوطين.</div><label>الاسم بالإنجليزي</label><input dir=ltr value="${e(r.name_en)}" oninput="EQF('name_en',this.value)"><label>الوصف بالإنجليزي (Description)</label><textarea dir=ltr style="text-align:left" placeholder="Write the full description in English" oninput="EQF('descr',this.value)">${e(r.descr || '')}</textarea><label>الرف / المكان</label><input value="${e(r._shelf || '')}" placeholder="مثال: B-3" oninput="EQF('_shelf',this.value)"><label>الوظيفة</label><textarea oninput="EQF('function_text',this.value)">${e(r.function_text)}</textarea><label>شرح مختصر</label><textarea oninput="EQF('explanation',this.value)">${e(r.explanation)}</textarea><label>الأجزاء (افصل بفاصلة)</label><input value="${e(r.parts)}" oninput="EQF('parts',this.value)"></div><button class=btn onclick="A.eqSave()">حفظ</button>${r.isNew ? '' : '<button class="btn red" onclick="A.eqDel()">حذف</button>'}<button class="btn sec" onclick="history.back()">إلغاء</button>`
    );

    try {
      document.querySelectorAll('img[data-p]').forEach(async i => {
        if (!i.src) { try { i.src = await (DB.photoLocal ? DB.photoLocal(i.dataset.p) : DB.photoUrl(i.dataset.p)); } catch (x) { } }
      });
    } catch (x) {}
    try { ownAll(); } catch (x) { }
  }

  window.EQF = (k, v) => {
    EF[k] = v;
  };

  const photoDel = async path => {
    try { if (path && window.DB && DB.delFile) await DB.delFile('equip-img', path); } catch (x) { }
  };

  A.eqPhoto = inp => G(async () => {
    const fl = Array.prototype.slice.call(inp.files || []);
    if (!fl.length) return;
    const a = PH(EF).slice();
    const prev = a[0] || null;
    let mainPath = null, added = 0, inlineNew = false, upErr = '';
    const toD = b => new Promise(res => { try { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(''); fr.readAsDataURL(b); } catch (x) { res(''); } });
    for (let i = 0; i < fl.length && i < 12; i++) {
      try {
        const bl = await U.resizeImage(fl[i], 900);
        // نسخة صغيرة تتحفظ على الموبايل وتظهر على طول، وبتتبعت مع الصورة للطابور لو الرفع فشل
        let _d = '';
        try {
          _d = await toD(bl);
          if (_d && _d.length > 300000) { try { const sb2 = await U.resizeImage(fl[i], 480); _d = await toD(sb2); } catch (x) { } }
        } catch (x) { }
        if (!DB.newPhotoName || !DB.uploadPhotoBg) {
          // نسخة قديمة من data.js: الرفع المباشر اللي بيرمي لو فشل
          const p0 = await DB.uploadPhoto(bl);
          if (i === 0) { mainPath = p0; a[0] = p0; EF.no_photo = false; NOPH_SAVE(EF.id, 0, EF.seed_key); if (_d && _d.length > 100) { DB.phIdSave(EF.id, _d, p0); DB.phSave(p0, _d); inlineNew = true; } }
          else { a.push(p0); added++; }
          continue;
        }
        const path = DB.newPhotoName();
        // الرفع الأول: مسار الصورة ما يتسجلش في الصف غير لما يكون فيه نسخة اتحفظت (على السيرفر أو في الطابور)
        const up = await DB.uploadPhotoBg(bl, path, _d || '');
        if (!up || (!up.ok && !up.queued)) { upErr = (up && up.err) || upErr; continue; }
        if (i === 0) {
          mainPath = path;
          a[0] = path;
          // رفع صورة = الصنف بقى ليه صورة، فالحالة في الداتابيز ترجع false
          EF.no_photo = false;
          NOPH_SAVE(EF.id, 0, EF.seed_key);
          // الصورة بتظهر على الموبايل في نفس اللحظة، والرفع بيكمل في الخلفية
          if (_d && _d.length > 100) { DB.phIdSave(EF.id, _d, path); DB.phSave(path, _d); inlineNew = true; }
        } else {
          a.push(path); added++;
          // نسخة محلية سريعة للعرض (زي الأول بالظبط)
          if (_d && _d.length > 100) { try { DB.phSave(path, _d); } catch (x) { } }
        }
      } catch (x) { upErr = String((x && x.message) || x || upErr); }
    }
    EF._ph = a; PHW(EF);
    if (prev && mainPath && prev !== mainPath) EF._oldPhoto = prev;
    EF.img_inline = null;
    // لو الصورة الجديدة كبيرة مفيش نسخة محلية ليها، فبنمسح نسخة الصورة القديمة
    // اللي مربوطة بالصنف — وإلا الكارت والصفحة يفضلوا يعرضوا الصورة القديمة للأبد
    if (mainPath && !inlineNew && DB.phIdDel) { try { DB.phIdDel(EF.id); } catch (x) { } }
    if (mainPath && prev && prev !== mainPath) { try { if (DB.phDel) DB.phDel(prev); } catch (x) { } }
    inp.value = '';
    draw();
    if (added) H().toast('صور المعدة + ' + added + ' صورة أجزاء داخلية ✓');
    else if (!mainPath && upErr) H().toast('الصور ما اترفعتش: ' + String(upErr).slice(0, 90), 8000);
  });

  // صور الأجزاء الداخلية: أكتر من صورة مرة واحدة
  A.eqPhotoMore = inp => G(async () => {
    const fl = Array.prototype.slice.call(inp.files || []);
    if (!fl.length) return;
    const a = PH(EF).slice();
    let n = 0, upErr = '';
    for (const f of fl.slice(0, 10)) {
      try {
        const bl = await U.resizeImage(f, 900);
        a.push(await DB.uploadPhoto(bl));
        n++;
      } catch (x) { }
    }
    EF._ph = a; PHW(EF);
    inp.value = '';
    draw();
    if (n) H().toast('اتضافت ' + n + ' صورة للداخل ✓');
  });

  A.eqMoreDel = i => G(async () => {
    const a = PH(EF).slice();
    const p = a[i + 1];
    if (!p) return;
    a.splice(i + 1, 1);
    EF._ph = a; PHW(EF);
    EF._del = (EF._del || []).concat([p]);
    draw();
  });

  A.eqPhotoDel = () => G(async () => {
    const a = PH(EF);
    if (!a.length && !EF.img_inline) return H().toast('مفيش صورة');
    if (!confirm('تشيل صورة المعدة؟')) return;
    const p = a.shift();
    if (p) EF._del = (EF._del || []).concat([p]);
    EF._ph = a; PHW(EF);
    EF.img_inline = null;
    // النسخة المحلية بتتمسح على طول، وإلا الكارت يفضل يعرض الصورة القديمة للأبد
    try { if (DB.phIdDel) DB.phIdDel(EF.id); } catch (x) { }
    try { if (p && DB.phDel) DB.phDel(p); } catch (x) { }
    if (!a.length) {
      EF.no_photo = true; NOPH_SAVE(EF.id, 1, EF.seed_key);
      // الحذف الحقيقي: الملف من التخزين + مسار الصورة من الصف — النتيجة تبان على أي جهاز
      try { if (p) await photoDel(p); } catch (x) { }
      try { if (DB.patch && !String(EF.id).startsWith('seed-')) await DB.patch(TB, EF.id, { image_path: null, no_photo: true }); } catch (x) { }
      // نفس الصف اللي على الشاشة: المسار يتشال من الذاكرة كمان عشان الصورة تختفي فورًا
      try { ((S() && S().equip) || []).forEach(rr => { if (rr && rr.id === EF.id) { rr._ph = []; rr.image_path = null; rr._phv = null; rr.no_photo = true; } }); } catch (x) { }
    }
    draw();
  });

  // v625: إضافة صنف من الشات — نفس حفظ شاشة التعديل بالظبط
  A.eqAdd = async obj => {
    const row = Object.assign({
      id: DB.uid(), name_ar: '', name_en: '', descr: '', function_text: '',
      explanation: '', parts: '', category: 'أخرى', shelf: ''
    }, obj || {});
    row.name_ar = String(row.name_ar || '').trim();
    if (!row.name_ar) throw new Error('محتاج الاسم بالعربي');
    if (!row.category) row.category = 'أخرى';
    try { row.no_photo = true; } catch (x) { }
    let saved = null;
    try { saved = await DB.save(TB, row); }
    catch (x) {
      const m = String((x && x.message) || x || '');
      if (row.descr && /descr/i.test(m)) { delete row.descr; saved = await DB.save(TB, row); }
      else if (row.shelf && /shelf/i.test(m)) { delete row.shelf; saved = await DB.save(TB, row); }
      else throw x;
    }
    try {
      const arr = S().equip || (S().equip = []);
      const fresh = Object.assign({}, row, saved || {});
      arr.push(fresh);
    } catch (x) { }
    return row;
  };

  A.eqSave = () => G(async () => {
    if (Q.offline) return H().toast(await netSay());
    if (String(EF.id).startsWith('seed-')) return H().toast('الصنف ده من الكتالوج الجاهز ومش بيتحفظ في مخزنك.');

    if (!EF.name_ar.trim()) return H().toast('اكتب اسم المعدة');
    const row = Object.assign({}, EF);
    PHW(row);

    if (!row.category || !secKnown(row.category)) {
      row.category = Q.secOfEq(EF);
    }

    // الحالة بتتحفظ على الصف نفسه في الداتابيز (no_photo) مش على الموبايل بس
    row.no_photo = PH(row).length ? false : NOPH_R(EF);
    try { NOPH_SET(row.id, row.no_photo); NOPH_MARK(row.id, row.no_photo); } catch (x) { }
    try { if (row.seed_key) SEED_NOPH_SET(row.seed_key, row.no_photo); } catch (x) { }
    delete row.isNew;
    delete row._qty;
    // v442: الرف بقى على صف المعدة نفسه
    if (EF._shelf != null) row.shelf = String(EF._shelf || '').trim();
    delete row._shelf;
    delete row._shelf0;
    delete row._oldPhoto;
    delete row.pend;
    delete row.gallery;
    delete row.img_thumb;
    delete row.img_inline;
    delete row._ph;
    delete row._del;

    let _noDesc = false, savedRow = null;
    try {
      savedRow = await DB.save(TB, row);
    } catch (x) {
      const m = String((x && x.message) || x || '');
      if (row.descr && /descr/i.test(m)) {
        delete row.descr;
        savedRow = await DB.save(TB, row);
        _noDesc = true;
      } else if (row.shelf != null && /shelf/i.test(m)) {
        // العمود لسه ما اتعملش في الداتابيز: بنحفظ باقي الصف بدل ما الحفظ كله يفشل
        delete row.shelf;
        savedRow = await DB.save(TB, row);
      } else throw x;
    }
    // الصف المحفوظ بيتحط في الذاكرة على طول، فصفحة المعدة بتفتح بالصورة الجديدة
    // من غير ما تستنى أي طلب للسيرفر
    try {
      const arr = S().equip || (S().equip = []);
      const i0 = arr.findIndex(x => x.id === row.id);
      const fresh = Object.assign({}, i0 >= 0 ? arr[i0] : {}, savedRow || row);
      delete fresh._ph; delete fresh.img_inline; delete fresh.img_thumb; delete fresh.gallery;
      PH(fresh);
      if (i0 >= 0) arr[i0] = fresh; else arr.push(fresh);
    } catch (x) { }
    try {
      const nv = String(EF._shelf || '').trim();
      if (nv && nv !== String(EF._shelf0 || '').trim()) {
        let it = Q.stockOf(row)[0];
        if (!it) { it = { id: DB.uid(), name: row.name_ar, item_type: row.name_ar }; await DB.save('items', it); }
        const ex = (S().ids || S().item_ids || []).find(x => x.item_id === it.id && x.kind === 'SHELF');
        if (ex) await DB.saveMany('item_ids', [Object.assign({}, ex, { value: nv })]);
        else await DB.saveMany('item_ids', [{ id: DB.uid(), item_id: it.id, kind: 'SHELF', value: nv }]);
        try { await H().reload(); } catch (x) { }
      }
    } catch (x) { H().toast('الرف ما اتحفظش: ' + String((x && x.message) || x)); }
    try {
      const qv = String(EF._qty == null ? '' : EF._qty).replace(/[^\d]/g, '');
      if (qv !== '') {
        const want = parseInt(qv, 10);
        const cur = qtyOf(row).net;
        if (Number.isFinite(want) && want !== cur) {
          const diff = want - cur;
          await eqQtyDoc(row, diff > 0 ? 'entry' : 'delivery', Math.abs(diff));
          try { await H().reload(); } catch (x) { }
        }
      }
    } catch (x) { H().toast('العدد ما اتسجلش: ' + String((x && x.message) || x)); }
    try {
      const keep = PH({ image_path: row.image_path });
      const junk = (EF._del || []).concat(EF._oldPhoto ? [EF._oldPhoto] : []).filter(x => x && keep.indexOf(x) < 0);
      junk.forEach(photoDel);
    } catch (x) { }
    EF._del = []; EF._oldPhoto = null;
    Q.invalidate();

    if (Q.pendingPhoto && window.Local && Local.downloaded()) {
      try {
        S().equip = normEq(await DB.list(TB));
        await window.Local.addPhoto(row.id, Q.pendingPhoto);
      } catch (x) {}
    }

    Q.pendingPhoto = null;
    H().toast(_noDesc ? 'اتحفظت، بس الوصف محتاج سطر SQL اللي بعتّهولك' : 'اتحفظت');
    A.go('#/equip/' + row.id);
  });

  A.eqDel = () => A.askCode(
    'حذف المعدة',
    e(EF.name_ar || 'المعدة') + '<br>هتتنقل للسلة في «حسابي» وممكن ترجّعها من هناك.',
    () => G(async () => {
      await DB.remove(TB, EF.id);
      Q.invalidate();
      await H().reload();
      H().toast('تم نقل المعدة إلى السلة');
      A.go('#/items');
    })
  );

  A.eqZoom = box => {
    const im = box.querySelector('img');
    if (!im || !im.src) return;

    const o = document.createElement('div');
    o.className = 'eqo';
    o.innerHTML = '<button class=eqx>إغلاق</button><div class=eqs><img src="' + im.src.replace(/"/g, '') + '"></div>';

    const close = () => {
      o.remove();
      document.body.style.overflow = '';
    };

    o.querySelector('.eqx').onclick = close;
    o.onclick = ev => {
      if (ev.target === o) close();
    };

    let z = 1;
    const imz = o.querySelector('img');

    imz.ondblclick = () => {
      z = z > 1 ? 1 : 2.5;
      imz.style.width = (z * 100) + '%';
    };

    document.body.appendChild(o);
    document.body.style.overflow = 'hidden';
  };

  Q.go = h => {
    if (h[1] === 'new') return form(null);
    if (!h[1]) return list();
    if (h[2] === 'edit') return form(h[1]);
    return view(h[1]);
  };

  {
    let X0 = null;

    document.addEventListener('touchstart', ev => {
      X0 = ev.target.closest && ev.target.closest('.eqz')
        ? ev.touches[0].clientX
        : null;
    }, { passive: true });

    document.addEventListener('touchend', ev => {
      if (X0 === null || !Q.gN || Q.gN < 2) return;

      const dx = ev.changedTouches[0].clientX - X0;
      X0 = null;

      if (Math.abs(dx) < 50) return;

      A.eqG(Math.max(0, Math.min(
        Q.gN - 1,
        GI + (dx < 0 ? 1 : -1)
      )));
    }, { passive: true });
  }

  // فتح الكارت على لمسة واحدة: لو القايمة اتعاد رسمها بين الضغطة والرفع، الضغطة ما كانتش بتتحسب وكنت بتدوس تاني.
  // لكن لازم ما يفتحش كارت لوحده: بنتأكد إن الصباع لسه على نفس الكارت، وإن اللمسة مش على زرار جواه،
  // وإن البرنامج مش لسه بيفتح، وإن الشاشة لسه قايمة المخزن.
  (function () {
    let T = null, lastScroll = 0;
    const sy = () => (document.scrollingElement ? document.scrollingElement.scrollTop : (window.scrollY || 0));
    // أي سكرول (حتى لو مش من الصباع، زي القصور الذاتي) بيتسجل — عشان ما نفتحش كارت بالغلط وانت بتسكرول
    document.addEventListener('scroll', () => { lastScroll = Date.now(); }, { passive: true, capture: true });
    const cardOf = el => (el && el.closest) ? el.closest('.eqc') : null;
    const idOfCard = c => { const m = c && /A\.go\('([^']+)'\)/.exec(c.getAttribute('onclick') || ''); return m ? m[1] : null; };
    document.addEventListener('touchstart', ev => {
      T = null;
      const card = cardOf(ev.target);
      if (!card || ev.touches.length !== 1) return;
      const inner = ev.target.closest && ev.target.closest('button,.btn,[onclick]');
      if (inner && inner !== card) return;
      const t = ev.touches[0];
      T = { card: card, h: idOfCard(card), x: t.clientX, y: t.clientY, t: Date.now(), sy0: sy() };
      try { card.classList.add('eqp'); } catch (x) { }
    }, { passive: true });
    const clr = () => { try { document.querySelectorAll('.eqp').forEach(c => c.classList.remove('eqp')); } catch (x) { } };
    document.addEventListener('touchmove', ev => {
      clr();
      // الصباع اتحرك: ده سكرول مش ضغطة
      try {
        const t0 = T, t = ev.touches && ev.touches[0];
        if (t0 && t && (Math.abs(t.clientX - t0.x) > 10 || Math.abs(t.clientY - t0.y) > 10)) T = null;
      } catch (x) { }
    }, { passive: true });
    document.addEventListener('touchcancel', () => { T = null; clr(); }, { passive: true });
    document.addEventListener('touchend', ev => {
      clr();
      const s0 = T; T = null;
      if (!s0 || !s0.h) return;
      if (window.__LAUNCH) return;
      const t = ev.changedTouches[0];
      if (Math.abs(t.clientX - s0.x) > 12 || Math.abs(t.clientY - s0.y) > 12 || Date.now() - s0.t > 600) return;
      // لو القايمة اتحركت (سكرول) بين الضغط والرفع، أو كان فيه سكرول لسه شغال: مش ضغطة
      if (Date.now() - lastScroll < 250) return;
      if (Math.abs(sy() - s0.sy0) > 4) return;
      if (!s0.card.isConnected) return;
      if ((location.hash || '') !== '#/items') return;
      A.go(s0.h);
    }, { passive: true });
  })();

  Q.chip = () => `<span onclick="A.go('#/items')">المخزن</span>`;
  // ---------- أول فتحة: تحميل حقيقي مرة واحدة على شاشة الفتح نفسها (الحلقة حوالين اللوجو = النسبة) ----------
  const BOOTK = 'sg_boot_v1';
  Q.bootLoad = async () => {
    try { if (localStorage.getItem(BOOTK) === '1') return; } catch (e) { return; }
    if (navigator.onLine === false) return;
    const SPL = typeof window.__splProg === 'function';
    // سطر الكلام تحت الدايرة: التصميم فيه ستايل ليه (#spl .splt span) بس العنصر نفسه مش في الصفحة،
    // فبنستخدمه عشان نقول «فاضل كام» بالعدد الحقيقي من غير أي تغيير في الشكل.
    const msgEl = (() => {
      try {
        let el = document.getElementById('spmsg');
        if (el) return el;
        const box = document.getElementById('splt');
        if (!box) return null;
        el = document.createElement('span'); el.id = 'spmsg';
        box.appendChild(el);
        return el;
      } catch (e) { return null; }
    })();
    let stopped = false;
    const paint = (p, m) => { try { if (SPL) window.__splProg(p, m); } catch (e) { } try { if (msgEl) msgEl.textContent = m || ''; } catch (e) { } };
    // استنى لحد ما البرنامج يرسم شاشته الأولى عشان عدد الوحدات يطلع صح
    for (let i = 0; i < 120 && !window.__APP_UI; i++) await new Promise(r => setTimeout(r, 250));
    const rows = NEEDROWS();
    const units = Math.max(1, rows.length);
    let done = 0, bad = 0;
    // النسبة الحقيقية: 100% بس لما كل الوحدات تنجح. أي فشل بيتعدّ، وأي وحدة ما خلصتش بتتحسب فاضلة.
    const pct = () => { const p = Math.round(done / units * 100); return (bad || done < units) ? Math.min(99, p) : 100; };
    const step = ok => { if (stopped) return; done++; if (!ok) bad++; paint(pct(), ''); };
    paint(0, '');
    // التحميل بالتوازي (4 مع بعض) عشان أول فتحة تخلص بسرعة
    const jobs = [];
    for (const r of rows) {
      jobs.push(async () => {
        const paths = PH(r);
        if (!paths.length) return true;
        let got = false;
        try {
          for (const pp of paths) {
            // لا نتخطى الصورة لمجرد وجود علامة قديمة. نقرأ الملف من IndexedDB فعلياً أولاً.
            let u = DB.phLocalOnly ? await withT(DB.phLocalOnly(pp), 8000) : '';
            if (!u) u = await withT(DB.photoLocal(pp), 20000);
            if (u) got = true;
          }
        } catch (e) { }
        if (got) {
          try { if (DB.phOkSet) DB.phOkSet(r.id); } catch (e) { }
          try { if (DB.phFailDel) DB.phFailDel(r.id); } catch (e) { }
        }
        // الفشل المؤقت لا يتحول لعلامة دائمة. سيعاد المحاولة عند توفر الاتصال.
        return got;
      });
    }
    let nx = 0;
    const worker = async () => { while (nx < jobs.length) { const j = jobs[nx++]; let ok = false; try { ok = !!(await j()); } catch (e) { ok = false; } step(ok); } };
    // سقف 25 ثانية: التحميل الأول ما يعلّقش الفتح كل مرة لو صورة بتفشل
    await Promise.race([Promise.all([worker(), worker(), worker(), worker()]), new Promise(r => setTimeout(r, 25000))]);
    stopped = true;
    const left = Math.max(0, units - done);
    const missing = bad + left;
    try { Q.patchImgs(); } catch (e) { }
    if (!missing) {
      try { localStorage.setItem(BOOTK, '1'); } catch (e) { }
      paint(100, '');
      if (SPL) { try { window.__splTick && window.__splTick(); } catch (e) { } }
    } else {
      // لسه فاضل: ما بنعلّمش إن التحميل خلص (الفتحة الجاية تكمّل)، وبنقول العدد الحقيقي تحت الدايرة
      paint(pct(), 'فاضل ' + missing);
    }
    await new Promise(r => setTimeout(r, missing ? 900 : 500));
    // الفتح ما يعلّقش: الشاشة بتقفل في الحالتين
    try { (window.__splashFinish || window.__splashDone) && (window.__splashFinish || window.__splashDone)(); } catch (e) { }
  };
  setTimeout(() => { try { Q.bootLoad(); } catch (e) { } }, 900);
  setTimeout(() => { try { Q.catalogAuto(); } catch (e) { } }, 12000);
})();
