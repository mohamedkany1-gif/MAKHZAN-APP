// Sigma official forms: Work Order (4 types), Purchasing Request (PUF-10-01), Return (Entry Receipt style).
// Styled by the .fm-* block at the end of app.css; page geometry comes from the shared .sheet box.
(function () {
  const e = U.e;
  const HOSSAM = 'حسام الدين محمد', KHALED = 'خالد';
  const WO_TYPES = { ACC: { code: 'WO/ACC', ar: 'اكسسوارات', label: 'WO/ACC No.' }, M: { code: 'WO/M', ar: 'صيانة', label: 'WO/M No.' }, SP: { code: 'WO/SPARE PARTS', ar: 'قطع غيار', label: 'WO/Spare.P No.' }, EQ: { code: 'WO/EQ', ar: 'معدات', label: 'WO/EQ No.' } };
  const dmy = (d, sep, pad) => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return String(d || ''); const p = x => pad ? x : String(+x); return p(m[3]) + sep + p(m[2]) + sep + m[1]; };
  const fill = (n, cells) => Array(Math.max(0, n)).fill('<tr class=fm-fr>' + cells + '</tr>').join('');
  const hdr3 = (T, logo, withLogo, doc) => `<table class="fm-t f hdrT"><tr class=fm-h><td class=l style="width:${withLogo ? 36 : 45}%"><b class=serif>SIGMA</b> ${e(T.company_en.replace(/^SIGMA\s*/i, ''))}<br>${e(T.dept_en)}</td><td class="fm-bs" style="width:${withLogo ? 16 : 17}%">${withLogo ? `<img src="${e(logo)}"><br>` : ''}<b>${e(T.branch)}</b></td><td class="ar r qrpad" style="width:${withLogo ? 37 : 27}%">${e(T.company_ar)}<br>${e(T.dept_ar)}</td>${window.SheetQR ? SheetQR.cell(doc) : ''}</tr></table>`;
  const sigRows = (labels, names, w, signH, sub) => `<table class="fm-t fm-sg"><tr class=fm-l>${labels.map((x, i) => `<td style="width:${w[i]}%">${x}</td>`).join('')}</tr><tr>${names.map(x => `<td class=ar>${x}</td>`).join('')}</tr><tr class=fm-s>${names.map((_, i) => sub && sub[i] ? '<td class=ar>' + sub[i] + '</td>' : '<td></td>').join('')}</tr></table>`;
  // خانة العميل في الورقة: سطرين لو فيه موقع (من الموقع / من العميل)، وإلا زي الأول
  const cuCell = doc => doc.site ? (e(doc.site) + (doc.customer ? '<br>' + e(doc.customer) : '')) : e(doc.customer || '');
  const nameCell = (main, khaled) => e(main) + (khaled ? `<br><span class=fm-k>${e(KHALED)}</span>` : '');
  // v450: نفس قاعدة ورقة الأذن — اتجاه الخانة من النص نفسه، والأرقام معزولة
  const AR = /[\u0600-\u06FF]/;
  const descCell = l => {
    let dsc = String(l.description || ''), talf = '';
    if (dsc.indexOf('تالف') >= 0) { talf = 'تالف'; dsc = dsc.replace(/تالف/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/\n{2,}/g, '\n').trim(); }
    const ar = AR.test(dsc);
    const tail = (l.pn ? ' <bdi class=pnx dir=ltr>MN:' + e(l.pn) + '</bdi>' : '') + (l.sn ? ' <bdi class=pnx dir=ltr>SN:' + e(l.sn) + '</bdi>' : '');
    return '<td class=fm-d style="direction:' + (ar ? 'rtl' : 'ltr') + ';white-space:pre-line">' + (talf ? '<span class=talf>' + talf + '</span>' : '') + e(dsc) + tail + '</td>';
  };

  function woHTML(doc, lines, settings, T) {
    const wt = WO_TYPES[doc.wo_type] || WO_TYPES.SP, N = 24, tot = lines.length;
    const rows = lines.map((l, i) => `<tr${l.struck ? ' class=struck' : ''}><td>${i + 1}</td>${descCell(l)}<td>${l.qty != null && l.qty !== '' ? e(l.qty) : ''}</td><td>${e(l.unit || '')}</td><td>${l.origin === 'CH' ? '✓' : ''}</td><td>${l.origin === 'W' ? '✓' : ''}</td><td>${e(l.notes || '')}</td></tr>`).join('');
    return `<div class="sheet fm fm-wo">${hdr3(T, '', false, doc)}
<table class="fm-t"><tr class=fm-r2><td class="fm-title" style="width:33%">WORK ORDER</td><td class=fm-b style="width:21%">${e(wt.label)}</td><td class=fm-b style="width:13%">${e(doc.doc_no || '')}${doc.doc_no ? '/' + e(doc.doc_year || '') : ''}</td><td class=fm-b style="width:12%">PAGE<br>${e(doc.page_no || '1/1')}</td><td class=fm-b>SIGMA WORK SHOP</td></tr></table>
<table class="fm-t"><tr><td class=fm-lb style="width:21%">Date</td><td class=fm-b>${e(dmy(doc.doc_date, '/', false))}</td><td class="fm-ar" style="width:11%">التاريخ</td></tr>
<tr class=fm-cu><td class=fm-lb>Customer</td><td class=fm-b>${cuCell(doc)}</td><td class="fm-ar">العميل</td></tr>
<tr><td class=fm-lb>Department</td><td class="ar fm-dep">${e(doc.department || '')}</td><td class="fm-ar">القسم</td></tr></table>
<table class="fm-t fm-it"><colgroup><col style="width:7%"><col style="width:64.8%"><col style="width:6.4%"><col style="width:6.4%"><col style="width:4.1%"><col style="width:3.9%"><col style="width:7.4%"></colgroup>
<thead><tr class=fm-hd><th rowspan=2>Item</th><th rowspan=2>Description<br>بيان الصنف</th><th rowspan=2>QTY</th><th rowspan=2>UNIT</th><th colspan=2>ORIGIN</th><th rowspan=2>NOTES</th></tr><tr class=fm-hd><th>CH</th><th>W</th></tr></thead>
<tbody>${rows}${fill(N - lines.length, '<td></td><td></td><td></td><td></td><td></td><td></td><td></td>')}</tbody></table>
<table class="fm-t"><tr><td class="ar fm-cert">${e(doc.cert_note == null || doc.cert_note === '' ? 'مطلوب الشهادات مع التسليم' : doc.cert_note)}</td></tr></table>
${sigRows(['Responsible Sigma Base', 'Coordinated by', 'Requested By', 'CONFIRM'], [e(doc.responsible || T.confirm_name || HOSSAM), e(doc.coordinated_by || ''), e(doc.requested_by || ''), e(T.confirm_name || HOSSAM)], [31.5, 31, 17, 20.5], 0, [doc.khaled_on ? `<span class=fm-k>${e(KHALED)}</span>` : ''])}</div>`;
  }

  function prHTML(doc, lines, settings, T, logo) {
    const N = 25;
    const rows = lines.map((l, i) => `<tr${l.struck ? ' class=struck' : ''}><td>${i + 1}</td>${descCell(l)}<td>${l.qty != null && l.qty !== '' ? e(l.qty) : ''}</td><td>${l.meters ? e(l.meters) : ''}</td><td>${l.tons ? e(l.tons) : ''}</td></tr>`).join('');
    return `<div class="sheet fm fm-pr"><table class="fm-t f"><tr><td class=fm-ph><div class=fm-pl><img src="${e(logo)}"></div><div class=fm-pc><span class=fm-pa>شركة <b>سيجمــا</b> للخدمات البترولية (منطقة حرة)</span><span class=fm-pf>PUF-10-01</span></div><div class=fm-pi><img src="iso.png" alt=""></div></td>${window.SheetQR ? SheetQR.cell(doc) : ''}</tr></table>
<table class="fm-t"><tr><td class="fm-title2" style="width:28%">Purchasing Request</td><td class=fm-b style="width:51%">${e(doc.doc_no || '')}</td><td class="fm-ar">طلب شراء من السوق المحلي</td></tr></table>
<table class="fm-t"><tr><td class=fm-lb style="width:13%">Date</td><td class=fm-b>${e(dmy(doc.doc_date, '-', false))}</td><td class="fm-ar" style="width:12.7%">التاريـــــخ</td></tr>
<tr><td class=fm-lb>Customer</td><td class=fm-b>${cuCell(doc)}</td><td class="fm-ar">العمـيـــــل</td></tr>
<tr><td class=fm-lb>Description</td><td class=fm-b>${e(doc.eq_description || '')}</td><td class="fm-ar">بيـــــــــان</td></tr></table>
<table class="fm-t fm-it"><colgroup><col style="width:5.3%"><col style="width:73.6%"><col style="width:8.4%"><col style="width:6.4%"><col style="width:6.4%"></colgroup>
<thead><tr class=fm-hd><th rowspan=2 class=fm-it1>Item<br>البند</th><th rowspan=2>DESCRIPTION<br>بيــــــان الصنـــــف</th><th rowspan=2 class=fm-dg><span class=fm-dg1>الوحدة</span><span class=fm-dg2>عدد</span></th><th colspan=2>الكمية</th></tr><tr class=fm-hd><th>متر</th><th></th></tr></thead>
<tbody>${rows}${fill(N - lines.length, '<td></td><td></td><td></td><td></td><td></td>')}</tbody></table>
${sigRows(['R.S.B', 'CONFIRM', Sheet.mlabel(doc)], [e(doc.rsb_name || T.confirm_name || HOSSAM), e(T.confirm_name || HOSSAM), e(doc.pr_maint || '')], [26, 37, 37], 0, [doc.khaled_on ? `<span class=fm-k>${e(KHALED)}</span>` : ''])}
<table class="fm-t fm-st"><tr class=fm-l><td style="width:20%">CONFIRM<br>لامانع</td><td style="width:17%">HOLD</td><td style="width:40%">POSTPONED</td><td style="width:23%">CANCEL</td></tr><tr class=fm-s2><td></td><td></td><td></td><td></td></tr></table></div>`;
  }

  function retHTML(doc, lines, settings, T, logo) {
    const N = 24, tot = Sheet.totals(lines);
    const rows = lines.map((l, i) => `<tr${l.struck ? ' class=struck' : ''}><td>${i + 1}</td><td>${e(l.pr || '')}</td>${descCell(l)}<td>${l.qty != null && l.qty !== '' ? e(l.qty) : ''}</td><td>${l.meters ? e(l.meters) : ''}</td><td>${l.tons ? e(l.tons) : ''}</td></tr>`).join('');
    const fillRows = Array(Math.max(0, N - lines.length)).fill(0).map((_, k) => `<tr class=fm-fr><td>${lines.length + k + 1}</td><td></td><td></td><td></td><td></td><td></td></tr>`).join('');
    const v = String(doc.vehicle_no || '').trim(), sp = v.indexOf(' '), v1 = sp > 0 ? v.slice(0, sp) : v, v2 = sp > 0 ? v.slice(sp + 1) : '';
    return `<div class="sheet fm fm-rt">${hdr3(T, logo, true, doc)}
<table class="fm-t"><tr><td colspan=2 class="l bold fm-en">ENTRY Receipt</td><td class="sysno">${e(doc.sys_no || '')}</td><td colspan=2 class="ar r big">إذن دخـــول</td></tr>
<tr><td class="bold" style="width:32.7%">Receipt Statement</td><td class="ar big" style="width:9.2%">مرتجع</td><td class="fm-no" style="width:19.1%">${e(doc.doc_no || '')}</td><td class="bold" style="width:9.7%">${e(doc.doc_year || '')}</td><td class="ar r big">بيان إستلام</td></tr></table>
<table class="fm-t"><tr><td class=lab style="width:20.6%">Date</td><td class=bold>${e(dmy(doc.doc_date, '/', true))}</td><td class="lab ar" style="width:11.3%">التاريخ</td></tr>
<tr class=fm-cu><td class=lab>Customer</td><td class=fm-cb>${cuCell(doc)}</td><td class="lab ar">من</td></tr>
<tr><td class=lab>Eq Description</td><td class=bold>${e(doc.eq_description || '')}</td><td class="lab ar">الى</td></tr></table>
<table class="fm-t fm-it"><colgroup><col style="width:7.2%"><col style="width:7.2%"><col style="width:67.5%"><col style="width:5.7%"><col style="width:5.6%"><col style="width:6.8%"></colgroup>
<thead><tr class=fm-hd><th rowspan=2>Item<br>البند</th><th rowspan=2 class=fm-pr2>P.R</th><th rowspan=2>Description<br>بيان الصنف</th><th rowspan=2 class=fm-dg><span class=fm-dg1>الوحدة</span><span class=fm-dg2>عدد</span></th><th colspan=2>الكمية</th></tr><tr class=fm-hd><th>سم/متر</th><th>ك/طن</th></tr></thead>
<tbody>${rows}${fillRows}<tr class=fm-tot><td colspan=3 class=fm-tw><span class=fm-t1>قطعة لا غير</span><span class=fm-t2>${tot ? e(U.tafqeet(tot)) + ' ' : ''}فقط</span></td><td><b>${tot || ''}</b></td><td></td><td></td></tr></tbody></table>
<table class="fm-t fm-sg fm-op"><tr class=fm-l><td class=fm-bl rowspan=3 style="width:40%"></td><td style="width:30%">${e(Sheet.mlabel(doc))}</td><td style="width:30%">WARE HOUSE</td></tr><tr><td class=ar>${e(doc.maintenance_name || '')}</td><td class=ar>${e(doc.warehouse_name || '')}</td></tr><tr class=fm-s><td></td><td></td></tr></table>
<div class="note2 fm-rc">${e(T.receipt_phrase)}</div>
<table class="fm-t fm-vh"><tr><td class=lab style="width:13%">Receiver</td><td>${e(doc.receiver || '')}</td><td class=ar style="width:9%">المستلم</td><td class=fm-gy style="width:16%">${e(v1)}${v2 ? '<br><span class=fm-w>' + e(v2) + '</span>' : ''}</td><td class=ar style="width:11%">رقم السيارة</td><td style="width:17%" class=ar>${e(doc.driver || '')}</td><td class=ar style="width:8%">السائق</td></tr>
<tr><td class=lab>Signature</td><td></td><td class=ar>التوقيع</td><td class=ar>${e(doc.vehicle_note || '')}</td><td class=ar>بيان السيارة</td><td></td><td class=ar>التوقيع</td></tr></table></div>`;
  }

  window.Forms = { WO_TYPES, HOSSAM, KHALED, woHTML, prHTML, retHTML, has: t => t === 'wo' || t === 'pr' || t === 'return' };
})();

