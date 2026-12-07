// caches the app shell so it opens fast; data always comes live from the server
const V='sigma-store-v124';
const FILES=['index.html','app.css','config.js','logo.png','iso.png','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','manifest.json','logo.js','fittings.js','util.js','data.js','sheet.js','forms.js','app.js','vision.js','local.js','equip.js','extras.js','cairo.woff2','cat_meta.js','equip_thumb.js','sig.png'];
const IMGS=[0,1,2,3,4,5,6,7,8].map(n=>'cat_img_'+n+'.js');
// heavy files (excel, scan, QR, cloud client, catalog data, pictures) are warmed in the background after the first paint so the first open stays light
const HEAVY=['supabase.js','exceljs.js','jszip.js','qrcode.js','jsqr.js','html2canvas.js','equip_data.js','equip_media.js'].concat(IMGS);
let warmed=false;
function warm(){if(warmed)return;warmed=true;(async()=>{const c=await caches.open(V);for(const f of HEAVY){try{if(!await c.match(f))await c.add(f);}catch(x){}}})()}
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='sigma-models').map(x=>caches.delete(x)))));self.clients.claim()});
// app files open from the local cache at once and refresh quietly in the background; a new release (new V) replaces everything, and server data never passes through here
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||e.request.method!=='GET')return;e.respondWith(caches.open(V).then(c=>c.match(e.request).then(m=>{const net=fetch(e.request).then(r=>{if(r&&r.ok){const cp=r.clone();c.put(e.request,cp).catch(()=>{});}warm();return r}).catch(()=>null);return m||net.then(r=>r||new Response('offline',{status:504}));})))});

// model files (CLIP, ~150MB) and the library that runs them: cache-first so identification keeps working offline
const MH=['cdn.jsdelivr.net','huggingface.co','cdn-lfs.huggingface.co','cas-bridge.xethub.hf.co'];
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!(MH.includes(u.hostname)||u.hostname.endsWith('.hf.co')))return;e.respondWith(caches.open('sigma-models').then(c=>c.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok&&!e.request.headers.get('range'))c.put(e.request,r.clone()).catch(()=>{});return r}))))});
