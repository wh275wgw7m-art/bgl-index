(()=>{const mq=matchMedia('(max-width:700px)');
const paths=['/','/items/','/trading/','/vault/'];
const icons=['m3 10 9-7 9 7v10h-6v-7H9v7H3z','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 7h18l-4-4 M21 17H3l4 4','M3 7h18v14H3z M8 7V4h8v3 M3 13h18','M5 12h.01 M12 12h.01 M19 12h.01'];
const svg=i=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[i]+'"/></svg>';
const nav=document.createElement('nav');nav.className='bn-mobile-extra';nav.setAttribute('aria-label','Mobile navigation');
const active=paths.findIndex((p,i)=>i===0?location.pathname==='/':location.pathname.startsWith(p));
['Home','Items','Trading','Portfolio'].forEach((label,i)=>{const a=document.createElement('a');a.href=paths[i];a.innerHTML=svg(i)+label;if(active===i)a.setAttribute('aria-current','page');nav.append(a)});
const more=document.createElement('button');more.type='button';more.innerHTML=svg(4)+'More';more.setAttribute('aria-expanded','false');nav.append(more);
const menu=document.createElement('div');menu.className='bn-mobile-menu';menu.hidden=true;
for(const [label,url] of [['Price alerts','/alerts/'],['Notifications','/notifications/'],['Market trends','/#history'],['Fair Play','/fair-play/']]){const a=document.createElement('a');a.textContent=label;a.href=url;menu.append(a)}
const guide=document.createElement('button');guide.type='button';guide.textContent='Quick Guide';guide.onclick=()=>{close();document.getElementById('bn-guide-launcher')?.click()};menu.append(guide);
const menuIcons=['M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4','M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18 M10 21h4','M3 17l6-6 4 4 8-10','M12 3l8 4v6c0 4-8 8-8 8s-8-4-8-8V7z','M3 5h8v15H3z M13 5h8v15h-8z'];
[...menu.children].forEach((el,i)=>{const label=el.textContent;el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+menuIcons[i]+'"/></svg><span></span>';el.lastChild.textContent=label});
const close=()=>{menu.hidden=true;more.setAttribute('aria-expanded','false')};
more.onclick=()=>{menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden))};
document.body.append(nav,menu);
if(mq.matches){
 const warm=()=>{if(navigator.connection?.saveData)return;navigator.serviceWorker?.ready.then(reg=>reg.active?.postMessage({type:'BN_WARM_SHELLS'})).catch(()=>{})};
 if(document.readyState==='complete')setTimeout(warm,1200);else window.addEventListener('load',()=>setTimeout(warm,1200),{once:true});
 nav.addEventListener('click',e=>{const a=e.target.closest('a');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;if(a.pathname===location.pathname&&!location.search&&!location.hash){e.preventDefault();return}nav.querySelectorAll('a').forEach(el=>el.removeAttribute('aria-current'));a.setAttribute('aria-current','page')});
 window.addEventListener('pageshow',()=>{nav.querySelectorAll('a').forEach(a=>{if(a.pathname===location.pathname)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})});
}

document.addEventListener('click',e=>{if(!nav.contains(e.target)&&!menu.contains(e.target)&&!e.target.closest('.bn-app-account'))close();const root=document.querySelector('header.bn-header .bn-identity');if(root&&!root.contains(e.target)){root.classList.remove('bn-mobile-open');root.querySelector('.bn-header-avatar')?.setAttribute('aria-expanded','false')}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){close();document.querySelector('.bn-mobile-open')?.classList.remove('bn-mobile-open')}});
function compactPanel(panel,key,title,summary){
 if(!panel)return;
 let button=panel.querySelector(':scope > .bn-compact-toggle');
 if(!button){
  button=document.createElement('button');button.type='button';button.className='bn-compact-toggle';
  button.innerHTML='<span class="bn-compact-title"></span><span class="bn-compact-summary"></span><span class="bn-compact-arrow" aria-hidden="true">⌄</span>';
  button.firstChild.textContent=title;
  let open=key==='market';try{const saved=localStorage.getItem('bn-native:'+key);if(saved!==null)open=saved==='1'}catch{}
  const apply=()=>{panel.classList.toggle('bn-compact-closed',!open);button.setAttribute('aria-expanded',String(open))};
  button.onclick=()=>{open=!open;apply();try{localStorage.setItem('bn-native:'+key,open?'1':'0')}catch{}};
  panel.classList.add('bn-compact-panel');panel.prepend(button);apply();
 }
 const label=button.querySelector('.bn-compact-summary'),value=summary();
 if(label.textContent!==value)label.textContent=value;
}
function compact(){
 const val=id=>document.getElementById(id)?.textContent.trim()||'—';
 if(location.pathname==='/'){
 compactPanel(document.querySelector('.market-panel'),'market','Market activity',()=>val('tracked-count')+' items · '+val('bn-home-offers')+' offers');
 compactPanel(document.querySelector('.bn-sentiment'),'direction','Market direction',()=> '24h estimates');
 compactPanel(document.querySelector('.feed-panel'),'offers','Latest offers',()=>val('active-count')==='—'?'Loading…':val('active-count')+' active');
 compactPanel(document.querySelector('.bn-home-chat'),'chat','General chat',()=> 'Live preview');
 const featuredWrap=document.querySelector('.bn-feature-item-wrap');
 if(featuredWrap&&!featuredWrap.dataset.nativeSwipe){
 featuredWrap.dataset.nativeSwipe='1';let x=0,y=0;
 featuredWrap.addEventListener('touchstart',e=>{x=e.changedTouches[0].clientX;y=e.changedTouches[0].clientY},{passive:true});
 featuredWrap.addEventListener('touchend',e=>{if(!mq.matches)return;const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)document.getElementById(dx<0?'next-feature':'prev-feature')?.click()},{passive:true});
 }
 const f=document.querySelector('#featured');if(f)f.classList.toggle('bn-native-loading',!f.querySelector('.feature:not([hidden])'));
 }
 if(location.pathname.startsWith('/vault/')){
 compactPanel(document.querySelector('.bn-wealth-card'),'wealth','Wealth allocation',()=> 'View breakdown');
 compactPanel(document.querySelector('.action-strip'),'steps','Your next steps',()=> 'Portfolio guidance');
 compactPanel(document.querySelector('.vault-history'),'insights','Portfolio insights',()=> 'View details');
 }
 const group=document.querySelector('.bn-mobile-catalog-controls');
 if(group)document.querySelectorAll('#items .bn-app-filter:not(.bn-v4-collection)').forEach(b=>{if(!group.contains(b))b.remove()});
 const featured=document.querySelector('#featured');
 if(featured&&location.pathname==='/')for(const f of featured.children){
  const name=f.querySelector('strong')?.textContent.trim(),img=f.querySelector('img');
  if(!name||!img||img.complete&&img.naturalWidth>0)continue;
  const row=[...document.querySelectorAll('#items tbody tr')].find(r=>r.querySelector('.item-name span')?.textContent.trim()===name);
  const src=row?.querySelector('.item-name img')?.getAttribute('src');
  if(src&&img.getAttribute('src')!==src)img.src=src;
 }
}
function bind(){
if(mq.matches){
compact();
const hero=document.querySelector('body:has(.vault-tabs) section.hero');
if(hero&&!hero.querySelector('.bn-app-ai')){const b=document.createElement('button');b.type='button';b.className='bn-app-ai';b.textContent='Neptune AI';b.onclick=()=>document.getElementById('advisorLauncher')?.click();hero.append(b)}
const notice=document.getElementById('notice');if(notice)notice.classList.toggle('bn-app-ready',/^Private Vault ready/i.test(notice.textContent.trim()));
const actions=document.querySelector('#bn-catalog-return .bn-catalog-actions');
if(actions&&!actions.querySelector('.bn-app-account')){const b=document.createElement('button');b.type='button';b.className='bn-app-account';b.setAttribute('aria-label','Account');b.textContent='♙';b.onclick=()=>{const logout=document.getElementById('bn-catalog-signout');const login=document.getElementById('home-login');if(logout&&!logout.hidden){const entry=menu.querySelector('[data-account-action]')||document.createElement('button');entry.type='button';entry.dataset.accountAction='1';entry.textContent='Sign out';entry.onclick=()=>{close();logout.click()};if(!entry.parentNode)menu.append(entry);menu.hidden=false;more.setAttribute('aria-expanded','true')}else login?.click()};actions.append(b)}
const filter=document.querySelector('#items .toolbar:has(#category)');
if(filter&&!document.querySelector('#items .bn-mobile-catalog-controls')&&!document.querySelector('#items .bn-app-filter:not(.bn-v4-collection)')){const b=document.createElement('button');b.type='button';b.className='bn-app-filter';b.textContent='Filters · Sort · Watchlist  ⌄';b.setAttribute('aria-expanded','false');b.onclick=()=>{const open=filter.classList.toggle('bn-app-filters-open');b.setAttribute('aria-expanded',String(open))};filter.before(b)}
for(const id of ['catalog-search','item-search','search']){const el=document.getElementById(id);if(el){if(!el.dataset.originalPlaceholder)el.dataset.originalPlaceholder=el.placeholder;el.placeholder=id==='search'?'Search offers…':'Search any item…'}}
const toolbar=document.querySelector('#items .toolbar:has(#category)');
if(toolbar&&!toolbar.dataset.mobileImport){const imp=[...toolbar.querySelectorAll('button')].find(b=>/import browser watchlist/i.test(b.textContent));if(imp){toolbar.dataset.mobileImport='1';const entry=document.createElement('button');entry.type='button';entry.textContent='Import browser watchlist';entry.onclick=()=>{close();imp.click()};menu.append(entry);imp.classList.add('bn-mobile-import-source')}}

}
const a=document.querySelector('header.bn-header .bn-header-avatar');if(a&&!a.dataset.mobileBound){a.dataset.mobileBound='1';const toggle=()=>{if(!mq.matches)return;const open=a.parentElement.classList.toggle('bn-mobile-open');a.setAttribute('aria-expanded',String(open))};a.addEventListener('click',toggle);a.addEventListener('keydown',e=>{if(mq.matches&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggle()}})}if(a){if(mq.matches){a.tabIndex=0;a.setAttribute('role','button');a.setAttribute('aria-label','Account menu')}else{a.removeAttribute('tabindex');a.removeAttribute('role');a.removeAttribute('aria-label');a.parentElement.classList.remove('bn-mobile-open')}}}
let bindQueued=false;
new MutationObserver(()=>{if(bindQueued)return;bindQueued=true;requestAnimationFrame(()=>{bindQueued=false;bind()})}).observe(document.body,{childList:true,subtree:true});mq.addEventListener('change',()=>{if(!mq.matches)for(const el of document.querySelectorAll('[data-original-placeholder]'))el.placeholder=el.dataset.originalPlaceholder;bind();close()});bind();
})();

(()=>{const mq=matchMedia('(max-width:700px)');const svg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>';
function setup(){if(!mq.matches)return;const login=document.querySelector('header.bn-header #login');if(login&&!login.querySelector('.bn-mobile-login-icon')){const s=document.createElement('span');s.className='bn-mobile-login-icon';s.innerHTML=svg;login.append(s);login.setAttribute('aria-label','Sign in / Register')}
const gate=document.getElementById('gate');if(gate&&!gate.querySelector('.bn-mobile-gate-icon')){const s=document.createElement('span');s.className='bn-mobile-gate-icon';s.innerHTML='<svg viewBox="0 0 24 24" stroke-width="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M16 10h5v5h-5a2.5 2.5 0 0 1 0-5z"/></svg>';gate.prepend(s)}
const menu=document.querySelector('.bn-mobile-menu'),footer=document.querySelector('footer.bn-unified-footer');if(menu&&footer){for(const a of footer.querySelectorAll('a[href]')){if([...menu.querySelectorAll('a')].some(x=>x.href===a.href))continue;const b=a.cloneNode(true);menu.append(b)}const pref=[...footer.querySelectorAll('button')].find(b=>b.textContent.trim()==='Analytics preferences');if(pref&&!menu.querySelector('[data-analytics-link]')){const b=document.createElement('button');b.type='button';b.dataset.analyticsLink='1';b.textContent='Analytics preferences';b.onclick=()=>{menu.hidden=true;document.querySelector('.bn-mobile-extra button')?.setAttribute('aria-expanded','false');pref.click()};menu.append(b)}if(pref)document.body.classList.add('bn-mobile-legal-ready')}
if(location.pathname==='/'){const items=document.querySelector('#home>#items');if(items&&!document.querySelector('.bn-mobile-catalog-link')){const a=document.createElement('a');a.className='bn-mobile-catalog-link';a.href='/items/';a.textContent='Browse full item catalog  →';items.before(a)}if(items)items.classList.add('bn-mobile-home-catalog')}
}
let queued=false;new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;setup()})}}).observe(document.body,{childList:true,subtree:true});mq.addEventListener('change',setup);setup();
})();
