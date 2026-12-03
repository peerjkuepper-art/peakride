
/* Goal-directed four-week suggestions; never overwrite existing workouts. */
const DISC=['Zeitfahren','Straßenrennen','Gravel','Cyclocross'], FOCUS=[['discipline','Disziplinspezifische Leistung'],['endurance','Ausdauer / Langstrecke'],['ftp','FTP / Schwellenleistung'],['vo2','VO₂max'],['repeat','Wiederholte Antritte'],['skills','Fahrtechnik / Position']], DAYS=['Mo','Di','Mi','Do','Fr','Sa','So'];
const gpDist=(a,b)=>Math.round((dt(b)-dt(a))/86400000);

function gpRaces(start=today){return D.races.filter(r=>r.date>=start).slice().sort((a,b)=>a.date.localeCompare(b.date))}
function gpRead(){return {disciplines:DISC.filter((_,i)=>$('gpdisc'+i)?.checked),start:get('gpstart'),hours:n('gphours'),days:DAYS.flatMap((_,i)=>$('gpday'+i)?.checked?[i]:[]),condition:get('gpcondition'),replace:$('gpreplace')?.checked===true}}
function gpEstimate(){
 const records=[...D.workouts.filter(w=>w.log&&w.date<=today).map(w=>({date:w.date,min:w.log.min,type:w.type})),...D.activities.filter(a=>!a.link&&a.date<=today)];
 const recent=records.filter(a=>a.date>=add(today,-27)&&ok(a.min,1,1440)), bike=recent.filter(a=>a.type==='bike');
 const last14=sum(recent.filter(a=>a.date>=add(today,-13)),a=>a.min)/2,last28=sum(recent,a=>a.min)/4;
 const lastRide=bike.map(a=>a.date).sort().at(-1),gap=lastRide?gpDist(lastRide,today):null;
 let baseline=recent.length?Math.max(.5,Math.min(25,Math.floor(Math.min(last14,last28)/15)*.25)):1.5;
 if(gap==null||gap>10)baseline=Math.min(baseline,1.5);
 const maxRide=Math.max(0,...bike.map(a=>a.min)),long=Math.max(20,Math.min(360,Math.floor(maxRide/5)*5||30,gap==null||gap>10?30:360));
 return {baseline,long,last14,last28,gap,bikeCount:bike.length,hasHistory:recent.length>0};
}
function gpReplaceable(w,p){return p.replace&&w.date>=p.start&&w.date<=add(p.start,27)&&w.date>today&&w.source==='Zielplaner'&&w.planner?.auto===true&&!w.log&&!D.activities.some(a=>a.link===w.id||a.date===w.date)}
function gpRecent(){return Array.from({length:4},(_,i)=>{let a=add(week(today),-7*(4-i)),z=add(a,6),w=D.workouts.filter(w=>w.date>=a&&w.date<=z&&w.log),act=D.activities.filter(x=>!x.link&&x.date>=a&&x.date<=z);return {start:a,min:sum(w,x=>x.log.min)+sum(act,x=>x.min),bike:w.filter(x=>x.type==='bike').length+act.filter(x=>x.type==='bike').length}})}
function gpState(p){let recent=gpRecent(),consistent=p.estimate.gap!==null&&p.estimate.gap<=7&&p.estimate.bikeCount>=6&&recent.filter(w=>w.bike>=2&&w.min>=p.baseline*60*.6).length>=3,check=Object.entries(D.checks||{}).filter(([d])=>d>=add(today,-2)&&d<=today).map(([,x])=>x),load=model(today),highLoad=!!(load&&load.age<=2&&load.tsb<=-25&&load.atl>1.3*load.ctl),fatigue=p.condition==='tired'||highLoad||check.some(x=>x.sleep==='Schlecht'||x.feel==='Müde'||x.legs==='Schwere Beine'||x.legs==='Stark ermüdet');return {stage:fatigue?'recovery':consistent?'stable':'return',reason:fatigue?(highLoad?'Aktuelle Intervals.icu-Belastungsbalance ist deutlich negativ: vorsichtiger Entlastungsentwurf.':'Jüngstes Tagesfeedback spricht für Entlastung.'):consistent?'Drei der letzten vier dokumentierten Wochen zeigen regelmäßiges Radtraining.':'Trainingskontinuität noch nicht ausreichend dokumentiert: konservativer Wiedereinstieg.'}}
function gpTarget(date,races){let near=races.filter(r=>DISC.includes(r.discipline)&&r.date>=date);return near.find(r=>r.priority==='A'&&gpDist(date,r.date)<=56)||near.find(r=>r.priority==='B'&&gpDist(date,r.date)<=28)||near.find(r=>gpDist(date,r.date)<=21)||null}
function gpWeekPhase(start,finish,state,races,idx){let rw=races.filter(r=>r.date>=start&&r.date<=finish),a=rw.some(r=>r.priority==='A'),b=rw.some(r=>r.priority==='B'),afterA=races.some(r=>r.priority==='A'&&gpDist(r.date,start)>=1&&gpDist(r.date,start)<=3),target=gpTarget(start,races),left=target?gpDist(start,target.date):Infinity;
 let phase='Aufbau',factor=1,quality=true;
 if(a){phase='Taper / Wettkampfwoche · A-Rennen';factor=.55;quality=false}
 else if(afterA){phase='Erholung nach A-Rennen';factor=.65;quality=false}
 else if(rw.length){phase=b?'B-Rennen · Vorbereitung':'C-Rennen · Trainingswettkampf';factor=b ? .75 : .85;quality=false}
 else if(state.stage==='recovery'){phase='Entlastung';factor=.65;quality=false}
 else if(state.stage==='return'){phase='Wiedereinstieg';factor=idx===3 ? .65 : .85;quality=false}
 else if(idx===3){phase='Entlastungswoche';factor=.75;quality=false}
 else if(target?.priority==='A'&&left<=14){phase='Wettkampfvorbereitung';factor=.85;quality=false}
 else if(left<=28)phase='Wettkampfspezifisch';
 else if(left>56&&target) {phase='Grundlage';quality=false}
 return {phase,factor,quality,target,rw};
}
function gpSession(p,date,min,quality,long,race,phase,idx){
 let key=p.discipline==='Zeitfahren'?'ftp':p.discipline==='Gravel'?(idx%2?'ftp':'endurance'):idx%3===1?'ftp':idx%3===2?'vo2':'repeat';
 let easy={'Zeitfahren':'Grundlage · Aeroposition nach Verträglichkeit','Straßenrennen':'Grundlage · Straße','Gravel':'Grundlage · Gravel / Verpflegung','Cyclocross':'Grundlage · Technik locker'}[p.discipline];
 let name=long?'Lange '+easy:easy,reason=long?'Aerobe Ausdauer und Ermüdungsresistenz.':'Locker fahren, Gespräch möglich halten.',intensity='easy',segments=[seg('Einrollen',5,40,55),seg('Grundlage',min-10,55,68),seg('Ausrollen',5,35,50)];
 let q=key==='ftp'?[p.discipline==='Zeitfahren'?'Zeitfahren · Tempo in Aeroposition':'Tempo / Schwellenbasis',2,phase==='Wettkampfspezifisch'?10:8,80,88,'moderate']:key==='vo2'?['Kurze aerobe Intervalle',3,2,105,110,'hard']:key==='endurance'?['Gravel · längere Tempobelastung',2,8,78,86,'moderate']:key==='repeat'?[p.discipline==='Cyclocross'?'Cyclocross · Antritte':'Straße / Gravel · Antritte',4,1,100,110,'hard']:null;
 let freshFTP=D.ftp&&D.history.some(h=>!h.historical&&h.date<=today&&gpDist(h.date,today)<=90&&h.watts===D.ftp);
 if(quality&&q&&freshFTP&&min>=20+q[1]*q[2]+4*(q[1]-1)){name=q[0];intensity=q[5];segments=[seg('Einrollen',12,40,60)];for(let i=0;i<q[1];i++){segments.push(seg(name,q[2],q[3],q[4]));if(i<q[1]-1)segments.push(seg('Erholung',4,40,55))}let spare=min-sum(segments,s=>s.min)-8;if(spare>0)segments.push(seg('Grundlage',spare,55,68));segments.push(seg('Ausrollen',8,35,50));reason='Gezielt '+FOCUS.find(v=>v[0]===key)[1]+' entwickeln. Keine Maximalbelastung; nur gut erholt.'}
 else if(quality&&key==='skills'){name=p.discipline==='Zeitfahren'?'Aeroposition locker':p.discipline==='Cyclocross'?'Kurven und Auf-/Absteigen':'Fahrtechnik locker';reason='Technik in sicherer Umgebung bei niedriger Belastung üben.'}
 else if(quality&&q){reason+=' Intensiver Vorschlag wegen fehlender frischer FTP oder kurzer Dauer durch Grundlage ersetzt.'}
 if(phase.startsWith('Taper')){name='Locker · Wettkampferholung';reason='Belastung vor dem Rennen reduzieren.'}
 let target=FOCUS.find(v=>v[0]===key)?.[1]||'Allgemeiner Aufbau';
 return {id:uid(),date,time:'',name,type:'bike',min,intensity,segments,log:null,source:'Zielplaner',note:'Disziplin: '+p.discipline+' · Phase: '+phase+'\nZiel: '+target+(race?'\nRennkalender-Fokus: '+race.name+' · '+race.date+' · '+race.priority:'')+'\n'+reason+'\nWattbereiche sind Orientierung; bei Müdigkeit oder Beschwerden reduzieren/auslassen.',planner:{discipline:p.discipline,focus:key,phase,raceId:race?.id||null,goalId:null,auto:true}}
}

function gpGenerate(p){
 const estimate=gpEstimate();p={...p,baseline:estimate.baseline,long:estimate.long,estimate};
 if(!Array.isArray(p.disciplines)||!p.disciplines.length||!p.disciplines.every(x=>DISC.includes(x))||new Set(p.disciplines).size!==p.disciplines.length||!valid(p.start)||p.start<=today||gpDist(today,p.start)>365||!ok(p.hours,1,25)||!ok(p.baseline,.5,25)||!ok(p.long,20,360)||p.days.length<2||p.days.length>6||new Set(p.days).size!==p.days.length||!p.days.every(i=>Number.isInteger(i)&&i>=0&&i<7))throw Error('Mindestens eine Disziplin, Startdatum, 2–6 Trainingstage, verfügbare Stunden, zuletzt verträglichen Wochenumfang und längste verträgliche Ausfahrt angeben.');
 if(!['normal','tired'].includes(p.condition)||Object.entries(D.checks||{}).some(([d,x])=>d>=add(today,-2)&&d<=today&&(x.legs==='Schmerzen'||x.feel==='Stark erschöpft')))throw Error('Bitte Tagesform angeben. Bei Krankheit, Schmerzen oder außergewöhnlicher Erschöpfung keinen Plan erzeugen.');
 const replaceIds=D.workouts.filter(w=>gpReplaceable(w,p)).map(w=>w.id),kept=D.workouts.filter(w=>!replaceIds.includes(w.id));
 let end=add(p.start,27),cap=Math.floor(Math.min(p.hours,p.baseline)*60),items=[],weeks=[],skips=[],races=gpRaces(add(p.start,-7)),state=gpState(p),mix=[...new Set([...p.disciplines,...races.filter(r=>r.date<=add(end,56)&&r.date>=p.start&&DISC.includes(r.discipline)).map(r=>r.discipline)])],rotation=0;
 for(let start=week(p.start),idx=0;start<=end;start=add(start,7),idx++){
  let finish=add(start,6),phase=gpWeekPhase(start,finish,state,races,idx),limit=Math.floor(cap*phase.factor);
  let existing=kept.filter(w=>w.date>=start&&w.date<=finish&&w.type!=='rest'),used=sum(existing,w=>Math.max(dur(w),w.log?.min||0))+sum(D.activities.filter(a=>!a.link&&a.date>=start&&a.date<=finish),a=>a.min);
  let reserved=sum(phase.rw.filter(r=>r.date>=today&&!existing.some(w=>w.date===r.date)&&!D.activities.some(a=>a.date===r.date)),r=>ok(r.expectedMin,1,1440)?r.expectedMin:0),remaining=Math.max(0,limit-used-reserved);
  let dates=p.days.slice().sort((a,b)=>a-b).map(i=>add(start,i)),available=dates.filter(date=>{
   if(date<p.start||date>end)return false;
   let blocked=races.some(r=>{let delta=gpDist(r.date,date);return r.priority==='A'?delta>=-2&&delta<=2:r.priority==='B'?delta>=-1&&delta<=1:delta===0||delta===1});
   let why=kept.some(w=>w.date===date)||D.activities.some(a=>a.date===date)?'Bestehender Eintrag':blocked?'Rennen / Erholung':null;
   if(why)skips.push({date,why});return !why
  });
  let per=Math.max(25,Math.floor(limit/p.days.length)),long=available.at(-1),qualityDate=available.find(d=>d!==long&&!kept.some(w=>Math.abs(gpDist(w.date,d))<=1&&w.intensity!=='easy'&&w.type!=='rest')&&!D.activities.some(a=>Math.abs(gpDist(a.date,d))<=1)&&!races.some(r=>Math.abs(gpDist(r.date,d))<=3)),made=[];
  for(let date of available){let minutes=Math.min(remaining,p.long,Math.floor(per*(date===long?1.25:.9)/5)*5);if(minutes<20)continue;
   let quality=phase.quality&&state.stage==='stable'&&date===qualityDate,disc=quality&&phase.target?phase.target.discipline:mix[rotation++%mix.length];
   let w=gpSession({...p,discipline:disc,focus:'discipline',secondary:'',goal:''},date,minutes,quality,date===long,phase.target,phase.phase,idx);
   if(/Entlastung|Erholung/.test(phase.phase)){w.name='Locker · '+disc;w.intensity='easy';w.note+='\nErholung hat Vorrang.'}
   made.push(w);items.push(w);remaining-=minutes;
  }
  weeks.push({start,phase:phase.phase,limit,existing:used,reserved,planned:sum(made,dur),target:phase.target,races:phase.rw});
 }return {items,weeks,skips,settings:{disciplines:p.disciplines,hours:p.hours,days:p.days},rev:revision,start:p.start,end,state,mix,estimate,replaceIds};
}

function gpMini(w){return '<div class="gp-mini" role="img" aria-label="Intensitätsprofil">'+w.segments.map(s=>'<i style="flex:'+s.min+';height:'+Math.max(14,Math.min(100,s.hi/1.2))+'%;background:'+(s.hi>=100?'#ad632d':s.hi>=78?'#a3913e':'#6d9d83')+'"></i>').join('')+'</div>'}
function gpPreview(v){
 let mins=sum(v.items,dur),quality=v.items.filter(w=>w.intensity!=='easy').length;
 let out='<div class="gp-preview-head"><div class="eyebrow">DEIN PLAN · 28 TAGE</div><h2>'+E(fd(v.start))+' – '+E(fd(v.end))+'</h2><p>'+E(v.state.reason)+'</p><div class="gp-kpis"><div><small>Neue Einheiten</small><strong>'+v.items.length+'</strong></div><div><small>Trainingszeit</small><strong>'+fmt(mins)+'</strong></div><div><small>Tempo / Intervalle</small><strong>'+quality+'</strong></div></div></div>';
 for(const w of v.weeks){
 let items=v.items.filter(x=>week(x.date)===w.start),total=w.existing+w.reserved+w.planned;
 out+='<section class="gp-week"><div class="gp-week-title"><div><small>'+E(fd(w.start))+' – '+E(fd(add(w.start,6)))+'</small><h3>'+E(w.phase)+'</h3></div><strong>'+fmt(w.planned)+'</strong></div><div class="bar"><i style="width:'+Math.min(100,total/Math.max(1,w.limit)*100)+'%"></i></div><p class="small">'+fmt(total)+' gesamt inkl. bestehendem Training und bekannter Renndauer · Orientierung '+fmt(w.limit)+'</p>';
 if(w.target)out+='<p class="gp-target">Rennfokus: '+E(w.target.name)+' · '+E(w.target.discipline)+' · '+E(w.target.priority)+'</p>';
 out+='<div class="gp-week-grid">';
 for(let i=0;i<7;i++){let date=add(w.start,i);if(date<v.start||date>v.end)continue;let x=items.find(a=>a.date===date),races=w.races.filter(r=>r.date===date),skip=v.skips.find(s=>s.date===date);
 out+='<div class="gp-day"><small>'+DAYS[i]+' · '+E(date.slice(8,10))+'.'+E(date.slice(5,7))+'.</small>';
 if(races.length)out+=races.map(r=>'<div class="gp-race"><b>'+E(r.name)+'</b><p>Rennen '+E(r.priority||'B')+' · '+(r.expectedMin?fmt(r.expectedMin):'Dauer offen')+'</p></div>').join('');
 if(x){out+='<details class="gp-work '+E(x.intensity)+'"><summary><span class="gp-type">'+(x.intensity==='easy'?'Grundlage / locker':x.intensity==='moderate'?'Tempo':'Intervalle')+'</span><b>'+E(x.name)+'</b><strong>'+fmt(dur(x))+'</strong>'+gpMini(x)+'<span class="small">Details öffnen</span></summary><p class="small">'+E(x.note.split('\n').at(-2))+'</p>'+x.segments.map(s=>'<div class="gp-seg"><span>'+E(s.name)+'</span><b>'+s.min+' min · '+s.lo+'–'+s.hi+'% FTP</b></div>').join('')+'</details>'}
 else if(!races.length)out+='<p class="gp-rest">'+E(skip?.why||'Frei / Erholung')+'</p>';
 out+='</div>';
 }
 out+='</div></section>';
 }
 if(v.replaceIds.length)out+=note(v.replaceIds.length+' frühere automatisch erzeugte, noch offene Einheiten werden bei Übernahme ersetzt.');
 out+=note('Nur zukünftige, zur Anpassung freigegebene Auto-Einheiten werden ersetzt. Manuelle, bearbeitete und dokumentierte Einheiten bleiben erhalten. Unbekannte Renndauer ist nicht eingerechnet.')+(v.items.length||v.replaceIds.length?b('Plan übernehmen','data-goalapply="1"','primary'):'')+b('Entwurf verwerfen','data-goaldiscard="1"');
 return '<div class="panel gp-preview">'+out+'</div>';
}
function goalPlanner(){
 let old=D.planPreferences||{},chosen=Array.isArray(old.disciplines)?old.disciplines:old.discipline&&DISC.includes(old.discipline)?[old.discipline]:['Straßenrennen','Cyclocross'];
 let p={start:add(today,1),hours:old.hours??'',days:old.days||[1,3,5,6],disciplines:chosen,condition:'',replace:true,...U.goalInput};
 let estimate=gpEstimate(),races=gpRaces(p.start),v=U.goalPreview;
 let setup='<div class="two">'+inp('gphours','Maximal verfügbare Stunden pro Woche','number',p.hours,'min="1" max="25" step=".5"')+inp('gpstart','Startdatum','date',p.start)+'</div><fieldset><legend>Disziplinen</legend><div class="goal-days">'+DISC.map((d,i)=>'<label><input id="gpdisc'+i+'" type="checkbox" '+(p.disciplines.includes(d)?'checked':'')+'> '+E(d)+'</label>').join('')+'</div></fieldset><fieldset><legend>Verfügbare Tage</legend><div class="goal-days">'+DAYS.map((day,i)=>'<label><input id="gpday'+i+'" type="checkbox" '+(p.days.includes(i)?'checked':'')+'> '+day+'</label>').join('')+'</div></fieldset>';
 let info='<div class="gp-estimate"><div><small>Letzte 14 Tage · Ø pro Woche</small><strong>'+fmt(Math.round(estimate.last14))+'</strong></div><div><small>Letzte 28 Tage · Ø pro Woche</small><strong>'+fmt(Math.round(estimate.last28))+'</strong></div><div><small>Automatische Planungsbasis</small><strong>'+fmt(estimate.baseline*60)+'</strong></div></div><p class="small">'+(estimate.hasHistory?'Aus dokumentierten Aktivitäten berechnet, bei Trainingspausen reduziert.':'Keine aktuellen Aktivitäten: vorsichtiger Einstieg mit kurzer Dauer. Erst Intervals.icu synchronisieren, falls Daten fehlen.')+' Längere Ausfahrt: maximal '+estimate.long+' min als Orientierung. Historie misst Umfang, nicht sicher die individuelle Verträglichkeit.</p>';
 let daily=sel('gpcondition','Wie fühlst du dich heute?',[['','Bitte auswählen'],['normal','Belastbar, keine Beschwerden'],['tired','Müde, aber ohne relevante Beschwerden'],['stop','Krank, Schmerzen oder stark erschöpft']],p.condition);
 let settings=panel('Deine Trainingswoche',setup+daily+'<label><input id="gpreplace" type="checkbox" '+(p.replace?'checked':'')+'> Offene Auto-Einheiten bei Neuplanung ersetzen</label><div class="space">'+b('Trainingsplan berechnen','data-goalpreview="1"','primary')+'</div>');
 let raceList=races.slice(0,5).map(r=>'<div class="row"><div style="flex:1"><b>'+E(r.name)+'</b><p class="small">'+E(fd(r.date))+' · '+E(r.discipline)+'</p></div>'+tag(r.priority||'B')+'</div>').join('')||empty('Keine kommenden Rennen eingetragen.');
 return head('Training','Planassistent','Ein Plan aus deiner Historie, verfügbaren Zeit und Rennterminen.')+(v?gpPreview(v):'')+settings+panel('Aktueller Trainingsstand',info+b('Intervals.icu öffnen','data-page="connections"'))+panel('Nächste Rennen',raceList+(races.length>5?'<p class="small">Weitere Rennen werden ebenfalls berücksichtigt.</p>':'')+b('Rennkalender bearbeiten','data-page="season"'))+note('Regelbasierte Planung – kein KI-Chat. Bei jeder Neuberechnung werden aktuelle Daten verwendet.');
}
async function gpApply(){
 let v=U.goalPreview;if(!v||(!v.items.length&&!v.replaceIds.length))throw Error('Zuerst einen Plan erstellen.');
 let settings=clone(v.settings),p={...settings,start:v.start,replace:true};
 if(v.rev!==revision||v.replaceIds.some(id=>!D.workouts.some(w=>w.id===id&&gpReplaceable(w,p)))||v.items.some(w=>w.date<=today||D.workouts.some(x=>x.date===w.date&&!v.replaceIds.includes(x.id))||D.activities.some(a=>a.date===w.date)))throw Error('Daten wurden geändert. Plan neu erstellen.');
 U.goalPreview=null;U.goalInput=null;U.page='plan';U.date=v.start;U.mode='week';
 await mutate(d=>{d.planPreferences=settings;d.workouts=d.workouts.filter(w=>!v.replaceIds.includes(w.id));d.workouts.push(...clone(v.items));},'Trainingsplan übernommen.');
}
