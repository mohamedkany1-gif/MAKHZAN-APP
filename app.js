(function () {
  const e = U.e, app = document.getElementById('app');
  const S = { items: [], ids: [], docs: [], lines: [], settings: {}, F: null, filter: 'all', q: '', iq: '', itype: '', sq: '', tplOpen: false };
  const A = window.A = window.A || {};
  const $ = s => document.querySelector(s);

  function toast(m, ms) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), ms || 2200); }
  async function guard(fn) { try { return await fn(); } catch (x) { console.error(x); alert('حصلت مشكلة: ' + (x.message || x) + '\nلو مفيش نت جرّب تاني لما يرجع.'); } }
  async function reload() {
    const r = await Promise.all([DB.list('items'), DB.list('item_ids'), DB.list('documents'), DB.list('document_lines'), DB.getSettings()]);
    S.items = r[0]; S.ids = r[1]; S.docs = r[2]; S.lines = r[3]; S.settings = r[4] || {};
  }
  const linesOf = id => S.lines.filter(l => l.document_id === id).sort((a, b) => (a.line_no || 0) - (b.line_no || 0));
  const idsOf = id => S.ids.filter(x => x.item_id === id);
  const sortDocs = a => a.slice().sort((x, y) => String(y.doc_date || '').localeCompare(String(x.doc_date || '')) || (parseInt(y.doc_no) || 0) - (parseInt(x.doc_no) || 0));

  function nav(on) {
    const IC = {"home": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 11l9-8 9 8\"/><path d=\"M5 10v10h14V10\"/></svg>", "docs": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 3h8l5 5v13H6z\"/><path d=\"M14 3v5h5\"/><path d=\"M9 13h6M9 17h6\"/></svg>", "items": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"4\" y=\"4\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"13\" y=\"4\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"4\" y=\"13\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"13\" y=\"13\" width=\"7\" height=\"7\" rx=\"1.5\"/></svg>", "search": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"M20 20l-4-4\"/></svg>", "settings": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2\"/></svg>"};
    const t = [['home', 'الرئيسية'], ['items', 'المخزن'], ['docs', 'العمليات'], ['settings', 'حسابي']]; if (on === 'search') on = 'home';
    return '<div class="nav">' + t.map(x => `<a href="#/${x[0]}" class="${on === x[0] ? 'on' : ''}"><i>${IC[x[0]]}</i>${x[1]}</a>`).join('') + '</div>';
  }
  const LOGO = '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-label="MAKHZAN"><rect width="512" height="512" rx="112" fill="#0F1B2D"/><g fill="#F59E0B"><rect x="100" y="88" width="30" height="336" rx="8"/><rect x="382" y="88" width="30" height="336" rx="8"/><rect x="100" y="176" width="312" height="24" rx="8"/><rect x="100" y="282" width="312" height="24" rx="8"/><rect x="100" y="388" width="312" height="24" rx="8"/></g><g fill="#fff"><rect x="150" y="118" width="76" height="58" rx="8"/><rect x="244" y="134" width="56" height="42" rx="8"/><rect x="318" y="108" width="46" height="68" rx="8"/><rect x="150" y="224" width="58" height="58" rx="8"/><rect x="226" y="204" width="90" height="78" rx="8"/><rect x="150" y="330" width="96" height="58" rx="8"/><rect x="268" y="316" width="70" height="72" rx="8"/></g></svg>';
  const LOGO_A = '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-label="MAKHZAN"><rect width="512" height="512" rx="112" fill="#0F1B2D"/><g class="sh" fill="#F59E0B"><rect x="100" y="88" width="30" height="336" rx="8"/><rect x="382" y="88" width="30" height="336" rx="8"/><rect x="100" y="176" width="312" height="24" rx="8"/><rect x="100" y="282" width="312" height="24" rx="8"/><rect x="100" y="388" width="312" height="24" rx="8"/></g><rect class="bx" style="--i:0" x="150" y="330" width="96" height="58" rx="8" fill="#fff"/><rect class="bx" style="--i:1" x="268" y="316" width="70" height="72" rx="8" fill="#fff"/><rect class="bx" style="--i:2" x="150" y="224" width="58" height="58" rx="8" fill="#fff"/><rect class="bx" style="--i:3" x="226" y="204" width="90" height="78" rx="8" fill="#fff"/><rect class="bx" style="--i:4" x="150" y="118" width="76" height="58" rx="8" fill="#fff"/><rect class="bx" style="--i:5" x="244" y="134" width="56" height="42" rx="8" fill="#fff"/><rect class="bx" style="--i:6" x="318" y="108" width="46" height="68" rx="8" fill="#fff"/></svg>';
  const SIG = '<div class=msig>' + LOGO + '</div>';
  const top = (h, p) => `<div class=top><h1>${e(h)}</h1>${p ? '<p>' + p + '</p>' : ''}</div>` ;
  function setPage(html, on) { app.innerHTML = html + (on ? nav(on) : ''); hydrate(); window.scrollTo(0, 0); }
  async function hydrate() {
    document.querySelectorAll('img[data-p]').forEach(async im => { const u = await DB.photoUrl(im.dataset.p); if (u) im.src = u; });
    const sc = document.querySelector('.scale[data-fit]');
    if (sc) { const sh = sc.firstElementChild, k = Math.min(1, (sc.parentElement.clientWidth - 16) / 794); sh.style.zoom = k; sc.style.width = 'auto'; sc.style.height = 'auto'; }
  }

  // ---------------- routing ----------------
  async function route() {
    const h = (location.hash || '#/home').replace(/^#\/?/, '').split('/');
    try {
      if (h[0] === 'home') return home();
      if (h[0] === 'docs') return docs();
      if (h[0] === 'types') return types();
      if (h[0] === 'doc') { if (h[1] === 'new') return docForm(null, h[2] || 'delivery'); if (h[2] === 'edit') return docForm(h[1]); return docView(h[1]); }
      if (h[0] === 'items') return window.Equip ? Equip.main() : items();
      if (h[0] === 'item') return itemForm(h[1] === 'new' ? null : h[1]);
      if (h[0] === 'search') return search();
      if (h[0] === 'equip' && window.Equip) return Equip.go(h);
      if (h[0] === 'scan') return window.Vision ? Vision.scan() : home();
      if (window.Extras && Extras.has(h[0])) return Extras.go(h);
      if (h[0] === 'settings') return settings();
      return home();
    } catch (x) { console.error(x); app.innerHTML = '<div class=card>حصلت مشكلة في الشاشة: ' + e(x.message) + '</div>' + nav('home'); }
  }
  A.go = h => { location.hash = h; };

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
    const ym = U.today().slice(0, 7), month = S.docs.filter(d => (d.doc_date || '').slice(0, 7) === ym).length;
    const open = S.docs.filter(d => d.doc_type === 'custody').length;
    const lb = await DB.lastBackupAt(); const age = lb ? (Date.now() - new Date(lb)) / 36e5 : null;
    const bk = lb ? `آخر نسخة احتياطية: ${new Date(lb).toLocaleString('ar-EG')}` : 'لسه مفيش نسخة احتياطية';
    const recent = sortDocs(S.docs).slice(0, 5);
    const dirk = t => ['entry', 'return'].includes(t) ? 'in' : 'out';
    const ops = recent.map(d => { const ls = linesOf(d.id).filter(l => !l.struck), l0 = ls[0] || {}, k = dirk(d.doc_type); return `<div class=op onclick="A.go('#/doc/${d.id}')"><span class="tpb ${k === 'in' ? 'i' : 'o'}">${e((U.DOC_TYPES[d.doc_type] || {}).ar || '')}</span><div><b>${e(l0.description || d.eq_description || d.customer || ('إذن ' + (d.doc_no || '')))}</b><span class=g>${e(d.doc_no || '')} · ${ls.length} بند${l0.sn ? ' · SN ' + e(l0.sn) : ''} · ${e(U.fmtDate(d.doc_date))}</span></div></div>`; }).join('');
    setPage(`<div class=mkh><div class=mkh1><div class=mkh2><div class=msig>${LOGO}</div><div><small>MAKHZAN ERP</small><b>أهلاً محمد</b></div></div><button class=xb onclick="A.logout()">خروج</button></div><div class=hs>المخزن الرئيسي</div></div>
<div class=hbtns><div class="hb am" onclick="A.psFor('entry')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 11l5 5 5-5M5 21h14"/></svg><b>استلام</b><span>صوّر وسجّل</span></div><div class="hb nv" onclick="A.psFor('delivery')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9M7 13l5-5 5 5M5 3h14"/></svg><b>تسليم</b><span>صوّر وسلّم</span></div></div>
<div class=idb onclick="A.go('#/scan')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>صوّر جهاز وتعرّف عليه</div>
<div class=shr><span onclick="A.go('#/items')">المخزن</span><span onclick="A.go('#/types')">+ إذن جديد</span><span onclick="A.go('#/docs')">كل الأذون <em>${S.docs.length}</em></span><span onclick="A.go('#/report')">سجل الحركات</span><span onclick="A.go('#/overdue')">العهدة</span><span onclick="A.go('#/qr')">مسح QR</span><span onclick="A.go('#/pscan')">مسح ورقة</span></div>
${Extras.homeCards()}
<input type=file id=impf accept=".xlsx" hidden onchange="A.importDoc(this)">
<div class=sect>آخر العمليات</div><div class=ops>${ops || '<div class=card><div class=sm>لسه مفيش عمليات.</div></div>'}</div>
<div class=card style="${age == null || age > 48 ? 'border-color:#ff6b76' : ''}"><div class=sm>${e(bk)}</div>${age == null || age > 48 ? '<div class=sm style="color:#ff6b76">النسخة الاحتياطية متأخرة. دوس إعدادات واعمل نسخة.</div>' : ''}</div>`, 'home');
  }
  A.pickImport = () => $('#impf').click();

  // ---------------- documents ----------------
  function types() {
    setPage(top('إذن جديد', 'اختار نوع الورقة (الرقم بيتقترح وتعدله)') + Extras.pscanCard() + '<div class=grid>' + Object.entries(U.DOC_TYPES).map(([k, v]) => `<div class=big style="padding:18px 6px" onclick="A.go('#/doc/new/${k}')"><span style="font-size:15px;color:var(--tx);font-weight:800;margin-top:0">${v.ar}</span><span>${v.en}</span></div>`).join('') + '</div>', 'docs');
  }
  function docText(d) { return [d.doc_no, d.sys_no, d.customer, d.eq_description, d.maintenance_name, d.warehouse_name, d.receiver, d.driver, (U.DOC_TYPES[d.doc_type] || {}).ar].concat(linesOf(d.id).map(l => [l.description, l.sn, l.pn].join(' '))).join(' '); }
  function docs() {
    let list = sortDocs(S.docs); if (S.filter !== 'all') list = list.filter(d => d.doc_type === S.filter);
    if (S.q) list = list.map(d => [d, U.fuzzy(S.q, docText(d))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const revs = d => S.docs.filter(x => x.doc_type === d.doc_type && x.doc_no === d.doc_no && x.doc_year === d.doc_year).length;
    const ym = U.today().slice(0, 7), mo = S.docs.filter(d => (d.doc_date || '').slice(0, 7) === ym).length, cnt = k => S.docs.filter(d => d.doc_type === k).length;
    setPage(top('الأذون', 'سجل كل الأذون') + `<div class=dstats><div><b>${S.docs.length}</b><span>إجمالي الأذون</span></div><div><b>${mo}</b><span>الشهر ده</span></div><div><b>${Object.keys(U.DOC_TYPES).filter(k => cnt(k)).length}</b><span>أنواع مستخدمة</span></div></div>
<div class=sbox><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id=dq placeholder="رقم الإذن، العميل، SN، صنف ..." value="${e(S.q)}" oninput="A.dq(this.value)"></div>
<div class=fscroll><span class="fc ${S.filter === 'all' ? 'on' : ''}" onclick="A.df('all')">الكل<em>${S.docs.length}</em></span>${Object.entries(U.DOC_TYPES).map(([k, v]) => `<span class="fc ${S.filter === k ? 'on' : ''}" onclick="A.df('${k}')">${v.ar}<em>${cnt(k)}</em></span>`).join('')}</div>
<div class=shr style="margin-top:6px"><span onclick="A.go('#/report')">سجل الحركات</span><span onclick="A.go('#/overdue')">العهدة المفتوحة</span><span onclick="A.go('#/types')">+ إذن بإيدي</span></div><div id=dl>${docCards(list, revs)}</div><button class="btn red" onclick="A.go('#/pscan')">مسح ورقة جديدة</button>`, 'docs');
  }
  const TCOL = ['#7b8cc4', '#ff5d6a', '#6ee7a8', '#ffc857', '#b48cff', '#5bc8ff', '#ff8fd0', '#8a93b0'];
  function docCards(list, revs) {
    const keys = Object.keys(U.DOC_TYPES);
    return list.map(d => { const c = TCOL[Math.max(0, keys.indexOf(d.doc_type)) % TCOL.length], n = linesOf(d.id).length; return `<div class=pc style="--c:${c};--t:${c}1f" onclick="A.go('#/doc/${d.id}')"><div class=pi><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/></svg></div><div class=pb><div class=pt><b class=pn>${e(d.doc_no || '—')}</b><span class=tg>${e((U.DOC_TYPES[d.doc_type] || {}).ar || '')}</span></div><div class=pcu>${e(d.customer || '')}</div>${d.eq_description ? `<div class=pe>${e(d.eq_description)}</div>` : ''}<div class=pm><span>${e(U.fmtDate(d.doc_date))}</span><span>${n} بند</span>${d.photo_path ? '<span>صورة</span>' : ''}${d.revision > 1 ? `<span class=warn>مراجعة ${d.revision}</span>` : revs(d) > 1 ? '<span class=warn>له مراجعات</span>' : ''}</div></div></div>`; }).join('') || '<div class=card><div class=sm>مفيش أذون بالشكل ده.</div></div>';
  }
  A.dq = v => { S.q = v; const revs = d => S.docs.filter(x => x.doc_type === d.doc_type && x.doc_no === d.doc_no && x.doc_year === d.doc_year).length; let list = sortDocs(S.docs); if (S.filter !== 'all') list = list.filter(d => d.doc_type === S.filter); if (v) list = list.map(d => [d, U.fuzzy(v, docText(d))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]); $('#dl').innerHTML = docCards(list, revs); };
  A.df = k => { S.filter = k; docs(); };

  function suggestNo(type, year) { const n = S.docs.filter(d => d.doc_type === type && d.doc_year == year).map(d => parseInt(d.doc_no)).filter(x => !isNaN(x)); return n.length ? String(Math.max.apply(null, n) + 1) : ''; }
  function suggestSys() { return ''; }
  const blankLine = () => ({ id: DB.uid(), pr: 'S.B', description: '', qty: 1, meters: '', tons: '', sn: '', pn: '', struck: false });

  async function docForm(id, type, preset) {
    if (preset) { S.F = preset; S.F.keep = true; }
    else if (!id && S.F && S.F.keep && S.F.doc.isNew) { S.F.keep = false; }
    else if (!id) {
      const y = new Date().getFullYear();
      Extras.flags = null; S.F = { doc: { id: DB.uid(), isNew: true, doc_type: type, doc_year: y, doc_no: suggestNo(type, y), sys_no: suggestSys(), doc_date: U.today(), revision: 1, customer: '', eq_description: '', maintenance_name: '', warehouse_name: '', confirm_name: '', receiver: '', vehicle_no: '', driver: '', vehicle_note: '' }, lines: [blankLine()], orig: [] };
    } else if (!S.F || S.F.doc.id !== id) {
      const d = S.docs.find(x => x.id === id); if (!d) return A.go('#/docs');
      Extras.flags = null; S.F = { doc: Object.assign({}, d), lines: linesOf(id).map(l => Object.assign({}, l)), orig: linesOf(id).map(l => l.id) };
    }
    renderForm();
  }
  function renderForm() {
    const F = S.F, d = F.doc, dt = U.DOC_TYPES[d.doc_type] || {}; const T = Sheet.tpl(S.settings.template);
    const names = S.items.map(i => `<option value="${e(i.name)}">`).join('');
    setPage(top((d.isNew ? 'إذن جديد · ' : 'تعديل · ') + dt.ar, 'كل حاجة تتعدل بعد الحفظ') + `${Extras.banner()}${d.isNew && !(Extras.flags) ? `<div class=qrb style="margin:12px 14px 0" onclick="A.psFor('${d.doc_type}')"><i>${'<svg viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx=12 cy=13 r=3.5 /></svg>'}</i><span>املا الإذن من صورة الورقة</span></div>` : ''}
<div class=card><div class=row><div><label>رقم الإذن (NO)</label><input value="${e(d.doc_no)}" oninput="A.f('doc_no',this.value)" inputmode=numeric></div><div><label>السنة</label><input value="${e(d.doc_year)}" oninput="A.f('doc_year',this.value)" inputmode=numeric></div></div>
<div class=row><div><label>رقم السيستم (تكتبه بنفسك)</label><input placeholder="اتركه فاضي أو اكتبه" value="${e(d.sys_no || '')}" oninput="A.f('sys_no',this.value)"></div><div><label>التاريخ</label><input class="${Extras.fl('doc_date').trim()}" type=date value="${e(d.doc_date || '')}" oninput="A.f('doc_date',this.value)"></div></div>
<label>العميل / الموقع</label><input class="${Extras.fl('customer').trim()}" value="${e(d.customer || '')}" oninput="A.f('customer',this.value)">
<label>بيان المعدة / العهدة</label><input class="${Extras.fl('eq_description').trim()}" value="${e(d.eq_description || '')}" oninput="A.f('eq_description',this.value)"></div>
<datalist id=inames>${names}</datalist>
<div class=card><div class=hd><b>البنود</b><span class=sm id=cnt>${F.lines.length} بند</span></div><div id=lines>${F.lines.map(lineHTML).join('')}</div>
<button class="btn sm" onclick="A.addLine()">+ بند</button><button class="btn sm sec" onclick="A.pasteLines()">لصق قائمة</button>
<div id=pastebox></div>
<div class=hd style="margin-top:8px"><span>الإجمالي</span><span class=mtot id=tot>${Sheet.totals(F.lines) || 0}</span></div><div class=sm id=words>${e(U.tafqeet(Sheet.totals(F.lines)))} فقط · قطعة لا غير</div></div>
<div class=card><div class=row><div><label>MAINTENANCE</label><input value="${e(d.maintenance_name || '')}" oninput="A.f('maintenance_name',this.value)"></div><div><label>WARE HOUSE</label><input value="${e(d.warehouse_name || '')}" oninput="A.f('warehouse_name',this.value)"></div></div><div class=row><div><label>MAINTENANCE (السطر التاني - اختياري)</label><input value="${e(d.maintenance_name2 || '')}" oninput="A.f('maintenance_name2',this.value)"></div><div><label>WARE HOUSE (السطر التاني - اختياري)</label><input value="${e(d.warehouse_name2 || '')}" oninput="A.f('warehouse_name2',this.value)"></div></div>
<label>CONFIRM (ثابت من القالب: ${e(T.confirm_name)})</label><input placeholder="سيبه فاضي لو نفس القالب" value="${e(d.confirm_name || '')}" oninput="A.f('confirm_name',this.value)">
<div class=row><div><label>المستلم</label><input value="${e(d.receiver || '')}" oninput="A.f('receiver',this.value)"></div><div><label>السائق</label><input value="${e(d.driver || '')}" oninput="A.f('driver',this.value)"></div></div>
<div class=row><div><label>رقم السيارة</label><input value="${e(d.vehicle_no || '')}" oninput="A.f('vehicle_no',this.value)"></div><div><label>بيان السيارة</label><input value="${e(d.vehicle_note || '')}" oninput="A.f('vehicle_note',this.value)"></div></div></div>
<div class=card><b>صورة الورقة الأصلية</b><div style="margin-top:6px">${d.photo_path ? `<img class=ph data-p="${e(d.photo_path)}">` : '<div class=sm>مفيش صورة</div>'}</div><input type=file accept="image/*" capture=environment style="margin-top:6px" onchange="A.docPhoto(this)"></div>
<button class=btn onclick="A.saveDoc()">حفظ</button><button class="btn sec" onclick="history.back()">رجوع</button>`, 'docs');
  }
  function lineHTML(l, i) {
    return `<div class=line><span class=x onclick="A.delLine(${i})">✕</span><span class=sm>بند ${i + 1}</span>
<textarea rows=2 class="${Extras.fl('description', i).trim()}" list=inames placeholder="بيان الصنف (مثال: flange 4&quot; #600)" oninput="A.l(${i},'description',this.value)">${e(l.description)}</textarea>
<div class=row><div><label>P.R</label><select onchange="A.l(${i},'pr',this.value)"><option${l.pr === 'S.B' ? ' selected' : ''}>S.B</option><option${l.pr === 'W.H' ? ' selected' : ''}>W.H</option><option${l.pr && l.pr !== 'S.B' && l.pr !== 'W.H' ? ' selected' : ''}>${e(l.pr && l.pr !== 'S.B' && l.pr !== 'W.H' ? l.pr : '')}</option></select></div><div><label>عدد</label><input class="${Extras.fl('qty', i).trim()}" inputmode=decimal value="${e(l.qty == null ? '' : l.qty)}" oninput="A.l(${i},'qty',this.value)"></div><div><label>متر</label><input inputmode=decimal value="${e(l.meters || '')}" oninput="A.l(${i},'meters',this.value)"></div><div><label>ك/طن</label><input inputmode=decimal value="${e(l.tons || '')}" oninput="A.l(${i},'tons',this.value)"></div></div>
<div class=row><div><label>SN</label><input value="${e(l.sn || '')}" oninput="A.l(${i},'sn',this.value)"></div><div><label>PN / MN</label><input value="${e(l.pn || '')}" oninput="A.l(${i},'pn',this.value)"></div></div>
<label style="display:flex;gap:6px;align-items:center"><input type=checkbox style="width:auto" ${l.struck ? 'checked' : ''} onchange="A.l(${i},'struck',this.checked)">بند مشطوب (يفضل ظاهر ومش بيتحسب)</label></div>`;
  }
  A.f = (k, v) => { S.F.doc[k] = v; try { event.target.classList.remove('yl'); } catch (x) { } Extras.clr(k); };
  A.l = (i, k, v) => { S.F.lines[i][k] = v; try { event.target.classList.remove('yl'); } catch (x) { } Extras.clr(k, i); if (['qty', 'struck'].includes(k)) { const t = Sheet.totals(S.F.lines); $('#tot').textContent = t || 0; $('#words').textContent = U.tafqeet(t) + ' فقط · قطعة لا غير'; } };
  A.addLine = () => { S.F.lines.push(blankLine()); renderForm(); setTimeout(() => window.scrollTo(0, document.body.scrollHeight / 2), 50); };
  A.delLine = i => { if (S.F.lines.length > 1 || confirm('تمسح آخر بند؟')) { S.F.lines.splice(i, 1); renderForm(); } };
  A.pasteLines = () => { $('#pastebox').innerHTML = '<textarea id=pt rows=6 placeholder="كل سطر = بند (العدد بيبقى 1، تعدله بعد كده)"></textarea><button class="btn sm" onclick="A.doPaste()">أضف السطور</button>'; };
  A.doPaste = () => { const t = ($('#pt').value || '').split('\n').map(x => x.trim()).filter(Boolean); if (!t.length) return; if (S.F.lines.length === 1 && !S.F.lines[0].description) S.F.lines = []; t.forEach(x => { const l = blankLine(); l.description = x; S.F.lines.push(l); }); renderForm(); };
  A.docPhoto = async inp => guard(async () => { const f = inp.files[0]; if (!f) return; const b = await U.resizeImage(f, 1600); S.F.doc.photo_path = await DB.uploadPhoto(b); renderForm(); toast('الصورة اتحفظت'); });

  A.saveDoc = () => guard(async () => {
    const F = S.F, d = Object.assign({}, F.doc); const isNew = !!d.isNew; delete d.isNew;
    d.doc_year = parseInt(d.doc_year) || new Date().getFullYear(); d.doc_no = String(d.doc_no || '').trim();
    if (!d.doc_no) { if (!confirm('رقم الإذن فاضي. تحفظه كمسودة بدون رقم؟')) return; }
    const lines = F.lines.filter(l => (l.description || '').trim() || l.sn);
    if (!lines.length) return alert('ضيف بند واحد على الأقل.');
    const same = S.docs.filter(x => x.id !== d.id && x.doc_type === d.doc_type && x.doc_no === d.doc_no && x.doc_year === d.doc_year && d.doc_no);
    if (same.length) {
      const maxRev = Math.max.apply(null, same.map(x => x.revision || 1).concat([d.revision || 1]));
      if (!confirm(`الرقم ${d.doc_no}/${d.doc_year} موجود قبل كده.\nتحفظه كمراجعة ${maxRev + 1} (القديم يفضل محفوظ)؟`)) return;
      if (isNew || d.revision <= maxRev) d.revision = maxRev + 1;
    }
    d.total_qty = Sheet.totals(lines);
    const nameMap = new Map(S.items.map(i => [U.norm(i.name), i.id]));
    const rows = lines.map((l, i) => ({ id: l.id, document_id: d.id, line_no: i + 1, pr: l.pr || 'S.B', description: l.description, qty: U.num(l.qty), meters: U.num(l.meters), tons: U.num(l.tons), sn: l.sn || null, pn: l.pn || null, struck: !!l.struck, item_id: l.item_id || nameMap.get(U.norm(l.description)) || null, parent_line_id: l.parent_line_id || null }));
    delete d.created_at;
    await DB.save('documents', d);
    await DB.saveMany('document_lines', rows);
    const keep = new Set(rows.map(r => r.id));
    for (const oid of F.orig) if (!keep.has(oid)) await DB.remove('document_lines', oid);
    await reload(); S.F = null; Extras.flags = null; toast('اتحفظ ✓'); A.go('#/doc/' + d.id);
  });

  async function docView(id) {
    if (id === 'first' && S.docs[0]) id = S.docs[0].id;
    const d = S.docs.find(x => x.id === id); if (!d) return A.go('#/docs');
    const lines = linesOf(id), others = S.docs.filter(x => x.id !== id && x.doc_type === d.doc_type && x.doc_no === d.doc_no && x.doc_year === d.doc_year && d.doc_no).sort((a, b) => a.revision - b.revision);
    const html = Sheet.sheetHTML(d, lines, S.settings); $('#printRoot').innerHTML = `<div class=scale>${html}</div>`;
    setPage(top((U.DOC_TYPES[d.doc_type] || {}).ar + ' · ' + (d.doc_no || '—'), (d.revision > 1 ? 'مراجعة ' + d.revision + ' · ' : '') + U.fmtDate(d.doc_date)) + `
<div class=card><div class=hd><b>بيانات الإذن</b><span class=ok>${e((U.DOC_TYPES[d.doc_type]||{}).en||'')}</span></div><div class=fgrid><div class=fb><small>رقم الإذن</small><b>${e(d.doc_no||'—')}</b></div><div class=fb><small>التاريخ</small><b>${e(U.fmtDate(d.doc_date))}</b></div><div class=fb><small>العميل</small><b>${e(d.customer||'—')}</b></div><div class=fb><small>عدد البنود</small><b>${lines.length}</b></div><div class=fb><small>المعدة</small><b>${e(d.eq_description||'—')}</b></div><div class=fb><small>رقم النظام</small><b>${e(d.sys_no||'—')}</b></div></div></div>
<div class=row style="margin:0 14px"><button class="btn red" style="margin:6px 0" onclick="A.print()">طباعة PDF</button><button class="btn red" style="margin:6px 0" onclick="A.xlsx('${id}')">تصدير إكسيل</button></div>
<div class=card style="padding:8px"><div class=scale data-fit>${html}</div></div>
<div class=row style="margin:0 14px"><button class="btn sec" style="margin:6px 0" onclick="A.go('#/doc/${id}/edit')">تعديل</button><button class="btn sec" style="margin:6px 0;color:#ff6b76;border-color:#ff6b76" onclick="A.delDoc('${id}')">حذف</button></div>
${d.photo_path ? `<div class=card><b>صورة الورقة الأصلية</b><img class=ph data-p="${e(d.photo_path)}" style="height:auto;margin-top:6px"></div>` : ''}
${others.length ? `<div class=card><b>نسخ تانية بنفس الرقم</b>${others.map(o => `<div class=ln onclick="A.go('#/doc/${o.id}')" style="cursor:pointer">مراجعة ${o.revision} · ${e(U.fmtDate(o.doc_date))} · ${linesOf(o.id).length} بند <span class=sm>(اتفتح للمقارنة)</span></div>`).join('')}</div>` : ''}`, 'docs');
  }
  A.print = () => window.print();
  A.xlsx = id => guard(async () => { const d = S.docs.find(x => x.id === id); const b = await Sheet.exportDocXlsx(d, linesOf(id), S.settings); U.download(b, `${d.doc_type}_${d.doc_no || 'draft'}_${d.doc_year}${d.revision > 1 ? '_r' + d.revision : ''}.xlsx`); });
  A.delDoc = id => guard(async () => { if (!confirm('تنقل الإذن للسلة؟ تقدر ترجعه 30 يوم من الإعدادات.')) return; await DB.remove('documents', id); await DB.removeWhere('document_lines', 'document_id', id); await reload(); toast('اتنقل للسلة'); A.go('#/docs'); });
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
    setPage(top('جميع المعدات', S.items.length + ' صنف') + `<div style="padding:10px 14px 0"><div class=sm style="margin:0 0 8px;line-height:1.7"><b>الأصناف (الصفحة دي):</b> اللي عندك في المخزن فعلاً، بالـ SN/PN وحركته ومكانه.</div><div style="margin-bottom:8px"><span class=chip onclick="A.go('#/equip')" style="margin:0">مكتبة المعدات ←</span> <span class=sm>شرح وصور للتعريف بالمعدة (مش مخزونك).</span></div>${Extras.qrBtn()}<input placeholder="اسم، موديل، مقاس، SN، PN ..." value="${e(S.iq)}" oninput="A.iq(this.value)"><div style="margin-top:6px"><span class="chip ${!S.itype ? 'on' : ''}" onclick="A.it('')">الكل</span>${types.map(t => `<span class="chip ${S.itype === t ? 'on' : ''}" onclick="A.it('${e(t).replace(/'/g, '')}')">${e(t)}</span>`).join('')}</div></div><div class=grid id=il>${itemCards(list)}</div><button class=btn onclick="A.go('#/item/new')">+ صنف جديد</button>`, 'items');
  }
  const itemText = i => [i.name, i.item_type, i.model, i.size, i.dims, i.part_no, i.description, i.used_for].concat(idsOf(i.id).map(x => x.value)).join(' ');
  function itemCards(list) { return list.map(i => `<div class=big style="padding:0;overflow:hidden;text-align:right" onclick="A.go('#/item/${i.id}')">${i.photo_path ? `<img class=ph data-p="${e(i.photo_path)}" style="height:100px;border-radius:0">` : '<div class=ph style="height:100px;display:flex;align-items:center;justify-content:center;color:#5d6a8a"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="2" width="30"/><path d="M5 10h14M10 5v14"/></svg></div>'}<div style="padding:8px;font-size:12px;line-height:1.5"><b style="font-size:15px;border:0;color:inherit;padding:0">${e(i.name)}</b><br><span class=sm>${e([i.item_type, i.model, i.size].filter(Boolean).join(' · '))}</span>${Extras.stat(i)}</div></div>`).join('') || '<div class=card style="grid-column:1/3"><div class=sm>مفيش أصناف. ضيف أول صنف.</div></div>'; }
  A.iq = v => { S.iq = v; let list = S.items.slice(); if (S.itype) list = list.filter(i => i.item_type === S.itype); if (v) list = list.map(i => [i, U.fuzzy(v, itemText(i))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]); $('#il').innerHTML = itemCards(list); hydrate(); };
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
  A.delId = k => { IF.ids.splice(k, 1); renderItem(); };
  A.itPhoto = inp => guard(async () => { const f = inp.files[0]; if (!f) return; IF.item.photo_path = await DB.uploadPhoto(await U.resizeImage(f, 1200)); renderItem(); toast('الصورة اتحفظت'); });
  A.saveItem = () => guard(async () => {
    const i = Object.assign({}, IF.item); const isNew = !!i.isNew; delete i.isNew; delete i.created_at;
    if (!i.name.trim()) return alert('اكتب اسم الصنف.');
    const dup = S.items.find(x => x.id !== i.id && U.norm(x.name) === U.norm(i.name) && U.norm(x.model) === U.norm(i.model) && U.norm(x.size) === U.norm(i.size));
    if (dup && !confirm('فيه صنف بنفس الاسم والموديل والمقاس. تحفظ برضه؟')) return;
    await DB.save('items', i);
    const rows = IF.ids.filter(x => (x.value || '').trim()).map(x => ({ id: x.id, item_id: i.id, kind: x.kind, value: x.value.trim() })); if (IF.sec) rows.push({ id: IF.secId, item_id: i.id, kind: 'SECTION', value: IF.sec });
    await DB.saveMany('item_ids', rows); const keep = new Set(rows.map(r => r.id)); for (const o of IF.origIds) if (!keep.has(o)) await DB.remove('item_ids', o);
    await reload(); toast('اتحفظ ✓'); A.go('#/items');
  });
  A.delItem = () => guard(async () => { if (!confirm('تنقل الصنف للسلة؟')) return; await DB.remove('items', IF.item.id); await DB.removeWhere('item_ids', 'item_id', IF.item.id); await reload(); A.go('#/items'); });

  // ---------------- search ----------------
  function search() {
    setPage(top('بحث', 'اسم، مقاس، SN، PN، باركود، رقم إذن، عميل (بيسامح في الغلط)') + `<div style="padding:12px 14px 0">${Extras.qrBtn()}<input id=sq autofocus placeholder="اكتب أي حاجة..." value="${e(S.sq)}" oninput="A.sq(this.value)"></div><div id=sr></div>`, 'search'); A.sq(S.sq);
  }
  A.sq = v => {
    S.sq = v; if (!v.trim()) { $('#sr').innerHTML = '<div class=card><div class=sm>اكتب جزء من الاسم أو الرقم. مثال: redusr 4 أو 2338257.</div></div>'; return; }
    const it = S.items.map(i => [i, U.fuzzy(v, itemText(i))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 15);
    const dc = S.docs.map(d => [d, U.fuzzy(v, docText(d))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 15);
    const ln = S.lines.map(l => [l, U.fuzzy(v, [l.description, l.sn, l.pn].join(' '))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 15);
    $('#sr').innerHTML = (it.length ? `<div class=card><b>أصناف (${it.length})</b>${it.map(x => `<div class=ln onclick="A.go('#/item/${x[0].id}')" style="cursor:pointer"><b>${e(x[0].name)}</b> <span class=sm>${e([x[0].model, x[0].size].filter(Boolean).join(' · '))}</span> ${idsOf(x[0].id).filter(y => y.kind !== 'SECTION').slice(0, 2).map(y => `<span class="mono sm">${e(y.kind)}:${e(y.value)}</span>`).join(' ')}</div>`).join('')}</div>` : '') +
      (ln.length ? `<div class=card><b>بنود في الأذون (${ln.length})</b>${ln.map(x => { const d = S.docs.find(y => y.id === x[0].document_id); return d ? `<div class=ln onclick="A.go('#/doc/${d.id}')" style="cursor:pointer">${e(x[0].description)} ${x[0].sn ? `<span class="mono sm">SN:${e(x[0].sn)}</span>` : ''}<br><span class=sm>إذن ${e(d.doc_no || '')} · ${e((U.DOC_TYPES[d.doc_type] || {}).ar)} · ${e(U.fmtDate(d.doc_date))} · ${e(d.customer || '')}</span></div>` : ''; }).join('')}</div>` : '') +
      (dc.length ? `<div class=card><b>أذون (${dc.length})</b>${dc.map(x => `<div class=ln onclick="A.go('#/doc/${x[0].id}')" style="cursor:pointer"><b>${e(x[0].doc_no || '—')}</b> · ${e((U.DOC_TYPES[x[0].doc_type] || {}).ar)} · <span class=sm>${e(x[0].customer || '')}</span></div>`).join('')}</div>` : '') ||
      '<div class=card><div class=sm>مفيش نتيجة. جرّب كلمة أقصر.</div></div>';
  };

  // ---------------- settings, backup, export ----------------
  async function settings() {
    const bl = await DB.listBackups(); const T = Sheet.tpl(S.settings.template); const dd = await DB.listDeleted('documents'), di = await DB.listDeleted('items');
    const lock = !S.tplOpen ? 'disabled' : '';
    const cards = `
${Extras.settingsCard()}
<div class=card><div class=hd><b>النسخ الاحتياطي</b><span class=sm>${bl.length ? 'آخر: ' + new Date(bl[0].created_at).toLocaleString('ar-EG') : 'مفيش'}</span></div>
<div class=sm style="margin:6px 0">نسخة تلقائية يومية + نسخة قبل أي استعادة. الأذون المحذوفة بتروح للسلة بس.</div>
<button class="btn sm" onclick="A.backupNow()">نسخة دلوقتي</button><button class="btn sm sec" onclick="A.fullExport()">تصدير كامل (ZIP)</button>
<div style="margin-top:8px"><b style="font-size:13px">استعادة</b>${bl.slice(0, 8).map(b => `<div class=ln>${new Date(b.created_at).toLocaleString('ar-EG')} <span class=sm>${e(b.kind)} · ${b.row_counts ? b.row_counts.documents + ' إذن / ' + b.row_counts.items + ' صنف' : ''}</span> <button class="btn sm sec" style="float:left;margin:0" onclick="A.restore('${b.id}')">استعادة</button></div>`).join('') || '<div class=sm>مفيش نسخ لسه.</div>'}
<div class=sm style="margin-top:6px">أو من ملف:</div><input type=file accept=".json,.zip" onchange="A.restoreFile(this)"></div></div>
<div class=card><div class=hd><b>قالب الطباعة (الثابت)</b><button class="btn sm sec" onclick="A.tplToggle()">${S.tplOpen ? 'قفل' : 'تعديل'}</button></div>
${['company_en', 'dept_en', 'branch', 'company_ar', 'dept_ar', 'confirm_name', 'receipt_phrase', 'footer_note'].map(k => `<label>${{ company_en: 'اسم الشركة EN', dept_en: 'القسم EN', branch: 'الفرع', company_ar: 'اسم الشركة AR', dept_ar: 'القسم AR', confirm_name: 'CONFIRM', receipt_phrase: 'جملة الاستلام', footer_note: 'ملحوظة آخر الورقة' }[k]}</label><textarea rows=1 ${lock} id=t_${k}>${e(T[k])}</textarea>`).join('')}
<div style="margin-top:6px"><label>اللوجو</label><img src="${e(S.settings.logo || 'logo.png')}" style="height:50px"><input type=file accept="image/*" ${lock} onchange="A.logo(this)"></div>
${S.tplOpen ? '<button class=btn onclick="A.saveTpl()">حفظ القالب</button>' : ''}</div>
<div class=card><b>إكسيل</b><div class=sm style="margin:4px 0">استيراد إذن بنفس ترتيب ورقة سيجما، أو الأصناف.</div>
<button class="btn sm" onclick="A.pickImport2()">استيراد إذن</button><button class="btn sm sec" onclick="A.itemsXlsx()">تصدير الأصناف</button><button class="btn sm sec" onclick="document.getElementById('impi').click()">استيراد أصناف</button>
<input type=file id=impf accept=".xlsx" hidden onchange="A.importDoc(this)"><input type=file id=impi accept=".xlsx" hidden onchange="A.importItems(this)"></div>
${window.Vision ? Vision.settingsCard() : ''}
<div class=card><b>السلة</b>${dd.concat(di).length ? dd.map(d => `<div class=ln>إذن ${e(d.doc_no || '—')} · ${e(d.customer || '')} <button class="btn sm sec" style="float:left;margin:0" onclick="A.undel('documents','${d.id}')">رجّع</button></div>`).join('') + di.map(d => `<div class=ln>صنف ${e(d.name)} <button class="btn sm sec" style="float:left;margin:0" onclick="A.undel('items','${d.id}')">رجّع</button></div>`).join('') : '<div class=sm>السلة فاضية.</div>'}</div>
<div class=card><b>الحساب</b><div class=sm>مدير واحد (انت). جاهز لإضافة مستخدمين بعدين.</div>${DB.mode === 'cloud' ? '<button class="btn sm" onclick="A.setPin()">' + (LOCK.has() ? 'تغيير PIN / البصمة' : 'تفعيل PIN وبصمة') + '</button>' + (LOCK.has() ? '<button class="btn sm sec" onclick="A.clearPin()">إلغاء PIN</button>' : '') + '<button class="btn sm sec" onclick="A.chgPw()">تغيير كلمة السر</button><button class="btn sm sec" onclick="A.logout()">تسجيل خروج</button>' : '<button class="btn sm" onclick="A.seed()">ملّي بيانات تجريبية</button><button class="btn sm red" onclick="if(confirm(\'تمسح بيانات التجربة؟\'))DB.resetDemo()">مسح التجربة</button>'}</div>`; setPage(A.acctPage(cards), 'settings');
  }
  // ---------------- "حسابي": profile card + list rows (each row opens the same cards as before) ----------------
  const AI = {
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    xl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    bin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>'
  };
  const SECS = [['cloud', 'ربط السحابة (Supabase)', 'save'], ['late', 'تنبيه العهدة المتأخرة', 'bell'], ['backup', 'النسخ الاحتياطي والاستعادة', 'save'], ['tpl', 'قالب الطباعة', 'doc'], ['xl', 'إكسيل (استيراد وتصدير)', 'xl'], ['vision', 'التعرف على الصور', 'cam'], ['trash', 'السلة', 'bin'], ['acct', 'الحساب والأمان', 'user']];
  const SECK = { late: 'تنبيه العهدة', backup: 'النسخ الاحتياطي', tpl: 'قالب الطباعة', xl: 'إكسيل', vision: 'الصور', trash: 'السلة', acct: 'الحساب' };
  A.secT = k => { S.secOpen = S.secOpen || {}; S.secOpen[k] = !S.secOpen[k]; const b = document.getElementById('acs_' + k), r = document.getElementById('acr_' + k); if (b) b.hidden = !S.secOpen[k]; if (r) r.classList.toggle('on', !!S.secOpen[k]); };
  A.acctPage = function (cards) {
    const tmp = document.createElement('div'); tmp.innerHTML = cards; const by = {};
    const kw = { late: ['تنبيه العهدة'], backup: ['النسخ الاحتياطي'], tpl: ['قالب الطباعة'], xl: ['إكسيل'], vision: ['تمييز الصور', 'التعرف على الصور'], trash: ['السلة'], acct: ['الحساب'] };
    Array.from(tmp.children).forEach(c => { const tx = (c.querySelector('b') || c).textContent || ''; const k = Object.keys(kw).find(k => kw[k].some(w => tx.indexOf(w) >= 0)); if (k) by[k] = (by[k] || '') + c.outerHTML; else by.other = (by.other || '') + c.outerHTML; });
    const cloud = DB.mode === 'cloud'; S.secOpen = S.secOpen || {}; by.cloud = A.cloudCard();
    const rows = SECS.filter(s => by[s[0]]).map(s => `<div class="acr${S.secOpen[s[0]] ? ' on' : ''}" id=acr_${s[0]} onclick="A.secT('${s[0]}')"><span class=aci>${AI[s[2]]}</span><span class=acl>${s[1]}</span><span class=acc>${AI.chev}</span></div><div class=acb id=acs_${s[0]} ${S.secOpen[s[0]] ? '' : 'hidden'}>${by[s[0]]}</div>`).join('');
    return `<div class=top><h1>حسابي</h1></div>
<div class=acp><div class=acn>محمد</div><div class=acm>${cloud ? e(DB.user.email) : 'مدير المخزن · نسخة تجريبية على الموبايل'}</div><div class=acpill>المخزن الرئيسي</div></div>
<div class=acg>${rows}</div>${by.other || ''}
<div class=aclo><button onclick="A.logout()">${AI.out}<span>تسجيل خروج</span></button></div>`;
  };
  A.pickImport2 = () => document.getElementById('impf').click();
  A.tplToggle = () => { if (!S.tplOpen && !confirm('ده الجزء الثابت من ورقة سيجما. متأكد إنك عايز تعدله؟')) return; S.tplOpen = !S.tplOpen; settings(); };
  A.saveTpl = () => guard(async () => { const t = {}; ['company_en', 'dept_en', 'branch', 'company_ar', 'dept_ar', 'confirm_name', 'receipt_phrase', 'footer_note'].forEach(k => t[k] = $('#t_' + k).value); S.settings.template = t; await DB.saveSettings(S.settings); S.tplOpen = false; toast('القالب اتحفظ'); settings(); });
  A.logo = inp => guard(async () => { const f = inp.files[0]; if (!f) return; const b = await U.resizeImage(f, 400); const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); S.settings.logo = url; await DB.saveSettings(S.settings); settings(); });
  A.backupNow = () => guard(async () => { await DB.makeBackup('manual'); toast('النسخة اتعملت ✓'); settings(); });
  A.restore = id => guard(async () => { if (!confirm('هترجّع كل البيانات زي ما كانت في النسخة دي. اللي اتضاف بعدها هيروح للسلة. هيتعمل نسخة قبل الاستعادة تلقائي. تكمل؟')) return; const snap = await DB.getBackup(id); await DB.applySnapshot(snap); await reload(); toast('اتعملت استعادة ✓'); settings(); });
  A.restoreFile = inp => guard(async () => { const f = inp.files[0]; if (!f) return; let txt; if (/\.zip$/i.test(f.name)) { const z = await JSZip.loadAsync(await f.arrayBuffer()); txt = await z.file('data.json').async('string'); } else txt = await f.text(); const snap = JSON.parse(txt); if (!snap.documents || !snap.items) return alert('الملف مش نسخة صحيحة.'); if (!confirm(`نسخة فيها ${snap.documents.length} إذن و${snap.items.length} صنف. تستعيدها؟`)) return; await DB.applySnapshot(snap); await reload(); toast('اتعملت استعادة ✓'); settings(); });
  A.undel = (t, id) => guard(async () => { await DB.restore(t, id); if (t === 'documents') await DB.restoreWhere('document_lines', 'document_id', id); if (t === 'items') await DB.restoreWhere('item_ids', 'item_id', id); await reload(); toast('اترجع ✓'); settings(); });
  A.logout = async () => {
    // always end up on the login screen: clear every "already in" flag first, then try the server sign-out (never let a failure block it)
    sessionStorage.removeItem('sg_ok'); localStorage.setItem('sg_out', '1');
    try { await Promise.race([DB.logout(), new Promise(r => setTimeout(r, 2500))]); } catch (x) { }
    try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (x) { }
    const u = new URL(location.href); u.search = ''; u.hash = ''; location.replace(u.toString());
  };

  async function flatXlsx(headers, rows, name) { const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(name); ws.addRow(headers).font = { bold: true }; rows.forEach(r => ws.addRow(r)); ws.columns.forEach(c => c.width = 22); return new Blob([await wb.xlsx.writeBuffer()]); }
  A.itemsXlsx = () => guard(async () => { const rows = S.items.map(i => [i.name, i.item_type, i.model, i.size, i.dims, i.part_no, idsOf(i.id).filter(x => x.kind !== 'SECTION').map(x => x.kind + ':' + x.value).join(' | '), i.description, i.used_for]); U.download(await flatXlsx(['الاسم', 'النوع', 'الموديل', 'المقاس', 'الأبعاد', 'Part No', 'SN / PN', 'الوصف', 'بيتستخدم في'], rows, 'Items'), 'items.xlsx'); });
  A.importItems = inp => guard(async () => {
    const f = inp.files[0]; if (!f) return; const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer()); const ws = wb.worksheets[0]; const g = []; ws.eachRow((r, n) => { g[n] = []; for (let c = 1; c <= 12; c++) { let v = r.getCell(c).value; if (v && v.richText) v = v.richText.map(x => x.text).join(''); if (v && v.result != null) v = v.result; g[n].push(v == null ? '' : String(v).trim()); } });
    const h = g[1].map(U.norm); const ci = re => h.findIndex(x => re.test(x)); const c = { name: ci(/^(الاسم|name)/), type: ci(/^(النوع|type)/), model: ci(/^(الموديل|model)/), size: ci(/^(المقاس|size)/), dims: ci(/^(الابعاد|dim)/), pn: ci(/part/), sn: ci(/^sn|^pn|رقم/), desc: ci(/^(الوصف|desc)/), use: ci(/(بيتستخدم|used)/) };
    if (c.name < 0) return alert('لازم يبقى فيه عمود "الاسم" في أول صف.');
    let n = 0; const rows = [], idr = []; for (let r = 2; r < g.length; r++) { const x = g[r]; if (!x || !x[c.name]) continue; const id = DB.uid(); rows.push({ id, name: x[c.name], item_type: c.type >= 0 ? x[c.type] : '', model: c.model >= 0 ? x[c.model] : '', size: c.size >= 0 ? x[c.size] : '', dims: c.dims >= 0 ? x[c.dims] : '', part_no: c.pn >= 0 ? x[c.pn] : '', description: c.desc >= 0 ? x[c.desc] : '', used_for: c.use >= 0 ? x[c.use] : '', used_for_general: true }); if (c.sn >= 0 && x[c.sn]) x[c.sn].split('|').map(s => s.trim()).filter(Boolean).forEach(s => { const m = s.match(/^(SN|PN|MN|BARCODE)\s*[:：]\s*(.+)$/i); idr.push({ id: DB.uid(), item_id: id, kind: m ? m[1].toUpperCase() : 'SN', value: m ? m[2].trim() : s }); }); n++; }
    if (!n || !confirm(`هيضيف ${n} صنف. تكمل؟`)) return; await DB.saveMany('items', rows); await DB.saveMany('item_ids', idr); await reload(); toast(n + ' صنف اتضافوا'); items();
  });
  A.fullExport = () => guard(async () => {
    toast('بجهز التصدير...', 4000); const z = new JSZip(); const snap = await DB.snapshot(); z.file('data.json', JSON.stringify(snap));
    z.file('items.xlsx', await flatXlsx(['الاسم', 'النوع', 'الموديل', 'المقاس', 'الأبعاد', 'Part No', 'SN / PN', 'الوصف', 'بيتستخدم في'], S.items.map(i => [i.name, i.item_type, i.model, i.size, i.dims, i.part_no, idsOf(i.id).filter(x => x.kind !== 'SECTION').map(x => x.kind + ':' + x.value).join(' | '), i.description, i.used_for]), 'Items'));
    z.file('all_lines.xlsx', await flatXlsx(['النوع', 'NO', 'السنة', 'مراجعة', 'التاريخ', 'العميل', 'بيان المعدة', 'بند', 'P.R', 'الوصف', 'عدد', 'متر', 'ك/طن', 'SN', 'PN'], S.docs.flatMap(d => linesOf(d.id).map(l => [(U.DOC_TYPES[d.doc_type] || {}).ar, d.doc_no, d.doc_year, d.revision, d.doc_date, d.customer, d.eq_description, l.line_no, l.pr, l.description, l.qty, l.meters, l.tons, l.sn, l.pn])), 'Lines'));
    for (const d of S.docs) { try { z.file(`permits/${d.doc_type}_${d.doc_no || 'draft'}_${d.doc_year}_r${d.revision || 1}.xlsx`, await Sheet.exportDocXlsx(d, linesOf(d.id), S.settings)); } catch (x) { } }
    const paths = new Set(S.docs.map(d => d.photo_path).concat(S.items.map(i => i.photo_path)).filter(Boolean));
    for (const p of paths) { try { const u = await DB.photoUrl(p); const b = await (await fetch(u)).blob(); z.file('photos/' + p.split('/').pop(), b); } catch (x) { } }
    U.download(await z.generateAsync({ type: 'blob' }), 'sigma-store-export-' + U.today() + '.zip'); toast('التصدير جاهز ✓');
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
  A.cloudCard = () => {
    if (DB.mode !== 'cloud') return `<div class=card><b>وضع محلي</b><div class=sm>التطبيق شغال محلي على الموبايل ده بس. لتفعيل قاعدة البيانات المشتركة: حط رابط Supabase والمفتاح في ملف config.js.</div></div>`;
    setTimeout(A.cloudCheck, 50);
    return `<div class=card><b>متصل بالسحابة ✓</b><div class=sm>البيانات على السيرفر ومحمية بالحساب.</div><div class=sm id=cl_msg>بفحص...</div>${DB.isAdmin ? `<hr><b>إدارة المستخدمين (مدير بس)</b><input id=ad_nm placeholder="اسم المستخدم" autocapitalize=off autocomplete=off><input id=ad_pw type=password placeholder="كلمة سر جديدة (8 حروف على الأقل)" autocomplete=new-password><button class="btn sm" onclick="A.adReset()">غيّر كلمة سره</button><button class="btn sm sec" onclick="A.adAdd()">ضيفه للمخزن</button><div class=sm>الحساب نفسه بيتعمل من لوحة Supabase، وبعدين تضيفه هنا.</div>` : ''}</div>`;
  };
  A.adReset = () => guard(async () => { const n = $('#ad_nm').value.trim(), p = $('#ad_pw').value; if (!n || !p) return alert('اكتب الاسم وكلمة السر الجديدة.'); if (p.length < 8) return alert('كلمة السر 8 حروف على الأقل.'); if (!confirm('تغيّر كلمة سر "' + n + '"؟ هيتسجل خروجه من كل الأجهزة.')) return; await DB.adminReset(n, p); $('#ad_pw').value = ''; toast('كلمة السر اتغيّرت ✓'); });
  A.adAdd = () => guard(async () => { const n = $('#ad_nm').value.trim(); if (!n) return alert('اكتب اسم المستخدم.'); await DB.adminAdd(n); toast('اتضاف للمخزن ✓'); });
  A.cloudCheck = async () => {
    const C = window.ERP_CONFIG || {}, u = String(C.SUPABASE_URL || '').replace(/\/+$/, ''), H = { apikey: C.SUPABASE_ANON_KEY || '' }; const w = [];
    try { const r = await fetch(u + '/auth/v1/settings', { headers: H }); if (r.ok) { const j = await r.json(); if (j.disable_signup === false) w.push('تنبيه: التسجيل العام مفتوح في Supabase. اقفله من Authentication عشان محدش غريب يعمل حساب.'); } } catch (x) { w.push('مفيش اتصال بالسيرفر.'); }
    try { const t = await fetch(u + '/rest/v1/items?select=id&limit=1', { headers: H }); if (t.status === 404) w.push('الجداول مش متعملة. شغّل SQL خطوة 1.'); } catch (x) { }
    const m = document.getElementById('cl_msg'); if (m) { m.textContent = w.length ? w.join(' · ') : 'كل حاجة تمام ✓ (التسجيل العام مقفول والجداول موجودة)'; m.style.color = w.length ? '#d92d3a' : '#0a8f4e'; m.style.fontWeight = 700; }
  };

  // ---------------- login & boot ----------------
  const LOCK = {
    has: () => !!localStorage.getItem('sg_pin'),
    hash: async (pin) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sigma:' + pin)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); },
    bio: () => localStorage.getItem('sg_cred')
  };
  const FP = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#ff5d6a" stroke-width="1.6" stroke-linecap="round"><path d="M12 11v3.5c0 2-.5 3.5-1.5 5"/><path d="M8.5 9.5A4 4 0 0 1 16 11v2.5c0 1.8-.3 3.3-.9 4.8"/><path d="M5.5 10a6.5 6.5 0 0 1 13 1v2c0 1.5-.2 2.8-.6 4"/><path d="M5 14c0 1.3-.1 2.4-.4 3.5"/><path d="M8.5 14.5c0 1.5-.2 2.7-.6 3.8"/></svg>';
  const RING = '';
  function loginScreen(msg) {
    document.body.classList.add('lg');
    app.innerHTML = `<div class=lgp>${RING}<div class="lglogo lga"><div class=msig>${LOGO_A}</div></div>
<div class=lgt><b>MAKHZAN ERP</b><span>MAKHZAN ERP · دخول مشفر</span></div>
<div class=lgf><input id=nm placeholder="الاسم" autocomplete="username" autocapitalize=off><input id=pw type=password placeholder="كلمة السر" autocomplete="current-password" onkeydown="if(event.key==='Enter')A.doLogin()"><div class=lgb onclick="A.doLogin()">دخول</div>
<div class=lgl><span onclick="A.forgot()">كلم مدير المخزن</span></div></div>
<div class=lgfp>${FP}</div><div class=lgn>${msg || 'بيانات المخزن مشفّرة · نسخ احتياطي تلقائي'}</div></div>`;
  }
  A.doLogin = () => guard(async () => {
    // lock after 5 wrong tries (30s, doubling, max 15 min). The server also rate-limits sign-ins.
    let lk = {}; try { lk = JSON.parse(localStorage.getItem('sg_lk') || '{}'); } catch (x) { }
    if (lk.until && Date.now() < lk.until) return toast('محاولات غلط كتير. استنى ' + Math.ceil((lk.until - Date.now()) / 1000) + ' ثانية');
    try { await DB.login($('#nm').value, $('#pw').value); } catch (x) { const n = (lk.n || 0) + 1, o = { n }; if (n >= 5) o.until = Date.now() + Math.min(900, 30 * Math.pow(2, n - 5)) * 1000; localStorage.setItem('sg_lk', JSON.stringify(o)); throw new Error('الاسم أو كلمة السر غلط'); }
    localStorage.removeItem('sg_lk'); localStorage.removeItem('sg_out'); sessionStorage.setItem('sg_ok', '1'); const u = new URL(location.href); u.search = ''; location.replace(u.toString()); });
  A.forgot = () => alert('مفيش استرجاع كلمة سر بنفسك. كلم مدير المخزن وهو يغيّرها لك.');
  function lockScreen(onOk, demo) {
    document.body.classList.add('lg'); let pin = '', tries = 0;
    const dots = () => '<i class=' + (pin.length > 0 ? 'on' : '') + '></i><i class=' + (pin.length > 1 ? 'on' : '') + '></i><i class=' + (pin.length > 2 ? 'on' : '') + '></i><i class=' + (pin.length > 3 ? 'on' : '') + '></i>';
    app.innerHTML = `<div class="lgp lk"><div class=lkh><div class=msig>${LOGO}</div><b>MAKHZAN ERP</b></div><div class=lkg>أهلاً محمد</div><div class=lks>ادخل الـ PIN أو استخدم البصمة</div><div class=dots id=dots>${dots()}</div>
<div class=pad>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button onclick="A.pk('${n}')">${n}</button>`).join('')}<button class=ghost onclick="A.pk('c')">مسح</button><button onclick="A.pk('0')">0</button><button class=fpb onclick="A.bio()">${FP}</button></div>
<div class=lkx onclick="A.logout()">دخول بالاسم وكلمة السر</div></div>`;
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
        const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'مخزني' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'admin', displayName: 'كني' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
        localStorage.setItem('sg_cred', btoa(String.fromCharCode(...new Uint8Array(cred.rawId)))); toast('اتفعّلت البصمة');
      } catch (x) { toast('البصمة مش متاحة على الجهاز ده. الـ PIN شغال'); }
    } else toast('اتحفظ الـ PIN');
    route();
  });
  A.clearPin = () => { localStorage.removeItem('sg_pin'); localStorage.removeItem('sg_cred'); toast('اتشال الـ PIN'); route(); };
  A.chgPw = () => guard(async () => { const p = prompt('كلمة السر الجديدة (8 حروف على الأقل)'); if (!p) return; if (p.length < 8) return alert('قصيرة'); await DB.changePassword(p); toast('اتغيرت كلمة السر'); });

  async function boot() {
    app.innerHTML = '<div class=card>بحمّل...</div>';
    const r = await DB.init().catch(x => { app.innerHTML = '<div class=card>مش قادر يتصل بالسيرفر: ' + e(x.message) + '<br>اتأكد من النت والإعدادات.</div>'; return null; });
    if (!r) return; if (r.noAccess) { document.body.classList.add('lg'); app.innerHTML = '<div class=lgp><div class=lgt><b>MAKHZAN ERP</b><span>الحساب ده مش مضاف للمخزن. كلم مدير المخزن.</span></div><div class=lgf><div class=lgb onclick="A.logout()">خروج</div></div></div>'; return; } if (r.needLogin || /login=1/.test(location.search) || localStorage.getItem('sg_out')) return loginScreen();
    const q = location.search;
    if (/lock=1/.test(q)) return lockScreen(() => { }, true);
    if (DB.mode === 'cloud' && LOCK.has() && !sessionStorage.getItem('sg_ok')) return lockScreen(start);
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
    window.addEventListener('hashchange', route);
    window.addEventListener('resize', () => hydrate());
    // automatic backup if the last one is older than a day (server cron does it too when enabled)
    try { const lb = await DB.lastBackupAt(); if (!lb || Date.now() - new Date(lb) > 864e5) await DB.makeBackup('auto'); } catch (x) { console.warn('auto backup', x); }
    route();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  boot();
  window.APP = { S, toast, guard, reload, setPage, top, route, go: A.go, blankLine };
})();
