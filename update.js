/* Release checks never send personal data. An update activates only on user request
   or naturally after the last old client closes. No local-storage migrations here. */
'use strict';
(()=>{
 const VERSION='1.4.0';
 const bar=document.getElementById('update-bar'), statusEl=document.getElementById('update-status'), checkBtn=document.getElementById('update-check'), applyBtn=document.getElementById('update-apply');
 let reg=null, checking=false, requested=false, remoteVersion=null, lastCheck=0, timer=null;
 const sw=navigator.serviceWorker;
 const status=s=>{statusEl.textContent=' · '+s};
 const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){let diff=(x[i]||0)-(y[i]||0);if(diff)return diff>0}return false};
 const showReady=()=>{if(reg?.waiting){applyBtn.hidden=false;status('Update bereit zur Aktivierung');return true}return false};
 function observe(){const worker=reg?.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'){if(!showReady())status('Offline-Version vorbereitet')}if(worker.state==='redundant'&&!reg.waiting)status('Update noch nicht bereit. Erneut prüfen.')});}
 async function check(manual=false){if(checking||requested)return;if(!manual&&Date.now()-lastCheck<60000)return;lastCheck=Date.now();if(navigator.onLine===false){status('Offline · aktuelle lokale Version');return}checking=true;checkBtn.disabled=true;status('Prüfe Veröffentlichung …');try{
   if(!sw)throw Error('Dieser Browser unterstützt keine Service Worker.');
   if(!reg){reg=await sw.register('./sw.js',{updateViaCache:'none'});reg.addEventListener('updatefound',observe);observe()}
   const response=await fetch('./version.json',{cache:'no-store',credentials:'same-origin'});if(!response.ok)throw Error('Versionsdatei noch nicht erreichbar.');const meta=await response.json();if(typeof meta.version!=='string'||!/^\d+\.\d+(?:\.\d+)?$/.test(meta.version))throw Error('Ungültige Versionsdatei.');remoteVersion=meta.version;
   await reg.update();
   if(showReady())return;
   if(newer(remoteVersion,VERSION)){status('V'+remoteVersion+' veröffentlicht · Update wird vorbereitet');if(!reg.installing&&sw.controller){applyBtn.hidden=false;applyBtn.textContent='Neu laden'}else applyBtn.hidden=true;}
   else{applyBtn.hidden=true;applyBtn.textContent='Jetzt aktualisieren';status('Aktuelle Version'+(reg.installing?' · Offline-Cache wird erstellt':''))}
 }catch(err){if(!showReady())status('Versionsprüfung nicht möglich · später erneut prüfen');}finally{checking=false;checkBtn.disabled=false}}
 bar.addEventListener('click',ev=>{if(ev.target.closest('button'))ev.stopPropagation()});
 checkBtn.addEventListener('click',()=>check(true));
 document.getElementById('update-backup').addEventListener('click',()=>{if(!D||busy||syncing||icuRunning){status('Bitte laufenden Vorgang beenden.');return}download('peakride-v140-vor-update-'+today+'.json',JSON.stringify(D,null,2));status('JSON-Sicherung zum Download bereitgestellt')});
 applyBtn.addEventListener('click',()=>{if(requested)return;if(!D||busy||syncing||icuRunning){status('Speicherung oder Synchronisierung läuft · danach erneut versuchen');return}if(!confirm('PeakRide neu laden? Bitte vorher offene Eingaben speichern und weitere PeakRide-Fenster schließen. Gespeicherte Trainingsdaten bleiben erhalten.'))return;
   if(!reg?.waiting&&!(remoteVersion&&newer(remoteVersion,VERSION))){status('Noch kein Update bereit. Erneut prüfen.');return}
   requested=true;busy=true;applyBtn.disabled=true;status('Aktualisierung läuft …');
   if(reg.waiting){reg.waiting.postMessage({type:'PEAKRIDE_ACTIVATE'});timer=setTimeout(()=>{if(requested){requested=false;busy=false;applyBtn.disabled=false;status('Aktivierung nicht bestätigt · App schließen und neu öffnen.')}},15000)}else location.reload();
 });
 sw?.addEventListener('controllerchange',()=>{if(requested){clearTimeout(timer);location.reload()}else{status('Offline-Version aktiviert · bei Bedarf neu laden');if(remoteVersion&&newer(remoteVersion,VERSION))applyBtn.hidden=false}});
 window.addEventListener('online',()=>check(true));document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});
 window.addEventListener('hashchange',()=>{if(D&&!busy&&!syncing&&!icuRunning){nutritionSetupFromLink();U.page=routeFromHash();if(U.page==='food')U.date=today;U.activity=null;U.edit=null;U.detail=null;U.patch=null;render()}});
 setInterval(()=>{if(document.visibilityState==='visible')check()},30*60*1000);check(true);
})();
