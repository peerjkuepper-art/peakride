'use strict';
const VERSION='1.3.0', CACHE='peakride-shell-v130-'+self.registration.scope;
const ASSETS={
  "./index.html": "5726ed594be8c4fe3c943ea820a932d2025001e98456ca5c648ef8975c12a14a",
  "./style.css?v=1.3.0": "d9cfbc169526a174ce5b030cbda6476f2d1fcf3c1fdbe209b55de617edd29d67",
  "./cloud.js?v=1.3.0": "5c50d39461349984f79f6ae4e6ac71c8bfaae914c947dd80310e77bd53b3f60d",
  "./local.js?v=1.3.0": "83b7b0de41d312db4d6088fa410628faccdd01b5494274c03520bda295836c68",
  "./app.js?v=1.3.0": "865b2e7c930ceafd9a14b55c1b80683003aa7fa759b490c8c7451cf6928c2ae0",
  "./fit.js?v=1.3.0": "34a391d72f38ad5b607b0941594e713b42245cea5db984a4b8e736e25198bd88",
  "./analysis.js?v=1.3.0": "e0f291c8a1ebd14df24f17d9319a9d5fa5126cc929a1a45bd66e8a6d706ed374",
  "./intervals.js?v=1.3.0": "6baecdb902b2f450c8b78272c3e4dd5a2bbbde6847400514641f3954e0f72546",
  "./intervals-ui.js?v=1.3.0": "4c650084fb1f5719dae690e25e1de6f8d9346d8dd52b4fda8b338848cac4c4fb",
  "./update.js?v=1.3.0": "b7064a1bea1e3839a0ee5ab213d382eb195c5ce7489d812029ae04ea3ec04a8a",
  "./manifest.webmanifest?v=1.3.0": "c9ca33dd308b1a1abcba9507f48d5cff048d9a9df45363fd11a007a1af111c08",
  "./icon-192.png?v=1.3.0": "740cdb44a1be3937e3725000d3abac8de484d01f8b333de2d389ed797f049cd6",
  "./icon-512.png?v=1.3.0": "9cc7e2c79fc4106844650fb8ac336806437a96c86b385646339e1f2db9260947",
  "./goal-planner.js?v=1.3.0": "c3e012bf96f673f51e495a26df82f2abd7d9a33d7efdd687cf3ae559e6b454ce"
};
const urls=new Map(Object.entries(ASSETS).map(([p,h])=>[new URL(p,self.registration.scope).href,h]));
const index=new URL('./index.html',self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 // Verify that CDN returned a complete matching release before allowing activation.
 const responses=await Promise.all([...urls].map(async([url,hash])=>{const response=await fetch(url,{cache:'reload',credentials:'same-origin'});if(!response.ok)throw Error('Release incomplete: '+url);const bytes=await response.clone().arrayBuffer(),digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');if(digest!==hash)throw Error('Release mismatch: '+url);return [url,response]}));
 const cache=await caches.open(CACHE);for(const [url,response] of responses)await cache.put(url,response);
 // No skipWaiting here: existing clients keep their release until closed or user approves.
})()));
self.addEventListener('message',event=>{if(event.data?.type==='PEAKRIDE_ACTIVATE'&&event.source?.url?.startsWith(self.registration.scope))event.waitUntil(self.skipWaiting())});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'&&(u.pathname===new URL('./',self.registration.scope).pathname||u.pathname===new URL(index).pathname)){event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(index)||fetch(req)})());return}
 if(urls.has(u.href)){event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(req)||Response.error()})());return}
 // Older still-open clients can use their versioned assets. Never cache API calls.
 if(/^\d+\.\d+(?:\.\d+)?$/.test(u.searchParams.get('v')||'')&&/\.(?:js|css|png|webmanifest)$/.test(u.pathname)){event.respondWith((async()=>{for(const k of await caches.keys()){if(k.startsWith('peakride-shell-v')&&k.endsWith(self.registration.scope)){const hit=await (await caches.open(k)).match(req);if(hit)return hit}}return fetch(req)})());}
});
