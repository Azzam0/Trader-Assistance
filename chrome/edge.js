'use strict';
(()=>{
  const game=tradeURL(location.href)?.game??referenceURL(location.href)?.game??(location.hostname.endsWith('pathofexile2.com')||/^\/trade2(?:\/|$)/.test(location.pathname)?2:1);
  iconGame=game;
  const edge=document.createElement('button');
  edge.id='tf-edge';edge.type='button';edge.title='Open Trader Assistance';
  edge.setAttribute('aria-label','Toggle Trader Assistance');edge.setAttribute('aria-expanded','false');
  const img=icon('ta-96.png');img.alt='';edge.append(img);
  let drawer,revision=0,width=355,right=false,layout='auto';
  const supported=!!tradeURL(location.href)||['wiki','craft','db'].includes(referenceURL(location.href)?.site);
  function dock(){
    const root=document.documentElement;
    const room=Math.max(0,Math.min(width,innerWidth-46));
    const push=drawer&&(layout==='push'||(layout==='auto'&&supported&&innerWidth-room>=760));
    if(push){
      root.style.setProperty('--trade-slop-space',room+'px','important');
      drawer.dataset.dock=right?'right':'left';
    }else{
      root.style.removeProperty('--trade-slop-space');
      if(drawer)delete drawer.dataset.dock;
    }
    if(!drawer)return;
    const start=right?'right':'left',end=right?'left':'right';
    for(const node of [drawer,grip]){
      node.style.setProperty(end,'auto','important');
      node.style.setProperty(start,node===drawer?'0':Math.max(0,room-3)+'px','important');
    }
    drawer.style.setProperty('box-shadow',push?'none':(right?'-4px':'4px')+' 0 24px #0008','important');
  }
  const grip=document.createElement('div');
  grip.id='ts-resize';grip.title='Drag to resize Trader Assistance';
  let dragging=false,adjusting=false;
  function adjustWidth(on){
    adjusting=on&&!!drawer;
    if(!adjusting)grip.remove();
    else {grip.style.background='#65b2df';mount();position()}
  }
  grip.onpointerdown=e=>{
    if(!adjusting||e.button!==0)return;
    e.preventDefault();grip.setPointerCapture(e.pointerId);dragging=true;
  };
  grip.onpointermove=e=>{if(dragging)resize(Math.max(300,Math.min(800,Math.round(right?innerWidth-e.clientX:e.clientX))))};
  grip.onlostpointercapture=async()=>{
    if(!dragging)return;
    dragging=false;
    const {appearance={}}=await chrome.storage.local.get('appearance');
    await chrome.storage.local.set({appearance:{...appearance,width}});
  };
  function resize(value){
    width=Number(value)||355;position();
    for(const node of [edge,drawer,grip])node?.style.setProperty('--ts-width',width+'px','important');
  }
  let pos,show=true,drag,skip=false,disabled=false;
  img.draggable=false;
  function position(){
    dock();
    const offset=drawer?Math.max(0,Math.min(width,innerWidth-46)):0;
    edge.style.setProperty(right?'left':'right','auto','important');
    edge.style.setProperty(right?'right':'left',offset+'px','important');
    edge.style.setProperty('top',Math.max(0,(pos?.y??.46)*(innerHeight-52))+'px','important');
    edge.style.setProperty('display',show&&!disabled?'block':'none','important');
  }
  function look(a={}){
    show=a.orb!==false;right=a.side==='right';layout=a.layout||'auto';
    const colours=themes[a.theme||'PoE Trade']||a.custom||themes['PoE Trade'];
    edge.style.setProperty('background',colours[0],'important');
    edge.style.setProperty('border','0','important');
    edge.style.setProperty('touch-action','none','important');
    edge.style.setProperty('cursor','grab','important');
    resize(a.width);position();
  }
  edge.onpointerdown=e=>{
    if(e.button!==0)return;
    skip=false;const r=edge.getBoundingClientRect();
    drag={x:e.clientX,y:e.clientY,l:r.left,t:r.top};edge.setPointerCapture(e.pointerId);
  };
  edge.onpointermove=e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!skip&&Math.hypot(dx,dy)<5)return;
    skip=true;
    const clamp=n=>Math.max(0,Math.min(1,n));
    pos={y:clamp((drag.t+dy)/Math.max(1,innerHeight-52))};
    position();
  };
  edge.onlostpointercapture=()=>{if(drag&&skip)chrome.storage.local.set({orbPosition:pos});drag=null};
  addEventListener('resize',position);
  chrome.storage.local.get(['appearance','orbPosition']).then(x=>{pos=x.orbPosition;look(x.appearance)});
  chrome.storage.onChanged.addListener((c,a)=>{
    if(a!=='local')return;
    if(c.appearance)look(c.appearance.newValue);
    if(c.orbPosition){pos=c.orbPosition.newValue;position()}
    if(c.extraSites&&referenceURL(location.href)?.site==='web'&&!tradeURL(location.href)){
      disabled=!c.extraSites.newValue?.some(s=>s==='https://*/*'||s===location.origin+'/*');
      if(disabled)toggle(false);position();
    }
  });
  let setupFrame;
  function openSetup(){
    const t=tradeURL(location.href);
    if(!t || window!==window.top)return false;
    if(setupFrame?.isConnected)return true;
    const frame=document.createElement('iframe'),url=new URL(chrome.runtime.getURL('setup.html'));
    if(t.league)url.searchParams.set('market',settingsKey(t));
    url.hash=t.game;
    frame.title='Trader Assistance setup';
    // Only the visible setup box intercepts page input.
    frame.style.cssText=`
      position:fixed!important;inset:0!important;margin:auto!important;display:block!important;
      width:min(690px,92vw)!important;height:min(720px,86vh)!important;height:min(720px,86dvh)!important;
      min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;
      padding:0!important;border:0!important;z-index:2147483647!important;
      background:transparent!important;box-shadow:0 12px 48px #0009!important;`;
    frame.src=url.href;setupFrame=frame;
    document.documentElement.append(frame);frame.focus();
    return true;
  }
  window.addEventListener('message',e=>{
    if(drawer&&e.source===drawer.contentWindow&&['ta-adjust-start','ta-adjust-stop'].includes(e.data)){
      adjustWidth(e.data==='ta-adjust-start');
    }
    if(setupFrame && e.source===setupFrame.contentWindow && e.data==='ta-setup-dismiss'){
      setupFrame.remove();setupFrame=null;
    }
  });
  if(tradeURL(location.href))chrome.storage.local.get('setupComplete').then(x=>{if(!x.setupComplete)openSetup()});
  async function restore(){
    const stamp=revision,open=await sendTradeMessage({type:'drawer'});
    if(stamp===revision&&!!drawer!==open)toggle(open,false);
  }
  function mount(){
    const root=document.documentElement;
    if(img.parentNode!==edge)edge.append(img);
    if(!edge.isConnected)root.append(edge);
    if(drawer&&!drawer.isConnected)root.append(drawer);
    if(drawer&&adjusting&&!grip.isConnected)root.append(grip);
  }
  function toggle(open,persist=true){
    revision++;
    if(persist)sendTradeMessage({type:'drawer',open});
    if(!open){
      adjustWidth(false);
      // Forget the drawer first: removing a focused frame can fire focus, and recover() would put it back.
      drawer=null;
      for(const frame of document.querySelectorAll('html>iframe#tf-drawer'))frame.remove();
      grip.remove();
    }
    else if(!drawer){
      drawer=document.createElement('iframe');drawer.id='tf-drawer';drawer.title='Trader Assistance';drawer.allow='clipboard-write';
      drawer.src=chrome.runtime.getURL('panel.html?embedded')+(shareHash()||'');
    }
    resize(width);position();edge.title=(open?'Close':'Open')+' Trader Assistance';
    edge.setAttribute('aria-expanded',String(open));mount();
  }
  edge.addEventListener('click',ev=>{ev.stopPropagation();if(skip&&ev.detail){skip=false;return}toggle(!drawer)});
  onTradeMessage(m=>{
    if(m.type==='toggleDrawer'&&!disabled){toggle(!drawer);return Promise.resolve(true)}
    if(m.type==='runSetup')return Promise.resolve(openSetup());
    if(m.type==='drawerReady')return Promise.resolve(!!drawer?.isConnected&&!disabled);
    if(m.type==='closeDrawer')toggle(false);
  });
  window.addEventListener('pointerdown',()=>drawer?.contentWindow?.postMessage('ts-dismiss-menu','*'),true);
  function shareHash(){return tradeURL(location.href)&&/^#ts1=[A-Za-z0-9_-]{1,16000}$/.test(location.hash)?location.hash:null}
  function showShared(){if(shareHash()){toggle(false);toggle(true)}}
  mount();if(shareHash())showShared();else restore();addEventListener('hashchange',showShared);
  new MutationObserver(mount).observe(document.documentElement,{childList:true});
  function recover(){
    if(document.hidden)return;
    mount();position();
    if(img.complete&&!img.naturalWidth)img.src=chrome.runtime.getURL('icons/ta-96.png');
  }
  new MutationObserver(mount).observe(edge,{childList:true});
  addEventListener('pageshow',e=>{recover();if(e.persisted)restore()});
  addEventListener('focus',recover);
  document.addEventListener('visibilitychange',recover);
})();
