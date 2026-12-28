'use strict';
// Each application uses a distinct session. Never write passwords or business rows.
function inertiaSession(app,origin,apikey,onEnd){
  const key='inertia.'+app+'.session.v1';
  let state=null,store=null;
  function read(s){
    try{
      const item=JSON.parse(s.getItem(key));
      if(item?.id&&item.access&&item.refresh&&Number.isFinite(item.until))return item;
    }catch{}
    return null;
  }
  function available(name){try{return window[name]}catch{return null}}
  const local=available('localStorage'),tab=available('sessionStorage');
  function restore(){
    for(const s of [tab,local]){
      const x=read(s);
      if(x){store=s;state=x;return x.access}
    }
    return '';
  }
  function save(auth,id){
    if(!auth.access_token||!auth.refresh_token||!(auth.expires_in>0))throw Error('登录未完成，请重试。');
    state={id,access:auth.access_token,refresh:auth.refresh_token,until:Date.now()+auth.expires_in*1000};
    try{store.setItem(key,JSON.stringify(state))}catch{
      try{store.removeItem(key)}catch{}
      store=null;
    }
    return state.access;
  }
  function begin(auth,remember){
    try{tab.removeItem(key)}catch{}
    if(!remember)try{local.removeItem(key)}catch{}
    store=remember?local:tab;
    return save(auth,crypto.randomUUID());
  }
  function forget(){
    if(state&&read(store)?.id===state.id)try{store.removeItem(key)}catch{throw Error('无法清除登录状态，请清除站点数据。')}
    state=null;store=null;
  }
  function end(){
    state=null;store=null;onEnd();
  }
  window.addEventListener('storage',e=>{
    if(state&&store&&e.storageArea===store&&(e.key===key||e.key===null)&&read(store)?.id!==state.id)end();
  });
  async function access(rejected){
    const id=state?.id;
    async function refresh(){
      if(!id||id!==state?.id)throw Error('请重新登录。');
      const x=store?read(store):state;
      if(x?.id!==id){end();throw Error('登录已变更。')}
      if(x.until>Date.now()+60000&&x.access!==rejected)return x.access;
      const r=await fetch(origin+'/auth/v1/token?grant_type=refresh_token',{
        method:'POST',headers:{apikey,'Content-Type':'application/json'},
        body:JSON.stringify({refresh_token:x.refresh}),cache:'no-store',credentials:'omit',
        redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000)
      });
      const data=await r.json().catch(()=>null);
      if(state?.id!==id||store&&read(store)?.id!==id)throw Error('会话已变更。');
      if(!r.ok){
        if([400,401,403].includes(r.status)){forget();end();throw Error('会话已失效，请重新登录。')}
        throw Error('暂时无法续期，请稍后重试。');
      }
      return save(data,id);
    }
    return navigator.locks? navigator.locks.request(key,refresh):refresh();
  }
  return {restore,begin,access,forget,persisted:()=>!!store};
}
