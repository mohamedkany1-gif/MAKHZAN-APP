// Sigma permit print template (A4) + Excel export/import in the same column order as permit 2673.
(function () {
  const e = U.e;
  const DEFAULT_TPL = {
    company_en: 'SIGMA PETROLEUM SERVICES CO.', dept_en: 'Equipment Division', branch: 'SIGMA BASE',
    company_ar: 'شركة سيجما للخدمات البترولية', dept_ar: 'قسم المعدات',
    confirm_name: 'حسام الدين محمد',
    receipt_phrase: 'استلمت مشمول الاذن بعد الفحص والمعاينة حيث وجدت الأصناف والمقاسات والكميات مطابقة وأصبح الاستلام نهائيا.',
    footer_note: 'ملحوظة / عدم التعديل او الشطب في بنود اذن التسليم .. كتابة اي تعليق على الاذن يكون في النسخة الخاصة بالمستلم',
    form_title_en: 'Request A blance Statement'
  };
  const tpl = s => Object.assign({}, DEFAULT_TPL, s || {});
  // ---------- v501: QR الإذن ----------
  // الشكل المعتمد: جوّه خانة الترويسة على اليمين، على الحرف، في النص بالظبط، من غير إطار ولا كلام تحته.
  const permitPayload = d => 'MAKHZAN:PERMIT:' + String((d && d.doc_no) || '') + ':TYPE:' + String((d && d.doc_type) || '');
  // v506: الـQR بيتّرسم على canvas ويتحول PNG. قبل كده كان GIF data URL، والـGIF مش بيترسم
  // جوه SVG foreignObject في WebView أندرويد (ومعاه الـQR كان بيطلع فاضي في الـPDF).
  function qrPNG(text) {
    try {
      if (!text || !window.qrcode) return '';
      const q = window.qrcode(6, 'M');
      q.addData(String(text)); q.make();
      const n = q.getModuleCount(), S = 6, PAD = 2, size = (n + PAD * 2) * S; // v507: 6px/وحدة (270px) عشان الـQR المكبّر يفضل حاد في الطباعة
      const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
      const cx = cv.getContext('2d');
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size);
      cx.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) cx.fillRect((c + PAD) * S, (r + PAD) * S, S, S);
      return cv.toDataURL('image/png');
    } catch (x) { return ''; }
  }
  // v506: لو مكتبة الـQR مش موجودة (index.html قديم في الكاش) بنحمّلها ونكمّل الصورة بعدها
  let QR_P = null;
  function ensureQR() {
    if (window.qrcode) return Promise.resolve();
    if (QR_P) return QR_P;
    QR_P = new Promise(res => {
      try { if (window.Lib && Lib.load) { Lib.load('qrcode').then(res, res); return; } } catch (x) { }
      try { const sc = document.createElement('script'); sc.src = 'qrcode.js'; sc.onload = () => res(); sc.onerror = () => res(); document.head.appendChild(sc); } catch (x) { res(); }
    }).then(() => { try { fillQR(document); } catch (x) { } });
    return QR_P;
  }
  function fillQR(root) {
    try {
      const box = root || document;
      const list = box.querySelectorAll ? box.querySelectorAll('img[data-qr]') : [];
      Array.prototype.forEach.call(list, im => {
        const p = im.getAttribute('data-qr') || '';
        const src = p ? qrPNG(p) : '';
        if (src) { im.setAttribute('src', src); im.removeAttribute('data-qr'); }
      });
    } catch (x) { }
  }
  function qrCell(doc) {
    const pay = (doc && doc.doc_no) ? permitPayload(doc) : '';
    if (!pay) return '<td class=qr></td>';
    const src = qrPNG(pay);
    if (src) return '<td class=qr><img src="' + src + '" alt=""></td>';
    ensureQR();
    return '<td class=qr><img data-qr="' + pay.replace(/"/g, '&quot;') + '" alt=""></td>';
  }
  try { window.SheetQR = { payload: permitPayload, url: qrPNG, cell: qrCell, fill: fillQR, ready: ensureQR }; } catch (x) { }
  // Header label of the maintenance signature box: per-document, default MAINTENANCE (OPERATION on the entry receipt).
  const mlabel = d => { d = d || {}; const v = d.maint_label; if (d.maint_custom) return v || ''; if (v === 'MAINTENANCE' || v === 'OPERATION') return v; return d.doc_type === 'return' ? 'OPERATION' : 'MAINTENANCE'; };
  function totals(lines) { return lines.filter(l => !l.struck && ((String(l.description || '').trim()) || (String(l.sn || '').trim()) || (String(l.pn || '').trim()))).reduce((a, l) => a + (U.num(l.qty) || 0), 0); }

  // v559: الاسم الإنجليزي للطباعة (المعاينة + PDF + إكسل). العربي يفضل على الشاشة بس.
  const LAT = /[A-Za-z]/;
  const printName = (l, resolve) => {
    const d = String((l && l.description) || '');
    let en = '';
    try {
      const r = resolve ? resolve(l) : null;
      // v569: صفوف جدول items الاسم الإنجليزي فيها اسمه description مش name_en — كان بيطبع عربي.
      if (r) { en = String(r.name_en || '').trim(); if (!en && LAT.test(String(r.descr || ''))) en = String(r.descr || '').trim(); if (!en && LAT.test(String(r.description || ''))) en = String(r.description || '').trim(); }
    } catch (x) { }
    if (en) return en;
    return d;                      // البند اللي فيه لاتيني أصلاً بيتطبع زي ما هو، والعربي برضه زي ما هو
  };
  function sheetHTML(doc, lines, settings, resolve) {
    const T = tpl(settings && settings.template), logo = (settings && settings.logo) || 'logo.png';
    if (window.Forms && Forms.has(doc.doc_type)) return doc.doc_type === 'wo' ? Forms.woHTML(doc, lines, settings, T) : doc.doc_type === 'pr' ? Forms.prHTML(doc, lines, settings, T, logo) : Forms.retHTML(doc, lines, settings, T, logo);
    const dt = U.DOC_TYPES[doc.doc_type] || U.DOC_TYPES.delivery;
    const many = lines.length > 24;
    const tot = totals(lines);
    const rows = lines.map((l, i) => `<tr${l.struck ? ' class=struck' : ''}><td>${i + 1}</td><td>${e(l.pr || '')}</td>${descCell(l, resolve)}<td>${l.qty != null && l.qty !== '' ? e(l.qty) : ''}</td><td>${l.meters ? e(l.meters) : ''}</td><td>${l.tons ? e(l.tons) : ''}</td></tr>`).join('');
    const MINROWS = 24, fillN = Math.max(0, MINROWS - lines.length), fillRows = Array(fillN).fill('<tr class=fillr><td></td><td></td><td></td><td></td><td></td><td></td></tr>').join('');
    return `<div class="sheet${many ? ' many' : ''}">
<table class="t hdrT"><tr class=hdr><td class=l><b class=serif>SIGMA</b> ${e(T.company_en.replace(/^SIGMA\s*/i, ''))}<br>${e(T.dept_en)}</td><td class=logo><img src="${e(logo)}"><br><b>${e(T.branch)}</b></td><td class="ar r qrpad">${e(T.company_ar)}<br>${e(T.dept_ar)}</td>${qrCell(doc)}</tr></table>
<table class="t up"><tr><td class="l bold" style="width:40%">${e(dt.en === 'Delivery Receipt' ? 'Delivery Receipt' : dt.en)}</td><td style="width:22%" class="sysno">${e(doc.sys_no || '')}</td><td class="ar r big">${e(dt.title)}</td></tr>
<tr><td class="c bold">${e(T.form_title_en)} &nbsp;<span class=red>NO</span></td><td><span class=noy>${e(doc.doc_no || '')}</span> &nbsp;${e(doc.doc_year || '')}</td><td class="ar r">${e(dt.ar)}</td></tr></table>
<table class="t up"><tr><td class=lab style="width:13%">Date</td><td class=bold>${e(U.fmtDate(doc.doc_date))}</td><td class="lab ar" style="width:13%">التاريخ</td></tr>
<tr><td class=lab>Customer</td><td>${doc.site ? e(doc.site) + (doc.customer ? '<br>' + e(doc.customer) : '') : e(doc.customer)}</td><td class="lab ar">العميل</td></tr>
<tr><td class=lab>Eq Description</td><td class=ar>${e(doc.eq_description)}</td><td class="lab ar">بيان المعدة</td></tr></table>
<table class="t items"><colgroup><col style="width:7%"><col style="width:8%"><col><col style="width:8%"><col style="width:8%"><col style="width:8%"></colgroup>
<thead><tr class=lab><th>Item<br>البند</th><th>P.R</th><th>Description<br>بيان الصنف</th><th>عدد</th><th>متر</th><th>ك/طن</th></tr></thead><tbody>${rows}${fillRows}
<tr class=tot><td colspan=3 class=ar>${e(U.tafqeet(tot))} فقط &nbsp;·&nbsp; قطعة لا غير</td><td><b>${tot || ''}</b></td><td></td><td></td></tr></tbody></table>
<table class="t sig up"><tr class=lab><td>CONFIRM</td><td>${e(mlabel(doc))}</td><td>WARE HOUSE</td></tr><tr><td class=ar>${e(doc.confirm_name || T.confirm_name)}</td><td class=ar>${e(doc.maintenance_name || doc.maintenance_name2 || '')}</td><td class=ar>${e(doc.warehouse_name)}</td></tr><tr><td class=ar>${e(doc.confirm_name2 || doc.confirm_name || T.confirm_name)}</td><td class=ar>${e(doc.maintenance_name2 || doc.maintenance_name)}</td><td class=ar>${e(doc.warehouse_name2 || doc.warehouse_name)}</td></tr></table>
<div class=note2>${e(T.receipt_phrase)}</div>
<table class="t sig"><tr><td class=lab style="width:13%">Receiver</td><td>${e(doc.receiver)}</td><td class=ar style="width:11%">المستلم</td><td class=yel style="width:15%">${e(doc.vehicle_no || '#N/A')}</td><td class=ar style="width:12%">رقم السيارة</td><td style="width:14%">${e(doc.driver || '#N/A')}</td><td class=ar style="width:9%">السائق</td></tr>
<tr><td class=lab>Signature</td><td>${e(doc.receiver_sign || '')}</td><td class=ar>التوقيع</td><td>${e(doc.vehicle_note || '#N/A')}</td><td class=ar>بيان السيارة</td><td>${e(doc.driver_sign || '#N/A')}</td><td class=ar>التوقيع</td></tr></table>
<div class=note3>${e(T.footer_note)}</div></div>`;
  }

  // ---------- Excel export (ExcelJS) : same boxes/proportions as the printed sheet ----------
  const PX = [60, 65, 155, 55, 60, 56, 59, 50, 65, 15, 68, 37, 30, 67];
  const lineDesc = (l, resolve) => String(printName(l, resolve) || '').replace(/\n+/g, ' - ') + (l.pn ? ' MN:' + l.pn : '') + (l.sn ? ' SN:' + l.sn : '');
  // v450: اتجاه خانة الوصف بيتحدد من النص نفسه (فيه عربي = من اليمين)، مش من أول حرف في السطر.
  // قبل كده كان unicode-bidi:plaintext، فسطر يبدأ برقم أو حرف لاتيني كان بيقلب اتجاهه كله
  // والعربي يروح الطرف التاني من الصف. والأرقام (MN/SN) بقت معزولة في bdi عشان ما تتقسمش.
  const AR = /[\u0600-\u06FF]/;
  const descCell = (l, resolve) => {
    // v458: «تالف» بتطلع عنصر لوحده في أقصى يمين الخانة، مش وسط النص الإنجليزي
    let dsc = printName(l, resolve), talf = '';
    if (dsc.indexOf('تالف') >= 0) { talf = 'تالف'; dsc = dsc.replace(/تالف/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/\n{2,}/g, '\n').trim(); }
    const ar = AR.test(dsc);
    const tail = (l.pn ? ' <bdi class=pnx dir=ltr>MN:' + e(l.pn) + '</bdi>' : '') + (l.sn ? ' <bdi class=pnx dir=ltr>SN:' + e(l.sn) + '</bdi>' : '');
    return '<td class=d style="direction:' + (ar ? 'rtl' : 'ltr') + ';white-space:pre-line">' + (talf ? '<span class=talf>' + talf + '</span>' : '') + e(dsc) + tail + '</td>';
  };
  async function exportDocXlsx(doc, lines, settings, resolve) {
    const T = tpl(settings && settings.template), dt = U.DOC_TYPES[doc.doc_type] || U.DOC_TYPES.delivery;
    await window.Lib.load('exceljs'); const wb = new ExcelJS.Workbook(); wb.creator = 'Sigma Store';
    const ws = wb.addWorksheet(String(dt.en || 'Permit').replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31), { views: [{ rightToLeft: false, showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: lines.length > 24 ? 0 : 1, horizontalCentered: true, margins: { left: .4, right: .4, top: .4, bottom: .4, header: 0, footer: 0 } } });
    ws.columns = PX.map(p => ({ width: (p - 5) / 7 }));
    const thin = { style: 'thin', color: { argb: 'FF000000' } }, B = { top: thin, left: thin, bottom: thin, right: thin };
    const GRAY = 'FFF0F0F0';
    const put = (r, c1, c2, v, o) => { o = o || {}; if (c2 > c1) ws.mergeCells(r, c1, r, c2); const c = ws.getCell(r, c1); c.value = v; c.alignment = { horizontal: o.h || 'center', vertical: o.v || 'middle', wrapText: true, readingOrder: o.rtl ? 'rtl' : undefined, indent: o.ind != null ? o.ind : (o.h === 'left' || o.h === 'right' ? 1 : 0) }; c.font = { name: 'Arial', size: o.size || 10, bold: o.bold !== false && !o.plain, color: o.color ? { argb: o.color } : undefined }; if (o.fill) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: o.fill } }; for (let k = c1; k <= c2; k++) for (let rr = r; rr <= (o.r2 || r); rr++) ws.getCell(rr, k).border = B; };
    const H = (r, px) => { ws.getRow(r).height = px * 0.75; };
    let r = 1; H(r, 71);
    put(r, 1, 4, T.company_en + '\n' + T.dept_en, { h: 'left', size: 10, rtl: 0 });
    put(r, 5, 7, T.branch, { size: 11, v: 'bottom' });
    put(r, 8, 14, T.company_ar + '\n' + T.dept_ar, { h: 'right', size: 11, rtl: 1, ind: 5 });
    // v501: QR الإذن في نفس خانة الترويسة على اليمين (نفس الشكل المطبوع)
    try {
      const png = doc.doc_no ? qrPNG(permitPayload(doc)) : '';
      if (png) { const iid = wb.addImage({ base64: png.split(',')[1], extension: 'png' }); ws.addImage(iid, { tl: { col: 13.15, row: 0.06 }, ext: { width: 48, height: 48 } }); }
    } catch (x) { }
    try { if (!window.LOGO_B64 && window.APP && APP.needLogo) await APP.needLogo(); const src = (settings && settings.logo && /^data:image/.test(settings.logo)) ? settings.logo.split(',')[1] : window.LOGO_B64; const ext = (settings && settings.logo && /jpeg|jpg/.test(settings.logo.slice(0, 30))) ? 'jpeg' : 'png'; const id = wb.addImage({ base64: src, extension: ext }); ws.addImage(id, { tl: { nativeCol: 5, nativeColOff: 8742, nativeRow: 0, nativeRowOff: 37275 }, ext: { width: 36, height: 45 } }); } catch (x) { }
    r++; H(r, 31); put(r, 1, 4, dt.en, { h: 'left' }); put(r, 5, 7, doc.sys_no || '', { color: 'FF0A7BBF', size: 11 }); put(r, 8, 14, dt.title, { h: 'right', size: 16, rtl: 1 });
    r++; H(r, 26); put(r, 1, 4, T.form_title_en + '   NO', {}); put(r, 5, 6, doc.doc_no || '', { fill: 'FFFFF200', color: 'FFCC0000' }); put(r, 7, 7, doc.doc_year || '', { plain: true }); put(r, 8, 14, dt.ar, { h: 'right', rtl: 1, plain: true });
    [['Date', U.fmtDate(doc.doc_date), 'التاريخ'], ['Customer', doc.customer || '', 'العميل'], ['Eq Description', doc.eq_description || '', 'بيان المعدة']].forEach((x, i) => { r++; H(r, 25); put(r, 1, 2, x[0], { fill: GRAY }); put(r, 3, 11, x[1], { rtl: 1, plain: i === 1 }); put(r, 12, 14, x[2], { fill: GRAY, rtl: 1 }); });
    r++; const hr = r; H(r, 42);
    put(r, 1, 1, 'Item\nالبند', { fill: GRAY }); put(r, 2, 2, 'P.R', { fill: GRAY }); put(r, 3, 10, 'Description\nبيان الصنف', { fill: GRAY }); put(r, 11, 11, 'عدد', { fill: GRAY }); put(r, 12, 13, 'متر', { fill: GRAY }); put(r, 14, 14, 'ك/طن', { fill: GRAY });
    lines.forEach((l, i) => { r++; const d = lineDesc(l, resolve); H(r, d.length > 78 ? 44 : 27); put(r, 1, 1, i + 1, { plain: true }); put(r, 2, 2, l.pr || '', { plain: true }); put(r, 3, 10, d, { rtl: 1, plain: true }); put(r, 11, 11, U.num(l.qty), { plain: true }); put(r, 12, 13, U.num(l.meters), { plain: true }); put(r, 14, 14, U.num(l.tons), { plain: true }); });
    for (let k = lines.length; k < 24; k++) { r++; H(r, 27); put(r, 1, 1, '', { plain: true }); put(r, 2, 2, '', { plain: true }); put(r, 3, 10, '', { plain: true }); put(r, 11, 11, '', { plain: true }); put(r, 12, 13, '', { plain: true }); put(r, 14, 14, '', { plain: true }); }
    const tot = totals(lines);
    r++; H(r, 25); put(r, 1, 10, U.tafqeet(tot) + ' فقط  ·  قطعة لا غير', { rtl: 1 }); put(r, 11, 11, tot || ''); put(r, 12, 13, ''); put(r, 14, 14, '');
    r++; H(r, 29); put(r, 1, 3, 'CONFIRM', { fill: GRAY }); put(r, 4, 8, mlabel(doc), { fill: GRAY }); put(r, 9, 14, 'WARE HOUSE', { fill: GRAY });
    r++; H(r, 29); put(r, 1, 3, doc.confirm_name || T.confirm_name, { rtl: 1 }); put(r, 4, 8, doc.maintenance_name || doc.maintenance_name2 || '', { rtl: 1 }); put(r, 9, 14, doc.warehouse_name || '', { rtl: 1 });
    r++; H(r, 29); put(r, 1, 3, doc.confirm_name2 || doc.confirm_name || T.confirm_name, { rtl: 1 }); put(r, 4, 8, doc.maintenance_name2 || doc.maintenance_name || '', { rtl: 1 }); put(r, 9, 14, doc.warehouse_name2 || doc.warehouse_name || '', { rtl: 1 });
    r++; H(r, 28); put(r, 1, 14, T.receipt_phrase, { rtl: 1, size: 9 });
    r++; H(r, 29); put(r, 1, 2, 'Receiver', { fill: GRAY }); put(r, 3, 3, doc.receiver || '', { rtl: 1 }); put(r, 4, 5, 'المستلم', { rtl: 1 }); put(r, 6, 7, doc.vehicle_no || '#N/A', { fill: 'FFFFF200' }); put(r, 8, 9, 'رقم السيارة', { rtl: 1 }); put(r, 10, 12, doc.driver || '#N/A', { rtl: 1, plain: true }); put(r, 13, 14, 'السائق', { rtl: 1 });
    r++; H(r, 29); put(r, 1, 2, 'Signature', { fill: GRAY }); put(r, 3, 3, doc.receiver_sign || ''); put(r, 4, 5, 'التوقيع', { rtl: 1 }); put(r, 6, 7, doc.vehicle_note || '#N/A', { rtl: 1, plain: true }); put(r, 8, 9, 'بيان السيارة', { rtl: 1 }); put(r, 10, 12, doc.driver_sign || '#N/A', { plain: true }); put(r, 13, 14, 'التوقيع', { rtl: 1 });
    r++; H(r, 34); put(r, 1, 14, T.footer_note, { rtl: 1, size: 10 });
    const buf = await wb.xlsx.writeBuffer();
    return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // ---------- Excel import (reads the same layout, tolerant) ----------
  const cellText = c => { if (c == null) return ''; if (c.richText) return c.richText.map(x => x.text).join(''); if (c.result != null) return String(c.result); if (c instanceof Date) return U.parseDate(c); if (typeof c === 'object' && c.text) return String(c.text); return String(c); };
  async function parseDocXlsx(buffer) {
    await window.Lib.load('exceljs'); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buffer);
    const ws = wb.worksheets[0]; if (!ws) throw new Error('الملف فاضي');
    const grid = []; ws.eachRow({ includeEmpty: true }, (row, rn) => { const a = []; for (let c = 1; c <= 14; c++) a.push(cellText(row.getCell(c).value).trim()); grid[rn] = a; });
    const doc = { doc_type: 'delivery' }, lines = [];
    const after = (rn, label) => { const row = grid[rn] || []; const L = U.norm(label); const i = row.findIndex(x => U.norm(x) === L); if (i < 0) return null; for (let k = i + 1; k < row.length; k++) if (row[k] && U.norm(row[k]) !== L) return row[k]; return null; };
    let hdrRow = -1;
    for (let rn = 1; rn < grid.length; rn++) {
      const row = grid[rn]; if (!row) continue; const n = row.map(U.norm);
      if (n.some(x => x === 'p.r' || x === 'pr') && hdrRow < 0) { hdrRow = rn; break; }
      let no = -1; n.forEach((x, k) => { if (x === 'no' || / no$/.test(x)) no = k; });
      if (no >= 0) { const v = row.slice(no + 1).filter((x, i, a) => x && U.norm(x) !== n[no] && x !== a[i - 1]); if (v[0] && /^\d+(\.0)?$/.test(String(v[0]))) doc.doc_no = String(v[0]).replace(/\.0$/, ''); if (v[1] && /^\d{4}$/.test(String(v[1]))) doc.doc_year = +v[1]; }
      const d = after(rn, 'Date'); if (d) doc.doc_date = U.parseDate(d) || U.today();
      const cu = after(rn, 'Customer'); if (cu) doc.customer = cu;
      const eq = after(rn, 'Eq Description'); if (eq) doc.eq_description = eq;
      const sy = n.findIndex(x => /^\d{6,8}$/.test(x)); if (sy >= 0 && !doc.sys_no) doc.sys_no = row[sy];
    }
    if (hdrRow < 0) throw new Error('مش لاقي جدول البنود (عمود P.R) في الملف');
    const h = grid[hdrRow].map(U.norm);
    const col = (re) => h.findIndex(x => re.test(x));
    const cPr = col(/^p\.?r$/), cDesc = col(/description|بيان/), cQty = col(/^عدد|qty/), cM = col(/^متر|meter/), cT = col(/ك\/طن|kg|ton/), cSn = col(/^sn/), cPn = col(/^pn|^mn/);
    for (let rn = hdrRow + 1; rn < grid.length; rn++) {
      const row = grid[rn]; if (!row) continue; const first = U.norm(row.join(' '));
      if (/confirm|فقط|لا غير/.test(first) && !row[cDesc >= 0 ? cDesc : 2 - 0]) break;
      if (/^(confirm|اربعون|.*فقط)/.test(U.norm(row[0] || row[2] || '')) ) break;
      const desc = row[cDesc >= 0 ? cDesc : 2]; if (!desc || /فقط\s*·?\s*قطعه لا غير/.test(U.norm(desc))) { if (/فقط/.test(U.norm(desc || ''))) break; continue; }
      let dd = desc, sn = cSn >= 0 ? row[cSn] : '', pn = cPn >= 0 ? row[cPn] : ''; let m = dd.match(/\s+SN\s*:\s*(\S+)\s*$/i); if (m) { sn = m[1]; dd = dd.slice(0, m.index); } m = dd.match(/\s+(?:PN|MN)\s*:\s*(\S+)\s*$/i); if (m) { pn = m[1]; dd = dd.slice(0, m.index); } lines.push({ pr: row[cPr >= 0 ? cPr : 1] || 'S.B', description: dd, qty: U.num(row[cQty >= 0 ? cQty : 3]), meters: U.num(row[cM >= 0 ? cM : 4]), tons: U.num(row[cT >= 0 ? cT : 5]), sn, pn });
    }
    return { doc, lines };
  }

  window.Sheet = { DEFAULT_TPL, tpl, sheetHTML, exportDocXlsx, parseDocXlsx, totals, mlabel };
})();

