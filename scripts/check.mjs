import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(resolve(root,p),'utf8');
const original=read('reference/original.html');
const split=read('index.html');
const built=read('dist/index.html');
function scripts(html) {
  return [...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)].flatMap(([,src,body])=>src?.startsWith('https://')?[]:[src?read(src):body]);
}
const origCode=scripts(original), splitCode=scripts(split), builtCode=scripts(built);
const normalize=s=>s.trim().replace(/^"use strict";\s*/, '').trim();
const splitSections=splitCode.slice(7).map(normalize);
const originalSections=normalize(origCode[1]).split(/(?=^\/\* ================= )/m).map(s=>s.trim());
const oldSections=splitSections.filter(s=>!s.startsWith('// 易混字辨形專用詞庫')&&!s.startsWith('/* ================= 趣味訓練')&&!s.startsWith('/* ================= 錯題練習紙 PDF')&&!s.startsWith('/* ================= 首頁與我的'));
assert.equal(oldSections.length,originalSections.length);
for(let i=0;i<oldSections.length;i++){
  // 聽寫選題及 OCR 流程已刻意改善；其他重構模組仍需與原版保持一致。
  if(oldSections[i].startsWith('/* ================= 聽寫')||
     oldSections[i].startsWith('/* ================= 田字格 / 筆順')||
     oldSections[i].startsWith('/* ================= OCR')||
     oldSections[i].startsWith('/* ================= 詞庫頁')||
     oldSections[i].startsWith('/* ================= 文章默寫')||
     oldSections[i].startsWith('/* ================= 存儲')||
     oldSections[i].startsWith('/* ================= 頁面框架')||
     oldSections[i].startsWith('/* ================= 錯題本')||
     oldSections[i].startsWith('/* ================= 學一學')||
     oldSections[i].startsWith('/* ================= 生詞·錯題')||
     oldSections[i].startsWith('/* ================= 路由')) continue;
  assert.equal(oldSections[i],originalSections[i]);
}
assert.deepEqual(builtCode.map(s=>s.trim()),splitCode.map(s=>s.trim()));
const withoutCropCss=s=>s.replace(/\/\* OCR 圖片裁剪 \*\/[\s\S]*?(?=\/\* 生詞·錯題 \*\/)/,'')
  .replace(/\/\* 錯題本 \*\/[\s\S]*?(?=\/\* (?:列印|打印) \*\/)/,'')
  .replace(/\/\* 多字學習卡 \*\/[\s\S]*?(?=\.detail-grid\{)/,'')
  .replace(/\/\* 趣味訓練 \*\/[\s\S]*$/,'');
assert.equal(withoutCropCss(read('css/style.css')).trim(),original.match(/<style>([\s\S]*?)<\/style>/)[1].trim());
assert.equal(built.match(/<style>([\s\S]*?)<\/style>/)[1].trim(),read('css/style.css').trim());
const seed={customLists:[{id:'cz-test',name:'舊詞庫',type:'zh',items:['蝴蝶','聰明']}],activeZh:'cz-test',articles:[{id:'a-test',title:'舊文章',type:'zh',text:'今天晴天。'}],wrongbook:[],bigFont:true};
function run(code,checkDictationCount=false){
  const nodes=new Map();
  function make(){return {innerHTML:'',style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}},querySelectorAll(){return []},querySelector(){return make()},closest(){return null},addEventListener(){},setAttribute(){},focus(){},getContext(){return {measureText(t){return {width:t.length*12}}}},appendChild(){},prepend(){},remove(){}}}
  const document={querySelector(s){if(!nodes.has(s))nodes.set(s,make());return nodes.get(s)},querySelectorAll(){return []},documentElement:make(),body:make(),createElement:make};
  const map=new Map([['wb_dictation_v2',JSON.stringify(seed)]]);
  const context=vm.createContext({document,window:{},localStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},console:{...console,error:()=>{}},setTimeout:()=>0,clearTimeout:()=>{},setInterval:()=>0,clearInterval:()=>{}});
  for(const script of code)vm.runInContext(script,context);
  const evaluate=s=>vm.runInContext(s,context);
  const firstHtml=document.querySelector('#main').innerHTML;
  const db=evaluate('JSON.stringify({...Object.fromEntries(Object.entries(DB).filter(([key])=>key!=="confusables")),zhLists:Object.fromEntries(Object.entries(DB.zhLists).filter(([id])=>!id.startsWith("edbchars")))})');
  assert.equal(evaluate('store.customLists[0].name'),'舊詞庫');
  assert.equal(evaluate('store.articles[0].title'),'舊文章');
  assert.equal(evaluate('store.bigFont'),true);
  evaluate('const checkItem=getItem("蝴蝶","zh",{}); markRight(checkItem); addWrong("zh","蝴蝶","蝴碟","學一學筆順");');
  const saved=JSON.parse(map.get('wb_dictation_v2'));
  assert.equal(saved.items['zh:蝴蝶'].right,1); assert.equal(saved.wrongbook[0].correct,'蝴蝶');
  if(checkDictationCount){
    assert.equal(evaluate('Object.values(DB.zhLists).filter(x=>x.name.startsWith("教育局網上檢索字表")).reduce((n,x)=>n+x.items.length,0)'),3757);
    assert.equal(evaluate('DB.zhLists.edbchars16===undefined&&DB.zhLists.edbchars19===undefined'),true);
    evaluate('store.activeZh="edbchars16";ensureActiveLists()');
    assert.equal(evaluate('store.activeZh'), 'p1chars');
    assert.equal(evaluate('Object.values(DB.zhLists).filter(x=>x.name.startsWith("教育局網上檢索字表")).every(x=>x.items.every(ch=>[...ch].length===1&&isCJK(ch)))'),true);
    evaluate('store.articles.push({id:"unsafe",title:"<img src=x onerror=alert(1)>",type:"zh",text:"甲<img src=x onerror=alert(1)>。",ts:Date.now()});renderArticle()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("&lt;img")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("<img")'),false);
    evaluate('startArticleSession("unsafe")');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("<img")'),false);
    evaluate('store.articles=store.articles.filter(a=>a.id!=="unsafe");artSession=null');
    evaluate('learnQueue=[getItem("安全","zh",{list:"高頻詞·<img src=x>"})];learnIdx=0;renderLearn()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("<img")'),false);
    assert.equal(evaluate('articleEscape(`"<>&\'`)'), '&quot;&lt;&gt;&amp;&#39;');
    assert.equal(evaluate('makeTrainingQuestion("search").mistakes'),0);
    evaluate('const workingSetItem=localStorage.setItem;localStorage.setItem=()=>{throw Error("quota")};');
    assert.equal(evaluate('saveStore()'),false);
    evaluate('localStorage.setItem=workingSetItem');
    assert.equal(evaluate('saveStore()'),true);
    evaluate('const gateItem=getItem("關卡字","zh",{}); addWrong("zh","關卡字",null,"學一學手寫");');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),0);
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").dueAt'),evaluate('wrongReviewDate(Date.now(),1)'));
    evaluate('recordWrongReviewResult(gateItem,true)');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),0);
    evaluate('markRight(gateItem);markWrong(gateItem)');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),0);
    evaluate('wrongProgressFor("zh","關卡字").dueAt=Date.now()-1;recordWrongReviewResult(gateItem,true)');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),1);
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").dueAt'),evaluate('wrongReviewDate(Date.now(),3)'));
    evaluate('recordWrongReviewResult(gateItem,true)');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),1);
    evaluate('wrongProgressFor("zh","關卡字").dueAt=Date.now()-1;recordWrongReviewResult(gateItem,true)');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),2);
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").dueAt'),evaluate('wrongReviewDate(Date.now(),7)'));
    evaluate('wrongProgressFor("zh","關卡字").dueAt=Date.now()-1;recordWrongReviewResult(gateItem,true)');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),3);
    assert.equal(evaluate('reviewWrongItems().some(it=>it.text==="關卡字")'),false);
    evaluate('markWrong(gateItem)');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),3);
    evaluate('recordDictationWrong(gateItem,"關卡")');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),3);
    evaluate('recordWrongReviewResult(gateItem,false)');
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").stage'),0);
    assert.equal(evaluate('wrongProgressFor("zh","關卡字").dueAt'),evaluate('wrongReviewDate(Date.now(),1)'));
    evaluate('startWrongReview([gateItem],"check-gate")');
    assert.equal(evaluate('session.wrongReview'),true);
    evaluate('markWrong(getItem("課文詞","zh",{})); addWrong("zh","課文詞",null,"學一學筆順")');
    assert.equal(evaluate('store.items["zh:課文詞"].wrong'),1);
    evaluate('store.items["zh:課文詞"].due=Date.now()-1');
    assert.equal(evaluate('reviewDueItems().some(it=>it.text==="課文詞")'),true);
    assert.equal(evaluate('reviewWrongItems().some(it=>it.text==="課文詞")'),true);
    evaluate('addWrong("zh","課文詞","課文司","學一學筆順"); renderWrong()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("開始今天錯題複習")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("開始未掌握錯題複習")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("btn primary wrong-section-action")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.match(/data-wretry=/g).length'),3);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("未掌握")'),true);
    evaluate('wrongViewFilter="reviewing";renderWrong()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("課文詞")'),false);
    evaluate('wrongProgressFor("zh","課文詞").dueAt=Date.now()-1;renderWrong()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("課文詞")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("關卡字")'),false);
    evaluate('wrongViewFilter="all";renderWrong()');
    evaluate('addWrong("en","pear","par","聽寫");wrongViewLang="en";renderWrong()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("pear")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("課文詞")'),false);
    assert.equal(evaluate('wrongbookUniqueRecords(40,"en").every(w=>w.type==="en")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.match(/data-wlang="en" class="on"/) !== null'),true);
    evaluate('wrongProgressFor("en","pear").dueAt=Date.now()-1;renderWrong();document.querySelector("#btnReviewDue").onclick()');
    assert.equal(evaluate('session.queue.every(it=>it.type==="en")'),true);
    evaluate('session=null;wrongViewLang="zh";renderWrong()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("課文詞")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("pear")'),false);
    evaluate('renderWrongAdd(); document.querySelector("#wrongAddLang").value="zh"; document.querySelector("#wrongAddText").value="溫、善良"; document.querySelector("#wrongAddSave").onclick()');
    assert.equal(evaluate('store.wrongbook.some(w=>w.correct==="溫"&&w.source==="手動加入")'),true);
    assert.equal(evaluate('store.wrongbook.some(w=>w.correct==="善良"&&w.source==="手動加入")'),true);
    evaluate('const wrongBefore=store.wrongbook.length; addWrong("zh","訓練字",null,"趣味訓練"); recordDictationWrong(getItem("聽寫字","zh",{}),"聽錯字"); addWrong("zh","文章字",null,"文章默寫")');
    assert.equal(evaluate('store.wrongbook.length'),evaluate('wrongBefore+1'));
    assert.equal(evaluate('store.wrongbook.some(w=>w.correct==="聽寫字"&&w.typed==="聽錯字"&&w.source==="聽寫")'),true);
    assert.equal(evaluate('wrongProgressFor("zh","聽寫字").stage'),0);
    evaluate('store.archivedWrongbook.push({k:"en:apple:aple",type:"en",correct:"apple",typed:"aple",source:"聽寫",ts:Date.now()-DAY,count:1});archiveOtherWrongRecords()');
    assert.equal(evaluate('store.wrongbook.some(w=>w.correct==="apple"&&w.source==="聽寫")'),true);
    assert.equal(evaluate('store.archivedWrongbook.some(w=>w.correct==="apple")'),false);
    evaluate('store.wrongbook.push({k:"zh:舊錯:",type:"zh",correct:"舊錯",source:"趣味訓練",count:1});archiveOtherWrongRecords()');
    assert.equal(evaluate('store.wrongbook.some(w=>w.correct==="舊錯")'),false);
    assert.equal(evaluate('store.archivedWrongbook.some(w=>w.correct==="舊錯")'),true);
    evaluate('const beforeTraining=store.wrongbook.length; training={question:{target:"未",type:"zh"},answered:false,correct:0,id:"check",rounds:["search"],idx:0}; answerTraining(false); stopTraining()');
    assert.equal(evaluate('store.wrongbook.length'),evaluate('beforeTraining'));
    evaluate(`store.customLists.push({id:'cz-many',name:'題數測試',type:'zh',items:Array.from({length:20},(_,i)=>'字'+i)});
      store.activeZh='cz-many'; store.learnLang='zh'; startSession(8);`);
    assert.equal(evaluate('session.queue.length'),8);
    evaluate('const savedRandom=Math.random; Math.random=()=>0; initLearnQueue(); const learnOrderA=learnQueue.map(it=>it.text).join(","); Math.random=()=>0.999; initLearnQueue(); const learnOrderB=learnQueue.map(it=>it.text).join(","); Math.random=savedRandom;');
    assert.equal(evaluate('learnOrderA!==learnOrderB'),true);
    assert.equal(evaluate('new Set(learnQueue.map(it=>it.text)).size'),20);
    assert.equal(evaluate('learnQueue.length'),20);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("btnHandwrite")'),true);
    evaluate('session={queue:[getItem("蝴蝶","zh",{})],idx:0,right:0,wrong:0,results:[],id:"write-check"}; renderTest(); document.querySelector("#btnHandwrite").onclick()');
    assert.equal(evaluate('document.querySelector("#zhWritingArea").innerHTML.match(/class="tianzige zh-write-grid"/g).length'),2);
    evaluate('document.querySelector("#zhWriteReveal").onclick()');
    assert.equal(evaluate('document.querySelector("#zhDetail").innerHTML.match(/class="tianzige zh-answer-grid"/g).length'),2);
    evaluate('learnQueue=[getItem("蝴蝶","zh",{})];learnIdx=0;renderLearn()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.match(/class="tianzige learn-char-writing-grid"/g).length'),2);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.match(/class="learn-char-explain"/g).length'),2);
    assert.equal(evaluate('document.querySelector("#learnHint-0").textContent.includes("蝴")'),true);
    assert.equal(evaluate('document.querySelector("#learnHint-1").textContent.includes("蝶")'),true);
    evaluate('document.querySelector("#btnAddLearnWrong").onclick()');
    assert.equal(evaluate('store.wrongbook.some(w=>w.type==="zh"&&w.correct==="蝴蝶"&&w.source==="學一學筆順")'),true);
    evaluate('globalThis.HanziWriter={create:()=>({quiz:options=>{globalThis.chineseQuizCallbacks=options;},animateCharacter(){}})};learnQueue=[getItem("聰明","zh",{})];learnIdx=0;renderLearn();document.querySelector("#learnQuiz-0").onclick();chineseQuizCallbacks.onMistake({totalMistakes:2});');
    assert.equal(evaluate('store.wrongbook.some(w=>w.type==="zh"&&w.correct==="聰明")'),true);
    assert.equal(evaluate('store.wrongbook.filter(w=>w.type==="zh"&&w.correct==="聰明").length'),1);
    evaluate('chineseQuizCallbacks.onComplete({totalMistakes:2});delete globalThis.HanziWriter;');
    assert.equal(evaluate('store.wrongbook.filter(w=>w.type==="zh"&&w.correct==="聰明").length'),1);
    evaluate('learnQueue=[getItem("apple","en",{meaning:"蘋果"})];learnIdx=0;store.learnLang="en";renderLearn()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("enHandCanvas")'),true);
    assert.equal(evaluate('normalizeHandwrittenEnglish(" A p p l e! ")'), 'apple');
    evaluate('session={queue:[getItem("pear","en",{meaning:"梨"})],idx:0,right:0,wrong:0,results:[],id:"hand-dictation-check"};renderTest()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("enModeHand")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.match(/id="enWritingArea" class="en-hand-section"/) !== null'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.match(/id="enTypingArea" class="hidden"/) !== null'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.match(/id="enModeHand" aria-pressed="true"/) !== null'),true);
    assert.equal(evaluate('document.querySelector("#enHandResult").innerHTML.includes("正確拼寫")'),false);
    evaluate('document.querySelector("#enHandRecognized").value="par";document.querySelector("#enHandConfirm").onclick()');
    assert.equal(evaluate('session.wrong'),1);
    assert.equal(evaluate('session.results[0].mode'), 'hand');
    assert.equal(evaluate('store.wrongbook.some(w=>w.correct==="pear"&&w.typed==="par"&&w.source==="聽寫")'),true);
    assert.equal(evaluate('document.querySelector("#enCorrect").textContent'), 'pear');
    evaluate('store.learnLang="zh"');
    assert.equal(evaluate('spellingDiff("apple","aple").some(x=>x.kind==="missing")'),true);
    assert.equal(evaluate('spellingDiff("apple","appple").some(x=>x.kind==="extra")'),true);
    assert.equal(evaluate('spellingDiff("apple","axple").some(x=>x.kind==="wrong")'),true);
    assert.equal(evaluate(`cleanOcrText('﻿繁體�\\r\\nEnglish','chi_tra')`),'繁體\nEnglish');
    assert.equal(evaluate('ocrImageScale(4000,3000)'),0.8);
    assert.equal(evaluate('ocrImageScale(800,600)'),1);
    assert.equal(evaluate(`formatOcrWordList('apple, 學校 banana.','en')`),'apple, banana');
    assert.equal(evaluate(`formatOcrWordList('1. 學校  2. 繁體','zh')`),'學校 繁體');
    assert.equal(evaluate('makeTrainingQuestion("search").cells.length'),20);
    assert.equal(evaluate('makeTrainingQuestion("search").target'), '字');
    assert.equal(evaluate('makeTrainingQuestion("sound").choices.length'),4);
    assert.equal(evaluate('makeTrainingQuestion("parts").parts.length>=2'),true);
    assert.equal(evaluate('DB.confusables.zh.length>=100'),true);
    assert.equal(evaluate('DB.confusables.en.length>=100'),true);
    assert.equal(evaluate('DB.confusables.zh.every(group=>group.hint&&group.words.length>=2&&group.words.every(word=>[...word].length===1&&isCJK(word)))'),true);
    assert.equal(evaluate('DB.confusables.en.every(group=>group.hint&&group.words.length>=2&&group.words.every(word=>/^[a-z]+$/.test(word)))'),true);
    evaluate('renderConfusablePicker()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("英文易混詞")'),true);
    evaluate('startTraining("confusable","en")');
    assert.equal(evaluate('training.question.type'), 'en');
    assert.equal(evaluate('training.question.choices.includes(training.question.target)'),true);
    assert.equal(evaluate('Boolean(training.question.hint)'),true);
    assert.equal(evaluate('DB.confusables.en.some(group=>training.question.choices.every(word=>group.words.includes(word)))'),true);
    evaluate('finishTraining()');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("trainContinue")'),true);
    evaluate('document.querySelector("#trainContinue").onclick()');
    assert.equal(evaluate('training.mode==="confusable"&&training.confusableLang==="en"'),true);
    evaluate('stopTraining()');
    evaluate('store.activeZh="p1chars"');
    assert.equal(evaluate('new Set(trainingPool("zh").flatMap(word=>[...word])).has(makeTrainingQuestion("confusable").target)'),true);
    evaluate('store.activeZh="cz-many"');
    for(const mode of ['search','sound','parts','confusable','stroke']){
      const seen=new Set();
      for(let i=0;i<5;i++){
        const q=evaluate(`makeTrainingQuestion(${JSON.stringify(mode)},new Set(${JSON.stringify([...seen])}))`);
        assert.equal(seen.has(q.target),false);
        seen.add(q.target);
      }
    }
    evaluate('document.querySelector("#homeZhList").onchange({target:{value:"p2chars"}})');
    assert.equal(evaluate('store.activeZh'),'p2chars');
    assert.equal(evaluate('homeOverview().zh.name'),evaluate('DB.zhLists.p2chars.name'));
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("開始學一學")'),true);
    assert.equal(evaluate('document.querySelector("#main").innerHTML.indexOf("開始學一學") < document.querySelector("#main").innerHTML.indexOf("正在使用的詞庫") && document.querySelector("#main").innerHTML.indexOf("正在使用的詞庫") < document.querySelector("#main").innerHTML.indexOf("想做甚麼？")'),true);
    evaluate('document.querySelector("#homeStart").onclick()');
    assert.equal(evaluate('currentTab'), 'learn');
    assert.equal(evaluate('parseListWords("學校，聰明 學校","zh").length'),2);
    assert.equal(evaluate('parseListWords("apple, banana, 學校","en").length'),2);
    evaluate('renderListDraft("zh","學校 聰明"); document.querySelector("#draftName").value="校本詞庫"; document.querySelector("#draftSave").onclick()');
    assert.equal(evaluate('store.customLists.at(-1).name'),'校本詞庫');
    assert.equal(evaluate('store.customLists.at(-1).items.length'),2);
    evaluate('renderListContents(store.customLists.at(-1).id)');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("學校")'),true);
    evaluate('renderListContents("p1")');
    assert.equal(evaluate('document.querySelector("#main").innerHTML.includes("貓")'),true);
    evaluate('recordActivity("聽寫",true,"test-session","蝴蝶")');
    assert.equal(evaluate('moreStats().todayCount>=1'),true);
    assert.equal(evaluate('moreStats().sessions>=1'),true);
  }
  return {db,firstHtml};
}
const baseline=run(origCode);
assert.equal(run(splitCode,true).db,baseline.db); assert.equal(run(builtCode,true).db,baseline.db);
const pdfContext=vm.createContext({TextEncoder,Blob,Uint8Array});
vm.runInContext(read('js/features/pdf-export.js'),pdfContext);
const samplePdf=vm.runInContext('pdfFromJpegs([new Uint8Array([255,216,255,217])])',pdfContext);
const sampleBytes=new Uint8Array(await samplePdf.arrayBuffer());
assert.equal(new TextDecoder().decode(sampleBytes.slice(0,8)),'%PDF-1.4');
assert.match(new TextDecoder().decode(sampleBytes.slice(-100)),/%%EOF$/);
console.log('PASS: article escaping, storage failure reporting, training mistakes, learning queue, wrongbook review, dictation, PDF structure; split and build match.');
