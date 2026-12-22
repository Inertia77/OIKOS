const assert=require('node:assert/strict');
const compare=require('../cashflow.js');
const sample={income:8,expenses:6,reserve:7,upfront:4,side:5,cost:3,months:2};
assert.equal(compare(sample).difference,0);
assert.equal(compare(sample).series.at(-1).scenario,11);
assert.equal(compare({...sample,upfront:8}).shortfall,0);
assert.equal(compare({...sample,cost:10}).shortfall,2);
assert.equal(compare({...sample,side:3}).shortfall,null);
for(const months of [0,121,NaN,1.2])assert.throws(()=>compare({...sample,months}));
const {amount,overview}=require('../overview.js');
for(const raw of ['',' ','-1','1e4','3.2','1000000000001'])assert.equal(amount(raw),null);
assert.equal(amount(' 0 '),0);
const budget={reserve:7,other:2,debt:10,income:8,expenses:6,goal:12};
assert.deepEqual(overview(budget),{assets:9,net:-1,surplus:2,coverage:7/6,gap:5,months:3});
assert.equal(overview({...budget,expenses:0}).coverage,null);
assert.equal(overview({...budget,goal:7}).months,0);
assert.equal(overview({...budget,income:5}).months,null);
assert.equal(overview({...budget,other:null}).net,null);
assert.equal(overview({...budget,goal:null}).gap,null);
const {monthlyValues,trendRows}=require('../monthly.js');
const raw=Object.fromEntries(Object.entries(budget).map(([k,v])=>[k,String(v)]));
const record=monthlyValues(raw,'2025-03');
assert.deepEqual(record,{...budget,period:'2025-03-01'});
assert.equal(monthlyValues({...raw,goal:''},'2025-01').goal,null);
for(const month of ['2025-00','2025-13','2025-1',''])assert.throws(()=>monthlyValues(raw,month));
for(const v of ['','-1','2.5','1e6','1000000000001'])assert.throws(()=>monthlyValues({...raw,income:v},'2025-03'));
assert.deepEqual(trendRows([record,{...record,reserve:4,period:'2025-01-01'}]),[
  {period:'2025-03-01',net:-1,surplus:2,delta:3},
  {period:'2025-01-01',net:-4,surplus:2,delta:null}
]);
