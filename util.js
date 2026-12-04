(function () {
  const U = {};
  U.e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.DOC_TYPES = {
    delivery: { ar: 'طلب صرف مخزن', title: 'إذن تسليم', en: 'Delivery Receipt', icon: '📤' },
    entry: { ar: 'إذن دخول', title: 'إذن دخول', en: 'Receipt', icon: '📥' },
    custody: { ar: 'عهدة', title: 'عهدة', en: 'Custody', icon: '🧰' },
    return: { ar: 'مرتجع', title: 'مرتجع', en: 'Return', icon: '↩️' },
    maintenance: { ar: 'صيانة / تصنيع', title: 'صيانة / تصنيع', en: 'Maintenance', icon: '🔧' },
    disassembly: { ar: 'طلب فك', title: 'طلب فك', en: 'Disassembly', icon: '🔩' },
    site: { ar: 'تسليم موقع', title: 'تسليم موقع', en: 'Site Delivery', icon: '🚚' },
    wo: { ar: 'أمر شغل', title: 'أمر شغل', en: 'Work Order', icon: '📝' },
    pr: { ar: 'طلب شراء', title: 'طلب شراء', en: 'Purchase Request', icon: '🛒' }
  };
  U.norm = function (s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/\s+/g, ' ').trim();
  };
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const m = a.length, n = b.length; let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  // returns score 0 (no match) .. higher is better; every query token must match (substring or 1 typo)
  U.fuzzy = function (query, text) {
    const q = U.norm(query).split(' ').filter(Boolean); if (!q.length) return 1;
    const t = U.norm(text); const words = t.split(/[\s,;:()\[\]\/\\\-_.]+/).filter(Boolean);
    let score = 0;
    for (const tok of q) {
      if (t.includes(tok)) { score += words.includes(tok) ? 3 : 2; continue; }
      if (tok.length >= 4 && words.some(w => w.length >= 4 && lev(tok, w) <= (tok.length >= 6 ? 2 : 1))) { score += 1; continue; }
      return 0;
    }
    return score;
  };
  // Arabic number words (masculine, nominative) for 0..999,999
  const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'اربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'احد عشر', 'اثنا عشر', 'ثلاثة عشر', 'اربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const TENS = ['', '', 'عشرون', 'ثلاثون', 'اربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const HUND = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'اربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  function below1000(n) {
    const p = [], h = Math.floor(n / 100), r = n % 100;
    if (h) p.push(HUND[h]);
    if (r) { if (r < 20) p.push(ONES[r]); else { const o = r % 10, t = Math.floor(r / 10); if (o) p.push(ONES[o]); p.push(TENS[t]); } }
    return p.join(' و');
  }
  U.tafqeet = function (n) {
    n = Math.round(Number(n) || 0); if (n === 0) return 'صفر'; if (n < 0 || n > 999999) return String(n);
    const th = Math.floor(n / 1000), r = n % 1000, p = [];
    if (th) p.push(th === 1 ? 'الف' : th === 2 ? 'الفان' : th <= 10 ? below1000(th) + ' الاف' : below1000(th) + ' الف');
    if (r) p.push(below1000(r));
    return p.join(' و');
  };
  U.num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(',', '.')); return isNaN(n) ? null : n; };
  U.fmtDate = d => { if (!d) return ''; const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + '/' + (+m[2]) + '/' + m[1] : String(d); };
  U.parseDate = s => {
    if (!s) return null; if (s instanceof Date) return s.getFullYear() + '-' + String(s.getMonth() + 1).padStart(2, '0') + '-' + String(s.getDate()).padStart(2, '0');
    const m = String(s).trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    const m2 = String(s).trim().match(/^(\d{4})-(\d{2})-(\d{2})/); return m2 ? m2[0] : null;
  };
  U.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  U.resizeImage = function (file, max) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => { URL.revokeObjectURL(url); res(b); }, 'image/jpeg', 0.82); };
      img.onerror = () => rej(new Error('الصورة مش بتفتح')); img.src = url;
    });
  };
  // Save/share a file. Inside the Android APK the WebView can't download, so the file is written
  // to the app cache and handed to the phone's share sheet (save to Files / WhatsApp / Drive).
  U.download = async function (blob, name) {
    try {
      const C = window.Capacitor;
      if (C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Filesystem) {
        const b64 = await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1] || ''); f.onerror = rej; f.readAsDataURL(blob); });
        const w = await C.Plugins.Filesystem.writeFile({ path: name, data: b64, directory: 'CACHE', recursive: true });
        if (C.Plugins.Share) { await C.Plugins.Share.share({ title: name, url: w.uri, dialogTitle: name }); return; }
      }
    } catch (e) {
      console.warn('native save', e);
      if (/cancel|dismiss/i.test(String(e && (e.message || e)))) return;
      const C2 = window.Capacitor; if (C2 && C2.isNativePlatform && C2.isNativePlatform()) throw new Error('مقدرتش أفتح المشاركة: ' + String((e && e.message) || e));
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  };

  // Real PDF from the print layout (the WebView has no window.print): the same print CSS is rendered in a hidden frame,
  // turned into an image per A4 page, packed into a PDF file and handed to U.download (share sheet in the APK).
  // in-app preview first: the pages are shown full screen, and saving/sharing is a button on that screen
  U.pdfPreview = function (blob, name, pages) {
    const old = document.getElementById('pdfPv'); if (old) old.remove();
    const urls = pages.map(b => URL.createObjectURL(b));
    const ov = document.createElement('div'); ov.id = 'pdfPv';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483200;background:#0F1B2D;display:flex;flex-direction:column;direction:rtl;font-family:inherit';
    const hd = document.createElement('div');
    hd.style.cssText = 'flex:none;display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 10px;background:#0F1B2D;color:#fff;box-shadow:0 1px 0 rgba(255,255,255,.08)';
    const mk = (t, css) => { const e = document.createElement('button'); e.textContent = t; e.style.cssText = css; return e; };
    const x = mk('✕', 'flex:none;width:42px;height:42px;border:0;border-radius:12px;background:rgba(255,255,255,.12);color:#fff;font-size:19px;font-family:inherit');
    const tt = document.createElement('div'); tt.textContent = 'معاينة'; tt.style.cssText = 'flex:1;font-weight:800;font-size:15px';
    const sv = mk('مشاركة', 'flex:none;height:42px;padding:0 16px;border:0;border-radius:12px;background:#F59E0B;color:#0F1B2D;font-weight:800;font-size:14px;font-family:inherit');
    hd.appendChild(x); hd.appendChild(tt); hd.appendChild(sv);
    const bd = document.createElement('div');
    bd.style.cssText = 'flex:1;overflow:auto;-webkit-overflow-scrolling:touch;background:#0F1B2D;display:flex;padding:14px 10px calc(18px + env(safe-area-inset-bottom,0px))';
    const st = document.createElement('div');
    st.style.cssText = 'margin:auto;display:flex;flex-direction:column;align-items:center;gap:12px;width:100%';
    bd.appendChild(st);
    const ims = urls.map(src => { const im = document.createElement('img'); im.src = src; im.style.cssText = 'display:block;flex:none;max-width:100%;background:#fff;box-shadow:0 4px 18px rgba(0,0,0,.45)'; st.appendChild(im); return im; });
    let z = 1, nat = [], ready = 0;
    const layout = () => {
      if (!ready) return;
      const W = bd.clientWidth - 20;
      ims.forEach((im, i) => { im.style.width = Math.round(Math.max(120, W) * z) + 'px'; });
    };
    ims.forEach((im, i) => { const done = () => { nat[i] = { w: im.naturalWidth || 794, h: im.naturalHeight || 1123 }; ready++; if (ready === ims.length) layout(); }; if (im.complete && im.naturalWidth) done(); else im.onload = done; });
    let d0 = 0, z0 = 1;
    const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    bd.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = dist(e); z0 = z; } }, { passive: true });
    bd.addEventListener('touchmove', e => { if (e.touches.length === 2 && d0) { e.preventDefault(); z = Math.min(4, Math.max(1, z0 * dist(e) / d0)); layout(); } }, { passive: false });
    bd.addEventListener('touchend', e => { if (e.touches.length < 2) d0 = 0; }, { passive: true });
    let tapT = 0;
    bd.addEventListener('click', () => { const t = Date.now(); if (t - tapT < 320) { z = z > 1.2 ? 1 : 2; layout(); } tapT = t; });
    const rz = () => layout(); window.addEventListener('resize', rz); window.addEventListener('orientationchange', rz);
    const close = () => { window.removeEventListener('resize', rz); window.removeEventListener('orientationchange', rz); ov.remove(); urls.forEach(s => URL.revokeObjectURL(s)); };
    x.onclick = close;
    sv.onclick = async () => { try { await U.download(blob, name); } catch (e) { alert('ما اتحفظش: ' + String((e && e.message) || e)); } };
    ov.appendChild(hd); ov.appendChild(bd); document.body.appendChild(ov);
  };
  U.pdfFail = function (x) {
    console.warn('pdf', x);
    const C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform());
    if (native) { alert('الـ PDF ما اتجهزش: ' + String((x && x.message) || x) + '\nجرّب تاني.'); } else { try { window.print(); } catch (e) { } }
  };
  U.pdf = async function (name, html) {
    const tmo = (p, ms, msg) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(msg)), ms); })]).finally(() => clearTimeout(t)); };
  await tmo(window.Lib.load('html2canvas'), 12000, 'مكتبة الطباعة ما اتحملتش (النت)');
    const root = document.createElement('div'); root.id = 'pdfRoot';
    root.style.cssText = 'position:absolute;left:0;top:0;z-index:-1;width:794px;background:#fff;direction:ltr';
    const st = document.createElement('style');
    try {
      let rules = '';
      Array.prototype.forEach.call(document.styleSheets, ss => { let rs; try { rs = ss.cssRules; } catch (x) { return; } Array.prototype.forEach.call(rs, r => { if (r.type === 4 && /print/.test(r.conditionText || (r.media && r.media.mediaText) || '')) Array.prototype.forEach.call(r.cssRules, q => { if (q.type !== 6 && !/^body>/.test(q.selectorText || '') && !/^(html|body)/.test(q.selectorText || '')) rules += q.cssText.split('#printRoot').join('#pdfRoot') + '\n'; }); }); });
      st.textContent = rules + '#pdfRoot{display:block!important}#pdfRoot .rptp{padding:28px 30px}';
      document.head.appendChild(st); root.innerHTML = html; document.body.appendChild(root);
      try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]); } catch (x) { }
      await Promise.all(Array.prototype.map.call(root.querySelectorAll('img'), im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 3000); })));
      const W = 794, PH = 1123, K = 2.5;
      const H = Math.max(PH, Math.ceil(root.scrollHeight));
      const cv = await tmo(window.html2canvas(root, { scale: K, backgroundColor: '#ffffff', width: W, height: H, windowWidth: W, windowHeight: H, scrollX: 0, scrollY: 0, x: 0, y: 0, useCORS: true, logging: false }), 40000, 'تجهيز الصفحة أخد وقت طويل');
      const pages = Math.max(1, Math.ceil(H / PH)), jp = [];
      for (let p = 0; p < pages; p++) {
        const c = document.createElement('canvas'); c.width = Math.round(W * K); c.height = Math.round(PH * K);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(cv, 0, -p * PH * K);
        const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); jp.push({ w: c.width, h: c.height, b, d: new Uint8Array(await b.arrayBuffer()) });
      }
      const enc = new TextEncoder(), parts = [], off = []; let len = 0;
      const add = a => { const u = typeof a === 'string' ? enc.encode(a) : a; parts.push(u); len += u.length; };
      const obj = (n, body) => { off[n] = len; add(n + ' 0 obj\n'); add(body); add('\nendobj\n'); };
      add('%PDF-1.4\n');
      const N = jp.length; obj(1, '<</Type/Catalog/Pages 2 0 R>>');
      obj(2, '<</Type/Pages/Count ' + N + '/Kids[' + jp.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + ']>>');
      jp.forEach((j, i) => {
        const pg = 3 + i * 3, im = pg + 1, ct = pg + 2, cs = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
        obj(pg, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</Im0 ' + im + ' 0 R>>>>/Contents ' + ct + ' 0 R>>');
        off[im] = len; add(im + ' 0 obj\n<</Type/XObject/Subtype/Image/Width ' + j.w + '/Height ' + j.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + j.d.length + '>>\nstream\n'); add(j.d); add('\nendstream\nendobj\n');
        obj(ct, '<</Length ' + cs.length + '>>\nstream\n' + cs + '\nendstream');
      });
      const nobj = 3 + N * 3, xr = len;
      add('xref\n0 ' + nobj + '\n0000000000 65535 f \n'); for (let i = 1; i < nobj; i++) add(String(off[i]).padStart(10, '0') + ' 00000 n \n');
      add('trailer\n<</Size ' + nobj + '/Root 1 0 R>>\nstartxref\n' + xr + '\n%%EOF');
      const blob = new Blob(parts, { type: 'application/pdf' });
      U.pdfPreview(blob, name, jp.map(j => j.b));
      return blob;
    } finally { root.remove(); st.remove(); }
  };
  window.U = U;
})();
