'use strict';
// Chrome cannot update an unpacked extension, so point to the newer version instead.
const project='Azzam0/Trader-Assistance',checkEvery=6*60*60*1000,retryAfter=30*60*1000;
function isNewer(candidate,installed){
  const a=candidate.split('.').map(Number),b=installed.split('.').map(Number);
  for(let i=0;i<Math.max(a.length,b.length);i++)
    if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0);
  return false;
}
function showUpdate(latest){
  const row=$('update');
  row.hidden=!latest||!isNewer(latest,chrome.runtime.getManifest().version);
  if(!row.hidden)row.replaceChildren('Version '+latest+' is available',
    button('Download','Download version '+latest,()=>openTab('https://github.com/'+project)));
}
async function checkUpdate(){
  const {updateCheck={}}=await store.get('updateCheck');
  showUpdate(updateCheck.latest);
  if(Date.now()-(updateCheck.time||0)<checkEvery)return;
  let latest=updateCheck.latest,checked=false;
  try{
    const response=await fetch('https://raw.githubusercontent.com/'+project+'/main/chrome/manifest.json',
      {credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',signal:AbortSignal.timeout(15000)});
    const {version}=await response.json();
    if(response.ok&&/^\d+(?:\.\d+){0,3}$/.test(version)){latest=version;checked=true}
  }catch{/* Keep the last known version. */}
  await store.set({updateCheck:{latest,time:Date.now()-(checked?0:checkEvery-retryAfter)}});
  showUpdate(latest);
}
checkUpdate();
setInterval(checkUpdate,retryAfter);
