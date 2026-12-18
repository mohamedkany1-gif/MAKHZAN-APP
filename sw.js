// MAKHZAN ERP Service Worker
// Cache v258: بيفتح من الكاش فورًا وبيحدّث نفسه في الخلفية، وصور الكتالوج ليها كاش مستقل
// عشان تحديث التطبيق ما يمسحش الصور، وتحديث الصورة ما يستناش تحديث التطبيق.

const V = 'sigma-store-v432';

const FILES = [
  'index.html','app.css','config.js','logo.png','iso.png',
  'icon-192.png','icon-512.png','icon-maskable-512.png',
  'apple-touch-icon.png','manifest.json','logo.js','fittings.js',
  'util.js','data.js','sheet.js','forms.js','app.js','ptr.js',
  'vision.js','local.js','equip.js','extras.js','cairo.woff2',
  'cat_meta.js','sig.png'
];

const HEAVY = [
  'supabase.js','exceljs.js','jszip.js','qrcode.js',
  'jsqr.js','html2canvas.js','equip_data.js','zxing.min.js'
];

const MEDIA_RE = /\/equip-img\/(cat_img_\d+|equip_thumb|equip_media)\.js$/;
const LOCAL_MEDIA_RE = /\/(cat_img_\d+|equip_thumb|equip_media)\.js$/;

const MODEL_HOSTS = [
  'cdn.jsdelivr.net',
  'huggingface.co',
  'cdn-lfs.huggingface.co',
  'cas-bridge.xethub.hf.co'
];

let warmed = false;
function warm() {
  if (warmed) return;
  warmed = true;
  (async () => {
    try {
      const cache = await caches.open(V);
      for (const file of HEAVY) {
        try { if (!await cache.match(file)) await cache.add(file); } catch (_) {}
      }
    } catch (_) {}
  })();
}

// مفتاح ثابت للصورة من غير ?v= عشان الصورة الواحدة ما تتخزنش مرتين
const canonKey = url => { const u = new URL(url); u.search = ''; return u.href; };

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(V);
    for (const file of FILES) {
      try { await cache.add(new Request(file, { cache: 'reload' })); } catch (_) {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const mediaCache = await caches.open('sigma-media');
    for (const key of keys) {
      if (key === V || key === 'sigma-models' || key === 'sigma-media') continue;
      try {
        const oldCache = await caches.open(key);
        const requests = await oldCache.keys();
        for (const request of requests) {
          const path = new URL(request.url).pathname;
          if (MEDIA_RE.test(path) || LOCAL_MEDIA_RE.test(path)) {
            const k = canonKey(request.url);
            if (!await mediaCache.match(k, { ignoreSearch: true })) {
              const response = await oldCache.match(request);
              if (response) await mediaCache.put(k, response);
            }
          }
        }
        await caches.delete(key);
      } catch (_) {}
    }
    await self.clients.claim();
    // إصلاح: أي ملف ناقص في الكاش بيتنزّل تاني (كان الملف لو فشل مرة يفضل ناقص والبرنامج يفصل أوفلاين)
    try {
      const c2 = await caches.open(V);
      for (const file of FILES) {
        try { if (!await c2.match(file)) await c2.add(new Request(file, { cache: 'reload' })); } catch (_) {}
      }
    } catch (_) {}
  })());
});

// ملفات التطبيق: الشبكة الأول بمهلة قصيرة (عشان أي تحديث يوصل من أول فتحة)، وبعدين الكاش
// صور الكتالوج: من الكاش فورًا، وبنعيد التحقق منها كل 24 ساعة بدل مرة واحدة في عمر الصفحة
const RECHECK = new Map();
const CHECK_TTL = 24 * 3600 * 1000;
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), ms))]);

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const media = (sameOrigin && LOCAL_MEDIA_RE.test(url.pathname)) || (!sameOrigin && MEDIA_RE.test(url.pathname));
  if (!sameOrigin && !media) return;

  event.respondWith((async () => {
    const cache = await caches.open(media ? 'sigma-media' : V);
    const key = media ? canonKey(request.url) : request;
    let cached = null;
    try { cached = await cache.match(key, { ignoreSearch: media }); } catch (_) {}

    const store = async response => { try { await cache.put(key, response.clone()); } catch (_) {} };
    const net = async () => {
      const response = await fetch(request, { cache: 'no-store' });
      if (response && response.ok) await store(response);
      return response;
    };

    // ملفات التطبيق نفسها: الشبكة الأول بمهلة 1.2 ثانية، والكاش لو النت بطيء أو مقطوع.
    // كده أول فتحة بعد أي رفع بتشغّل الكود الجديد بدل القديم.
    const shell = sameOrigin && !media && /\.(js|css|html)$/.test(url.pathname);
    if (shell && cached) {
      try {
        const fresh = await withTimeout(net(), 1200);
        if (fresh && fresh.ok) return fresh;
        return cached;
      } catch (_) { return cached; }
    }

    // طلب تحديث إجباري (لو الكود عمل fetch بـ cache:'reload')
    const force = request.cache === 'reload' || request.cache === 'no-store';
    if (force) {
      try {
        const response = await net();
        if (response && response.ok) return response;
        if (cached) return cached;
        return response;
      } catch (_) {
        if (cached) return cached;
        return new Response('offline', { status: 504 });
      }
    }

    // فتحة البرنامج أوفلاين: لو الصفحة نفسها مش في الكاش، نفتح index.html المحفوظة
    if (!cached && request.mode === 'navigate') {
      try { const idx = await caches.open(V).then(c => c.match('index.html')); if (idx) cached = idx; } catch (_) { }
    }
    if (cached) {
      // الصورة بنسأل عليها مرة واحدة بس في الفتحة دي؛ الملفات بنحدّثها كل مرة (صغيرة)
      const last = RECHECK.get(key) || 0;
      if (!media || Date.now() - last > CHECK_TTL) {
        RECHECK.set(key, Date.now());
        event.waitUntil(net().catch(() => {}));
      }
      if (!media) warm();
      return cached;
    }

    try {
      const response = await net();
      if (!media) warm();
      return response;
    } catch (_) {
      return new Response('offline', { status: 504 });
    }
  })());
});

// ملفات موديل التعرّف: من الكاش عشان يشتغل من غير نت
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!(MODEL_HOSTS.includes(url.hostname) || url.hostname.endsWith('.hf.co'))) return;

  event.respondWith((async () => {
    const cache = await caches.open('sigma-models');
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && !request.headers.get('range')) { try { await cache.put(request, response.clone()); } catch (_) {} }
      return response;
    } catch (_) {
      return new Response('offline', { status: 504 });
    }
  })());
});
