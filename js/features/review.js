"use strict";
/* ================= 生詞·錯題 ================= */
const REVIEW_BATCH_SIZE=12;
function reviewItems(){
  const all=new Map();
  for(const list of store.customLists.concat(Object.values(DB.zhLists),Object.values(DB.enLists))){
    try{for(const {it} of listItems(list))all.set(itemKey(it.type,it.text),it);}catch(e){}
  }
  for(const it of Object.values(store.items)){
    if(it&&it.text&&(it.type==="zh"||it.type==="en"))all.set(itemKey(it.type,it.text),it);
  }
  let migrated=false;
  for(const w of store.wrongbook){
    if(!w.correct||(w.type!=="zh"&&w.type!=="en"))continue;
    const key=itemKey(w.type,w.correct);
    const it=all.get(key)||getItem(w.correct,w.type,{list:w.source||"錯題本"});
    if(!it.wrong&&masteryOf(it)!=="done"){
      it.wrong=Math.max(1,w.count||1);it.due=0;migrated=true;
    }
    all.set(key,it);
  }
  if(migrated)saveStore();
  return [...all.values()];
}
function reviewDueItems(){
  const now=Date.now();
  return reviewItems().filter(it=>masteryOf(it)!=="done"&&(it.due||0)<=now&&(it.wrong>0||it.level>0))
    .sort((a,b)=>((b.wrong||0)>0)-((a.wrong||0)>0)||(a.due||0)-(b.due||0)||(b.wrong||0)-(a.wrong||0));
}
function reviewWrongItems(){
  const byKey=new Map(reviewItems().map(it=>[itemKey(it.type,it.text),it]));
  return [...new Set(store.wrongbook.map(w=>itemKey(w.type,w.correct)))].map(k=>byKey.get(k))
    .filter(it=>it&&wrongProgressFor(it.type,it.text).stage<3)
    .sort((a,b)=>wrongProgressFor(a.type,a.text).dueAt-wrongProgressFor(b.type,b.text).dueAt);
}
let wrongViewFilter="all";
let wrongViewLang="zh";
let wrongViewQuery="";
let wrongSearchTimer;
function wrongEscape(value){
  return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);
}
function startWrongReview(items,label){
  if(!items.length)return toast("目前沒有可練習的錯題");
  session={queue:items.slice(0,REVIEW_BATCH_SIZE),idx:0,right:0,wrong:0,results:[],wrongReview:true,id:label+":"+Date.now()+":"+Math.random()};
  setTab("test");
}
function renderWrongAdd(){
  main.innerHTML=`<div class="wrong-add-page fade-in"><button class="mini-btn" id="wrongAddBack">← 返回錯題本</button>
    <div class="page-intro"><span class="home-eyebrow">錯題本 · 添加字詞</span><h2>手動添加字詞</h2>
      <p>一次可加入多個字或詞語，按第 1、3、7 天逐關複習。</p></div>
    <div class="card wrong-add-card"><label for="wrongAddLang">語言</label>
      <select id="wrongAddLang"><option value="zh">繁體中文</option><option value="en">English</option></select>
      <label for="wrongAddText">字詞內容</label>
      <textarea id="wrongAddText" placeholder="例如：溫、善良、美、人山人海" spellcheck="false"></textarea>
      <p class="muted">用逗號、頓號、空格或換行分開。</p>
      <div id="wrongAddPreview" class="list-draft-preview" aria-live="polite"></div>
      <button class="btn primary" id="wrongAddSave" disabled>加入錯題本</button></div></div>`;
  $("#wrongAddBack").onclick=renderWrong;
  const input=$("#wrongAddText"),lang=$("#wrongAddLang"),preview=$("#wrongAddPreview"),save=$("#wrongAddSave");
  lang.value=wrongViewLang;
  const update=()=>{
    const words=parseListWords(input.value,lang.value);
    preview.textContent="";
    words.slice(0,30).forEach(word=>{const chip=document.createElement("span");chip.textContent=word;preview.appendChild(chip);});
    if(words.length>30){const more=document.createElement("span");more.textContent=`還有 ${words.length-30} 個`;preview.appendChild(more);}
    save.disabled=!words.length;
    input.placeholder=lang.value==="zh"?"例如：溫、善良、美、人山人海":"例如：three, quiet, cloud";
  };
  input.oninput=update;lang.onchange=update;update();
  save.onclick=()=>{
    const type=lang.value,words=parseListWords(input.value,type);
    const existing=new Set(store.wrongbook.map(w=>itemKey(w.type,w.correct)));
    let added=0;
    for(const word of words){
      const key=itemKey(type,word);if(existing.has(key))continue;
      const it=getItem(word,type,{list:"手動加入"});
      it.wrong=Math.max(1,it.wrong||0);it.level=0;it.due=Date.now();
      addWrong(type,word,null,"手動加入");existing.add(key);added++;
    }
    saveStore();wrongViewFilter="all";wrongViewLang=type;wrongViewQuery="";renderWrong();
    toast(added?`已加入 ${added} 個字詞${words.length>added?`，${words.length-added} 個已存在`:""}`:"這些字詞已在錯題本中");
  };
}
function renderWrong(){
  const byKey=new Map(reviewItems().map(it=>[itemKey(it.type,it.text),it]));
  const entries=new Map();
  store.wrongbook.forEach((w,index)=>{
    if(!w.correct||(w.type!=="zh"&&w.type!=="en"))return;
    const key=itemKey(w.type,w.correct);
    if(!entries.has(key))entries.set(key,{w,index,count:0,sources:new Set()});
    const entry=entries.get(key);
    entry.count+=Math.max(1,Number(w.count)||1);
    if(w.source)entry.sources.add(w.source);
  });
  const now=Date.now();
  const languageCounts={zh:0,en:0};
  for(const entry of entries.values())languageCounts[entry.w.type]++;
  const rows=[...entries.values()].filter(entry=>entry.w.type===wrongViewLang).map(entry=>{
    const it=byKey.get(itemKey(entry.w.type,entry.w.correct));
    const progress=wrongProgressFor(entry.w.type,entry.w.correct);
    const status=progress.stage===3?"done":progress.stage>0?"reviewing":"unknown";
    return {...entry,it,progress,status};
  });
  const due=rows.filter(row=>row.status!=="done"&&row.progress.dueAt<=now);
  const reviewing=due;
  const done=rows.filter(row=>row.status==="done");
  const unknown=rows.filter(row=>row.status==="unknown");
  const selected=wrongViewFilter==="reviewing"?reviewing:wrongViewFilter==="done"?done:wrongViewFilter==="unknown"?unknown:rows;
  const filtered=selected.filter(row=>!wrongViewQuery||
    [row.w.correct,row.w.typed,...row.sources].join(" ").toLocaleLowerCase().includes(wrongViewQuery.toLocaleLowerCase()));
  const counts={all:rows.length,reviewing:reviewing.length,done:done.length,unknown:unknown.length};
  const tabs=[["all","全部"],["reviewing","正在複習"],["done","已掌握"],["unknown","未掌握"]];
  const currentQueue=due.map(row=>row.it).filter(Boolean);
  const wrongQueue=reviewWrongItems().filter(it=>it.type===wrongViewLang);
  const languageLabel=wrongViewLang==="zh"?"繁體中文":"English";
  main.innerHTML=`<div class="wrong-page fade-in">
    <div class="wrong-heading"><span class="home-eyebrow">把寫錯的字詞練熟</span><div class="wrong-heading-row"><h2>錯題本</h2><button class="btn primary" id="btnWrongAdd">＋ 手動添加字詞</button></div><p>從最近寫錯的字詞開始，聽一聽、再寫一次。</p></div>
    <div class="wrong-language-tabs" role="group" aria-label="錯題語言">
      <button type="button" data-wlang="zh" class="${wrongViewLang==="zh"?"on":""}" aria-pressed="${wrongViewLang==="zh"}">繁體中文 <span>${languageCounts.zh}</span></button>
      <button type="button" data-wlang="en" class="${wrongViewLang==="en"?"on":""}" aria-pressed="${wrongViewLang==="en"}">English <span>${languageCounts.en}</span></button></div>
    <section class="wrong-hero" aria-label="錯題複習">
      <div class="wrong-hero-copy"><span class="wrong-hero-kicker">${languageLabel} · 今天的任務</span><strong>${due.length}<small> 個待複習</small></strong>
        <p>${due.length?"先練今天到期的錯題，每次最多 12 題。":"今天的錯題都練完了，可以看看其他記錄。"}</p></div>
      <button class="btn primary wrong-hero-action" id="btnReviewDue" ${due.length?"":"disabled"}>開始今天錯題複習 <span aria-hidden="true">→</span></button>
    </section>
    <div class="wrong-stats"><div><strong>${rows.length}</strong><span>錯題總數</span></div><div><strong>${reviewing.length}</strong><span>正在複習</span></div><div><strong>${unknown.length}</strong><span>未掌握</span></div></div>
    <section class="wrong-list-section"><div class="wrong-section-top"><div><h3>錯題記錄</h3><p>正在複習只顯示今天到期及之前漏練的字詞。</p></div>
      <button class="btn primary wrong-section-action" id="btnReviewWrong" ${wrongQueue.length?"":"disabled"}>開始未掌握錯題複習 →</button></div>
      <div class="wrong-tabs" role="group" aria-label="錯題狀態">${tabs.map(([key,label])=>`<button type="button" data-wfilter="${key}" class="${wrongViewFilter===key?"on":""}" aria-pressed="${wrongViewFilter===key}">${label}<span>${counts[key]}</span></button>`).join("")}</div>
      <div class="wrong-tools"><label class="wrong-search"><span aria-hidden="true">⌕</span><input id="wrongSearch" type="search" placeholder="搜尋${languageLabel}錯題或來源" aria-label="搜尋錯題" value="${wrongEscape(wrongViewQuery)}"></label></div>
      <div class="wrong-results" aria-live="polite">${filtered.length?filtered.map(({w,index,count,sources,status,progress})=>`
        <article class="wrong-entry"><div class="wrong-entry-main"><span class="wrong-entry-icon ${w.type}">${w.type==="zh"?"中":"EN"}</span>
          <div class="wrong-entry-copy"><div class="wrong-entry-title"><strong>${wrongEscape(w.correct)}</strong><span class="wrong-status ${status}">${status==="done"?"已掌握":status==="reviewing"?"正在複習":"未掌握"}</span></div>
            <p>${w.typed?`上次寫成 <em>${wrongEscape(w.typed)}</em> · `:""}${wrongEscape([...sources].join("、")||"練習")} · 錯 ${count} 次</p>
            <p>${status==="done"?"第 7 天已過關":`第 ${[1,3,7][progress.stage]} 天關卡 · ${progress.dueAt<=now?"已到期":`下次 ${new Date(progress.dueAt).toLocaleDateString("zh-HK")}`}`}</p></div></div>
          <div class="wrong-entry-actions"><button data-wopen="${index}" aria-expanded="false">查看分析</button><button data-wlearn="${index}">學一學</button><button data-wretry="${index}">再練一題 →</button></div>
          <div id="wdetail-${index}" class="wrong-entry-detail hidden"></div></article>`).join(""):
        `<div class="wrong-empty"><span aria-hidden="true">✦</span><strong>${rows.length?"這個篩選沒有錯題":`${languageLabel}還沒有錯題記錄`}</strong><p>${rows.length?"試試其他狀態或清除搜尋字詞。":"可以手動添加，或在「學一學」手寫練習後自動收錄。"}</p></div>`}</div>
    </section>
    <section class="wrong-sheet"><div><h3>紙上練一練</h3><p>把錯題整理成練習紙，方便孩子手寫。</p></div><div class="wrong-sheet-actions">
      <button class="btn" id="btnPrint" ${rows.length?"":"disabled"}>列印練習紙</button><button class="btn" id="btnExportPdf" ${rows.length?"":"disabled"}>匯出 PDF</button></div></section>
  </div>`;
  $("#btnWrongAdd").onclick=renderWrongAdd;
  main.querySelectorAll("[data-wlang]").forEach(b=>b.onclick=()=>{
    wrongViewLang=b.dataset.wlang;wrongViewFilter="all";wrongViewQuery="";renderWrong();
  });
  $("#wrongSearch").oninput=e=>{
    wrongViewQuery=e.target.value.trim();
    clearTimeout(wrongSearchTimer);
    wrongSearchTimer=setTimeout(()=>{renderWrong();const field=$("#wrongSearch");field.focus();field.setSelectionRange(field.value.length,field.value.length);},220);
  };
  main.querySelectorAll("[data-wfilter]").forEach(b=>b.onclick=()=>{wrongViewFilter=b.dataset.wfilter;renderWrong();});
  $("#btnReviewDue").onclick=()=>startWrongReview(currentQueue,"wrong-due");
  $("#btnReviewWrong").onclick=()=>startWrongReview(wrongQueue,"wrong-all");
  $("#btnPrint").onclick=printSheet;
  $("#btnExportPdf").onclick=exportWrongbookPdf;
  main.querySelectorAll("[data-wlearn]").forEach(b=>b.onclick=()=>{const w=store.wrongbook[+b.dataset.wlearn];jumpLearn(w.correct,w.type);});
  main.querySelectorAll("[data-wretry]").forEach(b=>b.onclick=()=>{
    const w=store.wrongbook[+b.dataset.wretry],it=byKey.get(itemKey(w.type,w.correct));
    if(it)startWrongReview([it],"wrong-one");
  });
  main.querySelectorAll("[data-wopen]").forEach(b=>b.onclick=()=>{
    const i=+b.dataset.wopen,w=store.wrongbook[i],box=$("#wdetail-"+i);
    const opening=box.classList.contains("hidden");
    box.classList.toggle("hidden",!opening);b.setAttribute("aria-expanded",String(opening));
    if(!opening||box.innerHTML)return;
    if(w.type==="zh"&&[...w.correct].length===1)box.innerHTML=zhWrongAnalysis(w);
    else if(w.type==="zh")box.innerHTML=`<div class="wrong-detail"><strong>${wrongEscape(w.correct)}</strong><p>到「學一學」逐字查看筆順，再寫一次。</p></div>`;
    else box.innerHTML=`<div class="wrong-detail"><div class="fourline">${fourLineSVG(w.correct)}</div>
      ${w.typed?`<div class="muted">你寫的：${wrongEscape(w.typed)}</div>`:""}
      <div class="ctl-btns"><button class="btn small" data-wspeak="${i}">🔊 聽一聽</button></div></div>`;
    const sp=box.querySelector("[data-wspeak]");if(sp)sp.onclick=()=>speak(w.correct,"en");
    const g=box.querySelector("#wgrid");
    if(g){const writer=hanziInto(g,w.correct,200);
      const ab=box.querySelector("[data-wanim]");if(ab&&writer)ab.onclick=()=>writer.animateCharacter();
      const qb=box.querySelector("[data-wquiz]");
      if(qb&&writer)qb.onclick=()=>writer.quiz({onComplete:res=>toast(res.totalMisses<=1?"寫得很好！👍":"再練多幾次吧 💪")});
    }
  });
}
function zhWrongAnalysis(w){
  const C=w.correct, T=w.typed&&[...w.typed].find(c=>isCJK(c)&&c!==C)||null;
  const pc=partsOf(C), pw=T?partsOf(T):null;
  let diffHtml="";
  if(pc&&pw){
    const setC=new Set(pc), setW=new Set(pw);
    const common=pc.filter(p=>setW.has(p));
    const onlyC=pc.filter(p=>!setW.has(p));
    const onlyW=pw.filter(p=>!setC.has(p));
    diffHtml=`<div class="muted" style="margin:8px 0 4px">🔍 部件對比（綠=一樣 紅=漏了 橙=多了）</div>
      <div class="parts" style="margin-bottom:6px"><span class="part-chip" style="color:#2B2B2B"><span class="box">${C}</span><span class="lbl">正確</span></span>
      ${common.map(p=>`<span class="part-chip" style="color:var(--green)"><span class="box pt-ok">${p}</span><span class="lbl">一樣</span></span>`).join("")}
      ${onlyC.map(p=>`<span class="part-chip" style="color:var(--bad)"><span class="box pt-miss">${p}</span><span class="lbl">漏了</span></span>`).join("")}</div>
      ${onlyW.length?`<div class="parts"><span class="part-chip" style="color:#2B2B2B"><span class="box">${T}</span><span class="lbl">你寫的</span></span>
      ${onlyW.map(p=>`<span class="part-chip" style="color:var(--vteam)"><span class="box pt-extra">${p}</span><span class="lbl">多了</span></span>`).join("")}</div>`:""}`;
  }else{
    diffHtml=`<div class="muted" style="margin-top:8px">${T?`你寫的是「${T}」，跟「${C}」不同——跟住筆順再寫幾遍吧`:"跟住筆順寫幾遍，寫入手的感覺最記得牢"}</div>`;
  }
  const parts=renderPartsToString(C);
  return `<div class="wrong-detail">
    <div class="detail-grid"><div><div class="tianzige big-grid" id="wgrid"></div>
      <div class="ctl-btns"><button class="btn small" data-wanim>🎬 筆順</button>
      <button class="btn primary small" data-wquiz>✍️ 描紅</button>
      <a class="dic-link" href="https://hanziyuan.net/#${encodeURIComponent(C)}" target="_blank" rel="noopener">🌱 演變</a></div></div>
    <div><h4 style="margin:2px 0 8px">🧩 正確寫法拆解</h4>${parts}${diffHtml}</div></div></div>`;
}
function renderPartsToString(ch){
  const parts=partsOf(ch);
  if(!parts) return `<div class="muted">${DB.radicalNames[ch]?`「${ch}」本身就是部首字（${DB.radicalNames[ch]}）`:"暫無拆解"}</div>`;
  return `<div class="parts">${partChipsHtml(parts)}<span class="plus">＝</span>
    <span class="part-chip" style="color:#2B2B2B"><span class="box" style="border-color:#2B2B2B">${ch}</span><span class="lbl">合起來</span></span></div>`;
}
function printSheet(){
  const wrongs=wrongbookUniqueRecords(40,wrongViewLang);
  if(!wrongs.length) return toast("錯題本是空的，先去學一學手寫吧");
  const date=new Date().toLocaleDateString("zh-HK");
  let html=`<div class="sheet-title">${wrongViewLang==="zh"?"繁體中文":"English"}錯題練習紙</div><div class="sheet-sub">字詞探險隊 · ${date} · 每個字／詞寫 3 次</div>`;
  for(const w of wrongs){
    if(w.type==="zh"){
      html+=`<div class="sheet-item"><span class="sheet-ch">${w.correct}</span>
        ${`<div class="print-grid"></div>`.repeat(3)}
        <span style="font-size:11px;color:#999;margin-left:8px">${w.source||""}</span></div>`;
    }else{
      html+=`<div class="sheet-item"><span class="print-en">${w.correct}</span>
        ${`<span class="print-lines"><i></i><i></i></span>`.repeat(2)}</div>`;
    }
  }
  const sheet=$("#printSheet");
  sheet.innerHTML=html;
  window.print();
}

