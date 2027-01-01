'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');
const { sample, run } = require('./run.js');

function hold(input, code, path) {
  const out = run(input);
  assert.equal(out.status, 'HOLD');
  assert.equal(out.requiresHumanReview, true);
  assert.ok(out.issues.some(i => i.code === code && (!path || path === i.path)),
    'Expected ' + code + ' in ' + JSON.stringify(out.issues));
  return out;
}

function twoItems() {
  const doc = sample();
  doc.po.lines.push({ sku:'LT-18', revision:'A', qty:600, unitCents:455 });
  doc.invoice.lines.unshift({ ...doc.po.lines[1] });
  doc.po.totalCents = doc.invoice.totalCents = 819000;
  doc.packing.lines.push({ sku:'LT-18', revision:'A', qty:600, cartons:50, unitsPerCarton:12 });
  doc.packing.totalCartons = 150;
  return doc;
}

test('matching USD merchandise and cartons require human review and do not mutate input', () => {
  const input = sample();
  const out = run(input);
  assert.deepEqual(input, sample());
  assert.equal(out.status, 'REVIEW');
  assert.equal(out.requiresHumanReview, true);
  assert.deepEqual(out.issues, []);
  assert.deepEqual(out.totals, {
    poQty:1200, invoiceQty:1200, packedQty:1200, cartons:100,
    poCents:546000, invoiceCents:546000
  });
  assert.deepEqual(out.rows, [{sku:'LT-12', revision:'B', poQty:1200, invoiceQty:1200, packedQty:1200}]);
  input.po.lines[0].qty++;
  assert.equal(input.invoice.lines[0].qty, 1200);
  assert.equal(sample().po.lines[0].qty, 1200);
});

test('missing documents, empty lines, malformed records and unsupported data fail closed', () => {
  hold(null, 'INVALID_INPUT');
  for (const role of ['po','invoice','packing']) {
    const d = sample();
    delete d[role];
    hold(d, 'MISSING_DOCUMENT', role);
    hold({...sample(), [role]:{ lines:[] }}, 'INVALID_LINES', role+'.lines');
  }
  const d = sample();
  d.po.lines[0] = null;
  assert.equal(hold(d, 'INVALID_LINE').totals.poCents, null);
  d.invoice.freightCents = 2000;
  hold(d, 'UNSUPPORTED_FIELD', 'invoice');
});

test('PO and invoice links, blank IDs and currency are checked independently', () => {
  for (const [role,key] of [['invoice','poId'], ['packing','poId'], ['packing','invoiceId']]) {
    const d = sample();
    d[role][key]='OTHER-DOC';
    hold(d, 'WRONG_REFERENCE', role+'.'+key);
    d[role][key]='';
    hold(d, 'INVALID_ID', role+'.'+key);
  }
  for (const currency of ['EUR','usd','',null]) {
    const d=sample();
    d.po.currency=d.invoice.currency=currency;
    hold(d, 'CURRENCY');
  }
});

test('item order does not matter but offsetting allocation errors are found', () => {
  const d=twoItems();
  assert.equal(run(d).status,'REVIEW');
  d.invoice.lines[0].qty+=12;
  d.invoice.lines[1].qty-=12;
  d.packing.lines[0].qty-=12;
  d.packing.lines[0].cartons--;
  d.packing.lines[1].qty+=12;
  d.packing.lines[1].cartons++;
  const result=hold(d,'QTY_MISMATCH');
  assert.equal(result.issues.filter(i=>i.code==='QTY_MISMATCH').length,4);
  assert.equal(result.totals.invoiceCents,result.totals.poCents);
  assert.equal(result.totals.poQty,result.totals.packedQty);
  assert.equal(result.totals.cartons,150);
});

test('missing revision, new items and old revisions require review even when counts balance', () => {
  const d = sample();
  d.invoice.lines[0].revision='A';
  hold(d,'MISSING_ITEM','invoice.lines');
  d.invoice.lines[0].revision='';
  hold(d,'INVALID_ITEM');
  d.packing.lines[0].sku='LT-13';
  hold(d,'MISSING_ITEM','po.lines');
});

test('duplicate lines are not silently combined, including exact split quantities', () => {
  const d = sample();
  d.po.lines[0].qty=600;
  d.po.lines.push({...d.po.lines[0]});
  const result = hold(d,'DUPLICATE_LINE','po.lines[1]');
  assert.equal(result.rows[0].poQty,null);
  assert.equal(result.totals.poCents,546000);
});

test('duplicate invoice or packing number is caught when a posting history is supplied', () => {
  const d=sample();
  d.postedInvoiceIds=['CI-1100'];
  assert.equal(run(d).status,'REVIEW');
  d.postedPackingIds=['PL-1200'];
  hold(d,'ALREADY_POSTED','packing.id');
  d.postedInvoiceIds.push('CI-1200');
  hold(d,'ALREADY_POSTED','invoice.id');
  d.postedInvoiceIds=[null];
  hold(d,'INVALID_HISTORY','postedInvoiceIds');
});

test('one-cent total discrepancy and a changed unit price with recalculated total both fail', () => {
  const d=sample();
  d.invoice.totalCents++;
  hold(d,'AMOUNT_TOTAL','invoice.totalCents');
  d.invoice.lines[0].unitCents++;
  d.invoice.totalCents=547200;
  hold(d,'PRICE_MISMATCH','invoice.lines[0].unitCents');
});

test('carton capacity, carton total and partial shipments are distinct errors', () => {
  const d = sample();
  d.packing.lines[0].cartons=99;
  hold(d,'PACK_MULTIPLIER');
  hold(d,'CARTON_TOTAL');
  d.packing.totalCartons=99;
  d.packing.lines[0].qty=1188;
  const out = hold(d,'QTY_MISMATCH');
  assert.equal(out.issues.length,1);
});

test('no coercion, negative, fractional, excessive or non-finite amounts', () => {
  for (const invalid of ['1200',false,null,0,-1,1.5,Infinity,NaN,Number.MAX_SAFE_INTEGER]) {
    const d=sample();
    d.po.lines[0].qty=invalid;
    d.invoice.lines[0].unitCents=invalid;
    d.packing.lines[0].unitsPerCarton=invalid;
    const result=hold(d,'INVALID_NUMBER');
    assert.equal(result.totals.poQty,null);
    assert.equal(result.totals.invoiceCents,null);
    assert.doesNotThrow(()=>JSON.stringify(result));
  }
});

test('browser UMD and command line agree on sample and a held order', () => {
  const sandbox={};
  vm.runInNewContext(readFileSync(require.resolve('./run.js'),'utf8'),sandbox);
  const sampleResult=run(sample());
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.TradeReconciliation.run(sandbox.TradeReconciliation.sample()))),sampleResult);
  const cli=(args,input)=>spawnSync(process.execPath,[require.resolve('./run.js'),...args],{input,encoding:'utf8'});
  assert.deepEqual(JSON.parse(cli(['--sample']).stdout),sampleResult);
  const d=sample();
  d.packing.lines[0].qty--;
  const result=cli([],JSON.stringify(d));
  assert.equal(result.status,0);
  assert.deepEqual(JSON.parse(result.stdout),run(d));
  assert.equal(cli([],'{').status,2);
});
