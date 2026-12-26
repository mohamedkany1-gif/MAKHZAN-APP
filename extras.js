// Extras: QR labels + scan, item history, overdue custody, monthly chart, paper-permit scan (review only, never auto-saved)
(function () {
  const H = () => window.APP, e = s => U.e(s), A = (window.A = window.A || {});

  // أي عملية طويلة بتعدي من هنا. لو نسخة البرنامج اتلخبطت (ملف قديم مع ملف جديد) ومفيش guard،
  // بنعمل تحديث للصفحة مرة واحدة بدل ما نرمي خطأ للمستخدم.
  const G = fn => {
    const g = (window.APP || {}).guard;
    if (typeof g === 'function') return g(fn);
    try { if (!sessionStorage.getItem('sgReload1')) { sessionStorage.setItem('sgReload1', '1'); location.reload(); } } catch (x) { }
    return Promise.resolve().then(fn).catch(err => { try { console.error(err); } catch (y) { } });
  };
  const X = window.Extras = {};
  const OUT = ['delivery', 'custody', 'site', 'disassembly'], IN = ['entry', 'return'];
  const dirOf = t => OUT.includes(t) ? 'out' : IN.includes(t) ? 'in' : 'n';
  const DAY = 864e5, daysSince = d => Math.max(0, Math.floor((Date.now() - new Date(d + 'T00:00:00')) / DAY));
  const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const ICON = { qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h3v3M20 14v6h-3M14 20v-3"/>', warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', chart: '<path d="M4 20V8M10 20V4M16 20v-9M22 20H2"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', ok: '<path d="M5 12l5 5 9-10"/>' };
  const S = () => H().S, page = (t, p, body, on) => H().setPage(H().top(t, p) + body, on || 'home');
  const days = () => { const n = +((S().settings || {}).overdue_days); return n > 0 ? n : 30; };

  // ---------- رصيد واحد لكل الشاشات (v435) ----------
  // قبل كده كان فيه تلات حسابات مختلفة للرصيد: كارت المعدة، والجرد، وفحص الصرف.
  // فكان ممكن نفس المعدة تطلع برقمين مختلفين، والجرد يطلع بالسالب والكارت صفر.
  // دلوقتي الكل بيسأل الدالة دي: الربط بـ item_id الأول، وبعدين SN، وبعدين الاسم
  // (عربي / إنجليزي / الاسم القديم / الوصف الإنجليزي).
  const r3 = n => { const v = Math.round((+n || 0) * 1000) / 1000; return v === 0 ? 0 : v; };
  const addName = (set, v) => { const t = U.norm(v); if (t && t.length >= 3) set.add(t); return set; };
  // أصناف السجل اللي ليها نفس اسم المعدة (كانت بتتحسب في الكارت لوحده، دلوقتي في الكل)
  X.relatedItems = function (r) {
    const a = U.norm(r && r.name_ar);
    if (!a || a.length < 3) return [];
    const ss = /ستانلس|stainless/i.test([(r && r.name_ar) || '', (r && r.name_en) || ''].join(' '));
    return (S().items || []).filter(i => {
      const n = U.norm(i.name), t = U.norm(i.item_type);
      if (!ss && (/ستانلس|stainless/i.test(n) || /ستانلس|stainless/i.test(t))) return false;
      return n === a || n.includes(a) || t === a;
    });
  };
  // ---------- v631: فهرس أرصدة واحد لكل رسمة ----------
  // قبل كده كل كارت في قايمة المخزن كان بيلف على كل الأرقام (SN) وكل الأذون وكل البنود عشان يحسب رصيده،
  // فالقايمة كانت O(أصناف × بنود). دلوقتي الفهرس بيتبني مرة واحدة (O(بنود + أرقام)) وكل كارت بياخد رصيده منه.
  let BX = null;
  X.begin = function () {
    const s = S() || {}, docs = s.docs || [], lines = s.lines || [], ids = s.ids || [];
    const dm = new Map(docs.map(d => [d.id, d]));
    const byId = new Map(), bySn = new Map(), byName = new Map(), snById = new Map();
    const push = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l || l.struck) continue;
      const d = dm.get(l.document_id); if (!d) continue;
      const k = dirOf(d.doc_type); if (k === 'n') continue;
      const row = { k: k, qty: U.num(l.qty) || 0, sn: l.sn || '', d: d, l: l, ix: i };
      if (l.item_id) push(byId, l.item_id, row);
      if (l.sn) push(bySn, U.norm(l.sn), row);
      const nm = U.norm(l.description);
      if (nm && nm.length >= 3) push(byName, nm, row);
    }
    for (let i = 0; i < ids.length; i++) {
      const z = ids[i];
      if (!z || !z.item_id || !z.value) continue;
      if (z.kind === 'SECTION' || z.kind === 'SHELF') continue;
      push(snById, z.item_id, { sn: U.norm(z.value), val: String(z.value) });
    }
    BX = { byId: byId, bySn: bySn, byName: byName, snById: snById };
    return BX;
  };
  X.end = function () { BX = null; };
  X.keyOf = function (item, extra) {
    const k = { ids: new Set(), names: new Set(), sns: new Set(), vals: [] };
    const add = i => {
      if (!i) return;
      if (i.id) k.ids.add(i.id);
      addName(k.names, i.name_ar); addName(k.names, i.name_en); addName(k.names, i.name); addName(k.names, i.descr);
      if (BX) { const a = BX.snById.get(i.id); if (a) for (let j = 0; j < a.length; j++) { k.sns.add(a[j].sn); k.vals.push(a[j].val); } }
      else (S().ids || []).forEach(z => { if (z.item_id === i.id && z.value && z.kind !== 'SECTION' && z.kind !== 'SHELF') { k.sns.add(U.norm(z.value)); k.vals.push(String(z.value)); } });
    };
    add(item); (extra || []).forEach(add);
    return k;
  };
  X.keyOfLine = function (l) {
    const k = { ids: new Set(), names: new Set(), sns: new Set(), vals: [] };
    if (!l) return k;
    if (l.item_id) k.ids.add(l.item_id);
    addName(k.names, l.description);
    if (l.sn) { k.sns.add(U.norm(l.sn)); k.vals.push(String(l.sn)); }
    return k;
  };
  X.hits = function (l, k) {
    if (!l || !k) return false;
    return !!((l.item_id && k.ids.has(l.item_id)) || (l.sn && k.sns.has(U.norm(l.sn))) || (l.description && k.names.has(U.norm(l.description))));
  };
  // opt.skipDoc: استثني إذن (معاينة قبل الحفظ أو قبل الحذف)
  // opt.pending: بنود لسه ما اتحفظتش [{doc_type, description, qty, sn, item_id, struck}]
  X.balance = function (key, opt) {
    const s = S(), o = opt || {};
    // v631: لو الفهرس شغال (وقت رسم القايمة) بنحسب من غير أي لف على كل البنود
    if (BX && !o.skipDoc && !o.pending) {
      const set = new Set();
      if (key) {
        key.ids.forEach(id => { const a = BX.byId.get(id); if (a) for (let i = 0; i < a.length; i++) set.add(a[i]); });
        key.sns.forEach(v => { const a = BX.bySn.get(v); if (a) for (let i = 0; i < a.length; i++) set.add(a[i]); });
        key.names.forEach(v => { const a = BX.byName.get(v); if (a) for (let i = 0; i < a.length; i++) set.add(a[i]); });
      }
      const rows = Array.from(set).sort((a, b) => a.ix - b.ix);
      let inn = 0, out = 0;
      for (let i = 0; i < rows.length; i++) { if (rows[i].k === 'in') inn += rows[i].qty; else if (rows[i].k === 'out') out += rows[i].qty; }
      inn = r3(inn); out = r3(out);
      return { moved: rows.length, rows: rows, inn: inn, out: out, net: r3(inn - out), sns: [...new Set(rows.map(r => r.sn).filter(Boolean).concat((key && key.vals) || []))] };
    }
    const dm = new Map((s.docs || []).map(d => [d.id, d]));
    const rows = [];
    for (const l of (s.lines || [])) {
      if (l.struck) continue;
      if (o.skipDoc && l.document_id === o.skipDoc) continue;
      const d = dm.get(l.document_id); if (!d) continue;
      const k = dirOf(d.doc_type); if (k === 'n') continue;
      if (!X.hits(l, key)) continue;
      rows.push({ k: k, qty: U.num(l.qty) || 0, sn: l.sn || '', d: d, l: l });
    }
    (o.pending || []).forEach(p => {
      if (!p || p.struck) return;
      const k = dirOf(p.doc_type); if (k === 'n') return;
      if (!X.hits(p, key)) return;
      rows.push({ k: k, qty: U.num(p.qty) || 0, sn: p.sn || '', pending: true });
    });
    const q = k => r3(rows.filter(r => r.k === k).reduce((a, r) => a + r.qty, 0));
    const inn = q('in'), out = q('out');
    return { moved: rows.length, rows: rows, inn: inn, out: out, net: r3(inn - out), sns: [...new Set(rows.map(r => r.sn).filter(Boolean).concat((key && key.vals) || []))] };
  };
  // ---------- item matching / history ----------
  function matchLines(i) { const k = X.keyOf(i); return (S().lines || []).filter(l => X.hits(l, k)); }
  X.timeline = function (i) {
    const s = S(), ev = [];
    matchLines(i).forEach(l => { const d = (s.docs || []).find(x => x.id === l.document_id); if (d) ev.push({ d, q: +l.qty || 1, k: dirOf(d.doc_type) }); });
    if (!ev.length) return '';
    ev.sort((a, b) => String(b.d.doc_date).localeCompare(String(a.d.doc_date)) || (parseInt(b.d.doc_no) || 0) - (parseInt(a.d.doc_no) || 0));
    const dm = ev.find(x => x.k !== 'n'), who = x => x.d.receiver || x.d.customer || '';
    const st = !dm ? '' : dm.k === 'out' ? `<div class="tlst out"><b>آخر حركة: خرج</b><span>${e(who(dm))} · من ${e(U.fmtDate(dm.d.doc_date))} (${daysSince(dm.d.doc_date)} يوم)</span></div>` : `<div class="tlst in"><b>آخر حركة: دخل المخزن</b><span>${e(who(dm))} · ${e(U.fmtDate(dm.d.doc_date))}</span></div>`;
    const lab = { out: 'صرف', in: 'استلام', n: 'حركة' };
    return `<div class=card><div class=hd><b>سجل الحركة</b><span class=sm>${ev.length} حركة</span></div>${st}<div class=tl>${ev.map(x => `<div class="tli ${x.k}" onclick="A.go('#/doc/${x.d.id}')"><i></i><div><b>${lab[x.k]} · ${e((U.DOC_TYPES[x.d.doc_type] || {}).ar || '')} ${e(x.d.doc_no || '')}</b><span>${e(U.fmtDate(x.d.doc_date))}${who(x) ? ' · ' + e(who(x)) : ''} · ${x.q} قطعة</span></div></div>`).join('')}</div></div>`;
  };

  // ---------- overdue custody ----------
  X.overdue = function () {
    const s = S(), N = days(), out = [];
    const rets = s.docs.filter(d => d.doc_type === 'return' || d.doc_type === 'entry');
    const retKeys = rets.map(d => ({ date: d.doc_date || '', keys: s.lines.filter(l => l.document_id === d.id && !l.struck).map(l => X.keyOfLine(l)) }));
    s.docs.filter(d => d.doc_type === 'custody').forEach(d => {
      s.lines.filter(l => l.document_id === d.id && !l.struck).forEach(l => {
        const key = X.keyOfLine(l); if (!key.ids.size && !key.names.size && !key.sns.size) return;
        if (retKeys.some(r => r.date >= (d.doc_date || '') && r.keys.some(k => X.hits(l, k)))) return;
        out.push({ d, l, days: daysSince(d.doc_date), late: daysSince(d.doc_date) > N });
      });
    });
    return out.sort((a, b) => b.days - a.days);
  };
  X.homeCards = function (part) {
    const od = X.overdue(), late = od.filter(x => x.late), N = days(), s = S();
    const alert = late.length ? `<div class="insa bad" onclick="A.go('#/overdue')"><i>${ic(ICON.warn)}</i><div><b>عهدة متأخرة: ${late.length} بند</b><span>أقدمها ${late[0].days} يوم · الحد ${N} يوم</span></div></div>`
      : `<div class="insa good" onclick="A.go('#/overdue')"><i>${ic(ICON.ok)}</i><div><b>مفيش عهدة متأخرة</b><span>عهدة مفتوحة: ${od.length} · الحد ${N} يوم</span></div></div>`;
    const m = months(6), mx = Math.max(1, ...m.map(x => Math.max(x.out, x.in)));
    const bars = m.map((x, k) => { const w = 36, g = 11, xx = k * (w + g) + 4, ho = Math.round(x.out / mx * 40), hi = Math.round(x.in / mx * 40); return `<rect x="${xx}" y="${46 - ho}" width="15" height="${Math.max(ho, 2)}" rx="4" fill="#ff5d6a"/><rect x="${xx + 18}" y="${46 - hi}" width="15" height="${Math.max(hi, 2)}" rx="4" fill="#6ee7a8"/>`; }).join('');
    if (part === 'alert') return `<div class=ins>${alert}</div>`;
    return `<div class=ins>${part === 'rest' ? '' : alert}<div class=insc onclick="A.go('#/report')"><div class=hd><b>سجل الحركات</b><span class=sm>صرف / استلام</span></div><svg viewBox="0 0 270 50" class=mini>${bars}</svg></div></div>`;
  };

  // ---------- monthly chart ----------
  function months(n) {
    const s = S(), now = new Date(), r = [];
    for (let i = n - 1; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); r.push({ k: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), m: d.getMonth() + 1, y: d.getFullYear(), out: 0, in: 0, od: 0, id: 0 }); }
    s.docs.forEach(d => { const m = r.find(x => x.k === (d.doc_date || '').slice(0, 7)); if (!m) return; const k = dirOf(d.doc_type); if (k === 'n') return; const q = s.lines.filter(l => l.document_id === d.id && !l.struck).reduce((a, l) => a + (+l.qty || 0), 0); m[k] += q; m[k === 'out' ? 'od' : 'id']++; });
    return r;
  }
  const MN = ['', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  // ---------- movement rows, filters, export ----------
  const FT = { all: ['الكل', null], in: ['دخول', ['entry']], out: ['صرف', ['delivery', 'site', 'disassembly']], cust: ['عهدة', ['custody']], ret: ['مرتجع', ['return']] };
  let R = { f: 'all', m: 'all' };
  function rowsAll() {
    const s = S(), out = [];
    s.docs.forEach(d => s.lines.filter(l => l.document_id === d.id && !l.struck).forEach(l => out.push({ d, t: d.doc_type, date: d.doc_date || '', no: d.doc_no || '', type: (U.DOC_TYPES[d.doc_type] || {}).ar || d.doc_type, desc: l.description || '', sn: l.sn || '', qty: +l.qty || 0, who: d.receiver || d.customer || '', k: dirOf(d.doc_type) })));
    return out.sort((a, b) => String(b.date).localeCompare(String(a.date)) || (parseInt(b.no) || 0) - (parseInt(a.no) || 0));
  }
  const inMonth = (r, m) => m === 'all' || (r.date || '').slice(0, 7) === m;
  const inFilt = (r, f) => !FT[f][1] || FT[f][1].includes(r.t);
  X.tblXlsx = async (headers, rows, name, file) => { await window.Lib.load('exceljs'); const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet(name); ws.views = [{ rightToLeft: true }]; ws.addRow(headers).font = { bold: true }; rows.forEach(r => ws.addRow(r)); ws.columns.forEach(c => c.width = 22); U.download(new Blob([await wb.xlsx.writeBuffer()]), file); };
  X.tblPrint = (title, sub, headers, rows) => { const html = `<div class=rptp><h2>${e(title)}</h2><div class=rs>${e(sub)}</div><table><thead><tr><th>#</th>${headers.map(h => `<th>${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, k) => `<tr><td>${k + 1}</td>${r.map(c => `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; return X.showPdf((title || 'report').replace(/[\\\/:*?"<>|]/g, ' ').trim().slice(0, 40) + '.pdf', html); };
  X.showPdf = (name, html) => G(async () => { try { await U.pdfPreview(name, html); } catch (z) { U.pdfFail(z); } });
  const HDR = ['التاريخ', 'النوع', 'رقم الإذن', 'الصنف', 'SN', 'الكمية', 'الطرف'];
  const rowVals = r => [U.fmtDate(r.date), r.type, r.no, r.desc, r.sn, r.qty, r.who];
  function repSel() { const all = rowsAll(), rows = all.filter(r => inMonth(r, R.m) && inFilt(r, R.f)); return rows; }
  function reportTable() {
    const all = rowsAll(), mset = Array.from(new Set(all.map(r => (r.date || '').slice(0, 7)).filter(Boolean))).sort().reverse();
    const inM = all.filter(r => inMonth(r, R.m)), rows = inM.filter(r => inFilt(r, R.f));
    const cin = inM.filter(r => r.k === 'in').reduce((a, r) => a + r.qty, 0), cout = inM.filter(r => r.k === 'out').reduce((a, r) => a + r.qty, 0);
    const mo = k => k === 'all' ? 'كل الفترة' : MN[+k.slice(5)] + ' ' + k.slice(0, 4);
    return `<div class=card><label>الشهر</label><select onchange="A.rpM(this.value)"><option value="all"${R.m === 'all' ? ' selected' : ''}>كل الفترة</option>${mset.map(k => `<option value="${k}"${R.m === k ? ' selected' : ''}>${mo(k)}</option>`).join('')}</select>
<div class=fscroll style="padding:10px 0 0">${Object.entries(FT).map(([k, v]) => `<span class="fc ${R.f === k ? 'on' : ''}" onclick="A.rpF('${k}')">${v[0]}<em>${inM.filter(r => inFilt(r, k)).length}</em></span>`).join('')}</div>
<div class=rcnt><div class=in><b>${cin}</b><span>دخول (قطعة)</span></div><div class=out><b>${cout}</b><span>صرف (قطعة)</span></div></div></div>
<div class=card><div class=hd><b>الحركات</b><span class=sm>${rows.length} حركة · ${mo(R.m)}</span></div>${rows.length ? `<div class=tblw><table class=rt><thead><tr><th>التاريخ</th><th>النوع</th><th>الصنف</th><th>SN</th><th>عدد</th></tr></thead><tbody>${rows.slice(0, 300).map(r => `<tr class="${r.k}" onclick="A.go('#/doc/${r.d.id}')"><td>${e(U.fmtDate(r.date))}</td><td>${e(r.type)} ${e(r.no)}</td><td>${e(r.desc)}${r.who ? `<small>${e(r.who)}</small>` : ''}</td><td dir=ltr>${e(r.sn)}</td><td>${r.qty}</td></tr>`).join('')}</tbody></table></div>${rows.length > 300 ? '<div class=sm>أول 300 حركة بس ظاهرة. الـExcel فيه الكل.</div>' : ''}` : '<div class=sm style="margin-top:8px">مفيش حركات بالاختيار ده.</div>'}</div>
<div class=row style="margin:0 14px 14px"><button class="btn red" style="margin:0" onclick="A.rpX()">Excel</button><button class="btn red" style="margin:0" onclick="A.rpP()">طباعة</button></div>`;
  }
  A.rpM = v => { R.m = v; report(); }; A.rpF = v => { R.f = v; report(); };
  const rpName = () => 'سجل الحركات - ' + FT[R.f][0] + ' - ' + (R.m === 'all' ? 'كل الفترة' : R.m);
  A.rpX = () => G(async () => X.tblXlsx(HDR, repSel().map(rowVals), 'سجل الحركات', 'movements_' + R.f + '_' + R.m + '.xlsx'));
  A.rpP = () => {
    const rows = repSel(), mo = R.m === 'all' ? 'كل الفترة' : R.m, fl = FT[R.f][0];
    const cin = rows.filter(r => r.k === 'in').reduce((a, r) => a + r.qty, 0), cout = rows.filter(r => r.k === 'out').reduce((a, r) => a + r.qty, 0);
    const today = U.fmtDate(new Date().toISOString().slice(0, 10));
    const body = rows.map((r, k) => `<tr class="mv-${r.k}"><td class=n>${k + 1}</td><td>${e(U.fmtDate(r.date))}</td><td><b>${e(r.type)}</b><span>${e(r.no)}</span></td><td>${e(r.desc)}</td><td dir=ltr class=sn>${e(r.sn)}</td><td class=q>${r.qty}</td><td>${e(r.who)}</td></tr>`).join('');
    const html = `<div class=mvp><div class=mvh><div><h1>سجل الحركات</h1><div class=mvs>المخزن · ${e(fl)} · ${e(mo)}</div></div><div class=mvd>تاريخ الطباعة<br><b>${e(today)}</b></div></div>
<div class=mvk><div class=k><b>${rows.length}</b><span>حركة</span></div><div class="k in"><b>${cin}</b><span>دخول (قطعة)</span></div><div class="k out"><b>${cout}</b><span>صرف (قطعة)</span></div></div>
<table class=mvt><thead><tr><th>#</th><th>التاريخ</th><th>النوع / الإذن</th><th>الصنف</th><th>SN</th><th>الكمية</th><th>الطرف</th></tr></thead><tbody>${body}</tbody></table>
<div class=mvf>MAKHZAN ERP · ${rows.length} حركة</div></div>`;
    return X.showPdf(rpName().replace(/[\\\/:*?"<>|]/g, ' ').slice(0, 40) + '.pdf', html);
  };

  // ---------- item card header + export ----------
  const itemRows = i => matchLines(i).map(l => { const d = (S().docs || []).find(x => x.id === l.document_id); return d ? { d, date: d.doc_date || '', no: d.doc_no || '', type: (U.DOC_TYPES[d.doc_type] || {}).ar || '', desc: l.description || '', sn: l.sn || '', qty: +l.qty || 0, who: d.receiver || d.customer || '', k: dirOf(d.doc_type) } : null; }).filter(Boolean).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  X.stock = i => {
    const b = X.balance(X.keyOf(i)), dm = b.rows.find(r => r.k !== 'n');
    const sh = (S().ids || []).find(x => x.item_id === i.id && x.kind === 'SHELF');
    const last = dm ? { k: dm.k, d: dm.d, date: (dm.d && dm.d.doc_date) || '', no: (dm.d && dm.d.doc_no) || '', type: (U.DOC_TYPES[(dm.d || {}).doc_type] || {}).ar || '', desc: dm.l.description || '', sn: dm.l.sn || '', qty: dm.qty, who: (dm.d && (dm.d.receiver || dm.d.customer)) || '' } : null;
    return { n: b.moved, inn: b.inn, out: b.out, net: b.net, last: last, shelf: sh ? sh.value : '' };
  };
  X.eqStock = (items, names) => {
    const k = X.keyOf(null, items || []);
    (names || []).forEach(n => addName(k.names, n));
    const b = X.balance(k), ids = [];
    (items || []).forEach(i => (S().ids || []).filter(z => z.item_id === i.id && z.kind !== 'SECTION' && z.kind !== 'SHELF').forEach(z => ids.push(z.value)));
    return { moved: b.moved, inn: b.inn, out: b.out, net: b.net, sns: [...new Set(b.sns.concat(ids))] };
  };
  // v445: كارت الصنف بيعرض العدد نفسه بدل شيب «خرج» — نفس رقم الجرد
  X.stat = i => { const b = X.balance(X.keyOf(i)); return b.moved ? `<div style="margin-top:6px"><span class="stb in">العدد</span> <b><bdi dir=ltr>${b.net}</bdi></b></div>` : ''; };
  X.itemHead = function (i) {
    const rows = itemRows(i), dm = rows.find(r => r.k !== 'n'), sh = (S().ids || []).find(x => x.item_id === i.id && x.kind === 'SHELF');
    // v445: العدد نفسه في الهيدر بدل شيب «خرج»/«في المخزن» — نفس رقم الجرد
    const bl = X.balance(X.keyOf(i));
    const chip = bl.moved ? `<span class="stb in">العدد <bdi dir=ltr>${bl.net}</bdi></span>` : '<span class="stb none">مفيش حركة</span>';
    return `<div class=card><div class=ihd><b>${e(i.name || '')}</b>${chip}</div><div class=sm style="margin-top:6px">${[i.model, i.size].filter(Boolean).map(e).join(' · ')}</div><div class=fgrid style="margin-top:10px"><div class=fb><small>الرف</small><b>${e(sh ? sh.value : '—')}</b></div><div class=fb><small>آخر حركة</small><b>${dm ? e(U.fmtDate(dm.date)) : '—'}</b></div></div>${rows.length ? `<div class=row style="margin-top:10px"><button class="btn sm sec" style="margin:0" onclick="A.itX('${i.id}')">Excel</button><button class="btn sm sec" style="margin:0" onclick="A.itP('${i.id}')">طباعة</button></div>` : ''}</div>`;
  };
  const HDR2 = ['التاريخ', 'النوع', 'رقم الإذن', 'SN', 'الكمية', 'الطرف'], iv = r => [U.fmtDate(r.date), r.type, r.no, r.sn, r.qty, r.who];
  const itOf = id => (S().items || []).find(x => x.id === id);
  A.itX = id => G(async () => { const i = itOf(id); X.tblXlsx(HDR2, itemRows(i).map(iv), 'سجل الصنف', 'item_history_' + (i.name || '').slice(0, 20) + '.xlsx'); });
  A.itP = id => { const i = itOf(id); X.tblPrint('سجل حركة الصنف', i.name || '', HDR2, itemRows(i).map(iv)); };

  // ---------- yellow flags for scanned permits ----------
  X.flags = null;
  X.fl = (k, i) => { const f = X.flags; if (!f) return ''; return (i == null ? f.doc[k] : (f.lines[i] || {})[k]) ? ' yl' : ''; };
  X.clr = (k, i) => { const f = X.flags; if (!f) return; if (i == null) delete f.doc[k]; else if (f.lines[i]) delete f.lines[i][k]; };
  X.banner = () => { const f = X.flags; if (!f) return ''; const n = Object.keys(f.doc).length + f.lines.reduce((a, l) => a + Object.keys(l).length, 0); return n ? `<div class=ybn><b>${n} حقل مش واضح في الورقة</b><span>الحقول الصفراء سيبناها فاضية أو محتاجة مراجعتك. بتفضل صفراء لحد ما تعدلها.</span></div>` : ''; };

  function report() {
    const m = months(6), mx = Math.max(1, ...m.map(x => Math.max(x.out, x.in))), W = 320, H2 = 190, bw = 18, step = W / 6;
    const bars = m.map((x, k) => { const cx = k * step + step / 2, ho = Math.round(x.out / mx * 130), hi = Math.round(x.in / mx * 130);
      return `<rect x="${cx - bw - 2}" y="${150 - ho}" width="${bw}" height="${Math.max(ho, 2)}" rx="6" fill="#ff5d6a"/><rect x="${cx + 2}" y="${150 - hi}" width="${bw}" height="${Math.max(hi, 2)}" rx="6" fill="#6ee7a8"/>${x.out ? `<text x="${cx - bw / 2 - 2}" y="${144 - ho}" class=v>${x.out}</text>` : ''}${x.in ? `<text x="${cx + bw / 2 + 2}" y="${144 - hi}" class=v>${x.in}</text>` : ''}<text x="${cx}" y="172" class=m>${x.m}</text>`; }).join('');
    const to = m.reduce((a, x) => a + x.out, 0), ti = m.reduce((a, x) => a + x.in, 0);
    page('سجل الحركات', 'صرف مقابل استلام، آخر 6 شهور', `<div class=card><div class=lgd><span><i style="background:#ff5d6a"></i>صرف ${to} قطعة</span><span><i style="background:#6ee7a8"></i>استلام ${ti} قطعة</span></div><svg viewBox="0 0 ${W} ${H2}" class=chart>${bars}</svg><div class=sm>الأعمدة بعدد القطع في الأذون. الصرف: طلب صرف، عهدة، تسليم موقع، طلب فك. الاستلام: إذن دخول ومرتجع. باقي الأنواع مش محسوبة.</div></div>
${reportTable()}`, 'home');
  }
  function overdue() {
    const od = X.overdue(), N = days();
    page('العهدة المفتوحة', `الحد ${N} يوم · بيتغير من الإعدادات`, od.length ? od.map(x => `<div class="pc" style="--c:${x.late ? '#ff5d6a' : '#6ee7a8'};--t:${x.late ? '#ff5d6a1f' : '#6ee7a81f'}" onclick="A.go('#/doc/${x.d.id}')"><div class=pi>${ic(x.late ? ICON.warn : ICON.ok)}</div><div class=pb><div class=pt><b class=pn style="font-size:20px">${x.days} يوم</b><span class=tg>${x.late ? 'متأخرة' : 'في الميعاد'}</span></div><div class=pcu>${e(x.l.description || '')}</div><div class=pe>${e(x.d.receiver || x.d.customer || '')}${x.l.sn ? ' · SN ' + e(x.l.sn) : ''}</div><div class=pm><span>عهدة ${e(x.d.doc_no || '')}</span><span>${e(U.fmtDate(x.d.doc_date))}</span></div></div></div>`).join('') + '<div class=card><div class=sm>البند بيعتبر راجع لما يتسجل في إذن مرتجع أو دخول بعد تاريخ العهدة بنفس SN (أو نفس الوصف لو مفيش SN). لو اتسجل بشكل تاني هيفضل ظاهر هنا.</div></div>' : '<div class=card><div class=sm>مفيش عهدة مفتوحة.</div></div>', 'home');
  }
  X.settingsCard = () => `<div class=card><b>تنبيه العهدة المتأخرة</b><div class=sm style="margin:4px 0 8px">لو عهدة عدّت المدة دي من غير مرتجع، بتظهر بعلامة حمرا في الرئيسية.</div><div class=row><div><label>عدد الأيام</label><input type=number inputmode=numeric min=1 value="${days()}" id=odd></div><div style="flex:0 0 110px;align-self:end"><button class="btn sm" style="margin:0;width:100%" onclick="A.saveOd()">حفظ</button></div></div></div>`;
  A.saveOd = () => G(async () => { const n = parseInt(document.getElementById('odd').value); if (!(n > 0)) return H().toast('اكتب رقم صحيح'); const s = S(); s.settings = Object.assign({}, s.settings, { overdue_days: n }); await DB.saveSettings(s.settings); H().toast('اتحفظ: ' + n + ' يوم'); });

  // ---------- QR labels ----------
  const qrSvg = (txt, size) => { const q = qrcode(0, 'M'); q.addData(txt); q.make(); return q.createImgTag(size || 4, 0); };
  X.qrBtn = () => `<div class=qrb onclick="try{Extras.qrWarm()}catch(e){};A.go('#/qr')"><i>${ic(ICON.qr)}</i><span>مسح كود بالكاميرا</span></div>`;
  X.labelBtn = id => `<button class="btn sec" onclick="A.go('#/label/${id}')">طباعة ملصق QR</button>`;
  function labelHTML(i) {
    const s = S(), ids = s.ids.filter(x => x.item_id === i.id && x.kind !== 'SHELF' && x.kind !== 'SECTION').slice(0, 2).map(x => x.kind + ' ' + x.value).join(' · ');
    const nm = i.name || i.name_ar || i.name_en || '', sub = i.name_en && i.name_ar ? i.name_en : ([i.model, i.size].filter(Boolean).join(' · '));
    return `<div class=lbl><div class=lq>${qrSvg('ERPITEM:' + i.id, 3)}</div><div class=lt><b>${e(nm)}</b><span dir=auto>${e(sub)}</span><span dir=ltr>${e(ids || i.part_no || '')}</span></div></div>`;
  }
  const anyItem = id => (S().items || []).find(x => x.id === id) || (S().equip || []).find(x => x.id === id);
  let LN = 6;
  async function label(id) {
    try { await window.Lib.load('qrcode'); } catch (x) { }
    const i = anyItem(id); if (!i) return A.go('#/items');
    page('ملصق QR', e(i.name), `<div class=card><div class=lbls1>${labelHTML(i)}</div><label>عدد الملصقات في الصفحة</label><select onchange="A.lnSet(this.value,'${id}')">${[1, 6, 12, 24].map(n => `<option${n === LN ? ' selected' : ''}>${n}</option>`).join('')}</select><div class=sm style="margin-top:8px">لما تمسح الـQR بالكاميرا من التطبيق بيفتح كارت الصنف وسجل حركته.</div></div><button class="btn red" onclick="A.lnPrint('${id}')">طباعة</button><button class="btn sec" onclick="history.back()">رجوع</button>`, 'items');
  }
  A.lnSet = (v, id) => { LN = +v; };
  A.lnPrint = id => { const i = anyItem(id); document.getElementById('printRoot').innerHTML = `<div class=lbls>${Array(LN).fill(labelHTML(i)).join('')}</div>`; G(async () => { try { await U.pdf('labels.pdf', document.getElementById('printRoot').innerHTML); } catch (z) { U.pdfFail(z); } }); };

  // ---------- scan: QR + barcode (camera + file) ----------
  let stream = null, raf = 0, pre = null, bcd, zxR = null, busy = false, fn = 0, lastTxt = '', lastAt = 0, pick = null;
  const stopCam = () => { cancelAnimationFrame(raf); if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if (pre) { pre.then(s => { try { s.getTracks().forEach(t => t.stop()); } catch (e) { } }).catch(() => { }); pre = null; } };
  X.qrWarm = function () { try { if (pre || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return; pre = navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); pre.catch(() => { pre = null; }); } catch (e) { } };
  window.addEventListener('hashchange', stopCam);

  // الماسح بيقرا QR والباركود الخطي من نفس الكاميرا.
  // بنسأل الجهاز عن BarcodeDetector وقت التشغيل (مش بنفترضه)، ولو مش موجود أو رفض الشغل بنروح على ZXing.
  const BD_WANT = ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'itf', 'codabar'];
  const bdGet = async () => {
    if (bcd !== undefined) return bcd;
    bcd = null;
    try {
      if (typeof window.BarcodeDetector !== 'function') return bcd;
      let sup = [];
      try { sup = await window.BarcodeDetector.getSupportedFormats(); } catch (e) { sup = []; }
      const use = sup && sup.length ? BD_WANT.filter(f => sup.indexOf(f) >= 0) : BD_WANT.slice();
      if (!use.length) return bcd;
      const t = new window.BarcodeDetector({ formats: use });
      if (t && typeof t.detect === 'function') bcd = t;
    } catch (e) { bcd = null; }
    return bcd;
  };
  const zxInit = () => {
    const Z = window.ZXing;
    if (zxR || !Z) return;
    try {
      const h = new Map();
      h.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.QR_CODE, Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.CODE_128, Z.BarcodeFormat.CODE_39, Z.BarcodeFormat.CODE_93, Z.BarcodeFormat.ITF, Z.BarcodeFormat.CODABAR]);
      h.set(Z.DecodeHintType.TRY_HARDER, true);
      zxR = new Z.MultiFormatReader(); zxR.setHints(h);
    } catch (e) { zxR = null; }
  };
  const zxRead = cv => {
    const Z = window.ZXing; if (!Z || !zxR) return null;
    try {
      const r = zxR.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv))));
      return r ? { text: r.getText(), format: String(r.getBarcodeFormat()) } : null;
    } catch (e) { return null; }
  };
// v431: بترجع كل الأكواد اللي في الفريم (QR + باركود خطي)، مش أول واحد بس
const readCv = async cv => {
  const bd = await bdGet(), out = [];
  if (bd) {
    try {
      const a = await bd.detect(cv);
      if (a && a.length) a.forEach(x => { const t = x && x.rawValue ? String(x.rawValue).trim() : ''; if (t) out.push({ text: t, format: String((x && x.format) || '') }); });
    } catch (e) { bcd = null; }
  }
  if (!out.length) { const z = zxRead(cv); if (z && z.text) out.push(z); }
  return out;
};
  const mkCv = () => { const c = document.createElement('canvas'); return { c: c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const CV1 = mkCv(), CV2 = mkCv();
  // بناخد شريط التوجيه بس من الفريم (مش الفريم كله) عشان القراءة تبقى سريعة والبكسل يبقى كفاية للباركود الصغير
  const grab = (o, v, x0, y0, w0, h0, maxW) => {
    const W = v.videoWidth, Hh = v.videoHeight; if (!W || !Hh) return null;
    const sx = Math.round(W * x0), sy = Math.round(Hh * y0), sw = Math.max(1, Math.round(W * w0)), sh = Math.max(1, Math.round(Hh * h0));
    const sc = Math.min(1, maxW / sw);
    o.c.width = Math.max(1, Math.round(sw * sc)); o.c.height = Math.max(1, Math.round(sh * sc));
    o.x.drawImage(v, sx, sy, sw, sh, 0, 0, o.c.width, o.c.height);
    return o.c;
  };
const scanOne = async (v, full) => {
  const strip = grab(CV1, v, 0.18, 0.28, 0.64, 0.44, 1280);
  let r = strip ? await readCv(strip) : [];
  if (!r.length && strip) { const rot = rotCv(CV1, CV2); if (rot) r = await readCv(rot); }
  if (!r.length && full) { const whole = grab(CV2, v, 0, 0, 1, 1, 900); if (whole) r = await readCv(whole); }
  return r;
};
  const rotCv = (from, to) => {
    if (!from.c.width) return null;
    to.c.width = from.c.height; to.c.height = from.c.width;
    to.x.save(); to.x.translate(to.c.width, 0); to.x.rotate(Math.PI / 2); to.x.drawImage(from.c, 0, 0); to.x.restore();
    return to.c;
  };
  // شاشة «إذن بالسريال» بتقرا الاسم والبارت من لقطة الفريم، فبنحتفظ بيها قبل ما نسلّم الكود
  // v561: قراءة الملصق محتاجة السطر الصغير (زي «Hydraulic») — الصورة بتتبعت بدقة أعلى (2000px / 0.92)
  // v576: فريم الكاميرا 1920px بس، والكلمة الصغيرة زي «Hydraulic» كانت بتضيع.
  // بناخد صورة كاملة من الحساس (ImageCapture) لو الجهاز بيدعمها، وإلا الفريم زي الأول.
  const toUrl = b => new Promise(res => { try { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '')); fr.onerror = () => res(''); fr.readAsDataURL(b); } catch (e) { res(''); } });
  const snap = async v => {
    try {
      const tr = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
      if (tr && window.ImageCapture) {
        const blob = await new ImageCapture(tr).takePhoto();
        if (blob) {
          let out = blob;
          try { if (window.U && U.resizeImage) out = await U.resizeImage(blob, 2400, 0.92); } catch (e) { }
          const u = await toUrl(out);
          if (u) { window.__snFrame = u; return; }
        }
      }
    } catch (e) { }
    try { const c = grab(CV2, v, 0, 0, 1, 1, 2000); if (c) window.__snFrame = c.toDataURL('image/jpeg', 0.92); } catch (e) { }
  };
  const got = txt => {
    const now = Date.now();
    if (txt === lastTxt && now - lastAt < 1600) return;
    lastTxt = txt; lastAt = now;
    handleCode(txt);
  };
  const tick = () => {
    if (!stream) return;
    const v = document.getElementById('qv');
    if (v && v.videoWidth && !busy) {
      fn++;
      if (fn % 3 === 0) {
        const full = fn % 12 === 0;
        busy = true;
        scanOne(v, full).then(async r => {
          const t = bestCode(r);
          if (t) {
            if (typeof window.__snBack === 'function') { try { await snap(v); } catch (e) { } }
            busy = false; got(t); return;
          }
          busy = false;
        }).catch(() => { busy = false; });
      }
    }
    raf = requestAnimationFrame(tick);
  };
  // ---------- ملصق المخزن: ZONE (2) S13-B2 CAT FUEL FILTER PN: 1R-0749 ----------
  // v434: الملصق بييجي سطر واحد أو كذا سطر. بنفكّه لمنطقة ورف واسم وبارت، وندوّر بالبارت
  // الأول وبعده بالاسم. لو مفيش صنف، بنعرض التفصيل ونفتح صنف جديد مليان منه.
  const QRn = v => String(v || '').toUpperCase().replace(/[^0-9A-Z\u0600-\u06FF]/g, '');
  // الموقع = المنطقة والرف مع بعض، باللاتيني زي الملصق: ZONE 2 · S13-B2
  const QRloc = q => { const a = []; if (q && q.zone) a.push('ZONE ' + String(q.zone).toUpperCase()); if (q && q.shelf) a.push(String(q.shelf).toUpperCase()); return a.join(' · '); };
  const QRclean = s => String(s || '').replace(/^[\s()\[\]{}<>«»"'،,;:.|\-–]+|[\s()\[\]{}<>«»"'،,;:.|\-–]+$/g, '');
  const QRPK = /^(?:P\/?N|PN|PART|PART#|PARTNO|بارت|رقمالقطعة)$/i;
  const QRSK = /^(?:S\/?N|SN|SERIAL|SERIALNO|SERIAL#|سيريال)$/i;
  const QRNOK = /^(?:NO|NUM|NUMBER|#|NO\.)$/i;
  const QRSHF = /^([A-Z]{1,3}-?\d{1,3}-?[A-Z]{1,2}-?\d{1,2})$/i;
  const QRUNIT = /^\d+(?:[.,\/]\d+)?(?:IN|INCH|MM|CM|M|KG|L|LT|LTR|PCS|PC|G|ML|SCH|#)?$/i;
  const QRkv = tk => { const m = /^([^:：]{1,14})[:：](.*)$/.exec(tk); return m ? { k: m[1], v: m[2] } : { k: tk, v: '' }; };
  const QRparse = raw => {
    const t = String(raw || '').replace(/\r/g, '').trim();
    const out = { raw: t, pn: '', sn: '', shelf: '', zone: '', name: '' };
    if (!t) return out;
    // المسافات والسطور كلها بتبقى مسافة واحدة: سطر واحد أو تلاتة، نفس الطريقة
    const toks = t.replace(/[ \t\u00a0\u200e\u200f]+/g, ' ').split('\n').join(' ').split(' ').filter(Boolean);
    const used = toks.map(() => false);
    for (let i = 0; i < toks.length; i++) {
      if (used[i]) continue;
      const kv = QRkv(toks[i]), K = kv.k.replace(/[\s.]/g, '').toUpperCase();
      // بارت / سيريال: القيمة بعد النقطتين، أو الكلمة اللي بعدها
      if (QRPK.test(K) || QRSK.test(K)) {
        const isPn = QRPK.test(K);
        used[i] = true;
        let v = QRclean(kv.v), j = i + 1;
        // PART NO: 1R-0749 — كلمة NO بين الكلمة والقيمة
        if (!v && j < toks.length) { const nk = QRkv(toks[j]); if (QRNOK.test(nk.k.replace(/[\s.]/g, '').toUpperCase())) { v = QRclean(nk.v); used[j] = true; j++; } }
        while (!v && j < toks.length) {
          const c = QRclean(toks[j]);
          if (!c) { j++; continue; }
          if (!/[0-9]/.test(c) || c.length < 2) break;
          v = c; used[j] = true; j++;
          // مسافة جوه رقم البارت: 1R 0749
          if (isPn && j < toks.length) { const d = QRclean(toks[j]); if (/^\d{2,6}$/.test(d) && /[A-Z]$/i.test(v) && v.length <= 6) { v = v + ' ' + d; used[j] = true; } }
        }
        if (v) { if (isPn) { if (!out.pn) out.pn = v; } else if (!out.sn) out.sn = v; }
        continue;
      }
      const c0 = QRclean(toks[i]);
      // ZONE (2) / ZONE 2 / ZONE-2 / ZONE(2)
      const zm = /^ZONE\s*[-–]?\s*[\(\[]?\s*([0-9]{1,3}[A-Z]?)\s*[\)\]]?$/i.exec(c0);
      if (zm) { if (!out.zone) out.zone = zm[1].toUpperCase(); used[i] = true; continue; }
      if (/^ZONE$/i.test(c0)) {
        used[i] = true;
        // v579: الملصق بيكتب «ZONE ( 2 )» — الاقواس كانت بتخلي الرقم يتوه ويدخل في الاسم
        let j = i + 1;
        while (j < toks.length && /^[\(\)\[\]{}]+$/.test(toks[j])) { used[j] = true; j++; }
        const nx = j < toks.length ? QRclean(toks[j]) : '';
        if (/^[0-9]{1,3}[A-Z]?$/i.test(nx)) { if (!out.zone) out.zone = nx.toUpperCase(); used[j] = true; }
        continue;
      }
      // الرف: S13-B2 / S13B2 / S13 B2
      const sm = QRSHF.exec(c0);
      if (sm) { if (!out.shelf) out.shelf = sm[1].toUpperCase(); used[i] = true; continue; }
      if (!out.shelf && /^[A-Z]{1,3}-?\d{1,3}$/i.test(c0) && i + 1 < toks.length && /^[A-Z]{1,2}-?\d{1,2}$/i.test(QRclean(toks[i + 1]))) {
        out.shelf = (c0 + QRclean(toks[i + 1])).toUpperCase(); used[i] = used[i + 1] = true; continue;
      }
    }
    // الباقي = الاسم
    const rest = [];
    for (let i = 0; i < toks.length; i++) if (!used[i]) { const c = QRclean(toks[i]); if (c) rest.push(c); }
    // مفيش بارت متعلّم عليه: ندوّر على توكن شكله رقم قطعة
    if (!out.pn && rest.length > 1) {
      let bi = -1, bl = 0;
      rest.forEach((x, i) => {
        const dg = (x.match(/\d/g) || []).length;
        if (dg < 2 || x.length < 4 || x.length > 24 || QRUNIT.test(x)) return;
        if (!/[A-Z]/i.test(x) && x.length < 6) return;
        if (x.length > bl) { bi = i; bl = x.length; }
      });
      if (bi >= 0) out.pn = rest.splice(bi, 1)[0];
    }
    // كود لوحده (باركود مصنّع): يتحط بارت، مش اسم
    if (!out.pn && rest.length === 1 && /\d/.test(rest[0]) && rest[0].length >= 4) { out.pn = rest[0]; rest.length = 0; }
    // v563: البارت اللي اتطلّع ما يتكررش جوه الاسم (كان «HYDRAULIC OIL FILTER CAT 1R-0773»)
    let keep = rest;
    if (out.pn) { const P = QRn(out.pn); const f = rest.filter(x => QRn(x) !== P); if (f.length) keep = f; }
    out.name = keep.join(' ').replace(/\s+/g, ' ').trim();
    return out;
  };
  const QRfind = q => {
    const s = S(), res = [];
    const add = (kind, r) => { if (r && !res.some(x => x.id === r.id)) res.push({ kind, id: r.id, r }); };
    const P = QRn(q && q.pn);
    // «اسم» فيه نقطتين أو سلاش أو طويل أوي مش اسم صنف (لينك أو إعدادات) — مش بندوّر بيه
    const rawN = String((q && q.name) || '');
    // v569: شيلنا حد الـ40 حرف — الاسم الانجليزي الكامل على الملصق كان بيتجاهله تماما.
    const N = (/[:;=]|\/\//.test(rawN) || /^https?:/i.test(rawN)) ? '' : QRn(rawN);
    // ١) رقم القطعة بالظبط — وكمان أي رقم مربوط بالصنف (باركود قديم أو رقم مصنّع)
    if (P) {
      (s.items || []).forEach(i => { if (QRn(i.part_no) === P) add('it', i); });
      (s.ids || []).forEach(x => { if (QRn(x.value) === P) add('it', (s.items || []).find(i => i.id === x.item_id)); });
      (s.equip || []).forEach(r => { if (QRn(r.part_no) === P) add('eq', r); });
    }
    // ٢) رقم القطعة جزء من رقم أو العكس (1R-0749 / 1R0749 / 1R 0749)
    if (!res.length && P && P.length >= 5) {
      (s.items || []).forEach(i => { const v = QRn(i.part_no); if (v && (v.indexOf(P) >= 0 || P.indexOf(v) >= 0)) add('it', i); });
      (s.equip || []).forEach(r => { const v = QRn(r.part_no); if (v && (v.indexOf(P) >= 0 || P.indexOf(v) >= 0)) add('eq', r); });
    }
    // ٣) الاسم بالظبط، وبعده الاسم جزء من اسم
    if (!res.length && N) {
      (s.items || []).forEach(i => { if (QRn(i.name) === N) add('it', i); });
      (s.equip || []).forEach(r => { if (QRn(r.name_ar) === N || QRn(r.name_en) === N) add('eq', r); });
    }
    if (!res.length && N && N.length >= 4) {
      (s.items || []).forEach(i => { const v = QRn(i.name); if (v.length >= 4 && (v.indexOf(N) >= 0 || N.indexOf(v) >= 0)) add('it', i); });
      (s.equip || []).forEach(r => { const a = QRn(r.name_ar), b = QRn(r.name_en); if ((a.length >= 4 && (a.indexOf(N) >= 0 || N.indexOf(a) >= 0)) || (b.length >= 4 && (b.indexOf(N) >= 0 || N.indexOf(b) >= 0))) add('eq', r); });
    }
    return res;
  };

  // ---------- قاموس مصطلحات المعدات (إنجليزي ← عربي) ----------
  // شغال أوفلاين ومن غير نت. الاسم اللي فيه كلمة مش في القاموس بيرجع فاضي،
  // وبعدها مفتاح القراءة لو مسجّل بيجرّب هو. الكود (ZONE / الرف / البارت) مش بيتعرّب.
  const ARP = {
    'FUEL FILTER': 'فلتر وقود', 'OIL FILTER': 'فلتر زيت', 'AIR FILTER': 'فلتر هواء', 'WATER FILTER': 'فلتر ماء',
    'HYDRAULIC FILTER': 'فلتر هيدروليك', 'FILTER ELEMENT': 'قلب فلتر', 'FILTER HOUSING': 'بيت فلتر',
    'OIL SEPARATOR': 'فاصل زيت', 'WATER SEPARATOR': 'فاصل ماء', 'AIR DRYER': 'مجفف هواء',
    'BALL VALVE': 'صمام كرة', 'GATE VALVE': 'صمام سكينة', 'GLOBE VALVE': 'صمام كروي', 'CHECK VALVE': 'صمام عدم رجوع',
    'NEEDLE VALVE': 'صمام إبرة', 'BUTTERFLY VALVE': 'صمام فراشة', 'SAFETY VALVE': 'صمام أمان', 'RELIEF VALVE': 'صمام تنفيس',
    'SOLENOID VALVE': 'صمام سولينويد', 'CONTROL VALVE': 'صمام تحكم', 'PLUG VALVE': 'صمام سدادة', 'GATE VALVE HANDLE': 'يد صمام سكينة',
    'PRESSURE GAUGE': 'عداد ضغط', 'TEMPERATURE GAUGE': 'عداد حرارة', 'LEVEL GAUGE': 'عداد مستوى', 'FLOW METER': 'عداد تدفق',
    'PRESSURE TRANSMITTER': 'مرسل ضغط', 'TEMPERATURE TRANSMITTER': 'مرسل حرارة', 'LEVEL SWITCH': 'مفتاح مستوى',
    'DRILL PIPE': 'ماسورة حفر', 'DRILL COLLAR': 'دريل كولار', 'DRILL BIT': 'لقمة حفر', 'CASING PIPE': 'ماسورة كسنج',
    'TUBING HANGER': 'معلق تيوبنج', 'MUD PUMP': 'طرمبة طين', 'MUD TANK': 'تانك طين', 'MUD MOTOR': 'موتور طين',
    'SHALE SHAKER': 'شيل شيكر', 'SHALE SHAKER SCREEN': 'شبكة شيل شيكر', 'WELL HEAD': 'راس بئر', 'CHRISTMAS TREE': 'شجرة كريسماس',
    'XMAS TREE': 'شجرة كريسماس', 'BLOWOUT PREVENTER': 'مانع انفجار', 'DRILLING RIG': 'حفار', 'WORK OVER RIG': 'حفار صيانة',
    'CENTRIFUGAL PUMP': 'طرمبة طاردة مركزية', 'GEAR PUMP': 'طرمبة ترس', 'HAND PUMP': 'طرمبة يد', 'AIR COMPRESSOR': 'كومبريسور هواء',
    'DIESEL ENGINE': 'محرك ديزل', 'GAS ENGINE': 'محرك غاز', 'ELECTRIC MOTOR': 'موتور كهرباء', 'GENERATOR SET': 'مولد كهرباء',
    'SEAL KIT': 'طقم سيل', 'O RING': 'أورينج', 'O-RING': 'أورينج', 'RUBBER HOSE': 'خرطوم كاوتش', 'AIR HOSE': 'خرطوم هواء',
    'STEEL PIPE': 'ماسورة صلب', 'GALVANIZED PIPE': 'ماسورة مجلفنة', 'STAINLESS STEEL': 'استانلس ستيل',
    'HEX NIPPLE': 'نبل سداسي', 'HEX BOLT': 'مسمار سداسي', 'LOCK NUT': 'صامولة قفل', 'FLAT WASHER': 'وردة عادية',
    'SPRING WASHER': 'وردة سبرنج', 'REDUCER BUSH': 'جلبة مخفضة', 'PIPE WRENCH': 'مفتاح مواسير', 'TORQUE WRENCH': 'مفتاح عزم',
    'ADJUSTABLE WRENCH': 'مفتاح إنجليزي', 'ALLEN KEY': 'مفتاح ألن', 'SOCKET SET': 'طقم بوكس', 'IMPACT WRENCH': 'مفتاح شاكوش',
    'SCREW DRIVER': 'مفك', 'GREASE GUN': 'مسدس شحم', 'MEASURING TAPE': 'شريط قياس', 'WELDING MACHINE': 'ماكينة لحام',
    'WELDING ROD': 'سلك لحام', 'WELDING ELECTRODE': 'الكترود لحام', 'GRINDING WHEEL': 'حجر تجليخ', 'CUTTING DISC': 'قرص قطع',
    'SAFETY GLOVE': 'جوانتي أمان', 'SAFETY SHOES': 'جزمة أمان', 'SAFETY HELMET': 'خوذة أمان', 'SAFETY GLASSES': 'نظارة أمان',
    'FACE MASK': 'كمامة', 'FIRE EXTINGUISHER': 'طفاية حريق', 'FIRE HOSE': 'خرطوم حريق', 'FIRST AID KIT': 'شنطة إسعافات أولية',
    'CIRCUIT BREAKER': 'قاطع كهرباء', 'LIMIT SWITCH': 'ليمت سويتش', 'PUSH BUTTON': 'زر', 'POWER SUPPLY': 'باور سبلاي',
    'CABLE TRAY': 'سلم كابلات', 'LIGHT TOWER': 'برج إضاءة', 'SOLAR PANEL': 'لوح شمسي', 'AIR FILTER ELEMENT': 'قلب فلتر هواء',
    'OIL FILTER ELEMENT': 'قلب فلتر زيت', 'FUEL FILTER ELEMENT': 'قلب فلتر وقود', 'HIGH PRESSURE HOSE': 'خرطوم ضغط عالي',
    'HYDRAULIC HOSE': 'خرطوم هيدروليك', 'HYDRAULIC PUMP': 'طرمبة هيدروليك', 'HYDRAULIC CYLINDER': 'اسطوانة هيدروليك',
    'HYDRAULIC VALVE': 'صمام هيدروليك', 'PRESSURE SWITCH': 'مفتاح ضغط', 'FLOW SWITCH': 'مفتاح تدفق',
    'BALL BEARING': 'رولمان بلي', 'ROLLER BEARING': 'رولمان بلي', 'TAPER BEARING': 'رولمان بلي مخروطي',
    'V BELT': 'سير', 'TIMING BELT': 'سير تقسيم', 'CHAIN SPROCKET': 'ترس سلسلة', 'GEAR BOX': 'فتيس', 'GEARBOX': 'فتيس',
    'AIR LINE': 'خط هواء', 'PIPE FITTING': 'وصلة مواسير', 'ELBOW 90': 'كوع 90', 'REDUCING TEE': 'تي مخفض',
    'UNION FITTING': 'وصلة', 'BLIND FLANGE': 'فلانشة بليند', 'WELD NECK FLANGE': 'فلانشة لحام', 'SLIP ON FLANGE': 'فلانشة عادية',
    'GATE VALVE WHEEL': 'عجلة صمام سكينة', 'THERMAL RELIEF VALVE': 'صمام تنفيس حراري'
  };
  const ARW = {
    FILTER: 'فلتر', FILTERS: 'فلتر', ELEMENT: 'قلب', CARTRIDGE: 'كارتريدج', STRAINER: 'مصفاة', SEPARATOR: 'فاصل',
    VALVE: 'صمام', VALVES: 'صمام', BALL: 'كرة', GATE: 'سكينة', GLOBE: 'كروي', CHECK: 'عدم رجوع', NEEDLE: 'إبرة',
    BUTTERFLY: 'فراشة', PLUG: 'سدادة', RELIEF: 'تنفيس', SAFETY: 'أمان', SOLENOID: 'سولينويد', REGULATOR: 'منظم',
    ACTUATOR: 'مشغل', PRESSURE: 'ضغط', TEMPERATURE: 'حرارة', FLOW: 'تدفق', LEVEL: 'مستوى', SPEED: 'سرعة',
    FLANGE: 'فلانشة', FLANGES: 'فلانشة', HOSE: 'خرطوم', HOSES: 'خرطوم', PIPE: 'ماسورة', PIPES: 'مواسير',
    TUBE: 'مواسير', TUBING: 'مواسير إنتاج', FITTING: 'وصلة', FITTINGS: 'وصلات', ELBOW: 'كوع', TEE: 'تي',
    CROSS: 'كروس', REDUCER: 'مخفض', UNION: 'وصلة', NIPPLE: 'نبل', COUPLING: 'كوبلنج', CLAMP: 'كلامب',
    GASKET: 'جوان', SEAL: 'سيل', SEALS: 'سيل', PACKING: 'حشو', ORING: 'أورينج', RING: 'حلقة',
    BEARING: 'رولمان بلي', BEARINGS: 'رولمان بلي', BUSHING: 'جلبة', BUSH: 'جلبة', SLEEVE: 'جلبة', COLLAR: 'حلقة',
    GEAR: 'ترس', GEARS: 'ترس', SPROCKET: 'ترس سلسلة', CHAIN: 'سلسلة', BELT: 'سير', BELTS: 'سير', PULLEY: 'بكرة',
    SHAFT: 'عمود', KEY: 'مفتاح', BOLT: 'مسمار', BOLTS: 'مسامير', NUT: 'صامولة', NUTS: 'صواميل', WASHER: 'وردة',
    SCREW: 'برغي', SCREWS: 'براغي', STUD: 'مسمار', ROD: 'قضيب', RODS: 'قضبان', PIN: 'بنز', SPRING: 'سبرنج',
    SPRINGS: 'سبرنج', CIRCLIP: 'حلقة', SHIM: 'شيم', SPACER: 'فاصل', ADAPTER: 'محول',
    PUMP: 'طرمبة', PUMPS: 'طرمبة', MOTOR: 'موتور', MOTORS: 'موتور', ENGINE: 'محرك', ENGINES: 'محرك',
    COMPRESSOR: 'كومبريسور', BLOWER: 'منفاخ', FAN: 'مروحة', TURBINE: 'توربين', GENERATOR: 'مولد',
    ALTERNATOR: 'دينامو', STARTER: 'مارش', BATTERY: 'بطارية', BATTERIES: 'بطاريات', CHARGER: 'شاحن',
    INVERTER: 'انفرتر', CABLE: 'كابل', CABLES: 'كابلات', WIRE: 'سلك', SWITCH: 'مفتاح', BREAKER: 'قاطع',
    FUSE: 'فيوز', RELAY: 'ريلاي', CONTACTOR: 'كونتاكتور', SENSOR: 'حساس', GAUGE: 'عداد', METER: 'عداد',
    THERMOMETER: 'ترمومتر', MANOMETER: 'مانومتر', INDICATOR: 'مؤشر', TRANSMITTER: 'مرسل', CONTROLLER: 'كنترولر',
    DISPLAY: 'شاشة', PANEL: 'لوحة', TERMINAL: 'طرف', SOCKET: 'بوكس', PLUGS: 'بوجيهات',
    DRILL: 'دريل', BIT: 'لقمة', RIG: 'حفار', DERRICK: 'برج حفر', MUD: 'طين', SHALE: 'شيل', SCREEN: 'شبكة',
    TANK: 'تانك', PIT: 'حفرة', CENTRIFUGE: 'سنتريفوج', AGITATOR: 'مقلب', HOPPER: 'قمع', MANIFOLD: 'مانيفولد',
    CHOKE: 'خنق', WELL: 'بئر', CASING: 'كسنج', CEMENT: 'سمنتة', PACKER: 'باكر', ANCHOR: 'مرساة', HANGER: 'معلق',
    TREE: 'شجرة', RAM: 'رام', ANNULAR: 'حلقي', ACCUMULATOR: 'مجمع', BLOWOUT: 'انفجار', PREVENTER: 'مانع',
    TESTING: 'اختبار', TEST: 'اختبار', TOOL: 'عده', TOOLS: 'عده', WRENCH: 'مفتاح', SPANNER: 'مفتاح',
    PLIER: 'زرادية', PLIERS: 'زرادية', HAMMER: 'شاكوش', GRINDER: 'صاروخ', WELDING: 'لحام', ELECTRODE: 'الكترود',
    TAPE: 'شريط', PAINT: 'دهان', BRUSH: 'فرشة', GLOVE: 'جوانتي', GLOVES: 'جوانتي', HELMET: 'خوذة',
    SHOES: 'جزمة', SUIT: 'بدلة', MASK: 'كمامة', GLASSES: 'نظارة', VEST: 'فيست', LIGHT: 'كشاف',
    LAMP: 'لمبة', TORCH: 'كشاف', FLASHLIGHT: 'كشاف', LUBRICANT: 'شحم', GREASE: 'شحم', OIL: 'زيت',
    COOLANT: 'تبريد', ANTIFREEZE: 'مانع تجمد', ADDITIVE: 'إضافات', SOLVENT: 'مذيب', THINNER: 'تنر',
    STEEL: 'صلب', STAINLESS: 'استانلس', CARBON: 'كربون', BRASS: 'نحاس', COPPER: 'نحاس', ALUMINUM: 'ألومنيوم',
    IRON: 'حديد', RUBBER: 'كاوتش', PLASTIC: 'بلاستيك', NYLON: 'نايلون', TEFLON: 'تفلون', CERAMIC: 'سيراميك',
    SIZE: 'مقاس', MODEL: 'موديل', TYPE: 'نوع', SET: 'طقم', KIT: 'طقم', SPARE: 'غيار', SPARES: 'غيار',
    PART: 'قطعة', NUMBER: 'رقم', QTY: 'كمية', UNIT: 'وحدة', ASSEMBLY: 'مجموعة', ASSY: 'مجموعة',
    HANDLE: 'يد', WHEEL: 'عجلة', GRIP: 'قبضة', BRAKE: 'فرامل', CLUTCH: 'دبرياج', TRANSMISSION: 'ناقل حركة',
    DIFFERENTIAL: 'ديفرنشال', AXLE: 'محور', HUB: 'صرة', TIRE: 'كاوتش', TYRE: 'كاوتش', RIM: 'جنط',
    DOOR: 'باب', WINDOW: 'شباك', CAB: 'كابينة', SEAT: 'كرسي', MIRROR: 'مراية', HORN: 'كلاكس',
    WIPER: 'مساحة', GLASS: 'زجاج', LOCK: 'قفل', HINGE: 'مفصلة', LADDER: 'سلم', CHAINHOIST: 'ونش سلسلة',
    HOIST: 'ونش', WINCH: 'ونش', SLING: 'حبال', SHACKLE: 'شاكوش رفع', HOOK: 'خطاف', SWIVEL: 'وصلة دوارة',
    ROTARY: 'دوار', JOINT: 'وصلة', THREAD: 'سن', BULB: 'لمبة', BULBS: 'لمبات', HEATER: 'سخان',
    COOLER: 'مبرد', RADIATOR: 'ردياتير', EXHAUST: 'شكمان', MUFFLER: 'شكمان', INTAKE: 'سحب', TURBO: 'توربو',
    INJECTOR: 'رشاش', INJECTORS: 'رشاشات', NOZZLE: 'رشاش', NOZZLES: 'رشاشات', CARBURETOR: 'كاربريتور',
    PISTON: 'بستم', PISTONS: 'بستم', LINER: 'قميص', CRANKSHAFT: 'كرنك', CAMSHAFT: 'كامة', FLYWHEEL: 'حدافة',
    VALVECOVER: 'غطا صمام', HEAD: 'راس', BLOCK: 'بلوك', SUMP: 'كرتير', PAN: 'كرتير', GRILLE: 'شبكة',
    BOARD: 'لوحة', SIGN: 'لافتة', LABEL: 'ملصق', TICKET: 'تذكرة', FORM: 'نموذج', BOOK: 'دفتر',
    PEN: 'قلم', BOX: 'علبة', BAG: 'شنطة', CASE: 'شنطة', CART: 'عربة', TROLLEY: 'عربة', RACK: 'رف'
  };
  const ARBRAND = {
    CAT: 1, CATERPILLAR: 1, CUMMINS: 1, PERKINS: 1, DETROIT: 1, DEUTZ: 1, VOLVO: 1, SCANIA: 1, MAN: 1,
    TOYOTA: 1, HINO: 1, ISUZU: 1, MITSUBISHI: 1, KOMATSU: 1, KOBELCO: 1, HITACHI: 1, DOOSAN: 1, SANY: 1,
    XCMG: 1, LIEBHERR: 1, JOHN: 1, DEERE: 1, JCB: 1, CASE: 1, NEWHOLLAND: 1, FORD: 1, GM: 1, BOSCH: 1,
    DENSO: 1, DELPHI: 1, MAHLE: 1, MANN: 1, FLEETGUARD: 1, DONALDSON: 1, BALDWIN: 1, GARRETT: 1, HOLSET: 1,
    SKF: 1, TIMKEN: 1, NSK: 1, NTN: 1, FAG: 1, INA: 1, GATES: 1, DAYCO: 1, PARKER: 1, EATON: 1,
    VICKERS: 1, REXROTH: 1, YUKEN: 1, FESTO: 1, SMC: 1, SWAGELOK: 1, CAMERON: 1, WEATHERFORD: 1,
    NOV: 1, FMC: 1, WILDEN: 1, SULLAIR: 1, ATLAS: 1, COPCO: 1, INGERSOLL: 1, RAND: 1, KAESER: 1,
    ABB: 1, SIEMENS: 1, SCHNEIDER: 1, OMRON: 1, ALLEN: 1, BRADLEY: 1, TELEMECANIQUE: 1, LEGRAND: 1,
    PHILIPS: 1, OSRAM: 1, WIKA: 1, ASHCROFT: 1, EMERSON: 1, ROSEMOUNT: 1, ENDRESS: 1, HAUSER: 1,
    YOKOGAWA: 1, HONEYWELL: 1, SHELL: 1, MOBIL: 1, TOTAL: 1, CASTROL: 1, VALVOLINE: 1, GULF: 1
  };
  const ARDROP = { AND: 1, WITH: 1, FOR: 1, THE: 1, OF: 1, IN: 1, INCH: 1, INCHES: 1, MM: 1, CM: 1, M: 1, KG: 1, L: 1, LTR: 1, LT: 1, PCS: 1, PC: 1, SCH: 1, NO: 1, NUM: 1, TYPE: 0 };
  const QRar = en => {
    const t = String(en || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    if (ARP[t]) return ARP[t];
    const w = t.split(' ').filter(Boolean), parts = [];
    for (let i = 0; i < w.length;) {
      let hit = '', used = 0;
      for (let n = Math.min(4, w.length - i); n >= 2; n--) { const ph = w.slice(i, i + n).join(' '); if (ARP[ph]) { hit = ARP[ph]; used = n; break; } }
      if (hit) { parts.push(hit); i += used; continue; }
      const one = w[i];
      if (/^\d+$/.test(one) || ARBRAND[one] || ARDROP[one]) { i++; continue; }
      if (!ARW[one]) return '';   // كلمة مش في القاموس: منخمّنش
      parts.push(ARW[one]); i++;
    }
    return parts.length ? parts.reverse().join(' ') : '';
  };
  try { window.QRar = { of: QRar }; } catch (e) { }
  try { window.QRtools = { parse: QRparse, find: QRfind, loc: QRloc, ar: QRar }; } catch (e) { }
  const nmOf = r => (r && (r.name_ar || r.name || r.name_en || '')) || '';
  // تطابق أكيد: رقم القطعة أو أي رقم مربوط بالصنف في item_ids
  const exactHits = (s, C) => {
    const out = [], add = (kind, r) => { if (r && !out.some(x => x.id === r.id)) out.push({ kind: kind, id: r.id, r: r }); };
    (s.items || []).forEach(i => { if (QRn(i.part_no) === C) add('it', i); });
    (s.ids || []).forEach(x => { if (QRn(x.value) === C) add('it', (s.items || []).find(i => i.id === x.item_id)); });
    (s.equip || []).forEach(r => { if (QRn(r.part_no) === C) add('eq', r); });
    return out;
  };
  // قرابة: الكود جزء من رقم القطعة أو العكس (باركود المصنّع غالبًا فيه جزء من رقم القطعة)
  const nearHits = (s, C) => {
    const out = [], add = (kind, r) => { if (r && !out.some(x => x.id === r.id)) out.push({ kind: kind, id: r.id, r: r }); };
    if (C && C.length >= 4) {
      (s.items || []).forEach(i => { const p = QRn(i.part_no); if (p && (p.indexOf(C) >= 0 || C.indexOf(p) >= 0)) add('it', i); });
      (s.equip || []).forEach(r => { const p = QRn(r.part_no); if (p && (p.indexOf(C) >= 0 || C.indexOf(p) >= 0)) add('eq', r); });
    }
    return out;
  };
  // فلترة الأصناف بالاسم أو رقم القطعة (للربط اليدوي من الكارت)
// v431: ترتيب المسحة: QR، وبعده الباركود الخطي، وأول كود بيلاقي صنف هو اللي يكسب.
// لو مفيش أي كود بيلاقي حاجة، بنرجع أول كود عشان الشاشة تقرا الملصق وتفتح صنف جديد.
const bestCode = list => {
  if (!list || !list.length) return '';
  const rank = f => /qr/i.test(String(f || '')) ? 0 : 1;
  const arr = list.slice().sort((a, b) => rank(a.format) - rank(b.format));
  const s = S();
  for (const c of arr) { const C = QRn(c.text); if (C && exactHits(s, C).length) return c.text; }
  for (const c of arr) {
    const C = QRn(c.text);
    if (C && nearHits(s, C).length) return c.text;
    const q = QRparse(c.text);
    if ((q.pn || q.name) && QRfind(q).length) return c.text;
  }
  return String(arr[0].text || '').trim();
};
  const bcFilter = (s, q) => {
    const Q = QRn(q), QN = U.norm(String(q || ''));
    const out = [];
    if (!Q && !QN) return out;
    (s.items || []).forEach(i => {
      if (out.length >= 5) return;
      const nm = U.norm(String(i.name || '')), pn = QRn(i.part_no);
      if ((nm && QN && nm.indexOf(QN) >= 0) || (pn && Q && pn.indexOf(Q) >= 0)) out.push(i);
    });
    return out;
  };
  // آخر ٥ أصناف اتحرّكت — نقطة بداية قبل ما يكتب
  const bcRecent = s => (s.items || []).slice(0).sort((a, b) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''))).slice(0, 5);
  const bcRow = it => `<div onclick="A.bcPick('${e(it.id)}')" style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:9px 0;border-bottom:1px solid var(--line);cursor:pointer"><b style="font-size:15px">${e(nmOf(it))}</b><span class=sm dir=ltr>${e(it.part_no || '')}</span></div>`;
  const bcList = list => list.length ? list.map(bcRow).join('') : `<div class=sm style="padding:6px 0">مفيش صنف بالاسم ده.</div>`;
  const drawPick = () => {
    const box = document.getElementById('qcard'); if (!box) return;
    if (!pick) { box.innerHTML = ''; return; }
    // v434: بدل النص الخام، بنعرض اللي اتقرا مفكوك: الموقع (ZONE والرف) والاسم والبارت
    const q = QRparse(pick.code), loc = QRloc(q);
    // بنعرض التفصيل بس لما يكون شكل ملصق. كود لوحده أو لينك: نعرضه زي ما هو
    const isLbl = !!loc || (!!q.name && !/[:;=]|\/\//.test(q.name));
    const head = isLbl
      ? `<div class=sm>اللي اتقرا من الملصق</div><div class=fgrid style="margin:8px 0 10px">`
        + (loc ? `<div class=fb style="grid-column:1/-1"><small>الموقع</small><b dir=ltr>${e(loc)}</b></div>` : '')
        + (q.name ? `<div class=fb style="grid-column:1/-1"><small>الاسم</small><b dir=ltr style="word-break:break-word">${e(q.name)}</b></div>` : '')
        + (q.pn ? `<div class=fb style="grid-column:1/-1"><small>البارت</small><b dir=ltr style="word-break:break-word">${e(q.pn)}</b></div>` : '')
        + `</div>`
      : `<div class=sm>الكود اللي اتقرا</div><div dir=ltr style="font-weight:800;font-size:16px;word-break:break-all;margin:2px 0 8px">${e(pick.code)}</div>`;
    if (!pick.hits.length) {
      // مفيش صنف قريب: يختار الصنف بنفسه والكود يتحفظ على طول
      box.innerHTML = `<div style="margin-top:12px;border-top:1px solid var(--line);padding-top:10px">${head}<button class=btn style="margin:0 0 10px" onclick="A.bcNew()">سجّله كصنف جديد</button><input id=bcq autocomplete=off placeholder="دوّر باسم الصنف أو رقم القطعة" oninput="A.bcFind(this.value)" style="width:100%;height:44px;border:1px solid var(--line);border-radius:12px;padding:0 12px;font:inherit;background:var(--card);color:var(--tx);margin:0 0 4px"><div id=bcres>${bcList(bcRecent(S()))}</div><div class=row style="margin-top:10px"><button class="btn sec" onclick="A.bcNo()">مش ده</button></div><div class=sm style="margin-top:10px;text-align:center;cursor:pointer" onclick="A.bcFull()">مفيش حاجة؟ دوّر في كل الأصناف</div></div>`;
      return;
    }
    const h = pick.hits[pick.i];
    const line = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line)"><b style="font-size:15px">${e(nmOf(h.r))}</b><span class=sm dir=ltr>${e(h.r.part_no || '')}</span></div>`;
    const more = pick.hits.length > 1 ? `<div class=sm style="margin-top:6px">${pick.i + 1} من ${pick.hits.length}</div>` : '';
    box.innerHTML = `<div style="margin-top:12px;border-top:1px solid var(--line);padding-top:10px">${head}${line}${more}<div class=row style="margin-top:10px"><button class=btn onclick="A.bcYes()">ده هو</button><button class="btn sec" onclick="A.bcNo()">مش ده</button></div><div class=sm style="margin-top:8px">«ده هو» بيربط الكود بالصنف — بعد كده أي مسح لنفس الكود يفتحه على طول.</div></div>`;
  };
  A.bcNew = () => {
    const p = pick; if (!p) return;
    pick = null;
    // v434: بيفتح «صنف جديد» على طول والخانات مليانة من تفصيل الملصق
    try { if (window.A && window.A.snFromCode) return window.A.snFromCode(p.code, true); } catch (x) { }
    H().toast('مش متاح دلوقتي — افتح «إذن بالسريال»');
  };
  A.bcFind = v => { if (!pick) return; const el = document.getElementById('bcres'); if (el) el.innerHTML = bcList(bcFilter(S(), v)); };
  A.bcFull = () => { const p = pick; if (!p) return; S().sq = p.code; pick = null; A.go('#/search'); };
  const bindBC = async (itemId, code) => {
    const row = { id: DB.uid(), item_id: itemId, kind: 'BC', value: code };
    await DB.saveMany('item_ids', [row]);
    try { const s = S(); s.ids = (s.ids || []).concat([row]); } catch (x) { }
    return row;
  };
  A.bcPick = id => G(async () => {
    const p = pick; if (!p) return;
    const it = (S().items || []).find(i => i.id === id);
    if (!it) return;
    await bindBC(id, p.code);
    pick = null;
    H().toast('الكود اتحفظ على: ' + nmOf(it), 3000);
    A.go('#/item/' + id);
  });
  A.bcYes = () => G(async () => {
    const p = pick; if (!p) return;
    const h = p.hits[p.i];
    if (!h) return A.bcFull();
    if (h.kind === 'it') await bindBC(h.id, p.code);
    pick = null;
    H().toast('الكود اتحفظ على: ' + nmOf(h.r), 3000);
    A.go(h.kind === 'eq' ? '#/equip/' + h.id : '#/item/' + h.id);
  });
  A.bcNo = () => { const p = pick; if (!p) return; if (p.i + 1 < p.hits.length) { p.i++; drawPick(); } else { pick = null; qr(); } };
  function handleCode(txt) {
    const s = S(); txt = String(txt || '').trim(); stopCam();
    // v501: QR الإذن MAKHZAN:PERMIT:<الرقم>:TYPE:<النوع> — بيفتح الإذن نفسه ببياناته كاملة.
    // من نسخة الموبايل الأول (شغال أوفلاين)، ولو مش موجود بيروح للسيرفر.
    if (/^MAKHZAN:PERMIT:/i.test(txt)) { return openPermitCode(txt); }
    const q = QRparse(txt);
    // جاي من شاشة «إذن بالسريال»؟ نرجّع له الأجزاء المفكوكة عشان يعبّي الخانات
    try { if (typeof window.__snBack === 'function') { const f = window.__snBack; window.__snBack = null; f(q); return; } } catch (x) { }
    if (txt.startsWith('ERPITEM:')) { const id = txt.slice(8); if ((s.items || []).find(x => x.id === id)) return A.go('#/item/' + id); if ((s.equip || []).find(x => x.id === id)) return A.go('#/equip/' + id); H().toast('الصنف ده مش موجود في المخزن'); return A.go('#/items'); }
    if (txt.startsWith('ERPSHELF:')) { const c = decodeURIComponent(txt.slice(9)); if ((S().settings.shelves || {})[c]) return A.go('#/shelf/' + encodeURIComponent(c)); H().toast('الرف ده مش موجود'); return A.go('#/shelves'); }
    const C = QRn(txt);
    const ex = C ? exactHits(s, C) : [];
    if (ex.length === 1) { H().toast('لقيت: ' + nmOf(ex[0].r), 3500); return A.go(ex[0].kind === 'eq' ? '#/equip/' + ex[0].id : '#/item/' + ex[0].id); }
    let cands = ex.slice(0);
    if (!cands.length) {
      const seen = {};
      const push = h => { if (h && h.id && !seen[h.id]) { seen[h.id] = 1; cands.push(h); } };
      // v434: نتيجة تفصيل الملصق (بالبارت الأول وبعده بالاسم) قبل مطابقة الكود كله
      QRfind(q).forEach(push);
      (C ? nearHits(s, C) : []).forEach(push);
      cands = cands.slice(0, 6);
    }
    pick = { code: txt, hits: cands, i: 0 };
    drawPick();
  }
  async function openPermitCode(txt) {
    try {
      const p = txt.split(':');
      const no = String(p[2] || '').trim(), ty = String(p[4] || '').trim();
      const hit = list => (list || []).find(d => String(d.doc_no || '').trim() === no && (!ty || d.doc_type === ty)) || (list || []).find(d => String(d.doc_no || '').trim() === no);
      let d = hit(S().docs);
      if (!d) { try { const rows = await DB.list('documents', true); d = hit(rows); } catch (e) { } }
      if (d) return A.go('#/doc/' + d.id);
      H().toast('الإذن رقم ' + (no || '—') + ' مش موجود على الجهاز' + (navigator.onLine === false ? '' : ' ولا على السيرفر'), 5000);
    } catch (e) { H().toast('الكود ده مش إذن مفهوم'); }
  }
  try { window.__openPermitCode = openPermitCode; } catch (e) { }
  async function qr() {
    let pending, perr;
    try { pending = pre || navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); pre = null; } catch (x) { perr = x; }
    const libP = Promise.resolve().then(() => window.Lib.load('zxing')).catch(() => { });
    page('مسح كود', 'وجّه الكاميرا على الملصق', `<div class=card><div class=qrv id=qvv><video id=qv playsinline muted autoplay disablepictureinpicture></video><div class=qrf></div></div><div class=sm id=qmsg style="margin-top:8px"></div><div id=qcard></div><label style="margin-top:10px">أو صورة فيها كود</label><label class="btn sec" style="margin:6px 0 0;width:100%;display:block;text-align:center;font-size:15px">اختيار صورة<input type=file accept="image/*" hidden onchange="A.qrFile(this)"></label></div><button class="btn sec" onclick="history.back()">رجوع</button>`, 'search');
    pick = null;
    try {
      if (perr) throw perr;
      await libP; zxInit();
      if (!zxR) { const bd0 = await bdGet(); if (!bd0) { const m0 = document.getElementById('qmsg'); if (m0) m0.textContent = 'ماسح الأكواد مش متاح على الجهاز ده.'; } }
      stream = await pending;
      const v = document.getElementById('qv'); if (!v) { stopCam(); return; }
      v.srcObject = stream; v.muted = true; v.playsInline = true;
      const box = document.getElementById('qvv'); if (box) box.classList.add('live');
      try { await v.play(); } catch (e) { }
      const msg = document.getElementById('qmsg'); if (msg) msg.textContent = 'بيقرا QR والباركود...';
      fn = 0; busy = false; lastTxt = ''; lastAt = 0;
      tick();
    } catch (x) { const m = document.getElementById('qmsg'); if (m) m.textContent = 'الكاميرا مش متاحة (' + (x.name || 'خطأ') + '). استخدم الصورة من تحت.'; }
  }
  A.qrFile = inp => G(async () => {
    const f = inp.files[0]; if (!f) return;
    await Promise.resolve().then(() => window.Lib.load('zxing')).catch(() => { }); zxInit();
    const bmp = await createImageBitmap(f);
    const sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc);
    const put = ang => { CV2.c.width = ang ? h : w; CV2.c.height = ang ? w : h; const cx = CV2.x; cx.save(); if (ang) { cx.translate(h, 0); cx.rotate(Math.PI / 2); } cx.drawImage(bmp, 0, 0, w, h); cx.restore(); return CV2.c; };
    let r = await readCv(put(0));
    if (!r.length) r = await readCv(put(1));
    const t = bestCode(r);
    if (t) handleCode(t); else H().toast('مقدرتش أقرا كود في الصورة');
  });

  // ---------- scan a paper permit (prefill only, never saved) ----------
  let PS = null;

  // ===== v456: ملف المصطلحات + التصحيح بعد القراءة + التعلم من تصحيح المستخدم =====
  // الملف الظاهر glossary.js فيه الخريطة (window.GLOSSARY). اللي بيتعلم من تعديلات المستخدم
  // بيتحفظ على التليفون (localStorage) وبيتبعت نسخة على app_kv الموجود، فمفيش جدول جديد.
  const G_LEARN_K = 'sg_gloss_learn';
  // ملف المصطلحات بيتحمّل أول مرة بس، وقت أول قراية إذن — مش وقت فتح التطبيق ولا شاشة المخزن.
  let G_READY = null;
  function gEnsure() {
    if (window.GLOSSARY) return Promise.resolve(true);
    if (G_READY) return G_READY;
    G_READY = new Promise(res => {
      try {
        const sc = document.createElement('script');
        sc.src = 'glossary.js'; sc.async = true;
        sc.onload = () => res(true);
        sc.onerror = () => res(false);
        document.head.appendChild(sc);
        setTimeout(() => res(!!window.GLOSSARY), 2500);
      } catch (x) { res(false); }
    });
    return G_READY;
  }
  const gNorm = v => String(v == null ? '' : v)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ').trim();
  // ال التعريف بتتشال من كل كلمة، عشان «الكابل المسلح» تطابق «كابل مسلح»
  const gKey = v => gNorm(v).split(' ').map(w => w.replace(/^ال/, '')).join(' ');
  function gLearned() { try { return JSON.parse(localStorage.getItem(G_LEARN_K) || '{}') || {}; } catch (x) { return {}; } }
  function gMap() {
    const m = {};
    const src = (window.GLOSSARY && window.GLOSSARY.map) || {};
    Object.keys(src).forEach(k => { const kk = gKey(k); if (kk && src[k]) m[kk] = String(src[k]).toUpperCase(); });
    const lr = gLearned(); Object.keys(lr).forEach(k => { if (k && lr[k]) m[k] = String(lr[k]); });
    return m;
  }
  function gKeep() {
    const a = (window.GLOSSARY && window.GLOSSARY.keep) || ['تالف'];
    const set = {}; a.forEach(w => { set[gKey(w)] = 1; }); set[gKey('تالف')] = 1; return set;
  }
  const gHasAr = v => /[\u0600-\u06FF]/.test(String(v || ''));
  // v466: لو الكلمة مش في القاموس، بنجيب أقرب وصف إنجليزي من كتالوج المخزن بدل ما نسيبها عربي
  let _catM = null, _catK = '';
  function gCat() {
    try {
      const it = (typeof S === 'function' ? (S().items || []) : []);
      const k = it.length + ':' + ((it[0] && it[0].id) || '');
      if (_catM && _catK === k) return _catM;
      const m = {};
      it.forEach(x => {
        const ar = gKey((x && (x.name_ar || x.name)) || ''), en = String((x && (x.name_en || x.descr)) || '').trim();
        if (ar && en && /[\u0600-\u06FF]/.test(ar)) { if (!m[ar]) m[ar] = en.toUpperCase(); }
      });
      _catM = m; _catK = k; return m;
    } catch (x) { return {}; }
  }
  function gCatFind(tok) {
    const M = gCat(), k = gKey(tok);
    if (!k || k.length < 3 || !M) return '';
    if (M[k]) return M[k];
    let best = '';
    Object.keys(M).forEach(kk => { if (!best && (' ' + kk + ' ').indexOf(' ' + k + ' ') >= 0) best = M[kk]; });
    return best;
  }
  // بترجم النص العربي كلمة كلمة (وبتجرب أطول عبارة الأول)، والأرقام واللاتيني بتفضل زي ما هي
  // v490: اختصارات بتتكتب على الورق ومش في القاموس — بتترجم هنا بدل ما تفضل عربي في الوصف
  const GX = { 'قلووظ': 'THREADED', 'قلوظ': 'THREADED', 'قلاووظ': 'THREADED', 'برقيه': 'BRASS', 'برنجي': 'BRASS', 'برونز': 'BRASS', 'ش ج': '', 'شج': '', 'ش.ج': '' };
  function gXlate(text) {
    const M = gMap(), K = gKeep();
    const toks = String(text || '').split(/\s+/).filter(Boolean);
    const out = [], unknown = [];
    let i = 0;
    while (i < toks.length) {
      const t = toks[i];
      if (!gHasAr(t)) { out.push(t); i++; continue; }
      let hit = '';
      for (let n = Math.min(4, toks.length - i); n >= 1; n--) {
        const k = gKey(toks.slice(i, i + n).join(' '));
        if (M[k]) { hit = M[k]; i += n; break; }
      }
      if (hit) { out.push(hit); continue; }
      if (K[gKey(t)]) { out.push(t); i++; continue; }
      const cf = gCatFind(t);
      if (cf) { out.push(cf); i++; continue; }
      // v490: كلمة عربي مش في القاموس مبتفضلش في الوصف الإنجليزي — بتترجم من خريطة الشغل أو بتتشال
      const gk2 = gKey(t), ex = GX[gk2] || GX[gk2.replace(/\./g, '')] || GX[gk2.replace(/\s+/g, '')];
      if (ex !== undefined) { if (ex) out.push(ex); i++; continue; }
      unknown.push(t); i++;
    }
    return { en: out.join(' ').replace(/\s+/g, ' ').trim(), unknown: unknown };
  }
  X.xlate = gXlate;
  // التعلم: المستخدم عدّل وصف بند في المراجعة → نحفظ الزوج (العربي اللي على الورقة ← اللي كتبه)
  // التعلم من تعديل الوصف في نموذج الإذن (شاشة المراجعة نص تاني، مش بتعدل)
  X.learnPair = function (ar, en) {
    const a0 = String(ar || '').trim(), e0 = String(en || '').trim();
    if (!a0 || !e0 || !gHasAr(a0)) return;
    if (gKey(a0) === gKey(e0)) return;
    const m = gLearned(); if (m[gKey(a0)] === e0) return;
    m[gKey(a0)] = e0;
    try { localStorage.setItem(G_LEARN_K, JSON.stringify(m)); } catch (x) { }
    try { DB.kvPut(G_LEARN_K, JSON.stringify(m)); } catch (x) { }
  };
  X.setQty = function (k, v) {
    const r = PS && PS.r; if (!r || !r.lines || !r.lines[k]) return;
    const l = r.lines[k], n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, ''));
    if (isFinite(n) && n > 0) { l.qty = Math.round(n); delete l.fl.qty; } else { l.qty = null; l.fl.qty = 1; }
    renderPS();
  };
  X.learnLine = function (k, v) {
    const r = PS && PS.r; if (!r || !r.lines || !r.lines[k]) return;
    const l = r.lines[k], val = String(v == null ? '' : v).trim();
    l.description = val; if (val) { delete l.fl.description; l.ok = 1; }
    const ar = String(l.ar || '').trim();
    if (ar && val && gHasAr(ar)) {
      const m = gLearned(); m[gKey(ar)] = val;
      try { localStorage.setItem(G_LEARN_K, JSON.stringify(m)); } catch (x) { }
      try { DB.kvPut(G_LEARN_K, JSON.stringify(m)); } catch (x) { }
    }
    renderPS();
  };
  const PPROMPT = 'You read a photo of a paper warehouse permit (delivery / receipt / custody) from an oilfield equipment store, in Arabic and English. Return ONLY JSON: {"doc_date_raw":"the date EXACTLY as written on the paper","customer":"","driver":"","vehicle_no":"","eq_description":"","unclear":["names of top-level fields among doc_date_raw, customer, driver, vehicle_no, eq_description that are blurry, cut off or doubtful"],"lines":[{"description":"","desc_ar":"","qty":number,"sn":"","pn":"","unclear":["names among description, qty, sn, pn that are blurry or doubtful"]}]}. The date is written by hand as day/month/year (for example 15-12-2026 or 15/12/2026 or 15.12.2026 or 25/9/17). Copy the date EXACTLY as written, character by character, only converting Arabic-Indic digits to normal digits (٢٥/٩/١٧ becomes 25/9/17). NEVER interpret it, NEVER reorder the day and the month, NEVER add or complete a year, and NEVER write it as YYYY-MM-DD. If you are not sure of any digit, leave it empty and add doc_date_raw to the unclear list. driver is the driver name written at the bottom of the paper (اسم السائق); vehicle_no is the vehicle number written beside it (رقم السيارة), copy it exactly as written including the slash (example: 6780/9912). Write every item description in ENGLISH. Translate the Arabic wording to the correct technical term used in an oilfield equipment store, not a word for word translation. Preferred terms (use these exact store wordings): بول فالف = BALL VALVE, حربة إيرث نحاسية = COPPER EARTH ROD, حرية إيرث نحاسية = COPPER EARTH ROD, إيرث = COPPER EARTH ROD, إيرث نحاس = COPPER EARTH ROD, فارغ = EMPTY, بلاستيك = PLASTIC, صندوق صاج فارغ = EMPTY SHEET-METAL BOX, ستاند جديد = NEW STAND, حديد = STEEL, عداد حرارة = TEMPERATURE GAUGE, كابل ترمو = THERMOCOUPLE CABLE, كابل ترمو كوبل = THERMOCOUPLE CABLE, كابل نحوم = STRANDED CABLE, كابل مسلح = ARMOURED CABLE, صمام بوابة = GATE VALVE, عدة حرارة = THERMOWELL, فلتر هواء = AIR FILTER, جاسكت = GASKET, بلف إبرة = NEEDLE VALVE, بلف ابرة = NEEDLE VALVE, بوش = BOUSH, طرمبة = PUMP, موتور = MOTOR, صمام = VALVE, فلانشة = FLANGE, ماسورة = PIPE, كوع = ELBOW, تي = TEE, جلبة = SLEEVE, مسمار = BOLT, صامولة = NUT, وردة = WASHER, سير = BELT, رولمان بلي = BEARING, سيل = SEAL, خرطوم = HOSE, سلك = WIRE, عدة = TOOL, طقم = SET. The Arabic word تالف is the ONLY word that stays in Arabic exactly as written: never translate it, never replace it with an English word, and keep it inside the English description at the same place it appears on the paper (example: GASKET 2 INCH #600 تالف). Every other word of a description is written in English. Keep every size, dimension, part number and Latin word exactly as written inside the English description (example: كابل نحوم 3X4 becomes STRANDED CABLE 3X4). If the description on the paper is already English, keep it exactly as written. desc_ar is the same description exactly as written on the paper in Arabic, in correct logical reading order (the order you would type it), never reversed letter by letter; leave it empty when the paper is English. customer, site and eq_description stay in Arabic as written, in correct logical reading order, never reversed. If you cannot translate a word with confidence, keep that Arabic word inside description and add description to the unclear list. Never invent a part number, a size or a name. If a term has a different wording in the store item list, prefer the wording used for store items. A repeat mark (~~ or ~ or two apostrophes or a ditto symbol like ✓ or the words ditto / same / «نفس اللي فوق» / «كما فوق» / «زي اللي فوق») means the SAME ITEM NAME as the line above, NOT the same whole line: take only the item name (the words before the first number) from the line above, and read the sizes, numbers and specs written on that marked line ITSELF and keep them exactly as written. Example: line above is "BOUSH 1/2 X 3/4 #3000 C.S NP" and the marked line reads "~ 3/4 X 1/4 #3000 C.S NP", so that line becomes "BOUSH 3/4 X 1/4 #3000 C.S NP". If the marked line shows only the mark with no numbers or specs of its own, then it is a full copy of the line above. Set "ditto":true for every such line. A line with an empty description but a quantity or serial also means the same as the line above when it sits directly under a readable line: set "ditto":true for it too. Never invent a description for such a line, and never leave it as the mark itself. Add "ditto" to the unclear list of that line when you are not sure it is a repeat mark. If a value is not clearly readable leave it empty. For qty: copy the number that is written; if the quantity is not readable or not written, leave qty empty and add qty to that line unclear list. Never assume or default a quantity to 1. If you cannot read the description of an item with confidence, leave description empty and add description to the unclear list of that line. NEVER choose a description from the preferred-terms list above unless those exact words are written on the paper: the list is only for translating words you actually read. Do not guess or invent anything. Do not include prices or costs.';
  X.pscanCard = () => `<div class=insa" style="display:none"></div><div class=qrb style="margin:12px 16px 0" onclick="A.go('#/pscan')"><i>${ic(ICON.cam)}</i><span>صوّر ورقة إذن وراجع بنودها</span></div>`.replace('<div class=insa" style="display:none"></div>', '');
  function pscan() {
    // v480: لو الضغطة جت قبل ما البرنامج يبقى جاهز، نوع الإذن بيتسجل في sessionStorage
    let pt = 'delivery'; try { pt = sessionStorage.getItem('sg_pstype') || 'delivery'; sessionStorage.removeItem('sg_pstype'); } catch (e) { }
    PS = PS || { img: '', busy: false, err: '', r: null, type: pt }; renderPS();
  }
  function renderPS() {
    const has = window.Vision && Vision.keyOk && Vision.keyOk(), r = PS.r;
    page('تصوير ورقة إذن', 'بيقرا الورقة وبيجهز البنود. أنت اللي بتراجع وتحفظ', `<div class=psw>${has ? '' : '<div class=sm style="color:#ffc857;margin-bottom:8px" onclick="A.go(\'#/settings\')">مفيش مفتاح قراءة. دوس هنا وسجّله من الإعدادات (تمييز الصور)، أو اكتب البنود بإيدك.</div>'}<div class=psc><div class=psc-i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg></div><b class=psc-t>صوّر ورقة الإذن</b><div class=psc-s>الكاميرا بتفتح على طول، والبنود بتتقرا وتظهرلك تراجعها قبل الحفظ</div><label class=psc-b>افتح الكاميرا<input type=file accept="image/*" capture=environment hidden onchange="A.psPick(this)"></label></div><div class=psc2><label class=psc2-b><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg></i><span>صورة من الجهاز</span><input type=file accept="image/*" hidden onchange="A.psPick(this)"></label><button class=psc2-b onclick="A.go('#/doc/new/${PS.type}')"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10-10-4-4L4 16z"/><path d="M14 6l4 4"/></svg></i><span>إذن بإيدي</span></button></div>${PS.img ? `<div class="card" style="padding:8px"><img class=ph src="${PS.img}" style="height:auto"></div>` : ''}${PS.busy ? '<div class=card><span class=sk style="width:38%;height:13px;border-radius:7px"></span><span class=sk style="width:86%;height:16px;border-radius:8px;margin-top:12px"></span><span class=sk style="width:64%;height:16px;border-radius:8px;margin-top:8px"></span><span class=sk style="width:74%;height:16px;border-radius:8px;margin-top:8px"></span></div>' : ''}${(!PS.busy && PS.pending && r) ? '<div class=card><div class=sm>الورقة ظهرت — بيكمّل الحقول الناقصة في الخلفية <span id=pssec2 dir=ltr></span></div></div>' : ''}${PS.err ? `<div class=card><div class=sm style="color:#ff6b76">${e(PS.err)}</div>${(PS.du || PS.file) ? '<button class="btn sec sm" style="margin-top:8px" onclick="A.psRetry()">جرّب تاني على نفس الصورة</button>' : ''}</div>` : ''}</div>` +
      (r ? `<div class=card><div class=hd><b>اللي اتقرى</b><span class=sm>${r.lines.length} بند</span></div><label>نوع الإذن</label><select onchange="A.psType(this.value)">${Object.entries(U.DOC_TYPES).map(([k, v]) => `<option value="${k}"${PS.type === k ? ' selected' : ''}>${v.ar}</option>`).join('')}</select><div class=fgrid style="margin-top:12px"><div class="fb${r.fl.customer ? ' yl' : ''}"><small>العميل${r.fl.customer ? ' · مش واضح' : ''}</small><b>${e(r.customer || '—')}</b></div><div class="fb${r.fl.doc_date ? ' yl' : ''}"><small>التاريخ${r.doc_date ? (r.fl.doc_date ? ' · مش واضح' : '') : ' · اكتبه'}</small><b>${e(r.doc_date || 'اكتب التاريخ')}</b></div></div>${r.lines.map((l, k) => `<div class="ln${Object.keys(l.fl).length ? ' yl' : ''}"><b>${k + 1}.</b> ${(function (dd) { const p = String(dd).split('\n'); return '<bdi dir=auto>' + e(p[0]) + '</bdi>' + p.slice(1).map(x => '<div style="margin-top:2px"><bdi dir=auto>' + e(x) + '</bdi></div>').join(''); })(l.description || '(مش واضح، سيبناه فاضي)')}${(function (ar, dd) {
          if (!ar || ar === dd) return '';
          // v465: سطر الأرقام/المقاسات بيتكتب مرة واحدة بس (في الوصف الإنجليزي)، مش تاني تحت الاسم العربي
          const keep = String(ar).split('\n').filter(x => /[\u0600-\u06FF]/.test(x));
          if (!keep.length) return '';
          return '<div class=sm dir=rtl style="margin-top:2px">' + keep.map(x => '<div><bdi dir=auto>' + e(x) + '</bdi></div>').join('') + '</div>';
        })(l.ar, l.description)} <div class=sm style="margin-top:2px">× ${l.qty == null ? '؟' : l.qty}${l.fl.qty ? ' (الكمية مش واضحة)' : ''}${l.sn ? ' · SN ' + e(l.sn) : ''}${l.pn ? ' · PN ' + e(l.pn) : ''}</div></div>`).join('')}<div class=sm style="margin-top:8px">ده مش محفوظ. هيتفتح في نموذج الإذن وتراجعه وتعدله وبعدين تدوس حفظ. رقم الإذن بيتسيب فاضي.</div></div><button class="btn red" onclick="A.psOpen()">افتح للمراجعة</button>` : '') + '<button class="btn sec" onclick="A.psReset()">رجوع (صورة جديدة)</button>', 'docs');
  }
  A.psFor = t => { PS = { img: '', busy: false, err: '', r: null, type: t }; A.go('#/pscan'); };
  // رجوع = نرجع لأول الشاشة: نقدر نصوّر صورة جديدة من غير ما نخرج
  // v478: «رجوع (صورة جديدة)» كان بيفضّل على نفس الشاشة (بيعمل reset وبس) فكان بيبان زرار ميت.
  // بقى بيفضّي الصورة ويرجّع فعلاً للشاشة اللي جيت منها؛ ولو مفيش تاريخ ورجع، بيروح للرئيسية.
  A.psReset = () => {
    try { if (PS && PS.url) URL.revokeObjectURL(PS.url); } catch (x) { }
    const tp = (PS && PS.type) || 'delivery';
    PS = { img: '', busy: false, err: '', r: null, type: tp, du: '' };
    try { if (history.length > 1) { history.back(); return; } } catch (x) { }
    A.go('#/home');
  };
  A.psType = v => { PS.type = v; };
  A.psPick = inp => G(async () => {
    const f = inp.files[0]; if (!f) return;
    // الصورة بتظهر على طول من الملف نفسه؛ التصغير والقراءة بعد كده في الخلفية
    try { if (PS.url) URL.revokeObjectURL(PS.url); } catch (x) { }
    PS.url = URL.createObjectURL(f); PS.img = PS.url; PS.file = f; PS.r = null; PS.err = ''; PS.busy = false; renderPS();
    if (!Vision.keyOk || !Vision.keyOk()) { PS.err = 'الصورة اتاخدت. ' + ((Vision.keyErr && Vision.keyErr()) || 'مفيش مفتاح قراءة — سجّله من الإعدادات.') + ' أو اكتب البنود بإيدك.'; renderPS(); return; }
    PS.busy = true; renderPS(); X.ptReset();
    try {
      // v498: نبعت الصورة الأصلية زي ما هي لو حجمها معقول — أعلى وضوح ممكن للخط
      let b = f;
      if (f.size > 600 * 1024) b = await U.resizeImage(f, 2000);
      PS.mime = (b && b.type) || f.type || 'image/jpeg';
      PT.prep = Math.round(performance.now() - PT.t0); X.ptTick();
      const dataUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      PS.du = dataUrl;
      PS.r = await X.readPermit(dataUrl);
    } catch (x) { PS.err = /[\u0600-\u06FF]/.test(String(x && x.message)) ? String(x.message) : 'القراءة ما رجعتش نتيجة. جرّب تاني على نفس الصورة.'; }
    X.ptEnd();
    PS.busy = false; renderPS();
  });
  A.psRetry = () => G(async () => {
    if (!PS || PS.busy || (!PS.du && !PS.file)) return;
    if (!window.Vision || !Vision.keyOk || !Vision.keyOk()) { PS.err = (window.Vision && Vision.keyErr) ? Vision.keyErr() : 'مفيش مفتاح قراءة — سجّله من الإعدادات.'; renderPS(); return; }
    PS.err = ''; PS.busy = true; renderPS(); X.ptReset();
    try {
      // v470: لو التصغير نفسه فشل قبل كده، نعيد بناء الصور من نفس الملف المصوّر — الصورة مش بتضيع
      if (!PS.du && PS.file) {
        let b = PS.file;
        if (PS.file.size > 600 * 1024) b = await U.resizeImage(PS.file, 2000);
        PS.mime = (b && b.type) || PS.file.type || 'image/jpeg';
        PS.du = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      }
      PS.r = await X.readPermit(PS.du);
    } catch (x) { PS.err = /[\u0600-\u06FF]/.test(String(x && x.message)) ? String(x.message) : 'القراءة ما رجعتش نتيجة. جرّب تاني على نفس الصورة.'; } X.ptEnd(); PS.busy = false; renderPS(); });
  // v474: قارئ تاريخ واحد بيغطي كل الصيغ اللي بتتكتب على الأوراق:
  // يوم/شهر/سنة بأي فاصل (٢٥/٩/٢٥ · 25-9-2025 · 25.9.25 · 2025/09/25) وأسماء الشهور عربي وإنجليزي (٢٥ سبتمبر ٢٠٢٥ · 25 Sep 2025 · Sep 25 2025).
  // بيدوّر على أول تاريخ صحيح جوه النص، ولو مفيش بيرجّع '' — مفيش تخمين.
  const MON = {
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'أبريل': 4, 'ابريل': 4, 'مايو': 5, 'يونيو': 6, 'يونيه': 6,
    'يوليو': 7, 'يوليه': 7, 'أغسطس': 8, 'اغسطس': 8, 'سبتمبر': 9, 'أكتوبر': 10, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12,
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
    jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
  };
  X.parseDate = function (v) {
    let s = String(v == null ? '' : v)
      .replace(/[\u0660-\u0669]/g, c => String(c.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, c => String(c.charCodeAt(0) - 0x06F0))
      .replace(/[\u064B-\u0652\u0640]/g, ' ')
      .replace(/[،؛]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return '';
    // v490: الورقة مبتتكتبش بصيغة YYYY-MM-DD. لو اللي رجع كده يبقى الموديل هو اللي حوّل التاريخ
    // (وده اللي طلّع 2007-09-01 من ٢٥/٩/١٧) — مش بنقبله، بنسيبه فاضي ويتعلّم.
    if (/^\s*\d{4}\s*[-\/.]\s*\d{1,2}\s*[-\/.]\s*\d{1,2}\s*$/.test(s)) return '';
    const pad = n => String(n).padStart(2, '0');
    // v474: تحقق صارم — يوم حقيقي في شهر حقيقي في سنة ٢٠٠٠–٢١٠٠. أي رقم مش منطقي = مفيش تاريخ (ممنوع نخترع).
    const mk = (dS, moS, yS) => {
      const ds = String(dS), ms = String(moS), ys = String(yS);
      if (!/^\d{1,2}$/.test(ds) || !/^\d{1,2}$/.test(ms) || !/^\d{1,4}$/.test(ys)) return '';
      if (ys.length === 3) return '';
      let y = +ys;
      if (ys.length <= 2) y = y >= 90 ? 1900 + y : 2000 + y;
      const d = +ds, mo = +ms;
      if (!(y >= 2000 && y <= 2100)) return '';
      if (!(mo >= 1 && mo <= 12)) return '';
      if (!(d >= 1 && d <= 31)) return '';
      const dt = new Date(Date.UTC(y, mo - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
      return y + '-' + pad(mo) + '-' + pad(d);
    };
    const monOf = w => { const k = String(w || '').toLowerCase().replace(/\./g, '').trim(); return MON[k] || MON[k.slice(0, 4)] || MON[k.slice(0, 3)] || 0; };
    const one = str => {
      let m = str.match(/(\d{1,4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,4})/);
      if (m) return m[1].length === 4 ? mk(m[3], m[2], m[1]) : mk(m[1], m[2], m[3]);
      m = str.match(/(\d{1,2})\s*[\/\-.\s]\s*([A-Za-z\u0621-\u064A]{3,12})\.?\s*[\/\-,\s]\s*(\d{2,4})/);
      if (m && monOf(m[2])) return mk(m[1], monOf(m[2]), m[3]);
      m = str.match(/([A-Za-z\u0621-\u064A]{3,12})\.?\s*(\d{1,2})\s*[\/\-,\s]\s*(\d{2,4})/);
      if (m && monOf(m[1])) return mk(m[2], monOf(m[1]), m[3]);
      return '';
    };
    // التاريخ المكتوب جنبه «التاريخ» أو «Date» له الأولوية على أي رقم تاني في الورقة
    const lbl = s.match(/(?:التاريخ|تاريخ|Date)\s*[:：]?\s*(.{0,24})/i);
    if (lbl) { const r = one(lbl[1]); if (r) return r; }
    return one(s);
  };
  X.parsePermit = function (txt) {
    let o; try { o = JSON.parse(String(txt).replace(/^```json|```$/g, '').trim()); } catch (x) { throw new Error('الرد مش مفهوم'); }
    // v463: الأرقام العربي-هندي والفارسي بتتحول لاتيني في كل الحقول قبل أي قراءة
    const ar2 = v => String(v == null ? '' : v)
      .replace(/[\u0660-\u0669]/g, c => String(c.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, c => String(c.charCodeAt(0) - 0x06F0));
    const t = v => ar2(v).trim(), date = X.parseDate(o.doc_date_raw != null ? o.doc_date_raw : o.doc_date);
    const ul = a => Array.isArray(a) ? a.map(t) : [];
    const DIT = /^(~~+|-{2,}|''|"|«|»|✓|✔|√|ditto|same|نفس اللي فوق|كما فوق|زي اللي فوق)$/i;
    const lines = (Array.isArray(o.lines) ? o.lines : []).map(l => { const u = ul(l && l.unclear), q = +(ar2(l && l.qty)), d0 = t(l && l.description); const un = t(l && l.unit); const qOk = (q > 0) && isFinite(q); const unitOne = /^(عدد|عد|no\.?|pcs?|قطعة|قطع)$/i.test(un); const r = { description: d0, ar: t(l && l.desc_ar), qty: qOk ? Math.round(q) : (unitOne ? 1 : null), sn: t(l && l.sn), pn: t(l && l.pn) }; r.fl = {}; if (!r.description || u.includes('description')) r.fl.description = 1; if ((!qOk && !unitOne) || u.includes('qty')) r.fl.qty = 1; if (u.includes('sn')) r.fl.sn = 1; if (u.includes('pn')) r.fl.pn = 1; r._d0 = d0; r._mark = !!(l && l.ditto) || DIT.test(d0) || /^(~~*|-{2,}|''|"|«|»|✓|✔|√|ditto|same|نفس اللي فوق|كما فوق|زي اللي فوق)\s/i.test(d0); r._amb = !d0 || u.includes('ditto'); return r; }).filter(l => l.description || l.sn || l.pn || Object.keys(l.fl).length);
    // v450: علامة التكرار في الورقة المكتوبة بإيد (~~ / ✓ / «نفس اللي فوق» / سطر فاضي بعد بند واضح)
    // معناها إن البند ده هو نفسه اللي فوقه: بناخد وصف البند اللي قبله بالحرف، مش بنخترع اسم ومش بنسيب الوصف فاضي.
    // ولو العلامة مش واضحة بنحطها كده برضه، وبنسيبها معلّمة في المراجعة عشان تتبص.
    // v460: علامة التكرار = نفس اسم الصنف بس، مش نفس السطر كله.
    // المقاسات والأرقام والمواصفات المكتوبة على السطر بتاعه هي، مش بتتنقل من اللي فوق.
    const dName = v => { const tk = String(v || '').trim().split(/\s+/).filter(Boolean), o = []; for (const x of tk) { if (/[0-9]/.test(x) || /^[#@]/.test(x)) break; o.push(x); } return o.join(' '); };
    // v466: السطور اللي تحت البند بتتبع البند، مش بند جديد:
    //  (أ) سطر S/N أو SN أو M.W أو M/N أو MODEL  → السيريال/الموديل في خانته
    //  (ب) سطر أرقام أو مقاسات بس (125-100-250 / 1475 RPM / 15 K.W EX 3000 RPM) → مقاسات البند
    const UNIT = /^(x|×|\*|mm|cm|mt|m|in|inch|rpm|kw|k\.?w|hp|ex|v|volt|a|amp|hz|ph|kg|ton|lt|l|liter|litre|pcs|pc|set|#|\/|-|"|')$/i;
    const MARK = /^(s\/?n|serial|m\.?w|m\/?n|model|model\s*no|pn|part\s*no)\b/i;
    const specOnly = v => { const s0 = String(v || '').trim(), tk = s0.split(/\s+/).filter(Boolean); return tk.length > 0 && /\d/.test(s0) && tk.every(x => UNIT.test(x) || /\d/.test(x)); };
    const contLine = v => MARK.test(String(v || '').trim()) || specOnly(v);
    const addTail = (txt, add) => { const p = String(txt || '').split('\n'); if (p.length === 1) return (p[0] + '\n' + add).trim(); p[p.length - 1] = (p[p.length - 1] + ' ' + add).trim(); return p.join('\n'); };
    const mg = [];
    lines.forEach(l => {
      const d0 = String(l.description || '').trim();
      if (mg.length && d0 && contLine(d0)) {
        const p = mg[mg.length - 1];
        let rest = d0;
        const snM = d0.match(/(?:s\/?n|serial)\s*[:#]?\s*([A-Za-z0-9\-\/\.]+)/i);
        const pnM = d0.match(/(?:m\.?w|m\/?n|model(?:\s*no)?|part\s*no)\s*[:#]?\s*([A-Za-z0-9\-\/\.]+)/i);
        if (snM) { if (!p.sn) p.sn = snM[1]; rest = rest.replace(snM[0], ' '); }
        if (pnM) { if (!p.pn) p.pn = pnM[1]; rest = rest.replace(pnM[0], ' '); }
        rest = rest.replace(/\s+/g, ' ').trim();
        if (rest) {
          p.description = addTail(p.description, rest);
          const arRest = String(l.ar || '').trim();
          if (arRest && /[\u0600-\u06FF]/.test(arRest)) p.ar = addTail(p.ar || '', arRest);
        }
        if (p.qty == null && l.qty != null) { p.qty = l.qty; delete p.fl.qty; }
        if (l.sn && !p.sn) p.sn = l.sn;
        if (l.pn && !p.pn) p.pn = l.pn;
        return;
      }
      mg.push(l);
    });
    lines.length = 0; mg.forEach(x => lines.push(x));
    // v467: M.N / S.N جوه نفس السطر بيتشالوا من الوصف ويدخلوا خانتهم (بعد ما السطور اتلمّت)
    lines.forEach(l => {
      const dd = String(l.description || '');
      const snX = dd.match(/(?:s\.?\s*\/?\s*n\.?|serial)\s*[:#]?\s*([A-Za-z0-9\-\/\.]{2,})/i);
      const pnX = dd.match(/(?:m\.?\s*\/?\s*n\.?|m\.?\s*w|model(?:\s*no)?|part\s*no)\s*[:#]?\s*([A-Za-z0-9\-\/\.]{2,})/i);
      if (snX) { if (!l.sn) l.sn = snX[1]; l.description = dd.replace(snX[0], ' ').replace(/\s+/g, ' ').trim(); }
      const dd2 = String(l.description || '');
      if (pnX) { if (!l.pn) l.pn = pnX[1]; l.description = dd2.replace(pnX[0], ' ').replace(/\s+/g, ' ').trim(); }
      if (!String(l.description || '').trim()) l.fl.description = 1;
    });
    let _prev = null;
    lines.forEach(l => {
      const repeat = l._mark || (!l._d0 && _prev && (l.sn || l.pn || l.qty > 1));
      if (repeat && _prev) {
        let own = String(l._d0 || '').trim();
        const ML = /^(~~*|-{2,}|''|"|«|»|✓|✔|√|ditto|same|نفس اللي فوق|كما فوق|زي اللي فوق)\s*/i;
        const MT = /^(~~*|-{2,}|''|"|«|»|✓|✔|√|ditto|same)$/i;
        for (let g = 0; g < 3 && own; g++) { const b = own; own = own.replace(ML, '').trim(); if (own === b) break; }
        own = own.split(/\s+/).filter(x => !MT.test(x)).join(' ').trim();
        if (/^(نفس اللي فوق|كما فوق|زي اللي فوق)$/.test(own)) own = '';
        const nm = dName(_prev.description), nmAr = dName(_prev.ar || '');
        // لو الموديل كتب الاسم في السطر المعلّم أصلاً، منكررش الاسم
        if (nm && own.toLowerCase().indexOf(nm.toLowerCase()) === 0) own = own.slice(nm.length).trim();
        if (!own) { l.description = _prev.description; l.ar = _prev.ar || l.ar; }   // السطر مفيهوش غير العلامة: نسخة كاملة
        else {
          l.description = (nm ? nm + ' ' + own : own).trim();
          const ownAr = String(l.ar || '').trim() || own;
          l.ar = gHasAr(ownAr) ? ownAr : (nmAr ? nmAr + ' ' + ownAr : ownAr).trim();
        }
        l.ditto = 1; l._nm = nm; l._own = own;   // الاسم جاي من فوق، والباقي من السطر ده
        if (l._amb) l.fl.description = 1; else delete l.fl.description;
      } else if (repeat) l.fl.description = 1;   // علامة فوق أول بند: مفيش حاجة تتنسخ، بتتعلم للمراجعة
      delete l._d0; delete l._mark; delete l._amb;
      if (l.description) _prev = l;
    });
    // v456: تصحيح تلقائي بملف المصطلحات — المصدر هو النص اللي على الورقة (desc_ar) لو موجود.
    lines.forEach(l => {
      // السطر المكرر: الاسم اتنسخ من فوق (مترجم بالفعل) — بنترجم بس الجزء اللي على السطر ده هو
      if (l.ditto && l._own !== undefined) {
        if (gHasAr(l.description)) {
          const x0 = gXlate(l.description);
          if (x0.en) l.description = x0.en;
          if (x0.unknown.length) l.fl.description = 1;
        }
        delete l._nm; delete l._own;
        return;
      }
      const dd = String(l.description || '').trim();
      const src = gHasAr(dd) ? dd : (!dd && gHasAr(l.ar) ? String(l.ar).trim() : '');
      if (!src) return;
      const parts = src.split('\n'), outs = [], unk = [];
      parts.forEach(pp => { if (gHasAr(pp)) { const xx = gXlate(pp); outs.push(xx.en || pp); unk.push.apply(unk, xx.unknown); } else outs.push(pp); });
      const en = outs.join('\n').trim();
      if (en && en !== l.description) l.description = en;
      if (unk.length) l.fl.description = 1; else if (!l.fl.description) delete l.fl.description;
    });
    const uu = ul(o.unclear);
    // v467: تاريخ مش متأكد منه أو معلّم «مش واضح» = مفيش تاريخ خالص. ممنوع تاريخ مخترع.
    const dateSafe = (uu.includes('doc_date_raw') || uu.includes('doc_date')) ? '' : date;
    const r = { doc_date: dateSafe, rawDate: t(o.doc_date_raw != null ? o.doc_date_raw : o.doc_date), customer: t(o.customer), driver: t(o.driver), vehicle_no: t(o.vehicle_no), vehicle_note: t(o.vehicle_note), eq_description: t(o.eq_description), lines }; r.fl = {}; ['doc_date', 'customer', 'eq_description'].forEach(k => { if (!r[k] || uu.includes(k)) r.fl[k] = 1; });
    ['driver', 'vehicle_no', 'vehicle_note'].forEach(k => { if (uu.includes(k)) r.fl[k] = 1; });
    return r;
  };
  // ---------- v493: شبكة أمان عربي (متشالة في v494: كانت بتعمل طلب تاني في الخلفية وتبطّأ الإحساس) ----------
  // القراءة السريعة (flash-lite) هي الأساس ومش بتتغير. لو النتيجة طلعت ضعيفة، بنبعت نفس الصورة
  // مرة تانية لموديل أقوى في الخلفية، وبناخد منه بس اللي السريع سابه فاضي أو معلّم أو فيه عربي.
  // قراءة عادية = طلب واحد زي v492 بالظبط، مفيش أي وقت زيادة على الشاشة.
  const STRONG_M = ['gemini-3.1-flash-lite', 'gemini-3.5-flash']; // v505: 3.6-flash مش بيرد
  const hasArWord = d => /[\u0600-\u06FF]/.test(String(d || '').replace(/تالف/g, ''));
  // درجة القراءة: كل خانة مقروءة وواضحة بتزوّد. بنقارن بيها السريع بالأقوى.
  X.psScore = function (r) {
    if (!r) return -1;
    let s2 = 0;
    if (r.doc_date && !r.fl.doc_date) s2 += 3;
    if (r.customer && !r.fl.customer) s2 += 2;
    if (r.eq_description) s2 += 1;
    (r.lines || []).forEach(l => {
      const d = String(l.description || '');
      if (d && !l.fl.description) s2 += 2;
      if (d && !hasArWord(d)) s2 += 1;
      if (l.qty != null) s2 += 1;
      if (l.sn || l.pn) s2 += 0.5;
    });
    return s2;
  };
  // النتيجة ضعيفة ليه؟ (نص عربي في الوصف غير «تالف»، بند مش واضح، تاريخ مش مقروء، مفيش بنود)
  X.psWeak = function (r) {
    if (!r || !r.lines || !r.lines.length) return 'مفيش بنود';
    for (const l of r.lines) {
      const d = String(l.description || '');
      if (!d || l.fl.description) return 'بند مش واضح';
      if (hasArWord(d)) return 'عربي في الوصف';
    }
    if (!r.doc_date || r.fl.doc_date) return 'تاريخ مش مقروء';
    return '';
  };
  // نفس صورة القراءة السريعة، نفس البرومبت، موديل أقوى. مفيش رسالة خطأ للمستخدم: لو فشل نسيب السريع زي ما هو.
  X.readPermitStrong = async function (dataUrl) {
    const raw = String(dataUrl == null ? '' : dataUrl), k = raw.indexOf(',');
    const b64 = k > -1 ? raw.slice(k + 1) : raw;
    if (!b64 || !window.Vision || !Vision.keyOk || !Vision.keyOk()) return null;
    const ctl = new AbortController(), tm = setTimeout(() => { try { ctl.abort(); } catch (x) { } }, 60000);
    const urlOf = m => 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent';
    const body = JSON.stringify({ contents: [{ parts: [{ text: PPROMPT }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } });
    let r = null;
    try {
      for (const m of STRONG_M) {
        r = await fetch(urlOf(m), { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Vision.key() }, body });
        if (r.ok) break;
        // مشغول → الموديل اللي بعده. 400/404 → المفتاح مش متاح له، منحاولش تاني.
        if (!(r.status === 429 || r.status >= 500)) break;
      }
    } catch (x) { clearTimeout(tm); return null; }
    clearTimeout(tm);
    if (!r || !r.ok) return null;
    try {
      const j = await r.json(), p = (((j.candidates || [])[0] || {}).content || {}).parts;
      if (!p || !p[0]) return null;
      return X.parsePermit(p[0].text);
    } catch (x) { return null; }
  };
  // الدمج: السريع اللي قراه صح بيفضل، والأقوى بيكمّل الناقص والمعلّم والعربي بس.
  X.psMerge = function (fast, strong) {
    if (!fast) return strong;
    if (!strong) return fast;
    const out = JSON.parse(JSON.stringify(fast));
    out.fl = out.fl || {};
    ['doc_date', 'customer', 'driver', 'vehicle_no', 'vehicle_note', 'eq_description'].forEach(k => {
      if ((!out[k] || out.fl[k]) && strong[k] && !strong.fl[k]) { out[k] = strong[k]; delete out.fl[k]; }
    });
    const sl = strong.lines || [];
    // الأقوى لقى بنود أكتر → السريع كان ناقص سطور: ناخد بنود الأقوى
    if (sl.length > out.lines.length) out.lines = sl;
    else sl.forEach((l, i) => {
      const f = out.lines[i];
      if (!f || !l) return;
      const fd = String(f.description || '');
      const bad = !fd || f.fl.description || hasArWord(fd);
      if (bad && l.description && !hasArWord(l.description)) { f.description = l.description; delete f.fl.description; }
      if (f.qty == null && l.qty != null) { f.qty = l.qty; delete f.fl.qty; }
      if (!f.sn && l.sn) f.sn = l.sn;
      if (!f.pn && l.pn) f.pn = l.pn;
      if (!f.ar && l.ar) f.ar = l.ar;
    });
    return out;
  };
  // الباس التاني في الخلفية. لو الشاشة اتغيرت أو المستخدم صوّر صورة تانية، النتيجة بتترمي.
  X.psImprove = async function (du) {
    const mine = PS;
    if (!mine || !du || mine.strong) return;
    mine.strong = 1;
    try {
      const r2 = await X.readPermitStrong(du);
      if (!r2 || PS !== mine) return;
      if (!X.psWeak(r2) || X.psScore(r2) > X.psScore(PS.r)) {
        PS.r = X.psMerge(PS.r, r2);
        try { PT.strong = 1; } catch (e) { }
      }
    } catch (e) { }
    if (PS === mine) { PS.pending = 0; PS.strong = 0; try { X.ptTick(); } catch (e) { } renderPS(); }
  };
  // v470: قص جزء من الصورة بدقتها الأصلية (من غير تصغير)
  // v480: maxW/q اختياريين: القص بيطلع بعرض أقل وWebP (نفس الوضوح، نص الحجم) — الرفع بقى أسرع بكتير
  X.crop = function (dataUrl, y0, y1, maxW, q) {
    return new Promise((res, rej) => {
      try {
        const im = new Image();
        im.onload = () => {
          try {
            const W0 = im.naturalWidth, Hh = im.naturalHeight;
            const k = maxW && W0 > maxW ? maxW / W0 : 1;
            const W = Math.max(1, Math.round(W0 * k));
            const sy = Math.max(0, Math.round(Hh * y0)), sh = Math.max(1, Math.min(Hh - sy, Math.round(Hh * (y1 - y0))));
            const c = document.createElement('canvas'); c.width = W; c.height = Math.max(1, Math.round(sh * k));
            const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
            x.drawImage(im, 0, sy, W0, sh, 0, 0, c.width, c.height);
            res(c.toDataURL('image/jpeg', q || 0.92));
          } catch (e) { rej(e); }
        };
        im.onerror = () => rej(new Error('الصورة مش مفهومة'));
        im.src = dataUrl;
      } catch (e) { rej(e); }
    });
  };
  // v470: صورة الرأس لوحدها (للحقول اللي فوق) وصورة البنود لوحدها (لو فيه بنود مش واضحة)
  const PHEAD = 'You read the TOP part of a photo of a paper warehouse permit (delivery / receipt / custody) from an oilfield equipment store. Return ONLY JSON: {"doc_date_raw":"","doc_no":"","customer":"","driver":"","vehicle_no":"","vehicle_note":"","eq_description":"","unclear":["names of these fields that are blurry or doubtful"]}. doc_date_raw is the date EXACTLY as written, only converting Arabic-Indic or Persian digits to normal digits (٢٥/٩/٢٥ becomes 25/9/25); never interpret the day and month, never add a year, never write YYYY-MM-DD. doc_no is the permit number written at the top if there is one. Look for the date everywhere in this top part: the top-right corner, beside the permit number, the date cell, near the stamp, and any handwriting. Accept all formats (25/9/25, ٢٥/٩/٢٥, 25-9-2025, 25.9.2025, 2025/09/25, 25 سبتمبر 2025, 25 Sep 2025, Sep 25 2025). If several dates appear, return the own permit date closest to the header, the permit number or the stamp, and ignore the others. The date must be real: month 1-12, a day that exists in that month, and a year between 2000 and 2100 (two-digit year 25 means 2025; a three-digit number like 826 is not a year and is never a date). Prefer a date written next to التاريخ or Date, or inside the stamp. If the digits do not form a real date, leave doc_date_raw empty. customer, site and eq_description stay in Arabic exactly as written, in correct logical reading order. vehicle_no is the number only and vehicle_note is the word describing the vehicle (example: تريلا). If a field is not readable leave it empty and add it to unclear. Never guess.';
  const PLINES = 'You read the TABLE OF ITEMS of a photo of a paper warehouse permit from an oilfield equipment store. Return ONLY JSON: {"lines":[{"description":"","desc_ar":"","qty":number,"unit":"","sn":"","pn":"","unclear":["names among description, qty, sn, pn that are blurry or doubtful"]}]}. Read every item line in order, exactly as it is written, including the sizes and dimensions written under an item name (put them in the same item description on a second line). A line with only S/N or M.N or M.W or MODEL belongs to the item above it: put the value in sn or pn and do not create a new line. Write every description in ENGLISH using the technical terms of an oilfield equipment store; the only word that stays Arabic is تالف. desc_ar is the same description exactly as written on the paper in Arabic in logical reading order. qty is the number in the quantity column; if that column is empty but the unit says عدد or No, use 1. Never invent a value: if something is not readable leave it empty and add it to that line unclear list.';

  // ---------- v480: قياس كل مرحلة في قراءة الإذن (مؤقت، بيتشال بعد ما نعرف الأرقام) ----------
  const PT = { t0: 0, prep: 0, crop: 0, kb: 0, calls: [], parse: 0, done: 0, iv: 0, file: 0, gloss: 0, body: 0, strong: 0 };
  X.ptMark = function (k, ms) { PT[k] = Math.round(ms); X.ptTick(); };
  X.ptReset = function () {
    PT.t0 = performance.now(); PT.prep = 0; PT.crop = 0; PT.kb = 0; PT.calls = []; PT.parse = 0; PT.done = 0; PT.file = 0; PT.gloss = 0; PT.body = 0; PT.strong = 0;
    if (PT.iv) { clearInterval(PT.iv); PT.iv = 0; }
    PT.iv = setInterval(X.ptTick, 250);
  };
  X.ptLine = function () {
    const s = ms => (Math.round(ms) / 1000).toFixed(1) + 'ث';
    const p = [];
    if (PT.prep) p.push('تحضير ' + s(PT.prep));
    if (PT.file > 80) p.push('ملف ' + s(PT.file));
    if (PT.gloss > 80) p.push('مصطلحات ' + s(PT.gloss));
    if (PT.strip > 80) p.push('شريط ' + s(PT.strip));
    if (PT.body > 80) p.push('تجهيز الطلب ' + s(PT.body));
    if (PT.crop) p.push('قص ' + s(PT.crop));
    if (PT.kb) p.push(Math.round(PT.kb) + ' ك.ب');
    PT.calls.forEach((c, i) => p.push((PT.calls.length > 1 ? 'قراءة' + (i + 1) : 'قراءة') + ' ' + s(c)));
    if (PT.parse) p.push('ترتيب ' + s(PT.parse));
    if (PT.path) p.push(PT.path);
    if (PT.strong) p.push('تحسين عربي');
    p.push((PT.done ? 'الإجمالي ' : 'لسه ') + s(PT.done || (performance.now() - PT.t0)));
    return p.join(' · ');
  };
  X.ptTick = function () {
    try { const el = document.getElementById('ptime'); if (el) el.textContent = X.ptLine(); } catch (e) { }
    try { const sc = document.getElementById('pssec'); if (sc && PT.t0) sc.textContent = Math.round((performance.now() - PT.t0) / 1000) + ' ث'; } catch (e) { }
  };
  X.ptEnd = function () {
    if (PT.iv) { clearInterval(PT.iv); PT.iv = 0; }
    PT.done = Math.round(performance.now() - PT.t0);
    try { console.log('[permit] ' + X.ptLine()); } catch (e) { }
    X.ptTick();
  };
  X.ptKb = function (b) { if (b > PT.kb) PT.kb = b; };
  X.readPermit = async function (dataUrl) {
    try { await gEnsure(); } catch (x) { }   // v456: الملف بيوصل هنا بس، قبل التحويل
    // v505: مفيش مفتاح أو شكله غلط؟ بنقف هنا برسالة عربي — مفيش أي طلب بيتكلم جوجل
    if (!window.Vision || !Vision.keyOk) throw new Error('قارئ الورق مش محمّل — افتح البرنامج تاني.');
    if (!Vision.keyOk()) throw new Error(Vision.keyErr());
    // مهلة: لو الخدمة ما ردّتش، القراءة توقف برسالة بدل ما الشاشة تفضل مستنية
    const ctl = new AbortController(), tm = setTimeout(() => { try { ctl.abort(); } catch (x) { } }, 45000);
    const BUSY = st => st === 429 || st === 500 || st === 502 || st === 503 || st === 504;
    const urlOf = m => 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent';
    const hdrs = () => ({ 'Content-Type': 'application/json', 'x-goog-api-key': Vision.key() });
    // حارس: البيانات لازم تكون base64 خام لصورة حقيقية — بدل ما السيرفر يرد خطأ إنجليزي
    const imgData = (function () {
      const s2 = String(dataUrl == null ? '' : dataUrl); const k = s2.indexOf(',');
      const body = k > -1 ? s2.slice(k + 1) : s2;
      if (!body || body.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) throw new Error('الصورة مش جاهزة للقراءة. صوّرها تاني.');
      try { X.ptKb(body.length * 0.75 / 1024); } catch (e) { }
      return body;
    })();
    const body = () => JSON.stringify({ contents: [{ parts: [{ text: PPROMPT }, { inline_data: { mime_type: (PS && PS.mime) || 'image/jpeg', data: imgData } }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } });
    // v495: نفس مسار v460 بالظبط — lite الأول (أسرع)، والباقي احتياطي لو الخدمة رفضت.
    // مفيش thinkingConfig خالص: جوجل بترفضها على موديلات 3 (400 متقطع).
    const cur = (window.Vision && Vision.model) ? Vision.model() : 'gemini-3.5-flash-lite';
    // v501: السريع الأول. قبل كده كان بيجرّب الموديل التقيل الأول بمهلة ١٢ ثانية، ولو نجح كان ده الوقت
    // اللي محمد بيشوفه (٢٤.٨ ثانية في تجربته). التقيل بقى احتياطي بس لو السريع رفض.
    const CHAIN = [cur, 'gemini-3.1-flash-lite'].filter((m, i2, a) => m && a.indexOf(m) === i2); // v505: الاحتياطي 3.6-flash كان ميت
    let r;
    try {
      for (const m of CHAIN) {
        // v500: لو جوجل ردت مشغولة (503/429) أو الشبكة قطعت، بنعيد على نفس الموديل مرة قبل ما ننزل لغيره
        for (let k = 0; k < 2; k++) {
          const _t0 = performance.now();
          const c2 = new AbortController(), t2 = setTimeout(() => { try { c2.abort(); } catch (e3) { } }, (m === CHAIN[0] && m !== cur) ? 12000 : 14000);
          let rr;
          try { rr = await fetch(urlOf(m), { method: 'POST', signal: c2.signal, headers: hdrs(), body: body() }); }
          catch (e2) { rr = { ok: false, status: 0, json: async () => ({}) }; }
          clearTimeout(t2);
          try { PT.calls.push(Math.round(performance.now() - _t0)); X.ptTick(); } catch (e2) { }
          r = rr;
          if (rr.ok) break;
          // إعادة المحاولة على نفس الموديل للحظات اللي الخدمة فيها مشغولة بس (429/5xx).
          // خطأ 400/403 (مفتاح أو طلب) مش بيتحسن بإعادة، وكان بيضيّع ٨٠٠ مللي + محاولة كاملة على الفاضي.
          if (k === 0 && BUSY(rr.status)) { await new Promise(z => setTimeout(z, 600)); continue; }
          break;
        }
        if (r && r.ok) break;
      }
    } catch (e) {
      clearTimeout(tm);
      throw new Error(String((e && e.name) === 'AbortError' ? 'الخدمة ما ردّتش في الوقت' : (e && e.message) || e));
    }
    clearTimeout(tm);
    if (!r.ok) {
      let m = ''; try { m = (await r.json()).error.message; } catch (x) { }
      if (BUSY(r.status)) throw new Error('جوجل مشغول دلوقتي (' + r.status + ') — جرّب تاني بعد لحظة');
      try { if (m) console.warn('[permit]', r.status, m); } catch (x2) { }
      throw new Error((window.Vision && Vision.errAr) ? Vision.errAr(r.status, m) : 'القراءة ما تمتش — جرّب تاني');
    }
    const j = await r.json(), p = (((j.candidates || [])[0] || {}).content || {}).parts; if (!p || !p[0]) throw new Error('الرد فاضي');
    const _tp = performance.now();
    const _out = X.parsePermit(p[0].text);
    try { PT.parse = Math.round(performance.now() - _tp); PT.path = 'مسار v460'; X.ptTick(); } catch (e) { }
    return _out;
  };
  A.psOpen = () => { const r = PS.r, h = H(); if (!r) return; const y = new Date().getFullYear();
    const smt = h.siteMatch ? (h.siteMatch(r.customer) || '') : '';
    h.S.F = { doc: { id: DB.uid(), isNew: true, doc_type: PS.type, doc_year: y, doc_no: '', sys_no: '', doc_date: r.doc_date || '', revision: 1, site: smt, customer: smt ? '' : r.customer, eq_description: r.eq_description, maintenance_name: '', warehouse_name: '', confirm_name: '', receiver: '', vehicle_no: r.vehicle_no || '', driver: r.driver || '', vehicle_note: r.vehicle_note || '' }, lines: r.lines.map(l => Object.assign(h.blankLine(), { description: l.description, qty: (l.qty == null ? '' : l.qty), sn: l.sn, pn: l.pn, ar0: l.ar || '' })), orig: [], keep: true };
    X.flags = { doc: Object.assign({}, r.fl), lines: r.lines.map(l => Object.assign({}, l.fl)) };
    PS = null; const hs = '#/doc/new/' + h.S.F.doc.doc_type; if (location.hash === hs) h.route(); else location.hash = hs; };

  // ---------- الجرد السنوي ----------
  // الأرقام كلها من الحركات نفسها: داخل (دخول + مرتجع) ناقص خارج (صرف + عهدة + موقع)
  const JY = () => String(new Date().getFullYear());
  const jardObj = () => { const s = S(); s.settings = s.settings || {}; s.settings.jard = s.settings.jard || {}; const y = JY(); s.settings.jard[y] = s.settings.jard[y] || { counts: {} }; return s.settings.jard[y]; };
  const jardSrc = () => { const s = S(); return (s.equip && s.equip.length) ? s.equip.filter(i => !i.deleted_at) : (s.items || []).filter(i => !i.deleted_at); };
  // نفس رقم الكارت بالظبط: نفس الدالة ونفس المفاتيح
  const jardSysOf = i => X.balance(X.keyOf(i, X.relatedItems(i))).net;
  const jardList = () => jardSrc().map(i => {
    const c = jardObj().counts[i.id], act = (c == null || c === '') ? null : +c, sys = jardSysOf(i);
    return { i, sys, act, diff: act == null ? null : act - sys };
  });
  let JS_T = null;
  // الأرقام بتتحفظ بعد ما الكتابة توقف شوية؛ لو السيرفر رفض بنقولها بدل ما تضيع في صمت
  const jardSave = () => {
    clearTimeout(JS_T);
    JS_T = setTimeout(async () => {
      try { await DB.saveSettings(S().settings); }
      catch (e) { try { H().toast('أرقام الجرد مش بتتحفظ: ' + String((e && e.message) || e), 8000); } catch (x) { } }
    }, 700);
  };
  const jardSns = i => {
    const out = new Set(), add = v => { const t = String(v == null ? '' : v).trim(); if (t) out.add(t); };
    X.balance(X.keyOf(i, X.relatedItems(i))).sns.forEach(add);
    (S().ids || []).filter(z => z.item_id === i.id && z.kind !== 'SECTION' && z.kind !== 'SHELF').forEach(z => add(z.value));
    return [...out];
  };
  const jn = i => ({ m: i.name_en || i.name_ar || i.name || '', s: (i.name_en && i.name_ar) ? i.name_ar : (i.name_en ? '' : (i.code || '')) });
  const JT = 'padding:7px 6px;border-bottom:1px solid #EEF1F6;text-align:center';
  const JH = 'background:#F3F5F8;font-size:11px;padding:7px 6px;border-bottom:1px solid #E1E6EE;font-weight:700';
  const jdDiff = r => r.diff == null ? '<span style="color:#9aa4b6">—</span>' : `<span style="color:${r.diff === 0 ? '#15803d' : '#b91c1c'};font-weight:700">${r.diff > 0 ? '+' + r.diff : r.diff}</span>`;
  // v559: ورقة الجرد اتقسمت ٣ أجزاء (هيدر/صف/فوتر) عشان الشاشة ترسم الصفوف على دفعات،
  // والطباعة تفضل تاخد النص الكامل مرة واحدة زي الأول بالظبط.
  function jardData() {
    const rows = jardList(), diffs = rows.filter(r => r.diff != null && r.diff !== 0);
    return { rows, diffs };
  }
  function jardRow(r, print) {
    const nm = jn(r.i), sn = jardSns(r.i);
    const act = print ? (r.act == null ? '—' : r.act) : `<input inputmode="numeric" value="${r.act == null ? '' : r.act}" placeholder="—" oninput="A.jardSet('${r.i.id}',this.value)" style="width:100%;border:0;background:transparent;font:inherit;text-align:center;color:inherit;padding:0">`;
    const ar = r.i.name_ar || r.i.name_en || r.i.name || '', en = r.i.name_en || '';
    return `<tr><td style="${JT};text-align:right;padding-right:4mm;font-weight:600;font-size:11.5px"><bdi dir="ltr" style="font-size:11.5px;font-weight:700">${e(en || ar)}</bdi>${en && ar && en !== ar ? `<span style="display:block;font-size:10px;color:#556070;font-weight:400">${e(ar)}</span>` : ''}</td><td dir="ltr" style="${JT};font-size:10px;color:#556070">${sn.length ? sn.map(x => `<span style="white-space:nowrap">${e(x)}</span>`).join(' · ') : '—'}</td><td style="${JT}">${r.sys}</td><td style="${JT}">${act}</td><td id="jd-${r.i.id}" style="${JT}">${jdDiff(r)}</td></tr>`;
  }
  const jardHead = () => `<div dir="rtl" style="background:#fff;border:1px solid #E1E6EE;border-radius:6px;padding:16px">
<div style="display:flex;justify-content:space-between;font-size:11px;color:#556070;border-bottom:2px solid #0F1B2D;padding-bottom:8px;margin-bottom:2px"><span>SIGMA</span><span>جرد المخزن · ${e(JY())}</span></div>
<h2 style="font-size:15px;margin:0;text-align:center">تقرير جرد المخزن 2026</h2>
<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="${JH};text-align:right;padding-right:4mm;width:34%">الصنف</th><th style="${JH};width:24%">السيريال</th><th style="${JH};width:14%">النظام</th><th style="${JH};width:14%">الفعلي</th><th style="${JH};width:14%">الفرق</th></tr></thead>`;
  const jardFoot = (rows, diffs) => `</table>
<div style="display:flex;justify-content:space-between;margin-top:10px;font-size:12px;font-weight:700"><span>إجمالي الأصناف: ${rows.length}</span><span id=jdt>فيها فرق: ${diffs.length}</span></div>
<div style="display:flex;justify-content:space-between;margin-top:22px;font-size:11px;color:#556070"><div style="text-align:center"><span style="display:block;width:90px;border-top:1px dashed #9aa4b6;margin-bottom:5px;height:26px"></span>أمين المخزن</div><div style="text-align:center"><span style="display:block;width:90px;border-top:1px dashed #9aa4b6;margin-bottom:5px;height:26px"></span>المراجع</div><div style="text-align:center"><span style="display:block;width:90px;border-top:1px dashed #9aa4b6;margin-bottom:5px;height:26px"></span>المدير</div></div>
</div>`;
  function jardPaper(print) {
    const { rows, diffs } = jardData();
    const body = rows.map(r => jardRow(r, print)).join('');
    return jardHead() + '<tbody>' + (body || `<tr><td colspan=5 style="${JT};color:#556070">مفيش أصناف في المخزن لسه.</td></tr>`) + '</tbody>' + jardFoot(rows, diffs);
  }
  A.jardSet = (id, v) => {
    const o = jardObj().counts;
    if (String(v).trim() === '') delete o[id]; else o[id] = Math.max(0, parseInt(String(v).replace(/[^\d]/g, ''), 10) || 0);
    jardSave();
    const rows = jardList(), r = rows.find(x => x.i.id === id), cell = document.getElementById('jd-' + id);
    if (r && cell) cell.innerHTML = jdDiff(r);
    const t = document.getElementById('jdt'); if (t) t.textContent = 'فيها فرق: ' + rows.filter(x => x.diff != null && x.diff !== 0).length;
  };
  // الشاشة: نفس الورقة بالظبط، بس الصفوف بتتضاف 40 في كل إطار بدل آلاف العقد مرة واحدة
  function jardMount() {
    const { rows, diffs } = jardData();
    const dn = new Date(), today = dn.getDate() + ' ' + MN[dn.getMonth() + 1] + ' ' + dn.getFullYear();
    H().setPage(`<div style="background:#F3F5F8;padding:14px 14px 110px;min-height:100vh">
<div style="display:flex;align-items:center;gap:10px;margin:4px 0 12px"><div onclick="history.back()" style="width:40px;height:40px;border-radius:12px;background:#fff;border:1px solid #E1E6EE;display:flex;align-items:center;justify-content:center;font-size:18px;cursor:pointer">‹</div><div><h1 style="font-size:19px;margin:0;font-weight:800">تقرير الجرد السنوي</h1><div style="font-size:12px;color:#556070;font-weight:600">${e(today)}</div></div></div>
${jardHead()}<tbody id=jbody></tbody>${jardFoot(rows, diffs)}
<button onclick="A.jardPrint()" style="display:block;width:100%;background:#0f766e;color:#fff;border:0;border-radius:14px;padding:14px;font-family:inherit;font-weight:800;font-size:15px;margin-top:12px">مشاركة PDF</button>
</div>`, 'items');
    const tb = document.getElementById('jbody');
    if (!tb) return;
    if (!rows.length) { tb.innerHTML = `<tr><td colspan=5 style="${JT};color:#556070">مفيش أصناف في المخزن لسه.</td></tr>`; return; }
    let i = 0;
    const step = () => {
      if (!tb.isConnected) return;                       // المستخدم خرج من الشاشة: نوقف
      tb.insertAdjacentHTML('beforeend', rows.slice(i, i + 40).map(r => jardRow(r, false)).join(''));
      i += 40;
      if (i < rows.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function jard() { return jardMount(); }
  A.jardPrint = () => G(async () => X.showPdf('جرد ' + JY() + '.pdf', jardPaper(true)));

  // ---------- visual finder: اعرف القطعة من صورتها ----------
  let SH_CAT = 'الكل', SH_Q = '';
  const shAll = () => (S().equip || []).filter(i => !i.deleted_at);
  const shCats = () => ['الكل'].concat(Array.from(new Set(shAll().map(i => i.category).filter(Boolean))));
  const shList = () => { const q = U.norm(SH_Q); return shAll().filter(i => (SH_CAT === 'الكل' || i.category === SH_CAT) && (!q || U.norm([i.name_ar, i.name_en, i.function_text].filter(Boolean).join(' ')).includes(q))); };
  function shCard(i) {
    const src = i.img_thumb || i.img_inline || '';
    const im = src ? `<img class=eqi loading=lazy decoding=async src="${e(src)}">` : (i.image_path ? `<img class="eqi ph" data-p="${e(i.image_path)}">` : '<div class="eqi eqn">لا توجد صورة</div>');
    const oc = PICK ? `A.shPut('${i.id}')` : `A.go('#/equip/${i.id}')`;
    return `<div class=eqc onclick="${oc}">${im}<b style="font-size:13px">${e(i.name_ar || i.name_en || '')}</b>${i.name_en && i.name_ar ? `<span class=sm dir=ltr style="display:block;font-size:11px;color:#6b7790">${e(i.name_en)}</span>` : ''}</div>`;
  }
  const shBody = () => { const L = shList(); return L.length ? L.map(shCard).join('') : '<div class="sm" style="padding:20px;text-align:center;grid-column:1/-1">مفيش قطع بالوصف ده.</div>'; };
  function shapes() {
    page(PICK ? ('ضيف أصناف على رف ' + PICK) : 'دوّر بالشكل', PICK ? 'دوس على القطعة تضيفها للرف' : 'اعرف القطعة من صورتها', `${PICK ? `<div class=card style="background:#FFF7E6;border-color:#F5C97A"><b>انت بتضيف على رف ${e(PICK)}</b><div class=sm style="margin-top:4px">دوس على أي قطعة تضيفها، ولما تخلص دوس خلص.</div><button class=btn style="margin-top:8px" onclick="A.shDone()">خلص</button></div>` : ''}<div class=card style="padding:12px 14px"><b style="font-size:14px">صوّر القطعة</b><div class=sm style="margin:2px 0 8px">صوّر القطعة، والبرنامج يدوّر في أصنافك على الموبايل. كل مرة تأكد، الدقة تزيد.</div><label class="btn sec" style="display:block;text-align:center;margin:0">صوّر أو اختار صورة<input type=file accept="image/*" capture=environment hidden onchange="A.shoot(this)"></label></div><div id=shr></div><div class=card onclick="A.go('#/ident')" style="cursor:pointer;display:flex;align-items:center;gap:10px"><b style="flex:1;font-size:14px">دوّر بالذكاء (أدق)</b><span class=sm>›</span></div><div class=card><input placeholder="اكتب اسم القطعة أو جزء منه" value="${e(SH_Q)}" oninput="A.shQ(this.value)" style="width:100%;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--tx);font-family:inherit"><div class=fscroll style="padding:10px 0 0">${shCats().map(c => `<span class="fc ${SH_CAT === c ? 'on' : ''}" data-cat="${e(c)}" onclick="A.shCat(this.dataset.cat)">${e(c)}</span>`).join('')}</div></div><div id=shg style="display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 14px 100px">${shBody()}</div>`, 'items');
    setTimeout(() => { try { Q.patchImgs(); } catch (x) { } }, 80);
  }
  A.shCat = c => { SH_CAT = c; shapes(); };
  A.shQ = v => { SH_Q = v; const g = document.getElementById('shg'); if (g) { g.innerHTML = shBody(); try { Q.patchImgs(); } catch (x) { } } };

  // ---------- photo recognition (suggest only, never decides) ----------
  const HK = 'erp_hash_v1';
  let HASH = null;
  const hashLoad = () => { if (HASH) return HASH; try { HASH = JSON.parse(localStorage.getItem(HK) || '{}'); } catch (x) { HASH = {}; } return HASH; };
  const hashSave = () => { try { localStorage.setItem(HK, JSON.stringify(HASH)); } catch (x) { } };
  const imgOf = i => i.img_thumb || i.img_inline || '';
  function dhash(img) {
    const c = document.createElement('canvas'); c.width = 9; c.height = 8;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 9, 8);
    const d = x.getImageData(0, 0, 9, 8).data, g = [];
    for (let p = 0; p < 64; p++) { const q = p * 4; g.push(0.299 * d[q] + 0.587 * d[q + 1] + 0.114 * d[q + 2]); }
    let bits = '';
    for (let r = 0; r < 8; r++) for (let c2 = 0; c2 < 8; c2++) bits += g[r * 9 + c2] > g[r * 9 + c2 + 1] ? '1' : '0';
    return bits;
  }
  const ham = (a, b) => { let n = 0; for (let k = 0; k < 64; k++) if (a[k] !== b[k]) n++; return n; };
  const loadImg = src => new Promise((res, rej) => { const g = new Image(); g.onload = () => res(g); g.onerror = rej; g.src = src; });
  async function buildIndex() {
    const H2 = hashLoad(), list = shAll().filter(i => imgOf(i));
    for (const i of list) {
      if (H2[i.id]) continue;
      try { H2[i.id] = dhash(await loadImg(imgOf(i))); } catch (x) { }
    }
    hashSave(); return Object.keys(H2).length;
  }
  const LK = 'erp_learn_v1';
  let LEARN = null, LAST_H = '';
  const learnLoad = () => { if (LEARN) return LEARN; try { LEARN = JSON.parse(localStorage.getItem(LK) || '{}'); } catch (x) { LEARN = {}; } return LEARN; };
  const learnSave = () => { try { localStorage.setItem(LK, JSON.stringify(LEARN)); } catch (x) { } };
  const bestD = (h, i, H2) => { const L = learnLoad()[i.id] || []; let d = H2[i.id] ? ham(h, H2[i.id]) : 99; for (const k of L) d = Math.min(d, ham(h, k)); return d; };
  function shResult(box, ranked) {
    if (!box) return;
    const top = ranked[0], exact = top && top.d <= 6;
    box.innerHTML = `<div class=card><div class=hd><b>${exact ? 'لقيت مطابقة' : 'أقرب أصناف لصورتك'}</b><span class=sm>${exact ? 'أكّدها تتحفظ' : 'دوس «دي هي» على الصح'}</span></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${ranked.map(r => `<div class=eqc><img class=eqi loading=lazy src="${e(imgOf(r.i))}" onclick="A.go('#/equip/${r.i.id}')"><b style="font-size:13px" onclick="A.go('#/equip/${r.i.id}')">${e(r.i.name_ar || r.i.name_en || '')}</b><button class="btn sec sm" style="margin:6px 0 0;width:100%;padding:6px" onclick="A.shLearn('${r.i.id}')">دي هي ✓</button></div>`).join('') || '<div class="sm" style="grid-column:1/-1">مفيش نتائج — جرّب صورة أوضح.</div>'}</div><div class=sm style="margin-top:8px">كل مرة تأكد، التطبيق يحفظ الصورة دي للصنف، والمرة الجاية يتعرف عليها فورًا.</div></div>`;
  }
  A.shLearn = id => G(async () => {
    if (!LAST_H) return H().toast('صوّر الأول');
    const L = learnLoad(), a = L[id] = L[id] || [];
    if (!a.includes(LAST_H)) a.push(LAST_H);
    if (a.length > 8) a.splice(0, a.length - 8);
    learnSave();
    const it = shAll().find(x => x.id === id) || {};
    const box = document.getElementById('shr');
    if (box) box.innerHTML = `<div class=card style="background:#EAF9F0;border-color:#9AD9B4"><b>تمام، حفظت الصورة دي لـ ${e(it.name_ar || it.name_en || '')}</b><div class=sm style="margin-top:4px">بقى عندك ${a.length} صورة محفوظة للصنف. لو صوّرته تاني هيتعرف عليه على طول.</div><button class="btn sec" style="margin-top:8px" onclick="A.go('#/equip/${id}')">افتح كارت الصنف</button></div>`;
    box && box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  A.shoot = inp => G(async () => {
    const f = inp.files[0]; if (!f) return;
    const box = document.getElementById('shr'); if (box) box.innerHTML = '<div class="card"><div class=sm>بيدوّر في أصنافك على الموبايل...</div></div>';
    const im = await loadImg(URL.createObjectURL(f));
    await buildIndex();
    const H2 = hashLoad(), h = dhash(im); LAST_H = h;
    const ranked = shAll().filter(i => imgOf(i) || (learnLoad()[i.id] || []).length).map(i => ({ i, d: bestD(h, i, H2) })).sort((a, b) => a.d - b.d).slice(0, 6);
    shResult(box, ranked);
    box && box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // ---------- smart identify (on-device CLIP, learns from his own photos) ----------
  let ID = { res: null, photo: '', done: null };
  const idMsg = t => { const d = document.getElementById('idmsg'); if (d) d.textContent = t; };
  // النسبة بتتحرك جوه الزرار الكحلي نفسه، مش سطر تحتيه
  const btnMsg = (id, t) => { const b = document.getElementById(id); if (b) b.textContent = t; };
  function idResHTML() {
    if (ID.cmp && !ID.done) {
      const c = ID.cmp, row = (X.exMode ? exItems() : (S().equip || [])).find(x => x.id === c.id) || {};
      return `<div class=card><div class=hd><b>مقارنة</b><span class=sm>تقارب ${c.conf}%</span></div>
      <div style="display:flex;gap:10px;margin-top:6px">
        <div style="flex:1;min-width:0"><img src="${ID.photo || ''}" style="width:100%;border-radius:12px;border:1px solid var(--line);background:#fff"><div class=sm style="text-align:center;margin-top:6px">صورتك</div></div>
        <div style="flex:1;min-width:0"><img src="${e(imgOf(row))}" style="width:100%;border-radius:12px;border:1px solid var(--line);background:#fff"><div class=sm style="text-align:center;margin-top:6px">${e(row.name_ar || row.name_en || '')}</div></div>
      </div>
      <div class=sm style="margin-top:10px">${e(c.why || '')}</div>
      <div class=row style="margin-top:12px"><button class=btn onclick="A.idPick('${c.id}')">مطابقة ✓</button><button class="btn sec" onclick="A.idNoMatch()">غير مطابقة</button></div>
      <button class="btn sec" style="margin-top:8px" onclick="A.idCmpBack()">رجوع للنتايج</button></div>`;
    }
    if (ID.done) {
      const d = ID.done, row = (X.exMode ? exItems() : (S().equip || [])).find(x => x.id === d.id) || {};
      return `<div class=card style="background:#EAF9F0;border-color:#9AD9B4"><b>اتعرفت: ${e(row.name_ar || row.name_en || '')}</b><div class=sm style="margin-top:4px">الصورة اتحفظت للصنف، فالمرة الجاية هيطلع أول واحد.</div><div class=row style="margin-top:10px">${X.exMode ? `<button class=btn onclick="A.idGo('${d.id}', exDir())">ضيف للإذن (${exDir() === 'delivery' ? 'خروج' : 'دخول'})</button>` : `<button class=btn onclick="A.idGo('${d.id}','delivery')">صرف</button><button class="btn sec" onclick="A.idGo('${d.id}','entry')">استلام</button>`}</div><button class="btn sec" style="margin-top:8px" onclick="A.go('#/equip/${d.id}')">افتح كارت الصنف</button></div>`;
    }
    const m = ID.res;
    if (!m) return '';
    if (!m.length) return '<div class=card><div class=sm>مفيش أصناف متجهزة. دوس «جهّز الأصناف» الأول.</div></div>';
    const mf = m.filter(x => !(ID.rej || []).includes(x.id));
    if (!mf.length) return '<div class=card><div class=sm>مفيش أصناف مطابقة. دوس «مش موجود» ونضيفه صنف جديد.</div></div>';
    return `<div class=card><div class=hd><b>أقرب أصناف لصورتك</b><span class=sm>دوس «مقارنة» وشوف الصورتين</span></div>${mf.slice(0, 5).map((x, k) => `<div class=ln style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><img src="${e(imgOf(x.row))}" style="width:56px;height:56px;object-fit:contain;background:#fff;border-radius:10px;border:1px solid var(--line)"><div style="flex:1;min-width:0"><b style="font-size:14px">${e(x.row.name_ar || x.row.name_en || '')}</b><div class=sm style="font-size:11px">ثقة ${x.conf}% · ${e(x.why)}</div></div><button class="btn ${k === 0 ? '' : 'sec'} sm" style="margin:0;padding:8px 12px" data-id="${e(x.id)}" data-why="${e(String(x.why || ''))}" onclick="A.idCmp(this.dataset.id,${x.conf},this.dataset.why)">مقارنة</button></div>`).join('')}<div class=sm style="margin-top:8px">لو مفيش حاجة صح، دوس «مش موجود» ونضيفه صنف جديد.</div><button class="btn sec" style="margin-top:8px" onclick="A.go('#/equip')">مش موجود</button>${ID.ms ? '<div class="sm" style="margin-top:8px">الحساب خد ' + ID.ms + ' ثانية على الموبايل</div>' : ''}</div>`;
  }
  function ident() {
    const L = window.Local; if (L) L.ns('main');
    const c = L ? L.count() : { items: 0, ready: 0, field: 0 }, ok = L && L.downloaded();
    page('المخزن الخارجي', 'صوّر القطعة واصرف أو استلم على طول', `<div class=card><div class=hd><b>${ok ? 'جاهز على الموبايل' : 'تشغيل مرة واحدة'}</b><span class=sm>${ok ? 'بيشتغل بدون نت' : 'محتاج نت أول مرة'}</span></div><div class=sm>${ok ? `متجهز ${c.ready} صنف من ${c.items}، وفيه ${c.field} صورة سجلتها انت.` : 'هننزّل موديل صغير مرة واحدة، وبعد كده كل حاجة على الموبايل بدون نت.'}</div><div class=row style="margin-top:10px">${ok ? `<button class="btn sec" onclick="A.idSync()">جهّز الأصناف</button>` : `<button class=btn id=idldbtn onclick="A.idLoad()">نزّل الموديل</button>`}</div><div class=sm id=idmsg style="margin-top:8px"></div></div><div class=card><b style="font-size:14px">صوّر القطعة</b><div class=sm style="margin:2px 0 8px">يطلّع أقرب أصناف ونسبة الثقة، وانت تأكد.</div><label class="btn" style="display:block;text-align:center;margin:0">صوّر أو اختار صورة<input type=file accept="image/*" capture=environment hidden onchange="A.idShoot(this)"></label></div><div id=idr>${idResHTML()}</div>`, 'items');
    if (L && L.downloaded()) setTimeout(() => { try { L.load().then(() => { const c2 = L.count(); return c2.ready < c2.items ? L.sync() : null; }).catch(() => { }); } catch (x) { } }, 500);
  }
  A.idLoad = () => G(async () => { idMsg(''); btnMsg('idldbtn', 'بنزّل الموديل… 0%'); await window.Local.load(p => btnMsg('idldbtn', 'بنزّل الموديل… ' + (p.pct || 0) + '%')); btnMsg('idldbtn', 'الموديل جاهز ✓'); setTimeout(() => ident(), 900); });
  A.idSync = () => G(async () => { await window.Local.load(); await window.Local.sync(p => idMsg('بجهّز الأصناف… ' + p.done + '/' + p.total)); const c = window.Local.count(); idMsg('اتجهز ' + c.ready + ' صنف ✓'); ident(); });
  A.idShoot = inp => G(async () => {
    const f = inp.files[0]; if (!f) return;
    try { inp.value = ''; } catch (x) { }
    if (window.Local) window.Local.ns(X.exMode ? 'ext' : 'main');
    // الموديل مش منزّل؟ نقوله بدل ما الشاشة تتجمّد وهو بينزّل 150 ميجا في الخلفية
    try { if (window.Local && Local.downloaded && !Local.downloaded()) { H().toast('موديل التعرّف مش منزّل — دوس «نزّل الموديل» في صفحة المخزن الخارجي الأول', 8000); return; } } catch (x) { }
    idMsg('بقرا الصورة…');
    const b = await U.resizeImage(f, 336);
    const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
    await window.Local.load();
    const c0 = window.Local.count(); if (c0.ready < c0.items) await window.Local.sync(p => idMsg('بجهّز الأصناف… ' + p.done + '/' + p.total));
    const t0 = performance.now();
    const q = await window.Local.embedImage(url);
    ID.photo = url; ID.res = window.Local.match(q); ID.ms = Math.round((performance.now() - t0) / 100) / 10; ID.done = null; ID.cmp = null; ID.rej = [];
    const r = document.getElementById('idr'); if (r) r.innerHTML = idResHTML();
    idMsg('');
    if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  A.idCmp = (id, conf, why) => { ID.cmp = { id, conf, why }; const r = document.getElementById('idr'); if (r) r.innerHTML = idResHTML(); };
  A.idCmpBack = () => { ID.cmp = null; const r = document.getElementById('idr'); if (r) r.innerHTML = idResHTML(); };
  A.idNoMatch = () => { if (ID.cmp) ID.rej = (ID.rej || []).concat([ID.cmp.id]); ID.cmp = null; const r = document.getElementById('idr'); if (r) r.innerHTML = idResHTML(); };
  A.idPick = id => G(async () => {
    await window.Local.addPhoto(id, ID.photo);
    ID.done = { id }; ID.res = null;
    const r = document.getElementById('idr'); if (r) r.innerHTML = idResHTML();
    H().toast('اتحفظت ✓');
  });
  A.idGo = (id, type) => {
    if (X.exMode) return exMove(id, type);
    const it = (S().equip || []).find(x => x.id === id); if (!it) return;
    const v = prompt('الكمية: ' + (it.name_ar || it.name_en || ''), '1');
    if (v === null) return;
    const q = +String(v).replace(/[^\d.]/g, '');
    if (!(q > 0)) return H().toast('اكتب كمية صحيحة');
    const y = new Date().getFullYear();
    const L = [{ id: DB.uid(), pr: 'S.B', description: it.name_ar || it.name_en || '', qty: q, meters: '', tons: '', sn: '', pn: '', struck: false, item_id: id }];
    const F = { doc: { id: DB.uid(), isNew: true, doc_type: type, doc_year: y, doc_no: '', sys_no: '', doc_date: U.today(), revision: 1, customer: '', eq_description: '', maintenance_name: '', warehouse_name: '', confirm_name: '', receiver: '', vehicle_no: '', driver: '', vehicle_note: '' }, lines: L, orig: [] };
    F.keep = true; window.Extras.flags = null; S().F = F; ID.res = null; ID.photo = ''; ID.done = null;
    A.go('#/doc/new/' + type);
  };

  // ---------- shelves (الرفوف) ----------
  let PICK = '';
  const shfAll = () => { const s = S(); s.settings = s.settings || {}; s.settings.shelves = s.settings.shelves || {}; return s.settings.shelves; };
  const shfSave = () => DB.saveSettings(S().settings).catch(() => { });
  // حفظ الرفوف: مفيش «اتضاف» غير بعد ما الحفظ ينجح، ولو السيرفر رفض بنرجّع الرفوف زي ما كانت
  const shfSnap = () => JSON.stringify(shfAll());
  const shfUndo = snap => () => { try { const j = JSON.parse(snap), m = shfAll(); Object.keys(m).forEach(k => delete m[k]); Object.assign(m, j); } catch (x) { } };
  const shfCommit = async (okMsg, snap) => {
    try { await DB.saveSettings(S().settings); if (okMsg) H().toast(okMsg); return true; }
    catch (e) { try { if (snap) shfUndo(snap)(); } catch (x) { } H().toast('مش قادر يحفظ الرفوف: ' + String((e && e.message) || e), 8000); return false; }
  };
  const shfItems = code => (((shfAll()[code] || {}).ids) || []).map(id => (S().equip || []).find(i => i.id === id)).filter(Boolean);
  let CART = null;
  const cartOf = () => (CART && CART.lines) ? CART.lines : [];
  A.shQty = (code, id) => {
    const it = (S().equip || []).find(x => x.id === id); if (!it) return;
    if (!CART || CART.code !== code) CART = { code, lines: [] };
    const ex = CART.lines.find(l => l.item_id === id);
    const v = prompt('الكمية: ' + (it.name_ar || it.name_en || ''), ex ? String(ex.qty) : '1');
    if (v === null) return;
    const q = +String(v).replace(/[^\d.]/g, '');
    if (!(q > 0)) { if (ex) CART.lines = CART.lines.filter(l => l.item_id !== id); return shelf(code); }
    if (ex) ex.qty = q; else CART.lines.push({ item_id: id, name: it.name_ar || it.name_en || '', qty: q });
    shelf(code);
  };
  A.shGo = type => G(async () => {
    const lines = cartOf(); if (!lines.length) return H().toast('اختار قطعة واكتب الكمية الأول');
    const y = new Date().getFullYear();
    const L = lines.map(l => { const it = (S().equip || []).find(x => x.id === l.item_id) || {}; return { id: DB.uid(), pr: 'S.B', description: String(it.descr || it.name_en || l.name || ''), qty: l.qty, meters: '', tons: '', sn: '', pn: '', struck: false, item_id: l.item_id }; });
    const F = { doc: { id: DB.uid(), isNew: true, doc_type: type, doc_year: y, doc_no: '', sys_no: '', doc_date: U.today(), revision: 1, customer: '', eq_description: 'رف ' + CART.code, maintenance_name: '', warehouse_name: '', confirm_name: '', receiver: '', vehicle_no: '', driver: '', vehicle_note: '' }, lines: L, orig: [] };
    F.keep = true; window.Extras.flags = null; S().F = F; CART = null;
    A.go('#/doc/new/' + type);
  });
  A.shAdd = async () => { const c = (prompt('كود الرف (مثال: A-1)') || '').trim(); if (!c) return; const snap = shfSnap(); const m = shfAll(); m[c] = m[c] || { ids: [] }; await shfCommit('اتعمل رف ' + c, snap); shelves(); };
  A.shDel = async c => { if (!confirm('تحذف الرف ' + c + '؟')) return; const snap = shfSnap(); delete shfAll()[c]; await shfCommit('اتشال الرف ' + c, snap); shelves(); };
  A.shPick = c => { PICK = c; A.go('#/shapes'); };
  A.shPut = async id => { const m = shfAll(), c = PICK; if (!c || !m[c]) return; const snap = shfSnap(); const a = m[c].ids = m[c].ids || []; if (!a.includes(id)) a.push(id); await shfCommit('اتضاف للرف ' + c, snap); };
  A.shDone = () => { PICK = ''; A.go('#/shelves'); };
  A.shDrop = async (c, id) => { const m = shfAll(); if (!m[c]) return; const snap = shfSnap(); m[c].ids = (m[c].ids || []).filter(x => x !== id); await shfCommit('', snap); shelf(c); };
  A.shPrintOne = c => printLabels([{ code: c, n: 6 }]);
  A.shPrintAll = () => printLabels(Object.keys(shfAll()).map(c => ({ code: c, n: 2 })));
  async function printLabels(list) {
    try { await window.Lib.load('qrcode'); } catch (x) { }
    const one = l => `<div class=lbl><div class=lq>${qrSvg('ERPSHELF:' + encodeURIComponent(l.code), 3)}</div><div class=lt><b>رف ${e(l.code)}</b><span>امسحه يفتح كل اللي في الرف</span></div></div>`;
    const html = `<div class=lbls>${list.map(l => Array(Math.max(1, l.n)).fill(one(l)).join('')).join('')}</div>`;
    return X.showPdf('ملصقات الأرفف.pdf', html);
  }
  function shelfRows(c) {
    const L = shfItems(c), cart = cartOf(), qOf = id => { const x = cart.find(l => l.item_id === id); return x ? x.qty : 0; };
    return L.length ? L.map(i => { const q = qOf(i.id); return `<div class=ln style="display:flex;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:0"><b dir=auto style="font-size:14px">${e(i.name_ar || i.name_en || '')}</b>${i.name_en && i.name_ar ? `<div class=sm dir=ltr style="font-size:11px;opacity:.7">${e(i.name_en)}</div>` : ''}</div>${q ? `<span class=tg style="background:#EAF9F0;color:#15803d;font-weight:700">${q}</span>` : ''}<button class="btn sm" style="margin:0;padding:6px 10px" data-c="${e(c)}" data-id="${e(i.id)}" onclick="event.stopPropagation();A.shQty(this.dataset.c,this.dataset.id)">كمية</button><button class="btn sec sm" style="margin:0;padding:6px 10px" data-c="${e(c)}" data-id="${e(i.id)}" onclick="event.stopPropagation();A.shDrop(this.dataset.c,this.dataset.id)">شيل</button></div>`; }).join('') : '<div class=sm>الرف فاضي. دوس «ضيف أصناف».</div>';
  }
  function shelf(c) {
    const n = cartOf().length;
    page('رف ' + c, shfItems(c).length + ' صنف', `<div class=card>${shelfRows(c)}</div><div class=row style="margin:0 14px 8px"><button class=btn onclick="A.shGo('delivery')">صرف من الرف${n ? ' (' + n + ')' : ''}</button><button class="btn sec" onclick="A.shGo('entry')">استلام للرف</button></div><div class=row style="margin:0 14px 8px"><button class=btn data-c="${e(c)}" onclick="A.shPick(this.dataset.c)">ضيف أصناف</button><button class="btn sec" data-c="${e(c)}" onclick="A.shPrintOne(this.dataset.c)">طبع ملصقات الرف</button></div><div class=card><div class=sm>دوس «كمية» على القطعة اللي بتطلعها، وبعدها «صرف من الرف»: الإذن يفتح مليان بالأصناف والكميات، وانت تدوس حفظ.</div></div>`, 'items');
  }
  function shelves() {
    const m = shfAll(), codes = Object.keys(m);
    const rows = codes.length ? codes.map(c => `<div class=ln style="display:flex;align-items:center;gap:8px;padding:12px 0;border-bottom:1px solid var(--line)" onclick="A.go('#/shelf/${encodeURIComponent(c)}')"><div style="flex:1"><b style="font-size:15px">رف ${e(c)}</b><div class=sm>${m[c].name ? e(m[c].name) + ' · ' : ''}${(m[c].ids || []).length} صنف</div></div><span class=sm>›</span></div>`).join('') : '<div class=sm>لسه مفيش رفوف. اعمل أول رف.</div>';
    page('الرفوف', codes.length + ' رف', `<div class=card><div class=hd><b>الرفوف</b><span class=sm>${codes.length} رف</span></div><div class=sm style="margin:0 0 6px">كل رف ياخد ملصق QR، وأي حد يمسحه يشوف اللي في الرف. الأصناف تختارها بالصور.</div>${rows}</div><div class=row style="margin:0 14px 8px"><button class=btn onclick="A.shAdd()">رف جديد</button></div><div class=row style="margin:0 14px 8px"><button class="btn sec" onclick="A.shAuto()">رتّب تلقائي بالأنواع</button></div>${codes.length ? `<div class=row style="margin:0 14px 8px"><button class="btn sec" onclick="A.shPrintAll()">طبع ملصقات كل الرفوف</button></div>` : ''}`, 'items');
  }

  A.shAuto = () => G(async () => {
    const m = shfAll(), items = shAll();
    const cats = Array.from(new Set(items.map(i => i.category).filter(Boolean)));
    if (!cats.length) return H().toast('مفيش أنواع في الأصناف');
    if (Object.keys(m).length && !confirm('فيه رفوف موجودة. هضيف رفوف بالأنواع من غير ما أمسح الموجود. تمام؟')) return;
    const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const snapSh = shfSnap();
    cats.forEach((c, k) => {
      const code = (L[k] || 'X') + '-1';
      m[code] = m[code] || { ids: [] };
      const ids = m[code].ids = m[code].ids || [];
      items.filter(i => i.category === c).forEach(i => { if (!ids.includes(i.id)) ids.push(i.id); });
      m[code].name = c;
    });
    await shfCommit('اتعمل ' + cats.length + ' رف بالأنواع', snapSh); shelves();
  });
  // ---------- external warehouses (المخازن الخارجية) — independent: own items, own moves ----------
  const EXK = 'sg_ext_moves', EXI = 'sg_ext_items';
  const CLOUD = () => DB && DB.mode === 'cloud';
  const lsGet = k => { try { const a = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(a) ? a : []; } catch (x) { return []; } };
  const lsSet = (k, a) => { try { localStorage.setItem(k, JSON.stringify(a)); } catch (x) { } };
  // v511: أصناف الخارجي بتتحفظ في IndexedDB كمان — localStorage كان بيترفض في صمت لما المساحة تتملى،
  // فالقايمة أوفلاين كانت بتفضل نسخة قديمة (٢٠-٣٠ صنف) بدل الـ٣٠٠.
  const exSetItems = a => { EXC.items = a; try { DB.kvPut('extitems', JSON.stringify(a)); } catch (x) { } try { lsSet(EXI, a); } catch (x) { } return a; };
  // الأبعاد: من عمود dims لو موجود، وإلا من نص الملاحظة القديم (زي «الابعاد: 2.70 X 2.20 X 5»)
  const DIMS_RX = /([0-9][0-9.,]*\s*[Xx×*]\s*[0-9][0-9.,]*(?:\s*[Xx×*]\s*[0-9][0-9.,]*)?)/;
  const dimsOf = o => {
    try {
      const d = String((o && o.dims) || '').trim();
      if (d) return d;
      const m = DIMS_RX.exec(String((o && o.note) || ''));
      return m ? String(m[1]).replace(/\s+/g, ' ').trim() : '';
    } catch (x) { return ''; }
  };
  // الملاحظة من غير الأبعاد (بعد ما بقت خانة لوحدها) — الكلام التاني بيفضل زي ما هو
  const noteClean = (note, dims) => {
    try {
      let s = String(note || '');
      if (!s) return '';
      const d = String(dims || '').trim();
      if (d) {
        const esc = d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
        try { s = s.replace(new RegExp(esc, 'i'), ' '); } catch (x) { }
      }
      s = s.replace(DIMS_RX, ' ');
      s = s.replace(/ال\s*[اأ]?بعاد\s*[:：]?/g, ' ');
      s = s.replace(/\s*[·•|]\s*(?=[·•|]|$)/g, ' ');
      s = s.replace(/\s{2,}/g, ' ');
      s = s.replace(/^[\s·•\-–—|,،]+|[\s·•\-–—|,،]+$/g, '');
      return s.trim();
    } catch (x) { return String(note || '').trim(); }
  };
  // نص البحث: الاسم والسريال والأبعاد والملاحظات والموديل
  const exHay = o => [o && o.name_ar, o && o.name_en, o && o.category, o && o.descr, o && o.function_text, o && o.serial, o && o.model, o && o.job_no, o && o.note, dimsOf(o)].filter(Boolean).join(' ');
  // بنبدأ من اللي محفوظ على الموبايل على طول — عشان الصفحة ما تعلّقش على «بيحمّل الأصناف» لو السيرفر اتأخر
  let EXC = { items: lsGet(EXI), moves: lsGet(EXK), loading: false };
  // سبب فشل قراءة الخارجي: بنحفظه وبنقوله لمحمد مرة واحدة بدل السكوت (بترجع تاني بس بعد ما قراءة تنجح)
  const exNote = (msg, flag) => {
    try {
      if (sessionStorage.getItem(flag) === '1') return;
      sessionStorage.setItem(flag, '1');
      H().toast(msg, 7000);
    } catch (e) { }
  };
  const exFail = x => {
    try {
      EXC.err = String((x && x.message) || x || '');
      try { DB.lastErr = x; localStorage.setItem('sg_exlast', EXC.err); } catch (e) { }
      exNote('الخارجي مش قادر يقرا من السيرفر: ' + EXC.err.slice(0, 90), 'sg_exerr');
    } catch (e) { }
  };
  // سلة الإذن: البنود اللي اتأكدت بتتجمع هنا لحد ما يعمل إذن واحد بكلهم
  const EXCART = 'sg_ext_cart';
  const exCart = () => { try { const a = JSON.parse(localStorage.getItem(EXCART) || '[]'); return Array.isArray(a) ? a : []; } catch (x) { return []; } };
  const exCartSet = a => { try { localStorage.setItem(EXCART, JSON.stringify(a)); } catch (x) { } };
  X.exCart = exCart;
  // نوع الإذن بيتختار الأول (دخول/صرف) وكل البنود بتتجمع عليه
  const EXDIRK = 'sg_ext_dir';
  const exDir = () => (localStorage.getItem(EXDIRK) === 'delivery' ? 'delivery' : 'entry');
  const exDirSet = t => { try { localStorage.setItem(EXDIRK, t === 'delivery' ? 'delivery' : 'entry'); } catch (x) { } };
  A.exDir = t => { exDirSet(t); const y = window.scrollY || 0; H().toast(t === 'delivery' ? 'الإذن: خروج' : 'الإذن: دخول'); extPage(); const back = () => { try { window.scrollTo(0, y); } catch (x) { } }; requestAnimationFrame(back); setTimeout(back, 60); setTimeout(back, 200); };
  A.exPerm = () => { X.exPermOpen = !X.exPermOpen; const y = window.scrollY || 0; extPage(); const back = () => { try { window.scrollTo(0, y); } catch (x) { } }; requestAnimationFrame(back); setTimeout(back, 60); };
  async function exLoadItems() {
    EXC.loading = true;
    if (CLOUD()) {
      try {
        // DB.raw.list: النسخة اللي مش محجوزة على بوابة المزامنة (DB._gate) — عشان القراءة تتنفّذ على طول
        const a = await (DB.raw && DB.raw.list ? DB.raw.list : DB.list)('ext_items');
        EXC.err = '';
        // نجحت القراءة: نصفّر علامة الرسالة عشان لو حصل فشل جديد يقول تاني مرة واحدة
        try { sessionStorage.removeItem('sg_exerr'); sessionStorage.removeItem('sg_exempty'); } catch (e) { }
        // ما نمسحش النسخة اللي على الموبايل لو السيرفر رجّع فاضي أو وقع (كانت الأصناف بتختفي وتظهر «مفيش أصناف»)
        const loc = lsGet(EXI);
        // رجعت فاضي من غير خطأ وفيه نسخة محفوظة؟ ده مش طبيعي — نقوله مرة واحدة ونحتفظ بالنسخة
        if (Array.isArray(a) && !a.length && loc.length) exNote('الخارجي: السيرفر رجّع صفر أصناف، و' + loc.length + ' صنف محفوظين على الموبايل. مش هيتحذفوا.', 'sg_exempty');
        if (Array.isArray(a) && (a.length || !loc.length)) { exSetItems(a); } else if (loc.length) { EXC.items = loc; }
        else if (Array.isArray(a)) { exSetItems(a); }
      } catch (x) { exFail(x); }
    }
    if (!EXC.items) { try { const raw = await DB.kvGet('extitems'); if (raw) { const a = JSON.parse(raw); if (Array.isArray(a) && a.length) EXC.items = a; } } catch (x) { } }
    if (!EXC.items) EXC.items = lsGet(EXI);
    EXC.loading = false;
    EXC.loadedAt = Date.now();
    return EXC.items;
  }
  async function exLoadMoves() {
    if (CLOUD()) {
      try {
        const a = await (DB.raw && DB.raw.list ? DB.raw.list : DB.list)('ext_moves');
        const locM = lsGet(EXK);
        if (Array.isArray(a) && (a.length || !locM.length)) { EXC.moves = a; lsSet(EXK, a.slice(0, 500)); } else if (locM.length) { EXC.moves = locM; }
      } catch (x) { exFail(x); }
    }
    if (!EXC.moves) EXC.moves = lsGet(EXK);
    return EXC.moves;
  }
  // v511: لو الذاكرة فاضية، نقرأ من كاش الجداول (IndexedDB) قبل نسخة localStorage القديمة
  const exItems = () => {
    let best = EXC.items || [];
    try { const c = (window.DB && DB.cache) ? (DB.cache('ext_items') || []) : []; if (c.length > best.length) { best = c; EXC.items = c; } } catch (x) { }
    if (best.length) return best;
    return lsGet(EXI);
  };
  const exMoves = () => EXC.moves || lsGet(EXK);
  // مواقع المخزن الخارجي: نسر 1/2/3 + أي موقع يضيفه بنفسه + أي موقع متسجل على صنف
  const extSiteMap = () => ((S().settings || {}).extSiteMap) || {};
  const extSiteOf = it => String((it && (it.site || extSiteMap()[it.id])) || '').replace(/\s+/g, ' ').trim();
  const exSiteNames = () => {
    const seen = {}, out = [];
    const add = n => { n = String(n || '').replace(/\s+/g, ' ').trim(); if (!n || seen[n]) return; seen[n] = 1; out.push(n); };
    try { if (seedOn()) EXT_SITES.forEach(add); } catch (x) { }
    (((S().settings || {}).extSites) || []).forEach(add);
    (exItems() || []).forEach(it => add(extSiteOf(it)));
    // ترتيب طبيعي: نسر 1، نسر 2، نسر 3... مش حسب ترتيب الحفظ
    try { out.sort((a, b) => a.localeCompare(b, 'ar', { numeric: true, sensitivity: 'base' })); } catch (x) { }
    return out;
  };
  const exSiteItems = nm => (exItems() || []).filter(it => extSiteOf(it) === nm);
  // أقسام موقع: من معدات نسر + من المعدات المضافة
  const exSiteCats = nm => {
    const out = [], seen = {};
    const add = c => { c = String(c || '').trim(); if (!c || seen[c]) return; seen[c] = 1; out.push(c); };
    try { EXT_SEED.forEach(x => { if (x.site === nm) add(x.cat); }); } catch (x) { }
    exSiteItems(nm).forEach(it => add(it.category));
    return out;
  };
  // تعديل معدات نسر المدمجة — بيتحفظ في الإعدادات (من غير أي SQL)
  const seedOvAll = () => ((S().settings || {}).extSeed) || {};
  const seedOv = key => seedOvAll()[key] || {};
  const seedKeyOf = (site, i) => site + '#' + i;
  const seedVal = (x, key) => {
    const o = seedOv(key);
    return {
      name: o.name ? o.name : x.name,
      serial: (o.serial !== undefined && o.serial !== null) ? o.serial : x.sn,
      qty: (o.qty !== undefined && o.qty !== null && o.qty !== '') ? o.qty : x.qty,
      descr: o.descr || '',
      photo: o.photo || '',
      model: (o.model !== undefined && o.model !== null && o.model !== '') ? o.model : (x.model || ''),
      note: (o.note !== undefined && o.note !== null) ? o.note : (x.note || ''),
      dims: o.dims || '',
      job: (o.job !== undefined && o.job !== null) ? o.job : (x.job || ''),
      cat: x.cat || ''
    };
  };
  const seedSave = (key, patch) => {
    const st = S().settings || {};
    st.extSeed = st.extSeed || {};
    st.extSeed[key] = Object.assign({}, st.extSeed[key] || {}, patch);
    try { DB.saveSettings(st).catch(() => { }); } catch (x) { }
  };
  // نقل معدات نسر (251) لقاعدة البيانات مرة واحدة — بعد ما الأعمدة تتضاف
  const seedMigrated = () => !!((S().settings || {}).seedMigrated);
  const seedOn = () => !seedMigrated();
  let SEED_MIGRATING = false;
  async function seedMigrate(silent) {
    if (seedMigrated() || SEED_MIGRATING || !CLOUD()) return;
    SEED_MIGRATING = true;
    try {
      const cur = await DB.list('ext_items');
      const have = new Set((cur || []).map(x => x && x.seed_key).filter(Boolean));
      const todo = [];
      EXT_SEED.forEach((x, i) => { const k = x.site + '#' + i; if (!have.has(k)) todo.push({ k: k, x: x }); });
      if (!todo.length) { const st0 = S().settings || {}; st0.seedMigrated = 1; try { DB.saveSettings(st0).catch(() => { }); } catch (x) { } return; }
      if (!silent) H().toast('جارٍ نقل ' + todo.length + ' معدة لقاعدة البيانات…');
      let n = 0;
      for (let i = 0; i < todo.length; i += 25) {
        const batch = todo.slice(i, i + 25).map(o => ({
          id: (o.newId = DB.uid()), name_ar: o.x.name, name_en: '', category: o.x.cat || '',
          descr: '', img_thumb: '', site: o.x.site, serial: o.x.sn || '',
          model: o.x.model || '', note: o.x.note || '', job_no: o.x.job || '', seed_key: o.k
        }));
        await DB.saveMany('ext_items', batch);
        n += batch.length;
        if (!silent) H().toast('اتنقل ' + n + ' من ' + todo.length);
      }
      // الأعداد الأولية كحركة دخول
      let mvBad = 0;
      for (const o of todo) {
        const q = +o.x.qty || 0;
        if (q >= 1) {
          const mv = { id: DB.uid(), item_id: o.newId, name: o.x.name, type: 'entry', qty: q, moved_on: U.today(), ts: Date.now(), note: 'رصيد ابتدائي' };
          try { await DB.save('ext_moves', mv); }
          catch (x) { mvBad++; try { DB.queueSave('ext_moves', mv); } catch (e2) { } }
        }
      }
      const st = S().settings || {};
      // الفلاج بيتسجّل بس لو كل الأعداد نجحت — لو فيه فشل بيفضل مفتوح ويترجع في الفتحة الجاية
      if (!mvBad) st.seedMigrated = 1;
      try { await DB.saveSettings(st); } catch (x) { }
      H().toast(mvBad ? ('اتنقل ' + todo.length + ' معدة، بس ' + mvBad + ' عدد ما اتسجلش — هيتحاول تاني') : ('خلص النقل: ' + todo.length + ' معدة بقت في الداتابيز ✓'), mvBad ? 8000 : 5000);
      try { await exLoadItems(); } catch (x) { }
      try { extPage(); } catch (x) { }
    } catch (e) {
      const m = String((e && e.message) || e || '');
      H().toast('النقل وقف: ' + m.slice(0, 90), 8000);
    } finally { SEED_MIGRATING = false; }
  }
  X.seedMigrate = () => seedMigrate(false);
  // اتقفل: الرصيد الافتتاحي بقى في ext_items.qty_sheet — ممنوع أي حركة استلام افتتاحية
  const seedQtyFixed = () => true;
  async function seedQtyRepair() {
    if (!seedMigrated() || seedQtyFixed() || !CLOUD()) return;
    try {
      const items = (await DB.list('ext_items')) || [];
      const moves = (await DB.list('ext_moves')) || [];
      const has = {}; moves.forEach(m => { if (m && m.item_id) has[m.item_id] = 1; });
      let n = 0;
      for (const it of items) {
        if (!it || !it.seed_key || has[it.id]) continue;
        let q = 1;
        try {
          const idx = EXT_SEED.findIndex((x, i) => x.site + '#' + i === it.seed_key);
          if (idx >= 0) q = +EXT_SEED[idx].qty || 1;
        } catch (x) { }
        const mv = { id: DB.uid(), item_id: it.id, name: it.name_ar, type: 'entry', qty: q, moved_on: U.today(), ts: Date.now(), note: 'رصيد ابتدائي' };
        try { await DB.save('ext_moves', mv); n++; } catch (x) { }
      }
      const st = S().settings || {}; st.seedQtyFixed = 1;
      try { DB.saveSettings(st).catch(() => { }); } catch (x) { }
      if (n) { H().toast('اتصلح رصيد ' + n + ' معدة ✓', 5000); try { await exLoadMoves(); } catch (x) { } try { extPage(); } catch (x) { } }
    } catch (e) { }
  }
  X.seedQtyRepair = () => seedQtyRepair();
  // تصليح مرة واحدة: أي صنف عنده حركات بس مفيهوش أي استلام → يتعمله رصيد ابتدائي من الشيت
  // من غير أي حقل note (ده اللي كان بيخلي الإدخال يفشل في صمت)
  const seedOpenFixed = () => true; // اتقفل: ممنوع حركة استلام افتتاحية
  async function seedOpenRepair() {
    if (!seedMigrated() || seedOpenFixed() || !CLOUD()) return;
    try {
      const items = (await DB.list('ext_items')) || [];
      const moves = (await DB.list('ext_moves')) || [];
      const hasEntry = {}, hasAny = {};
      moves.forEach(m => { if (!m || !m.item_id) return; hasAny[m.item_id] = 1; if (m.type === 'entry') hasEntry[m.item_id] = 1; });
      let n = 0, bad = 0;
      for (const it of items) {
        if (!it || !it.seed_key || !hasAny[it.id] || hasEntry[it.id]) continue;
        const q = seedQtyOf(it.seed_key);
        if (!(q > 0)) continue;
        const mv = { id: DB.uid(), item_id: it.id, name: it.name_ar, type: 'entry', qty: q, moved_on: U.today(), ts: Date.now() };
        try { await DB.save('ext_moves', mv); n++; } catch (x) { bad++; }
      }
      const st = S().settings || {};
      // الفلاج بيتسجّل بس لو كل الإدخالات نجحت — لو فيه أي فشل بنحاول تاني في الفتحة الجاية
      if (!bad) st.seedOpenFixed = 1;
      try { DB.saveSettings(st).catch(() => { }); } catch (x) { }
      if (n || bad) {
        H().toast(bad ? ('اتصلح رصيد ' + n + ' صنف، وفشل ' + bad) : ('اتصلح رصيد ' + n + ' صنف ✓'), 5000);
        if (n) { try { await exLoadMoves(); } catch (x) { } try { extPage(); } catch (x) { } }
      }
    } catch (e) { }
  }
  X.seedOpenRepair = () => seedOpenRepair();
  const seedWarm = keys => {
    const rows = keys.map(k => { const p = seedOv(k).photo; return p ? { photo_path: p } : null; }).filter(Boolean);
    if (!rows.length) return;
    setTimeout(() => { try { if (DB.warmPhotos) DB.warmPhotos(rows, 'photo_path'); } catch (x) { } }, 80);
  };
  X.extItems = exItems;
  X.loadItems = () => exLoadItems(); // v512: app.js بينادي التحميل لما القايمة تبقى فاضية
  X.extLoaded = () => !!EXC.loadedAt; // v512: هل اتحمّلت من السيرفر في الفتحة دي؟
  X.exMode = false;
  let EXF = { img: '' };

  let QS = null;
  // شيت الكمية: استلام أو صرف، برقم كبير وأزرار + و −
  function exQtySheet(id, type, qty) {
    const it = (exItems() || []).find(x => x.id === id); if (!it) return;
    QS = { id: id, type: (type === 'delivery' ? 'delivery' : 'entry'), q: Math.max(1, Math.min(99999, parseInt(qty, 10) || 1)) };
    const nm = it.name_ar || it.name_en || '';
    const net = exStock(id);
    const ph = it.photo_path ? `<img class=ph data-p="${e(it.photo_path)}" style="width:54px;height:54px;object-fit:contain;background:#fff;border-radius:12px;border:1px solid var(--line)">`
      : it.img_thumb ? `<img src="${e(it.img_thumb)}" style="width:54px;height:54px;object-fit:contain;background:#fff;border-radius:12px;border:1px solid var(--line)">` : '';
    const o = document.createElement('div'); o.className = 'qsh';
    o.innerHTML = `<div class=qbox>
      <div class=qhd><b id=exqt>${QS.type === 'delivery' ? 'صرف كمية' : 'استلام كمية'}</b><button class=qx type=button>✕</button></div>
      <div class=qrow>${ph}<div style="flex:1;min-width:0"><b style="font-size:15px">${e(nm)}</b><div class=sm style="font-size:12px;margin-top:3px">الرصيد الحالي <b style="font-size:14px">${net}</b></div></div></div>
      <div class=qseg id=exqseg><button type=button data-t=entry class="${QS.type === 'entry' ? 'on' : ''}">استلام +</button><button type=button data-t=delivery class="${QS.type === 'delivery' ? 'on' : ''}">صرف −</button></div>
      <div class=qstp><button type=button id=exqminus>−</button><input id=exq inputmode=numeric enterkeyhint=done value="1"><button type=button id=exqplus>+</button></div>
      <div class=qchips>${[1, 5, 10, 20].map(n => `<span class=chip data-n="${n}">${n}</span>`).join('')}</div>
      <button class=btn type=button id=exqok>حفظ الاستلام</button>
    </div>`;
    o.addEventListener('click', ev => { if (ev.target === o) o.remove(); });
    o.querySelector('.qx').onclick = () => o.remove();
    const seg = o.querySelector('#exqseg'), inp = o.querySelector('#exq'), ok = o.querySelector('#exqok'), ttl = o.querySelector('#exqt');
    const paint = () => {
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === QS.type));
      ttl.textContent = QS.type === 'delivery' ? 'صرف كمية' : 'استلام كمية';
      ok.textContent = QS.type === 'delivery' ? 'حفظ الصرف' : 'حفظ الاستلام';
      inp.value = QS.q;
    };
    seg.querySelectorAll('button').forEach(b => { b.onclick = () => { QS.type = b.dataset.t; paint(); }; });
    o.querySelector('#exqminus').onclick = () => { QS.q = Math.max(1, (+QS.q || 1) - 1); paint(); };
    o.querySelector('#exqplus').onclick = () => { QS.q = Math.min(99999, (+QS.q || 0) + 1); paint(); };
    o.querySelectorAll('.qchips .chip').forEach(c => { c.onclick = () => { QS.q = +c.dataset.n; paint(); }; });
    inp.oninput = () => { const v = +String(inp.value).replace(/[^\d.]/g, ''); QS.q = isFinite(v) ? v : 0; };
    ok.onclick = () => { const i2 = QS.id, t2 = QS.type, q2 = QS.q; o.remove(); G(() => exSaveQty(i2, t2, q2)); };
    document.body.appendChild(o);
    if (window.popFrom) window.popFrom(o);
    try { o.querySelectorAll('img[data-p]').forEach(i => { try { Promise.resolve(DB.photoLocal(i.dataset.p)).then(u => { if (u && i.isConnected) i.src = u; }).catch(() => { }); } catch (x) { } }); } catch (x) { }
    setTimeout(() => { try { inp.focus(); inp.select(); } catch (x) { } }, 80);
  }
  async function exSaveQty(id, type, q) {
    const it = (exItems() || []).find(x => x.id === id); if (!it) return;
    const nm = it.name_ar || it.name_en || '';
    q = +q;
    if (!(q > 0)) return H().toast('اكتب كمية صحيحة');
    // مفيش خروج من غير رصيد: مينفعش تصرف أكتر من المتاح في الخارجي
    if (type === 'delivery') { const have = exStock(id); if (q > have) return H().toast('المتاح في الخارجي ' + have + ' بس — اعمل استلام الأول', 6000); }
    const row = { id: DB.uid(), item_id: id, name: nm, type: type, qty: q, moved_on: U.today(), ts: Date.now() };
    if (CLOUD()) { try { await DB.save('ext_moves', row); } catch (x) { H().toast('مش قادر يحفظ: ' + String((x && x.message) || x), 8000); return; } }
    else { const a = lsGet(EXK); a.unshift(row); lsSet(EXK, a.slice(0, 500)); }
    EXC.moves = [row].concat(EXC.moves || []); EXC.hydrated = true;
    const cart = exCart();
    cart.push({ id: DB.uid(), item_id: id, name: nm, type: type, qty: q, moved_on: row.moved_on, move_id: row.id });
    exCartSet(cart);
    X.exMode = false; ID.res = null; ID.done = null; ID.photo = '';
    H().toast((type === 'delivery' ? 'صرف ' : 'استلام ') + q + ' ✓ (' + cart.length + ' بند في الإذن)');
    const h = location.hash || '';
    if (h.indexOf('#/ext/item/') === 0) exItemPage(id); else extPage();
  }
  async function exMove(id, type) { exQtySheet(id, type || exDir()); }
  const exMvDate = m => { const d = String(m.moved_on || ''); const p = d.split('-'); return (p.length === 3 && p[0].length === 4) ? (p[2] + '-' + p[1] + '-' + p[0]) : d; };
  const exMvTime = m => { try { const d = new Date(m.ts || 0); if (!isFinite(d) || !m.ts) return ''; const p2 = n => (n < 10 ? '0' + n : '' + n), hh = d.getHours() % 12 || 12; return hh + ':' + p2(d.getMinutes()) + (d.getHours() < 12 ? ' ص' : ' م'); } catch (x) { return ''; } };
  const exMvSerial = m => {
    if (m.serial) return String(m.serial);
    const it = (exItems() || []).find(x => x.id === m.item_id);
    return it && (it.serial || it.sn) ? String(it.serial || it.sn) : '';
  };
  function exMvCard(m) {
    const it = (exItems() || []).find(x => x.id === m.item_id) || {};
    const out = m.type === 'delivery', sn = exMvSerial(m), tm = exMvTime(m);
    const row = (k, v) => v ? `<div class=ln style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--line)"><span class=sm style="font-size:12px">${k}</span><b style="font-size:13px;text-align:left" dir=auto>${e(String(v))}</b></div>` : '';
    return `<div class=card style="margin-top:10px;border-color:#0F1B2D">
      <div class=hd><b>حركة ${out ? 'خروج' : 'دخول'}</b><span class=sm style="cursor:pointer" onclick="A.exMv('')">إغلاق ✕</span></div>
      <div style="display:flex;gap:12px;align-items:center;margin:6px 0 4px">
        ${it.photo_path ? `<img class=ph data-p="${e(it.photo_path)}" onclick="A.exImg(this.src)" style="width:64px;height:64px;object-fit:contain;background:#fff;border-radius:12px;border:1px solid var(--line);cursor:zoom-in">` : it.img_thumb ? `<img src="${e(it.img_thumb)}" onclick="A.exImg(this.src)" style="width:64px;height:64px;object-fit:contain;background:#fff;border-radius:12px;border:1px solid var(--line);cursor:zoom-in">` : ''}
        <div style="flex:1;min-width:0"><b style="font-size:15px">${e(m.name || it.name_ar || '')}</b>
        <div class=sm style="font-size:12px;margin-top:2px">${out ? 'صرف من المخزن الخارجي' : 'استلام في المخزن الخارجي'}${it.category ? ' · ' + e(it.category) : ''}</div></div>
      </div>
      ${row('الكمية', m.qty)}
      ${row('السريال', sn)}
      ${row('التاريخ', exMvDate(m))}
      ${row('الساعة', tm)}
      ${row('رقم الحركة', String(m.id || '').slice(-6))}
      ${sn ? '' : '<div class=sm style="margin-top:8px">الصنف ده مش مسجّل عليه سريال. لو عايز السريال يتسجل مع كل حركة، قولي وأعمله.</div>'}
    </div>`;
  }
  function exMvRow(m) {
    const out = m.type === 'delivery', on = m.id === X.exMvOpen, sn = exMvSerial(m);
    const line = `<div class=ln onclick="A.exMv('${m.id}')" style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer;${on ? 'background:#F5F8FC;border-radius:10px;padding:10px 8px' : ''}"><div style="flex:1;min-width:0"><b style="font-size:14px">${e(m.name || '')}</b><div class=sm style="font-size:11px">كمية ${e(String(m.qty))} · ${e(exMvDate(m))}${sn ? ' · سريال ' + e(sn) : ''}</div></div><span style="font-size:12px;font-weight:800;line-height:1;padding:7px 12px;border-radius:10px;font-family:inherit;background:${out ? '#FFF1E0' : '#EAF9F0'};color:${out ? '#8A5A00' : '#1B7A45'}">${out ? 'صرف' : 'استلام'}</span><span style="font-size:16px;color:#9AA6B2;line-height:1">‹</span></div>`;
    return on ? line + exMvCard(m) : line;
  }
  function exRows() {
    const mv = exMoves();
    if (!mv.length) return `<div class=sm style="padding:10px 0">مفيش حركات لسه. أول ما تصرف أو تستلم حاجة من المخزن الخارجي هتظهر هنا.</div>`;
    return mv.slice(0, 40).map(exMvRow).join('');
  }
  function exMvList(kind) {
    const all = exMoves(), td = U.today();
    if (kind === 'out') return all.filter(m => m.type === 'delivery' && m.moved_on === td);
    if (kind === 'in') return all.filter(m => m.type === 'entry' && m.moved_on === td);
    return all;
  }
  function exMovesPage(kind) {
    X.exMvKind = kind || 'all';
    const mv = exMvList(X.exMvKind);
    const ttl = X.exMvKind === 'out' ? 'صرف النهاردة' : X.exMvKind === 'in' ? 'استلام النهاردة' : 'كل الحركات';
    const sub = mv.length ? mv.length + ' حركة' : 'مفيش حركات';
    const body = mv.length ? mv.slice(0, 200).map(exMvRow).join('') : `<div class=sm style="padding:8px 0">${X.exMvKind === 'all' ? 'لسه مفيش حركات. أول ما تصرف أو تستلم حاجة من المخزن الخارجي هتظهر هنا.' : 'مفيش حركات من النوع ده النهاردة.'}</div>`;
    page(ttl, sub, `<div style="padding:2px 16px 6px"><span class=chip onclick="A.go('#/ext')">‹ رجوع</span></div><div class=card>${body}</div><div style="height:110px"></div>`, 'ext');
    if (!EXC.movesLoaded && CLOUD()) exLoadMoves().then(() => { if ((location.hash || '').indexOf('#/ext/moves') === 0) exMovesPage(X.exMvKind); });
  }
  A.exMv = id => {
    X.exMvOpen = id || '';
    const y = window.scrollY || 0;
    if (X.exMvKind) exMovesPage(X.exMvKind); else extPage();
    const back = () => { try { window.scrollTo(0, y); } catch (x) { } };
    requestAnimationFrame(back); setTimeout(back, 60); setTimeout(back, 200);
  };
  A.exImg = src => {
    if (!src) return;
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(15,27,45,.94);display:flex;align-items:center;justify-content:center;padding:14px';
    d.innerHTML = `<img src="${src}" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:14px;background:#fff">
      <div style="position:absolute;top:calc(14px + var(--sbh,0px));left:50%;transform:translateX(-50%);color:#fff;font:600 13px/1 inherit;background:rgba(255,255,255,.14);padding:9px 16px;border-radius:12px">إغلاق ✕</div>`;
    d.onclick = () => d.remove();
    document.body.appendChild(d);
  };
  function exCartCard() {
    const cart = exCart();
    if (!cart.length) return `<div class=card><div class=hd><b>سلة الإذن</b><span class=sm>فاضية</span></div><div class=sm>كل بند تأكده بيتضاف هنا، ولما تخلص دوس «عمل إذن» فيطلع إذن واحد بكل البنود.</div></div>`;
    const inN = cart.filter(c => c.type === 'entry').length, outN = cart.length - inN;
    const rows = cart.map((c, i) => `<div class=ln style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:0"><b style="font-size:14px">${e(c.name || '')}</b><div class=sm style="font-size:11px">كمية ${e(String(c.qty))}</div></div><span style="font-size:12px;font-weight:800;line-height:1;padding:7px 12px;border-radius:10px;font-family:inherit;background:${c.type === 'delivery' ? '#FFF1E0' : '#EAF9F0'};color:${c.type === 'delivery' ? '#8A5A00' : '#1B7A45'}">${c.type === 'delivery' ? 'خروج' : 'دخول'}</span><button style="margin:0;border:0;cursor:pointer;font-size:12px;font-weight:800;line-height:1;padding:7px 12px;border-radius:10px;font-family:inherit;color:#D32F2F;background:#FDECEC" onclick="A.exCartDel(${i})">حذف</button></div>`).join('');
    return `<div class=card><div class=hd><b>سلة الإذن</b><span class=sm>${cart.length} بند</span></div><div style="max-height:260px;overflow:auto">${rows}</div>${EXASK ? `<div class=sm style="margin:10px 0 6px;font-weight:800">الإذن ده يطلع دخول ولا خروج؟</div><div class=row><button class=btn onclick="A.exMakeDoc('entry')">إذن دخول</button><button class=btn onclick="A.exMakeDoc('delivery')">إذن خروج</button></div><div class=row style="margin-top:8px"><button class="btn sec" onclick="A.exMakeAskCancel()">إلغاء</button></div>` : `<button class=btn style="margin-top:10px" onclick="A.exMakeAsk()">عمل إذن</button>`}${(inN && outN) ? '<div class=sm style="margin-top:8px">السلة فيها دخول وخروج — الإذن بيتعمل لنوع واحد، فشيل البنود الزيادة أو اعمل إذنين.</div>' : ''}</div>`;
  }
  A.exCartDel = i => G(async () => { const a = exCart(); a.splice(i, 1); exCartSet(a); extPage(); });
  let EXASK = false;
  A.exMakeAsk = () => { EXASK = true; extPage(); };
  A.exMakeAskCancel = () => { EXASK = false; extPage(); };
  A.exMakeDoc = t => G(async () => {
    const cart = exCart();
    EXASK = false;
    if (!cart.length) { extPage(); return H().toast('السلة فاضية'); }
    const type = (t === 'delivery' || t === 'entry') ? t : exDir(), y = new Date().getFullYear();
    exDirSet(type);
    // لو غيّر النوع في الآخر، حركات السجل بتتظبط على نفس النوع عشان مفيش تعارض
    if (CLOUD()) {
      for (const c of cart) {
        if (!c.move_id) continue;
        const mv = (EXC.moves || []).find(m => m.id === c.move_id);
        if (!mv || mv.type === type) continue;
        mv.type = type;
        try { await DB.save('ext_moves', Object.assign({}, mv, { type })); } catch (x) { }
      }
    } else {
      const a = lsGet(EXK).map(m => { const c = cart.find(x => x.move_id === m.id); return c ? Object.assign({}, m, { type }) : m; });
      lsSet(EXK, a);
    }
    const L = cart.map(c => { const it = (exItems() || []).find(x => x.id === c.item_id) || {}; return { id: DB.uid(), pr: 'S.B', description: (it.descr || c.name), qty: c.qty, meters: '', tons: '', sn: (it.serial || it.sn || ''), pn: '', struck: false, item_id: c.item_id }; });
    const F = { doc: { id: DB.uid(), isNew: true, doc_type: type, doc_year: y, doc_no: '', sys_no: '', doc_date: U.today(), revision: 1, customer: '', eq_description: '', maintenance_name: '', warehouse_name: 'المخزن الخارجي', confirm_name: '', receiver: '', vehicle_no: '', driver: '', vehicle_note: '' }, lines: L, orig: [] };
    F.keep = true; window.Extras.flags = null; S().F = F; ID.res = null; ID.photo = ''; ID.done = null;
    exCartSet([]);
    A.go('#/doc/new/' + type);
  });
  // معدات المواقع الخارجية (نسر 1/2/3) — من ملفات الإكسل اللي محمد بعتها
  const EXT_SEED = [{"site":"نسر 1","cat":"","name":"AMINE FLASH TANK INLET GAS","sn":"V403-607","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"LBG","sn":"MT-234-1","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"TOWER","sn":"01-1037-1","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"TOWER","sn":"591910","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"TOWER","sn":"2847","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"TOWER","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"TOWER","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"AirCOOLER HEATE EX-changers","sn":"00B435","model":"F38-129-2","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"Air-x-changers","sn":"","model":"1562","note":"","qty":1,"job":"061326"},{"site":"نسر 1","cat":"","name":"Air-x-changers","sn":"","model":"1562","note":"","qty":1,"job":"061327"},{"site":"نسر 1","cat":"","name":"Air cooled heat-x-changers","sn":"","model":"H-12-22","note":"","qty":1,"job":"W145"},{"site":"نسر 1","cat":"","name":"Air cooled heat-x-changers","sn":"","model":"H-12-22","note":"","qty":1,"job":"W146"},{"site":"نسر 1","cat":"","name":"Cooler","sn":"R-8672-1-A","model":"","note":"Weight2: 35 ton · NOTE:","qty":1,"job":"R-8672-1"},{"site":"نسر 1","cat":"","name":"Cooler","sn":"R-8672-5-A","model":"","note":"Weight2: 35 ton · NOTE:","qty":1,"job":"R-8672-5"},{"site":"نسر 1","cat":"","name":"Cooler","sn":"160641","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"Cooler","sn":"160642","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"Cooler (CHART)","sn":"11218A","model":"1-HF144-3-60","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"Cooler (CHART)","sn":"11218B","model":"1-HF144-3-60","note":"PO:5579","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"HEATER TREATER 120\"X 35'","sn":"HT1203511230010","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"INDIRCT HEATER 60\" X17'","sn":"1794","model":"","note":"","qty":1,"job":""},{"site":"نسر 1","cat":"","name":"SEPREATOR 48\" x 10' 1350 psi","sn":"A14212056459201","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Indiect Heater 60x17.60","sn":"IH1056AP0005","model":"","note":"Weight: 7 TON","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Indiect Heater 60x17.60","sn":"IH1056AP0006","model":"","note":"Weight: 7 TON","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Indiect Heater 72x30","sn":"H2160K00004","model":"","note":"Weight: 15 TON","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler","sn":"ARC1X20001","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler 8 FAN","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler 8 FAN","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler 8 FAN","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler 3 FAN Gyam","sn":"82-141-0101","model":"","note":"TYPE:EC-600-3-94","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler Rand","sn":"","model":"J332","note":"Mode:H8412","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler Heat Exchangers Smithco","sn":"10B298","model":"","note":"Mode:F12-91-1","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler Heat Exchangers Smithco","sn":"00B436","model":"","note":"Weight: 20 ton","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler Tiger","sn":"150772","model":"","note":"Weight: 20 ton","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler Tiger","sn":"150774","model":"","note":"Weight: 20 ton","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler Tiger","sn":"131140","model":"","note":"Weight: 20 ton","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler Tiger","sn":"110445","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air cooler BALTIMORE 2PART","sn":"990421H","model":"","note":"Mode:VXC680DR","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air coil Frick( york) 1765RPM 2 Part top+Bottom","sn":"54969-100","model":"","note":"Mode:LP4L- 495RH","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Air Reciver tank 12\"x X6 FT","sn":"ARTH120X60725027","model":"","note":"1500PSI","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Sep Vertical 48\"x10 125 psi","sn":"240001","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Cooler Gea 145DM³ 8 FAN","sn":"552/15560702.B","model":"","note":"Weight: 7 TON","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Cooler Gea 145DM³ 8 FAN","sn":"552/15560702.A","model":"","note":"Weight: 7 TON","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw MAYCOM","sn":"CT-OS-BUY","model":"","note":"Weight: 6.5TON · NOTE: TYPE:HS7530.200","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw GYAM","sn":"92005131","model":"","note":"Weight: 8.5TON · NOTE: TYPE:GSL180-26","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Frick","sn":"TDSH283L0005HR","model":"","note":"Weight: 15TON · NOTE: R717","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Frick","sn":"TDSH283L113H","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Frick 3600RPM","sn":"SGC28210051","model":"","note":"Weight: 9TON · NOTE: R290","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Frick","sn":"TDSH283L1115H","model":"","note":"Weight: 15TON · NOTE: R22+NH3","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Howden","sn":"MK1WRV255/16526/163","model":"","note":"Weight: 11 TON · NOTE: 52787128","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Mycom With out HEAD+Motor","sn":"ST/OS/AEB1590L.T","model":"","note":"Weight: 3 TON · NOTE: TYPE:HS7530/C","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Mycom","sn":"FY/0S/AVY","model":"","note":"Weight: 9.5TON · NOTE: TYPE:HS1004025C","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Mycom","sn":"FY/0S/AVV","model":"","note":"Weight: 9.5TON · NOTE: TYPE:HS1004025C","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Mycom","sn":"2021313","model":"","note":"Weight: 55TON · NOTE: Mode:N201C051","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Mycom","sn":"2021860","model":"","note":"Weight: 6.5 TON · NOTE: Mode:2016LSC-51","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Mycom With out Motor","sn":"2521230","model":"","note":"Weight: 6.5 TON · NOTE: Mode:F2520LMC2-51","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Compressor Screw Mycom With out Motor","sn":"2521229","model":"","note":"Weight: 6.5 TON · NOTE: Mode:F2520LMC2-51","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Filteration and Sepretion FF-8-S32-L1526","sn":"409513","model":"","note":"Weight: 6.5 TON · NOTE: MN:2275-3335","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Filteration and Sepretion FF-8-S32-L1526","sn":"409514","model":"","note":"Weight: 6.5 TON · NOTE: MN:2275-3335","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Filteration and Sepretion FF-8-S32-L1526","sn":"409515","model":"","note":"Weight: 6.5 TON · NOTE: MN:2275-3335","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Regeneration Gas Heater","sn":"59030","model":"","note":"Weight: 19 Ton","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Regeneration Gas Heater","sn":"1984","model":"","note":"Weight: 7 TON","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Boltimore Air Coil","sn":"H050383","model":"","note":"Mode:CXV297R","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Boltimore Air Coil","sn":"H050382","model":"","note":"Mode:Ped-c100","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Boltimore Air Coil","sn":"880546H","model":"","note":"Mode:FX1133","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Boltimore Air Coil","sn":"H050381","model":"","note":"Mode:CXV297R","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Boltimore Air Coil","sn":"920966H","model":"","note":"Mode:XC450R","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Cooling tower475 M³","sn":"CT0001","model":"","note":"Weight: 10TON","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Cooling tower","sn":"CT0D02","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Cooling tower","sn":"CT0D03","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"STRAINER MY RiAD 6\" #150","sn":"C411071 JC2","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"STRAINER MY RiAD 6\" #150","sn":"C411071 JC5","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"STRAINER MY RiAD 6\" #150","sn":"C411071 JC10","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"STRAINER MY RiAD 6\" #150","sn":"C411071 JC11","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"STRAINER MY RiAD 6\" #150","sn":"C411071 JC15","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"STRAINER MY RiAD 6\" #150","sn":"C411071 JC16","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"STRAINER MY RiAD 6\" #150","sn":"C411071 JC18","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"STRAINER MY RiAD 6\" #150","sn":"C411071 JC20","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"TOWER FOR LPG","sn":"84849","model":"","note":"Weight: 10TON · NOTE: GAS AMINE SYSTEM","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"TOWER FOR LPG","sn":"84849-2","model":"","note":"Weight: 10TON · NOTE: GAS AMINE SYSTEM","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"AC.2A RAGEN GAS COOLER 480 VAC STARTER","sn":"","model":"","note":"","qty":2,"job":""},{"site":"نسر 3","cat":"","name":"SPELL BACK UNIT","sn":"SBU55DO0005","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"SPELL BACK UNIT","sn":"SBU55JD0001","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"SPELL BACK UNIT","sn":"SBU55JD0003","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"CRAVAN LAB 3 X2.5","sn":"CRV75OD06","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Power cylander Head with piston Rood","sn":"(K-7201-E)*(21250)*(18435)","model":"","note":"FOR COMPRESSOR AJAX","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"Power cylander Head with out piston Rood","sn":"P487","model":"","note":"FOR COMPRESSOR AJAX","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"cout and sealer rotry tube filter (sick)","sn":"","model":"","note":"TYPE:5P53i40","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"engine work station leda Egypt","sn":"PP6003","model":"","note":"50 H.Z","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"(Heat Jacket ) in duction drum heater 25\"x2.4 F.T","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 3","cat":"","name":"(Heat Jacket ) in voltage regulator","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X9","sn":"CRV27000005","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X9","sn":"CRV27000013","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X9","sn":"CRV27000014","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X9","sn":"CRV27000027","model":"","note":"SNAN","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X9","sn":"CRV27000029","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X9","sn":"CRV27000030","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X9","sn":"CRV27000031","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X9","sn":"CRV27000032","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"CARAVAN","name":"CARAVAN 2RM 3X2.5","sn":"CRV750014","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"MANIFOLD","name":"Manifold 4”#300-8sold","sn":"MF300GJ0006","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"MANIFOLD","name":"Manifold 4”#150-9sold","sn":"MF150FJ0005","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"MANIFOLD","name":"Manifold 4”#150-5sold","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"150 QBL0002","model":"","note":"الابعاد: 2.70 X 2.20 X 5","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"","model":"","note":"مفتوح من اعلي · الابعاد: 160 X 2.75 X 5","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"45LM0006","model":"","note":"الابعاد: 150 X 2 X 3","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"35 QBL0002","model":"","note":"الابعاد: 160 X 148 X 195","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"35 LM0003","model":"","note":"الابعاد: 160 X 148 X 192","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"27 LM0002","model":"","note":"الابعاد: 157 X 150 X 165","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"27 LM0003","model":"","note":"الابعاد: 157 X 150 X 165","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"27 M0003","model":"","note":"الابعاد: 157 X 150 X 165","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"27LM0001","model":"","note":"الابعاد: 152 X 152 X 198","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"1000PPLS","model":"","note":"الابعاد: 100 X 150 X 270","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"TANK DIESEL","sn":"","model":"","note":"الابعاد: 147 X 135 X 194","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"WATER TANK 20TON","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"WATER TANK 5TON","sn":"","model":"","note":"به شرخ","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"WATER TANK 1TON","sn":"","model":"","note":"به شرخ","qty":1,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"قاعدة تانك 500","sn":"6","model":"","note":"","qty":6,"job":""},{"site":"نسر 2","cat":"TANK DIESEL","name":"قاعدة تانك 1000","sn":"2","model":"","note":"","qty":2,"job":""},{"site":"نسر 2","cat":"ابراج كهرباء","name":"ابراج كهرباء طول 4 متر","sn":"","model":"","note":"","qty":3,"job":""},{"site":"نسر 2","cat":"ابراج كهرباء","name":"ابراج كهرباء طول 6 متر","sn":"","model":"","note":"جاهز 3","qty":8,"job":""},{"site":"نسر 2","cat":"ابراج كهرباء","name":"عمدان كهرباء 3\" فردي طول 3 متر","sn":"","model":"","note":"","qty":14,"job":""},{"site":"نسر 2","cat":"ابراج كهرباء","name":"عمدان كهرباء 3\" زوجي طول 3 متر","sn":"","model":"","note":"","qty":6,"job":""},{"site":"نسر 2","cat":"ابراج كهرباء","name":"عمدان كهرباء 3\" طول 6 متر","sn":"","model":"","note":"L O2","qty":1,"job":""},{"site":"نسر 2","cat":"ابراج كهرباء","name":"عمدان كهرباء 4\" طول 6 متر","sn":"","model":"","note":"L O2","qty":9,"job":""},{"site":"نسر 2","cat":"كمر H","name":"2X2 MT H18 اسكدة كمر","sn":"1","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"كمر H","name":"1.5X1.30 MT cm 5*5 اسكدة علبة","sn":"2","model":"","note":"","qty":2,"job":""},{"site":"نسر 2","cat":"كمر H","name":"1.5X3MT cm 5*5 اسكدة علبة","sn":"2","model":"","note":"","qty":2,"job":""},{"site":"نسر 2","cat":"كمر H","name":"1.75X1.40 MT cm 5*5 اسكدةعلبة","sn":"1","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"كمر H","name":"1.1X2.20 MT cm 5*5 اسكدة علبة","sn":"1","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"كمر H","name":"1.1X3.20 MT cm 6*6 اسكدة علبة","sn":"1","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"كمر H","name":"2X4MT cm 6*6 اسكدة علبة","sn":"1","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"كمر H","name":"cm 6*6 زوايا مدرفل مزدوج","sn":"25","model":"","note":"","qty":25,"job":""},{"site":"نسر 2","cat":"كمر H","name":"cm 6*6 زوايا مدرفل مزدوج","sn":"13","model":"","note":"","qty":13,"job":""},{"site":"نسر 2","cat":"كمر H","name":"12متر U10 كمر","sn":"1","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 24\" بطول (4.5) متر","sn":"","model":"","note":"","qty":3,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 20\" بطول (3.5) متر","sn":"","model":"","note":"","qty":2,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 18\" بطول (4.5) متر","sn":"","model":"","note":"zareef","qty":2,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 12\" بطول (4.7) متر","sn":"","model":"","note":"","qty":3,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 12\" بطول (6.0) متر","sn":"","model":"","note":"خاصة بالفرن","qty":1,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 10\" بطول (4.5) متر+2كوع +فلانشة","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 10\" بطول (4.0) متر","sn":"","model":"","note":"","qty":2,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 10\" بطول (3.0) متر","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة 30\" بطول (6.0) متر","sn":"","model":"","note":"خاصة بالفرن","qty":1,"job":""},{"site":"نسر 2","cat":"مداخن","name":"مدخنة EXHUST SYSTEM","sn":"","model":"","note":"S.N:113554-109078","qty":2,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 5.30*0.60*0.50","sn":"","model":"","note":"","qty":4,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 1.20*1.20*1.40","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 1.50*1.50*1.50","sn":"","model":"","note":"jop14 30/7/2024","qty":4,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 1.50*1.50*0.20","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 1.20*1.20*1.10","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 1.00*1.00*1.00","sn":"","model":"","note":"jop14 30/7/2024","qty":4,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 0.70*0.70*0.70","sn":"","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 0.70*0.40*0.40","sn":"","model":"","note":"","qty":7,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 0.40*0.40*0.40","sn":"","model":"","note":"","qty":11,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 0.40*0.30*0.40","sn":"","model":"","note":"","qty":2,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 0.30*0.30*0.30","sn":"","model":"","note":"","qty":5,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مكعب خرسانة 0.50*0.50*0.20","sn":"","model":"","note":"","qty":2,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"مشيات سلالم 5 *1 4 درج","sn":"","model":"","note":"","qty":2,"job":""},{"site":"نسر 2","cat":"مكعبات ومشيات","name":"catwalk -step stais 100cm x 490cm","sn":"","model":"","note":"DRESSER RRAND","qty":2,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3365859","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3436589","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3778332","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5534848","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3365610","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"6156483","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3436570","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3436552","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3365023","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3365046","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3436504","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3775813","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5009514","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5786880","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"T1","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3521388","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3646153","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3257174","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3436549","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5043973","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3384800","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3405323","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3762124","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"2579263","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5875971","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3437571","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3365864","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"2024756","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5834692","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3818885","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3365840","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5876058","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"6038720","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3778791","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3217472","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3436571","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"T2","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"T3","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"T4","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"T5","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3364998","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3185145","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3816107","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3219129","model":"","note":"","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3817333","model":"","note":"CN1","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3219165","model":"","note":"CN2","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3818850","model":"","note":"CN3","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5043982","model":"","note":"CT1 · NOT: CN4","qty":1,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5009543","model":"","note":"CT2 · NOT: CN5","qty":2,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"3365029","model":"","note":"CT3","qty":3,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"5953857","model":"","note":"CT4","qty":4,"job":""},{"site":"نسر 2","cat":"تكيفات","name":"Air Condition","sn":"","model":"","note":"CT5","qty":5,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: بودرة · Weight: 3 · UNIT: K.G","qty":11,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: بودرة · Weight: 6 · UNIT: K.G","qty":21,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: بودرة · Weight: 9 · UNIT: K.G","qty":3,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: بودرة · Weight: 12 · UNIT: K.G","qty":27,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: بودرة · Weight: 25 · UNIT: K.G","qty":8,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: بودرة · Weight: 50 · UNIT: K.G","qty":1,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: CO2 · Weight: 6 · UNIT: K.G","qty":1,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: CO2 · Weight: 10 · UNIT: K.G","qty":2,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: CO2 · Weight: 25 · UNIT: K.G","qty":1,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: CO2 · Weight: 45 · UNIT: K.G","qty":18,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: CO2 · Weight: 50 · UNIT: K.G","qty":6,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق","sn":"","model":"","note":"TYPe: فوم · Weight: 45 · UNIT: K.G","qty":1,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق غاز مضغوط","sn":"","model":"","note":"TYPe: بودرة · Weight: 9 · UNIT: K.G","qty":10,"job":""},{"site":"نسر 2","cat":"طفايات","name":"طفاية حريق تلقائي","sn":"","model":"","note":"Weight: 12 · UNIT: K.G","qty":10,"job":""},{"site":"نسر 2","cat":"طفايات","name":"اسطوانة غاز","sn":"","model":"","note":"","qty":5,"job":""},{"site":"نسر 2","cat":"طفايات","name":"اسطوانة هواء","sn":"","model":"","note":"","qty":3,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \"2","sn":"","model":"","note":"SIZE: 2\" · PRSSURE: 600 · Length( M.T): 6 ( M.T)","qty":26,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \"2","sn":"","model":"","note":"SIZE: 2\" · PRSSURE: 600 · Length( M.T): 5 ( M.T) · NOTS: 1 S.B 23-6-2025","qty":2,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \"2","sn":"","model":"","note":"SIZE: 2\" · PRSSURE: 150 · Length( M.T): 15 ( M.T)","qty":0,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \"3","sn":"","model":"","note":"SIZE: 3\" · PRSSURE: 600 · Length( M.T): 6 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \"3","sn":"","model":"","note":"SIZE: 3\" · PRSSURE: 600 · Length( M.T): 10 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \"3","sn":"","model":"","note":"SIZE: 3\" · PRSSURE: 150 · Length( M.T): 2 ( M.T)","qty":2,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \"3","sn":"","model":"","note":"SIZE: 3\" · PRSSURE: 150 · Length( M.T): 6 ( M.T)","qty":4,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \" 3 * \"2","sn":"","model":"","note":"SIZE: 3\" · PRSSURE: 600 · Length( M.T): 6 ( M.T)","qty":4,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات فلانشات \"4 * كام لوك","sn":"","model":"","note":"SIZE: 4\" · PRSSURE: 150 · Length( M.T): 5 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهايات لاكـــــــور \"3","sn":"","model":"","note":"SIZE: 3\" · Length( M.T): 10 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية لاكـــــــور + NPT","sn":"","model":"","note":"SIZE: 2\" · Length( M.T): 5 ( M.T)","qty":9,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية لاكـــــــور + NPT","sn":"","model":"","note":"SIZE: 2\" · Length( M.T): 6 ( M.T)","qty":2,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية لاكـــــــور + NPT","sn":"","model":"","note":"SIZE: 2\" · Length( M.T): 10 ( M.T)","qty":2,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية NPT","sn":"","model":"","note":"SIZE: 1\" · PRSSURE: 20:60 par · Length( M.T): 40 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية NPT","sn":"","model":"","note":"SIZE: 1\" · Length( M.T): 2 ( M.T)","qty":2,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية NPT","sn":"","model":"","note":"SIZE: 1\" · Length( M.T): 5 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية NPT","sn":"","model":"","note":"SIZE: 1\" · Length( M.T): 10 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية NPT","sn":"","model":"","note":"SIZE: 1\" · Length( M.T): 15 ( M.T)","qty":2,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية NPT","sn":"","model":"","note":"SIZE: 1/2\" · PRSSURE: 11 par · Length( M.T): 30 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر بنهاية NPT","sn":"","model":"","note":"SIZE: 1/4\" · Length( M.T): 50 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر NPT","sn":"","model":"","note":"SIZE: 1/2\" · Length( M.T): 1.5 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر NPT","sn":"","model":"","note":"SIZE: 3/4\" · Length( M.T): 1.5 ( M.T)","qty":2,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم ربر NPT","sn":"","model":"","note":"SIZE: 1 1/2\" · Length( M.T): 1 ( M.T)","qty":2,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم شفاف","sn":"","model":"","note":"SIZE: 3/4\" · Length( M.T): 5 ( M.T)","qty":1,"job":""},{"site":"نسر 2","cat":"خراطيم","name":"خرطوم شفاف","sn":"","model":"","note":"SIZE: 1\" · Length( M.T): 6 ( M.T)","qty":1,"job":""}];
  const EXT_SITES = ['نسر 1', 'نسر 2', 'نسر 3'];

  // كارت الموقع — نفس كارت المخزن بالظبط، واللوجو في مكان الصورة
  const extSiteCard = nm => {
    const list = seedOn() ? EXT_SEED.filter(x => x.site === nm) : [];
    const mine = exSiteItems(nm);
    const cats = new Set(list.map(x => x.cat).filter(Boolean)).size;
    return `<div class=eqc onclick="A.go('#/ext/site/${encodeURIComponent(nm)}')" style="cursor:pointer">
<div class="eqi" style="height:86px;display:flex;align-items:center;justify-content:center;color:#9AA6B2;font-size:12px;background:#F1F4F9">مفيش صورة</div>
<b>${e(nm)}</b>
<p>${list.length + mine.length} معدة${cats ? ' · ' + cats + ' أقسام' : ''}</p>
</div>`;
  };

  function exSitePage(nm) {
    const list = seedOn() ? EXT_SEED.filter(x => x.site === nm) : [];
    const mine = exSiteItems(nm);
    // نجمع الكل تحت أقسامه: معدات نسر + المعدات المضافة
    const groups = [], idx = {};
    const put = (cat, html) => {
      const k = cat || '';
      if (!(k in idx)) { idx[k] = groups.length; groups.push({ cat: k, cards: [] }); }
      groups[idx[k]].cards.push(html);
    };
    const seedCard = (x, key) => {
      const v = seedVal(x, key);
      const ph = v.photo ? `<img class="eqi ph" data-p="${e(v.photo)}">` : '<div class="eqi eqn">مفيش صورة</div>';
      return `<div class=eqc data-s="${e(exHay({ name_ar: v.name, serial: v.serial, model: v.model, job_no: v.job, note: v.note, descr: v.descr, category: v.cat, dims: v.dims }))}" onclick="A.go('#/ext/sitem/${encodeURIComponent(key)}')" style="cursor:pointer">${ph}<b>${e(v.name)}</b>${v.serial ? `<small dir=ltr style="text-align:right;margin-top:4px">${e(v.serial)}</small>` : `<small style="color:#9AA6B2">من غير سيريال</small>`}<p>العدد ${e(String(v.qty))}</p></div>`;
    };
    list.forEach((x, i) => put(x.cat, seedCard(x, seedKeyOf(nm, i))));
    mine.forEach(it => put(it.category, exCard(it)));
    let body = '';
    groups.forEach(g => {
      const head = g.cat ? `<div class=hd style="margin:16px 0 8px"><b>${e(g.cat)}</b><span class=sm>${g.cards.length}</span></div>` : '';
      body += `<div class=exgrp>${head}<div class=eqg style="padding:0">${g.cards.join('')}</div></div>`;
    });
    const addBtn = `<div onclick="A.go('#/ext/new/${encodeURIComponent(nm)}')" style="margin:14px 0 0;display:flex;align-items:center;justify-content:center;gap:8px;background:#0F1B2D;color:#fff;border-radius:14px;padding:14px;cursor:pointer;-webkit-tap-highlight-color:transparent;font-size:14px;font-weight:800"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>ضيف معدة هنا</div>`;
    page(e(nm), (list.length + mine.length) + ' معدة', `<div style="padding:2px 16px 6px"><span class=chip onclick="A.go('#/ext')">‹ رجوع</span></div><div style="padding:0 14px"><div style="display:flex;align-items:center;gap:9px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:11px 14px;margin:0 0 10px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F1B2D" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id=exsq placeholder="ابحث بالاسم أو السيريال أو الأبعاد..." oninput="A.exSiteQ(this.value)" style="flex:1;min-width:0;border:0;background:transparent;font-family:inherit;font-size:14px;font-weight:600;color:var(--tx);outline:none;text-align:right;padding:0"></div><div id=exslist>${addBtn}${body}${(!list.length && !mine.length) ? '<div class=sm style="padding:20px 4px">مفيش معدات في الموقع ده لسه.</div>' : ''}<div id=exsno class=sm style="display:none;padding:18px 4px;text-align:center">مفيش نتايج بالاسم ده.</div></div></div><div style="height:110px"></div>`, 'ext');
    seedWarm(list.map((x, i) => seedKeyOf(nm, i)));
  }

  // تفاصيل معدة من قايمة نسر: تتفتح، تتعدل، وتاخد صورة
  function exSeedPage(key) {
    const parts = String(key || '').split('#');
    const site = parts[0] || '', idx = parseInt(parts[1], 10) || 0;
    const x = EXT_SEED.filter(s => s.site === site)[idx];
    if (!x) { page('المعدة', '', '<div class=card>المعدة مش موجودة.<div style="margin-top:10px"><span class=chip onclick="A.go(\'#/ext\')">رجوع</span></div></div>', 'ext'); return; }
    const v = seedVal(x, key);
    const im = v.photo ? `<img class="ph" data-p="${e(v.photo)}" onclick="A.exImg(this.src)" style="width:100%;max-height:300px;object-fit:contain;background:#fff;border-radius:14px;border:1px solid var(--line);cursor:zoom-in">`
      : '<div class="eqi eqn" style="height:170px">لا توجد صورة</div>';
    const row = (t, val, ltr) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)"><span class=sm style="font-size:12.5px">${t}</span><b ${ltr ? 'dir=ltr' : ''} style="font-size:13.5px;text-align:left">${e(String(val))}</b></div>`;
    page(e(v.name), e(site) + ' · المخزن الخارجي', `<div style="padding:2px 16px 6px"><span class=chip onclick="A.go('#/ext/site/${encodeURIComponent(site)}')">‹ رجوع</span></div>
      <div class=card>${im}
        <b style="font-size:16px;display:block;margin-top:10px">${e(v.name)}</b>
        ${row('السيريال', v.serial || '—', 1)}
        ${v.model ? row('الموديل', v.model, 1) : ''}
        ${row('العدد', v.qty)}
        ${v.cat ? row('القسم', v.cat) : ''}
        ${v.job ? row('Job no', v.job, 1) : ''}
        ${dimsOf({ dims: v.dims, note: v.note }) ? row('الأبعاد', dimsOf({ dims: v.dims, note: v.note }), 1) : ''}
        ${noteClean(v.note, dimsOf({ dims: v.dims, note: v.note })) ? row('ملاحظة', noteClean(v.note, dimsOf({ dims: v.dims, note: v.note }))) : ''}
        ${v.descr ? `<div style="margin-top:10px"><div class=sm style="font-size:12px">الوصف (Description)</div><div dir=ltr style="text-align:left;font-size:13.5px;line-height:1.6;margin-top:4px">${e(v.descr)}</div></div>` : ''}
      </div>
      <input type=file id=exseedfile accept="image/*" capture=environment hidden onchange="A.exSeedPhoto(this,'${encodeURIComponent(key)}')">
      <div class=card style="padding:12px">
        <button class=btn style="margin:0;width:100%" onclick="document.getElementById('exseedfile').click()">${v.photo ? 'غيّر الصورة' : 'ضيف صورة'}</button>
        <button class="btn sec" style="margin:8px 0 0;width:100%" onclick="A.exSeedEdit('${encodeURIComponent(key)}')">عدّل البيانات</button>
      </div><div style="height:110px"></div>`, 'ext');
    if (v.photo) seedWarm([key]);
  }
  A.exSiteQ = v => {
    const q = exNorm(v).trim();
    let any = 0;
    document.querySelectorAll('#exslist .exgrp').forEach(g => {
      let shown = 0;
      g.querySelectorAll('.eqc').forEach(c => {
        const hay = exNorm(c.getAttribute('data-s') || c.textContent || '');
        const hit = !q || hay.indexOf(q) >= 0;
        c.style.display = hit ? '' : 'none';
        if (hit) shown++;
      });
      g.style.display = shown ? '' : 'none';
      any += shown;
    });
    const no = document.getElementById('exsno'); if (no) no.style.display = (q && !any) ? 'block' : 'none';
  };
  A.exSeedEdit = encKey => {
    const key = decodeURIComponent(encKey);
    const parts = key.split('#'), site = parts[0], idx = parseInt(parts[1], 10) || 0;
    const x = EXT_SEED.filter(s => s.site === site)[idx]; if (!x) return;
    const v = seedVal(x, key);
    const o = document.createElement('div'); o.className = 'qsh';
    const inp = 'width:100%;padding:13px;border:1px solid var(--line);border-radius:14px;background:var(--bg2);color:var(--tx);font-family:inherit;font-size:15px;margin-top:6px';
    o.innerHTML = `<div class=qbox><div class=qhd><b>تعديل المعدة</b><button class=qx type=button>✕</button></div>
      <div class=sm style="margin:2px 0 4px">الاسم</div><input id=esn style="${inp}" value="${e(v.name)}">
      <div class=sm style="margin:10px 0 4px">السيريال</div><input id=ess dir=ltr style="${inp};text-align:left" value="${e(v.serial || '')}">
      <div class=sm style="margin:10px 0 4px">العدد</div><input id=esq inputmode=numeric style="${inp}" value="${e(String(v.qty == null ? '' : v.qty))}">
      <div class=sm style="margin:10px 0 4px">الموديل</div><input id=esm dir=ltr style="${inp};text-align:left" value="${e(v.model || '')}">
      <div class=sm style="margin:10px 0 4px">الأبعاد</div><input id=esdm dir=ltr style="${inp};text-align:left" placeholder="150 X 2 X 3" value="${e(dimsOf({ dims: v.dims, note: v.note }))}">
      <div class=sm style="margin:10px 0 4px">ملاحظة (job no / ملاحظات)</div><input id=esnt style="${inp}" value="${e(noteClean(v.note, dimsOf({ dims: v.dims, note: v.note })))}">
      <div class=sm style="margin:10px 0 4px">الوصف بالإنجليزي</div><textarea id=esd dir=ltr style="${inp};min-height:80px;text-align:left">${e(v.descr || '')}</textarea>
      <button class=btn type=button id=esok style="margin-top:12px">احفظ التعديل</button></div>`;
    o.addEventListener('click', ev => { if (ev.target === o) o.remove(); });
    o.querySelector('.qx').onclick = () => o.remove();
    o.querySelector('#esok').onclick = () => {
      const nm = String(o.querySelector('#esn').value || '').trim();
      if (!nm) return H().toast('اكتب اسم المعدة');
      seedSave(key, {
        name: nm,
        serial: String(o.querySelector('#ess').value || '').trim(),
        qty: String(o.querySelector('#esq').value || '').replace(/[^\d]/g, ''),
        model: String(o.querySelector('#esm').value || '').trim(),
        note: String(o.querySelector('#esnt').value || '').trim(),
        dims: String(o.querySelector('#esdm').value || '').trim(),
        descr: String(o.querySelector('#esd').value || '').trim()
      });
      o.remove(); H().toast('اتحفظ التعديل'); exSeedPage(key);
    };
    document.body.appendChild(o);
    if (window.popFrom) window.popFrom(o);
  };
  // العدد اللي في شاشة التعديل = كمية الشيت المحفوظة في الداتابيز (مفيش حركة افتتاحية)
  const qOpen = it => {
    try {
      if (it && it.qty_sheet !== undefined) return +it.qty_sheet || 0;
      if (it && it.seed_key) return seedQtyOf(it.seed_key);
    } catch (x) { }
    return 0;
  };
  // تعديل العدد = تعديل كمية الشيت على الصنف نفسه في ext_items — مش حركة
  async function exSetOpeningQty(id, name, q) {
    try {
      const it = (exItems() || []).find(x => x.id === id);
      if (!it) return false;
      const row = Object.assign({}, it, { qty_sheet: (+q || 0) });
      await DB.save('ext_items', row);
      EXC.items = (EXC.items || []).map(x => x.id === id ? row : x);
      return true;
    } catch (x) { try { H().toast('العدد مش اتحفظ: ' + String((x && x.message) || x).slice(0, 80), 8000); } catch (y) { } return false; }
  }
  A.exItemEdit = id => {
    const it = (exItems() || []).find(x => x.id === id); if (!it) return;
    const inp = 'width:100%;padding:13px;border:1px solid var(--line);border-radius:14px;background:var(--bg2);color:var(--tx);font-family:inherit;font-size:15px;margin-top:6px';
    const o = document.createElement('div'); o.className = 'qsh';
    o.innerHTML = `<div class=qbox><div class=qhd><b>تعديل المعدة</b><button class=qx type=button>✕</button></div>
      <div class=sm style="margin:2px 0 4px">الاسم</div><input id=eisn style="${inp}" value="${e(it.name_ar || '')}">
      <div class=sm style="margin:10px 0 4px">السيريال</div><input id=eiss dir=ltr style="${inp};text-align:left" value="${e(it.serial || '')}">
      <div class=sm style="margin:10px 0 4px">العدد</div><input id=eisq inputmode=numeric style="${inp}" value="${e(String(qOpen(it)))}">
      <div class=sm style="margin:10px 0 4px">الموديل</div><input id=eism dir=ltr style="${inp};text-align:left" value="${e(it.model || '')}">
      <div class=sm style="margin:10px 0 4px">Job no (التشغيلة)</div><input id=eisj dir=ltr style="${inp};text-align:left" value="${e(it.job_no || '')}">
      <div class=sm style="margin:10px 0 4px">الأبعاد</div><input id=eisdm dir=ltr style="${inp};text-align:left" placeholder="150 X 2 X 3" value="${e(dimsOf(it))}">
      <div class=sm style="margin:10px 0 4px">ملاحظة</div><input id=eisnt style="${inp}" value="${e(noteClean(it.note, dimsOf(it)))}">
      <div class=sm style="margin:10px 0 4px">الموقع</div><input id=eisst style="${inp}" value="${e(it.site || '')}">
      <div class=sm style="margin:10px 0 4px">الوصف بالإنجليزي</div><textarea id=eisd dir=ltr style="${inp};min-height:80px;text-align:left">${e(it.descr || '')}</textarea>
      <button class=btn type=button id=eisok style="margin-top:12px">احفظ التعديل</button></div>`;
    o.addEventListener('click', ev => { if (ev.target === o) o.remove(); });
    o.querySelector('.qx').onclick = () => o.remove();
    o.querySelector('#eisok').onclick = () => G(async () => {
      const nm = String(o.querySelector('#eisn').value || '').trim();
      if (!nm) return H().toast('اكتب اسم المعدة');
      const row = Object.assign({}, it, {
        name_ar: nm,
        serial: String(o.querySelector('#eiss').value || '').trim(),
        model: String(o.querySelector('#eism').value || '').trim(),
        job_no: String(o.querySelector('#eisj').value || '').trim(),
        note: String(o.querySelector('#eisnt').value || '').trim(),
        site: String(o.querySelector('#eisst').value || '').trim(),
        descr: String(o.querySelector('#eisd').value || '').trim(),
        dims: String(o.querySelector('#eisdm').value || '').trim()
      });
      const qv = Math.max(0, Math.min(99999, parseInt(String(o.querySelector('#eisq').value || '0').replace(/[^\d]/g, ''), 10) || 0));
      try { await DB.save('ext_items', row); } catch (x) { return H().toast('مش قادر يحفظ: ' + String((x && x.message) || x).slice(0, 80), 8000); }
      EXC.items = (exItems() || []).map(x => x.id === row.id ? row : x);
      await exSetOpeningQty(row.id, row.name_ar, qv);
      o.remove(); H().toast('اتحفظ التعديل');
      exItemPage(row.id);
    });
    document.body.appendChild(o);
    if (window.popFrom) window.popFrom(o);
  };
  A.exSeedPhoto = (inp, encKey) => G(async () => {
    const key = decodeURIComponent(encKey);
    const f = inp.files && inp.files[0]; if (!f) return;
    H().toast('جارٍ رفع الصورة…');
    try {
      const b = await U.resizeImage(f, 900);
      const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      const p = await extUpload(url);
      seedSave(key, { photo: p });
      H().toast('الصورة اتضافت');
      exSeedPage(key);
    } catch (x) { H().toast('الصورة مش اترفعت، جرب تاني: ' + String((x && x.message) || x), 8000); }
  });

  // قراءة الخارجي من السيرفر: بتتجرّب كل مرة يترسم التاب أو يترجع من الكاش المحفوظ، بفاصل ١٥ ثانية
  function exReload() {
    if (!CLOUD()) return;
    if (EXC.tryAt && Date.now() - EXC.tryAt < 60000) return;
    EXC.tryAt = Date.now();
    const onExt = () => (location.hash || '').indexOf('#/ext') === 0;
    // ما نعيدش الرسم غير لو البيانات اتغيرت فعلاً (عشان الصفحة ما ترجعش لفوق كل ١٥ ثانية)
    const paint = () => {
      if (!onExt()) return;
      const sig = (EXC.items || []).length + '/' + (EXC.moves || []).length + '/' + (EXC.err || '');
      if (sig === EXC.sig) return;
      EXC.sig = sig;
      try { extPage(); } catch (x) { }
    };
    Promise.all([exLoadItems(), exLoadMoves()]).then(paint).catch(() => { });
    setTimeout(paint, 2500);
  }
  X.reload = () => { try { exReload(); } catch (x) { } };
  // v519: MAKHZAN AI — قراءة الخارجي بنفس دوال الشاشة (من غير رسم)، وقراءة اللي اتقرا
  X.aiExt = function () { return { items: EXC.items || [], moves: EXC.moves || [], err: EXC.err || '', loading: !!EXC.loading }; };
  X.aiLoad = async function (force) {
    if (!force && (EXC.items || []).length && EXC.tryAt && Date.now() - EXC.tryAt < 20000) return X.aiExt();
    EXC.tryAt = Date.now();
    try { await exLoadItems(); } catch (x) { }
    try { await exLoadMoves(); } catch (x) { }
    return X.aiExt();
  };
  function extPage() {
    X.exMvKind = '';
    try { if (CLOUD() && !seedMigrated() && !SEED_MIGRATING) setTimeout(() => seedMigrate(false), 500); } catch (x) { }
    try { if (CLOUD() && seedMigrated() && !seedOpenFixed()) setTimeout(() => seedOpenRepair(), 1200); } catch (x) { }

    const first = !EXC.hydrated; EXC.hydrated = true;
    const L = window.Local; if (L) L.ns('ext');
    const c = L ? L.count() : { items: 0, ready: 0, field: 0 }, ok = L && L.downloaded();
    const mv = exMoves(), its = exItems(), td = U.today();
    const nOut = mv.filter(m => m.type === 'delivery' && m.moved_on === td).length;
    const nIn = mv.filter(m => m.type === 'entry' && m.moved_on === td).length;
    const dl = exDir() === 'delivery';
    const nd = exDocs().length;
    const CAM = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>';
    const PLUS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
    const st = (n, t, go, bg, col) => `<div onclick="A.go('${go}')" style="flex:1;text-align:center;padding:11px 4px;border-radius:15px;background:${bg};cursor:pointer;-webkit-tap-highlight-color:transparent"><b style="display:block;font-size:20px;line-height:1.05;color:${col}">${n}</b><span style="font-size:10.5px;font-weight:700;color:${col};opacity:.8">${t}</span></div>`;
    const tile = (icn, ttl, sub, act, dark) => `<div onclick="${act}" style="flex:1;border-radius:18px;padding:15px 10px;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent;background:${dark ? '#0F1B2D' : '#fff'};color:${dark ? '#fff' : '#0F1B2D'};border:${dark ? '0' : '1px solid var(--line)'};box-shadow:${dark ? '0 10px 22px rgba(15,27,45,.2)' : '0 2px 10px rgba(15,27,45,.05)'}"><div style="width:40px;height:40px;margin:0 auto 7px;border-radius:13px;display:flex;align-items:center;justify-content:center;background:${dark ? 'rgba(255,255,255,.14)' : '#F1F4F9'}">${icn}</div><b style="font-size:14.5px;display:block">${ttl}</b><span style="font-size:11px;display:block;margin-top:2px;opacity:.68">${sub}</span></div>`;
    const seg = (on, t, lbl, ic) => `<div onclick="A.exDir('${t}')" style="flex:1;text-align:center;padding:11px 6px;border-radius:12px;cursor:pointer;-webkit-tap-highlight-color:transparent;font-size:13.5px;font-weight:800;background:${on ? (t === 'delivery' ? '#FFF1E0' : '#EAF9F0') : 'transparent'};color:${on ? (t === 'delivery' ? '#8A5A00' : '#1B7A45') : '#93A0B0'}">${ic} ${lbl}</div>`;
    const CARD = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/></svg>';
    const IN = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 19h14"/></svg>';
    const OUT = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M12 15V5"/><path d="M8 9l4-4 4 4"/><path d="M5 19h14"/></svg>';
    page('المخزن الخارجي', 'صرف واستلام قطع برّه المخزن', `
    <div style="padding:0 14px 10px"><div style="display:flex;align-items:center;gap:9px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:11px 14px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F1B2D" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id=exq2 placeholder="ابحث في أصناف الخارجي..." oninput="A.exSearch(this.value)" style="flex:1;min-width:0;border:0;background:transparent;font-family:inherit;font-size:14px;font-weight:600;color:var(--tx);outline:none;text-align:right;padding:0"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9AA6B2" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16"/><path d="M7 12h10"/><path d="M10 17h4"/></svg></div></div>
    <div id=exres style="padding:0 14px"></div>
    <div id=exbody>
    <div style="display:flex;gap:7px;padding:0 14px 10px">${st(its.length, 'صنف', '#/ext/list', '#EEF2F8', '#0F1B2D')}${st(nIn, 'استلام النهاردة', '#/ext/moves/in', '#EAF9F0', '#1B7A45')}${st(nOut, 'صرف النهاردة', '#/ext/moves/out', '#FFF1E0', '#8A5A00')}</div>
    <div style="display:flex;gap:10px;padding:0 14px">${tile(CAM, 'صوّر القطعة', 'كاميرا · يعرفها', "document.getElementById('excam').click()", 1)}${tile(PLUS, 'صنف جديد', 'بالصورة والاسم', "A.go('#/ext/new')", 0)}</div>
    <div class=card style="margin-top:10px">
      <div class=hd><b>المواقع</b><span class=sm>${exSiteNames().length}</span></div>
      <div class=eqg style="padding:0">${exSiteNames().map(extSiteCard).join('')}</div>
      <div onclick="A.exSiteSheet()" style="margin-top:10px;display:flex;align-items:center;justify-content:center;gap:8px;border:1px dashed #C7D0DD;border-radius:14px;padding:12px;cursor:pointer;-webkit-tap-highlight-color:transparent;color:#0F1B2D;font-size:13.5px;font-weight:800"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>ضيف موقع جديد</div>
    </div>
    <input type=file id=excam accept="image/*" capture=environment hidden onchange="A.exShoot(this)">
    <div style="display:flex;gap:7px;padding:9px 14px 0">
      <label style="flex:1;margin:0;text-align:center;padding:9px 4px;border-radius:12px;background:#fff;border:1px solid var(--line);font-size:12.5px;font-weight:800;cursor:pointer">من المعرض<input type=file accept="image/*" hidden onchange="A.exShoot(this)"></label>
      <div onclick="A.exPhotos()" style="flex:1;text-align:center;padding:9px 4px;border-radius:12px;background:#fff;border:1px solid var(--line);font-size:12.5px;font-weight:800;cursor:pointer">زامن الصور</div>
    </div>
    <div style="padding:10px 14px 0"><div onclick="A.go('#/ext/docs')" style="display:flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:13px 14px;cursor:pointer;-webkit-tap-highlight-color:transparent"><span style="flex:1;font-size:13.5px;font-weight:800">أذون المخزن الخارجي</span><b style="font-size:13px;color:#0F1B2D">${nd} ‹</b></div></div>
    <div id=idr>${idResHTML()}</div>
    ${exCart().length ? exCartCard() : ''}
    <div class=card>
      <div class=hd><b>المعدات</b><span class=sm id=exq2n onclick="A.go('#/ext/list')" style="cursor:pointer">${its.length} · الكل ‹</span></div>
      <div class=eqg style="padding:0">${its.length ? its.slice(0, 6).map(exCard).join('') : `<div class=sm style="padding:18px 2px;text-align:center;grid-column:1/-1">${EXC.loading && !its.length ? '<div class=skl style="padding:0"><div class=skl-b></div><div class=skl-b></div></div>' : 'لا يوجد أصناف'}</div>`}</div>
    </div>
    ${mv.length ? `<div class=card>
      <div class=hd><b>آخر الحركات</b><span class=sm onclick="A.go('#/ext/moves/all')" style="cursor:pointer">${mv.length} · الكل ‹</span></div>
      ${mv.slice(0, 4).map(exMvRow).join('')}
    </div>` : ''}
    ${ok ? `<div class=card style="display:flex;align-items:center;gap:8px"><span class=sm style="flex:1;margin:0">جاهز على الموبايل · ${c.ready} من ${c.items} صنف</span><span class=chip style="margin:0" onclick="A.exSync()">تجهيز</span></div>`
      : `<div class=card style="text-align:center"><b style="font-size:13.5px">شغّل الكاميرا مرة واحدة</b><div class=sm style="margin:4px 0 10px">تنزيل صغير، وبعد كده الشغل كله بدون نت.</div><button class=btn id=exldbtn onclick="A.exLoad()">نزّل الموديل</button><div class=sm id=idmsg style="margin-top:8px"></div></div>`}
    </div>
    `, 'ext');
    // من غير سيرفر (أوفلاين أو نسخة على الموبايل): نعرض اللي محفوظ على طول بدل «بيحمّل» اللي مبيخلصش
    try { if (!EXC.items) EXC.items = lsGet(EXI) || []; if (!EXC.moves) EXC.moves = lsGet(EXK) || []; } catch (x) { }
    // كل مرة يترسم التاب: بنحاول نقرا من السيرفر (بفاصل ١٥ ثانية على الأقل بين المحاولات)
    exReload();
  }
  // بحث أصناف الخارجي: شريط تحت العنوان، والنتايج تظهر تحته على طول
  const exNorm = s => String(s == null ? '' : s).toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652]/g, '');
  A.exSearch = v => {
    const res = document.getElementById('exres'), body = document.getElementById('exbody');
    if (!res || !body) return;
    const q = exNorm(v).trim();
    if (!q) { res.innerHTML = ''; body.style.display = ''; return; }
    body.style.display = 'none';
    const all = exItems() || [];
    const list = all.filter(it => exNorm(exHay(it)).indexOf(q) >= 0).slice(0, 60);
    // البحث بيشمل كمان معدات المواقع (نسر) وأي موقع هيتضاف بعدين
    const seeds = [];
    try {
      if (seedOn()) EXT_SEED.forEach((x, i) => {
        const key = seedKeyOf(x.site, i);
        const v = seedVal(x, key);
        const hay = exNorm([v.name, v.serial, v.cat, v.descr, v.note, v.model, v.job, dimsOf({ dims: v.dims, note: v.note })].filter(Boolean).join(' '));
        if (hay.indexOf(q) >= 0) seeds.push({ x: x, key: key, v: v });
      });
    } catch (x) { }
    const seedCards = seeds.slice(0, 60).map(o => `<div class=eqc onclick="A.go('#/ext/sitem/${encodeURIComponent(o.key)}')" style="cursor:pointer">${o.v.photo ? `<img class="eqi ph" data-p="${e(o.v.photo)}">` : '<div class="eqi eqn">مفيش صورة</div>'}<b>${e(o.v.name)}</b><div class=sm style="font-size:11.5px;color:#6b7790;margin-top:2px">${e(o.x.site)}${o.v.serial ? ' · ' + e(o.v.serial) : ''}</div><p>العدد ${e(String(o.v.qty))}</p></div>`).join('');
    const seedBlock = seedCards ? `<div class=hd style="margin:14px 0 8px"><b>معدات المواقع</b><span class=sm>${seeds.length}</span></div><div class=eqg style="padding:0">${seedCards}</div>` : '';
    const itemsBlock = list.length ? `<div class=eqg style="padding:0">${list.map(exCard).join('')}</div>` : '';
    const none = (!list.length && !seeds.length) ? `<div class=sm style="padding:20px 2px;text-align:center">مفيش حاجة بالاسم ده في الخارجي</div>` : '';
    res.innerHTML = `<div class=card><div class=hd><b>نتايج البحث</b><span class=sm>${list.length + seeds.length}</span></div>${seedBlock}${itemsBlock}${none}</div>`;
    res.querySelectorAll('img[data-p]').forEach(im => { const p = im.dataset.p; if (!p) return; Promise.resolve(DB.photoLocal ? DB.photoLocal(p) : DB.photoUrl(p)).then(u => { if (u && im.isConnected) im.src = u; }).catch(() => { }); });
  };
  function exPhotoBox() {
    if (EXF.img) return `<div id=exbox onclick="document.getElementById('exfile').click()" style="cursor:pointer;border-radius:16px;overflow:hidden;border:1px solid var(--line);position:relative"><img src="${EXF.img}" style="width:100%;display:block;max-height:260px;object-fit:cover"><span style="position:absolute;bottom:8px;left:8px;background:#0F1B2Dcc;color:#fff;font-size:12px;font-weight:800;padding:6px 12px;border-radius:10px">تغيير الصورة</span></div>`;
    return `<div id=exbox onclick="document.getElementById('exfile').click()" style="cursor:pointer;border:2px dashed var(--line);border-radius:16px;padding:26px 14px;text-align:center"><div style="width:56px;height:56px;margin:0 auto 10px;border-radius:18px;background:var(--bg2);display:flex;align-items:center;justify-content:center"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--tx)"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></div><b style="font-size:15px">صوّر الصنف</b><div class=sm style="margin-top:4px">دوس هنا وافتح الكاميرا</div></div>`;
  }
  function exNewPage(site) {
    EXF.img = '';
    if (site !== undefined) EXF.site = String(site || '');
    const chipSt = on => 'cursor:pointer;padding:9px 14px;border-radius:12px;border:1px solid ' + (on ? '#0F1B2D' : 'var(--line)') + ';background:' + (on ? '#0F1B2D' : '#fff') + ';color:' + (on ? '#fff' : '#0F1B2D') + ';font-size:13px;font-weight:800';
    const siteBlock = `<div class=card style="padding:14px"><label style="font-size:13px;font-weight:800">المعدة دي تبع أي موقع؟</label><div id=exsitechips style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px"><span onclick="A.exSiteSheet()" style="cursor:pointer;padding:9px 14px;border-radius:12px;border:1px dashed #C7D0DD;background:#fff;color:#0F1B2D;font-size:13px;font-weight:800">+ موقع جديد</span>${exSiteNames().map(n => `<span data-s="${e(n)}" onclick="A.exPickSite(this.dataset.s)" style="${chipSt(EXF.site === n)}">${e(n)}</span>`).join('')}</div><div class=sm style="margin-top:9px;line-height:1.6">اختياري — تقدر تسيبه فاضي وتسجّله بعدين.</div></div>`;
    page('ضيف معدة للخارجي', 'الصورة والاسم بس، والباقي اختياري', `<div style="padding:2px 16px 6px"><span class=chip onclick="A.go('#/ext')">‹ رجوع</span></div><input type=file id=exfile accept="image/*" capture=environment hidden onchange="A.exItemPhoto(this)"><div class=card style="padding:14px"><div id=exwrap>${exPhotoBox()}</div><label class="btn" style="display:block;width:100%;box-sizing:border-box;text-align:center;margin:10px 0 0">من الجهاز<input type=file accept="image/*" hidden onchange="A.exItemPhoto(this)"></label></div>${siteBlock}<div class=card style="padding:14px"><label style="font-size:13px;font-weight:800">اسم الصنف</label><input id=exname placeholder="فلانشة 6 بوصة 300#" style="width:100%;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--bg2);color:var(--tx);font-family:inherit;margin:6px 0 14px;font-size:15px"><label style="font-size:13px;font-weight:800">العدد اللي عندك دلوقتي</label><div class=qstep><button class=qb type=button onclick="A.exQty(1)">+</button><input id=exqty class=qv inputmode=numeric value="0" oninput="A.exQty(0)"><button class=qb type=button onclick="A.exQty(-1)">−</button></div><div class=sm style="margin-top:6px;line-height:1.6">الرقم ده يبدأ بيه رصيد الصنف في الخارجي.</div><label style="font-size:13px;font-weight:800;display:block;margin-top:14px">القسم (زي CARAVAN أو كهربا)</label><div id=excatchips style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">${exSiteCats(EXF.site).map(c => `<span data-c="${e(c)}" onclick="A.exPickCat(this.dataset.c)" style="cursor:pointer;padding:8px 12px;border-radius:11px;border:1px solid var(--line);background:#fff;color:#0F1B2D;font-size:12.5px;font-weight:800">${e(c)}</span>`).join('')}</div><input id=excat placeholder="اكتب اسم القسم أو اختار من فوق" style="width:100%;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--bg2);color:var(--tx);font-family:inherit;margin-top:8px;font-size:15px"><label style="font-size:13px;font-weight:800;display:block;margin-top:14px">الوصف بالإنجليزي (Description)</label><textarea id=exdesc dir=ltr placeholder="Write the full description in English" style="width:100%;min-height:90px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--bg2);color:var(--tx);font-family:inherit;margin-top:6px;font-size:15px;text-align:left"></textarea><div class=sm style="margin-top:12px;line-height:1.7">الصورة دي اللي البرنامج بيعرف بيها القطعة بعد كده، خدها واضحة ومن قريب.</div></div><button class=btn style="margin-top:4px" onclick="A.exItemSave()">احفظ الصنف</button><div style="height:110px"></div>`, 'ext');
  }
  A.exPickCat = c => {
    const el = document.getElementById('excat'); if (el) el.value = String(c || '');
    document.querySelectorAll('#excatchips [data-c]').forEach(x => {
      const on = x.dataset.c === String(c || '');
      x.style.background = on ? '#0F1B2D' : '#fff';
      x.style.color = on ? '#fff' : '#0F1B2D';
      x.style.borderColor = on ? '#0F1B2D' : 'var(--line)';
    });
  };
  A.exPickSite = nm => {
    EXF.site = String(nm || '');
    document.querySelectorAll('#exsitechips [data-s]').forEach(c => {
      const on = c.dataset.s === EXF.site;
      c.style.background = on ? '#0F1B2D' : '#fff';
      c.style.color = on ? '#fff' : '#0F1B2D';
      c.style.borderColor = on ? '#0F1B2D' : 'var(--line)';
    });
    // أقسام الموقع الجديد
    const wrap = document.getElementById('excatchips');
    if (wrap) {
      wrap.innerHTML = exSiteCats(EXF.site).map(c => `<span data-c="${e(c)}" onclick="A.exPickCat(this.dataset.c)" style="cursor:pointer;padding:8px 12px;border-radius:11px;border:1px solid var(--line);background:#fff;color:#0F1B2D;font-size:12.5px;font-weight:800">${e(c)}</span>`).join('');
      const el = document.getElementById('excat'); if (el) el.value = '';
    }
  };
  A.exSiteSheet = () => {
    const o = document.createElement('div'); o.className = 'qsh';
    o.innerHTML = `<div class=qbox><div class=qhd><b>موقع جديد</b><button class=qx type=button>✕</button></div><div class=sm style="margin:2px 0 10px;line-height:1.7">اكتب اسم الموقع، وبعدها تضيف معداته واحدة واحدة.</div><input id=exsname placeholder="مثال: نسر 4" style="width:100%;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--bg2);color:var(--tx);font-family:inherit;font-size:15px"><button class=btn type=button id=exsok style="margin-top:12px">أضف الموقع</button></div>`;
    o.addEventListener('click', ev => { if (ev.target === o) o.remove(); });
    o.querySelector('.qx').onclick = () => o.remove();
    o.querySelector('#exsok').onclick = () => A.exSiteSave(o);
    document.body.appendChild(o);
    if (window.popFrom) window.popFrom(o);
    setTimeout(() => { const i2 = o.querySelector('#exsname'); if (i2) { try { i2.focus(); } catch (x) { } } }, 120);
  };
  A.exSiteSave = async o => {
    const el = o.querySelector('#exsname');
    const v = String((el && el.value) || '').replace(/\s+/g, ' ').trim();
    if (!v) return H().toast('اكتب اسم الموقع');
    const st = S().settings || {};
    st.extSites = st.extSites || [];
    const snap = st.extSites.slice();
    if (exSiteNames().indexOf(v) < 0) st.extSites.push(v);
    try { await DB.saveSettings(st); }
    catch (e) { st.extSites = snap; return H().toast('مش قادر يحفظ الموقع: ' + String((e && e.message) || e), 8000); }
    o.remove();
    H().toast('اتضاف الموقع: ' + v);
    if ((location.hash || '').indexOf('#/ext/new') === 0) {
      EXF.site = v;
      const wrap = document.getElementById('exsitechips');
      if (wrap) {
        const sp = document.createElement('span');
        sp.dataset.s = v; sp.textContent = v;
        sp.onclick = function () { A.exPickSite(this.dataset.s); };
        wrap.appendChild(sp);
        A.exPickSite(v);
      }
    }
    else extPage();
  };
  // ستايبر العدد في شاشة الصنف الخارجي (+ / − / كتابة)
  A.exQty = d => {
    const el = document.getElementById('exqty'); if (!el) return;
    let v = parseInt(String(el.value || '0').replace(/[^\d]/g, ''), 10); if (!isFinite(v)) v = 0;
    if (d) v += d;
    el.value = Math.max(0, Math.min(99999, v));
  };
  // رصيد الصنف في الخارجي = الداخل ناقص الخارج
  const seedQtyOf = key => {
    try {
      const idx = EXT_SEED.findIndex((x, i) => x.site + '#' + i === key);
      return idx >= 0 ? (+EXT_SEED[idx].qty || 0) : 0;
    } catch (x) { return 0; }
  };
  // نقطة البداية: كمية الشيت في ext_items.qty_sheet.
  // أي حركة اتعملت قبل اللحظة دي تاريخ قديم مسجّل في الشيت خلاص — مبتتحسبش تاني (عشان الرصيد يطلع = الشيت).
  // اللي بيتحسب بس: الحركات اللي المستخدم بيعملها من التطبيق بعد التحديث.
  const QTY_CUTOVER = Date.parse('2026-12-16T12:30:00+02:00');
  const mvTime = m => {
    if (!m) return 0;
    const t = +(m.ts || 0);
    if (t > 0) return t;
    let c = String(m.created_at || '').trim().replace(' ', 'T');
    if (/[+-]\d{2}$/.test(c)) c += ':00';
    const v = c ? Date.parse(c) : 0;
    return isNaN(v) ? 0 : v;
  };
  const QTY_FROM_DAY = '2026-12-16'; // أي حركة تاريخها قبل كده = تاريخ قديم مسجّل في الشيت
  const isNewMv = m => !!m && mvTime(m) >= QTY_CUTOVER && String(m.moved_on || '') >= QTY_FROM_DAY;
  const exStock = id => {
    const mvs = (exMoves() || []).filter(m => m && m.item_id === id && isNewMv(m));
    let net = 0;
    // الرصيد = كمية الشيت + الاستلامات − الصرف (الحركات الجديدة بس)
    // مفيش أي رصيد افتتاحي ومفيش حركة افتتاحية: الكمية نفسها هي نقطة البداية
    mvs.forEach(m => { net += (m.type === 'entry' ? 1 : -1) * (+m.qty || 0); });
    const it = (exItems() || []).find(x => x.id === id);
    if (it) {
      if (it.qty_sheet === undefined) {
        // احتياطي مؤقت: نسخة قديمة محفوظة على الموبايل لسه ما نزّلتش العمود الجديد
        if (it.seed_key) net += seedQtyOf(it.seed_key);
      } else net += (+it.qty_sheet || 0);
    }
    return net;
  };
  // كارت الصنف في الخارجي بنفس شكل وتفاعل كروت المخزن (لمسة واحدة تفتح)
  const exCard = r => {
    const net = exStock(r.id);
    const b = `<div class=xbal><span class=sm2>الرصيد في الخارجي</span><b class="${net < 0 ? 'neg' : ''}">${net}</b></div>`;
    const im = r.photo_path ? `<img class="eqi ph" data-p="${e(r.photo_path)}">`
      : r.img_thumb ? `<img class=eqi loading=lazy decoding=async src="${e(r.img_thumb)}">`
        : '<div class="eqi eqn">لا توجد صورة</div>';
    return `<div class=eqc data-s="${e(exHay(r))}" onclick="A.go('#/ext/item/${r.id}')">${im}<b>${e(r.name_ar || '')}${r.name_en ? ` - <bdi dir=ltr style="color:#6b7790;font-weight:600;font-size:13px;display:inline-block;max-width:100%">${e(r.name_en)}</bdi>` : ''}</b>${r.category ? `<div class=sm style="font-size:12px;color:#6b7790;margin-top:2px">${e(r.category)}</div>` : ''}${dimsOf(r) ? `<div dir=ltr style="font-size:11.5px;color:#6b7790;margin-top:2px;text-align:right;unicode-bidi:isolate">${e(dimsOf(r))}</div>` : ''}<div style="margin-top:6px">${b}</div><div class="acts2 exacts" style="margin:8px 0 0"><button class="btn sm" style="margin:0" onclick="event.stopPropagation();A.exMoveId('${r.id}','entry')">استلام</button><button class="btn sm sec" style="margin:0" onclick="event.stopPropagation();A.exMoveId('${r.id}','delivery')">صرف</button></div></div>`;
  };
  A.exMoveId = (id, type, qty) => { X.exMode = false; exQtySheet(id, type || 'entry', qty); };
  // الحذف للمدير بس: أي حد مش أدمن (أو مش داخل بحساب) مش بيشوف الزرار ومش بيقدر ينفذ الحذف
  const ADM = () => !!DB.isAdmin;
  function exItemPage(id) {
    const it = (exItems() || []).find(x => x.id === id);
    if (!it) { page('الصنف', '', '<div class=card>الصنف مش موجود.<div style="margin-top:10px"><span class=chip onclick="A.go(\'#/ext/list\')">رجوع للأصناف</span></div></div>', 'ext'); return; }
    try { if (DB.warmPhotos) DB.warmPhotos([it], 'photo_path'); } catch (x) { }
    const mv = (exMoves() || []).filter(m => m.item_id === id);
    const net = exStock(id);
    const dscLine = it.descr ? `<div class=card style="margin-top:10px"><div class=sm style="font-size:12px">الوصف (Description)</div><div dir=ltr style="text-align:left;font-size:14px;line-height:1.6;margin-top:4px">${e(it.descr)}</div></div>` : '';
    const im = it.photo_path ? `<img class=ph data-p="${e(it.photo_path)}" onclick="A.exImg(this.src)" style="width:100%;max-height:300px;object-fit:contain;background:#fff;border-radius:14px;border:1px solid var(--line);cursor:zoom-in">`
      : it.img_thumb ? `<img src="${e(it.img_thumb)}" onclick="A.exImg(this.src)" style="width:100%;max-height:300px;object-fit:contain;background:#fff;border-radius:14px;border:1px solid var(--line);cursor:zoom-in">`
        : '<div class="eqi eqn" style="height:180px">لا توجد صورة</div>';
    const rows = mv.length ? mv.slice(0, 40).map(m => `<div class=ln style="display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><span class=sm style="font-size:12px">${m.type === 'entry' ? 'دخول' : 'خروج'} · ${e(exMvDate(m))}</span><b style="font-size:13px">${e(String(m.qty == null ? '' : m.qty))}</b></div>`).join('') : '<div class=sm style="padding:10px 0">مفيش حركات على الصنف ده لسه.</div>';
    page(it.name_ar || 'الصنف', it.category || 'المخزن الخارجي', `<div style="padding:2px 16px 6px"><span class=chip onclick="A.go('#/ext/list')">‹ رجوع للأصناف</span></div>
      <div class=card>${im}<b style="font-size:16px;display:block;margin-top:10px">${e(it.name_ar || '')}</b>${it.category ? `<span class=sm>${e(it.category)}</span>` : ''}
      ${it.serial ? `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line)"><span class=sm style="font-size:12.5px">السيريال</span><b dir=ltr style="font-size:13.5px">${e(it.serial)}</b></div>` : ''}
      ${it.model ? `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line)"><span class=sm style="font-size:12.5px">الموديل</span><b dir=ltr style="font-size:13.5px">${e(it.model)}</b></div>` : ''}
      ${it.job_no ? `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line)"><span class=sm style="font-size:12.5px">Job no</span><b dir=ltr style="font-size:13.5px">${e(it.job_no)}</b></div>` : ''}
      ${dimsOf(it) ? `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line)"><span class=sm style="font-size:12.5px">الأبعاد</span><b dir=ltr style="font-size:13.5px;unicode-bidi:isolate">${e(dimsOf(it))}</b></div>` : ''}
      ${noteClean(it.note, dimsOf(it)) ? `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line)"><span class=sm style="font-size:12.5px">ملاحظة</span><b style="font-size:13px;text-align:left">${e(noteClean(it.note, dimsOf(it)))}</b></div>` : ''}
      ${it.site ? `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0"><span class=sm style="font-size:12.5px">الموقع</span><b style="font-size:13px">${e(it.site)}</b></div>` : ''}
      <div class=qbal><div class=qtop><span class=sm2>الرصيد في الخارجي</span><b class="${net < 0 ? 'neg' : ''}">${net}</b></div><div class=acts2 style="margin:0"><button class="btn sm" style="margin:0" onclick="A.exMoveId('${it.id}','entry')">استلام كمية</button><button class="btn sm sec" style="margin:0" onclick="A.exMoveId('${it.id}','delivery')">صرف كمية</button></div></div></div>
      ${dscLine}<div class=card><div class=hd><b>حركات الصنف</b><span class=sm>${mv.length}</span></div>${rows}</div>
      <div class=card style="padding:12px"><button class=btn style="margin:0;width:100%" onclick="A.exItemEdit('${it.id}')">عدّل البيانات</button></div>
      ${ADM() ? '<div class=card><button class="btn red" style="margin:0;width:100%" onclick="A.exItemDel(\'' + it.id + '\',1)">حذف الصنف</button></div>' : ''}`, 'ext');
  }
  const EXWH_CODES = (U.EXWH_LOCS || []).map(l => l.code);
  const exDocs = () => (S().docs || []).filter(d => String(d.doc_type || '') === 'extwh' || EXWH_CODES.indexOf(String(d.wo_type || '')) >= 0 || String(d.warehouse_name || '').indexOf('خارجي') >= 0);
  function exDocsPage() {
    const ds = exDocs().slice().sort((a, b) => String(b.doc_date || '').localeCompare(String(a.doc_date || '')) || (parseInt(b.doc_no) || 0) - (parseInt(a.doc_no) || 0));
    const row = d => {
      const t = (U.DOC_TYPES[d.doc_type] || {}).ar || 'إذن';
      const out = d.doc_type === 'delivery' || d.doc_type === 'custody' || d.doc_type === 'site' || d.doc_type === 'disassembly';
      const loc = EXWH_CODES.indexOf(String(d.wo_type || '')) >= 0 ? U.exwhName(d.wo_type) : '';
      return `<div class=ln onclick="A.go('#/doc/${d.id}')" style="display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid var(--line);cursor:pointer"><div style="flex:1;min-width:0"><b style="font-size:14px">${e(t)} ${e(d.doc_no || '')}</b><div class=sm style="font-size:11px">${e(U.fmtDate(d.doc_date))}${loc ? ' · ' + e(loc) : ''}${d.receiver ? ' · ' + e(d.receiver) : ''}</div></div>${String(d.doc_type || '') === 'extwh' ? '' : `<span style="font-size:11px;font-weight:800;line-height:1;padding:6px 10px;border-radius:9px;background:${out ? '#FFF1E0' : '#EAF9F0'};color:${out ? '#8A5A00' : '#1B7A45'}">${out ? 'خروج' : 'دخول'}</span>`}<span style="font-size:16px;color:#9AA6B2;line-height:1">‹</span></div>`;
    };
    page('أذون المخزن الخارجي', ds.length ? ds.length + ' إذن' : 'مفيش أذون لسه', `<div style="padding:2px 16px 6px"><span class=chip onclick="A.go('#/ext')">‹ رجوع</span></div><div class=card>${ds.length ? ds.slice(0, 200).map(row).join('') : '<div class=sm style="padding:10px 0">لسه مفيش أذون خارجية.</div>'}</div><div style="height:110px"></div>`, 'ext');
  }
  function exListPage() {
    const first = !EXC.hydrated; EXC.hydrated = true;
    try { if (!EXC.items) EXC.items = lsGet(EXI) || []; } catch (x) { }
    const its = exItems();
      const cards2 = its.length ? its.map(exCard).join('') : `<div class=sm style="padding:24px 10px;text-align:center;grid-column:1/-1">لا يوجد أصناف</div>`;
      page('أصناف الخارجي', its.length + ' صنف مستقل عن المخزن الأساسي', `${'<div id=exdlbtn onclick="A.exRefresh()" title="تحديث القايمة + مزامنة الصور" style="position:fixed;left:18px;top:calc(32px + var(--sbh,0px));z-index:9998;width:44px;height:44px;border-radius:50%;background:#0F1B2D;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 24px rgba(15,27,45,.34);cursor:pointer;-webkit-tap-highlight-color:transparent"><svg width=18 height=18 viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/></svg></div>'}<div id=exg class=eqg style="padding:0 14px 8px">${cards2}</div><div class=card><button class=btn onclick="A.go('#/ext/new')">ضيف صنف</button><button class="btn sec" style="margin-top:8px" onclick="A.go('#/ext')">رجوع</button></div>`, 'ext');
    if (first && CLOUD()) exLoadItems().then(() => { if ((location.hash || '').indexOf('#/ext') === 0) exListPage(); });
    try { if (DB.warmPhotos) DB.warmPhotos(its, 'photo_path'); } catch (x) { }
  }
  A.exShoot = inp => G(async () => {
    // بنفتح الكاميرا على طول: تحميل الأصناف من النت ميعطّلش الزرار (كان بيخلّي الشاشة تبان واقفة)
    try { await Promise.race([exLoadItems(), new Promise(r => setTimeout(r, 2500))]); } catch (x) { }
    X.exMode = true; if (window.Local) window.Local.ns('ext');
    if (!exItems().length) return H().toast('ضيف أصناف للخارجي الأول');
    A.idShoot(inp);
  });
  A.exLoad = () => G(async () => { if (window.Local) window.Local.ns('ext'); await exLoadItems(); idMsg(''); btnMsg('exldbtn', 'بنزّل الموديل… 0%'); await window.Local.load(p => btnMsg('exldbtn', 'بنزّل الموديل… ' + (p.pct || 0) + '%')); btnMsg('exldbtn', 'الموديل جاهز ✓'); setTimeout(() => extPage(), 900); });
  A.exSync = () => G(async () => { if (window.Local) window.Local.ns('ext'); await exLoadItems(); await window.Local.load(); await window.Local.sync(p => idMsg('بجهّز الأصناف… ' + p.done + '/' + p.total)); const c = window.Local.count(); idMsg('اتجهز ' + c.ready + ' صنف ✓'); extPage(); });
  A.exItemPhoto = inp => G(async () => {
    const f = inp.files[0]; if (!f) return;
    const b = await U.resizeImage(f, 700);
    const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
    EXF.img = url;
    const pv = document.getElementById('exwrap'); if (pv) pv.innerHTML = exPhotoBox();
  });
  A.exItemSave = () => G(async () => {
    const qEl = document.getElementById('exqty');
    const q0 = Math.max(0, Math.min(99999, parseInt(String((qEl && qEl.value) || '0').replace(/[^\d]/g, ''), 10) || 0));
    const nm = (document.getElementById('exname').value || '').trim();
    if (!nm) return H().toast('اكتب اسم الصنف');
    if (!EXF.img) return H().toast('صوّر الصنف الأول');
    const cat = (document.getElementById('excat').value || '').trim();
    const dsc = (document.getElementById('exdesc') ? document.getElementById('exdesc').value : '').trim();
    const row = { id: DB.uid(), name_ar: nm, name_en: '', category: cat, descr: dsc, img_thumb: EXF.img, site: String(EXF.site || '') };
    // الموقع بيتسجل كمان في الإعدادات (متزامن) عشان يفضل مع الصنف على أي جهاز
    try { const st0 = S().settings || {}; st0.extSiteMap = st0.extSiteMap || {}; if (row.site) st0.extSiteMap[row.id] = row.site; DB.saveSettings(st0).catch(() => { }); } catch (x) { }
    // الصورة بتترفع كمان على سوبابيز (باسكت photos) عشان تتنزّل على أي جهاز تاني
    try { row.photo_path = await extUpload(EXF.img); } catch (x) { }
    if (CLOUD()) {
      const exTry = async r => DB.save('ext_items', r);
      try { await exTry(row); }
      catch (x) {
        const m = String((x && x.message) || x || '');
        // عمود photo_path لسه مش موجود في الجدول: بنحفظ من غيره بدل ما الحفظ كله يفشل
        if (/photo_path/i.test(m)) {
          const r2 = Object.assign({}, row); delete r2.photo_path;
          try { await exTry(r2); } catch (y) { return H().toast('مش قادر يحفظ: ' + String((y && y.message) || y), 8000); }
        }
        else if (/site/i.test(m) && row.site) {
          const r2 = Object.assign({}, row); delete r2.site;
          try { await exTry(r2); } catch (y) { return H().toast('مش قادر يحفظ: ' + String((y && y.message) || y), 8000); }
        }
        else if (row.descr && /descr/i.test(m)) {
          const r2 = Object.assign({}, row); delete r2.descr;
          try { await exTry(r2); } catch (y) { return H().toast('مش قادر يحفظ: ' + String((y && y.message) || y), 8000); }
          H().toast('اتحفظ، بس الوصف محتاج سطر SQL');
        }
        else return H().toast('مش قادر يحفظ: ' + m, 8000);
      }
    }
    else { const a = lsGet(EXI); a.unshift(row); exSetItems( a); }
    EXC.items = [row].concat(EXC.items || []); EXC.hydrated = true;
    // العدد اللي كتبه في الشاشة = رصيد ابتدائي (حركة دخول)، ومش بيتحسب بند في الإذن
    if (q0 > 0) {
      const mv = { id: DB.uid(), item_id: row.id, name: row.name_ar, type: 'entry', qty: q0, moved_on: U.today(), ts: Date.now(), note: 'رصيد ابتدائي' };
      if (CLOUD()) {
        try { await DB.save('ext_moves', mv); EXC.moves = [mv].concat(EXC.moves || []); }
        catch (x) { H().toast('الصنف اتحفظ، بس العدد مش اتحفظ: ' + String((x && x.message) || x), 8000); }
      } else { const a2 = lsGet(EXK); a2.unshift(mv); lsSet(EXK, a2.slice(0, 500)); EXC.moves = [mv].concat(EXC.moves || []); }
    }
    EXF.img = '';
    H().toast('اتحفظ ✓');
    extPage();
  });
  // صور الخارجي بتترفع على باسكت equip-img باسم المستخدم المسجّل (توكن الجلسة)،
  // على مسار ph/<workspace_id>/... زي باقي الصور، وبترجع لينك عام كامل
  const extDelFile = async url => {
    try {
      if (!url) return;
      const m = String(url).match(/object\/(?:public\/)?equip-img\/(.+)$/);
      if (!m) return;
      if (window.DB && DB.delFile) await DB.delFile('equip-img', m[1]);
    } catch (x) { }
  };
  const extUpload = async dataUrl => {
    const C = window.ERP_CONFIG || {}, SB = C.SUPABASE_URL;
    if (!SB) throw new Error('no config');
    const ws = (window.DB && DB.ws) || '';
    if (!ws) throw new Error('مفيش مساحة عمل — سجّل دخول تاني');
    const bl = await (await fetch(dataUrl)).blob();
    const nm = 'ph/' + ws + '/ext' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.jpg';
    if (!DB.upRaw) throw new Error('الرفع مش متاح دلوقتي');
    // v535: أوفلاين أو كلاينت السيرفر لسه مش جاهز = الصورة تتحفظ على الموبايل وتدخل الطابور
    // (قبل كده كانت بترمي NO_SESSION ورسالة «الصورة مش اترفعت» وهو على نت ضعيف)
    if (DB.uploadPhoto) await DB.uploadPhoto(bl, nm);
    else await DB.upRaw(nm, bl);
    const full = SB + '/storage/v1/object/public/equip-img/' + nm;
    try { if (DB.pbSave) DB.pbSave(full, bl); } catch (x) { }
    return full;
  };
  const EXT_IMGS = () => { try { return localStorage.getItem('ex_imgs') === '1'; } catch (x) { return false; } };
  const EXI_SET = v => { try { v ? localStorage.setItem('ex_imgs', '1') : localStorage.removeItem('ex_imgs'); } catch (x) { } };
  const exDone = () => {
    const b = document.getElementById('exdlbtn'); if (!b) return;
    b.style.background = '#0E7A44';
    b.innerHTML = '<b style="font:800 15px/1 system-ui,-apple-system,sans-serif">✓</b>';
    setTimeout(() => {
      b.style.transition = 'transform .42s cubic-bezier(.4,0,.2,1),opacity .42s ease';
      b.style.transform = 'scale(.35)'; b.style.opacity = '0';
      setTimeout(() => { b.style.display = 'none'; }, 430);
    }, 800);
  };
  let EXDL = false;
  // الزرار المدوّر في «أصناف الخارجي»: بيسحب القايمة من جديد ويعرضها، وبعدها يزامن الصور
  A.exRefresh = () => G(async () => {
    try { H().toast('جارٍ تحديث قايمة أصناف الخارجي…'); } catch (x) { }
    try { await exLoadItems(); } catch (x) { }
    try { exListPage(); } catch (x) { }
    try { await A.exPhotos(); } catch (x) { }
  });
  A.exPhotos = () => G(async () => {
    if (EXDL) return; EXDL = true;
    try {
      const its = (exItems() || []).slice();
      let up = 0, dn = 0;
      for (const it of its) {
        if (it.photo_path || !it.img_thumb) continue;
        try {
          it.photo_path = await extUpload(it.img_thumb);
          if (CLOUD()) { try { await DB.save('ext_items', it); } catch (x) { } }
          up++;
        } catch (x) { }
      }
      for (const it of its) {
        if (!it.photo_path) continue;
        if (/^https?:/.test(it.photo_path)) { if (!it.img_thumb) { it.img_thumb = it.photo_path; dn++; } continue; }
        try { const u = await DB.photoLocal(it.photo_path); if (u && !it.img_thumb) { it.img_thumb = u; dn++; } } catch (x) { }
      }
      if (!CLOUD() && (up || dn)) exSetItems( its);
      EXC.items = its;
      EXI_SET(1);
      exDone();
      H().toast(up || dn ? 'اتزامن ' + (up + dn) + ' صورة ✓' : 'كل صور الخارجي موجودة ✓', 3500);
    } finally { EXDL = false; }
  });
  A.exItemDel = (id, back) => G(async () => {
    if (!ADM()) { H().toast('حذف الصنف للمدير بس', 3500); return; }
    const okDel = await new Promise(res => A.askCode('حذف الصنف', 'الصنف هيتشال نهائي من قاعدة البيانات، ومش هينفع ترجّعه.', () => res(true), () => res(false)));
    if (!okDel) return;
    // السحابة: الحذف على السيرفر الأول — مفيش أي شيل محلي قبل ما ينجح
    if (CLOUD()) {
      try { await DB.hardDel('ext_items', id); }
      catch (e) { H().toast('مش قادر يحذف من السيرفر — الصنف زي ما هو', 4000); return; }
    }
    const victim = (EXC.items || []).find(x => x.id === id) || {};
    const y = window.scrollY || 0;
    EXC.items = (EXC.items || []).filter(x => x.id !== id); EXC.hydrated = true;
    try { exSetItems(lsGet(EXI).filter(x => x.id !== id)); } catch (x) { }
    if (victim.photo_path) setTimeout(() => extDelFile(victim.photo_path), 200);
    try { localStorage.removeItem('sg_lm_ok'); } catch (x) { }
    if (back) { A.go('#/ext/list'); } else {
    exListPage();
    const back2 = () => { try { window.scrollTo(0, y); } catch (x) { } };
    requestAnimationFrame(back2); setTimeout(back2, 60); setTimeout(back2, 200); }
    if (window.Local) { window.Local.ns('ext'); setTimeout(() => { try { window.Local.sync().catch(() => { }); } catch (x) { } }, 500); }
    if (!CLOUD()) { exSetItems(lsGet(EXI).filter(x => x.id !== id)); }
  });
  X.ext = extPage;

  X.has = k => ['overdue', 'report', 'label', 'qr', 'pscan', 'jard', 'shapes', 'shelves', 'shelf', 'ident', 'ext'].includes(k);
  X.go = h => { stopCam(); if (h[0] === 'overdue') return overdue(); if (h[0] === 'report') return report(); if (h[0] === 'label') return label(h[1]); if (h[0] === 'qr') return qr(); if (h[0] === 'pscan') return pscan(); if (h[0] === 'jard') return jard(); if (h[0] === 'shapes') return shapes(); if (h[0] === 'ident') return ident(); if (h[0] === 'ext') { if (h[1] === 'new') return exNewPage(h[2] ? decodeURIComponent(h[2]) : ''); if (h[1] === 'site') return exSitePage(decodeURIComponent(h[2] || '')); if (h[1] === 'sitem') return exSeedPage(decodeURIComponent(h[2] || '')); if (h[1] === 'list') return exListPage(); if (h[1] === 'item') return exItemPage(decodeURIComponent(h[2] || '')); if (h[1] === 'moves') return exMovesPage(h[2] || 'all'); if (h[1] === 'docs') return exDocsPage(); return extPage(); } if (h[0] === 'shelves') return shelves(); if (h[0] === 'shelf') return shelf(decodeURIComponent(h[1])); };
})();



