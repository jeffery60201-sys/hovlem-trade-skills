// One fictional shipment. Only merchandise is in scope, never freight or setup.
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    if (typeof require === 'function' && require.main === module) {
      try {
        const args = process.argv.slice(2);
        if (args.length > 1 || (args.length && args[0] !== '--sample')) {
          throw new Error('Expected --sample or a JSON object on stdin.');
        }
        const input = args.length ? api.sample() :
          JSON.parse(require('node:fs').readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
        process.stdout.write(JSON.stringify(api.run(input), null, 2) + '\n');
      } catch {
        process.stderr.write('Use node run.js --sample or provide valid UTF-8 JSON on stdin.\n');
        process.exitCode = 2;
      }
    }
  } else {
    root.TradeReconciliation = api;
  }
})(globalThis, function () {
  'use strict';

  function sample() {
    const item = { sku:'LT-12', revision:'B', qty:1200 };
    return {
      po:{
        id:'PO-1200', currency:'USD', totalCents:546000,
        lines:[{ ...item, unitCents:455 }]
      },
      invoice:{
        id:'CI-1200', poId:'PO-1200', currency:'USD', totalCents:546000,
        lines:[{ ...item, unitCents:455 }]
      },
      packing:{
        id:'PL-1200', poId:'PO-1200', invoiceId:'CI-1200', totalCartons:100,
        lines:[{ ...item, cartons:100, unitsPerCarton:12 }]
      }
    };
  }

  const roles = ['po', 'invoice', 'packing'];
  const headers = {
    po:['id','currency','totalCents','lines'],
    invoice:['id','poId','currency','totalCents','lines'],
    packing:['id','poId','invoiceId','totalCartons','lines']
  };
  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isId = v => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$/.test(v);
  const positive = (n, max) => Number.isSafeInteger(n) && n > 0 && n <= max;

  function run(input) {
    const issues = [];
    const report = (code, path, message) => issues.push({ code, path, message });
    const docs = isObject(input) ? input : {};
    const groups = new Map();
    const totals = {
      poQty:null, invoiceQty:null, packedQty:null, cartons:null, poCents:null, invoiceCents:null
    };
    function schema(obj, fields, path) {
      if (Object.keys(obj).some(key => !fields.includes(key))) {
        report('UNSUPPORTED_FIELD', path, '有未支援欄位，請先人工確認範圍。');
      }
    }
    function checkNumber(n, max, path, label) {
      if (positive(n, max)) return true;
      report('INVALID_NUMBER', path, label + '須為 1 至 ' + max + ' 的整數。');
      return false;
    }
    if (!isObject(input)) report('INVALID_INPUT', '$', '請提供採購單、商業發票與裝箱單。');
    schema(docs, [...roles,'postedInvoiceIds','postedPackingIds'], '$');

    for (const role of roles) {
      const doc = docs[role];
      if (!isObject(doc)) {
        report('MISSING_DOCUMENT', role, '缺少完整文件，請補件。');
        continue;
      }
      schema(doc, headers[role], role);
      const packing = role === 'packing';
      for (const field of headers[role].filter(key => key === 'id' || key.endsWith('Id'))) {
        if (!isId(doc[field])) report('INVALID_ID', role + '.' + field, '請提供有效文件編號。');
      }
      if (!packing && doc.currency !== 'USD') {
        report('CURRENCY', role + '.currency', '此流程只核對 USD 貨款，請確認幣別。');
      }
      const declared = packing ? 'totalCartons' : 'totalCents';
      // At most 200 lines × 1,000,000 units × 10,000,000 cents < MAX_SAFE_INTEGER.
      const validTotal = checkNumber(doc[declared], packing ? 200000000 : 2000000000000000,
        role + '.' + declared, packing ? '總箱數' : '貨款總額（美分）');
      if (!Array.isArray(doc.lines) || !doc.lines.length || doc.lines.length > 200) {
        report('INVALID_LINES', role + '.lines', '請提供 1 至 200 筆明細。');
        continue;
      }

      let quantity = 0, result = 0;
      let validQty = true, validResult = true;
      for (const [i, line] of doc.lines.entries()) {
        const path = role + '.lines[' + i + ']';
        if (!isObject(line)) {
          report('INVALID_LINE', path, '明細須為物件。');
          validQty = validResult = false;
          continue;
        }
        schema(line, packing ? ['sku','revision','qty','cartons','unitsPerCarton'] :
          ['sku','revision','qty','unitCents'], path);
        const qtyOK = checkNumber(line.qty, 1000000, path + '.qty', '件數');
        if (qtyOK) quantity += line.qty;
        else validQty = false;
        if (packing) {
          const boxesOK = checkNumber(line.cartons, 1000000, path + '.cartons', '箱數');
          const sizeOK = checkNumber(line.unitsPerCarton, 1000000, path + '.unitsPerCarton', '每箱件數');
          if (boxesOK) result += line.cartons;
          else validResult = false;
          if (qtyOK && boxesOK && sizeOK && line.cartons * line.unitsPerCarton !== line.qty) {
            report('PACK_MULTIPLIER', path, '箱數乘以每箱件數與裝箱明細不符。');
          }
        } else {
          const priceOK = checkNumber(line.unitCents, 10000000, path + '.unitCents', '單價（美分）');
          if (qtyOK && priceOK) result += line.qty * line.unitCents;
          else validResult = false;
        }

        if (!isId(line.sku) || !isId(line.revision)) {
          report('INVALID_ITEM', path, '請確認料號及版次，兩者均不可省略。');
          continue;
        }
        const key = line.sku + ':' + line.revision;
        if (!groups.has(key)) groups.set(key, {sku:line.sku, revision:line.revision});
        const group = groups.get(key);
        if (group[role]) {
          group[role].duplicate = true;
          report('DUPLICATE_LINE', path, '同文件有重複料號及版次，請先核對，勿自動合併。');
        } else {
          group[role] = {path, qty:qtyOK ? line.qty : null, unitCents:line.unitCents};
        }
      }
      totals[packing ? 'packedQty' : role + 'Qty'] = validQty ? quantity : null;
      totals[packing ? 'cartons' : role + 'Cents'] = validResult ? result : null;
      if (validResult && validTotal && doc[declared] !== result) {
        report(packing ? 'CARTON_TOTAL' : 'AMOUNT_TOTAL', role + '.' + declared,
          packing ? '明細加總與總箱數不符。' : '件數乘以單價的加總與文件貨款不符。');
      }
    }

    for (const [role, field, ref] of [
      ['invoice','poId','po'], ['packing','poId','po'], ['packing','invoiceId','invoice']
    ]) {
      const link = docs[role]?.[field];
      if (isId(link) && isId(docs[ref]?.id) && link !== docs[ref].id) {
        report('WRONG_REFERENCE', role + '.' + field, '引用的單號與提供的文件不一致。');
      }
    }
    for (const [field, role] of [['postedInvoiceIds','invoice'], ['postedPackingIds','packing']]) {
      if (!Object.hasOwn(docs,field)) continue;
      const prior = docs[field];
      if (!Array.isArray(prior) || prior.length > 10000 || !prior.every(isId)) {
        report('INVALID_HISTORY', field, '已登錄單號須為有效編號陣列，最多 10,000 筆。');
      } else if (prior.includes(docs[role]?.id)) {
        report('ALREADY_POSTED', role + '.id', '已登錄清單中有相同單號，請查原紀錄。');
      }
    }

    const rows = [];
    for (const group of groups.values()) {
      const {sku,revision,po,invoice,packing} = group;
      const name = sku + ' / ' + revision;
      const qty = entry => !entry || entry.duplicate ? null : entry.qty;
      rows.push({ sku,revision,poQty:qty(po),invoiceQty:qty(invoice),packedQty:qty(packing) });
      for (const role of roles) {
        const entry = group[role];
        if (!entry) {
          report('MISSING_ITEM', role + '.lines', '缺少 ' + name + '，請核對料號與版次。');
        } else if (qty(po) !== null && qty(entry) !== null && qty(po) !== qty(entry)) {
          report('QTY_MISMATCH', entry.path + '.qty', name + ' 的件數與採購單不符。');
        }
      }
      if (po && invoice && !po.duplicate && !invoice.duplicate &&
          positive(po.unitCents,10000000) && positive(invoice.unitCents,10000000) &&
          po.unitCents !== invoice.unitCents) {
        report('PRICE_MISMATCH', invoice.path + '.unitCents', name + ' 的單價與採購單不符。');
      }
    }
    return {
      status:issues.length ? 'HOLD' : 'REVIEW',
      summary:issues.length ? '三單有待確認項目，請暫停並查核原件。' :
        '三單貨款、件數及裝箱資料相符，待人工覆核。運費與開辦費另計。',
      issues, totals, rows, requiresHumanReview:true
    };
  }
  return Object.freeze({sample,run});
});
