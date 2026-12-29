'use strict';
(()=>{
  const $=(s,node=document)=>node.querySelector(s);
  const text=node=>clean(node?.textContent);
  const send=msg=>browser.runtime.sendMessage(msg).catch(()=>null);
  let here=null,market=null,timer,version=0;
  const rows='.results .row,.resultset .row,.results [data-id],.trade-results .result,[data-listing-id]';
  const prices='[data-field="price"],.price .currency-text,.price .currency-image,.price,.listing-price';
  const itemQuery=tradeFilters.query;
  const known=Object.fromEntries(Object.entries(orbs).map(([id,name])=>[id,{name}]));
  const tip=document.createElement('div');
  tip.dataset.tf='rate-tip';tip.popover='manual';document.documentElement.append(tip);
  const hideTip=()=>{if(tip.matches(':popover-open'))tip.hidePopover()};
  addEventListener('scroll',hideTip,true);addEventListener('resize',hideTip);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
  function tooltip(el,id,target,amount,value,p){
    el.removeAttribute('title');el.tabIndex=0;
    const format=n=>n.toLocaleString('en-US',{maximumSignificantDigits:15});
    const source=()=>{
      if(Object.hasOwn(orbs,id))return icon(id,here.game);
      const image=p?.querySelector('img')||p?.closest('.price')?.querySelector('img');
      if(image?.src){const im=document.createElement('img');im.src=image.src;im.alt='';return im}
      if(id==='alch'||id==='alchemy')return icon(here.game===1?'one-alch.png':'two-alch.webp');
      return '◈';
    };
    const show=()=>{
      tip.replaceChildren();
      for(const [a,b] of [[1,value/amount],[amount,value]]){
        const line=document.createElement('div');
        line.append(format(a),source(),'=',format(b),icon(target,here.game));tip.append(line);
      }
      if(!tip.matches(':popover-open'))tip.showPopover();
      const rect=el.getBoundingClientRect();
      tip.style.left=Math.max(2,Math.min(rect.left,innerWidth-tip.offsetWidth-6))+'px';
      tip.style.top=(rect.top>tip.offsetHeight+6?rect.top-tip.offsetHeight-5:rect.bottom+5)+'px';
    };
    el.onmouseenter=el.onfocus=show;el.onmouseleave=el.onblur=hideTip;
  }
  function listings(){
    const matches=Array.from(document.querySelectorAll(rows)).filter(row=>row.querySelector('.item-popup__header--item,.item-popup__header-line,.itemHeader,.item-name,.itemName,.typeLine,.itemType,.item-type,.item-header,.item-popup__content,.itemBoxContent'));
    const parents=new Set(matches.map(row=>row.parentElement?.closest(rows)));
    return matches.filter(row=>!parents.has(row));
  }
  function priceInfo(row,rates){
    const box=$('[data-field="price"]',row)||$('.listing-price,.price',row);
    const p=box||$(prices,row);
    const note=(row.querySelector('.itemNote,.item-popup__note,[data-field="note"]')?.textContent||row.textContent)
      .match(/~(?:b\/o|price)\s+([\d.,]+(?:\s*\/\s*[\d.,]+)?)\s+([a-z][a-z-]*)/i);
    const raw=(p?.dataset.amount||text(p)).split('≈')[0].replace(/,/g,'');
    const lookup=rates?{...known,...rates}:known;
    const id=readCurrency(p,lookup)||currency(note?.[2],lookup);
    const amount=Number(raw.match(/\d+(?:\.\d+)?/)?.[0]||note?.[1]?.replace(/,/g,''));
    const bulk=/\d\s*\/\s*\d/.test(raw)||note?.[1].includes('/');
    return {p,id,amount,bulk};
  }
  function cheapest(rates){
    if(here?.kind!=='search')return {};
    const offers=[];
    let skipped=0;
    for(const row of listings()){
      if(row.hidden||row.closest('[hidden]')||!row.getClientRects().length||getComputedStyle(row).visibility==='hidden')continue;
      const {amount,id,bulk}=priceInfo(row,rates);
      if(!id||bulk||!Number.isFinite(amount)||amount<=0){skipped++;continue}
      offers.push({amount,id});
    }
    if(!offers.length)return {skipped};
    const same=offers.every(o=>o.id===offers[0].id);
    if(!same&&offers.some(o=>!rates?.[o.id]?.v))return {unavailable:true};
    const score=o=>same?o.amount:o.amount*rates[o.id].v;
    const best=offers.reduce((a,b)=>score(a)<=score(b)?a:b);
    if(Object.hasOwn(orbs,best.id))return {price:best,skipped};
    const id=here.game===1?'chaos':'exalted';
    if(!rates?.[best.id]||!rates[id])return {unavailable:true};
    return {price:{id,amount:Number(convert(rates,best.id,id,best.amount).toPrecision(8))},converted:true,skipped};
  }
  function readCurrency(el,rates){
    if(!el)return '';
    for(const v of [el.dataset.currency,el.value,el.alt,el.title,$('img[alt]',el)?.alt,$('option:checked',el)?.textContent,text($('.currency-text,.currency-image,.currency',el)),text(el)]){
      const c=currency(v,rates);
      if(c)return c;
    }
    return currency(text(el).replace(/^.*?\d[\d.,]*\s*[×x]?\s*/i,'').replace(/^[^a-zA-Z]+/,'').replace(/\s+each$/i,''),rates);
  }
  let iconPrefs={},compact=false;
  const enabled=link=>iconPrefs[link.file.startsWith('wiki')?'wiki':link.file==='coe.ico'?'craft':'db']!==false;
  let itemCache=new WeakMap();
  browser.storage.local.get(['iconPrefs','appearance']).then(x=>{compact=x.appearance?.compact;iconPrefs=x.iconPrefs||{};decorate()});
  function extract(row,query){
    const signature=[here.game,text($('.item-popup__header--item,.item-popup__header,.itemHeader,.item-header',row)),text($('.itemName,.item-name',row)),text($('.typeLine,.itemType,.item-type',row)),query].join('|');
    if(itemCache.get(row)?.signature===signature)return itemCache.get(row).item;
    const item=listingItem(row,here.game,query);
    itemCache.set(row,{signature,item});return item;
  }
  function askingPrice(row,p){
    // Some layouts put the fee and the asking price in a single container.
    if(p?.matches('[data-field="price"]'))return p;
    const search=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
    while(search.nextNode()){
      const textNode=search.currentNode;
      if(!/asking price/i.test(textNode.nodeValue))continue;
      let host=textNode.parentElement;
      if(!host.querySelector('img,.currency')&&host.parentElement!==row)host=host.parentElement;
      const img=host.querySelector('.currency,.currency-image,img');
      if(img&&!img.closest('[data-tf]'))return img.closest('.currency,.currency-image')||img;
      if(host!==row)return host;
    }
    return p||row.querySelector('.itemNote,.item-popup__note,[data-field="note"]')||
      Array.from(row.querySelectorAll('div,span')).find(el=>/^~(?:b\/o|price)\s/i.test(el.textContent.trim()));
  }
  let lastInput=-Infinity;
  document.addEventListener('input',()=>{lastInput=performance.now()},true);
  function decorate(){
    if(performance.now()-lastInput<300){scheduleResults();return}
    if(!here||here.kind!=='search')return;
    const rates=market?.rates;
    const entries=listings(),entrySet=new Set(entries);
    for(const el of document.querySelectorAll('.tf-ref[data-tf],.tf-values[data-tf]')){
      if(!entrySet.has(el.closest(rows)))el.remove();
    }
    if(!entries.length)return;
    const query=itemQuery(),items=entries.map(row=>extract(row,query));
    if(iconPrefs.craft!==false)needTables(here.game,items,scheduleResults);
    tradeFilters.observeListings(here.game,entries,items);
    const levels=entries.map(listingLevel);
    for(const [i,row] of entries.entries()){
      const item=items[i],{p,id,amount,bulk}=priceInfo(row,rates);
      const level=levels[i];
      const mods=iconPrefs.craft===false?[]:modifiers(row,here.game,item,level);
      const links=item.links.filter(enabled).filter(link=>link.file!=='coe.ico'||statTables.has(here.game+':'+item.base?.b)).map(link=>link.file==='coe.ico'?craftTarget(link,mods,level,row):link);

      const values=[];
      if(rates?.[id]&&amount&&!bulk){
        for(const target of market.shown||defaults){
          if(rates[target]&&target!==id)values.push([target,convert(rates,id,target,amount)]);
        }
      }
      const stamp=JSON.stringify([id,amount,compact,links,mods.map(m=>m.id),values,here.game,values.length?market?.time:null]);
      let ref=row.querySelector('.tf-ref[data-tf]');
      const old=row.querySelector('.tf-values[data-tf]');
      const anchor=values.length?askingPrice(row,p):null;
      if(ref?.dataset.tf===stamp&&(!values.length||!anchor||old?.previousElementSibling===anchor))continue;
      old?.remove();
      if(!ref){
        ref=document.createElement('div');ref.className='tf-ref';
        const header=row.querySelector('.item-popup__header--item,.item-popup__header,.itemHeader,.item-header,.item-name,.itemName,.item-popup__header-line');
        if(header&&header.parentElement!==row)header.before(ref);
        else if(header)header.before(ref);
        else (row.querySelector('.middle,.item-cell,.item-popup,.itemBoxContent')||row).prepend(ref);
      }
      ref.dataset.tf=stamp;
      ref.replaceChildren();
      ref.append(itemCopyButton(row,here.game));
      if(values.length&&anchor){
        const amounts=document.createElement('span');amounts.className='tf-values';amounts.append('≈');
        for(const [target,value] of values){quote(amounts,target,value,compact);tooltip(amounts.lastElementChild,id,target,amount,value,p)}
        amounts.dataset.tf='rates';anchor.after(amounts);
      }
      if(links.length){
        const tools=document.createElement('div');tools.className='tf-links';renderLinks(tools,links);ref.prepend(tools);
      }
    }
  }
  async function load(){
    const seq=++version;
    const r=here?.league?await send({type:'rates',url:here.url}):null;
    if(seq!==version)return;
    market=r;decorate();
  }
  // Only a deliberate Search click can create one history entry.
  let pending;
  function cancelSearch(){clearInterval(pending);pending=null}
  for(const type of ['pointerdown','keydown','change','input','popstate','pagehide'])
    window.addEventListener(type,e=>{if(e.isTrusted)cancelSearch()},true);
  const trigger='button,input[type=submit],input[type=button],[role=button],.search-btn,.search-button,.btn-search,.btn';
  const isSearch=b=>b&&!b.disabled&&!b.closest('[data-tf],.results')&&
    [b.textContent,b.value,b.getAttribute('aria-label'),b.title].some(x=>/^search$/i.test(clean(x)));
  window.addEventListener('click',e=>{
    if(!e.isTrusted||e.button!==0||!isSearch(e.target.closest(trigger)))return;
    const before=tradeURL(location.href);
    if(!before)return;
    cancelSearch();
    const rarity=before.kind==='search'?tradeFilters.historyRarity(before.game):'unknown';
    const name=before.kind==='exchange'?'Bulk exchange':tradeFilters.historyLabel();
    const start=performance.now(),result=$(rows);
    pending=setInterval(()=>{
      const t=tradeURL(location.href),elapsed=performance.now()-start;
      if(!t||t.game!==before.game||t.kind!==before.kind||elapsed>12000)return cancelSearch();
      if(!t.complete)return;
      // A filter edit can put the final URL in place before Search is pressed.
      const refreshed=$(rows)&&result!==$(rows);
      const changed=t.url!==before.url;
      if(!changed&&!refreshed&&elapsed<1500)return;
      if(!t.id&&elapsed<900)return;
      cancelSearch();
      send({type:'visit',url:t.url,name,rarity});
    },80);
  },true);

  // Read only native presentation properties. No external stylesheets or code.
  let sampled='';
  function sampleStyle(game){
    if(sampled===game)return;
    const search=[...document.querySelectorAll(trigger)].find(isSearch);
    if(!search||!search.offsetWidth)return;
    const style={};
    function take(node,fields){
      if(!node)return;
      const css=getComputedStyle(node);
      for(const [key,prop] of Object.entries(fields)){
        const v=css[prop];
        if(!/^rgb\(\d+, \d+, \d+\)$/.test(v))continue;
        const [r,g,b]=v.match(/\d+/g).map(Number);
        const light=.2126*r+.7152*g+.0722*b;
        if(prop==='backgroundColor'&&light>100||prop==='color'&&light<155)continue;
        style[key]=v;
      }
    }
    take(search,{action:'backgroundColor',actionInk:'color',actionEdge:'borderTopColor'});
    const label=$('.filter-title:not([data-tf]),.filter-name,.filter-group-title');
    take(label,{label:'backgroundColor',text:'color'});
    take($('.filter input[placeholder^="min" i],.search-left .multiselect__tags'),{card:'backgroundColor'});
    take($('.search-advanced,.search-panel,.search-filters'),{bg:'backgroundColor'});
    const k='tradeStyle'+game;
    if(label&&style.card)sampled=game;
    if(k+JSON.stringify(style)===sampleStyle.last)return;
    sampleStyle.last=k+JSON.stringify(style);
    browser.storage.local.get(k).then(data=>{
      const merged={...data[k],...style};
      if(JSON.stringify(data[k])!==JSON.stringify(merged))browser.storage.local.set({[k]:merged});
    });
  }
  function sync(redraw=true){
    const t=tradeURL(location.href);
    if(t?.url!==here?.url){
      const sameLeague=t&&here&&keyOf(t)===keyOf(here);
      here=t;
      if(!sameLeague)market=null;
      if(t&&iconGame!==t.game){
        iconGame=t.game;
      }
      if(!sameLeague){
        document.querySelectorAll('.tf-ref[data-tf],.tf-values[data-tf]').forEach(x=>x.remove());
        load();
      }
    }
    if(!here)return;
    if(redraw){sampleStyle(here.game);decorate();if(here.kind==='search')tradeFilters.sync(here.game)}
  }
  browser.runtime.onMessage.addListener(m=>{
    if(m.type==='refresh'){load();return}
    if(m.type==='snapshot'){
      sync(false);
      if(!here)return Promise.resolve(null);
      const leagueField=$('select[name="league"] option:checked,.search-league .multiselect__single,.trade-league .multiselect__single');
      const selectedLeague=clean(leagueField?.textContent).replace(/^PoE\s*[12]\s*[-·]\s*/i,'');
      if(selectedLeague&&!/^(?:choose|select|any)\b/i.test(selectedLeague)&&selectedLeague.toLowerCase()!==here.league.toLowerCase())
        return Promise.resolve({mismatch:true,league:here.league,selectedLeague});
      const context={...here,name:here.kind==='search'?tradeFilters.searchName():itemQuery()};
      if(market?.rates)return Promise.resolve({...context,...cheapest(market.rates)});
      // If the market widget is hidden, only reuse local values. Never start a feed request here.
      const settings=settingsKey(context),cached='price:'+keyOf(context);
      return browser.storage.local.get([settings,cached]).then(data=>{
        if(context.url!==tradeURL(location.href)?.url)return null;
        const pref=data[settings];
        const rates=(pref?.mode==='off'?pref.source:pref?.mode)==='manual'?manualRates(pref.manual):data[cached]?.rates;
        return {...context,...cheapest(rates)};
      });
    }
    if(m.type==='context'){
      sync(false);
      return Promise.resolve(here);
    }
  });
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&changes.appearance){compact=changes.appearance.newValue?.compact;decorate()}
    if(area==='local'&&changes.iconPrefs){iconPrefs=changes.iconPrefs.newValue||{};decorate()}
    if(area==='local'&&here&&(changes[settingsKey(here)]||changes.rateAccess))load();
  });
  // Text entry and suggestion changes never need to rebuild existing listings.
  let resultTimer;
  function scheduleResults(){
    if(resultTimer)return;
    resultTimer=setTimeout(()=>{resultTimer=0;sync(false);decorate()},120);
  }
  function schedule(){
    clearTimeout(timer);
    timer=setTimeout(()=>{
      sync(false);
      if(here?.kind==='search'){sampleStyle(here.game);tradeFilters.sync(here.game)}
    },180);
  }
  const results='.results,.resultset,.trade-results,[data-listing-id]';
  const suggestions='.multiselect__content-wrapper,.multiselect__content,.vs__dropdown-menu,[role=listbox]';
  new MutationObserver(list=>{
    let filters=false,changed=false;
    for(const r of list){
      const el=r.target.nodeType===1?r.target:r.target.parentElement;
      if(!el||el.closest('[data-tf],'+suggestions))continue;
      const nodes=[...r.addedNodes,...r.removedNodes];
      if(nodes.length&&nodes.every(n=>n.nodeType===1&&n.matches('[data-tf]')))continue;
      if(el.closest(results)){changed=true;continue}
      if(nodes.some(n=>n.nodeType===1&&(n.matches(results)||n.querySelector(results))))changed=true;
      if(el.closest('.filter,.filter-group,.search-advanced,.search-left,.multiselect,.stat-filter,.filter-row,.search-bar')||
        nodes.some(n=>n.nodeType===1&&(n.matches('.filter,.filter-group,.stat-filter,.filter-row,.search-advanced')||n.querySelector('.filter,.stat-filter,.filter-row'))))filters=true;
    }
    if(changed)scheduleResults();
    if(filters)schedule();
  }).observe(document.body,{subtree:true,childList:true,characterData:true});
  document.addEventListener('change',schedule);
  document.addEventListener('input',schedule);
  addEventListener('popstate',()=>{schedule();scheduleResults()});
  addEventListener('pageshow',schedule);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();load()}});
  setInterval(()=>{if(tradeURL(location.href)?.url!==here?.url)schedule()},1200);
  setInterval(()=>{if(!document.hidden)load()},60000);
  function install(g,data){
    if(!data)return;
    bundledData[g]=data;BASES[g]=data.bases;RANGES[g]=data.ranges;
    delete catalog[g];statTables.clear();itemCache=new WeakMap();tradeFilters.reset(g);sync();
  }
  browser.storage.onChanged.addListener((c,area)=>{if(area==='local')for(const g of [1,2])if(c['dataset'+g])install(g,c['dataset'+g].newValue)});
  const game=tradeURL(location.href)?.game;
  if(game)browser.storage.local.get('dataset'+game).then(d=>install(game,d['dataset'+game]));
  sync();
})();
