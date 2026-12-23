'use strict';
const command='toggle-trade-slop',everySite='https://*/*';
let originalKey='';
async function setupExtras(){
  $('orb').checked=appearance.orb!==false;
  $('autoData').checked=appearance.autoData!==false;
  $('quick').checked=appearance.quickLinks!==false;
  $('dataReport').textContent='';
  displayHosts();showData();
  originalKey=await browser.runtime.sendMessage({type:'shortcut'});
  $('shortcut').value=originalKey;
}
$('shortcut').onkeydown=e=>{
  if(e.key==='Tab')return;
  e.preventDefault();
  if(e.key==='Backspace'||e.key==='Delete'){$('shortcut').value='';return}
  if(!/^(Key[A-Z]|Digit[0-9]|F\d{1,2})$/.test(e.code))return;
  $('shortcut').value=[e.ctrlKey&&'Ctrl',e.altKey&&'Alt',e.metaKey&&'Command',e.shiftKey&&'Shift',e.code.replace(/^(Key|Digit)/,'')].filter(Boolean).join('+');
};
async function saveShortcut(){
  const shortcut=$('shortcut').value.trim();
  if(shortcut!==originalKey&&!await browser.runtime.sendMessage({type:'setShortcut',shortcut}))throw Error();
}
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
  try{await browser.runtime.sendMessage({type:'updateData'});await showData();$('dataReport').textContent='Check finished. See each game above.'}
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
    if(add){await browser.runtime.sendMessage({type:'askSite',pattern});report.textContent='Confirm access in the new tab.';return}
    await browser.runtime.sendMessage({type:'hostChange',pattern,add:false});
    $('siteOrigin').value='';report.textContent='Website access updated. Reload open pages.';
  }catch{report.textContent='Firefox could not change access. Try the toolbar sidebar.'}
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

browser.storage.onChanged.addListener((c,a)=>{
  if(a!=='local')return;
  if(c.extraSites){
    displayHosts();
    if(c.extraSites.newValue?.length>c.extraSites.oldValue?.length||!c.extraSites.oldValue){

      $('hostStatus').textContent='Access granted. Reload any open pages.';
    }
  }
  if(c.update1||c.update2)showData();
});
