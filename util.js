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
    } catch (e) { console.warn('native save', e); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  };
  window.U = U;
})();
