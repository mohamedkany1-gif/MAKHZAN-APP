// Equipment library: picture + name + function + short explanation. Separate from the stock catalog and permits.
(function () {
  const H = () => window.APP, S = () => H().S, e = s => U.e(s), A = (window.A = window.A || {});
  const Q = window.Equip = {}; let EF = null, q = '', GI = 0;
  const TB = 'equipment';

  // ---- sections (one place for everything in the warehouse) ----
  const SECS = [['كهرباء', 'قسم الكهرباء'], ['فلانشات ووصلات', 'قسم الفلانشات والوصلات'], ['قياس', 'قسم القياس'], ['صمامات', 'قسم الصمامات'], ['مضخات', 'قسم المضخات'], ['معدات بئر', 'قسم معدات البئر'], ['حفر وطين وإنتاج', 'قسم الحفر والطين والإنتاج'], ['أخرى', 'أخرى']];
  Q.SECS = SECS;
  const KEYSEC = { pump_jack: 'حفر وطين وإنتاج', double_diaphragm_pump: 'مضخات', centrifugal_pump: 'مضخات', shale_shaker: 'حفر وطين وإنتاج', well_test_separator: 'حفر وطين وإنتاج', xmas_tree: 'معدات بئر', wellhead: 'معدات بئر', annular_bop: 'معدات بئر', ram_bop: 'معدات بئر' };
  const RX = [['كهرباء', /كهرب|مولد|generator|ترانس|transformer|لوحة|ريلاي|relay|overload|اوفر لود|أوفر لود|contactor|كونتاكتور|breaker|قاطع|فيوز|fuse|كابل|cable|موتور|motor|phase|فاز|مفتاح تحكم|plc|inverter|انفرتر/i], ['فلانشات ووصلات', /فلانش|flange|وصل|union|يونيون|tee|تيه|كوع|elbow|nipple|نيبل|reducer|ريديوسر|plug|بلج|cap|غطا|coupling|كوبلن|وصلة|ماسورة|ماسوره|pipe|gasket|جوان/i], ['قياس', /قياس|مؤشر|ضغط|gauge|transmitter|flow|تدفق|عداد|meter|ميزان|حرار|thermo|level|منسوب|indicator/i], ['صمامات', /صمام|valve|بوابه|بوابة|كروي/i], ['مضخات', /مضخ|طلمب|pump/i], ['معدات بئر', /bop|wellhead|tree|شجرة|بئر|casing|tubing/i], ['حفر وطين وإنتاج', /طين|حفر|شيكر|shaker|separator|فاصل|drill|mud/i]];
  const secKnown = v => SECS.find(x => x[0] === String(v || '').trim());
  Q.secOfEq = r => { if (r.seed_key && KEYSEC[r.seed_key]) return KEYSEC[r.seed_key]; if (secKnown(r.category)) return r.category.trim(); const t = [r.name_ar, r.name_en, r.category].join(' '); if (r.category === 'صمامات') return 'صمامات'; if (r.category === 'معدات بئر') return 'معدات بئر'; const m = RX.find(x => x[1].test(t)); return m ? m[0] : 'أخرى'; };
  Q.secOfItem = i => { const x = S().ids.find(y => y.item_id === i.id && y.kind === 'SECTION'); if (x && secKnown(x.value)) return x.value; const m = RX.find(y => y[1].test([i.item_type, i.name].join(' '))); return m ? m[0] : 'أخرى'; };
  const nm = v => U.norm(v);
  // stock items that belong to a library entry (same name, or the item's type is that name)
  Q.stockOf = r => { const a = nm(r.name_ar); if (a.length < 3) return []; return S().items.filter(i => { const n = nm(i.name), t = nm(i.item_type); return n === a || n.includes(a) || t === a; }); };
  const stBadge = i => { const k = Extras.stock(i); if (!k.n) return '<span class="stb none">مفيش حركة</span>'; return k.last && k.last.k === 'out' ? '<span class="stb out">خرج</span>' : '<span class="stb in">في المخزن</span>'; };
  const stLine = i => { const k = Extras.stock(i); return k.n ? `الرصيد ${k.net}${k.shelf ? ' · رف ' + e(k.shelf) : ''}` : (k.shelf ? 'رف ' + e(k.shelf) : 'صنف مخزون'); };
  const itCard = i => `<div class=eqc onclick="A.go('#/item/${i.id}')">${i.photo_path ? `<img class="eqi ph" data-p="${e(i.photo_path)}">` : '<div class="eqi eqn">لا توجد صورة</div>'}<b>${e(i.name)}</b><small style="direction:rtl">${e([i.item_type, i.model, i.size].filter(Boolean).join(' · '))}</small><p>${stLine(i)}</p><div style="margin-top:6px"><span class="stb none">مخزون</span></div></div>`;
  const eqCard = r => { const st = Q.stockOf(r); const b = st.length ? `<span class="stb in">في المخزن</span> <span class=sm>${st.length} صنف</span>` : '<span class=sm>تعريف فقط · مفيش رصيد</span>'; return `<div class=eqc onclick="A.go('#/equip/${r.id}')">${img(r, 1)}<b>${e(r.name_ar)}${r.name_en ? ` - <bdi dir=ltr style="color:#6b7790;font-weight:600;font-size:13px;display:inline-block;max-width:100%">${e(r.name_en)}</bdi>` : ''}</b><p>${e(r.function_text || '')}</p><div style="margin-top:6px">${b}</div></div>`; };
  let SEC = '', MQ = '';
  const page = (t, p, body) => H().setPage(H().top(t, p) + body, 'items');
  const img = (r, th) => r.img_inline ? `<img class=eqi src="${e(th && r.img_thumb ? r.img_thumb : r.img_inline)}" data-full="1">` : r.image_path ? `<img class="eqi ph" data-p="${e(r.image_path)}">` : '<div class="eqi eqn">لا توجد صورة</div>';
  const seedRow = (s, i) => ({ seed_key: s.key, name_ar: s.name_ar, name_en: s.name_en, function_text: s.function_text, explanation: s.explanation, parts: s.parts, is_photo: !!s.photo, credit: s.credit || '', license: s.license || '', category: s.category || '', source_url: s.source_url || '', is_builtin: true, sort: i });
  const memRows = () => EQUIP_SEED.map((s, i) => Object.assign({ id: 'seed-' + s.key }, seedRow(s, i)));
  Q.load = async () => {
    Q.offline = false;
    let ok = true;
    try { S().equip = await DB.list(TB); } catch (x) { ok = false; S().equip = []; }
    if (!window.EQUIP_SEED) return;
    if (!ok) { Q.offline = true; S().equip = memRows(); }   // equipment table not created yet: read-only built-in list
    else {
      let gone = new Set();
      try { gone = new Set((await DB.listDeleted(TB)).map(r => r.seed_key).filter(Boolean)); } catch (x) { }
      const have = new Map(S().equip.filter(r => r.seed_key).map(r => [r.seed_key, r])), add = [];
      EQUIP_SEED.forEach((s, i) => {
        const r = have.get(s.key);
        if (!r) { if (!gone.has(s.key) && (!localStorage.getItem('sg_eq_seeded') || s.photo)) add.push(Object.assign({ id: DB.uid() }, seedRow(s, i))); }
        else if (s.photo && !r.is_photo && r.is_builtin) add.push(Object.assign({}, r, seedRow(s, i)));
      });
      if (add.length) { try { await DB.saveMany(TB, add); S().equip = await DB.list(TB); } catch (x) { Q.offline = true; S().equip = memRows(); } }
    }
    // built-in pictures live in the app files, not in saved data (keeps storage and backups small)
    const bySeed = new Map(EQUIP_SEED.map(s => [s.key, s]));
    S().equip = S().equip.map(r => { const s = r.seed_key && bySeed.get(r.seed_key); return (s && r.is_builtin) ? Object.assign({}, r, { img_inline: s.photo || s.img, img_thumb: s.thumb || '', gallery: s.gallery || null }) : r; });
    if (!Q.offline) localStorage.setItem('sg_eq_seeded', '1');
  };

  // ---- the one "المعدات" page ----
  Q.main = async function () {
    await Q.load(); const H0 = H(), eq = S().equip.slice().sort((a, b) => (a.sort ?? 999) - (b.sort ?? 999) || String(a.name_ar).localeCompare(String(b.name_ar), 'ar')), its = S().items.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
    const linked = new Set(); eq.forEach(r => Q.stockOf(r).forEach(i => linked.add(i.id)));
    const ent = eq.map(r => ({ k: 'e', r, sec: Q.secOfEq(r), t: text(r) })).concat(its.map(i => ({ k: 'i', i, sec: Q.secOfItem(i), t: [i.name, i.item_type, i.model, i.size, i.part_no, i.description].concat(S().ids.filter(x => x.item_id === i.id).map(x => x.value)).join(' ') })));
    const inQ = ent.filter(x => !MQ || U.fuzzy(MQ, x.t) > 0), cnt = k => inQ.filter(x => !k || x.sec === k).length;
    const shown = inQ.filter(x => !SEC || x.sec === SEC);
    const secName = (SECS.find(x => x[0] === SEC) || [])[1];
    const chips = `<div class=fscroll style="padding:10px 0 0"><span class="fc ${!SEC ? 'on' : ''}" onclick="A.eqS('')">الكل<em>${cnt('')}</em></span>${SECS.map(x => `<span class="fc ${SEC === x[0] ? 'on' : ''}" onclick="A.eqS('${x[0]}')">${e(x[0])}<em>${cnt(x[0])}</em></span>`).join('')}</div>`;
    const body = shown.length ? shown.map(x => x.k === 'e' ? eqCard(x.r) : itCard(x.i)).join('') : `<div class=card style="grid-column:1/-1"><div class=sm style="margin-bottom:8px">${MQ ? 'مفيش نتيجة. جرّب كلمة أقصر.' : (secName ? e(secName) + ' فاضي لسه.' : 'لسه مفيش معدات.')} ضيف أول معدة هنا.</div></div>`;
    page('جميع المعدات', `${eq.length} معدة معرّفة · ${its.length} صنف في المخزن`, `<div style="padding:10px 14px 0"><div class=sm style="line-height:1.7;margin-bottom:8px">كل اللي في المخزن في مكان واحد، مقسوم أقسام: الصورة والشرح، والرصيد والـ SN/PN والرف.</div>${Extras.qrBtn()}<input placeholder="ابحث: اسم، SN، PN، مقاس..." value="${e(MQ)}" oninput="A.eqM(this.value)">${chips}</div><div class=eqg id=eql style="margin-top:8px">${body}</div><button class=btn onclick="A.eqNew()">+ إضافة معدة${secName ? ' (' + e(SEC) + ')' : ''}</button><button class="btn sec" onclick="A.itNew()">+ صنف مخزون (بـ SN/PN)</button>`);
  };
  A.eqS = v => { SEC = v; Q.main().then(() => { const c = document.querySelector('.fscroll .fc.on'); if (c) c.scrollIntoView({ inline: 'center', block: 'nearest' }); }); };
  A.eqM = v => { MQ = v; const f = document.activeElement; Q.main().then(() => { const i = document.querySelector('input[placeholder^="ابحث"]'); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } }); };
  A.eqNew = () => { Q.prefill = SEC && SEC !== 'أخرى' ? { category: SEC } : {}; A.go('#/equip/new'); };
  A.itNew = () => { Q.itSec = SEC && SEC !== 'أخرى' ? SEC : ''; A.go('#/item/new'); };
  // receive / issue a library item straight from its page
  A.eqMove = (t, name, sn) => { const h = H(); Extras.flags = null; h.S.F = { doc: { id: DB.uid(), isNew: true, doc_type: t, doc_year: new Date().getFullYear(), doc_no: '', sys_no: '', doc_date: U.today(), revision: 1, customer: '', eq_description: '', maintenance_name: '', warehouse_name: '', confirm_name: '', receiver: '', vehicle_no: '', driver: '', vehicle_note: '' }, lines: [Object.assign(h.blankLine(), { description: name, sn: sn || '' })], orig: [], keep: true }; location.hash = '#/doc/new/' + t; };
  const text = r => [r.name_ar, r.name_en, r.function_text, r.explanation, r.parts].join(' ');
  const cards = list => list.length ? list.map(r => `<div class=eqc onclick="A.go('#/equip/${r.id}')">${img(r, 1)}<b>${e(r.name_ar)}</b><small>${e(r.name_en || '')}</small><p>${e(r.function_text || '')}</p></div>`).join('') : '<div class=card>مفيش معدات بالاسم ده</div>';
  async function list() { A.go('#/items'); }
  A.eqq = v => { q = v; const l = S().equip.filter(r => !v || U.fuzzy(v, text(r)) > 0); document.getElementById('eql').innerHTML = cards(l); try { document.querySelectorAll('#eql img[data-p]').forEach(async i => { i.src = await DB.photoUrl(i.dataset.p); }); } catch (x) { } };
  async function view(id) {
    if (location.hash.split('/')[2] !== Q.lastId) { GI = 0; Q.lastId = location.hash.split('/')[2]; }
    await Q.load(); const r = S().equip.find(x => x.id === id); if (!r) return A.go('#/items');
    const parts = (Array.isArray(r.parts) ? r.parts : String(r.parts || '').split(/[،,]/)).map(x => x.trim()).filter(Boolean);
    const g = r.gallery && r.gallery.length ? r.gallery : null, c = g ? (g[GI] || g[0]) : r;
    const big = g ? Object.assign({}, r, { img_inline: c.photo }) : r;
    page(r.name_ar, e(r.name_en || ''), `<div class="card eqd"><div class=eqz onclick="A.eqZoom(this)">${img(big)}${(big.img_inline || r.image_path) ? '<span class=eqh>اضغط للتكبير</span>' : ''}</div>${g && g.length > 1 ? `<div class=eqt>${g.map((x, i) => `<span class="chip ${i === GI ? 'on' : ''}" onclick="A.eqG(${i})">${e(x.label)}</span>`).join('')}</div>` : ''}${c.credit ? `<div class=eqcr>صورة: ${e(c.credit)}${c.license ? ' · ' + e(c.license) : ''}${c.source_url ? ` · <a href="${e(c.source_url)}" target=_blank rel=noopener>المصدر</a>` : ''}</div>` : ''}<h3>${e(r.name_ar)}${r.name_en ? ` - <bdi dir=ltr style="color:#6b7790;display:inline-block;max-width:100%">${e(r.name_en)}</bdi>` : ''}</h3><label>الوظيفة</label><p>${e(r.function_text || '—')}</p><label>شرح مختصر</label><p>${e(r.explanation || '—')}</p>${parts.length ? `<label>الأجزاء</label><div>${parts.map(p => `<span class=chip>${e(p)}</span>`).join('')}</div>` : ''}</div>${stockBlock(r)}<button class=btn onclick="A.go('#/equip/${r.id}/edit')">تعديل</button><button class="btn sec" onclick="A.go('#/items')">رجوع للمخزن</button>`);
  }

  function stockBlock(r) {
    const st = Q.stockOf(r), nm1 = e(r.name_ar).replace(/'/g, '');
    const mv = `<div class=row style="margin:6px 14px"><button class="btn sm" style="margin:0" onclick="A.eqMove('entry','${nm1}')">+ استلام</button><button class="btn sm sec" style="margin:0" onclick="A.eqMove('delivery','${nm1}')">+ صرف</button></div>`;
    if (!st.length) return `<div class=card><div class=hd><b>المخزون</b><span class="stb none">مفيش رصيد مسجل</span></div><div class=sm style="margin:6px 0">لسه مفيش صنف في المخزن بالاسم ده. سجّل استلام أو أضف الصنف بالـ SN/PN.</div><button class="btn sm" onclick="A.eqAddStock('${r.id}')">+ سجّل صنف في المخزن</button></div>${mv}`;
    return st.map(i => { const k = Extras.stock(i), ids = S().ids.filter(x => x.item_id === i.id && x.kind !== 'SECTION' && x.kind !== 'SHELF'); return `<div class=card><div class=hd><b>المخزون: ${e(i.name)}</b></div><div class=fgrid style="margin-top:8px"><div class=fb><small>الرصيد (من الأذون)</small><b>${k.net}</b></div><div class=fb><small>الرف / المكان</small><b>${e(k.shelf || '—')}</b></div></div>${ids.length ? `<div style="margin-top:8px">${ids.map(x => `<span class=chip dir=ltr>${e(x.kind)}: ${e(x.value)}</span>`).join('')}</div>` : ''}<button class="btn sm sec" style="margin-top:8px" onclick="A.go('#/item/${i.id}')">فتح كارت الصنف</button></div>`; }).join('') + mv;
  }
  A.eqAddStock = id => { const r = S().equip.find(x => x.id === id); if (!r) return; Q.itPre = { name: r.name_ar, item_type: r.name_ar, description: r.function_text || '' }; Q.itSec = Q.secOfEq(r); A.go('#/item/new'); };
  A.eqG = i => { GI = i; view(location.hash.split('/')[2]); };
  async function form(id) {
    await Q.load(); const r = id ? S().equip.find(x => x.id === id) : null; if (id && !r) return A.go('#/items');
    EF = r ? Object.assign({}, r) : Object.assign({ id: DB.uid(), isNew: true, name_ar: '', name_en: '', function_text: '', explanation: '', parts: '', category: 'أخرى' }, Q.prefill || {}); Q.prefill = null;
    draw();
  }
  function draw() {
    const r = EF;
    page(r.isNew ? 'إضافة معدة' : 'تعديل معدة', 'صورة المعدة لوحدها على خلفية بيضاء', `<div class=card>${img(r)}<label>صورة المعدة</label><input type=file accept="image/*" onchange="A.eqPhoto(this)"><label>القسم</label><select onchange="EQF('category',this.value)">${SECS.map(x => `<option${Q.secOfEq(r) === x[0] ? ' selected' : ''}>${x[0]}</option>`).join('')}</select><label>الاسم بالعربي</label><input value="${e(r.name_ar)}" oninput="EQF('name_ar',this.value)"><label>الاسم بالإنجليزي</label><input dir=ltr value="${e(r.name_en)}" oninput="EQF('name_en',this.value)"><label>الوظيفة</label><textarea oninput="EQF('function_text',this.value)">${e(r.function_text)}</textarea><label>شرح مختصر</label><textarea oninput="EQF('explanation',this.value)">${e(r.explanation)}</textarea><label>الأجزاء (افصل بفاصلة)</label><input value="${e(r.parts)}" oninput="EQF('parts',this.value)"></div><button class=btn onclick="A.eqSave()">حفظ</button>${r.isNew ? '' : '<button class="btn red" onclick="A.eqDel()">حذف</button>'}<button class="btn sec" onclick="history.back()">إلغاء</button>`);
    try { document.querySelectorAll('img[data-p]').forEach(async i => { if (!i.src) i.src = await DB.photoUrl(i.dataset.p); }); } catch (x) { }
  }
  window.EQF = (k, v) => { EF[k] = v; };
  A.eqPhoto = inp => H().guard(async () => { const f = inp.files[0]; if (!f) return; EF.image_path = await DB.uploadPhoto(await U.resizeImage(f, 900)); EF.img_inline = null; draw(); });
  A.eqSave = () => H().guard(async () => {
    if (Q.offline || String(EF.id).startsWith('seed-')) return H().toast('جدول المعدات لسه متعملش في Supabase (شغّل خطوة SQL)'); if (!EF.name_ar.trim()) return H().toast('اكتب اسم المعدة');
    const row = Object.assign({}, EF); if (!row.category || !secKnown(row.category)) row.category = Q.secOfEq(EF); delete row.isNew; delete row.gallery; delete row.img_thumb; if (row.is_builtin && !EF.image_path) { delete row.img_inline; delete row.img_thumb; } await DB.save(TB, row); if (Q.pendingPhoto && window.Local && Local.downloaded()) { try { S().equip = await DB.list(TB); await Local.addPhoto(row.id, Q.pendingPhoto); } catch (x) { } } Q.pendingPhoto = null; H().toast('اتحفظت'); A.go('#/equip/' + row.id);
  });
  A.eqDel = () => H().guard(async () => { if (!confirm('تحذف المعدة دي؟')) return; await DB.remove(TB, EF.id); H().toast('اتحذفت'); A.go('#/items'); });
  A.eqZoom = box => {
    const im = box.querySelector('img'); if (!im || !im.src) return;
    const o = document.createElement('div'); o.className = 'eqo';
    o.innerHTML = '<button class=eqx>إغلاق</button><div class=eqs><img src="' + im.src.replace(/"/g, '') + '"></div>';
    const close = () => { o.remove(); document.body.style.overflow = ''; };
    o.querySelector('.eqx').onclick = close; o.onclick = ev => { if (ev.target === o) close(); };
    let z = 1; const imz = o.querySelector('img'); imz.ondblclick = () => { z = z > 1 ? 1 : 2.5; imz.style.width = (z * 100) + '%'; };
    document.body.appendChild(o); document.body.style.overflow = 'hidden';
  };
  Q.go = h => { if (h[1] === 'new') return form(null); if (!h[1]) return list(); if (h[2] === 'edit') return form(h[1]); return view(h[1]); };
  Q.chip = () => `<span onclick="A.go('#/items')">المخزن</span>`;
})();
