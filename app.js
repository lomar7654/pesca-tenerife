{
const $=i=>document.getElementById(i),app=$('app'),LS={get(k,d){try{return JSON.parse(localStorage[k])??d}catch{return d}},set(k,v){try{localStorage[k]=JSON.stringify(v)}catch{}}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const S={view:'home',back:[],ft:{},spot:null,tech:LS.get('tg','float'),zone:'Tutte',only:'',when:'d3',z:{k:1,x:0,y:0},tab:'when',pos:null,gps:'off',head:null,demo:null,voice:LS.get('voice',false),step:0,watch:0,tip:0,stop:false,wx:LS.get('wx2',{}),last:'',lastPhase:'',lastSay:0,err:''};
const now=()=>Date.now()/1000,hm=t=>new Date(t*1000).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit',timeZone:'Atlantic/Canary'}),day=t=>new Date(t*1000).toLocaleDateString('it-IT',{weekday:'long',day:'numeric',timeZone:'Atlantic/Canary'});
const dayS=t=>{const d=x=>new Date(x*1000).toLocaleDateString('it-IT',{weekday:'short',day:'numeric',timeZone:'Atlantic/Canary'});return d(t)===d(now())?'oggi':d(t)===d(now()+86400)?'domani':d(t)};
const m=x=>x<1000?Math.round(x/5)*5+' m':(x/1000).toFixed(1).replace('.',',')+' km';
function say(t,force){if(!S.voice||!('speechSynthesis'in window)||(!force&&t===S.last))return;S.last=t;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='it-IT';speechSynthesis.speak(u)}
// --- meteo: si inviano solo le coordinate fisse dei punti, mai la posizione del telefono
async function load(){
 S.err='';const la=SPOTS.map(s=>s.route.at(-1)[0]).join(),lo=SPOTS.map(s=>s.route.at(-1)[1]).join(),q=`?latitude=${la}&longitude=${lo}&timeformat=unixtime&timezone=GMT&past_days=1&forecast_days=4`;
 try{const [a,b]=await Promise.all(['https://marine-api.open-meteo.com/v1/marine'+q+'&cell_selection=sea&hourly=wave_height,wave_period,sea_level_height_msl,ocean_current_velocity','https://api.open-meteo.com/v1/forecast'+q+'&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m&daily=sunrise,sunset'].map(async u=>{const r=await fetch(u,{signal:AbortSignal.timeout?.(20000)});if(!r.ok)throw 0;return r.json()}));
  const d={};SPOTS.forEach((s,i)=>d[s.id]=parse(a[i],b[i]));S.wx={at:now(),d};LS.set('wx2',S.wx)}
 catch{S.err='Meteo non aggiornato: manca la rete o il servizio non risponde.'}
 draw();
}
const data=s=>S.wx.d&&now()-S.wx.at<12*3600?S.wx.d[s.id]:null; // oltre 12 ore il dato non vale più
const verdict=s=>{const d=data(s);return judge(hourAt(d,now()),s,sunAt(d,now()))};
// --- GPS
let wid=null;
function startGPS(){
 if(S.demo)return;
 try{const D=window.DeviceOrientationEvent;if(D?.requestPermission)D.requestPermission().then(r=>r==='granted'&&compass()).catch(()=>{});else compass()}catch{}
 navigator.wakeLock?.request('screen').then(l=>S.lock=l).catch(()=>{});
 if(!navigator.geolocation||!window.isSecureContext){S.gps='no';draw();return}
 if(wid!=null)navigator.geolocation.clearWatch(wid);S.gps='wait';draw();
 wid=navigator.geolocation.watchPosition(p=>{S.gps='on';S.pos={p:[p.coords.latitude,p.coords.longitude],acc:p.coords.accuracy,t:Date.now()};if(p.coords.speed>.7&&p.coords.heading!=null&&!isNaN(p.coords.heading)&&S.head==null)S.course=p.coords.heading;moved()},e=>{S.gps=e.code===1?'denied':'lost';draw()},{enableHighAccuracy:true,maximumAge:2000,timeout:30000});
}
let comp=false,ct=0;function compass(){if(comp)return;comp=true;const f=e=>{let h=e.webkitCompassHeading;if(h==null&&e.absolute&&e.alpha!=null)h=360-e.alpha;if(h==null)return;S.head=(h+(screen.orientation?.angle||0))%360;if(Date.now()-ct>250){ct=Date.now();if(S.view==='spot'&&S.tab==='go')nav()}};addEventListener('deviceorientationabsolute',f);addEventListener('deviceorientation',f)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.gps==='on')navigator.wakeLock?.request('screen').catch(()=>{})});
function moved(){
 if(S.view==='home'){Date.now()-(S.hd||0)>15000||!S.hd?(S.hd=Date.now(),home()):place();return}
 const s=S.spot,ph=phase(S.pos.p,s);
 if(ph!==S.lastPhase){S.lastPhase=ph;
  if(ph==='walk'){say('Lascia l’auto e continua a piedi.'+(s.dif>2?' Attenzione: discesa ripida. Se non ti convince, torna indietro.':''));if(S.tab!=='fish')S.tab='go'}
  if(ph==='spot'){navigator.vibrate?.([200,100,200]);if(S.tab!=='fish')S.tab='do';say('Sei arrivato. Fermati su roccia alta e asciutta. Prima di pescare guarda il mare per venti minuti.')}
  draw()}
 else if(S.tab==='go')nav();
 if(ph==='walk'&&Date.now()-S.lastSay>25000){S.lastSay=Date.now();const r=onRoute(S.pos.p,s.route);say(r.off>30+S.pos.acc/2?`Sei fuori dal percorso di circa ${Math.round(r.off)} metri.`:`Mancano ${Math.round(r.left/10)*10} metri. Vai verso ${card(bearing(S.pos.p,r.next))}.`)}
}
// --- prova da casa
function demo(){
 stopDemo();if(wid!=null){navigator.geolocation.clearWatch(wid);wid=null}
 S.gps='on';S.lastPhase='';const rt=S.spot.route,P=[[rt[0][0]+.004,rt[0][1]-.004],rt[0]];
 for(let i=0;i<rt.length-1;i++){const n=Math.max(1,Math.round(dist(rt[i],rt[i+1])/12));for(let k=1;k<=n;k++)P.push([rt[i][0]+(rt[i+1][0]-rt[i][0])*k/n,rt[i][1]+(rt[i+1][1]-rt[i][1])*k/n])}
 let i=0;const go=()=>{const p=P[i];S.course=bearing(p,P[Math.min(i+1,P.length-1)]);S.pos={p,acc:6,t:Date.now()};moved();if(++i>=P.length)clearInterval(S.demo)};S.demo=setInterval(go,900);$('demo').hidden=false;go();
}
function stopDemo(){if(S.demo){clearInterval(S.demo);S.demo=null;S.pos=null;S.gps='off';S.course=null;S.watch=0;S.step=0;S.lastPhase=''}$('demo').hidden=true}
// --- schermate
const tag=p=>p==null?'–':p+'%';
function box(v){return `<div class="v k-${v.k}"><b>${v.t}</b>${esc(v.why.join(', '))}</div>`}
const chips=()=>`<div class="chips" role="group" aria-label="Pesce">${Object.entries(TARGETS).map(([k,t])=>`<button data-tech="${k}" aria-pressed="${S.tech===k}">${t.n}</button>`).join('')}</div>`;
const till=()=>S.when==='h24'?now()+86400:1e12;
let memo={};
function rank(){ // calcolo una volta al minuto per pesce e periodo
 const key=[S.tech,S.when,S.wx.at,Math.floor(now()/60)].join();if(memo.key===key)return memo.v;
 const v=new Map(SPOTS.map(s=>{const d=data(s),h=hourAt(d,now()),p=d&&score(d,s,S.tech,h);return [s.id,{s,v:verdict(s),p,w:d&&windows(d,s,S.tech,now(),till())}]}));memo={key,v};return v}
function list(){
 let L=[...rank().values()].filter(x=>(S.zone==='Tutte'||x.s.side===S.zone)&&(S.only!=='easy'||x.s.dif===1)&&(S.only!=='new'||!x.s.known)&&(S.only!=='known'||x.s.known));
 const q=x=>S.when==='now'?(x.p?x.p.raw*({ok:1,mid:.8}[x.v.k]??.1):0):(x.w?x.w.q:(x.p?x.p.raw/100:0));
 return S.only==='near'&&S.pos?L.sort((a,b)=>dist(S.pos.p,a.s.route[0])-dist(S.pos.p,b.s.route[0])):L.sort((a,b)=>q(b)-q(a))}
const show=x=>S.when==='now'?{k:x.v.k,p:x.p?.pct,t:x.v.t+(x.v.k==='ok'?'':': '+x.v.why[0])}:x.w?{k:x.w.k,p:x.w.pct,t:`${dayS(x.w.a)}, ${hm(x.w.a)}–${hm(x.w.b)}${x.w.night?', notte':''}`}:{k:data(x.s)?'bad':'na',p:x.p?.pct,t:data(x.s)?'Sconsigliato: '+(x.s.closed||'mare o vento'):'Meteo non disponibile'};
const ring=(o)=>`<span class="ring" style="--c:var(--${o.k});--v:${o.p==null?0:o.p/TARGETS[S.tech].max*100}"><span>${tag(o.p)}</span></span>`;
function home(){
 const L=list(),T=TARGETS[S.tech],b=L.find(x=>S.when==='now'?x.v.k!=='bad'&&x.p:x.w),o=b&&show(b);
 app.innerHTML=`<div class="row" style="margin-top:0"><button class="p" data-foto="1">Che pesce è? Fai una foto</button><button data-cat="1">Tutti i pesci</button></div><h2>Che pesce vuoi?</h2><div style="height:10px"></div>${chips()}<p class="s">${T.f[0].toUpperCase()+T.f.slice(1)}</p>
 <div class="seg">${[['now','Adesso'],['h24','Entro 24 ore'],['d3','3 giorni']].map(([k,t])=>`<button data-when="${k}" aria-pressed="${S.when===k}">${t}</button>`).join('')}</div>
 ${b?`<button class="best" data-spot="${b.s.id}"><img src="${b.s.img}" alt=""><div>Il migliore${S.zone==='Tutte'?'':', zona '+S.zone.toLowerCase()}<b>${b.s.name}</b>${esc(o.t)}<br>Pesca circa ${tag(o.p)} · ${DIF[b.s.dif].toLowerCase()}</div></button>`:S.wx.at?'<div class="v k-bad"><b>Tutto sconsigliato</b>Mare, vento o buio. Sotto trovi comunque le percentuali.</div>':'<div class="v k-na"><b>Carico il meteo…</b></div>'}
 <div class="chips sm" style="margin-top:14px">${['Tutte','Nord','Est','Sud','Ovest'].map(z=>`<button data-zone="${z}" aria-pressed="${S.zone===z}">${z==='Tutte'?'Tutta l’isola':z}</button>`).join('')}</div>
 <div class="chips sm">${[['near','Più vicini'],['easy','Accesso facile'],['new','Meno noti'],['known','Conosciuti']].map(([k,t])=>`<button data-only="${k}" aria-pressed="${S.only===k}">${t}</button>`).join('')}</div>
 ${S.gps==='on'||S.gps==='off'?'':gpsMsg()}
 ${L.map(x=>{const o=show(x),s=x.s;return `<button class="card" data-spot="${s.id}"><img src="img/t${s.id}.jpg" alt="" loading="lazy"><span><b>${s.id}. ${s.name}</b><span class="s">${s.zone}${S.pos?' · '+m(dist(S.pos.p,s.route[0])):''}</span><br><span class="s"><span class="dot k-${o.k}"></span>${esc(o.t)}</span><br><span class="lab${s.dif>2?' r':''}">${DIF[s.dif]}</span><span class="lab">${s.known?'Conosciuto':'Scelto da calcolo'}</span></span>${ring(o)}</button>`}).join('')||'<p>Nessun posto con questi filtri.</p>'}
 ${wxNote()}<h3>Come leggere le percentuali</h3><p class="s">Sono stime nostre di prendere almeno un pesce del gruppo scelto in 3-4 ore, con l’attrezzatura giusta. Non sono misurate su catture vere. Da riva i tonnetti sono rari: per questo hanno numeri bassi. Le percentuali parlano dei pesci, i colori della sicurezza.</p>
 <h3>Prima di partire</h3><ul><li>Licenza di 3ª classe e documento.</li><li>Scarpe con grip, giubbotto, telefono carico, luce frontale.</li><li>Avvisa qualcuno. Di notte: solo posti già visti di giorno, mai da solo.</li></ul><p class="s">La tua posizione resta sul telefono. Foto: GRAFCAN. Fondali: Cabildo de Tenerife, 2001-2006.</p>`;
 isola()}
// --- mappa dell'isola
const iso=p=>[ISLA.a[0]*p[1]+ISLA.a[1]*p[0]+ISLA.a[2],ISLA.a[3]*p[1]+ISLA.a[4]*p[0]+ISLA.a[5]];
const ZONE={Tutte:[.5,.5,1],Nord:[.42,.37,2.1],Est:[.66,.55,2],Sud:[.5,.82,2.3],Ovest:[.27,.68,2.3]};
function size(){const h=$('hero').firstChild,W=h.clientWidth,H=h.clientHeight,b=Math.min(W,(H-70)*ISLA.r);return {W,H,b}}
function clamp(){const {W,H,b}=size(),w=b*S.z.k,h=w/ISLA.r,f=(v,l,c)=>l<=c?(c-l)/2:Math.min(0,Math.max(c-l,v));S.z.x=f(S.z.x,w,W);S.z.y=h<=H-24?(H-h)/2+8:Math.min(60,Math.max(H-24-h,S.z.y))}
function look(x,y,k){const {W,H,b}=size();S.z.k=k;S.z.x=W/2-x*b*k;S.z.y=H/2-y*b*k/ISLA.r;clamp();place()}
function isola(){
 const e=$('hero');if(!e.querySelector('.hero')){e.innerHTML=`<div class="hero"><div class="im" style="background-image:url(${ISLA.img})"></div><div id="pins"></div><div class="zm"><button data-z="1.6" aria-label="Ingrandisci">+</button><button data-z=".625" aria-label="Riduci">−</button><button data-a="gps" aria-label="Dove sono">◎</button></div></div>`;drag(e.firstChild);look(...ZONE[S.zone])}else place()}
function place(){
 const h=$('hero').firstChild;if(!h||!h.classList.contains('hero'))return;const {W,b}=size(),w=b*S.z.k,H=w/ISLA.r,edge=(v,W)=>v>-20&&v<44?44:v>W-44&&v<W+20?W-44:v,im=h.querySelector('.im');im.style.width=w+'px';im.style.height=H+'px';im.style.transform=`translate(${S.z.x}px,${S.z.y}px)`;
 const C=[];for(const x of list()){const q=iso(x.s.route.at(-1)),X=edge(S.z.x+q[0]*w,W),Y=S.z.y+q[1]*H,g=C.find(c=>Math.hypot(c.X-X,c.Y-Y)<44);g?g.n.push(x):C.push({X,Y,n:[x]})}
 $('pins').innerHTML=C.map(c=>{const o=show(c.n[0]);return c.n.length>1?`<button class="pin gr k-${o.k}" style="left:${c.X}px;top:${c.Y}px" data-cl="${c.n.map(x=>x.s.id)}" aria-label="${c.n.length} posti, il migliore ${tag(o.p)}">${c.n.length} posti</button>`:`<button class="pin k-${o.k}" style="left:${c.X}px;top:${c.Y}px" data-spot="${c.n[0].s.id}" aria-label="${c.n[0].s.name}, ${tag(o.p)}">${tag(o.p)}</button>`}).join('')+(S.pos?(q=>`<span class="me" style="left:${S.z.x+q[0]*w}px;top:${S.z.y+q[1]*H}px"></span>`)(iso(S.pos.p)):'')}
function zoom(f,cx,cy){const {W,H}=size();cx??=W/2;cy??=H/2;const k=Math.max(1,Math.min(14,S.z.k*f)),q=k/S.z.k;S.z={k,x:cx-(cx-S.z.x)*q,y:cy-(cy-S.z.y)*q};clamp();place()}
function drag(h){const P=new Map();let d0=0,mv=false;
 h.addEventListener('pointerdown',e=>{P.set(e.pointerId,[e.clientX,e.clientY]);mv=false;d0=0});
 h.addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a)return;const dx=e.clientX-a[0],dy=e.clientY-a[1];if(P.size===1&&!mv&&Math.hypot(dx,dy)<6)return;mv=true;P.set(e.pointerId,[e.clientX,e.clientY]);
  if(P.size===1){S.z.x+=dx;S.z.y+=dy;clamp();place()}else{const [p,q]=[...P.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]),r=h.getBoundingClientRect();if(d0)zoom(d/d0,(p[0]+q[0])/2-r.left,(p[1]+q[1])/2-r.top);d0=d}});
 for(const t of['pointerup','pointercancel','pointerleave'])h.addEventListener(t,e=>{P.delete(e.pointerId);d0=0});
 h.addEventListener('click',e=>{if(mv){e.stopPropagation();mv=false}},true);h.addEventListener('wheel',e=>{e.preventDefault();const r=h.getBoundingClientRect();zoom(e.deltaY<0?1.25:.8,e.clientX-r.left,e.clientY-r.top)},{passive:false})}
function gpsMsg(){return {wait:'<p>Cerco il GPS… resta all’aperto.</p>',denied:'<p><b>GPS bloccato.</b> Permetti la posizione per questo sito nelle impostazioni del telefono, poi riprova.</p><button class="w" data-a="gps">Riprova</button>',lost:'<p><b>GPS perso.</b> Vai all’aperto e aspetta.</p><button class="w" data-a="gps">Riprova</button>',no:'<p><b>GPS non disponibile.</b> L’app va aperta da un indirizzo https.</p>'}[S.gps]||''}
function wxNote(){return `<p class="s">${S.err?`<b>${S.err}</b> `:''}${S.wx.at?`Previsioni Open-Meteo delle ${hm(S.wx.at)} di ${day(S.wx.at)}. `:'Carico il meteo… '}Il giudizio usa soglie prudenti scelte da noi, non ufficiali: decide sempre quello che vedi in mare. <a href="https://www.aemet.es/es/eltiempo/prediccion/maritima" target="_blank" rel="noopener">AEMET</a></p><button class="w" data-a="wx">Aggiorna meteo</button>`}
function cond(s){const d=data(s),h=hourAt(d,now());if(!h)return '';const t=h.sea==null?null:tideAt(d,now()),l=leaveBy(d,s,now());
 return `<dl><dt>Onda</dt><dd>${it(h.wave)} m, ogni ${Math.round(h.period)} s</dd><dt>Vento</dt><dd>${Math.round(h.wind)} km/h da ${card(h.dir)}, raffiche ${Math.round(h.gust)}</dd>${t?`<dt>Marea</dt><dd>${t.up?'sale, alta':'scende, bassa'} verso le ${hm(t.next.t)}</dd>`:''}${l?`<dt>Rientra</dt><dd>${l.t>now()?'entro le '+hm(l.t)+', '+l.why:'adesso, '+l.why}</dd>`:'<dt>Rientra</dt><dd>nessun peggioramento previsto nelle prossime 12 ore</dd>'}</dl>`}
function when(s){
 const d=data(s),c=$('c');if(!d){c.innerHTML='<h2>Quando andare</h2><p>Serve il meteo aggiornato.</p>'+wxNote();return}
 const w=windows(d,s,S.tech,now()),h=hourAt(d,now()),p=score(d,s,S.tech,h),mo=moon(now());
 c.innerHTML=`${chips()}
 ${w?`<div class="v k-${w.k}"><b>${day(w.a)}, ${hm(w.a)}–${hm(w.b)}</b>Momento migliore: pesca circa ${w.pct}%${w.night?', di notte':w.k==='mid'?', con attenzione':''}</div>`:'<div class="v k-bad"><b>Sempre sconsigliato</b>Mare o vento non vanno bene nei prossimi giorni. Sotto trovi comunque le percentuali.</div>'}
 ${p?`<h3>Adesso: circa ${p.pct}%</h3><ul>${p.F.map(([n,v])=>`<li>${v>0?'Aiuta':'Peggiora'}: ${n}</li>`).join('')||'<li>Nessun fattore particolare</li>'}<li>Luna: ${mo.name}, illuminata al ${mo.light}%</li></ul>`:''}
 <h3>Ora per ora</h3>${plan(d,s,S.tech,now()).map(g=>`<p><b>${day(g.su[0])}</b> <span class="s">sole ${hm(g.su[0])}–${hm(g.su[1])}</span></p>${g.hours.map(x=>`<div class="hr"><span>${hm(x.h.t)}</span><span class="bar"><i class="k-${x.v.k}" style="width:${x.p?Math.min(100,x.p.pct/TARGETS[S.tech].max*100):0}%"></i></span><b>${x.p?x.p.pct+'%':'–'}</b><span class="n">${x.v.k==='bad'?'sconsigliato: '+esc(x.v.why[0]):x.v.k==='mid'?esc(x.v.why[0]):x.v.k==='na'?'meteo manca':'ok'}</span></div>`).join('')}`).join('')}
 <p class="s">La percentuale è una stima di prendere almeno un pesce del gruppo scelto in 3-4 ore, con l’attrezzatura giusta. I pesi li abbiamo scelti noi: non è misurata su catture vere. Rosso vuol dire sconsigliato per la sicurezza: la percentuale parla solo dei pesci. Le maree vengono da un modello: per l’orario preciso guarda <a href="https://portus.puertos.es" target="_blank" rel="noopener">Puertos del Estado</a>.</p>${wxNote()}`;
}
const PROT=s=>s.prot?'<li>Area protetta a terra: resta sui sentieri e leggi i cartelli.</li>':'';
function chipIn(){document.querySelectorAll('.chips').forEach(c=>{const b=c.querySelector('[aria-pressed=true]');if(b&&(b.offsetLeft-c.scrollLeft<c.offsetLeft||b.offsetLeft+b.offsetWidth-c.scrollLeft>c.offsetLeft+c.clientWidth))c.scrollLeft=b.offsetLeft-c.offsetLeft-60})}
function draw(){
 queueMicrotask(chipIn);
 $('voice').textContent=S.voice?'Voce sì':'Voce no';$('voice').setAttribute('aria-pressed',S.voice);$('back').hidden=S.view==='home';$('ttl').textContent=S.view==='home'?'Pesca Tenerife':VIEWS[S.view]?'Pesci':'';$('back').textContent=S.back.length?'‹ Indietro':'‹ Mappa';
 if(S.view==='home')return home();
 if(VIEWS[S.view]){$('hero').innerHTML='<div style="height:104px"></div>';delete $('hero').dataset.id;return VIEWS[S.view]()}
 const s=S.spot,v=verdict(s),d=data(s),p=d&&score(d,s,S.tech,hourAt(d,now()));
 if($('hero').dataset.id!=s.id){$('hero').innerHTML=`<div class="ph" style="background-image:url(${s.img})"></div>`;$('hero').dataset.id=s.id}
 app.innerHTML=`<div class="nav" style="margin-top:0"><div style="flex:1"><h2>${s.id}. ${s.name}</h2><p class="s">${s.zone}, zona ${s.side.toLowerCase()}</p><span class="lab${s.dif>2?' r':''}">${DIF[s.dif]}</span><span class="lab">${s.known?'Conosciuto':'Scelto da calcolo'}</span></div>${ring({k:v.k,p:p?.pct})}</div>${s.closed?`<div class="v k-bad"><b>Controlla prima l’accesso</b>La strada TF-445 risulta vietata alle auto private e danneggiata da una frana del 29 ottobre 2026. Chiedi al Comune di Buenavista o al Cabildo prima di partire.</div>`:''}
 <div class="seg">${[['when','Quando'],['go','Arrivo'],['do','Sul posto'],['fish','Pesci']].map(([k,t])=>`<button data-tab="${k}" aria-pressed="${S.tab===k}">${t}</button>`).join('')}</div>${S.tab==='go'||S.tab==='do'?box(v):''}<div id="c"></div>`;
 ({go,when,do:doit,fish})[S.tab](s);
}
let img=new Image();
function go(s){
 $('c').innerHTML=`${s.dif>2?`<div class="v k-bad"><b>${DIF[s.dif]}</b>Dislivello di circa ${s.up} m con tratti ripidi. La prima volta solo di giorno e mai da solo. Se la discesa non ti convince, torna indietro.</div>`:''}<div id="nav"></div><div class="map"><canvas id="cv"></canvas></div><p class="s">Percorso giallo stimato da foto aeree. Il numero indica la zona vicino all’acqua: <b>fermati prima, in alto e all’asciutto</b>. Foto: GRAFCAN.</p>
 <a class="b w" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${s.route[0]}&travelmode=driving">Portami al parcheggio con Google Maps</a>
 <h3>Accesso</h3><ul><li>${s.car}</li><li>Circa ${s.len} m a piedi, dislivello di circa ${s.up} m.</li><li>${s.warn}</li>${PROT(s)}<li>Cancello, catena o cartello: fermati lì.</li></ul>${cond(s)}${wxNote()}
 <div class="row"><button data-a="${S.demo?'undemo':'demo'}">${S.demo?'Ferma simulazione':'Prova da casa'}</button></div>`;
 if(!img.src.endsWith(s.img)){img=new Image();img.onload=()=>S.tab==='go'&&nav();img.src=s.img}nav();
}
function nav(){
 const el=$('nav'),s=S.spot;if(!el)return;
 if(!S.pos)el.innerHTML=gpsMsg()||'<button class="p w" data-a="gps">Attiva GPS e guidami</button>';
 else{const p=S.pos.p,ph=phase(p,s),r=onRoute(p,s.route),old=Date.now()-S.pos.t>30000&&!S.demo,tgt=ph==='drive'?s.route[0]:r.next,b=bearing(p,tgt),h=S.head??S.course,off=r.off>30+S.pos.acc/2;
  const T=ph==='drive'?[m(dist(p,s.route[0])),'al parcheggio, in linea d’aria. Usa Google Maps.']:ph==='spot'?['Sei arrivato','Fermati su roccia alta e asciutta, poi apri “Sul posto”.']:[m(r.left),off?`Sei a circa ${Math.round(r.off)} m dal percorso. Torna verso ${card(b)}.`:`Vai verso ${card(b)}.${r.left<80?' Ora guarda i piedi, non il telefono.':''}`];
  el.innerHTML=`<div class="nav"><svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" fill="#eaf2f3"/><path transform="rotate(${ph==='spot'?0:b-(h??0)})" d="M0-36L22 26L0 12L-22 26Z" fill="#d63a17"/></svg><div><strong>${T[0]}</strong>${T[1]}<div class="s">${old?'<b>Posizione vecchia: aspetta il GPS.</b>':`Precisione GPS ±${Math.round(S.pos.acc)} m.`} ${h==null?'Freccia con il nord in alto.':''}</div></div></div>`}
 paint(s);
}
function paint(s){
 const c=$('cv');if(!c)return;const W=c.clientWidth,H=c.clientHeight,q=devicePixelRatio||1;c.width=W*q;c.height=H*q;const g=c.getContext('2d');g.scale(q,q);
 const px=p=>[s.a[0]*p[1]+s.a[1]*p[0]+s.a[2],s.a[3]*p[1]+s.a[4]*p[0]+s.a[5]],P=s.route.map(px),me=S.pos&&px(S.pos.p),A=[...P];if(me&&me[0]>0&&me[0]<1300&&me[1]>0&&me[1]<1300)A.push(me);
 const xs=A.map(a=>a[0]),ys=A.map(a=>a[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),k=Math.min(W/(x1-x0+130),H/(y1-y0+130)),X=x=>(x-(x0+x1)/2)*k+W/2,Y=y=>(y-(y0+y1)/2)*k+H/2;
 if(img.complete&&img.naturalWidth)g.drawImage(img,X(0),Y(0),1300*k,1300*k);
 g.lineJoin='round';for(const [w,col] of [[8,'#000'],[4,'#ffe14d']]){g.beginPath();P.forEach((a,i)=>g[i?'lineTo':'moveTo'](X(a[0]),Y(a[1])));g.lineWidth=w;g.strokeStyle=col;g.stroke()}
 const dot=(a,t,f,i)=>{g.beginPath();g.arc(X(a[0]),Y(a[1]),16,0,7);g.fillStyle=f;g.fill();g.lineWidth=2.5;g.strokeStyle='#fff';g.stroke();g.fillStyle=i;g.font='700 17px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(t,X(a[0]),Y(a[1])+1)};
 dot(P[0],'P','#1257d6','#fff');dot(P.at(-1),s.id,'#fff','#000');
 if(me){const r=Math.max(9,S.pos.acc*1300/s.w*k);g.beginPath();g.arc(X(me[0]),Y(me[1]),r,0,7);g.fillStyle='rgba(214,58,23,.25)';g.fill();g.beginPath();g.arc(X(me[0]),Y(me[1]),9,0,7);g.fillStyle='#d63a17';g.fill();g.lineWidth=3;g.strokeStyle='#fff';g.stroke()}
 const L=50*1300/s.w*k;g.fillStyle='#fff';g.fillRect(12,H-16,L,4);g.font='600 14px system-ui';g.textAlign='left';g.textBaseline='alphabetic';g.shadowColor='#000';g.shadowBlur=4;g.fillText('50 m',12,H-22);g.fillText('N ↑',W-40,24);
}
const GEAR={
 float:['Canna leggera di 4-5 m','Filo 0,25-0,30 e finale 0,20-0,25','Amo numero 8, non quello da tonni','Galleggiante da 5-10 g','Mezzo gambero sgusciato, che copra solo l’amo','Profondità: 2-3 metri sotto il galleggiante'],
 mack:['Canna da 2,40-3 m, lanci 15-40 g','Filo 0,28-0,30 o trecciato 0,14','Filotto con piumette: massimo 3 ami, taglia gli altri','In fondo un jig o un piombo da 20-30 g','In alternativa galleggiante e striscia di sgombro o calamaro'],
 pred:['Canna di 2,70-3 m, lanci 30-80 g','Mulinello 4000-6000, trecciato 0,18-0,23','Finale 0,50-0,60: hanno denti taglienti','Minnow o stickbait da 25-50 g','Con esca viva: una boga di almeno 11 cm. Solo qui vanno bene il tuo filo da 1 mm, come finale corto, e l’amo grande','Pinza lunga e guadino'],
 tuna:['Canna di 2,70-3,30 m, lanci 40-100 g','Mulinello 6000-8000 con 300 m di trecciato 0,23-0,28','Finale 0,60-0,70','Jig da lancio argento o blu da 40-60 g','Guadino con manico lungo e guanti','Frizione già regolata: non legare mai la canna o il filo a te'],
 bott:['Canna da fondo di 3,60-4,20 m','Filo 0,30-0,35 e finale 0,28-0,30','Amo numero 1 o 1/0','Piombo da 80-120 g, scorrevole','Gambero intero, granchio, sardina o calamaro']};
const HOW={
 mack:'Lancia il più lontano possibile. Conta 5 secondi, recupera a scatti. Se abboccano, ripeti alla stessa profondità.',
 pred:'Lancia a ventaglio: prima lungo la costa, poi dritto, poi dall’altro lato. Recupera veloce con qualche pausa.',
 tuna:'Aspetta e guarda: gabbiani che si tuffano o acqua che bolle. Lancia oltre il branco e recupera velocissimo, senza pause.',
 bott:'Lancia oltre la roccia, dove comincia la sabbia. Tieni il filo teso e la canna ben ferma, e aspetta.'};
const NIGHT=['Di notte: luce frontale più una di riserva, e giubbotto addosso','Vai in due e lascia detto dove sei','Usa la luce per muoverti, non per attirare i pesci: è vietato','Di notte punta al sarago: la vieja mangia di giorno'];
const TIPS={
 float:['Fai scendere l’esca di altri 50 cm.','Cambia il gambero e usa un pezzo più piccolo.','Prova finale 0,20 e amo numero 10.','Prova un pezzetto di pane o di granchio.','Spostati di 20-30 metri, restando su roccia asciutta.','Aspetta il cambio di marea o la luce bassa. Se il mare cresce, vai via.'],
 mack:['Conta 10 secondi prima di recuperare: forse sono più in basso.','Metti un pezzetto di calamaro su un amo.','Usa un jig più piccolo e brillante.','Spostati di 30 metri verso acqua più profonda.','Riprova al tramonto o a inizio notte.'],
 pred:['Cambia velocità: tre giri veloci e una pausa.','Lancia più parallelo alla costa.','Cambia artificiale: uno più lungo o che affonda di più.','Spostati di 30 metri, restando su roccia asciutta.','Riprova nell’ultima ora di luce.'],
 tuna:['Lascia affondare il jig 10 secondi, poi recupera velocissimo.','Passa a un jig più piccolo, simile alle sardine che vedi.','Non vedi movimento? Passa ai predatori o agli sgombri.','I branchi passano e vanno: resta pronto 20 minuti dopo l’ultimo segno.','Riprova alla prima luce del mattino.'],
 bott:['Cambia l’esca: ogni 20 minuti va rinnovata.','Lancia 15 metri più vicino: i pagri girano sul bordo della roccia.','Allunga il finale a 1,5 metri.','Prova il granchio: resiste ai pesci piccoli.','Aspetta il buio o il cambio di marea.']};
const WAIT=()=>S.demo?10:1200;
function doit(s){
 const c=$('c'),v=verdict(s);if(S.stop){c.innerHTML='<h2>Vai via dagli scogli</h2><p>Se l’onda bagna la roccia, oggi non si pesca qui. Allontanati verso l’alto senza dare le spalle al mare.</p><button class="w" data-a="restart">Ricomincia il controllo</button>';return}
 const d=data(s),h=hourAt(d,now()),n=4,nt=isNight(now(),sunAt(d,now()));let b='';
 if(S.step===0){const left=S.watch?Math.max(0,S.watch+WAIT()-now()):null;b=`<h2>Prima guarda il mare</h2><p>Stai in alto, lontano dall’acqua, per 20 minuti. Guarda dove arriva l’onda più grande. Intanto puoi montare la canna.</p>${nt?'<p><b>È notte:</b> se con la torcia non vedi bene dove arriva l’onda, resta in alto e non scendere.</p>':''}${left==null?'<button class="p w" data-a="watch">Parti con i 20 minuti</button>':left>0?`<div class="big" id="tm">${mmss(left)}</div>`:`<p><b>Tempo finito.</b> La roccia dove vuoi stare è rimasta asciutta?</p><button class="p w" data-a="dry">Sì, sempre asciutta</button>`}<div class="row"><button data-a="wet">L’onda bagna la roccia</button></div>`}
 if(S.step===1)b=`<h2>Prepara per: ${TARGETS[S.tech].n.toLowerCase()}</h2><ul>${GEAR[S.tech].map(x=>`<li>${x}</li>`).join('')}${nt?NIGHT.map(x=>`<li>${x}</li>`).join(''):''}</ul>`;
 if(S.step===2){const dr=h&&drift(h.dir,h.wind,s);b=`<h2>Dove lanciare</h2>${S.tech==='float'?`<p><b>${dr?dr.t:'Senza meteo aggiornato: lancia e guarda dove va il galleggiante.'}</b></p>${s.id===1?'<p>Mettiti sul lato sud-ovest della punta.</p>':''}<p class="s">Stima da previsione del vento e forma della costa. Fai prima una prova senza esca.</p>`:`<p><b>${HOW[S.tech]}</b></p><p>Il largo è verso ${card(s.off)}.${h&&h.wind>5?` Il vento viene da ${card(h.dir)}.`:''}</p>`}<dl><dt>Fondo</dt><dd>${s.bottom}</dd><dt>Profondità</dt><dd>${s.depth[0]} m a 25 metri da riva, ${s.depth[1]} m a 50, ${s.depth[2]} m a 100. Misurata prima del 2006</dd></dl>`}
 if(S.step===3)b=`<h2>Adesso pesca</h2><p>${S.tech==='float'?'Tieni il filo quasi teso. Quando il galleggiante affonda, ferra piano.':S.tech==='bott'?'Quando la punta si piega e resta giù, ferra.':'Fai 5 lanci per direzione, poi cambia. Pesce grosso: lascialo correre e non scendere verso l’acqua per prenderlo.'} Alza spesso gli occhi verso il mare.</p>${S.tip?`<div class="v k-na"><b>Prova così</b>${TIPS[S.tech][(S.tip-1)%TIPS[S.tech].length]}</div>`:''}<div class="row"><button class="p" data-a="tip">Non mangiano</button><button data-tab="fish">Ho preso un pesce</button></div><button class="w" data-a="wet">Il mare sale</button>`;
 c.innerHTML=`${chips()}<p class="steps">Passo ${S.step+1} di ${n}</p>${b}<div class="row">${S.step?'<button data-a="prev">Indietro</button>':''}${S.step&&S.step<n-1?'<button class="p" data-a="next">Avanti</button>':''}</div><h3>Adesso qui</h3>${cond(s)}${wxNote()}<h3>Se qualcuno cade in acqua</h3><p>Non buttarti. Chiama il <a href="tel:112">112</a>, lancia qualcosa che galleggia e non perderlo di vista. Coordinate del punto: <b>${s.route.at(-1).map(x=>x.toFixed(4)).join(', ')}</b>${S.pos&&!S.demo?`<br>Tu sei a: <b>${S.pos.p.map(x=>x.toFixed(5)).join(', ')}</b>`:''}</p>`;
}
const mmss=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+String(Math.floor(x%60)).padStart(2,'0');
const KIND=['','Punge o morde','Velenoso','Da rilasciare o controllare'];
const fcard=(k,sub)=>`<button class="fc" data-fish="${k}"><img src="img/f/${k}.jpg" alt="" loading="lazy"><b>${PESCI[k][0]}</b><span class="s">${sub??PESCI[k][1]}</span>${PESCI[k][4]>1?`<span class="lab r">${KIND[PESCI[k][4]]}</span>`:''}</button>`;
const grid=a=>`<div class="fg">${a.join('')}</div>`;
// pesci del posto: segnalazioni pubbliche entro 6 km, poi tutta l'isola
function here(s){
 const V=VICINI[s.id],I=VICINI.isola,ks=Object.keys(PESCI),n=k=>V[k]||0,big=['bicuda','medregal','anjova','bonito','listado','bacoreta','lampuga','jurelon','sama','abade','mero','peto'];
 const sub=k=>n(k)?`visto ${n(k)} ${n(k)===1?'volta':'volte'} qui vicino`:I[k]?'visto a Tenerife, non qui vicino':'raro da vedere',by=(a,b)=>n(b)-n(a)||(I[b]||0)-(I[a]||0);
 const small=['alfonsito','barriguda','caboso','trompetero','fula','fulablanca','pejeverde','pejeperro'];
 return {ok:ks.filter(k=>PESCI[k][3].length&&PESCI[k][4]<2&&!big.includes(k)&&!small.includes(k)&&(n(k)||k==='caballa'||k==='jurel')).sort(by).slice(0,14),big:big.sort(by),bad:ks.filter(k=>PESCI[k][4]===2&&n(k)).sort(by),sub}}
function fish(s){
 const L=LS.get('log',[]),h=here(s);
 $('c').innerHTML=`<button class="p w" data-foto="1">Fai una foto: che pesce è?</button>
 <h3>Cosa puoi trovare qui</h3>${grid(h.ok.map(k=>fcard(k,h.sub(k))))}
 <h3>Più grossi, ma più rari</h3>${grid(h.big.map(k=>fcard(k,h.sub(k))))}
 ${h.bad.length?`<h3>Non toccare questi</h3>${grid(h.bad.map(k=>fcard(k,h.sub(k))))}`:''}
 <p class="s">I numeri sono segnalazioni con foto su iNaturalist entro 6 km, quasi tutte di sub. Non sono catture: a nord ci sono pochi sub, quindi pochi numeri.</p>
 <button class="w" data-cat="1">Tutti i pesci</button>
 <h3>Le tue catture</h3>${L.length?L.map((x,i)=>`<div class="row"><span>${esc(x.f)}, ${esc(x.cm)} cm<br><span class="s">${esc(x.w)}</span></span><button data-del="${i}">Cancella</button></div>`).join(''):'<p>Ancora nessuna. Restano salvate solo su questo telefono.</p>'}`;
}
// --- scheda di un pesce
function sheet(){
 const k=S.fish,f=PESCI[k],c=CREDITI[k]||'';
 app.innerHTML=`<h2>${f[0]}</h2><p class="s">Alle Canarie: ${f[1]}</p><img class="fb" src="img/f/${k}.jpg" alt="${f[0]}">${c?`<p class="s">Foto: ${esc(c)}</p>`:''}
 ${f[6]?`<div class="v k-${f[4]===2||f[4]===3?'bad':'mid'}"><b>${f[4]?KIND[f[4]]:'Attenzione'}</b>${f[6]}</div>`:''}
 <h3>Come riconoscerlo</h3><p>${f[2]}</p>
 ${['palla','istrice'].includes(k)?'<h3>Se lo hai mangiato</h3><p>Chiama subito il <a href="tel:112">112</a>, anche se stai bene.</p>':f[4]===2?`<h3>Se ti punge o ti tocca</h3><p>Chiama il <a href="tel:112">112</a> se il dolore è forte, respiri male o ti gira la testa.${['rascacio','arana','rata','chucho'].includes(k)?' Per le spine: metti la parte in acqua calda, sopportabile, senza scottarti.':''}</p>`:`<h3>Lo posso tenere?</h3><label>Lunghezza in cm, dal muso alla coda<input id="cm" inputmode="decimal" autocomplete="off"></label><div id="res" aria-live="polite"></div><div class="row"><button class="p" data-a="chk">Controlla</button><button data-a="save">Salva cattura</button></div>
 <p class="s">Massimo 5 kg al giorno a persona; un pesce può restare fuori dal conto. Alcune specie vanno dichiarate con PescaREC. <a href="https://www.gobiernodecanarias.org/pesca/temas/tallas_minimas/normativa_nacional.html" target="_blank" rel="noopener">Misure ufficiali</a></p>`}`}
function check(){const f=PESCI[S.fish],cm=parseFloat($('cm').value.replace(',','.')),r=$('res');
 if(!(cm>0&&cm<300)){r.innerHTML='<div class="v k-na"><b>Scrivi la lunghezza</b>Per esempio 23</div>';return null}
 const w=f[6]||'',x=f[5]!=null&&cm<f[5]?['bad','Rilascialo',`Minimo ${f[5]} cm.`]:f[4]===3?['bad','Meglio rilasciarlo',w]:f[5]==null?['mid','Controlla prima di tenerlo','Non ho trovato una misura minima ufficiale per questo pesce. '+w]:[w?'mid':'ok','Misura sufficiente',`Minimo ${f[5]} cm. ${w}`];
 r.innerHTML=`<div class="v k-${x[0]}"><b>${x[1]}</b>${x[2]}</div>`;say(x[1]+'. '+x[2],true);return {f:f[0],cm}}
// --- tutti i pesci
const CAT={tutti:['Tutti',()=>1],bad:['Pericolosi',k=>PESCI[k][4]===1||PESCI[k][4]===2],big:['Grossi',k=>['pred','tuna'].some(t=>PESCI[k][3].includes(t))||k==='mero'],float:['Galleggiante',k=>PESCI[k][3].includes('float')],bott:['Fondo',k=>PESCI[k][3].includes('bott')]};
function catalog(){app.innerHTML=`<h2>Tutti i pesci</h2><p>Guarda le foto e tocca quello più simile.</p><div class="chips">${Object.entries(CAT).map(([k,c])=>`<button data-k="${k}" aria-pressed="${(S.cat||'tutti')===k}">${c[0]}</button>`).join('')}</div>${grid(Object.keys(PESCI).filter(CAT[S.cat||'tutti'][1]).map(k=>fcard(k)))}`}
// --- foto
let ph=null; // {im,x,y,z}
const DANG=['palla','istrice','rascacio','arana','rata','chucho','tremolina','gusano','carabela','medusa'];
const pick=()=>`<div class="row"><label class="fl p">Fai una foto<input type="file" accept="image/*" capture="environment" hidden></label><label class="fl">Scegli una foto<input type="file" accept="image/*" hidden></label></div>`;
function foto(){
 const F=S.ft;let b='';
 if(!ph)b=`<p>Un pesce solo, di lato, tutto intero nella foto. Non toccarlo se non lo conosci.</p>${pick()}`;
 else b=`<p>${F.r?'':'Trascina e ingrandisci: il pesce deve riempire il riquadro.'}</p><canvas id="cv" width="448" height="448" aria-label="La tua foto"></canvas>${F.r?'':`<label>Ingrandisci<input id="zo" type="range" min="1" max="5" step=".05" value="${ph.z}"></label>`}${F.busy?`<div class="v k-na"><b id="bz">${F.busy}</b></div>`:F.r?'':'<button class="p w" data-a="rico">Che pesce è?</button>'}`;
 if(F.err)b+=`<div class="v k-bad"><b>Non ci riesco</b>${F.err}</div>`;
 if(F.r){const R=F.r.filter(x=>x[0]!=='_altro'),d=F.r.filter(x=>DANG.includes(x[0])).reduce((a,x)=>a+x[1],0),dk=R.find(x=>DANG.includes(x[0])),t=R[0],no=F.r[0][0]==='_altro'||t[1]<.35;
  const sh=R.slice(0,3).filter((x,i)=>!i||x[1]>=.04);if(d>=DT&&!sh.includes(dk))sh.push(dk);
  b+=`${d>=DT?`<div class="v k-bad"><b>Non toccarlo finché non sei sicuro</b>Potrebbe essere: ${PESCI[dk[0]][0].toLowerCase()}. ${PESCI[dk[0]][6]}</div>`:''}
  <div class="v k-${no?'na':'mid'}"><b>${no?'Non lo riconosco':t[1]>=.7?'Sembra: '+PESCI[t[0]][0].toLowerCase():'Può essere uno di questi'}</b>${no?'Prova una foto più vicina e di lato. Se resta il dubbio, rilascialo.':'Confronta con le foto. Se non sei sicuro, rilascialo e non mangiarlo.'}</div>
  ${sh.map(x=>`<button class="card" data-fish="${x[0]}"><img src="img/f/${x[0]}.jpg" alt=""><span><b>${PESCI[x[0]][0]}</b><span class="s">${PESCI[x[0]][1]}. ${PESCI[x[0]][2]}</span>${PESCI[x[0]][4]?`<br><span class="lab r">${KIND[PESCI[x[0]][4]]}</span>`:''}</span><b>${Math.round(x[1]*100)}%</b></button>`).join('')}
  <h3>Altra foto</h3>${pick()}`}
 app.innerHTML=`<h2>Che pesce è?</h2>${b}<button class="w" data-cat="1">Scegli guardando le foto</button>
 <div id="dl">${F.ok?'<p class="s">Riconoscimento salvato sul telefono: funziona anche senza rete.</p>':`<h3>Prima di partire</h3><p>Il riconoscimento pesa circa ${MB} MB. Scaricalo a casa con il wifi, poi funziona anche senza rete.</p><button class="w" data-a="dl">${F.dl||'Scarica adesso'}</button>`}</div>
 <p class="s">La foto resta sul telefono. ${PRECIS} Non decide se un pesce si può mangiare.</p>`;
 if(ph){paint();const cv=$('cv'),P=new Map();let d0=0;if(!F.r){cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);d0=0};cv.onpointerup=cv.onpointercancel=e=>{P.delete(e.pointerId);d0=0};
  cv.onpointermove=e=>{const a=P.get(e.pointerId);if(!a)return;const k=448/cv.clientWidth;P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1){ph.x-=(e.clientX-a[0])*k/ph.s;ph.y-=(e.clientY-a[1])*k/ph.s}else{const [p,q]=[...P.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d0)ph.z=Math.max(1,Math.min(5,ph.z*d/d0));d0=d;$('zo').value=ph.z}paint()};
  $('zo').oninput=e=>{ph.z=+e.target.value;paint()}}}
}
function paint(){const x=$('cv').getContext('2d'),{im}=ph,w=im.width,h=im.height,q=Math.min(w,h)/ph.z;ph.s=448/q;const f=(v,l)=>Math.max(q/2,Math.min(l-q/2,v));ph.x=f(ph.x,w);ph.y=f(ph.y,h);x.imageSmoothingQuality='high';x.drawImage(im,ph.x-q/2,ph.y-q/2,q,q,0,0,448,448)}
const small=async f=>{const b=await createImageBitmap(f,{imageOrientation:'from-image'}),k=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(b,0,0,c.width,c.height);b.close();return c};
document.addEventListener('change',async e=>{const f=e.target.type==='file'&&e.target.files[0];if(!f)return;S.ft={ok:S.ft.ok};
 try{const im=await small(f);ph={im,x:im.width/2,y:im.height/2,z:1}}catch{ph=null;S.ft.err='Questa foto non si apre. Provane un’altra.'}draw()});
const prog=n=>{const t=`Scarico… ${Math.round(n/1e6)} di ${MB} MB`,e=$('bz')||document.querySelector('[data-a=dl]');if(e)e.textContent=t;S.ft.dl=t};
async function rico(){const F=S.ft;if(F.busy)return;F.busy='Guardo la foto…';F.err='';draw();await new Promise(r=>setTimeout(r,60));
 try{await Rico.load(n=>{if(!F.ok)prog(n)});F.ok=true;const e=$('bz');if(e)e.textContent='Guardo la foto…';await new Promise(r=>setTimeout(r,60));F.r=await Rico.run($('cv'))}
 catch{F.err=navigator.onLine===false||!F.ok?'Serve la rete per scaricare il riconoscimento la prima volta. Intanto scegli guardando le foto.':'Il telefono non riesce ad analizzare la foto. Scegli guardando le foto.'}
 F.busy='';F.dl='';if(S.view==='foto')draw()}
async function dlr(){const F=S.ft;if(F.dl)return;prog(0);try{await Rico.download(prog);F.ok=true}catch{F.err='Scarico non riuscito. Riprova con il wifi.'}F.dl='';if(S.view==='foto')draw()}
const VIEWS={foto,pesce:sheet,cat:catalog};
function open_(v,o={}){S.back.push({view:S.view,fish:S.fish,y:scrollY});Object.assign(S,{view:v},o);draw();scrollTo(0,0)}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;
 if(b.id==='back'&&S.back.length){const o=S.back.pop();Object.assign(S,{view:o.view,fish:o.fish});$('hero').innerHTML='';delete $('hero').dataset.id;draw();scrollTo(0,o.y);return}
 if(D.foto){open_('foto');Rico.ready().then(v=>{if(v&&!S.ft.ok){S.ft.ok=true;if(S.view==='foto'&&!S.ft.busy)draw()}});return}
 if(D.cat){open_('cat');return}if(D.k){S.cat=D.k;draw();return}if(D.fish){open_('pesce',{fish:D.fish});return}
 if(b.id==='back'){stopDemo();$('hero').innerHTML='';delete $('hero').dataset.id;S.view='home';draw();scrollTo(0,0);return}
 if(b.id==='voice'){S.voice=!S.voice;LS.set('voice',S.voice);S.voice?say('Voce attiva.',true):window.speechSynthesis?.cancel();draw();return}
 if(D.tech||D.when||D.only||D.zone||D.tab){const sc=[...document.querySelectorAll('.chips')].map(x=>x.scrollLeft),y=scrollY;
  if(D.tech){S.tech=D.tech;S.tip=0;LS.set('tg',S.tech)}if(D.when)S.when=D.when;if(D.tab)S.tab=D.tab;
  if(D.only){S.only=S.only===D.only?'':D.only;if(S.only==='near'&&!S.pos)startGPS()}
  if(D.zone)S.zone=D.zone;draw();document.querySelectorAll('.chips').forEach((x,i)=>x.scrollLeft=sc[i]||0);if(D.zone)look(...ZONE[S.zone]);scrollTo(0,y);return}
 if(D.z){zoom(+D.z);return}
 if(D.cl){const Q=D.cl.split(',').map(i=>iso(SPOTS.find(s=>s.id==i).route.at(-1))),X=Q.map(q=>q[0]),Y=Q.map(q=>q[1]),{W,b}=size(),sp=Math.max(Math.max(...X)-Math.min(...X),Math.max(...Y)-Math.min(...Y),.004);look((Math.max(...X)+Math.min(...X))/2,(Math.max(...Y)+Math.min(...Y))/2,Math.max(S.z.k*1.5,Math.min(14,W*.6/(sp*b))));return}
 if(D.spot){Object.assign(S,{spot:SPOTS.find(s=>s.id==D.spot),view:'spot',tab:'when',step:0,watch:0,tip:0,stop:false,lastPhase:''});draw();scrollTo(0,0);if(S.pos)moved();return}
 if(D.del!=null){const L=LS.get('log',[]);L.splice(+D.del,1);LS.set('log',L);draw();return}
 const A={gps:startGPS,wx:load,demo,undemo(){stopDemo();draw()},watch(){S.watch=now();say('Partiti i venti minuti. Guarda il mare e resta in alto.');draw()},dry(){S.step=1;draw();say('Bene. Ora prepara l’attrezzatura.')},wet(){S.stop=true;draw();say('Vai via dagli scogli, verso l’alto. Non dare le spalle al mare.',true);scrollTo(0,0)},restart(){S.stop=false;S.step=0;S.watch=0;draw()},next(){S.step++;draw();const h=hourAt(data(S.spot),now());say(S.step===2&&S.tech==='float'&&h?drift(h.dir,h.wind,S.spot).t:$('c').querySelector('h2').textContent,true)},prev(){S.step--;draw()},tip(){S.tip++;draw();say(TIPS[S.tech][(S.tip-1)%TIPS[S.tech].length],true)},chk:check,rico,dl:dlr,save(){const x=check();if(!x)return;const sp=S.back.some(o=>o.view==='spot')&&S.spot,d=sp&&data(sp),t=d&&tideAt(d,now()),L=LS.get('log',[]);L.unshift({...x,w:`${S.demo?'Prova. ':''}${day(now())} ${hm(now())}${sp?', '+sp.name:''}${t?', marea che '+(t.up?'sale':'scende'):''}`});LS.set('log',L);$('res').innerHTML+='<p><b>Salvata.</b> La trovi in fondo alla pagina Pesci del posto.</p>'}};
 A[D.a]?.();
});
setInterval(()=>{if(S.view!=='spot'||S.tab!=='do'||S.stop||S.step||!S.watch)return;const l=S.watch+WAIT()-now(),t=$('tm');if(l>0&&t)t.textContent=mmss(l);else if(t){navigator.vibrate?.(400);say('Tempo finito. La roccia è rimasta asciutta?',true);draw()}},500);
let warned=0;setInterval(()=>{if(now()-(S.wx.at||0)>1800)load();if(S.view==='spot'&&S.tab==='do'){const l=data(S.spot)&&leaveBy(data(S.spot),S.spot,now());if(l&&l.t<now()+900&&Date.now()-warned>9e5){warned=Date.now();navigator.vibrate?.([400,200,400]);say('È ora di rientrare, '+l.why+'.',true);draw()}}},60000);
addEventListener('resize',()=>S.view==='home'?(clamp(),place()):S.tab==='go'&&nav());
if('serviceWorker'in navigator&&window.isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
draw();load();
}
