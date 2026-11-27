"use strict";
/* ================= 文章默寫 ================= */
function articleEscape(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);}
function renderArticle(){
  let html=`<div class="card"><h3 style="margin:2px 0 8px">📄 文章默寫</h3>
    <div class="tab-note" style="margin-bottom:10px">貼上或📷拍照輸入一篇中文／英文文章，逐句聽寫和批改。文章錯字會在本輪標出；錯題本收錄「學一學」及「聽寫」中的錯題。</div>
    <div class="row"><input type="text" id="artTitle" class="btn ghost small grow" style="justify-content:flex-start" placeholder="文章標題（如：小二第3課課文）"></div>
    <div class="row" style="margin-top:8px"><textarea id="artText" placeholder="貼上文章全文……（中文或英文都可以）"></textarea></div>
    <div class="row" style="margin-top:8px">
      <button class="btn small" id="btnArtOcr">📷 拍照識別文章</button>
      <button class="btn primary small" id="btnArtSave">💾 儲存文章</button></div>
    <div id="artOcrStatus" class="muted"></div>
    <input type="file" id="artOcrInput" accept="image/*" capture="environment" class="hidden"></div>`;
  html+=`<div class="card"><h3 style="margin:2px 0 8px">📚 我嘅文章</h3>`;
  html+=store.articles.length? store.articles.map(a=>`
    <div class="art-card"><div class="row"><div><div class="title">${articleEscape(a.title)}</div>
      <div class="muted">${a.type==="zh"?"中文":"英文"} · ${a.text.length} 字 · ${new Date(a.ts).toLocaleDateString("zh-HK")}</div></div>
      <span class="grow"></span>
      <button class="btn primary small" data-dictate="${articleEscape(a.id)}">🎧 全文聽寫</button>
      <button class="btn small" data-freq="${articleEscape(a.id)}">🔥 高頻詞</button>
      <button class="mini-btn" data-tdel="${articleEscape(a.id)}">刪除</button></div></div>`).join("")
    : `<div class="muted">還沒有文章。貼上課文或拍照輸入即可開始。</div>`;
  html+=`</div>`;
  main.innerHTML=html;
  $("#btnArtSave").onclick=()=>{
    const text=$("#artText").value.trim();
    if(!text) return toast("請先貼上或拍照輸入文章");
    const type=isZhStr(text)?"zh":"en";
    store.articles.unshift({id:"a"+Date.now(),title:$("#artTitle").value.trim()||(type==="zh"?"我的文章":"My article"),type,text,ts:Date.now()});
    saveStore(); renderArticle(); toast("已儲存 ✅");
  };
  $("#btnArtOcr").onclick=()=>{
    const inp=$("#artOcrInput"), st=$("#artOcrStatus");
    inp.value="";
    inp.onchange=async()=>{
      const file=inp.files&&inp.files[0]; if(!file) return;
      try{
        const cropped=await cropOcrImage(file);
        if(!cropped){ st.textContent="已取消裁剪。"; return; }
        st.textContent="📷 正在辨識…（第一次使用需下載辨識引擎，中文文章較慢，請稍候）";
        const preview=window.confirm("文章是中文嗎？（按「確定」=中文繁體，按「取消」=英文）");
        const text=await ocrFile(cropped, preview?"chi_tra":"eng", p=>st.textContent=`📷 正在辨識… ${p}%`, "document");
        $("#artText").value=(document.getElementById("artText").value?document.getElementById("artText").value+"\n":"")+text.trim();
        st.textContent="✅ 辨識完成！請對照原文檢查修正錯字，再按「💾 儲存文章」";
      }catch(e){ st.textContent="❌ 辨識失敗（可能無法連線），請改為手動貼上文章。"; }
    };
    inp.click();
  };
  main.querySelectorAll("[data-tdel]").forEach(b=>b.onclick=()=>{ store.articles=store.articles.filter(a=>a.id!==b.dataset.tdel); saveStore(); renderArticle(); });
  main.querySelectorAll("[data-dictate]").forEach(b=>b.onclick=()=>startArticleSession(b.dataset.dictate));
  main.querySelectorAll("[data-freq]").forEach(b=>b.onclick=()=>showFreq(b.dataset.freq));
}
function splitSentences(text,type){
  const t=text.replace(/\r/g,"").trim();
  const parts = type==="zh" ? t.split(/(?<=[。！？；\n])/) : t.split(/(?<=[.!?;\n])/);
  return parts.map(s=>s.trim()).filter(s=>s.length>0);
}
function startArticleSession(id){
  const a=store.articles.find(x=>x.id===id); if(!a) return;
  const sents=splitSentences(a.text,a.type);
  if(!sents.length) return toast("文章內容是空的");
  artSession={a,sents,idx:0,right:0,wrong:0,missed:[],id:"article:"+Date.now()+":"+Math.random()};
  renderArticleItem();
}
function renderArticleItem(){
  const S=artSession, sent=S.sents[S.idx], type=S.a.type;
  let sentenceFinished=false;
  let html=`<div class="card fade-in">
    <div class="progress"><div class="bar" style="width:${(S.idx/S.sents.length)*100}%"></div></div>
    <div class="row muted"><span>🎧 ${articleEscape(S.a.title)} · 第 ${S.idx+1} / ${S.sents.length} 句</span><span class="grow"></span>
      <button class="mini-btn" id="btnArtQuit">結束</button></div>`;
  if(type==="zh"){
    html+=`<div class="speak-area">
      <div class="row" style="justify-content:center"><button class="btn primary" id="btnArtSpeak">🔊 讀這一句</button></div>
      <div class="muted" style="margin-top:10px">① 先聽幾遍 → ② 按下面的按鈕看句子 → ③ 在作業簿默寫 → ④ 對照批改</div>
      <div class="sentence-box big" id="artReveal" style="filter:blur(6px);transition:filter .3s">${articleEscape(sent)}</div>
      <div class="row" style="justify-content:center">
        <button class="btn" id="btnArtShow">👀 看清楚這一句</button>
        <button class="btn primary hidden" id="btnArtSelf">✍️ 批改：逐字點錯處</button>
        <button class="btn ghost" id="btnArtTypeMode">⌨️ 打字自動批改</button></div>
      <div id="artSelfBox" class="hidden">
        <div class="muted" style="margin:10px 0 4px">對照答案：<b>點一下寫錯的字</b>（會畫紅線），全部點完按「完成批改」。</div>
        <div class="sentence-box" id="selfMarks"></div>
        <div class="row" style="justify-content:center"><button class="btn primary" id="btnSelfDone">✓ 完成批改</button></div></div>
      <div id="artTypeBox" class="hidden">
        <div class="muted" style="margin:10px 0 4px">把這一句打出來（可用語音輸入），自動批改：</div>
        <input type="text" class="answer-input sm" id="artTypeInput" placeholder="在這裏輸入這一句…">
        <div id="artDiff" style="margin-top:10px"></div>
        <div class="row" style="justify-content:center;margin-top:8px"><button class="btn primary" id="btnArtCheck">✓ 自動批改</button></div></div>
      <div id="artResult" style="margin-top:10px"></div></div>`;
  }else{
    html+=`<div class="speak-area">
      <div class="row" style="justify-content:center"><button class="btn primary" id="btnArtSpeak">🔊 讀這一句</button>
        <button class="btn ghost" id="btnArtSlow">🐢 慢慢讀</button></div>
      <div class="muted" style="margin-top:10px">聽句子 → 打出來 → 自動批改每個詞</div>
      <div class="sentence-box" id="artReveal" style="filter:blur(6px);transition:filter .3s">${articleEscape(sent)}</div>
      <div class="row" style="justify-content:center"><button class="btn" id="btnArtShow">👀 看答案（跳過）</button></div>
      <div style="margin-top:10px"><input type="text" class="answer-input sm" id="artEnInput" placeholder="在這裏輸入這一句…" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
      <div id="artDiff" style="margin-top:10px"></div>
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn primary" id="btnArtCheck">✓ 自動批改</button></div>
      <div id="artResult" style="margin-top:10px"></div></div>`;
  }
  main.innerHTML=html;
  $("#btnArtQuit").onclick=()=>{ artSession=null; renderArticle(); };
  $("#btnArtSpeak").onclick=()=>speak(sent,type);
  const slowBtn=$("#btnArtSlow"); if(slowBtn) slowBtn.onclick=()=>{ const o=store.slow; store.slow=true; speak(sent,type); store.slow=o; };
  $("#btnArtShow").onclick=()=>{ $("#artReveal").style.filter="none"; const b=$("#btnArtSelf"); if(b) b.classList.remove("hidden"); };
  if(type==="zh"){
    const showBtn=$("#btnArtShow"), selfBtn=$("#btnArtSelf"), typeBtn=$("#btnArtTypeMode");
    if(selfBtn) selfBtn.onclick=()=>{
      $("#artSelfBox").classList.remove("hidden"); $("#artReveal").style.filter="none";
      $("#selfMarks").innerHTML=[...sent].map(c=>/[。！？；，、：\s\n]/.test(c)?articleEscape(c):`<span class="charmark" data-c="${articleEscape(c)}">${articleEscape(c)}</span>`).join("");
      $("#selfMarks").querySelectorAll(".charmark").forEach(sp=>sp.onclick=()=>{
        sp.classList.toggle("ok"); sp.classList.toggle("bad");
      });
      selfBtn.classList.add("hidden");
    };
    if(typeBtn) typeBtn.onclick=()=>{
      $("#artTypeBox").classList.remove("hidden"); $("#artReveal").style.filter="none";
      typeBtn.classList.add("hidden"); const b=$("#btnArtSelf"); if(b) b.classList.add("hidden");
    };
    const doneBtn=$("#btnSelfDone");
    if(doneBtn) doneBtn.onclick=()=>{
      const bads=[...$("#selfMarks").querySelectorAll(".charmark.bad")].map(s=>s.dataset.c);
      finishArtSentence(bads);
    };
    const checkBtn=$("#btnArtCheck");
    if(checkBtn) checkBtn.onclick=()=>{
      const typed=$("#artTypeInput").value.trim();
      if(!typed) return toast("請先輸入這一句");
      const segs=charDiff(sent.replace(/\s/g,""),typed.replace(/\s/g,""));
      $("#artDiff").innerHTML=`<div style="font-size:calc(24px*var(--big));line-height:2">${
        segs.map(s=>`<span style="${s.ok?"color:var(--ok)":(s.extra?"color:var(--vteam);text-decoration:line-through":"color:var(--bad);background:#FDF0EC")}">${articleEscape(s.t)}</span>`).join("")}</div>`;
      const bads=[...new Set(segs.filter(s=>!s.ok&&!s.extra).map(s=>s.t))];
      finishArtSentence(bads);
    };
  }else{
    $("#btnArtCheck").onclick=()=>{
      const typed=$("#artEnInput").value.trim();
      if(!typed) return toast("請先輸入這一句");
      const segs=wordDiff(sent,typed);
      $("#artDiff").innerHTML=`<div>${segs.map(s=>`<span class="wf ${s.ok?"ok":"miss"}">${articleEscape(s.t)}</span>`).join("")}</div>`;
      const bads=[...new Set(segs.filter(s=>!s.ok&&!s.extra).map(s=>s.t))];
      finishArtSentence(bads);
    };
  }
  function finishArtSentence(bads){
    if(sentenceFinished)return;
    sentenceFinished=true;
    if(bads.length)S.wrong++;else S.right++;
    for(const word of new Set(bads))markWrong(getItem(word,type,{list:"文章默寫"}));
    S.missed.push(...bads);
    recordActivity("文章默寫",bads.length===0,S.id,sent);
    const res=$("#artResult");
    res.innerHTML=`<div class="row" style="justify-content:center">${bads.length?
      `<span class="muted">本句要再練的字詞：</span>${bads.map(b=>`<span class="badge suf" style="font-size:16px">${articleEscape(b)}</span>`).join("")}`:
      `<span style="color:var(--ok);font-weight:800">🎉 全對！</span>`}</div>
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn primary" id="btnArtNext">下一句 →</button></div>`;
    $("#btnArtNext").onclick=()=>{ S.idx++; S.idx>=S.sents.length?renderArticleSummary():renderArticleItem(); };
    bads.length&&speak(bads.join(" "),type);
  }
}
function renderArticleSummary(){
  const S=artSession; artSession=null;
  main.innerHTML=`<div class="card fade-in">
    <div class="result-face">📄✅</div>
    <h3 style="text-align:center">《${articleEscape(S.a.title)}》全文聽寫完成</h3>
    <p class="muted" style="text-align:center">${S.missed.length?`本輪要再練：${homeEscape([...new Set(S.missed)].join("、"))}`:"這篇文章全部寫對了！"}</p>
    <div class="row" style="justify-content:center;margin-top:10px">
      <button class="btn" id="btnArtAgain">🔁 再默一次</button>
      <button class="btn primary" id="btnGoLearn">✏️ 去學一學</button></div></div>`;
  $("#btnArtAgain").onclick=()=>startArticleSession(S.a.id);
  $("#btnGoLearn").onclick=()=>{initLearnQueue();setTab("learn");};
}
function showFreq(id){
  const a=store.articles.find(x=>x.id===id); if(!a) return;
  let freq=[];
  if(a.type==="zh"){
    const m={};
    for(const c of a.text) if(isCJK(c)) m[c]=(m[c]||0)+1;
    freq=Object.entries(m).filter(([c,n])=>n>=2).sort((x,y)=>y[1]-x[1]).slice(0,20);
  }else{
    const stop=new Set("the a an of to in and or is are was were be been it its this that at on for with as by from".split(" "));
    const m={};
    for(const w of a.text.toLowerCase().match(/[a-z']+/g)||[]) if(!stop.has(w)&&w.length>1) m[w]=(m[w]||0)+1;
    freq=Object.entries(m).filter(([w,n])=>n>=2).sort((x,y)=>y[1]-x[1]).slice(0,20);
  }
  if(!freq.length) return toast("沒有出現兩次以上的字詞");
  main.innerHTML=`<div class="card fade-in"><h3 style="margin:2px 0">🔥 《${articleEscape(a.title)}》高頻常見${a.type==="zh"?"字":"詞"}</h3>
    <p class="muted">出現次數最多的字詞，點一下加入學習；全選學完按下面按鈕。</p>
    <div class="chips" style="margin:10px 0">${freq.map(([t,n])=>`<span class="fam-chip" data-f="${articleEscape(t)}" style="border-color:var(--accent);color:var(--accent);background:#FDF3EE">${articleEscape(t)}<small style="color:#B0A076"> ×${n}</small></span>`).join("")}</div>
    <div class="row"><button class="btn primary" id="btnFreqLearn">✏️ 逐個學這批字詞</button>
    <button class="btn ghost" id="btnFreqBack">← 返回</button></div></div>`;
  main.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{
    jumpLearn(b.dataset.f,a.type); toast("已加入學習 ✅");
  });
  $("#btnFreqBack").onclick=renderArticle;
  $("#btnFreqLearn").onclick=()=>{
    learnQueue=freq.map(([t])=>getItem(t,a.type,{list:"高頻詞·"+a.title}));
    learnIdx=0; setTab("learn");
  };
}

