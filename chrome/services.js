'use strict';
const sixHours=21600000;
let job;
async function refreshData(force){
  const prefs=await store.get(['appearance','checkedAt']);
  if(!force&&(prefs.appearance?.autoData===false||Date.now()-(prefs.checkedAt||0)<sixHours))return;
  if(job)return job;
  job=(async()=>{
    for(const game of [1,2]){
      const key='update'+game,prior=(await store.get(key))[key]||{hash:versions[game]};
      try{
        const url='https://www.craftofexile.com/json/'+(game===1?'data':'poe2')+'/main/poec_data.json';
        const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',redirect:'error',signal:AbortSignal.timeout(50000)});
        if(!response.ok||Number(response.headers.get('content-length'))>24000000)throw Error();
        const raw=await response.text();
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),n=>n.toString(16).padStart(2,'0')).join('');
        const changed=hash!==prior.hash;
        const next={[key]:{hash,checked:Date.now(),updated:changed?Date.now():prior.updated||null}};
        if(changed){
          const {mods,...payload}=convertData(raw,game);
          next['dataset'+game]=payload;next['mods'+game]=mods;
        }
        await store.set(next);
      }catch{await store.set({[key]:{...prior,checked:Date.now(),failed:true}})}
    }
    await store.set({checkedAt:Date.now()});
    return true;
  })();
  try{return await job}finally{job=null}
}
const sitesId='extra-sites';
async function registerSites(){
  const origins=(await store.get('extraSites')).extraSites||[];
  const matches=[];
  for(const pattern of origins)if(await chrome.permissions.contains({origins:[pattern]}))matches.push(pattern);
  const exists=(await chrome.scripting.getRegisteredContentScripts({ids:[sitesId]})).length;
  if(!matches.length){if(exists)await chrome.scripting.unregisterContentScripts({ids:[sitesId]});return}
  const [trade,,pages]=chrome.runtime.getManifest().content_scripts;
  const scripts=[{id:sitesId,matches,excludeMatches:[...trade.matches,...pages.matches],js:['common.js','themes.js','page.js','edge.js'],css:['edge.css'],runAt:'document_idle'}];
  if(exists)await chrome.scripting.updateContentScripts(scripts);
  else await chrome.scripting.registerContentScripts(scripts);
}
onTradeMessage((m,sender)=>{
  if(!sender.url?.startsWith(chrome.runtime.getURL('panel.html')))return;
  if(m.type==='updateData')return refreshData(true);
  if(m.type==='registerSites')return registerSites().then(()=>true);
});
chrome.permissions.onRemoved.addListener(registerSites);
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='dataRefresh')refreshData(false)});
async function plan(){
  if((await store.get('appearance')).appearance?.autoData!==false){
    chrome.alarms.create('dataRefresh',{periodInMinutes:360});refreshData(false);
  }else chrome.alarms.clear('dataRefresh');
}
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.appearance&&c.appearance.newValue?.autoData!==c.appearance.oldValue?.autoData)plan()});
chrome.runtime.onStartup.addListener(()=>{plan();registerSites()});
chrome.runtime.onInstalled.addListener(()=>{plan();registerSites()});
chrome.commands.onCommand.addListener((name,tab)=>{
  if(name==='toggle-trade-slop'&&tab)toggleAssistant(tab);
});
onTradeMessage((m,sender)=>{
  if(!sender.url?.startsWith(chrome.runtime.getURL('panel.html')))return;
  const name='toggle-trade-slop';
  if(m.type==='shortcut')return chrome.commands.getAll().then(items=>items.find(x=>x.name===name)?.shortcut||'');

});
onTradeMessage((m,sender)=>{
  const panel=sender.url?.startsWith(chrome.runtime.getURL('panel.html'));
  const consent=sender.url?.startsWith(chrome.runtime.getURL('access.html?'));
  if(!panel&&!consent)return;
  const pattern=m.pattern;
  if(m.type==='askSite'&&panel)return chrome.tabs.create({url:chrome.runtime.getURL('access.html?site='+encodeURIComponent(pattern))}).then(()=>true);
  if(m.type!=='hostChange'||(m.add&&!consent))return;
  return (async()=>{
    const {extraSites=[],appearance={}}=await store.get(['extraSites','appearance']);
    if(m.add&&!await chrome.permissions.contains({origins:[pattern]}))throw Error('Permission missing');
    const next=m.add?[...new Set([...extraSites,pattern])]:extraSites.filter(x=>x!==pattern);
    await store.set({extraSites:next});
    try{await registerSites()}catch(e){await store.set({extraSites});throw e}
    if(!m.add&&!chrome.runtime.getManifest().host_permissions.includes(pattern))await chrome.permissions.remove({origins:[pattern]});

    return true;
  })();
});
