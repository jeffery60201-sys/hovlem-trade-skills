'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const {sample,run} = require('./run.js');

test('Moss saves $500 vs Cedar, but leaves no schedule buffer', () => {
  const input = sample(), copy = structuredClone(input);
  const {status, humanReviewRequired, best, rows, errors} = run(input);
  assert.equal(status,'REVIEW');
  assert.equal(humanReviewRequired,true);
  assert.deepEqual(errors,[]);
  assert.deepEqual(input,copy);
  assert.equal(best.name,'Moss Supply');
  assert.deepEqual([best.quoteCents, best.landedCents, best.costCents, best.revenueCents,
    best.profitCents, best.marginPct], [616000,709000,715000,1050000,335000,31.90]);
  assert.equal(rows[0].costCents - best.costCents,50000);
  assert.equal(best.bufferDays,0);
  assert.match(best.warnings[0],/緩衝/);
  assert.equal(rows[0].bufferDays,13);
});

test('a 49-day limit excludes Moss and a 33-day limit holds the request', () => {
  const result = run({...sample(), deadlineDays:49});
  assert.equal(result.best.name,'Cedar Works');
  assert.equal(result.rows[2].bufferDays,-1);
  const hold = run({...sample(), deadlineDays:33});
  assert.equal(hold.status,'HOLD');
  assert.equal(hold.best,null);
  assert.equal(hold.humanReviewRequired,true);
});

test('Pine overbuy requires explicit permission and never creates extra revenue', () => {
  const order = sample();
  order.quotes = [order.quotes[1]];
  for (const bad of [false,undefined,'true',1]) {
    order.quotes[0].allowOverbuy=bad;
    assert.equal(run(order).best,null);
  }
  order.quotes[0].allowOverbuy=true;
  const {best} = run(order);
  assert.deepEqual([best.extra,best.units,best.costCents,best.revenueCents,best.marginPct],
    [300,1500,884500,1050000,15.76]);
  assert.match(best.warnings[0],/300/);
});

test('reject stale or incomparable quotes even when their unit price is lower', () => {
  for (const [field,wrong] of Object.entries({revision:'A',leds:1,sku:'LT-18',term:'CIF',place:'Kaohsiung',currency:'EUR'})) {
    const input = sample();
    input.quotes[2][field] = wrong;
    input.quotes[2].unitCents = 1;
    const result = run(input);
    assert.equal(result.best.name,'Cedar Works',field);
    assert.equal(result.rows[2].costCents,null);
    assert.equal(result.rows[2].eligible,false);
  }
});

test('missing fields, unsupported terms, duplicate names, malformed quotes and unsafe values fail closed', () => {
  for (const k of Object.keys(sample())) {
    const input = sample();
    delete input[k];
    assert.equal(run(input).status,'HOLD',k);
  }
  for (const k of Object.keys(sample().quotes[0])) {
    const input = sample();
    delete input.quotes[2][k];
    assert.equal(run(input).rows[2].eligible,false,k);
  }
  for (const invalid of [null, 'string', [], {...sample(),quotes:[]}, {...sample(),term:'CIF'},
    {...sample(),currency:'TWD'}, {...sample(),place:'TBD'}, {...sample(),quantity:1.2},
    {...sample(),sellUnitCents:0}, {...sample(),insuranceCents:NaN}]) {
    assert.equal(run(invalid).status,'HOLD');
  }
  const order = sample();
  order.quotes[0].name='MOSS SUPPLY';
  assert.equal(run(order).status,'HOLD');
  for (const invalid of [null,{},...[-1,1.5,Infinity,'455',1e20].map(unitCents=>({...sample().quotes[0],unitCents}))]) {
    assert.equal(run({...sample(),quotes:[invalid]}).status,'HOLD');
  }
});

test('ties favor the larger buffer; non-positive margin remains visible', () => {
  const order = sample();
  order.quotes[2].freightCents += 50000;
  const {best} = run(order);
  assert.equal(best.name,'Cedar Works');
  assert.match(best.warnings.join(' '),/相同/);
  const below = run({...order,sellUnitCents:500});
  assert.equal(below.best.marginPct,-27.5);
  assert.match(below.best.warnings.join(' '),/毛利/);
});

test('margin uses revenue as denominator; half a basis point rounds away from zero', () => {
  const order = sample();
  order.quotes=[{...order.quotes[0],moq:1,unitCents:19999,setupCents:0,freightCents:0}];
  Object.assign(order,{quantity:1,sellUnitCents:20000,packingUnitCents:0,dutyUnitCents:0,
    destinationCents:0,insuranceCents:0,afterSalesCents:0});
  assert.equal(run(order).best.marginPct,0.01);
  order.quotes[0].unitCents=20001;
  assert.equal(run(order).best.marginPct,-0.01);
  order.quotes[0].unitCents=10000;
  assert.equal(run(order).best.marginPct,50);
});

test('independent fixtures, no unknown field passthrough and identical browser output', () => {
  const order = sample();
  order.notes='hidden';
  order.quotes[0].note='hidden';
  assert.doesNotMatch(JSON.stringify(run(order)),/hidden/);
  order.quotes[0].name='Changed';
  assert.notEqual(sample().quotes[0].name, 'Changed');
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('./run.js'),'utf8'),context);
  const api=context.SupplierComparison;
  assert.deepEqual(JSON.parse(JSON.stringify(api.run(api.sample()))),run(sample()));
});

test('CLI provides sample output and reads stdin without any packages', () => {
  const invoke=(args,input='')=>spawnSync(process.execPath,[require.resolve('./run.js'),...args],{encoding:'utf8',input});
  const result=invoke(['--sample']);
  assert.equal(result.status,0);
  assert.deepEqual(JSON.parse(result.stdout),run(sample()));
  const held=invoke([],JSON.stringify({...sample(),deadlineDays:20}));
  assert.equal(JSON.parse(held.stdout).status,'HOLD');
  const bad=invoke([],'garbage');
  assert.equal(bad.status,2);
  assert.equal(JSON.parse(bad.stdout).best,null);
});
