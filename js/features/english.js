"use strict";
/* ================= 四線三格 / 自然拼讀 ================= */
const DIGRAPHS = ["igh","sch","tch","shr","thr","sh","ch","th","ph","wh","ck","ng","qu","wr","kn","gn","gh"];
const VTEAMS   = ["ai","ay","ee","ea","oa","ow","oo","ou","oi","oy","ue","ui","ew","au","aw","ie"];
const RCTL     = ["ar","or","er","ir","ur"];
const VOWELS = new Set("aeiou");
const PREFIXES = ["under","over","un","re","dis","pre","mis","non","sub","im","in","de","ex","en","bi","tri"];
const SUFFIXES = ["tion","sion","ness","ment","able","ible","less","ful","est","ing","ed","er","ly","es","ies","s","y"];
const BLEND_KEEP = new Set(["bl","br","ch","cl","cr","dr","fl","fr","gl","gr","pl","pr","sc","sk","sl","sm","sn","sp","st","sw","tr","tw","th","sh","wh","ph","qu","ck","ng","nd","nk","nt","mp"]);
function phonicsSegments(word){
  const w = word.toLowerCase(); const segs=[]; let i=0;
  const isV = c=>VOWELS.has(c);
  while(i<w.length){
    let matched=false;
    for(const [arr,type] of [[DIGRAPHS,"group"],[VTEAMS,"vteam"],[RCTL,"rctl"]]){
      for(const g of arr){
        if(w.startsWith(g,i)){ segs.push({t:type,s:g}); i+=g.length; matched=true; break; }
      }
      if(matched) break;
    }
    if(matched) continue;
    segs.push({t:"plain",s:w[i]}); i++;
  }
  if(w.length>=4 && w.endsWith("e") && !isV(w[w.length-2]) && isV(w[w.length-3])){
    for(let k=segs.length-1;k>=0;k--) if(segs[k].s==="e"){ segs[k].t="silent"; break; }
    for(let k=segs.length-1;k>=0;k--){
      if(segs[k].t==="plain"&&isV(segs[k].s)){ segs[k].t="vteam"; break; }
      if(segs[k].t!=="plain"&&segs[k].s.length>1) break;
    }
  }
  return segs;
}
const PHONIC_COLOR = {group:"#8B5CF6", vteam:"#E8890C", rctl:"#3E8E5A", silent:"#B6B0AA", plain:"#2B2B2B"};
function prefixSuffix(word){
  const w=word.toLowerCase(); let pre="",suf="",stem=w;
  for(const p of PREFIXES){ if(w.startsWith(p)&&w.length-p.length>=3){ pre=p; stem=w.slice(p.length); break; } }
  for(const s of SUFFIXES){ if(stem.endsWith(s)&&stem.length-s.length>=3){ suf=s; stem=stem.slice(0,-s.length); break; } }
  return {pre,suf};
}
function syllabify(word){
  const OVERRIDES = {
    apple:["ap","ple"], banana:["ba","na","na"], family:["fam","i","ly"], animal:["an","i","mal"],
    every:["ev","ery"], water:["wa","ter"], teacher:["tea","cher"], student:["stu","dent"],
    because:["be","cause"], before:["be","fore"], little:["lit","tle"], people:["peo","ple"],
    yellow:["yel","low"], morning:["mor","ning"], evening:["eve","ning"], winter:["win","ter"],
    summer:["sum","mer"], garden:["gar","den"], kitchen:["kitch","en"], dinner:["din","ner"],
    breakfast:["break","fast"], number:["num","ber"], letter:["let","ter"], sister:["sis","ter"],
    father:["fa","ther"], mother:["mo","ther"], brother:["bro","ther"], color:["col","or"],
    chocolate:["choc","o","late"], hospital:["hos","pi","tal"], festival:["fes","ti","val"],
    restaurant:["res","tau","rant"], library:["li","brary"], elephant:["el","e","phant"],
    beautiful:["beau","ti","ful"], community:["com","mu","ni","ty"], comfortable:["com","for","ta","ble"],
    birthday:["birth","day"], dangerous:["dan","ger","ous"], decide:["de","cide"],
    describe:["de","scribe"], different:["dif","fer","ent"], difficult:["dif","fi","cult"],
    eleven:["e","le","ven"], exciting:["ex","cit","ing"], expensive:["ex","pen","sive"],
    favourite:["fa","vour","ite"], february:["feb","ru","ar","y"], fireman:["fire","man"],
    football:["foot","ball"], gentle:["gen","tle"], giant:["gi","ant"], hobby:["hob","by"],
    holiday:["hol","i","day"], honest:["hon","est"], important:["im","por","tant"],
    market:["mar","ket"], mountain:["moun","tain"], present:["pres","ent"],
    problem:["prob","lem"], special:["spe","cial"], story:["sto","ry"],
    surprise:["sur","prise"], together:["to","ge","ther"], tomorrow:["to","mor","row"],
    visit:["vis","it"], weather:["wea","ther"], weekend:["week","end"],
    wonderful:["won","der","ful"], yesterday:["yes","ter","day"],
    achieve:["a","chieve"], address:["ad","dress"], adventure:["ad","ven","ture"],
    airport:["air","port"], although:["al","though"], amazing:["a","maz","ing"],
    ancient:["an","cient"], announce:["an","nounce"], answer:["an","swer"],
    arrive:["ar","rive"], believe:["be","lieve"], bicycle:["bi","cy","cle"],
    building:["build","ing"], busy:["bus","y"], butterfly:["but","ter","fly"],
    camera:["cam","er","a"], careful:["care","ful"], century:["cen","tu","ry"],
    chapter:["chap","ter"], circle:["cir","cle"], climate:["cli","mate"],
    collect:["col","lect"], compare:["com","pare"], complete:["com","plete"],
    concert:["con","cert"], connect:["con","nect"], consider:["con","sid","er"],
    culture:["cul","ture"], direction:["di","rec","tion"], discover:["dis","cov","er"],
    during:["du","ring"], equipment:["e","quip","ment"], especially:["es","pe","cial","ly"],
    experience:["ex","pe","ri","ence"], advantage:["ad","van","tage"],
    agriculture:["ag","ri","cul","ture"], ambition:["am","bi","tion"], amount:["a","mount"],
    ancestor:["an","ces","tor"], annual:["an","nu","al"], apologize:["a","pol","o","gize"],
    appear:["ap","pear"], appreciate:["ap","pre","ci","ate"], approach:["ap","proach"],
    argument:["ar","gu","ment"], arrangement:["ar","range","ment"], artist:["art","ist"],
    aspect:["as","pect"], assume:["as","sume"], attitude:["at","ti","tude"],
    attract:["at","tract"], audience:["au","di","ence"], author:["au","thor"],
    available:["a","vail","able"], average:["av","er","age"], aware:["a","ware"],
    behaviour:["be","hav","iour"], benefit:["ben","e","fit"], campaign:["cam","paign"],
    candidate:["can","di","date"], capacity:["ca","pac","i","ty"], challenge:["chal","lenge"],
    character:["char","ac","ter"], citizen:["cit","i","zen"], commercial:["com","mer","cial"],
    competition:["com","pe","ti","tion"], conclusion:["con","clu","sion"],
    condition:["con","di","tion"], conference:["con","fer","ence"],
    confidence:["con","fi","dence"], constant:["con","stant"], continue:["con","tin","ue"],
    creative:["cre","a","tive"], abandon:["a","ban","don"], absolute:["ab","so","lute"],
    academic:["ac","a","dem","ic"], accelerate:["ac","cel","er","ate"],
    accommodate:["ac","com","mo","date"], accompany:["ac","com","pa","ny"],
    accomplish:["ac","com","plish"], account:["ac","count"], accurate:["ac","cu","rate"],
    acknowledge:["ac","knowl","edge"], acquire:["ac","quire"], adapt:["a","dapt"],
    adequate:["ad","e","quate"], adjust:["a","just"],
    administration:["ad","min","is","tra","tion"], admire:["ad","mire"],
    admission:["ad","mis","sion"], adult:["a","dult"], advocate:["ad","vo","cate"],
    affair:["af","fair"], agreement:["a","gree","ment"], allocate:["al","lo","cate"],
    alteration:["al","ter","a","tion"], alternative:["al","ter","na","tive"],
    ambassador:["am","bas","sa","dor"], ambiguous:["am","big","u","ous"],
    analogy:["a","nal","o","gy"], analysis:["a","nal","y","sis"],
    anniversary:["an","ni","ver","sa","ry"], anxiety:["anx","i","e","ty"],
    apparatus:["ap","pa","ra","tus"], appeal:["ap","peal"], appetite:["ap","pe","tite"],
    applaud:["ap","plaud"], applicant:["ap","pli","cant"],
    appropriate:["ap","pro","pri","ate"], approval:["ap","prov","al"],
    arbitrary:["ar","bi","trar","y"], architect:["ar","chi","tect"], assess:["as","sess"],
  };
  const w = word.toLowerCase();
  if(OVERRIDES[w]) return OVERRIDES[w];
  const {pre,suf} = prefixSuffix(word);
  let stem = w.slice(pre.length); if(suf) stem = stem.slice(0, stem.length-suf.length);
  const syls = pre? [pre]:[];
  const isV = c=>VOWELS.has(c);
  const out=[]; let cur="", idx=0; const letters=[...stem];
  while(idx<letters.length){
    cur += letters[idx]; idx++;
    if(idx>=letters.length) break;
    const next2 = letters.slice(idx,idx+2).join("");
    const next3 = letters.slice(idx,idx+3).join("");
    if(isV(letters[idx-1])){
      if(!isV(letters[idx])){
        if(idx+1<letters.length && isV(letters[idx+1])){ out.push(cur); cur=""; continue; }
        if(idx+2<letters.length && isV(letters[idx+2])){
          if(BLEND_KEEP.has(next2)){ out.push(cur); cur=""; continue; }
          if(letters[idx]===letters[idx+1]){ out.push(cur); cur=""; idx++; continue; }
          out.push(cur); cur=""; continue;
        }
        if(next3 && next3[1]==="l" && next3[2]==="e" && !isV(next3[0])){ out.push(cur); cur=""; continue; }
      }
    }
  }
  if(cur) out.push(cur);
  if(suf) out.push(suf);
  const all = syls.length? syls.concat(out.length?out:[stem]) : (out.length?out:[stem]);
  return all.filter(s=>s).length>1 ? all.filter(s=>s) : [w];
}
function rimeKey(word){
  const w = word.toLowerCase();
  const m = w.match(/^[^aeiou]*([aeiou].*)$/);
  return m ? m[1] : w;
}
function wordFamily(word){
  const key = rimeKey(word);
  const fam = new Set();
  for(const id in DB.enLists){
    for(const raw of DB.enLists[id].items){
      const t = Array.isArray(raw)?raw[0]:raw;
      if(t!==word && rimeKey(t)===key && t.length>=2) fam.add(t);
    }
  }
  for(const cl of store.customLists){
    if(cl.type!=="en") continue;
    for(const raw of cl.items){
      const t = Array.isArray(raw)?raw[0]:raw;
      if(t!==word && rimeKey(t)===key) fam.add(t);
    }
  }
  return {key, fam:[...fam].slice(0,10)};
}
let measureCtx = null;
function letterWidth(c, fs){
  try{
    if(!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
    measureCtx.font = fs.toFixed(1)+"px 'Comic Sans MS','Segoe UI',sans-serif";
    return measureCtx.measureText(c).width;
  }catch(e){ return fs*0.55; }
}
function fourLineSVG(word, opts){
  opts=opts||{};
  const B = opts.band||26, H=B*3, PADX=10, BASE=B*2;
  const XH=0.54, CAP=0.73;
  const ASC = new Set("bdfhklt"), DESC = new Set("gjpqy");
  const segs = phonicsSegments(word);
  const letters=[];
  for(const seg of segs) for(const c of seg.s) letters.push({c, color:PHONIC_COLOR[seg.t], silent:seg.t==="silent"});
  const GAP = B*0.18;
  let x = PADX;
  const placed = letters.map(L=>{
    const c=L.c;
    const short = !ASC.has(c)&&!DESC.has(c)&&!/[A-Z]/.test(c)&&c!=="i";
    const fs = short ? B/XH : B*2/CAP;
    const w = letterWidth(c, fs);
    const item = {...L, x, fs, w};
    x += w + GAP;
    return item;
  });
  const totalW = x + PADX;
  let svg = `<svg viewBox="0 0 ${totalW} ${H}" width="100%" preserveAspectRatio="xMinYMid meet" style="max-height:${H+8}px">`;
  for(let i=0;i<4;i++){
    const y=i*B, solid=i===0||i===3;
    svg += `<line x1="0" y1="${y}" x2="100%" y2="${y}" stroke="${solid?'#D65A47':'#F0B9AF'}" stroke-width="${solid?2:1.5}"/>`;
  }
  for(const L of placed){
    svg += `<text x="${L.x.toFixed(1)}" y="${BASE}" font-size="${L.fs.toFixed(1)}" fill="${L.color}" ${L.silent?'fill-opacity="0.45"':''} style="font-family:'Comic Sans MS','Segoe UI',sans-serif">${L.c}</text>`;
  }
  return svg+`</svg>`;
}
function renderEnglish(container, text, meaning, pattern){
  const segs = phonicsSegments(text);
  const syls = syllabify(text);
  const ps = prefixSuffix(text);
  const sylHtml = syls.map(s=>`<span class="syl">${s}</span>`).join(`<span class="plus">·</span>`);
  const patHtml = (pattern||segs.some(s=>s.t==="group")) ? `<span class="badge pat">拼讀規律</span>` : "";
  container.innerHTML = `
    <div class="fourline">${fourLineSVG(text)}</div>
    <div class="syl-chips">${sylHtml}</div>
    <div style="margin-top:10px">${patHtml}${ps.pre?`<span class="badge pre">前綴 ${ps.pre}-</span>`:""}${ps.suf?`<span class="badge suf">後綴 -${ps.suf}</span>`:""}</div>
    <div class="muted" style="margin-top:8px;line-height:1.7">🎨 <span style="color:#8B5CF6;font-weight:700">紫色</span>=字母組合 ·
      <span style="color:#E8890C;font-weight:700">橙色</span>=元音組合 ·
      <span style="color:#3E8E5A;font-weight:700">綠色</span>=r 控制音 ·
      <span style="color:#B6B0AA;font-weight:700">灰色淡出</span>=不發音的 e</div>
    ${meaning?`<div class="mean">中文意思：<b>${meaning}</b></div>`:""}`;
}

