'use strict';
async function sendTradeMessage(message){
 const result=await chrome.runtime.sendMessage(message);
 if(result?.tradeError)throw Error(result.tradeError);
 return result;
}

// Preserve asynchronous message responses across Chrome versions.
function onTradeMessage(handler){
 chrome.runtime.onMessage.addListener((message,sender,respond)=>{
   const reply=handler(message,sender);
   if(reply===undefined)return;
   Promise.resolve(reply).then(value=>respond(value??null),e=>respond({tradeError:String(e)}));
   return true;
 });
}

const NINJA = {origins:['https://poe.ninja/*']};
function tradeURL(str) {
  try {
    const u=new URL(str);
    if (u.protocol!=='https:' || u.port || u.username || u.password || str.length>12000 ||
        !/^([a-z0-9-]+\.)?pathofexile2?\.com$/.test(u.hostname)) return null;
    const pathname=u.pathname.replace(/^\/(trade2?)\/?$/, '/$1/search');
    const m=pathname.match(/^\/(trade2?)\/(search|exchange)(?:\/(.*?))?\/?$/);
    if(!m) return null;
    const game=u.hostname.endsWith('pathofexile2.com')||m[1]==='trade2'||m[3]?.startsWith('poe2/')||m[3]==='poe2'?2:1;
    const a=(m[3]||'').split('/').filter(Boolean);
    let realm='';
    if(['poe1','poe2','xbox','sony','pc'].includes(a[0])) realm=a.shift();
    if(game===2 && !realm) realm='poe2';
    const league=decodeURIComponent(a.shift()||'');
    if(league.length>100 || /[\/\\\x00-\x1f]/.test(league))return null;
    const id=a.shift()||'';
    if(a.length && !(a.length===1 && a[0]==='live'))return null;
    const origin=game===2?'https://pathofexile2.com':'https://www.pathofexile.com';
    const url=[origin,'trade',m[2],realm,encodeURIComponent(league),id].filter(Boolean).join('/')+u.search;
    return {game,league,id,kind:m[2],realm,url,complete:Boolean(league && (id || u.searchParams.has('q')))};
  }catch{return null}
}
function wiki(game,name=''){
  const home=game===2?'https://www.poe2wiki.net':'https://www.poewiki.net';
  return name?home+'/wiki/Special:Search?search='+encodeURIComponent(name):home+'/';
}
function craft(game){return 'https://beta.craftofexile.com/?game=poe'+game}
const keyOf=t=>JSON.stringify([t.game,t.realm,t.league]);
const clean=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,100);
const fmt=n=>Number(n).toLocaleString('en-US',{maximumSignificantDigits:4});
const short=id=>({divine:'Div',exalted:'Ex',chaos:'Chaos',mirror:'Mirror'}[id]||id);
function asRates(data){
  const names=new Map([...(data.core?.items||[]),...(data.items||[])].map(o=>[o.id,o.name]));
  const rates={};
  for(const o of data.lines||[]){
    if(!/^[a-z0-9_-]+$/i.test(o.id)||Object.hasOwn(Object.prototype,o.id)||!Number.isFinite(o.primaryValue)||o.primaryValue<=0)continue;
    rates[o.id]={v:o.primaryValue,name:names.get(o.id)||o.id};
  }
  if(!Object.keys(rates).length) return null;
  const primary=data.core?.primary;
  if(primary==='divine'||primary==='chaos')rates[primary]={v:1,name:names.get(primary)||primary};
  for(const [id,value] of Object.entries(data.core?.rates||{})){
    if(['chaos','divine','exalted'].includes(id)&&Number.isFinite(value)&&value>0)
      rates[id]={v:1/value,name:names.get(id)||id};
  }
  return rates;
}
function currency(value,rates){
  const norm=x=>String(x||'').toLowerCase().trim().replace(/[’']/g,'').replace(/[\s_-]+/g,' ');
  const s=norm(value);
  if(!s)return '';
  const alias=new Map([['div','divine'],['ex','exalted'],['exa','exalted'],['c','chaos'],['divines','divine'],['exalts','exalted'],['exalt','exalted']]);
  const id=alias.get(s);
  if(id&&rates[id])return id;
  return Object.keys(rates).find(k=>s===norm(k)||s===norm(rates[k].name))||'';
}
function convert(rates,from,to,n){
  return rates[from]?.v&&rates[to]?.v?n*rates[from].v/rates[to].v:NaN;
}
function equivalents(rates,from,n){
  return ['divine','chaos','exalted'].filter(id=>id!==from&&rates[id]).map(id=>fmt(convert(rates,from,id,n))+' '+short(id)).join(' · ');
}
const orbs={exalted:'Exalted Orb',chaos:'Chaos Orb',divine:'Divine Orb',mirror:'Mirror of Kalandra'};
const defaults=['exalted','chaos','divine'];
const settingsKey=t=>'settings:'+keyOf(t);
let iconGame=2;
function currencyFile(id,game=iconGame){return game===1?'one-'+id+'.png':id+'.webp'}
function setGameIcons(game){
  iconGame=game;
  for(const im of document.querySelectorAll('img[data-orb]')){
    const src=chrome.runtime.getURL('icons/'+currencyFile(im.dataset.orb));
    if(im.src!==src)im.src=src;
  }
}
function icon(id,game){
  const im=document.createElement('img');
  if(orbs[id]&&!game)im.dataset.orb=id;
  im.src=chrome.runtime.getURL('icons/'+(orbs[id]?currencyFile(id,game):id));im.alt=orbs[id]||'';
  im.width=21;im.height=21;return im;
}
function quote(target,id,value,compact=false){
  const name=orbs[id],amount=adaptive(value),wrap=document.createElement('span');
  wrap.className='tf-quote';wrap.title=value.toLocaleString('en-US',{maximumFractionDigits:8})+' '+name;
  wrap.append(compact&&value>=1000?shortNumber(value):amount,icon(id));target.append(wrap);
}
function manualRates(manual){
  const rates={divine:{v:1,name:orbs.divine}};
  for(const id of ['exalted','chaos','mirror']){
    const n=Number(manual?.[id]);
    if(n>0&&Number.isFinite(n))rates[id]={v:id==='mirror'?n:1/n,name:orbs[id]};
  }
  return rates;
}
function itemLinks(game,term,base){
  if(!term)return [];
  const page=encodeURIComponent(term.replace(/ /g,'_'));
  const dbpage=encodeURIComponent(term.replace(/[’',]/g,'').replace(/ /g,'_'));
  const entries=[
    {file:game===2?'wiki2.ico':'wiki.ico',label:'Wiki · '+term,url:wiki(game) +'wiki/'+page},
    {file:'db.png',label:(game===2?'PoE2DB':'PoEDB')+' · '+term,url:'https://'+(game===2?'poe2db':'poedb')+'.tw/us/'+dbpage}
  ];
  if(base){
    const item=craftBeta[game][0][base.name];
    if(Array.isArray(item)){
      const [group,cls,id,key]=item;
      entries.splice(1,0,{file:'coe.ico',label:'Craft of Exile · '+base.name,
        url:craft(game)+'&group='+group+'&class='+cls+'&item='+id,game,cls,key});
    }
  }
  return entries;
}
function renderLinks(node,links){
  node.replaceChildren();
  for(const {file,label,url} of links){
    const a=document.createElement('a');a.href=url;a.title=label;a.target='_blank';a.rel='noopener noreferrer';
    a.setAttribute('aria-label',label);a.append(icon(file));a.addEventListener('click',e=>e.stopPropagation());
    node.append(a);
  }
}

// Access to other HTTPS hosts is managed separately from bookmark URL validation.
const sources={trade:'Trade',wiki:'Wiki',craft:'Craft of Exile',db:'PoEDB',web:'Web'};
function referenceURL(raw,gameHint=1){
  try{
    const u=new URL(raw);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.href.length>12000)return null;
    const domain=u.hostname.replace(/^www\./,'');
    let site,game;
    if(['poewiki.net','poe2wiki.net'].includes(domain)){site='wiki';game=domain.startsWith('poe2')?2:1}
    else if(['poedb.tw','poe2db.tw'].includes(domain)){site='db';game=domain.startsWith('poe2')?2:1}
    else if(domain==='craftofexile.com'||domain==='beta.craftofexile.com'){
      site='craft';
      const mode=u.searchParams.get('game');
      game=mode==='poe2'?2:mode==='poe1'?1:gameHint;
    }else {if(tradeURL(raw))return null;site='web';game=1}
    return {game,site,url:u.href,complete:true,league:'',id:u.pathname};
  }catch{return null}
}
function shortNumber(value){
  return value.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:2});
}
function adaptive(n){
  const a=Math.abs(n),digits=a>=100?0:a>=1?1:a?Math.min(18,1-Math.floor(Math.log10(a))):0;
  return n.toLocaleString('en-US',{maximumFractionDigits:digits});
}

