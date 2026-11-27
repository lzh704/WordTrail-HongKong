"use strict";
/* ================= 錯題練習紙 PDF ================= */
function pdfFromJpegs(images){
  const encoder=new TextEncoder(), chunks=[];
  let length=0;
  const add=bytes=>{chunks.push(bytes);length+=bytes.length;};
  const ascii=s=>add(encoder.encode(s));
  const offsets=[0];
  const object=(id,body)=>{offsets[id]=length;ascii(`${id} 0 obj\n${body}\nendobj\n`);};
  ascii("%PDF-1.4\n");
  const kids=images.map((_,i)=>`${3+i*3} 0 R`).join(" ");
  object(1,"<< /Type /Catalog /Pages 2 0 R >>");
  object(2,`<< /Type /Pages /Kids [${kids}] /Count ${images.length} >>`);
  images.forEach((bytes,i)=>{
    const page=3+i*3, content=page+1, image=page+2;
    object(page,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${image} 0 R >> >> /Contents ${content} 0 R >>`);
    const command=encoder.encode("q 595.28 0 0 841.89 0 0 cm /Im0 Do Q\n");
    offsets[content]=length;ascii(`${content} 0 obj\n<< /Length ${command.length} >>\nstream\n`);add(command);ascii("endstream\nendobj\n");
    offsets[image]=length;ascii(`${image} 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);
    add(bytes);ascii("\nendstream\nendobj\n");
  });
  const xref=length, count=3+images.length*3;
  ascii(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for(let i=1;i<count;i++) ascii(`${String(offsets[i]).padStart(10,"0")} 00000 n \n`);
  ascii(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks,{type:"application/pdf"});
}
function drawWrongbookPage(items,page,total){
  const canvas=document.createElement("canvas");canvas.width=1240;canvas.height=1754;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,1240,1754);
  ctx.fillStyle="#292929";ctx.font='bold 42px "PingFang TC","Microsoft JhengHei",sans-serif';
  ctx.fillText(`${items[0]?.type==="en"?"English":"繁體中文"}錯題練習紙`,78,105);
  ctx.fillStyle="#666";ctx.font='24px "PingFang TC","Microsoft JhengHei",sans-serif';
  ctx.fillText(`字詞探險隊  ·  ${new Date().toLocaleDateString("zh-HK")}  ·  每個字／詞寫三次`,78,148);
  ctx.strokeStyle="#C8A25B";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(78,174);ctx.lineTo(1162,174);ctx.stroke();
  items.forEach((w,i)=>{
    const top=210+i*178;
    ctx.fillStyle="#333";ctx.font=`bold ${w.type==="zh"?38:34}px "PingFang TC","Microsoft JhengHei",sans-serif`;
    let label=String(w.correct);
    while(label.length>1&&ctx.measureText(label).width>250) label=label.slice(0,-1);
    ctx.fillText(label,82,top+74);
    if(w.type==="zh"){
      for(let n=0;n<3;n++){
        const x=400+n*202,y=top+10,size=142;
        ctx.strokeStyle="#777";ctx.lineWidth=2;ctx.strokeRect(x,y,size,size);
        ctx.strokeStyle="#c8c8c8";ctx.setLineDash([7,7]);ctx.beginPath();
        ctx.moveTo(x+size/2,y);ctx.lineTo(x+size/2,y+size);
        ctx.moveTo(x,y+size/2);ctx.lineTo(x+size,y+size/2);ctx.stroke();ctx.setLineDash([]);
      }
    }else{
      for(let n=0;n<2;n++){
        const x=400+n*368,y=top+30,width=325;
        ctx.strokeStyle="#888";ctx.lineWidth=2;
        for(let line=0;line<4;line++){
          ctx.setLineDash(line===1||line===2?[6,6]:[]);
          ctx.beginPath();ctx.moveTo(x,y+line*29);ctx.lineTo(x+width,y+line*29);ctx.stroke();
        }
        ctx.setLineDash([]);
      }
    }
  });
  ctx.fillStyle="#777";ctx.font='22px "PingFang TC","Microsoft JhengHei",sans-serif';
  ctx.fillText(`第 ${page} / ${total} 頁`,1040,1700);
  const base64=canvas.toDataURL("image/jpeg",.88).split(",")[1];
  const binary=atob(base64), bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
  return bytes;
}
function exportWrongbookPdf(){
  const wrongs=wrongbookUniqueRecords(40,wrongViewLang);
  if(!wrongs.length) return toast("錯題本是空的，先去學一學手寫吧");
  try{
    const perPage=8,total=Math.ceil(wrongs.length/perPage), images=[];
    for(let i=0;i<total;i++) images.push(drawWrongbookPage(wrongs.slice(i*perPage,(i+1)*perPage),i+1,total));
    const url=URL.createObjectURL(pdfFromJpegs(images));
    const a=document.createElement("a");a.href=url;
    a.download=`字詞探險隊-${wrongViewLang==="zh"?"繁體中文":"English"}錯題練習紙-${new Date().toISOString().slice(0,10)}.pdf`;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    toast("PDF 已匯出，可在下載項目中查看");
  }catch(e){console.error("PDF export failed",e);toast("PDF 匯出失敗，請改用列印練習紙");}
}
