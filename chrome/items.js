'use strict';
const normal=s=>clean(s).replace(/[’]/g,"'").toLowerCase();
const catalog={};
function lookupBase(game,name){
  if(!name)return null;
  if(!catalog[game]){
    const exact=new Map();
    for(const [label,[b,bi]] of Object.entries(BASES[game]))exact.set(normal(label),{name:label,b,bi});
    catalog[game]={exact,keys:[...exact.keys()].sort((a,b)=>b.length-a.length)};
  }
  const {keys,exact}=catalog[game],n=normal(name).replace(/^superior /,'');
  if(exact.has(n))return exact.get(n);
  const stem=n.split(' of ')[0];
  // Magic item names include a prefix and suffix around the actual base.
  const key=keys.find(k=>stem===k||stem.endsWith(' '+k));
  return exact.get(key)||null;
}
function listingItem(row,game,query=''){
  const get=sel=>clean(row.querySelector(sel)?.textContent);
  const lines=Array.from((row.querySelector('.item-popup__header--item,.itemHeader,.item-header')||row).querySelectorAll('.item-popup__header-line,.itemHeader .lc,.item-header .lc')).map(el=>clean(el.textContent)).filter(Boolean);
  const title=get('.itemName:not(.typeLine) .lc,.itemName:not(.typeLine),.item-name,.nameLine,.item-name-line')||lines[0]||'';
  const type=get('.typeLine .lc,.typeLine,.itemType,.item-type,.item-type-line,.type-line')||lines.at(-1)||get('.itemHeader,.item-header')||'';
  const unique=row.matches('.unique,[data-rarity="unique"]')||row.querySelector('.item-popup--unique,.item-popup--runic-unique,.uniquePopup,.unique,.itemHeader.unique,.rarity-unique,[data-rarity="unique"],.itemNameUnique,.item-unique');
  const base=lookupBase(game,type)||lookupBase(game,title)||(!type&&!title?lookupBase(game,query):null);
  const term=clean((unique&&title)||base?.name||type||title||query);
  return {term,base,links:itemLinks(game,term,base)};
}
