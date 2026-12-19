// On-device identification (optional). CLIP in the browser (Transformers.js + ONNX). No key, works offline once the model is cached (needs https for the cache).
// Embeddings per equipment item live in his settings (vemb): included in his backups, never in code. Photos themselves are not stored.
(function () {
  const H = () => window.APP, S = () => H().S;
  const L = window.Local = {};
  const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1', MODEL = 'Xenova/clip-vit-base-patch32', MV = 'clip-b32-q8-v1';
  const T_CONF = 70, T_MAYBE = 40;             // untuned starting thresholds (percent); shown to him as "ثقة"
  L.T_CONF = T_CONF; L.T_MAYBE = T_MAYBE;
  let M = null, loading = null;
  L.ready = () => !!M;
  L.downloaded = () => localStorage.getItem('sg_lm_ok') === MV;
  L.mode = () => localStorage.getItem('sg_vmode') || 'auto';   // auto | local | online
  L.setMode = m => { localStorage.setItem('sg_vmode', m); };
  const norm = v => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i]; s = Math.sqrt(s) || 1; return Array.from(v, x => Math.round(x / s * 1000) / 1000); };
  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  L.load = function (cb) {
    if (M) return Promise.resolve(M);
    if (loading) return loading;
    const t0 = performance.now(), files = {};
    const prog = p => { if (p && p.file && p.total) { files[p.file] = [p.loaded || 0, p.total]; let a = 0, b = 0; Object.values(files).forEach(x => { a += x[0]; b += x[1]; }); cb && cb({ pct: b ? Math.round(a / b * 100) : 0, mb: Math.round(a / 1e6), total: Math.round(b / 1e6) }); } };
    loading = (async () => {
      let T; try { T = await import(LIB); } catch (x) { throw new Error('مش قادر أنزّل مكتبة الموديل. اتأكد إن في إنترنت (واي فاي) أول مرة.'); }
      T.env.allowLocalModels = false;
      const o = { dtype: 'q8', progress_callback: prog };
      const proc = await T.AutoProcessor.from_pretrained(MODEL, { progress_callback: prog });
      const tok = await T.AutoTokenizer.from_pretrained(MODEL, { progress_callback: prog });
      const vis = await T.CLIPVisionModelWithProjection.from_pretrained(MODEL, o);
      const txt = await T.CLIPTextModelWithProjection.from_pretrained(MODEL, o);
      M = { T, proc, tok, vis, txt, loadMs: Math.round(performance.now() - t0) };
      localStorage.setItem('sg_lm_ok', MV); return M;
    })().catch(x => { loading = null; throw x; });
    return loading;
  };
  L.embedImage = async function (src) {
    const m = await L.load(); const img = await m.T.RawImage.fromURL(src);
    const t0 = performance.now(); const inp = await m.proc(img); const out = await m.vis(inp);
    L.lastMs = Math.round(performance.now() - t0); return norm(out.image_embeds.data);
  };
  L.embedText = async function (s) {
    const m = await L.load(); const inp = m.tok([s], { padding: true, truncation: true }); const out = await m.txt(inp); return norm(out.text_embeds.data);
  };
  // ---------- store ----------
  let NS = 'main';
  L.ns = k => { NS = (k === 'ext') ? 'ext' : 'main'; return NS; };
  L.keyOf = () => NS === 'ext' ? 'vemb_ext' : 'vemb';
  // v437: الـembeddings اتنقلت من settings لصف لوحدها (app_kv) عشان الـsettings تفضل صغيرة.
  // لو الجدول مش موجود على السيرفر، كل حاجة بترجع لـsettings زي الأول — مفيش أي كسر.
  const MEM = {};
  L.hydrate = async function () {
    try { if (!DB.getKV) return; const a = await DB.getKV('vemb'), b = await DB.getKV('vemb_ext'); if (a) MEM.vemb = a; if (b) MEM.vemb_ext = b; } catch (x) { }
  };
  L.E = () => {
    const k = L.keyOf();
    const m = MEM[k]; if (m && m._m === MV) return m;
    const e = (S().settings || {})[k];
    return (e && e._m === MV) ? e : { _m: MV };
  };
  L.saveE = async e => {
    const k = L.keyOf();
    MEM[k] = e;
    try { if (DB.setKV && await DB.setKV(k, e)) return; } catch (x) { }
    const o = Object.assign({}, S().settings); o[k] = e; S().settings = o; await DB.saveSettings(S().settings);
  };
  const rows = () => NS === 'ext'
    ? ((window.Extras && window.Extras.extItems) ? window.Extras.extItems().filter(r => !r.deleted_at) : [])
    : (S().equip || []).filter(r => !r.deleted_at);
  const imgSrc = r => r.img_thumb || r.img_inline || '';
  L.textOf = r => 'a photo of a ' + (/ستانلس|stainless/i.test((r.name_en || '') + (r.name_ar || '')) ? 'stainless steel ' : '') + String(r.name_en || r.name_ar).replace(/\s*ستانلس\s*/g, ' ').trim() + (r.category ? ', ' + r.category : '') + ', oilfield equipment';
  // compute the missing embeddings (built-in text + library picture for each item). cb({done,total})
  L.sync = async function (cb) {
    if (NS !== 'ext') {
      if (window.Equip && Equip.loadAllImgs) { try { await Equip.loadAllImgs(); await Equip.load(); } catch (x) { } }
      if (window.Equip && !rows().length) { try { await Equip.load(); } catch (x) { } }
    }
    const e = L.E(), list = rows(); let done = 0, dirty = false;
    for (const r of list) {
      const it = e[r.id] = e[r.id] || { t: null, i: [] };
      const tx = L.textOf(r); if (!it.t || it.tx !== tx) { it.t = await L.embedText(tx); it.tx = tx; dirty = true; }
      if (!it.i.some(x => x.k === 'lib') && imgSrc(r)) { try { it.i.push({ k: 'lib', v: await L.embedImage(imgSrc(r)) }); dirty = true; } catch (x) { } }
      cb && cb({ done: ++done, total: list.length });
    }
    Object.keys(e).forEach(k => { if (k !== '_m' && !list.some(r => r.id === k)) { delete e[k]; dirty = true; } });
    if (dirty) await L.saveE(e); return e;
  };
  L.count = () => { const e = L.E(), n = rows().length; return { items: n, ready: rows().filter(r => e[r.id] && e[r.id].t).length, field: Object.keys(e).reduce((a, k) => a + (k === '_m' ? 0 : e[k].i.filter(x => x.k === 'field').length), 0) }; };
  // ---------- match ----------
  const softmax = (a, k) => { const m = Math.max(...a), ex = a.map(x => Math.exp(k * (x - m))), s = ex.reduce((p, c) => p + c, 0); return ex.map(x => x / s); };
  L.match = function (q, mode) {
    const e = L.E(), list = rows().filter(r => e[r.id] && e[r.id].t); if (!list.length) return [];
    const ts = list.map(r => dot(q, e[r.id].t));
    const im = list.map(r => { const a = e[r.id].i.filter(x => x.k === 'lib').map(x => dot(q, x.v)), b = e[r.id].i.filter(x => x.k === 'field').map(x => dot(q, x.v)); return { lib: a.length ? Math.max(...a) : null, field: b.length ? Math.max(...b) : null }; });
    const pT = softmax(ts, 100), best = im.map(x => Math.max(x.lib == null ? -1 : x.lib, x.field == null ? -1 : x.field)), pI = softmax(best.map(x => x < 0 ? 0 : x), 50);
    // photo queries compare against photos only: mixing in the name softmax was drowning the shape signal
    const imgOnly = mode !== 'text' && best.some(v => v > -1);
    return list.map((r, i) => {
      let c = imgOnly ? 100 * pI[i] : 100 * (0.8 * pT[i] + 0.2 * pI[i]), why = imgOnly ? 'شكل' : 'اسم + شكل';
      if (im[i].field != null && im[i].field >= 0.6) { c = Math.max(c, 40 + (im[i].field - 0.6) * 250); why = 'شبه صورة ميدانية سجلتها'; }
      return { id: r.id, row: r, conf: Math.max(0, Math.min(99, Math.round(c))), txt: ts[i], lib: im[i].lib, field: im[i].field, why };
    }).sort((a, b) => b.conf - a.conf);
  };
  L.addPhoto = async function (id, src, vec) {
    const e = L.E(); const it = e[id] = e[id] || { t: null, i: [] };
    if (!it.t) { const r = rows().find(x => x.id === id); if (r) it.t = await L.embedText(L.textOf(r)); }
    it.i.push({ k: 'field', v: vec || await L.embedImage(src) }); const f = it.i.filter(x => x.k === 'field'); if (f.length > 8) { const drop = f[0]; it.i.splice(it.i.indexOf(drop), 1); }
    await L.saveE(e);
  };
})();
