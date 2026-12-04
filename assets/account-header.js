import {mountPlayerSettings,avatarElement} from '/assets/player-profiles.js';
const css=`
.bn-identity.bn-profile-header{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:8px!important;min-width:0;flex-wrap:nowrap!important;background:#062535e8;border-radius:13px;padding:6px!important;width:max-content!important;max-width:100%}
.bn-profile-header .bn-header-avatar{display:flex;align-items:center;flex:none}
.bn-profile-header .bn-header-avatar svg,.bn-profile-header .bn-header-avatar img{display:block;width:34px;height:34px;border-radius:50%}
.bn-profile-header .bn-user{display:block;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650;color:#eaf6ff!important}
.bn-profile-header .bn-header-settings{background:#092c40!important;border:1px solid #d8ae5c!important;color:#f2d184!important;border-radius:9px!important;padding:9px 12px!important;cursor:pointer;white-space:nowrap}
.bn-profile-header #logout{background:linear-gradient(#ffe7a2,#dca940)!important;color:#092033!important;border:1px solid #ffda83!important;border-radius:9px!important;padding:9px 12px!important;white-space:nowrap}
.bn-profile-header .bn-notification-wrap,.bn-profile-header .bn-notifications,.bn-profile-header [data-notification-bell]{order:-1}
.bn-profile-header [hidden]{display:none!important}
@media(max-width:700px){.bn-identity.bn-profile-header{gap:5px!important;padding:4px!important}.bn-profile-header .bn-user{max-width:90px;font-size:12px!important}.bn-profile-header .bn-header-settings,.bn-profile-header #logout{padding:7px 8px!important;font-size:12px!important}.bn-profile-header .bn-header-avatar svg,.bn-profile-header .bn-header-avatar img{width:29px;height:29px}}
@media(max-width:420px){.bn-profile-header .bn-user{max-width:68px}.bn-profile-header .bn-header-settings,.bn-profile-header #logout{font-size:11px!important;padding:6px!important}}

/* One consistent control height across portfolio, trading and alerts. */
.bn-profile-header .bn-header-settings,.bn-profile-header #logout,.bn-profile-header .bn-notifications .bn-bell{box-sizing:border-box!important;height:44px!important;min-height:44px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;font-size:15px!important;font-weight:700!important;line-height:1!important}
.bn-profile-header .bn-header-settings,.bn-profile-header #logout{padding:0 15px!important}
.bn-profile-header .bn-notifications .bn-bell{width:44px!important;min-width:44px!important;padding:0!important}
.bn-profile-header .bn-notifications{order:-1!important}
.bn-profile-header .bn-header-avatar{order:0!important}.bn-profile-header .bn-user{order:1!important}.bn-profile-header .bn-header-settings{order:2!important}.bn-profile-header #logout{order:3!important}
@media(max-width:700px){.bn-profile-header .bn-header-settings,.bn-profile-header #logout,.bn-profile-header .bn-notifications .bn-bell{height:36px!important;min-height:36px!important;font-size:12px!important}.bn-profile-header .bn-notifications .bn-bell{width:36px!important;min-width:36px!important}.bn-profile-header .bn-header-settings,.bn-profile-header #logout{padding:0 8px!important}}
`;
export function mountAccountHeader(db,getUser,opts={}){
 if(!document.getElementById('bn-shared-account-style')){const st=document.createElement('style');st.id='bn-shared-account-style';st.textContent=css;document.head.append(st)}
 const root=document.querySelector('.bn-identity');if(!root)return {refresh:async()=>{}};
 if(root.dataset.bnAccountMounted==='1')return root.__bnAccountHeader||{refresh:async()=>{}};
 root.dataset.bnAccountMounted='1';
 root.classList.add('bn-profile-header');
 // Clean up duplicated controls left by older account header initializers.
 root.querySelectorAll('.bn-header-avatar,.bn-header-settings').forEach(el=>el.remove());
 const username=root.querySelector('#username'),logout=root.querySelector('#logout');
 const avatar=document.createElement('span');avatar.className='bn-header-avatar';avatar.hidden=true;username.before(avatar);
 const settings=document.createElement('button');settings.type='button';settings.className='bn-header-settings';settings.textContent='⚙ Profile';settings.hidden=true;logout.before(settings);
 const panel=mountPlayerSettings(db,getUser,{onSave:async()=>{await refresh();await opts.onSave?.()}});
 settings.onclick=()=>panel.open();
 let token=0;
 async function refresh(){const t=++token,u=getUser();if(!u){avatar.hidden=true;settings.hidden=true;username.hidden=true;avatar.replaceChildren();return}
  // Avoid flashing the provider's identity before the player's saved profile loads.
  settings.hidden=true;username.hidden=true;avatar.hidden=true;
  const meta=u.user_metadata||{},fallback=meta.full_name||meta.name||meta.custom_claims?.global_name||'Player';
  let data=null;
  try{const result=await db.from('profiles').select('growid,display_name,avatar_choice,custom_avatar,provider_avatar,discord_avatar').eq('id',u.id).maybeSingle();data=result.data;if(result.error)console.warn('Profile header lookup:',result.error.message)}
  catch(e){console.warn('Profile header lookup:',e)}
  if(t!==token)return;
  username.textContent=data?.display_name||data?.growid||fallback;
  avatar.replaceChildren(avatarElement({...data,provider_avatar:data?.provider_avatar||meta.avatar_url||meta.picture},34));
  settings.hidden=false;username.hidden=false;avatar.hidden=false;
 }
 const api={refresh};root.__bnAccountHeader=api;return api;
}
