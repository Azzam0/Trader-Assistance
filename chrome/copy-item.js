'use strict';
// Read only this listing on demand. Never include the whisper, seller or price.
function listingClipboard(row,game){
  const raw=[row,...row.querySelectorAll('[data-clipboard-text],[data-item-text]')];
  for(const node of raw){
    const value=(node.dataset.itemText||node.dataset.clipboardText||'').trim();
    if(/^(?:Item Class: [^\n]+\n)?Rarity: (?:Normal|Magic|Rare|Unique)\s*\r?\n/i.test(value)&&value.includes('--------'))
      return {text:value,original:true};
  }
  const header=row.querySelector('.item-popup__header--item,.item-popup__header,.itemHeader,.item-header,.item-header__title');
  const content=row.querySelector('.item-popup__content,.itemBoxContent,.item-content')||row;
  function lines(el){
    if(!el)return [];
    const copy=el.cloneNode(true);
    for(const n of copy.querySelectorAll('[data-tf],[data-tier]:not([data-stat]):empty,.tier,[class$="__tier"],[class*="mod-tier"],.item-popup__mod-magnitude,.item-popup__mod-range,.itemNote,.item-popup__note,.pseudoMod,[class*="--pseudo"],[hidden],button,script,style'))n.remove();
    for(const br of copy.querySelectorAll('br'))br.replaceWith('\n');
    return copy.textContent.split(/\r?\n/).map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);
  }
  let heads=Array.from((header||row).querySelectorAll('.item-popup__header-line,.itemHeader .lc,.item-header .lc')).flatMap(lines);
  if(!heads.length && header)heads=lines(header);
  const name=lines(row.querySelector('.itemName:not(.typeLine),.item-name,.nameLine,.item-name-line,.item-popup__name,.item-popup__header-name'))[0]||heads[0];
  const type=lines(row.querySelector('.typeLine,.itemType,.item-type,.type-line,.item-type-line,.item-popup__type,.item-popup__header-type'))[0]||heads.at(-1)||name;
  if(!type)return null;
  const tags=[row,header,row.querySelector('.item-popup,.itemBox'),row.querySelector('[data-rarity]'),row.querySelector('.item-popup--unique,.item-popup--runic-unique,.uniquePopup,.rarity-unique,.itemNameUnique,.item-unique,.unique,.rarePopup,.magicPopup')].filter(Boolean)
    .map(el=>[el.className,el.dataset.rarity].join(' ')).join(' ').toLowerCase();
  const named=name&&name!==type;
  const rarity=/unique|relic/.test(tags)?'Unique':/rare/.test(tags)?'Rare':/magic/.test(tags)?'Magic':named?'Rare':'Normal';
  const out=['Rarity: '+rarity,...(named?[name]:[]),type];
  const section=values=>{if(values.length)out.push('--------',...values)};
  const visible=content.innerText||content.textContent;
  const properties=[];
  const quality=visible.match(/\bQuality(?:\s*\([^)]*\))?\s*:\s*\+?\d+%/i);
  if(quality)properties.push(quality[0].replace(/\s+/g,' '));
  section(properties);
  const sockets=visible.match(/\bSockets:\s*([RGBWA](?:[- ][RGBWA])*)\b/i);
  if(sockets&&game===1)section(['Sockets: '+sockets[1]]);
  const level=listingLevel(row);
  if(level)section(['Item Level: '+level]);
  const groups=[[],[],[]];
  const selector='.item-popup__mod,.item-popup__mod-line,.item-popup__implicit,.explicitMod,.implicitMod,.craftedMod,.fracturedMod,.enchantMod,.runeMod,.desecratedMod,.mod,[data-stat],[data-mod-type],[class*="item-popup__mod--"]';
  for(const node of content.querySelectorAll(selector)){
    if(node.closest('[data-tf],[hidden],.pseudoMod,[class*="pseudo" i],[data-stat^="pseudo"],[data-mod-type="pseudo"],.item-popup__note,.itemNote'))continue;
    if(node.querySelector(selector))continue;
    let classes='';
    for(let el=node;el&&el!==content;el=el.parentElement)classes+=' '+el.className+' '+(el.dataset.stat||'')+' '+(el.dataset.modType||'');
    const kind=classes.toLowerCase().match(/enchant|implicit|rune|crafted|fractured|desecrated/)?.[0];
    const group=kind==='enchant'?0:kind==='implicit'||kind==='rune'?1:2;
    const parts=node.querySelectorAll('.item-popup__line,.lc');
    const values=parts.length>1?Array.from(parts).filter(n=>!n.querySelector('.item-popup__line,.lc')).flatMap(lines):lines(node);
    for(let line of values){
      line=line.replace(/^[PST]\d+\s*/i,'').replace(/\s*[PST]\d+$/i,'').replace(/\s*\([+-]?[\d.,]+[-–][+-]?[\d.,]+\)/g,'').trim();
      if(!line||/^~|^\(?(?:pseudo|total)\b|^[-+]?\d+%?\s+total\b/i.test(line))continue;
      if(kind&&!line.endsWith('('+kind+')'))line+=' ('+kind+')';
      groups[group].push(line);
    }
  }
  if(!groups.some(a=>a.length)){
    // Unlabelled lines in newer listings still carry prefix/suffix tier markers.
    for(const line of visible.split(/\r?\n/)){
      const mod=line.trim().match(/^(.*?)\s*[PS]\d+(?:\s*\+\s*[PS]\d+)*$/);
      if(mod && mod[1].trim() && !/^(?:~|seller|asking price|account|fee)/i.test(mod[1]))groups[2].push(mod[1].trim());
    }
    if(!groups[2].length && rarity!=='Normal')return null;
  }
  for(const group of groups)section(group);
  for(const status of ['Corrupted','Mirrored','Unidentified'])if(visible.split(/\r?\n/).some(l=>l.trim()===status))section([status]);
  return {text:out.join('\n'),original:false};
}
async function writeListing(text){
  try{await navigator.clipboard.writeText(text);return}catch{}
  const field=document.createElement('textarea'),previous=document.activeElement;
  field.value=text;field.readOnly=true;
  field.style.cssText='position:fixed;top:0;left:-10000px;opacity:0';
  document.body.append(field);
  try{
    field.focus({preventScroll:true});field.select();
    if(!document.execCommand('copy'))throw Error('Clipboard access was blocked.');
  }finally{field.remove();previous?.focus?.({preventScroll:true})}
}
function itemCopyButton(row,game){
  const button=document.createElement('button');
  button.type='button';button.className='ta-copy';
  let timer;
  const label=document.createElement('span');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d','M8 8H21V21H8ZM4 16H3V3H16V5');svg.append(path);button.append(svg,label);
  function reset(){button.classList.remove("ta-failed");label.textContent='Copy item';button.title='Copy item for Path of Building'}
  reset();
  button.onclick=async e=>{
    e.preventDefault();e.stopPropagation();clearTimeout(timer);
    try{
      const item=listingClipboard(row,game);
      if(!item)throw Error('Item text unavailable. Expand the listing and try again.');
      await writeListing(item.text);
      label.textContent=item.original?'Copied':'Copied · check stats';
      button.title=item.original?'Paste in Path of Building':'Rebuilt from visible stats. Check rolls, sockets and special modifiers after pasting.';
    }catch(error){
      button.classList.add('ta-failed');label.textContent='Copy failed';
      button.title=error.message||'Check clipboard access for this page.';
    }
    timer=setTimeout(reset,3500);
  };
  return button;
}
