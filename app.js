/* =====================================================================
   NRCC PRODUCTION DASHBOARD — APP (engine, tabs, detail panel)
   Settings live in settings.js
   ===================================================================== */
const $=s=>document.querySelector(s);
const D={all:new Set(),ready:false,byDate:{},rep:new Set(),fields:{},fieldList:[],min:null,max:null,lo:null,hi:null,imp:null};
const P={mode:'day',end:null,from:null,tab:'overview',fx:null};
let T=THEMES[DEFAULT_THEME],themeKey=DEFAULT_THEME;

/* ---------------- theme ---------------- */
function sget(k){try{return localStorage.getItem(k)}catch(e){return null}}
function sset(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function applyTheme(key){
  if(!THEMES[key])key=DEFAULT_THEME;themeKey=key;T=THEMES[key];
  const r=document.documentElement.style;
  for(const k in T.v)r.setProperty('--'+k,T.v[k]);
  T.series.forEach((c,i)=>r.setProperty('--c'+(i+1),c));
  r.setProperty('color-scheme',T.v.bg>'#888888'?'light':'dark');
  document.querySelectorAll('.tswatch').forEach(s=>s.classList.toggle('on',s.dataset.k===key));
  sset('prod_theme',key);
  if(D.ready){renderView();if(DR.open)openDrill(DR.id);}
}
function buildSwatches(){
  const c=$('#swatches');
  c.innerHTML=Object.keys(THEMES).map(k=>{const t=THEMES[k];return `<button class="tswatch ${k===themeKey?'on':''}" data-k="${k}"><div class="tsw-dots">${t.dots.map(d=>`<div class="tsw-dot" style="background:${d}"></div>`).join('')}</div><div><div class="tsw-name">${t.name}</div><div class="tsw-desc">${t.desc}</div></div></button>`;}).join('');
  c.querySelectorAll('.tswatch').forEach(el=>el.onclick=()=>applyTheme(el.dataset.k));
}

/* ---------------- engine ---------------- */
const G=(d,f)=>{const r=D.byDate[d];return r&&r[f]!=null?r[f]:null;};
function addDays(d,n){const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);}
function daysBetween(a,b){return Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/864e5);}
function datesIn(a,b){const o=[];for(let d=a;d<=b;d=addDays(d,1))o.push(d);return o;}
function repIn(a,b){return datesIn(a,b).filter(d=>D.rep.has(d));}
function monthEnd(d){return new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7),0)).toISOString().slice(0,10);}
function def(id){
  if(METRICS[id])return METRICS[id];
  const f=D.fields[id];if(!f)return null;
  return{label:f.label,unit:f.unit,type:(f.kind==='reported'||f.kind==='setting')?'last':'sum',f:[id]};
}
function day(id,d){
  const m=def(id);if(!m)return null;
  if(m.type==='sum'||m.type==='last'){let any=false,s=0;m.f.forEach(f=>{const v=G(d,f);if(v!=null){any=true;s+=v;}});
    if(!any&&m.type==='sum'&&D.rep.has(d))return 0;return any?s:null;}
  if(m.type==='expr')return m.fn(f=>G(d,f));
  if(m.type==='ratio'){const n=day(m.num,d),q=day(m.den,d);return(n!=null&&q>0)?n/q*m.scale:null;}
  return null;
}
function agg(id,a,b){
  const m=def(id);if(!m)return null;const ds=repIn(a,b);if(!ds.length)return null;
  if(m.type==='last'){for(let i=ds.length-1;i>=0;i--){const v=day(id,ds[i]);if(v!=null)return v;}return null;}
  if(m.type==='ratio'){const n=agg(m.num,a,b),q=agg(m.den,a,b);return(n!=null&&q>0)?n/q*m.scale:null;}
  let any=false,s=0;ds.forEach(d=>{const v=day(id,d);if(v!=null){any=true;s+=v;}});return any?s:null;
}
function lastRun(id,before){for(let d=addDays(before,-1);d>=D.min;d=addDays(d,-1)){if((day(id,d)||0)>0)return d;}return null;}
function avail(hid,a,b){const n=repIn(a,b).length;const h=agg(hid,a,b);return n&&h!=null?Math.min(100,h/(n*24)*100):null;}

/* ---------------- periods ---------------- */
function weekStart(d){return addDays(d,-new Date(d+'T12:00:00Z').getUTCDay());}
function range(){const e=P.end;switch(P.mode){
  case 'day':return[e,e];case 'week':return[weekStart(e),e];
  case 'month':return[e.slice(0,8)+'01',e];case 'year':return[e.slice(0,5)+'01-01',e];
  default:return[P.from&&P.from<=e?P.from:e,e];}}
function prevRange(){const[a,b]=range();
  if(P.mode==='month'){const pe=addDays(a,-1);const pm=pe.slice(0,8)+'01';const want=pm.slice(0,8)+b.slice(8,10);return[pm,want<pe?want:pe];}
  if(P.mode==='year'){const y=+a.slice(0,4)-1;return[`${y}-01-01`,`${y}${b.slice(4)}`];}
  if(P.mode==='week'){return[addDays(a,-7),addDays(b,-7)];}
  const n=daysBetween(a,b)+1;return[addDays(a,-n),addDays(a,-1)];}
/* Charts show exactly the selected period; a single day gets up to 30 days of context. Never before the first day on file. */
function chartWindow(){const[a,b]=range();let s=P.mode==='day'?addDays(b,-29):a;if(D.min&&s<D.min)s=D.min;if(s>b)s=b;return[s,b];}
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
function dShort(d){return `${+d.slice(8,10)} ${MON[+d.slice(5,7)-1]}`;}
function dLong(d){return new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});}
function periodName(){const[a,b]=range();switch(P.mode){
  case 'day':return dLong(b);case 'week':return `Week ${dShort(a)} – ${dShort(b)} ${b.slice(0,4)}`;
  case 'month':return `${MONL[+b.slice(5,7)-1]} ${b.slice(0,4)}`+(b<monthEnd(b)?` to ${dShort(b)}`:'');
  case 'year':return `${b.slice(0,4)} to ${dShort(b)}`;default:return `${dShort(a)} – ${dShort(b)} ${b.slice(0,4)}`;}}
function prevName(){return{day:'previous day',week:'same days last week',month:'same days last month',year:'same period last year',custom:'previous period'}[P.mode];}

/* ---------------- formatting ---------------- */
function fmt(v,dp=0){if(v==null||!isFinite(v))return '–';return v.toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp});}
function dpOf(id){const m=def(id);if(!m)return 0;if(m.dp!=null)return m.dp;return m.unit==='h'?1:0;}
function fv(id,v){return fmt(v,dpOf(id));}
function fh(v){return v==null?'–':fmt(v,Math.abs(v-Math.round(v))<.05?0:1);}
function pct(a,b){return(a==null||b==null||!b)?null:(a-b)/Math.abs(b)*100;}
function chg(p,lower){if(p==null)return '<span class="dc">–</span>';const good=lower?p<0:p>0;const c=Math.abs(p)<.5?'dc':(good?'up':'dn');return `<span class="${c}">${p>0?'▲':p<0?'▼':''} ${fmt(Math.abs(p),1)}%</span>`;}
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

/* ---------------- building blocks ---------------- */
function spark(id){
  const[a,b]=chartWindow();const ds=datesIn(a,b);const vals=ds.map(d=>D.rep.has(d)?day(id,d):null);
  const pts=vals.map((v,i)=>[i,v]).filter(p=>p[1]!=null);if(pts.length<2)return '<div style="height:31px"></div>';
  const W=200,H=24,ys=pts.map(p=>p[1]);const x1=ds.length-1,y0=Math.min(...ys),y1=Math.max(...ys);
  const X=x=>x/(x1||1)*(W-4)+2,Y=y=>H-3-(y-y0)/((y1-y0)||1)*(H-6);
  const path=pts.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(' ');const l=pts[pts.length-1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" fill="none" stroke="var(--accent)" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><circle cx="${X(l[0])}" cy="${Y(l[1])}" r="2.2" fill="var(--accent)"/></svg>`;
}
function vsPrev(id){const[a,b]=range(),[pa,pb]=prevRange();const m=def(id);return `${chg(pct(agg(id,a,b),agg(id,pa,pb)),m&&m.lower)} <span class="dc">vs ${prevName()}</span>`;}
function cmpTxt(id){const[a,b]=range(),[pa,pb]=prevRange();const m=def(id);const v=agg(id,a,b),pv=agg(id,pa,pb);
  if(pv==null){
    if(m&&m.type==='ratio'){const vals=repIn(a,b).map(d=>day(id,d)).filter(x=>x!=null);if(vals.length>1)return `<span class="dc">daily range ${fv(id,Math.min(...vals))} – ${fv(id,Math.max(...vals))}</span>`;}
    if(m&&m.type==='last')return '<span class="dc">closing value</span>';
    return '';}
  if(!v&&!pv)return `<span class="dc">idle, same as ${prevName()}</span>`;
  if(!pv&&v)return `<span class="up">▲ restarted</span> <span class="dc">vs ${prevName()}</span>`;
  return `${chg(pct(v,pv),m&&m.lower)} <span class="dc">vs ${P.mode==='day'?'prev day':prevName()}</span>`;}
function perDay(id){const[a,b]=range();const n=repIn(a,b).length;const v=agg(id,a,b);return n>1&&v!=null?`<span class="dc">${fmt(v/n)} ${esc(def(id).unit)}/day</span>`:'';}
function joinSub(...parts){return parts.filter(Boolean).join(' <span class="dc">·</span> ');}
const BADGE={ok:'✅',warn:'⚠️',crit:'🔴'};
function cnt(v,dp,txt){return (v==null||!isFinite(v))?txt:`<span class="cnt" data-v="${v}" data-dp="${dp}">${txt}</span>`;}
/* tile(id,{label,sub,cls,spark,drill,text,unit,bar}) */
function tile(id,o={}){
  const[a,b]=range();const m=def(id)||{};const v=agg(id,a,b);
  const sub=o.sub!==undefined?o.sub:(m.type==='sum'||m.type==='expr'?joinSub(perDay(id),cmpTxt(id)):cmpTxt(id));
  const bar=o.bar!=null?`<div class="kbar ${o.bar<80?'c':o.bar<95?'w':''}"><i style="width:${Math.max(0,Math.min(100,o.bar))}%"></i></div>`:'';
  const txt=o.text!=null?o.text:fv(id,v);
  const cv=o.text!=null?o.cv:v, cdp=o.text!=null?(o.cdp??1):dpOf(id);
  const corner=o.badge&&BADGE[o.badge]?`<span class="kbadge" title="${o.badge}">${BADGE[o.badge]}</span>`:'<span class="k-more" aria-hidden="true">↗</span>';
  return `<button class="kc ${o.cls||'info'}" data-drill="${o.drill||id}" title="Open details"><div class="k-lbl">${esc(o.label||m.label)}</div>${corner}
    <div class="k-val ${(o.text!=null?parseFloat(String(txt).replace(/,/g,''))>0:v>0)?'':'zero'}">${cnt(cv,cdp,txt)}<span class="k-u">${esc(o.unit!=null?o.unit:m.unit||'')}</span></div>
    <div class="k-sub">${sub}</div>${bar}${o.spark?spark(id):''}</button>`;
}
function stockSub(id){const[a]=range();const v=agg(id,...range());const prev=D.min<a?agg(id,D.min,addDays(a,-1)):null;
  const d=v!=null&&prev!=null?v-prev:null;
  return d==null?'<span class="dc">closing stock</span>':(Math.abs(d)<.5?'<span class="dc">no change</span>':`<span class="${d>=0?'up':'dn'}">${d>=0?'▲':'▼'} ${fmt(Math.abs(d))} t</span> <span class="dc">${P.mode==='day'?'since previous day':'in period'}</span>`);}
function equipCard(e){
  const[a,b]=range();const out=agg(e.out,a,b),h=agg(e.h,a,b),av=avail(e.h,a,b),rate=agg(e.rate,a,b);
  const hEnd=day(e.h,b);const st=hEnd==null?'off':hEnd>=23.5?'run':hEnd>0?'part':'off';
  const lr=st==='off'?lastRun(e.h,addDays(b,1)):null;const pill={run:'RUN',part:'PART DAY',off:'STOPPED'}[st];
  const x=e.extra?agg(e.extra[0],a,b):null;
  return `<button class="eq ${st}" data-drill="${e.out}" title="Open details"><div class="eq-h"><span class="eq-id">${e.id}</span><span class="pill ${st}">${pill}</span></div>
    <div class="eq-m"><div><div class="eq-v">${cnt(out,0,fmt(out))}<small>t</small></div><div class="eq-hr">${fh(h)} h run${P.mode==='day'?'':' in period'}</div></div>${ring(av)}</div>
    <div class="eq-s"><span class="eq-sl">RATE</span><span class="eq-sv">${rate==null?'–':fmt(rate,1)+' t/h'}</span></div>
    <div class="eq-s"><span class="eq-sl">${e.extra?'HEAT':'LAST RUN'}</span><span class="eq-sv">${e.extra?(x==null?'–':fmt(x)+' '+e.extra[1]):(st==='off'?(lr?dShort(lr):'–'):'running')}</span></div></button>`;
}
function ring(p){const v=p==null?0:Math.max(0,Math.min(100,p));const r=17,c=2*Math.PI*r;const col=p==null||p===0?'var(--faint)':p>=99?'var(--green)':p>=90?'var(--amber)':'var(--red)';
  return `<div class="ring" title="Availability ${p==null?'–':fmt(p,1)+'%'}"><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="${r}" fill="none" stroke="var(--border)" stroke-width="4"/><circle cx="21" cy="21" r="${r}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(v/100*c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 21 21)"/></svg><span><em>${p==null?'–':Math.round(p)}<i>%</i></em></span></div>`;}
function card(title,tag,body){return `<div class="card"><div class="ch"><div class="ct">${title}</div><div class="ctag">${tag||''}</div></div>${body}</div>`;}
function legend(items){return `<div class="lgd">${items.map(([l,c])=>`<span><i style="background:${c}"></i>${esc(l)}</span>`).join('')}</div>`;}
const sc=i=>T.series[i%T.series.length];

/* ---------------- charts ---------------- */
let CH=[];const chartQ=[];
function chartBox(id,cls){return `<div class="cbox ${cls||''}"><canvas id="${id}" role="img"></canvas></div>`;}
function queueChart(s){chartQ.push(s);}
function buckets(a,b){const n=daysBetween(a,b)+1;const cross=a.slice(0,7)!==b.slice(0,7);
  if(n<=62)return datesIn(a,b).map((d,i)=>{const dd=+d.slice(8,10);const full=n<=10||(cross&&(i===0||dd===1));return{lab:full?`${dd} ${MON[+d.slice(5,7)-1]}`:String(dd),a:d,b:d,day:d};});
  const out=[];let s=a;while(s<=b){const me=monthEnd(s);const e=me<b?me:b;out.push({lab:MON[+s.slice(5,7)-1]+(a.slice(0,4)!==b.slice(0,4)?' '+s.slice(2,4):''),a:s,b:e});s=addDays(e,1);}return out;}
function drawCharts(keep){
  if(!keep){CH.forEach(c=>c.destroy());CH=[];}
  if(!window.Chart){chartQ.length=0;return;}
  Chart.defaults.font.family="'Spline Sans Mono',monospace";Chart.defaults.font.size=11;
  const[pa,pb]=range();
  chartQ.splice(0).forEach(s=>{
    const el=document.getElementById(s.el);if(!el)return;
    const[a,b]=chartWindow();const bk=buckets(a,b);const inP=k=>k.b>=pa&&k.a<=pb;
    const ds=s.series.map(se=>{
      const data=bk.map(k=>{const v=k.day?(D.rep.has(k.day)?day(se.m,k.day):null):agg(se.m,k.a,k.b);return v==null?null:+v.toFixed(Math.max(dpOf(se.m),0));});
      const c=sc(se.c);
      if(s.type==='line')return{label:se.label,data,borderColor:c,backgroundColor:c,borderWidth:2,tension:0,spanGaps:true,pointRadius:bk.map(k=>k.day===pb?4:0),pointBackgroundColor:c,pointBorderColor:T.v.surface,pointBorderWidth:2};
      return{label:se.label,data,backgroundColor:bk.map(k=>inP(k)?c:c+'55'),borderColor:T.v.surface,borderWidth:s.stacked?{top:2}:0,borderRadius:3,borderSkipped:false,maxBarThickness:20,categoryPercentage:.8,barPercentage:.9};
    });
    if(s.avg){const v=agg(s.series[0].m,pa,pb);if(v!=null)ds.push({type:'line',label:'Period average',data:bk.map(()=>+v.toFixed(0)),borderColor:T.v.faint,borderWidth:1.2,pointRadius:0,pointHoverRadius:0});}
    let yo={};if(s.type==='line'){const vals=ds[0].data.filter(x=>x!=null);if(vals.length){const lo=Math.min(...vals),hi=Math.max(...vals),mid=(lo+hi)/2,h=Math.max((hi-lo)/2*1.3,Math.abs(mid)*.04,1);yo={suggestedMin:Math.floor(mid-h),suggestedMax:Math.ceil(mid+h)};}}
    CH.push(new Chart(el,{type:s.type,data:{labels:bk.map(k=>k.lab),datasets:ds},options:{responsive:true,maintainAspectRatio:false,animation:{duration:300},
      interaction:{mode:'index',intersect:false},
      onClick:(e,els)=>{if(!els.length)return;const k=bk[els[0].index];closeDrill();if(k.day){if(D.rep.has(k.day)){P.end=k.day;P.mode='day';go();}}else{P.mode='month';P.end=k.b;go();}},
      plugins:{legend:{display:false},tooltip:{backgroundColor:T.v.text,titleColor:T.v.bg,bodyColor:T.v.bg,padding:9,cornerRadius:8,boxWidth:8,boxHeight:8,usePointStyle:true,
        callbacks:{title:it=>{const k=bk[it[0].dataIndex];return k.day?dLong(k.day):`${k.lab} (${dShort(k.a)} – ${dShort(k.b)})`;},label:it=>` ${it.dataset.label}: ${fmt(it.parsed.y,dpOf((s.series[it.datasetIndex]||s.series[0]).m))}`}}},
      scales:{x:{stacked:!!s.stacked,grid:{display:false},border:{color:T.grid},ticks:{color:T.tick,maxRotation:0,autoSkipPadding:8}},
              y:{stacked:!!s.stacked,beginAtZero:s.type!=='line',grid:{color:T.grid},border:{display:false},ticks:{color:T.tick,callback:v=>fmt(v)},...yo}}}}));
  });
}

/* ---------------- alerts strip ---------------- */
function alerts(){
  const[a,b]=range();const days=repIn(a,b);const n=days.length;const out=[];if(!n)return out;
  const down=(hid,name,crit)=>{const h=agg(hid,a,b);if(h==null)return;const lost=n*24-h;
    if(h<=0){const lr=lastRun(hid,a);out.push({lv:crit?'crit':'info',t:`<b>${name} not running</b>${lr?' · last ran '+dShort(lr):''}`});}
    else if(lost>0.5){const dd=days.filter(d=>(day(hid,d)||0)<23.5);out.push({lv:'warn',t:`<b>${name} down ${fh(lost)} h</b> · ${dd.length<=3?dd.map(dShort).join(', '):dd.length+' days'}`});}};
  down('k1_h','Kiln 1',true);down('k2_h','Kiln 2',false);
  const[pa,pb]=prevRange();const hv=agg('k1_heat',a,b),hp=agg('k1_heat',pa,pb);const hpct=pct(hv,hp);
  if(hpct!=null&&hpct>3)out.push({lv:'warn',t:`<b>Kiln 1 heat ${fmt(hv)} kcal/kg</b> · ${fmt(hpct,1)}% above ${prevName()}`});
  if(hpct!=null&&hpct<-3)out.push({lv:'good',t:`<b>Kiln 1 heat ${fmt(hv)} kcal/kg</b> · ${fmt(-hpct,1)}% better than ${prevName()}`});
  const rj=agg('k2_rej',a,b);if(rj>0)out.push({lv:'warn',t:`<b>${fmt(rj)} t white clinker rejected</b>`});
  const mm=days.filter(d=>{const t=G(d,'kiln1_hfo_t'),k=G(d,'kiln1_hfo_kiln_t'),p=G(d,'kiln1_hfo_pc_t');return t!=null&&k!=null&&p!=null&&Math.abs(t-k-p)>=.5;});
  if(mm.length)out.push({lv:'info',t:`<b>HFO figures disagree</b> · kiln 1 total ≠ burner + precalciner on ${mm.length===1?dShort(mm[0]):mm.length+' days'}`});
  if(!out.some(x=>x.lv==='crit'||x.lv==='warn'))out.unshift({lv:'good',t:'<b>Kiln 1 ran full time</b> · no rejected clinker'});
  if(D.min&&a<D.min)out.unshift({lv:'info',t:`<b>Data on file starts ${dShort(D.min)} ${D.min.slice(0,4)}</b> · figures cover ${n} day${n===1?'':'s'} of this period`});
  return out;
}

/* ---------------- tabs ---------------- */
function vOverview(){
  const[a,b]=range();const n=repIn(a,b).length;const k1a=avail('k1_h',a,b),k2a=avail('k2_h',a,b);
  const[pa,pb]=prevRange();const hp=pct(agg('k1_heat',a,b),agg('k1_heat',pa,pb));
  const avCls=v=>v==null||v===0?'mute':v>=99?'ok':v>=90?'warn':'crit';
  queueChart({el:'ch_clk',type:'bar',series:[{m:'k1',label:'Kiln 1',c:0},{m:'k2',label:'Kiln 2',c:1}]});
  queueChart({el:'ch_cem',type:'bar',stacked:true,series:[{m:'cem_grey',label:'Grey',c:0},{m:'cem_white',label:'White',c:1}]});
  return `${headline()}<div class="ks">
    ${tile('k1',{cls:'info',spark:true})}
    ${tile('k2',{label:'White clinker · kiln 2',cls:'bl',spark:true,sub:joinSub((agg('k2_rej',a,b)||0)>0?`<span class="dc">+ ${fmt(agg('k2_rej',a,b))} t rejected</span>`:'',cmpTxt('k2'))})}
    ${tile('cem',{cls:'c3',sub:`<span class="dc">grey ${fmt(agg('cem_grey',a,b))} · white ${fmt(agg('cem_white',a,b))}</span>`,spark:true})}
    ${tile('disp',{cls:'ok',spark:true})}
    ${tile('k1_heat',{cls:hp==null?'info':hp>3?'warn':hp<-1?'ok':'info',badge:hp==null?null:hp>3?'warn':'ok',spark:true})}
    ${tile('hfo',{cls:'mute',spark:true})}
  </div>
  <div class="ks compact">
    ${tile('rm1',{cls:'info'})}
    ${tile('rm2',{cls:'bl'})}
    ${tile('k1_h',{label:'Kiln 1 availability',text:k1a==null?'–':fmt(k1a,1),cv:k1a,unit:'%',cls:avCls(k1a),badge:k1a==null?null:k1a>=99?'ok':k1a>=80?'warn':'crit',sub:`<span class="dc">${fh(agg('k1_h',a,b))} of ${n*24} h · ${fmt(agg('k1_tph',a,b),1)} t/h</span>`,bar:k1a})}
    ${tile('k2_h',{label:'Kiln 2 availability',text:k2a==null?'–':fmt(k2a,1),cv:k2a,unit:'%',cls:avCls(k2a),sub:`<span class="dc">${fh(agg('k2_h',a,b))} of ${n*24} h</span>`,bar:k2a})}
    ${tile('s_opc',{cls:'info',sub:stockSub('s_opc')})}
    ${tile('s_wcl',{cls:'bl',sub:stockSub('s_wcl')})}
  </div>
  ${insights()}
  ${card('⚙️ Plant equipment',`${periodName()} · click a card for details`,`<div class="fleet">${EQUIP.map(equipCard).join('')}</div>`)}
  <div class="g2">
    ${card('📈 Clinker production',legend([['Kiln 1 grey',sc(0)],['Kiln 2 white',sc(1)]]),chartBox('ch_clk','xs'))}
    ${card('🏭 Cement production',legend([['Grey',sc(0)],['White',sc(1)]]),chartBox('ch_cem','xs'))}
  </div>`;
}

function headline(){
  const[a,b]=range();const n=repIn(a,b).length;const one=P.mode==='day';
  const k1=agg('k1',a,b),k1h=agg('k1_h',a,b),k2=agg('k2',a,b),k2h=agg('k2_h',a,b),cem=agg('cem',a,b),disp=agg('disp',a,b);
  const k1a=avail('k1_h',a,b);
  const p1=k1h>0?`Kiln 1 made <b>${fmt(k1)} t</b> ${one?`in ${fh(k1h)} h at ${fmt(agg('k1_tph',a,b),1)} t/h`:`at ${fmt(k1a,1)}% availability`}`:'Kiln 1 <b class="dn">did not run</b>';
  const lr=lastRun('k2_h',a);
  const rj=agg('k2_rej',a,b)||0;const p2=k2h>0?`kiln 2 <b>${fmt(k2)} t</b> good white clinker${rj>0?` + <b>${fmt(rj)} t</b> rejected`:''}`:`kiln 2 <b>off</b>${lr?` (last ran ${dShort(lr)})`:''}`;
  const chips=alerts().map(x=>`<div class="chip ${x.lv}"><i></i><span>${x.t}</span></div>`).join('');
  return `<div class="brief"><div class="brief-t">${p1}, ${p2}. <span>${cem>0?`<b>${fmt(cem)} t</b> cement ground`:'No cement ground'}, <b>${fmt(disp||0)} t</b> clinker dispatched${one?'':` over ${n} days`}.</span></div><div class="alerts in">${chips}</div></div>`;
}
function insights(){
  const[wa,wb]=chartWindow();const ds=repIn(wa,wb);if(ds.length<2)return '';
  const best=(id,lowest)=>{let bd=null,bv=null;ds.forEach(d=>{const v=day(id,d);if(v==null||v<=0)return;if(bv==null||(lowest?v<bv:v>bv)){bv=v;bd=d;}});return[bd,bv];};
  const[k1d,k1v]=best('k1'),[hd,hv]=best('k1_heat',true),[dd,dv]=best('disp'),[cd,cv]=best('cem');
  let streak=0;for(let i=ds.length-1;i>=0;i--){if((day('k1_h',ds[i])||0)>=23.5)streak++;else break;}
  const stops=ds.filter(d=>{const h=day('k1_h',d);return h!=null&&h<23.5;}).length;
  const span=P.mode==='day'?(wa===addDays(wb,-29)?'last 30 days':`since ${dShort(wa)}`):periodName();
  const box=(l,v,u,d,cls)=>`<div class="ins ${cls||''}" ${d?`data-day="${d}" role="button" tabindex="0"`:''}><div class="il">${l}</div><div class="iv">${v}<small>${u}</small></div><div class="id">${d?dLong(d):span}</div></div>`;
  return `<div class="insight">
    ${box('Best kiln 1 day',fmt(k1v),' t',k1d,'hi')}
    ${box('Lowest kiln 1 heat',fmt(hv),' kcal/kg',hd)}
    ${box('Top dispatch day',fmt(dv),' t',dd)}
    ${box('Top cement day',fmt(cv),' t',cd)}
    <div class="ins streak"><div class="il">Kiln 1 full-day run streak</div><div class="iv">${streak}<small> days</small></div><div class="id">${stops?`${stops} day${stops>1?'s':''} with a stop in ${span}`:`no stops in ${span}`}</div></div>
  </div>`;
}
function kilnPanel(k){
  const[a,b]=range();const n=repIn(a,b).length;
  const K=k===1?{c:'k1',h:'k1_h',r:'k1_tph',heat:'k1_heat',rm:'k1_rm',fac:'k1_fac'}:{c:'k2_all',h:'k2_h',r:'k2_tph',heat:'k2_heat',rm:'k2_rm',fac:'k2_fac'};
  const av=avail(K.h,a,b);
  const parts=k===1?[['OPC clinker','kiln1_clinker_opc_t'],['SRC clinker','kiln1_clinker_src_t'],['CSA clinker','kiln1_clinker_csa_t'],['OWC clinker','kiln1_clinker_owc_t']]
                   :[['White CEM I clinker','kiln2_clinker_wcem1_t'],['White CEM II clinker','kiln2_clinker_wcem2_t'],['Rejected','kiln2_clinker_rejected_t']];
  const tot=agg(K.c,a,b)||0;
  const rows=parts.map(([l,f])=>{const v=agg(f,a,b)||0;return `<tr class="click" data-drill="${f}"><td>${l}</td><td><b>${fmt(v)}</b> t</td><td>${tot?fmt(v/tot*100,1)+'%':'–'}<span class="sharebar"><i style="width:${tot?v/tot*100:0}%"></i></span></td></tr>`;}).join('');
  const fuel=(k===1?[['HFO total','hfo1','t'],['· burner','hfo1_k','t'],['· precalciner','hfo1_pc','t'],['Diesel','dsl1','L'],['Carbon black','cb','t'],['RDF','rdf','t']]:[['HFO','hfo2','t'],['Diesel','dsl2','L']])
    .map(([l,m,u])=>{const v=agg(m,a,b);return `<tr class="click" data-drill="${m}"><td>${l}</td><td><b>${fv(m,v)}</b> ${u}</td><td>${n&&v!=null?fmt(v/n,1)+' '+u+'/day':'–'}</td></tr>`;}).join('');
  return card(`🔥 Kiln ${k} · ${k===1?'grey clinker':'white clinker'}`,periodName(),
   `<div class="ks k4 compact" style="margin-bottom:10px">
      ${tile(K.c,{label:k===1?'Clinker':'Clinker incl. rejected',cls:k===1?'info':'bl'})}
      ${tile(K.h,{label:'Availability',text:av==null?'–':fmt(av,1),cv:av,unit:'%',badge:av==null||av===0?null:av>=99?'ok':av>=80?'warn':'crit',cls:av==null||av===0?'mute':av>=99?'ok':av>=90?'warn':'crit',sub:`<span class="dc">${fh(agg(K.h,a,b))} h run</span>`,bar:av})}
      ${tile(K.r,{label:'Output rate',cls:'c3'})}
      ${tile(K.heat,{label:'Heat consumption',cls:'mute'})}
    </div>
    <div class="g2" style="gap:10px">
      <div class="tw kp"><table><thead><tr><th>Product</th><th>Tonnes</th><th>Share</th></tr></thead><tbody>${rows}
        <tr class="tot"><td>Raw meal fed</td><td>${fmt(agg(K.rm,a,b))} t</td><td title="raw meal / clinker factor">×${fmt(agg(K.fac,a,b),3)}</td></tr></tbody></table></div>
      <div class="tw kp"><table><thead><tr><th>Fuel</th><th>Period</th><th>Per day</th></tr></thead><tbody>${fuel}</tbody></table></div>
    </div>
    <div style="margin-top:10px">${chartBox('ch_k'+k,'sm')}</div>`);
}
function vKilns(){
  queueChart({el:'ch_k1',type:'bar',series:[{m:'k1',label:'Kiln 1 clinker',c:0}]});
  queueChart({el:'ch_k2',type:'bar',series:[{m:'k2_all',label:'Kiln 2 clinker',c:1}]});
  return `<div class="g2">${kilnPanel(1)}${kilnPanel(2)}</div>`;
}

/* Clinker, gypsum, HG limestone… per cement mill (from the mill recipe blocks in the report) */
function millTable(withCem){
  const[a,b]=range();const v=id=>METRICS[id]?(agg(id,a,b)||0):0;
  const cols=MILLS.filter(ml=>ml.k!=='cmx'||MILL_MATS.some(([x])=>v(`${ml.k}_${x}`)>0));
  const rows=MILL_MATS.filter(([x])=>['clk','gyp','ls'].includes(x)||cols.some(ml=>v(`${ml.k}_${x}`)>0));
  const mix=ml=>MILL_MATS.reduce((t,[x])=>t+v(`${ml.k}_${x}`),0);
  const sum=x=>cols.reduce((t,ml)=>t+v(`${ml.k}_${x}`),0);const all=cols.reduce((t,ml)=>t+mix(ml),0);
  const cell=(id,val,bold)=>METRICS[id]?`<td class="dcl" data-drill="${id}">${bold?'<b>':''}${fmt(val)}${bold?'</b>':''}</td>`:'<td class="dc">–</td>';
  const head=`<tr><th>Tonnes</th>${cols.map(ml=>`<th>${ml.k==='cmx'?'Mill not named':ml.m}</th>`).join('')}<th>Total</th></tr>`;
  const cem=withCem?`<tr><td><b>Cement produced</b></td>${cols.map(ml=>ml.out?cell(ml.out,v(ml.out),1):'<td class="dc">–</td>').join('')}${cell('cem',v('cem'),1)}</tr>`:'';
  const mats=rows.map(([x,lab])=>`<tr><td>${lab}</td>${cols.map(ml=>cell(`${ml.k}_${x}`,v(`${ml.k}_${x}`))).join('')}${METRICS['mill_'+x]?cell('mill_'+x,sum(x),1):`<td><b>${fmt(sum(x))}</b></td>`}</tr>`).join('');
  const pc=(n,d)=>d?fmt(n/d*100,1)+'%':'–';
  const share=`<tr class="tot"><td>Clinker %</td>${cols.map(ml=>`<td>${pc(v(`${ml.k}_clk`),mix(ml))}</td>`).join('')}<td>${pc(sum('clk'),all)}</td></tr>`;
  return `<div class="tw"><table class="mt"><thead>${head}</thead><tbody>${cem}${mats}${share}</tbody></table></div>`;
}
function vCement(){
  const[a,b]=range();const prods=['c_opc','c_src','c_w1','c_w2','c_w325','c_owc','c_fine','c_pozz'];const cls=['info','info','bl','bl','bl','c3','c3','mute'];
  const tot=agg('cem',a,b)||0;
  const recRows=RECIPES.map(r=>{const s=fs=>(fs||[]).reduce((t,f)=>t+(agg(f,a,b)||0),0);const clk=s(r.clk),gyp=s(r.gyp),ls=s(r.ls),pz=s(r.pz),oth=s(r.oth);const rt=clk+gyp+ls+pz+oth;const out=agg(r.out,a,b)||0;
    if(!rt&&!out)return '';return `<tr class="click" data-drill="${r.out}"><td><b>${r.p}</b></td><td>${r.m==='Not named'?'<span class="dc">not named</span>':r.m}</td><td>${fmt(out)}</td><td>${fmt(clk)}</td><td>${fmt(gyp)}</td><td>${fmt(ls)}</td><td>${fmt(pz+oth)}</td><td><b>${rt?fmt(clk/rt*100,1)+'%':'–'}</b></td></tr>`;}).join('')||`<tr><td colspan="8" class="dc">No cement ground in this period</td></tr>`;
  const cw=chartWindow();const series=prods.map((m,i)=>({m,label:def(m).label,c:i})).filter(s=>(agg(s.m,...cw)||0)>0).slice(0,5).map((s,i)=>({...s,c:i}));
  queueChart({el:'ch_cemp',type:'bar',stacked:true,series});
  return `<div class="ks k8 compact">${prods.map((m,i)=>{const v=agg(m,a,b)||0;return tile(m,{cls:cls[i],sub:`<span class="dc">${tot&&v?fmt(v/tot*100,1)+'% of cement':'not ground'}</span>`});}).join('')}</div>
  <div class="g12">
    ${card('⚙️ Cement mills',periodName(),`<div class="fleet" style="grid-template-columns:1fr 1fr">${EQUIP.slice(4).map(equipCard).join('')}</div>
      <div style="margin-top:10px">${millTable(true)}</div>`)}
    ${card('🧪 Mill recipe by product',periodName(),`<div class="tw" style="max-height:330px"><table><thead><tr><th>Product</th><th>Mill</th><th>Cement t</th><th>Clinker</th><th>Gypsum</th><th>HG limestone</th><th>Pozz./other</th><th>Clinker %</th></tr></thead><tbody>${recRows}</tbody></table></div>`)}
  </div>
  ${card('📊 Cement by product',legend(series.map(s=>[s.label,sc(s.c)])),chartBox('ch_cemp','sm'))}`;
}

function vRaw(){
  const[a,b]=range();const n=repIn(a,b).length;
  const l1=['m_ls','m_clay','m_baux','m_fe','m_fe40','m_ore','m_caf','m_pz'],l2=['w_ls','w_sand','w_flu','w_pyr','w_fel'];
  const t1=agg('rm1',a,b)||0,t2=agg('rm2',a,b)||0;
  const mtab=(ids,tot)=>`<div class="tw" style="max-height:236px"><table><thead><tr><th>Material</th><th>Used t</th><th>Per day</th><th>Share of mix</th></tr></thead><tbody>${ids.map(m=>{const v=agg(m,a,b)||0;return `<tr class="click" data-drill="${m}"><td><b>${def(m).label}</b></td><td>${fmt(v)}</td><td>${n?fmt(v/n):'–'}</td><td>${tot?fmt(v/tot*100,1)+'%':'–'}<span class="sharebar"><i style="width:${tot?v/tot*100:0}%"></i></span></td></tr>`;}).join('')}
    <tr class="tot"><td>Raw meal produced</td><td>${fmt(tot)}</td><td>${n?fmt(tot/n):'–'}</td><td></td></tr></tbody></table></div>`;
  const segs=(ids,tot)=>{const on=ids.filter(m=>(agg(m,a,b)||0)>0);return `<div class="seg">${on.map((m,i)=>`<i title="${def(m).label}" style="flex:${agg(m,a,b)};background:${sc(i)}"></i>`).join('')||'<i style="flex:1;background:var(--border)"></i>'}</div>${legend(on.slice(0,5).map((m,i)=>[`${def(m).label} ${tot?fmt(agg(m,a,b)/tot*100,1):0}%`,sc(i)]))}`;};
  const balance=(prod,cons,stock)=>`<div class="bal"><div><span>Produced</span><b>${fmt(agg(prod,a,b))} t</b></div><div><span>Fed to kiln</span><b>${fmt(agg(cons,a,b))} t</b></div><div><span>Closing stock</span><b>${fmt(agg(stock,a,b))} t</b></div></div>`;
  queueChart({el:'ch_raw1',type:'bar',stacked:true,series:[{m:'m_ls',label:'Limestone',c:0},{m:'m_clay',label:'Clay',c:1},{m:'m_baux',label:'Bauxite',c:2},{m:'m_fe',label:'Iron oxide',c:3}]});
  return `<div class="g2">
      ${card('⛰️ Line 1 raw mix',periodName(),segs(l1,t1)+`<div style="margin-top:10px">${mtab(l1,t1)}</div>`+balance('rm1','k1_rm','s_rm'))}
      ${card('🤍 Line 2 white raw mix',periodName(),segs(l2,t2)+`<div style="margin-top:10px">${mtab(l2,t2)}</div>`+balance('rm2','k2_rm','s_rmw'))}
    </div>
    <div class="g21">${card('📈 Line 1 raw materials per day',legend([['Limestone',sc(0)],['Clay',sc(1)],['Bauxite',sc(2)],['Iron oxide',sc(3)]]),chartBox('ch_raw1','sm'))}
      ${card('🧾 Cement mill materials',periodName(),millTable(false)+`
        <div class="note">Crushed raw-material stock and receipts are not in the daily file (L1 / L-2). When production adds them, they will appear here.</div>`)}</div>`;
}

function vFuel(){
  const[a,b]=range();const n=repIn(a,b).length;const h1=agg('hfo1',a,b)||0,hk=agg('hfo1_k',a,b)||0,hp=agg('hfo1_pc',a,b)||0;
  queueChart({el:'ch_heat',type:'line',avg:true,series:[{m:'k1_heat',label:'Kiln 1',c:0}]});
  queueChart({el:'ch_hfo',type:'bar',stacked:true,series:[{m:'hfo1',label:'Kiln 1',c:0},{m:'hfo2',label:'Kiln 2',c:1}]});
  return `<div class="ks">
      ${tile('hfo',{cls:'info',spark:true})}${tile('hfo1',{cls:'info',spark:true})}${tile('hfo2',{cls:'bl'})}
      ${tile('k1_heat',{cls:'c3',spark:true})}${tile('k2_heat',{cls:'bl'})}${tile('dsl',{cls:'mute'})}
    </div>
    <div class="g2">
      ${card('🌡️ Kiln 1 heat consumption',legend([['kcal per kg clinker',sc(0)],['Period average',T.v.faint]]),chartBox('ch_heat'))}
      ${card('⛽ HFO burnt per day',legend([['Kiln 1',sc(0)],['Kiln 2',sc(1)]]),chartBox('ch_hfo'))}
    </div>
    <div class="g3">
      ${card('Kiln 1 HFO split',periodName(),`<div class="seg"><i style="flex:${hk||0.0001};background:${sc(0)}"></i><i style="flex:${hp||0.0001};background:${sc(2)}"></i></div>${legend([[`Burner ${fmt(hk)} t`,sc(0)],[`Precalciner ${fmt(hp)} t`,sc(2)]])}
        <div class="note">${Math.abs(h1-hk-hp)>=.5?`The daily HFO total (${fmt(h1)} t) is ${fmt(Math.abs(h1-hk-hp))} t ${h1>hk+hp?'higher':'lower'} than burner + precalciner. Heat consumption here uses the daily total, the same HFO figure the report uses for MTD and YTD. The report's SPEC. CONS. column uses burner + precalciner: ${fmt((hk+hp)*(agg('cv_hfo_kcal_kg',a,b)||9650)/(agg('k1',a,b)||NaN))} kcal/kg for this period.`:'Daily total matches burner + precalciner.'}</div>`)}
      ${card('Other fuels',periodName(),`<div class="bal" style="margin-top:0"><div><span>Carbon black</span><b>${fmt(agg('cb',a,b))} t</b></div><div><span>RDF</span><b>${fmt(agg('rdf',a,b))} t</b></div><div><span>HFO CV</span><b>${fmt(agg('cv_hfo_kcal_kg',a,b))}</b></div></div>`)}
      ${card('Year to date',`as per report, ${dShort(b)}`,`<div class="bal" style="grid-template-columns:1fr 1fr;margin-top:0"><div><span>HFO</span><b>${fmt(agg('y_hfo',a,b))} t</b></div><div><span>Diesel</span><b>${fmt(agg('y_dsl',a,b))} L</b></div></div>`)}
    </div>`;
}

function vStock(){
  const st=['s_opc','s_src','s_w1','s_w2','s_rm','s_rmw'];const cls=['info','info','bl','bl','mute','mute'];
  queueChart({el:'ch_disp',type:'bar',stacked:true,series:[{m:'d_opc',label:'OPC',c:0},{m:'d_white',label:'White',c:1},{m:'d_src',label:'SRC',c:2}]});
  queueChart({el:'ch_stk',type:'line',series:[{m:'s_opc',label:'OPC clinker stock',c:0}]});
  return `<div class="ks">${st.map((m,i)=>tile(m,{cls:cls[i],sub:stockSub(m),spark:true})).join('')}</div>
    <div class="ks k4 compact">${tile('disp',{cls:'ok'})}${tile('d_opc',{cls:'info'})}${tile('d_white',{cls:'bl'})}${tile('y_d',{cls:'mute',label:'Dispatched YTD',sub:'<span class="dc">as per report</span>'})}</div>
    <div class="g2">
      ${card('🚚 Clinker dispatched per day',legend([['OPC',sc(0)],['White',sc(1)],['SRC',sc(2)]]),chartBox('ch_disp'))}
      ${card('📦 OPC clinker stock',legend([['Closing stock, t',sc(0)]]),chartBox('ch_stk'))}
    </div>`;
}

function vData(){
  const[ca,cb]=chartWindow();const[pa,pb]=range();const ds=repIn(ca,cb).reverse();
  const groups={};D.fieldList.forEach(f=>{const g=(f.line?f.line+' · ':'')+(f.area||'Other');(groups[g]=groups[g]||[]).push(f);});
  const sel=P.fx||'kiln1_clinker_opc_t';const fd=D.fields[sel]||{};
  queueChart({el:'ch_fx',type:def(sel)&&def(sel).type==='last'?'line':'bar',series:[{m:sel,label:fd.label||sel,c:0}]});
  return `<div class="g12">
    ${card('🔎 Any field from the report',`${D.fieldList.length} fields`,`<select class="fx" id="fxSel" aria-label="Field">${Object.keys(groups).map(g=>`<optgroup label="${esc(g)}">${groups[g].map(f=>`<option value="${f.id}" ${f.id===sel?'selected':''}>${esc(f.label)} (${esc(f.unit)})</option>`).join('')}</optgroup>`).join('')}</select>
      <div class="bal" style="grid-template-columns:1fr 1fr"><div><span>${esc(periodName())}</span><b>${fv(sel,agg(sel,pa,pb))} ${esc(fd.unit||'')}</b></div><div><span>Type</span><b style="font-size:13px">${esc(fd.kind||'')}</b></div></div>
      <div style="margin-top:12px">${chartBox('ch_fx')}</div>`)}
    ${card('🗂️ Daily figures',`<button class="ibtn" id="csvBtn">Download CSV</button>`,`<div class="tw" style="max-height:440px"><table><thead><tr><th>Day</th>${TABLE_COLS.map(m=>`<th>${esc(def(m).label)}<br><span class="dc">${esc(def(m).unit)}</span></th>`).join('')}</tr></thead>
      <tbody>${ds.map(d=>`<tr class="click ${d>=pa&&d<=pb?'sel':''}" data-day="${d}"><td><b>${dShort(d)}</b></td>${TABLE_COLS.map(m=>`<td>${fv(m,day(m,d))}</td>`).join('')}</tr>`).join('')}
      <tr class="tot"><td>Period</td>${TABLE_COLS.map(m=>`<td>${fv(m,agg(m,pa,pb))}</td>`).join('')}</tr></tbody></table></div>`)}
  </div>`;
}

/* ---------------- detail drawer ---------------- */
const DR={open:false,id:null};
function openDrill(id){
  const m=def(id);if(!m)return;DR.open=true;DR.id=id;
  const[a,b]=range(),[pa,pb]=prevRange();const n=repIn(a,b).length;
  const v=agg(id,a,b),pv=agg(id,pa,pb);
  const parts=DRILL[id]!==undefined?DRILL[id]:(m.f&&m.f.length>1?m.f:null);
  const isSum=m.type==='sum'||m.type==='expr';
  let ptab='';
  if(parts&&parts.length){const tot=isSum?(v||0):null;
    ptab=`<div class="dr-sec">Breakdown</div><div class="tw"><table><thead><tr><th>Item</th><th>Value</th><th>Share</th><th>vs ${prevName()}</th></tr></thead><tbody>${parts.map(p=>{const pd=def(p);if(!pd)return '';const x=agg(p,a,b),px=agg(p,pa,pb);
      const share=isSum&&tot&&pd.unit===m.unit&&(pd.type==='sum')?(x||0)/tot*100:null;
      return `<tr class="click" data-drill="${p}"><td><b>${esc(pd.label)}</b></td><td>${fv(p,x)} ${esc(pd.unit)}</td><td>${share==null?'<span class="dc">–</span>':fmt(share,1)+'%<span class="sharebar"><i style="width:'+share+'%"></i></span>'}</td><td>${chg(pct(x,px),pd.lower)}</td></tr>`;}).join('')}</tbody></table></div>`;}
  const[ca,cb]=chartWindow();
  const daysRows=repIn(ca,cb).reverse().slice(0,62).map(d=>`<tr class="click ${d>=a&&d<=b?'sel':''}" data-day="${d}"><td>${dLong(d)}</td><td><b>${fv(id,day(id,d))}</b> ${esc(m.unit)}</td></tr>`).join('');
  const src=(m.f||[]).map(f=>D.fields[f]?D.fields[f].label:f).join(' + ');
  const stackParts=parts&&isSum&&parts.length<=5&&parts.every(p=>{const d=def(p);return d&&d.type==='sum'&&d.unit===m.unit;});
  const used=stackParts?parts.filter(p=>(agg(p,ca,cb)||0)>0):[];const series=used.length>1?used.map((p,i)=>({m:p,label:def(p).label,c:i})):[{m:id,label:m.label,c:0}];
  $('#drBody').innerHTML=`<div class="dr-k">${esc(periodName())}</div><div class="dr-t">${esc(m.label)}</div>
    <div class="dr-big"><b>${fv(id,v)} <span style="font-size:16px;color:var(--dim)">${esc(m.unit)}</span></b><span>${pv==null?'no earlier data to compare':chg(pct(v,pv),m.lower)+' vs '+prevName()+' ('+fv(id,pv)+')'}</span></div>
    ${isSum&&n>1&&v!=null?`<div class="note">${fmt(v/n,dpOf(id))} ${esc(m.unit)} per day over ${n} reported days</div>`:''}
    <div class="dr-sec">Day by day</div>${series.length>1?legend(series.map(s=>[s.label,sc(s.c)])):''}${chartBox('ch_drill')}
    ${ptab}
    <div class="dr-sec">Daily values</div><div class="tw" style="max-height:280px"><table><thead><tr><th>Day</th><th>Value</th></tr></thead><tbody>${daysRows||'<tr><td colspan="2" class="dc">No days</td></tr>'}</tbody></table></div>
    ${src&&m.f&&m.f.length?`<div class="note">Made from: ${esc(src)}</div>`:''}`;
  queueChart({el:'ch_drill',type:m.type==='last'||m.type==='ratio'?'line':'bar',stacked:series.length>1,series});
  $('#drawer').classList.add('on');$('#scrim').classList.add('on');
  drawCharts(true);wire($('#drBody'));
}
function closeDrill(){if(!DR.open)return;DR.open=false;$('#drawer').classList.remove('on');$('#scrim').classList.remove('on');}


/* ---------------- period picker (popover under the mode buttons) ---------------- */
const POP={open:false,cal:null};
function closePop(){POP.open=false;}
function setPeriod(mode,end,from){P.mode=mode;P.end=end>D.max?D.max:(end<D.min?D.min:end);if(from!==undefined)P.from=from;closePop();go();}
function listAll(){return[...D.all].sort();}
function renderPop(){
  const el=$('#pop');if(!POP.open||!D.ready){el.classList.add('hidden');el.innerHTML='';return;}
  el.classList.remove('hidden');const all=listAll(),m=P.mode;let h='';
  if(m==='day'){
    const[y,mo]=POP.cal.split('-').map(Number);const first=`${POP.cal}-01`,dow=new Date(first+'T12:00:00Z').getUTCDay(),last=monthEnd(first);
    const minM=D.min.slice(0,7),maxM=D.max.slice(0,7);
    h+=`<div class="pp-h"><button class="stepb" data-cm="-1" ${POP.cal<=minM?'disabled':''}>‹</button><b>${MONL[mo-1]} ${y}</b><button class="stepb" data-cm="1" ${POP.cal>=maxM?'disabled':''}>›</button></div><div class="cal">`;
    h+=['S','M','T','W','T','F','S'].map(x=>`<i class="cw">${x}</i>`).join('')+'<i></i>'.repeat(dow);
    for(let d=1;d<=+last.slice(8);d++){const ds=`${POP.cal}-${String(d).padStart(2,'0')}`;
      h+=D.all.has(ds)?`<button class="cd ${ds===P.end&&P.mode==='day'?'on':''}" data-d="${ds}">${d}</button>`:`<span class="cd off">${d}</span>`;}
    h+=`</div><div class="pp-f"><span class="dotk"></span> report available · grey = no report</div>`;
  }else if(m==='week'){
    const wk={};all.forEach(d=>{const s=weekStart(d);(wk[s]=wk[s]||[]).push(d);});
    const keys=Object.keys(wk).sort().reverse();const[ca]=range();
    h+=`<div class="pp-t">Choose a week (Sun – Sat)</div><div class="pl">`+keys.map(s=>{const e=addDays(s,6),n=wk[s].length;const part=e>D.max;
      return `<button class="pi ${s===ca?'on':''}" data-e="${e}">${dShort(s)} – ${dShort(e)} ${e.slice(0,4)}<small>${n} day${n>1?'s':''}${part?' · in progress':''}</small></button>`;}).join('')+`</div>`;
  }else if(m==='month'){
    const mm={};all.forEach(d=>{(mm[d.slice(0,7)]=mm[d.slice(0,7)]||[]).push(d);});const cur=range()[1].slice(0,7);
    h+=`<div class="pp-t">Choose a month</div><div class="pl">`+Object.keys(mm).sort().reverse().map(k=>{const n=mm[k].length,e=monthEnd(k+'-01');
      return `<button class="pi ${k===cur?'on':''}" data-e="${e}">${MONL[+k.slice(5)-1]} ${k.slice(0,4)}<small>${n} day${n>1?'s':''}${e>D.max?' · in progress':''}</small></button>`;}).join('')+`</div>`;
  }else if(m==='year'){
    const yy={};all.forEach(d=>{(yy[d.slice(0,4)]=yy[d.slice(0,4)]||[]).push(d);});const cur=range()[1].slice(0,4);
    h+=`<div class="pp-t">Choose a year</div><div class="pl">`+Object.keys(yy).sort().reverse().map(k=>{const n=yy[k].length;
      return `<button class="pi ${k===cur?'on':''}" data-e="${k}-12-31">${k}<small>${n} day${n>1?'s':''}${k+'-12-31'>D.max?' · in progress':''}</small></button>`;}).join('')+`</div>`;
  }else{
    const[a,b]=range();
    h+=`<div class="pp-t">Quick ranges</div><div class="chips">`+[['Last 7 days',7],['Last 14 days',14],['Last 30 days',30],['Last 90 days',90]].map(([l,n])=>`<button class="chip" data-n="${n}">${l}</button>`).join('')+`<button class="chip" data-n="all">All data</button></div>
    <div class="pp-t">Or pick dates</div><div class="rng"><label>From<input type="date" id="cf" min="${D.min}" max="${D.max}" value="${a}"></label><label>To<input type="date" id="ct" min="${D.min}" max="${D.max}" value="${b}"></label></div><button class="apply" id="capply">Apply</button>`;
  }
  el.innerHTML=h;
  el.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>{const[y,mo]=POP.cal.split('-').map(Number);const d=new Date(Date.UTC(y,mo-1+ +b.dataset.cm,1));POP.cal=d.toISOString().slice(0,7);renderPop();});
  el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>setPeriod('day',b.dataset.d));
  el.querySelectorAll('.pi').forEach(b=>b.onclick=()=>setPeriod(m,b.dataset.e));
  el.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{const n=b.dataset.n;setPeriod('custom',D.max,n==='all'?D.min:(addDays(D.max,1-+n)<D.min?D.min:addDays(D.max,1-+n)));});
  const ap=$('#capply');if(ap)ap.onclick=()=>{let f=$('#cf').value,t=$('#ct').value;if(!f||!t)return;if(f>t)[f,t]=[t,f];setPeriod('custom',t,f<D.min?D.min:f);};
}

/* ---------------- render + navigation ---------------- */
function renderBars(){
  $('#ptogs').innerHTML=[['day','Daily'],['week','Weekly'],['month','Monthly'],['year','Yearly'],['custom','Custom']].map(([k,l])=>`<button class="pt ${P.mode===k?'on':''}" data-m="${k}" aria-haspopup="true" aria-expanded="${POP.open&&P.mode===k}">${l}<span class="caret"></span></button>`).join('');
  $('#ptogs').querySelectorAll('.pt').forEach(b=>b.onclick=e=>{e.stopPropagation();const m=b.dataset.m;
    if(P.mode===m&&POP.open){closePop();renderBars();return;}
    const was=P.mode;P.mode=m;if(m==='custom'&&!P.from)P.from=addDays(P.end,-13);
    POP.cal=P.end.slice(0,7);POP.open=true;if(was!==m)go();else renderBars();});
  renderPop();
  $('#tbar').innerHTML=TABS.map(t=>`<button class="tlnk ${P.tab===t.id?'on':''}" role="tab" aria-selected="${P.tab===t.id}" data-t="${t.id}">${t.label}</button>`).join('');
  $('#tbar').querySelectorAll('.tlnk').forEach(b=>b.onclick=()=>{P.tab=b.dataset.t;sset('prod_tab',P.tab);closeDrill();renderBars();renderView();});
  const[a,b]=range();const nr=repIn(a,b).length;
  $('#plbl').innerHTML=`${esc(periodName())}<small>${nr} day${nr===1?'':'s'} reported</small>`;
  $('#prevP').disabled=a<=D.min;$('#nextP').disabled=b>=D.max;
  const late=(Date.now()-new Date(D.max+'T23:59:00+03:00'))/864e5>1.2;
  $('#live').className='live'+(late?' late':'');
  $('#live').innerHTML=`<span class="ld"></span>REPORT TO ${dShort(D.max).toUpperCase()} ${D.max.slice(0,4)} · ${D.rep.size} DAYS ON FILE`;
}
function renderView(){
  const V={overview:vOverview,kilns:vKilns,cement:vCement,raw:vRaw,fuel:vFuel,stock:vStock,data:vData}[P.tab]||vOverview;
  const[a,b]=range();
  $('#alerts').innerHTML=P.tab==='overview'?'':alerts().map(x=>`<div class="chip ${x.lv}"><i></i><span>${x.t}</span></div>`).join('');
  $('#alerts').classList.toggle('hidden',P.tab==='overview');
  if(!repIn(a,b).length){$('#view').innerHTML=`<div class="state">No report for ${esc(periodName())}.<br>Use the arrows or pick another date.</div>`;chartQ.length=0;drawCharts();return;}
  $('#view').innerHTML=V();drawCharts();wire($('#view'));countUp($('#view'));
  const fx=$('#fxSel');if(fx)fx.onchange=e=>{P.fx=e.target.value;renderView();};
  const csv=$('#csvBtn');if(csv)csv.onclick=downloadCsv;
}
function countUp(root){
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const els=[...root.querySelectorAll('.cnt')];const t0=performance.now(),dur=650;
  const tick=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);
    els.forEach(el=>{const v=+el.dataset.v,dp=+el.dataset.dp;el.textContent=fmt(v*e,dp);});if(k<1)requestAnimationFrame(tick);};
  requestAnimationFrame(tick);
}
function wire(root){
  root.querySelectorAll('[data-drill]').forEach(el=>el.onclick=e=>{e.stopPropagation();openDrill(el.dataset.drill);});
  root.querySelectorAll('[data-day]').forEach(el=>{el.onclick=()=>{P.end=el.dataset.day;P.mode='day';closeDrill();go();};el.onkeydown=e=>{if(e.key==='Enter')el.onclick();};});
}
function downloadCsv(){const[a,b]=chartWindow();const ds=repIn(a,b);
  const lines=[['date',...TABLE_COLS.map(m=>`"${def(m).label} (${def(m).unit})"`)].join(',')].concat(ds.map(d=>[d,...TABLE_COLS.map(m=>{const v=day(m,d);return v==null?'':+v.toFixed(3);})].join(',')));
  const bl=new Blob([lines.join('\n')],{type:'text/csv'});const x=document.createElement('a');x.href=URL.createObjectURL(bl);x.download=`nrcc-production-${a}-to-${b}.csv`;x.click();setTimeout(()=>URL.revokeObjectURL(x.href),1000);}
function step(dir){
  const[a,b]=range();const n=daysBetween(a,b)+1;
  if(P.mode==='day'){const ds=[...D.rep].sort();const i=ds.indexOf(P.end);if(i>=0&&ds[i+dir])P.end=ds[i+dir];else P.end=addDays(P.end,dir);}
  else if(P.mode==='week')P.end=dir<0?addDays(a,-1):addDays(a,13);
  else if(P.mode==='month')P.end=dir<0?addDays(a,-1):monthEnd(addDays(monthEnd(b),1));
  else if(P.mode==='year')P.end=dir<0?addDays(a,-1):`${+b.slice(0,4)+1}-12-31`;
  else{P.from=addDays(a,n*dir);P.end=addDays(b,n*dir);}
  if(P.end>D.max)P.end=D.max;if(P.end<D.min)P.end=D.min;go();
}

/* ---------------- loading + auth ---------------- */
let sb=null;
function merge(p){
  if(p.fields&&!D.fieldList.length)p.fields.forEach(([id,label,unit,kind,line,area,product,measure])=>{D.fields[id]={id,label,unit,kind,line,area,product,measure};D.fieldList.push(D.fields[id]);});
  if(p.series){const dates=p.dates;Object.entries(p.series).forEach(([f,arr])=>arr.forEach((v,i)=>{if(v!=null)(D.byDate[dates[i]]=D.byDate[dates[i]]||{})[f]=+v;}));(p.reported||[]).forEach(d=>D.rep.add(d));}
  if(p.byDate)Object.entries(p.byDate).forEach(([d,o])=>{D.byDate[d]=o;D.rep.add(d);});
  D.min=p.min||D.min;D.max=p.max||D.max;D.imp=p.last_import||D.imp;
  const fr=p.from||p.min,to=p.to||p.max;if(fr){D.lo=D.lo&&D.lo<fr?D.lo:fr;}if(to){D.hi=D.hi&&D.hi>to?D.hi:to;}
}
async function ensure(){
  if(window.__PROD_DEMO__)return;
  const[pa]=prevRange();const[ca]=chartWindow();const[,b]=range();
  let from=pa<ca?pa:ca;if(D.min&&from<D.min)from=D.min;
  const jobs=[];
  if(!D.lo||from<D.lo)jobs.push([from,D.lo?addDays(D.lo,-1):b]);
  if(D.hi&&b>D.hi)jobs.push([addDays(D.hi,1),b]);
  for(const[x,y]of jobs){if(x>y)continue;const{data,error}=await sb.rpc('prod_series',{p_from:x,p_to:y});if(error)throw error;merge(data);}
}
async function go(){
  $('#view').style.opacity=.45;
  try{await ensure();}catch(e){$('#view').style.opacity=1;return fail(e);}
  $('#view').style.opacity=1;renderBars();renderView();if(DR.open)openDrill(DR.id);
}
function fail(e){const msg=String(e&&e.message||e);
  $('#view').innerHTML=msg.includes('not_authorized')?`<div class="state">This login is not on the viewer list for the production dashboard.<br>Ask the administrator to add your email, then sign in again.</div>`:`<div class="state">The data could not be loaded (${esc(msg)}).<br>Check the connection and reload the page.</div>`;}
async function boot(){
  $('#view').innerHTML='<div class="state">Loading production data…</div>';
  try{
    if(window.__PROD_DEMO__)merge(window.__PROD_DEMO__);
    else{const{data,error}=await sb.rpc('prod_series',{p_from:null,p_to:null});if(error)throw error;merge(data);}
    try{if(window.__PROD_DEMO__)D.rep.forEach(d=>D.all.add(d));else{const r=await sb.rpc('prod_dates');if(!r.error)(r.data||[]).forEach(d=>D.all.add(d));}}catch(e){}
    D.rep.forEach(d=>D.all.add(d));
    if(!D.max){$('#view').innerHTML='<div class="state">No production data in the database yet.</div>';return;}
    D.ready=true;P.end=D.max;P.tab=sget('prod_tab')||'overview';if(!TABS.some(t=>t.id===P.tab))P.tab='overview';
    await go();
  }catch(e){fail(e);}
}
function showLogin(msg){$('#appView').classList.add('hidden');$('#loginView').classList.remove('hidden');$('#loginErr').textContent=msg||'';}
function showApp(){$('#loginView').classList.add('hidden');$('#appView').classList.remove('hidden');}
async function start(){
  themeKey=sget('prod_theme')||DEFAULT_THEME;buildSwatches();applyTheme(themeKey);
  $('#themeHandle').onclick=()=>$('#themeDrawer').classList.add('open');$('#tdClose').onclick=()=>$('#themeDrawer').classList.remove('open');
  $('#scrim').onclick=closeDrill;$('#drX').onclick=closeDrill;
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(POP.open){closePop();renderBars();}closeDrill();$('#themeDrawer').classList.remove('open');}
    if(D.ready&&!DR.open&&!/INPUT|SELECT/.test(document.activeElement.tagName)){if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1);}});
  $('#prevP').onclick=()=>step(-1);$('#nextP').onclick=()=>step(1);
  document.addEventListener('click',e=>{if(POP.open&&e.target.isConnected&&!e.target.closest('#pop')&&!e.target.closest('#ptogs')){closePop();renderBars();}});
  let rt;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(D.ready)renderView();},250);});
  if(window.__PROD_DEMO__){showApp();$('#signOut').classList.add('hidden');return boot();}
  sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  $('#loginForm').onsubmit=async e=>{e.preventDefault();const bt=$('#loginBtn');bt.disabled=true;$('#loginErr').textContent='';
    const{error}=await sb.auth.signInWithPassword({email:$('#email').value.trim(),password:$('#password').value});bt.disabled=false;
    if(error){$('#loginErr').textContent=error.message==='Invalid login credentials'?'Email or password is wrong.':error.message;return;}
    $('#password').value='';showApp();boot();};
  $('#signOut').onclick=async()=>{await sb.auth.signOut();location.reload();};
  const{data:{session}}=await sb.auth.getSession();if(session){showApp();boot();}else showLogin();
}
start();
