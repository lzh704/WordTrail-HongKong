"use strict";
/* ================= 語音（兼容性加強版） ================= */
let ttsVoices=[], ttsUnlocked=false;
function refreshVoices(){
  if(!("speechSynthesis" in window)) return;
  try{ ttsVoices = speechSynthesis.getVoices()||[]; }catch(e){ ttsVoices=[]; }
}
if("speechSynthesis" in window){
  refreshVoices();
  speechSynthesis.onvoiceschanged = refreshVoices;
  setTimeout(refreshVoices,400); setTimeout(refreshVoices,1500); setTimeout(refreshVoices,4000);
}
function pickVoice(lang){
  refreshVoices();
  if(!ttsVoices.length) return null;
  const norm = v => (v.lang||"").replace("_","-").toLowerCase();
  const tiers = lang==="en"
    ? ["en-hk","en-gb","en-us","en"]
    : ["zh-hk","yue","zh-hant-hk","zh-tw","zh-hant","zh"];
  for(const key of tiers){
    const exact = ttsVoices.find(v=>norm(v)===key);
    if(exact) return exact;
    const pref = ttsVoices.find(v=>norm(v).startsWith(key) || norm(v).replace("hant","").replace("-","")==key.replace("hant","").replace("-",""));
    if(pref) return pref;
    const byName = ttsVoices.find(v=>((v.name||"")+" "+norm(v)).toLowerCase().includes(key));
    if(byName) return byName;
  }
  return ttsVoices.find(v=>norm(v).startsWith("zh")) || ttsVoices.find(v=>norm(v).startsWith("en")) || ttsVoices[0];
}
function unlockTTS(){
  if(ttsUnlocked) return;
  try{
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0; speechSynthesis.speak(u); ttsUnlocked = true;
  }catch(e){}
}
function speak(text, lang, rate){
  if(!("speechSynthesis" in window)){ toast("此瀏覽器不支援語音朗讀，可改用手機瀏覽器（Safari／Chrome）開啟"); return; }
  try{
    speechSynthesis.cancel();
    unlockTTS();
    const u = new SpeechSynthesisUtterance(String(text));
    const v = pickVoice(lang);
    if(v) u.voice = v;
    u.lang = v ? v.lang : (lang==="en" ? "en-US" : "zh-HK");
    u.rate = store.slow ? 0.6 : (rate||0.85);
    u.pitch = 1.05; u.volume = 1;
    u.onerror = (e)=>{ if(e.error==="not-allowed"||e.error==="synthesis-not-allowed")
      toast("語音被瀏覽器攔截：請先輕點頁面任何位置，再按一次「聽一聽」"); };
    speechSynthesis.resume();
    speechSynthesis.speak(u);
  }catch(e){ toast("語音播放失敗，請再按一次"); }
}

