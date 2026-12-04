/* BUYNEPTUNE account watchlist sync. Guest favorites stay browser-local.
   Cloud favorites are never overwritten automatically by browser favorites. */
export function mountWatchlistSync(db){
  const button=document.createElement('button');
  button.type='button';
  button.textContent='Import browser watchlist';
  button.title='Add this browser’s saved favorites to your signed-in account';
  button.style.cssText='border:1px solid #517b90;background:#123c50;color:#e4eff5;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit';
  button.hidden=true;
  const status=document.createElement('span');
  status.setAttribute('role','status');
  status.style.cssText='font-size:12px;color:#afc8d6';
  const anchor=document.getElementById('watch');
  if(!anchor)return;
  anchor.insertAdjacentElement('afterend',button);
  button.insertAdjacentElement('afterend',status);
  let userId=null,revision=0,loaded=false;
  const queued=[];
  const pending=new Map();
  const emit=(items)=>window.dispatchEvent(new CustomEvent('bn-watchlist-loaded',{detail:{items}}));
  const browserItems=()=>{try{const v=JSON.parse(localStorage.getItem('neptune-stars')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch{return []}};
  async function load(){
    const token=++revision;
    const {data:{user},error}=await db.auth.getUser();
    if(token!==revision)return;
    const nextUserId=error?null:user?.id||null;
    if(nextUserId!==userId){pending.clear();loaded=false}
    userId=nextUserId;
    window.bnWatchlistAccountActive=Boolean(userId);
    if(!userId){button.hidden=true;status.textContent='';queued.length=0;emit(browserItems());return}
    button.hidden=false;
    const {data,error:readError}=await db.from('item_watchlist').select('item_name').eq('user_id',userId);
    if(token!==revision)return;
    if(readError){status.textContent='Watchlist sync unavailable; changes are not saved to your account.';return}
    const merged=new Set((data||[]).map(x=>x.item_name));
    for(const [name,enabled] of pending){if(enabled)merged.add(name);else merged.delete(name)}
    for(const {name,enabled} of queued){if(enabled)merged.add(name);else merged.delete(name)}
    emit([...merged]);
    loaded=true;
    status.textContent='Account watchlist synced';
    if(queued.length){const batch=queued.splice(0);for(const change of batch)await persist(change)}
  }
  async function persist({name,enabled}){
    if(!userId)return;
    const owner=userId;
    pending.set(name,enabled);
    const result=enabled
      ?await db.from('item_watchlist').upsert({user_id:owner,item_name:name},{onConflict:'user_id,item_name'})
      :await db.from('item_watchlist').delete().eq('user_id',owner).eq('item_name',name);
    if(owner!==userId)return;
    if(result.error){status.textContent='Watchlist save failed: '+result.error.message;return}
    if(pending.get(name)===enabled)pending.delete(name);
    status.textContent='Account watchlist saved';
  }
  window.addEventListener('bn-watchlist-change',event=>{
    const {name,enabled}=event.detail||{};
    if(typeof name!=='string'||!name)return;
    if(!loaded){queued.push({name,enabled});return}
    persist({name,enabled});
  });
  button.onclick=async()=>{
    if(!userId)return;
    const items=browserItems();
    if(!items.length){status.textContent='No browser favorites to import.';return}
    if(!confirm('Add '+items.length+' browser favorites to your account watchlist? Existing account favorites will be kept.'))return;
    button.disabled=true;
    const owner=userId;
    const {error}=await db.from('item_watchlist').upsert(items.map(item_name=>({user_id:owner,item_name})),{onConflict:'user_id,item_name'});
    button.disabled=false;
    if(owner!==userId)return;
    if(error){status.textContent='Import failed: '+error.message;return}
    status.textContent='Browser favorites imported.';
    await load();
  };
  db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_IN'||event==='SIGNED_OUT'||event==='INITIAL_SESSION')setTimeout(load,0)});
  load();
}
