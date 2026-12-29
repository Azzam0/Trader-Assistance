'use strict';
const defaultsPalette=["#493822", "#154538", "#1c3854", "#412b54"];
const standard={layout:'auto',side:'left',theme:'PoE Trade',palette:defaultsPalette,custom:themes.Original,width:355,size:15,newTab:false,compact:false,tabs:['ninja1','ninja2','trade1','trade2','wiki1','wiki2','craft1','craft2','db1','db2','web1']};
let appearance=standard,preferences={track:true,historyLimit:200};
function ink(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b>.179?'#000':'#fff';
}
function paintFolder(label,depth,a){
  const colour=a.palette[depth]||defaultsPalette[depth%4];
  label.style.setProperty('--fill',colour);label.style.setProperty('--ink',ink(colour));
}
let nativeStyles={};
function paint(a){
  const root=document.documentElement;
  root.dataset.theme=a.theme;
  const colours=themes[a.theme]||a.custom;
  ['bg','green','text','dim'].forEach((k,i)=>root.style.setProperty('--'+k,colours[i]));
  const native=nativeStyles['tradeStyle'+(selected)]||{};
  for(const key of ['action','actionInk','actionEdge','label','card'])root.style.removeProperty('--'+key);
  if(a.theme==='PoE Trade'){
    root.style.setProperty('--bg',native.bg||'#000');
    for(const [k,v] of Object.entries(native))if(k!=='font')root.style.setProperty('--'+k,v);
    root.style.setProperty('--green','var(--text)');
  }
  root.style.setProperty('--contrast',ink(colours[1]));
  root.style.colorScheme=ink(colours[0])==='#fff'?'dark':'light';
  root.style.fontSize=a.size+'px';
  document.querySelectorAll('#list summary').forEach(label=>paintFolder(label,+label.parentElement.dataset.level,a));
}
function swatches(id,labels,values){
  $(id).replaceChildren(...labels.map((name,i)=>{
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='color';input.value=values[i]||defaultsPalette[i%4];
    label.append(name,input);return label;
  }));
}
function look(){
  const values=id=>Array.from($(id).querySelectorAll('input'),field=>field.value);
  return {showRates:appearance.showRates!==false,quickVersion:2,layout:$('layout').value,side:$('side').value,quickLinks:$('quick').checked,orb:$('orb').checked,autoData:$('autoData').checked,compact:$('compact').checked,tabs:Array.from($('tabsChoice').querySelectorAll('input:checked'),el=>el.value),theme:$('theme').value,custom:values('custom'),palette:values('palette'),size:+$('size').value,
    width:appearance.width,newTab:$('newTab').checked};
}
function preview(){
  $('custom').hidden=$('theme').value!=='Custom';
  $('limit').disabled=$('unlimited').checked;
  paint(look());
}
function setLook(a){
  $('theme').replaceChildren(...[...Object.keys(themes),'Custom'].map(t=>new Option(t,t)));
  $('layout').value=a.layout;$('side').value=a.side;
  $('theme').value=a.theme;$('size').value=a.size;
  swatches('custom',['Background','Accent','Text','Secondary text'],a.custom);
}
function setPalette(a){
  const depth=folders.reduce((max,f)=>Math.max(max,pathParts(f.id).length),4);
  swatches('palette',Array.from({length:Math.max(depth,appearance.palette.length)},(_,i)=>['Main folders','Subfolders','Nested subfolders','Deep subfolders'][i]||'Nested folders · depth '+(i+1)),a.palette);
}
function openSettings(){
  if(!loaded)return;
  $('library').hidden=true;$('settings').hidden=false;$('prefs').setAttribute('aria-pressed','true');
  for(const section of document.querySelectorAll('#settings>details'))section.open=false;
  setupExtras();
  $('newTab').checked=!!appearance.newTab;$('sameTab').checked=!appearance.newTab;
  $('compact').checked=appearance.compact;
  $('tabsChoice').replaceChildren();
  for(const source of [...Object.keys(sources),'ninja'])for(const g of games){
    if(source==='web'||source==='trade')continue;
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.value=source+g;input.checked=appearance.tabs.includes(input.value);
    label.append(input,tabIcon(source,g),tabName(source,g));$('tabsChoice').append(label);
  }
  $('record').checked=preferences.track;
  $('colourHistory').checked=preferences.colourHistory!==false;
  $('limit').value=preferences.historyLimit||200;$('unlimited').checked=!preferences.historyLimit;
  for(const site of ['wiki','craft','db'])$('site-'+site).checked=iconPrefs[site]!==false;
  setLook(appearance);setPalette(appearance);preview();
  $('findSettings').value='';$('status').textContent='';
  updateHeader();loadOptions();$('settings').scrollTop=0;
  $('findSettings').oninput=()=>{
    const q=$('findSettings').value.toLowerCase().trim();
    for(const block of document.querySelectorAll('#settings>details')){
      block.hidden=(block.id==='ratesSection'&&!current?.league)||!block.textContent.toLowerCase().includes(q);
      if(q&&!block.hidden)block.open=true;
    }
  };
  $('findSettings').oninput();
  $('resetLook').onclick=()=>{setLook(standard);preview()};
  $('resetColours').onclick=()=>{setPalette(standard);preview()};
  $('settings').oninput=ev=>{if(ev.target.closest('#unlimited,#size,#theme,#custom,#palette'))preview()};
  for(const id of ['limit'])$(id).oninvalid=()=>{const d=$(id).closest('details');d.hidden=false;d.open=true};
}
function closeSettings(){
  setAdjust(false);
  $('settings').hidden=true;$('library').hidden=false;$('prefs').setAttribute('aria-pressed','false');
  paint(appearance);window.scrollTo(0,0);
}
