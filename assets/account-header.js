import {mountPlayerSettings,avatarElement} from '/assets/player-profiles.js';
const css=`
.bn-identity.bn-profile-header{display:flex;align-items:center;gap:9px;min-width:0}
.bn-profile-header .bn-header-avatar{display:flex;align-items:center;flex:none}
.bn-profile-header .bn-header-avatar svg,.bn-profile-header .bn-header-avatar img{display:block;width:34px;height:34px;border-radius:50%}
.bn-profile-header .bn-user{display:block;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}
.bn-profile-header .bn-header-settings{background:#092c40!important;border:1px solid #d8ae5c!important;color:#f2d184!important;border-radius:9px!important;padding:9px 12px!important;cursor:pointer}
.bn-profile-header [hidden]{display:none!important}
@media(max-width:700px){.bn-profile-header .bn-user{max-width:92px;font-size:12px!important}.bn-profile-header .bn-header-settings{padding:7px 8px!important;font-size:12px!important}.bn-profile-header .bn-header-avatar svg,.bn-profile-header .bn-header-avatar img{width:29px;height:29px}.bn-profile-header{gap:5px!important}}
@media(max-width:420px){.bn-profile-header .bn-user{max-width:75px}.bn-profile-header #logout{padding:7px!important;font-size:11px!important}}
`;
export function mountAccountHeader(db,getUser,opts={}){
 if(!document.getElementById('bn-shared-account-style')){const st=document.createElement('style');st.id='bn-shared-account-style';st.textContent=css;document.head.append(st)}
 const root=document.querySelector('.bn-identity');if(!root)return {refresh:async()=>{}};
 root.classList.add('bn-profile-header');
 const username=root.querySelector('#username'),logout=root.querySelector('#logout');
 const avatar=document.createElement('span');avatar.className='bn-header-avatar';avatar.hidden=true;username.before(avatar);
 const settings=document.createElement('button');settings.type='button';settings.className='bn-header-settings';settings.textContent='⚙ Profile';settings.hidden=true;logout.before(settings);
 const panel=mountPlayerSettings(db,getUser,{onSave:async()=>{await refresh();await opts.onSave?.()}});
 settings.onclick=()=>panel.open();
 let token=0;
 async function refresh(){const t=++token,u=getUser();if(!u){avatar.hidden=true;settings.hidden=true;username.hidden=true;avatar.replaceChildren();return}
  settings.hidden=false;username.hidden=false;avatar.hidden=false;
  const meta=u.user_metadata||{},fallback=meta.full_name||meta.name||meta.custom_claims?.global_name||'Player';
  username.textContent=fallback;
  const {data,error}=await db.from('profiles').select('growid,display_name,avatar_choice,custom_avatar,provider_avatar,discord_avatar').eq('id',u.id).maybeSingle();
  if(t!==token)return;
  if(error)console.warn('Profile header lookup:',error.message);
  username.textContent=data?.display_name||data?.growid||fallback;
  avatar.replaceChildren(avatarElement({...data,provider_avatar:data?.provider_avatar||meta.avatar_url||meta.picture},34));
 }
 return {refresh};
}
