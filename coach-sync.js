function coachPlan(data, raw, day) {
 const copy=x=>JSON.parse(JSON.stringify(x)), same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x, str=(x,n)=>typeof x==='string'&&x.length<=n, id=x=>typeof x==='string'&&/^[A-Za-z0-9._:-]{1,120}$/.test(x);
 const d=copy(data), history=d.coachHistory??[], commands=raw;
 if(!Array.isArray(history)||!Array.isArray(commands)||commands.length>500)throw Error('Ungültige Coach-Historie oder Warteschlange.');
 const done=new Set(history.map(x=>x.id)), changes=[], conflicts=[];
 const protectedWork=w=>w.log||w.date<day||d.activities.some(a=>a.link===w.id||a.id===w.log?.activityId||a.date===w.date&&(a.type===w.type||w.type==='rest'));
 const occupied=(w,except)=>d.workouts.some(x=>x.id!==except&&x.date===w.date&&(x.type===w.type||x.type==='rest'||w.type==='rest'))||d.activities.some(a=>a.date===w.date&&(a.type===w.type||w.type==='rest'));
 function clean(w, key) {
  if(!w||!date(w.date)||w.date<day||!['bike','run','strength','rest','other'].includes(w.type)||!str(w.name,180)||!w.name.trim()||!Number.isInteger(w.min)||w.min<(w.type==='rest'?0:1)||w.min>1440||w.type==='rest'&&w.min!==0||!['easy','moderate','hard'].includes(w.intensity)||!str(w.note??'',8000)||!str(w.time??'',5)||w.time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(w.time))throw Error('Ungültige oder vergangene Einheit.');
  const segments=w.segments??[];
  if(!Array.isArray(segments)||segments.length>100||segments.length&&w.type!=='bike'||segments.some(s=>!str(s.name,180)||!Number.isInteger(s.min)||s.min<1||s.min>1440||!Number.isFinite(s.lo)||!Number.isFinite(s.hi)||s.lo<0||s.hi<s.lo||s.hi>250)||segments.length&&segments.reduce((n,s)=>n+s.min,0)!==w.min)throw Error('Ungültiges Intervallprofil.');
  return {id:key,date:w.date,name:w.name,type:w.type,min:w.min,intensity:w.intensity,note:w.note??'',time:w.time??'',segments:segments.map(s=>({name:s.name,min:s.min,lo:s.lo,hi:s.hi})),source:'Coach Sync',log:null};
 }
 for(const c of commands) {
  if(!c||!id(c.id))throw Error('Jede Anweisung benötigt eine eindeutige ID.');
  if(done.has(c.id))continue;
  const before=copy(d.workouts);
  try{
   if(!['add','update','delete'].includes(c.op))throw Error('Unbekannte Aktion.');
   const key=c.op==='add'?'coach:'+c.id:c.target;
   if(!id(key))throw Error('Workout-ID fehlt.');
   const i=d.workouts.findIndex(w=>w.id===key), old=d.workouts[i];
   let next=null;
   if(c.op==='add'){
    if(old)throw Error('Workout-ID existiert bereits.');
    next=clean(c.workout,key);
    if(occupied(next,key))throw Error('Datum/Sportart bereits belegt.');
    d.workouts.push(next);
   }else{
    if(!old||protectedWork(old))throw Error('Einheit fehlt, liegt in der Vergangenheit oder ist absolviert.');
    const expected=c.expected;
    if(!expected||!['date','type','min','name','intensity','note','time','segments'].every(k=>Object.hasOwn(expected,k)&&same(expected[k],old[k]??(k==='segments'?[]:''))))throw Error('Plan wurde verändert oder erwarteter Stand fehlt.');
    if(c.op==='delete')d.workouts.splice(i,1);
    else{next=clean({...old,...c.workout},key);if(occupied(next,key))throw Error('Zieldatum/Sportart bereits belegt.');d.workouts[i]=next;}
   }
   const record={id:c.id,target:key,before:old?copy(old):null,after:next?copy(next):null,stamp:new Date().toISOString()};
   history.push(record);done.add(c.id);changes.push(record);
  }catch(e){d.workouts=before;conflicts.push({id:c.id,message:e.message});}
 }
 d.coachHistory=history;
 return {data:d,changes,conflicts};
}

'use strict';
let csToken='',csExpiry=0,csPreview=null,csStatus='Nicht verbunden',csRunning=false;
const CS_SCOPE='https://www.googleapis.com/auth/spreadsheets.readonly', CS_KEY='peakride-coach-settings-v1';
function csSettings(){try{return JSON.parse(localStorage.getItem(CS_KEY)||'{}')}catch{return {}}}
function csSave(){const match=get('csid').trim().match(/^(?:https:\/\/docs\.google\.com\/spreadsheets\/d\/)?([A-Za-z0-9_-]{20,150})(?:\/.*)?$/);if(!match)throw Error('Bitte gültige Google-Tabellen-ID oder Link eingeben.');localStorage.setItem(CS_KEY,JSON.stringify({id:match[1],auto:!!$('csauto').checked}));csPreview=null;csStatus='Einstellungen gespeichert.';render()}
function csConnect(){if(!clientId)throw Error('Zuerst OAuth-Client-ID unter Google Drive speichern.');if(!google?.accounts?.oauth2)throw Error('Google-Anmeldung noch nicht geladen.');return new Promise((resolve,reject)=>{const c=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:CS_SCOPE,include_granted_scopes:false,callback:r=>{if(r.error||!r.access_token||!r.scope?.split(' ').includes(CS_SCOPE)){reject(Error('Tabellen-Lesezugriff nicht gewährt.'));return}csToken=r.access_token;csExpiry=Date.now()+Math.max(0,Number(r.expires_in)-60)*1000;csStatus='Tabellen-Lesezugriff verbunden.';resolve()},error_callback:()=>reject(Error('Google-Anmeldung abgebrochen.'))});c.requestAccessToken({prompt:'select_account'})})}
async function csRead(){const s=csSettings();if(!s.id||!csToken||Date.now()>=csExpiry)throw Error('Coach-Tabelle speichern und Google-Lesezugriff verbinden.');const res=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(s.id)+'/values/'+encodeURIComponent('Coach!A2:A501'),{headers:{Authorization:'Bearer '+csToken},cache:'no-store'});if(!res.ok)throw Error('Coach-Tabelle nicht lesbar (HTTP '+res.status+'). Google Sheets API, Freigabe und Tabellenname prüfen.');const v=await res.json();return (v.values||[]).filter(r=>r[0]).map(r=>{if(typeof r[0]!=='string'||r[0].length>40000)throw Error('Ungültige Anweisung.');return JSON.parse(r[0])})}
async function csCheck(auto=false){if(csRunning)return;csRunning=true;try{if(L.account&&!connected())throw Error('Zuerst Google Drive verbinden, damit der aktuelle Plan geprüft werden kann.');if(connected()){await syncDrive();if(remote&&['conflict','missing'].includes(PeakCloud.decision(L,remote)))throw Error('Zuerst Drive-Konflikt auflösen.')}const commands=await csRead();const result=coachPlan(D,commands,today);csPreview={rev:revision,commands,result};csStatus=result.changes.length+' Änderungen, '+result.conflicts.length+' Konflikte.';if(auto&&result.changes.length&&!result.conflicts.length&&result.changes.every(c=>c.after!==null))await csApply();else if(!auto||U.page==='coachs')render()}finally{csRunning=false}}
async function csApply(){if(!csPreview||csPreview.rev!==revision)throw Error('Daten geändert. Bitte neu prüfen.');const r=coachPlan(D,csPreview.commands,today);if(!r.changes.length)throw Error('Keine neuen Änderungen.');await mutate(d=>{d.workouts=r.data.workouts;d.coachHistory=r.data.coachHistory},'Coach-Änderungen gespeichert.');csPreview=null;csStatus=r.changes.length+' Änderungen übernommen.';render()}
async function csUndo(){const h=(D.coachHistory||[]).slice().reverse().find(x=>!x.undone);if(!h)throw Error('Keine Änderung zum Rückgängigmachen.');const w=D.workouts.find(x=>x.id===h.target);if(JSON.stringify(w??null)!==JSON.stringify(h.after)||w?.log||[w,h.before].filter(Boolean).some(x=>x.date<today||D.activities.some(a=>a.link===x.id||a.date===x.date&&(a.type===x.type||x.type==='rest')))||h.before&&D.workouts.some(x=>x.id!==h.target&&x.date===h.before.date&&(x.type===h.before.type||x.type==='rest'||h.before.type==='rest')))throw Error('Einheit inzwischen verändert, belegt oder absolviert. Rückgängig blockiert.');await mutate(d=>{d.workouts=d.workouts.filter(x=>x.id!==h.target);if(h.before)d.workouts.push(h.before);d.coachHistory.find(x=>x.id===h.id).undone=true},'Coach-Änderung rückgängig.');csPreview=null;render()}
function coachSyncPage(){const s=csSettings(),p=csPreview?.result;return head('Coach Sync','ChatGPT-Trainingscoach','Private Anweisungen aus Google Tabellen. Keine vollständige Datenersetzung.')+panel('Verbindung',inp('csid','Private Google-Tabelle (Link oder ID)','text',s.id||'')+'<label><input id="csauto" type="checkbox" '+(s.auto?'checked':'')+'> Änderungen automatisch übernehmen (solange App offen und autorisiert; ohne Löschungen/Konflikte)</label>'+b('Einstellungen speichern','data-cssave="1"','primary')+' '+b('Google Tabellen verbinden','data-csconnect="1"')+' '+b('Jetzt prüfen','data-cscheck="1"')+' '+b('Trennen','data-csdisconnect="1"')+' '+b('Geplante Einheiten exportieren','data-csexport="1"')+'<p>'+E(csStatus)+'</p><p class="small">Nur Lesezugriff auf Tabellen; Google verlangt hierfür eine separate Freigabe. Die App liest ausschließlich den eingetragenen Link und das Blatt Coach, Spalte A. Keine Leistungsdaten werden an die Tabelle geschrieben.</p>')+(p?panel('Vorschau',p.changes.map(c=>'<p>'+E(c.before?.name||'Neu')+' → '+E(c.after?c.after.date+' · '+c.after.name+' · '+c.after.min+' min':'Entfernen')+'</p>').join('')+p.conflicts.map(c=>'<p>'+E(c.id+': '+c.message)+'</p>').join('')+(p.changes.length?b('Konfliktfreie Änderungen übernehmen','data-csapply="1"','primary'):'')):'')+panel('Änderungshistorie',(D.coachHistory||[]).slice(-20).reverse().map(c=>'<p>'+E(c.stamp+' · '+(c.after?.name||c.before?.name||c.id)+(c.undone?' · Rückgängig':''))+'</p>').join('')+b('Letzte Änderung rückgängig','data-csundo="1"'))}
async function csAction(a){if(a.csexport){download('peakride-coach-plan-'+today+'.json',JSON.stringify(D.workouts.filter(w=>w.date>=today&&!w.log).map(({log,...w})=>w),null,2));return true}if(a.cssave){csSave();return true}if(a.csconnect){if(!globalThis.google?.accounts?.oauth2){await prepareGoogle();csStatus='Anmeldung bereit. Bitte erneut verbinden.'}else await csConnect();render();return true}if(a.cscheck){await csCheck();return true}if(a.csapply){await csApply();return true}if(a.csundo){await csUndo();return true}if(a.csdisconnect){csToken='';csExpiry=0;csPreview=null;csStatus='Getrennt.';render();return true}return false}
setInterval(async()=>{if(!D||busy||syncing||csRunning||!csSettings().auto||!csToken||Date.now()>=csExpiry||document.visibilityState!=='visible'||navigator.onLine===false||!['home','coachs'].includes(U.page))return;busy=true;try{await csCheck(true)}catch(e){csStatus=e.message;if(U.page==='coachs')render()}finally{busy=false}},60000);
