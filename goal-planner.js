
/* Goal-directed four-week suggestions; never overwrite existing workouts. */
const DISC=['Zeitfahren','Straßenrennen','Gravel','Cyclocross'], FOCUS=[['discipline','Disziplinspezifische Leistung'],['endurance','Ausdauer / Langstrecke'],['ftp','FTP / Schwellenleistung'],['vo2','VO₂max'],['repeat','Wiederholte Antritte'],['skills','Fahrtechnik / Position']], DAYS=['Mo','Di','Mi','Do','Fr','Sa','So'];
const gpDist=(a,b)=>Math.round((dt(b)-dt(a))/86400000);

function gpRaces(start=today){return D.races.filter(r=>r.date>=start).slice().sort((a,b)=>a.date.localeCompare(b.date))}
function gpRead(){return {disciplines:DISC.filter((_,i)=>$('gpdisc'+i)?.checked),start:get('gpstart'),hours:n('gphours'),baseline:n('gpbase'),long:n('gplong'),days:DAYS.flatMap((_,i)=>$('gpday'+i)?.checked?[i]:[]),ready:$('gpready')?.checked===true}}
function gpRecent(){return Array.from({length:4},(_,i)=>{let a=add(week(today),-7*(4-i)),z=add(a,6),w=D.workouts.filter(w=>w.date>=a&&w.date<=z&&w.log),act=D.activities.filter(x=>!x.link&&x.date>=a&&x.date<=z);return {start:a,min:sum(w,x=>x.log.min)+sum(act,x=>x.min),bike:w.filter(x=>x.type==='bike').length+act.filter(x=>x.type==='bike').length}})}
function gpState(p){let recent=gpRecent(),consistent=recent.filter(w=>w.bike>=2&&w.min>=p.baseline*60*.6).length>=3,check=Object.entries(D.checks||{}).filter(([d])=>d>=add(today,-2)&&d<=today).map(([,x])=>x),fatigue=check.some(x=>x.sleep==='Schlecht'||x.feel==='Müde'||x.legs==='Schwere Beine'||x.legs==='Stark ermüdet');return {stage:fatigue?'recovery':consistent?'stable':'return',reason:fatigue?'Jüngstes Tagesfeedback spricht für Entlastung.':consistent?'Drei der letzten vier dokumentierten Wochen zeigen regelmäßiges Radtraining.':'Trainingskontinuität noch nicht ausreichend dokumentiert: konservativer Wiedereinstieg.'}}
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
 let focus=idx%2===1&&p.secondary?p.secondary:p.focus;let key=focus==='discipline'?({'Zeitfahren':'ftp','Straßenrennen':'repeat','Gravel':'endurance','Cyclocross':'repeat'})[p.discipline]:focus;
 let easy={'Zeitfahren':'Grundlage · Aeroposition nach Verträglichkeit','Straßenrennen':'Grundlage · Straße','Gravel':'Grundlage · Gravel / Verpflegung','Cyclocross':'Grundlage · Technik locker'}[p.discipline];
 let name=long?'Lange '+easy:easy,reason=long?'Aerobe Ausdauer und Ermüdungsresistenz.':'Locker fahren, Gespräch möglich halten.',intensity='easy',segments=[seg('Einrollen',5,40,55),seg('Grundlage',min-10,55,68),seg('Ausrollen',5,35,50)];
 let q=key==='ftp'?[p.discipline==='Zeitfahren'?'Zeitfahren · Tempo in Aeroposition':'Tempo / Schwellenbasis',2,phase==='Wettkampfspezifisch'?10:8,80,88,'moderate']:key==='vo2'?['Kurze aerobe Intervalle',3,2,105,110,'hard']:key==='endurance'?['Gravel · längere Tempobelastung',2,8,78,86,'moderate']:key==='repeat'?[p.discipline==='Cyclocross'?'Cyclocross · Antritte':'Straße / Gravel · Antritte',4,1,100,110,'hard']:null;
 let freshFTP=D.ftp&&D.history.some(h=>!h.historical&&h.date<=today&&gpDist(h.date,today)<=90&&h.watts===D.ftp);
 if(quality&&q&&freshFTP&&min>=20+q[1]*q[2]+4*(q[1]-1)){name=q[0];intensity=q[5];segments=[seg('Einrollen',12,40,60)];for(let i=0;i<q[1];i++){segments.push(seg(name,q[2],q[3],q[4]));if(i<q[1]-1)segments.push(seg('Erholung',4,40,55))}let spare=min-sum(segments,s=>s.min)-8;if(spare>0)segments.push(seg('Grundlage',spare,55,68));segments.push(seg('Ausrollen',8,35,50));reason='Gezielt '+FOCUS.find(v=>v[0]===key)[1]+' entwickeln. Keine Maximalbelastung; nur gut erholt.'}
 else if(quality&&key==='skills'){name=p.discipline==='Zeitfahren'?'Aeroposition locker':p.discipline==='Cyclocross'?'Kurven und Auf-/Absteigen':'Fahrtechnik locker';reason='Technik in sicherer Umgebung bei niedriger Belastung üben.'}
 else if(quality&&q){reason+=' Intensiver Vorschlag wegen fehlender frischer FTP oder kurzer Dauer durch Grundlage ersetzt.'}
 if(phase.startsWith('Taper')){name='Locker · Wettkampferholung';reason='Belastung vor dem Rennen reduzieren.'}
 let target=FOCUS.find(v=>v[0]===key)?.[1]||'Allgemeiner Aufbau';
 return {id:uid(),date,time:'',name,type:'bike',min,intensity,segments,log:null,source:'Zielplaner',note:'Disziplin: '+p.discipline+' · Phase: '+phase+'\nZiel: '+target+(race?'\nRennkalender-Fokus: '+race.name+' · '+race.date+' · '+race.priority:'')+'\n'+reason+'\nWattbereiche sind Orientierung; bei Müdigkeit oder Beschwerden reduzieren/auslassen.',planner:{discipline:p.discipline,focus:p.focus,phase,raceId:race?.id||null,goalId:p.goal||null}}
}

function gpGenerate(p){
 if(!Array.isArray(p.disciplines)||!p.disciplines.length||!p.disciplines.every(x=>DISC.includes(x))||new Set(p.disciplines).size!==p.disciplines.length||!valid(p.start)||p.start<=today||gpDist(today,p.start)>365||!ok(p.hours,1,25)||!ok(p.baseline,.5,25)||!ok(p.long,20,360)||p.days.length<2||p.days.length>6||new Set(p.days).size!==p.days.length||!p.days.every(i=>Number.isInteger(i)&&i>=0&&i<7))throw Error('Mindestens eine Disziplin, Startdatum, 2–6 Trainingstage, verfügbare Stunden, zuletzt verträglichen Wochenumfang und längste verträgliche Ausfahrt angeben.');
 if(!p.ready||Object.entries(D.checks||{}).some(([d,x])=>d>=add(today,-2)&&d<=today&&(x.legs==='Schmerzen'||x.feel==='Stark erschöpft')))throw Error('Aktuelle Belastbarkeit bestätigen. Bei Krankheit, Schmerzen oder außergewöhnlicher Erschöpfung keinen Plan erzeugen.');
 let end=add(p.start,27),cap=Math.floor(Math.min(p.hours,p.baseline)*60),items=[],weeks=[],skips=[],races=gpRaces(add(p.start,-7)),state=gpState(p),mix=[...new Set([...p.disciplines,...races.filter(r=>r.date<=add(end,56)&&r.date>=p.start&&DISC.includes(r.discipline)).map(r=>r.discipline)])],rotation=0;
 for(let start=week(p.start),idx=0;start<=end;start=add(start,7),idx++){
  let finish=add(start,6),phase=gpWeekPhase(start,finish,state,races,idx),limit=Math.floor(cap*phase.factor);
  let existing=D.workouts.filter(w=>w.date>=start&&w.date<=finish&&w.type!=='rest'),used=sum(existing,w=>Math.max(dur(w),w.log?.min||0))+sum(D.activities.filter(a=>!a.link&&a.date>=start&&a.date<=finish),a=>a.min);
  let reserved=sum(phase.rw.filter(r=>r.date>=today&&!existing.some(w=>w.date===r.date)&&!D.activities.some(a=>a.date===r.date)),r=>ok(r.expectedMin,1,1440)?r.expectedMin:0),remaining=Math.max(0,limit-used-reserved);
  let dates=p.days.slice().sort((a,b)=>a-b).map(i=>add(start,i)),available=dates.filter(date=>{
   if(date<p.start||date>end)return false;
   let blocked=races.some(r=>{let delta=gpDist(r.date,date);return r.priority==='A'?delta>=-2&&delta<=2:r.priority==='B'?delta>=-1&&delta<=1:delta===0||delta===1});
   let why=D.workouts.some(w=>w.date===date)||D.activities.some(a=>a.date===date)?'Bestehender Eintrag':blocked?'Rennen / Erholung':null;
   if(why)skips.push({date,why});return !why
  });
  let per=Math.floor(limit/p.days.length),long=available.at(-1),qualityDate=available.find(d=>d!==long&&!D.workouts.some(w=>Math.abs(gpDist(w.date,d))<=1&&w.intensity!=='easy'&&w.type!=='rest')&&!D.activities.some(a=>Math.abs(gpDist(a.date,d))<=1)&&!races.some(r=>Math.abs(gpDist(r.date,d))<=3)),made=[];
  for(let date of available){let minutes=Math.min(remaining,p.long,Math.floor(per*(date===long?1.25:.9)/5)*5);if(minutes<20)continue;
   let quality=phase.quality&&state.stage==='stable'&&date===qualityDate,disc=quality&&phase.target?phase.target.discipline:mix[rotation++%mix.length];
   let w=gpSession({...p,discipline:disc,focus:'discipline',secondary:'',goal:''},date,minutes,quality,date===long,phase.target,phase.phase,idx);
   if(/Entlastung|Erholung/.test(phase.phase)){w.name='Locker · '+disc;w.intensity='easy';w.note+='\nErholung hat Vorrang.'}
   made.push(w);items.push(w);remaining-=minutes;
  }
  weeks.push({start,phase:phase.phase,limit,existing:used,reserved,planned:sum(made,dur),target:phase.target,races:phase.rw});
 }return {items,weeks,skips,settings:{...p,ready:false},rev:revision,start:p.start,end,state,mix};
}
function goalPlanner(){
 let old=D.planPreferences||{},chosen=Array.isArray(old.disciplines)?old.disciplines:old.discipline&&DISC.includes(old.discipline)?[old.discipline]:['Straßenrennen','Cyclocross'];
 let p={start:add(today,1),hours:'',baseline:'',long:'',days:[1,3,5,6],ready:false,...old,disciplines:chosen,...U.goalInput};if(!U.goalInput&&p.start<=today)p.start=add(today,1);
 let races=gpRaces(p.start),v=U.goalPreview,recent=gpRecent().map(w=>E(w.start)+': '+fmt(w.min));
 let disciplines='<p>Mehrfachauswahl. Keine Hauptdisziplin und kein verpflichtendes Leistungsziel.</p><fieldset><legend>Radsportdisziplinen</legend><div class="goal-days">'+DISC.map((d,i)=>'<label><input id="gpdisc'+i+'" type="checkbox" '+(p.disciplines.includes(d)?'checked':'')+'> '+E(d)+'</label>').join('')+'</div></fieldset>'+note('Disziplinen kommender Rennen werden zusätzlich berücksichtigt. Der Assistent verteilt die Reize; Prioritäten werden nur im Rennkalender festgelegt.');
 let raceList=(races.length?races.map(r=>'<div class="row"><div style="flex:1"><b>'+E(r.date)+' · '+E(r.name)+'</b><p class="muted">'+E(r.discipline)+' · Priorität '+E(r.priority||'B')+(r.expectedMin?' · '+fmt(r.expectedMin):'')+'</p></div></div>').join(''):empty('Noch keine kommenden Rennen – allgemeiner Aufbau ist möglich.'))+b('Rennen & Prioritäten bearbeiten','data-page="season"')+note('A = Höhepunkt, B = wichtiges Rennen, C = Trainingswettkampf. Renntage und Erholung werden automatisch eingeplant.');
 let time='<div class="two">'+inp('gpstart','Startdatum','date',p.start)+inp('gphours','Verfügbare Stunden pro Woche','number',p.hours,'min="1" max="25" step=".5"')+inp('gpbase','Zuletzt gut verträgliche Wochenstunden (alle Sportarten)','number',p.baseline,'min=".5" max="25" step=".5"')+inp('gplong','Längste zuletzt gut verträgliche Radausfahrt (min)','number',p.long,'min="20" max="360"')+'</div><p class="muted">Dokumentierter Umfang der letzten vier abgeschlossenen Wochen: '+recent.join(' · ')+'</p><fieldset><legend>Verfügbare Trainingstage</legend><div class="goal-days">'+DAYS.map((day,i)=>'<label><input id="gpday'+i+'" type="checkbox" '+(p.days.includes(i)?'checked':'')+'> '+day+'</label>').join('')+'</div></fieldset><label><input id="gpready" type="checkbox" '+(p.ready?'checked':'')+'> Ich bin aktuell belastbar, nicht krank und habe keine relevanten Schmerzen oder außergewöhnliche Erschöpfung.</label>'+b('Trainingsaufbau berechnen','data-goalpreview="1"','primary')+note('Regelbasierte Ableitung der Phase aus dokumentiertem Training, Tagesfeedback und Rennterminen. Bei unvollständiger Historie bleibt der Assistent konservativ.');
 let preview='';
 if(v){preview='<p><b>'+E(v.start)+' – '+E(v.end)+'</b> · '+v.items.length+' neue Einheiten · '+fmt(sum(v.items,dur))+'</p>'+note(E(v.state.reason)+' Disziplinen: '+E(v.mix.join(', ')));
 for(const w of v.weeks){preview+='<div class="goal-week"><h3>'+E(w.start)+' · '+E(w.phase)+'</h3><p class="muted">Obergrenze '+fmt(w.limit)+' · vorhandene Belastung '+fmt(w.existing)+' · Rennzeit reserviert '+fmt(w.reserved)+' · neu '+fmt(w.planned)+'</p>';
 preview+=w.target?'<p>Schwerpunkt aus Rennkalender: '+E(w.target.name)+' · '+E(w.target.discipline)+' · '+E(w.target.priority)+'</p>':'<p>Allgemeiner disziplinübergreifender Aufbau</p>';
 preview+=w.races.map(r=>'<p class="small">Rennen: '+E(r.date)+' · '+E(r.name)+' ('+E(r.priority)+')'+(!r.expectedMin?' · Dauer unbekannt':'')+'</p>').join('');
 preview+=v.items.filter(x=>week(x.date)===w.start).map(x=>'<div class="row"><div style="flex:1"><b>'+E(x.date)+' · '+E(x.name)+'</b><p class="small">'+E(x.note.split('\n').at(-2))+'</p></div><b>'+fmt(dur(x))+'</b></div>').join('')+'</div>';
 }
 if(v.skips.length)preview+='<p class="muted">'+v.skips.map(x=>E(x.date)+' '+E(x.why)).join(' · ')+'</p>';
 preview+=note('Vorhandene Einheiten bleiben unverändert. Rennen stehen separat im Kalender. Unbekannte Renndauer wird nicht geschätzt.')+(v.items.length?b('Geprüften Plan in Kalender übernehmen','data-goalapply="1"','primary'):'')+b('Entwurf verwerfen','data-goaldiscard="1"');
 }
 return head('Disziplinübergreifendes Training','Planassistent','Deine verfügbaren Zeiten und der komplette Rennkalender bestimmen den Trainingsaufbau.')+panel('1 · Welche Disziplinen fährst du?',disciplines)+panel('2 · Deine nächsten Rennen',raceList)+panel('3 · Zeit und Belastbarkeit',time)+(v?panel('4 · Dein Trainingsaufbau',preview):'')+panel('Langfristiger Aufbau','<p>Der Assistent schlägt einen Vierwochenblock vor und berücksichtigt kommende Rennen auch über diesen Block hinaus. Nach dem Block oder bei verändertem Feedback neu beurteilen. Keine autonome KI-Anpassung; bestehende Einheiten werden nicht überschrieben.</p>');
}
async function gpApply(){let v=U.goalPreview;if(!v||!v.items.length)throw Error('Zuerst einen Plan erstellen.');if(v.rev!==revision||v.items.some(w=>w.date<=today||D.workouts.some(x=>x.date===w.date)||D.activities.some(a=>a.date===w.date)))throw Error('Daten wurden geändert. Plan neu erstellen.');let settings=clone(v.settings);settings.ready=false;settings.start=add(v.end,1);U.goalPreview=null;U.goalInput=null;U.page='plan';U.date=v.start;U.mode='week';await mutate(d=>{d.planPreferences=settings;d.workouts.push(...clone(v.items))},'Zielplan übernommen.')}
