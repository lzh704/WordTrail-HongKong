"use strict";
/* ================= 聽寫 ================= */
function recordDictationWrong(it,typed){ addWrong(it.type,it.text,typed||null,"聽寫"); }
function renderTest(){
  if(session){ session.idx>=session.queue.length ? renderSummary() : renderTestItem(); return; }
  const zhL=allLists()[store.activeZh], enL=allLists()[store.activeEn];
  const items=[];
  if(zhL) items.push(...listItems(zhL).map(x=>x.it));
  if(enL) items.push(...listItems(enL).map(x=>x.it));
  const due=items.filter(it=>masteryOf(it)!=="done"&&(it.due||0)<=Date.now()).length;
  main.innerHTML=`<div class="card fade-in">
    <h3 style="margin:4px 0">🎧 聽寫小測試</h3>
    <div class="chips" style="margin-bottom:8px"><span class="chip lang ${store.learnLang!=="en"?"on":""}" data-lang="zh">中文</span>
      <span class="chip lang ${store.learnLang!=="zh"?"on":""}" data-lang="en">English</span>
      <span style="width:8px"></span>${listChipsHtml(store.learnLang==="en"?"en":"zh")}</div>
    <p class="muted" style="line-height:1.8">選好詞庫，聽題後再作答。中文可手寫、在紙上寫或打字；英文可逐字查看批改結果。</p>
    <div class="summary-row">
      <div><div class="big-num">${items.length}</div><div class="muted">詞庫字詞</div></div>
      <div><div class="big-num">${items.filter(i=>i.wrong>0||((i.level||0)>0&&(i.level||0)<4)).length}</div><div class="muted">還要努力</div></div>
      <div><div class="big-num">${due}</div><div class="muted">今天該複習</div></div></div>
    <div class="row" style="justify-content:center;margin-top:10px">
      <button class="btn primary" id="btnStart8">▶ 測 8 個</button>
      <button class="btn" id="btnStart16">▶ 測 16 個</button></div>
    <p class="muted" style="text-align:center;margin-top:6px">優先考「唔識嘅 + 今天該複習的」</p></div>`;
  bindListChips(main);
  main.querySelectorAll("[data-lang]").forEach(b=>b.onclick=()=>{ store.learnLang=b.dataset.lang; saveStore(); renderTest(); });
  $("#btnStart8").onclick=()=>startSession(8);
  $("#btnStart16").onclick=()=>startSession(16);
}
function startSession(count){
  const zhL=allLists()[store.activeZh], enL=allLists()[store.activeEn];
  const sel=[];
  if(store.learnLang!=="en"&&zhL) sel.push(...listItems(zhL).map(x=>x.it));
  if(store.learnLang!=="zh"&&enL) sel.push(...listItems(enL).map(x=>x.it));
  const now=Date.now()+1000;
  const shuffle=arr=>{
    const copy=[...arr];
    for(let i=copy.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return copy;
  };
  // 錯題及到期的學習中詞條優先；新詞補足名額，尚未到期及已掌握詞條最後候補。
  const priority=sel.filter(it=>(it.wrong||0)>0||
    (masteryOf(it)==="learning"&&(it.due||0)<=now));
  const fresh=sel.filter(it=>masteryOf(it)==="new"&&!(it.wrong||0));
  const learning=sel.filter(it=>masteryOf(it)==="learning"&&!priority.includes(it));
  const done=sel.filter(it=>masteryOf(it)==="done");
  const queue=[...shuffle(priority),...shuffle(fresh),...shuffle(learning),...shuffle(done)].slice(0,count);
  if(!queue.length) return toast("詞庫是空的，先去添加詞庫哦");
  session={queue,idx:0,right:0,wrong:0,results:[],id:"dictation:"+Date.now()+":"+Math.random()};
  renderTest();
}
function spellingDiff(target,typed){
  const a=[...target.toLowerCase()],b=[...typed.toLowerCase()];
  const dp=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
  for(let i=0;i<=a.length;i++)dp[i][0]=i;
  for(let j=0;j<=b.length;j++)dp[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
    dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  const result=[];let i=a.length,j=b.length;
  while(i||j){
    if(i&&j&&a[i-1]===b[j-1]&&dp[i][j]===dp[i-1][j-1]){result.push({kind:"ok",expected:a[--i],actual:b[--j]});}
    else if(i&&j&&dp[i][j]===dp[i-1][j-1]+1){result.push({kind:"wrong",expected:a[--i],actual:b[--j]});}
    else if(i&&dp[i][j]===dp[i-1][j]+1){result.push({kind:"missing",expected:a[--i]});}
    else {result.push({kind:"extra",actual:b[--j]});}
  }
  return result.reverse();
}
function showSpellingDiff(container,target,typed){
  container.textContent="";
  for(const part of spellingDiff(target,typed)){
    const span=document.createElement("span");span.className="spell-part "+part.kind;
    span.textContent=part.kind==="extra"?part.actual:part.expected;
    span.title=({ok:"正確",wrong:`寫成 ${part.actual}，應是 ${part.expected}`,missing:`漏寫 ${part.expected}`,extra:`多寫 ${part.actual}`})[part.kind];
    container.appendChild(span);
  }
}
function renderTestItem(){
  const s=session, it=s.queue[s.idx];
  let html=`<div class="card fade-in">
    <div class="progress"><div class="bar" style="width:${(s.idx/s.queue.length)*100}%"></div></div>
    <div class="row muted"><span>${s.idx+1} / ${s.queue.length}</span><span class="grow"></span>
      <button class="mini-btn" id="btnQuit">結束</button></div>`;
  if(it.type==="zh"){
    html+=`<div class="speak-area"><h3>聽一聽，再寫出來</h3>
      <div class="target-word" id="revealChar">　</div>
      <div class="dictation-audio"><button class="btn primary" id="btnReplay">🔊 再聽一次</button><button class="btn" id="btnSlowPlay">🐢 慢速朗讀</button></div>
      <div class="ctl-btns" id="zhWriteChoices"><button class="btn primary" id="btnHandwrite">✍️ 田字格手寫</button>
        <button class="btn" id="btnTypeZh">⌨️ 打字批改</button><button class="btn" id="btnShow">📝 紙上寫好，查看答案</button>
        <button class="btn ghost" id="btnSkipZh">不會，查看答案</button></div>
      <div id="zhWritingArea" class="hidden"></div>
      <div id="zhTypingArea" class="hidden"><input class="answer-input sm" id="zhInput" type="text" autocomplete="off" placeholder="輸入聽到的字詞…">
        <div class="ctl-btns"><button class="btn primary" id="btnCheckZh">✓ 批改答案</button><button class="btn ghost" id="btnSkipTypedZh">不會，查看答案</button></div></div>
      <div id="zhJudge" class="hidden">
        <div class="muted" style="margin-top:14px">自行核對：紙上或田字格寫的，和答案一樣嗎？</div>
        <div class="row" style="justify-content:center;margin-top:8px">
          <button class="btn good" id="btnKnow">😊 寫對了</button>
          <button class="btn bad" id="btnNotKnow">🤔 還不會</button></div></div>
      <div id="zhFeedback" class="dictation-feedback hidden" aria-live="polite"></div>
      <div id="zhDetail" class="hidden" style="margin-top:12px"></div></div>`;
  }else{
    html+=`<div class="speak-area"><h3>聽一聽，寫出英文單詞</h3>
      <div class="dictation-audio"><button class="btn primary" id="btnReplay">🔊 再聽一次</button>
        <button class="btn" id="btnSlowPlay">🐢 慢速朗讀</button></div>
      <div class="ctl-btns" aria-label="英文作答方式">
        <button class="btn primary" id="enModeHand" aria-pressed="true">✍️ 四線格手寫</button>
        <button class="btn" id="enModeType" aria-pressed="false">⌨️ 打字作答</button></div>
      <div id="enTypingArea" class="hidden" style="margin-top:14px"><input type="text" class="answer-input" id="enInput" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="在這裏輸入…"></div>
      <section id="enWritingArea" class="en-hand-section" aria-label="英文聽寫手寫區">
        <p>在四線格寫出整個單詞，識別後可先校正。</p>
        <canvas id="enHandCanvas" class="en-hand-canvas" aria-label="英文單詞手寫區"></canvas>
        <div class="en-hand-actions"><button class="btn small" id="enHandUndo">撤銷一筆</button>
          <button class="btn small" id="enHandClear">清除重寫</button>
          <button class="btn primary" id="enHandSubmit">識別手寫</button></div>
        <div id="enHandStatus" class="muted en-hand-status" role="status" aria-live="polite">請用手指或觸控筆在格線上寫字。</div>
        <div id="enHandResult" class="en-hand-result hidden" aria-live="polite">
          <label for="enHandRecognized">識別結果（如有看錯，可先改正）</label>
          <input id="enHandRecognized" type="text" autocomplete="off" autocapitalize="off" spellcheck="false">
          <button class="btn primary" id="enHandConfirm">確認並批改</button></div>
      </section>
      <div class="dictation-feedback hidden" id="enFeedback" aria-live="polite"><div id="fb" class="spelling-feedback"></div>
        <div class="spelling-legend">綠色：正確　紅色：寫錯　虛線：漏寫　橙色：多寫</div>
        <div>正確拼寫：<strong id="enCorrect"></strong></div></div>
      <div class="row" style="justify-content:center;margin-top:12px">
        <button class="btn primary hidden" id="btnCheck">✓ 交卷</button>
        <button class="btn ghost" id="btnGiveup">不會，查看答案</button></div>
      <div id="enDetail" class="hidden" style="margin-top:12px"></div></div>`;
  }
  main.innerHTML=html;
  $("#btnQuit").onclick=()=>{ session=null; renderTest(); };
  $("#btnReplay").onclick=()=>speak(it.text,it.type);
  $("#btnSlowPlay").onclick=()=>{const old=store.slow;store.slow=true;speak(it.text,it.type);store.slow=old;};
  let graded=false;
  function finishGrade(ok,mode,typed){
    if(graded)return;
    graded=true;
    if(ok){markRight(it);s.right++;}
    else {markWrong(it);s.wrong++;}
    if(s.wrongReview)recordWrongReviewResult(it,ok);
    else if(!ok)recordDictationWrong(it,typed);
    s.results.push({it,ok,mode});
    if(!s.id)s.id="dictation:"+Date.now()+":"+Math.random();
    recordActivity(s.wrongReview?"錯題複習":"聽寫",ok,s.id,it.text);
    const box=$(it.type==="zh"?"#zhFeedback":"#enFeedback");
    box.classList.remove("hidden");
    const note=document.createElement("p");note.className=ok?"training-ok":"training-bad";
    note.textContent=(mode==="self"?"自行核對 · ":mode==="skip"?"已跳過 · ":mode==="hand"?"手寫識別 · ":"自動批改 · ")+(ok?"答對了！":"這題再練習一下");
    box.prepend(note);
    const button=document.createElement("button");button.className="btn primary";button.textContent="下一題";
    button.onclick=()=>{s.idx++;renderTest();};box.appendChild(button);
  }
  if(it.type==="zh"){
    let handwritingWriters=[], revealed=false;
    const revealAnswer=(selfCheck=true)=>{
      if(revealed)return;
      revealed=true;
      handwritingWriters.forEach(writer=>{if(writer&&typeof writer.cancelQuiz==="function")writer.cancelQuiz();});
      $("#revealChar").textContent=it.text;
      $("#zhWriteChoices").classList.add("hidden");
      $("#zhWritingArea").classList.add("hidden");
      $("#zhTypingArea").classList.add("hidden");
      if(selfCheck)$("#zhJudge").classList.remove("hidden");
      $("#zhDetail").classList.remove("hidden");
      const chars=[...it.text],answerSize=chars.length===1?200:130;
      $("#zhDetail").innerHTML=`<div class="zh-answer-grids">${chars.map((_,i)=>`
        <div class="zh-answer-card"><span class="muted">第 ${i+1} 個字</span>
          <div class="tianzige zh-answer-grid" id="zhAnswerGrid-${i}" style="width:${answerSize+10}px;height:${answerSize+10}px"></div>
          <button class="btn small" id="zhAnswerStroke-${i}">🎬 看筆順</button>
          <div class="zh-answer-parts" id="zhAnswerParts-${i}"></div></div>`).join("")}</div>`;
      chars.forEach((char,i)=>{
        const writer=hanziInto($("#zhAnswerGrid-"+i),char,answerSize);
        $("#zhAnswerStroke-"+i).onclick=()=>{if(writer)writer.animateCharacter();};
        renderParts($("#zhAnswerParts-"+i),char);
      });
      speak(it.text,"zh");
    };
    $("#btnShow").onclick=()=>revealAnswer(true);
    const skipZh=()=>{revealAnswer(false);finishGrade(false,"skip");};
    $("#btnSkipZh").onclick=skipZh;
    $("#btnSkipTypedZh").onclick=skipZh;
    $("#btnTypeZh").onclick=()=>{
      $("#zhWriteChoices").classList.add("hidden");$("#zhTypingArea").classList.remove("hidden");$("#zhInput").focus();
    };
    $("#zhInput").onkeydown=e=>{if(e.key==="Enter")$("#btnCheckZh").click();};
    $("#btnCheckZh").onclick=()=>{
      const typed=$("#zhInput").value.trim();if(!typed)return toast("請先輸入聽到的字詞");
      revealAnswer(false);finishGrade(typed.replace(/\s/g,"")===it.text.replace(/\s/g,""),"auto",typed);
      const diff=charDiff(it.text.replace(/\s/g,""),typed.replace(/\s/g,""));
      const line=document.createElement("div");line.className="spelling-feedback";
      diff.forEach(part=>{const span=document.createElement("span");span.className="spell-part "+(part.ok?"ok":part.extra?"extra":"wrong");span.textContent=part.t;line.appendChild(span);});
      $("#zhFeedback").insertBefore(line,$("#zhFeedback").lastChild);
    };
    $("#btnHandwrite").onclick=()=>{
      const chars=[...it.text];let completed=0;
      $("#zhWriteChoices").classList.add("hidden");
      const area=$("#zhWritingArea");area.classList.remove("hidden");
      const available=area.clientWidth||Math.max(250,(window.innerWidth||390)-84);
      const gridSize=chars.length===1?210:Math.min(160,Math.max(96,Math.floor((available-36)/2)));
      area.innerHTML=`<p class="muted" id="zhWriteStatus">${chars.length} 個字，請在每個田字格各寫一個字。</p>
        <div class="zh-write-grids">${chars.map((_,i)=>`<div class="tianzige zh-write-grid" id="zhWriteGrid-${i}" style="width:${gridSize}px;height:${gridSize}px" aria-label="第 ${i+1} 個字的田字格"></div>`).join("")}</div>
        <div class="ctl-btns"><button class="btn ghost" id="zhWriteReveal">寫好了，看答案</button></div>`;
      $("#zhWriteReveal").onclick=()=>revealAnswer(true);
      handwritingWriters=chars.map((char,i)=>{
        const writer=hanziInto($("#zhWriteGrid-"+i),char,gridSize,{
          showCharacter:false,showOutline:false,hideFallback:true,
          onLoadCharDataError:()=>{if(!revealed)$("#zhWriteStatus").textContent=`第 ${i+1} 個字暫無筆順資料，請在紙上寫好，再按「寫好了，看答案」。`;}
        });
        if(!writer){$("#zhWriteStatus").textContent="筆順暫不可用，請在紙上寫好，再按「寫好了，看答案」。";return null;}
        writer.quiz({onComplete:()=>{
          if(revealed||session!==s||s.queue[s.idx]!==it)return;
          completed++;
          $("#zhWriteStatus").textContent=`已寫好 ${completed} / ${chars.length} 個字。`;
          if(completed===chars.length)revealAnswer(true);
        }});
        return writer;
      });
    };
    $("#btnKnow").onclick=()=>{$("#zhJudge").classList.add("hidden");finishGrade(true,"self");};
    $("#btnNotKnow").onclick=()=>{$("#zhJudge").classList.add("hidden");finishGrade(false,"self");};
  }else{
    const inp=$("#enInput");
    const modeType=$("#enModeType"),modeHand=$("#enModeHand");
    let handMode=true;
    const chooseMode=hand=>{
      if(graded)return;
      handMode=hand;
      $("#enTypingArea").classList.toggle("hidden",hand);
      $("#enWritingArea").classList.toggle("hidden",!hand);
      $("#btnCheck").classList.toggle("hidden",hand);
      modeType.classList.toggle("primary",!hand);
      modeHand.classList.toggle("primary",hand);
      modeType.setAttribute("aria-pressed",String(!hand));
      modeHand.setAttribute("aria-pressed",String(hand));
      if(!hand)inp.focus();
    };
    modeType.onclick=()=>chooseMode(false);
    modeHand.onclick=()=>chooseMode(true);
    bindEnglishHandwriting(it,{isActive:()=>session===s&&s.queue[s.idx]===it&&currentTab==="test"&&handMode&&!graded,
      onGrade:(_ok,typed)=>grade(false,typed,"hand")});
    inp.onkeydown=e=>{ if(e.key==="Enter") $("#btnCheck").click(); };
    $("#btnGiveup").onclick=()=>grade(true);
    $("#btnCheck").onclick=()=>grade(false);
    function grade(skipped,handTyped,mode="auto"){
      if(graded)return;
      const typed=skipped?"":handTyped===undefined?inp.value.trim().toLowerCase():handTyped;
      if(!typed&&!skipped)return toast("請先輸入單詞，或選擇不會");
      const ok=!skipped&&typed===it.text.toLowerCase();
      showSpellingDiff($("#fb"),it.text,typed);
      $("#enCorrect").textContent=it.text;
      inp.disabled=true;$("#btnCheck").classList.add("hidden");$("#btnGiveup").classList.add("hidden");
      modeType.disabled=true;modeHand.disabled=true;
      $("#enHandSubmit").disabled=true;$("#enHandConfirm").disabled=true;
      $("#enHandCanvas").style.pointerEvents="none";
      $("#enDetail").classList.remove("hidden");
      renderEnglish($("#enDetail"),it.text,it.meaning,it.pattern);
      finishGrade(ok,skipped?"skip":mode,typed);
      speak(it.text,"en");
    }
  }
  speak(it.text,it.type);
}
function renderSummary(){
  const s=session; session=null;
  const missed=[...new Map(s.results.filter(r=>!r.ok).map(r=>[itemKey(r.it.type,r.it.text),r.it])).values()];
  const stars=s.right===s.queue.length?3:s.right>=s.queue.length*0.7?2:1;
  const faces={3:"🌟🎉🌟",2:"😊👍",1:"💪加油"};
  main.innerHTML=`<div class="card fade-in">
    <div class="result-face">${faces[stars]}</div>
    <div class="summary-row">
      <div><div class="big-num">${s.right}</div><div class="muted">答對</div></div>
      <div><div class="big-num">${s.wrong}</div><div class="muted">要加強</div></div>
      <div><div class="big-num">${s.queue.length}</div><div class="muted">一共</div></div></div>
    ${missed.length?`<div class="muted">本輪要再練的字詞：</div>
      <div class="dictation-missed">${missed.map(it=>`<span class="badge pre">${homeEscape(it.text)}</span>`).join("")}</div>`:""}
    <div class="row" style="justify-content:center;margin-top:14px">
      ${missed.length?'<button class="btn primary" id="btnRetryWrong">只練本輪錯題</button>':''}
      <button class="btn" id="btnAgain">🔁 再來一輪</button>
      <button class="btn" id="btnGoLearn">✏️ 去學一學</button></div></div>`;
  const retry=$("#btnRetryWrong");if(retry)retry.onclick=()=>{session={queue:missed,idx:0,right:0,wrong:0,results:[],wrongReview:!!s.wrongReview,id:"dictation:"+Date.now()+":"+Math.random()};renderTest();};
  $("#btnAgain").onclick=()=>s.wrongReview?startWrongReview(s.queue,"wrong-again"):startSession(s.queue.length);
  $("#btnGoLearn").onclick=()=>{ initLearnQueue(); setTab("learn"); };
}

