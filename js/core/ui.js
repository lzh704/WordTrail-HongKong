"use strict";
/* ================= 頁面框架 ================= */
const main = $("#main");
let currentTab="home", learnQueue=[], learnIdx=0, charDetailIdx=0, currentWriter=null, session=null, artSession=null;

function setTab(t){ if(currentTab==="training"&&t!=="training") stopTraining(); currentTab=t; const active=({learn:"home",test:"home",article:"more"})[t]||t; document.querySelectorAll(".bottom-nav button").forEach(b=>b.classList.toggle("on",b.dataset.tab===active)); render(); window.scrollTo&&window.scrollTo(0,0); }
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
function toggleSlow(){ store.slow=!store.slow; $("#btnSlow").classList.toggle("on",store.slow); saveStore(); toast(store.slow?"已放慢語速 🐢":"恢復正常語速"); if(currentTab==="more") renderMore(); }
function toggleFont(){ store.bigFont=!store.bigFont; $("#btnFont").classList.toggle("on",store.bigFont);document.documentElement.style.setProperty("--big",store.bigFont?1.22:1); saveStore(); if(currentTab==="more") renderMore(); }
$("#btnSlow").onclick=toggleSlow;
$("#btnFont").onclick=toggleFont;
document.documentElement.style.setProperty("--big",store.bigFont?1.22:1);
if(store.slow) $("#btnSlow").classList.add("on");

function starsOf(it){ const l=it.level||0; return "★".repeat(l)+"☆".repeat(5-l); }

/* 詞庫快速切換 chips */
function listChipsHtml(type){
  const ids = type==="zh" ? Object.keys(DB.zhLists).concat(store.customLists.filter(c=>c.type==="zh").map(c=>c.id))
                          : Object.keys(DB.enLists).concat(store.customLists.filter(c=>c.type==="en").map(c=>c.id));
  const active = type==="zh" ? store.activeZh : store.activeEn;
  return ids.map(id=>{
    const L=allLists()[id]; if(!L) return "";
    return `<span class="chip ${active===id?"on":""}" data-lspick="${type}:${id}">${L.name}</span>`;
  }).join("");
}
function bindListChips(scope){
  scope.querySelectorAll("[data-lspick]").forEach(ch=>{
    ch.onclick = ()=>{
      const [type,id]=ch.dataset.lspick.split(":");
      if(type==="zh") store.activeZh=id; else store.activeEn=id;
      saveStore();
      if(currentTab==="lists") renderLists();
      else if(currentTab==="learn"){ initLearnQueue(); renderLearn(); }
      else if(currentTab==="test") renderTest();
      toast("已切換詞庫 ✅");
    };
  });
}

