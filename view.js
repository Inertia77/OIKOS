'use strict';
const form=document.querySelector('#calculator');
const report=document.querySelector('#report');
const message=document.querySelector('#message');
const money=n=>n.toLocaleString('ja-JP')+' 円';
const clear=()=>{report.hidden=true;report.querySelector('tbody').replaceChildren();
  report.querySelector('strong').textContent=report.querySelector('p').textContent=message.textContent='';};
form.oninput=form.onreset=clear;
form.onsubmit=e=>{
  e.preventDefault();
  clear();
  try{
    const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,/^[0-9]+$/.test(v.trim())?Number(v):NaN]));
    const r=compareCashflow(values);
    report.querySelector('strong').textContent=money(r.difference);
    report.querySelector('p').textContent='每月结余从 '+money(r.baseline)+' 变为 '+money(r.monthly)+'。期末预计余额 '+money(r.series.at(-1).scenario)+'。';
    message.textContent=r.shortfall===null?'项目情景在本期内余额均非负。':r.shortfall===0?'一次性投入超过可动用余额。':'项目情景在第 '+r.shortfall+' 个月首次出现负余额。';
    for(const item of r.series){
      const row=report.querySelector('tbody').insertRow();
      for(const value of [item.month||'启动时',money(item.base),money(item.scenario)])row.insertCell().textContent=value;
    }
    report.hidden=false;
    message.scrollIntoView({block:'nearest'});
  }catch(error){message.textContent=error.message;}
};
document.querySelector('#compare').disabled=false;
window.addEventListener('pagehide',()=>form.reset());
