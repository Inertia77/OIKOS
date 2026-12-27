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
function plot(target,sets,labels){
  const svg=svgNode('svg',{viewBox:'0 0 500 180',role:'img','aria-label':labels});
  const min=Math.min(...sets.flat()),max=Math.max(...sets.flat());
  for(const y of [20,90,160])svg.append(svgNode('path',{d:'M12 '+y+'h476',stroke:'#dfe7df'}));
  sets.forEach((values,index)=>{
    const points=values.map((v,i)=>[12+476*i/(values.length-1),max===min?90:160-140*(v-min)/(max-min)]);
    const stroke=index?'#b87721':'#176f58';
    svg.append(svgNode('polyline',{points:points.join(' '),fill:'none',stroke,'stroke-width':4}));
    if(points.length<=15)for(const [cx,cy] of points)svg.append(svgNode('circle',{cx,cy,r:4,stroke,fill:'white','stroke-width':3}));
  });
  const caption=document.createElement('p');
  caption.textContent=labels+' · 范围 '+money(min)+' 至 '+money(max);
  target.replaceChildren(svg,caption);
}
function normalizeAmount(value){
  const s=value.normalize('NFKC').trim();
  return /^\d{1,3}(,\d{3})+$/.test(s)?s.replaceAll(',',''):s;
}
