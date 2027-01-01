'use strict';
// The browser only accepts a sidebar request made before the first await.
// Decide from the address (activeTab) instead of waiting for the page to answer.
let extraSites=[];
chrome.storage.local.get('extraSites').then(x=>{extraSites=x.extraSites||[]});
chrome.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.extraSites)extraSites=c.extraSites.newValue||[]});
function matchesPattern(url,pattern){
  const source=pattern.replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace('://*\\.','://(?:[^/]+\\.)?').replace(/\*/g,'.*');
  return new RegExp('^'+source+'$').test(url);
}
function hasDrawer(url){
  if(!url)return false;
  const [trade,,pages]=chrome.runtime.getManifest().content_scripts;
  const address=url.split('#')[0];
  return [...trade.matches,...pages.matches,...extraSites].some(pattern=>matchesPattern(address,pattern));
}
function toggleAssistant(tab){
  if(tab?.id!=null&&hasDrawer(tab.url))
    return chrome.tabs.sendMessage(tab.id,{type:'toggleDrawer'},{frameId:0}).catch(()=>false);
  if(tab)return chrome.sidePanel.open({windowId:tab.windowId});
}
chrome.action.onClicked.addListener(toggleAssistant);
const store=chrome.storage.local;
const pending=new Map();
const fail=error=>({error});
async function json(path){
  const res=await fetch('https://poe.ninja/'+path,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.json();
}
async function market(t){
  if(!t?.league)return fail('Choose a league on the trade site.');
  if(['xbox','sony'].includes(t.realm))return fail('Console rates unavailable.');
  if(!await chrome.permissions.contains(NINJA))return {disabled:true};
  const key='price:'+keyOf(t);
  if(pending.has(key))return pending.get(key);
  const job=(async()=>{
    const cached=(await store.get(key))[key];
    const interval=(t.game===2?60:15)*60000;
    if(cached&&Date.now()-cached.time<interval)return cached;
    if(cached?.stale&&Date.now()-cached.attempt<60000)return cached;
    const path='poe'+t.game+'/api/economy/';
    let entry;
    try{
      const lk='leagues'+t.game;
      let list=(await store.get(lk))[lk];
      if(!list||Date.now()-list.time>3600000){
        const data=await json(path+'leagues');
        if(!Array.isArray(data)||!data.length)throw Error('No leagues');
        list={time:Date.now(),data};
        await store.set({[lk]:list});
      }
      const league=list.data.find(x=>[x.id,x.name].includes(t.league));
      if(!league)return fail('No POE Ninja coverage for this league.');
      const rates=asRates(await json(path+'exchange/current/overview?league='+encodeURIComponent(league.id)+'&type=Currency'));
      entry=rates?{rates,time:Date.now()}:fail('No currency trades reported for this league.');
    }catch{
      entry=cached?.rates?{...cached,stale:true,attempt:Date.now()}:fail('POE Ninja unavailable. Retrying in a minute.');
    }
    if(entry.error)entry.time=Date.now()-interval+60000;
    await store.set({[key]:entry});
    return entry;
  })();
  pending.set(key,job);
  try{return await job}finally{pending.delete(key)}
}
let serial=Promise.resolve();
function remember(t,name,rank){
  const rarity=['normal','magic','rare','unique'].includes(rank)?rank:'unknown';
  if(!t?.complete)return;
  serial=serial.catch(()=>{}).then(async()=>{
    const {recent=[],track=true,historyLimit=200}=await store.get(['recent','track','historyLimit']);
    if(!track)return;
    const prev=recent.find(e=>e.url===t.url);
    const label=clean(name)||prev?.name||((t.kind==='exchange'?'Exchange':'Search')+' · '+t.id.slice(0,10));
    if(prev===recent[0]&&prev?.name===label&&prev.rarity===rarity&&Date.now()-prev.time<5000)return;
    await store.set({recent:[{url:t.url,name:label,rarity,time:Date.now()},...recent.filter(e=>e.url!==t.url&&tradeURL(e.url)?.game===t.game).slice(0,historyLimit?historyLimit-1:undefined),...recent.filter(e=>tradeURL(e.url)?.game!==t.game)]});
  });
  return serial;
}
onTradeMessage((m,sender)=>{
  if(m.type==='reference')return market(tradeURL(m.url)).catch(()=>fail('POE Ninja unavailable.'));
  if(m.type==='rates')return getMarket(tradeURL(m.url)).catch(()=>fail('Exchange data unavailable.'));
  if(m.type==='visit'&&sender.tab&&!sender.tab.incognito)return remember(tradeURL(m.url),m.name,m.rarity);
});
async function getMarket(t){
  if(!t?.league)return fail('Choose a league on the trade site.');
  const key=settingsKey(t),prefs=(await store.get(key))[key]||{};
  const shown=prefs.shown?.length?prefs.shown:defaults;
  const mode=prefs.mode||((await store.get('appearance')).appearance?.showRates===false?'off':'auto');
  if(mode==='off')return {mode,shown};
  if(mode==='manual')return {rates:manualRates(prefs.manual),mode,shown,time:prefs.time,manual:prefs.manual,feed:{}};
  return {...await market(t),mode,shown};
}
onTradeMessage((m,sender)=>{
  if(m.type==='mods'&&[1,2].includes(m.game)&&Array.isArray(m.bases))return getMods(m.game,m.bases);
  if(!sender.url?.startsWith(chrome.runtime.getURL('panel.html')))return;
  if(m.type==='home'&&[1,2].includes(m.game)&&m.site!=='web'&&(m.site==='ninja'||Object.hasOwn(sources,m.site))){
    const g=m.game;
    const url={ninja:'https://poe.ninja/poe'+g+'/economy',trade:g===2?'https://pathofexile2.com/trade/search/poe2':'https://www.pathofexile.com/trade/search',
      craft:craft(g),wiki:wiki(g),db:g===2?'https://poe2db.tw/us/':'https://poedb.tw/us/'}[m.site];
    return (m.newTab?chrome.tabs.create({url}):sender.tab?chrome.tabs.update(sender.tab.id,{url}):chrome.tabs.update({url})).then(()=>true);
  }
  if(m.type==='openSearchTabs'&&Array.isArray(m.urls)&&[1,2].includes(m.game)){
    return (async()=>{
      let opened=0,first=true;
      for(const raw of m.urls){
        const t=tradeURL(raw);
        if(!t?.complete||t.game!==m.game)continue;
        // Each tab runs a search on the trade site, so space them out.
        if(!first)await new Promise(next=>setTimeout(next,1500));
        first=false;
        try{
          await chrome.tabs.create({url:t.url,active:false,...(sender.tab?{windowId:sender.tab.windowId}:{})});
          opened++;
        }catch{/* Continue with the remaining searches and report the count. */}
      }
      return opened;
    })();
  }
  if(m.type==='resumeHistory'&&sender.tab){
    const key='historyView:'+sender.tab.id;
    return chrome.storage.session.get(key).then(async data=>{
      const expiry=data[key];
      if(expiry)await chrome.storage.session.remove(key);
      return expiry>Date.now();
    });
  }
  if(m.type==='navigate'){
    const t=tradeURL(m.url)||referenceURL(m.url);
    if(t?.complete&&sender.tab&&!m.newTab&&m.history===true){
      const key='historyView:'+sender.tab.id;
      return chrome.storage.session.set({[key]:Date.now()+60000}).catch(()=>{}).then(
        ()=>chrome.tabs.update(sender.tab.id,{url:t.url})
      ).then(()=>true,async err=>{await chrome.storage.session.remove(key);throw err});
    }
    if(t?.complete)return (m.newTab?chrome.tabs.create({url:t.url,active:m.background!==true}):sender.tab?chrome.tabs.update(sender.tab.id,{url:t.url}):chrome.tabs.update({url:t.url})).then(()=>true);
  }
  if(m.type==='drawerReady'&&sender.tab)return chrome.tabs.sendMessage(sender.tab.id,{type:'drawerReady'},{frameId:0}).catch(()=>false);
  if(m.type==='snapshot'&&sender.tab)return chrome.tabs.sendMessage(sender.tab.id,{type:'snapshot'},{frameId:0}).catch(()=>null);
  if(m.type==='getContext'&&sender.tab)return chrome.tabs.sendMessage(sender.tab.id,{type:'context'},{frameId:0}).catch(()=>null);
  if(m.type==='dismiss'&&sender.tab)return chrome.tabs.sendMessage(sender.tab.id,{type:'closeDrawer'},{frameId:0}).catch(()=>null);
  if(m.type==='askNinja')return chrome.tabs.create({url:chrome.runtime.getURL('enable.html')}).then(()=>true);
});
async function refreshPermission(){
  await store.set({rateAccess:Date.now()});
}
chrome.permissions.onAdded.addListener(refreshPermission);
chrome.permissions.onRemoved.addListener(refreshPermission);

let allMods;
async function getMods(game,bases){
  allMods??=fetch(chrome.runtime.getURL('mods.json')).then(r=>r.json());
  const key='mods'+game;const data=(await store.get(key))[key]||(await allMods)[game];
  return Object.fromEntries(bases.filter(b=>Number.isInteger(b)&&data[b]).map(b=>[b,data[b]]));
}

onTradeMessage((m,sender)=>{
  if(!sender.tab||sender.frameId!==0||m.type!=='drawer')return;
  const key='drawer:'+sender.tab.id;
  if(typeof m.open==='boolean')return chrome.storage.session.set({[key]:m.open});
  return chrome.storage.session.get(key).then(data=>!!data[key]);
});
chrome.tabs.onRemoved.addListener(id=>chrome.storage.session.remove(['drawer:'+id,'historyView:'+id]));

chrome.runtime.onInstalled.addListener(()=>chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:false}));
