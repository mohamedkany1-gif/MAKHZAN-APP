// caches the app shell so it opens fast; data always comes live from the server
const V='sigma-store-v234';
const FILES=['index.html','app.css','config.js','logo.png','iso.png','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','manifest.json','logo.js','fittings.js','util.js','data.js','sheet.js','forms.js','app.js','ptr.js','vision.js','local.js','equip.js','extras.js','cairo.woff2','cat_meta.js','sig.png'];
const IMGS=[0,1,2,3,4,5,6,7,8].map(n=>'cat_img_'+n+'.js');
// heavy files (excel, scan, QR, cloud client, catalog data, pictures) are warmed in the background after the first paint so the first open stays light
const HEAVY=['supabase.js','exceljs.js','jszip.js','qrcode.js','jsqr.js','html2canvas.js','equip_data.js'];
let warmed=false;
function warm(){if(warmed)return;warmed=true;(async()=>{const c=await caches.open(V);for(const f of HEAVY){try{if(!await c.match(f))await c.add(f);}catch(x){}}})()}
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);for(const f of FILES){try{await c.add(new Request(f,{cache:'reload'}));}catch(x){}}await self.skipWaiting();})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const ks=await caches.keys();const mc=await caches.open('sigma-media');for(const x of ks){if(x===V||x==='sigma-models'||x==='sigma-media')continue;try{const c=await caches.open(x);const rs=await c.keys();for(const r of rs){if(MEDIA_RE.test(new URL(r.url).pathname)&&!await mc.match(r,{ignoreSearch:true})){const m=await c.match(r);if(m)await mc.put(r,m)}}}catch(_){}await caches.delete(x)}})());self.clients.claim()});
// app files open from the local cache at once and refresh quietly in the background; a new release (new V) replaces everything, and server data never passes through here
// ملفات صور الكتالوج (cat_img_N.js / equip_thumb.js / equip_media.js) بتيجي من Supabase،
// فبتتخزن في نفس الكاش أول ما تنزل، وبعد كده بتفتح من الكاش ولو مفيش نت
const MEDIA_RE=/\/equip-img\/(cat_img_\d+|equip_thumb|equip_media)\.js$/;
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  const media=u.origin!==location.origin&&MEDIA_RE.test(u.pathname);
  const local=u.origin===location.origin&&/\/(cat_img_\d+|equip_thumb|equip_media)\.js$/.test(u.pathname);
  if(u.origin!==location.origin&&!media)return;
  e.respondWith(caches.open(media?'sigma-media':V).then(c=>c.match(e.request,{ignoreSearch:media}).then(m=>{
    // صور الكتالوج من الكاش على طول: مفيش تنزيل متكرر ولا انتظار
    if(local&&m)return m;
    const net=fetch(e.request).then(r=>{if(r&&r.ok){const cp=r.clone();c.put(e.request,cp).catch(()=>{});}if(!media&&!local)warm();return r}).catch(()=>null);
    return m||net.then(r=>r||new Response('offline',{status:504}));
  })));
});

// model files (CLIP, ~150MB) and the library that runs them: cache-first so identification keeps working offline
const MH=['cdn.jsdelivr.net','huggingface.co','cdn-lfs.huggingface.co','cas-bridge.xethub.hf.co'];
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!(MH.includes(u.hostname)||u.hostname.endsWith('.hf.co')))return;e.respondWith(caches.open('sigma-models').then(c=>c.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok&&!e.request.headers.get('range'))c.put(e.request,r.clone()).catch(()=>{});return r}))))});
