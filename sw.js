// MAKHZAN ERP Service Worker
// v437: الصفحة والملفات بتفتح من الكاش فورًا (كاش-أول) من غير أي انتظار للشبكة،
// والتحديث بيوصل من أول فتحة بطريقتين: (1) رقم البناء في config.js بيتقارن، ولو اتغير
// الصفحة بتطلب من الـSW يحدّث كل الملفات ويعمل reload مرة واحدة. (2) تغيير sw.js نفسه
// بينزّل نسخة جديدة وبياخد السيطرة (نفس السلوك القديم).
// صور الكتالوج ليها كاش مستقل، وبتتأكد من نفسها كل 6 ساعات بس.

const V = 'sigma-store-v658';   // v632: اسم كاش جديد عشان التحديث يوصل للموبايل

const FILES = [
  'index.html','app.css','config.js','logo.png','iso.png',
  'icon-192.png','icon-512.png','icon-maskable-512.png',
  'apple-touch-icon.png','manifest.json','logo.js','fittings.js',
  'util.js','data.js','sheet.js','forms.js','app.js','ptr.js',
  'vision.js','local.js','equip.js','glossary.js','extras.js','ai.js','cairo.woff2',
  'sig.png','qrcode.js','jszip.js',
  // v656: ملفات المراقبة والقياس والنسخة — لازم تكون في الكاش عشان تشتغل أوفلاين
  'version.js','flags.js','flags.json','perf.js','monitor.js','version.json'
];
// v501: exceljs (٩٤٨ كيلو) اتشال من التحميل الأول — بيتحمّل أول مرة يتصدّر إكسل ويفضل في الكاش بعدها.
// qrcode/jszip دخلوا القايمة لأن الـQR والتصدير محتاجينهم أوفلاين من غير ما يكونوا استُخدموا قبل كده.

// v437: في الأول كنا بننزّل ~2 ميجا مكتبات في الخلفية مع أول فتحة بعد أي تحديث (إكسل، PDF،
// سكانر...). دلوقتي بننزّل بس اللي البرنامج محتاجه فعلًا في الفتحة، والباقي عند أول استخدام.
// v647: exceljs رجع للتحميل الخلفي — التصدير الكامل (ZIP) كان بيفشل بـ«load exceljs» أوفلاين
// لأنه ما كانش في الكاش خالص. دلوقتي بينزل في الخلفية بعد أول فتحة على النت ويفضل محفوظ.
const HEAVY = ['supabase.js', 'jsqr.js', 'zxing.min.js', 'html2canvas.js', 'exceljs.js'];

// ملفات الصور: ملفات الكتالوج القديمة (js) والجديدة (webp/bin) — كلها في كاش واحد
// v501: كل صور المخزن (الكتالوج + صور الأصناف المرفوعة في التخزين) بتتكاش وتتعرض أوفلاين، مش الكتالوج بس
// v559: صور المخزن ممكن تيجي من equip-img أو من photos (الكود بيجرّب الاتنين)، فالاتنين بيتكاشوا
const MEDIA_RE = /\/(?:equip-img|photos)\/[^?]+\.(webp|jpe?g|png)$/i;
const LOCAL_MEDIA_RE = /\/__none__$/;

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
  const go = async () => {
    try {
      const cache = await caches.open(V);
      for (const file of HEAVY) {
        try { if (!await cache.match(file)) await cache.add(file); } catch (_) {}
      }
    } catch (_) {}
  };
  // v656: تنزيل المكتبات الثقيلة (١.٨ ميجا) كان بيبدأ مع أول ملف من التطبيق نفسه،
  // فبيزاحم فتح الشاشة على النت البطيء. دلوقتي بيستنى ١٠ ثواني وبعدين يشتغل وقت الفراغ،
  // والكاش لسه بيحصل قبل أي استخدام — يعني الأوفلاين زي ما هو.
  const conn = self.navigator && self.navigator.connection;
  const light = !!(conn && conn.saveData);
  setTimeout(() => {
    try {
      if (self.requestIdleCallback) self.requestIdleCallback(go, { timeout: 25000 });
      else go();
    } catch (_) { go(); }
  }, light ? 60000 : 10000);
}

// مفتاح ثابت للصورة من غير ?v= عشان الصورة الواحدة ما تتخزنش مرتين
const canonKey = url => { const u = new URL(url); u.search = ''; return u.href; };

// بيحدّث كل ملفات التطبيق في الكاش — بيتنادى لما رقم البناء على السيرفر يبقى أحدث
async function refreshAll(reason) {
  const cache = await caches.open(V);
  let ok = 0, bad = 0;
  for (const file of FILES.concat(HEAVY)) {
    try {
      const r = await fetch(new Request(file, { cache: 'reload' }));
      if (r && r.ok) { await cache.put(file, r.clone()); ok++; } else bad++;
    } catch (_) { bad++; }
  }
  try { console.log('sw refresh', reason, ok, bad); } catch (_) {}
  return { ok, bad };
}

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
          const u = new URL(request.url);
          const path = u.pathname;
          if (MEDIA_RE.test(path) || LOCAL_MEDIA_RE.test(path)) {
            const k = canonKey(request.url);
            if (!await mediaCache.match(k, { ignoreSearch: true })) {
              const response = await oldCache.match(request);
              if (response) await mediaCache.put(k, response);
            }
          } else if (u.origin === self.location.origin) {
            // v501: ملفات البرنامج اللي بتتحمّل عند الطلب (إكسل، السكانر، الطباعة) بتتنقل للكاش الجديد.
            // قبل كده كل تحديث كان بيمسحها، فالأجزاء دي كانت ترجع ميتة أوفلاين لحد ما تُستخدم مرة على النت.
            const name = path.replace(/^\//, '');
            if (!name) continue;
            const nc = await caches.open(V);
            try {
              if (!await nc.match(name)) {
                const response = await oldCache.match(request);
                if (response) await nc.put(name, response);
              }
            } catch (_) {}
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

// تحديث مدفوع من الصفحة (رقم بناء جديد على السيرفر): نحدّث الكاش وبعدين نقول للصفحة خلصت
self.addEventListener('message', event => {
  const d = event.data || {};
  if (d.type !== 'refresh') return;
  event.waitUntil((async () => {
    const r = await refreshAll(d.v || '');
    try { if (event.source) event.source.postMessage({ type: 'refreshed', v: d.v || '', ok: r.ok, bad: r.bad }); } catch (_) {}
  })());
});

// صور الكتالوج: كل 6 ساعات بس، مش كل فتحة
const RECHECK = new Map();
const CHECK_TTL = 6 * 3600 * 1000;

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  // v442: صور الكتالوج بتتكاش سواء جاية من نفس الأصل أو من السيرفر
  const media = MEDIA_RE.test(url.pathname);
  if (!sameOrigin && !media) return;

  event.respondWith((async () => {
    const cache = await caches.open(media ? 'sigma-media' : V);
    const key = media ? canonKey(request.url) : request;
    let cached = null;
    try { cached = await cache.match(key, { ignoreSearch: media }); } catch (_) {}

    // v559: صورة <img> من دومين تاني بترجع opaque (status 0, ok=false) في الـSW،
    // وكان الشرط response.ok بيمنع تخزينها خالص فكاش الصور يفضل فاضي. opaque بيتخزن عادي.
    const storable = r => !!r && (r.ok || r.type === 'opaque');
    const store = async response => { try { await cache.put(key, response.clone()); } catch (_) {} };
    const net = async () => {
      const response = await fetch(request, { cache: 'no-store' });
      if (storable(response)) await store(response);
      return response;
    };

    // طلب تحديث إجباري (cache:'reload' أو no-store) بيدخل الشبكة الأول دايمًا
    const force = request.cache === 'reload' || request.cache === 'no-store';
    if (force) {
      try {
        const response = await net();
        if (storable(response)) return response;
        if (cached) return cached;
        return response;
      } catch (_) {
        if (cached) return cached;
        return new Response('offline', { status: 504 });
      }
    }

    // كاش-أول: الرد من الموبايل فورًا، والشبكة مش على مسار الفتحة خالص
    if (cached) {
      if (media) {
        const last = RECHECK.get(key) || 0;
        if (Date.now() - last > CHECK_TTL) { RECHECK.set(key, Date.now()); event.waitUntil(net().catch(() => {})); }
      } else {
        warm();
      }
      return cached;
    }

    // فتحة البرنامج أوفلاين: لو الصفحة نفسها مش في الكاش، نفتح index.html المحفوظة
    if (!cached && request.mode === 'navigate') {
      try { const idx = await caches.open(V).then(c => c.match('index.html')); if (idx) cached = idx; } catch (_) { }
      if (cached) return cached;
    }

    try {
      const response = await net();
      if (!media) warm();
      if (media && !storable(response) && cached) return cached;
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



