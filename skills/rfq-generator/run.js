// Draft-only. No transport, model, filesystem or persistence is used by run().
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    if (require.main === module) {
      let result;
      try {
        const args = process.argv.slice(2);
        if (args.length === 1 && args[0] === '--sample') {
          result = api.run(api.sample());
        } else if (!args.length) {
          const raw = require('node:fs').readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
          result = api.run(JSON.parse(raw));
        } else {
          throw new Error('usage');
        }
      } catch {
        result = {status: 'HOLD', reasons: ['請使用 --sample 或從標準輸入提供單筆 JSON。'], subject: '', body: ''};
        process.exitCode = 2;
      }
      process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    }
  } else {
    root.TradeRFQ = api;
  }
})(globalThis, function () {
  'use strict';

  function sample() {
    return {
      decision: 'REQUOTE', sku: 'LT-12', revision: 'B', units: 1200, leds: 2,
      finish: 'Antique brass', currency: 'USD', term: 'FOB', place: 'Yantian', maxDays: 50
    };
  }

  // Reject placeholders and multiline text before constructing either email field.
  const missing = /^(?:TBD|TBC|UNKNOWN|NONE|NULL|UNDEFINED|N\/?A|待確認|未定|不明)$/i;
  const code = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
  const label = /^[\p{L}\p{N}][\p{L}\p{N}\p{M} ,.'’&()/#-]*$/u;
  function valid(value, pattern, limit) {
    return typeof value === 'string' && value.length <= limit &&
      value === value.trim() && !missing.test(value) && pattern.test(value);
  }
  const positive = (n, limit) => Number.isSafeInteger(n) && n > 0 && n <= limit;
  const hold = reasons => ({status: 'HOLD', reasons, subject: '', body: ''});

  function run(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return hold(['請提供一筆已核對的詢價資料。']);
    }
    const {decision, sku, revision, units, leds, finish, currency, term, place, maxDays} = input;
    if (decision === 'CLARIFY') return hold(['買家需求尚有歧義，先確認缺件或互相矛盾的欄位。']);
    if (decision === 'UNCHANGED') return hold(['原需求未變，保留現有紀錄，無需再次詢價。']);
    const reasons = [];
    if (!['REQUOTE', 'OPTION'].includes(decision)) reasons.push('請辨別買家要求的是重新詢價或獨立試價。');
    if (!valid(sku, code, 40)) reasons.push('請核對料號，勿使用空白或待確認代碼。');
    if (!valid(revision, code, 12)) reasons.push('請核對圖面版次，不可自行沿用舊版。');
    if (!positive(units, 1000000)) reasons.push('請提供 1 至 1,000,000 的整數件數。');
    if (!positive(leds, 1000)) reasons.push('請提供每件 1 至 1,000 的 LED 整數顆數。');
    if (!valid(finish, label, 80)) reasons.push('請提供已確認的表面處理或色號，限單行。');
    if (!['USD', 'EUR', 'CNY', 'TWD'].includes(currency)) reasons.push('詢價幣別限 USD、EUR、CNY 或 TWD。');
    if (!['FOB', 'EXW', 'CIF'].includes(term)) reasons.push('請選擇 FOB、EXW 或 CIF。');
    if (!valid(place, label, 100)) reasons.push('請確認詢價條件的具名港口或交貨地點，限單行。');
    if (!positive(maxDays, 3650)) reasons.push('請提供 1 至 3,650 的整數到倉天數上限，並確認起算日。');
    if (reasons.length) return hold(reasons);

    const option = decision === 'OPTION';
    const count = units.toLocaleString('en-US') + (units === 1 ? ' unit' : ' units');
    const item = sku + ' Rev ' + revision;
    const subject = (option ? 'Option only' : 'Revised RFQ') + ' | ' + item + ' | ' + count;
    const request = option
      ? 'Could you price the following option separately? Please leave the existing quote and order unchanged.'
      : 'The buyer has revised the requirements. Please send a fresh quote for the version below and flag any changes to cost or timing.';
    const body = [
      'Hi team,',
      '',
      request,
      '',
      item + ' · ' + count,
      leds + (leds === 1 ? ' LED per unit' : ' LEDs per unit'),
      finish + ' finish',
      '',
      'Please include the following in your reply.',
      '- Unit price in ' + currency + ' (' + term + ' ' + place + '), MOQ and quote validity.',
      '- Sample fee, sample lead time and any one-time tooling costs.',
      '- Production lead time, when it starts and the earliest cargo-ready date.',
      '- Packing details, including units per carton, carton dimensions and gross weight.',
      '',
      'The buyer needs the goods at the warehouse by day ' + maxDays + '. Please report factory dispatch separately so we can check transit time.',
      '',
      'This is a pricing request only. Please wait for written approval before starting samples or production.',
      '',
      'Thank you.'
    ].join('\n');
    return {status: 'DRAFT', reasons: [], subject, body};
  }

  return Object.freeze({sample, run});
});
