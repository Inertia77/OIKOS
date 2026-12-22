'use strict';
function compareCashflow({income, expenses, reserve, side, cost, upfront, months}) {
  const numbers = [income, expenses, reserve, side, cost, upfront, months];
  if (numbers.some(n => !Number.isSafeInteger(n) || n<0 || n>1e12) || months<1 || months>120)
    throw new RangeError('请填写非负整数金额和 1 至 120 个月的周期。');
  const baseline = income - expenses;
  const change = side - cost;
  const monthly = baseline + change;
  const initial = reserve - upfront;
  const series = Array.from({length: months+1}, (_,i) => ({
    month:i, base:reserve+i*baseline, scenario:initial+i*monthly
  }));
  return {baseline,monthly,series,difference:change*months-upfront,
    shortfall:series.find(r=>r.scenario<0)?.month??null};
}
if(typeof module!=='undefined')module.exports=compareCashflow;
