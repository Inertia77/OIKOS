const assert=require('node:assert/strict');
const compare=require('../cashflow.js');
const sample={income:8,expenses:6,reserve:7,upfront:4,side:5,cost:3,months:2};
assert.equal(compare(sample).difference,0);
assert.equal(compare(sample).series.at(-1).scenario,11);
assert.equal(compare({...sample,upfront:8}).shortfall,0);
assert.equal(compare({...sample,cost:10}).shortfall,2);
assert.equal(compare({...sample,side:3}).shortfall,null);
for(const months of [0,121,NaN,1.2])assert.throws(()=>compare({...sample,months}));
