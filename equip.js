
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

  const stLine = i => {
    const k = Extras.stock(i);
    return k.n
      ? `الرصيد ${k.net}${k.shelf ? ' · رف ' + e(k.shelf) : ''}`
      : (k.shelf ? 'رف ' + e(k.shelf) : 'صنف مخزون');
  };

  const itCard = i => `<div class=eqc onclick="A.go('#/item/${i.id}')">${i.photo_path ? `<img class="eqi ph" data-p="${e(i.photo_path)}" onerror="A.phFail(this)">` : '<div class="eqi eqn">لا توجد صورة</div>'}<b>${e(i.name)}</b><small style="direction:rtl">${e([i.item_type, i.model, i.size].filter(Boolean).join(' · '))}</small><p>${stLine(i)}</p><div style="margin-top:6px"><span class="stb none">مخزون</span></div></div>`;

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

    return `<div class=eqc onclick="A.go('#/equip/${r.id}')">${(r.gallery && r.gallery.length > 1 ? r.gallery.length : PH(r).length) > 1 ? `<span class=eqgc>${(r.gallery && r.gallery.length > 1 ? r.gallery.length : PH(r).length)} صور</span>` : ''}${img(r, 1, true)}<b>${e(r.name_ar)}${r.name_en ? ` - <bdi dir=ltr style="color:#6b7790;font-weight:600;font-size:13px;display:inline-block;max-width:100%">${e(r.name_en)}</bdi>` : ''}</b>${typeLn(r)}<p>${e(r.function_text || '')}</p><div style="margin-top:6px">${b}</div><button class="btn sm" style="margin:8px 0 0;width:100%" onclick="event.stopPropagation();A.eqMoveId('${r.id}')">${q.moved ? '+ استلام كمية' : '+ سجّل الكمية'}</button></div>`;
  };

  let SEC = '', MQ = '';

  // last painted shelf list: the tab shows it at once on the next visit, then refreshes itself
  const SNAP = 'erp_items_snap_v2';
  // النسخة القديمة (v1) كان فيها صور الكتالوج محفوظة جواها، فبتتشال مرة واحدة
  try { localStorage.removeItem('erp_items_snap_v1'); } catch (x) { }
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
    if (Q._dry && !Q._cur) { try { if (!MQ && !SEC && html.length < 300000) localStorage.setItem(SNAP, html); } catch (x) { } return; }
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
    try { if (!MQ && !SEC && html.length < 300000) localStorage.setItem(SNAP, html); } catch (x) { }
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
    const cat = r.img_full || r.img_inline || r.img_thumb || '';
    if (cat) return { kind: 'cat', path: '', url: cat };
    return { kind: 'none', path: '', url: '' };
  };
  const img = (r, th, noCat) => {
    const o = Q.photoOf(r);
    if (o.kind === 'own') {
      const mp = o.path;
      // النسخة المحلية مربوطة بمسار الصورة؛ لو المسار اتغير يبقى دي نسخة قديمة تتشال
      const L = (DB.phIdGet ? DB.phIdGet(r.id, mp) : '') || (DB.phGet ? DB.phGet(mp) : '');
      if (L) return `<img class="eqi ph" src="${e(L)}">`;
      // صورة الكتالوج تظهر على طول لو موجودة، وصورة المعدة هي اللي تغلبها لما توصل
      const cat = (NOPH_R(r) ? '' : (r.img_thumb || r.img_inline || ''));
      const fb = cat || PHFB;
      return `<img class="eqi ph"${cat ? ` src="${e(cat)}"` : ''} data-p="${e(mp)}" data-ci="0" data-id="${e(r.id)}" data-fb="${e(fb)}" onerror="A.phFail(this)">`;
    }
    // الصنف اللي صورته اتشالت: نص صريح («لا توجد صورة») مش أيقونة تحميل
    if (NOPH_R(r)) return '<div class="eqi eqn">لا توجد صورة</div>';
    if (o.kind === 'cat') {
      if (!th && r.img_full) return `<img class=eqi loading=lazy decoding=async src="${e(r.img_full)}" data-full="1" onerror="A.eqImgFail(this)">`;
      return `<img class=eqi loading=lazy decoding=async src="${e(th && r.img_thumb ? r.img_thumb : o.url)}" data-full="1" onerror="A.eqImgFail(this)">`;
    }
    if (!IMGS_ON()) return '<div class="eqi eqn"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" style="opacity:.45"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l4.5-4.5 3.5 3.5 3-3L20 17"/></svg></div>';
    return r.pend ? '<div class="eqi eqn" style="opacity:.4"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 15l-5-5L5 21"/></svg></div>' : '<div class="eqi eqn">لا توجد صورة</div>';
  };
  Q.img = img;   // نفس الرسمة بتتستخدم في أي شاشة تانية (زي اختيار المعدة في الإذن)

  // رابط صورة الكتالوج لصف — الترحيل بيستخدمه عشان يربط كل معدة بمسار حقيقي في التخزين
  const catSrc = r => {
    try {
      const k = r && r.seed_key; if (!k) return '';
      const M = window.EQUIP_MEDIA || {}, T = window.EQUIP_THUMB || {}, G = window.EQIMG || {};
      const m = M[k];
      if (m && typeof m === 'object' && m.photo) return m.photo;
      if (typeof m === 'string' && m) return m;
      if (T[k]) return T[k];
      if (G[k]) return G[k];
      return r.img_full || r.img_inline || r.img_thumb || '';
    } catch (x) { return ''; }
  };

  // ترحيل مرة واحدة: كل معدة مالهاش صورة مربوطة بمسار حقيقي، التطبيق بيرفع صورة الكتالوج بتاعتها
  // للتخزين ويكتب image_path في الصف. بعد كده الصورة بقت في الداتابيز والتخزين، مش من ملفات الكود.
  let PHMIG = false;
  // حالة آخر ترحيل — محفوظة على الموبايل عشان تفضل ظاهرة بعد إعادة الفتح
  const PHMIG_KEY = 'phmig_state';
  const PHMIG_STATE = o => {
    try {
      const s = Object.assign({ ts: Date.now() }, o || {});
      localStorage.setItem(PHMIG_KEY, JSON.stringify(s));
      return s;
    } catch (x) { return null; }
  };
  Q.phMigStatus = () => { try { return JSON.parse(localStorage.getItem(PHMIG_KEY) || 'null'); } catch (x) { return null; } };
  Q.phMigText = () => {
    const s = Q.phMigStatus();
    if (!s) return 'لسه ما اشتغلش.';
    let t = '';
    try { t = new Date(s.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (x) { t = ''; }
    let line;
    if (s.why === 'busy') line = 'شغال دلوقتي…';
    else if (s.why === 'offline') line = 'ما اشتغلش: مفيش نت.';
    else if (s.why === 'already') line = 'خلص قبل كده — العلامة متسجلة في الإعدادات.';
    else if (s.why === 'error') line = 'وقف بخطأ: ' + (s.err || 'خطأ غير معروف');
    else if (s.why === 'nothing') line = 'مفيش معدات محتاجة ربط.';
    else if (s.done) line = 'خلص: اتربطت ' + (s.ok || 0) + ' معدة' + (s.bad ? '، و' + s.bad + ' مالهمش صورة كتالوج' : '') + (s.skipped ? ' (اتخطّى ' + s.skipped + ' صنف مشيل)' : '') + '.';
    else line = 'اتربطت ' + (s.ok || 0) + ' من ' + (s.total || 0) + ' — فشل ' + (s.bad || 0) + (s.err ? '. آخر خطأ: ' + s.err : '');
    return t ? (line + ' (' + t + ')') : line;
  };

  Q.photoMigrate = async (silent) => {
    if (PHMIG || !DB.patch || !DB.uploadPhotoBg) { PHMIG_STATE({ why: 'busy' }); return { done: false, why: 'busy' }; }
    try { if (DB.offline() || (typeof navigator !== 'undefined' && navigator.onLine === false)) { PHMIG_STATE({ why: 'offline' }); return { done: false, why: 'offline' }; } } catch (x) { }
    const st0 = S().settings || {};
    if (+st0.eqPhotoMigrated >= 1) { PHMIG_STATE({ why: 'already', done: true }); return { done: true, why: 'already' }; }
    PHMIG = true;
    let firstErr = '';
    const note = m => { if (!firstErr) firstErr = String(m || '').slice(0, 160); };
    // حالة الصف دلوقتي — مش وقت بناء القايمة: المستخدم ممكن يشيل صورة الصنف في نص الترحيل
    const liveRow = r => {
      try { const cur = ((S().equip || []).find(x => x && x.id === r.id)); return cur || r; } catch (x) { return r; }
    };
    const gone = r => { try { return NOPH_R(liveRow(r)) || PH(liveRow(r)).length > 0; } catch (x) { return false; } };
    try {
      // لو الصفوف لسه ما اتحمّلتش (نداء بدري)، نقراها من جديد بدل ما نعدّي على قايمة فاضية
      try { if (!(S().equip || []).length) Q.invalidate(); } catch (x) { }
      await Q.load();
      const rows = (S().equip || []).filter(r => r && !r.deleted_at && r.seed_key && !PH(r).length && !NOPH_R(r));
      if (!rows.length) { await PHMIG_FLAG(); PHMIG_STATE({ why: 'nothing', done: true, ok: 0, bad: 0, total: 0 }); return { done: true, why: 'nothing', total: 0 }; }
      // ملفات الكتالوج لازم تكون على الموبايل قبل الرفع
      try { if (!window.EQUIP_THUMB) await Q.mediaText('equip_thumb', true); } catch (x) { note('ملف المصغّرات ما نزلش: ' + String((x && x.message) || x)); }
      try { if (!window.EQUIP_MEDIA) await Q.mediaText('equip_media', true); } catch (x) { note('ملف صور الكتالوج ما نزلش: ' + String((x && x.message) || x)); }
      const secs = [];
      rows.forEach(r => { const k = IMG_SECS.indexOf(r.category); if (k >= 0 && !IMG_P[k] && secs.indexOf(k) < 0) secs.push(k); });
      for (const k of secs) { try { await Q.loadImg(k, true, true); } catch (x) { note('قسم صور ما نزلش: ' + String((x && x.message) || x)); } }
      let ok = 0, badCat = 0, badOther = 0, skipped = 0;
      for (const r of rows) {
        // (أ) قبل أي شغل: الصنف اتشال أو بقى ليه صورة في النص؟ نتخطاه
        if (gone(r)) { skipped++; continue; }
        const url = catSrc(r);
        if (!url) { badCat++; note('مفيش صورة كتالوج للصنف ' + (r.seed_key || r.id)); continue; }
        let name = '';
        try {
          const bl = DB.urlBlob ? await DB.urlBlob(url) : await (await fetch(url)).blob();
          if (!bl || !bl.size) { badOther++; note('ملف صورة فاضي للصنف ' + r.seed_key); continue; }
          // اسم ثابت لكل معدة: مفيش تكرار لو اتعاد الترحيل
          name = 'ph/' + DB.ws + '/seed-' + r.seed_key + '.webp';
          const up = await DB.uploadPhotoBg(bl, name, '');
          // المسار ما يتكتبش غير بعد رفع حقيقي — الطابور مش نجاح
          if (!up || !up.ok) { badOther++; note('رفع صورة ' + r.seed_key + ' فشل: ' + String((up && up.err) || (up && up.queued ? 'اتحطت في الطابور بس' : 'بدون سبب'))); continue; }
          // (ب) بعد الرفع وقبل الكتابة: نراجع تاني — لو المستخدم شال الصورة في اللحظة دي ما نكتبش مسار
          if (gone(r)) {
            skipped++;
            try { if (DB.delFile) await DB.delFile('equip-img', name); } catch (x) { }
            continue;
          }
          const pr = await DB.patch(TB, r.id, { image_path: name });
          if (!pr || !pr.ok) { badOther++; note('كتابة المسار للصنف ' + r.seed_key + ' فشلت: ' + String((pr && pr.err) || 'الرفض بدون سبب')); continue; }
          r.image_path = name; r._phv = name; ok++;
          try { DB.phIdSave && DB.phIdSave(r.id, '', name); } catch (x) { }
        } catch (x) { badOther++; note('خطأ في الصنف ' + r.seed_key + ': ' + String((x && x.message) || x)); }
      }
      // الفشل الوحيد اللي مينفعش يتصلح هو «مفيش صورة كتالوج» — ساعتها نعلّم الترحيل خلص
      // عشان ما يفضلش يحاول كل فتحة. أي فشل تاني (شبكة/رفع/كتابة) يخلي العلامة مفتوحة.
      if (!badOther) await PHMIG_FLAG();
      const bad = badCat + badOther;
      PHMIG_STATE({ done: !badOther, ok: ok, bad: bad, badCat: badCat, skipped: skipped, total: rows.length, err: firstErr });
      if (!silent) H().toast(badOther ? ('اتربطت صور ' + ok + ' معدة، و' + badOther + ' فشلوا — هيكمّل لوحده') : ('اتربطت صور ' + ok + ' معدة بالداتابيز ✓'), badOther ? 7000 : 4000);
      return { done: !badOther, ok: ok, bad: bad, badCat: badCat, badOther: badOther, skipped: skipped, total: rows.length, err: firstErr };
    } catch (e) {
      const m = String((e && e.message) || e || '');
      PHMIG_STATE({ why: 'error', err: m });
      return { done: false, why: 'error', err: m };
    }
    finally { PHMIG = false; }
  };

  const PHMIG_FLAG = async () => {
    try {
      const st = Object.assign({}, S().settings || {});
      st.eqPhotoMigrated = 1;
      try { S().settings = st; } catch (x) { }
      try { const p = DB.saveSettings ? DB.saveSettings(st) : null; if (p && p.catch) p.catch(() => { }); } catch (x) { }
    } catch (x) { }
  };

  const seedRow = (s, i) => ({
    seed_key: s.key,
    name_ar: s.name_ar,
    name_en: s.name_en,
    function_text: s.function_text,
    explanation: s.explanation,
    parts: s.parts,
    is_photo: !!(s.photo || s.isnew),
    credit: s.credit || '',
    license: s.license || '',
    category: s.category || '',
    source_url: s.source_url || '',
    is_builtin: true,
    sort: i
  });

  const MM = k => (window.EQUIP_MEDIA || {})[k] || {};

  // صنف واحد بس لكل مفتاح: لو فيه مفتاح مكرر في القائمة الجاهزة، حفظ الدفعة كلها بيرفض على السيرفر
  const SEEDS = () => {
    const seen = Object.create(null), out = [];
    (window.EQUIP_SEED || []).concat(
      (window.EQUIP_SEED2 || []).map(s => Object.assign({ isnew: true }, s))
    ).forEach(s => {
      if (!s || !s.key || seen[s.key]) return;
      seen[s.key] = 1; out.push(s);
    });
    return out;
  };

  const memRows = () => SEEDS().map((s, i) =>
    Object.assign({ id: 'seed-' + s.key }, seedRow(s, i))
  );

  // Cache the equipment loading request.
  const withT = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

  Q.load = () => {
    if (Q._loadPromise) return Q._loadPromise;

    // الصفوف موجودة عندنا: نرسم فورًا من الكاش والتحديث يكمل في الخلفية
    const _fast = !!(S().equip && S().equip.length);

    Q._loadPromise = (async () => {
      Q.offline = false;

      try {
        await window.Lib.load('equip_data');
      } catch (x) {}

      let ok = true;

      try {
        S().equip = normEq(await withT(DB.list(TB), 7000));
      } catch (x) {
        ok = false;
        if (!(S().equip && S().equip.length)) S().equip = [];
      }

      if (!window.EQUIP_SEED) return;

      if (!ok) {
        Q.offline = true;
        if (!(S().equip && S().equip.length)) {
          // الأولوية للنسخة المحلية من بياناته هو، وبعدها بس الكتالوج المدمج
          let cached = [];
          try { cached = (DB.cache ? DB.cache(TB) : []).filter(r => !r.deleted_at); } catch (x) { cached = []; }
          S().equip = cached.length ? normEq(cached) : memRows();
        }
      } else {
        let gone = new Set();

        try {
          gone = new Set(
            (await withT(DB.listDeleted(TB), 7000))
              .map(r => r.seed_key)
              .filter(Boolean)
          );
        } catch (x) {}

        const have = new Map(
          S().equip.filter(r => r.seed_key).map(r => [r.seed_key, r])
        );

        const add = [];

        SEEDS().forEach((s, i) => {
          const r = have.get(s.key);

          if (!r) {
            if (!gone.has(s.key) &&
              (!localStorage.getItem('sg_eq_seeded') || s.photo || s.isnew)) {
              add.push(Object.assign({ id: DB.uid() }, seedRow(s, i)));
            }
          } else if (
            r.is_builtin &&
            (s.photo || s.isnew) &&
            (!r.is_photo ||
              r.credit !== (s.credit || '') ||
              r.name_ar !== s.name_ar ||
              r.name_en !== s.name_en)
          ) {
            add.push(Object.assign({}, r, seedRow(s, i)));
          }
        });

        if (add.length) {
          try {
            await DB.saveMany(TB, add);
            S().equip = normEq(await DB.list(TB));
          } catch (x) {
            Q.offline = true;
            S().equip = memRows();
          }
        }
      }

      const bySeed = new Map(SEEDS().map(s => [s.key, s]));

      S().equip = S().equip
        .filter(r => !(r.is_builtin && r.seed_key && !bySeed.has(r.seed_key)))
        .map(r => {
          const s = r.seed_key && bySeed.get(r.seed_key);
          return (s && r.is_builtin)
            ? Object.assign({}, r, {
                img_inline: TH()[s.key] || MM(s.key).photo || (typeof s.photo === 'string' ? s.photo : '') || s.img || (window.EQIMG || {})[s.key] || r.img_inline || '',
                img_thumb: MM(s.key).thumb || (typeof s.thumb === 'string' ? s.thumb : '') || TH()[s.key] || r.img_thumb || '',
                gallery: MM(s.key).gallery || s.gallery || null,
                pend: !!(s.photo && typeof s.photo !== 'string' && !MM(s.key).photo && !TH()[s.key] && !r.img_inline && !r.img_thumb)
              })
            : r;
        })
        // الصنف اللي المستخدم شال صورته: صور الكتالوج ما تتحطش عليه تاني بعد أي فتحة
        .map(r => NOPH_R(r) ? Object.assign({}, r, { img_inline: '', img_thumb: '', gallery: null, pend: false }) : r);

      try { NOPH_SYNC(); } catch (x) { }
      try { SEEDMAP_SAVE(); } catch (x) { }
      try { if (!Q.offline) localStorage.setItem('sg_eq_seeded', '1'); } catch (x) { }
      // مفيش تنزيل تلقائي: الصور بتنزل بس لما محمد يدوس الزرار
    })().catch(x => {
      Q._loadPromise = null;
      throw x;
    });

    if (_fast) {
      Q._loadPromise.then(() => { try { Q._main && Q._main(); } catch (x) { } }).catch(() => { });
      return Promise.resolve();
    }

    return Q._loadPromise;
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

  const IMG_SECS = [
    'صمامات', 'قياس', 'مضخات', 'حفر وطين وإنتاج',
    'كهرباء', 'فلانشات ووصلات', 'معدات بئر', 'أخرى', 'داخلي'
  ];

  const IMG_P = {};

  // الصور مش جوّه التطبيق: مفيش صورة بتتحمّل غير لما المستخدم يدوس زرار التحميل
  // صور المخزن بتتقرا من الباسكت بتاع سوبابيز (مش من جوه التطبيق)
  // الصور بتفضل في قاعدة البيانات (سوبابيز). التطبيق بيحفظها على الموبايل أول ما تنزل،
  // وبعد كده بيفتحها من الذاكرة الدائمة من غير نت
  // ملفات الكتالوج (cat_img_*، equip_thumb، equip_media) بقت محلية جوه التطبيق نفسها —
  // مفيش أي كود بيتنفّذ من باسكت التخزين. نفس الملفات بالظبط، نفس الشكل، مفيش طلب للباسكت.
  const IMG_BASE = new URL('.', location.href).href;
  const IMG_REMOTE = 'https://zgxidkqkaaevuawchooc.supabase.co/storage/v1/object/public/equip-img/';
  // صور الكتالوج شغالة (محمد عايز كل الصور تشتغل أوفلاين) — وتتقفل بس لو هو قفلها بنفسه
  const IMGS_ON = () => { try { return localStorage.getItem('eq_imgs') === '1'; } catch (x) { return false; } };
  const IMGS_SET = v => { try { v ? localStorage.setItem('eq_imgs', '1') : localStorage.removeItem('eq_imgs'); } catch (x) { } };


  // اتشال زرار/دايرة التحميل خالص (محمد طلبه) — التحميل بيحصل في الخلفية من غير أي دائرة على الشاشة
  const DL = {
    start() { }, add() { }, done() { }, reset() { }, setTotal() { }, mute() { }, fixed() { }, hook() { }, demo() { }
  };
  Q.dlDemo = () => { };

  // تشغيل ملف الصور والتحقق من محتواه قبل اعتماد النسخة الجديدة.
  const runScriptText = (txt, name) => new Promise(res => {
    const oldEQIMG = Object.assign({}, window.EQIMG || {});
    const oldThumb = window.EQUIP_THUMB;
    const oldMedia = window.EQUIP_MEDIA;
    try {
      const u = URL.createObjectURL(new Blob([txt], { type: 'text/javascript' }));
      const sc = document.createElement('script');
      let settled = false;
      const finish = ok => {
        if (settled) return;
        settled = true;
        setTimeout(() => URL.revokeObjectURL(u), 1500);
        if (!ok) {
          if (name.indexOf('cat_img_') === 0) window.EQIMG = oldEQIMG || {};
          if (name === 'equip_thumb') window.EQUIP_THUMB = oldThumb;
          if (name === 'equip_media') window.EQUIP_MEDIA = oldMedia;
        }
        res(!!ok);
      };
      sc.src = u;
      sc.onload = () => {
        let valid = false;
        try {
          if (name.indexOf('cat_img_') === 0) {
            const keys = [...txt.matchAll(/(?:window\.)?EQIMG\s*\[\s*['"]([^'"]+)['"]\s*\]\s*=/g)].map(x => x[1]);
            valid = keys.length > 0 && keys.every(k => window.EQIMG && window.EQIMG[k]);
          } else if (name === 'equip_thumb') {
            valid = !!(window.EQUIP_THUMB && Object.keys(window.EQUIP_THUMB).length);
          } else if (name === 'equip_media') {
            valid = !!(window.EQUIP_MEDIA && Object.keys(window.EQUIP_MEDIA).length);
          }
        } catch (e) { valid = false; }
        finish(valid);
      };
      sc.onerror = () => finish(false);
      document.head.appendChild(sc);
    } catch (e) { res(false); }
  });

  // النسخة المحلية تفتح فوراً. التحديث يجلب نسخة السيرفر ويتأكد منها ويحفظها قبل اعتمادها.
  // علامة إن ملف اتقرأ/اتنزّل على الموبايل قبل كده (عشان الزرار ما يظهرش من غير داعي)
  const okfSet = nm => { try { localStorage.setItem('okf_' + nm, '1'); localStorage.removeItem('failf_' + nm); } catch (e) { } };
  const failfSet = nm => { try { localStorage.setItem('failf_' + nm, String(Date.now())); } catch (e) { } };
  const okfGet = nm => { try { return localStorage.getItem('okf_' + nm) === '1'; } catch (e) { return false; } };
  const failfGet = nm => { try { return !!localStorage.getItem('failf_' + nm); } catch (e) { return false; } };

  // ---------- v437: صور الكتالوج على السيرفر (catalog/<hash>.webp) ----------
  // مفيش ملفات جديدة يرفعها محمد: الصور بتتقرا من الملفات القديمة اللي في الريبو
  // (cat_img_0..8.js + equip_thumb.js + equip_media.js)، وبعدين التطبيق بيرفعها مرة واحدة
  // بجلسة المستخدم على Storage. بعد كده بيقراها من السيرفر كصور عادية متكاشة.
  const CAT_FLAG = 'catalogImgs', CAT_MAPK = 'catalogMap';
  const CATMAP = { ver: '', thumb: {}, cat: {}, media: {} };
  let CAT_ON = false, CAT_TRIED = false, CAT_BUSY = false, CAT_LOADING = null;
  const catURL = h => h ? (((window.ERP_CONFIG || {}).SUPABASE_URL || '') + '/storage/v1/object/public/equip-img/catalog/' + h + '.webp') : '';
  // هاش ثابت (FNV-1a 32bit مرتين) — نفس النتيجة على أي جهاز، ومحتاجش crypto.subtle
  function hashBytes(bytes) {
    let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
    for (let i = 0; i < bytes.length; i++) {
      h1 ^= bytes[i]; h1 = (h1 + ((h1 << 1) + (h1 << 4) + (h1 << 7) + (h1 << 8) + (h1 << 24))) >>> 0;
      h2 = (h2 ^ bytes[i]) >>> 0; h2 = Math.imul(h2, 16777619) >>> 0;
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
  }
  function dataUrlBytes(u) {
    const s2 = String(u || ''), i = s2.indexOf(',');
    if (i < 0 || s2.indexOf('base64') < 0) return null;
    try {
      const bin = atob(s2.slice(i + 1).replace(/\s+/g, ''));
      const out = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) out[k] = bin.charCodeAt(k);
      return out;
    } catch (e) { return null; }
  }
  const hashOfUrl = u => { const b = dataUrlBytes(u); return b ? hashBytes(b) : ''; };
  const catNameOf = name => name === 'equip_thumb' ? 'thumb' : (name === 'equip_media' ? 'media' : (/^cat_img_(\d+)$/.test(name) ? 'cat_img_' + RegExp.$1 : ''));
  // خرايط الصور بقت روابط سيرفر (أو بيانات الملفات القديمة لو الترحيل لسه ما حصلش)
  function applyCatalog(name) {
    const nm = catNameOf(name);
    if (nm === 'thumb') {
      const o = {}; for (const k in CATMAP.thumb) o[k] = catURL(CATMAP.thumb[k]);
      if (Object.keys(o).length) { window.EQUIP_THUMB = o; return true; }
      return false;
    }
    if (nm === 'media') {
      const o = {};
      for (const k in CATMAP.media) {
        const e = CATMAP.media[k] || {}, r = {};
        if (e.p) r.photo = catURL(e.p);
        if (e.t) r.thumb = catURL(e.t);
        if (e.g) r.gallery = e.g.map(catURL);
        o[k] = r;
      }
      if (Object.keys(o).length) { window.EQUIP_MEDIA = o; return true; }
      return false;
    }
    const m = CATMAP.cat[nm];
    if (!m) return false;
    const o = window.EQIMG || {};
    for (const k in m) o[k] = catURL(m[k]);
    window.EQIMG = o;
    return true;
  }
  async function catalogLoad() {
    if (CAT_LOADING) return CAT_LOADING;
    CAT_LOADING = (async () => {
      try {
        let v = null;
        try { v = await DB.getKV(CAT_MAPK); } catch (e) { v = null; }
        if (!v || !v.ver) { const st = S().settings || {}; v = st[CAT_MAPK] || null; }
        if (v && v.ver) {
          CATMAP.ver = v.ver; CATMAP.thumb = v.thumb || {}; CATMAP.cat = v.cat || {}; CATMAP.media = v.media || {};
          CAT_ON = true;
        } else {
          try { const f = await DB.getKV(CAT_FLAG); CAT_ON = (f === 'v437' || f === 'v438' || f === 'v439'); } catch (e) { const f2 = (S().settings || {})[CAT_FLAG]; CAT_ON = (f2 === 'v437' || f2 === 'v438' || f2 === 'v439'); }
        }
      } catch (e) { CAT_ON = false; }
      return CAT_ON;
    })();
    return CAT_LOADING;
  }
  Q.catalogOn = () => CAT_ON;
  Q.catalogLoad = catalogLoad;

  // لو الترحيل خلص: بنبني الخرايط من السيرفر من غير ما نحمّل ملفات الصور القديمة خالص
  const mediaTextLegacy = async (name, quiet, force) => {
      const key = 'img_' + name;
      let txt = null;
      if (!force) {
        try { txt = (window.DB && DB.kvGet) ? await DB.kvGet(key) : null; } catch (e) { }
      }
      if (txt) {
        try { if (await runScriptText(txt, name)) { okfSet(name); return true; } } catch (e) { }
      }
      // الطريق الأساسي: <script src> عادي — المتصفح بيحفظه، والـService Worker بيخزّنه، فبيشتغل أوفلاين.
      // (الطريقة القديمة كانت بتنزّل الملف نص وتعمل له eval وتحفظه في IndexedDB — ولو الحفظ رجع false الصور ما كانتش بتظهر)
      try {
        const u1 = IMG_BASE + name + '.js' + (force ? ('?v=' + Date.now()) : '');
        if (await loadScript(u1)) {
          okfSet(name);
          // نسخة دائمة على الموبايل في IndexedDB — مش مربوطة بكاش الـService Worker،
          // فالصور تفضل أوفلاين حتى لو الكاش اتمسح أو الـSW مش مسيطر
          try {
            const r0 = await fetch(u1, { cache: 'force-cache' });
            if (r0 && r0.ok) {
              const t0 = await r0.text();
              if (t0 && window.DB && DB.kvPut) await DB.kvPut(key, t0);
            }
          } catch (e) { }
          return true;
        }
      } catch (e) { }
      // مفيش نت وقت التحديث؟ نرجع لآخر نسخة سليمة محفوظة بدل ما نسيب الصور فاضية
      if (force) {
        try {
          const old = (window.DB && DB.kvGet) ? await DB.kvGet(key) : null;
          if (old) { try { if (await runScriptText(old, name)) { okfSet(name); return true; } } catch (e) { } }
        } catch (e) { }
      }
      try {
        const r = await fetch(IMG_BASE + name + '.js', { cache: force ? 'no-store' : 'force-cache' });
        if (!r.ok) throw new Error('http ' + r.status);
        const total = +(r.headers.get('content-length') || 0);
        if (!quiet && total) DL.add(0, total);
        txt = await r.text();
        if (!quiet) DL.add(txt.length, 0);
        const ok = await runScriptText(txt, name);
        if (!ok) return false;
        if (window.DB && DB.kvPut) {
          const saved = await DB.kvPut(key, txt);
          if (saved === false) { failfSet(name); return false; }
        }
        okfSet(name);
        return true;
      } catch (e) { failfSet(name); return false; }
    };

    // طابور الصور الناقصة: بيتحفظ على الموبايل نفسه، فأي ملف فشل بيرجع لوحده
    // (أول ما النت يرجع / أول ما البرنامج يفتح / كل شوية في الخلفية) من غير ما يدوس حاجة
    const QKEY = 'imgq';
    const qGet = async () => { try { const v = await DB.kvGet(QKEY); const a = v ? JSON.parse(v) : []; return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    const qSet = async a => { try { await DB.kvPut(QKEY, JSON.stringify(a)); } catch (e) { } };
    const qAdd = async nm => { try { const a = await qGet(); if (a.indexOf(nm) < 0) { a.push(nm); await qSet(a); } } catch (e) { } };
    const qDel = async nm => { try { const a = await qGet(); const i = a.indexOf(nm); if (i >= 0) { a.splice(i, 1); await qSet(a); } } catch (e) { } };
  Q.mediaText = async (name, quiet, force) => {
    try {
      await catalogLoad();
      if (CAT_ON && applyCatalog(name)) { okfSet(name); return true; }
    } catch (e) { }
    return mediaTextLegacy(name, quiet, force);
  };
  // فحص نسخ الصور على السيرفر اتشال — الباكيت/الملفات ليها كاش، والتحديث بييجي مع نسخة التطبيق
  Q.mediaCheck = force => Promise.resolve();

  // الترحيل: بياخد كل صورة من الملفات القديمة، يرفعها catalog/<hash>.webp بجلسة المستخدم،
  // وبعد ما يتأكد إن كلها اترفعت بيحفظ الخريطة ويعلّم الترحيل. أول رفض صلاحية بيوقف فورًا.
  // الرفع في الخلفية: لو الـAPK فيه الجسر (BgUpload v2) بنمرر له الطابور وهو بيكمّل
  // والخدمة شغالة حتى لو الشاشة قفلت أو التطبيق راح للخلفية.
  const nativeUp = () => {
    try { return !!(window.MakhzanUp && typeof MakhzanUp.ver === 'function' && MakhzanUp.ver() >= 2 && typeof MakhzanUp.queue === 'function'); } catch (e) { return false; }
  };
  Q.nativeUp = nativeUp;
  const nativeStatus = () => { try { return JSON.parse(MakhzanUp.status() || '{}') || {}; } catch (e) { return {}; } };
  async function drainNative(limitMs) {
    const t0 = Date.now();
    for (;;) {
      await sleepMs(2500);
      const st = nativeStatus();
      if (!(+st.pending || 0)) return true;
      if (Date.now() - t0 > (limitMs || 180000)) return false;
    }
  }

  // ---------- v438: ترحيل resumable ----------
  // التقدّم بيتحفظ على الموبايل (قائمة اللي اترفع)، والموجود على السيرفر بيتخطى بـHEAD،
  // ولما الشاشة تخف بنوقف بهدوء ونكمّل لما ترجع.
  const CATPROG = 'sg_cat_prog', CATSCAN = 'sg_cat_scan';
  const progGet = () => { try { return JSON.parse(localStorage.getItem(CATPROG) || 'null') || null; } catch (e) { return null; } };
  const progSet = o => { try { o ? localStorage.setItem(CATPROG, JSON.stringify(o)) : localStorage.removeItem(CATPROG); } catch (e) { } };
  const sleepMs = ms => new Promise(r => setTimeout(r, ms));
  async function headOK(h) {
    try {
      const r = await fetch(catURL(h), { method: 'HEAD', cache: 'no-store' });
      return !!(r && r.ok);
    } catch (e) { return false; }
  }
  // فحص سريع بالتوازي: بيعلّم اللي موجود على السيرفر خلاص
  async function headScan(hashes, doneSet, onp) {
    let i = 0, found = 0;
    const workers = Array.from({ length: 8 }, async () => {
      for (;;) {
        const k = i++; if (k >= hashes.length) return;
        const h = hashes[k];
        if (doneSet[h]) continue;
        if (await headOK(h)) { doneSet[h] = 1; found++; try { onp && onp({ phase: 'scan', done: Object.keys(doneSet).length, total: hashes.length }); } catch (e) { } }
      }
    });
    await Promise.all(workers);
    return found;
  }
  // عدّاد مستقل: بنسأل السيرفر عن عدد الملفات اللي تحت catalog/ (مش بنعدّ عندنا)
  async function catalogCount() {
    try {
      const C = window.ERP_CONFIG || {};
      const call = async prefix => {
        const r = await fetch(C.SUPABASE_URL + '/storage/v1/object/list/equip-img', {
          method: 'POST', cache: 'no-store',
          headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefix: prefix, limit: 1000, offset: 0 })
        });
        if (!r || !r.ok) return -1;
        const j = await r.json();
        if (!Array.isArray(j)) return -1;
        return j.filter(o => o && /\.webp$/i.test(String(o.name || ''))).length;
      };
      let n = await call('catalog/');
      if (n <= 0) n = await call('catalog');
      return n;
    } catch (e) { return -1; }
  }
  Q.catalogCount = catalogCount;

  Q.catalogMigrate = async function (onp, opt) {
    if (CAT_BUSY) return { ok: false, busy: true };
    CAT_BUSY = true;
    try {
      const names = ['equip_thumb', 'equip_media'].concat(IMG_SECS.map((_, k) => 'cat_img_' + k));
      const map = { ver: 'v439', thumb: {}, cat: {}, media: {} };
      const plan = [];
      for (const nm of names) {
        const ok = await mediaTextLegacy(nm, true, false);
        if (!ok) continue;
        if (nm === 'equip_thumb') {
          for (const k in (window.EQUIP_THUMB || {})) { const h = hashOfUrl(window.EQUIP_THUMB[k]); if (h) { map.thumb[k] = h; plan.push([h, window.EQUIP_THUMB[k]]); } }
        } else if (nm === 'equip_media') {
          for (const k in (window.EQUIP_MEDIA || {})) {
            const e = window.EQUIP_MEDIA[k] || {}, o = {};
            if (e.photo) { const h = hashOfUrl(e.photo); if (h) { o.p = h; plan.push([h, e.photo]); } }
            if (e.thumb) { const h = hashOfUrl(e.thumb); if (h) { o.t = h; plan.push([h, e.thumb]); } }
            if (Array.isArray(e.gallery) && e.gallery.length) { o.g = e.gallery.map(g => { const h = hashOfUrl(g); if (h) plan.push([h, g]); return h; }).filter(Boolean); }
            map.media[k] = o;
          }
        } else {
          const o = {};
          for (const k in (window.EQIMG || {})) {
            const u = window.EQIMG[k]; if (!u) continue;
            const h = hashOfUrl(u); if (!h) continue;
            o[k] = h; plan.push([h, u]);
          }
          map.cat[nm] = o;
        }
      }
      const seen = Object.create(null), uniq = [];
      for (const it of plan) { if (seen[it[0]]) continue; seen[it[0]] = 1; uniq.push(it); }
      const total = uniq.length;
      if (!total) return { ok: false, err: 'no images' };
      const hashes = uniq.map(x => x[0]);
      const byHash = Object.create(null);
      uniq.forEach(([h, u]) => { byHash[h] = u; });

      // (1) الحقيقة من السيرفر: بنسأل عن كل صورة، مش بنصدّق التقدّم المحفوظ ولا نتيجة الرفع
      const doneSet = Object.create(null);
      try { await headScan(hashes, doneSet, onp); } catch (e) { }
      const persist = () => progSet({ done: Object.keys(doneSet), total: total, ts: Date.now() });
      persist();
      try { onp && onp({ phase: 'scan', done: Object.keys(doneSet).length, total: total }); } catch (e) { }

      let blocked = '', paused = false, fail = 0, consecFail = 0;
      // (2) الجسر موجود؟ طابور native على دفعات، وبعد كل دفعة تحقق فعلي
      if (nativeUp()) {
        try {
          const todo = uniq.filter(x => !doneSet[x[0]]);
          for (let i = 0; i < todo.length; i += 60) {
            const chunk = todo.slice(i, i + 60);
            let tok = ''; try { tok = await DB.sessionToken(); } catch (e) { tok = ''; }
            let ref = ''; try { ref = await DB.refreshToken(); } catch (e) { ref = ''; }
            for (const [h, u] of chunk) {
              const b64 = String(u).split(',')[1] || '';
              if (!b64) continue;
              try { MakhzanUp.queue('catalog/' + h + '.webp', b64, (window.ERP_CONFIG || {}).SUPABASE_URL, (window.ERP_CONFIG || {}).SUPABASE_ANON_KEY, tok, ref); } catch (e) { }
            }
            await drainNative(240000);
            await headScan(chunk.map(x => x[0]), doneSet, onp);
            persist();
          }
        } catch (e) { }
      }
      // (3) اللي لسه ناقص: رفع من الصفحة + تأكيد HEAD لكل صورة
      for (const [h, u] of uniq) {
        if (doneSet[h]) continue;
        if (document.hidden && !(opt && opt.force)) { paused = true; break; }
        const bytes = dataUrlBytes(u);
        if (!bytes) { fail++; continue; }
        let ok = false, err = '';
        for (let attempt = 0; attempt < 2 && !ok; attempt++) {
          try { await DB.upRaw('catalog/' + h + '.webp', new Blob([bytes], { type: 'image/webp' })); ok = true; }
          catch (x) {
            err = String((x && x.message) || x || '');
            if (/403|401|policy|row-level|unauthor|jwt|permission/i.test(err)) { blocked = err; break; }
            if (/429|too many|rate/i.test(err) && attempt < 1) { await sleepMs(2000 * (attempt + 1)); continue; }
            if (attempt < 1) { await sleepMs(800 * (attempt + 1)); continue; }
          }
        }
        if (blocked) break;
        // «نجح» مش معناها وصل: بنتأكد من الملف نفسه على السيرفر
        if (ok && await headOK(h)) { doneSet[h] = 1; consecFail = 0; if (Object.keys(doneSet).length % 5 === 0) persist(); }
        else { fail++; consecFail++; }
        // لو الرفع بيفشل ورا بعضه (صلاحية/شبكة)، ما نفضلش نحاول 652 مرة
        if (consecFail >= 8) { blocked = blocked || 'upload keeps failing'; break; }
        try { onp && onp({ phase: 'upload', done: Object.keys(doneSet).length, total: total, fail: fail }); } catch (e) { }
      }
      persist();

      // (4) تحقق نهائي مستقل: HEAD لكل الصور + عدّ من السيرفر نفسه
      const verified = Object.create(null);
      try { await headScan(hashes, verified, onp); } catch (e) { }
      const vcount = Object.keys(verified).length;
      let srv = -1;
      try { srv = await catalogCount(); } catch (e) { srv = -1; }
      progSet({ done: Object.keys(verified), total: total, ts: Date.now(), srv: srv });

      if (blocked) return { ok: false, blocked: blocked, done: vcount, total: total, fail: fail, srv: srv };
      if (paused) return { ok: false, paused: true, done: vcount, total: total, fail: fail, srv: srv };
      // ما نعلّمش غير لما كل الـ652 يتأكدوا موجودين — ولو عدّ السيرفر متاح لازم يطابق كمان
      if (vcount < total) return { ok: false, done: vcount, total: total, fail: fail, srv: srv };
      if (srv >= 0 && srv < total) return { ok: false, done: vcount, total: total, fail: fail, srv: srv, countMismatch: true };

      let saved = false;
      try { saved = await DB.setKV(CAT_MAPK, map); } catch (e) { saved = false; }
      try { const f2 = await DB.setKV(CAT_FLAG, 'v439'); if (!f2) saved = false; } catch (e) { saved = false; }
      if (!saved) {
        try { const st = Object.assign({}, S().settings || {}); st[CAT_MAPK] = map; st[CAT_FLAG] = 'v439'; S().settings = st; await DB.saveSettings(st); saved = true; } catch (e) { saved = false; }
      }
      if (saved) {
        CATMAP.ver = map.ver; CATMAP.thumb = map.thumb; CATMAP.cat = map.cat; CATMAP.media = map.media;
        CAT_ON = true; progSet(null);
        try { applyCatalog('equip_thumb'); applyCatalog('equip_media'); for (const nm in map.cat) applyCatalog(nm); } catch (e) { }
      }
      return { ok: !!saved, done: vcount, total: total, fail: fail, srv: srv };
    } catch (e) {
      return { ok: false, err: String((e && e.message) || e) };
    } finally { CAT_BUSY = false; }
  };

  // إكمال الترحيل من مكانه (بينادى من شريط التقدّم أو لما الشاشة ترجع)
  Q.catalogResume = async function () {
    if (CAT_BUSY) return { ok: false, busy: true };
    const onp = p => { try { window.A && A.catBar && A.catBar('run', p.done, p.total); } catch (e) { } };
    const r = await Q.catalogMigrate(onp, { force: true });
    try {
      if (window.A && A.catBar) {
        if (r.ok) A.catBar('done', r.total, r.total);
        else if (r.blocked) A.catBar('fail', r.done, r.total, 'الصلاحية رفضت الرفع');
        else if (r.paused) A.catBar('paused', r.done, r.total);
        else A.catBar('fail', r.done || 0, r.total || 0, '');
      }
    } catch (e) { }
    return r;
  };

  Q.catalogAuto = async function () {
    if (CAT_TRIED) return;
    CAT_TRIED = true;
    try {
      await catalogLoad();
      if (CAT_ON) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (window.DB && DB.offline && DB.offline()) return;
      const last = +(localStorage.getItem('sg_cat_try') || 0);
      if (last && Date.now() - last < 6 * 3600 * 1000) return;
      localStorage.setItem('sg_cat_try', String(Date.now()));
      const r = await Q.catalogMigrate(p => { try { if (window.A && A.catBar) A.catBar('run', p.done, p.total); } catch (e) { } });
      try {
        if (r.ok) { try { if (window.A && A.catBar) A.catBar('done', r.total, r.total); } catch (e) { } H().toast('خلص رفع صور الكتالوج ✓', 8000); }
        else if (r.blocked) H().toast('الصلاحية رفضت رفع الصور — الصور شغالة من نسخة التطبيق', 8000);
        else if (r.paused && window.A && A.catBar) A.catBar('paused', r.done, r.total);
      } catch (e) { }
    } catch (e) { }
  };
  // fallback: أي صورة كتالوج مش موجودة على السيرفر ترجع لنسخة الملف القديم
  try {
    document.addEventListener('error', ev => {
      const t = ev.target;
      if (!t || t.tagName !== 'IMG') return;
      const m = /\/catalog\/([0-9a-f]{8,})\.webp/.exec(String(t.src || ''));
      if (!m) return;
      const h = m[1];
      try {
        for (const k in CATMAP.thumb) if (CATMAP.thumb[k] === h && window.EQUIP_THUMB && window.EQUIP_THUMB[k] && window.EQUIP_THUMB[k].indexOf('data:') === 0) { t.src = window.EQUIP_THUMB[k]; return; }
        for (const nm in CATMAP.cat) { const e = CATMAP.cat[nm]; for (const k in e) if (e[k] === h) { const u = (window.EQIMG || {})[k]; if (u && u.indexOf('data:') === 0) { t.src = u; return; } mediaTextLegacy(nm, true, false).then(() => { const u2 = (window.EQIMG || {})[k]; if (u2) t.src = u2; }).catch(() => { }); return; } }
      } catch (x) { }
    }, true);
  } catch (e) { }

  // بيعيد تنزيل اللي فشل لحد ما ينزل: أول ما النت يرجع، أول ما البرنامج يفتح، وبعدها كل شوية
  let QRUN = false;
  Q.retryMissing = async () => {
    if (QRUN) return; QRUN = true;
    try {
      let wait = 0;
      for (let round = 0; round < 10; round++) {
        const q = await qGet();
        if (!q.length) break;
        if (navigator.onLine === false) { await new Promise(r => setTimeout(r, 4000)); continue; }
        for (const nm of q) {
          let ok = false;
          try { ok = await Q.mediaText(nm, true); } catch (e) { }
          if (!ok) continue;
          await qDel(nm);
          if (nm.indexOf('cat_img_') === 0) { try { Q.patchImgs(); } catch (e) { } }
          if (nm === 'equip_thumb') { try { applyMedia(TH(), false); } catch (e) { } }
          if (nm === 'equip_media') { try { applyMedia(window.EQUIP_MEDIA, true); } catch (e) { } }
        }
        if (!(await qGet()).length) break;
        wait = Math.min(60000, wait ? wait * 2 : 5000);
        await new Promise(r => setTimeout(r, wait));
      }
    } finally { QRUN = false; }
  };
  try { window.addEventListener('online', () => { try { Q.retryMissing(); } catch (x) { } }); } catch (x) { }
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) { try { Q.retryMissing(); } catch (x) { } } }); } catch (x) { }

  Q.loadImg = (n, quiet, force) => {
    if (IMG_P[n] && !force) return IMG_P[n];
    IMG_P[n] = (async () => {
      let ok = false;
      // ٣ محاولات: النت بيفصل ويرجع، والملف اللي فشل مايخليش الصنف من غير صورة للأبد
      for (let k = 0; k < 3 && !ok; k++) {
        try {
          if (!quiet) DL.start();
          ok = await Q.mediaText('cat_img_' + n, quiet, force);
          if (ok) { try { Q.patchImgs(); } catch (x) { } }
        } catch (e) { }
        if (!ok) await new Promise(r => setTimeout(r, 900 * (k + 1)));
      }
      if (!ok) { delete IMG_P[n]; Q._miss = (Q._miss || 0) + 1; try { await qAdd('cat_img_' + n); } catch (e) { } }
      else { try { await qDel('cat_img_' + n); } catch (e) { } }
      if (!quiet) DL.done();
      return ok;
    })();
    return IMG_P[n];
  };

  // photos of catalog items come from cat_img_N.js: put them onto the rows and the drawn cards in place (no re-render)
  let PT = 0;
  Q.patchImgs = () => {
    const M = window.EQIMG || {};
    const rows = (S() && S().equip) || [];
    const ch = [];
    rows.forEach(r => {
      if (r.seed_key && r.is_builtin && M[r.seed_key]) {
        // اللي شال صورته ما ينزلوش صور الكتالوج تاني (لا في الصف ولا في الكارت)
        if (NOPH_R(r)) { r.img_full = ''; r.img_inline = ''; r.pend = false; return; }
        r.img_full = M[r.seed_key];
        // لو ملف الكتالوج اتحدّث، الصورة القديمة بتتستبدل — بس مش لو المعدة ليها صورة من عند محمد
        if (!r.image_path && r.img_inline !== M[r.seed_key]) { r.img_inline = M[r.seed_key]; r.pend = false; ch.push(r); }
      }
    });
    if (!ch.length) { try { Q.dlSync(); } catch (x) { } return; }
    const ids = new Set(ch.map(r => r.id));
    // الكروت مبتاخدش صور الكتالوج — الصور بتتحدّث في صفوف البيانات بس
    clearTimeout(PT);
    PT = setTimeout(() => {
      const ap = document.getElementById('app');
      if (ap && location.hash === '#/items' && !MQ && !SEC && !(Q._more && Q._more.n > 20)) {
        try { const nv = ap.querySelector(':scope > .nav'); let h = ap.innerHTML; if (nv) h = h.replace(nv.outerHTML, ''); if (h.length < 300000 && ap.querySelector('#eql')) { localStorage.setItem(SNAP, h); ap.__eqHtml = h; } } catch (x) { }
      }
    }, 500);
    if (/^#\/equip\/[^/]+$/.test(location.hash)) { try { const id = location.hash.split('/')[2]; if (ids.has(id)) view(id); } catch (x) { } }
    // الزرار بيقرر يظهر ولا لأ بعد أي تحديث للكروت
    try { Q.dlSync(); } catch (x) { }
  };

  Q.loadAllImgs = async () => {
    if (!window.EQUIP_SEED2) return;
    const N = IMG_SECS.length;
    let tot = 0;
    for (let k = 0; k < N; k++) { try { const r = await fetch(IMG_BASE + 'cat_img_' + k + '.js', { method: 'HEAD', cache: 'force-cache' }); tot += +(r.headers.get('content-length') || 0); } catch (e) { } }
    DL.start(); DL.reset(tot);
    for (let k = 0; k < N; k++) await Q.loadImg(k, true);
    DL.done();
  };
  // تحميل ملف سكربت عادي (المصغّرات والصور الكاملة)
  const loadScript = (url) => new Promise(res => {
    const sc = document.createElement('script');
    sc.src = url; sc.onload = () => res(true); sc.onerror = () => res(false);
    document.head.appendChild(sc);
  });

  const DL_ICON = '<svg width=18 height=18 viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/></svg>';
  // الزرار: دايرة بحلقة تقدّم حوالينها — الأيقونة تفضل في النص والنسبة بتحوطها
  const DL_R = 20, DL_C = 2 * Math.PI * DL_R;
  const dlPaint = (pct, done) => {
    const b = document.getElementById('dlbtn'); if (!b) return;
    b.style.display = 'flex'; b.style.opacity = '1'; b.style.transform = 'scale(1)';
    const p = pct == null ? null : Math.max(0, Math.min(100, pct | 0));
    const ringCol = done ? '#9AD9B4' : '#F5B942';
    const trackCol = done ? '#0E7A44' : '#DCE2EC';
    const frac = done ? 1 : (p == null ? 0 : p / 100);
    const off = DL_C * (1 - frac);
    const inner = done
      ? '<b style="font:800 15px/1 system-ui,-apple-system,sans-serif;color:#fff">\u2713</b>'
      : (p == null
        ? DL_ICON
        : '<b style="font:800 11px/1 system-ui,-apple-system,sans-serif;letter-spacing:-.3px;color:#fff">' + p + '%</b>');
    b.style.background = done ? '#0E7A44' : '#0F1B2D';
    b.style.color = done ? '#fff' : '#F5B942';
    b.innerHTML = '<svg width="48" height="48" viewBox="0 0 48 48" style="position:absolute;left:-2px;top:-2px;transform:rotate(-90deg);pointer-events:none">'
      + '<circle cx="24" cy="24" r="' + DL_R + '" fill="none" stroke="' + trackCol + '" stroke-width="3"/>'
      + '<circle cx="24" cy="24" r="' + DL_R + '" fill="none" stroke="' + ringCol + '" stroke-width="3" stroke-linecap="round" stroke-dasharray="' + DL_C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" style="transition:stroke-dashoffset .18s linear"/>'
      + '</svg>' + inner;
  };
  const dlBtn = pct => dlPaint(pct, false);
  // ظهور الزرار: بس لما يبقى فيه صور لسه ناقصة فعلاً (بعد ما محاولة تحميل الصور تخلص)
  // الزرار بيعمل شغله مرة واحدة بس: بعد أول تحميل كامل بيختفي وما يرجعش تاني
  const DLDONE_K = 'sg_dl_done';
  const dlIsDone = () => { try { return localStorage.getItem(DLDONE_K) === '1'; } catch (x) { return false; } };
  const dlSetDone = () => { try { localStorage.setItem(DLDONE_K, '1'); } catch (x) { } };
  Q.dlSync = () => {
    const b = document.getElementById('dlbtn'); if (!b) return;
    try { if (window.EQUIP_THUMB) okfSet('equip_thumb'); if (window.EQUIP_MEDIA) okfSet('equip_media'); } catch (e) { }
    // ممنوع يخفي الزرار وهو بينزّل أو وهو بيعرض علامة الصح — كان بيخفيه في النص فالنسبة والصح ما بيتشافوش
    if (DLALL) return;
    if (b.dataset && b.dataset.done === '1') return;
    // لسه مفيش معدات محمّلة؟ نستنى ونشوف تاني بدل ما نخفي الزرار نهائي
    try { if (!(S().equip || []).length) { setTimeout(() => { try { Q.dlSync(); } catch (x) { } }, 1200); return; } } catch (x) { }
    // الزرار بيظهر بس لو فيه صور لسه مش متحمّلة على الموبايل، وبيختفي أول ما تنزل
    let need = false;
    try {
      need = (S().equip || []).some(r => {
        if (!r) return false;
        const ph = PH(r);
        if (!ph.length) return false;
        // صورة فشلت قبل كده ما نرجعش نزنّ عليها كل شوية — بترجع بس لو الصورة اتغيرت
        const savedPath = DB.phIdPath ? DB.phIdPath(r.id) : '';
        if (DB.phFailGet && DB.phFailGet(r.id) && (!savedPath || savedPath === ph[0])) return false;
        return !((DB.phIdGet && DB.phIdGet(r.id, ph[0])) || (DB.phOkGet && DB.phOkGet(r.id)));
      });
    } catch (e) { }
    // ملفات الكتالوج: الزرار يظهر بس لو فيه ملف فعلاً لسه ما نزلش على الموبايل (ومش فاشل قبل كده)
    try {
      if (!need) {
        const miss = nm => !okfGet(nm) && !failfGet(nm);
        if (miss('equip_thumb') || miss('equip_media')) need = true;
        else { for (let k = 0; k < IMG_SECS.length; k++) { if (miss('cat_img_' + k)) { need = true; break; } } }
      }
    } catch (e) { }
    if (!need) {
      // مفيش حاجة ننزّلها خلاص؟ يبقى الشغل خلص وما نرجّعش الزرار تاني
      try { if ((S().equip || []).length) dlSetDone(); } catch (x) { }
      b.style.display = 'none'; return;
    }
    b.style.display = 'flex'; b.style.opacity = '1'; b.style.transform = 'scale(1)';
  };
  // خلص تحميل: علامة صح، وبعدها الزرار يختفي بحركة ناعمة
  const dlDone = id => {
    const b = document.getElementById(id); if (!b) return;
    try { b.dataset.done = '1'; } catch (x) { }
    try { dlPaint(100, true); } catch (x) { }
    setTimeout(() => {
      b.style.transition = 'transform .42s cubic-bezier(.4,0,.2,1),opacity .42s ease';
      b.style.transform = 'scale(.35)'; b.style.opacity = '0';
      setTimeout(() => { b.style.display = 'none'; }, 430);
    }, 900);
  };
  // تحميل ملف كبير مع متابعة البايتات اللي نزلت (عشان النسبة تتحرك من أول لحظة)
  const dlLoadScript = url => new Promise(res => {
    (async () => {
      try {
        const r = await fetch(url, { cache: 'force-cache' });
        if (!r.ok) throw new Error('http ' + r.status);
        const chunks = [];
        if (r.body && r.body.getReader) {
          const rd = r.body.getReader();
          for (; ;) { const x = await rd.read(); if (x.done) break; chunks.push(x.value); DL.add(x.value.length, 0); }
        } else { const b = await r.arrayBuffer(); chunks.push(new Uint8Array(b)); DL.add(b.byteLength, 0); }
        const u = URL.createObjectURL(new Blob(chunks, { type: 'text/javascript' }));
        await new Promise(r2 => { const sc = document.createElement('script'); sc.src = u; sc.onload = r2; sc.onerror = r2; document.head.appendChild(sc); });
        setTimeout(() => URL.revokeObjectURL(u), 2000);
        res(true);
      } catch (e) { res(false); }
    })();
  });

  let DLALL = false;
  // المعدات اللي ليها صور — الوحدة اللي بنعد بيها النسبة
  const NEEDROWS = () => (S().equip || []).filter(r => r && PH(r).length);
  A.eqDlAll = () => G(async () => {
    if (DLALL) return;
    DLALL = true;
    try {
      Q._force = true;
      // التحميل يبدأ في نفس اللحظة: الزرار والنسبة بيتحركوا قبل أي طلب شبكة
      dlBtn(0); DL.mute(true); DL.fixed(true); DL.hook(dlBtn); DL.start();
      // النسبة تتحرك من أول صورة، مش تقعد على 0.0 — والعدد بيشمل ملفات الكتالوج كمان
      const UNITS = NEEDROWS().length + ((!window.EQUIP_THUMB) ? 1 : 0) + ((!window.EQUIP_MEDIA) ? 1 : 0) + IMG_SECS.length;
      try { DL.reset(UNITS); } catch (e) { }
      H().toast('بننزّل صور المخزن…', 2000);
      // 1) إجمالي حجم اللي هننزّله (من ليستة الملفات على سوبابيز) عشان النسبة تطلع صح من أولها لآخرها
      let tot = 0;
      const needT = !window.EQUIP_THUMB, needM = !window.EQUIP_MEDIA;
      // الحجم الكلي بييجي في الخلفية؛ التحميل مش بيستناه
      const sizeJob = (async () => {
        try {
          const C = window.ERP_CONFIG || {}, K = C.SUPABASE_ANON_KEY, SB = C.SUPABASE_URL;
          const r = await fetch(SB + '/storage/v1/object/list/equip-img', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 200 }) });
          const j = await r.json(), sz = {};
          (j || []).forEach(o => { sz[o.name] = ((o.metadata || {}).size) || 0; });
          if (needT) tot += sz['equip_thumb.js'] || 0;
          if (needM) tot += sz['equip_media.js'] || 0;
          for (let k = 0; k < IMG_SECS.length; k++) if (!IMG_P[k]) tot += sz['cat_img_' + k + '.js'] || 0;
          // في وضع الزرار بنعدّ ملفات مش بايتات، فما بنغيّرش الإجمالي هنا
        } catch (e) { }
      })();
      // 1) صور المستخدم الأول — هي اللي بتخلي الشغل يشتغل أوفلاين
      let phFail = 0, mediaFail = 0, catFail = 0;
      try {
        for (const r of NEEDROWS()) {
          let ok = false;
          for (const pp of PH(r)) { try { if (await withT(DB.photoLocal(pp), 15000)) ok = true; } catch (e) { } }
          if (ok) { if (DB.phOkSet) { try { DB.phOkSet(r.id); } catch (e) { } } if (DB.phFailDel) { try { DB.phFailDel(r.id); } catch (e) { } } }
          else { phFail++; if (DB.phFailSet) { try { DB.phFailSet(r.id); } catch (e) { } } }
          try { DL.add(1, 0); } catch (e) { }
        }
      } catch (e) { }
      try { Q.patchImgs(); } catch (e) { }
      await sizeJob;
      // 2) المصغّرات، وبعدها الصور الكاملة
      // 3) ملفات الكتالوج — بتتحفظ على الموبايل وبتفضل لغاية ما يمسح الكاش
      if (needT) { let o1 = false; try { o1 = await Q.mediaText('equip_thumb', true, true); } catch (e) { } if (o1) { try { applyMedia(TH(), false); } catch (e) { } } else { failfSet('equip_thumb'); mediaFail++; } try { DL.add(1, 0); } catch (e) { } }
      if (needM) { let o2 = false; try { o2 = await Q.mediaText('equip_media', true, true); } catch (e) { } if (o2) { try { applyMedia(window.EQUIP_MEDIA, true); } catch (e) { } } else { failfSet('equip_media'); mediaFail++; } try { DL.add(1, 0); } catch (e) { } }
      for (let k = 0; k < IMG_SECS.length; k++) { let okc = false; try { okc = await Q.loadImg(k, true, true); } catch (e) { } if (!okc) catFail++; try { DL.add(1, 0); } catch (e) { } }
      try { if (/^#\/equip\/[^/]+$/.test(location.hash)) view(location.hash.split('/')[2]); } catch (e) { }
      IMGS_SET(1);
      DL.done();
      // 100% وعلامة الصح و«خلص» بس لو كله نزل فعلاً. لو فيه فشل: مفيش 100% ومفيش علامة صح،
      // والزرار يفضل ظاهر عشان يقدر يجرّب تاني (finally بينادي dlSync تاني).
      const failN = phFail + mediaFail + catFail;
      if (!failN) {
        try { dlBtn(100); } catch (e) { }
        await new Promise(r => setTimeout(r, 600));
        dlDone('dlbtn');
        dlSetDone();
        H().toast('الصور نزلت وظهرت ✓', 4500);
      } else {
        // المستخدم طلب إن مفيش رسالة فشل من النوع ده خالص: مفيش أي توست هنا.
        // بس برضه مفيش 100% ولا علامة صح، والزرار بيفضل ظاهر عشان يقدر يجرّب تاني.
      }
    } finally { DLALL = false; Q._force = false; DL.hook(null); DL.fixed(false); DL.mute(false); try { const _b = document.getElementById('dlbtn'); if (_b && _b.style.display !== 'none' && !(_b.dataset && _b.dataset.done === '1')) dlBtn(null); } catch (x) { } Q._dlSettled = true; try { Q.dlSync(); } catch (e) { } }
  });

  // photos (3MB) are a separate file: loaded in the background, then patched into the rows and the drawn cards in place
  const TH = () => window.EQUIP_THUMB || {};
  // بتلزق الصور في الصفوف وفي الكروت اللي على الشاشة من غير ما تعيد رسم التاب
  const applyMedia = (M, full) => {
    if (!M) return;
    (S().equip || []).forEach(r => {
      const m = r.seed_key && r.is_builtin && M[r.seed_key];
      if (!m) return;
      if (NOPH_R(r)) return;
      if (full) {
        if (typeof m === 'string') { r.img_inline = m; }
        else {
          if (m.photo) r.img_inline = m.photo;
          if (m.thumb) r.img_thumb = m.thumb;
          if (m.gallery) r.gallery = m.gallery;
        }
      } else {
        r.img_inline = typeof m === 'string' ? m : (m.photo || r.img_inline);
        if (typeof m === 'object' && m.thumb) r.img_thumb = m.thumb;
      }
      r.pend = false;
    });
    // (شيلنا لزق صور الكتالوج في الكروت من هنا كمان)
    try { Q.dlSync(); } catch (x) { }
  };

  const media0 = () => Q._mp || (Q._mp = (async () => {
    if (!(window.EQUIP_SEED || []).some(s => s.photo === 1 || s.photo === '1' || s.photo === true)) return;
    // المصغّرات (390 كيلو) بتوصل الأول وبتظهر على طول، والصورة الكاملة (3 ميجا) بتيجي بعدها في الخلفية
    const th = window.EQUIP_THUMB ? true : await Q.mediaText('equip_thumb');
    if (!th) { Q._mp = null; try { qAdd('equip_thumb'); } catch (x) { } return; }
    applyMedia(TH(), false);
    const ap = document.getElementById('app');
    if (ap && location.hash === '#/items' && !MQ && !SEC && !(Q._more && Q._more.n > 20)) {
      try { const nv = ap.querySelector(':scope > .nav'); let h = ap.innerHTML; if (nv) h = h.replace(nv.outerHTML, ''); if (h.length < 300000 && ap.querySelector('#eql')) { localStorage.setItem(SNAP, h); ap.__eqHtml = h; } } catch (x) { }
    }
    if (/^#\/equip\/[^/]+$/.test(location.hash)) { try { view(location.hash.split('/')[2]); } catch (x) { } }
    else if (location.hash !== '#/items' && !Q._cur) { try { Q._dry = true; await Q._main(); } catch (x) { } finally { Q._dry = false; } }
  })());
  // الصور بتتحمّل بس لو نزّلها قبل كده، أو لما يدوس الزرار
  Q.media = () => {
    const settle = () => { Q._dlSettled = true; try { Q.dlSync(); } catch (x) { } };
    if (!(IMGS_ON() || Q._force)) { settle(); return Promise.resolve(false); }
    return media0().then(r => { settle(); return r; }, () => { settle(); return false; });
  };

  let BG = false;

  // بننزّل صور الكتالوج للأقسام اللي على الشاشة بس — مش الـ11 ملف كلهم مع كل فتحة
  const secImgs = async (names) => {
    if (!IMGS_ON() && !Q._force) return;
    if (BG) return;
    BG = true;
    try {
      const idx = [...new Set((names || []).map(n => IMG_SECS.indexOf(n)).filter(i => i >= 0))];
      for (const n of idx) {
        if (IMG_P[n]) continue;
        try { await Q.loadImg(n); } catch (e) { }
      }
    } finally { BG = false; }
  };
  try { Q.secImgs = secImgs; } catch (e) { }

  const bgImgs = async () => {
    if (!IMGS_ON() && !Q._force) return;
    if (BG) return;
    BG = true;
    try { await Q.mediaCheck(); } catch (x) { }
    try { await Q.media(); } catch (x) { }

    const order = IMG_SECS.map((_, n) => n).sort(
      (a, b) => (IMG_SECS[a] === SEC ? -1 : 0) -
        (IMG_SECS[b] === SEC ? -1 : 0)
    );

    Q._miss = 0;
    for (const n of order) {
      await Q.loadImg(n);
      // no re-render here: each image file used to wipe and rebuild the shelf list (skeleton flash, lost taps)
      await new Promise(r => setTimeout(r, 120));
    }
    BG = false;
    Q._pass = 0;
    // اللي فشل بيفضل في الطابور وبيرجع لوحده لحد ما ينزل — مفيش حد أقصى للمحاولات
    if ((await qGet()).length) { try { Q.retryMissing(); } catch (x) { } }
  };

  // launch warm-up (after the first screen is drawn): load the data and save the shelf snapshot, so the very first open is instant
  Q.warm = async () => {
    try {
      // تخزين دائم: نطلب من الموبايل ما يمسحش صور المخزن لو المساحة قلت
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (x) { }
      // ترحيل صور المعدات لمسارات حقيقية: مرة واحدة، في الخلفية، وهو داخل بحسابه
      setTimeout(() => { try { Q.photoMigrate(true); } catch (x) { } }, 2500);
      if (IMGS_ON() || Q._force) setTimeout(() => { try { Q.retryMissing(); } catch (x) { } }, 1200);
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
    let PAINTED = false;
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
    if (window.EQUIP_SEED2 && SEC && (IMGS_ON() || Q._force)) { Q.loadImg(IMG_SECS.indexOf(SEC)); }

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
    try { if (window.EQUIP_THUMB) applyMedia(TH(), false); } catch (x) { }
    try { Q.patchImgs(); } catch (x) { }
    Q.progressive();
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
    const st = Q._more, sent = document.getElementById('eqsent'), g = document.getElementById('eql');
    if (!st || !sent || !g) return;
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
    if (!('IntersectionObserver' in window)) { while (st.n < st.list.length) fill(); return; }
    Q._io = new IntersectionObserver(en => { if (en.some(x => x.isIntersecting)) fill(); }, { rootMargin: '600px 0px' });
    Q._io.observe(sent);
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
          photo: (window.EQIMG || {})[x.key] || ''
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
    const shelf = (k0 && k0.shelf) || '';
    const pn = (st.length && st[0].part_no) || r.part_no || '';
    const sns = q0.sns || [];
    const net = q0.moved ? q0.net : 0;

    const grid = `<div class=eqgrid>
<div class=eqt2><small>الرصيد</small><b>${net}</b></div>
<div class=eqt2><small>أرقام SN</small><b>${sns.length || '—'}</b></div>
<div class=eqt2><small>PN</small><b dir=ltr style="font-size:18px">${pn ? e(pn) : '—'}</b></div>
<div class=eqt2><small>مكان الرف</small><b style="font-size:18px">${shelf ? e(shelf) : '—'}</b></div>
</div>`;

    const acts = `<div class=eqmv><button class="btn red" style="margin:0" onclick="A.eqMove('entry','${nm1}')">+ استلام</button><button class="btn sec" style="margin:0" onclick="A.eqMove('delivery','${nm1}')">+ صرف</button></div>
<div class=eqhint>«استلام» بيسجّل اللي داخل المخزن، و«صرف» بيسجّل اللي خارج للعميل.</div>
<div class=eqchips>${sns.map(x => `<span class="chip dir=ltr">${e(x)}</span>`).join('')}<span class=chip onclick="A.eqSnAdd('${r.id}')">+ أضف SN</span><span class=chip onclick="A.eqAddStock('${r.id}')">تعديل PN والرف</span></div>`;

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
      EF._shelf0 = sh0 ? String(sh0.value || '') : '';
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
    const names = ['equip_thumb', 'equip_media'].concat(IMG_SECS.map((_, k) => 'cat_img_' + k));
    const rows = NEEDROWS();
    const units = Math.max(1, names.length + rows.length);
    let done = 0, bad = 0;
    // النسبة الحقيقية: 100% بس لما كل الوحدات تنجح. أي فشل بيتعدّ، وأي وحدة ما خلصتش بتتحسب فاضلة.
    const pct = () => { const p = Math.round(done / units * 100); return (bad || done < units) ? Math.min(99, p) : 100; };
    const step = ok => { if (stopped) return; done++; if (!ok) bad++; paint(pct(), ''); };
    paint(0, '');
    // التحميل بالتوازي (4 مع بعض) عشان أول فتحة تخلص بسرعة
    const jobs = [];
    for (const nm of names) {
      // اللي موجود على الموبايل خلاص مش بننزّله تاني — التحميل حقيقي بس للناقص
      jobs.push(async () => {
        if (okfGet(nm)) return true;
        try { const ok = await Q.mediaText(nm, true, true); if (ok) { okfSet(nm); return true; } } catch (e) { }
        return false;
      });
    }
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
    try { IMGS_SET(1); } catch (e) { }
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
    try { Q.dlSync(); } catch (e) { }
  };
  setTimeout(() => { try { Q.bootLoad(); } catch (e) { } }, 900);
  setTimeout(() => { try { Q.catalogAuto(); } catch (e) { } }, 12000);

  // مرة واحدة عند الفتح: لو ملفات الكتالوج محفوظة على الموبايل من قبل، نسجّل إنها موجودة (قراءة محلية، مفيش نت)
  setTimeout(() => {
    try {
      (async () => {
        const names = ['equip_thumb', 'equip_media'].concat(IMG_SECS.map((_, k) => 'cat_img_' + k));
        for (const nm of names) {
          if (okfGet(nm)) continue;
          let has = false;
          try { const v = await DB.kvGet('img_' + nm); has = !!v; } catch (e) { }
          if (!has && window.caches) { try { const r = await caches.match(IMG_BASE + nm + '.js'); has = !!r; } catch (e) { } }
          if (has) okfSet(nm);
        }
        try { Q.dlSync(); } catch (e) { }
      })();
    } catch (e) { }
  }, 1500);
})();
