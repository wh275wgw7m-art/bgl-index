const fs=require('node:fs');
const url='https://docs.google.com/spreadsheets/d/1BqX3JgF_tqZXv0YXSUKZj7vXZIL8MO1VeHlFqAcUpCU/gviz/tq?tqx=out:json&sheet=Items&headers=1';
const norm=s=>String(s??'').trim().toLowerCase().replace(/[’]/g,"'");
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const number=v=>typeof v==='number'?v:typeof v==='string'&&/^\d+(\.\d+)?$/.test(v.trim())?Number(v):NaN;
async function main(){
const res=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error('Sheet HTTP '+res.status);
const raw=await res.text(),start=raw.indexOf('({'),end=raw.lastIndexOf('})');if(start<0||end<0)throw Error('Unexpected sheet response');
const payload=JSON.parse(raw.slice(start+1,end+1));if(payload.status!=='ok'||!payload.table)throw Error('Sheet query failed');
const labels=payload.table.cols.map(c=>c.label);if(!/item name/i.test(labels[0])||!/^price/i.test(labels[1])||!/^unit/i.test(labels[2])||!/game item id/i.test(labels[13]))throw Error('Unexpected sheet headers');
const rows=payload.table.rows.map(r=>r.c.map(c=>c?.v??null));
const items=JSON.parse(fs.readFileSync('items.json','utf8')),byName=new Map(items.map(i=>[norm(i.name),i])),slugs=new Set(items.map(i=>i.slug)),counts=new Map();for(const r of rows){const k=norm(r[0]);counts.set(k,(counts.get(k)||0)+1)}
let changed=0,added=0,skipped=0,icons=0;const missing=[];
async function sprite(r){const id=number(r[13]);const ref=String(r[11]??'').trim();const candidate=Number.isSafeInteger(id)&&id>0?'https://cdn.growtopiawiki.com/sprites/'+id+'.png':/^https:\/\/cdn\.growtopiawiki\.com\/sprites\/\d+\.png$/.test(ref)?ref:'';if(!candidate)return '';try{const p=await fetch(candidate,{signal:AbortSignal.timeout(8000)});const type=p.headers.get('content-type')||'';await p.body?.cancel();return p.ok&&type.startsWith('image/')?candidate:''}catch{return ''}}
for(const r of rows){const name=String(r[0]??'').trim(),key=norm(name),old=byName.get(key),price=number(r[1]),unit=String(r[2]??'').trim().toUpperCase(),factor={BGL:1,DL:.01,WL:.0001}[unit],qty=r[4]==null||r[4]===''?1:number(r[4]),bpi=r[5]==null||r[5]===''?6:number(r[5]),sens=number(r[7]);if(!name||name.length>160||counts.get(key)>1||!factor||!(price>0)||!(qty>0)||!(bpi>=1&&bpi<=30)){skipped++;continue}
const sensitivity=Number.isFinite(sens)&&sens>=0&&sens<=1?sens:old?.sensitivity??1;const denom=1+sensitivity*(6/bpi-1);const base=Number((price*factor/qty/denom).toPrecision(10));if(!(base>=.00000001&&base<=10000)||old&&(base/old.base>3||base/old.base<1/3)){skipped++;continue}
const s=slug(name);if(!old&&(!s||slugs.has(s))){skipped++;continue}
const item=old||{name,slug:s,icon:'',category:String(r[3]||'—').slice(0,80),base,sensitivity};const before=JSON.stringify(item);item.base=base;item.sensitivity=sensitivity;if(!item.icon){item.icon=await sprite(r);if(item.icon)icons++;else missing.push(name)}if(!old){items.push(item);byName.set(key,item);slugs.add(s);added++}else if(JSON.stringify(item)!==before)changed++;
}
console.log(JSON.stringify({reviewed:rows.length,changed,added,skipped,icons,missing},null,2));if(changed||added)fs.writeFileSync('items.json',JSON.stringify(items,null,2)+'\n');
}
main().catch(e=>{console.error(e);process.exitCode=1});
