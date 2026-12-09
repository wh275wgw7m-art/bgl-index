const assert=require('node:assert/strict');const {updateBaseline}=require('./item-baselines.cjs');
const obs={kind:'bpi',price:6.4,date:new Date().toISOString()};
const old={base:200,referenceBpi:6,sensitivity:1};
assert.equal(updateBaseline(old,{base:200},obs).referenceBpi,6);
assert.equal(updateBaseline(old,{base:230},obs).referenceBpi,6.4);
assert.equal(updateBaseline(null,{base:50},obs).referenceBpi,6.4);
assert.throws(()=>updateBaseline(old,{base:230},null));
assert.throws(()=>updateBaseline(old,{base:0},obs));
assert.throws(()=>updateBaseline(old,{base:230},{...obs,date:'2000-01-01'}));
const val=(i,p)=>Math.max(0,i.base*(1+i.sensitivity*((i.referenceBpi??6)/p-1)));
assert.equal(val(updateBaseline(old,{base:230},obs),6.4),230);
const reset=updateBaseline(old,{base:230},obs);
assert.equal(reset.baselineHistory.length,1);
assert.equal(reset.baselineHistory[0].base,200);
assert.equal(updateBaseline(reset,{base:230},obs).baselineHistory.length,1);
assert.equal(updateBaseline(reset,{base:210},obs).baselineHistory.length,2);
console.log('Baseline tests passed');

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { itemValue, historicalItemValue } = require('../assets/item-valuation.js');
const { latestBaselineObservation } = require('./item-baselines.cjs');

const now = Date.now();
const fresh = {kind:'bpi', price:8, date:new Date(now-60000).toISOString()};
const older = { ...fresh, price:7, date:new Date(now-120000).toISOString() };
const stale = { ...fresh, date:new Date(now-3*3600000).toISOString() };
const recent = [fresh, older, stale, {...fresh, price:-1}, {...fresh, kind:'community'}];
assert.equal(latestBaselineObservation({observations:recent},now),fresh);
assert.equal(latestBaselineObservation({observations:[stale]},now),null);

const dir = fs.mkdtempSync(path.resolve('.baseline-test-'));
const unchanged = {name:'Flat',slug:'flat',category:'Hat',icon:'/flat.png',base:40,sensitivity:.5};
const changing = {name:'Changed',slug:'changed',category:'Hat',icon:'/changed.png',base:100,sensitivity:.75};
const rows = [['Flat',4000,'DL'],['Changed',120,'BGL'],['New',30,'BGL'],['Invalid',-1,'BGL']];
const labels = ['Item Name','Price','Unit',...Array(10).fill(''),'Game Item ID'];
const sheet = {status:'ok',table:{cols:labels.map(label=>({label})),rows:rows.map(row=>({c:row.map(v=>({v}))}))}};
const fixture = path.join(dir,'fixture.cjs');
const getItems = () => JSON.parse(fs.readFileSync(path.join(dir,'items.json')));
function sync(observations) {
  fs.writeFileSync(path.join(dir,'data.json'),JSON.stringify({observations}));
  execFileSync(process.execPath,['--require',fixture,path.join(__dirname,'sync-sheet.cjs')],{cwd:dir});
}
try {
  fs.writeFileSync(path.join(dir,'items.json'),JSON.stringify([unchanged,changing]));
  fs.writeFileSync(fixture,
    "global.fetch = async url => String(url).startsWith('https://docs.google.com/') ? " +
    "new Response('callback(' + JSON.stringify(" + JSON.stringify(sheet) + ") + ')') : " +
    "new Response('',{status:404});");
  sync([stale]);
  assert.deepEqual(getItems(),[unchanged,changing]);
  sync(recent);
  const [flat,changed,added] = getItems();
  assert.equal(getItems().length,3);
  assert.deepEqual(flat,unchanged);
  assert.equal(changed.referenceBpi,8);
  assert.equal(changed.sensitivity,.75);
  assert.equal(itemValue(changed,8),120);
  assert.equal(historicalItemValue(changed,older),itemValue(changing,7));
  assert.equal(historicalItemValue(changed,{...fresh,date:changed.baselineUpdatedAt}),120);
  assert.equal(added.referenceBpi,8);
  assert.equal(itemValue(added,8),30);
  assert.ok(Number.isNaN(historicalItemValue(added,older)));
  sync([]);
  assert.deepEqual(getItems(),[flat,changed,added]);

  fs.writeFileSync(path.join(dir,'data.json'),JSON.stringify({lastAttempt:{success:true,date:fresh.date},observations:[fresh]}));
  fs.appendFileSync(fixture,
    "global.fetch = async (url,options) => {require('node:fs').writeFileSync('alert-request.json',options.body);return Response.json(0);};");
  execFileSync(process.execPath,['--require',fixture,path.join(__dirname,'evaluate-alerts.mjs')],
    {cwd:dir,env:{...process.env,SUPABASE_ALERTS_KEY:'test-key'}});
  const alertRequest = JSON.parse(fs.readFileSync(path.join(dir,'alert-request.json')));
  assert.equal(alertRequest.observed_at,fresh.date);
  assert.deepEqual(alertRequest.prices,getItems().map(i=>({slug:i.slug,price:itemValue(i,8)})));
} finally {
  for (const file of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir,file));
  fs.rmdirSync(dir);
}

for (const item of require('../items.json')) {
  for (const bpi of [4,6,8,10]) {
    if (item.referenceBpi == null) assert.equal(itemValue(item,bpi),
      Math.max(0,item.base*(1+(item.sensitivity??1)*(6/bpi-1))));
  }
}
console.log('Sheet sync, historical valuations, legacy catalog and alert request passed');
