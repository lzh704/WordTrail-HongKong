"use strict";
/* ================= OCR 拍照識別 ================= */
let ocrScriptPromise=null, ocrWorker=null, ocrWorkerLang="", ocrProgressCallback=null;
function loadScript(src){
  if(ocrScriptPromise) return ocrScriptPromise;
  ocrScriptPromise=new Promise((res,rej)=>{
    const s=document.createElement("script"); s.src=src; s.onload=res;
    s.onerror=()=>{ ocrScriptPromise=null; rej(new Error("OCR_SCRIPT_LOAD_FAILED")); };
    document.head.appendChild(s);
  });
  return ocrScriptPromise;
}
function cleanOcrText(text,langCode){
  let out=String(text||"").normalize("NFKC").replace(/\uFEFF|\uFFFD/g,"")
    .replace(/\r/g,"").replace(/[^\S\n]+/g," ").replace(/ *\n */g,"\n")
    .replace(/\n{3,}/g,"\n\n").trim();
  if(langCode==="eng"){
    out=out.replace(/[^\p{Script=Latin}\p{Number}\s.,!?;:'’"“”()\-–—/&]/gu," ")
      .replace(/ {2,}/g," ");
  }
  return out;
}
function formatOcrWordList(text,target){
  const cleaned=cleanOcrText(text,target==="zh"?"chi_tra":"eng");
  if(target==="en"){
    return (cleaned.match(/[A-Za-zÀ-ɏ]+(?:['’\-][A-Za-zÀ-ɏ]+)*/g)||[]).join(", ");
  }
  return cleaned.replace(/[^\p{Script=Han}\s,，、;；]/gu," ")
    .replace(/[|｜:：]+/g," ").replace(/ {2,}/g," ").trim();
}
function ocrImageScale(w,h){ return Math.min(1,3200/Math.max(w,h)); }
function cropOcrImage(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{
      const w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
      if(!w||!h){ URL.revokeObjectURL(url); reject(new Error("OCR_IMAGE_EMPTY")); return; }
      const modal=document.createElement("div");
      modal.className="crop-modal";
      modal.innerHTML=`<div class="crop-panel" role="dialog" aria-modal="true" aria-label="裁剪照片">
        <div class="crop-title">✂️ 裁剪要識別的範圍</div>
        <div class="crop-tip">拖動方框移動選區，拖動四角調整大小</div>
        <div class="crop-stage"><canvas class="crop-canvas"></canvas></div>
        <div class="crop-actions">
          <button class="btn ghost" data-crop-cancel>取消</button>
          <button class="btn" data-crop-reset>重設</button>
          <button class="btn" data-crop-zoom>放大查看</button>
          <button class="btn primary" data-crop-ok>使用這個範圍</button>
        </div></div>`;
      document.body.appendChild(modal);
      const canvas=modal.querySelector("canvas"), ctx=canvas.getContext("2d");
      if(!ctx){ modal.remove(); URL.revokeObjectURL(url); reject(new Error("OCR_CANVAS_UNAVAILABLE")); return; }
      const maxW=Math.max(280,Math.min(900,window.innerWidth-28));
      const maxH=Math.max(240,Math.min(720,window.innerHeight-190));
      const displayScale=Math.min(maxW/w,maxH/h,1);
      const displayW=Math.max(1,Math.round(w*displayScale));
      const displayH=Math.max(1,Math.round(h*displayScale));
      const previewScale=Math.min(1,Math.max(displayScale,displayScale*2));
      canvas.width=Math.max(1,Math.round(w*previewScale));
      canvas.height=Math.max(1,Math.round(h*previewScale));
      canvas.style.width=displayW+"px";
      canvas.style.height=displayH+"px";
      const cw=canvas.width, ch=canvas.height, previewRatio=cw/displayW;
      const minSize=Math.max(12*previewRatio,Math.min(70*previewRatio,Math.min(cw,ch)*.16));
      let rect,drag=null,oldOverflow=document.body.style.overflow;
      document.body.style.overflow="hidden";
      function resetRect(){
        const pad=Math.min(Math.max(6,Math.min(cw,ch)*.05),Math.min(cw,ch)/4);
        rect={x:pad,y:pad,w:Math.max(minSize,cw-pad*2),h:Math.max(minSize,ch-pad*2)};
        draw();
      }
      function draw(){
        ctx.clearRect(0,0,cw,ch);
        ctx.drawImage(img,0,0,cw,ch);
        ctx.fillStyle="rgba(0,0,0,.58)"; ctx.fillRect(0,0,cw,ch);
        const sx=rect.x/cw*w, sy=rect.y/ch*h, sw=rect.w/cw*w, sh=rect.h/ch*h;
        ctx.drawImage(img,sx,sy,sw,sh,rect.x,rect.y,rect.w,rect.h);
        ctx.strokeStyle="#fff"; ctx.lineWidth=3*previewRatio; ctx.strokeRect(rect.x,rect.y,rect.w,rect.h);
        ctx.strokeStyle="rgba(255,255,255,.65)"; ctx.lineWidth=previewRatio;
        for(let i=1;i<3;i++){
          ctx.beginPath(); ctx.moveTo(rect.x+rect.w*i/3,rect.y); ctx.lineTo(rect.x+rect.w*i/3,rect.y+rect.h); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(rect.x,rect.y+rect.h*i/3); ctx.lineTo(rect.x+rect.w,rect.y+rect.h*i/3); ctx.stroke();
        }
        for(const [x,y] of [[rect.x,rect.y],[rect.x+rect.w,rect.y],[rect.x,rect.y+rect.h],[rect.x+rect.w,rect.y+rect.h]]){
          ctx.beginPath(); ctx.fillStyle="#fff"; ctx.arc(x,y,8*previewRatio,0,Math.PI*2); ctx.fill();
          ctx.strokeStyle="#E8734A"; ctx.lineWidth=3*previewRatio; ctx.stroke();
        }
      }
      function point(e){
        const box=canvas.getBoundingClientRect();
        return {x:(e.clientX-box.left)*cw/box.width,y:(e.clientY-box.top)*ch/box.height};
      }
      function hit(p){
        const r=28*previewRatio, corners={nw:[rect.x,rect.y],ne:[rect.x+rect.w,rect.y],sw:[rect.x,rect.y+rect.h],se:[rect.x+rect.w,rect.y+rect.h]};
        for(const key in corners) if(Math.hypot(p.x-corners[key][0],p.y-corners[key][1])<=r) return key;
        if(p.x>=rect.x&&p.x<=rect.x+rect.w&&p.y>=rect.y&&p.y<=rect.y+rect.h) return "move";
        return "";
      }
      canvas.onpointerdown=e=>{
        const p=point(e),action=hit(p); if(!action) return;
        drag={action,start:p,rect:{...rect}}; canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId); e.preventDefault();
      };
      canvas.onpointermove=e=>{
        if(!drag) return;
        const p=point(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y,r=drag.rect;
        if(drag.action==="move"){
          rect.x=Math.max(0,Math.min(cw-r.w,r.x+dx)); rect.y=Math.max(0,Math.min(ch-r.h,r.y+dy));
        }else{
          let left=r.x,top=r.y,right=r.x+r.w,bottom=r.y+r.h;
          if(drag.action.includes("w")) left=Math.max(0,Math.min(right-minSize,r.x+dx));
          if(drag.action.includes("e")) right=Math.min(cw,Math.max(left+minSize,r.x+r.w+dx));
          if(drag.action.includes("n")) top=Math.max(0,Math.min(bottom-minSize,r.y+dy));
          if(drag.action.includes("s")) bottom=Math.min(ch,Math.max(top+minSize,r.y+r.h+dy));
          rect={x:left,y:top,w:right-left,h:bottom-top};
        }
        draw(); e.preventDefault();
      };
      canvas.onpointerup=canvas.onpointercancel=()=>{ drag=null; };
      function close(value,error){
        document.removeEventListener("keydown",onKey); document.body.style.overflow=oldOverflow;
        modal.remove(); URL.revokeObjectURL(url);
        error?reject(error):resolve(value);
      }
      const onKey=e=>{ if(e.key==="Escape") close(null); };
      document.addEventListener("keydown",onKey);
      modal.querySelector("[data-crop-cancel]").onclick=()=>close(null);
      modal.querySelector("[data-crop-reset]").onclick=resetRect;
      const zoomButton=modal.querySelector("[data-crop-zoom]");
      zoomButton.disabled=previewRatio<=1;
      zoomButton.onclick=()=>{
        const zoomed=zoomButton.textContent==="縮小查看";
        canvas.style.width=(zoomed?displayW:cw)+"px";
        canvas.style.height=(zoomed?displayH:ch)+"px";
        zoomButton.textContent=zoomed?"放大查看":"縮小查看";
      };
      modal.querySelector("[data-crop-ok]").onclick=()=>{
        const sx=Math.max(0,Math.round(rect.x/cw*w)), sy=Math.max(0,Math.round(rect.y/ch*h));
        const sw=Math.min(w-sx,Math.max(1,Math.round(rect.w/cw*w)));
        const sh=Math.min(h-sy,Math.max(1,Math.round(rect.h/ch*h)));
        const scale=ocrImageScale(sw,sh), out=document.createElement("canvas");
        out.width=Math.max(1,Math.round(sw*scale)); out.height=Math.max(1,Math.round(sh*scale));
        const outCtx=out.getContext("2d");
        if(!outCtx){ close(null,new Error("OCR_CANVAS_UNAVAILABLE")); return; }
        outCtx.drawImage(img,sx,sy,sw,sh,0,0,out.width,out.height);
        out.toBlob(blob=>blob?close(blob):close(null,new Error("OCR_CROP_FAILED")),"image/png");
      };
      resetRect();
    };
    img.onerror=()=>{ URL.revokeObjectURL(url); reject(new Error("OCR_IMAGE_DECODE_FAILED")); };
    img.src=url;
  });
}
function prepareOcrImage(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{
      try{
        const w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
        if(!w||!h) throw new Error("OCR_IMAGE_EMPTY");
        const scale=ocrImageScale(w,h);
        const canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(w*scale));
        canvas.height=Math.max(1,Math.round(h*scale));
        const ctx=canvas.getContext("2d",{willReadFrequently:false});
        if(!ctx) throw new Error("OCR_CANVAS_UNAVAILABLE");
        ctx.fillStyle="#fff"; ctx.fillRect(0,0,canvas.width,canvas.height);
        if("filter" in ctx) ctx.filter="grayscale(1) contrast(1.35)";
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        resolve(canvas);
      }catch(e){ reject(e); }
      finally{ URL.revokeObjectURL(url); }
    };
    img.onerror=()=>{ URL.revokeObjectURL(url); reject(new Error("OCR_IMAGE_DECODE_FAILED")); };
    img.src=url;
  });
}
async function getOcrWorker(langCode,onProgress){
  ocrProgressCallback=onProgress||null;
  if(typeof Tesseract==="undefined"){
    await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js");
  }
  if(ocrWorker&&ocrWorkerLang===langCode) return ocrWorker;
  if(ocrWorker){ await ocrWorker.terminate(); ocrWorker=null; ocrWorkerLang=""; }
  try{
    ocrWorker=await Tesseract.createWorker(langCode,1,{
      logger:m=>{
        if(ocrProgressCallback&&m.status==="recognizing text") ocrProgressCallback(Math.round((m.progress||0)*100));
      }
    });
    ocrWorkerLang=langCode;
    return ocrWorker;
  }catch(e){ ocrWorker=null; ocrWorkerLang=""; throw e; }
}
async function ocrFile(file,langCode,onProgress,kind="document"){
  if(!["chi_tra","eng"].includes(langCode)) throw new Error("OCR_LANGUAGE_UNSUPPORTED");
  const image=await prepareOcrImage(file);
  const worker=await getOcrWorker(langCode,onProgress);
  try{
    const psm=kind==="list"?Tesseract.PSM.SPARSE_TEXT:Tesseract.PSM.AUTO;
    const res=await worker.recognize(image,{rotateAuto:true,tessedit_pageseg_mode:psm});
    return cleanOcrText(res.data.text,langCode);
  }catch(e){
    await worker.terminate().catch(()=>{}); ocrWorker=null; ocrWorkerLang="";
    throw e;
  }
}

