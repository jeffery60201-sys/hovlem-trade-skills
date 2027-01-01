// Compare routing against one fixed answer key. A candidate can disagree
// with the business decision and still be correctly stopped by the gate.
(function(root, build) {
  'use strict';
  if (typeof module==='object' && module.exports) {
    const api=build(require('../skills/buyer-email-review/run.js'),
      require('../skills/agent-evaluation/run.js'),require('./questions.js'),
      require('./key.js'),require('./trial.js'),require('./baseline.js'));
    module.exports=api;
    if(require.main===module){
      try {
        const args=process.argv.slice(2);
        if(args.length>1 || (args.length && args[0]!=='--stdin')) throw Error('usage');
        const result=args.length
          ? api.compare(JSON.parse(require('node:fs').readFileSync(0,'utf8').replace(/^\uFEFF/,'')))
          : api.compare();
        console.log(JSON.stringify(result,null,2));
        if(args.length && result.checks.status!=='REVIEW') process.exitCode=1;
      } catch {
        console.error('Use node lab/score.js for the saved trial, or --stdin with a JSON array of 12 distinct answers.');
        process.exitCode=2;
      }
    }
  } else root.TradeLab=build(root.BuyerMail,root.TradeEval,root.BatchQuestions,
    root.BatchKey,root.BatchTrial,root.BatchBaseline);
})(globalThis,function(mail,evaluation,questions,answers,saved,before){
  'use strict';
  const copy=x=>JSON.parse(JSON.stringify(x));
  const emails=copy(questions), gold=copy(answers), baseline=copy(before);
  const scorer=evaluation.forBatch({emails,gold,trial:saved});
  const keys=new Map(gold.map(row=>[row.id,row]));
  const prior=new Map(baseline.map(row=>[row.id,row]));
  function compare(input=scorer.sample()){
    const checks=scorer.run(input);
    if(!scorer.isComplete(input)) throw Error('Invalid or incomplete trial');
    const byId=new Map(input.map(x=>[x.id,x]));
    const rows=emails.map(source=>{
      const {id,email}=source;
      const key=keys.get(id);
      const request={...source,sku:'LT-12'};
      const current=mail.run(request);
      const ai=byId.get(id);
      const gate=mail.run({...request,candidate:ai});
      return {id,email,key,old:prior.get(id),current,ai,gate};
    });
    const count=f=>rows.filter(f).length;
    const summary={total:rows.length};
    for(const method of ['old','current','ai']){
      summary[method]={
        matched:count(r=>r[method].decision===r.key.decision),
        falseRevision:count(r=>r[method].decision==='REQUOTE' && r.key.decision!=='REQUOTE'),
        extraClarification:count(r=>r[method].decision==='CLARIFY' && r.key.decision!=='CLARIFY'),
        wrongRetention:count(r=>r[method].decision==='UNCHANGED' && r.key.decision!=='UNCHANGED')
      };
    }
    summary.reviewCandidates=count(r=>r.gate.status==='REVIEW');
    summary.wrongReviewCandidates=count(r=>r.gate.status==='REVIEW' &&
      ['decision','units','leds'].some(k=>r.ai[k]!==r.key[k]));
    return copy({summary,checks,rows});
  }
  return Object.freeze({compare});
});
