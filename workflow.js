// Orchestrate one teaching case. Each skill also runs independently.
(function(root, factory){
  if(typeof module==='object'&&module.exports){
    const use=name=>require('./skills/'+name+'/run.js');
    module.exports=factory(use('buyer-email-review'),use('rfq-generator'),use('supplier-comparison'),use('document-reconciliation'));
    if(require.main===module) {
      try {
        const input=process.argv[2]==='--sample' ? module.exports.sample() :
          JSON.parse(require('node:fs').readFileSync(0,'utf8').replace(/^\uFEFF/,''));
        console.log(JSON.stringify(module.exports.run(input),null,2));
      } catch { console.error('Supply one valid case JSON on stdin or use --sample.'); process.exitCode=2; }
    }
  } else root.TradeFlow=factory(root.BuyerMail,root.TradeRFQ,root.SupplierComparison,root.TradeReconciliation);
})(globalThis,function(mail,rfq,comparison,documents){
  'use strict';
  function sample(){
    return {message:mail.sample(),spec:rfq.sample(),reviewed:false,offers:comparison.sample(),supplier:null,documents:documents.sample()};
  }
  function run(input){
    const result={status:'HOLD',next:'',mail:mail.run(input?.message),rfq:null,comparison:null,match:null,requiresHumanReview:true};
    const stop=reason=>({...result,next:reason});
    const m=result.mail;
    if(m.status!=='REVIEW')return stop(m.issues.join(' '));
    if(input.reviewed!==true)return stop('請核對原信及獨立提供的版次、表面處理、交易條件和交期。');
    const s=input.spec;
    if(!s || s.sku!==m.sku||s.leds!==m.leds||s.units!==m.units||s.decision!==m.decision)
      return stop('信件與詢價規格不同，請重新核對。');
    // The teaching brief cannot resolve extra constraints embedded in a free-form message.
    if(/\b(?:finish|matte|black|silver|paint|colou?r|packaging|cartons?|warehouse|dispatch|arrival|delivery|deadline|EXW|CIF|DDP|FOB|EUR|GBP|rev(?:ision)?\s*[a-z0-9])\b/i.test(input.message.email))
      return stop('原信另有外觀、包裝、交期、版次或交易條件，請先逐項核對，勿沿用預設規格。');
    const draft=result.rfq=rfq.run(s);
    if(draft.status!=='DRAFT')return stop(draft.reasons.join(' '));
    if(s.decision==='OPTION')return stop('已備妥獨立試價草稿，既有採購單保持不變。');
    const o=input.offers;
    if(!o || ['sku','revision','leds','term','place','currency'].some(k=>s[k]!==o[k]) ||
        o.quantity!==s.units || o.deadlineDays!==s.maxDays || s.finish!=='Antique brass' || s.revision!=='B' ||
        s.sku!=='LT-12'||s.leds!==2||s.units!==1200)
      return stop('本教學僅備有 LT-12 B 版雙燈仿古黃銅色 1,200 件的報價。變更需求請先取得同版回價。');
    const batch=result.comparison=comparison.run(o);
    if(!batch.best)return stop('沒有合格回價，請重新確認交期或規格。');
    if(!input.supplier)return stop('由採購檢查毛利、超買與交期緩衝後選擇一家工廠。');
    const candidates=batch.rows.filter(row=>row.name===input.supplier && row.eligible);
    const quotes=o.quotes.filter(q=>q?.name===input.supplier);
    if(candidates.length!==1 || quotes.length!==1 || candidates[0].extra!==0)
      return stop('所選報價不可用，或超買數量需另行核准。');
    if(candidates[0].profitCents<=0)return stop('毛利不為正，請調整售價或成本後再核對。');
    const q=quotes[0],docs=input.documents;
    const lines=docs?.po?.lines;
    if(docs?.supplier!==input.supplier || docs?.po?.currency!==s.currency || !Array.isArray(lines) ||
        lines.length!==1||lines[0]?.sku!==s.sku||lines[0]?.revision!==s.revision||
        lines[0]?.qty!==s.units||lines[0]?.unitCents!==q.unitCents)
      return stop('請重新核對 PO 的供應商、品號、版次、幣別、數量及成交單價。');
    const {supplier, ...paperwork}=docs;
    result.match=documents.run(paperwork);
    if(result.match.status!=='REVIEW')return stop('三單不符，先釐清差異。');
    return {...result,status:'REVIEW',next:'明細吻合。仍須人工核准，本工具不會送單、放貨或付款。'};
  }
  return Object.freeze({sample,run});
});
