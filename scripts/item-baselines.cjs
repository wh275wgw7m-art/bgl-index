// Apply only to validated, normalized Sheet prices. No network or file writes.
function updateBaseline(old, incoming, observation) {
 const price=Number(incoming.base);
 if(!Number.isFinite(price)||price<=0)throw Error('Invalid manual price');
 const changed=!old||Number(old.base)!==price;
 if(!changed)return {...old,...incoming,referenceBpi:old.referenceBpi??6,baselineUpdatedAt:old.baselineUpdatedAt};
 const ref=Number(observation?.price), date=Date.parse(observation?.date);
 if(observation?.kind!=='bpi'||!Number.isFinite(ref)||ref<=0||!Number.isFinite(date)||Date.now()-date>2*3600000||date>Date.now()+60000)throw Error('Missing or stale reference observation');
 return {...old,...incoming,base:price,referenceBpi:ref,baselineUpdatedAt:new Date().toISOString(),baselineObservationAt:observation.date};
}
module.exports={updateBaseline};
