'use strict';
const CACHE='peakride-shell-v08-'+self.registration.scope;
const SHELL=['./','./index.html','./style.css','./cloud.js','./local.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'].map(x=>new URL(x,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(SHELL);await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('peakride-shell-v08-')&&k!==CACHE&&k.endsWith(self.registration.scope))await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin||!SHELL.includes(url.href))return;event.respondWith((async()=>{try{const response=await fetch(event.request);if(response.ok){const cache=await caches.open(CACHE);await cache.put(event.request,response.clone())}return response}catch(e){const cached=await caches.match(event.request,{cacheName:CACHE});if(cached)return cached;throw e}})())});
