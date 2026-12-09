import fs from 'node:fs';
import valuation from '../assets/item-valuation.js';
const key=process.env.SUPABASE_ALERTS_KEY;
if(!key){console.log('Alerts not configured');process.exit(0)}
const d=JSON.parse(fs.readFileSync('data.json','utf8'));
if(!d.lastAttempt?.success)process.exit(0);
const x=d.observations.findLast(x=>x.kind==='bpi'&&x.date===d.lastAttempt.date&&x.price>0);
if(!x)process.exit(0);
const items=JSON.parse(fs.readFileSync('items.json','utf8'));
const prices=items.map(i=>({slug:i.slug,price:valuation.itemValue(i,x.price)})).filter(i=>Number.isFinite(i.price));
const r=await fetch('https://vdwgozdsywisxewkbsgz.supabase.co/rest/v1/rpc/evaluate_price_alerts',{method:'POST',headers:{apikey:key,'Content-Type':'application/json',...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{})},body:JSON.stringify({prices,observed_at:x.date})});
if(!r.ok)throw Error('Alert evaluation HTTP '+r.status);
console.log('Triggered alerts:',await r.json());