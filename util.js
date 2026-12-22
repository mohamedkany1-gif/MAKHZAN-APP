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
    pr: { ar: 'طلب شراء', title: 'طلب شراء', en: 'Purchase Request', icon: '🛒' },
    extwh: { ar: 'المخازن الخارجي', title: 'المخازن الخارجي', en: 'External Warehouses', icon: '🏭' }
  };
  // مواقع المخازن الخارجية (كل موقع بخانته) — الكود بيتخزن في wo_type
  U.EXWH_LOCS = [
    { code: 'NSR1', ar: 'نسر 1', en: 'NASR 1' },
    { code: 'NSR2', ar: 'نسر 2', en: 'NASR 2' },
    { code: 'NSR3', ar: 'نسر 3', en: 'NASR 3' },
    { code: 'SQR', ar: 'صقر', en: 'SAQR' },
    { code: 'KEN', ar: 'كينيا', en: 'KENYA' }
  ];
  U.exwhName = code => { const x = (U.EXWH_LOCS || []).find(l => l.code === code); return x ? x.ar : ''; };
  // تطبيع النص بيتكرر كتير جداً (كل كارت معدة بيمشي على كل بنود المخزن)،
  // فبنحفظ نتيجة كل نص مرة واحدة. النصوص الطويلة مش بتتحفظ عشان الذاكرة.
  const NORM_CACHE = new Map();
  function normCalc(v) {
    return v.toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/\s+/g, ' ').trim();
  }
  U.norm = function (s) {
    const v = String(s == null ? '' : s);
    if (v.length > 300) return normCalc(v);
    const hit = NORM_CACHE.get(v);
    if (hit !== undefined) return hit;
    const out = normCalc(v);
    if (NORM_CACHE.size > 6000) NORM_CACHE.clear();
    NORM_CACHE.set(v, out);
    return out;
  };
  U.normClear = () => { try { NORM_CACHE.clear(); } catch (x) { } };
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
  // v491: قص الورقة من الخلفية + ضغط لحد سقف حجم معيّن، بأقل شغل ممكن على الموبايل.
  // الخطوات: مسح سريع ٢٤٠ بكسل يلاقي حدود الورقة، قص، تكبير لعرض ثابت، ضغطة WebP واحدة.
  // لو الورقة مالية الصورة (زي صور محمد) مفيش قص خالص ونطلع نفس صورة v460 بالظبط.
  U.cropPaper = function (file, maxW, capKb) {
    maxW = maxW || 1600;
    const cap = (capKb || 100) * 1024;
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        try {
          const W0 = im.naturalWidth, H0 = im.naturalHeight;
          // ١) حدود الورقة على نسخة ٢٤٠ بكسل (شغل ميكروثانية)
          const sw = 240, sh = Math.max(1, Math.round(H0 / W0 * sw));
          const sc = document.createElement('canvas'); sc.width = sw; sc.height = sh;
          const sx = sc.getContext('2d'); sx.drawImage(im, 0, 0, sw, sh);
          const px = sx.getImageData(0, 0, sw, sh).data;
          let max = 0; const lum = new Uint8Array(sw * sh);
          for (let i = 0, p2 = 0; i < px.length; i += 4, p2++) {
            const l = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) | 0;
            lum[p2] = l; if (l > max) max = l;
          }
          const thr = Math.max(90, Math.round(max * 0.62));
          let x0 = sw, y0 = sh, x1 = -1, y1 = -1, cnt = 0;
          for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
            if (lum[y * sw + x] >= thr) { cnt++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
          let cx = 0, cy = 0, cw = W0, ch = H0;
          if (cnt > sw * sh * 0.12 && x1 > x0 && y1 > y0) {
            const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
            // الورقة مالية ٩٢٪ من الصورة → مفيش فايدة من القص، نسيبها زي ما هي
            if (!(bw >= sw * 0.92 && bh >= sh * 0.92)) {
              const mx = bw * 0.03, my = bh * 0.03, kx = W0 / sw, ky = H0 / sh;
              const ax = Math.max(0, Math.round((x0 - mx) * kx)), ay = Math.max(0, Math.round((y0 - my) * ky));
              const aw = Math.min(W0 - ax, Math.round((bw + 2 * mx) * kx)), ah = Math.min(H0 - ay, Math.round((bh + 2 * my) * ky));
              // قص غريب (أقل من ٣٥٪ من الصورة) = منقبلوش
              if (aw >= W0 * 0.35 && ah >= H0 * 0.35) { cx = ax; cy = ay; cw = aw; ch = ah; }
            }
          }
          // ٢) كانفس واحد بالحجم النهائي: أطول ضلع = maxW، والتكبير مقفول عند ×٢٫٥
          const k = Math.min(maxW / Math.max(cw, ch), 2.5);
          const cw2 = Math.max(1, Math.round(cw * k)), ch2 = Math.max(1, Math.round(ch * k));
          const c = document.createElement('canvas'); c.width = cw2; c.height = ch2;
          const x2 = c.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, cw2, ch2);
          x2.drawImage(im, cx, cy, cw, ch, 0, 0, cw2, ch2);
          // ٣) ضغطة واحدة WebP (نفس طريق v460) + محاولة تانية أرخص لو عدّى السقف
          const enc = (t, q) => new Promise(r => c.toBlob(b => r(b), t, q));
          const done = b => { URL.revokeObjectURL(url); b ? res(b) : rej(new Error('الصورة كبيرة')); };
          enc('image/webp', 0.92).then(b => {
            if (b && b.type !== 'image/webp') b = null;             // المتصفح مش بيدعم webp
            const first = b ? Promise.resolve(b) : enc('image/jpeg', 0.85);
            return first.then(b1 => {
              if (!b1) return done(null);
              if (b1.size <= cap) return done(b1);
              return enc(b1.type === 'image/webp' ? 'image/webp' : 'image/jpeg', 0.75).then(b2 => done(b2 && b2.size < b1.size ? b2 : b1));
            });
          }).catch(e => { URL.revokeObjectURL(url); rej(e); });
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('الصورة مش بتفتح')); };
      im.src = url;
    });
  };
  U.resizeImage = function (file, max, q) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); // WebP الأول (نفس الجودة بحجم أقل بكتير) ولو المتصفح مش بيدعمه نرجع JPEG
        c.toBlob(b => {
          if (b && b.type === 'image/webp') { URL.revokeObjectURL(url); res(b); return; }
          c.toBlob(b2 => { URL.revokeObjectURL(url); res(b2); }, 'image/jpeg', q || 0.85);
        }, 'image/webp', q || 0.9); };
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
  // Preview opens at once: the A4 sheet is shown as live HTML (no rasterising, no waiting).
  // The PDF file itself is built in the background and is ready by the time "مشاركة" is tapped.
  // Preview opens at once: the A4 sheet is shown as live HTML inside an isolated frame (no rasterising, no waiting).
  // The PDF file itself is built in the background and is ready by the time "مشاركة" is tapped.
  U.pdfPreview = async function (name, html, auto) {
    const old = document.getElementById('pdfPv'); if (old) old.remove();
    let css = '';
    try { css = await U.pdfCss(); } catch (x) { }
    const ov = document.createElement('div'); ov.id = 'pdfPv';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483200;background:#0F1B2D;display:flex;flex-direction:column;direction:rtl;font-family:inherit';
    const hd = document.createElement('div');
    hd.style.cssText = 'flex:none;display:flex;align-items:center;gap:10px;padding:calc(8px + var(--sbh,env(safe-area-inset-top,0px))) 12px 10px;background:#0F1B2D;color:#fff;box-shadow:0 1px 0 rgba(255,255,255,.08)';
    const mk = (t, c2) => { const e = document.createElement('button'); e.textContent = t; e.style.cssText = c2; return e; };
    const x = mk('✕', 'flex:none;width:42px;height:42px;border:0;border-radius:12px;background:rgba(255,255,255,.12);color:#fff;font-size:19px;font-family:inherit');
    const tt = document.createElement('div'); tt.textContent = 'معاينة'; tt.style.cssText = 'flex:1;font-weight:800;font-size:15px';
    const sv = mk('مشاركة', 'flex:none;height:42px;padding:0 16px;border:0;border-radius:12px;background:#F59E0B;color:#0F1B2D;font-weight:800;font-size:14px;font-family:inherit');
    hd.appendChild(x); hd.appendChild(tt); hd.appendChild(sv);
    const bd = document.createElement('div');
    bd.style.cssText = 'flex:1;overflow:auto;-webkit-overflow-scrolling:touch;background:#0F1B2D;padding:12px 10px calc(16px + var(--nbh,env(safe-area-inset-bottom,0px)));display:flex;align-items:center;justify-content:center';
    const holder = document.createElement('div');
    holder.style.cssText = 'position:relative;overflow:hidden;margin:auto;width:100%;direction:ltr;flex:none';
    const fr = document.createElement('iframe');
    fr.setAttribute('scrolling', 'no');
    fr.style.cssText = 'border:0;display:block;position:absolute;left:0;top:0;width:794px;height:1123px;background:#fff;transform-origin:top left;box-shadow:0 6px 24px rgba(0,0,0,.5)';
    // v508: قواعد شل الموبايل (body{max-width:520px;overflow-x:hidden;direction:rtl}) كانت بتتسرّب جوه الفريم
    // فتقص الورقة (794) من الشمال. بنلغيها في الفريم بس: الجسم 794 ومن الشمال لليمين ومن غير أي قص.
    const isoCss = '<style>html,body{max-width:none!important;width:794px!important;margin:0!important;padding:0!important;min-height:0!important;direction:ltr!important;overflow:visible!important;background:#fff}</style>';
    fr.srcdoc = '<!doctype html><html dir="ltr"><head><meta charset="utf-8"><style>' + css + '</style>' + isoCss + '</head><body><div id="pdfRoot" style="width:794px;background:#fff;direction:ltr">' + html + '</div></body></html>';
    holder.appendChild(fr); bd.appendChild(holder);
    ov.appendChild(hd); ov.appendChild(bd); document.body.appendChild(ov);
    let z = 1, H = 1123;
    const fit = () => {
      const W = Math.max(120, bd.clientWidth - 20), f = Math.min(1.6, W / 794) * z;
      fr.style.transform = 'scale(' + f + ')';
      holder.style.width = Math.round(794 * f) + 'px';
      holder.style.height = Math.round(H * f) + 'px';
    };
    const measure = () => { try { const b = fr.contentDocument && fr.contentDocument.body; if (b) {
      // v508: مسافة فوق = مسافة تحت جوه صفحة المعاينة (زي الـPDF بالظبط)
      const sh = b.querySelector('.sheet');
      if (sh) { sh.style.marginTop = '0px'; sh.style.marginBottom = '0px';
        const sr = sh.getBoundingClientRect(); let ink = sr.top; const all = sh.querySelectorAll('*');
        for (let i = 0; i < all.length; i++) { const q = all[i].getBoundingClientRect(); if (q.height > 0.5 && q.bottom > ink) ink = q.bottom; }
        const inkH = ink - sr.top, useH = inkH > 40 ? inkH : sr.height;
        const top = (useH > 40 && useH < 1123) ? Math.max(0, Math.round((1123 - useH) / 2)) : 0;
        sh.style.marginTop = top + 'px'; sh.style.marginBottom = top + 'px'; }
      const h = Math.max(1123, Math.ceil(b.scrollHeight)); if (h > 0) { H = h; fr.style.height = H + 'px'; } } } catch (e) { } fit(); };
    fr.onload = measure;
    fit(); requestAnimationFrame(measure); setTimeout(measure, 260);
    let gen = null;
    const build = () => { if (!gen) gen = U.pdf(name, html); return gen; };
    // v468: بناء الـPDF كان بيبدأ بعد 60 مللي من الفتح وبيزاحم رسم المعاينة (كانت بتفتح بطيئة).
    // دلوقتي بيتبني في وقت فراغ، ولو المستخدم دوس «مشاركة» قبل كده بيتبني وقتها.
    const idle = window.requestIdleCallback ? window.requestIdleCallback : (f => setTimeout(f, 700));
    idle(() => { try { build().catch(() => { }); } catch (e) { } }, { timeout: 1500 });
    let d0 = 0, z0 = 1;
    const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    bd.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = dist(e); z0 = z; } }, { passive: true });
    bd.addEventListener('touchmove', e => { if (e.touches.length === 2 && d0) { e.preventDefault(); z = Math.min(4, Math.max(1, z0 * dist(e) / d0)); fit(); } }, { passive: false });
    bd.addEventListener('touchend', e => { if (e.touches.length < 2) d0 = 0; }, { passive: true });
    let tapT = 0;
    bd.addEventListener('click', () => { const t = Date.now(); if (t - tapT < 320) { z = z > 1.2 ? 1 : 2; fit(); } tapT = t; });
    const rz = () => fit(); window.addEventListener('resize', rz); window.addEventListener('orientationchange', rz);
    const close = () => { window.removeEventListener('resize', rz); window.removeEventListener('orientationchange', rz); ov.remove(); };
    x.onclick = close;
    sv.onclick = async () => {
      if (sv.disabled) return;
      sv.disabled = true; const lbl = sv.textContent; sv.textContent = 'بجهز...';
      try { const blob = await build(); await U.download(blob, name); }
      catch (e) { alert('ما اتحفظش: ' + String((e && e.message) || e)); }
      finally { sv.disabled = false; sv.textContent = lbl; }
    };
    if (auto) { build().then(() => setTimeout(() => { try { sv.onclick(); } catch (e) { } }, 250)).catch(() => { }); }
    return ov;
  };
  U.pdfFail = function (x) {
    console.warn('pdf', x);
    const C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform());
    if (native) { alert('الـ PDF ما اتجهزش: ' + String((x && x.message) || x) + '\nجرّب تاني.'); } else { try { window.print(); } catch (e) { } }
  };
  U._pdfCanvas = async function (name, html) {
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
      // v506: نفس الحماية في مسار html2canvas
      try { if (window.SheetQR && SheetQR.ready) await SheetQR.ready(); if (window.SheetQR && SheetQR.fill) SheetQR.fill(root); } catch (x) { }
      try { const sh = root.querySelector('.sheet'); if (sh) { sh.style.width = '716px'; sh.style.maxWidth = '716px'; sh.style.margin = '37px auto 0'; sh.style.padding = '0'; } } catch (x) { }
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
      // مفيش معاينة هنا: الدالة بترجع الملف، والمعاينة بتتعمل من اللي بينادي (كان بينادي معاينة بوسائط غلط فبتطلع اسم الملف)
      return blob;
    } finally { root.remove(); st.remove(); }
  };
  // Fast PDF: the print sheet is rendered by the browser itself (SVG foreignObject -> canvas) instead of
  // html2canvas walking the DOM element by element. Same print CSS, same A4 layout, about 2x faster on a phone.
  const _b64 = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
  let _pdfCss = null;
  U.pdfCss = async function () {
    if (_pdfCss) return _pdfCss;
    let font = '';
    try {
      const buf = await (await fetch('cairo.woff2')).arrayBuffer(), u8 = new Uint8Array(buf);
      let bin = ''; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      font = "@font-face{font-family:'Cairo';src:url(data:font/woff2;base64," + btoa(bin) + ") format('woff2');font-weight:400 800;font-style:normal}\n";
    } catch (x) { }
    let out = '';
    const flat = rules => { for (let i = 0; i < rules.length; i++) { const r = rules[i]; if (r.type === 4) { if (/print/i.test(r.conditionText || (r.media && r.media.mediaText) || '')) flat(r.cssRules); } else if (r.type !== 5 && r.type !== 6) out += r.cssText + '\n'; } };
    Array.prototype.forEach.call(document.styleSheets, ss => { let rs; try { rs = ss.cssRules; } catch (x) { return; } flat(rs); });
    Array.prototype.forEach.call(document.querySelectorAll('style'), st => { const t = st.textContent || ''; if (t && out.indexOf(t) < 0) out += t + '\n'; });
    out = out.split('#printRoot').join('#pdfRoot').replace(/body\s*>\s*\*\s*:\s*not\(#pdfRoot\)\s*\{[^}]*\}/g, ''); // v508: cssText بيطلع بمسافات، فالـregex القديم ما كانش بيمسح القاعدة
    _pdfCss = font + out + '\n#pdfRoot{display:block!important;width:794px;background:#fff;direction:ltr}';
    return _pdfCss;
  };
  U.pdfWarm = function () { if (!_pdfCss) { const p = U.pdfCss(); if (p && p.catch) p.catch(() => { }); } };
  U.pdf = async function (name, html) {
    const W = 794, PH = 1123, K = 2.5;
    let wrap = null;
    try {
      const css = await U.pdfCss();
      // v508: #pdfRoot لازم يبقى ابن للـbody مباشرة (قاعدة الطباعة body>*:not(#pdfRoot){display:none}
      // كانت بتخفي الغلاف، فقياس الورقة كان بيرجع صفر وكل حاجة تتحرك)
      const root = document.createElement('div');
      root.id = 'pdfRoot';
      root.style.cssText = 'position:fixed;left:-99999px;top:0;width:' + W + 'px;z-index:-1;background:#fff';
      root.innerHTML = html;
      wrap = root; document.body.appendChild(root);
      await Promise.all(Array.prototype.map.call(root.querySelectorAll('img'), async im => {
        const src = im.getAttribute('src') || '';
        if (src && !/^data:/.test(src)) { try { im.setAttribute('src', await _b64(await (await fetch(src)).blob())); } catch (e) { } }
      }));
      // v506: الـQR يتأكد قبل التصوير، وعرض الورقة يتثبّت inline (716) عشان مفيش قاعدة CSS تتغلب عليها
      try { if (window.SheetQR && SheetQR.ready) await SheetQR.ready(); if (window.SheetQR && SheetQR.fill) SheetQR.fill(root); } catch (x) { }
      // v508: الـCSS بتاع الطباعة لازم يكون متطبّق قبل قياس الورقة (كان بيتركب بعد القياس، فكان بيقيس ارتفاع غلط)
      const st = document.createElement('style'); st.textContent = css; root.insertBefore(st, root.firstChild);
      try { const sh = root.querySelector('.sheet'); if (sh) {
        sh.style.width = '716px'; sh.style.maxWidth = '716px'; sh.style.padding = '0'; sh.style.zoom = '1'; sh.style.transform = 'none';
        // v508: مسافة فوق = مسافة تحت، والتوسيط على الحبر الظاهر مش على صندوق الورقة
        sh.style.margin = '0 auto';
        const sr = sh.getBoundingClientRect();
        let ink = sr.top; const all = sh.querySelectorAll('*');
        for (let i = 0; i < all.length; i++) { const b = all[i].getBoundingClientRect(); if (b.height > 0.5 && b.bottom > ink) ink = b.bottom; }
        const inkH = ink - sr.top;
        const useH = inkH > 40 ? inkH : (sr.height || 0);
        const top = (useH > 40 && useH < PH) ? Math.max(0, Math.round((PH - useH) / 2)) : 0;
        sh.style.margin = top + 'px auto ' + top + 'px';
        window.__PDFGAPS = { boxH: Math.round(sr.height), inkH: Math.round(useH), top: top };
      } } catch (x) { }
      const H = Math.max(PH, Math.ceil(root.scrollHeight));
      root.removeAttribute('style'); // v508: ستايل الإخفاء (left:-99999px) ما يتسجّلش جوه الـSVG
      const ser = new XMLSerializer().serializeToString(root);
      st.remove();
      const CW = Math.round(W * K), CH = Math.round(PH * K), SH = Math.round(H * K);
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + CW + '" height="' + SH + '" viewBox="0 0 ' + W + ' ' + H + '"><foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' + ser + '</foreignObject></svg>';
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await img.decode();
      const pages = Math.max(1, Math.ceil(H / PH)), jp = [];
      for (let p = 0; p < pages; p++) {
        const c = document.createElement('canvas'); c.width = CW; c.height = CH;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, CW, CH);
        x.drawImage(img, 0, -p * CH, CW, SH);
        if (p === 0) {
          const y0 = Math.min(CH - 1, Math.round(20 * K)), hh = Math.min(CH - y0, Math.round(260 * K));
          const px = x.getImageData(0, y0, CW, hh).data; let ink = 0;
          for (let i = 0; i < px.length; i += 16) if (px[i] < 235 || px[i + 1] < 235 || px[i + 2] < 235) { ink++; if (ink > 40) break; }
          if (!ink) throw new Error('empty page');
        }
        const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
        jp.push({ w: CW, h: CH, d: new Uint8Array(await b.arrayBuffer()) });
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
      return blob;
    } catch (x) {
      if (wrap) wrap.remove();
      return U._pdfCanvas(name, html);
    } finally { if (wrap && wrap.parentNode) wrap.remove(); }
  };
  window.U = U;
})();
