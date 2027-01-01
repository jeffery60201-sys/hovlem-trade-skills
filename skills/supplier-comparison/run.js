// Fictional quotations. The caller is responsible for verifying the source records.
(function (root, factory) {
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    if (require.main === module) {
      try {
        const args = process.argv.slice(2);
        if (args.length > 1 || (args.length && args[0] !== '--sample')) throw new Error();
        const result = api.run(args.length ? api.sample() :
          JSON.parse(require('node:fs').readFileSync(0, 'utf8').replace(/^\uFEFF/, '')));
        console.log(JSON.stringify(result, null, 2));
      } catch {
        console.log(JSON.stringify(api.run(null), null, 2));
        process.exitCode = 2;
      }
    }
  } else root.SupplierComparison = api;
})(globalThis, function () {
  'use strict';

  function sample() {
    const basis = {sku:'LT-12', revision:'B', leds:2, currency:'USD', term:'FOB', place:'Yantian'};
    const quote = (name, unitCents, moq, freightCents, setupCents, leadDays, transitDays) =>
      ({...basis, name, unitCents, moq, allowOverbuy:false, freightCents, setupCents, leadDays, transitDays});
    return {
      ...basis, quantity:1200, deadlineDays:50, sellUnitCents:875, packingUnitCents:35,
      dutyUnitCents:25, insuranceCents:3000, destinationCents:18000, afterSalesCents:6000,
      quotes:[
        quote('Cedar Works', 500, 1000, 54000, 12000, 22, 15),
        quote('Pine Studio', 475, 1500, 47000, 8000, 18, 16),
        quote('Moss Supply', 455, 1000, 51000, 19000, 34, 16)
      ]
    };
  }

  // Bounds keep the full batch cost safely inside Number's integer range.
  const maxUnits = 1_000_000, maxUnitCents = 10_000_000, maxBatchCents = 1_000_000_000;
  const label = s => typeof s === 'string' && s.length <= 80 && s === s.trim() &&
    !!s && !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(s) &&
    !/^(?:N\/?A|TBD|TBC|UNKNOWN|NONE|NULL|[-—?]+|待定|待確認|未提供)$/iu.test(s);
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  function checkInts(obj, specs, errors) {
    for (const [key, min, max] of specs) {
      const n = obj[key];
      if (!Number.isInteger(n) || n < min || n > max)
        errors.push(key + ' 須填 ' + min + ' 至 ' + max + ' 的整數。');
    }
  }
  // Round the absolute margin half up to basis points, then restore the sign.
  function marginPct(profit, revenue) {
    const abs = BigInt(Math.abs(profit)) * 10000n;
    const bp = (abs + BigInt(revenue) / 2n) / BigInt(revenue);
    return Number(profit < 0 ? -bp : bp) / 100;
  }

  function compare(q, order, index) {
    const issues = [], warnings = [];
    const row = {
      name:label(q?.name) ? q.name : '報價 ' + (index+1), eligible:false, issues, warnings,
      units:null, extra:null, arrivalDays:null, bufferDays:null, quoteCents:null, landedCents:null,
      costCents:null, revenueCents:null, profitCents:null, marginPct:null
    };
    if (!object(q) || !label(q.name)) issues.push('缺少有效的供應商名稱。');
    if (!object(q)) return row;
    for (const [key, field] of [
      ['sku','料號'], ['revision','版次'], ['leds','LED 顆數'],
      ['currency','幣別'], ['term','報價條件'], ['place','指定港口']
    ]) {
      if (q[key] !== order[key]) issues.push(field + '缺少或不符，須先重新核對。');
    }
    checkInts(q, [
      ['unitCents',1,maxUnitCents], ['moq',1,maxUnits], ['freightCents',0,maxBatchCents],
      ['setupCents',0,maxBatchCents], ['leadDays',0,3650], ['transitDays',0,3650]
    ], issues);
    if (typeof q.allowOverbuy !== 'boolean') issues.push('allowOverbuy 須明確填入 true 或 false。');
    if (issues.length) return row;

    row.units = Math.max(order.quantity, q.moq);
    row.extra = row.units - order.quantity;
    row.arrivalDays = q.leadDays + q.transitDays;
    row.bufferDays = order.deadlineDays - row.arrivalDays;
    if (row.extra) {
      if (!q.allowOverbuy) issues.push('MOQ 超過需求 ' + row.extra + ' 盞，超買尚未獲准。');
      else warnings.push('超買 ' + row.extra + ' 盞，全部成本由這批訂單負擔。');
    }
    if (row.bufferDays < 0) issues.push('預計逾期 ' + -row.bufferDays + ' 天。');
    if (row.bufferDays === 0) warnings.push('到倉緩衝為 0 天，請書面確認時程。');

    // Only the sold units earn revenue. The full MOQ incurs costs, including add-ons.
    row.quoteCents = q.unitCents * row.units + q.setupCents + q.freightCents;
    row.landedCents = row.quoteCents + row.units * (order.packingUnitCents + order.dutyUnitCents)
      + order.insuranceCents + order.destinationCents;
    row.costCents = row.landedCents + order.afterSalesCents;
    row.revenueCents = order.sellUnitCents * order.quantity;
    row.profitCents = row.revenueCents - row.costCents;
    row.marginPct = marginPct(row.profitCents, row.revenueCents);
    if (row.profitCents <= 0) warnings.push('試算毛利不為正，請重新評估售價及成本。');
    row.eligible = issues.length === 0;
    return row;
  }

  function run(input) {
    const errors = [];
    const result = {status:'HOLD', humanReviewRequired:true, errors, rows:[], best:null};
    if (!object(input)) {
      errors.push('請提供含訂單與報價的 JSON 物件，或使用 node run.js --sample。');
      return result;
    }
    for (const key of ['sku','revision','place']) {
      if (!label(input[key])) errors.push(key + ' 缺少有效值。');
    }
    if (input.currency !== 'USD' || input.term !== 'FOB') errors.push('此版本只比較同一港口的 FOB 美元報價。');
    checkInts(input, [
      ['leds',1,1000], ['quantity',1,maxUnits], ['deadlineDays',0,3650],
      ['sellUnitCents',1,maxUnitCents], ['packingUnitCents',0,maxUnitCents],
      ['dutyUnitCents',0,maxUnitCents], ['insuranceCents',0,maxBatchCents],
      ['destinationCents',0,maxBatchCents], ['afterSalesCents',0,maxBatchCents]
    ], errors);
    if (!Array.isArray(input.quotes) || input.quotes.length < 1 || input.quotes.length > 50) {
      errors.push('請提供 1 至 50 筆報價。');
      return result;
    }
    const seen = new Set();
    for (const quote of input.quotes) {
      if (!label(quote?.name)) continue;
      const name = quote.name.normalize('NFKC').toLowerCase();
      if (seen.has(name)) errors.push('同一家供應商有多筆資料，請先確認有效報價。');
      seen.add(name);
    }
    if (errors.length) return result;

    result.rows = Array.from(input.quotes, (q,i) => compare(q, input, i));
    const eligible = result.rows.filter(r => r.eligible).sort((a,b) =>
      a.costCents - b.costCents || b.bufferDays - a.bufferDays || a.extra - b.extra);
    if (!eligible.length) errors.push('沒有可比較且符合期限的報價，請檢查各列原因。');
    else {
      result.best = eligible[0];
      result.status = 'REVIEW';
      if (eligible[1]?.costCents === result.best.costCents)
        result.best.warnings.push('多家總成本相同，請核對緩衝、超買量及其他條件。');
    }
    return result;
  }

  return {sample, run};
});
