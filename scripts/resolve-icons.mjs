import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const items=JSON.parse(fs.readFileSync('items.json','utf8'));
const api='https://growtopia.fandom.com/api.php';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
async function get(url){return fetch(url,{signal:AbortSignal.timeout(15000),headers:{'User-Agent':'BUYNEPTUNE sprite maintenance/1.0'}})}
async function valid(url){try{const u=new URL(url);if(u.protocol!=='https:'||!['cdn.growtopiawiki.com','static.wikia.nocookie.net','growtopia.fandom.com'].includes(u.hostname))return false;const r=await get(url);if(!r.ok||!/^image\/(png|gif|webp|jpeg)/i.test(r.headers.get('content-type')||''))return false;const b=new Uint8Array(await r.arrayBuffer());return b.length>32&&b.length<5000000&&((b[0]===137&&b[1]===80)||(b[0]===71&&b[1]===73)||(b[0]===255&&b[1]===216)||(b[0]===82&&b[1]===73&&b[8]===87));}catch{return false}}
async function lookup(name){
 const known={'Weather Machine - Balloon Warz':4892,'Weather Machine - Comet':2046};
 const candidates=[];
 if(known[name])candidates.push('https://cdn.growtopiawiki.com/sprites/'+known[name]+'.png');
 const page=await get('https://growtopiawiki.com/w/'+encodeURIComponent(name.replaceAll(' ','_')));
 if(page.ok){const html=await page.text();const infobox=html.match(/<(?:table|aside)\b[^>]*class=["'][^"']*infobox[^"']*["'][\s\S]*?<\/(?:table|aside)>/i)?.[0]||'';for(const m of infobox.matchAll(/(?:https:)?\/\/cdn\.growtopiawiki\.com\/sprites\/\d+\.png/g)){candidates.push(m[0].startsWith('//')?'https:'+m[0]:m[0]);break;} }
 for(const url of candidates)if(await valid(url))return url;
 return null;
}
let html=fs.readFileSync('index.html','utf8'),changed=0;
for(const i of items){if(i.icon&&!i.icon.includes('static.wikia.nocookie.net'))continue;try{const url=await lookup(i.name);if(!url){if(i.icon){html=html.replaceAll(esc(i.icon),'');i.icon='';changed++;}console.log('Unresolved:',i.name);continue}const needle='<span>'+esc(i.name)+'</span></span></th>';if(!html.includes(needle)){console.log('Missing homepage row:',i.name);continue}const response=await get(url);if(!response.ok)continue;const bytes=Buffer.from(await response.arrayBuffer());const ext=bytes[0]===137?'png':bytes[0]===71?'gif':bytes[0]===82?'webp':null;if(!ext||bytes.length>5000000)continue;fs.mkdirSync('assets/item-icons',{recursive:true});const local='/assets/item-icons/'+i.slug+'.'+ext;fs.writeFileSync('.'+local,bytes);if(i.icon)html=html.replaceAll(esc(i.icon),local);else html=html.replace(needle,'<img src="'+local+'" alt="" width="32" height="32" loading="lazy" decoding="async">'+needle);i.icon=local;changed++;console.log('Resolved:',i.name)}catch(e){console.log('Lookup failed:',i.name,e.message)}}
if(changed){fs.writeFileSync('items.json',JSON.stringify(items,null,2)+'\n');fs.writeFileSync('index.html',html);execFileSync(process.execPath,['scripts/generate-items.cjs'],{stdio:'inherit'});}
console.log('Resolved:',changed,'Remaining:',items.filter(i=>!i.icon).length);
