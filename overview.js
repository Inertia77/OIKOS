'use strict';
function amount(value) {
  const n = Number(value.trim());
  return /^\d+$/.test(value.trim()) && n<=1e12 ? n : null;
}
function overview({reserve,other,debt,income,expenses,goal}) {
  const assets = reserve===null || other===null ? null : reserve+other;
  const net = assets===null || debt===null ? null : assets-debt;
  const surplus = income===null || expenses===null ? null : income-expenses;
  const coverage = reserve!==null && expenses>0 ? reserve/expenses : null;
  const gap = reserve!==null && goal>0 ? Math.max(0,goal-reserve) : null;
  const months = gap===0 ? 0 : gap!==null && surplus>0 ? Math.ceil(gap/surplus) : null;
  return {assets,net,surplus,coverage,gap,months};
}
if(typeof module!=='undefined') module.exports={amount,overview};
else {
  const el=id=>document.getElementById(id);
  const balance=el('balance');
  const read=node=>Object.fromEntries([...node.elements].map(f=>[f.name,amount(normalizeAmount(f.value))]));
  function refresh(){
    const values=read(balance);
    const r=overview(values);
    for(const k of ['assets','net','surplus']) el(k).textContent=r[k]===null?'—':money(r[k]);
    el('coverage').textContent=r.coverage===null ? (values.expenses===0?'无流出':'—') :
      (Math.floor(r.coverage*10)/10).toFixed(1)+' 个月';
    const bar=el('goalBar');
    bar.hidden=r.gap===null;
    bar.value=bar.hidden?0:Math.min(100,100*values.reserve/values.goal);
    const mix=el('allocation');
    mix.hidden=!r.assets;
    mix.value=r.assets?100*values.reserve/r.assets:0;
    el('mix').textContent=r.assets===null?'录入现金和其他资产后查看占比。':
      '现金 '+money(values.reserve)+' · 其他 '+money(values.other)+' · 负债 '+(values.debt===null?'—':money(values.debt))+
      (r.assets?' · 现金占比 '+mix.value.toFixed(1)+'%':'');
    const invalid=[...balance.elements].some(x=>x.value.trim() && amount(normalizeAmount(x.value))===null);
    el('gap').textContent=invalid?'请用非负整数填写金额，单项上限为一万亿日元。':
      r.gap===null?'填入可动用现金和大于零的目标，即可查看差额。':
      r.gap===0?'现金已达到目标。':'还差 '+money(r.gap)+'。'+
      (r.months!==null?'若结余全部转入储备，约需 '+r.months+' 个月。':
       r.surplus===null?'补全收支后可估算时间。':'当前月结余不足以缩小差额。');
  }
  balance.oninput=refresh;
  balance.onsubmit=e=>e.preventDefault();
  refresh();
  const routes=[
    ['职业发展','岗位变化能带来哪些技能和收入？试算时可将涨薪填入新增收入，降薪填入新增成本。'],
    ['内容创作','哪些内容带来回访和信任？用一条作品验证假设，记录反馈与制作工时。'],
    ['产品验证','谁会反复使用？记录访谈、试用或付费意愿，区分预测与实际收入。'],
    ['合作机会','列出时间上限、责任边界、退出条件和可验证的回报。']
  ];
  const source=el('source');
  const defaultText=source.textContent;
  for(const [title,hint] of routes){
    const panel=document.createElement('details');
    const heading=document.createElement('summary');
    heading.textContent=title;
    const note=document.createElement('p');
    note.textContent=hint;
    const entry=document.createElement('form');
    entry.autocomplete='off';
    entry.innerHTML=`<div><label>当前阶段<select name="stage"><option>待调研</option><option>验证中</option><option>继续投入</option><option>暂缓</option></select></label>
      <label>判断依据与风险<textarea rows="2"></textarea></label>
      <label>下一步与验收条件<textarea rows="2"></textarea></label>
      <div class="fields"><label>一次性投入<input name="upfront" inputmode="numeric"></label>
      <label>每月新增到手收入<input name="side" inputmode="numeric"></label>
      <label>每月新增成本<input name="cost" inputmode="numeric"></label></div>
      <button>带入情景比较</button></div>`;
    entry.elements.stage.onchange=()=>{heading.textContent=title+' · '+entry.elements.stage.value;};
    entry.onsubmit=e=>{
      e.preventDefault();
      for(const k of ['income','expenses','reserve','upfront','side','cost']){
        const field=balance.elements.namedItem(k)||entry.elements.namedItem(k);
        form.elements.namedItem(k).value=field.value;
      }
      clear();
      source.textContent=title+' · 已复制当前数值。修改原始数据后请重新带入。';
      location.hash='simulate';navigate();
      form.elements.months.focus({preventScroll:true});
    };
    panel.append(heading,note,entry);
    el('routes').append(panel);
  }
  form.addEventListener('reset',()=>{source.textContent=defaultText;});
  window.addEventListener('pagehide',()=>{
    for(const node of document.querySelectorAll('#routes form, #balance'))node.reset();
    for(const node of document.querySelectorAll('#routes select'))node.onchange();
    refresh();
  });
}
