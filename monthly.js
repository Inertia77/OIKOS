'use strict';
function monthlyValues(raw,month) {
  if(!/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/.test(month)) throw Error('请选择有效月份。');
  const row={period:month+'-01'};
  for(const key of ['reserve','other','debt','income','expenses','goal']){
    const value=raw[key].trim();
    if(key==='goal'&&!value){row.goal=null;continue;}
    if(!/^\d+$/.test(value)||Number(value)>1e12||(key==='goal'&&!Number(value)))
      throw Error('请填全总览的五项非负整数。储备目标可留空或填正整数。');
    row[key]=Number(value);
  }
  return row;
}
function trendRows(rows) {
  const net=r=>r.reserve+r.other-r.debt;
  return rows.map((r,i)=>({period:r.period,net:net(r),surplus:r.income-r.expenses,
    delta:rows[i+1]?net(r)-net(rows[i+1]):null}));
}
if(typeof module!=='undefined') module.exports={monthlyValues,trendRows};
else (()=>{
  const url='https://tmktgfhynunrmftlgmnl.supabase.co';
  const apikey='sb_publishable_iWdF6XT9XuPsmZANPYGZSw_NihW3l_X';
  const by=id=>document.getElementById(id);
  const login=by('login'),cloud=by('cloud'),balance=by('balance'),period=by('period');
  const body=by('months').querySelector('tbody');
  const say=s=>{by('status').textContent=s;};
  let token='',rows=[],generation=0,expiry;
  const resource='/rest/v1/oikos_monthly';
  const fields='period,reserve,other,debt,income,expenses,goal,revision';
  function reset(){
    generation++;
    clearTimeout(expiry);
    token='';rows=[];body.replaceChildren();by('trend').textContent='';
    cloud.hidden=true;login.hidden=false;login.reset();by('password').value='';by('email').value='';
    balance.reset();balance.oninput();form.reset();
    for(const node of document.querySelectorAll('#routes form')){node.reset();node.elements.stage.onchange();}
    say('已清空本页，请重新登录。');
    busy(false);
  }
  function busy(value){
    for(const button of document.querySelectorAll('#history button:not(#signOut)'))button.disabled=value;
    period.disabled=value;
  }
  async function run(work){
    const id=generation;
    busy(true);say('正在连接…');
    try{await work();}
    catch(e){if(id===generation)say(e instanceof TypeError?'连接失败，请检查网络或浏览器限制。':e.message);}
    finally{if(id===generation)busy(false);}
  }
  async function request(path,method='GET',payload){
    const id=generation,headers={apikey,'Content-Type':'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    if(path.startsWith(resource))headers.Prefer='return=representation';
    const response=await fetch(url+path,{method,headers,body:JSON.stringify(payload),
      cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
    const data=await response.json().catch(()=>null);
    if(id!==generation)throw Error('会话已关闭。');
    if(response.status===401&&token){reset();throw Error('请重新登录。');}
    if(!response.ok||!data)throw Error(!token?'登录失败，请检查账号和密码。':
      response.status===409?'月份已有记录，请刷新后核对。':'请求失败，请刷新核对数据或检查账号权限。');
    return data;
  }
  function render(){
    body.replaceChildren();
    const trends=trendRows(rows);
    by('trend').textContent=rows.length?'共 '+rows.length+' 个月份 · 最新净资产 '+money(trends[0].net)+'。差额与上一条记录比较，缺失月份不补零。':'还没有月度记录。';
    for(const [i,item] of trends.entries()){
      const tr=body.insertRow(),button=document.createElement('button');
      button.textContent=item.period.slice(0,7);
      button.onclick=()=>{
        if(!confirm('将用该月数据替换当前总览输入，继续吗？'))return;
        period.value=button.textContent;
        for(const field of balance.elements)field.value=rows[i][field.name]??'';
        balance.oninput();by('overview').scrollIntoView();
      };
      const first=tr.insertCell();
      first.dataset.label='月份';
      first.append(button);
      for(const [label,n] of [['净资产',item.net],['月结余',item.surplus],['较上一条变化',item.delta]]){
        const cell=tr.insertCell();
        cell.dataset.label=label;
        cell.textContent=n===null?'—':money(n);
      }
    }
  }
  async function loadRows(){
    const all=[];
    for(;;){
      const page=await request(resource+'?select='+fields+'&order=period.desc&limit=100&offset='+all.length);
      all.push(...page);
      if(page.length<100)break;
    }
    rows=all;render();say('已读取月度记录。');
  }
  login.onsubmit=e=>{
    e.preventDefault();
    run(async()=>{
      const credentials={email:by('email').value.trim(),password:by('password').value};
      by('password').value='';
      const auth=await request('/auth/v1/token?grant_type=password','POST',credentials);
      if(!auth.access_token)throw Error('登录未完成。');
      token=auth.access_token;
      expiry=setTimeout(reset,Math.min(3600,auth.expires_in||3600)*1000);
      login.hidden=true;cloud.hidden=false;
      period.value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit'}).format(new Date());
      await loadRows();
    });
  };
  by('reload').onclick=()=>run(loadRows);
  by('saveMonth').onclick=()=>run(async()=>{
    const row=monthlyValues(Object.fromEntries(new FormData(balance)),period.value);
    const previous=rows.find(r=>r.period===row.period);
    if(previous&&!confirm('更新 '+period.value+' 已有记录？净资产将从 '+money(overview(previous).net)+' 变为 '+money(overview(row).net)+'。')){say('已取消。');return;}
    const {period:date,...values}=row;
    const result=previous?
      await request(resource+'?period=eq.'+date+'&revision=eq.'+previous.revision+'&select='+fields,'PATCH',values):
      await request(resource+'?select='+fields,'POST',row);
    if(result.length!==1)throw Error('未确认保存，记录可能已变化，请刷新核对。');
    const verified=await request(resource+'?period=eq.'+date+'&select='+fields);
    if(verified.length!==1||verified[0].revision!==result[0].revision||
       Object.keys(row).some(k=>verified[0][k]!==row[k]))throw Error('回读不一致，请刷新核对。');
    rows=[verified[0],...rows.filter(r=>r.period!==date)].sort((a,b)=>b.period.localeCompare(a.period));
    render();say(date.slice(0,7)+' 已保存并回读核对。');
  });
  by('signOut').onclick=()=>{
    const current=token;
    reset();
    fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey,Authorization:'Bearer '+current},
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}).then(r=>{
      if(!r.ok)throw Error();
    }).catch(()=>{if(!token)say('本页已清空，服务器退出未确认。');});
  };
  window.addEventListener('pagehide',reset);
  busy(false);
})();
