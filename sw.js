'use strict';
const VERSION='1.2', CACHE='peakride-shell-v12-'+self.registration.scope;
const ASSETS={
  "./index.html": "8b3d6f5aa99042de95ab7e2621f6f99c8a97eda867f4b5beaa6eaf9c7ee8ce2e",
  "./style.css?v=1.2": "5414347117a9bafa8fe512ec2221cf5f55e3ca00d86439f0c71ab93513f306e0",
  "./cloud.js?v=1.2": "5c50d39461349984f79f6ae4e6ac71c8bfaae914c947dd80310e77bd53b3f60d",
  "./local.js?v=1.2": "83b7b0de41d312db4d6088fa410628faccdd01b5494274c03520bda295836c68",
  "./app.js?v=1.2": "fac273056c40988ce23dae4492d288702b1000e056a7b11cc732b52f485944ef",
  "./fit.js?v=1.2": "34a391d72f38ad5b607b0941594e713b42245cea5db984a4b8e736e25198bd88",
  "./analysis.js?v=1.2": "e0f291c8a1ebd14df24f17d9319a9d5fa5126cc929a1a45bd66e8a6d706ed374",
  "./intervals.js?v=1.2": "6baecdb902b2f450c8b78272c3e4dd5a2bbbde6847400514641f3954e0f72546",
  "./intervals-ui.js?v=1.2": "4c650084fb1f5719dae690e25e1de6f8d9346d8dd52b4fda8b338848cac4c4fb",
  "./update.js?v=1.2": "6d6da06b6935ca4b72451c5060f0c7e96b0059aa1aae6011969591547f6df6a9",
  "./manifest.webmanifest?v=1.2": "c9ca33dd308b1a1abcba9507f48d5cff048d9a9df45363fd11a007a1af111c08",
  "./icon-192.png?v=1.2": "740cdb44a1be3937e3725000d3abac8de484d01f8b333de2d389ed797f049cd6",
  "./icon-512.png?v=1.2": "9cc7e2c79fc4106844650fb8ac336806437a96c86b385646339e1f2db9260947"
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
