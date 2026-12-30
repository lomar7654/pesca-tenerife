// Bersagli e calcoli. I dati dei posti stanno in geo.js.
const TARGETS={
 float:{n:'Un po’ di tutto',f:'sarago, salpa, vieja, tanuta',max:70},
 mack:{n:'Sgombri',f:'sgombro e sugarello',max:50},
 pred:{n:'Predatori',f:'barracuda, pesce serra, ricciola',max:45},
 tuna:{n:'Tonnetti',f:'bonito, tonnetto striato, lampuga',max:15},
 bott:{n:'Orate e pagri',f:'orata, pagro, sama',max:35}};
const DIF=['','Accesso facile','Accesso medio','Accesso medio-alto','Accesso difficile'];
const R=Math.PI/180;
function dist(a,b){return Math.hypot((b[0]-a[0])*110800,(b[1]-a[1])*111320*Math.cos(a[0]*R))}
function bearing(a,b){return (Math.atan2((b[1]-a[1])*Math.cos(a[0]*R),b[0]-a[0])/R+360)%360}
const DIRS=['nord','nord-est','est','sud-est','sud','sud-ovest','ovest','nord-ovest'];
const card=d=>DIRS[Math.round(((d%360)+360)%360/45)%8];
// posizione sul percorso: metri che mancano, distanza dal percorso, prossimo punto
function onRoute(p,rt){
 let best={off:1e9};const k=111320*Math.cos(p[0]*R);
 for(let i=0;i<rt.length-1;i++){
  const a=rt[i],b=rt[i+1],bx=(b[1]-a[1])*k,by=(b[0]-a[0])*110800,px=(p[1]-a[1])*k,py=(p[0]-a[0])*110800;
  const t=Math.max(0,Math.min(1,(px*bx+py*by)/(bx*bx+by*by||1))),off=Math.hypot(px-t*bx,py-t*by);
  if(off<best.off-1e-6){let left=(1-t)*Math.hypot(bx,by);for(let j=i+1;j<rt.length-1;j++)left+=dist(rt[j],rt[j+1]);
   let n=i+1;while(n<rt.length-1&&dist(p,rt[n])<12)n++;best={off,left,next:rt[n],i}}
 }
 return best;
}
// fase automatica
function phase(p,s){
 const dP=dist(p,s.route[0]),dS=dist(p,s.route[s.route.length-1]),r=onRoute(p,s.route);
 if(dS<35)return 'spot';
 if(r.off<120||dP<150)return 'walk';
 return 'drive';
}
// giudizio prudente: soglie mie, non ufficiali
const isNight=(t,sun)=>!!sun&&(t<sun[0]-1500||t>sun[1]+1500);
function judge(h,s,sun){
 if(s.closed&&!h)return {k:'bad',t:'Sconsigliato andare',why:[s.closed]};
 if(!h||[h.wave,h.period,h.wind,h.gust].some(v=>v==null||isNaN(v)))return {k:'na',t:'Meteo non disponibile',why:['Non decidere con questa app: guarda AEMET.']};
 const no=s.closed?[s.closed]:[],mid=[],nt=isNight(h.t,sun),w=(s.strict?.8:1)-(nt?.2:0); // di notte limite d’onda più basso
 if(h.wave>w)no.push(`onda ${it(h.wave)} m`);else if(h.wave>w-.25)mid.push(`onda ${it(h.wave)} m`);
 if(h.period>=10&&h.wave>.5)no.push(`onda lunga, ${Math.round(h.period)} secondi`);
 if(h.gust>45)no.push(`raffiche ${Math.round(h.gust)} km/h`);else if(h.gust>32)mid.push(`raffiche ${Math.round(h.gust)} km/h`);
 if(h.wind>30)no.push(`vento ${Math.round(h.wind)} km/h`);
 if(nt)(s.strict||s.dif>2?no:mid).push(s.strict?'notte su costa molto esposta':s.dif>2?'notte con discesa ripida':'è notte');
 if(no.length)return {k:'bad',t:'Sconsigliato andare',why:no};
 if(mid.length)return {k:'mid',t:'Con molta attenzione',why:mid};
 return {k:'ok',t:'Previsione favorevole',why:[`onda ${it(h.wave)} m`,`raffiche ${Math.round(h.gust)} km/h`]};
}
const it=n=>n.toFixed(1).replace('.',',');
// deriva del galleggiante: solo vento e forma della costa
function drift(dir,wind,s){
 const to=(dir+180)%360,c=Math.cos((to-s.off)*R);
 if(wind<5)return {k:'fermo',to,t:'Vento quasi assente: il galleggiante resta vicino o segue la corrente.'};
 if(c>.45)return {k:'largo',to,t:`Il vento lo porta al largo, verso ${card(to)}. Lascia uscire filo piano piano.`};
 if(c<-.3)return {k:'riva',to,t:`Il vento lo riporta a riva, verso ${card(to)}. Cambia lato della punta o lancia più corto.`};
 return {k:'costa',to,t:`Il vento lo porta lungo la costa, verso ${card(to)}. Lancia dal lato opposto e recupera prima degli scogli.`};
}
function parse(m,f){
 const idx=new Map(f.hourly.time.map((t,i)=>[t,i])),H=[];
 m.hourly.time.forEach((t,i)=>{const j=idx.get(t);if(j==null)return;H.push({t,wave:m.hourly.wave_height[i],period:m.hourly.wave_period[i],sea:m.hourly.sea_level_height_msl[i],cur:m.hourly.ocean_current_velocity?.[i],wind:f.hourly.wind_speed_10m[j],gust:f.hourly.wind_gusts_10m[j],dir:f.hourly.wind_direction_10m[j]})});
 return {H,sun:f.daily.sunrise.map((r,i)=>[r,f.daily.sunset[i]])};
}
const hourAt=(d,t)=>d&&d.H.find(h=>Math.abs(h.t-t)<=1800);
const sunAt=(d,t)=>d&&d.sun.find(s=>t>s[0]-43200+(s[1]-s[0])/2&&t<=s[0]+43200+(s[1]-s[0])/2);
function tides(d){
 const o=[];for(let i=1;i<d.H.length-1;i++){const a=d.H[i-1].sea,b=d.H[i].sea,c=d.H[i+1].sea;if(a==null||b==null||c==null)continue;
  if((b>a&&b>=c)||(b<a&&b<=c)){const q=a-2*b+c,x=q?.5*(a-c)/q:0;o.push({t:d.H[i].t+x*3600,hi:b>a})}}
 return o;
}
function tideAt(d,t){const n=tides(d).find(x=>x.t>t);return n&&{up:n.hi,next:n}}
// prima ora sconsigliata per mare o vento nelle prossime 12 ore (il buio da solo non conta)
const rough=(h,s,su)=>judge(h,{...s,strict:0,dif:1,closed:''},su).k==='bad'||h.wave>(s.strict?.8:1);
function leaveBy(d,s,t){const b=d.H.find(h=>h.t>t-1800&&h.t<t+43200&&rough(h,s,sunAt(d,h.t)));return b?{t:b.t-1800,why:'prima che il mare o il vento peggiorino'}:null}
// Luna: giorni dalla luna nuova (ciclo medio, errore di qualche ora)
const SYN=29.530589;
function moon(t){const a=(((t-947182440)/86400)%SYN+SYN)%SYN,n=['luna nuova','luna crescente','primo quarto','gibbosa crescente','luna piena','gibbosa calante','ultimo quarto','luna calante'][Math.round(a/SYN*8)%8];
 return {age:a,name:n,light:Math.round((1-Math.cos(2*Math.PI*a/SYN))*50)}}
// Stima di pesca: % di partenza per posto e pesce, corretta dai fattori. Pesi scelti da noi, non misurati su catture.
const rnd=p=>p<10?Math.max(1,Math.round(p)):Math.min(75,Math.round(p/5)*5);
function score(d,s,tg,h){
 const b=s.base[tg];if(!b||!h)return null;const F=[],add=(n,v)=>n&&v&&F.push([n,v]),i=d.H.findIndex(x=>x.t===h.t),su=sunAt(d,h.t),fl=tg==='float';
 if(su){const q=Math.min(Math.abs(h.t-su[0]),Math.abs(h.t-su[1]))/3600,nt=isNight(h.t,su);
  if(q<=1.5)add('luce bassa di alba o tramonto',tg==='tuna'||tg==='pred'?.5:.4);
  else if(nt){const n={float:['notte, buona per il sarago',.1],mack:['notte, sgombri vicino a riva',.3],pred:['notte, artificiale poco visibile',-.3],tuna:['notte, i tonnetti cacciano a vista',-1],bott:['notte, i pesci di fondo si avvicinano',.3]}[tg];add(...n)}
  else if(q>3)add('sole alto',tg==='tuna'?-.15:-.3)}
 const p=d.H[i-1]?.sea,n=d.H[i+1]?.sea;
 if(p!=null&&n!=null&&h.sea!=null){const v=Math.abs(n-p)/2;add(v>.2?'marea in movimento':v<.09?'marea quasi ferma':'',v>.2?.2:-.2);
  if((fl||tg==='bott')&&s.depth[0]<=6){const y=d.H.slice(Math.max(0,i-12),i+13).map(x=>x.sea).filter(x=>x!=null),lo=Math.min(...y),k=(h.sea-lo)/((Math.max(...y)-lo)||1);add(k>.6?'acqua alta sugli scogli':k<.25?'acqua bassa':'',k>.6?.15:-.2)}}
 if(h.wave!=null&&tg!=='tuna')add(h.wave>=.4&&h.wave<=.9?'acqua un po’ mossa':h.wave<.25?'mare troppo piatto':'',h.wave>=.4?.1:-.1);
 if(h.wind!=null){if(h.wind>25)add('vento forte',-.25);if(h.dir!=null&&fl){const k=drift(h.dir,h.wind,s).k;add(k==='riva'?'galleggiante spinto a riva':k==='largo'?'galleggiante spinto al largo':'',k==='riva'?-.3:.1)}
  if(h.dir!=null&&!fl&&h.wind>15){const c=Math.cos((h.dir-s.off)*R);add(c>.5?'vento in faccia, lanci corti':c<-.5?'vento alle spalle, lanci lunghi':'',c>.5?-.25:.15)}}
 if(h.cur!=null){const big=tg==='tuna'||tg==='pred';add(h.cur>2.5?'corrente molto forte':h.cur>=(big?.7:.4)?'corrente che porta cibo':'',h.cur>2.5?-.15:big?.15:.05)}
 const m=new Date(h.t*1000).getUTCMonth()+1;
 if(tg==='pred')add(m>=8&&m<=11?'stagione buona':m<=4?'stagione meno buona':'',m<=4?-.2:.3);
 if(tg==='tuna')add(m>=6&&m<=10?'stagione buona per i tonnetti':m===12||m<=3?'fuori stagione per i tonnetti':'',m>=6&&m<=10?.5:-.5);
 const a=moon(h.t).age,dm=Math.min(a,SYN-a,Math.abs(a-SYN/2));add(dm<=2?'luna piena o nuova (pesa poco)':dm>=5.4?'luna al quarto (pesa poco)':'',dm<=2?.05:-.05);
 const L=Math.log(b/(100-b))+F.reduce((x,y)=>x+y[1],0),raw=100/(1+Math.exp(-L));return {pct:rnd(raw),raw,F};
}
// tutte le ore, giorno e notte, giorno per giorno (ora delle Canarie: d’inverno uguale a UTC, d’estate +1)
const DK=new Intl.DateTimeFormat('en-CA',{timeZone:'Atlantic/Canary'});
function plan(d,s,tech,now){
 const G=new Map();for(const h of d.H){if(h.t<=now-1800)continue;const su=sunAt(d,h.t);if(!su)continue;const k=DK.format(h.t*1000);if(!G.has(k))G.set(k,{su:d.sun.find(x=>DK.format(x[0]*1000)===k)||su,hours:[]});
  G.get(k).hours.push({h,night:isNight(h.t,su),v:judge(h,s,su),p:score(d,s,tech,h)})}
 return [...G.values()];
}
// migliore blocco di 2 ore: prima la sicurezza, poi la stima
function windows(d,s,tech,now,till=1e12){
 const o=[];const H=plan(d,s,tech,now).flatMap(g=>g.hours);for(let i=0;i<H.length-2;i++){const w=H.slice(i,i+3);if(w[2].h.t>till)break;
  if(w.some(x=>x.v.k==='bad'||x.v.k==='na'||!x.p))continue;const mid=w.some(x=>x.v.k==='mid'),pct=rnd(w.reduce((a,x)=>a+x.p.raw,0)/3);
  o.push({a:w[0].h.t,b:w[2].h.t,night:w[1].night,k:mid?'mid':'ok',pct,q:w.reduce((a,x)=>a+x.p.raw,0)/3*(w.some(x=>x.v.why.some(y=>y!=='è notte')&&x.v.k==='mid')?.75:mid?.9:1)})}
 return o.sort((x,y)=>y.q-x.q||x.a-y.a)[0];
}
if(typeof module!=='undefined')module.exports={TARGETS,rnd,dist,bearing,onRoute,phase,judge,drift,parse,tides,tideAt,leaveBy,windows,sunAt,hourAt,card,moon,score,plan,isNight};
