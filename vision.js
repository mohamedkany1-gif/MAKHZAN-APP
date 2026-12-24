// Photo identification (optional). Works only if a vision key is entered in Settings. Without a key the whole app works as before.
// The key lives ONLY on this phone (localStorage), never in backups, exports, cloud tables or code.
(function () {
  const H = () => window.APP, e = s => U.e(s);
  // local.js ممكن ما يكونش متحمّل (index.html قديم في الكاش) — منرميش خطأ، بنشتغل من غير التعرّف المحلي
  const LC = { T_CONF: 70, T_MAYBE: 40, ready: () => false, downloaded: () => false, mode: () => 'auto', setMode: () => { },
    count: () => ({ ready: 0, items: 0 }), load: async () => { }, sync: async () => { }, E: () => ({}),
    embedImage: async () => null, match: () => [], addPhoto: async () => { }, ns: () => { }, lastMs: 0 };
  const LOC = () => window.Local || LC;

  // أي عملية طويلة بتعدي من هنا. لو نسخة البرنامج اتلخبطت (ملف قديم مع ملف جديد) ومفيش guard،
  // بنعمل تحديث للصفحة مرة واحدة بدل ما نرمي خطأ للمستخدم.
  const G = fn => {
    const g = (window.APP || {}).guard;
    if (typeof g === 'function') return g(fn);
    try { if (!sessionStorage.getItem('sgReload1')) { sessionStorage.setItem('sgReload1', '1'); location.reload(); } } catch (x) { }
    return Promise.resolve().then(fn).catch(err => { try { console.error(err); } catch (y) { } });
  };
  const KEY = 'sg_vkey', MODEL = 'sg_vmodel', DEF_MODEL = 'gemini-3.5-flash-lite', SURE = 85;
  const V = window.Vision = {};
  // v505: المفتاح بيتقري من غير مسافات، وشكله بيتفحص قبل أي طلب.
  // المفتاح الفاضي/المسافات كان بيتبعت لجوجل كأنه مفيش مفتاح، فترجع "Permission denied on the service"
  // بالإنجليزي وتفضل الرسالة على شاشته. دلوقتي: مفيش طلب أصلًا، ورسالة عربي مفهومة.
  V.key = () => String(localStorage.getItem(KEY) || '').trim();
  V.keyShape = k => /^(AIza[0-9A-Za-z_\-]{30,60}|AQ\.[0-9A-Za-z_\-\.]{20,120})$/.test(String(k == null ? V.key() : k).trim());
  V.keyOk = () => V.keyShape(V.key());
  V.keyHint = () => { const k = V.key(); return k ? '…' + k.slice(-4) + ' · ' + k.length + ' حرف' : ''; };
  V.NOKEY = 'مفيش مفتاح قراءة على الجهاز. سجّله من حسابي ← تمييز الصور، أو اكتب البنود بإيدك.';
  V.BADKEY = 'المفتاح المسجّل مش شكله صح (لازم يبدأ بـ AIza أو AQ.). سجّله تاني من حسابي ← تمييز الصور.';
  V.keyErr = () => V.key() ? V.BADKEY : V.NOKEY;
  // كل خطأ من الخدمة بيطلع عربي — مفيش أي نص إنجليزي من جوجل بيوصل لمحمد
  V.errAr = (st, m) => {
    try { if (m) console.warn('[gemini]', st, m); } catch (x) { }
    if (st === 400 || st === 401 || st === 403) return V.key() ? 'الخدمة رفضت المفتاح. راجعه من حسابي ← تمييز الصور، أو اعمل مفتاح جديد من AI Studio.' : V.NOKEY;
    if (st === 429) return 'الخدمة مشغولة دلوقتي — جرّب تاني بعد لحظة';
    if (!st || st >= 500) return 'الخدمة مش راجعة دلوقتي — اتأكد من النت وجرّب تاني';
    return 'القراءة ما تمتش (' + st + ') — جرّب تاني';
  };
  let TM = ''; // نتيجة «اختبر المفتاح» في الإعدادات
  // اسم الموديل بيتنضّف: أي حاجة مش شكل اسم موديل (زي ما حد يلزق المفتاح في الخانة الغلط) بترجع للموديل الافتراضي
  // اسم الموديل لازم يبدأ بـ gemini؛ أي حاجة تانية (مفتاح ملزوق بالغلط، مسافة، حرف مخفي) بترجع للافتراضي
  const MCL = m => String(m || '').replace(/[^A-Za-z0-9.\-]/g, '');
  const MOK = m => /^gemini[a-z0-9.\-]{2,64}$/i.test(m);
  const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.7-flash', 'gemini-3.8-flash', 'gemini-2.5-flash']; // v505: 3.6-flash اتشال — مش بيرد خالص (تايم آوت ٤٥ ثانية في الاختبار)
  // مرة واحدة: أي موديل تقيل متسجل من قبل يترجّع للأسرع (flash-lite) عشان القراءة تبقى في ثانية
  try { if (localStorage.getItem('sg_vfast1') !== '1') { localStorage.setItem(MODEL, DEF_MODEL); localStorage.setItem('sg_vfast1', '1'); } } catch (x) { }
  V.model = () => { const m = MCL(localStorage.getItem(MODEL)); if (/^gemini-2\.5/.test(m) || !MOK(m)) return DEF_MODEL; return m; };
  V.defModel = () => DEF_MODEL;
  V.models = () => MODELS.slice();
  // اسم موديل مش موجود على الخدمة: نرجّعه للافتراضي ونسجله
  V.fixModel = () => { try { localStorage.setItem(MODEL, DEF_MODEL); } catch (x) { } };
  const FIELDS = [['item_type', 'النوع'], ['name', 'الاسم'], ['brand', 'الماركة'], ['model', 'الموديل'], ['part_no', 'Part No / PN'], ['serial', 'SN'], ['shelf', 'رقم الرف'], ['size', 'المقاس'], ['pressure', 'الضغط / SCH'], ['material', 'الخامة'], ['mfg_date', 'تاريخ التصنيع'], ['batch', 'Batch / Lot']];
  let ST = null; // {img(dataURL), f:{field:{v,c}}, res, busy, err, raw}

  const PROMPT = `You read a photo of oilfield/industrial equipment in a warehouse. Return ONLY JSON with these keys: item_type, name, brand, model, part_no, serial, shelf, size, pressure, material, mfg_date, batch. Each key is an object {"v": string, "c": number 0-100} where v is text you can ACTUALLY READ in the photo (nameplate, label, tape, shelf tag) and c is your confidence it is read correctly. Rules: copy characters exactly as printed. If a value is not clearly legible, use "" and c 0. NEVER guess size, pressure rating, SCH, material or part number from the shape or from what is typical. item_type and name may be a general description of what the object is (e.g. "ball valve", "cable gland") with an honest confidence. shelf is a shelf/bin tag number only if a tag is visible. Text on boxes or objects in the background that may belong to other items: do not use it unless it clearly labels the main object.`;

  // Gemini spends seconds "thinking" before it answers; for reading text off a photo that is wasted time.
  const THINK = () => (localStorage.getItem('sg_vthink') === '0' ? {} : { thinkingConfig: { thinkingBudget: 0 } });
  const noThink = () => { try { localStorage.setItem('sg_vthink', '0'); } catch (x) { } };
  // الخدمة مشغولة (503/429/500): نجرّب موديل تاني من القايمة بدل ما نقف
  const BUSY = st => st === 429 || st === 500 || st === 502 || st === 503 || st === 504;
  const gurl = m => 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent';
  // كل محاولة ليها وقت محدد: موديل متعلّق ميعطّلش الشغل كله. لو عدّى الوقت نعتبره "مشغول" ونجرّب اللي بعده.
  // v480: مفيش قطع سريع للطلب. الخمس ثواني كانت بتقطع كل قراءة ورقة مكتوبة بإيد قبل ما ترجع،
  // فكل محاولة تفشل والبديل يفشل، والشاشة تقعد على «لسه بيحاول» ومفيش نتيجة.
  // المهلة دي احتياط أخير بس (٩٠ ثانية) — مش حاجة طبيعية بتحصل.
  const fto = async (u, o, ms) => {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 10000);
    try { return await fetch(u, Object.assign({}, o, { signal: c.signal })); }
    catch (x) { return { status: 503, ok: false, headers: { get: () => null }, json: async () => ({ error: { message: 'انتهى الوقت' } }), clone() { return this; } }; }
    finally { clearTimeout(t); }
  };
  // الأسرع الأول دايماً: لو الموديل الحالي مشغول/بطيء نجرّب flash-lite قبل أي حاجة
  const FAST = 'gemini-3.5-flash-lite';
  const galts = () => { const cur = V.model(); return [FAST].concat(MODELS).filter((m, i2, a) => m !== cur && a.indexOf(m) === i2).slice(0, 3); };
  const gpost = async function (mk, MS) {
    if (!V.keyOk()) throw new Error(V.keyErr());
    const h = { 'Content-Type': 'application/json', 'x-goog-api-key': V.key() };
    const th = m => (/lite/.test(m) ? {} : THINK()); // flash-lite مش بيدعم التفكير، فمنبعتلوش الإعداد ونوفر وقت
    const post = (m, extra) => fto(gurl(m), { method: 'POST', headers: h, body: JSON.stringify(mk(extra)) }, MS || 10000);   // v486: مهلة v475 زي ما كانت
    let r = await post(V.model(), th(V.model()));
    if (r.status === 400 && localStorage.getItem('sg_vthink') !== '0') { noThink(); r = await post(V.model(), {}); }
    if (r.status === 400 || r.status === 404) {
      let msg = ''; try { msg = String(((await r.clone().json()).error || {}).message || ''); } catch (x) { }
      if (/model/i.test(msg) && V.model() !== DEF_MODEL) { V.fixModel(); r = await post(DEF_MODEL, th(DEF_MODEL)); }
    }
    if (BUSY(r.status)) { for (const m of galts().slice(0, 1)) { r = await post(m, th(m)); if (!BUSY(r.status)) break; } }   // v476: بديل واحد بس
    return r;
  };
  // قراءة ملصق علبة/قطعة: بنقرا الحقول المطبوعة نفسها (Part Number / Date Code / Quantity)
  // وبنرمي الكلام الدعائي (Genuine Parts، حقوق النشر، اللينكات، Made in) عشان الاسم يطلع نضيف.
  // v561: قراءة الملصق بقت تاخد سطر المنتج كامل (CAT + Hydraulic + Oil Filter)،
  // مش أول كلمتين. الموديل بيرجّع كل سطور الملصق، والاسم بيتبني منها هنا بالكود.
  // v561: قراءة الملصق على خطوتين: (١) كل نص ظاهر على العلبة سطر سطر،
  // (٢) من السطور دي: اسم المنتج كامل + رقم البارت. الاسم بيتبني في الكود من السطور، مش من تلخيص الموديل.
  const LP = 'Look at this photo of a product box/label in a warehouse. Work in TWO steps. '
    + 'STEP 1: transcribe EVERY piece of text visible on the box, line by line, exactly as printed, top to bottom (brand, product words, part number, quantity words, warnings). Put them in "lines". '
    + 'STEP 2: from those lines return: '
    + '"name" = the FULL product name: join ALL the product-name lines that are stacked on top of each other, in order, separated by single spaces (a box printed CAT / Hydraulic / Oil Filter => "CAT HYDRAULIC OIL FILTER"). Never shorten it, never drop a word, never return only the first two words, never merge two different products. '
    + '"part_no" = the part/model number printed on the box, even when it stands alone without the words Part No (e.g. 1R-0773). '
    + 'Also: "serial" (after Serial / S/N), "date_code" (Date Code / Batch / Lot), "qty" (Quantity / Qty / One Filter / 2 PCS), "brand", "origin" (Origin / Made in). '
    + 'Rules: copy exactly what is printed. If the product name is not readable, return "" for name instead of guessing. Ignore holograms, copyright lines, websites, phone numbers and addresses in the name. Never invent. '
    + 'Return ONLY JSON: {"lines":["..."],"name":"...","part_no":"...","serial":"...","date_code":"...","qty":"...","brand":"...","origin":"..."}. No other text.';
  const LNOISE = /genuine parts|powerpart|copyright|all rights reserved|www\.|https?:|hologram|perkins symbol|pet reg|uk\./i;
  // اسم الصنف من سطور الملصق: بنشيل البارت والكمية والكلام التسويقي، ونجمع الباقي بالترتيب.
  // كده الاسم مش معتمد على تلخيص الموديل: أي سطر اسم على العلبة بيدخل.
  const QTY_RX = /^(one|two|three|four|\d+)\s*(pc|pcs|pcs\.|piece|pieces|filter|filters|unit|units)?$/i;
  const PART_RX = /^[A-Z0-9]{2,}(?:[-\/][A-Z0-9]{2,})+$/;
  const NOISE_LINE = /genuine parts|powerpart|copyright|all rights reserved|www\.|https?:|hologram|made in|origin|tel[.:]|phone|@/i;
  const dedupeWords = t => { const w = String(t || '').split(/\s+/).filter(Boolean); const o = []; for (let i = 0; i < w.length; i++) if (!o.length || o[o.length - 1].toUpperCase() !== w[i].toUpperCase()) o.push(w[i]); return o.join(' '); };
  // v569: الاسم الإنجليزي كان بيطلع مكرر («CAT OIL FILTER CAT OIL FILTER CAT FL»).
  const cutRepeats = t => {
    const w = String(t || '').split(/\s+/).filter(Boolean);
    if (w.length < 3) return w.join(' ');
    for (let j = 1; j < w.length; j++) {
      if (w[j].toUpperCase() !== w[0].toUpperCase()) continue;
      let k = 0;
      while (j + k < w.length && w[k].toUpperCase() === w[j + k].toUpperCase()) k++;
      if (k >= 2 || j + k === w.length) return w.slice(0, j).join(' ');
    }
    return w.join(' ');
  };
  // v572: نفس حماية الاسم المكرر، بس للمسار التاني («تعرّف بالكاميرا») اللي مش بيعدي على snSetName.
  const brandCut = t => {
    let w = String(t || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const seen = {};
    for (let i = 0; i < w.length; i++) {
      const B = w[i].toUpperCase().replace(/[^A-Z]/g, '');
      if (!BRANDS_RX.test(B)) continue;
      if (seen[B]) { w = w.slice(0, i); break; }
      seen[B] = 1;
    }
    return w.join(' ');
  };
  const cleanName = t => brandCut(cutRepeats(String(t || ''))).split(' ').slice(0, 8).join(' ').trim();
  // v562: صنف واحد بس. لو الكادر فيه أكتر من علبة، الموديل بيرجّع اسمين ورا بعض —
  // بناخد أول بلوك متصل (من أول سطر لحد أول بارت أو علامة تجارية تانية)، وبحد أقصى ٦ كلمات.
  const BRANDS_RX = /^(CAT|CATERPILLAR|PERKINS|CUMMINS|DONALDSON|CTP|FLEETGUARD|BOSCH|KSB|SCHNEIDER|GATES|SKF)$/;
  const MAXW = 6;
  const capWords = t => String(t || '').trim().split(/\s+/).slice(0, MAXW).join(' ');
  const pickFromLines = lines => {
    const arr = (Array.isArray(lines) ? lines : []).map(x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim()).filter(Boolean);
    const keep = []; const brands = new Set(); let words = 0; let parts = 0;
    for (const ln of arr) {
      const u = ln.toUpperCase().trim();
      if (NOISE_LINE.test(ln)) continue;
      // v577: سطر البارت كان بيوقف جمع الاسم، فاي كلمة اسم مطبوعة بعده كانت بتضيع.
      if (PART_RX.test(u) && /\d/.test(u)) { if (parts++ > 0) break; continue; }
      if (QTY_RX.test(u)) continue;
      if (!/[A-Za-z\u0600-\u06FF]/.test(ln)) continue;
      const toks = u.split(/\s+/);
      const brandTok = toks.find(t => BRANDS_RX.test(t));
      // v577: سطر فيه البراند لوحده (لوجو) مش معناه منتج تاني
      if (brandTok && brands.has(brandTok) && toks.length > 1) break;
      if (brandTok) brands.add(brandTok);
      const add = toks.slice(0, Math.max(1, MAXW - words));
      keep.push(add.join(' ')); words += add.length;
      if (words >= MAXW) break;
    }
    return capWords(dedupeWords(cutRepeats(keep.join(' '))));
  };
  // مفيش سطور؟ نقص الاسم نفسه عند أول علامة تجارية متكررة
  const pickFromName = n => {
    const w = String(n || '').split(/\s+/).filter(Boolean); const out = []; const brands = new Set();
    for (const t of w) {
      const U = t.toUpperCase().replace(/[^A-Z]/g, '');
      if (BRANDS_RX.test(U)) { if (brands.has(U)) break; brands.add(U); }
      out.push(t);
      if (out.length >= MAXW) break;
    }
    return capWords(dedupeWords(cutRepeats(out.join(' '))));
  };
  V.nameFromLines = function (lines, modelName, partNo) {
    const arr = (Array.isArray(lines) ? lines : []).map(x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim()).filter(Boolean);
    const pn = String(partNo || '').replace(/\s+/g, '').toUpperCase();
    const keep = [];
    for (const ln of arr) {
      if (NOISE_LINE.test(ln)) continue;
      const u = ln.toUpperCase().trim();
      if (pn && u.replace(/[\s-]/g, '') === pn) continue;          // البارت نفسه
      if (PART_RX.test(u) && /\d/.test(u)) continue;                // 1R-0773 / 26561117-A
      if (QTY_RX.test(u)) continue;                                 // One Filter / 2 PCS
      if (!/[A-Za-z\u0600-\u06FF]/.test(ln)) continue;             // أرقام أو رموز بس
      keep.push(u);
    }
    const one = pickFromLines(arr);                                   // صنف واحد من السطور
    const mn = String(modelName || '').replace(/\s+/g, ' ').trim();
    if (one) return one;
    return pickFromName(mn);
  };
  // بارت نمبر مكتوب لوحده على العلبة (زي 1R-0773) لو الموديل ما رجّعهوش
  V.partFromLines = function (lines) {
    const arr = (Array.isArray(lines) ? lines : []).map(x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim()).filter(Boolean);
    for (const ln of arr) { const u = ln.toUpperCase(); if (PART_RX.test(u) && /\d/.test(u) && !QTY_RX.test(u)) return ln.trim(); }
    return '';
  };
  // v563: تشخيص — آخر رد خام من الموديل بيتحفظ زي ما هو (قبل أي معالجة) عشان نصلح على الحقيقة
  V.lastRaw = null;
  const RAWK = 'sg_lastread';
  V.rawSave = function (o) {
    try { V.lastRaw = o; localStorage.setItem(RAWK, JSON.stringify(o)); } catch (x) { }
  };
  V.rawGet = function () {
    try { if (V.lastRaw) return V.lastRaw; const v = localStorage.getItem(RAWK); return v ? JSON.parse(v) : null; } catch (x) { return V.lastRaw; }
  };
  V.rawText = function () {
    const o = V.rawGet();
    if (!o) return 'مفيش قراءة محفوظة لسه. اقرا ملصق الأول.';
    return 'MAKHZAN label read · ' + (o.at || '') + '\n'
      + 'model: ' + (o.model || '') + '\n'
      + 'image bytes (base64 chars): ' + (o.imgLen || 0) + '\n'
      + 'prompt head: ' + String(o.prompt || '').slice(0, 200) + '\n'
      + (o.err ? ('ERROR: ' + o.err + '\n') : '')
      + 'RAW RESPONSE:\n' + String(o.text || '');
  };
  V.readLabel = async function (dataUrl) {
    if (!V.keyOk()) { V.rawSave({ at: new Date().toISOString(), err: 'no key', model: V.model(), prompt: LP, imgLen: 0, text: '' }); throw new Error(V.keyErr()); }
    const b64 = String(dataUrl).split(',')[1];
    const _meta = { at: new Date().toISOString(), model: V.model(), prompt: LP, imgLen: b64.length, text: '', err: '' };
    let r;
    try {
      r = await gpost(extra => ({ contents: [{ parts: [{ text: LP }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }], generationConfig: Object.assign({ temperature: 0, maxOutputTokens: 900, responseMimeType: 'application/json' }, extra || {}) }));
    } catch (e) {
      _meta.err = String((e && e.message) || e); V.rawSave(_meta); throw e;
    }
    if (!r.ok) { _meta.err = 'HTTP ' + r.status; try { _meta.text = String(await r.clone().text()).slice(0, 4000); } catch (x) { } V.rawSave(_meta); throw new Error('القراءة فشلت (' + r.status + ')'); }
    const j = await r.json();
    const t = (((j.candidates || [])[0] || {}).content || {}).parts;
    try { _meta.text = t && t[0] ? String(t[0].text || '') : JSON.stringify(j).slice(0, 4000); } catch (x) { _meta.text = ''; }
    V.rawSave(_meta);
    if (!t || !t[0]) throw new Error('الرد فاضي');
    let o; try { o = JSON.parse(String(t[0].text).replace(/^```json|```$/g, '').trim()); } catch (x) { throw new Error('الرد مش مفهوم'); }
    const g = k => String((o && o[k]) || '').replace(/\s+/g, ' ').trim();
    let nm = g('name');
    // تنضيف أخير: لو الاسم فيه كلام مش اسم صنف نشيله
    if (LNOISE.test(nm)) nm = nm.split(/\s*[·|]\s*/).filter(x => !LNOISE.test(x)).join(' ').trim();
    // v561: الاسم بيتبني من سطور الملصق نفسها (مش من تلخيص الموديل)، والبارت بيتاخد من السطور لو الموديل ما رجّعهوش
    const lines = Array.isArray(o && o.lines) ? o.lines : [];
    let pn = g('part_no');
    if (!pn) { try { pn = V.partFromLines(lines); } catch (x) { } }
    try { nm = V.nameFromLines(lines, nm, pn); } catch (x) { }
    return { name: nm, part_no: pn, serial: g('serial'), date_code: g('date_code'), qty: g('qty'), brand: g('brand'), origin: g('origin'), lines: lines };
  };
  // v434: ترجمة اسم صنف إنجليزي لعربي — احتياطي بس، بعد قاموس المصطلحات المحلي.
  // بيرجع نص فاضي لو مفيش مفتاح أو الخدمة ما ردّتش، من غير أي رسالة خطأ.
  const TRP = 'Translate this warehouse/industrial equipment item name from English to short Egyptian-Arabic Arabic (a noun phrase, e.g. "FUEL FILTER" -> "فلتر وقود"). Return ONLY JSON: {"ar":"..."}. Keep it short and common. If you are not sure, return "". Never add sizes, brands or numbers. Name: ';
  V.translateName = async function (en) {
    const nm = String(en || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!nm || !V.keyOk()) return '';
    try {
      const r = await gpost(() => ({ contents: [{ parts: [{ text: TRP + nm }] }], generationConfig: { temperature: 0, maxOutputTokens: 60, responseMimeType: 'application/json' } }));
      if (!r.ok) return '';
      const j = await r.json(), t = (((j.candidates || [])[0] || {}).content || {}).parts;
      if (!t || !t[0]) return '';
      let o; try { o = JSON.parse(String(t[0].text).replace(/^```json|```$/g, '').trim()); } catch (x) { return ''; }
      return String((o && o.ar) || '').replace(/\s+/g, ' ').trim();
    } catch (x) { return ''; }
  };
  // v518: نداء نصي (شات) — نفس المسار والمفاتيح والأخطاء بتاعة القراءة، عشان MAKHZAN AI
  // يستخدم نفس مفتاح Gemini اللي على التليفون بدل ما نكتب عميل تاني.
  V.chat = async function (sys, user) {
    if (!V.keyOk()) throw new Error(V.keyErr());
    V.lastTrunc = false;
    const r = await gpost(extra => ({
      systemInstruction: { parts: [{ text: String(sys || '') }] },
      contents: [{ role: 'user', parts: [{ text: String(user || '') }] }],
      generationConfig: Object.assign({ temperature: 0.2, maxOutputTokens: 1600 }, extra || {})
    }), 45000);
    if (!r.ok) {
      // بنمسك نص الرد كله: رسالة جوجل لوحدها مش بتقول لو الحد اليومي خلص (الحقيقة في details/quotaId)
      let raw = ''; try { raw = await r.text(); } catch (x) { }
      let m = raw; try { const o = JSON.parse(raw); m = String(((o.error || {}).message || '')) + ' ' + JSON.stringify((o.error || {}).details || ''); } catch (x) { }
      const er = new Error(V.errAr(r.status, m)); er.status = r.status; er.msg = m; throw er;
    }
    const j = await r.json();
    const c = (j.candidates || [])[0] || {};
    const t = (c.content || {}).parts;
    // كل الأجزاء (مش الأول بس) — عشان الرد ما يتقطعش لو جوجل قسمه
    const txt = t ? t.map(x => String((x && x.text) || '')).join('').trim() : '';
    V.lastTrunc = (c.finishReason === 'MAX_TOKENS');
    if (!txt) {
      const why = (c.finishReason === 'SAFETY' || (j.promptFeedback || {}).blockReason) ? 'الخدمة رفضت الرد على السؤال ده' : 'الرد فاضي';
      const er = new Error(why + ' — جرّب تاني'); er.status = 200; er.msg = ''; throw er;
    }
    return txt;
  };
  // v531: صوت — بنبعت الصوت لجوجل inline مع طلب تحويله لنص عربي
  V.chatAudio = async function (sys, b64, mime) {
    if (!V.keyOk()) throw new Error(V.keyErr());
    const r = await gpost(extra => ({
      systemInstruction: { parts: [{ text: String(sys || '') }] },
      contents: [{ role: 'user', parts: [{ text: 'اكتب اللي بيتقال في التسجيل ده بالعربي، نص بس من غير أي تعليق.' }, { inline_data: { mime_type: mime || 'audio/wav', data: String(b64 || '') } }] }],
      generationConfig: Object.assign({ temperature: 0, maxOutputTokens: 400 }, extra || {})
    }), 60000);
    if (!r.ok) {
      let raw = ''; try { raw = await r.text(); } catch (x) { }
      let m = raw; try { const o = JSON.parse(raw); m = String(((o.error || {}).message || '')) + ' ' + JSON.stringify((o.error || {}).details || ''); } catch (x) { }
      const er = new Error(V.errAr(r.status, m)); er.status = r.status; er.msg = m; throw er;
    }
    const j = await r.json();
    const c = (j.candidates || [])[0] || {};
    const t = (c.content || {}).parts;
    const txt = t ? t.map(x => String((x && x.text) || '')).join('').trim() : '';
    if (!txt) throw new Error('مس معايا كلام في التسجيل — جرّب تاني');
    return txt.replace(/^["'«»\s]+|["'«»\s]+$/g, '');
  };
  V.askGemini = async function (dataUrl) {
    const b64 = dataUrl.split(',')[1];
    const r = await gpost(extra => ({ contents: [{ parts: [{ text: PROMPT + FOCUS[ST.focus || 'full'] }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }], generationConfig: Object.assign({ temperature: 0, responseMimeType: 'application/json' }, extra) }));
    if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (x) { } if (BUSY(r.status)) throw new Error('جوجل مشغول دلوقتي (' + r.status + ') — جرّب تاني بعد لحظة'); throw new Error(V.errAr(r.status, m)); }
    const j = await r.json(); const t = (((j.candidates || [])[0] || {}).content || {}).parts; if (!t || !t[0]) throw new Error('الرد فاضي');
    return V.parse(t[0].text);
  };
  const FOCUS = { full: '', plate: ' The photo is a close-up of the nameplate / serial plate: read only what is printed there.', barcode: ' The photo is a close-up of a barcode / label: read the printed numbers and text next to the barcode, and the barcode value only if it is clearly legible.' };
  const FL = [['full', 'الجهاز كامل'], ['plate', 'لوحة السيريال'], ['barcode', 'باركود']];
  const EXPROMPT = 'Look at this photo of an object from an oilfield/industrial warehouse. Say in simple Egyptian Arabic what KIND of object it is and what it is generally used for. Return ONLY JSON: {"what":{"v":"short Arabic name of the kind of object, max 10 words","c":0-100},"used_for":{"v":"1-2 short Arabic sentences on what this kind of object is generally used for","c":0-100}}. This is general knowledge about the kind of object, NOT text read from the photo. If you cannot tell what the object is with reasonable confidence, return v "" and c 0 for both. Never state sizes, pressure ratings, materials, brands or part numbers. Never guess.';
  V.parseEx = function (txt) {
    let o; try { o = JSON.parse(String(txt).replace(/^```json|```$/g, '').trim()); } catch (x) { throw new Error('رد الشرح مش مفهوم'); }
    const g = x => { const v = x && typeof x === 'object' ? String(x.v == null ? '' : x.v).trim() : '', c = v ? Math.max(0, Math.min(100, Math.round(+x.c || 0))) : 0; return { v, c }; };
    const w = g(o && o.what), u = g(o && o.used_for); if (w.c < 60) { w.v = ''; w.c = 0; } if (u.c < 60) { u.v = ''; u.c = 0; }
    return { what: w, used: u, manual: false };
  };
  V.askEx = async function (dataUrl) {
    if (!V.keyOk()) throw new Error(V.keyErr());
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(V.model()) + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': V.key() },
      body: JSON.stringify({ contents: [{ parts: [{ text: EXPROMPT }, { inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] } }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } })
    });
    if (!r.ok) { let m2 = ''; try { m2 = (await r.json()).error.message; } catch (x) { } throw new Error(V.errAr(r.status, m2)); }
    const j = await r.json(), t = (((j.candidates || [])[0] || {}).content || {}).parts; if (!t || !t[0]) throw new Error('رد الشرح فاضي');
    return V.parseEx(t[0].text);
  };

  // ---------- identify against the equipment library (candidates are sent to the model; it must pick from them or say none) ----------
  V.libCands = async function () {
    if (window.Equip && !(H().S.equip || []).length) { try { await Equip.load(); } catch (x) { } }
    return (H().S.equip || []).filter(r => !r.deleted_at).map(r => ({ id: r.id, ar: r.name_ar || '', en: r.name_en || '', cat: r.category || '' }));
  };
  V.libPrompt = c => 'You see a photo of a real piece of oilfield/industrial equipment taken in the field. It may look different from catalog pictures (dirty, painted, different make). Decide which ONE entry of this equipment library it is, judging by function and shape. Library (id | Arabic | English | category):\n' + c.map(x => x.id + ' | ' + x.ar + ' | ' + x.en + ' | ' + x.cat).join('\n') + '\nReturn ONLY JSON: {"best":{"id":"<id from the list or empty string>","c":0-100},"alts":[{"id":"<id from the list>","c":0-100}],"seen":"what you see in 6 words max, English"}. Use an empty id for best if the object is not in the library or you cannot tell. Never invent an id. alts: up to 2 other plausible entries.';
  V.parseLib = function (txt, cands) {
    let o; try { o = JSON.parse(String(txt).replace(/^```json|```$/g, '').trim()); } catch (x) { throw new Error('رد المكتبة مش مفهوم'); }
    const ok = new Set(cands.map(x => x.id)), cl = n => Math.max(0, Math.min(100, Math.round(+n || 0)));
    const b = o && o.best && ok.has(o.best.id) ? { id: o.best.id, c: cl(o.best.c) } : null;
    const alts = ((o && o.alts) || []).filter(a => a && ok.has(a.id) && (!b || a.id !== b.id)).map(a => ({ id: a.id, c: cl(a.c) })).sort((x, y) => y.c - x.c).slice(0, 2);
    return { best: b, alts, seen: String((o && o.seen) || '').slice(0, 60) };
  };
  V.askLib = async function (dataUrl) {
    const cands = await V.libCands(); if (!cands.length) return null;
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(V.model()) + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': V.key() },
      body: JSON.stringify({ contents: [{ parts: [{ text: V.libPrompt(cands) }, { inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] } }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } })
    });
    if (!r.ok) throw new Error('مطابقة المكتبة رجّعت خطأ ' + r.status);
    const j = await r.json(), t = (((j.candidates || [])[0] || {}).content || {}).parts; if (!t || !t[0]) throw new Error('رد المكتبة فاضي');
    return V.parseLib(t[0].text, cands);
  };
  V.libHtml = function () {
    const L = ST.lib; if (!L) return ST.libErr ? `<div class="msg bad">${e(ST.libErr)}</div>` : '';
    const eq = id => (H().S.equip || []).find(r => r.id === id);
    const row = (m, big) => { const r = eq(m.id); if (!r) return ''; return `<div class=ln><b>${e(r.name_ar)}</b> <span class=sm dir=ltr>${e(r.name_en || '')}</span> ${conf(m.c)} <button class="btn sm${big ? '' : ' sec'}" onclick="Vision.openLib('${m.id}')">افتح صفحة المكتبة</button></div>`; };
    const b = L.best;
    if (b && b.c >= 60) return `<div class="card exc${b.c < SURE ? ' unsure' : ''}"><div class=hd><b>${b.c >= SURE ? 'ده في المخزن (المعدات)' : 'غالبا ده، راجع بنفسك'}</b><span class="bdg ask">تخمين من الصورة</span></div>${row(b, 1)}${L.alts.filter(a => a.c >= 20).length ? '<div class=sm>أو ممكن:</div>' + L.alts.filter(a => a.c >= 20).map(a => row(a)).join('') : ''}<div class=sm>الصورة الميدانية ممكن تختلف عن صورة المكتبة. القرار ليك.</div></div>`;
    return `<div class="card exc unsure"><div class=hd><b>مش لاقيه في المخزن (المعدات)</b></div><div class=sm>${L.seen ? 'شايف: ' + e(L.seen) + '. ' : ''}مفيش تطابق واضح.</div>${L.alts.filter(a => a.c >= 20).map(a => row(a)).join('')}<button class="btn sm" onclick="Vision.addLib()">أضيفه للمكتبة؟</button></div>`;
  };
  V.openLib = id => H().go('#/equip/' + id);
  V.addLib = () => { if (window.Equip) Equip.pendingPhoto = ST.img || null; const w = ST.ex && ST.ex.what && ST.ex.what.v; if (window.Equip) Equip.prefill = { name_ar: w || '', name_en: (ST.lib && ST.lib.seen) || '' }; H().go('#/equip/new'); };

  // ---------- on-device result card ----------
  V.localHtml = function () {
    const L = ST.local; if (!L || !L.length) return '';
    const b = L[0], eqr = r => (r.name_ar || '') , sure = b.conf >= LOC().T_CONF, maybe = b.conf >= LOC().T_MAYBE;
    const row = (m, big) => `<div class=ln><b>${e(m.row.name_ar)}</b> <span class=sm dir=ltr>${e(m.row.name_en || '')}</span> ${conf(m.conf)} <button class="btn sm${big ? '' : ' sec'}" onclick="Vision.isIt('${m.id}')">ده هو ✓</button><button class="btn sm sec" onclick="Vision.openLib('${m.id}')">افتح</button></div>`;
    const show = L.filter((m, i) => i === 0 || m.conf >= 15);
    return `<div id=vloc class="card exc${sure ? '' : ' unsure'}"><div class=hd><b>${sure ? 'على الأغلب ده' : maybe ? 'ممكن يكون، راجع بنفسك' : 'مش متأكد من الصورة'}</b><span class="bdg ask">من الموبايل (من غير إنترنت)</span></div>${show.map((m, i) => row(m, !i && maybe)).join('')}<div class=sm>${ST.localMs ? 'المطابقة خدت ' + ST.localMs + ' مللي ثانية. ' : ''}دوس "ده هو ✓" لو صح، وهيفتكر شكله الميداني وتتحسن المرة الجاية.</div>${maybe ? '' : '<button class="btn sm" style="background:#f59e0b;color:#0F1B2D" onclick="Vision.addLib()">مش في المكتبة؟ أضيفه</button>'}</div>`;
  };
  V.isIt = id => G(async () => { if (ST.img && LOC().downloaded()) { try { await LOC().addPhoto(id, ST.img, ST.vec); H().toast('اتسجّلت صورتك للصنف ✓'); } catch (x) { H().toast('ما اتسجلتش: ' + (x.message || x)); } } H().go('#/equip/' + id); });
  V.dl = async function () {
    const el = () => document.getElementById('lmst'), set = s => { const x = el(); if (x) x.textContent = s; };
    try {
      set('بنزّل الموديل... ابدأ'); await LOC().load(p => set('بنزّل الموديل: ' + p.pct + '% (' + p.mb + '/' + p.total + ' MB)'));
      set('بحضّر بصمات المكتبة...'); await LOC().sync(p => set('بحضّر بصمات المكتبة: ' + p.done + '/' + p.total));
      H().toast('الموديل جاهز ✓'); H().route();
    } catch (x) { set('فشل: ' + (x.message || x)); }
  };
  V.syncLib = async function () { const x = document.getElementById('lmst'); try { if (x) x.textContent = 'بحضّر...'; await LOC().sync(p => { if (x) x.textContent = p.done + '/' + p.total; }); H().toast('اتحدّثت ✓'); H().route(); } catch (y) { if (x) x.textContent = 'فشل: ' + (y.message || y); } };
  V.setMode = m => { LOC().setMode(m); H().route(); };
  V.localCard = function () {
    const c = LOC().count(), m = LOC().mode(), on = LOC().downloaded();
    const mb = (k, l) => `<span class="ch${m === k ? ' on' : ''}" onclick="Vision.setMode('${k}')">${l}</span>`;
    return `<div class=card><div class=hd><b>التعرف على الصور</b><span class=sm>${on ? 'الموديل الداخلي ✓' : 'الموديل الداخلي لسه'}</span></div>
<div class=chs style="margin:8px 0">${mb('auto', 'تلقائي')}${mb('local', 'من الموبايل بس')}${mb('online', 'Gemini بس')}</div>
<div class=sm>تلقائي: يجرّب الموديل الداخلي الأول (من غير إنترنت)، ولو مش متأكد يسأل Gemini (طلب واحد للصورة) لو المفتاح متسجل. الموديل الداخلي بيتنزل مرة واحدة (حوالي 150MB، على واي فاي) ويشتغل بعدها من غير إنترنت لما التطبيق يتفتح من رابط https. ما بيقراش أرقام اللوحات (PN/SN).</div>
<div class=sm id=lmst style="margin:6px 0">${on ? 'بصمات المكتبة: ' + c.ready + '/' + c.items + ' · صور ميدانية متسجّلة: ' + c.field : ''}</div>
<button class="btn sm" onclick="Vision.dl()">${on ? 'إعادة تحميل الموديل' : 'نزّل الموديل'}</button>${on ? '<button class="btn sm sec" onclick="Vision.syncLib()">حدّث بصمات المكتبة</button>' : ''}</div>`;
  };

  // ---------- teach: "ده اسمه ..." (name a photo -> new library item + saved fingerprint) ----------
  V.teachHtml = function () {
    if (!ST.img || ST.busy) return '';
    return `<div class=card><div class=hd><b>ده اسمه إيه؟ علّمه</b></div><div class=sm>اكتب اسمه وهيتحفظ كصنف في المخزن (المعدات) بصورتك، ويفتكر شكله المرة الجاية. لو الاسم موجود قبل كده هيتسجّل شكله على الصنف الموجود.</div>
<label>الاسم بالعربي</label><input id=tn dir=auto placeholder="مثال: طلمبة دايافرام ويلدن"><label>الاسم بالإنجليزي (اختياري)</label><input id=te dir=ltr placeholder="Wilden diaphragm pump">
<button class="btn sm" onclick="Vision.teach()">احفظ ده اسمه</button></div>`;
  };
  const dataBlob = d => { const a = d.split(','), m = (a[0].match(/:(.*?);/) || [])[1] || 'image/jpeg', bs = atob(a[1]), u = new Uint8Array(bs.length); for (let i = 0; i < bs.length; i++) u[i] = bs.charCodeAt(i); return new Blob([u], { type: m }); };
  V.teach = () => G(async () => {
    const ar = (document.getElementById('tn').value || '').trim(), en = (document.getElementById('te').value || '').trim();
    if (!ar) return H().toast('اكتب الاسم الأول');
    if (window.Equip) { try { await Equip.load(); } catch (x) { } }
    if (window.Equip && Equip.offline) {
      if (navigator.onLine === false) return H().toast('مفيش نت على الموبايل. وصّل النت وجرّب تاني.');
      let ok = false;
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
        const u = (window.ERP_CONFIG || {}).SUPABASE_URL || '';
        const r = await fetch(u + '/rest/v1/', { method: 'GET', cache: 'no-store', signal: ctl.signal, headers: { apikey: (window.ERP_CONFIG || {}).SUPABASE_ANON_KEY || '' } });
        clearTimeout(t); ok = r.status < 500;
      } catch (x) { ok = false; }
      return H().toast(ok ? 'النت شغال، بس السيرفر مش راضي يحمّل البيانات دلوقتي. جرّب تاني بعد شوية.' : 'فيه نت، بس الطلب ما وصلش للسيرفر. جرّب تاني.');
    }
    const nk = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const same = (H().S.equip || []).find(r => !r.deleted_at && (nk(r.name_ar) === nk(ar) || (en && nk(r.name_en) === nk(en))));
    if (same && !confirm('فيه معدة بنفس الاسم. تضيف واحدة جديدة برضه؟ (إلغاء = افتح الموجودة)')) { await V.isIt(same.id); return; }
    const id = DB.uid(), path = await DB.uploadPhoto(await U.resizeImage(dataBlob(ST.img), 900));
    await DB.save('equipment', { id, name_ar: ar, name_en: en, function_text: (ST.ex && ST.ex.used && ST.ex.used.v) || '', explanation: '', parts: '', category: '', image_path: path, is_photo: true, is_builtin: false, credit: 'صورة من المستخدم', license: '', sort: 999 });
    let fp = false;
    if (LOC().downloaded()) { try { await Equip.load(); await LOC().addPhoto(id, ST.img, ST.vec); fp = true; } catch (x) { } }
    H().toast(fp ? 'اتحفظ وهيفتكر شكله ✓' : 'اتحفظ ✓ (البصمة هتتعمل بعد تنزيل الموديل الداخلي)'); ST.img = ''; ST.local = null; ST.lib = null; H().go('#/equip/' + id);
  });
  V.parse = function (txt) {
    let o; try { o = JSON.parse(String(txt).replace(/^```json|```$/g, '').trim()); } catch (x) { throw new Error('الرد مش مفهوم'); }
    const f = {}; FIELDS.forEach(([k]) => { const x = o && o[k]; let v = '', c = 0; if (x && typeof x === 'object') { v = String(x.v == null ? '' : x.v).trim(); c = Math.max(0, Math.min(100, Math.round(+x.c || 0))); } else if (typeof x === 'string') { v = x.trim(); c = 50; } if (!v) c = 0; f[k] = { v, c }; });
    if (f.name && f.name.v) f.name.v = cleanName(f.name.v);
    return f;
  };

  // ---------- learning loop (deterministic, kept in his own settings: included in his backups, never code) ----------
  const nzk = s => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9\u0600-\u06FF]/g, '');
  V.L = () => { const l = (H().S.settings || {}).vlearn || {}; return { links: l.links || {}, fixes: l.fixes || {}, specs: l.specs || {} }; };
  V.saveL = async l => {
    const cap = o => { const k = Object.keys(o); if (k.length > 600) k.slice(0, k.length - 600).forEach(x => delete o[x]); return o; };
    cap(l.links); cap(l.fixes); cap(l.specs);
    const S = H().S; S.settings = Object.assign({}, S.settings, { vlearn: l }); await DB.saveSettings(S.settings);
  };
  const LINKF = ['part_no', 'serial', 'model']; // shelf is a place, not an identity: never learned as a link
  // remember: read value -> item he confirmed, his corrections of what was read, and web specs he accepted
  V.learn = async function (itemId) {
    const l = V.L(), f = ST.f, rd = ST.read || {};
    LINKF.forEach(k => { const v = nzk(f[k].v); if (v.length >= 3) l.links[k + ':' + v] = itemId; const r0 = nzk((rd[k] || {}).v); if (r0.length >= 3 && r0 !== v) l.links[k + ':' + r0] = itemId; });
    (ST.fixes ? Object.keys(ST.fixes) : []).forEach(k => { const x = ST.fixes[k]; if (x.from && x.to !== x.from) l.fixes[k + ':' + nzk(x.from)] = { to: x.to, at: Date.now() }; });
    const key = nzk(f.part_no.v || f.model.v), sp = {}; FIELDS.concat([['description']]).forEach(([k]) => { if (f[k] && f[k].web) sp[k] = { v: f[k].v, src: f[k].web.src, url: f[k].web.url }; });
    if (key && Object.keys(sp).length) l.specs[key] = Object.assign(l.specs[key] || {}, sp);
    await V.saveL(l);
  };
  V.applyFixes = function (f) { const l = V.L(); FIELDS.forEach(([k]) => { const x = f[k]; if (!x || !x.v) return; const fx = l.fixes[k + ':' + nzk(x.v)]; if (fx) f[k] = { v: fx.to, c: 95, learned: true }; }); return f; };

  // ---------- matching against the catalog (pure, no network) ----------
  const nz = s => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9\u0600-\u06FF]/g, '');
  V.match = function (f, items, ids) {
    const byItem = {}; ids.forEach(x => (byItem[x.item_id] = byItem[x.item_id] || []).push(x));
    const out = []; const lk = V.L().links, seen = {};
    LINKF.forEach(k => { const v = nz(f[k] && f[k].v); const id = v.length >= 3 && lk[k + ':' + v]; const it = id && items.find(i => i.id === id); if (it && !seen[id]) { seen[id] = 1; out.push({ item: it, kind: 'learned', why: ['تعلّمت من تصحيحك'], conf: 100, sure: true, learned: true }); } });
    items.forEach(it => {
      const why = []; let best = 0;
      const tryv = (label, val, fld, minLen) => { const a = nz(val), b = nz(f[fld] && f[fld].v); if (!a || !b || b.length < (minLen || 3) || a !== b) return; const c = f[fld].c; why.push(label + ': ' + f[fld].v); best = Math.max(best, c); };
      tryv('Part No', it.part_no, 'part_no'); tryv('Part No', it.part_no, 'serial'); tryv('الموديل', it.model, 'model', 4); tryv('الموديل', it.model, 'part_no', 4);
      (byItem[it.id] || []).forEach(x => { const k = String(x.kind || '').toUpperCase(); if (k === 'SHELF') tryv('رف', x.value, 'shelf', 2); else { tryv(k, x.value, 'part_no'); tryv(k, x.value, 'serial'); tryv(k, x.value, 'model', 4); } });
      if (why.length && seen[it.id]) { out.find(o => o.item.id === it.id).why.push(...why); return; }
      if (why.length) out.push({ item: it, kind: 'exact', why: Array.from(new Set(why)), conf: best, sure: best >= SURE });
    });
    if (out.length) return out.sort((a, b) => (b.learned ? 1 : 0) - (a.learned ? 1 : 0) || b.conf - a.conf);
    // no exact number: soft suggestions by name/type/model words (always needs his confirmation)
    const q = [f.name.v, f.item_type.v, f.model.v, f.brand.v].filter(Boolean).join(' ');
    if (q) items.map(i => [i, U.fuzzy(q, [i.name, i.item_type, i.model].join(' '))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(x => out.push({ item: x[0], kind: 'soft', why: ['اسم/نوع قريب'], conf: Math.min(60, Math.round(x[1] * 60)), sure: false }));
    return out;
  };


  // ---------- web lookup by PN / brand / model (same key; Google Search grounding). Never auto-fills: he taps "استخدم". ----------
  V.askWeb = async function (f) {
    if (!V.keyOk()) throw new Error(V.keyErr());
    const q = [f.brand.v && 'brand: ' + f.brand.v, f.part_no.v && 'part number: ' + f.part_no.v, f.model.v && 'model: ' + f.model.v, f.item_type.v && 'type: ' + f.item_type.v].filter(Boolean).join(', ');
    const prompt = 'Search the web for this exact industrial product: ' + q + '. Return ONLY JSON: {"name":{"v","c","src"},"item_type":{...},"size":{...},"pressure":{...},"material":{...},"description":{...}}. v = value stated on a page that clearly refers to this EXACT part number or model (not a similar one); c = 0-100 confidence; src = the website domain or URL of that page. If no page clearly confirms a value, use v "" and c 0. Never guess or use typical values.';
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(V.model()) + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': V.key() },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0 } })
    });
    if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (x) { } throw new Error(V.errAr(r.status, m)); }
    const j = await r.json(), c0 = (j.candidates || [])[0] || {}; const txt = (((c0.content || {}).parts || [])[0] || {}).text || '';
    const chunks = (((c0.groundingMetadata || {}).groundingChunks) || []).map(x => x.web).filter(Boolean);
    return V.parseWeb(txt, chunks);
  };
  V.parseWeb = function (txt, chunks) {
    let o; const m = String(txt).match(/\{[\s\S]*\}/); try { o = JSON.parse(m ? m[0] : ''); } catch (x) { throw new Error('رد البحث مش مفهوم'); }
    const out = {};
    ['name', 'item_type', 'size', 'pressure', 'material', 'description'].forEach(k => {
      const x = o[k]; if (!x || typeof x !== 'object') return; const v = String(x.v == null ? '' : x.v).trim(); if (!v) return;
      const src = String(x.src || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
      const hit = src && chunks.find(c => String(c.title || '').toLowerCase().includes(src) || String(c.uri || '').toLowerCase().includes(src) || (src.includes(String(c.title || '~').toLowerCase())));
      if (!hit) return; // a value with no real source page is dropped, not shown
      out[k] = { v, c: Math.max(0, Math.min(100, Math.round(+x.c || 0))), src: hit.title || src, url: hit.uri };
    });
    return out;
  };
  V.web = async function () {
    const f = ST.f; if (!(f.part_no.v || f.model.v)) { ST.err = 'اكتب Part No أو الموديل الأول. من غيرهم البحث بيطلّع حاجات غلط.'; return V.render(); }
    const sp = V.L().specs[nzk(f.part_no.v || f.model.v)] || {}; const lw = {}; Object.keys(sp).forEach(k => { lw[k] = { v: sp[k].v, c: 95, src: 'تصحيحك السابق', url: '', learned: true }; });
    ST.web = lw; ST.webBusy = true; ST.err = ''; V.render();
    try { ST.web = Object.assign(await V.askWeb(f), lw); if (!Object.keys(ST.web).length) ST.err = 'مفيش صفحة أكدت بيانات الرقم ده. سيبهم فاضيين.'; } catch (x) { ST.err = 'البحث فشل: ' + (x.message || x) + (Object.keys(lw).length ? ' (المعروض من تصحيحك السابق)' : ''); }
    ST.webBusy = false; V.render();
  };
  V.useWeb = k => { const w = ST.web[k]; if (!w) return; const vv = (k === 'name') ? cleanName(w.v) : w.v; ST.f[k] = { v: vv, c: w.c, web: w.learned ? { src: w.src, url: '' } : w }; V.render(); };
  V.webHtml = () => { const w = ST.web || {}, ks = Object.keys(w); if (!ks.length) return '';
    const L = Object.fromEntries(FIELDS.concat([['description', 'الوصف']]));
    return `<div class=card><div class=hd><b>من الإنترنت</b></div><div class=sm>مش بيتحط لوحده. دوس "استخدم" للي يعجبك. اللي ثقته أقل من ${SURE}% معلّم "تأكيد منك".</div>${ks.map(k => `<div class=ln><b>${L[k] || k}:</b> ${e(w[k].v)} ${conf(w[k].c)} ${w[k].c >= SURE ? '' : '<span class="bdg ask">تأكيد منك</span>'}<br>${w[k].learned ? '<span class="bdg ok">تعلّمت من تصحيحك</span>' : `<a class=sm href="${e(w[k].url)}" target=_blank rel=noopener>المصدر: ${e(w[k].src)}</a>`} ${k === 'description' ? '' : `<button class="btn sm sec" style="margin:0" onclick="Vision.useWeb('${k}')">استخدم</button>`}</div>`).join('')}</div>`; };

  // ---------- screens ----------
  // v476: أرقام السرعة بتظهر في الإعدادات (آخر ٣ قراءات) — عشان نعرف الوقت بيروح فين على الموبايل
  V.speedHtml = function () {
    const a = V.times(); if (!a.length) return '';
    const f = ms => (Math.round(ms / 100) / 10).toFixed(1);
    const x = a[0];
    return `<div class=sm style="margin:6px 0 0">آخر ${a.length > 3 ? 3 : a.length} قراءات (ثانية): ${a.slice(0, 3).map(y => f(y.total)).join(' · ')}<br>آخر مرة: تصغير ${f(x.resize)} · موديل داخلي ${f(x.local)}${x.warm ? ' (مسخّن)' : ' (بارد)'} · إنترنت ${f(x.net)}</div>`;
  };
  V.settingsCard = () => V.localCard() + `<div class=card><div class=hd><b>تمييز الصور (اختياري)</b><span class=sm>${V.keyOk() ? 'المفتاح متسجل ✓ ' + V.keyHint() : (V.key() ? 'المفتاح مش شكله صح' : 'مفيش مفتاح')}</span></div>
<div class=sm style="margin:6px 0">من غير مفتاح التطبيق كله شغال عادي. المفتاح بيتحفظ على الموبايل ده بس، ومش بيدخل النسخ الاحتياطي ولا التصدير. الصورة بتتبعت لخدمة Google للقراءة بس.</div>
<label>مفتاح Google Gemini (API key)</label><input id=vk type=password dir=ltr placeholder="${V.key() ? '•••••••• متسجل' : 'الصق المفتاح هنا'}" autocomplete=off>
<label>الموديل</label><select id=vm dir=ltr>${MODELS.map(m => `<option value="${m}"${V.model() === m ? ' selected' : ''}>${m}</option>`).join('')}</select>
<button class="btn sm" onclick="Vision.saveKey()">حفظ</button><button class="btn sm sec" onclick="Vision.testKey()">اختبر المفتاح</button>${TM ? '<div class="sm" style="margin:8px 0 0">' + e(TM) + '</div>' : ''}${V.speedHtml()}${V.key() ? '<button class="btn sm sec" onclick="Vision.clearKey()">مسح المفتاح</button>' : ''}<button class="btn sm sec" onclick="A.go('#/scan')">جرّب</button></div>`;
  V.saveKey = () => {
    const k = document.getElementById('vk').value.trim(), m0 = document.getElementById('vm').value.trim();
    const mc = MCL(m0), m = MOK(mc) ? mc : DEF_MODEL;
    // v505: مفتاح مش بالشكل الصح مبيتحفظش — بدل ما يتحفظ ويتبعت لجوجل وترفضه
    if (k && !V.keyShape(k)) { H().toast('المفتاح مش شكله صح — لازم يبدأ بـ AIza أو AQ.'); return; }
    if (k) localStorage.setItem(KEY, k);
    localStorage.setItem(MODEL, m);
    TM = '';
    H().toast(m === m0 ? 'اتحفظ ✓' : 'اسم الموديل كان غلط، اتحفظ ' + m); H().route();
  };
  // v505: اختبر المفتاح — بيقول بالعربي شغال ولا لأ، ومن غير أي نص إنجليزي
  V.testKey = () => G(async () => {
    const k = V.key();
    if (!k) { TM = 'مفيش مفتاح مسجّل'; H().route(); return; }
    if (!V.keyShape(k)) { TM = 'المفتاح مش شكله صح — لازم يبدأ بـ AIza أو AQ.'; H().route(); return; }
    TM = 'بختبر المفتاح...'; H().route();
    let st = 0, msg = '', ok = false, n = 0;
    try {
      const c = new AbortController(), t = setTimeout(() => { try { c.abort(); } catch (x) { } }, 12000);
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models', { headers: { 'x-goog-api-key': k }, signal: c.signal }).finally(() => clearTimeout(t));
      st = r.status;
      if (r.ok) { ok = true; try { n = ((await r.json()).models || []).length; } catch (x) { } }
      else { try { msg = ((await r.json()).error || {}).message || ''; } catch (x) { } }
    } catch (x) { st = 0; }
    try { if (msg) console.warn('[gemini test]', st, msg); } catch (x) { }
    TM = ok ? ('المفتاح شغال ✓' + (n ? ' (' + n + ' موديل متاح)' : ''))
      : st === 429 ? 'الخدمة مشغولة دلوقتي — جرّب تاني بعد لحظة'
        : (st === 400 || st === 401 || st === 403) ? 'المفتاح غلط أو اتلغى — اعمل واحد جديد من AI Studio والصقه هنا'
          : 'الخدمة مش راجعة — اتأكد من النت وجرّب تاني';
    H().route();
  });
  V.tm = () => TM; // نتيجة آخر اختبار مفتاح (للتشخيص وللاختبارات)
  V.clearKey = () => A.askOnce('مسح مفتاح Gemini', 'سيتم حذف المفتاح من هذا الجهاز. يمكنك إدخاله مرة أخرى في أي وقت.', () => { localStorage.removeItem(KEY); TM = ''; H().toast('تم مسح المفتاح'); H().route(); });

  const conf = c => c ? `<span class="cf ${c >= SURE ? 'hi' : c >= 60 ? 'md' : 'lo'}">${c}%</span>` : '';
  V._st = () => ST;
  V.scan = function () {
    V.warm();
    if (!ST) ST = { img: '', f: {}, res: null, busy: false, err: '' }; FIELDS.forEach(([k]) => { if (!ST.f[k]) ST.f[k] = { v: '', c: 0 }; });
    V.render();
  };
  V.render = function () {
    const h = H(); const noKey = !V.keyOk(); const has = FIELDS.some(([k]) => ST.f[k].v);
    const row = ([k, l]) => { const x = ST.f[k]; const b = x.v ? (x.learned ? '<span class="cf hi">من تصحيحك</span>' : (x.c >= SURE ? conf(x.c) : '<span class="cf md">راجع ' + x.c + '%</span>')) : '';
      return `<div class="fl${x.v ? '' : ' em'}"><label>${l}</label><input dir=auto placeholder="فاضي" value="${e(x.v)}" oninput="Vision.set('${k}',this.value)">${b}</div>`; };
    // v477: شاشة «صوّر وعرّف» بتصميم بديل ٢ — شريط ٣ خطوات فوق، وكارت واحد (نوع الصورة + بلاطة التصوير + المعرض)
    const stepOn = ST.img ? (ST.res ? 3 : 2) : 1;
    const pct = ST.busy ? (ST.pct || 0) : (ST.read ? 100 : 0);
    const STEPS = [['صور', 1], ['راجع الأرقام', 2], ['طابق مع المخزن', 3]];
    const stepsHtml = '<div class=pwx-steps>' + STEPS.map(([tx, n], i) =>
      (i ? '<i class="pwx-ln' + (stepOn > i ? ' on' : '') + '"></i>' : '') +
      '<div class="pwx-s' + (stepOn === n ? ' on' : '') + (stepOn > n ? ' done' : '') + '"><em>' + (stepOn > n ? '✓' : n) + '</em><b>' + tx + '</b></div>').join('') + '</div>';
    const camTile = '<label class=pwx-cam><input type=file id=vcam accept="image/*" capture=environment hidden onchange="Vision.pick(this)">'
      + '<span class=pwx-ci><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span>'
      + '<b>صوّر الصنف</b><i>الكاميرا بتفتح على طول</i></label>';
    const shotBlock = '<div class=pwx-shot><img src="' + ST.img + '"><i class="pwx-c tl"></i><i class="pwx-c tr"></i><i class="pwx-c bl"></i><i class="pwx-c br"></i></div>'
      + (ST.busy ? '<div class=pwx-row><span class=pwx-sp></span><span class=pwx-tx id=vbusy>' + (ST.busyMsg || 'يقرا الصورة') + ' ... ٠ ث</span><em class=pwx-pct id=vpct>٪' + pct + '</em></div><div class=pwx-bar><i id=vbar style="width:' + pct + '%"></i></div>' : '');
    h.setPage(h.top('صوّر وعرّف', 'صوّر الصنف وهو يقولك ده إيه وبيستخدم في إيه', "A.go('#/home')") + `
<div class=scn>${stepsHtml}<div class=pwx-card>
${ST.img ? '' : '<div class=pwx-ttl>اختار طريقة الصورة</div><div class=pwx-seg>' + FL.map(([k, l]) => `<button class="pwx-sg${(ST.focus || 'full') === k ? ' on' : ''}" onclick="Vision.focus('${k}')">${l}</button>`).join('') + '</div>'}
${ST.img ? shotBlock : camTile}
<label class=pwx-gal><input type=file id=vgal accept="image/*" hidden onchange="Vision.pick(this)"><span class=pwx-gt><b>اختار صورة من المعرض</b><i>لو الصورة متصوّرة قبل كده</i></span><span class=pwx-gi><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg></span></label>
</div></div>
${!ST.busy && ST.readMs ? '<div class=sm style="text-align:center;margin:6px 0">القراءة خدت ' + ST.readMs + ' ثانية</div>' : ''}
${noKey ? '<div class=msg>مفيش مفتاح قراءة. اكتب الأرقام بإيدك، أو سجّل المفتاح من <a href="#/settings">الإعدادات</a>.</div>' : ''}
${ST.err ? `<div class="msg bad">${e(ST.err)}</div>` : ''}
<div id=vres>${ST.res ? V.resHtml() : ''}</div>
${V.localHtml()}${V.exHtml()}${V.libHtml()}${V.teachHtml()}
${(ST.read || has || noKey || ST.rate) ? `<div class=fls><div class=ttl>${ST.read ? 'اللي اتقرا' : 'الأرقام'} <span>الفاضي مش واضح ومش بنخمنه</span></div>${FIELDS.map(row).join('')}
<div class=acts><button class=btn onclick="Vision.doMatch()">طابق مع المخزن</button>${noKey ? '' : '<button class="btn sec" onclick="Vision.web()">' + (ST.webBusy ? '... بدوّر' : 'دوّر على الإنترنت') + '</button>'}</div></div>` : ''}
${V.webHtml()}${V.actHtml()}${V.listHtml()}<input type=file id=vcamx accept="image/*" capture=environment hidden onchange="Vision.pick(this)"></div>`, 'home');
  };
  V.focus = k => { ST.focus = k; V.render(); };
  V.actHtml = () => (ST.read || FIELDS.some(([k]) => ST.f[k].v)) ? `<div class=acts2><button class="btn" onclick="Vision.again()">إعادة التصوير</button><button class="btn red" onclick="Vision.addList()">إضافة للقائمة</button></div>` : '';
  // v492: زرار «إعادة التصوير» كان بيدوّر على input الكاميرا اللي بيتشال بعد أول صورة، فمكانش بيعمل حاجة
  V.again = () => { const a = document.getElementById('vcamx') || document.getElementById('vcam'); if (a) a.click(); };
  V.list = [];
  V.addList = () => { const f = ST.f, nm = (f.name.v || f.item_type.v || '').trim(); if (!nm) return alert('اكتب الاسم أو النوع الأول.'); const m = ST.res && ST.res.find && ST.res.find(x => x.ok); V.list.push({ description: [nm, f.model.v].filter(Boolean).join(' '), sn: f.serial.v || '', pn: f.part_no.v || '', qty: 1, item_id: '' }); H().toast('اتضاف للقائمة (' + V.list.length + ')'); V.render(); };
  V.clearListAsk = () => A.askOnce('مسح القايمة', 'سيتم حذف كل الأصناف في القايمة المؤقتة.', () => Vision.clearList());
  V.listHtml = () => V.list.length ? `<div class="card lst"><div class=hd><b>القايمة (${V.list.length} صنف)</b><span class=sm onclick="Vision.clearListAsk()" style="cursor:pointer">مسح</span></div>${V.list.map((x, i) => `<div class=ln>${i + 1}. ${e(x.description)}${x.sn ? ' <span class=sm>SN ' + e(x.sn) + '</span>' : ''} <span class=sm style="float:left;cursor:pointer;color:#a16207" onclick="Vision.rmList(${i})">✕</span></div>`).join('')}<div class=row style="margin-top:10px"><button class="btn red sm" style="margin:0;width:100%" onclick="Vision.mkDoc('entry')">إذن استلام</button><button class="btn sm" style="margin:0;width:100%" onclick="Vision.mkDoc('delivery')">إذن تسليم</button></div><div class=sm style="margin-top:8px">بيفتح نموذج الإذن بالأصناف دي. أنت بتراجع وتدوس حفظ.</div></div>` : '';
  V.rmList = i => { V.list.splice(i, 1); V.render(); };
  V.clearList = () => { V.list = []; V.render(); };
  V.mkDoc = t => { const h = H(), y = new Date().getFullYear(); if (!V.list.length) return; window.Extras.flags = null; h.S.F = { doc: { id: DB.uid(), isNew: true, doc_type: t, doc_year: y, doc_no: '', sys_no: '', doc_date: U.today(), revision: 1, customer: '', eq_description: '', maintenance_name: '', warehouse_name: '', confirm_name: '', receiver: '', vehicle_no: '', driver: '', vehicle_note: '' }, lines: V.list.map(x => Object.assign(h.blankLine(), { description: x.description, qty: x.qty, sn: x.sn, pn: x.pn })), orig: [], keep: true }; V.list = []; ST = null; const hs = '#/doc/new/' + t; if (location.hash === hs) h.route(); else location.hash = hs; };
  V.set = (k, v) => { const rd = (ST.read || {})[k]; ST.fixes = ST.fixes || {}; if (rd && rd.v) ST.fixes[k] = { from: rd.v, to: v.trim() }; ST.f[k] = { v, c: v.trim() ? 100 : 0, manual: true }; };
  V.pick = inp => G(async () => { const f = inp.files[0]; if (!f) return; V.warm(); const _r0 = performance.now(); const b = await U.resizeImage(f, 1200, 0.85); ST.rsMs = Math.round(performance.now() - _r0); ST.img = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); ST.res = null; ST.lib = null; ST.libErr = ''; ST.rate = false; ST.web = null; ST.ex = null; ST.read = null; ST.fixes = {}; FIELDS.forEach(([k]) => ST.f[k] = { v: '', c: 0 }); ST.err = ''; inp.value = ''; V.render(); if (V.keyOk() || (window.Local && LOC().downloaded() && LOC().mode() !== 'online')) await V.read(); });
  // ---------- ONE request per photo: text read + what-is-it + library match in a single call; cached; 429-safe ----------
  const CK = 'sg_vcache', hash = s => { let h = 2166136261, n = s.length; for (let i = 0; i < n; i += 7) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + n.toString(36); };
  V.cacheGet = k => { try { return (JSON.parse(localStorage.getItem(CK) || '{}')[k] || {}).d || null; } catch (x) { return null; } };
  V.cachePut = (k, d) => { try { const o = JSON.parse(localStorage.getItem(CK) || '{}'); o[k] = { d, at: Date.now() }; const ks = Object.keys(o).sort((x, y) => o[x].at - o[y].at); ks.slice(0, Math.max(0, ks.length - 40)).forEach(x => delete o[x]); localStorage.setItem(CK, JSON.stringify(o)); } catch (x) { } };
  V.cool = () => Math.max(0, Math.ceil(((+localStorage.getItem('sg_vcool')) - Date.now()) / 1000));
  V.allPrompt = c => PROMPT.replace('Return ONLY JSON with these keys', 'Return ONLY JSON with the keys that HAVE a value (leave out every empty key entirely; do not send empty strings)') + (FOCUS[ST.focus || 'full'] || '') + '\n\nIn the SAME answer also give: "what" and "used_for" (this is general knowledge about the KIND of object, not text read from the photo; simple Egyptian Arabic; v "" and c 0 if you cannot tell): {"what":{"v":"short Arabic name, max 10 words","c":0-100},"used_for":{"v":"1-2 short Arabic sentences","c":0-100}}. ' + (c.length ? 'And decide which ONE entry of this equipment library the object is (the field photo may look different from catalog pictures). Library (id | Arabic | English | category):\n' + c.map(x => x.id + ' | ' + x.ar + ' | ' + x.en + ' | ' + x.cat).join('\n') + '\nAdd "best":{"id":"<id from the list or empty string>","c":0-100}, "alts":[up to 2 of {"id","c"}], "seen":"what you see, 6 words max, English". Empty id if not in the library or unsure. Never invent an id.' : '') + '\nFinal JSON = the text-read keys listed first (each {"v","c"}) plus what, used_for' + (c.length ? ', best, alts, seen' : '') + '. Return ONLY JSON.';
  // ---------- مرحلتين: الأرقام تطلع بسرعة، والشرح/المطابقة ييجوا بعدها في الخلفية ----------
  const jread = async r => {
    if (!r.ok) {
      let m = '', body = null; try { body = await r.json(); m = body.error.message; } catch (x) { }
      if (r.status === 429) {
        let s2 = 0; try { const d = (body.error.details || []).find(x => x.retryDelay); s2 = d ? Math.ceil(parseFloat(d.retryDelay)) : 0; } catch (x) { }
        if (!s2) s2 = +(r.headers && r.headers.get && r.headers.get('retry-after')) || 60;
        localStorage.setItem('sg_vcool', String(Date.now() + s2 * 1000));
        const er = new Error('429'); er.rate = s2; throw er;
      }
      throw new Error(V.errAr(r.status, m));
    }
    const j = await r.json(), tx = (((j.candidates || [])[0] || {}).content || {}).parts; if (!tx || !tx[0]) throw new Error('الرد فاضي');
    try { return JSON.parse(String(tx[0].text).replace(/^```json|```$/g, '').trim()); } catch (x) { throw new Error('الرد مش مفهوم'); }
  };
  // المرحلة ١: الأرقام بس (أقصر رد = أسرع رد)
  V.readPrompt = () => PROMPT.replace('Return ONLY JSON with these keys', 'Return ONLY JSON with the keys that HAVE a value (leave out every empty key entirely; no empty strings)') + (FOCUS[ST.focus || 'full'] || '') + ' Return ONLY JSON.';
  V.askRead = async function (dataUrl) {
    const r = await gpost(extra => ({ contents: [{ parts: [{ text: V.readPrompt() }, { inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] } }] }], generationConfig: Object.assign({ temperature: 0, responseMimeType: 'application/json' }, extra) }));
    const o = await jread(r); const rd = {}; FIELDS.forEach(([k]) => { rd[k] = o[k] || (o.read || {})[k]; });
    return V.parse(JSON.stringify(rd));
  };
  // المرحلة ٢: ده إيه + مطابقة المكتبة (مش مستعجلين عليها)
  V.morePrompt = c => 'Look at this photo of an object from an oilfield/industrial warehouse. Say in simple Egyptian Arabic what KIND of object it is and what it is generally used for (this is general knowledge about the kind of object, NOT text read from the photo).' + (c.length ? ' Also decide which ONE entry of the equipment library it is (the field photo may look different from catalog pictures).' : '') + '\nReturn ONLY JSON: {"what":{"v":"short Arabic name, max 10 words","c":0-100},"used_for":{"v":"1-2 short Arabic sentences","c":0-100}' + (c.length ? ',"best":{"id":"<id from the list or empty string>","c":0-100},"alts":[up to 2 of {"id","c"}],"seen":"what you see, 6 words max, English"' : '') + '}.' + (c.length ? '\nLibrary (id | Arabic | English | category):\n' + c.map(x => x.id + ' | ' + x.ar + ' | ' + x.en + ' | ' + x.cat).join('\n') + '\nEmpty id if not in the library or unsure. Never invent an id.' : '') + ' Never state sizes, pressure ratings, materials, brands or part numbers. Never guess.';
  V.askMore = async function (dataUrl, cands) {
    const r = await gpost(extra => ({ contents: [{ parts: [{ text: V.morePrompt(cands) }, { inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] } }] }], generationConfig: Object.assign({ temperature: 0, responseMimeType: 'application/json' }, extra) }));
    const o = await jread(r);
    const out = { ex: V.parseEx(JSON.stringify({ what: o.what, used_for: o.used_for })), lib: null };
    if (cands.length && o.best !== undefined) out.lib = V.parseLib(JSON.stringify({ best: o.best, alts: o.alts, seen: o.seen }), cands);
    return out;
  };
  V.applyRead = function (rd) {
    ST.f = JSON.parse(JSON.stringify(rd)); ST.read = JSON.parse(JSON.stringify(rd)); ST.fixes = {}; V.applyFixes(ST.f);
    ST.res = V.match(ST.f, H().S.items, H().S.ids); V.render();
  };
  V.more = async function (img, cands, ck) {
    try {
      const m = await V.askMore(img, cands);
      if (!ST || ST.img !== img) return;
      ST.ex = m.ex; ST.lib = m.lib; V.cachePut(ck, { read: ST.read, ex: m.ex, lib: m.lib }); V.render();
    } catch (x) { /* الشرح مش أساسي، الأرقام ظهرت خلاص */ }
  };
  // v476: القراءة بقت بالتوازي — الموديل المحلي والإنترنت في نفس الوقت، وأول نتيجة تظهر في أول ثانية أو اتنين.
  // كل مرحلة بتتسجل بالأرقام في sg_vt (آخر 10 مرات) عشان نعرف الوقت بيروح فين على الموبايل.
  const vlog = o => { try { const a = JSON.parse(localStorage.getItem('sg_vt') || '[]'); a.unshift(o); localStorage.setItem('sg_vt', JSON.stringify(a.slice(0, 10))); } catch (x) { } };
  V.times = () => { try { return JSON.parse(localStorage.getItem('sg_vt') || '[]'); } catch (x) { return []; } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const EARLY = 4500;      // بعد كده بنعرض اللي موجود ونكمّل في الخلفية
  let WARMED = false;
  // تسخين: تحميل الموديل المحلي في الخلفية وقت فتح التطبيق/الشاشة، مش وقت التصوير
  V.warm = function () {
    if (WARMED) return; WARMED = true;
    try {
      if (!(window.Local && LOC().downloaded()) || LOC().ready()) return;
      const go = () => { try { LOC().load().catch(() => { }); } catch (x) { } };
      if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 1200);
    } catch (x) { }
  };
  V.read = async function () {
    if (ST.busy || !ST.img) return;
    const T0 = performance.now(); ST.readMs = 0; ST.busy = true; ST.slow = false;
    const T = { resize: ST.rsMs || 0, local: 0, net: 0, total: 0, warm: !!(window.Local && LOC().ready()) };
    const tick = setInterval(() => { const el = document.getElementById('vbusy'); if (el) { const s2 = (performance.now() - T0) / 1000; el.textContent = (ST.busyMsg || 'يقرا الصورة') + ' ... ' + s2.toFixed(s2 < 10 ? 1 : 0) + ' ث'; } }, 200);
    ST.err = ''; ST.libErr = ''; ST.lib = null; ST.local = null; ST.vec = null; ST.rate = false; V.render();
    const mode = LOC().mode(), useLocal = mode !== 'online' && LOC().downloaded();
    const online = mode !== 'local' && !!V.keyOk();
    ST.pct = 8;   // v477: نسبة التقدم = مراحل حقيقية من المسار (مش وقت متوقع)
    let netDone = false;

    // (أ) المحلي: بيشتغل بالتوازي من أول لحظة
    const localP = (async () => {
      if (!useLocal) { if (mode === 'local') ST.err = 'الموديل الداخلي لسه متنزّلش. نزّله من الإعدادات (واي فاي، حوالي 150MB).'; return; }
      const t0 = performance.now();
      try {
        await LOC().load();
        // القايمة والـembeddings مش في مسار الوقت: بيتموا في الخلفية
        try { if (!(H().S.equip || []).length) Equip.load().catch(() => { }); } catch (x) { }
        try { if (!LOC().E()[(H().S.equip[0] || {}).id]) LOC().sync().catch(() => { }); } catch (x) { }
        ST.vec = await LOC().embedImage(ST.img);
        ST.local = LOC().match(ST.vec).slice(0, 3); ST.localMs = LOC().lastMs;
        ST.pct = Math.max(ST.pct || 0, 65); V.render();
      } catch (x) { ST.err = 'الموديل الداخلي فشل: ' + (x.message || x); }
      T.local = Math.round(performance.now() - t0);
    })();

    // (ب) الإنترنت: بيبدأ في نفس اللحظة، مش مستني المحلي (ومش بيتبعت خالص لو الموديل الدافي عرف القطعة بثقة)
    const netRun = async () => {
      if (!online) return;
      const t0 = performance.now();
      ST.pct = Math.max(ST.pct || 0, 35); V.render();   // الصورة اتبعتت للإنترنت
      try {
        const candsP = V.libCands().catch(() => []);
        const ck = hash(ST.img) + '|' + (ST.focus || 'full') + '|' + V.model();
        let d = V.cacheGet(ck), fromCache = !!d;
        try {
          if (!d) {
            const w = V.cool(); if (w > 0) { const er = new Error('429'); er.rate = w; throw er; }
            if (!navigator.onLine) throw new Error('مفيش إنترنت دلوقتي');
            ST.pct = Math.max(ST.pct || 0, 85); V.render();
            const rd = await V.askRead(ST.img);
            ST.pct = 100;
            V.applyRead(rd); ST.readMs = Math.round((performance.now() - T0) / 100) / 10;
            const img = ST.img; candsP.then(c => V.more(img, c, ck));
          } else { V.applyRead(d.read); ST.ex = d.ex; ST.lib = d.lib; candsP.then(() => { }); }
          if (fromCache) H().toast('نتيجة محفوظة (من غير استهلاك)');
        } catch (x) {
          if (x.rate) { ST.rate = true; const s2 = x.rate, tm = s2 >= 60 ? Math.ceil(s2 / 60) + ' دقيقة' : s2 + ' ثانية'; ST.err = 'وصلت للحد المجاني من Google دلوقتي. جرّب تاني بعد ' + tm + '.' + (ST.local ? ' المعروض تحت من الموديل الداخلي.' : ' اكتب الـPN أو الموديل بإيدك ودوس "طابق مع المخزن"، أو غيّر الموديل من الإعدادات.'); }
          else ST.err = 'التعرف أونلاين فشل: ' + (x.message || x) + (ST.local ? '. المعروض تحت من الموديل الداخلي.' : '. تقدر تكمل بالكتابة اليدوية.');
        }
      } finally { T.net = Math.round(performance.now() - t0); netDone = true; }
    };
    let netP = null;
    const startNet = () => { if (!netP) netP = netRun(); return netP; };

    try {
      if (useLocal && online && T.warm) {
        // الموديل الدافي بياخد فرصة ١.٥ ثانية: لو عرف القطعة بثقة منعرضهاش للإنترنت أصلاً (توفير الاستهلاك)
        await Promise.race([localP, sleep(1500)]);
        const conf = !!(ST.local && ST.local.length && ST.local[0].conf >= LOC().T_CONF);
        if (!conf) startNet();
      } else startNet();
      // أول عرض: ٤.٥ ثانية مهما كان — اللي موجود بيتعرض، والباقي بيكمّل في الخلفية
      if (netP) {
        await Promise.race([netP, sleep(EARLY)]);
        if (!netDone) { ST.slow = true; V.render(); }
        await netP;
        // أول ما النتيجة تيجي من الإنترنت الشاشة بتفك على طول — المحلي بيكمّل في الخلفية من غير ما يعطّل
        if (ST.read) { clearInterval(tick); ST.busyMsg = ''; ST.busy = false; V.render(); }
      }
      await localP;
      if (!useLocal && !online) ST.err = ST.err || 'مفيش موديل داخلي ولا مفتاح. نزّل الموديل أو سجّل المفتاح من الإعدادات.';
    } catch (x) { ST.err = 'القراءة فشلت: ' + (x.message || x); }
    clearInterval(tick); T.total = Math.round(performance.now() - T0);
    ST.readMs = Math.round((performance.now() - T0) / 100) / 10; ST.busyMsg = ''; ST.busy = false; ST.slow = false;
    vlog(T);
    V.render(); setTimeout(() => { const r = document.getElementById('vres') || document.getElementById('vloc'); if (r) r.scrollIntoView(); }, 50);
  };
  V.doMatch = function () {
    const S = H().S; ST.res = V.match(ST.f, S.items, S.ids); V.render(); setTimeout(() => { const r = document.getElementById('vres'); if (r) r.scrollIntoView(); }, 50);
  };
  V.exHtml = function () {
    const x = ST.ex; if (!x) return '';
    if (!x.used.v && !x.manual) return `<div class="card exc unsure"><div class=hd><b>صنف مش متأكد منه</b><span class="bdg ask">مفيش شرح</span></div><div class=sm>مقدرتش أحدد الصنف ده بثقة، فمش هقولك إجابة. اكتب هو بتاع إيه لو عارف، أو سيبها فاضية.</div><label>ده بتاع إيه؟ بيتستخدم في إيه؟</label><textarea id=exu placeholder="سيبناها فاضية. اكتبها إنت لو حابب" oninput="Vision.exSet(this.value)"></textarea>${x.err ? '<div class=sm style="color:#ffc857">الشرح ما اشتغلش: ' + e(x.err) + '</div>' : ''}</div>`;
    const lo = x.used.c < SURE && !x.manual;
    return `<div class="card exc${lo ? ' unsure' : ''}"><div class=hd><b>${x.manual ? 'شرحك' : 'ده إيه وبيستخدم في إيه؟'}</b><span>${x.manual ? '' : '<span class="bdg ask">معلومة عامة</span> ' + conf(x.used.c)}</span></div>${x.what.v && !x.manual ? `<div class=exw>${e(x.what.v)} ${conf(x.what.c)}</div>` : ''}<textarea id=exu oninput="Vision.exSet(this.value)">${e(x.used.v)}</textarea><div class=sm>${x.manual ? 'ده كلامك. بيتحفظ على إنه مش معلومة عامة.' : 'مش مقروء من الصورة. ده شرح عام للنوع ده من الأصناف. راجعه وعدّله قبل ما تحفظ.' + (lo ? ' الثقة أقل من ' + SURE + '%.' : '')}</div>${!x.manual && x.what.v ? `<button class="btn sm sec" style="margin-top:8px" onclick="Vision.exName()">استخدم "${e(x.what.v)}" كاسم</button>` : ''}<button class="btn sm sec" style="margin-top:8px" onclick="Vision.exNo()">مش هو</button></div>`;
  };
  V.exSet = v => { ST.ex.used = { v, c: v.trim() ? 100 : 0 }; ST.ex.manual = !!v.trim(); };
  V.exNo = () => { ST.ex = { what: { v: '', c: 0 }, used: { v: '', c: 0 }, manual: false }; V.render(); };
  V.exName = () => { const w = ST.ex.what; ST.f.name = { v: w.v, c: w.c, manual: false }; V.render(); };
  V.resHtml = function () {
    const r = ST.res; const any = FIELDS.some(([k]) => ST.f[k].v);
    if (!any) return '<div class=card><div class=sm>مفيش حاجة مقروءة. اكتب رقم أو صوّر أوضح.</div></div>';
    const cards = r.map((m, i) => `<div class=card><div class=hd><b>${e(m.item.name)}</b>${m.sure ? '<span class="bdg ok">مطابق ✓</span>' + (m.learned ? ' <span class="bdg ok">تعلّمت من تصحيحك</span>' : '') : '<span class="bdg ask">محتاج تأكيدك</span>'}</div>
<div class=sm>${e([m.item.model, m.item.size].filter(Boolean).join(' · '))}</div>${m.item.used_for ? `<div class=sm>بيستخدم في: ${e(m.item.used_for)} ${m.item.used_for_general ? '<span class="bdg ask">معلومة عامة</span>' : ''}</div>` : ''}<div class=sm>بسبب: ${e(m.why.join(' + '))} · الثقة ${m.conf}%</div>
${m.sure ? '' : '<div class=sm style="color:#ffc857">الثقة أقل من ' + SURE + '%. اتأكد بنفسك قبل ما تعتمد عليه.</div>'}
<button class="btn sm" onclick="Vision.yes('${m.item.id}')">${m.sure ? 'افتح الصنف' : 'أيوه هو. افتحه'}</button>${m.sure ? '' : `<button class="btn sm sec" onclick="Vision.no(${i})">لا</button>`}</div>`).join('');
    if (r.some(m => m.sure)) return cards;
    return cards + `<div class=card><b>${r.length ? 'مش هو؟' : 'مفيش صنف مطابق في المخزن'}</b><div class=sm>تقدر تحفظه كصنف جديد بالخانات اللي فوق. الفاضي يفضل فاضي، والصورة مش بتتحفظ كصورة صنف.</div><button class="btn sm" onclick="Vision.saveNew()">حفظ كصنف جديد</button></div>`;
  };
  V.yes = id => G(async () => { await V.learn(id); H().go('#/item/' + id); });
  V.refresh = () => G(async () => { await H().reload(); H().toast('اتحدّثت البيانات ✓'); V.render(); });
  V.no = i => { ST.res.splice(i, 1); V.render(); };
  V.saveNew = () => G(async () => {
    const f = ST.f; const nm = (f.name.v || f.item_type.v || '').trim(); if (!nm) return alert('اكتب الاسم أو النوع الأول.');
    const id = DB.uid(); const src = Object.values(f).filter(x => x.web && x.web.url).map(x => x.web.url); const desc = [src.length && 'Source: ' + Array.from(new Set(src)).join(' '), f.brand.v && 'Brand: ' + f.brand.v, f.pressure.v && 'Rating: ' + f.pressure.v, f.material.v && 'Material: ' + f.material.v, f.mfg_date.v && 'Mfg date: ' + f.mfg_date.v, f.batch.v && 'Batch: ' + f.batch.v].filter(Boolean).join(' | ');
    await DB.save('items', { id, name: nm, item_type: f.item_type.v, model: f.model.v, size: f.size.v, dims: '', part_no: f.part_no.v, description: desc, used_for: (ST.ex && ST.ex.used.v) || '', used_for_general: !(ST.ex && ST.ex.manual) });
    const ids = []; if (f.serial.v) ids.push({ id: DB.uid(), item_id: id, kind: 'SN', value: f.serial.v }); if (f.shelf.v) ids.push({ id: DB.uid(), item_id: id, kind: 'SHELF', value: f.shelf.v });
    if (ids.length) await DB.saveMany('item_ids', ids);
    await V.learn(id); await H().reload(); H().toast('اتحفظ ✓ راجعه'); ST = null; H().go('#/item/' + id);
  });
})();

