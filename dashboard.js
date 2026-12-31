'use strict';
const get=id=>document.getElementById(id);
const screens=['overview','history','career','simulate'];
function navigate(){
  const target=screens.includes(location.hash.slice(1))?location.hash.slice(1):'overview';
  for(const id of screens){
    get(id).hidden=id!==target;
    document.querySelector('a[href="#'+id+'"]').setAttribute('aria-current',id===target?'page':'false');
  }
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',navigate);
navigate();
const svgNode=(tag,attrs)=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  return node;
};
for(let i=0;i<28;i++)get('ridge').append(svgNode('path',{d:'M0 '+(218+i*3)+' Q180 '+(66+i*6)+' 238 '+(140+i*3)+' T450 '+(48+i*5)}));
function plot(target,sets,labels,periods=[]){
  const svg=svgNode('svg',{viewBox:'0 0 500 180',role:'img','aria-label':labels});
  const min=Math.min(...sets.flat()),max=Math.max(...sets.flat());
  for(const y of [20,90,160])svg.append(svgNode('path',{d:'M12 '+y+'h476',stroke:'#dfe7df'}));
  const yAt=v=>max===min?90:160-140*(v-min)/(max-min);
  const monthIndex=date=>Number(date.slice(0,4))*12+Number(date.slice(5,7));
  const gaps=periods.map((d,i)=>i>0&&monthIndex(d)-monthIndex(periods[i-1])>1);
  const same=sets.length===2&&sets[0].every((v,i)=>v===sets[1][i]);
  if(min<0&&max>0){
    svg.append(svgNode('path',{d:'M12 '+yAt(0)+'h476',stroke:'#66736f','stroke-width':2,'stroke-dasharray':'3 6'}));
    labels+='。灰色点线为 0 円';
  }
  if(same)labels+='。两种情景的余额全程重合';
  const missing=periods.reduce((n,d,i)=>gaps[i]?n+monthIndex(d)-monthIndex(periods[i-1])-1:n,0);
  if(missing)labels+='。期间缺 '+missing+' 个月，虚线跨越空缺，不补值';
  sets.forEach((values,index)=>{
    const points=values.map((v,i)=>[12+476*i/(values.length-1),yAt(v)]);
    const stroke=index?'#a36518':'#176f58';
    const line={fill:'none',stroke,'stroke-width':4};
    if(index)line['stroke-dasharray']='12 8';
    if(gaps.some(Boolean)){
      for(let i=1;i<points.length;i++)svg.append(svgNode('polyline',{...line,points:points.slice(i-1,i+1).join(' '),'stroke-dasharray':gaps[i]?'10 9':'none'}));
    }else svg.append(svgNode('polyline',{...line,points:points.join(' ')}));
    if(points.length<=15&&!(same&&index))for(const [cx,cy] of points)svg.append(svgNode('circle',{cx,cy,r:4,stroke,fill:'white','stroke-width':3}));
  });
  const caption=document.createElement('p');
  caption.textContent=labels+'。范围 '+money(min)+' 至 '+money(max);
  svg.setAttribute('aria-label',caption.textContent);
  target.replaceChildren(svg,caption);
}
function normalizeAmount(value){
  const s=value.normalize('NFKC').trim();
  return /^\d{1,3}(,\d{3})+$/.test(s)?s.replaceAll(',',''):s;
}
