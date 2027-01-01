'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {sample,run} = require('./workflow.js');
const fixtures = require('./skills/agent-evaluation/fixtures.js');

function reviewed(supplier='Moss Supply') {
  const input = sample();
  input.reviewed = true;
  input.supplier = supplier;
  input.documents.supplier = supplier;
  return input;
}

function expectHold(input) {
  const result = run(input);
  assert.equal(result.status,'HOLD');
  assert.equal(result.requiresHumanReview,true);
  assert.ok(result.next);
  return result;
}

test('a source review must precede the draft, then comparison awaits explicit supplier selection', () => {
  for (const reviewed of [false,null,'true',1]) {
    const result = expectHold({...sample(),reviewed});
    assert.equal(result.mail.status,'REVIEW');
    assert.equal(result.rfq,null);
    assert.equal(result.comparison,null);
    assert.equal(result.match,null);
  }
  const draft = expectHold({...sample(),reviewed:true});
  assert.equal(draft.rfq.status,'DRAFT');
  assert.match(draft.rfq.subject,/Revised RFQ.*LT-12 Rev B/);
  assert.equal(draft.comparison.best.name,'Moss Supply');
  assert.equal(draft.match,null);
});

test('a contradictory buyer request or unsupported model claim cannot trigger an inquiry', () => {
  const x=reviewed();
  x.message = {sku:'LT-12',...fixtures.emails.find(item=>item.id==='M06')};
  assert.equal(expectHold(x).rfq,null);
  const y=reviewed();
  y.message.candidate={...fixtures.trial.find(item=>item.id==='M01'),units:1800};
  assert.equal(expectHold(y).rfq,null);
});

test('the reviewed brief must match the email before any inquiry, and incomplete terms block comparison', () => {
  for(const change of [{sku:'LT-18'},{units:1201},{leds:1},{decision:'OPTION'}]) {
    const input=reviewed();
    Object.assign(input.spec,change);
    assert.equal(expectHold(input).rfq,null);
  }
  const missing=reviewed();
  delete missing.spec.place;
  const result=expectHold(missing);
  assert.equal(result.rfq.status,'HOLD');
  assert.equal(result.rfq.body,'');
  assert.equal(result.comparison,null);
});

test('M02 creates an option only, without ranking live quotes or editing the PO', () => {
  const input=reviewed();
  input.message={sku:'LT-12',...fixtures.emails.find(item=>item.id==='M02')};
  input.spec.decision='OPTION';
  const snapshot=structuredClone(input);
  const result=expectHold(input);
  assert.equal(result.mail.decision,'OPTION');
  assert.equal(result.rfq.status,'DRAFT');
  assert.match(result.rfq.subject,/Option only/);
  assert.equal(result.comparison,null);
  assert.equal(result.match,null);
  assert.deepEqual(input,snapshot);
});

test('a stale or inconsistent quote set cannot be silently reused', () => {
  for (const change of [{term:'EXW'},{revision:'A'},{quantity:1199},{deadlineDays:60},{leds:1},{currency:'EUR'},{place:'Kaohsiung'}]) {
    const input=reviewed();
    Object.assign(input.offers,change);
    assert.equal(expectHold(input).comparison,null);
  }
  const input=reviewed();
  input.offers.quotes.find(row=>row.name===input.supplier).revision='A';
  const result=expectHold(input);
  assert.equal(result.comparison.best.name,'Cedar Works');
  assert.equal(result.match,null);
});

test('a 33-day deadline or an MOQ overbuy cannot bypass purchasing review', () => {
  const late=reviewed();
  late.offers.deadlineDays=late.spec.maxDays=33;
  assert.equal(expectHold(late).comparison.best,null);
  const extra=reviewed('Pine Studio');
  extra.offers.quotes.find(row=>row.name===extra.supplier).allowOverbuy=true;
  const result=expectHold(extra);
  assert.equal(result.comparison.rows.find(row=>row.name===extra.supplier).extra,300);
  assert.equal(result.match,null);
});

test('changing the factory requires matching the supplier and the selected unit price', () => {
  const input=reviewed();
  input.supplier='Cedar Works';
  assert.equal(expectHold(input).match,null);
  input.documents.supplier=input.supplier;
  assert.equal(expectHold(input).match,null);
  for(const doc of [input.documents.po,input.documents.invoice]) {
    doc.lines[0].unitCents=500;
    doc.totalCents=600000;
  }
  const result=run(input);
  assert.equal(result.status,'REVIEW');
  assert.equal(result.comparison.best.name,'Moss Supply');
  assert.equal(result.match.totals.poCents,600000);
});

test('a short shipment and a mismatched invoice block final review', () => {
  const short=reviewed();
  const box=short.documents.packing.lines[0];
  box.cartons=short.documents.packing.totalCartons=99;
  box.qty=1188;
  const packing=expectHold(short).match;
  assert.equal(packing.status,'HOLD');
  assert.ok(packing.issues.some(item=>item.code==='QTY_MISMATCH'));
  const wrong=reviewed();
  wrong.documents.invoice.lines[0].unitCents=450;
  wrong.documents.invoice.totalCents=540000;
  assert.equal(expectHold(wrong).match.status,'HOLD');
});

test('the routing supplier field does not disable rejection of unknown paperwork fields', () => {
  const input=reviewed();
  input.documents.unexpectedField='manual review';
  const result=expectHold(input);
  assert.ok(result.match.issues.some(item=>item.code==='UNSUPPORTED_FIELD'));
});

test('a malformed quote never throws or becomes eligible', () => {
  const input=reviewed();
  const index=input.offers.quotes.findIndex(row=>row.name===input.supplier);
  input.offers.quotes[index]=null;
  const result=expectHold(input);
  assert.equal(result.match,null);
});

test('M01 reaches human review with one approved source and reconciled PO, invoice and packing list', () => {
  const input=reviewed();
  input.message.candidate={...fixtures.trial.find(row=>row.id==='M01')};
  const original=structuredClone(input);
  const result=run(input);
  assert.equal(result.mail.source,'candidate');
  assert.equal(result.mail.decision,'REQUOTE');
  assert.equal(result.rfq.status,'DRAFT');
  assert.equal(result.comparison.best.bufferDays,0);
  assert.equal(result.match.status,'REVIEW');
  assert.equal(result.match.totals.packedQty,1200);
  assert.equal(result.match.totals.invoiceCents,546000);
  assert.equal(result.status,'REVIEW');
  assert.equal(result.requiresHumanReview,true);
  assert.deepEqual(input,original);
});
