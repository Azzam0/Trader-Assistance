'use strict';
const $=id=>document.getElementById(id);
const store=chrome.storage.local;
let saved=[],recent=[],mode='saved',current=null,editing='',toast,market={},marketKey='',lastTab,request=0,sequence=0;
const closedFolders={1:new Set(),2:new Set()};
function rememberFold(id,closed){
  const set=closedFolders[selected];
  if(!id||set.has(id)===closed)return;
  if(closed)set.add(id);else set.delete(id);
  store.set({['closedFolders'+selected]:[...set]}).catch(()=>notice('Could not remember folder state.'));
}
const folded={has:id=>closedFolders[selected].has(id),delete:id=>rememberFold(id,false),add:id=>rememberFold(id,true)};
let folders=[],into='',renaming='',iconPrefs={};
const embedded=window!==window.top;
const openTab=url=>embedded?window.open(url,'_blank','noopener,noreferrer'):chrome.tabs.create({url});
$('close').onclick=()=>embedded?sendTradeMessage({type:'dismiss'}):chrome.windows.getCurrent().then(w=>chrome.sidePanel.close({windowId:w.id}));
const checkedLink=url=>{const t=tradeURL(url)||referenceURL(url);return t?.complete?t.url:null};
function notice(s){clearTimeout(toast);$('notice').textContent=s;$('notice').hidden=false;toast=setTimeout(()=>$('notice').hidden=true,2800)}
function button(label,title,fn){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;
  b.setAttribute('aria-label',title);b.onclick=fn;return b;
}
const games=[1,2],empty=()=>({saved:[],folders:[]});
let selected=2,library={1:empty(),2:empty()},allHistory=[],loaded=false,gallery=gameIcons[2],fixedParent='';
const catalogs=games.map(g=>new Map(Object.values(gameIcons[g]).flatMap(Object.entries)));
const icons=new Map(catalogs.flatMap(m=>[...m]));
function compatibleIcon(id,g){
  if(catalogs[g-1].has(id))return id;
  const label=icons.get(id);
  return [...catalogs[g-1]].find(([key,name])=>name===label||name===label+' Tablet')?.[0]||'';
}
function splitGames(data,preferred){
  const tree=unpack(data),parts={1:empty(),2:empty()};
  const flags=new Map(tree.folders.map(f=>[f.id,new Set()]));
  for(const entry of tree.saved){
    const trade=tradeURL(entry.url),page=trade?null:referenceURL(entry.url,data.game||preferred);
    if(!trade&&!page)throw Error('Invalid link');
    const g=trade?.game||(page.site==='web'?(data.game||preferred):page.game);
    if(!games.includes(g))throw Error('Invalid game');
    if(data.game&&g!==data.game)throw Error('Wrong game');
    parts[g].saved.push(entry);flags.get(entry.folder).add(g);
  }
  for(const f of [...tree.folders].reverse()){
    if(f.parent)for(const g of flags.get(f.id))flags.get(f.parent).add(g);
  }
  for(const f of tree.folders){
    const keep=flags.get(f.id);
    if(!keep.size){
      const parent=flags.get(f.parent);
      const inferred=games.filter(g=>catalogs[g-1].has(f.icon));
      const target=data.game||(inferred.length===1?inferred[0]:preferred);
      keep.add(parent&&!parent.has(target)?[...parent][0]:target);
    }
    for(const g of keep)parts[g].folders.push({...f,icon:compatibleIcon(f.icon,g)});
  }
  return parts;
}
const bucket=()=>'library'+selected;
function activeBook(){return library[selected]}
function pageGame(t){return !t||t.site==='web'||t.ambiguous?null:t.game}
function tabIcon(source,g){
  if(source==='ninja')return icon('ninja.png',g);
  if(source==='web')return glyph('link');
  const img=icon(source==='trade'?'game'+g+'.png':source==='wiki'?(g===1?'wiki.ico':'wiki2.ico'):source==='db'?'db.png':'coe.ico',g);
  img.alt='';return img;
}
function tabName(source,g){return (source==='ninja'?'POE Ninja':sources[source])+' '+g}
function glyph(key){
  const paths={tabs:'M7 3H21V17H7ZM7 7H21M3 7V21H17',home:'M12 3V21M7 21H17M3 6H21M6 6L2 15H10L6 6M18 6L14 15H22L18 6M2 15Q6 20 10 15M14 15Q18 20 22 15',bookmark:'M5 3H19V21L12 16L5 21ZM12 6V13M8.5 9.5H15.5',check:'M4 12L10 18L20 6',undo:'M4 11L10 5M4 11L10 17M4 11H14Q21 11 21 19',edit:'M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10',delete:'M3 6H21M6 6L7 21H17L18 6M9 6V3H15V6M10 10V17M14 10V17',move:'M3 7H16M11 2L16 7L11 12M21 17H8M13 12L8 17L13 22',copy:'M9 9H21V21H9ZM5 15H3V3H15V5',saved:'M4 3H16L21 8V21H4ZM8 3V9H16V3M8 21V14H17V21M13 5V7',recent:'M3 11A9 9 0 1 1 5 18M3 5V11H9M12 7V12L16 14',addFolder:'M2 6V20H22V6H11L9 3H2ZM12 10V16M9 13H15',import:'M12 2V15M7 10L12 15L17 10M3 16V21H21V16',export:'M12 15V2M7 7L12 2L17 7M3 16V21H21V16',link:'M10 14L14 10 M7 11L4 14A4 4 0 0 0 10 20L13 17 M11 7L14 4A4 4 0 0 1 20 10L17 13'};
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',paths[key]);svg.append(path);return svg;
}
for(const [id,label] of Object.entries({addFolder:'New folder',import:'Import',export:'Export'}))$(id).replaceChildren(glyph(id),label);
function tabs(){
  for(const g of games){
    const b=$('game'+g),active=selected===g;
    b.setAttribute('role','tab');b.setAttribute('aria-selected',String(active));b.removeAttribute('aria-pressed');b.tabIndex=active?0:-1;
    b.onclick=()=>{selectGame(g,true);store.set({lastGame:g})};
    b.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const other=$('game'+(e.key==='Home'?1:e.key==='End'?2:3-g));other.click();other.focus()}};
  }
  const links=['wiki','craft','db','ninja'].filter(k=>appearance.tabs.includes(k+selected));
  const home=button('','PoE '+selected+' Trade home',()=>sendTradeMessage({type:'home',site:'trade',game:selected,newTab:true}));
  home.id='tradeHome';home.append(glyph('home'));
  $('tradeHome')?.remove();$('librarySearch').append(home);
  $('quickLinks').hidden=appearance.quickLinks===false||!links.length;
  $('quickLinks').replaceChildren(...links.map(source=>{
    const g=selected,name=source==='ninja'?'POE Ninja':sources[source],b=button('',name+' · PoE '+g,()=>sendTradeMessage({type:'home',site:source,game:g,newTab:true}));
    b.id=source+g;b.append(tabIcon(source,g),source==='db'&&g===2?'PoE2DB':name);return b;
  }));
  showData();
}
function selectGame(g,reset=false){
  if(reset){
    $('filter').value='';mode='saved';
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
  }
  selected=g;gallery=gameIcons[g];
  if($('settings').hidden&&appearance.theme==='PoE Trade')paint(appearance);
  ({saved,folders}=activeBook());
  recent=allHistory.filter(e=>tradeURL(e.url)?.game===g);
  tabs();
  $('group').replaceChildren(...Object.keys(gallery).map(k=>new Option(k,k)));
  render();
}
const saveState=patch=>store.set({[bucket()]:{saved,folders,...patch}});


const folderBy=id=>folders.find(f=>f.id===id);
function pathParts(id){
  const nodes=[];
  while(id){
    const f=folderBy(id);
    if(!f||nodes.includes(f))throw Error('Invalid folder tree');
    nodes.unshift(f);id=f.parent;
  }
  return nodes;
}
const pathName=id=>pathParts(id).map(f=>f.name).join(' / ');

let rateBook={};
const validUnit=u=>typeof u==='string'&&Object.hasOwn(orbs,u);
const safePrice=p=>validUnit(p?.id)&&Number.isFinite(p.amount)&&p.amount>=0&&p.amount<=1e12?{id:p.id,amount:p.amount}:null;
const safeTime=n=>Number.isSafeInteger(n)&&n>0&&n<=8640000000000000?n:null;
const dateLabel=n=>n?new Date(n).toLocaleDateString('en-GB',{day:'2-digit',month:'2-digit',year:'numeric'}):'Date unknown';
function ratesFor(t){
  const prefs=rateBook[settingsKey(t)];
  if((prefs?.mode==='off'?prefs.source:prefs?.mode)==='manual')return manualRates(prefs.manual);
  if(marketKey===keyOf(t)&&market.mode==='auto'&&market.rates&&!(rateBook['price:'+keyOf(t)]?.time>market.time))return market.rates;
  return rateBook['price:'+keyOf(t)]?.rates||{};
}
const precise=n=>n.toLocaleString('en-US',{maximumFractionDigits:Math.abs(n)<0.001?12:8});
function money(amount,id,game){
  const el=document.createElement('span');
  el.className='money';el.title=precise(amount)+' '+orbs[id];
  el.append(appearance.compact&&amount>=1000?shortNumber(amount):precise(amount),icon(id,game));return el;
}
async function fillMissingRates(folder){
  if(!folder.unit)return;
  const missing=new Map();
  for(const entry of saved){
    const t=tradeURL(entry.url);
    if(!t||!entry.price||entry.price.id===folder.unit||!pathParts(entry.folder).some(n=>n.id===folder.id))continue;
    const prefs=rateBook[settingsKey(t)];
    if(prefs?.mode&&prefs.mode!=='auto')continue;
    if(!Number.isFinite(convert(ratesFor(t),entry.price.id,folder.unit,1)))missing.set(keyOf(t),t.url);
  }
  for(const url of missing.values())await sendTradeMessage({type:'rates',url}).catch(()=>null);
  if(missing.size)await read();
}
function doneMark(){
  const mark=document.createElement('span');
  mark.className='folderDone';mark.title='Complete';
  mark.setAttribute('role','img');mark.setAttribute('aria-label','Complete');
  mark.append(glyph('check'));return mark;
}
function totalCost(entries,id){
  entries=entries.filter(e=>tradeURL(e.url));
  if(!id||!entries.length)return null;
  let amount=0,included=0,left=0,pricedLeft=0;
  const leagues=new Set();
  for(const entry of entries){
    const price=entry.price;
    if(!price)continue;
    const t=tradeURL(entry.url);
    const n=price.id===id||!price.amount?price.amount:convert(ratesFor(t),price.id,id,price.amount);
    if(!Number.isFinite(n))continue;
    if(!entry.done){left+=n;pricedLeft++}
    leagues.add(keyOf(t));amount+=n;included++;
  }
  const el=document.createElement('span');el.className='cost';
  if(entries.some(e=>e.done)){
    const row=document.createElement('span'),old=document.createElement('s'),next=document.createElement('span');
    row.className='money';
    const show=n=>appearance.compact&&n>=1000?shortNumber(n):adaptive(n);
    if(included){old.textContent=show(amount);old.title=precise(amount);row.append(old)}
    if(entries.every(e=>e.done)){
      if(included)row.append(icon(id,selected));
      row.append(doneMark());
    }else{
      next.textContent=pricedLeft?show(left):'—';next.title=pricedLeft?precise(left):'No remaining prices';
      row.append(next,icon(id,selected));
    }
    el.append(row);
  }else if(included){const m=money(amount,id,selected);if(!appearance.compact||amount<1000)m.firstChild.textContent=adaptive(amount);el.append(m)}
  if(!included){
    const unavailable=money(0,id,selected);
    unavailable.firstChild.textContent='—';unavailable.title='No price or rate available for '+orbs[id];
    el.replaceChildren(unavailable);
    if(entries.every(e=>e.done))unavailable.append(doneMark());
  }
  if(included<entries.length){
    el.classList.add('partial');el.append(included+'/'+entries.length+' priced');
    el.title='Some items have no price or exchange rate. Only priced items are included.';
  }else el.title='Total for this folder and all subfolders in '+orbs[id]+(leagues.size>1?' · Multiple leagues':'');
  return el;
}
function suggestName(folder){
  const list=saved.filter(e=>e.folder===folder);
  let n=list.length+1;
  while(list.some(e=>e.name.toLowerCase()==='item '+n))n++;
  return 'Item '+n;
}
async function snapshot(){
  try{
    if(embedded)return await sendTradeMessage({type:'snapshot'});
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    return await chrome.tabs.sendMessage(tab.id,{type:'snapshot'},{frameId:0});
  }catch{return null}
}
async function newSearch(folder){
  const game=selected;
  const view=await snapshot();
  if(game!==selected||!folderBy(folder))return;
  if(view?.mismatch){notice('The URL is for '+view.league+'. Search in '+view.selectedLeague+' before saving.');return}
  if(!view?.complete||(pageGame(view)&&pageGame(view)!==game)){
    notice('Open a matching page for PoE '+game+'.');return;
  }
  if(view.ambiguous){
    const u=new URL(view.url);u.searchParams.set('game','poe'+game);view.url=u.href;
  }
  editor(folder,view);
}
async function replaceSearch(entry){
  const game=selected,view=await snapshot();
  if(game!==selected||!saved.some(s=>s.url===entry.url))return;
  if(view?.mismatch){notice('The URL is for '+view.league+'. Search in '+view.selectedLeague+' before saving.');return}
  if(!view?.complete||view.site||view.game!==game){notice('Open a matching page for PoE '+game+'.');return}
  if(!confirm('Replace “'+entry.name+'” with the current search? The old link cannot be restored.'))return;
  editor(entry.folder,{...view,name:entry.name});
  editing=entry.url;
  $('title').textContent='Replace search';
  if(!view.price)putPrice(entry,true);
}
function previewUnit(name){
  const img=$(name+'Img'),unit=$(name).value;
  img.hidden=!unit;
  const pick=$(name+'Picker');
  pick.textContent=$(name).selectedOptions[0].textContent;
  pick.setAttribute('aria-label',(name==='unit'?'Price currency, ':'Total currency, ')+pick.textContent);
  if(unit)img.src=chrome.runtime.getURL('icons/'+currencyFile(unit,selected));
}
for(const id of ['unit','totalUnit']){
  for(const k of ['divine','chaos','exalted','mirror'])$(id).add(new Option(orbs[k],k));
  const select=$(id),pick=button('','Choose currency',()=>{
    const opened=options.matches(':popover-open');
    if(opened){options.hidePopover();return}
    options.replaceChildren(...[...select.options].map(o=>{
      const choice=button(o.textContent,o.textContent,()=>{
        select.value=o.value;select.dispatchEvent(new Event('change'));
        options.hidePopover();pick.focus({preventScroll:true});
      });
      if(o.value)choice.prepend(icon(o.value,selected));
      choice.setAttribute('aria-pressed',String(o.selected));
      return choice;
    }));
    const r=pick.getBoundingClientRect();
    options.style.width=Math.min(innerWidth-12,Math.max(210,r.width))+'px';
    options.style.left=Math.max(6,Math.min(r.left,innerWidth-parseFloat(options.style.width)-6))+'px';
    options.showPopover();
    options.style.top=Math.max(6,r.bottom+options.offsetHeight+6<=innerHeight?r.bottom+2:r.top-options.offsetHeight-2)+'px';
    options.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  });
  pick.id=id+'Picker';pick.className='currencyPick';
  const options=document.createElement('div');options.className='currencyOptions';options.popover='auto';
  select.hidden=true;select.after(pick);select.closest('dialog').append(options);
  pick.popoverTargetElement=options;
  pick.addEventListener('click',e=>e.preventDefault());
  options.onkeydown=e=>{
    const all=[...options.children],i=all.indexOf(document.activeElement);
    if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();all[(i+(e.key==='ArrowUp'?-1:1)+all.length)%all.length].focus()}
  };
  select.closest('dialog').addEventListener('close',()=>{if(options.matches(':popover-open'))options.hidePopover()});
  $(id).onchange=()=>{previewUnit(id);if(id==='unit')manualEntry()};
}
function manualEntry(){
  $('priceHint').textContent=$('amount').value?'Manual price':'No price. This item will be excluded from totals.';
}
$('amount').oninput=manualEntry;
function putPrice(entry,edit){
  const price=safePrice(entry.price);
  $('amount').value=price?.amount??'';
  $('unit').value=price?.id||folderBy(into)?.unit||'divine';previewUnit('unit');
  $('priceHint').textContent=edit?(price?'Saved price':'No price saved.'):
    price?'Lowest loaded price'+(entry.converted?' · Converted':'')+(entry.skipped?' · Some listings excluded':''):
    entry.unavailable?'Rates unavailable for comparison. Enter a price.':'No comparable listing found. Enter a price or leave blank.';
}
$('useLowest').onclick=async()=>{
  const item=await snapshot();
  if(!item?.price||item.url!==$('url').value){$('priceHint').textContent='Open this saved search to update its price.';return}
  putPrice(item,false);
};

function unpack(data){
  if(!Array.isArray(data.saved)||!Array.isArray(data.folders||[]))throw Error();
  const map=new Map(),entries=[];
  function legacy(name){
    const id=clean(name)||'Imported';
    if(!map.has(id))map.set(id,{id,name:id,parent:'',icon:'',unit:'divine'});
    return id;
  }
  for(const f of data.folders||[]){
    if(typeof f==='string'){legacy(f);continue}
    if(typeof f?.id!=='string'||!f.id||!clean(f.name)||map.has(f.id))throw Error();
    map.set(f.id,{id:f.id,name:clean(f.name),parent:f.parent||'',icon:icons.has(f.icon)?f.icon:(Object.hasOwn(oldMechanics,f.icon)?oldMechanics[f.icon]:''),unit:f.unit===''?'':validUnit(f.unit)?f.unit:'divine'});
  }
  for(const s of data.saved){
    const url=checkedLink(s.url),name=clean(s.name);
    if(!url||!name)throw Error();
    entries.push({url,name,price:tradeURL(url)?safePrice(s.price):null,savedAt:safeTime(s.savedAt),done:!!tradeURL(url)&&s.done===true,folder:map.has(s.folder)?s.folder:legacy(s.folder)});
  }
  const ordered=[],seen=new Set(),depths=new Map();
  for(const node of map.values()){
    const stack=[];
    let n=node;
    while(!seen.has(n.id)){
      if(stack.includes(n))throw Error();
      stack.push(n);
      if(!n.parent)break;
      n=map.get(n.parent);
      if(!n)throw Error();
    }
    for(const row of stack.reverse()){
      const depth=(depths.get(row.parent)||0)+1;
      if(depth>100)throw Error('Folder tree too deep');
      depths.set(row.id,depth);seen.add(row.id);ordered.push(row);
    }
  }
  return {folders:ordered,saved:entries};
}
// Set unreadable links aside so one of them cannot block the whole library.
function separateLinks(book){
  const readable=[],unreadable=[];
  for(const entry of Array.isArray(book.saved)?book.saved:[])
    (checkedLink(entry?.url)&&clean(entry.name)?readable:unreadable).push(entry);
  return {book:{...book,saved:readable},unreadable};
}
async function setAsideUnreadable(data){
  const patch={};
  let count=0;
  for(const g of games){
    const {book,unreadable}=separateLinks(data['library'+g]);
    if(!unreadable.length)continue;
    const key='unreadable'+g,previous=(await store.get(key))[key]||[];
    patch[key]=[...previous,...unreadable];
    patch['library'+g]=data['library'+g]=book;
    count+=unreadable.length;
  }
  if(!count)return;
  await store.set(patch);
  notice(count+' saved '+(count===1?'link':'links')+' could not be read.');
}
function mergeBackup(data,{saved,folders}){
  const incoming=unpack(data),next=[...folders],ids=new Map(),links=new Map(saved.map(s=>[s.url,s]));
  for(const f of incoming.folders){
    const parent=ids.get(f.parent)||'';
    let dest=next.find(x=>x.parent===parent&&x.name.toLowerCase()===f.name.toLowerCase());
    if(!dest){dest={...f,parent,id:crypto.randomUUID()};next.push(dest)}
    ids.set(f.id,dest.id);
  }
  for(const e of incoming.saved)if(!links.has(e.url))links.set(e.url,{...e,folder:ids.get(e.folder)});
  return {folders:next,saved:[...links.values()]};
}
let menuOwner;
function closeActions(){
  const box=$('actions');
  if(box.matches(':popover-open'))box.hidePopover();
  menuOwner?.setAttribute('aria-expanded','false');menuOwner=null;
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#actions,.more'))closeActions()},true);
window.addEventListener('blur',closeActions);
window.addEventListener('message',e=>{if(e.source===parent&&e.data==='ts-dismiss-menu')closeActions()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menuOwner){menuOwner.focus();closeActions()}});
$('library').addEventListener('scroll',closeActions);
function deleteBranch(id){
  const ids=new Set(folders.filter(f=>pathParts(f.id).some(a=>a.id===id)).map(f=>f.id));
  const count=saved.filter(e=>ids.has(e.folder)).length;
  if(!ids.size||!confirm('Delete “'+folderBy(id).name+'” including '+(ids.size-1)+' subfolders and '+count+' saved links? This cannot be undone.'))return;
  saveState({folders:folders.filter(f=>!ids.has(f.id)),saved:saved.filter(e=>!ids.has(e.folder))}).then(read).catch(()=>notice('Could not delete folder.'));
}
function menu(title,buttons){
  for(const b of buttons){
    const action=b.textContent.split(' ')[0];
    const key=({Open:'tabs',Mark:'check',Undo:'undo',Export:'export',Edit:'edit',Rename:'edit',Replace:'bookmark',New:'addFolder',Delete:'delete',Move:'move',Copy:'copy'})[action];
    if(key)b.prepend(glyph(key));
    if(key==='delete')b.classList.add('danger');
  }
  const trigger=button('⋯','Actions for '+title,ev=>{
    ev.preventDefault();ev.stopPropagation();
    const same=menuOwner===trigger;
    closeActions();if(same)return;
    menuOwner=trigger;trigger.setAttribute('aria-expanded','true');
    const box=$('actions');
    box.replaceChildren(...buttons);
    box.showPopover();
    const rect=trigger.getBoundingClientRect();
    box.style.top=Math.max(4,Math.min(rect.bottom+3,innerHeight-box.offsetHeight-6))+'px';
    buttons.find(b=>!b.disabled)?.focus({preventScroll:true});
  });
  trigger.className='more';trigger.setAttribute('aria-expanded','false');return trigger;
}
$('actions').addEventListener('click',ev=>{if(ev.target.closest('button'))closeActions()},true);
function moveSearch(entry,branch=false){
  const label=branch?'Move folder':'Move search';
  $('moveTitle').textContent=$('moveNow').textContent=label;
  const original=branch?entry.parent:entry.folder;
  const game=selected;
  const dialog=$('relocate'),dest=$('dest');
  $('origin').textContent=entry.name+' · '+(pathName(original)||'Top level');
  const options=folders.filter(f=>!branch||!pathParts(f.id).some(n=>n.id===entry.id)).map(f=>[pathName(f.id),f.id]).sort(([a],[b])=>a.localeCompare(b));
  if(branch)options.unshift(['Top level','']);
  function preview(){
    const id=dest.value;
    $('moveNow').disabled=dest.selectedIndex<0||id===original;
  }
  function choices(){
    dest.replaceChildren(...options.filter(([name])=>name.toLowerCase().includes($('findFolder').value.toLowerCase())).map(([name,id])=>new Option(name,id)));
    dest.value=original;preview();
  }
  $('findFolder').value='';$('findFolder').oninput=choices;dest.onchange=preview;choices();
  $('cancelMove').onclick=()=>dialog.close();
  $('moveNow').onclick=async()=>{
    const folder=dest.value;
    if(game!==selected||dest.selectedIndex<0)return;
    if(branch){
      const f=folderBy(entry.id);
      if(!f||f.parent!==original||(folder&&!folderBy(folder))||pathParts(folder).includes(f))return;
      if(folders.some(x=>x.parent===folder&&x.name.toLowerCase()===f.name.toLowerCase())){
        $('origin').textContent='A folder with this name already exists there.';return;
      }
      try{
        const next=unpack({saved,folders:folders.map(x=>x.id===f.id?{...x,parent:folder}:x)});
        await saveState({folders:next.folders});
        for(const a of pathParts(folder))folded.delete(a.id);
        $('filter').value='';dialog.close();await read();notice('Moved to '+(pathName(folder)||'top level'));
      }catch{$('origin').textContent='Cannot move this folder. Check the nesting depth.'}
      return;
    }
    if(!folderBy(folder)||!saved.some(x=>x.url===entry.url))return;
    for(const f of pathParts(folder))folded.delete(f.id);
    $('filter').value='';
    await saveState({saved:saved.map(x=>x.url===entry.url?{...x,folder}:x)});
    dialog.close();await read();notice('Moved to '+pathName(folder));
  };
  dialog.showModal();
}
// Background updates wait while a menu or a drag is in use.
let outdated=false;
function renderWhenIdle(){
  if(menuOwner||libDrag)outdated=true;else render();
}
function render(){
  outdated=false;
  cancelLibraryDrag();closeActions();const list=$('list');list.replaceChildren();
  const history=mode==='recent',q=$('filter').value.trim().toLowerCase();
  for(const k of ['saved','recent']){
    $(k).setAttribute('aria-pressed',String(k===mode));
    $(k).replaceChildren(glyph(k),k==='saved'?'Saved · '+saved.length:'History · '+recent.length);
  }
  $('addFolder').hidden=$('backup').hidden=history;
  $('filter').placeholder=history?'Search by item or league':'Search folders and links';
  const tree=new Map(folders.map(f=>[f.id,{...f,children:[],items:[]}]));
  const root={name:'',id:'',children:[],items:[]};
  if(!history)for(const f of tree.values())(tree.get(f.parent)||root).children.push(f);
  for(const entry of history?recent:saved){
    const t=tradeURL(entry.url)||referenceURL(entry.url,selected);
    if(t)(history?root:tree.get(entry.folder))?.items.push({entry,t});
  }
  function collect(f){
    f.all=f.items.map(x=>x.entry);
    for(const c of f.children)f.all.push(...collect(c));
    return f.all;
  }
  collect(root);
  function branch(f,depth,matched=false){
    const group=f.id,match=matched||!q||f.name.toLowerCase().includes(q);
    const items=f.items.filter(({entry,t})=>match||[entry.name,'poe '+t.game,t.id,t.league].join(' ').toLowerCase().includes(q));
    const children=f.children.map(c=>branch(c,depth+1,match)).filter(Boolean);
    if((!match&&!items.length&&!children.length)||(history&&!items.length))return null;
    const total=items.length+children.reduce((sum,c)=>sum+c.total,0);
    const wrap=document.createElement('details'),label=document.createElement('summary'),count=document.createElement('span');
    wrap.dataset.level=depth;paintFolder(label,depth,appearance);
    if(icons.has(f.icon)){
      const img=icon(f.icon,selected);img.alt='';img.title=icons.get(f.icon);label.append(img);
    }
    count.textContent=total;
    const heading=document.createElement('b');heading.textContent=f.name;heading.title=f.name;count.title=total+' saved '+(total===1?'item':'items');count.setAttribute('aria-label',count.title);
    const meta=document.createElement('span');meta.className='folderMeta';
    const cost=!history&&totalCost(f.all,f.unit);
    if(cost)meta.append(cost);
    else if(!history&&!f.unit){
      const searches=f.all.filter(e=>tradeURL(e.url));
      if(searches.length&&searches.every(e=>e.done))meta.append(doneMark());
    }
    count.className='badge';label.append(heading,count,meta);
    wrap.open=!!q||!folded.has(group);
    wrap.ontoggle=()=>{if(!q&&wrap.isConnected)wrap.open?folded.delete(group):folded.add(group)};
    wrap.append(label);
    let saveButton;
    if(!history){
      const add=button(current?.site?'Save current page':'Save search','Save in '+f.name,()=>newSearch(group));
      add.className='quickSave';add.prepend(glyph('bookmark'));
      add.disabled=!current?.complete||!!(pageGame(current)&&current.game!==selected);
      if(add.disabled)add.title='Open an enabled page for PoE '+selected+' first.';
      saveButton=add;
      dragSources.set(label,{kind:'folder',key:group});
      dragSources.set(add,{kind:'end',key:group});
      label.classList.add('movable');
      const urls=f.items.filter(({t})=>!t.site&&t.complete&&t.game===selected).map(({t})=>t.url);
      const openAll=button('Open all searches ('+urls.length+')',
        urls.length?'Open searches in this folder only, in separate tabs':'No searches directly in this folder',async()=>{
          if(openAll.disabled)return;
          openAll.disabled=true;
          try{
            const opened=await sendTradeMessage({type:'openSearchTabs',urls,game:selected});
            if(opened!==urls.length)notice('Opened '+(opened||0)+' of '+urls.length+' tabs.');
          }catch{notice('Could not confirm how many tabs opened.')}
          finally{openAll.disabled=false}
        });
      openAll.disabled=!urls.length;
      const actions=[
        openAll,
        button('Export & share','Export and share '+f.name,()=>openShare(group)),
        button('Edit folder','Edit folder '+f.name,()=>folderEditor(group)),
        button('Move folder','Move folder '+f.name,()=>moveSearch(folderBy(group),true)),
        button('New subfolder','New subfolder in '+f.name,()=>folderEditor('',group))
      ];
      actions.push(button('Delete folder','Delete folder '+f.name,()=>deleteBranch(group)));
      label.append(menu(f.name,actions));
    }else wrap.replaceChildren(); 
    let lastDay='';
    for(const {entry,t} of items){
      if(history&&lastDay!==dateLabel(entry.time)){
        lastDay=dateLabel(entry.time);
        const day=document.createElement('h3'),yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
        day.textContent=lastDay===dateLabel(Date.now())?'Today':lastDay===dateLabel(yesterday.getTime())?'Yesterday':lastDay;
        list.append(day);
      }

      const row=document.createElement('div');row.className='item'+(current?.url===t.url?' active':'');
      const open=button(entry.name,'Open '+entry.name+(appearance.newTab?' in a new tab':' in this tab'),()=>sendTradeMessage({type:'navigate',history,url:t.url,newTab:appearance.newTab}));
      open.onmousedown=e=>{if(e.button===1)e.preventDefault()};
      open.onauxclick=e=>{
        if(e.button!==1)return;
        e.preventDefault();e.stopPropagation();
        sendTradeMessage({type:'navigate',history,url:t.url,newTab:true,background:true});
      };
      if(history && preferences.colourHistory!==false){
        const title=document.createElement('span');
        title.dataset.historyRarity=['normal','magic','rare','unique'].includes(entry.rarity)?entry.rarity:'unknown';
        title.textContent=entry.name;
        open.replaceChildren(title);
      }
      open.className='open';if(t.league)open.title+=' · '+t.league;
      const sub=document.createElement('small');
      sub.textContent=history?new Date(entry.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' · '+t.league:dateLabel(entry.savedAt);
      if(t.site)sub.append(' · '+(t.site==='web'?new URL(t.url).hostname:sources[t.site]));
      if(!history&&!t.site&&entry.done){
        const label=document.createElement('span');
        label.className='completed';label.textContent=' · Complete';sub.append(label);
      }
      open.append(sub);
      const edit=button('✎','Edit search',()=>editor(group,entry,true));
      const del=button('×','Remove '+entry.name,async()=>{
        if(!history&&!confirm('Remove “'+entry.name+'” from saved searches?'))return;
        if(history)await store.set({recent:allHistory.filter(e=>e.url!==t.url)});
        else await saveState({saved:saved.filter(e=>e.url!==t.url)});
      });
      if(!history){
        if(!t.site){
          const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');
          mark.setAttribute('viewBox','0 0 16 18');mark.setAttribute('aria-hidden','true');
          const path=document.createElementNS(mark.namespaceURI,'path');
          path.setAttribute('d','M3 2H13V16L8 12L3 16Z');mark.append(path);row.append(mark);
        }else row.append(tabIcon(t.site,selected));
      }
      row.append(open);
      if(!history){
        dragSources.set(row,{kind:'item',key:entry.url,parent:group});
        row.classList.add('movable');
        const statusActions=[];
        if(!t.site&&entry.price)row.append(money(entry.price.amount,entry.price.id,selected));
        if(!t.site){
          const check=button(entry.done?'Undo completion':'Mark complete',(entry.done?'Undo completion for ':'Mark complete · ')+entry.name,
            ()=>saveState({saved:saved.map(e=>e.url===entry.url?{...e,done:!entry.done}:e)}));
          check.className='check';check.setAttribute('aria-pressed',String(!!entry.done));statusActions.push(check);
          const replace=button('Replace search','Replace search '+entry.name,()=>replaceSearch(entry));
          replace.disabled=!current?.complete||!!current.site||current.game!==selected||current.url===t.url;
          statusActions.unshift(replace);
        }
        edit.textContent=!t.site?'Edit name and price':'Rename page';del.textContent=t.site?'Delete page':'Delete search';
        row.append(menu(entry.name,[edit,...statusActions,button('Move search','Move search',()=>moveSearch(entry)),
          button('Copy link','Copy search link',async()=>{
            try{await navigator.clipboard.writeText(t.url);notice('Copied.')}catch{prompt('Copy search link',t.url)}
          }),del]));
        wrap.append(row);
      }else{row.append(del);list.append(row)}
    }
    if(!history)wrap.append(saveButton,...children.map(c=>c.wrap));
    if(history)return null;
    return {wrap,total};
  }
  for(const f of history?[root]:root.children){
    const view=branch(f,0);
    if(view)list.append(view.wrap);
  }
  if(!list.childElementCount){
    const p=document.createElement('p');p.className='empty';
    p.textContent=q?'No matching searches.':history?'Search history will appear here.':'Create a folder, then save a search inside it.';
    list.append(p);
  }
}
let picked='';

function pickIcon(id){
  picked=id;
  for(const el of $('gallery').children)el.setAttribute('aria-pressed',String(el.dataset.icon===id));
  $('iconName').replaceChildren();
  if(id)$('iconName').append(icon(id,selected),icons.get(id));
  else $('iconName').textContent='No icon';
  $('resetIcon').disabled=!id;
}
function drawGallery(){
  $('gallery').replaceChildren();
  for(const [id,name] of Object.entries(gallery[$('group').value])){
    const el=button('',name,()=>pickIcon(id));
    el.dataset.icon=id;el.append(icon(id,selected));$('gallery').append(el);
  }
  pickIcon(picked);
}
$('group').onchange=drawGallery;
$('resetIcon').onclick=()=>pickIcon('');
function folderEditor(id='',parent=''){
  renaming=id;
  const f=folderBy(id);
  $('folderName').value=f?.name||'';
  $('folderTitle').textContent=f?'Edit folder':parent?'New subfolder':'New folder';
  $('create').textContent=f?'Save':'Create';
  fixedParent=f?.parent??parent;
  $('totalUnit').value=f?.unit??folderBy(parent)?.unit??'divine';previewUnit('totalUnit');
  picked=f?.icon||'';
  $('group').value=Object.keys(gallery).find(g=>Object.hasOwn(gallery[g],picked))||'General';
  drawGallery();$('folderError').textContent='';$('newFolder').showModal();$('folderName').focus();
}
$('addFolder').onclick=()=>folderEditor();
$('cancelFolder').onclick=()=>$('newFolder').close();
$('folderForm').onsubmit=async e=>{
  e.preventDefault();
  const name=clean($('folderName').value),parent=renaming?folderBy(renaming)?.parent:fixedParent;
  const error=msg=>$('folderError').textContent=msg;
  if(!name)return error('Enter a folder name.');
  if(name.length>50&&name!==folderBy(renaming)?.name)return error('Use at most 50 characters.');
  if((renaming&&!folderBy(renaming))||(parent&&!folderBy(parent)))return error('Folder changed. Reopen this window.');
  const ancestors=pathParts(parent);
  if(ancestors.some(f=>f.id===renaming))return error('Choose a different parent.');
  if(folders.some(f=>f.id!==renaming&&f.parent===parent&&f.name.toLowerCase()===name.toLowerCase()))return error('That folder name already exists here.');
  const row={id:renaming||crypto.randomUUID(),name,parent,icon:picked,unit:$('totalUnit').value};
  const next=renaming?folders.map(f=>f.id===row.id?row:f):[...folders,row];
  for(const n of [...ancestors,row])folded.delete(n.id);
  $('filter').value='';
  try{unpack({folders:next,saved:[]});await saveState({folders:next});await read();$('newFolder').close();notice(row.unit?'Total currency · '+orbs[row.unit]:'Total hidden');fillMissingRates(row)}
  catch{error('Could not save the folder.')}
};
function editor(folder,entry,edit=false){
  if(!folderBy(folder))return;
  into=folder;editing=edit?entry.url:'';
  const ref=!tradeURL(entry.url);
  $('title').textContent=ref?(edit?'Rename page':'Save page'):edit?'Edit search':'Save search';
  document.querySelector('.priceRow').hidden=$('priceHint').hidden=ref;
  $('url').value=entry.url;$('name').value=entry.name||suggestName(folder);
  $('urlBox').hidden=!edit;
  $('useLowest').hidden=ref||!edit||entry.url!==current?.url;
  putPrice(entry,edit);
  $('destination').textContent='Folder · '+pathName(folder)+(tradeURL(entry.url)?.league?' · '+tradeURL(entry.url).league:'');
  $('invalid').textContent='';$('editor').showModal();
  if(entry.url)$('name').select();
}
$('edit').onsubmit=async e=>{
  e.preventDefault();
  const url=checkedLink($('url').value.trim()),name=clean($('name').value),folder=into;
  if(!folderBy(folder)){$('invalid').textContent='Reopen the folder to save.';return}
  if(!url||!name){$('invalid').textContent='Enter a name and a full PoE trade results link with a league and search ID.';return}
  const target=tradeURL(url)||referenceURL(url,selected);
  if(target.site!=='web'&&target.game!==selected){$('invalid').textContent='Use a PoE '+selected+' link or switch game tabs.';return}
  if(saved.some(s=>s.url===url&&url!==editing)){$('invalid').textContent='That search is already saved. Edit the existing entry.';return}
  try{
    const price=target.site||$('amount').value===''?null:safePrice({id:$('unit').value,amount:$('amount').valueAsNumber});
    const savedAt=editing?saved.find(s=>s.url===editing)?.savedAt:Date.now();
    const entry={url,name,folder,price,savedAt,done:!!editing&&saved.find(e=>e.url===editing)?.done===true};
    const entries=editing?saved.map(s=>s.url===editing?entry:s):[...saved,entry];
    await saveState({saved:entries});
    folded.delete(folder);$('editor').close();$('filter').value='';mode='saved';await read();notice('Search saved.');
  }catch{$('invalid').textContent='Could not save. Check available extension storage.'}
};

$('cancel').onclick=()=>$('editor').close();

$('filter').oninput=render;
for(const k of ['saved','recent'])$(k).onclick=()=>{mode=k;render()};


$('clear').onclick=()=>{if(confirm('Clear PoE '+selected+' history?'))store.set({recent:allHistory.filter(e=>tradeURL(e.url)?.game!==selected)})};
async function applyBackup(data){
  if(data.site==='web')data={...data,game:selected};
  const incoming=splitGames(data,selected),changes={};
  let added=0;
  for(const g of games){
    if(!incoming[g].folders.length)continue;
    const next=mergeBackup(incoming[g],library[g]);
    unpack(next);
    changes['library'+g]=next;
    added+=next.saved.length-library[g].saved.length;
  }
  await store.set(changes);
  await read();
  const dest=games.filter(g=>incoming[g].folders.length);
  selectGame(dest.length===1?dest[0]:selected,true);
  notice(added===1?'1 search added.':added+' searches added.');
}
$('export').onclick=()=>exportBook();
function exportBook(id){
  const tree=id?folders.filter(f=>pathParts(f.id).some(n=>n.id===id)).map(f=>f.id===id?{...f,parent:''}:f):folders;
  const ids=new Set(tree.map(f=>f.id));
  const links=saved.filter(e=>ids.has(e.folder));
  const a=document.createElement('a');a.download='Trader-Assistance-PoE'+selected+(id?'-folder':'')+'.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify({version:6,game:selected,saved:links,folders:tree},null,2)],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
$('import').onclick=()=>openImport('');
$('browse').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const f=$('file').files[0];if(!f)return;
  try{
    if(f.size>5000000)throw Error();
    await applyBackup(JSON.parse(await f.text()));
  }catch{$('importStatus').textContent='Choose a valid Trader Assistance JSON backup.'}
  $('file').value='';
};
// Compress only the selected branch. Replace internal UUIDs with local indexes.
function openShare(id){
  $('download').onclick=()=>exportBook(id);
  $('copy').disabled=true;$('shareLink').value='';
  $('shareInfo').textContent=folderBy(id).name;
  $('shareNote').textContent='Preparing link…';$('share').showModal();
  shareFolder(id).catch(()=>{$('shareNote').textContent='Link unavailable. Download JSON instead.'});
}
async function shareFolder(id){
  const g=selected,ids=new Map(),nodes=[],links=[];
  for(const f of folders){
    if(f.id!==id&&!ids.has(f.parent))continue;
    ids.set(f.id,nodes.length);
    nodes.push([f.name,ids.get(f.parent)??-1,f.icon,f.unit]);
  }
  for(const e of saved){
    if(!ids.has(e.folder))continue;
    const url=new URL(e.url);
    links.push([e.name,ids.get(e.folder),tradeURL(e.url)?url.pathname.slice(7)+url.search:url.href,e.price,e.savedAt,e.done]);
  }
  const raw=JSON.stringify([g,nodes,links]);
  if(nodes.length>1500||links.length>3000||raw.length>120000)return $('shareNote').textContent='Folder too large for a link. Download JSON instead.';
  const packed=new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes=new Uint8Array(await new Response(packed).arrayBuffer());
  if(bytes.length>12000)return $('shareNote').textContent='Folder too large for a link. Download JSON instead.';
  const code=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  $('shareLink').value=tradeHome(g)+'#ts1='+code;
  $('shareInfo').textContent=nodes[0][0]+' · PoE '+g+' · '+links.length+' saved. Anyone with this link can read all names, prices, dates and full URLs, including private parameters, in this branch.';
  $('shareNote').textContent=code.length>1800?'Long link. Use a JSON backup if your chat app cuts it off.':'Recipients can open the link with Trader Assistance or paste it into Import.';
  $('copy').disabled=false;$('shareLink').select();
}
const tradeHome=g=>g===1?'https://www.pathofexile.com/trade/search':'https://pathofexile2.com/trade/search/poe2';
$('copy').onclick=async()=>{
  $('shareLink').select();
  try{await navigator.clipboard.writeText($('shareLink').value);$('shareNote').textContent='Link copied.'}
  catch{$('shareNote').textContent='Press Ctrl+C or ⌘C to copy the selected link.'}
};
$('endShare').onclick=()=>$('share').close();
$('endImport').onclick=()=>$('importDialog').close();
let pendingImport,decodeSequence=0;
async function previewImport(){
  const seq=++decodeSequence;
  const text=$('paste').value.trim();
  $('accept').disabled=true;pendingImport=null;$('importStatus').textContent='';
  if(!text)return;
  try{
    const payload=text.split('#ts1=').at(-1);
    if(!/^[A-Za-z0-9_-]{1,16000}$/.test(payload))throw Error();
    const bytes=Uint8Array.from(atob(payload.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const chunks=[];let count=0;
    for await(const b of stream){if((count+=b.length)>500000)throw Error();chunks.push(b)}
    const [g,nodes,entries]=JSON.parse(await new Blob(chunks).text());
    if(!games.includes(g)||!nodes.length||nodes.length>1500||entries.length>3000)throw Error();
    const origin=new URL(tradeHome(g)).origin;
    const data={game:g,folders:nodes.map(([name,i,icon,unit],index)=>{
      if(!Number.isInteger(i)||i>=index||i< -1||(!index)!==(i===-1))throw Error();
      return {name,icon,unit,id:'n'+index,parent:i===-1?'':'n'+i};
    }),saved:entries.map(([name,i,path,price,savedAt,done])=>{
      if(!Number.isInteger(i)||!nodes[i]||typeof path!=='string'||(!/^(search|exchange)\//.test(path)&&!referenceURL(path,g)))throw Error();
      return {name,price,savedAt,done,folder:'n'+i,url:path.startsWith('https://')?path:origin+'/trade/'+path};
    })};
    splitGames(data,g);
    if(seq!==decodeSequence)return;
    pendingImport=data;$('accept').disabled=false;
    $('importStatus').textContent='PoE '+g+' · '+clean(nodes[0][0])+' · '+entries.length+' saved. Existing links will be kept.';
  }catch{if(seq===decodeSequence)$('importStatus').textContent='Invalid or incomplete Trader Assistance link.'}
}
function openImport(value){
  $('paste').value=value;$('importDialog').showModal();previewImport();
}
$('paste').oninput=previewImport;
$('accept').onclick=async()=>{
  if(!pendingImport)return;
  try{await applyBackup(pendingImport)}catch{$('importStatus').textContent='Import failed. Check the link.'}
};
let readNumber=0;
async function read(){
  const stamp=++readNumber;
  const data=await store.get({closedFolders1:[],closedFolders2:[],saved:[],recent:[],colourHistory:true,track:true,tradeStyle1:null,tradeStyle2:null,appearance:{},historyLimit:200,folders:[],iconPrefs:{},library1:null,library2:null});
  if(!data.library1||!data.library2){
    const migrated=splitGames(data,selected);
    data.library1??=migrated[1];data.library2??=migrated[2];
    await store.set({library1:data.library1,library2:data.library2});
  }
  const old=await store.get(['wiki1','wiki2','craft1','craft2','db1','db2','web1','web2','merged20','webAssigned','lastGame']);
  await setAsideUnreadable(data);
  const books=games.map(g=>unpack(data['library'+g]));
  if(!old.merged20){
    for(const g of games)for(const k of ['wiki','craft','db']){
      const prev=old[k+g];
      if(prev)books[g-1]=mergeBackup(prev,books[g-1]);
    }
    if(old.web2)books[1]=mergeBackup(old.web2,books[1]);
    await store.set({library1:books[0],library2:books[1],merged20:true});
  }
  $('legacyWeb').hidden=!!old.webAssigned||!old.web1?.folders?.length;
  for(const g of games)$('assign'+g).onclick=async()=>{
    const next=mergeBackup(old.web1,library[g]);
    await store.set({['library'+g]:next,webAssigned:g});selectGame(g,true);await read();
  };
  const keys=new Set();
  for(const book of books)for(const entry of book.saved){
    const t=tradeURL(entry.url);if(!t)continue;
    keys.add(settingsKey(t));keys.add('price:'+keyOf(t));
  }
  const prices=await store.get([...keys]);
  if(stamp!==readNumber)return;
  for(const g of games){
    library[g]=books[g-1];
    if(!loaded)closedFolders[g]=new Set(data['closedFolders'+g]);
  }

  rateBook=prices;
  allHistory=data.recent;iconPrefs=data.iconPrefs;
  nativeStyles={tradeStyle1:data.tradeStyle1,tradeStyle2:data.tradeStyle2};
  appearance={...standard,...data.appearance};
  if(appearance.quickVersion!==2)appearance.tabs=[...new Set([...appearance.tabs,'ninja1','ninja2'])];
  preferences=data;
  if($('settings').hidden)paint(appearance);
  if(!loaded)selectGame(pageGame(current)||(games.includes(old.lastGame)?old.lastGame:selected));
  else{
    ({saved,folders}=activeBook());tabs();
    recent=allHistory.filter(e=>tradeURL(e.url)?.game===selected);
    renderWhenIdle();
  }
  updateHeader();
  if(!loaded){
    loaded=true;
    if(location.hash.startsWith('#ts1='))openImport(location.hash);
  }
}
function updateHeader(){
  const t=current,game=t?.game||2;
  setGameIcons(game);
  $('game').textContent=t?.site==='web'?'Web':'PoE '+game;
  $('clear').textContent='Clear PoE '+selected+' history';
  $('game').hidden=!t;
  $('market').hidden=!t?.league||market.mode==='off';
}
function showMarket(reset=false){
  const r=market.rates,t=current;
  $('market').hidden=!t?.league||market.mode==='off';
  const feed=market.feed||market;
  $('live').replaceChildren();
  updateFields();
  if(market.mode==='off')return;

  function summary(node,data,source){
    node.replaceChildren();
    if(!data.rates?.divine)return;
    const row=document.createElement('div');row.className='quotes';quote(row,'divine',1);row.append('≈');
    for(const id of ['exalted','chaos'])if(data.rates[id])quote(row,id,convert(data.rates,'divine',id,1));
    if(row.childElementCount>1)node.append(row);
    if(data.rates.mirror){
      const mirror=document.createElement('div');mirror.className='quotes';quote(mirror,'mirror',1);mirror.append('≈');quote(mirror,'divine',convert(data.rates,'mirror','divine',1));node.append(mirror);
    }
    const meta=document.createElement('div');meta.className='caption';
    meta.textContent=source+' · '+(data.stale?'Cached · ':'')+new Date(data.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});node.append(meta);
  }

  if(market.mode==='manual'&&feed.rates){const auto=document.createElement('div');auto.className='auto';summary(auto,feed,'POE Ninja');$('live').append(auto)}
  $('enable').hidden=!feed.disabled;
  $('message').textContent=market.error||(market.disabled?'Allow POE Ninja to look up exchange rates for this game and league.':r?'':'Loading POE Ninja…');
  $('message').hidden=!!r;
}
async function refresh(reset=false){
  const id=++request;
  const data=current?.league?await sendTradeMessage({type:'rates',url:current.url}).catch(()=>null):null;
  if(id!==request)return;
  const shownRates=m=>JSON.stringify([m.mode,m.rates,m.error]),before=shownRates(market);
  market=data||{error:'Rates unavailable.'};showMarket(reset);
  if(loaded&&(outdated||before!==shownRates(market)))renderWhenIdle();
  if(data?.mode==='manual'||(data?.mode==='off'&&!$('settings').hidden&&!$('hide').checked)){
    const feed=await sendTradeMessage({type:'reference',url:current.url}).catch(()=>({error:'POE Ninja unavailable.'}));
    if(id!==request)return;
    market.feed=feed;showMarket();
  }
}
async function sync(){
  const seq=++sequence;
  const [tab]=embedded?[{id:-1}]:await chrome.tabs.query({active:true,currentWindow:true});
  const t=tab?await (embedded?sendTradeMessage({type:'getContext'}):chrome.tabs.sendMessage(tab.id,{type:'context'},{frameId:0})).catch(()=>null):null;
  if(seq!==sequence)return;
  const changed=t?.url!==current?.url||tab?.id!==lastTab;
  const header=t?.name!==current?.name||t?.links?.[0]?.url!==current?.links?.[0]?.url;
  if(pageGame(t)&&(t.game!==current?.game||t.site!==current?.site||!pageGame(current))){
    selectGame(t.game,loaded&&selected!==t.game&&!$('importDialog').open);
    store.set({lastGame:t.game});
  }
  current=t;lastTab=tab?.id;
  if(changed||header){updateHeader();render()}
  const key=t?.league?keyOf(t):'';
  if(key!==marketKey){if(!$('settings').hidden)closeSettings();$('hide').checked=true;loadOptions()}
  if(changed||key!==marketKey){
    marketKey=key;market={};showMarket();refresh(true);
  }
}

$('enable').onclick=async()=>{
  if(embedded)return sendTradeMessage({type:'askNinja'});
  try{if(await chrome.permissions.request(NINJA))refresh(true)}
  catch{notice('Check site access for POE Ninja in Chrome.')}
};
for(const id of Object.keys(orbs)){
  const label=document.createElement('label'),cb=document.createElement('input');
  cb.type='checkbox';cb.id='show-'+id;label.title=orbs[id];
  label.append(cb,icon(id),id[0].toUpperCase()+id.slice(1));$('currencies').append(label);
  if(id==='divine')continue;
  const field=document.createElement('input'),row=document.createElement('label');
  field.type='text';field.inputMode='decimal';field.autocomplete='off';
  const decimal=/^\d*(?:\.\d*)?$/;
  field.addEventListener('beforeinput',e=>{
    if(!e.data||!e.inputType.startsWith('insert'))return;
    const a=field.selectionStart,b=field.selectionEnd;
    if(!decimal.test(field.value.slice(0,a)+e.data+field.value.slice(b)))e.preventDefault();
  });
  let previous='';
  field.onfocus=()=>{previous=field.value};
  field.oninput=()=>{if(decimal.test(field.value))previous=field.value;else field.value=previous};
  field.id='rate-'+id;field.placeholder='—';field.readOnly=true;
  const base=id==='mirror'?'mirror':'divine',target=id==='mirror'?'divine':id;
  field.setAttribute('aria-label',orbs[target]+' per '+orbs[base]);
  row.append('1',icon(base),'=',field,icon(target));$('inputs').append(row);
}
const rateIDs=['exalted','chaos','mirror'];
let draft={},savedManual={};
function updateFields(seed=false){
  const auto=$('useNinja').checked;
  const feed=market.mode==='manual'||market.mode==='off'?market.feed||{}:market;
  for(const id of rateIDs){
    const field=$('rate-'+id);
    field.readOnly=auto;
    field.placeholder=auto?'—':'Enter rate';
    if(auto||seed){
      const r=feed.rates||{};
      const n=id==='mirror'?convert(r,id,'divine',1):convert(r,'divine',id,1);
      const price=Number.isFinite(n)?Number(n.toPrecision(9)):'';
      field.value=auto?price:draft[id]??price;
    }
  }
  $('reference').textContent=!auto?'Manual rates · Leave unknown values blank.':
    feed.rates?(feed.stale?'Cached':'Updated')+' · '+new Date(feed.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' · Untick to edit':
    feed.error||(feed.disabled?'Allow Chrome access to POE Ninja.':market.mode==='off'&&$('hide').checked?'Rates are hidden.':'Loading POE Ninja…');
}
$('useNinja').onchange=()=>{
  if($('useNinja').checked){
    draft=Object.fromEntries(rateIDs.map(id=>[id,$('rate-'+id).value]));
    if(market.mode==='off'&&!$('hide').checked)refresh();
  }
  updateFields(true);
};
$('hide').onchange=()=>{
  if(!$('hide').checked&&market.mode==='off')refresh();
  updateFields();
};
async function loadOptions(){
  const t=current;
  $('ratesSection').hidden=!t?.league;
  if(!t?.league)return;
  const key=settingsKey(t),prefs=(await store.get(key))[key]||{};
  if(!current||settingsKey(current)!==key)return;
  $('hide').checked=prefs.mode==='off'||(!prefs.mode&&appearance.showRates===false);
  $('useNinja').checked=(prefs.mode==='off'?prefs.source:prefs.mode)!=='manual';
  $('status').textContent='';
  savedManual=prefs.manual||{};
  draft=$('useNinja').checked?{}:Object.fromEntries(rateIDs.map(id=>[id,savedManual[id]??'']));
  for(const id of Object.keys(orbs))$('show-'+id).checked=(prefs.shown||defaults).includes(id);
  updateFields(true);
}
const adjust=$('adjustWidth'),appearanceSection=adjust.closest('details');
adjust.hidden=!embedded;
function setAdjust(on){
  adjust.setAttribute('aria-pressed',String(on));
  adjust.textContent=on?'Done adjusting':'Adjust sidebar width';
  $('adjustHelp').hidden=!on;
  if(embedded)window.parent.postMessage(on?'ta-adjust-start':'ta-adjust-stop','*');
}
adjust.onclick=()=>setAdjust(adjust.getAttribute('aria-pressed')!=='true');
appearanceSection.addEventListener('toggle',()=>{if(!appearanceSection.open)setAdjust(false)});
$('findSettings').addEventListener('input',()=>setAdjust(false));
$('prefs').onclick=()=>{if(!$('settings').hidden)closeSettings();else openSettings()};
$('discard').onclick=closeSettings;
$('ratesForm').onsubmit=async e=>{
  e.preventDefault();
  setAdjust(false);const next=look();

  if(!$('limit').reportValidity())return;
  const historyLimit=$('unlimited').checked?0:Number($('limit').value);
  const patch={appearance:next,historyLimit,track:$('record').checked,colourHistory:$('colourHistory').checked,
    iconPrefs:Object.fromEntries(['wiki','craft','db'].map(k=>[k,$('site-'+k).checked]))};
  if(current?.league){
  const key=settingsKey(current);
  const shown=Object.keys(orbs).filter(id=>$('show-'+id).checked);
  const source=$('useNinja').checked?'auto':'manual';
  const mode=$('hide').checked?'off':source;
  if(!shown.length&&mode!=='off'){$('status').textContent='Select a currency or hide conversions.';return}
  const manual=source==='auto'?savedManual:{};
  if(source==='manual')for(const id of rateIDs){
    const field=$('rate-'+id);
    if(field.value){
      const n=/^\d*\.?\d+$/.test(field.value)?Number(field.value):NaN;
      if(!Number.isFinite(n)||n<=0||n>1e12||n<1e-12){$('status').textContent='Use positive rates or leave blank.';return}
      manual[id]=n;
    }
  }
  if(mode==='manual'&&!Object.keys(manual).length){$('status').textContent='Enter at least one exchange rate.';return}
  patch[key]={mode,source,manual,shown,time:Date.now()};
  }
  if(historyLimit&&(!preferences.historyLimit||historyLimit<preferences.historyLimit)){
    const {recent=[]}=await store.get('recent'),counts={1:0,2:0};
    const keep=recent.filter(x=>++counts[tradeURL(x.url)?.game]<=historyLimit);
    if(keep.length<recent.length&&!confirm('Remove '+(recent.length-keep.length)+' older history entries?'))return;
    patch.recent=keep;
  }
  try{await saveShortcut()}catch(err){$('status').textContent='Shortcut unavailable. Try another combination. '+String(err.message||'')+'';return}
  try{await store.set(patch)}catch{$('status').textContent='Could not save settings.';return}
  appearance=next;originalKey=$('shortcut').value;paint(appearance);await read();
  notice('Settings saved.');
  await refresh(true);
};
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  for(const g of games){
    const change=changes['closedFolders'+g];
    if(!change)continue;
    const next=new Set(change.newValue||[]),old=closedFolders[g];
    if(next.size===old.size&&[...next].every(id=>old.has(id)))continue;
    closedFolders[g]=next;
    if(loaded&&g===selected&&mode==='saved'&&!$('filter').value)render();
  }
  if(['tradeStyle1','tradeStyle2','library1','library2','recent','track','colourHistory','iconPrefs','appearance','historyLimit'].some(k=>changes[k])||Object.keys(changes).some(k=>/^(?:(?:price|settings):|(?:wiki|db|craft|web)[12]$)/.test(k)))read();
  if(current&&(changes[settingsKey(current)]||changes.rateAccess))refresh(true);
});
for(const [site,name,file] of [['wiki','Wiki','wiki.ico'],['craft','Craft of Exile','coe.ico'],['db','PoEDB','db.png']]){
  const label=document.createElement('label'),cb=document.createElement('input');
  cb.type='checkbox';cb.id='site-'+site;cb.checked=true;

  label.append(cb,icon(file),name);$('sites').append(label);
}
if(!embedded)chrome.tabs.onActivated.addListener(sync);
async function startPanel(){
  if(embedded&&!await sendTradeMessage({type:'drawerReady'}))return;
  if(embedded&&await sendTradeMessage({type:'resumeHistory'}).catch(()=>false))mode='recent';
  document.body.hidden=false;
  loadOptions();sync().finally(read);
  setInterval(sync,1250);setInterval(()=>refresh(),60000);
}
startPanel();

$('runSetup').onclick=async()=>{
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab||!await chrome.tabs.sendMessage(tab.id,{type:'runSetup'},{frameId:0}).catch(()=>false)){
   notice('Open a Path of Exile trade page to run setup.');return;
 }
 $('prefs').click();
};
