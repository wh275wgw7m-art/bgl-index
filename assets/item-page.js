const i=JSON.parse(document.getElementById('item').textContent),$=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2}),val=(p,date)=>{const t=Date.parse(date);const revision=Number.isFinite(t)?(i.baselineHistory??[]).find(h=>(!h.from||t>=Date.parse(h.from))&&t<Date.parse(h.until)):null;const q=revision??i;return Math.max(0,q.base*(1+(q.sensitivity??1)*((q.referenceBpi??6)/p-1)))};let a=[];function read(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}function watch(){const s=read('neptune-stars',[]);$('watch').textContent=s.includes(i.name)?'★ Watched':'☆ Watchlist'}$('watch').onclick=()=>{const s=new Set(read('neptune-stars',[]));s.has(i.name)?s.delete(i.name):s.add(i.name);save('neptune-stars',[...s]);watch()};watch();$('share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('feedback').textContent='Link copied'}catch{$('feedback').textContent='Copy the address from your browser'}};let activeRange='Infinity',chartMode='price';
function smoothPath(points){if(points.length<2)return points.length?'M'+points[0].join(' '):'';let d='M'+points[0].join(' ');for(let j=0;j<points.length-1;j++){const p=points[j],q=points[j+1],dx=(q[0]-p[0])/3;d+=' C'+(p[0]+dx)+' '+p[1]+' '+(q[0]-dx)+' '+q[1]+' '+q[0]+' '+q[1]}return d}
function draw(){
 const svg=$('chart');if(!svg)return;svg.replaceChildren();const tooltip=$('bn-chart-tooltip');if(tooltip)tooltip.hidden=true;
 if(!a.length)return;
 const end=Date.parse(a.at(-1).date),days=Number(activeRange),b=a.filter(x=>Number.isFinite(Date.parse(x.date))&&(!Number.isFinite(days)||Date.parse(x.date)>=end-days*86400000));
 if(!b.length)return;
 const v=b.map(x=>chartMode==='bpi'?Number(x.price):val(x.price,x.date));
 const lo=Math.min(...v),hi=Math.max(...v),pad=Math.max((hi-lo)*.16,hi*.015,.001),bottom=lo-pad,top=hi+pad;
 const start=Date.parse(b[0].date),W=760,H=300,L=62,R=18,T=20,B=36;
 const xAt=j=>L+(end===start?(W-L-R)/2:(Date.parse(b[j].date)-start)/(end-start)*(W-L-R));
 const yAt=n=>T+(top-n)/(top-bottom)*(H-T-B);
 const pts=v.map((n,j)=>[xAt(j),yAt(n)]),unit=chartMode==='bpi'?' USD':' BGL';
 const ns='http://www.w3.org/2000/svg';
 const el=(tag,attrs={},text)=>{const node=document.createElementNS(ns,tag);for(const [k,value]of Object.entries(attrs))node.setAttribute(k,String(value));if(text!==undefined)node.textContent=text;svg.append(node);return node};
 const format=n=>chartMode==='bpi'?'$'+n.toFixed(2):fmt(n);
 const setStat=(id,value)=>{if($(id))$(id).textContent=value};
 setStat('period-high',format(hi)+(chartMode==='bpi'?'':' BGL'));setStat('period-low',format(lo)+(chartMode==='bpi'?'':' BGL'));
 const change=v.length>1?(v.at(-1)-v[0])/(v[0]||1)*100:0;
 setStat('period-change',(change>0?'+':'')+change.toFixed(2)+'%');if($('period-change'))$('period-change').style.color=change<0?'#ff888d':'#42d997';
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('preserveAspectRatio','none');
 const defs=el('defs');defs.innerHTML='<linearGradient id="bn-area-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#09d9f4" stop-opacity=".3"/><stop offset="100%" stop-color="#09d9f4" stop-opacity="0"/></linearGradient>';
 for(let j=0;j<4;j++){const n=bottom+(top-bottom)*j/3,y=yAt(n);el('line',{x1:L,y1:y,x2:W-R,y2:y,stroke:'#285264','stroke-opacity':'.55','stroke-dasharray':'3 6'});el('text',{x:5,y:y+4,fill:'#9ebac8','font-size':12},format(n))}
 for(let j=0;j<5;j++){const ts=start+(end-start)*j/4,x=L+(W-L-R)*j/4;el('text',{x,y:H-9,'text-anchor':'middle',fill:'#9ebac8','font-size':12},new Date(ts).toLocaleDateString(undefined,{month:'short',day:'numeric'}))}
 const path=smoothPath(pts),base=H-B;
 el('path',{d:path+' L'+pts.at(-1)[0]+' '+base+' L'+pts[0][0]+' '+base+' Z',fill:'url(#bn-area-fill)'});
 el('path',{d:path,fill:'none',stroke:'#16dafa','stroke-width':3,'stroke-linejoin':'round','stroke-linecap':'round'});
 const cross=el('line',{x1:0,y1:T,x2:0,y2:base,stroke:'#b9f5ff','stroke-dasharray':'5 5','stroke-opacity':'.8',visibility:'hidden'});
 const dot=el('circle',{cx:0,cy:0,r:5,fill:'#071b26',stroke:'#4cf4ff','stroke-width':3,visibility:'hidden'});
 const overlay=el('rect',{x:L,y:T,width:W-L-R,height:base-T,fill:'transparent',style:'cursor:crosshair'});
 const move=event=>{const bounds=svg.getBoundingClientRect();const pos=(event.clientX-bounds.left)/bounds.width*W;let low=0,high=pts.length-1;while(low<high){const mid=Math.floor((low+high)/2);if(pts[mid][0]<pos)low=mid+1;else high=mid}const j=low>0&&Math.abs(pts[low-1][0]-pos)<Math.abs(pts[low][0]-pos)?low-1:low;const point=pts[j];cross.setAttribute('x1',point[0]);cross.setAttribute('x2',point[0]);cross.setAttribute('visibility','visible');dot.setAttribute('cx',point[0]);dot.setAttribute('cy',point[1]);dot.setAttribute('visibility','visible');if(tooltip){tooltip.hidden=false;tooltip.innerHTML='<small>'+new Date(b[j].date).toLocaleString()+'</small><b>'+format(v[j])+'</b>';tooltip.style.left=Math.max(12,Math.min(bounds.width-175,point[0]/W*bounds.width-70))+'px';tooltip.style.top=Math.max(5,point[1]/H*bounds.height-78)+'px'}};
 overlay.addEventListener('pointermove',move);overlay.addEventListener('pointerdown',move);overlay.addEventListener('pointerleave',()=>{cross.setAttribute('visibility','hidden');dot.setAttribute('visibility','hidden');if(tooltip)tooltip.hidden=true});
}
$('range').onchange=()=>{activeRange=$('range').value;draw()};
async function refresh(){try{const r=await fetch('https://raw.githubusercontent.com/wh275wgw7m-art/bgl-index/main/data.json?t='+Date.now());if(!r.ok)throw Error();const d=await r.json();a=d.observations.filter(x=>x.kind==='bpi'&&x.price>0).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));if(!a.length)throw Error();const x=a.at(-1);$('price').textContent=fmt(val(x.price,x.date))+' BGL';if($('latest-change')&&a.length>1){const old=val(a.at(-2).price),change=(val(x.price,x.date)-old)/(old||1)*100;$('latest-change').textContent=(change>0?'+':'')+change.toFixed(2)+'% since previous BPI';$('latest-change').classList.toggle('down',change<0)}$('status').textContent='BPI reference $'+x.price.toFixed(2)+' · '+new Date(x.date).toLocaleString();draw()}catch{$('status').textContent='Live BPI unavailable; last displayed value may be stale.'}}refresh();setInterval(refresh,1800000);
const alertLink=document.createElement('a');alertLink.href='/alerts/?item='+encodeURIComponent(i.slug||i.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''));alertLink.textContent='🔔 Set price alert';alertLink.className='bn-alert';$('watch').after(alertLink);

// Load the reusable website guide on every generated item page.
if(!document.querySelector('script[src^="/assets/site-guide.js"]')){const guide=document.createElement('script');guide.src='/assets/site-guide.js?v=2';guide.defer=true;document.body.append(guide)}

Promise.all([
  import('/assets/notifications.js'),
  import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
]).then(([notifications, { createClient }]) => {
  notifications.mountNotifications(
    createClient(notifications.dbUrl, notifications.dbPublicKey),
    document.querySelector('main nav')
  );
}).catch(() => {});

/* Consistent enhancements for previously generated pages */
(()=>{const main=document.querySelector('main'),nav=main?.querySelector('nav'),sections=main?.querySelectorAll(':scope > section');if(!main||!nav||sections?.length<2)return;
const overview=sections[0],history=sections[1],h1=overview.querySelector('h1'),sprite=overview.querySelector('img,.sprite-pending'),subtitle=h1?.nextElementSibling;
if(h1&&sprite&&subtitle){const head=document.createElement('div');head.className='bn-item-heading';overview.insertBefore(head,sprite);head.append(sprite);const title=document.createElement('div');title.append(h1,subtitle);head.append(title)}
if(!$('latest-change')){const change=document.createElement('span');change.id='latest-change';change.className='bn-latest-change';$('price')?.after(change)}
const meta=document.createElement('div');meta.className='bn-meta';const status=$('status'),ref=Array.from(overview.querySelectorAll('p')).find(p=>p.textContent.startsWith('Reference:'));
if(status){const p=document.createElement('p');p.append(document.createTextNode('BPI reference'));const b=document.createElement('b');b.id='bn-bpi-reference';b.textContent=status.textContent;p.append(b);meta.append(p);status.style.display='none';new MutationObserver(()=>b.textContent=status.textContent).observe(status,{childList:true})}
if(ref){const p=document.createElement('p');p.append(document.createTextNode('Workbook reference'));const b=document.createElement('b');b.textContent=ref.textContent.replace(/^Reference:\s*/,'');p.append(b);meta.append(p);ref.remove()}
overview.insertBefore(meta,$('watch'));
const label=document.createElement('p');label.className='bn-price-label';label.textContent='CURRENT ESTIMATED VALUE';$('price')?.before(label);
const actions=document.createElement('div');actions.className='bn-actions';const watchBtn=$('watch'),share=$('share');overview.insertBefore(actions,watchBtn);actions.append(watchBtn);const alert=document.querySelector('.bn-alert');if(alert)actions.append(alert);actions.append(share);share.textContent='↗';share.title='Copy item link';share.setAttribute('aria-label','Copy item link');

const header=document.createElement('header');header.className='bn-hero';header.innerHTML='<div class="bn-hero-title"><span class="bn-hero-symbol">♆</span><span>ITEM INTELLIGENCE</span></div><div class="bn-hero-caption">Live BPI-linked estimates · Interactive price history</div>';main.insertBefore(header,overview);
const chartWrap=document.createElement('div');chartWrap.className='bn-chart-wrap';const chart=$('chart');chart?.parentNode.insertBefore(chartWrap,chart);chartWrap.append(chart);const tip=document.createElement('div');tip.id='bn-chart-tooltip';tip.className='bn-chart-tooltip';tip.hidden=true;chartWrap.append(tip);
const tabs=document.createElement('div');tabs.className='bn-chart-tabs';tabs.innerHTML='<button type="button" class="active" data-mode="price">Price history</button><button type="button" data-mode="bpi">BPI trend</button>';history.prepend(tabs);
tabs.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{chartMode=button.dataset.mode;tabs.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===button));draw()}));
const ranges=document.createElement('div');ranges.className='bn-range-buttons';for(const [value,label] of [['1','24H'],['7','7D'],['30','30D'],['90','90D'],['Infinity','All']]){const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.dataset.range=value;btn.classList.toggle('active',value===activeRange);btn.addEventListener('click',()=>{activeRange=value;ranges.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===btn));draw()});ranges.append(btn)}

const heading=history.querySelector('h2'),range=$('range');if(heading&&range){const bar=document.createElement('div');bar.className='bn-chart-header';history.insertBefore(bar,heading);bar.append(heading,ranges);range.style.display='none'}
const insightLabel=document.createElement('p');insightLabel.className='bn-insight-caption';insightLabel.textContent='PERIOD PERFORMANCE';chartWrap.after(insightLabel);
const insights=document.createElement('div');insights.className='bn-insights';insights.innerHTML='<div><small>Period high</small><b id="period-high">—</b></div><div><small>Period low</small><b id="period-low">—</b></div><div><small>Period change</small><b id="period-change">—</b></div>';insightLabel.after(insights);
const back=document.createElement('a');back.className='bn-back';back.href='/items/';back.textContent='← Back to browsing';nav.append(back);
const backTarget=(()=>{try{const url=new URL(document.referrer);return url.origin===location.origin&&url.pathname.startsWith('/items/')&&url.pathname!==location.pathname?url.pathname+url.search+url.hash:null}catch{return null}})();if(backTarget){back.href=backTarget;back.addEventListener('click',event=>{if(history.length>1){event.preventDefault();history.back()}})}
const footer=main.querySelector(':scope > a:last-of-type');if(footer){footer.textContent='Explore all items →';footer.href='/items/'}
fetch('/items.json').then(r=>r.ok?r.json():[]).then(items=>{const idx=items.findIndex(x=>x.slug===i.slug);if(idx<0)return;const group=items.filter(x=>x.name.split(/[' ]/)[0]===i.name.split(/[' ]/)[0]);const at=group.findIndex(x=>x.slug===i.slug);if(group.length<2)return;const controls=document.createElement('div');controls.className='bn-item-navigation';for(const [label,item] of [['← Previous item',group[at-1]],['Next item →',group[at+1]]])if(item){const a=document.createElement('a');a.href='/items/'+encodeURIComponent(item.slug)+'/';a.textContent=label+' · '+item.name;controls.append(a)}main.append(controls)}).catch(()=>{});
})();
