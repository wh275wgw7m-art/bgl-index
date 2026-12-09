// Apply only to validated, normalized Sheet prices. No network or file writes.
function updateBaseline(old, incoming, observation) {
 const price=Number(incoming.base);
 if(!Number.isFinite(price)||price<=0)throw Error('Invalid manual price');
 const changed=!old||Number(old.base)!==price;
 if(!changed)return {...old,...incoming,referenceBpi:old.referenceBpi??6,baselineUpdatedAt:old.baselineUpdatedAt,baselineObservationAt:old.baselineObservationAt,baselineHistory:old.baselineHistory};
 const ref=Number(observation?.price), date=Date.parse(observation?.date);
 if(observation?.kind!=='bpi'||!Number.isFinite(ref)||ref<=0||!Number.isFinite(date)||Date.now()-date>2*3600000||date>Date.now()+60000)throw Error('Missing or stale reference observation');
 const now=new Date().toISOString();
 const history=old?[...(old.baselineHistory??[]),{base:Number(old.base),referenceBpi:old.referenceBpi??6,sensitivity:old.sensitivity??1,from:old.baselineUpdatedAt??null,until:now}]:[];
 return {...old,...incoming,base:price,referenceBpi:ref,baselineUpdatedAt:now,baselineObservationAt:observation.date,baselineHistory:history};
}
module.exports={updateBaseline};
