"use strict";
/* ================= 首頁與我的 ================= */
function homeEscape(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[c]);}
function homeOverview(){
  const lists=allLists(), zh=lists[store.activeZh], en=lists[store.activeEn];
  const entries=[zh,en].filter(Boolean).flatMap(list=>listItems(list).map(x=>x.it));
  const unique=[...new Map(entries.map(it=>[itemKey(it.type,it.text),it])).values()];
  return {zh,en,total:unique.length,mastered:unique.filter(it=>masteryOf(it)==="done").length};
}
function homeListOptions(type,active){
  return Object.entries(allLists()).filter(([,list])=>list.type===type).map(([id,list])=>
    `<option value="${homeEscape(id)}" ${id===active?"selected":""}>${homeEscape(list.name)}</option>`).join("");
}
function renderHome(){
  const info=homeOverview();
  main.innerHTML=`<section class="home-hero"><span class="home-eyebrow">今天，從學一學開始</span>
    <h2>看一看，聽一聽，寫一寫</h2>
    <p>先認識字詞，再跟着筆順或拼寫練習。</p>
    <button class="btn primary home-start" id="homeStart">開始學一學</button>
    <div class="home-stats"><span><b>${info.total}</b> 目前字詞</span><span><b>${info.mastered}</b> 已掌握</span><span><b>${store.wrongbook.length}</b> 錯題</span></div>
  </section>
  <section class="home-section"><div class="home-heading"><h3>正在使用的詞庫</h3><button class="home-link" id="homeLists">管理詞庫</button></div>
    <div class="home-list"><label for="homeZhList">📗 中文</label><select id="homeZhList" aria-label="選擇中文詞庫">${homeListOptions("zh",store.activeZh)}</select></div>
    <div class="home-list"><label for="homeEnList">📘 英文</label><select id="homeEnList" aria-label="選擇英文詞庫">${homeListOptions("en",store.activeEn)}</select></div></section>
  <section class="home-section"><div class="home-heading"><h3>想做甚麼？</h3><span>選一個小任務</span></div>
    <div class="home-actions">
      <button data-go="learn"><span class="home-action-icon learn">✏️</span><strong>學一學</strong><small>看字、聽音、練筆順</small></button>
      <button data-go="test"><span class="home-action-icon test">🎧</span><strong>聽寫</strong><small>聽清楚，試着寫出來</small></button>
      <button data-go="training"><span class="home-action-icon training">🎮</span><strong>趣味訓練</strong><small>玩遊戲，練熟易錯字</small></button>
      <button data-go="article"><span class="home-action-icon article">📄</span><strong>文章默寫</strong><small>逐句讀，逐句練</small></button>
    </div></section>`;
  $("#homeStart").onclick=()=>{initLearnQueue();setTab("learn");};
  $("#homeLists").onclick=()=>setTab("lists");
  for(const [type,id,key] of [["zh","homeZhList","activeZh"],["en","homeEnList","activeEn"]]){
    $("#"+id).onchange=e=>{
      const list=allLists()[e.target.value];
      if(!list||list.type!==type) return;
      store[key]=e.target.value;saveStore();initLearnQueue();renderHome();toast("已切換至「"+list.name+"」");
    };
  }
  main.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{const tab=b.dataset.go;if(tab==="learn")initLearnQueue();setTab(tab);});
}
function moreStats(){
  const today=new Date();today.setHours(0,0,0,0);
  const start=today.getTime()-6*DAY;
  const logs=Array.isArray(store.activityLog)?store.activityLog.filter(x=>x&&Number.isFinite(x.ts)&&x.ts>=start):[];
  const legacy=Array.isArray(store.trainingHistory)?store.trainingHistory.filter(x=>x&&!x.logged&&Number.isFinite(x.ts)&&x.ts>=start):[];
  const sessions=new Map();
  for(const x of logs){const key=x.sessionId||x.source+":"+x.ts;if(!sessions.has(key))sessions.set(key,x.ts);}
  for(const x of legacy)sessions.set("legacy:"+x.ts+":"+x.mode,x.ts);
  const answered=logs.length+legacy.reduce((n,x)=>n+(Number(x.total)||0),0);
  const correct=logs.filter(x=>x.ok).length+legacy.reduce((n,x)=>n+(Number(x.correct)||0),0);
  const todayCount=logs.filter(x=>x.ts>=today.getTime()).length+legacy.filter(x=>x.ts>=today.getTime()).reduce((n,x)=>n+(Number(x.total)||0),0);
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date(start+i*DAY),from=date.getTime(),to=from+DAY;
    return {label:date.toLocaleDateString("zh-HK",{weekday:"short"}),count:[...sessions.values()].filter(ts=>ts>=from&&ts<to).length};
  });
  const wrongMap=new Map();
  for(const it of Object.values(store.items||{})){
    if(it&&it.text&&(it.wrong||0)>0)wrongMap.set(itemKey(it.type,it.text),{text:it.text,count:it.wrong});
  }
  for(const w of store.wrongbook||[]){
    if(!w.correct)continue;
    const key=w.type+":"+w.correct;
    if(!store.items?.[key])wrongMap.set(key,{text:w.correct,count:(wrongMap.get(key)?.count||0)+(w.count||1)});
  }
  return {todayCount,sessions:sessions.size,accuracy:answered?Math.round(correct/answered*100):null,days,
    topWrong:[...wrongMap.values()].sort((a,b)=>b.count-a.count).slice(0,5)};
}
function renderMore(){
  const stats=moreStats(),max=Math.max(1,...stats.days.map(d=>d.count));
  main.innerHTML=`<div class="page-intro"><span class="home-eyebrow">給家長看得清楚</span><h2>我的學習</h2>
    <p>了解最近的練習情況，管理孩子的學習內容。</p></div>
    <section class="more-overview"><div class="home-heading"><h3>學習概覽</h3><span>最近 7 天</span></div>
      <div class="more-metrics"><div><strong>${stats.todayCount}</strong><span>今天完成題數</span></div>
        <div><strong>${stats.sessions}</strong><span>7 天練習輪次</span></div>
        <div><strong>${stats.accuracy===null?"—":stats.accuracy+"%"}</strong><span>7 天正確率</span></div></div>
      <div class="card more-trend"><h4>每日練習輪次</h4><div class="more-bars">${stats.days.map(d=>`<div class="more-bar-col"><b>${d.count||""}</b><span class="more-bar" style="height:${Math.max(5,Math.round(d.count/max*90))}px"></span><small>${d.label}</small></div>`).join("")}</div></div>
      <div class="card more-wrong"><h4>最常寫錯</h4>${stats.topWrong.length?`<div class="more-wrong-list">${stats.topWrong.map(w=>`<span>${homeEscape(w.text)} <small>×${w.count}</small></span>`).join("")}</div>`:'<p class="muted">還沒有錯題記錄。</p>'}</div>
      <p class="muted more-note">題數與正確率由本次更新後的聽寫、筆順練習、趣味訓練及文章默寫記錄累計；舊趣味訓練成績也計入近 7 天。</p></section>
    <section class="more-content"><div class="home-heading"><h3>內容管理</h3></div>
      <div class="more-menu"><button id="moreLists"><span>📚</span><strong>我的詞庫</strong><small>${store.customLists.length} 本自建詞庫 · 管理和切換</small></button>
      <button id="moreArticles"><span>📄</span><strong>文章</strong><small>${store.articles.length} 篇 · 匯入和管理課文</small></button>
      <button id="moreWrongs"><span>⭐</span><strong>錯題本</strong><small>${store.wrongbook.length} 條記錄 · 查看與複習</small></button></div></section>`;
  $("#moreLists").onclick=()=>setTab("lists");
  $("#moreArticles").onclick=()=>setTab("article");
  $("#moreWrongs").onclick=()=>setTab("wrong");
}
