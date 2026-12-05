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
const close=()=>{menu.hidden=true;more.setAttribute('aria-expanded','false')};
more.onclick=()=>{menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden))};
document.body.append(nav,menu);
document.addEventListener('click',e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))close();const root=document.querySelector('header.bn-header .bn-identity');if(root&&!root.contains(e.target)){root.classList.remove('bn-mobile-open');root.querySelector('.bn-header-avatar')?.setAttribute('aria-expanded','false')}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){close();document.querySelector('.bn-mobile-open')?.classList.remove('bn-mobile-open')}});
function bind(){
if(mq.matches){
for(const id of ['catalog-search','item-search']){const el=document.getElementById(id);if(el){if(!el.dataset.originalPlaceholder)el.dataset.originalPlaceholder=el.placeholder;el.placeholder='Search any item…'}}
const toolbar=document.querySelector('#items .toolbar:has(#category)');
if(toolbar&&!toolbar.dataset.mobileImport){const imp=[...toolbar.querySelectorAll('button')].find(b=>/import browser watchlist/i.test(b.textContent));if(imp){toolbar.dataset.mobileImport='1';const entry=document.createElement('button');entry.type='button';entry.textContent='Import browser watchlist';entry.onclick=()=>{close();imp.click()};menu.append(entry);imp.classList.add('bn-mobile-import-source')}}

}
const a=document.querySelector('header.bn-header .bn-header-avatar');if(a&&!a.dataset.mobileBound){a.dataset.mobileBound='1';const toggle=()=>{if(!mq.matches)return;const open=a.parentElement.classList.toggle('bn-mobile-open');a.setAttribute('aria-expanded',String(open))};a.addEventListener('click',toggle);a.addEventListener('keydown',e=>{if(mq.matches&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggle()}})}if(a){if(mq.matches){a.tabIndex=0;a.setAttribute('role','button');a.setAttribute('aria-label','Account menu')}else{a.removeAttribute('tabindex');a.removeAttribute('role');a.removeAttribute('aria-label');a.parentElement.classList.remove('bn-mobile-open')}}}
new MutationObserver(bind).observe(document.body,{childList:true,subtree:true});mq.addEventListener('change',()=>{if(!mq.matches)for(const el of document.querySelectorAll('[data-original-placeholder]'))el.placeholder=el.dataset.originalPlaceholder;bind();close()});bind();
})();