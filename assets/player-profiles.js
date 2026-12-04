/* BUYNEPTUNE shared player profiles */
const presets=[['🔱','Trident'],['👑','Neptune Crown'],['🌊','Ocean'],['💎','Diamond'],['🛡️','Guardian'],['🐉','Dragon'],['🔥','Phoenix'],['🪸','Coral'],['⚓','Anchor'],['⭐','Star']];
const colors=['#123e59','#49395c','#0b6677','#284b7e','#315b54','#603c57','#6e4031','#594c77','#36546c','#695426'];
export function avatarElement(p={},size=36){
 const choice=p.avatar_choice||'provider',n=Number(choice.split('-')[1]),wrap=document.createElement('span');
 wrap.className='bn-player-avatar';wrap.style.cssText='--avatar-size:'+size+'px';wrap.setAttribute('aria-hidden','true');
 let url=choice==='custom'?p.custom_avatar:null;
 if(choice==='provider')url=p.discord_avatar||p.provider_avatar||p.avatar_url||null;
 if(url&&/^https:\/\//i.test(url)){const im=document.createElement('img');im.alt='';im.referrerPolicy='no-referrer';im.src=url;im.onerror=()=>{im.remove();wrap.textContent='🔱'};wrap.append(im)}
 else {wrap.textContent=presets[n-1]?.[0]||'🔱';wrap.style.background=colors[n-1]||colors[0]}
 return wrap;
}
export function mountPlayerSettings(db,getUser,opts={}){
 if(document.getElementById('bn-player-settings'))return;
 const css=document.createElement('style');css.textContent=`
 .bn-player-avatar{display:inline-flex;width:var(--avatar-size,36px);height:var(--avatar-size,36px);min-width:var(--avatar-size,36px);border-radius:50%;align-items:center;justify-content:center;font-size:calc(var(--avatar-size,36px) * .52);border:1px solid #d8b45d;overflow:hidden;background:#123e59;vertical-align:middle;line-height:1}
 .bn-player-avatar img{width:100%;height:100%;object-fit:cover}
 #bn-player-settings{position:fixed;inset:0;z-index:10050;background:#00121cba;display:flex;align-items:center;justify-content:center;padding:16px}
 #bn-player-settings[hidden]{display:none!important}
 .bn-settings-card{width:min(520px,100%);max-height:92dvh;overflow:auto;background:#062536;color:#e9f4f8;border:1px solid #d5aa50;border-radius:18px;padding:22px;box-shadow:0 20px 70px #00121c}
 .bn-settings-card h2{margin:0;color:#f2cb78;font-size:23px}.bn-settings-top{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}
 .bn-settings-card button,.bn-settings-card input,.bn-settings-card textarea{font:inherit}.bn-settings-close{background:#113a4c;color:#e8f4f6;border:1px solid #48788a;border-radius:9px;padding:8px 12px;cursor:pointer}
 .bn-settings-card label{display:block;font-size:13px;color:#bed5e0;margin:12px 0 5px}
 .bn-settings-card input:not([type=file]),.bn-settings-card textarea{display:block;width:100%;box-sizing:border-box;background:#031c2c;border:1px solid #497487;border-radius:9px;color:white;padding:10px}
 .bn-settings-card textarea{min-height:64px;resize:vertical}
 .bn-avatar-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px;margin:12px 0}
 .bn-avatar-option{border:1px solid #467185;background:#0b3042;border-radius:11px;padding:9px 3px;cursor:pointer;display:flex;align-items:center;flex-direction:column;gap:5px;color:#e6eef2;font-size:10px;text-align:center}
 .bn-avatar-option[aria-pressed=true]{border:2px solid #f4c965;background:#254a56}
 .bn-avatar-option .bn-player-avatar{pointer-events:none}
 .bn-provider-choice{display:flex;align-items:center;gap:10px;margin:12px 0}
 .bn-provider-choice button,.bn-settings-save{border:1px solid #d5ad56;border-radius:9px;background:#efc365;color:#092235;padding:10px 14px;font-weight:700;cursor:pointer}
 .bn-settings-save{width:100%;margin-top:14px}
 .bn-settings-note{font-size:12px;color:#a7c3cf;margin:8px 0}
 #bn-settings-status{min-height:18px;color:#8ce3b8;font-size:13px}
 @media(max-width:500px){.bn-settings-card{padding:15px}.bn-avatar-grid{gap:5px}.bn-avatar-option{padding:7px 1px;font-size:9px}}
 `;document.head.append(css);
 const panel=document.createElement('div');panel.id='bn-player-settings';panel.hidden=true;panel.innerHTML=`<div class="bn-settings-card" role="dialog" aria-modal="true" aria-label="Player Profile Settings"><div class="bn-settings-top"><h2>Player Profile & Settings</h2><button class="bn-settings-close" type="button">Close</button></div><div class="bn-provider-choice"><span id="bn-avatar-preview"></span><button id="bn-use-provider" type="button">Use account photo</button></div><div class="bn-settings-note">Choose one of 10 Neptune and Growtopia-themed avatars</div><div class="bn-avatar-grid" id="bn-avatar-grid"></div><label for="bn-avatar-file">Or upload your own image (PNG, JPG, WebP · max 1 MB)</label><input id="bn-avatar-file" type="file" accept="image/png,image/jpeg,image/webp"><label for="bn-display-name">Display name</label><input id="bn-display-name" maxlength="40" placeholder="Your player name"><label for="bn-growid">GrowID</label><input id="bn-growid" maxlength="24" placeholder="Your GrowID"><label for="bn-bio">Bio (optional)</label><textarea id="bn-bio" maxlength="160" placeholder="Tell players about yourself"></textarea><p class="bn-settings-note">Your avatar, display name and bio are visible to other players. Your account provider remains private.</p><button id="bn-settings-save" class="bn-settings-save" type="button">Save profile</button><p id="bn-settings-status" role="status"></p></div>`;document.body.append(panel);
 const $=id=>panel.querySelector('#'+id);let choice='provider',current={},providerAvatar=null;
 const renderChoices=()=>{const grid=$('bn-avatar-grid');grid.replaceChildren();presets.forEach(([emoji,label],i)=>{const btn=document.createElement('button');btn.type='button';btn.className='bn-avatar-option';btn.setAttribute('aria-pressed',String(choice==='preset-'+(i+1)));btn.append(avatarElement({avatar_choice:'preset-'+(i+1)},38));const txt=document.createElement('span');txt.textContent=label;btn.append(txt);btn.onclick=()=>{choice='preset-'+(i+1);$('bn-avatar-file').value='';renderChoices();renderPreview()};grid.append(btn)})};
 const renderPreview=()=>{$('bn-avatar-preview').replaceChildren(avatarElement({...current,avatar_choice:choice,provider_avatar:providerAvatar},56))};
 $('bn-use-provider').onclick=()=>{choice='provider';$('bn-avatar-file').value='';renderChoices();renderPreview()};
 $('bn-avatar-file').onchange=()=>{if($('bn-avatar-file').files?.length){choice='custom';renderChoices();renderPreview()}};
 const close=()=>{panel.hidden=true;document.body.style.removeProperty('overflow')};
 panel.querySelector('.bn-settings-close').onclick=close;panel.addEventListener('click',e=>{if(e.target===panel)close()});panel.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 async function open(){const u=getUser();if(!u)return;panel.hidden=false;document.body.style.overflow='hidden';$('bn-settings-status').textContent='Loading profile…';const {data,error}=await db.from('profiles').select('id,growid,display_name,bio,avatar_choice,custom_avatar,provider_avatar,discord_avatar,discord_name').eq('id',u.id).maybeSingle();if(error){$('bn-settings-status').textContent=error.message;return}current=data||{};choice=current.avatar_choice||'provider';providerAvatar=u.user_metadata?.avatar_url||u.user_metadata?.picture||current.provider_avatar||null;$('bn-display-name').value=current.display_name||current.discord_name||u.user_metadata?.full_name||u.user_metadata?.name||'';$('bn-growid').value=current.growid||'';$('bn-bio').value=current.bio||'';$('bn-avatar-file').value='';renderChoices();renderPreview();$('bn-settings-status').textContent=''}
 $('bn-settings-save').onclick=async()=>{const u=getUser();if(!u)return;const btn=$('bn-settings-save');btn.disabled=true;$('bn-settings-status').textContent='Saving…';try{let custom=current.custom_avatar||null;const file=$('bn-avatar-file').files?.[0];if(file){if(file.size>1048576||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPG or WebP under 1 MB');const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[file.type];const key=u.id+'/'+Date.now()+'.'+ext;const result=await db.storage.from('bn-avatars').upload(key,file,{contentType:file.type,upsert:false});if(result.error)throw result.error;custom=db.storage.from('bn-avatars').getPublicUrl(key).data.publicUrl;choice='custom'}
 const growid=$('bn-growid').value.trim(),display_name=$('bn-display-name').value.trim(),bio=$('bn-bio').value.trim();if(!growid)throw Error('Enter your GrowID');if(display_name.length>40||bio.length>160)throw Error('Profile field too long');
 const {error}=await db.from('profiles').upsert({id:u.id,growid,display_name:display_name||null,bio,avatar_choice:choice,custom_avatar:custom,provider_avatar:providerAvatar},{onConflict:'id'});if(error)throw error;
 current={...current,growid,display_name,bio,avatar_choice:choice,custom_avatar:custom};$('bn-settings-status').textContent='Profile saved!';renderPreview();document.dispatchEvent(new CustomEvent('bn-profile-updated',{detail:{id:u.id}}));opts.onSave?.(current);
 }catch(e){$('bn-settings-status').textContent=e.message||String(e)}finally{btn.disabled=false}};
 return {open,close};
}
