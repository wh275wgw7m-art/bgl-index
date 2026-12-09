const fs=require('node:fs');
const {LEGACY_REFERENCE,latestBaselineObservation,updateBaseline}=require('./item-baselines.cjs');
const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/1BqX3JgF_tqZXv0YXSUKZj7vXZIL8MO1VeHlFqAcUpCU/values/Items!A1:N');
url.search=new URLSearchParams({majorDimension:'ROWS',valueRenderOption:'UNFORMATTED_VALUE'});
const norm=s=>String(s??'').trim().toLowerCase().replace(/[’]/g,"'");
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const number=v=>typeof v==='number'?v:typeof v==='string'&&/^\d+(\.\d+)?$/.test(v.trim())?Number(v):NaN;
async function readSheet(token) {
  if (!token?.trim()) throw Error('Missing Sheets access token');
  let response;
  try {
    response=await fetch(url,{
      headers:{Authorization:'Bearer '+token},
      redirect:'error',
      signal:AbortSignal.timeout(30000)
    });
  } catch {
    throw Error('Sheets request failed');
  }
  if (!response.ok) throw Error('Sheets HTTP '+response.status);
  let values;
  try { ({values}=await response.json()); }
  catch { throw Error('Invalid Sheets response'); }
  if (!Array.isArray(values)||!values.every(Array.isArray)) throw Error('Invalid Sheets rows');
  const [labels,...rows]=values;
  if (!labels||!/item name/i.test(labels[0])||!/^price/i.test(labels[1])||!/^unit/i.test(labels[2])||!/game item id/i.test(labels[13])) {
    throw Error('Unexpected sheet headers');
  }
  return rows;
}
async function main(){
const args=process.argv.slice(2);
if (args.some(arg=>arg!=='--dry-run')) throw Error('Usage: node scripts/sync-sheet.cjs [--dry-run]');
const dryRun=args.includes('--dry-run');
const rows=await readSheet(process.env.SHEET_TOKEN);
const items=JSON.parse(fs.readFileSync('items.json','utf8')),byName=new Map(items.map(i=>[norm(i.name),i])),slugs=new Set(items.map(i=>i.slug)),counts=new Map();for(const r of rows){const k=norm(r[0]);counts.set(k,(counts.get(k)||0)+1)}
let market;
try { market=JSON.parse(fs.readFileSync('data.json','utf8')); }
catch (error) { console.warn('Market data unavailable:',error.code??error.name); }
let changed=0,added=0,skipped=0,deferred=0,icons=0,baselineResets=0,unchangedPrices=0;const missing=[];
async function verified(candidate){try{const p=await fetch(candidate,{signal:AbortSignal.timeout(8000),redirect:'error'});const type=p.headers.get('content-type')||'';await p.body?.cancel();return p.ok&&type.startsWith('image/')?candidate:''}catch{return ''}}
let lookups=0;
const decode=s=>s.replace(/&(?:amp|quot|apos|#39|#x27|nbsp|lt|gt);/gi,x=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&#39;':"'",'&#x27;':"'",'&nbsp;':' ','&lt;':'<','&gt;':'>'}[x.toLowerCase()]||x));
async function wikiApi(name){
try{
const u=new URL('https://growtopiawiki.com/api.php');u.search=new URLSearchParams({action:'query',format:'json',formatversion:'2',titles:name,prop:'pageimages|images',piprop:'original',pilicense:'any',imlimit:'max'});
const r=await fetch(u,{signal:AbortSignal.timeout(10000)});if(!r.ok)return '';
const p=(await r.json()).query?.pages?.[0];if(!p||p.missing||norm(p.title)!==norm(name))return '';
const exact=(p.images||[]).filter(i=>norm(i.title.replace(/^File:/i,'').replace(/\.(png|gif|webp)$/i,'').replaceAll('_',' '))===norm(name));
let candidate=p.original?.source;
if(exact.length===1){u.search=new URLSearchParams({action:'query',format:'json',formatversion:'2',titles:exact[0].title,prop:'imageinfo',iiprop:'url'});const q=await fetch(u,{signal:AbortSignal.timeout(10000)});if(q.ok)candidate=(await q.json()).query?.pages?.[0]?.imageinfo?.[0]?.url||candidate}
if(candidate&&/^https:\/\/(?:cdn\.)?growtopiawiki\.com\/[^?#]+\.(?:png|gif|webp)$/i.test(candidate))return await verified(candidate);
}catch(e){console.warn('Wiki API:',name,e.message)}
return '';
}
async function lookupId(name){
const known={'draconic guardian':15910,'immortal da vinci wings':16262,'immortal swordfish sword':16258};
if(known[norm(name)])return await verified('https://cdn.growtopiawiki.com/sprites/'+known[norm(name)]+'.png');
try{const response=await fetch('https://setplannergt.com/item/'+slug(name),{signal:AbortSignal.timeout(10000),redirect:'error'});if(!response.ok)return '';const html=await response.text();const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);if(!heading||norm(decode(heading[1].replace(/<[^>]+>/g,'').trim()))!==norm(name))return '';const plain=html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');const id=plain.match(/\bItem ID\s+(\d+)\b/i)?.[1];if(id)return await verified('https://cdn.growtopiawiki.com/sprites/'+id+'.png')}catch(e){console.warn('Item ID lookup:',name,e.message)}return '';
}
async function discover(name){
if(lookups++>=100)return '';
const idIcon=await lookupId(name);if(idIcon)return idIcon;
const api=await wikiApi(name);if(api)return api;
try{
const page='https://growtopiawiki.com/w/'+encodeURIComponent(name.replaceAll(' ','_'));
const response=await fetch(page,{signal:AbortSignal.timeout(10000),headers:{'User-Agent':'BUYNEPTUNE catalog sync (https://buyneptune.com/)'}});
if(!response.ok||new URL(response.url).hostname!=='growtopiawiki.com')return '';
const html=await response.text();
const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
if(!heading||norm(decode(heading[1].replace(/<[^>]+>/g,'').trim()))!==norm(name))return '';
const candidates=new Set();
for(const match of html.matchAll(/<img\b[^>]*>/gi)){
const tag=match[0],alt=tag.match(/\balt\s*=\s*["']([^"']*)["']/i),src=tag.match(/\bsrc\s*=\s*["']((?:https:)?\/\/cdn\.growtopiawiki\.com\/sprites\/\d+\.png)["']/i);
if(alt&&src&&norm(decode(alt[1]).replace(/\.(png|gif|webp)$/i,'').replaceAll('_',' '))===norm(name))candidates.add(src[1].startsWith('//')?'https:'+src[1]:src[1]);
}
if(candidates.size===1)return await verified([...candidates][0]);
}catch(e){console.warn('Wiki lookup failed:',name,e.message)}
return '';
}
async function sprite(r){const id=number(r[13]);const ref=String(r[11]??'').trim();const candidate=Number.isSafeInteger(id)&&id>0?'https://cdn.growtopiawiki.com/sprites/'+id+'.png':/^https:\/\/cdn\.growtopiawiki\.com\/sprites\/\d+\.png$/.test(ref)?ref:'';return (candidate?await verified(candidate):'')||await discover(String(r[0]).trim())}
for(const r of rows){const name=String(r[0]??'').trim(),key=norm(name),old=byName.get(key),price=number(r[1]),unit=String(r[2]??'').trim().toUpperCase(),factor={BGL:1,DL:.01,WL:.0001}[unit],qty=r[4]==null||r[4]===''?1:number(r[4]),bpi=r[5]==null||r[5]===''?LEGACY_REFERENCE:number(r[5]),sens=number(r[7]);if(!name||name.length>160||counts.get(key)>1||!factor||!(price>0)||!(qty>0)||!(bpi>=1&&bpi<=30)){skipped++;continue}
const sensitivity=old?.sensitivity??(Number.isFinite(sens)&&sens>=0&&sens<=1?sens:1);// Keep workbook normalization independent of the live baseline.
const denom=1+sensitivity*(LEGACY_REFERENCE/bpi-1);const base=Number((price*factor/qty/denom).toPrecision(10));if(!(base>=.00000001&&base<=10000)||old&&(base/old.base>3||base/old.base<1/3)){skipped++;continue}
const s=slug(name);if(!old&&(!s||slugs.has(s))){skipped++;continue}
const item=old||{name,slug:s,icon:'',category:String(r[3]||'—').slice(0,80),base,sensitivity};const before=JSON.stringify(item);
const now=Date.now();
const observation=latestBaselineObservation(market,now);
if ((!old||Number(old.base)!==base)&&!observation) { deferred++;continue; }
const priceChanged=old&&Number(old.base)!==base;
Object.assign(item,updateBaseline(old,{...item,base,sensitivity},observation,now));
if (priceChanged) baselineResets++;
else if (old) unchangedPrices++;
const gameItemId=number(r[13]);if(Number.isSafeInteger(gameItemId)&&gameItemId>0)item.gameItemId=gameItemId;
const collection=String(r[10]??'').trim();
if(collection)item.collection=collection;
if(collection.toLowerCase()==='legendary'){
 item.tradeable=false;
 item.priceNote=norm(name)==='whip of truth'?'Untradable legendary item. Recipe cost depends on Legendary Clash medal pushing.':'Untradable legendary item. Displayed price estimates the recipe cost, not a tradable item.';
}else if(item.priceNote&&item.tradeable===false){delete item.priceNote;delete item.tradeable}
if(!item.icon){item.icon=await sprite(r);if(item.icon)icons++;else missing.push(name)}if(!old){items.push(item);byName.set(key,item);slugs.add(s);added++}else if(JSON.stringify(item)!==before)changed++;
}
for(const item of items){if(item.icon||missing.includes(item.name))continue;const icon=await discover(item.name);if(icon){item.icon=icon;icons++;changed++}else missing.push(item.name)}
console.log(JSON.stringify({dryRun,reviewed:rows.length,changed,added,skipped,deferred,baselineResets,unchangedPrices,icons,missing},null,2));if(!dryRun&&(changed||added))fs.writeFileSync('items.json',JSON.stringify(items,null,2)+'\n');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
