'use strict';
const statTables=new Map(),loadingTables=new Set();
function statKey(label){
  return String(label||'').toLowerCase().replace(/\((?:explicit|implicit|crafted|enchant|pseudo|fractured|desecrated|rune|scourge|veiled|sanctified)\)/g,' ')
    .replace(/^(?:p|s|t)\d+\s*/i,'').replace(/(?:p|s|t)\d+$/i,'').replace(/\([\d.,]+[-–][\d.,]+\)/g,'#')
    .replace(/[+~#%\d.,:()\[\]–\-]/g,' ').replace(/\s+/g,' ').trim().replace(/^total (?:to )?/,'to ');
}
function needTables(game,items,ready){
  const bases=[...new Set(items.map(it=>it.base?.b).filter(b=>b&&!statTables.has(game+':'+b)&&!loadingTables.has(game+':'+b)))];
  if(!bases.length)return;
  bases.forEach(b=>loadingTables.add(game+':'+b));
  browser.runtime.sendMessage({type:'mods',game,bases}).then(tables=>{
    for(const b of bases){
      const byName=new Map();
      for(const [id,lv,group,tiers,side,label] of tables?.[b]||[]){
        const key=statKey(label);
        if(!key)continue;
        if(!byName.has(key))byName.set(key,[]);
        byName.get(key).push({id,lv,group,tiers,side,label});
      }
      statTables.set(game+':'+b,byName);
    }
    ready();
  }).catch(()=>{}).finally(()=>bases.forEach(b=>loadingTables.delete(game+':'+b)));
}
function listingLevel(row){
  const value=row.querySelector('[data-item-level]')?.dataset.itemLevel||
    row.innerText?.match(/\bItem\s*Level\s*:?\s*(\d{1,3})(?!\d)/i)?.[1]||
    row.textContent.match(/\bItem\s*Level\s*:?\s*(\d{1,3})(?!\d)/i)?.[1];
  return +value>=1&&+value<=100?+value:null;
}
function within(values,rolls){
  if(!values?.length||rolls.length!==values.length)return false;
  return values.every((r,i)=>Array.isArray(r)?rolls[i]>=Math.min(...r)&&rolls[i]<=Math.max(...r):rolls[i]===Number(r));
}
function modifiers(row,game,item,level){
  const table=statTables.get(game+':'+item.base?.b);
  if(!table)return [];
  const found=new Map();
  const selector='.item-popup__mod,.item-popup__mod-line,.explicitMod,.craftedMod,.fracturedMod,[data-stat],.mod,[class*="mod--"]';
  const skip='[data-tf],.implicitMod,.item-popup__mod--implicit,.item-popup__implicit,.pseudoMod,.item-popup__mod--pseudo,.enchantMod,.item-popup__mod--enchant,[class*="--pseudo"]';
  const excluded='[class*="implicit" i],[class*="pseudo" i],[class*="enchant" i],[class*="rune-mod" i],[data-stat^="implicit" i],[data-stat^="pseudo" i],[data-mod-type="implicit" i],[data-type="implicit" i],[data-implicit]';
  const affix='[class*="explicit" i],[class*="fractured" i],[class*="crafted" i],[class*="desecrated" i],[data-stat^="explicit" i],[data-stat^="fractured" i],[data-stat^="crafted" i],[data-mod-type="explicit" i],[data-type="explicit" i]';
  for(const el of row.querySelectorAll(selector+',.item-popup__content div,.item-popup__content span,.itemBoxContent .lc,.item-popup__content li')){
    if(el.closest(skip)||el.closest(excluded)||el.querySelector(excluded))continue;
    const tag=el.closest(selector)||el;
    const raw=el.textContent.trim();
    if(!raw||raw.length>230||/^[-+]?\d+%?\s+total\b/i.test(raw))continue;
    const badge=tag.querySelector('[class*="tier"],[data-tier]')||(tag.parentElement?.querySelectorAll(':scope > [class*="tier"]').length===1?tag.parentElement.querySelector(':scope > [class*="tier"]'):null);
    const tierText=badge?.dataset.tier||badge?.textContent||tag.dataset.tier||tag.textContent;
    const tier=String(tierText).trim().match(/([PST])\s*(\d{1,2})\s*$/i)||String(tierText).match(/^([PST])\s*(\d{1,2})/i);
    const side=tier?.[1].toLowerCase(),rank=Number(tier?.[2]);
    // A base implicit can roll exactly the same numbers as a suffix.
    // Require a known affix container or a prefix/suffix badge on this line.
    if(/\((?:implicit|pseudo|enchant)\)/i.test(raw)||(!el.closest(affix)&&side!=='p'&&side!=='s'))continue;
    const label=raw.replace(/^[PST]\s*\d+\s*/i,'').replace(/[PST]\s*\d+\s*$/i,'').replace(/\([\d.,]+[-–][\d.,]+\)/g,'');
    const variants=table.get(statKey(label));
    if(!variants)continue;
    const rolls=(label.match(/\d+(?:\.\d+)?/g)||[]).map(Number);
    let best=null;
    for(const mod of variants){
      if(mod.side!=='p'&&mod.side!=='s')continue;
      if((side==='p'||side==='s')&&side!==mod.side)continue;
      for(const [idx,[lv,values]] of mod.tiers.entries()){
        if(level&&lv>level)continue;
        const range=within(values,rolls),marked=rank===idx+1;
        if(!marked&&!range&&mod.tiers.length!==1)continue;
        const score=(marked?8:0)+(range?6:0)+(mod.group===1?2:0)+(mod.tiers.length>1?1:0);
        if(!best||score>best.score)best={id:mod.id,lv,score,rolls,side:mod.side,
          flags:el.closest('[class*="fractured" i],[data-stat^="fractured" i]')?['f']:
            el.closest('[class*="crafted" i],[data-stat^="crafted" i]')?['c']:[]};
      }
    }
    if(best&&(!found.has(best.id)||best.score>found.get(best.id).score))found.set(best.id,best);
  }
  return [...found.values()];
}
function craftTarget(link,mods,level,row){
  const url=new URL(link.url),entries=[],seen=new Set();
  const [,classes,keys]=craftBeta[link.game],table=classes[link.cls];
  const sides={p:0,s:0};
  for(const mod of mods){
    const mapping=table?.[mod.id];
    if(!mapping||seen.has(mapping[0]))continue;
    const match=keys[mapping[1][mod.lv]];
    if(!match||match[1]!==mod.rolls.length||!mod.rolls.every(Number.isFinite))continue;
    seen.add(mapping[0]);
    sides[mod.side]++;
    entries.push({k:match[0],v:mod.rolls,f:mod.flags,p:null});
  }
  if(level)url.searchParams.set('ilvl',level);
  if(level||entries.length){
    const rare='[data-rarity="rare"],.item-popup--rare,.rarePopup,.itemHeader.rare,.item-popup__header--rare,.item-name.rare';
    const rarity=sides.p>1||sides.s>1||row.matches(rare)||row.querySelector(rare)?'rare':entries.length?'magic':'normal';
    // The beta imports actual rolled affixes from details.m. Leave crafting goals empty.
    const base={i:link.key,m:entries,ns:0,s:[],q:null,qt:null,l:level||100,r:rarity,if:[],ip:[],e:[],di:[],ig:0,ms:0,f:['a'],pt:null,id:null};
    url.searchParams.set('details',btoa(JSON.stringify(base)));
  }
  return {...link,url:url.href,label:link.label+(level?' · iLvl '+level:' · level unknown, using 100')+' · '+entries.length+' matched affixes'};
}
