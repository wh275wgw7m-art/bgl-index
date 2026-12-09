import {db,vaultState} from './vault.js?v=20261203-4';
const $=id=>document.getElementById(id),fmt=n=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:2}),bgl=n=>fmt(n)+' BGL',n=v=>Number(v),node=(t,s='',cls='')=>{const e=document.createElement(t);e.textContent=s;if(cls)e.className=cls;return e};
const check=r=>{if(r.error)throw r.error;return r.data},positive=x=>Number.isFinite(x)&&x>0&&x<=1e8;
let trades=[],journalReady=false,selected='overview',marketOffers=[];
const state=()=>vaultState(),item=slug=>state().bySlug.get(slug),valuation=i=>i?Math.max(0,n(i.base)*(1+n(i.sensitivity)*(Number(i.referenceBpi??6)/state().bpi-1))):0;
function status(m){$('tradeStatus').textContent=m}
function setView(view){if(view==='advisor')view='overview';if(!['overview','holdings','analytics','activity','plan'].includes(view))return;selected=view;for(const e of document.querySelectorAll('.vault-tab')){const on=e.dataset.view===view;e.classList.toggle('active',on);e.setAttribute('aria-selected',String(on))}for(const e of document.querySelectorAll('.vault-view'))e.hidden=e.id!=='view-'+view;history.replaceState(null,'','#'+view);window.scrollTo({top:0,behavior:'smooth'});updatePanels()}
for(const b of document.querySelectorAll('.vault-tab'))b.onclick=()=>setView(b.dataset.view);
function addOption(select,i){const o=node('option',i.name);o.value=i.slug;select.append(o)}
let populated=false;
function populate(){if(populated||!state().catalog.length)return;for(const i of state().catalog){for(const id of ['tradeItem','compareA','compareB'])addOption($(id),i)}$('compareA').value=state().catalog[0]?.slug||'';$('compareB').value=state().catalog[1]?.slug||'';populated=true;updatePanels()}
async function loadTrades(){const u=state().user;if(!u)return;const r=await db.from('vault_trades').select('*').eq('user_id',u.id).order('traded_on',{ascending:false}).order('created_at',{ascending:false}).limit(500);if(r.error){journalReady=false;status('Journal setup required: run supabase/neptune-intelligence.sql in your Supabase SQL Editor. Existing Vault features remain available.');return}trades=r.data||[];journalReady=true;status('');drawTrades()}
function drawTrades(){const rows=[];for(const t of trades){const tr=node('tr'),i=item(t.item_slug),values=[t.traded_on,i?.name||t.item_slug,t.side==='buy'?'Bought':'Sold',fmt(t.quantity),bgl(t.price_per_item_bgl),bgl(n(t.quantity)*n(t.price_per_item_bgl))];for(let k=0;k<values.length;k++)tr.append(node('td',values[k],k===2?'trade-row-type '+(t.side==='sell'?'sell':'' ):''));const cell=node('td'),btn=node('button','Remove');btn.type='button';btn.onclick=async()=>{if(!confirm('Delete this trade journal entry?'))return;try{check(await db.from('vault_trades').delete().eq('id',t.id).eq('user_id',state().user.id));await loadTrades()}catch(e){status(e.message)}};cell.append(btn);tr.append(cell);rows.push(tr)}if(!rows.length){const tr=node('tr'),td=node('td','No transactions recorded yet.');td.colSpan=7;tr.append(td);rows.push(tr)}$('tradeRows').replaceChildren(...rows);drawTradeSummary()}
function summaryRow(label,text){const r=node('div','','metric-line');r.append(node('span',label),node('b',text));return r}
function drawTradeSummary(){const buy=trades.filter(t=>t.side==='buy').reduce((a,t)=>a+n(t.quantity)*n(t.price_per_item_bgl),0),sell=trades.filter(t=>t.side==='sell').reduce((a,t)=>a+n(t.quantity)*n(t.price_per_item_bgl),0);
const lots=new Map();let realized=0,matchedQty=0,unmatchedQty=0;
for(const t of trades.slice().sort((a,b)=>a.traded_on.localeCompare(b.traded_on)||a.created_at.localeCompare(b.created_at))){let q=lots.get(t.item_slug)||[];if(t.side==='buy')q.push({qty:n(t.quantity),price:n(t.price_per_item_bgl)});else{let remaining=n(t.quantity);while(remaining>1e-8&&q.length){const lot=q[0],used=Math.min(remaining,lot.qty);realized+=(n(t.price_per_item_bgl)-lot.price)*used;matchedQty+=used;lot.qty-=used;remaining-=used;if(lot.qty<1e-8)q.shift()}unmatchedQty+=remaining}lots.set(t.item_slug,q)}
$('tradeSummary').replaceChildren(summaryRow('Recorded purchases',bgl(buy)),summaryRow('Recorded sales',bgl(sell)),summaryRow('Matched realized P/L (FIFO)',(realized>=0?'+':'')+bgl(realized)),summaryRow('Unmatched sale quantity',fmt(unmatchedQty)),node('p','FIFO result uses only journaled purchase lots matched to later sales. Missing older purchases, transfers, fees and unrecorded trades make this incomplete. This journal does not change your holdings or balances.','hint'))}
$('tradeForm').onsubmit=async e=>{e.preventDefault();if(!state().user)return;const row={user_id:state().user.id,item_slug:$('tradeItem').value,side:$('tradeSide').value,quantity:n($('tradeQty').value),price_per_item_bgl:n($('tradePrice').value),traded_on:$('tradeDate').value};if(!item(row.item_slug)||!positive(row.quantity)||!Number.isFinite(row.price_per_item_bgl)||row.price_per_item_bgl<0||row.price_per_item_bgl>1e8||!/^\d{4}-\d{2}-\d{2}$/.test(row.traded_on)){status('Choose a valid item, date, quantity and price.');return}try{check(await db.from('vault_trades').insert(row));await loadTrades();status('Trade recorded. Remember to update your holdings and balances separately.')}catch(x){status(x.message)}};
function renderComparison(){const ia=item($('compareA').value),ib=item($('compareB').value);const out=[];for(const i of [ia,ib]){const card=node('div','','compare-card');if(!i)continue;if(i.icon){let img=document.createElement('img');img.src=i.icon;img.alt='';card.append(img)}card.append(node('strong',i.name),node('span',bgl(valuation(i)),'price'),node('small','Reference '+bgl(i.base)),node('small','Sensitivity '+fmt(i.sensitivity)));const active=marketOffers.filter(x=>x.item_name?.toLowerCase()===i.name.toLowerCase());const buys=active.filter(x=>x.offer_type==='buy').map(x=>n(x.price_bgl)).filter(x=>Number.isFinite(x)&&x>0),sells=active.filter(x=>x.offer_type==='sell').map(x=>n(x.price_bgl)).filter(x=>Number.isFinite(x)&&x>0);card.append(node('small',active.length+' currently sampled offer(s)'),node('small',buys.length?'Highest buy ask: '+bgl(Math.max(...buys)):'No sampled buy offers'),node('small',sells.length?'Lowest sell ask: '+bgl(Math.min(...sells)):'No sampled sell offers'));if(buys.length&&sells.length)card.append(node('small','Quoted spread: '+bgl(Math.min(...sells)-Math.max(...buys))));out.push(card)}$('compareResults').replaceChildren(...out)}
for(const id of ['compareA','compareB'])$(id).addEventListener('change',renderComparison);
async function fetchOffers(){try{const r=await fetch('https://vdwgozdsywisxewkbsgz.supabase.co/rest/v1/listings?select=item_name,offer_type,price_bgl,created_at&status=eq.active&expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&limit=500',{headers:{apikey:'sb_publishable_KnYWXBsmhPyo7PtS_MMNnw_vhC_Zhiv'}});if(r.ok)marketOffers=await r.json()}catch{}renderComparison()}
function drawPlanner(){const list=state().goals,sel=$('planGoal'),old=sel.value;sel.replaceChildren();const blank=node('option','Select a goal');blank.value='';sel.append(blank);for(const g of list){const o=node('option',g.title);o.value=g.id;sel.append(o)}sel.value=list.some(g=>g.id===old)?old:(list[0]?.id||'');const g=list.find(x=>x.id===sel.value),weekly=n($('planWeekly').value);if(!g){$('planGap').textContent='—';$('planWeeks').textContent='—';$('planBar').style.width='0%';return}const gap=Math.max(0,n(g.target_bgl)-n(g.saved_bgl));$('planGap').textContent=bgl(gap);$('planWeeks').textContent=gap===0?'Goal reached':Number.isFinite(weekly)&&weekly>0?Math.ceil(gap/weekly)+' weeks':'Set weekly savings';$('planBar').style.width=Math.min(100,n(g.saved_bgl)/n(g.target_bgl)*100)+'%'}
$('planGoal').addEventListener('change',drawPlanner);$('planWeekly').addEventListener('input',drawPlanner);
function context(){const s=state(),t=s.total,li=s.currency,it=s.itemValue,ls=s.holdings.map(h=>({i:item(h.item_slug),qty:n(h.quantity),v:valuation(item(h.item_slug))*n(h.quantity),cost:n(h.cost_per_item_bgl)*n(h.quantity)})).sort((a,b)=>b.v-a.v),max=ls[0],unreal=ls.reduce((a,h)=>a+(h.cost>0?h.v-h.cost:0),0),costKnown=ls.filter(x=>x.cost>0).length;return {s,t,li,it,ls,max,unreal,costKnown,share:t?it/t:0,liq:t?li/t:0}}
function suggestions(){const x=context(),actions=[];if(!x.t)return ['Add your currency balances and at least one item to start personalized insights.'];if(x.liq<.15)actions.push('Review your liquid currency reserve: only '+fmt(x.liq*100)+'% of estimated wealth is in BGL/DL/WL.');if(x.max&&x.max.v/x.t>.4)actions.push('Review '+x.max.i?.name+': it represents '+fmt(x.max.v/x.t*100)+'% of your total estimated wealth.');if(x.s.goals.length){const g=x.s.goals.find(g=>n(g.saved_bgl)<n(g.target_bgl));if(g)actions.push('Continue your goal "'+g.title+'": '+bgl(n(g.target_bgl)-n(g.saved_bgl))+' still needed.')}if(x.costKnown<x.ls.length)actions.push('Add purchase costs for '+(x.ls.length-x.costKnown)+' holding(s) before relying on profit estimates.');if(!trades.length)actions.push('Start a trade journal so you can review actual buys and sells separately from price estimates.');if(!actions.length)actions.push('Your holdings are recorded. Review recent asking prices and update manual world valuations regularly.');return actions.slice(0,4)}
function respond(question){const q=question.toLowerCase(),x=context(),lines=[];if(q==='summarize my outstanding debts'){const d=$('p2owed');if(!d||d.textContent==='—')return 'Debt ledger data is not available yet.';return 'Owed to you: '+d.textContent+'. You owe: '+$('p2owing').textContent+'. Debt-adjusted wealth: '+$('p2net').textContent+'. Review repayment dates in Activity.'}
if(q==='review my recorded trades'){return journalReady?'Recorded trades: '+trades.length+' (up to 500 loaded). Review Activity for transaction details.':'Trading journal data is not available yet.'}
const nameMatch=x.s.catalog.find(i=>q.includes(i.name.toLowerCase()));if(/afford|buy|purchase|cost of|price of/.test(q)&&nameMatch){const p=valuation(nameMatch);lines.push(nameMatch.name+' is modeled at '+bgl(p)+' per item. You currently have '+bgl(x.li)+' in liquid currency.');lines.push(x.li>=p?'You could cover that modeled price with available currency, before considering any other expenses.':'You would need approximately '+bgl(p-x.li)+' more liquid currency at this estimate.');lines.push('Check current Trading Hub offers; the modeled valuation is not a guaranteed transaction price.')}
else if(/histor|wealth change|performance over/.test(q)){const p=x.s.snapshots.slice().sort((a,b)=>a.recorded_on.localeCompare(b.recorded_on));if(p.length<2)return 'At least two saved wealth snapshots are needed to measure historical change.';lines.push('Recorded gross wealth change: '+bgl(n(p.at(-1).total_bgl)-n(p[0].total_bgl))+' between '+p[0].recorded_on+' and '+p.at(-1).recorded_on+'. Deposits and withdrawals are included; this is not trading profit.')}
else if(/scenario|stress test/.test(q)){lines.push('A hypothetical 20% fall in item prices would reduce gross wealth by '+bgl(x.it*.2)+' to '+bgl(x.t-x.it*.2)+', assuming unchanged currency and world valuations. Open Analytics for custom scenarios.')}
else if(/goal|plan|save|target|week/.test(q)){if(!x.s.goals.length)return 'You have no saved goals yet. Open Plan and create one, then choose how much you could add each week.';for(const g of x.s.goals.slice(0,3)){const gap=Math.max(0,n(g.target_bgl)-n(g.saved_bgl));lines.push(g.title+': '+bgl(gap)+' remaining ('+fmt(Math.min(100,n(g.saved_bgl)/n(g.target_bgl)*100))+'% complete).')}lines.push('Use the Plan tab to simulate weekly savings. Future item price movements are not assumed.')}
else if(/risk|concentrat|divers|liquid|expos|biggest/.test(q)){if(!x.t)return 'Please add assets to your Vault first.';lines.push('Liquid currency: '+fmt(x.liq*100)+'%. Item holdings: '+fmt(x.share*100)+'%. Worlds: '+fmt(n(x.s.balances?.worlds_bgl||0)/x.t*100)+'%.');if(x.max)lines.push('Largest item holding: '+x.max.i?.name+' ('+fmt(x.max.v/x.t*100)+'% of estimated wealth).');lines.push('These are concentration indicators, not a validated risk score. Ease of selling an item cannot be inferred from its modeled price alone.')}
else if(/profit|loss|gain|p\/l|performance/.test(q)){lines.push(x.costKnown?'Estimated unrealized change for holdings with recorded positive cost: '+bgl(x.unreal)+'.':'Enter purchase costs to calculate meaningful unrealized changes.');lines.push('This is not realized trading profit; the journal is record-only and estimated values come from the BPI model.')}
else if(/compare|versus| vs /.test(q)){lines.push('Use Activity → Compare Two Items to view side-by-side modeled prices and available listing counts.');lines.push('Ask me about a particular catalog item to check affordability.')}
else if(/today|action|next|what should|recommend|review/.test(q)){lines.push('Here are your next useful actions:');suggestions().forEach((a,i)=>lines.push((i+1)+'. '+a))}
else if(/worth|portfolio|overview|holding|asset|how much/.test(q)){lines.push('Estimated total: '+bgl(x.t)+'. Liquid currency: '+bgl(x.li)+'. Items: '+bgl(x.it)+'. Worlds: '+bgl(x.s.balances?.worlds_bgl||0)+'.');if(x.max)lines.push('Largest recorded item: '+x.max.i.name+' worth approximately '+bgl(x.max.v)+'.');}
else{lines.push('I can analyze your current Vault, review concentration, evaluate whether an item is affordable, summarize your goals or give you a short action list.');lines.push('Try: "Can I afford Neptune\'s Trident?", "Review my portfolio", or "What should I do today?"')}
return lines.join('\n\n')}
/* One shared advisor conversation, shown in the dedicated tab and floating panel. */
let drawerOpen=false,lastFocus=null;
const drawer=$('advisorDrawer'),launcher=$('advisorLauncher'),backdrop=$('advisorBackdrop');
const dockQuery=window.matchMedia('(min-width:1250px)');

/* Resizable desktop dock. Store width per browser, keep the content column readable. */
const resizeHandle=$('advisorResize'),vaultShell=document.querySelector('.vault-shell');
const defaultWidth=350,minWidth=300,maxWidth=520;
let activePointer=null,resizeStart=null;
const widthLimit=()=>Math.max(minWidth,Math.min(maxWidth,window.innerWidth-790));
function setAdvisorWidth(value,persist=false){
const next=Math.round(Math.min(widthLimit(),Math.max(minWidth,Number(value)||defaultWidth)));
vaultShell.style.setProperty('--advisor-width',next+'px');
document.documentElement.style.setProperty('--advisor-width',next+'px');
resizeHandle.setAttribute('aria-valuenow',String(next));
resizeHandle.setAttribute('aria-valuemax',String(widthLimit()));
resizeHandle.title='Advisor width: '+next+'px. Drag to resize or double-click to reset.';
if(persist){try{localStorage.setItem('neptune-advisor-width',String(next))}catch{}}
}
try{setAdvisorWidth(Number(localStorage.getItem('neptune-advisor-width'))||defaultWidth)}catch{setAdvisorWidth(defaultWidth)}
resizeHandle.addEventListener('pointerdown',e=>{
if(e.button!==0||!dockQuery.matches)return;
activePointer=e.pointerId;resizeStart={x:e.clientX,width:parseInt(getComputedStyle(vaultShell).getPropertyValue('--advisor-width'))||defaultWidth};
vaultShell.classList.add('is-resizing');resizeHandle.setPointerCapture(e.pointerId);e.preventDefault();
});
resizeHandle.addEventListener('pointermove',e=>{
if(e.pointerId!==activePointer||!resizeStart)return;
setAdvisorWidth(resizeStart.width+(resizeStart.x-e.clientX));
});
function stopResizing(e){if(activePointer===null||e.pointerId!==activePointer)return;
activePointer=null;resizeStart=null;vaultShell.classList.remove('is-resizing');setAdvisorWidth(parseInt(getComputedStyle(vaultShell).getPropertyValue('--advisor-width')),true);
}
resizeHandle.addEventListener('pointerup',stopResizing);
resizeHandle.addEventListener('pointercancel',stopResizing);
resizeHandle.addEventListener('dblclick',()=>setAdvisorWidth(defaultWidth,true));
resizeHandle.addEventListener('keydown',e=>{
if(!dockQuery.matches)return;
if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const amount=e.shiftKey?40:10;const current=parseInt(getComputedStyle(vaultShell).getPropertyValue('--advisor-width'))||defaultWidth;setAdvisorWidth(current+(e.key==='ArrowLeft'?amount:-amount),true)}
else if(e.key==='Home'){e.preventDefault();setAdvisorWidth(minWidth,true)}
else if(e.key==='End'){e.preventDefault();setAdvisorWidth(widthLimit(),true)}
});
window.addEventListener('resize',()=>{if(dockQuery.matches)setAdvisorWidth(parseInt(getComputedStyle(vaultShell).getPropertyValue('--advisor-width'))||defaultWidth)});
dockQuery.addEventListener?.('change',e=>{if(e.matches){let saved=defaultWidth;try{saved=Number(localStorage.getItem('neptune-advisor-width'))||defaultWidth}catch{}setAdvisorWidth(saved)}});


function bubble(text,cls){for(const id of ['advisorMessages','advisorQuickMessages']){const root=$(id);root.append(node('div',text,cls));root.scrollTop=root.scrollHeight}}
function setDrawer(open,{focus=true}={}){
const logged=Boolean(state().user),docked=dockQuery.matches&&logged;
const wasOpen=drawerOpen;drawerOpen=!docked&&Boolean(open&&logged);
drawer.hidden=!(docked||drawerOpen);backdrop.hidden=!drawerOpen;
launcher.setAttribute('aria-expanded',String(docked||drawerOpen));
launcher.classList.toggle('is-open',drawerOpen);
drawer.setAttribute('role',docked?'complementary':'dialog');
drawer.setAttribute('aria-modal',drawerOpen?'true':'false');
document.body.classList.toggle('advisor-drawer-open',drawerOpen&&window.innerWidth<=700);
if(docked){if(focus&&open)$('advisorQuickQuestion').focus();return}
if(drawerOpen){if(!wasOpen)lastFocus=document.activeElement;if(focus&&!wasOpen){if(window.innerWidth<=700){$('advisorClose').focus({preventScroll:true})}else{$('advisorQuickQuestion').focus()}}}
else if(wasOpen&&focus&&lastFocus?.isConnected)lastFocus.focus();
}
if(dockQuery.addEventListener)dockQuery.addEventListener('change',()=>setDrawer(false,{focus:false}));
else dockQuery.addListener(()=>setDrawer(false,{focus:false}));
/* Gemini is OPT-IN. Until enabled, questions are answered on-device by our existing rules. */
let aiBusy=false;
const chatHistory=[];
const aiToggle=$('advisorUseAI'),aiStatus=$('advisorAIStatus');
aiToggle.checked=false; // require explicit consent on each page visit
aiToggle.addEventListener('change',()=>{aiStatus.textContent=aiToggle.checked?'Gemini AI enabled. Up to 5 questions per UTC day.':'Rule-based Advisor active — no portfolio data sent to Gemini.'});
async function ask(text,{open=false,local=false}={}){
if(!state().user||aiBusy)return;
const question=String(text||'').trim().slice(0,500);if(!question)return;
if(open&&!drawerOpen)setDrawer(true);
bubble(question,'user-bubble');
const history=chatHistory.slice(-6);
chatHistory.push({role:'user',text:question});
if(local||!aiToggle.checked){
const response=respond(question);bubble(response,'bot-bubble');
chatHistory.push({role:'assistant',text:response});return;
}
aiBusy=true;
aiStatus.textContent='Asking Gemini securely…';
for(const el of [$('advisorQuestion'),$('advisorQuickQuestion')])el.disabled=true;
try{
  const session=await db.auth.getSession();
  const token=session?.data?.session?.access_token;
  if(!token)throw Error('Sign in again to use Gemini AI.');
  const result=await fetch('https://vdwgozdsywisxewkbsgz.supabase.co/functions/v1/neptune-ai',{
    method:'POST',headers:{'Content-Type':'application/json','apikey':'sb_publishable_KnYWXBsmhPyo7PtS_MMNnw_vhC_Zhiv','Authorization':'Bearer '+token},
    body:JSON.stringify({message:question,consent:true,history})
  });
  const data=await result.json().catch(()=>({}));
  if(!result.ok||typeof data.text!=='string'||!data.text)throw Error(data.error||'AI service currently unavailable.');
  if(!state().user)return;
  const response=data.text.slice(0,3500);
  bubble('✦ Gemini AI Beta\n\n'+response,'bot-bubble');
  chatHistory.push({role:'assistant',text:response});
  aiStatus.textContent='Gemini AI Beta · '+(Number.isInteger(data.remaining)?data.remaining+' free message(s) left today':'Message delivered');
}catch(e){
  if(!state().user)return;
  const fallback=respond(question);
  bubble('Gemini unavailable: '+(e?.message||'Please try later')+'\n\nRule-based answer:\n'+fallback,'bot-bubble');
  chatHistory.push({role:'assistant',text:fallback});
  aiStatus.textContent='Rule-based fallback active — no new AI response.';
}finally{
  aiBusy=false;
  for(const el of [$('advisorQuestion'),$('advisorQuickQuestion')])el.disabled=false;
}
}
launcher.addEventListener('click',()=>setDrawer(!drawerOpen));
$('advisorClose').addEventListener('click',()=>setDrawer(false));
backdrop.addEventListener('click',()=>setDrawer(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawerOpen)setDrawer(false)});
for(const b of document.querySelectorAll('[data-ask]'))b.onclick=()=>ask(b.dataset.ask,{open:!!b.closest('#advisorDrawer')});
$('advisorForm').onsubmit=e=>{e.preventDefault();const q=$('advisorQuestion').value.trim();if(!q||aiBusy)return;void ask(q);$('advisorQuestion').value=''};
$('advisorQuickForm').onsubmit=e=>{e.preventDefault();const q=$('advisorQuickQuestion').value.trim();if(!q||aiBusy)return;void ask(q);$('advisorQuickQuestion').value=''};
function syncAdvisorVisibility(){const logged=Boolean(state().user);$('advisorFloat').hidden=!logged;setDrawer(logged&&drawerOpen,{focus:false});if(!logged){aiToggle.checked=false;chatHistory.length=0;aiStatus.textContent='Rule-based Advisor active — no portfolio data sent to Gemini.';for(const id of ['advisorMessages','advisorQuickMessages']){$(id).replaceChildren(node('div','Ask me about your portfolio or goals.','bot-bubble'))}}}
function renderActions(){const root=$('actionList');if(!root)return;const a=suggestions();root.replaceChildren(...a.map((t,i)=>{const p=node('div','','action-entry');p.append(node('span',String(i+1).padStart(2,'0')),node('p',t));return p}))}
$('review-actions').onclick=()=>ask("What should I do today?",{open:true});
const quickPrompts=[['Performance','Review historical wealth change'],['Exposure','Analyze my portfolio concentration.'],['Liquidity','Analyze my liquid currency allocation.'],['Profit & loss','Review my unrealized profits and losses.'],['Goals','How close am I to my goals?'],['Debts','Summarize my outstanding debts'],['Trades','Review my recorded trades'],['Stress test','Run a market scenario stress test']];
function renderQuick(){const root=document.querySelector('#advisorDrawer .drawer-prompt-list'),brief=$('advisorBrief');if(!root||!brief)return;const x=context();brief.replaceChildren();if(x.s.user){const amount=node('strong',bgl(x.t),'brief-amount');const metric=(label,value)=>{const row=node('div','','brief-metric');row.append(node('span',label),node('strong',value));return row};const track=node('div','','brief-track'),fill=node('div','','brief-fill');fill.style.width=Math.max(0,Math.min(100,x.liq*100))+'%';track.append(fill);brief.append(node('small','ESTIMATED TOTAL WEALTH'),amount,metric('Liquid allocation',fmt(x.liq*100)+'%'),track,metric('Largest holding exposure',x.max?.i?fmt(x.t?x.max.v/x.t*100:0)+'%':'—'));if(x.max?.i)brief.append(node('small',x.max.i.name,'brief-note'));brief.append(node('small',Math.max(0,x.ls.length-x.costKnown)+' holdings missing purchase costs','brief-note'))}else brief.textContent='Sign in to view your portfolio briefing.';const order=({overview:[2,0],holdings:[1,3],analytics:[0,7],activity:[5,6],plan:[4,2]})[selected]||[];root.replaceChildren();for(const i of [...new Set([...order,...quickPrompts.map((_,i)=>i)])]){const b=node('button','');b.type='button';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',['M3 19V5 M3 19H21 M6 15l5-5 4 3 6-8','M12 3l8 4v6c0 4-4 7-8 9-4-2-8-5-8-9V7z','M3 6h17v14H3z M3 6l14-3v3 M15 11h5v4h-5z','M3 17l6-6 4 4 8-9 M15 6h6v6','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8','M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M12 13v4l3 1','M3 8h18l-4-4 M21 16H3l4 4','M2 12h5l3-7 4 14 3-7h5'][i]);svg.append(path);b.append(svg,node('span',quickPrompts[i][0]));b.onclick=()=>ask(quickPrompts[i][1],{local:true});root.append(b)}}
if($('advisorClear'))$('advisorClear').onclick=()=>{if(aiBusy)return;chatHistory.length=0;for(const id of ['advisorMessages','advisorQuickMessages'])$(id).replaceChildren(node('div','Choose a quick analysis or ask a question.','bot-bubble'))};
function updatePanels(){populate();syncAdvisorVisibility();if(state().user){drawPlanner();renderComparison();renderActions()}renderQuick()}
let journalLoadedFor=null;window.addEventListener('neptune:vault-updated',()=>{updatePanels();const u=state().user;if(u&&journalLoadedFor!==u.id){journalLoadedFor=u.id;loadTrades().catch(e=>status(e.message))}});
$('tradeDate').value=new Date().toISOString().slice(0,10);
db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){trades=[];journalReady=false;journalLoadedFor=null;drawTrades();setTimeout(syncAdvisorVisibility,0)}if(event==='SIGNED_IN'){journalLoadedFor=null;setTimeout(()=>{const u=state().user;if(u){journalLoadedFor=u.id;loadTrades().catch(e=>status(e.message))}},400)}});
setTimeout(()=>{populate();updatePanels();if(state().user){journalLoadedFor=state().user.id;loadTrades().catch(e=>status(e.message))}const hash=location.hash.slice(1);if(['overview','holdings','analytics','activity','plan','advisor'].includes(hash))setView(hash);fetchOffers()},350);
