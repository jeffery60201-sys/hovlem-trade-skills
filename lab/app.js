(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const set=(id,text)=>{$(id).textContent=text;};
  const labels={REQUOTE:'正式改款',OPTION:'選配試價',CLARIFY:'先釐清',UNCHANGED:'保留原案'};
  const {rows,summary}=globalThis.TradeLab.compare();
  const attempts=new Map();
  const elapsed=new Map();
  let index=0, opened=performance.now();
  const steps=rows.map((r,i)=>{
    const b=document.createElement('button');
    b.type='button';
    b.addEventListener('click',()=>move(i));
    $('list').append(b);
    return b;
  });
  function move(i){
    if (!attempts.has(index)) elapsed.set(index,(elapsed.get(index)||0)+performance.now()-opened);
    index=i;
    opened=performance.now();
    render();
    if ($('email').getBoundingClientRect().top<0) document.querySelector('.grid').scrollIntoView();
    if(attempts.has(index)) $('next').focus({preventScroll:true});
    else $('options').querySelector('button').focus({preventScroll:true});
  }
  function markEvidence(r){
    const pos=r.email.indexOf(r.key.clue);
    const mark=document.createElement('mark');
    mark.textContent=r.key.clue;
    $('email').replaceChildren(r.email.slice(0,pos),mark,r.email.slice(pos+r.key.clue.length));
  }
  function nextIndex(){
    for(let n=1;n<=rows.length;n++){
      const k=(index+n)%rows.length;
      if(!attempts.has(k)) return k;
    }
    return -1;
  }
  function render(){
    const r=rows[index], a=attempts.get(index);
    set('qid','LT-12　/　'+r.id);
    set('email',r.email);
    set('task',a?'判讀對照':'你會怎麼處理？');
    $('options').hidden=!!a;
    $('result').hidden=$('explain').hidden=!a;
    $('report').hidden=$('save').disabled=!attempts.size;
    document.querySelector('details').open=false;
    let correct=0;
    steps.forEach((b,i)=>{
      const answer=attempts.get(i);
      const state=!answer?'':answer.match?'ok':'miss';
      if(answer?.match) correct++;
      b.className=state;
      b.textContent=rows[i].id+(answer?(answer.match?' ✓':' ×'):'');
      b.setAttribute('aria-label',rows[i].id+' '+(!answer?'未作答':answer.match?'符合':'待檢討'));
      if(i===index) b.setAttribute('aria-current','step'); else b.removeAttribute('aria-current');
    });
    set('progress','已作答 '+attempts.size+' / '+rows.length);
    set('score',attempts.size?'首次判讀符合 '+correct+' / '+attempts.size+'　·　× 表示待檢討':'選一封信開始。每題只記第一次選擇。');
    set('feedback','');
    if(!a) return;
    markEvidence(r);
    set('why','參考決策｜'+labels[r.key.decision]);
    set('reason',r.key.note);
    set('source',r.ai.evidence);
    set('reply',r.ai.reply);
    for(const [id,decision] of [['pick',a.decision],['old',r.old.decision],['current',r.current.decision],['ai',r.ai.decision]]){
      set(id,labels[decision]);
      $(id).className=decision===r.key.decision?'':'miss';
    }
    set('gate',r.gate.status==='REVIEW'?'AI 與規則核對通過，交由業務確認。尚未建立詢價單。':'暫停交接 · '+r.gate.issues.join(' '));
    set('feedback',(a.match?'符合參考決策。':'與參考決策不同，請看原信標示。')+'首答 '+(a.ms/1000).toFixed(1)+' 秒');
    set('next',nextIndex()===-1?'看整體比較 ↓':'下一封 →');
  }
  for(const b of document.querySelectorAll('[data-action]')){
    b.addEventListener('click',()=>{
      if(attempts.has(index)) return;
      const r=rows[index], decision=b.dataset.action;
      const ms=Math.round((elapsed.get(index)||0)+performance.now()-opened);
      attempts.set(index,{id:r.id,decision,match:decision===r.key.decision,ms});
      render();
      $('next').focus({preventScroll:true});
      if($('email').getBoundingClientRect().top<0)document.querySelector('.grid').scrollIntoView();
    });
  }
  $('next').addEventListener('click',()=>{
    const i=nextIndex();
    if(i!==-1)move(i);
    else {$('report').focus();$('report').scrollIntoView();}
  });
  $('reset').addEventListener('click',()=>{
    attempts.clear();elapsed.clear();index=0;opened=performance.now();
    render();document.querySelector('.grid').scrollIntoView();
  });
  $('save').addEventListener('click',()=>{
    const report={version:'LT12-B.1',task:'first routing decision only',
      clock:'milliseconds with the question open, including idle time',
      practice:[...attempts.values()],fixedReplay:summary};
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    const a=document.createElement('a');
    a.href=url;a.download='LT12-B-review.json';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  for(const [method,label] of [['old','原始規則'],['current','修正後規則'],['ai','保存的 AI 回覆']]){
    const stat=summary[method];
    const panel=document.createElement('section');
    const score=document.createElement('b');
    score.textContent=stat.matched+' / '+summary.total;
    panel.append(label,score,'誤判改款 '+stat.falseRevision+'　多問一次 '+stat.extraClarification);
    $('stats').append(panel);
  }
  set('limits','規則已針對本組案例修正。AI 結果經規則核對後，有 '+summary.reviewCandidates+' 封能進到人工詢價覆核。暫停的信件也包含維持原單、資料不全及判斷不一致。這組樣本無法推估實際準確率。練習時間含停留時間。');
  render();
})();
