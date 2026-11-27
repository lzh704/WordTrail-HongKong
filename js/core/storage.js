"use strict";
/* ================= 存儲 ================= */
const LS_KEY = "wb_dictation_v2";
const store = {
  items:{}, customLists:[], articles:[], wrongbook:[], archivedWrongbook:[], wrongProgress:{},
  activeZh:"p1chars", activeEn:"p1", learnLang:"zh",
  bigFont:false, slow:false,
  trainingHistory:[],
  trainingRecentTargets:[],
  activityLog:[],
};
function loadStore(){ try{ Object.assign(store, JSON.parse(localStorage.getItem(LS_KEY)||"{}")); }catch(e){} }
function saveStore(){
  try{
    localStorage.setItem(LS_KEY, JSON.stringify(store));
    const notice=document.querySelector("#storageErrorNotice");if(notice)notice.remove();
    return true;
  }catch(e){
    let notice=document.querySelector("#storageErrorNotice");
    if(!notice){
      notice=document.createElement("div");notice.id="storageErrorNotice";
      notice.style.cssText="position:fixed;z-index:9999;left:12px;right:12px;bottom:80px;padding:14px 18px;background:#8b2424;color:white;border-radius:12px;box-shadow:0 4px 18px #0004;font-weight:700";
      document.body.appendChild(notice);
    }
    notice.textContent="本機儲存失敗，這次修改可能會在重新開啟後消失。請檢查瀏覽器儲存空間，暫時不要關閉頁面。";
    console.error("Local storage save failed",e);
    return false;
  }
}
loadStore();
function recordActivity(source,ok,sessionId,text){
  if(!Array.isArray(store.activityLog))store.activityLog=[];
  store.activityLog.unshift({source,ok:!!ok,sessionId:sessionId||source+":"+Date.now(),text:String(text||""),ts:Date.now()});
  store.activityLog.length=Math.min(store.activityLog.length,3000);
  saveStore();
}

const DAY = 86400000;
const LEVEL_GAP = [0.1, 1, 2, 4, 7, 15];
function itemKey(type,text){ return type+":"+text; }
function getItem(text,type,payload){
  const k = itemKey(type,text);
  if(!store.items[k]) store.items[k] = {text,type,list:"",level:0,due:0,wrong:0,right:0,...(payload||{})};
  const it = store.items[k];
  if(payload){ for(const p in payload) if(it[p]===undefined) it[p]=payload[p]; }
  return it;
}
function markRight(it){ it.right++; it.level=Math.min((it.level||0)+1,5); it.due=Date.now()+LEVEL_GAP[it.level]*DAY; saveStore(); }
function markWrong(it){ it.wrong++; it.level=0; it.due=Date.now()+0.1*DAY; saveStore(); }
function masteryOf(it){ if((it.level||0)>=4) return "done"; if((it.level||0)>0) return "learning"; return "new"; }
function allLists(){ const L={}; for(const id in DB.zhLists) L[id]=DB.zhLists[id]; for(const id in DB.enLists) L[id]=DB.enLists[id]; for(const cl of store.customLists) L[cl.id]=cl; return L; }
function ensureActiveLists(){
  const lists=allLists();let changed=false;
  if(!lists[store.activeZh]||lists[store.activeZh].type!=="zh"){store.activeZh="p1chars";changed=true;}
  if(!lists[store.activeEn]||lists[store.activeEn].type!=="en"){store.activeEn="p1";changed=true;}
  if(changed)saveStore();
}
ensureActiveLists();
function listItems(list){
  const arr=[];
  for(const raw of list.items){
    if(list.type==="zh"){
      const text = Array.isArray(raw)? raw[0] : raw;
      arr.push({it:getItem(text,"zh",{list:list.name}), text});
    }else{
      let text,meaning,pattern;
      if(Array.isArray(raw)){ text=raw[0]; meaning=raw[1]; pattern=raw[2]||null; } else text=raw;
      arr.push({it:getItem(text,"en",{list:list.name,meaning:meaning||null,pattern:pattern||null}), text, meaning, pattern});
    }
  }
  return arr;
}
function isCJK(s){ return /[\u4e00-\u9fff\u3400-\u4dbf]/.test(s); }
function isZhStr(s){ return [...s].some(isCJK); }

