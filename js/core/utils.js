"use strict";
/* ================= 工具 ================= */
const $ = s => document.querySelector(s);
let toastTimer=null;
function toast(msg){
  let t=$(".toast"); if(!t){ t=document.createElement("div"); t.className="toast"; document.body.appendChild(t); }
  t.textContent=msg; clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.remove(),2200);
}
function el(html){ const d=document.createElement("div"); d.innerHTML=html.trim(); return d.firstElementChild; }

