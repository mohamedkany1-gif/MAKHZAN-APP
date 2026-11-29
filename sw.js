// caches the app shell so it opens fast; data always comes live from the server
const V='sigma-store-v29';
const FILES=['index.html','app.css','config.js','logo.png','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','manifest.json','logo.js','fittings.js','util.js','data.js','sheet.js','app.js','vision.js','equip_data.js','local.js','equip.js','supabase.js','exceljs.js','jszip.js','qrcode.js','jsqr.js','extras.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='sigma-models').map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request)))});

// model files (CLIP, ~150MB) and the library that runs them: cache-first so identification keeps working offline
const MH=['cdn.jsdelivr.net','huggingface.co','cdn-lfs.huggingface.co','cas-bridge.xethub.hf.co'];
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!(MH.includes(u.hostname)||u.hostname.endsWith('.hf.co')))return;e.respondWith(caches.open('sigma-models').then(c=>c.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok&&!e.request.headers.get('range'))c.put(e.request,r.clone()).catch(()=>{});return r}))))});
