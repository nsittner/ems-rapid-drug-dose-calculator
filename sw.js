'use strict';
const VERSION='v4.5.0';
const PREFIX='ems-rapid-drug-dose-calculator-shell-';
const CACHE=PREFIX+VERSION;
const FILES=['index.html','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png'];
const scope=new URL(self.registration.scope);
const url=file=>new URL(file,scope).href;
const shell=url('index.html');
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    try{
      const cache=await caches.open(CACHE);
      await cache.addAll(FILES.map(file=>new Request(url(file),{cache:'reload'})));
      const responses=await Promise.all(FILES.map(file=>cache.match(url(file))));
      if(responses.some(r=>!r||!r.ok))throw Error('Incomplete offline files');
      // Avoid installing a new worker alongside HTML from an older deployment.
      if(!(await responses[0].text()).includes('<title>EMS Rapid Drug Dose Calculator '+VERSION+'</title>'))throw Error('Version mismatch');
    }catch(e){
      await caches.delete(CACHE);
      for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true}))client.postMessage({type:'OFFLINE_INSTALL_FAILED'});
      throw e;
    }
    // No skipWaiting here: an existing installation waits for the user.
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==scope.origin)return;
  const isPage=u.pathname===scope.pathname||u.pathname===new URL(shell).pathname;
  const asset=FILES.find(file=>u.pathname===new URL(url(file)).pathname);
  if(!isPage&&!asset)return;
  const target=isPage?shell:url(asset);
  event.respondWith((async()=>{
    const cached=await (await caches.open(CACHE)).match(target);
    if(cached)return cached;
    return fetch(req);
  })());
});
