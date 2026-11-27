"use strict";
/* ================= 對比批改 ================= */
function lcsSegs(A,B,eq){
  const n=A.length,m=B.length;
  const dp=Array.from({length:n+1},()=>new Array(m+1).fill(0));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)
    dp[i][j]=eq(A[i],B[j])?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const segs=[]; let i=0,j=0;
  while(i<n&&j<m){
    if(eq(A[i],B[j])){segs.push({t:A[i],ok:true});i++;j++;}
    else if(dp[i+1][j]>=dp[i][j+1]){segs.push({t:A[i],ok:false});i++;}
    else {segs.push({t:B[j],ok:false,extra:true});j++;}
  }
  while(i<n)segs.push({t:A[i++],ok:false});
  while(j<m)segs.push({t:B[j++],ok:false,extra:true});
  return segs;
}
function charDiff(target,user){ return lcsSegs([...target],[...user],(a,b)=>a===b); }
function wordDiff(target,user){
  const T=target.toLowerCase().split(/\s+/).filter(Boolean);
  const U=user.toLowerCase().split(/\s+/).filter(Boolean);
  return lcsSegs(T,U,(a,b)=>a===b);
}

