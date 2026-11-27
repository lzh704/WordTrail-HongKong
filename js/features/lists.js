"use strict";
/* ================= 詞庫頁 ================= */
function listEscape(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);}
function parseListWords(text,type){
  const words=String(text||"").split(/[\s,，、;；]+/).map(x=>x.trim()).filter(Boolean);
  return [...new Set(type==="en"?words.filter(w=>/^[a-z]+(?:['’\-][a-z]+)*$/i.test(w)):words.filter(isZhStr))];
}
function renderLists(){
  const custom=store.customLists;
  main.innerHTML=`<div class="page-intro lists-intro"><span class="home-eyebrow">建立自己的學習內容</span>
    <h2>📚 詞庫</h2><p>拍下學校默書詞表，校對後就能開始學習和聽寫。</p></div>
    <section class="lists-capture"><div class="lists-section-heading"><span>最方便的方法</span><h3>拍照建立詞庫</h3><p>選擇語言，再拍照或從相簿選圖片。識別後可以修改錯字。</p></div>
      <div class="lists-camera-grid">
        <button class="lists-camera zh" id="btnZhOcr"><span class="camera-icon">📷</span><strong>拍照建立中文詞庫</strong><small>識別繁體中文字詞</small></button>
        <button class="lists-camera en" id="btnEnOcr"><span class="camera-icon">📷</span><strong>拍照建立英文詞庫</strong><small>識別英文單詞</small></button>
      </div><p class="lists-help">首次識別需要連線下載語言資料。請盡量拍正、拍清楚，只裁剪需要的字詞。</p>
      <div id="listOcrStatus" class="lists-status" role="status" aria-live="polite"></div>
      <input type="file" id="ocrInput" accept="image/*" capture="environment" class="hidden">
    </section>
    <details class="lists-manual" id="manualEntry"><summary>⌨️ 手動貼上或輸入字詞</summary><div class="lists-manual-body">
      <label for="manualLang">詞庫語言</label><select id="manualLang"><option value="zh">繁體中文</option><option value="en">English</option></select>
      <label for="manualWords">字詞內容</label><textarea id="manualWords" placeholder="每個字詞用空格、逗號或換行分開"></textarea>
      <button class="btn primary" id="manualNext">下一步：校對字詞</button></div></details>
    <section class="lists-catalogue"><div class="home-heading"><h3>瀏覽內置詞庫</h3><span>點選查看完整內容</span></div>
      <details><summary>📗 中文詞庫 · ${Object.keys(DB.zhLists).length} 本</summary><div class="lists-catalogue-grid">${Object.entries(DB.zhLists).map(([id,list])=>
        `<button data-view="${listEscape(id)}"><strong>${listEscape(list.name)}</strong><small>${list.items.length} 個字詞</small></button>`).join("")}</div></details>
      <details><summary>📘 英文詞庫 · ${Object.keys(DB.enLists).length} 本</summary><div class="lists-catalogue-grid">${Object.entries(DB.enLists).map(([id,list])=>
        `<button data-view="${listEscape(id)}"><strong>${listEscape(list.name)}</strong><small>${list.items.length} 個單詞</small></button>`).join("")}</div></details></section>
    <section class="lists-owned"><div class="home-heading"><h3>我的詞庫</h3><span>${custom.length} 本</span></div>
      ${custom.length?custom.map(cl=>`<div class="lists-owned-row"><span class="lists-owned-icon">${cl.type==="zh"?"📗":"📘"}</span>
        <div class="lists-owned-copy"><strong>${listEscape(cl.name)}</strong><small>${cl.type==="zh"?"繁體中文":"English"} · ${cl.items.length} 個字詞</small></div>
        <button class="mini-btn" data-view="${listEscape(cl.id)}">查看內容</button><button class="mini-btn" data-use="${listEscape(cl.id)}">使用</button><button class="mini-btn" data-del="${listEscape(cl.id)}" aria-label="刪除${listEscape(cl.name)}">刪除</button></div>`).join(""):
        '<div class="lists-empty">還沒有自訂詞庫。拍下第一張默書詞表吧！</div>'}</section>`;
  $("#btnZhOcr").onclick=()=>pickOcr("zh");
  $("#btnEnOcr").onclick=()=>pickOcr("en");
  $("#manualNext").onclick=()=>{
    const text=$("#manualWords").value,type=$("#manualLang").value;
    if(!parseListWords(text,type).length) return toast("請先輸入有效字詞");
    renderListDraft(type,text);
  };
  main.querySelectorAll("[data-use]").forEach(b=>b.onclick=()=>{const cl=custom.find(c=>c.id===b.dataset.use);if(!cl)return;
    store[cl.type==="zh"?"activeZh":"activeEn"]=cl.id;saveStore();initLearnQueue();renderLists();toast("已揀選 "+cl.name);});
  main.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>renderListContents(b.dataset.view));
  main.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{const cl=custom.find(c=>c.id===b.dataset.del);
    if(!cl||!window.confirm(`確定刪除「${cl.name}」詞庫？`))return;
    store.customLists=store.customLists.filter(c=>c.id!==cl.id);
    const fallback=cl.type==="zh"?Object.keys(DB.zhLists)[0]:Object.keys(DB.enLists)[0];
    const key=cl.type==="zh"?"activeZh":"activeEn";
    if(store[key]===cl.id)store[key]=fallback;
    saveStore();initLearnQueue();renderLists();toast("詞庫已刪除");});
}
function renderListContents(id){
  const list=allLists()[id];if(!list){renderLists();return;}
  const rows=list.items.map((raw,index)=>{
    const text=Array.isArray(raw)?raw[0]:raw;
    const meaning=list.type==="en"&&Array.isArray(raw)?raw[1]||"":"";
    return `<div class="list-content-row" data-search="${listEscape(String(text)+" "+meaning)}"><span class="list-content-num">${index+1}</span>
      <strong>${listEscape(text)}</strong>${meaning?`<span class="list-content-meaning">${listEscape(meaning)}</span>`:""}</div>`;
  });
  const active=store[list.type==="zh"?"activeZh":"activeEn"]===id;
  main.innerHTML=`<div class="page-intro list-content-heading"><button class="mini-btn" id="listContentBack">返回詞庫</button>
    <span class="home-eyebrow">${list.type==="zh"?"繁體中文":"English"} · ${list.items.length} 個字詞</span><h2>${listEscape(list.name)}</h2>
    <p>${id.startsWith("edbchars")?"此字表由第三方根據教育局網上檢索結果整理，按筆畫分組；並非官方 3,171 個分階段學習字或 9,706 個詞語的完整名單。":"可以搜尋並查看這本詞庫的全部內容。"}</p></div>
    <div class="card list-content-card"><div class="list-content-tools"><input type="search" id="listContentSearch" placeholder="搜尋字詞${list.type==="en"?"或釋義":""}…" aria-label="搜尋詞庫內容">
      <button class="btn primary" id="listContentUse" ${active?"disabled":""}>${active?"正在使用":"使用這本詞庫"}</button></div>
      <div class="muted" id="listContentCount">共 ${rows.length} 個字詞</div><div class="list-content-rows">${rows.join("")}</div>
      <p id="listContentEmpty" class="muted hidden">沒有找到符合的字詞。</p></div>`;
  $("#listContentBack").onclick=renderLists;
  $("#listContentUse").onclick=()=>{store[list.type==="zh"?"activeZh":"activeEn"]=id;saveStore();initLearnQueue();renderListContents(id);toast("已揀選 "+list.name);};
  $("#listContentSearch").oninput=e=>{
    const q=e.target.value.trim().toLocaleLowerCase(),items=main.querySelectorAll(".list-content-row");let visible=0;
    items.forEach(row=>{const show=row.dataset.search.toLocaleLowerCase().includes(q);row.hidden=!show;if(show)visible++;});
    $("#listContentCount").textContent=`顯示 ${visible} / ${items.length} 個字詞`;
    $("#listContentEmpty").classList.toggle("hidden",visible!==0);
  };
}
function renderListDraft(type,text){
  const label=type==="zh"?"繁體中文":"English";
  main.innerHTML=`<div class="page-intro"><span class="home-eyebrow">建立詞庫 · 第二步</span><h2>校對識別結果</h2>
    <p>請檢查並修正錯字。每個字詞用空格、逗號或換行分開。</p></div>
    <div class="card list-draft"><div class="list-draft-top"><span>${type==="zh"?"📗":"📘"} ${label}</span><strong id="draftCount">0 個字詞</strong></div>
      <label for="draftWords">字詞內容</label><textarea id="draftWords" spellcheck="false"></textarea>
      <div class="list-draft-preview" id="draftPreview"></div>
      <label for="draftName">詞庫名稱</label><input type="text" id="draftName" placeholder="${type==="zh"?"例如：小二第 5 課":"例如：Unit 3 words"}" maxlength="60">
      <div class="list-draft-actions"><button class="btn ghost" id="draftCancel">返回</button><button class="btn primary" id="draftSave">儲存並使用詞庫</button></div></div>`;
  const input=$("#draftWords");input.value=text;
  const update=()=>{
    const words=parseListWords(input.value,type);
    $("#draftCount").textContent=words.length+" 個字詞";
    const preview=$("#draftPreview");preview.textContent="";
    words.slice(0,30).forEach(w=>{const chip=document.createElement("span");chip.textContent=w;preview.appendChild(chip);});
    if(words.length>30){const more=document.createElement("span");more.textContent=`還有 ${words.length-30} 個`;preview.appendChild(more);}
  };
  input.oninput=update;update();
  $("#draftCancel").onclick=renderLists;
  $("#draftSave").onclick=()=>{
    const words=parseListWords(input.value,type);if(!words.length)return toast("請先保留至少一個有效字詞");
    const name=$("#draftName").value.trim()||(type==="zh"?"我的中文詞庫":"我的英文詞庫");
    const id=(type==="zh"?"cz":"ce")+Date.now()+Math.random().toString(36).slice(2,6);
    store.customLists.push({id,name,type,items:words});store[type==="zh"?"activeZh":"activeEn"]=id;
    saveStore();initLearnQueue();renderLists();toast(`已建立「${name}」，共 ${words.length} 個字詞`);
  };
}
function pickOcr(type){
  const input=$("#ocrInput");if(!input)return;
  input.value="";
  input.onchange=async()=>{
    const file=input.files&&input.files[0];if(!file)return;
    const status=$("#listOcrStatus");
    try{
      const cropped=await cropOcrImage(file);
      if(!cropped){status.textContent="已取消裁剪。";return;}
      status.textContent="正在識別，首次使用需要下載語言資料…";
      const text=await ocrFile(cropped,type==="zh"?"chi_tra":"eng",p=>status.textContent=`正在識別… ${p}%`,"list");
      const cleaned=formatOcrWordList(text,type);
      if(!parseListWords(cleaned,type).length){status.textContent="未識別到字詞，請換一張清晰照片或手動輸入。";return;}
      renderListDraft(type,cleaned);
    }catch(e){console.error("OCR failed",e);status.textContent="識別失敗，請檢查網絡或改用手動輸入。";}
  };
  input.click();
}
