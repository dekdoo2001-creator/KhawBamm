const V='khawbam-v12',X='khawbam-ext-1';
const SHELL=['./','index.html','app7.js','slipparse.js','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','favicon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==X).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  // app files: network first so updates arrive, cache when offline
  if(u.origin===location.origin){
    e.respondWith(fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(ca=>ca.put(r,c))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match('./'))));
    return;
  }
  // fonts and the slip reader (Tesseract + Thai language data): keep a copy so they work offline after first use
  if(u.host==='fonts.googleapis.com'||u.host==='fonts.gstatic.com'||u.host==='cdn.jsdelivr.net'||u.host.endsWith('tessdata.projectnaptha.com')){
    e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(X).then(ca=>ca.put(r,c))}return res})));
  }
});
