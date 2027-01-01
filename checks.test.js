'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const mail=require('./skills/buyer-email-review/run.js');
const flow=require('./workflow.js');
const dirs=['buyer-email-review','rfq-generator','supplier-comparison','document-reconciliation','agent-evaluation'];
test('five portable skills have unique triggers, scripts, test files and valid relative links',()=>{
  for(const dir of dirs){
    const folder=path.join(__dirname,'skills',dir);
    const md=fs.readFileSync(path.join(folder,'SKILL.md'),'utf8').replaceAll('\r','');
    assert.ok(md.startsWith('---\nname: '+dir+'\ndescription: '));
    assert.ok(md.includes('\n---\n'));
    for(const item of md.matchAll(/\]\(([^)]+)\)/g)){
      const file=item[1].split('#')[0];
      if(file&&!file.includes('://'))assert.ok(fs.existsSync(path.join(folder,file)),file);
    }
    assert.ok(fs.existsSync(path.join(folder,'run.test.js')));
    const api=require(path.join(folder,'run.js'));
    assert.ok(['REVIEW','DRAFT'].includes(api.run(api.sample()).status),dir);
  }
});
test('a loss-making quote cannot be handed to shipping',()=>{
  const x=flow.sample();
  x.supplier=x.documents.supplier='Moss Supply';
  x.reviewed=true;
  x.offers.sellUnitCents=1;
  const result=flow.run(x);
  assert.equal(result.status,'HOLD');
  assert.equal(result.match,null);
});
test('the static demo has unique IDs, no external script assets and independent browser modules',()=>{
  const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  const js=fs.readFileSync(path.join(__dirname,'app.js'),'utf8');
  for(const m of js.matchAll(/(?:set|on|\$)\('([a-zA-Z]+)'[,)]/g))assert.ok(ids.includes(m[1]),m[1]);
  const vm=require('node:vm'), window=vm.createContext({});
  for(const [,src] of html.matchAll(/<script src="([^"]+)"/g)){
    assert.doesNotMatch(src,/https?:|^\/|\.\./);
    const script=fs.readFileSync(path.join(__dirname,src),'utf8');
    if(src!=='app.js')vm.runInContext(script,window);
    else new vm.Script(script);
  }
  assert.equal(window.TradeEval.run(window.TradeEval.sample()).passed,12);
  assert.equal(window.TradeFlow.run(window.TradeFlow.sample()).mail.decision,'REQUOTE');
});
// Four independently drafted outputs used to test the handoff from the instructions to the validator.
const handoff=[
  ['Please change LT-12 to two warm white LEDs for 1,200 units. The one-light quote is obsolete.','REQUOTE',1200,2,'We’ll check revised pricing for 1,200 LT-12 lanterns with two warm white LEDs each and follow up.'],
  ['Could you give us a separate quote for 1,200 LT-12 lanterns with dual LEDs? Leave the approved order unchanged.','OPTION',1200,2,'We’ll check pricing for 1,200 dual-LED LT-12 lanterns as a separate option and leave the approved order unchanged.'],
  ['For LT-12 our warehouse wants 900 units but purchasing wants 1,200 units. Please wait while we resolve this.','CLARIFY',null,null,'We’ll wait for your update. Once your teams agree, could you confirm whether the final LT-12 quantity is 900 or 1,200 units?'],
  ['We are staying with the original LT-12 design. Keep the single LED for 1,200 units.','UNCHANGED',1200,1,'Thanks for confirming. We’ll keep the original single-LED design for all 1,200 LT-12 lanterns.']
];
handoff.forEach(([email,decision,units,leds,reply],i)=>test('email skill handoff H'+(i+1),()=>{
  const id='H'+(i+1);
  const out=mail.run({id,sku:'LT-12',email,candidate:{id,decision,units,leds,evidence:email,reply}});
  assert.equal(out.decision,decision);
  assert.equal(out.reply,reply);
  assert.equal(out.status,i<2?'REVIEW':'HOLD');
}));
test('an extra finish change cannot silently inherit the demo brief',()=>{
  const x=flow.sample(); x.reviewed=true;
  x.message.email='Please change LT-12 to two LEDs for 1,200 units with a matte black finish.';
  const r=flow.run(x); assert.equal(r.status,'HOLD'); assert.equal(r.rfq,null);
});
