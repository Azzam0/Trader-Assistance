'use strict';
// Read only this listing on demand. Never include the whisper, seller or price.
// Some trade layouts put tier badges in their own column or on their own line.
function listingAffixes(text){
  const out=[],badge=/^(.*?)\s*([PS]\d+(?:\s*\+\s*[PS]\d+)*)$/i;
  let previous='';
  for(const line of text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){
    if(/^(?:~|seller\b|asking price|account\b|fee:|whisper\b|travel to hideout)/i.test(line))break;
    const m=line.match(badge);
    if(!m){previous=line;continue}
    const value=(m[1].trim()||previous).replace(/\s*\([+-]?[\d.,]+[-–][+-]?[\d.,]+\)/g,'');
    if(value&&/[a-z]/i.test(value)&&!/^((item )?level|requires|quality|armour|physical damage|elemental damage|attacks per second|critical hit chance)\s*:/i.test(value))out.push(value);
    previous='';
  }
  return out;
}
function listingClipboard(row,game){
  const raw=[row,...row.querySelectorAll('[data-clipboard-text],[data-item-text]')];
  for(const node of raw){
    let value=(node.dataset.itemText||node.dataset.clipboardText||'').trim();
    if(value.length<65536&&/^(?:SXRlbSBDbGFzczo|UmFyaXR5Oi)/.test(value)){
      try{value=new TextDecoder().decode(Uint8Array.from(atob(value),c=>c.charCodeAt(0))).trim()}catch{}
    }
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
  let name=lines(row.querySelector('.itemName:not(.typeLine),.item-name,.nameLine,.item-name-line,.item-popup__name,.item-popup__header-name'))[0]||heads[0];
  let type=lines(row.querySelector('.typeLine,.itemType,.item-type,.type-line,.item-type-line,.item-popup__type,.item-popup__header-type'))[0]||heads.at(-1)||name;
  if(!type||type===name){
    const heading=header?.innerText||header?.textContent||name||type||'';
    const parts=heading.trim().split(/\s*\n\s*/).filter(Boolean);
    if(parts.length===2){[name,type]=parts}
    else if(typeof lookupBase==='function'){
      const base=lookupBase(game,heading)?.name;
      if(base&&heading.endsWith(' '+base)&&!/magic/i.test(header?.className||'')){
        name=heading.slice(0,-base.length).trim();type=base;
      }
    }
  }
  if(!type&&content!==row){
    const title=row.querySelector('.item-popup__header-line,.itemBox .itemHeader,.item-popup__title,.item-title');
    if(title)type=lines(title)[0];
  }
  if(!type)return null;
  const tags=[row,header,row.querySelector('.item-popup,.itemBox'),row.querySelector('[data-rarity]'),row.querySelector('.item-popup--unique,.item-popup--runic-unique,.uniquePopup,.rarity-unique,.itemNameUnique,.item-unique,.unique,.rarePopup,.magicPopup')].filter(Boolean)
    .map(el=>[el.className,el.dataset.rarity].join(' ')).join(' ').toLowerCase();
  const named=name&&name!==type;
  const rarity=/unique|relic/.test(tags)?'Unique':/rare/.test(tags)?'Rare':/magic/.test(tags)?'Magic':named?'Rare':'Normal';
  const out=['Rarity: '+rarity,...(named?[name]:[]),type];
  const section=values=>{if(values.length)out.push('--------',...values)};
  const visible=content.innerText||content.textContent;
  const observed=listingAffixes(visible);
  const properties=[];
  const quality=visible.match(/\bQuality(?:\s*\([^)]*\))?\s*:\s*\+?\d+%/i);
  if(quality)properties.push(quality[0].replace(/\s+/g,' '));
  section(properties);
  const sockets=visible.match(/\bSockets:\s*([RGBWA](?:[- ][RGBWA])*)\b/i);
  if(sockets&&game===1)section(['Sockets: '+sockets[1]]);
  const level=listingLevel(row);
  if(level)section(['Item Level: '+level]);
  const groups=[[],[],[]];
  const selector='.item-popup__mod,.item-popup__mod-line,.item-popup__modifier,.item-popup__explicit,.explicitMods .lc,.implicitMods .lc,.item-popup__implicit,.explicitMod,.implicitMod,.craftedMod,.fracturedMod,.enchantMod,.runeMod,.desecratedMod,.mod,[data-stat],[data-mod-type],[class*="item-popup__mod--"]';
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
      if(!line||/^(?:[PST]\d+|~|asking price|seller:|account:|fee:)/i.test(line)||/^~|^\(?(?:pseudo|total)\b|^[-+]?\d+%?\s+total\b/i.test(line))continue;
      if(kind&&!line.endsWith('('+kind+')'))line+=' ('+kind+')';
      groups[group].push(line);
    }
  }
  if(observed.length){
    const known=new Set(groups.flat().map(s=>s.replace(/ \([a-z]+\)$/i,'')));
    for(const mod of observed)if(!known.has(mod)){groups[2].push(mod);known.add(mod)}
  }
  if(!groups.some(a=>a.length)&&rarity!=='Normal'){
    // Restrict the fallback to item content, never seller or price columns.
    if(content===row)return null;
    const body=visible.split(/\bItem Level\s*:\s*\d+/i)[1];
    if(!body)return null;
    for(const value of body.split(/\r?\n/)){
      const line=value.trim();
      if(/^(?:~|asking price|fee:|account:|seller:|whisper|travel to hideout)/i.test(line))break;
      if(!line||/^(?:requires|requirements|level\b|sockets|quality|[PST]\d+|\d+ (?:str|dex|int)\b)/i.test(line))continue;
      if(/^(?:[+-]?\d|Adds? |Grants? |Cannot |Gain |Leech|Bonded:)/i.test(line)&&/[a-z]/i.test(line))groups[2].push(line);
    }
    if(!groups[2].length)return null;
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
    let item;
    button.classList.remove('ta-failed');
    row.querySelector('[data-tf="manual-copy"]')?.remove();
    try{
      item=listingClipboard(row,game);
      if(!item)throw Error('Item text unavailable. Expand the listing and try again.');
      await writeListing(item.text);
      label.textContent=item.original?'Copied':'Copied · check stats';
      button.title=item.original?'Paste in Path of Building':'Rebuilt from visible stats. Check rolls, sockets and special modifiers after pasting.';
    }catch(error){
      button.classList.add('ta-failed');
      label.textContent=item?'Clipboard blocked · copy below':'Copy failed · item text unavailable';
      if(item){
        const box=document.createElement('div'),field=document.createElement('textarea'),close=document.createElement('button');
        box.dataset.tf='manual-copy';field.value=item.text;field.readOnly=true;field.rows=6;
        field.setAttribute('aria-label','Item text for Path of Building');
        close.type='button';close.textContent='Close';close.onclick=()=>box.remove();
        box.append('Select all and press Ctrl+C (⌘C on Mac)',field,close);
        box.onclick=event=>event.stopPropagation();
        button.parentElement.after(box);field.focus();field.select();
      }
      button.title=error.message||'Check clipboard access for this page.';
    }
    timer=setTimeout(reset,button.classList.contains("ta-failed")?9000:3500);
  };
  return button;
}
