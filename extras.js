// Extras: QR labels + scan, item history, overdue custody, monthly chart, paper-permit scan (review only, never auto-saved)
(function () {
  const H = () => window.APP, e = s => U.e(s), A = (window.A = window.A || {});
  const X = window.Extras = {};
  const OUT = ['delivery', 'custody', 'site', 'disassembly'], IN = ['entry', 'return'];
  const dirOf = t => OUT.includes(t) ? 'out' : IN.includes(t) ? 'in' : 'n';
  const DAY = 864e5, daysSince = d => Math.max(0, Math.floor((Date.now() - new Date(d + 'T00:00:00')) / DAY));
  const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const ICON = { qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h3v3M20 14v6h-3M14 20v-3"/>', warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', chart: '<path d="M4 20V8M10 20V4M16 20v-9M22 20H2"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', ok: '<path d="M5 12l5 5 9-10"/>' };
  const S = () => H().S, page = (t, p, body, on) => H().setPage(H().top(t, p) + body, on || 'home');
  const days = () => { const n = +((S().settings || {}).overdue_days); return n > 0 ? n : 30; };

  // ---------- item matching / history ----------
  function matchLines(i) {
    const s = S(), sns = new Set(s.ids.filter(x => x.item_id === i.id).map(x => U.norm(x.value)).filter(Boolean)), nm = U.norm(i.name);
    return s.lines.filter(l => l.item_id === i.id || (l.sn && sns.has(U.norm(l.sn))) || (nm.length > 3 && U.norm(l.description) === nm));
  }
  X.timeline = function (i) {
    const s = S(), ev = [];
    matchLines(i).forEach(l => { const d = s.docs.find(x => x.id === l.document_id); if (d) ev.push({ d, q: +l.qty || 1, k: dirOf(d.doc_type) }); });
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
    const retKeys = rets.map(d => ({ date: d.doc_date || '', keys: new Set(s.lines.filter(l => l.document_id === d.id).map(l => U.norm(l.sn) || U.norm(l.description))) }));
    s.docs.filter(d => d.doc_type === 'custody').forEach(d => {
      s.lines.filter(l => l.document_id === d.id && !l.struck).forEach(l => {
        const key = U.norm(l.sn) || U.norm(l.description); if (!key) return;
        if (retKeys.some(r => r.date >= (d.doc_date || '') && r.keys.has(key))) return;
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
  X.showPdf = (name, html) => H().guard(async () => { try { await U.pdfPreview(name, html); } catch (z) { U.pdfFail(z); } });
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
  A.rpX = () => H().guard(async () => X.tblXlsx(HDR, repSel().map(rowVals), 'سجل الحركات', 'movements_' + R.f + '_' + R.m + '.xlsx'));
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
  const itemRows = i => matchLines(i).map(l => { const d = S().docs.find(x => x.id === l.document_id); return d ? { d, date: d.doc_date || '', no: d.doc_no || '', type: (U.DOC_TYPES[d.doc_type] || {}).ar || '', desc: l.description || '', sn: l.sn || '', qty: +l.qty || 0, who: d.receiver || d.customer || '', k: dirOf(d.doc_type) } : null; }).filter(Boolean).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  X.stock = i => { const rows = itemRows(i), q = k => rows.filter(r => r.k === k).reduce((a, r) => a + r.qty, 0), dm = rows.find(r => r.k !== 'n'), sh = S().ids.find(x => x.item_id === i.id && x.kind === 'SHELF'); return { n: rows.length, inn: q('in'), out: q('out'), net: q('in') - q('out'), last: dm || null, shelf: sh ? sh.value : '' }; };
  X.eqStock = (items, names) => {
    const s = S(), seen = new Map(); items.forEach(i => matchLines(i).forEach(l => seen.set(l.id, l)));
    const nn = names.map(U.norm).filter(n => n.length > 2); s.lines.forEach(l => { if (nn.includes(U.norm(l.description))) seen.set(l.id, l); });
    const rows = [...seen.values()].filter(l => !l.struck).map(l => { const d = s.docs.find(z => z.id === l.document_id); return d ? { k: dirOf(d.doc_type), qty: +l.qty || 0, sn: l.sn || '' } : null; }).filter(Boolean);
    const q = k => rows.filter(r => r.k === k).reduce((a, r) => a + r.qty, 0), moved = rows.filter(r => r.k !== 'n');
    const ids = []; items.forEach(i => s.ids.filter(z => z.item_id === i.id && z.kind !== 'SECTION' && z.kind !== 'SHELF').forEach(z => ids.push(z.value)));
    const sns = [...new Set(rows.map(r => r.sn).filter(Boolean).concat(ids))];
    return { moved: moved.length, inn: q('in'), out: q('out'), net: q('in') - q('out'), sns };
  };
  X.stat = i => { const dm = itemRows(i).find(r => r.k !== 'n'); return dm ? `<div style="margin-top:6px"><span class="stb ${dm.k === 'out' ? 'out' : 'in'}">${dm.k === 'out' ? 'خرج' : 'في المخزن'}</span></div>` : ''; };
  X.itemHead = function (i) {
    const rows = itemRows(i), dm = rows.find(r => r.k !== 'n'), sh = S().ids.find(x => x.item_id === i.id && x.kind === 'SHELF');
    const st = !dm ? ['none', 'مفيش حركة'] : dm.k === 'out' ? ['out', 'خرج'] : ['in', 'في المخزن'];
    return `<div class=card><div class=ihd><b>${e(i.name || '')}</b><span class="stb ${st[0]}">${st[1]}</span></div><div class=sm style="margin-top:6px">${[i.model, i.size].filter(Boolean).map(e).join(' · ')}</div><div class=fgrid style="margin-top:10px"><div class=fb><small>الرف</small><b>${e(sh ? sh.value : '—')}</b></div><div class=fb><small>آخر حركة</small><b>${dm ? e(U.fmtDate(dm.date)) : '—'}</b></div></div>${rows.length ? `<div class=row style="margin-top:10px"><button class="btn sm sec" style="margin:0" onclick="A.itX('${i.id}')">Excel</button><button class="btn sm sec" style="margin:0" onclick="A.itP('${i.id}')">طباعة</button></div>` : ''}</div>`;
  };
  const HDR2 = ['التاريخ', 'النوع', 'رقم الإذن', 'SN', 'الكمية', 'الطرف'], iv = r => [U.fmtDate(r.date), r.type, r.no, r.sn, r.qty, r.who];
  const itOf = id => S().items.find(x => x.id === id);
  A.itX = id => H().guard(async () => { const i = itOf(id); X.tblXlsx(HDR2, itemRows(i).map(iv), 'سجل الصنف', 'item_history_' + (i.name || '').slice(0, 20) + '.xlsx'); });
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
  A.saveOd = () => H().guard(async () => { const n = parseInt(document.getElementById('odd').value); if (!(n > 0)) return H().toast('اكتب رقم صحيح'); const s = S(); s.settings = Object.assign({}, s.settings, { overdue_days: n }); await DB.saveSettings(s.settings); H().toast('اتحفظ: ' + n + ' يوم'); });

  // ---------- QR labels ----------
  const qrSvg = (txt, size) => { const q = qrcode(0, 'M'); q.addData(txt); q.make(); return q.createImgTag(size || 4, 0); };
  X.qrBtn = () => `<div class=qrb onclick="try{Extras.qrWarm()}catch(e){};A.go('#/qr')"><i>${ic(ICON.qr)}</i><span>مسح QR بالكاميرا</span></div>`;
  X.labelBtn = id => `<button class="btn sec" onclick="A.go('#/label/${id}')">طباعة ملصق QR</button>`;
  function labelHTML(i) {
    const s = S(), ids = s.ids.filter(x => x.item_id === i.id && x.kind !== 'SHELF' && x.kind !== 'SECTION').slice(0, 2).map(x => x.kind + ' ' + x.value).join(' · ');
    return `<div class=lbl><div class=lq>${qrSvg('ERPITEM:' + i.id, 3)}</div><div class=lt><b>${e(i.name || '')}</b><span>${e([i.model, i.size].filter(Boolean).join(' · '))}</span><span dir=ltr>${e(ids || i.part_no || '')}</span></div></div>`;
  }
  let LN = 6;
  async function label(id) {
    try { await window.Lib.load('qrcode'); } catch (x) { }
    const i = S().items.find(x => x.id === id); if (!i) return A.go('#/items');
    page('ملصق QR', e(i.name), `<div class=card><div class=lbls1>${labelHTML(i)}</div><label>عدد الملصقات في الصفحة</label><select onchange="A.lnSet(this.value,'${id}')">${[1, 6, 12, 24].map(n => `<option${n === LN ? ' selected' : ''}>${n}</option>`).join('')}</select><div class=sm style="margin-top:8px">لما تمسح الـQR بالكاميرا من التطبيق بيفتح كارت الصنف وسجل حركته.</div></div><button class="btn red" onclick="A.lnPrint('${id}')">طباعة</button><button class="btn sec" onclick="history.back()">رجوع</button>`, 'items');
  }
  A.lnSet = (v, id) => { LN = +v; };
  A.lnPrint = id => { const i = S().items.find(x => x.id === id); document.getElementById('printRoot').innerHTML = `<div class=lbls>${Array(LN).fill(labelHTML(i)).join('')}</div>`; H().guard(async () => { try { await U.pdf('labels.pdf', document.getElementById('printRoot').innerHTML); } catch (z) { U.pdfFail(z); } }); };

  // ---------- QR scan (camera + file) ----------
  let stream = null, raf = 0, pre = null;
  const stopCam = () => { cancelAnimationFrame(raf); if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if (pre) { pre.then(s => { try { s.getTracks().forEach(t => t.stop()); } catch (e) { } }).catch(() => { }); pre = null; } };
  X.qrWarm = function () { try { if (pre || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return; pre = navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); pre.catch(() => { pre = null; }); } catch (e) { } };
  window.addEventListener('hashchange', stopCam);
  function handleQR(txt) {
    const s = S(); txt = String(txt || '').trim(); stopCam();
    if (txt.startsWith('ERPITEM:')) { const id = txt.slice(8); if (s.items.find(x => x.id === id)) return A.go('#/item/' + id); H().toast('الصنف ده مش موجود في المخزن'); return A.go('#/items'); }
    s.sq = txt; A.go('#/search');
  }
  async function qr() {
    let pending, perr;
    try { pending = pre || navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); pre = null; } catch (x) { perr = x; }
    const jsqrP = Promise.resolve().then(() => window.Lib.load('jsqr')).catch(() => { });
    page('مسح QR', 'وجّه الكاميرا على الملصق', `<div class=card><div class=qrv id=qvv><video id=qv playsinline muted autoplay disablepictureinpicture></video><div class=qrf></div></div><div class=sm id=qmsg style="margin-top:8px"></div><label style="margin-top:10px">أو صورة فيها QR</label><label class="btn sec" style="margin:6px 0 0;width:100%;display:block;text-align:center;font-size:15px">اختيار صورة<input type=file accept="image/*" hidden onchange="A.qrFile(this)"></label></div><button class="btn sec" onclick="history.back()">رجوع</button>`, 'search');
    try {
      if (perr) throw perr;
      stream = await pending;
      const v = document.getElementById('qv'); if (!v) { stopCam(); return; }
      v.srcObject = stream; v.muted = true; v.playsInline = true;
      const box = document.getElementById('qvv'); if (box) box.classList.add('live');
      try { await v.play(); } catch (e) { }
      const msg = document.getElementById('qmsg'); if (msg) msg.textContent = 'بيدور على QR...';
      const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
      const tick = () => { if (!stream) return; if (v.videoWidth) { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const d = cx.getImageData(0, 0, cv.width, cv.height), r = window.jsQR && jsQR(d.data, d.width, d.height); if (r && r.data) return handleQR(r.data); } raf = requestAnimationFrame(tick); };
      tick();
    } catch (x) { const m = document.getElementById('qmsg'); if (m) m.textContent = 'الكاميرا مش متاحة (' + (x.name || 'خطأ') + '). استخدم الصورة من تحت.'; }
  }
  A.qrFile = inp => H().guard(async () => {
    const f = inp.files[0]; if (!f) return; const bmp = await createImageBitmap(f); const sc = Math.min(1, 1400 / Math.max(bmp.width, bmp.height)); const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * sc); cv.height = Math.round(bmp.height * sc); const cx = cv.getContext('2d'); cx.drawImage(bmp, 0, 0, cv.width, cv.height); const d = cx.getImageData(0, 0, cv.width, cv.height); const r = jsQR(d.data, d.width, d.height);
    if (r && r.data) handleQR(r.data); else H().toast('مقدرتش أقرا QR في الصورة');
  });

  // ---------- scan a paper permit (prefill only, never saved) ----------
  let PS = null;
  const PPROMPT = 'You read a photo of a paper warehouse permit (delivery / receipt / custody) from an oilfield equipment store, in Arabic and English. Return ONLY JSON: {"doc_date":"YYYY-MM-DD or empty","customer":"","eq_description":"","unclear":["names of top-level fields among doc_date, customer, eq_description that are blurry, cut off or doubtful"],"lines":[{"description":"","qty":number,"sn":"","pn":"","unclear":["names among description, qty, sn, pn that are blurry or doubtful"]}]}. Copy text exactly as written. If a value is not clearly readable leave it empty (or qty 1 if the quantity is not readable). Do not guess or invent anything. Do not include prices or costs.';
  X.pscanCard = () => `<div class=insa" style="display:none"></div><div class=qrb style="margin:12px 16px 0" onclick="A.go('#/pscan')"><i>${ic(ICON.cam)}</i><span>صوّر ورقة إذن وراجع بنودها</span></div>`.replace('<div class=insa" style="display:none"></div>', '');
  function pscan() {
    PS = PS || { img: '', busy: false, err: '', r: null, type: 'delivery' }; renderPS();
  }
  function renderPS() {
    const has = window.Vision && Vision.key(), r = PS.r;
    page('تصوير ورقة إذن', 'بيقرا الورقة وبيجهز البنود. أنت اللي بتراجع وتحفظ', `<div class=card>${has ? '' : '<div class=sm style="color:#ffc857;margin-bottom:8px">مفيش مفتاح قراءة. سجّله من الإعدادات الأول.</div>'}<div class=row><label class="btn" style="margin:0;cursor:pointer;display:block;text-align:center;font-size:15px;padding:0 6px">صورة من الجهاز<input type=file accept="image/*" hidden onchange="A.psPick(this)"></label><label class="btn sec" style="margin:0;cursor:pointer;display:block;text-align:center;font-size:15px;padding:0 6px">الكاميرا<input type=file accept="image/*" capture=environment hidden onchange="A.psPick(this)"></label></div><button class="btn sec sm" style="margin:10px 0 0" onclick="A.go('#/doc/new/${PS.type}')">أعمل الإذن بإيدي من غير صورة</button>${PS.img ? `<img class=ph src="${PS.img}" style="height:auto;margin-top:10px">` : ''}${PS.busy ? '<div class=sm style="margin-top:8px">بيقرا الورقة...</div>' : ''}${PS.err ? `<div class=sm style="margin-top:8px;color:#ff6b76">${e(PS.err)}</div>` : ''}</div>` +
      (r ? `<div class=card><div class=hd><b>اللي اتقرى</b><span class=sm>${r.lines.length} بند</span></div><label>نوع الإذن</label><select onchange="A.psType(this.value)">${Object.entries(U.DOC_TYPES).map(([k, v]) => `<option value="${k}"${PS.type === k ? ' selected' : ''}>${v.ar}</option>`).join('')}</select><div class=fgrid style="margin-top:12px"><div class="fb${r.fl.customer ? ' yl' : ''}"><small>العميل${r.fl.customer ? ' · مش واضح' : ''}</small><b>${e(r.customer || '—')}</b></div><div class="fb${r.fl.doc_date ? ' yl' : ''}"><small>التاريخ${r.fl.doc_date ? ' · مش واضح' : ''}</small><b>${e(r.doc_date || '—')}</b></div></div>${r.lines.map((l, k) => `<div class="ln${Object.keys(l.fl).length ? ' yl' : ''}"><b>${k + 1}.</b> ${e(l.description || '(مش واضح، سيبناه فاضي)')} <span class=sm>× ${l.qty}${l.fl.qty ? ' (الكمية مش واضحة)' : ''}${l.sn ? ' · SN ' + e(l.sn) : ''}${l.pn ? ' · PN ' + e(l.pn) : ''}</span></div>`).join('')}<div class=sm style="margin-top:8px">ده مش محفوظ. هيتفتح في نموذج الإذن وتراجعه وتعدله وبعدين تدوس حفظ. رقم الإذن بيتسيب فاضي.</div></div><button class="btn red" onclick="A.psOpen()">افتح للمراجعة</button>` : '') + '<button class="btn sec" onclick="history.back()">رجوع</button>', 'docs');
  }
  A.psFor = t => { PS = { img: '', busy: false, err: '', r: null, type: t }; A.go('#/pscan'); };
  A.psType = v => { PS.type = v; };
  A.psPick = inp => H().guard(async () => {
    const f = inp.files[0]; if (!f) return; const b = await U.resizeImage(f, 1600); PS.img = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); PS.r = null; PS.err = ''; renderPS();
    if (!Vision.key()) return; PS.busy = true; renderPS();
    try { PS.r = await X.readPermit(PS.img); } catch (x) { PS.err = 'القراءة فشلت: ' + (x.message || x) + '. تقدر تعمل الإذن بإيدك.'; }
    PS.busy = false; renderPS();
  });
  X.parsePermit = function (txt) {
    let o; try { o = JSON.parse(String(txt).replace(/^```json|```$/g, '').trim()); } catch (x) { throw new Error('الرد مش مفهوم'); }
    const t = v => String(v == null ? '' : v).trim(), date = /^\d{4}-\d{2}-\d{2}$/.test(t(o.doc_date)) ? t(o.doc_date) : '';
    const ul = a => Array.isArray(a) ? a.map(t) : [], lines = (Array.isArray(o.lines) ? o.lines : []).map(l => { const u = ul(l && l.unclear), q = +(l && l.qty); const r = { description: t(l && l.description), qty: Math.max(1, Math.round(q) || 1), sn: t(l && l.sn), pn: t(l && l.pn) }; r.fl = {}; if (!r.description || u.includes('description')) r.fl.description = 1; if (!(q > 0) || u.includes('qty')) r.fl.qty = 1; if (u.includes('sn')) r.fl.sn = 1; if (u.includes('pn')) r.fl.pn = 1; return r; }).filter(l => l.description || l.sn || l.pn || Object.keys(l.fl).length);
    const uu = ul(o.unclear), r = { doc_date: date, customer: t(o.customer), eq_description: t(o.eq_description), lines }; r.fl = {}; ['doc_date', 'customer', 'eq_description'].forEach(k => { if (!r[k] || uu.includes(k)) r.fl[k] = 1; });
    return r;
  };
  X.readPermit = async function (dataUrl) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(Vision.model()) + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Vision.key() }, body: JSON.stringify({ contents: [{ parts: [{ text: PPROMPT }, { inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] } }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }) });
    if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (x) { } throw new Error('الخدمة رجّعت خطأ ' + r.status + (m ? ': ' + m : '')); }
    const j = await r.json(), p = (((j.candidates || [])[0] || {}).content || {}).parts; if (!p || !p[0]) throw new Error('الرد فاضي');
    return X.parsePermit(p[0].text);
  };
  A.psOpen = () => { const r = PS.r, h = H(); if (!r) return; const y = new Date().getFullYear();
    h.S.F = { doc: { id: DB.uid(), isNew: true, doc_type: PS.type, doc_year: y, doc_no: '', sys_no: '', doc_date: r.doc_date || U.today(), revision: 1, customer: r.customer, eq_description: r.eq_description, maintenance_name: '', warehouse_name: '', confirm_name: '', receiver: '', vehicle_no: '', driver: '', vehicle_note: '' }, lines: r.lines.map(l => Object.assign(h.blankLine(), { description: l.description, qty: l.qty, sn: l.sn, pn: l.pn })), orig: [], keep: true };
    X.flags = { doc: Object.assign({}, r.fl), lines: r.lines.map(l => Object.assign({}, l.fl)) };
    PS = null; const hs = '#/doc/new/' + h.S.F.doc.doc_type; if (location.hash === hs) h.route(); else location.hash = hs; };

  X.has = k => ['overdue', 'report', 'label', 'qr', 'pscan'].includes(k);
  X.go = h => { stopCam(); if (h[0] === 'overdue') return overdue(); if (h[0] === 'report') return report(); if (h[0] === 'label') return label(h[1]); if (h[0] === 'qr') return qr(); if (h[0] === 'pscan') return pscan(); };
})();
