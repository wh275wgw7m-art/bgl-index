/* BUYNEPTUNE universal page guide: navigation and truthful feature tips, not an AI chatbot. */
(()=>{'use strict';

// Unified compact footer across BUYNEPTUNE pages.

function bnOpenSignIn(db,redirectTo){
  if(!db?.auth)return;
  document.getElementById('bn-auth-overlay')?.remove();
  const overlay=document.createElement('div');overlay.id='bn-auth-overlay';
  overlay.style.cssText='position:fixed;inset:0;z-index:99999;background:#00111bdc;display:grid;place-items:center;padding:16px';
  const panel=document.createElement('section');panel.style.cssText='width:min(420px,100%);background:#072638;color:#e4eff5;border:1px solid #c9a75b;border-radius:16px;padding:24px;box-sizing:border-box;max-height:min(90vh,720px);overflow-y:auto;box-shadow:0 16px 50px #0009;font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif';
  const title=document.createElement('h2');title.textContent='Sign in to BUYNEPTUNE';title.style.cssText='color:#f5d083;margin:0 0 10px;padding-right:42px;font-family:Georgia,serif;font-size:clamp(23px,4vw,29px);line-height:1.15;letter-spacing:-.3px';
  const subtitle=document.createElement('p');subtitle.textContent='Browse freely, or sign in to save your portfolio, alerts and trades.';subtitle.style.cssText='color:#afc8d6;font-size:14px;line-height:1.5;margin:0 0 16px';
  const status=document.createElement('p');status.setAttribute('role','status');status.style.cssText='color:#a8e4e6;font-size:13px;min-height:18px';
  const btn=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='display:block;width:100%;padding:11px;margin:9px 0;border:1px solid #517b90;border-radius:9px;background:#123c50;color:#fff;font-weight:700;font-family:inherit;font-size:14px;line-height:1.3;cursor:pointer';b.onclick=fn;return b};
  const login=async(provider)=>{status.textContent='Opening '+provider+' sign-in…';const {error}=await db.auth.signInWithOAuth({provider,options:{redirectTo:redirectTo||location.href}});if(error)status.textContent=error.message};
  const email=document.createElement('input');email.type='email';email.autocomplete='email';email.placeholder='Email address';email.setAttribute('aria-label','Email address');email.style.cssText='box-sizing:border-box;width:100%;padding:11px;border:1px solid #517b90;border-radius:8px;background:#041b2a;color:white';
  const providerButton=(label,provider,svg)=>{
    const b=btn(label,()=>login(provider));
    b.style.position='relative';
    const img=document.createElement('img');
    img.alt='';img.setAttribute('aria-hidden','true');
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    img.style.cssText='position:absolute;left:14px;top:50%;transform:translateY(-50%);width:20px;height:20px;object-fit:contain;pointer-events:none';
    b.prepend(img);
    return b;
  };
  const discordLogo='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 127.14 96.36"><path fill="#5865F2" d="M104.4 8.27A101.3 101.3 0 0 0 79.73.5a72.1 72.1 0 0 0-3.16 6.5 93.7 93.7 0 0 0-28.01 0A72.1 72.1 0 0 0 45.4.5a101.3 101.3 0 0 0-24.67 7.77C5.1 31.35.87 53.85 2.99 76.03a101.9 101.9 0 0 0 30.26 15.34 73.8 73.8 0 0 0 6.48-10.53 65.8 65.8 0 0 1-10.21-4.94c.86-.63 1.7-1.29 2.51-1.97a72.7 72.7 0 0 0 62.08 0c.82.68 1.66 1.34 2.52 1.97a65.8 65.8 0 0 1-10.23 4.95 73.8 73.8 0 0 0 6.48 10.52 101.9 101.9 0 0 0 30.26-15.34c2.49-25.7-4.25-48-17.74-67.76ZM42.45 65.5c-5.94 0-10.81-5.45-10.81-12.13s4.77-12.14 10.81-12.14c6.1 0 10.91 5.5 10.81 12.14 0 6.68-4.77 12.13-10.81 12.13Zm42.24 0c-5.94 0-10.81-5.45-10.81-12.13s4.77-12.14 10.81-12.14c6.1 0 10.91 5.5 10.81 12.14 0 6.68-4.77 12.13-10.81 12.13Z"/></svg>';
  const googleLogo='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.75 7.18l7.73 6C44.43 38.03 46.98 31.89 46.98 24.55Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.77-4.59l-7.98-6.2A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>';
  panel.append(title,subtitle,providerButton('Continue with Discord','discord',discordLogo),providerButton('Continue with Google','google',googleLogo),email,btn('Continue with Email',async()=>{if(!email.validity.valid||!email.value){status.textContent='Enter a valid email address.';return}status.textContent='Sending…';const {error}=await db.auth.signInWithOtp({email:email.value.trim(),options:{emailRedirectTo:redirectTo||location.href}});status.textContent=error?error.message:'Check your email for the sign-in link.'}),status,btn('Continue as guest',()=>overlay.remove()));
  const close=btn('×',()=>overlay.remove());close.setAttribute('aria-label','Close sign-in dialog');close.title='Close';close.style.cssText='position:absolute;right:14px;top:14px;display:grid;place-items:center;width:34px;height:34px;padding:0;margin:0;background:#123c50;border:1px solid #517b90;border-radius:8px;color:#e4eff5;font:400 24px/1 system-ui,sans-serif;cursor:pointer';
  panel.style.position='relative';panel.append(close);overlay.append(panel);overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove()});document.addEventListener('keydown',function esc(e){if(e.key==='Escape'){overlay.remove();document.removeEventListener('keydown',esc)}});
  document.body.append(overlay);
}
window.bnOpenSignIn=bnOpenSignIn;

function installFooter(){
  const footers=[...document.querySelectorAll('footer')].filter(f=>f.querySelector('.legal-links'));
  if(!footers.length)return;
  if(!document.getElementById('bn-unified-footer-style')){
    const style=document.createElement('style');style.id='bn-unified-footer-style';
    style.textContent=`
      footer.bn-unified-footer{box-sizing:border-box!important;margin:18px 0 12px!important;padding:16px 2px!important;border:0!important;border-top:1px solid #36596b!important;border-radius:0!important;background:transparent!important;color:#d7e5ee!important;box-shadow:none!important;text-align:left!important;max-width:100%!important}
      .bn-unified-footer .bn-footer-head,.bn-unified-footer .bn-footer-bottom{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .bn-unified-footer .bn-footer-brand{display:flex;align-items:center;gap:10px}
      .bn-unified-footer .bn-footer-mark{width:38px;height:38px;border:1px solid #b9964d;border-radius:10px;display:grid;place-items:center;color:#f1c976;background:#12394a;font-size:23px}
      .bn-unified-footer .bn-footer-brand strong{display:block;font-size:14px;letter-spacing:.06em;color:#f3ce82}
      .bn-unified-footer .bn-footer-brand small,.bn-unified-footer .bn-footer-tag,.bn-unified-footer .bn-footer-bottom{font-size:11px;color:#9bb6c7}
      .bn-unified-footer .bn-footer-divider{height:1px;background:#315166;margin:12px 0}
      .bn-unified-footer .legal-links{display:flex!important;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px 22px;margin:0!important;padding:0!important}
      .bn-unified-footer .legal-links a{display:inline-flex;align-items:center;gap:7px;color:#d7e5ee!important;font-size:12px;text-decoration:none!important;white-space:nowrap;padding:5px 2px}
      .bn-unified-footer .legal-links a:hover,.bn-unified-footer .legal-links a:focus-visible{color:#ffda83!important;text-decoration:underline!important}
      .bn-unified-footer .bn-footer-link-icon{color:#e9c374;font-size:15px}
      .bn-unified-footer .bn-footer-bottom{line-height:1.5}
      @media(max-width:600px){footer.bn-unified-footer{padding:13px 2px!important;margin:12px 0 84px!important}.bn-unified-footer .bn-footer-tag{display:none}.bn-unified-footer .legal-links{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 9px}.bn-unified-footer .legal-links a{white-space:normal;font-size:11px}.bn-unified-footer .bn-footer-bottom{font-size:10px;gap:5px}}
    `;
    document.head.append(style);
  }
  const icons=['▤','♙','♢','✉'];
  for(const footer of footers){
    if(footer.classList.contains('bn-unified-footer'))continue;
    const existing=footer.querySelector('.legal-links');
    const links=[...existing.querySelectorAll('a')].map((a,i)=>({href:a.getAttribute('href'),label:a.textContent.trim(),target:a.getAttribute('target'),rel:a.getAttribute('rel'),icon:icons[i]||'•'}));
    footer.classList.add('bn-unified-footer');
    footer.replaceChildren();
    const head=document.createElement('div');head.className='bn-footer-head';
    const brand=document.createElement('div');brand.className='bn-footer-brand';
    const mark=document.createElement('span');mark.className='bn-footer-mark';mark.textContent='♆';mark.setAttribute('aria-hidden','true');
    const brandText=document.createElement('span');brandText.innerHTML='<strong>BUYNEPTUNE</strong><small>Growtopia Market Tracker</small>';
    brand.append(mark,brandText);
    const tag=document.createElement('span');tag.className='bn-footer-tag';tag.textContent='Independent fan-made platform';
    head.append(brand,tag);
    const nav=document.createElement('nav');nav.className='legal-links';nav.setAttribute('aria-label','Legal and support');
    for(const item of links){const a=document.createElement('a');a.href=item.href;a.textContent=item.label;if(item.target)a.target=item.target;if(item.rel)a.rel=item.rel;const icon=document.createElement('span');icon.className='bn-footer-link-icon';icon.setAttribute('aria-hidden','true');icon.textContent=item.icon;a.prepend(icon);nav.append(a)}
    const bottom=document.createElement('div');bottom.className='bn-footer-bottom';
    const copy=document.createElement('span');copy.textContent='© '+new Date().getFullYear()+' BUYNEPTUNE · All rights reserved';
    const disclaimer=document.createElement('span');disclaimer.textContent='Not affiliated with Ubisoft or Growtopia';
    bottom.append(copy,disclaimer);
    const rule=()=>{const d=document.createElement('div');d.className='bn-footer-divider';return d};
    footer.append(head,rule(),nav,rule(),bottom);
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installFooter,{once:true});else installFooter();

if(document.getElementById('bn-guide'))return;
const path=location.pathname;
const section=path.startsWith('/vault/')?'vault':path.startsWith('/trading/')?'trading':path.startsWith('/alerts/')?'alerts':path.startsWith('/items/')?'item':path.startsWith('/terms/')||path.startsWith('/privacy/')||path.startsWith('/fair-play/')?'legal':'market';
const names={market:'Market Dashboard',vault:'My Portfolio',trading:'Trading Hub',alerts:'Price Alerts',item:'Item Insights',legal:'BUYNEPTUNE'};
const common=[{title:'Market Dashboard',url:'/'},{title:'Trading Hub',url:'/trading/'},{title:'My Portfolio',url:'/vault/'},{title:'Price Alerts',url:'/alerts/'}];
const tips={
market:[['Understand the BGL Index','The BGL Index is an estimated indicator based on unofficial marketplace asking prices. It is not a guaranteed sale price or a recommendation to trade for money.'],['Find an item','Use Browse Items or the item search field to look up an estimated in-game BGL value.'],['Save a portfolio','Open My Portfolio and sign in with Discord to record your own in-game holdings and goals.']],
vault:[['Manage my holdings','In Overview, add items by searching for their names. Enter quantities and purchase costs, then save balances separately.'],['Track trades','Use Activity to record purchases and sales. Journal records do not automatically change your holdings or balance.'],['Ask Neptune AI','On desktop, Neptune AI stays beside your portfolio. On mobile, use the Neptune AI floating button. AI is optional: Gemini mode requires consent; otherwise the assistant uses rule-based responses.']],
trading:[['Post an offer','Sign in with Discord, set your GrowID, then choose an item, buying or selling price, quantity and duration. Complete any permitted exchange in-game.'],['Find an offer','Search by item or GrowID, then filter buying or selling offers. Listing prices are not verified completed trades.'],['Safety reminder','BUYNEPTUNE does not provide escrow and prohibits real-money trading advertisements. Report suspicious listings.']],
alerts:[['Create a price alert','Sign in with Discord, choose an item, a direction (above or below) and a target price.'],['When do alerts trigger?','On-site alerts are evaluated after successful market collection checks. Notifications may be delayed and are not guaranteed.'],['Manage an alert','Use your saved alerts to review, edit or delete existing conditions.']],
item:[['How is this price calculated?','The displayed item price is estimated from its reference value and the latest BGL Index. The chart is modeled rather than recorded item transactions.'],['Add to inventory','Use Add to inventory to save this item in this browser. Visit My Portfolio to maintain a private account-linked portfolio.'],['Create an alert','Use Set price alert to follow this item in Price Alerts.']],
legal:[['About BUYNEPTUNE','BUYNEPTUNE is an independent Growtopia market information and community platform; it is not affiliated with Ubisoft.'],['Contact the community','Use the official BUYNEPTUNE Discord community for general support. Never post account passwords or authentication codes.']]
};
const root=document.createElement('div');root.id='bn-guide';root.innerHTML='<button type="button" id="bn-guide-launcher" aria-label="Open Quick Guide" aria-expanded="false" aria-controls="bn-guide-panel"><span aria-hidden="true">?</span><span class="bn-guide-label">Quick Guide</span></button><aside id="bn-guide-panel" aria-label="BUYNEPTUNE Quick Guide" role="dialog" aria-modal="false" hidden><div class="bn-guide-head"><div><strong>♆ Quick Guide</strong><small>Navigate BUYNEPTUNE in seconds.</small></div><button type="button" id="bn-guide-close" aria-label="Close guide">×</button></div><nav class="bn-guide-tabs" aria-label="Guide sections"></nav><div class="bn-guide-content"></div><p class="bn-guide-note">Need help? <a href="https://discord.gg/JB4MdrtCdm" target="_blank" rel="noopener noreferrer">Join our Discord community ↗</a></p></aside>';
document.body.append(root);
const stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href='/assets/site-guide.css?v=2';document.head.append(stylesheet);
const panel=root.querySelector('#bn-guide-panel'),launcher=root.querySelector('#bn-guide-launcher'),close=root.querySelector('#bn-guide-close');
const style=document.createElement('style');style.textContent=`
#bn-guide #bn-guide-panel{width:min(760px,calc(100vw - 24px));max-height:calc(100dvh - 90px);padding:18px;overflow:auto;box-sizing:border-box;background:#082432;border:1px solid #a98b50;border-radius:16px;box-shadow:0 12px 40px #0008;color:#e5f2f6}
#bn-guide #bn-guide-launcher{border-radius:10px;box-shadow:none}
#bn-guide #bn-guide-launcher{width:46px;height:46px;min-width:46px;padding:0!important;border-radius:50%!important;display:grid;place-items:center}#bn-guide #bn-guide-launcher .bn-guide-label{display:none!important}
#bn-guide .bn-guide-head strong{font-size:clamp(17px,3vw,24px);line-height:1.2}
#bn-guide .bn-guide-head small{font-size:12px;line-height:1.4}
#bn-guide .bn-guide-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:14px 0}
#bn-guide .bn-guide-tabs button{display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 4px;min-width:0;border:1px solid #365b6b;border-radius:8px;background:#0d3040;color:#e5f2f6;font:600 13px system-ui;cursor:pointer}
#bn-guide .bn-guide-tabs button[aria-pressed=true]{background:#f3ca76;color:#092432;border-color:#f3ca76}
#bn-guide .bn-guide-content h3{font:650 17px system-ui;color:#ffda89;margin:16px 0 10px}
#bn-guide .bn-guide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#bn-guide .bn-guide-steps{grid-template-columns:repeat(3,minmax(0,1fr))}
#bn-guide .bn-guide-card{display:flex;flex-direction:column;gap:7px;padding:12px;min-width:0;border:1px solid #365b6b;border-radius:9px;background:#0c2d3c;color:#e5f2f6;text-decoration:none;text-align:left}
#bn-guide .bn-guide-card:hover{border-color:#64dce8;background:#123b4a}
#bn-guide .bn-guide-card strong{font:650 14px system-ui;color:#e5f2f6}
#bn-guide .bn-guide-card small{font:400 12px/1.45 system-ui;color:#b5cdd7}
#bn-guide .bn-guide-card svg{color:#64dce8;width:23px;height:23px}
#bn-guide .bn-guide-tabs svg{width:16px;height:16px;flex:none}
#bn-guide .bn-guide-content details{border:1px solid #365b6b;border-radius:8px;padding:10px;margin:6px 0}
#bn-guide .bn-guide-content summary{cursor:pointer;font:600 13px system-ui}
#bn-guide .bn-guide-content details p{font:400 13px/1.5 system-ui;color:#b5cdd7;margin:8px 0 0}
#bn-guide .bn-guide-note{font-size:12px;margin:14px 0 0}
@media(max-width:600px){#bn-guide #bn-guide-panel{width:calc(100vw - 20px);padding:12px;max-height:calc(100dvh - 85px)}#bn-guide .bn-guide-steps{grid-template-columns:1fr}#bn-guide .bn-guide-tabs button{font-size:11px;gap:3px}#bn-guide .bn-guide-tabs svg{width:13px;height:13px}#bn-guide .bn-guide-card{padding:9px}}

#bn-guide #bn-guide-panel{width:min(380px,calc(100vw - 24px));max-height:min(65dvh,calc(100dvh - 90px));padding:14px;overscroll-behavior:contain}
#bn-guide .bn-guide-head strong{font-size:21px}
#bn-guide .bn-guide-tabs{grid-template-columns:repeat(2,minmax(0,1fr));margin:10px 0}
#bn-guide .bn-guide-content h3{font-size:14px;margin:12px 0 7px}
#bn-guide .bn-guide-grid{grid-template-columns:1fr;gap:6px}
#bn-guide .bn-guide-card{flex-direction:row;align-items:center;gap:10px;padding:9px 10px}
#bn-guide .bn-guide-card>div{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
#bn-guide .bn-guide-card svg{flex:0 0 22px}
#bn-guide .bn-guide-arrow{font-size:22px;color:#b5cdd7}
#bn-guide .bn-guide-quicktips{margin-top:10px;padding:9px 10px;border:1px solid #365b6b;border-radius:8px;font:12px/1.5 system-ui;color:#b5cdd7}
#bn-guide .bn-guide-quicktips strong{color:#ffda89;font-size:13px}
#bn-guide .bn-guide-quicktips ul{margin:5px 0 0;padding-left:17px}
#bn-guide .bn-guide-note{margin:9px 0 0}
@media(max-width:600px){#bn-guide #bn-guide-panel{width:min(380px,calc(100vw - 20px));max-height:min(70dvh,calc(100dvh - 85px));padding:12px}}
`;document.head.append(style);
const icons={search:'M21 21l-5-5 M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0',trade:'M3 7h18l-4-4 M21 17H3l4 4',wallet:'M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7 M21 13h-5v3h5',bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',help:'M12 17h.01 M9 9a3 3 0 1 1 4 3c-1 1-1 1-1 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',tip:'M9 18h6 M10 22h4 M8 15a7 7 0 1 1 8 0l-1 3H9z'};
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'}
const features=[['search','Items & Prices','Browse estimated in-game item prices.','/#items'],['trade','Trading Hub','Find buying and selling offers from players.','/trading/'],['wallet','My Portfolio','Track holdings, wealth and goals.','/vault/'],['bell','Price Alerts','Set target prices and review on-site alerts.','/alerts/']];
const faq=[['What is the BGL Index (BPI)?',tips.market[0][1]],['How are item prices calculated?',tips.item[0][1]],['Is BUYNEPTUNE official?',tips.legal[0][1]]];
const content=root.querySelector('.bn-guide-content'),nav=root.querySelector('.bn-guide-tabs');
function heading(t){const h=document.createElement('h3');h.textContent=t;content.append(h)}
function cards(items){const g=document.createElement('div');g.className='bn-guide-grid';items.forEach(([k,t,d,u])=>{const a=document.createElement('a');a.className='bn-guide-card';a.href=u;a.innerHTML=icon(k);const wrap=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('small'),arrow=document.createElement('span');title.textContent=t;desc.textContent=d;arrow.textContent='›';arrow.className='bn-guide-arrow';arrow.setAttribute('aria-hidden','true');wrap.append(title,desc);a.append(wrap,arrow);a.addEventListener('click',()=>{panel.hidden=true;launcher.setAttribute('aria-expanded','false')});g.append(a)});content.append(g)}
function questions(items){for(const [q,a] of items){const d=document.createElement('details'),summary=document.createElement('summary'),p=document.createElement('p');summary.textContent=q;p.textContent=a;d.append(summary,p);content.append(d)}}
const tabs=[['search','Get Started'],['help','FAQ']];
function show(i){content.replaceChildren();[...nav.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));if(i===0){heading('Main features');cards(features);const box=document.createElement('div');box.className='bn-guide-quicktips';const h=document.createElement('strong');h.textContent='Quick tips';const ul=document.createElement('ul');const lines=section==='market'?['Search using part of an item name.','Explore player offers in Trading Hub.','Save holdings in My Portfolio.']:tips[section].map(x=>x[0]);for(const line of lines){const li=document.createElement('li');li.textContent=line;ul.append(li)}box.append(h,ul);content.append(box)}else{heading('Popular questions');questions(faq);heading(names[section]+' help');questions(tips[section])}panel.scrollTop=0}
tabs.forEach(([k,t],i)=>{const b=document.createElement('button');b.type='button';b.innerHTML=icon(k);b.append(document.createTextNode(t));b.onclick=()=>show(i);nav.append(b)});show(0);
const setOpen=open=>{panel.hidden=!open;launcher.setAttribute('aria-expanded',String(open));if(open)close.focus();else launcher.focus()};
launcher.addEventListener('click',()=>setOpen(panel.hidden));close.addEventListener('click',()=>setOpen(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)setOpen(false)});
document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!root.contains(e.target)){panel.hidden=true;launcher.setAttribute('aria-expanded','false')}});
})();

/* Optional GA4 analytics; no Google requests before opt-in. */
(()=>{const id='G-FMZPLZSCE0',key='bn-analytics-consent';if(window.__bnAnalytics)return;window.__bnAnalytics=true;
const read=()=>{try{return localStorage.getItem(key)}catch{return null}};
let loaded=false;function start(){if(loaded)return;loaded=true;window['ga-disable-'+id]=false;window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};gtag('js',new Date());gtag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname,page_referrer:document.referrer?document.referrer.split(/[?#]/)[0]:''});gtag('event','page_view',{page_location:location.origin+location.pathname});const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.append(s)}
function choose(v){try{localStorage.setItem(key,v)}catch{}if(v==='yes')start();else{window['ga-disable-'+id]=true;for(const c of document.cookie.split(';')){const n=c.split('=')[0].trim();if(/^_ga(?:_|$)/.test(n)){for(const d of ['', ';domain='+location.hostname,';domain=.buyneptune.com'])document.cookie=n+'=;Max-Age=0;path=/'+d}}}document.getElementById('bn-analytics-panel')?.remove()}
function show(){if(document.getElementById('bn-analytics-panel'))return;const p=document.createElement('aside');p.id='bn-analytics-panel';p.setAttribute('aria-label','Analytics preferences');p.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;max-width:350px;z-index:99990;background:#072638;color:#e4eff5;border:1px solid #55717d;border-radius:10px;padding:12px;font:12px/1.45 system-ui;box-shadow:0 4px 16px #0006';const t=document.createElement('p');t.textContent='Allow optional usage statistics to help improve BUYNEPTUNE? All features remain available if you decline.';t.style.margin='0 0 10px';p.append(t);for(const [label,v] of [['Allow analytics','yes'],['Decline','no']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='margin:3px;padding:8px 12px;border:1px solid #55717d;border-radius:6px;background:#12384b;color:#fff;cursor:pointer';b.onclick=()=>choose(v);p.append(b)}document.body.append(p)}
function init(){const f=document.querySelector('footer')||document.body;const b=document.createElement('button');b.type='button';b.textContent='Analytics preferences';b.style.cssText='background:none;border:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit;padding:6px';b.onclick=show;f.append(b);if(read()==='yes')start();else if(read()!=='no')show()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
