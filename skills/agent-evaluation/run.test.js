'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {run,sample} = require('./run.js');
const fixtures = require('./fixtures.js');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8');

test('the prompt, frozen labels and saved trial share 12 distinct case IDs', () => {
  assert.deepEqual(JSON.parse(read('challenge.txt').split('BUYER EMAILS').at(-1)),fixtures.emails);
  assert.equal(new Set(fixtures.emails.map(row=>row.id)).size,12);
  assert.deepEqual(fixtures.emails.map(row=>row.id),fixtures.gold.map(row=>row.id));
  const rows = sample();
  rows[0].units = null;
  assert.equal(sample()[0].units,1200);
  assert.deepEqual(sample(),fixtures.trial);
});

test('all saved cases pass format checks and still require human review', () => {
  const report = run(sample().reverse());
  assert.equal(report.status,'REVIEW');
  for (const key of ['total','passed','correctDecisions','correctUnits','correctLEDs',
    'exactQuoteSubstring','validDrafts','validKeySets']) assert.equal(report[key],12);
  assert.equal(report.wronglyKeptBaseline,0);
  assert.equal(report.applicableForWrongKeep,10);
  assert.deepEqual(report.errors,[]);
  assert.equal(report.rows[0].id,'M01');
  assert.equal(report.rows[11].actual,'REQUOTE');
});

test('invalid batches, duplicate IDs and wrong counts do not shrink the denominator', () => {
  const dup = sample(), unknown = sample(), malformed = sample();
  dup[1].id = 'M01';
  unknown[1].id = 'M99';
  malformed[3] = null;
  for (const input of [{},null,'bad',[],new Array(12),sample().slice(0,11),sample().concat(dup[0]),dup,unknown,malformed]) {
    const report=run(input);
    assert.equal(report.status,'HOLD');
    assert.equal(report.total,12);
    assert.equal(report.rows.length,12);
    assert.equal(report.passed,0);
    assert.ok(report.errors.length);
  }
  assert.match(run(dup).errors.join(' '),/M01.*M02/);
});

test('wrongly preserving a revision, option or ambiguity counts once per message', () => {
  const rows=sample();
  rows[0].decision=rows[1].decision=rows[2].decision='UNCHANGED';
  const report=run(rows);
  assert.equal(report.status,'HOLD');
  assert.equal(report.passed,9);
  assert.equal(report.correctDecisions,9);
  assert.equal(report.wronglyKeptBaseline,3);
  assert.equal(report.rows[3].failed.length,0);
  assert.equal(report.errors.length,3);
});

test('missing nulls, extra fields, type coercion and missing decisions fail independently', () => {
  const rows=sample();
  delete rows[2].units;
  rows[3].margin = 25;
  rows[1].units='1200';
  rows[5].leds=0;
  rows[7].decision='CONFIRMED';
  const report=run(rows);
  assert.equal(report.status,'HOLD');
  assert.equal(report.validKeySets,10);
  assert.equal(report.correctUnits,10);
  assert.equal(report.correctLEDs,11);
  assert.equal(report.passed,7);
  assert.equal(report.rows[7].actual,'');
});

test('an excerpt must be a verbatim substring of its own email', () => {
  const rows=sample();
  rows[0].evidence=rows[1].evidence;
  rows[2].evidence='We';
  rows[3].evidence=rows[3].evidence.toUpperCase();
  rows[4].evidence=42;
  rows[5].evidence=rows[5].evidence.slice(0,5);
  const report=run(rows);
  assert.equal(report.status,'HOLD');
  assert.equal(report.exactQuoteSubstring,8);
  assert.equal(report.passed,8);
});

test('drafts need legible text within the 35-word limit', () => {
  const bad=['  ','????','�','OK�','Â© Cost','OK\u202e','\uD800 OK','Hi '.repeat(36),null,3];
  const rows = sample();
  bad.forEach((reply,i)=>{rows[i].reply=reply;});
  rows[10].reply='Hello '.repeat(35);
  const report = run(rows);
  assert.equal(report.status,'HOLD');
  assert.equal(report.validDrafts,2);
  assert.equal(report.passed,2);
  assert.equal(report.correctDecisions,12);
});

test('browser scoring is isolated from later edits to the exported fixtures', () => {
  const ctx=vm.createContext({});
  vm.runInContext(read('fixtures.js'),ctx);
  vm.runInContext(read('run.js'),ctx);
  ctx.TradeFixtures.gold[0].decision='UNCHANGED';
  const example=ctx.TradeEval.sample();
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.TradeEval.run(example))),run(sample()));
});

test('CLI supports a saved trial, new predictions, failed checks and malformed JSON', () => {
  const cli=(args,input='')=>spawnSync(process.execPath,[path.join(__dirname,'run.js'),...args],{input,encoding:'utf8'});
  assert.deepEqual(JSON.parse(cli(['--sample']).stdout),run(sample()));
  assert.equal(cli([],JSON.stringify(sample())).status,0);
  assert.equal(cli([],'[]').status,1);
  const bad=cli([],'{');
  assert.equal(bad.status,2);
  assert.equal(JSON.parse(bad.stdout).status,'HOLD');
});
