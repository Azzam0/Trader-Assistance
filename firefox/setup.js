
'use strict';
const themes={"PoE Trade":["#1e2124","#f1f2f4","#f1f2f4","#b4bbc6"],"Original": ["#0e1516", "#8be5c6", "#eff6f3", "#a5b9ba"], "Wraeclast": ["#191411", "#f4c479", "#f9eee1", "#c7b59e"], "Breach": ["#191121", "#dda0ff", "#f8efff", "#bfaecf"], "Glacier": ["#0d1a2a", "#7cd5ff", "#eaf5ff", "#a5bbd3"], "Ember": ["#160f11", "#ff8671", "#fff1ed", "#c8adac"], "Ivory": ["#f7f4ec", "#126558", "#212822", "#57655e"], "Black": ["#000000", "#ffffff", "#f9f9f9", "#bababa"], "Grey": ["#383838", "#f7f7f7", "#ffffff", "#d4d4d4"], "Dark": ["#1b1c20", "#abc5ff", "#f0f1f4", "#b1b5be"]};

const defaultsPalette=["#493822", "#154538", "#1c3854", "#412b54"];
const standard={layout:'auto',side:'left',theme:'PoE Trade',palette:defaultsPalette,custom:themes.Original,width:355,size:15,newTab:false,compact:false,tabs:['ninja1','ninja2','trade1','trade2','wiki1','wiki2','craft1','craft2','db1','db2','web1']};

function ink(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b>.179?'#000':'#fff';
}

function swatches(id,labels,values){
  $(id).replaceChildren(...labels.map((name,i)=>{
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='color';input.value=values[i]||defaultsPalette[i%4];
    label.append(name,input);return label;
  }));
}

const $=id=>document.getElementById(id),pages=[...document.querySelectorAll('.page')],root=document.documentElement;
let current=0;
function show(i){
 current=i;$('stage').dataset.step=i;$('stage').hidden=false;$('stage').classList.toggle('welcome',i===0);$('finish').hidden=true;$('wizard').hidden=false;
 pages.forEach((page,n)=>page.hidden=n!==i)
 const n=i+1,count=5
 $('counter').textContent='SETUP  '+n+' / '+count
 $('progress').replaceChildren()
 for(let j=1;j<=count;j++){
  const bar=document.createElement('span')
  if(j<=n)bar.className='done'
  $('progress').append(bar)
 }
 $('back').hidden=i===0;$('skip').textContent='Skip setup'
 $('skip').hidden=i===pages.length-1;$('next').textContent=i===pages.length-1?'Finish':'Next →'
 $('scroll').scrollTop=0
}
$('exit').onclick=()=>closePreview()
$('skip').onclick=()=>closePreview()
$('next').onclick=()=>current===pages.length-1?closePreview(true):show(current+1)
$('back').onclick=()=>show(Math.max(0,current-1))
$('replay').onclick=()=>show(0);$('closeEnd').onclick=()=>{$('finish').hidden=true;$('restart').hidden=false};$('restart').onclick=()=>{$('restart').hidden=true;show(0)}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('info').open){if(!$('finish').hidden)$('closeEnd').click();else if(!$('stage').hidden)closePreview()}})
$('theme').replaceChildren(...[...Object.keys(themes),'Custom'].map(k=>new Option(k,k)))
$('size').value=standard.size
swatches('palette',['Main folders','Subfolders','Nested subfolders','Deep subfolders'],defaultsPalette)
swatches('custom',['Background','Accent','Text','Muted'],themes.Original)
function colors(){
 const key=$('theme').value,custom=key==='Custom';$('custom').hidden=!custom
 const a=custom?[...$('custom').querySelectorAll('input')].map(x=>x.value):themes[key],light=ink(a[0])==='#000'
 const vars={bg:key==='PoE Trade'?'#050506':a[0],green:a[1],text:a[2],dim:a[3],accent:key==='PoE Trade'?'#e2bc76':a[1],sample:light?'#eeeae3':'#0e0f11',rare:light?'#6a470e':'#ffff77',card:light?'#e2dfd8':'#1e2124',border:light?'#b2afa8':'#474b50'}
 root.style.colorScheme=light?'light':'dark'
 for(const [k,v] of Object.entries(vars))root.style.setProperty('--'+k,v)
 for(const id of ['palette','custom'])[...$(id).querySelectorAll('input')].forEach((x,i)=>{
 x.parentElement.style.background=x.value;x.parentElement.style.color=ink(x.value)
 if(id==='palette'&&i<2){let k=i?'sub':'main';root.style.setProperty('--'+k,x.value);root.style.setProperty('--'+k+'Ink',ink(x.value))}
 })
 $('list').style.fontSize=$('size').value+'px'
}
for(const id of ['theme','palette','custom','size'])$(id).oninput=colors
colors()
$('quick').checked=true
$('quick').onchange=()=>{all('#quickGrid input').forEach(el=>el.disabled=!$('quick').checked)}
let game=1
const all=q=>[...document.querySelectorAll(q)]
function explain(id){

 all('.detail').forEach(d=>d.hidden=d.id!=='info'+id)
 $('info').showModal();$('info').scrollTop=0
}
all('[data-help]').forEach(b=>{
 const title=$('info'+b.dataset.help).querySelector('h2').textContent
 b.title=title;b.setAttribute('aria-label','Explain '+title);b.onclick=()=>explain(b.dataset.help)
})
$('dismiss').onclick=()=>$('info').close()
function paintFolder(label,depth,a){
  const colour=a.palette[depth]||defaultsPalette[depth%4];
  label.style.setProperty('--fill',colour);label.style.setProperty('--ink',ink(colour));
}
function shortNumber(value){
  return value.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:2});
}
function adaptive(n){
  const a=Math.abs(n),digits=a>=100?0:a>=1?1:a?Math.min(18,1-Math.floor(Math.log10(a))):0;
  return n.toLocaleString('en-US',{maximumFractionDigits:digits});
}
function live(){
 const rate=$('showRates').checked,compact=$('compact').checked
 $('rates7').hidden=!rate
 const fmt=compact?shortNumber:adaptive
 $('ex7').textContent=fmt(15180)
 $('ch7').textContent=fmt(1362)
 for(const name of all('#histRows [data-sample]')){
   if($('colourHistory').checked)name.dataset.historyRarity=name.dataset.sample;
   else delete name.dataset.historyRarity;
 }
 $('histRows').hidden=!$('record').checked
 $('histOff').hidden=$('record').checked
 $('dataNote').textContent=$('autoData').checked?'Check for updated bases, modifiers and tiers.':'Check manually in Settings → Game data.'
 const a={palette:all('#palette input').map(x=>x.value)}
 all('#list summary').forEach((row,i)=>paintFolder(row,i,a))
 all('[data-game]').forEach((b,i)=>b.setAttribute('aria-selected',String(i===game)))
 const list=$('quickGrid').children[game]
 $('quickLinks').replaceChildren()
 if($('quick').checked)for(const x of list.querySelectorAll('input:checked')){
 const link=document.createElement('button');link.type='button';link.disabled=true;link.append(x.nextElementSibling.cloneNode(),x.parentElement.textContent.trim());$('quickLinks').append(link)
 }
 $('emptyLinks').hidden=!!$('quickLinks').childElementCount
 $('liveLinks').replaceChildren()
 const imgs=$('quickGrid').children[1].querySelectorAll('img')
 all('#sites input').forEach((x,i)=>{if(x.checked){const img=imgs[i+1].cloneNode();img.title=x.parentElement.querySelector('b').textContent;$('liveLinks').append(img)}})
 $('priceLinks').replaceChildren(...Array.from($('liveLinks').children,x=>x.cloneNode(true)))
 const copyLabel=document.createElement('span');copyLabel.append($('copyGlyph').content.cloneNode(true),'Copy item');$('priceLinks').append(copyLabel)
 if(!$('liveLinks').childElementCount)$('liveLinks').textContent='Item links hidden'
}
all('[data-game]').forEach(b=>b.onclick=()=>{game=+b.dataset.game;live()})
function update(e){

 if(e.target.closest('#quickGrid'))game=[...$('quickGrid').children].findIndex(c=>c.contains(e.target))
 if(e.target.closest('#theme,#size,#palette,#custom'))colors()
 live()
}
document.addEventListener('input',update);document.addEventListener('change',update)
live()


const api=browser, storage=api.storage.local;
const sites=['wiki','craft','db'];
const tabs=[1,2].flatMap(g=>[...sites,'ninja'].map(site=>site+g));
const key=new URLSearchParams(location.search).get('market');
const marketKey=key?.startsWith('settings:[')?key:null;
const keys=['appearance','track','colourHistory','iconPrefs',...(marketKey?[marketKey]:[])];
let saving=false,ready=false;
async function init(){
 const data=await storage.get(keys),a={...standard,...data.appearance};
 game=location.hash==='#1'?0:1;
 for(const k of ['layout','side','theme','size'])$(k).value=a[k];
 for(const k of ['palette','custom'])all('#'+k+' input').forEach((el,i)=>el.value=a[k][i]||el.value);
 all('#sites input').forEach((el,i)=>el.checked=data.iconPrefs?.[sites[i]]!==false);
 all('#quickGrid input').forEach((el,i)=>el.checked=a.tabs.includes(tabs[i])||(a.quickVersion!==2&&tabs[i].startsWith('ninja')));
 $('quick').checked=a.quickLinks!==false;
 $('quick').onchange();
 $('compact').checked=!!a.compact;
 $('record').checked=data.track!==false;
 $('colourHistory').checked=data.colourHistory!==false;
 $('autoData').checked=a.autoData!==false;
 $('showRates').checked=marketKey?data[marketKey]?.mode!=='off':a.showRates!==false;
 document.querySelector('input[name=setupTab][value='+(a.newTab?'new':'same')+']').checked=true;
 colors();live();show(0);ready=true;
}
async function closePreview(done=false){
 if(saving||(!ready&&done))return;
 saving=true;
 try{
  const patch={setupComplete:true};
  if(done){
   const data=await storage.get(keys),a=data.appearance||{};
   const colours=id=>all('#'+id+' input').map(el=>el.value);
   const enabled=all('#quickGrid input').flatMap((el,i)=>el.checked?[tabs[i]]:[]);
   patch.appearance={...a,layout:$('layout').value,side:$('side').value,theme:$('theme').value,size:+$('size').value,
    custom:colours('custom'),palette:[...colours('palette'),...(a.palette||[]).slice(4)],
    quickLinks:$('quick').checked,quickVersion:2,tabs:[...(a.tabs||standard.tabs).filter(k=>!tabs.includes(k)),...enabled],
    compact:$('compact').checked,newTab:document.querySelector('input[name=setupTab]:checked').value==='new',autoData:$('autoData').checked};
   patch.iconPrefs={...data.iconPrefs};
   all('#sites input').forEach((el,i)=>patch.iconPrefs[sites[i]]=el.checked);
   patch.track=$('record').checked;
   patch.colourHistory=$('colourHistory').checked;
   const rates=$('showRates').checked;
   if(marketKey){
    const pref=data[marketKey]||{},source=pref.mode==='off'?pref.source||'auto':pref.mode||'auto';
    if(rates!==(pref.mode!=='off'))patch[marketKey]={...pref,mode:rates?source:'off',source};
   }else patch.appearance.showRates=rates;
  }
  await storage.set(patch);
  parent.postMessage('ta-setup-dismiss','*');
 }catch{saving=false;$('saveError').textContent='Could not save setup. Try again.'}
}
init().catch(()=>$('saveError').textContent='Could not load settings. Close and reopen setup.');
