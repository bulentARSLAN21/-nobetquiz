'use strict';
// Only the public, self-contained quiz and its install assets can be cached.
const root = self.registration.scope;
const prefix = 'nobetquiz:'+root+':';
const bucket = prefix+'8d14802a5104d826b7d8';
const home = new URL('index.html',root).href;
const assets=['index.html','manifest.webmanifest','icon-192.png','icon-512.png'].map(f=>new URL(f,root).href);
async function valid(url,res) {
 if(!res.ok || res.redirected || res.status!==200)return false;
 const mime=res.headers.get('content-type')||'';
 if(url===home)return /text\/html/i.test(mime)&&(await res.clone().text()).includes('<meta name="nq-version" content="4">');
 if(url.endsWith('.png'))return /image\/png/i.test(mime);
 return (await res.clone().json()).short_name==='NöbetQuiz'
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(bucket);
 await Promise.all(assets.map(async u=>{
   const r=await fetch(u,{cache:'reload',credentials:'omit'});
   if(!await valid(u,r))throw Error('Eksik oyun dosyası');
   await cache.put(u,r)
 }));
 await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==bucket).map(k=>caches.delete(k)));
 await self.clients.claim()
})()));
self.addEventListener('message',e=>{
 if(e.data!=='nq-ready'||!e.ports[0])return;
 e.waitUntil(caches.open(bucket).then(c=>c.match(home)).then(res=>e.ports[0].postMessage(!!res)).catch(()=>e.ports[0].postMessage(false)))
});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);url.search='';url.hash='';
 const target=url.href===root?home:url.href;
 if(!assets.includes(target))return;
 event.respondWith((async()=>{
   const cache=await caches.open(bucket);
   const cached=await cache.match(target);
   if(target!==home&&cached)return cached;
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5500);
   try{
    const res=await fetch(req,{signal:controller.signal,cache:'no-cache'});
    if(await valid(target,res))return res;
    return cached||res
   }catch(err){if(cached)return cached;throw err}finally{clearTimeout(timer)}
 })())
});
