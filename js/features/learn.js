"use strict";
/* ================= 學一學 ================= */
function learnEscape(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);}
let learnActivitySessionId="";
function initLearnQueue(){
  learnActivitySessionId="learn:"+Date.now()+":"+Math.random();
  const q=[];
  const wantZh = store.learnLang!=="en", wantEn = store.learnLang!=="zh";
  if(wantZh){ const L=allLists()[store.activeZh]; if(L) for(const {it} of listItems(L)) q.push(it); }
  if(wantEn){ const L=allLists()[store.activeEn]; if(L) for(const {it} of listItems(L)) q.push(it); }
  // 每次開始或切換詞庫都重新洗牌，本輪的上一個／下一個保持同一順序。
  for(let i=q.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [q[i],q[j]]=[q[j],q[i]];
  }
  learnQueue=q; learnIdx=0; charDetailIdx=0;
}
function jumpLearn(text,type){
  if(!learnActivitySessionId)learnActivitySessionId="learn:"+Date.now()+":"+Math.random();
  const k=itemKey(type,text);
  let idx=learnQueue.findIndex(it=>itemKey(it.type,it.text)===k);
  if(idx<0){ learnQueue.unshift(getItem(text,type,{})); idx=0; }
  learnIdx=idx; charDetailIdx=0; setTab("learn");
}
function renderLearn(){
  if(!learnQueue.length) initLearnQueue();
  if(!learnQueue.length){ main.innerHTML=`<div class="card">詞庫是空的，先去「📚 詞庫」添加吧～</div>`; return; }
  if(learnIdx>=learnQueue.length) learnIdx=0;
  const it=learnQueue[learnIdx];
  const chars=[...it.text];
  const available=main.clientWidth||window.innerWidth||390;
  const gridSize=chars.length===1?200:Math.min(145,Math.max(96,Math.floor((available-120)/2)));
  let html=`<div class="card fade-in">
    <div class="row"><span class="muted">${learnIdx+1} / ${learnQueue.length} · ${learnEscape(it.list||"")}</span>
      <span class="grow"></span><span class="stars">${starsOf(it)}</span>
      <button class="mini-btn" id="btnResetItem">清零</button></div>
    <div class="chips" style="margin:8px 0">
      <span class="chip lang ${store.learnLang!=="en"?"on":""}" data-lang="zh">中文</span>
      <span class="chip lang ${store.learnLang!=="zh"?"on":""}" data-lang="en">English</span>
      <span style="width:8px"></span>${listChipsHtml(store.learnLang==="en"?"en":"zh")}</div>`;
  if(it.type==="zh"){
    html+=`<div class="target-word">${it.text}</div>
      <div class="ctl-btns"><button class="btn primary" id="btnSpeak">🔊 聽一聽</button>
      <button class="btn ghost" id="btnPrev">← 上一個</button>
      <button class="btn ghost" id="btnNext">下一個 →</button>
      <button class="btn bad" id="btnAddLearnWrong">不會，加入錯題本</button></div>
      <div class="learn-char-grid">${chars.map((c,i)=>`<section class="learn-char-card">
        <h4>第 ${i+1} 個字：${c}</h4>
        <div class="tianzige learn-char-writing-grid" id="learnGrid-${i}" style="width:${gridSize}px;height:${gridSize}px"></div>
        <div class="learn-char-actions"><button class="btn small" id="learnAnim-${i}">🎬 看筆順</button>
          <button class="btn primary small" id="learnQuiz-${i}">✍️ 我來寫</button></div>
        <p class="muted learn-quiz-message" id="learnQuizMsg-${i}">跟住筆順寫一寫。</p>
        <div class="learn-char-explain"><strong>🧩 ${c} 的字形拆解</strong><p class="learn-char-hint" id="learnHint-${i}"></p><div id="learnParts-${i}"></div>
          <div class="fam-wrap" id="learnFamWrap-${i}"><div id="learnFam-${i}"></div></div></div>
        <div class="learn-char-links"><a class="dic-link" href="https://www.zdic.net/hans/${encodeURIComponent(c)}" target="_blank" rel="noopener">📖 ${c} 的字義</a>
          <a class="dic-link" href="https://hanziyuan.net/#${encodeURIComponent(c)}" target="_blank" rel="noopener">🌱 字形演變</a></div>
      </section>`).join("")}</div>`;
  }else{
    html+=`<div class="target-word" style="letter-spacing:2px">${it.text}</div>
      <div id="enBox"></div>
      <section class="en-hand-section" aria-label="英文手寫練習">
        <h3>✍️ 四線格手寫</h3><p>在格線上寫出整個單詞，寫好後提交識別。</p>
        <canvas id="enHandCanvas" class="en-hand-canvas" aria-label="英文單詞手寫區"></canvas>
        <div class="en-hand-actions"><button class="btn small" id="enHandUndo">撤銷一筆</button>
          <button class="btn small" id="enHandClear">清除重寫</button>
          <button class="btn primary" id="enHandSubmit">提交檢查</button></div>
        <div id="enHandStatus" class="muted en-hand-status" role="status" aria-live="polite">請用手指或觸控筆在格線上寫字。</div>
        <div id="enHandResult" class="en-hand-result hidden" aria-live="polite">
          <label for="enHandRecognized">識別結果（如有看錯，可先改正）</label>
          <input id="enHandRecognized" type="text" autocomplete="off" autocapitalize="off" spellcheck="false">
          <div id="enHandVerdict"></div><div id="enHandDiff" class="spelling-feedback"></div>
          <p class="muted">正確拼寫：<strong>${it.text}</strong></p>
          <button class="btn primary" id="enHandConfirm">確認並記錄結果</button></div>
      </section>
      <div class="ctl-btns">
        <button class="btn primary" id="btnSpeak">🔊 聽一聽</button>
        <button class="btn" id="btnSyllable">🗣️ 分音節讀</button>
        <button class="btn" id="btnSpell">🔤 逐字母讀</button>
        <button class="btn ghost" id="btnPrev">← 上一個</button>
        <button class="btn ghost" id="btnNext">下一個 →</button></div>
      <div id="famBoxEn" class="fam-wrap" style="margin-top:12px"></div>`;
  }
  html+=`</div>`;
  main.innerHTML=html;
  main.querySelectorAll("[data-lang]").forEach(b=>b.onclick=()=>{
    store.learnLang=b.dataset.lang; saveStore(); initLearnQueue(); renderLearn();
  });
  bindListChips(main);
  $("#btnSpeak").onclick=()=>speak(it.text,it.type);
  $("#btnPrev").onclick=()=>{ learnIdx=(learnIdx-1+learnQueue.length)%learnQueue.length; charDetailIdx=0; renderLearn(); };
  $("#btnNext").onclick=()=>{ learnIdx=(learnIdx+1)%learnQueue.length; charDetailIdx=0; renderLearn(); };
  $("#btnResetItem").onclick=()=>{ it.level=0;it.wrong=0;it.right=0;it.due=0;saveStore();renderLearn();toast("進度已清零"); };
  if(it.type==="zh"){
    const completed=new Set();
    let credited=false,wrongRecorded=false;
    const recordChineseWrong=()=>{
      if(wrongRecorded)return;
      wrongRecorded=true;completed.clear();
      markWrong(it);addWrong("zh",it.text,null,"學一學筆順");
      const stars=$(".stars");if(stars)stars.textContent=starsOf(it);
    };
    $("#btnAddLearnWrong").onclick=()=>{recordChineseWrong();toast("已加入錯題本，可在錯題頁複習");};
    chars.forEach((c,i)=>{
      const parts=partsOf(c);
      $("#learnHint-"+i).textContent=parts?`「${c}」可拆成「${parts.join("」和「")}」，先認部件，再記整個字。`:
        `「${c}」暫時沒有部件拆解，可以先看筆順，再查字義。`;
      renderParts($("#learnParts-"+i),c);
      renderFamChips($("#learnFam-"+i),c);
      const writer=hanziInto($("#learnGrid-"+i),c,gridSize);
      $("#learnAnim-"+i).onclick=()=>{if(writer)writer.animateCharacter();else speak(c,"zh");};
      $("#learnQuiz-"+i).onclick=()=>{
        if(!writer)return toast("筆順數據還沒載入好，稍等一下～");
        const msg=$("#learnQuizMsg-"+i);
        msg.textContent="跟住灰色底字描一描，寫錯會提示你 ✏️";
        writer.quiz({
          onMistake:step=>{
            if((step.totalMistakes||0)>=2){recordChineseWrong();msg.textContent="這個字已加入錯題本，跟住提示再試一次。";}
          },
          onCorrectStroke:step=>toast(`第 ${step.strokeNum+1} 筆 ✓`),
          onComplete:res=>{
            const mistakes=res.totalMistakes??res.totalMisses??0,ok=mistakes<=1;
            if(ok){completed.add(i);msg.textContent="寫得很好！👍";if(!credited&&!wrongRecorded&&completed.size===chars.length){markRight(it);credited=true;}}
            else {completed.delete(i);msg.textContent=`有 ${mistakes} 筆要加油，再看一次筆順吧`;recordChineseWrong();}
            recordActivity("筆順練習",ok,learnActivitySessionId,c);
            const stars=$(".stars");if(stars)stars.textContent=starsOf(it);
          },
        });
      };
    });
  }else{
    renderEnglish($("#enBox"),it.text,it.meaning,it.pattern);
    bindEnglishHandwriting(it);
    $("#btnSyllable").onclick=()=>{
      const syls=syllabify(it.text); let i=0;
      const step=()=>{ if(i>=syls.length) return; speak(syls[i],"en"); i++; setTimeout(step, store.slow?1100:700); };
      step();
    };
    $("#btnSpell").onclick=()=>speak([...it.text].join(", "),"en",0.6);
    const fam=wordFamily(it.text);
    const box=$("#famBoxEn");
    if(fam.fam.length){
      box.innerHTML=`<div class="muted" style="margin-bottom:4px">🌱 同類詞（讀音一樣的 <b>-${fam.key}</b> 詞族，點一下就能學）</div>
        <div class="chips">${fam.fam.map(w=>`<span class="fam-chip" data-fam="${w}">${w}</span>`).join("")}</div>`;
      box.querySelectorAll("[data-fam]").forEach(b=>b.onclick=()=>jumpLearn(b.dataset.fam,"en"));
    }
  }
}

function normalizeHandwrittenEnglish(text){
  return String(text||"").normalize("NFKC").replace(/’/g,"'").replace(/[^A-Za-z'\-]/g,"").toLowerCase();
}
function englishHandwritingImage(canvas,ctx){
  const {width,height}=canvas,rgba=ctx.getImageData(0,0,width,height).data;
  let left=width,top=height,right=-1,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(rgba[(y*width+x)*4+3]<30)continue;
    if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;
  }
  if(right<left)return null;
  const pad=24,x=Math.max(0,left-pad),y=Math.max(0,top-pad);
  const w=Math.min(width-x,right-left+1+pad*2),h=Math.min(height-y,bottom-top+1+pad*2);
  const scale=Math.max(1,Math.min(3,180/h));
  const out=document.createElement("canvas");
  out.width=Math.ceil(w*scale)+80;out.height=Math.ceil(h*scale)+80;
  const outCtx=out.getContext("2d");
  if(!outCtx)throw new Error("OCR_CANVAS_UNAVAILABLE");
  outCtx.fillStyle="#fff";outCtx.fillRect(0,0,out.width,out.height);
  outCtx.drawImage(canvas,x,y,w,h,40,40,w*scale,h*scale);
  return out;
}
function bindEnglishHandwriting(it,options={}){
  const canvas=$("#enHandCanvas"),ctx=canvas.getContext("2d"),status=$("#enHandStatus");
  if(!ctx){status.textContent="此瀏覽器暫不支援手寫畫布。";$("#enHandSubmit").disabled=true;return;}
  canvas.width=1000;canvas.height=300;
  ctx.strokeStyle="#26342C";ctx.fillStyle="#26342C";ctx.lineWidth=9;ctx.lineCap="round";ctx.lineJoin="round";
  const undo=[],result=$("#enHandResult"),recognized=$("#enHandRecognized"),confirm=$("#enHandConfirm"),submit=$("#enHandSubmit");
  let drawing=false,hasInk=false,busy=false,recorded=false;
  const point=e=>{const rect=canvas.getBoundingClientRect();return {
    x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height};};
  const resetResult=()=>{result.classList.add("hidden");recognized.disabled=false;confirm.disabled=false;submit.disabled=false;recorded=false;};
  canvas.onpointerdown=e=>{
    if(busy)return;
    undo.push({image:ctx.getImageData(0,0,canvas.width,canvas.height),hadInk:hasInk});
    if(undo.length>20)undo.shift();
    drawing=true;hasInk=true;resetResult();
    const p=point(e);ctx.beginPath();ctx.arc(p.x,p.y,4.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(p.x,p.y);
    canvas.setPointerCapture?.(e.pointerId);e.preventDefault();
  };
  canvas.onpointermove=e=>{if(!drawing)return;const p=point(e);ctx.lineTo(p.x,p.y);ctx.stroke();e.preventDefault();};
  canvas.onpointerup=canvas.onpointercancel=()=>{drawing=false;};
  $("#enHandUndo").onclick=()=>{
    if(busy||!undo.length)return;
    const previous=undo.pop();ctx.putImageData(previous.image,0,0);hasInk=previous.hadInk;resetResult();
    status.textContent=hasInk?"已撤銷上一筆。":"畫布已清空。";
  };
  $("#enHandClear").onclick=()=>{
    if(busy)return;ctx.clearRect(0,0,canvas.width,canvas.height);undo.length=0;hasInk=false;resetResult();
    status.textContent="已清除，請重新書寫。";
  };
  const preview=()=>{
    const typed=normalizeHandwrittenEnglish(recognized.value),correct=normalizeHandwrittenEnglish(it.text);
    if(!options.onGrade){
      $("#enHandVerdict").textContent=typed?(typed===correct?"✅ 拼寫正確":"❌ 拼寫有誤，請看下面的差異"):
        "沒有可批改的字母，請檢查識別結果。";
      showSpellingDiff($("#enHandDiff"),it.text,typed);
    }
    confirm.disabled=!typed||recorded;
  };
  recognized.oninput=preview;
  submit.onclick=async()=>{
    if(busy)return;
    if(!hasInk)return toast("請先在四線格寫出單詞");
    busy=true;submit.disabled=true;canvas.style.pointerEvents="none";
    status.textContent="正在識別手寫字母，首次使用需要連線下載英文模型…";
    try{
      const image=englishHandwritingImage(canvas,ctx);
      if(!image){status.textContent="沒有找到筆跡，請重新書寫。";return;}
      const worker=await getOcrWorker("eng",p=>{status.textContent=`正在識別手寫字母… ${p}%`;});
      let raw;
      try{
        await worker.setParameters({tessedit_pageseg_mode:Tesseract.PSM.SINGLE_WORD,
          tessedit_char_whitelist:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'-"});
        raw=(await worker.recognize(image)).data.text;
      }finally{
        await worker.setParameters({tessedit_pageseg_mode:Tesseract.PSM.AUTO,tessedit_char_whitelist:""}).catch(()=>{});
      }
      if(options.isActive?!options.isActive():(currentTab!=="learn"||learnQueue[learnIdx]!==it))return;
      recognized.value=normalizeHandwrittenEnglish(raw);
      result.classList.remove("hidden");recorded=false;preview();
      status.textContent=recognized.value?"已辨識，請核對結果後確認。":"未能辨識清楚，請重寫或在下方修正識別結果。";
    }catch(error){console.error("Handwriting recognition failed",error);status.textContent="手寫識別未能完成，請檢查網絡後重試。";}
    finally{busy=false;submit.disabled=false;canvas.style.pointerEvents="";}
  };
  confirm.onclick=()=>{
    if(recorded)return;
    const typed=normalizeHandwrittenEnglish(recognized.value);
    if(!typed)return toast("請先確認識別到的字母");
    const ok=typed===normalizeHandwrittenEnglish(it.text);
    if(options.onGrade){
      recorded=true;recognized.disabled=true;confirm.disabled=true;submit.disabled=true;
      status.textContent="已確認識別結果，請查看批改。";
      options.onGrade(ok,typed);
      return;
    }
    if(ok)markRight(it);else{markWrong(it);addWrong("en",it.text,typed,"學一學手寫");}
    recordActivity("英文手寫",ok,learnActivitySessionId,it.text);
    recorded=true;recognized.disabled=true;confirm.disabled=true;submit.disabled=true;
    status.textContent=ok?"已按核對後的文字記錄：拼寫正確！":"已按核對後的文字記錄：這個單詞會加入錯題本，稍後再練。";
    const stars=$(".stars");if(stars)stars.textContent=starsOf(it);
  };
}

