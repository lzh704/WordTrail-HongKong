"use strict";
/* ================= 路由 ================= */
function render(){
  if(currentTab==="home") renderHome();
  else if(currentTab==="more") renderMore();
  else if(currentTab==="lists") renderLists();
  else if(currentTab==="learn") renderLearn();
  else if(currentTab==="test") renderTest();
  else if(currentTab==="article") renderArticle();
  else if(currentTab==="training") renderTraining();
  else renderWrong();
}
initLearnQueue();
render();
