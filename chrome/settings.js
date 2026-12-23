'use strict';
const command='toggle-trade-slop',everySite='https://*/*';
let originalKey='';
async function setupExtras(){
  $('orb').checked=appearance.orb!==false;
  $('autoData').checked=appearance.autoData!==false;
  $('quick').checked=appearance.quickLinks!==false;
  $('dataReport').textContent='';
  displayHosts();showData();
  originalKey=await sendTradeMessage({type:'shortcut'});
  $('shortcut').value=originalKey;
}
$('shortcut').readOnly=true;
$('chromeKeys').onclick=()=>chrome.tabs.create({url:'chrome://extensions/shortcuts'});
async function saveShortcut(){}
async function showData(){
  const data=await store.get(['update1','update2']);
  const date=t=>{
    const d=new Date(t),pad=n=>String(n).padStart(2,'0');
    return d.toLocaleDateString('en-GB')+' '+pad(d.getHours()%12||12)+':'+pad(d.getMinutes())+(d.getHours()<12?' AM':' PM');
  };
  const stamp=g=>data['update'+g]?.updated?'Last updated: '+date(data['update'+g].updated):'Bundled data · 19/12/2026';
  $('updated').textContent=stamp(selected);
  $('fresh').replaceChildren(...games.map(g=>{
    const entry=data['update'+g],el=document.createElement('p');
    el.textContent='PoE '+g+' · '+stamp(g)+'\nLast check · '+(entry?.checked?date(entry.checked):'Never')+(entry?.failed?' · Failed, previous data retained':'');
    return el;
  }));
}
$('updateData').onclick=async()=>{
  $('updateData').disabled=true;$('dataReport').textContent='Checking both games…';
  try{await sendTradeMessage({type:'updateData'});await showData();$('dataReport').textContent='Check finished. See each game above.'}
  catch{$('dataReport').textContent='Could not check for updates.'}
  finally{$('updateData').disabled=false}
};
async function displayHosts(){
  const {extraSites=[]}=await store.get('extraSites');
  $('hosts').replaceChildren(...extraSites.map(pattern=>{
    const row=document.createElement('div');row.className='line';
    row.append(pattern===everySite?'All HTTPS sites':new URL(pattern).hostname,button('Remove','Remove '+pattern,()=>changeHost(pattern,false)));
    return row;
  }));
}
async function changeHost(pattern,add){
  const report=$('hostStatus');
  try{
    if(add){await sendTradeMessage({type:'askSite',pattern});report.textContent='Confirm access in the new tab.';return}
    await sendTradeMessage({type:'hostChange',pattern,add:false});
    $('siteOrigin').value='';report.textContent='Website access updated. Reload open pages.';
  }catch{report.textContent='Chrome could not change access. Try the toolbar sidebar.'}
  displayHosts();
}
$('grant').onclick=()=>{
  try{
    const value=$('siteOrigin').value.trim(),u=new URL(value.includes('://')?value:'https://'+value);
    if(u.protocol!=='https:'||u.port||u.username||u.password||u.hostname.includes('*'))throw Error();
    return changeHost(u.origin+'/*',true);
  }catch{$('hostStatus').textContent='Enter a valid HTTPS website address.'}
};
$('every').onclick=()=>changeHost(everySite,true);

chrome.storage.onChanged.addListener((c,a)=>{
  if(a!=='local')return;
  if(c.extraSites){
    displayHosts();
    if(c.extraSites.newValue?.length>c.extraSites.oldValue?.length||!c.extraSites.oldValue){

      $('hostStatus').textContent='Access granted. Reload any open pages.';
    }
  }
  if(c.update1||c.update2)showData();
});
