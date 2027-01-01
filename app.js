(() => {
  'use strict';
  const {TradeFlow:flow,TradeEval:bench,TradeFixtures:fixtures,TradeReconciliation:docs}=globalThis;
  const $=id=>document.getElementById(id);
  const all=q=>[...document.querySelectorAll(q)];
  const set=(id,s)=>{$(id).textContent=s??'—';};
  const on=(id,fn,event='click')=>$(id).addEventListener(event,fn);
  const el=(tag,txt,cls='')=>{ const n=document.createElement(tag); n.textContent=txt; n.className=cls; return n; };
  const money=value=>Number.isSafeInteger(value)?'US$'+(value/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
  const choice=(name,value)=>all('[data-'+name+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[name]===String(value))));
  const bind=(name,fn)=>all('[data-'+name+']').forEach(b=>b.addEventListener('click',()=>fn(b.dataset[name])));
  const dl=(node,pairs)=>node.replaceChildren(...pairs.flatMap(([k,v])=>[el('dt',k),el('dd',v)]));
  const names={REQUOTE:'重新詢價',OPTION:'獨立試價',CLARIFY:'先請買家釐清',UNCHANGED:'保留原案'};
  let x,problem,mode,trialIndex,review,trial,score,page;
  function note(message=''){set('note',message);$('note').hidden=!message;}
  function open(i){
    const r=flow.run(x);
    if(i===1&&!r.rfq)return note('先在買家來信頁核對原文，再起草詢價信。');
    if(i===2&&!r.comparison)return note(r.rfq?r.next:'請先完成正式改款詢價。可用「確認雙燈」情境。');
    if(i===3&&!r.match)return note('在比價頁選擇一家符合條件的工廠，才能查看單據。');
    note(); page=i;
    all('nav button').forEach((b,j)=>j===i?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
    all('.pane').forEach((p,j)=>p.hidden=j!==i);
    if(i===1)renderRFQ();
    if(i===2)prices();
    if(i===3)shipment();
    if(i===4)showTrial();
    if(document.querySelector('nav').getBoundingClientRect().top<0)document.querySelector('nav').scrollIntoView();
  }
  function inputMail(index){
    x=flow.sample(); problem=null;
    const m=index>=0?fixtures.emails[index]:{id:'EDIT',email:$('letter').value};
    if(index>=0)$('letter').value=m.email;
    x.message={sku:'LT-12',...m};
    if(index>=0)x.message.candidate=fixtures.trial[index];
    $('sale').value='8.75';$('old').checked=false;
    choice('mail',index);choice('days',50);note();
    const r=flow.run(x),v=r.mail;
    set('mode',index<0?'本機英文規則　/　未呼叫 AI':'歷史 AI 回覆＋規則核對　/　'+v.id);
    set('decision',names[v.decision]);
    set('units',v.units?.toLocaleString('en-US'));set('leds',v.leds);
    set('evidence',v.evidence||'暫無可用引文。');set('reply',v.reply||'請先人工確認資料。');
    const allowed=v.status==='REVIEW' && v.units===1200 && v.leds===2;
    set('mailHint',v.status!=='REVIEW'?r.next:allowed?
      '請核對 B 版雙燈、仿古黃銅色、FOB Yantian 與 50 天到倉的模擬規格。':
      '模擬規格僅適用雙燈 1,200 件，其他需求不可直接沿用。');
    $('draft').disabled=!allowed;
  }
  function draft(){
    if($('draft').disabled)return;
    clearSelection();
    const m=flow.run(x).mail;
    Object.assign(x.spec,{decision:m.decision,units:m.units,leds:m.leds});
    x.reviewed=true;
    const checked=flow.run(x);
    if(!checked.rfq){x.reviewed=false;note(checked.next);set('mailHint',checked.next);return;}
    open(1);
  }
  function renderRFQ(){
    const s=x.spec,r=flow.run(x);
    dl($('spec'),[['品號與版次',s.sku+' · Rev '+s.revision],['規格',s.finish+' / '+s.leds+' LEDs'],['件數',s.units.toLocaleString('en-US')],['報價條件',s.currency+' · '+s.term+' '+s.place],['倉庫收貨期限','第 '+s.maxDays+' 天']]);
    set('subject',r.rfq.subject);set('body',r.rfq.body);
    $('compare').disabled=!r.comparison;
    set('rfqHint',r.comparison?'以下回價為既有模擬資料。核對草稿與到倉日後即可比價。':r.next);
    $('saveMail').disabled=r.rfq.status!=='DRAFT';
  }
  function clearSelection(){
    x.supplier=null;x.documents=docs.sample();problem=null;note();
  }
  function deadline(value){
    clearSelection(); x.spec.maxDays=x.offers.deadlineDays=Number(value);choice('days',value);
    if(page===1)renderRFQ();else prices();
  }
  function priceChange(){
    clearSelection();
    const v=$('sale').value;
    x.offers.sellUnitCents=/^\d{1,4}(?:\.\d{1,2})?$/.test(v)&&Number(v)>0&&Number(v)<=9999?Math.round(Number(v)*100):null;
    const moss=x.offers.quotes.find(q=>q.name==='Moss Supply');
    moss.revision=$('old').checked?'A':'B';moss.leds=$('old').checked?1:2;
    prices();
  }
  function prices(){
    const b=flow.run(x).comparison;
    const cards=b.rows.map(r=>{
      const best=b.best?.name===r.name;
      const offer=el('article','','offer'+(best?' best':!r.eligible?' blocked':''));
      const info=el('dl','');
      dl(info,[['採購試算',money(r.quoteCents)],['到倉成本',money(r.landedCents)],['含售後預留',money(r.costCents)],
        ['預估毛利',money(r.profitCents)],['毛利率',Number.isFinite(r.marginPct)?r.marginPct.toFixed(2)+'%':'—'],
        ['到倉 / 緩衝',r.arrivalDays===null?'—':r.arrivalDays+' 天 / '+r.bufferDays+' 天']]);
      const pick=el('button',!r.eligible?'暫不可選':r.profitCents<=0?'毛利不足':'選擇 '+r.name.split(' ')[0]+' 核單 →');
      pick.disabled=!r.eligible || !(r.profitCents>0) || r.extra!==0;
      pick.addEventListener('click',()=>selectOffer(r.name));
      const issues=[...r.issues,...r.warnings];
      offer.append(el('small',best?'合格方案中總成本最低':r.eligible?'符合基本條件':'條件不符'),el('h3',r.name),info,
        el('p',issues.length?issues.join(' '):'仍需確認報價效期和排程。'),pick);
      return offer;
    });
    $('offers').replaceChildren(...cards);
    set('costHint',x.offers.sellUnitCents===null?'請輸入 US$0.01 至 9,999.00 之間的售價，最多兩位小數。':
      !b.best?(b.errors.join(' ')||'請核對數值與交期。'):
      b.best.profitCents<=0?'最低成本方案仍未產生正毛利。請重核售價。':
      b.best.name+' 的預估毛利為 '+money(b.best.profitCents)+'，到倉緩衝 '+b.best.bufferDays+' 天。'+
      (b.best.bufferDays===0?'沒有延期空間，請評估是否改選其他工廠。':'下單前仍須確認交期。'));
  }
  function selectOffer(name){
    x.supplier=name;problem='short';prepareDocs();open(3);
  }
  function prepareDocs(){
    const q=x.offers.quotes.find(item=>item.name===x.supplier);
    const d=x.documents=docs.sample();d.supplier=x.supplier;
    for(const sheet of [d.po,d.invoice]){
      sheet.lines[0].unitCents=q.unitCents;
      sheet.totalCents=sheet.lines[0].qty*q.unitCents;
    }
    if(problem==='short'){
      d.packing.totalCartons=d.packing.lines[0].cartons=99;d.packing.lines[0].qty=1188;
    } else if(problem==='cent') d.invoice.totalCents++;
    else if(problem==='duplicate')d.postedInvoiceIds=[d.invoice.id];
  }
  function shipment(){
    const {match,next}=flow.run(x),d=x.documents;
    choice('problem',problem);
    set('selection',x.supplier+'　/　LT-12 B　·　'+money(d.po.lines[0].unitCents)+' 每件');
    dl($('ledger'),[['PO · 採購單',money(d.po.totalCents)],['Invoice · 發票',money(d.invoice.totalCents)],
      ['Packing list · 裝箱單',d.packing.totalCartons+' 箱 × 12 件']]);
    set('docStatus',match.status==='REVIEW'?'三單吻合，待覆核':'暫停放行');
    set('ordered',match.totals.poQty);set('packed',match.totals.packedQty);
    $('issues').replaceChildren(...match.issues.map(i=>el('li',i.message)));
    set('docHint',next);
  }
  function experiment(source){
    mode=source;trialIndex=0;trial=bench.sample();
    if(mode==='fault')trial[0].decision='UNCHANGED';
    score=bench.run(trial);showTrial();
  }
  function showTrial(){
    const i=trialIndex,row=score.rows[i],prior=review[mode][row.id];
    choice('trial',mode);
    set('passed',score.passed+' / '+score.total);
    set('risks',score.wronglyKeptBaseline+' / '+score.applicableForWrongKeep);
    $('testGrid').replaceChildren(...score.rows.map((item,j)=>{
      const prev=review[mode][item.id];
      const b=el('button',item.id+(item.failed.length?' !':'')+(prev?' ✓':''),(item.failed.length?'bad ':'')+(prev?'reviewed':''));
      b.setAttribute('aria-pressed',String(i===j));
      b.addEventListener('click',()=>{trialIndex=j;showTrial();});
      return b;
    }));
    set('caseID',row.id+'　/　'+(mode==='fault'?'模擬誤判組':'既有 AI 回覆'));
    set('trialStatus',names[row.actual]+'　·　'+(row.failed.length?'需重查':'程式核對通過'));
    set('trialMail',fixtures.emails[i].email);
    set('trialReason','預期為「'+names[row.expected]+'」。'+fixtures.gold[i].why);
    set('trialReply',trial[i].reply);
    $('reason').value=prior?.reason||'';
    set('verdict',prior?'已記錄「'+prior.verdict+'」。程式分數保持原值。':'覆核結果只記在本次演練。');
  }
  function decide(verdict){
    const reason=$('reason').value.trim();
    if(!reason){set('verdict','請先寫下判斷理由。');$('reason').focus();return;}
    review[mode][score.rows[trialIndex].id]={verdict,reason};
    showTrial();
  }
  function download(name,text,type){
    const a=el('a','');a.download=name;
    const url=URL.createObjectURL(new Blob([text],{type}));a.href=url;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function reset(){
    review={saved:{},fault:{}};experiment('saved');inputMail(0);open(0);
  }
  bind('step',v=>open(Number(v)));bind('mail',v=>inputMail(Number(v)));bind('days',deadline);
  bind('problem',v=>{problem=v;prepareDocs();shipment();});bind('trial',experiment);
  on('reset',reset);on('letter',()=>inputMail(-1),'input');on('draft',draft);on('compare',()=>open(2));
  on('sale',priceChange,'input');on('old',priceChange,'change');on('toEval',()=>open(4));
  on('accept',()=>decide('接受'));on('reject',()=>decide('退回'));
  on('saveMail',()=>{const q=flow.run(x).rfq;if(q?.status==='DRAFT')download('LT-12-RFQ.txt',q.subject+'\n\n'+q.body,'text/plain;charset=utf-8');});
  on('report',()=>download('HOVLEM-review.json',JSON.stringify({
    demo:true,selectedSupplier:x.supplier,scenario:problem,inputs:x,workflow:flow.run(x),
    evaluation:{mode,score,manualReviews:review}
  },null,2),'application/json'));
  reset();
})();
