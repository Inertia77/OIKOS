'use strict';
const form=document.querySelector('#calculator');
const report=document.querySelector('#report');
const message=document.querySelector('#message');
const money=n=>n.toLocaleString('ja-JP')+' 円';
const clear=()=>{get('projection').replaceChildren();report.hidden=true;report.querySelector('tbody').replaceChildren();
  report.querySelector('strong').textContent=report.querySelector('p').textContent=message.textContent='';};
form.oninput=form.onreset=clear;
form.onsubmit=e=>{
  e.preventDefault();
  clear();
  try{
    const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,/^[0-9]+$/.test(normalizeAmount(v))?Number(normalizeAmount(v)):NaN]));
    const r=compareCashflow(values);
    report.querySelector('strong').textContent=money(r.difference);
    report.querySelector('p').textContent='每月结余从 '+money(r.baseline)+' 变为 '+money(r.monthly)+'。期末预计余额 '+money(r.series.at(-1).scenario)+'。';
    message.textContent=r.shortfall===null?'项目情景在本期内余额均非负。':r.shortfall===0?'一次性投入超过可动用余额。':'项目情景在第 '+r.shortfall+' 个月首次出现负余额。';
    for(const item of r.series){
      const row=report.querySelector('tbody').insertRow();
      for(const value of [item.month||'启动时',money(item.base),money(item.scenario)])row.insertCell().textContent=value;
    }
    const change=values.side-values.cost;
    report.querySelector('p').textContent+=!values.upfront?'无需前期投入。':change>0?'按固定增量预计第 '+Math.ceil(values.upfront/change)+' 个月回本。':'按当前增量无法回本。';
    plot(get('projection'),[r.series.map(x=>x.base),r.series.map(x=>x.scenario)],'现状（绿实线）与项目（金虚线） · 启动至第 '+values.months+' 月');
    report.hidden=false;
    message.scrollIntoView({block:'nearest'});
  }catch(error){message.textContent=error.message;}
};
document.querySelector('#compare').disabled=false;
window.addEventListener('pagehide',()=>form.reset());
