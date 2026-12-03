import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const items=JSON.parse(fs.readFileSync('items.json','utf8'));
const api='https://growtopia.fandom.com/api.php';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
async function get(url){return fetch(url,{signal:AbortSignal.timeout(15000),headers:{'User-Agent':'BUYNEPTUNE sprite maintenance/1.0'}})}
async function valid(url){try{const u=new URL(url);if(u.protocol!=='https:'||!['cdn.growtopiawiki.com','static.wikia.nocookie.net','growtopia.fandom.com'].includes(u.hostname))return false;const r=await get(url);if(!r.ok||!/^image\/(png|gif|webp|jpeg)/i.test(r.headers.get('content-type')||''))return false;const b=new Uint8Array(await r.arrayBuffer());return b.length>32&&b.length<5000000&&((b[0]===137&&b[1]===80)||(b[0]===71&&b[1]===73)||(b[0]===255&&b[1]===216)||(b[0]===82&&b[1]===73&&b[8]===87));}catch{return false}}
async function lookup(name){const q=new URLSearchParams({action:'query',format:'json',redirects:'1',prop:'pageimages',piprop:'original',titles:name});const r=await get(api+'?'+q);if(!r.ok)return null;const j=await r.json();const p=Object.values(j.query?.pages||{})[0];if(!p||p.missing!==undefined||p.title.toLowerCase()!==name.toLowerCase())return null;const url=p.original?.source;return url&&await valid(url)?url:null}
let html=fs.readFileSync('index.html','utf8'),changed=0;
for(const i of items){if(i.icon)continue;try{const url=await lookup(i.name);if(!url){console.log('Unresolved:',i.name);continue}const needle='<span>'+esc(i.name)+'</span></span></th>';if(!html.includes(needle)){console.log('Missing homepage row:',i.name);continue}html=html.replace(needle,'<img src="'+esc(url)+'" alt="" width="32" height="32" loading="lazy" decoding="async">'+needle);i.icon=url;changed++;console.log('Resolved:',i.name)}catch(e){console.log('Lookup failed:',i.name,e.message)}}
if(changed){fs.writeFileSync('items.json',JSON.stringify(items,null,2)+'\n');fs.writeFileSync('index.html',html);execFileSync(process.execPath,['scripts/generate-items.cjs'],{stdio:'inherit'});}
console.log('Resolved:',changed,'Remaining:',items.filter(i=>!i.icon).length);
