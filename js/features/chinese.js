"use strict";
/* ================= 田字格 / 筆順 ================= */
function hanziInto(container, char, size, opts){
  opts=opts||{};
  container.innerHTML = `<div class="hz"></div><div class="plain hidden">${char}</div>`;
  const hz = container.querySelector(".hz");
  const fallback = () => {
    if(!opts.hideFallback) container.querySelector(".plain").classList.remove("hidden");
    container.querySelector(".plain").style.fontSize = Math.floor(size*0.72)+"px";
    hz.classList.add("hidden");
  };
  if(typeof HanziWriter === "undefined"){ fallback(); return null; }
  try{
    return HanziWriter.create(hz, char, {
      width:size, height:size, padding:Math.floor(size*0.1),
      strokeColor:"#2B2B2B", radicalColor:opts.radical||"#3E8E5A",
      highlightColor:"#E8734A", outlineColor:"#E9DFC8",
      delayBetweenStrokes: store.slow?1200:220,
      strokeAnimationSpeed: store.slow?0.7:1,
      showOutline:opts.showOutline===undefined?true:opts.showOutline,
      showCharacter:opts.showCharacter===undefined?true:opts.showCharacter,
      onLoadCharDataError:opts.onLoadCharDataError,
      charDataLoader: (c,on,off)=>HanziWriter.loadCharacterData(c).then(d=>on(d)).catch(off),
    });
  }catch(e){ fallback(); return null; }
}
function partsOf(ch){ const c = DB.chaizi[ch]; return c && c.length>=2 ? c : null; }
function radicalName(c){ return DB.radicalNames[c] || (c.length===1?c+"":""); }
const PART_COLORS = ["#3B82C4","#E8890C","#3E8E5A","#8B5CF6","#D65A47"];
function partChipsHtml(parts, colorCls){
  let html = "";
  parts.forEach((p,i)=>{
    if(i>0) html += `<span class="plus">＋</span>`;
    html += `<span class="part-chip" style="color:${PART_COLORS[i%PART_COLORS.length]}">
      <span class="box ${colorCls||""}">${p}</span><span class="lbl">${radicalName(p)||"&nbsp;"}</span></span>`;
  });
  return html;
}
function renderParts(container, ch, highlightCls){
  const parts = partsOf(ch);
  if(!parts){
    const rn = DB.radicalNames[ch];
    container.innerHTML = `<div class="muted">${rn
      ? `「${ch}」本身就是部首字（${rn}），是獨體字——直接跟筆順寫幾遍最能記住 🙂`
      : "這個字暫無部件拆解，請直接看筆順動畫記憶 🙂"}</div>`;
    return null;
  }
  container.innerHTML = `<div class="parts">${partChipsHtml(parts, highlightCls)}
    <span class="plus">＝</span>
    <span class="part-chip" style="color:#2B2B2B">
      <span class="box" style="border-color:#2B2B2B">${ch}</span><span class="lbl">合起來</span></span></div>`;
  return parts;
}
function radicalFamily(ch){
  const parts = partsOf(ch);
  let r = null;
  if(parts && DB.radicalNames[parts[0]]) r = parts[0];
  else if(DB.radicalNames[ch]) r = ch;
  if(!r) return null;
  const fam = (DB.radicalChars[r]||[]).filter(c=>c!==ch).slice(0,10);
  return {radical:r, name:DB.radicalNames[r], fam};
}
function renderFamChips(container, ch, type){
  const fam = radicalFamily(ch);
  if(!fam || !fam.fam.length){ container.closest(".fam-wrap") && (container.closest(".fam-wrap").style.display="none"); return; }
  container.innerHTML = `<div class="muted" style="margin:6px 0 4px">🌱 同${fam.name}的字群（點一下就能學）</div>
    <div class="chips">${fam.fam.map(c=>`<span class="fam-chip" data-fam="${c}">${c}</span>`).join("")}</div>`;
  container.querySelectorAll("[data-fam]").forEach(b=>b.onclick=()=>jumpLearn(b.dataset.fam,"zh"));
}

