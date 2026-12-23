'use strict';
// Capture the fragment before the calculator rewrites its query string.
(()=>{
  const ids=location.hash.match(/^#trade-slop=([0-9,]{1,160})$/)?.[1].split(',').filter(id=>/^\d+$/.test(id));
  if(!ids?.length)return;
  const original=new URLSearchParams(location.search);
  const selector=ids.map(id=>'.affix.main[aid="'+id+'"]').join(',');
  function draw(){
    const match=new URLSearchParams(location.search);
    if(['game','b','bi'].some(k=>match.get(k)!==original.get(k)))return;
    const style=document.createElement('style');
    style.textContent=selector+'{outline:2px solid #ffcf64!important;outline-offset:-2px;background-color:#58431e!important}';
    const special=ids.map(id=>'.affix.main[aid="'+id+'"]:not(.req)').join(',');
    const tiers=[];
    try{
      const req=JSON.parse(original.get('req'));
      for(const id of ids)if(Number.isInteger(req[id]?.l))tiers.push('.affix.tier.aid'+id+'.ilvl'+req[id].l);
    }catch{}
    style.textContent+=special+'{outline:2px dashed #f09962!important;background-color:#4a2719!important}';
    if(tiers.length)style.textContent+=tiers.join(',')+'{box-shadow:inset 4px 0 #ffcf64!important}';
    document.head.append(style);
    let last=location.href;
    const watch=setInterval(()=>{
      if(last===location.href)return;
      last=location.href;
      const q=new URLSearchParams(location.search);
      if(['game','b','bi'].some(k=>q.get(k)!==original.get(k))){style.remove();clearInterval(watch)}
    },1500);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',draw,{once:true});else draw();
})();
