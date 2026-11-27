"use strict";
/* ================= 趣味訓練 ================= */
const TRAIN_CONFUSABLE=DB.confusables.zh.map(group=>group.words);
const TRAIN_FALLBACK_CHARS=["晴","睛","情","清","地","他","她","紅","花","語","好","明","休","林","森","未","末","土","士","己","已","巳","買","賣"];
let training=null, trainingTimer=null;
const trainShuffle=items=>{
  const a=[...items];
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
};
function stopTraining(){ clearInterval(trainingTimer); trainingTimer=null; training=null; }
function trainingPool(type){
  const list=allLists()[type==="zh"?store.activeZh:store.activeEn];
  return list&&list.type===type?listItems(list).map(x=>x.text):[];
}
function trainingChars(){
  const own=trainingPool("zh").flatMap(x=>[...x]).filter(isCJK);
  const wrong=store.wrongbook.filter(w=>w.type==="zh").flatMap(w=>[...w.correct]).filter(isCJK);
  return [...new Set([...own,...wrong])];
}
function pickTrainingTarget(candidates,used){
  const unused=[...new Set(candidates)].filter(x=>!used.has(x));
  if(!unused.length)return null;
  const recent=new Set(Array.isArray(store.trainingRecentTargets)?store.trainingRecentTargets:[]);
  const fresh=unused.filter(x=>!recent.has(x));
  return trainShuffle(fresh.length?fresh:unused)[0];
}
function pickTrainingChar(predicate,used){
  const own=[...new Set(trainingPool("zh").flatMap(x=>[...x]).filter(isCJK))].filter(predicate);
  return pickTrainingTarget(own,used)||pickTrainingTarget(trainingChars().filter(predicate),used)||
    pickTrainingTarget(TRAIN_FALLBACK_CHARS.filter(predicate),used);
}
function trainingDistractors(target){
  const group=TRAIN_CONFUSABLE.find(items=>items.includes(target))||[];
  const parts=partsOf(target)||[];
  const pool=trainingChars().filter(c=>c!==target);
  const related=pool.filter(c=>(partsOf(c)||[]).some(p=>parts.includes(p)));
  return [...new Set([...trainShuffle(group.filter(c=>c!==target)),...trainShuffle(related),
    ...trainShuffle(pool),...trainShuffle(TRAIN_FALLBACK_CHARS.filter(c=>c!==target))])];
}
function recordTraining(mode,correct,total){
  if(!Array.isArray(store.trainingHistory)) store.trainingHistory=[];
  store.trainingHistory.unshift({mode,correct,total,ts:Date.now(),logged:true});
  store.trainingHistory.length=Math.min(store.trainingHistory.length,100);
  saveStore();
}
function renderTraining(){
  if(training){ renderTrainingQuestion(); return; }
  const cards=[
    ["daily","🌟","每日訓練","五種玩法各練一輪，約五分鐘"],
    ["search","🔎","找字大搜索","在相似字中找出目標字"],
    ["sound","🔊","聽音找字","聽粵語或英語，選出正確字詞"],
    ["parts","🧩","部件拼字","用偏旁部件拼出繁體字"],
    ["confusable","🪞","易混字辨形","繁體形近字與英文易混詞"],
    ["stroke","✍️","筆順描寫","在田字格中按筆順寫字"]
  ];
  const hist=Array.isArray(store.trainingHistory)?store.trainingHistory.slice(0,5):[];
  main.innerHTML=`<div class="card"><h2>🎮 趣味訓練</h2><p class="muted">一般訓練優先選目前詞庫的字；易混字辨形使用專用詞庫，並優先練目前詞庫中匹配的字詞。</p>
    <div class="training-menu">${cards.map(([id,icon,title,desc])=>`<button class="training-card" data-training="${id}"><span class="training-icon">${icon}</span><span><strong>${title}</strong><small>${desc}</small></span></button>`).join("")}</div></div>
    <div class="card"><h3>最近訓練</h3>${hist.length?hist.map(h=>`<div class="training-history">${new Date(h.ts).toLocaleDateString("zh-HK")} · ${trainingModeName(h.mode)} · ${h.correct}/${h.total}</div>`).join(""):'<p class="muted">完成一輪訓練後，成績會顯示在這裏。</p>'}</div>`;
  main.querySelectorAll("[data-training]").forEach(b=>b.onclick=()=>b.dataset.training==="confusable"?renderConfusablePicker():startTraining(b.dataset.training));
}
function renderConfusablePicker(){
  const ownZh=new Set(trainingPool("zh").flatMap(word=>[...word]));
  const ownEn=new Set(trainingPool("en").map(word=>word.toLowerCase()));
  const zhMatches=new Set(DB.confusables.zh.flatMap(group=>group.words.filter(word=>ownZh.has(word)))).size;
  const enMatches=new Set(DB.confusables.en.flatMap(group=>group.words.filter(word=>ownEn.has(word)))).size;
  main.innerHTML=`<div class="card fade-in"><button class="mini-btn" id="confusableBack">← 返回訓練</button>
    <h2>🪞 易混字辨形</h2><p class="muted">選擇要練的語言。優先從目前詞庫挑字詞，再用易混字詞庫補足題目。</p>
    <div class="training-menu confusable-picker"><button class="training-card" data-confusable-lang="zh"><span class="training-icon">📗</span>
      <span><strong>繁體形近字</strong><small>${DB.confusables.zh.length} 組 · 目前詞庫匹配 ${zhMatches} 字</small></span></button>
      <button class="training-card" data-confusable-lang="en"><span class="training-icon">📘</span>
      <span><strong>英文易混詞</strong><small>${DB.confusables.en.length} 組 · 目前詞庫匹配 ${enMatches} 詞</small></span></button></div></div>`;
  $("#confusableBack").onclick=renderTraining;
  main.querySelectorAll("[data-confusable-lang]").forEach(b=>b.onclick=()=>startTraining("confusable",b.dataset.confusableLang));
}
function trainingModeName(mode){ return ({daily:"每日訓練",search:"找字大搜索",sound:"聽音找字",parts:"部件拼字",confusable:"易混字辨形",stroke:"筆順描寫"})[mode]||mode; }
function startTraining(mode,confusableLang){
  stopTraining();
  const daily=mode==="daily";
  training={mode,confusableLang:confusableLang||store.learnLang,rounds:daily?["search","sound","parts","confusable","stroke"]:Array(5).fill(mode),idx:0,correct:0,question:null,answered:false,seenTargets:new Set(),id:"training:"+Date.now()+":"+Math.random()};
  nextTrainingQuestion();
}
function makeTrainingQuestion(mode,used=new Set()){
  if(mode==="search"){
    const target=pickTrainingChar(()=>true,used);
    if(!target)return null;
    const distractors=trainingDistractors(target);
    const cells=trainShuffle(Array.from({length:20},(_,i)=>i<4?target:trainShuffle(distractors.slice(0,4))[0]));
    return {mode,target,cells,found:[],mistakes:0,seconds:30};
  }
  if(mode==="sound"){
    const zh=trainingChars(), en=[...new Set(trainingPool("en").filter(x=>/^[a-z'-]+$/i.test(x)))];
    const useEn=store.learnLang==="en"&&en.length>=4&&en.some(x=>!used.has(x));
    const pool=useEn?en:[...new Set([...zh,...TRAIN_FALLBACK_CHARS])];
    const target=useEn?pickTrainingTarget(en,used):pickTrainingChar(()=>true,used);
    if(!target)return null;
    const choices=trainShuffle([target,...trainShuffle(pool.filter(x=>x!==target)).slice(0,3)]);
    if(choices.length<4)return null;
    return {mode,target,choices,type:useEn?"en":"zh"};
  }
  if(mode==="parts"){
    const target=pickTrainingChar(c=>{const p=partsOf(c);return p&&p.length>=2&&p.length<=3&&p.every(x=>[...x].length<=2);},used);
    if(!target)return null;
    const parts=partsOf(target);
    return {mode,target,parts,tiles:trainShuffle(parts.map((text,i)=>({text,id:i}))),selected:[]};
  }
  if(mode==="confusable"){
    const lang=training?.confusableLang==="en"?"en":"zh";
    const entries=DB.confusables[lang].flatMap(group=>group.words.map(target=>({target,group})));
    const active=new Set(lang==="en"?trainingPool("en").map(word=>word.toLowerCase()):trainingPool("zh").flatMap(word=>[...word]));
    const target=pickTrainingTarget(entries.filter(entry=>active.has(entry.target)).map(entry=>entry.target),used)||
      pickTrainingTarget(entries.map(entry=>entry.target),used);
    if(!target)return null;
    const group=entries.find(entry=>entry.target===target).group;
    return {mode,target,choices:trainShuffle(group.words),type:lang,hint:group.hint};
  }
  const target=pickTrainingChar(()=>true,used);
  return target?{mode,target}:null;
}
function nextTrainingQuestion(){
  clearInterval(trainingTimer); trainingTimer=null;
  if(!training) return;
  if(training.idx>=training.rounds.length){ finishTraining(); return; }
  const mode=training.rounds[training.idx];
  training.question=makeTrainingQuestion(mode,training.seenTargets); training.answered=false;
  if(!training.question){ training.idx++; nextTrainingQuestion(); return; }
  training.seenTargets.add(training.question.target);
  const recent=Array.isArray(store.trainingRecentTargets)?store.trainingRecentTargets:[];
  store.trainingRecentTargets=[training.question.target,...recent.filter(x=>x!==training.question.target)].slice(0,20);
  saveStore();
  renderTrainingQuestion();
}
function trainingShell(title,body){
  main.innerHTML=`<div class="card training-game"><div class="row"><button class="mini-btn" id="trainExit">結束</button><span class="grow"></span><span class="muted">${training.idx+1} / ${training.rounds.length}</span></div>
    <div class="progress"><div class="bar" style="width:${training.idx/training.rounds.length*100}%"></div></div><h2>${title}</h2>${body}<div id="trainFeedback" aria-live="polite"></div></div>`;
  $("#trainExit").onclick=()=>{ stopTraining(); renderTraining(); };
}
function renderTrainingQuestion(){
  const q=training.question; if(!q) return;
  if(q.mode==="search"){
    trainingShell("🔎 找字大搜索",`<p>找出全部「<strong class="training-target">${q.target}</strong>」 <span id="trainCount">0 / 4</span> · <span id="trainTime">${q.seconds} 秒</span></p>
      <div class="training-grid">${q.cells.map((c,i)=>`<button data-cell="${i}" aria-label="第 ${i+1} 格：${c}">${c}</button>`).join("")}</div>`);
    main.querySelectorAll("[data-cell]").forEach(b=>b.onclick=()=>{
      if(training.answered||b.disabled) return;
      const i=Number(b.dataset.cell);
      if(q.cells[i]===q.target){ b.disabled=true;b.classList.add("found");q.found.push(i);$("#trainCount").textContent=`${q.found.length} / 4`;if(q.found.length===4) answerTraining(q.mistakes===0); }
      else { q.mistakes++;b.classList.add("mistake"); setTimeout(()=>b.classList.remove("mistake"),500); }
    });
    trainingTimer=setInterval(()=>{if(!training||training.answered)return; q.seconds--;const label=$("#trainTime");if(label)label.textContent=q.seconds+" 秒";if(q.seconds<=0)answerTraining(false);},1000);
  }else if(q.mode==="sound"||q.mode==="confusable"){
    const sound=q.mode==="sound";
    trainingShell(sound?"🔊 聽音找字":"🪞 易混字辨形",`<p>${sound?"聽一聽，選出正確的字詞。":"找出與上方完全相同的字或單詞。"}</p>
      ${sound?'<button class="btn primary" id="trainSpeak">🔊 再聽一次</button>':`<div class="training-target ${q.type==="en"?"en":""}">${q.target}</div>`}
      <div class="training-choices ${q.type==="en"?"en":""}">${q.choices.map((c,i)=>`<button class="btn" data-choice="${i}">${c}</button>`).join("")}</div>`);
    if(sound){$("#trainSpeak").onclick=()=>speak(q.target,q.type);speak(q.target,q.type);}
    main.querySelectorAll("[data-choice]").forEach(b=>b.onclick=()=>answerTraining(q.choices[Number(b.dataset.choice)]===q.target));
  }else if(q.mode==="parts"){
    trainingShell("🧩 部件拼字",`<p>依照順序選部件，拼出繁體字：</p><div class="training-target">${q.target}</div>
      <div class="training-slots" id="trainSlots">${q.parts.map(()=>'<span>？</span>').join("")}</div>
      <div class="training-choices">${q.tiles.map(t=>`<button class="btn" data-part="${t.id}">${t.text}</button>`).join("")}</div><button class="btn ghost" id="trainUndo">重選</button>`);
    main.querySelectorAll("[data-part]").forEach(b=>b.onclick=()=>{
      if(training.answered)return;
      q.selected.push({id:Number(b.dataset.part),text:b.textContent});b.disabled=true;
      $("#trainSlots").querySelectorAll("span").forEach((s,i)=>s.textContent=q.selected[i]?.text||"？");
      if(q.selected.length===q.parts.length)answerTraining(q.selected.every((x,i)=>x.text===q.parts[i]));
    });
    $("#trainUndo").onclick=()=>{q.selected=[];main.querySelectorAll("[data-part]").forEach(b=>b.disabled=false);$("#trainSlots").querySelectorAll("span").forEach(s=>s.textContent="？");};
  }else{
    trainingShell("✍️ 筆順描寫",`<p>按筆順描寫「${q.target}」。寫錯時可再試。</p><div class="tianzige big-grid" id="trainWriter"></div>
      <div class="row" style="justify-content:center;margin-top:14px"><button class="btn" id="trainHint">看筆順</button><button class="btn ghost" id="trainSkip">跳過</button></div>`);
    const writer=hanziInto($("#trainWriter"),q.target,210);
    if(writer&&typeof writer.quiz==="function"){
      const complete=data=>answerTraining(data.totalMistakes<=2);
      writer.quiz({onComplete:complete});
      $("#trainHint").onclick=()=>{writer.cancelQuiz();writer.animateCharacter({onComplete:()=>writer.quiz({onComplete:complete})});};
    }else {$("#trainHint").disabled=true;$("#trainFeedback").textContent="此字的筆順資料暫不可用，可以跳過。";}
    $("#trainSkip").onclick=()=>answerTraining(false);
  }
}
function answerTraining(ok){
  if(!training||training.answered)return;
  training.answered=true;clearInterval(trainingTimer);trainingTimer=null;
  const q=training.question;
  if(ok){training.correct++;markRight(getItem(q.target,q.type||"zh"));}
  else {const type=q.type||"zh";markWrong(getItem(q.target,type));}
  recordActivity("趣味訓練",ok,training.id,q.target);
  const feedback=$("#trainFeedback");
  feedback.innerHTML=`<p class="${ok?"training-ok":"training-bad"}">${ok?"答對了！🎉":q.mode==="search"&&q.mistakes?`找齊了，但點錯 ${q.mistakes} 次；再練習一下：${q.target}`:`再練習一下：${q.target}`}</p>
    ${q.hint?`<p class="training-hint">🔍 ${q.hint}</p>`:""}<button class="btn primary" id="trainNext">下一題</button>`;
  $("#trainNext").onclick=()=>{training.idx++;nextTrainingQuestion();};
}
function finishTraining(){
  const s=training;stopTraining();recordTraining(s.mode,s.correct,s.rounds.length);
  main.innerHTML=`<div class="card training-game"><div class="result-face">🌟</div><h2>訓練完成</h2><p>答對 ${s.correct} / ${s.rounds.length} 題</p>
    <div class="row" style="justify-content:center;margin-top:18px"><button class="btn primary" id="trainContinue">繼續訓練</button>
      <button class="btn" id="trainHome">返回訓練中心</button></div></div>`;
  $("#trainContinue").onclick=()=>startTraining(s.mode,s.confusableLang);
  $("#trainHome").onclick=renderTraining;
}
