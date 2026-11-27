"use strict";
/* ================= 錯題本 ================= */
const LEARN_WRONG_SOURCES=new Set(["學一學筆順","學一學手寫","手寫練習","手動加入","聽寫"]);
function archiveOtherWrongRecords(){
  if(!Array.isArray(store.wrongbook))store.wrongbook=[];
  // 恢復舊版本因來源限制而封存的聽寫錯題。
  if(Array.isArray(store.archivedWrongbook)){
    const restored=store.archivedWrongbook.filter(w=>w.source==="聽寫"&&w.correct&&(w.type==="zh"||w.type==="en"));
    const keys=new Set(store.wrongbook.map(w=>w.k));
    for(const w of restored)if(!keys.has(w.k)){store.wrongbook.push(w);keys.add(w.k);}
    if(restored.length){store.archivedWrongbook=store.archivedWrongbook.filter(w=>!restored.includes(w));saveStore();}
  }
  const kept=store.wrongbook.filter(w=>LEARN_WRONG_SOURCES.has(w.source));
  if(kept.length===store.wrongbook.length)return;
  const archived=store.wrongbook.filter(w=>!LEARN_WRONG_SOURCES.has(w.source));
  store.archivedWrongbook=(Array.isArray(store.archivedWrongbook)?store.archivedWrongbook:[]).concat(archived);
  store.wrongbook=kept;
  saveStore();
}
archiveOtherWrongRecords();
// 錯題過關只由錯題複習更新，與聽寫、學一學及趣味訓練的 level 分開。
function wrongReviewDate(timestamp,days){
  const date=new Date(timestamp);
  date.setHours(0,0,0,0);
  date.setDate(date.getDate()+days);
  return date.getTime();
}
function wrongProgressFor(type,correct){
  if(!store.wrongProgress||typeof store.wrongProgress!=="object")store.wrongProgress={};
  const key=itemKey(type,correct);
  if(!store.wrongProgress[key]){
    const now=Date.now();
    const timestamps=store.wrongbook.filter(w=>w.type===type&&w.correct===correct)
      .map(w=>Number(w.ts)).filter(ts=>Number.isFinite(ts)&&ts>0&&ts<=now);
    const startedAt=timestamps.length?Math.min(...timestamps):now;
    store.wrongProgress[key]={stage:0,startedAt,dueAt:wrongReviewDate(startedAt,1)};
    saveStore();
  }
  return store.wrongProgress[key];
}
function recordWrongReviewResult(it,ok){
  const progress=wrongProgressFor(it.type,it.text),now=Date.now();
  if(!ok){
    progress.stage=0;progress.startedAt=now;progress.dueAt=wrongReviewDate(now,1);
  }else if(progress.stage<3&&now>=progress.dueAt){
    progress.stage++;
    progress.dueAt=progress.stage===3?0:
      Math.max(wrongReviewDate(progress.startedAt,progress.stage===1?3:7),
        wrongReviewDate(now,progress.stage===1?2:4));
  }
  saveStore();
  return progress;
}
function addWrong(type, correct, typed, source){
  if(!LEARN_WRONG_SOURCES.has(source))return;
  const k = type+":"+correct+":"+(typed||"");
  const exist = store.wrongbook.find(w=>w.k===k);
  if(exist){ exist.ts=Date.now(); exist.count=(exist.count||1)+1; }
  else store.wrongbook.unshift({k,type,correct,typed:typed||null,source:source||"",ts:Date.now(),count:1});
  if(store.wrongbook.length>300) store.wrongbook.length=300;
  wrongProgressFor(type,correct);
  saveStore();
}
function wrongbookUniqueRecords(limit=40,type=null){
  const seen=new Set(),records=[];
  for(const w of store.wrongbook){
    if(!w.correct||(type&&w.type!==type))continue;
    const key=itemKey(w.type,w.correct);
    if(seen.has(key))continue;
    seen.add(key);records.push(w);
    if(records.length>=limit)break;
  }
  return records;
}

