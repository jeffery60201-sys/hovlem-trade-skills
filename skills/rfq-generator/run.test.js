'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const {run, sample} = require('./run.js');
const target = path.join(__dirname, 'run.js');

function blocked(input) {
  const value = run(input);
  assert.equal(value.status, 'HOLD');
  assert.deepEqual([value.subject,value.body], ['','']);
  assert.ok(value.reasons.length);
}

test('revised RFQ states the delivery milestone, pricing terms and approval boundary', () => {
  const first = sample();
  const draft = run(Object.freeze(first));
  assert.equal(draft.status,'DRAFT');
  assert.deepEqual(draft.reasons,[]);
  assert.match(draft.subject, /Revised RFQ.*LT-12 Rev B.*1,200 units/);
  for (const part of ['2 LEDs per unit','Antique brass','USD','FOB Yantian','MOQ',
    'Sample fee','lead time','units per carton','warehouse by day 50',
    'factory dispatch separately','written approval']) assert.ok(draft.body.includes(part),part);
  const other=sample();
  other.units=600;
  assert.equal(sample().units,1200);
  assert.deepEqual(first, sample());
});

test('a separate option preserves the main order and uses the supplied assumptions', () => {
  const proposal={...sample(),decision:'OPTION',units:1,leds:1,term:'EXW',
    place:'New Taipei City',currency:'TWD',maxDays:43};
  const draft = run(proposal);
  assert.match(draft.subject,/Option only.*1 unit$/);
  assert.match(draft.body,/existing quote and order unchanged/);
  assert.match(draft.body,/TWD \(EXW New Taipei City\)/);
  assert.match(draft.body,/1 LED per unit/);
  assert.match(draft.body,/warehouse by day 43/);
  assert.doesNotMatch(draft.body,/revised the requirements|FOB Yantian|1,200/);
});

test('clarifications, unchanged briefs and unknown decisions have no supplier draft', () => {
  for(const decision of ['CLARIFY','UNCHANGED','SEND','',null]) blocked({...sample(),decision});
  for(const raw of [null,undefined,{},[],'LT-12',42])blocked(raw);
});

test('each required field must be supplied without falling back to the sample', () => {
  for(const key of Object.keys(sample())) {
    const input=sample();
    delete input[key];
    blocked(input);
  }
  assert.equal(run({...sample(),leds:null,units:null,place:'TBD'}).reasons.length,3);
});

test('invalid quantities and substituted dates cannot become commitments', () => {
  for(const key of ['units','leds','maxDays']) {
    for (const n of [1.25,0,-1,'2',false,null,Infinity,Number.NaN,Number.MAX_SAFE_INTEGER]) {
      blocked({...sample(),[key]:n});
    }
  }
  blocked({...sample(),currency:'usd'});
  blocked({...sample(),term:'F0B'});
});

test('placeholders, extra lines and invisible direction controls stay out of drafts', () => {
  for(const key of ['sku','revision','finish','place']) {
    for(const s of ['N/A','TBD','待確認','  ','LT-12\nX','LT-12\r\nBcc: test','A\u202eB','A\u2028B']) {
      blocked({...sample(),[key]:s});
    }
  }
  const extra = run({...sample(),privateNotes:'Confidential unit margin',buyer:'Internal contact'});
  assert.doesNotMatch(JSON.stringify(extra),/Confidential|Internal contact/);
});

test('the plain browser script agrees with CommonJS without any browser or network services', () => {
  const context=vm.createContext({});
  vm.runInContext(fs.readFileSync(target,'utf8'),context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.TradeRFQ.run(context.TradeRFQ.sample()))),run(sample()));
});

test('CLI reads stdin and --sample, invalid JSON fails closed', () => {
  const cli=(args,input='')=>spawnSync(process.execPath,[target,...args],{input,encoding:'utf8'});
  const reference=cli(['--sample']);
  assert.equal(reference.status,0);
  assert.deepEqual(JSON.parse(reference.stdout),run(sample()));
  const input={...sample(),decision:'OPTION'};
  assert.deepEqual(JSON.parse(cli([],JSON.stringify(input)).stdout),run(input));
  const invalid=cli([],'{');
  assert.equal(invalid.status,2);
  assert.equal(JSON.parse(invalid.stdout).status,'HOLD');
});
