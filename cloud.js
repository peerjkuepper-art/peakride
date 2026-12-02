/* PeakRide 0.8 — immutable Drive snapshots; no API secrets in browser. */
'use strict';
(function(root){
const PREFIX='peakride-snapshot-v08-', SCOPE='https://www.googleapis.com/auth/drive.appdata';
function heads(files){
 const map=new Map(),used=new Set();
 for(const f of files){let m;try{m=JSON.parse(f.description)}catch{throw Error('Cloud-Metadaten beschädigt. Keine Änderung vorgenommen.')}if(m.schema!==1||typeof m.id!=='string'||!Array.isArray(m.parents)||m.parents.some(x=>typeof x!=='string'||x===m.id)||map.has(m.id))throw Error('Cloud-Historie mehrdeutig. Bitte sichern.');map.set(m.id,{...m,file:f.id,stamp:f.createdTime});for(const p of m.parents)used.add(p)}
 for(const p of used)if(!map.has(p))throw Error('Cloud-Historie unvollständig. Keine Änderung vorgenommen.');
 const result=[...map.values()].filter(x=>!used.has(x.id));if(map.size&&!result.length)throw Error('Cloud-Historie ungültig.');return {all:map,heads:result};
}
function decision(local,remote){const h=remote.heads;if(h.length>1)return 'conflict';if(!h.length)return local.base?'missing':local.pristine?'empty':'push';const remoteId=h[0].id;if(local.pending===remoteId)return 'ack';if(local.base===remoteId)return local.dirty?'push':'equal';if(local.pristine||(!local.dirty&&local.base&&remote.all.has(local.base)))return 'pull';return 'conflict';}
class Drive{
 constructor(token){this.token=token}
 async request(url,options={}){const res=await fetch(url,{...options,headers:{Authorization:'Bearer '+this.token,...options.headers},cache:'no-store'});if(!res.ok){const error=Error(res.status===401?'Google-Zugang abgelaufen. Bitte erneut verbinden.':`Google Drive meldet HTTP ${res.status}. Lokale Daten bleiben erhalten.`);error.status=res.status;throw error}return res.json()}
 async identity(){const v=await this.request('https://www.googleapis.com/drive/v3/about?fields=user(permissionId,emailAddress)');if(!v.user?.permissionId)throw Error('Google-Konto nicht eindeutig identifizierbar.');return v.user}
 async list(){let files=[],page;do{const q=new URLSearchParams({spaces:'appDataFolder',q:`name contains '${PREFIX}'`,fields:'nextPageToken,files(id,name,description,createdTime)',pageSize:'1000'});if(page)q.set('pageToken',page);const v=await this.request('https://www.googleapis.com/drive/v3/files?'+q);files.push(...(v.files||[]).filter(f=>f.name.startsWith(PREFIX)));page=v.nextPageToken;if(files.length>20000)throw Error('Cloud-Historie zu groß. Bitte exportieren.')}while(page);return heads(files)}
 async read(h){const v=await this.request('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(h.file)+'?alt=media');if(v.schema!==1||v.id!==h.id||JSON.stringify(v.parents)!==JSON.stringify(h.parents)||!v.data)throw Error('Cloud-Datei und Metadaten stimmen nicht überein.');return v.data}
 async create(data,id,parents){const boundary='peakride_'+crypto.randomUUID().replaceAll('-',''),m={schema:1,id,parents},meta={name:PREFIX+id+'.json',parents:['appDataFolder'],description:JSON.stringify(m),mimeType:'application/json'},body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({...m,data})}\r\n--${boundary}--\r\n`;if(new Blob([body]).size>4*1024*1024)throw Error('Cloud-Sicherung zu groß (4 MiB). JSON separat exportieren.');return this.request('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})}
}
root.PeakCloud={heads,decision,Drive,SCOPE};
})(globalThis);
