'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const questions=require('./questions.js'), key=require('./key.js'), trial=require('./trial.js');
const {compare}=require('./score.js');
const mail=require('../skills/buyer-email-review/run.js');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8').replaceAll('\r','');
const first=require('../skills/agent-evaluation/fixtures.js');
test('B has 12 distinct emails, three of each decision, with matching clues',()=>{
  assert.equal(new Set([...first.emails,...questions].map(x=>x.email)).size,24);
  assert.equal(new Set(questions.map(x=>x.id)).size,12);
  assert.deepEqual(key.map(x=>x.id),questions.map(x=>x.id));
  for(const label of ['REQUOTE','OPTION','CLARIFY','UNCHANGED']){
    assert.equal(key.filter(x=>x.decision===label).length,3);
  }
  key.forEach((x,i)=>assert.ok(x.clue.length>=5 && questions[i].email.includes(x.clue)));
});
test('blind prompt retains identical instructions and includes only IDs and emails',()=>{
  const [instructions,data]=read('challenge.txt').split('BUYER EMAILS\n');
  assert.equal(instructions,read('../skills/agent-evaluation/challenge.txt').split('BUYER EMAILS\n')[0]);
  assert.deepEqual(JSON.parse(data),questions);
  questions.forEach(q=>assert.deepEqual(Object.keys(q).sort(),['email','id']));
});
test('AI replay preserves a real miss, all counts and all 12 exact quotes',()=>{
  const {summary,checks}=compare();
  assert.deepEqual([summary.old.matched,summary.current.matched,summary.ai.matched],[8,9,11]);
  assert.deepEqual([checks.exactQuoteSubstring,checks.correctUnits,checks.correctLEDs,checks.validDrafts],[12,12,12,12]);
  assert.equal(checks.passed,11);
  assert.deepEqual(checks.rows.filter(x=>x.failed.length).map(x=>[x.id,x.failed]),[['B01',['處理決策']]]);
  assert.deepEqual([summary.old.falseRevision,summary.current.falseRevision,summary.current.extraClarification],[1,0,3]);
});
test('conditional revision cannot enter a revised RFQ even with matching quantities',()=>{
  const r=compare().rows[0];
  assert.deepEqual([r.old.decision,r.old.status,r.ai.decision,r.current.decision,r.current.status,r.gate.status],
    ['REQUOTE','REVIEW','OPTION','CLARIFY','HOLD','HOLD']);
  assert.deepEqual([r.current.units,r.current.leds],[1200,2]);
  const attempt=mail.run({...questions[0],sku:'LT-12',candidate:{...trial[0],decision:'REQUOTE'}});
  assert.equal(attempt.status,'HOLD');
});
test('approval clauses on unseen wordings stop routing, ordinary confirmed changes still proceed',()=>{
  for(const phrase of ['subject to approval','only after sign-off','unless the lab objects','provided that we approve','contingent upon review','once we sign']){
    const result=mail.run({id:'X',sku:'LT-12',email:'Please switch LT-12 to two LEDs for 960 units '+phrase+'.'});
    assert.deepEqual([result.decision,result.status],['CLARIFY','HOLD'],phrase);
  }
  assert.equal(mail.run({id:'X',sku:'LT-12',email:'Please switch LT-12 to two LEDs for 960 units. This is final.'}).status,'REVIEW');
});
test('AI agreement and complete data are separate gates',()=>{
  const {rows,summary}=compare();
  assert.deepEqual(rows.filter(r=>r.gate.status==='REVIEW').map(r=>r.id),['B06','B07']);
  assert.equal(summary.wrongReviewCandidates,0);
  assert.equal(rows[2].ai.decision,rows[2].key.decision);
  assert.equal(rows[2].gate.status,'HOLD');
  assert.ok(rows.every(r=>r.gate.requiresHumanReview));
});
test('batch ordering and edits cannot change saved answers',()=>{
  const a=compare([...trial].reverse());
  a.rows[0].key.decision='OPTION';
  a.rows[0].ai.decision='CLARIFY';
  assert.equal(a.checks.passed,11);
  assert.equal(compare().rows[0].key.decision,'CLARIFY');
  assert.equal(compare().rows[0].ai.decision,'OPTION');
});
test('incomplete, duplicate and unknown IDs cannot be scored as a full trial',()=>{
  for(const t of [null,trial.slice(1),[trial[1],...trial.slice(1)],[{...trial[0],id:'ZZZ'},...trial.slice(1)]]){
    assert.throws(()=>compare(t));
  }
});
test('a correct label with invented evidence or a delivery promise cannot clear the handoff',()=>{
  for(const edit of [{evidence:'not in the source message'},{reply:'We will ship on Friday.'}]){
    const altered=trial.map(r=>r.id==='B06'?{...r,...edit}:r);
    const r=compare(altered).rows[5];
    assert.equal(r.ai.decision,r.key.decision);
    assert.equal(r.gate.status,'HOLD');
  }
});
test('browser modules load locally and reproduce the CLI without modifying trial A',()=>{
  const html=read('index.html'), ctx=vm.createContext({});
  const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,src] of html.matchAll(/<script src="([^"]+)"/g)){
    assert.doesNotMatch(src,/^\/|:/);
    if(src!=='app.js')vm.runInContext(read(src),ctx);
    else new vm.Script(read(src));
  }
  assert.equal(ctx.TradeEval.run(ctx.TradeEval.sample()).passed,12);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.TradeLab.compare().summary)),compare().summary);
  assert.ok(read('../index.html').includes('lab/index.html'));
});
