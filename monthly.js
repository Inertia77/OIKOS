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
  const say=s=>{by('status').textContent=s;by('feedback').textContent=s;};
  let token='',rows=[],generation=0;
  const session=inertiaSession('oikos',url,apikey,reset);
  const resource='/rest/v1/oikos_monthly';
  const fields='period,reserve,other,debt,income,expenses,goal,revision';
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit'}).format(new Date());
  let selected=today(),dirty=false,loaded=false;
  function stamp(){
    by('stamp').textContent=selected+'　/　净资产 · '+(dirty?'未保存':rows.some(r=>r.period===selected+'-01')?'已保存':'待录入');
  }
  function selectMonth(value){
    selected=period.value=value;
    const row=rows.find(r=>r.period===value+'-01');
    for(const field of balance.elements)field.value=row?.[field.name]??'';
    dirty=false;balance.oninput();stamp();by('feedback').textContent='';
  }
  function account(){
    for(const id of ['saveMonth','signOut','cloud'])by(id).hidden=!token;
    for(const id of ['account','connect','hint'])by(id).hidden=!!token;
    by('access').hidden=true;
  }
  by('edit').onclick=()=>{by('editor').hidden=false;period.focus();};
  by('done').onclick=()=>{by('editor').hidden=true;by('edit').focus();};
  by('account').onclick=()=>{by('access').hidden=!by('access').hidden;if(!by('access').hidden)by('email').focus();};
  by('connect').onclick=()=>{by('access').hidden=false;by('email').focus();};
  const discard=()=>!dirty||confirm('放弃当前未保存的月度修改？');
  period.onchange=()=>{
    if(period.value===selected)return;
    if(!/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/.test(period.value)||!discard()){period.value=selected;return;}
    selectMonth(period.value);
  };
  balance.addEventListener('input',()=>{dirty=true;stamp();by('feedback').textContent='修改尚未保存。';});
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  account();selectMonth(selected);render();
  function reset(){
    generation++;
    token='';rows=[];body.replaceChildren();by('trend').textContent='';
    cloud.hidden=true;login.hidden=false;login.reset();by('password').value='';by('email').value='';
    loaded=false;account();selectMonth(today());render();by('editor').hidden=true;form.reset();
    for(const node of document.querySelectorAll('#routes form')){node.reset();node.elements.stage.onchange();}
    say('已清空本页，请重新登录。');
    busy(false);
  }
  function busy(value){
    for(const button of document.querySelectorAll('#history button,#signIn,#saveMonth,#balance input'))button.disabled=value;
    period.disabled=value;
    by('saveMonth').disabled=value||!loaded;
  }
  async function run(work){
    const id=generation;
    busy(true);say('正在连接…');
    try{await work();}
    catch(e){if(id===generation)say(e instanceof TypeError?'连接失败，请检查网络或浏览器限制。':e.message);}
    finally{if(id===generation)busy(false);}
  }
  async function request(path,method='GET',payload,retry=true){
    const id=generation,headers={apikey,'Content-Type':'application/json'};
    if(token){
      const active=await session.access();
      if(id!==generation)throw Error('登录已变更。');
      token=active;headers.Authorization='Bearer '+token;
    }
    if(path.startsWith(resource))headers.Prefer='return=representation';
    const response=await fetch(url+path,{method,headers,body:JSON.stringify(payload),
      cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
    const data=await response.json().catch(()=>null);
    if(id!==generation)throw Error('会话已关闭。');
    if(response.status===401&&token&&retry){
      const active=await session.access(token);
      if(id!==generation)throw Error('登录已变更。');
      token=active;return request(path,method,payload,false);
    }
    if(!response.ok||!data)throw Error(!token?'登录失败，请检查账号和密码。':
      response.status===409?'月份已有记录，请刷新后核对。':'请求失败，请刷新核对数据或检查账号权限。');
    return data;
  }
  function render(){
    body.replaceChildren();
    const trends=trendRows(rows);
    const recent=trends.slice(0,12).reverse();
    by('curve').textContent=!token?'登录后查看已保存的月度变化。':recent.length?'再保存一个月份即可比较。':'保存两个月份后显示走势。';
    if(recent.length>1)plot(by('curve'),[recent.map(x=>x.net)],recent[0].period.slice(0,7)+' 至 '+recent.at(-1).period.slice(0,7)+' · 按已保存记录等距排列',recent.map(x=>x.period));
    by('trend').textContent=rows.length?'共 '+rows.length+' 个月份 · 最新净资产 '+money(trends[0].net)+'。差额与上一条记录比较，缺失月份不补零。':'还没有月度记录。';
    for(const [i,item] of trends.entries()){
      const tr=body.insertRow(),button=document.createElement('button');
      button.textContent=item.period.slice(0,7);
      button.onclick=()=>{
        if(!discard())return;
        selectMonth(button.textContent);location.hash='overview';navigate();
        by('edit').click();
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
    rows=all;loaded=true;render();
    if(!dirty)selectMonth(rows[0]?.period.slice(0,7)||today());
    else stamp();
    say('已读取月度记录。'+(session.persisted()?'':'浏览器未允许保存登录，本页关闭后需重新登录。'));
  }
  login.onsubmit=e=>{
    e.preventDefault();
    run(async()=>{
      const credentials={email:by('email').value.trim(),password:by('password').value};
      by('password').value='';
      const auth=await request('/auth/v1/token?grant_type=password','POST',credentials);
      token=session.begin(auth,by('remember').checked);
      login.hidden=true;account();
      await loadRows();
    });
  };
  by('reload').onclick=()=>run(loadRows);
  by('saveMonth').onclick=()=>run(async()=>{
    const row=monthlyValues(Object.fromEntries([...balance.elements].map(f=>[f.name,normalizeAmount(f.value)])),period.value);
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
    selectMonth(date.slice(0,7));render();say(date.slice(0,7)+' 已保存并回读核对。');
  });
  by('signOut').onclick=()=>{
    if(!discard())return;
    const current=token;
    session.forget();reset();
    fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey,Authorization:'Bearer '+current},
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}).then(r=>{
      if(!r.ok)throw Error();
    }).catch(()=>{if(!token)say('本页已清空，服务器退出未确认。');});
  };
  window.addEventListener('pagehide',reset);
  function resume(){
    token=session.restore();
    if(token){login.hidden=true;account();run(loadRows)}
    else busy(false);
  }
  window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
  resume();
})();
