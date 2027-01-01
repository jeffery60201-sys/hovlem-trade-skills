// This scorer never calls a model. The saved trial is a replay, not a new evaluation.
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    const api = factory(require('./fixtures.js'));
    module.exports = api;
    if (require.main === module) {
      let report;
      try {
        const args = process.argv.slice(2);
        if (args.length === 1 && args[0] === '--sample') {
          report = api.run(api.sample());
        } else if (!args.length) {
          const raw = require('node:fs').readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
          report = api.run(JSON.parse(raw));
        } else throw new Error('usage');
        if (report.status === 'HOLD') process.exitCode = 1;
      } catch {
        report = api.run(null);
        report.errors = ['請使用 --sample 或從標準輸入提供有效的 JSON 陣列。'];
        process.exitCode = 2;
      }
      process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    }
  } else {
    root.TradeEval = factory(root.TradeFixtures);
  }
})(globalThis, function buildScorer(fixtures) {
  'use strict';
  // Snapshot the labels so trial edits cannot change their own scoring criteria.
  const clone = value => JSON.parse(JSON.stringify(value));
  const {emails, gold, trial} = clone(fixtures);
  const source = new Map(emails.map(row => [row.id,row.email]));
  const total = gold.length;
  const ids = new Set(gold.map(row => row.id));
  const required = ['id','decision','units','leds','evidence','reply'];
  const decisions = ['OPTION','CLARIFY','REQUOTE','UNCHANGED'];
  const applicableForWrongKeep = gold.filter(row => row.decision !== 'UNCHANGED').length;
  const sample = () => clone(trial);

  function emptyReport(errors) {
    return {
      status:'HOLD', errors, total, passed:0, correctDecisions:0, correctUnits:0,
      correctLEDs:0, exactQuoteSubstring:0, validDrafts:0, validKeySets:0,
      wronglyKeptBaseline:0, applicableForWrongKeep,
      rows:gold.map(row => ({id:row.id,expected:row.decision,actual:'',failed:['整批未評分']}))
    };
  }

  function checkBatch(input) {
    if (!Array.isArray(input)) return {errors:['需要一份預測結果陣列。']};
    if (input.length !== total) return {errors:['應提供 '+total+' 筆結果，收到 '+input.length+' 筆。']};
    const errors = [], byId = new Map();
    for (const [i, row] of input.entries()) {
      if (!row || typeof row !== 'object' || Array.isArray(row) ||
          !Object.hasOwn(row, 'id') || !ids.has(row.id)) {
        errors.push('第 '+(i+1)+' 筆缺少有效的題號。');
      } else if (byId.has(row.id)) {
        errors.push(row.id+' 題號重複。');
      } else byId.set(row.id,row);
    }
    for (const id of ids) if (!byId.has(id)) errors.push(id+' 未作答。');
    return {errors, byId};
  }

  function plausibleDraft(reply) {
    // Basic transport and length checks only. Meaning and tone require a reader.
    if (typeof reply !== 'string' || !/[A-Za-z]{2}/.test(reply) ||
        /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFFFD\p{Cs}]/u.test(reply) ||
        /(?:Ã.|Â.|â€|ï¿½|\?{3})/.test(reply)) return false;
    return reply.trim().split(/\s+/u).length <= 35;
  }

  function run(input) {
    const {errors, byId} = checkBatch(input);
    const report = emptyReport(errors);
    if (errors.length) return report;
    report.rows = gold.map(g => {
      const answer = byId.get(g.id);
      const evidence = answer.evidence;
      const actual = decisions.includes(answer.decision) ? answer.decision : '';
      const failed = [];
      if (Object.keys(answer).length === required.length && required.every(k => Object.hasOwn(answer,k))) {
        report.validKeySets++;
      } else failed.push('欄位缺漏或多餘');
      if (actual === g.decision) report.correctDecisions++;
      else failed.push('處理決策');
      if (actual === 'UNCHANGED' && g.decision !== 'UNCHANGED') report.wronglyKeptBaseline++;
      if (answer.units === g.units) report.correctUnits++;
      else failed.push('件數');
      if (answer.leds === g.leds) report.correctLEDs++;
      else failed.push('LED 顆數');
      if (typeof evidence === 'string' && evidence.length >= 5 && evidence.length <= 180 &&
          source.get(g.id).includes(evidence)) report.exactQuoteSubstring++;
      else failed.push('原文引句');
      if (plausibleDraft(answer.reply)) report.validDrafts++;
      else failed.push('回信格式或長度');
      if (failed.length) report.errors.push(g.id+' 未通過'+failed.join('、')+'檢查。');
      else report.passed++;
      return {id:g.id,expected:g.decision,actual,failed};
    });
    if (report.passed === total && !report.errors.length) report.status = 'REVIEW';
    return report;
  }

  return Object.freeze({sample,run,forBatch:buildScorer,isComplete:input=>!checkBatch(input).errors.length});
});
