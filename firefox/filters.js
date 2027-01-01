'use strict';
// Only touch native trade search fields. A deleted tilde stays deleted until the next click.
const tradeFilters=(()=>{
  const first=(sel,node=document)=>node.querySelector(sel);
  const itemField='input[placeholder*="search item" i],input[placeholder*="search for item" i],input[aria-label*="search item" i],input[placeholder*="search listed item" i]';
  const picker='.multiselect,.search-input,.item-search,.item-search-input,.search-items,.v-select';
  const statRow='.filter,.stat-filter,.filter-row,[data-stat-filter],.search-filter,.filter-group__filter,.filter-body,.filter-group-body > .row';
  const strip=s=>clean(s).replace(/^~+\s*/,'');
  const hint=el=>[el.placeholder,el.getAttribute('aria-label'),el.getAttribute('title'),el.name,
    first('.multiselect__placeholder,.placeholder',el.closest(picker)||el)?.textContent].join(' ');
  function itemInput(){
    return first(itemField)||[...document.querySelectorAll('.search-left input,.search-bar input,.search-input input,.item-search input,.multiselect__input')].find(e=>
      /search (?:for )?(?:listed )?items?/i.test(hint(e))||
      (e.closest('.search-left,.item-search,.search-items')&&!e.closest('.filter,.filter-group,.search-league')&&e.type!=='hidden'));
  }
  function query(){
    const input=itemInput();
    const field=input?.closest(picker)||first('.search-left .multiselect,.search-bar .multiselect,.search-input,.item-search');
    const name=strip(input?.value)||strip((!input||field?.contains(input))&&field?.querySelector('.multiselect__single,.item-name,.vs__selected')?.textContent)||
      strip(first('.search-left .multiselect__single,.search-bar .item-name')?.textContent);
    if(/^(?:search (?:for )?items?|any|poe\s*[12]\s*[-·]|instant buyout|online only|standard$)/i.test(name))return '';
    return name;
  }
  function setValue(el,v){
    if(!el||el.disabled||el.readOnly)return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(v));
    el.dispatchEvent(new Event('input',{bubbles:true}));
    if(v!=='~')el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  // Ignore startup autofocus without interfering with intentional keyboard navigation.
  let interacted=false;
  function markInteraction(e){if(e.isTrusted)interacted=true}
  for(const type of ['pointerdown','keydown'])window.addEventListener(type,markInteraction,{capture:true,once:true});
  function closeStartupField(){
    const el=document.activeElement;
    if(!interacted&&el&&el===itemInput())el.blur();
  }
  document.addEventListener('focusin',()=>{if(!interacted)queueMicrotask(closeStartupField)},true);
  closeStartupField();
  // The picker can hide the Add Stat Filter placeholder as soon as it gains focus.
  const statPickers=new WeakSet();
  const pendingFuzzy=new WeakSet();
  function isStatPicker(input,box){
    if(statPickers.has(input))return true;
    const group=input.closest('.filter-group,.stat-filters,.search-stats,.filter-group-stat,.stat-filter-add,[data-filter="stats"]');
    const title=group?.querySelector('.filter-group-title,.filter-group-header,.header,.title,h3');
    const desc=hint(input)+' '+(box?.querySelector('.multiselect__placeholder,.multiselect__single,.vs__selected')?.textContent||'');
    if(/add (?:a )?stat group/i.test(desc))return false;
    return /add (?:a )?stat|search (?:for )?stat|stat filters?|add (?:a )?modifier/i.test(desc)||
      (!!group&&!!box&&(!group.matches('.filter-group')||/^(?:stat filters|count)\b/i.test(clean(title?.textContent)))&&
       !box.closest('.filter-group-header,.filter-group-title,.filter-group-controls,.stat-group-controls')&&
       !box.querySelector('.multiselect__single'));
  }
  function fuzzy(e){
    if(!e.isTrusted||!interacted||e.target.closest('.multiselect__content-wrapper,.multiselect__option,.multiselect__clear,[role=option],button,[data-tf],.results'))return;
    const box=e.target.closest(picker);
    const input=e.target instanceof HTMLInputElement?e.target:box?.querySelector('input:not([type=hidden])');
    if(!input||!['text','search'].includes(input.type)||input.disabled||input.value||
       input.closest('.search-league,.search-realm,.search-status,.trade-league,.status-filter')||
       /^\s*(min|max|minimum|maximum)\b/i.test(hint(input)))return;
    if(box?.closest('[data-filter="price"]')||buyoutBoxes.has(box))return;
    const stat=isStatPicker(input,box);
    if(stat)statPickers.add(input);
    else if(input!==itemInput())return;
    if(e.type==='pointerdown'||pendingFuzzy.has(input))return;
    pendingFuzzy.add(input);
    requestAnimationFrame(()=>{
      pendingFuzzy.delete(input);
      if(!input.isConnected||input.value||input.disabled||input.readOnly||
         (e.type==='focusin'&&document.activeElement!==input))return;
      setValue(input,'~');
      if(document.activeElement===input&&input.value==='~')input.setSelectionRange(1,1);
    });
  }
  for(const ev of ['pointerdown','focusin','click'])document.addEventListener(ev,fuzzy,true);
  const indexes={},seen=new WeakMap();
  const key=s=>statKey(String(s||'').replace(/^\s*(explicit|fractured)\s*/i,'').replace(/\s*(?:explicit|fractured)\s*$/i,''));
  function localAttackSpeed(game){
    const names=bundledData[game].names;
    return new Set(categoryIds(game,'Weapon').filter(b=>!/wand|sceptre/i.test(names[b])||game===1));
  }
  function index(game){
    if(!indexes[game]){
      const map=new Map();
      for(const [label,items] of Object.entries(RANGES[game])){
        const k=key(label);
        if(!map.has(k))map.set(k,[]);
        map.get(k).push(...items);
      }
      const weapons=localAttackSpeed(game);
      const speed=map.get('increased attack speed')?.filter(([b])=>weapons.has(b));
      if(speed?.length)map.set('increased attack speed local',speed);
      indexes[game]=map;
    }
    return indexes[game];
  }
  function category(){
    const el=first('[data-filter="category"] .multiselect__single,.item-category .multiselect__single,select[name="category"] option:checked,[data-field="category"] .multiselect__single');
    if(el)return clean(el.textContent);
    for(const field of document.querySelectorAll('.filter .multiselect__single')){
      if(/item category/i.test(field.closest('.filter').textContent))return clean(field.textContent);
    }
    return '';
  }
  function ranges(items,base,cat,game){
    const ids=categoryIds(game,cat);
    if(base&&ids.length&&!ids.includes(base.b))return [];
    const matches=base?items.filter(([id])=>id===base.b):ids.length?items.filter(([id])=>ids.includes(id)):items;
    const groups=new Map();
    for(const [,name,side,tiers] of matches){
      const id=side+JSON.stringify(tiers);
      if(!groups.has(id))groups.set(id,{names:new Set(),side,tiers});
      groups.get(id).names.add(name.replace(/ \([A-Z/]+\)$/,''));
    }
    return [...groups.values()].map(g=>({label:[...g.names].sort().join(', ')+' · '+(g.side==='p'?'Prefix':'Suffix'),tiers:g.tiers}));
  }
  function identify(row,map){
    const parts=[row.dataset.statFilter,row.getAttribute('title')];
    const copy=row.cloneNode(true);
    for(const x of copy.querySelectorAll('input,select,button,[data-tf],.multiselect__content-wrapper,.filter-input'))x.remove();
    if(/\b(?:pseudo|implicit|enchant|crafted|rune|sanctified)\b/i.test(copy.textContent))return null;
    for(const x of copy.querySelectorAll('[data-stat-text],.filter-title,.filter-name,.filter-text,.stat-name,.multiselect__single,label,span,div'))
      parts.push(x.dataset.statText,x.getAttribute('title'),x.textContent);
    parts.push(copy.textContent);
    const keys=parts.filter(Boolean).map(key);
    if(keys.includes('increased attack speed local')&&map.has('increased attack speed local'))return 'increased attack speed local';
    return keys.find(k=>map.has(k))||null;
  }
  function uniqueSearch(game){
    const rarity=first('[data-filter="rarity"] .multiselect__single,.item-rarity .multiselect__single,select[name="rarity"] option:checked,[data-field="rarity"] .multiselect__single');
    const unique=el=>/^unique(?:$|\s|_)/i.test(clean(el?.value||el?.textContent));
    if(unique(rarity)||first('.search-left :is(.multiselect__single,.item-name) :is(.unique,.rarity-unique,[data-rarity="unique"]),.search-bar .multiselect__single.unique,.search-left .unique.multiselect__single,.item-search [data-rarity="unique"]'))return true;
    for(const field of document.querySelectorAll('.filter .multiselect__single,.filter select option:checked'))
      if(/rarity/i.test(field.closest('.filter').textContent)&&unique(field))return true;
    const name=query(),base=lookupBase(game,name);
    if(base&&normal(name)!==normal(base.name)&&!/^superior /i.test(name)&&normal(name).endsWith(normal(base.name)))return true;
    return !!(name&&!base&&(first(".search-left .multiselect__single,.item-search .multiselect__single")||Object.keys(BASES[game]).some(k=>normal(name).endsWith(" "+normal(k)))));
  }
  // Only the expanded menu lives outside the row. Its trigger stays inside the label.
  const layer=document.createElement('div');
  layer.dataset.tf='tier-layer';
  document.documentElement.append(layer);
  const menu=document.createElement('div');
  menu.className='ts-tier-menu';menu.popover='auto';menu.dataset.tf='tiers';
  layer.append(menu);
  function theme(a){
    layer.dataset.theme=a?.theme||'PoE Trade';
    const palette=a?.theme==='Custom'?a.custom:themes[a?.theme]||themes['PoE Trade'];
    for(const node of [layer,...document.querySelectorAll('button.tf-tier')]){
      node.dataset.theme=a?.theme||'PoE Trade';
      ['bg','accent','text','dim'].forEach((name,i)=>node.style.setProperty('--ts-'+name,palette[i]));
    }
  }
  theme();
  browser.storage.local.get('appearance').then(x=>theme(x.appearance));
  browser.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.appearance)theme(c.appearance.newValue)});
  const records=new Map();
  let active=null,frame=0;
  const resize=new ResizeObserver(schedule);
  function schedule(){
    if(!frame)frame=requestAnimationFrame(place);
  }
  function discard(state){
    if(!state)return;
    if(active===state)menu.hidePopover();
    state.button.remove();records.delete(state.button);
    for(const el of [state.lo,state.label,state.row])resize.unobserve(el);
    state.label.classList.remove('ts-long-label','ts-anchor');
    state.row.classList.remove('ts-wrap-row');
  }
  function place(){
    frame=0;
    for(const state of records.values()){
      const {button,lo,hi,label,row}=state;
      if(!lo.isConnected||!hi.isConnected||!label.isConnected){discard(state);continue}
      const min=lo.getBoundingClientRect(),start=label.getBoundingClientRect();
      const visible=min.width>0&&min.height>0&&min.bottom>0&&min.top<innerHeight&&start.width>0&&getComputedStyle(lo).visibility==='visible';
      if(button.hidden===visible)button.hidden=!visible;
      if(!visible&&active===state)menu.hidePopover();
    }
    if(active&&menu.matches(':popover-open')){
      const r=active.button.getBoundingClientRect();
      menu.style.left=Math.max(4,Math.min(innerWidth-menu.offsetWidth-5,r.right-menu.offsetWidth))+'px';
      menu.style.top=Math.max(4,r.bottom+menu.offsetHeight+4<=innerHeight?r.bottom+3:r.top-menu.offsetHeight-3)+'px';
    }
  }
  addEventListener('scroll',schedule,true);addEventListener('resize',schedule);
  resize.observe(document.body);
  menu.ontoggle=()=>{if(!menu.matches(':popover-open')){active?.button.setAttribute('aria-expanded','false');active=null}};
  menu.onkeydown=e=>{
    const rows=[...menu.querySelectorAll('button')],i=rows.indexOf(document.activeElement);
    const index={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:rows.length-1}[e.key];
    if(index!==undefined){e.preventDefault();rows[(index+rows.length)%rows.length].focus()}
    if(e.key==='Escape')active?.button.focus({preventScroll:true});
  };
  // The trade site also uses the whole label as a picker trigger.
  function tierEvent(e){
    const state=records.get(e.target.closest?.('button.tf-tier'));
    if(!state)return;
    e.stopImmediatePropagation();
    if(e.type==='mousedown'||e.type==='click')e.preventDefault();
    if(e.type==='click'&&!state.button.disabled)show(state);
  }
  for(const type of ['pointerdown','mousedown','pointerup','mouseup','click','dblclick','touchstart','touchend'])
    window.addEventListener(type,tierEvent,true);
  let minimumOnly=false;
  // Some modifiers, such as reduced flask duration, improve as the value falls.
  function lowerIsBetter(tiers){
    const best=tiers[0],worst=tiers.at(-1),middle=([a,b])=>(a+b)/2;
    return best[2]>worst[2]&&middle(best)<middle(worst);
  }
  function tierBounds(min,max,falling){
    if(!minimumOnly)return [String(min),String(max)];
    return falling?['',String(max)]:[String(min),''];
  }
  const toggle=document.createElement('button');
  toggle.type='button';
  const previews=new Map();
  function displayMode(enabled){
    minimumOnly=enabled;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.textContent='Minimum only';
    const status=document.createElement('span');
    status.textContent=enabled?'✓ On':'Off';toggle.append(status);
    if(!active)return;
    for(const [option,[min,max,falling]] of previews){
      option.lastElementChild.textContent=!enabled?min+'–'+max:falling?'≤ '+max:min+'+';
      const [low,high]=tierBounds(min,max,falling);
      if(active.lo.value===low&&active.hi.value===high)option.setAttribute('aria-current','true');
      else option.removeAttribute('aria-current');
    }
    schedule();
  }
  toggle.onclick=()=>{
    displayMode(!minimumOnly);
    browser.storage.local.set({tierMinimumOnly:minimumOnly});
  };
  browser.storage.local.get('tierMinimumOnly').then(x=>displayMode(x.tierMinimumOnly===true));
  browser.storage.onChanged.addListener((c,area)=>{
    if(area==='local'&&c.tierMinimumOnly)displayMode(c.tierMinimumOnly.newValue===true);
  });
  function show(state){
    const {button,groups,lo,hi}=state;
    if(menu.matches(':popover-open'))menu.hidePopover();
    active=state;previews.clear();menu.replaceChildren(toggle);
    function choice(text,bounds){
      const option=document.createElement('button');
      option.type='button';option.textContent=text;
      if(bounds){
        const span=document.createElement('span');
        option.append(span);previews.set(option,bounds);
      }
      option.onclick=()=>{
        menu.hidePopover();
        if(!lo.isConnected||!hi.isConnected)return;
        const [low,high]=bounds?tierBounds(...bounds):['',''];
        setValue(lo,low);setValue(hi,high);
        button.focus({preventScroll:true});update(state);schedule();
      };
      menu.append(option);
    }
    choice('Clear tier');
    for(const group of groups){
      const title=document.createElement('strong');title.textContent=group.label;menu.append(title);
      const falling=lowerIsBetter(group.tiers);
      group.tiers.forEach(([a,b,level],i)=>choice('T'+(i+1)+' · iLvl '+level,[Math.min(a,b),Math.max(a,b),falling]));
    }
    button.setAttribute('aria-expanded','true');
    displayMode(minimumOnly);menu.showPopover();place();
    (menu.querySelector('[aria-current]')||menu.querySelector('button')).focus({preventScroll:true});
  }
  function update(state){
    const {lo,hi,groups,button}=state;
    button.disabled=lo.disabled||hi.disabled||lo.readOnly||hi.readOnly;
    const tiers=new Set();
    for(const group of groups){
      const falling=lowerIsBetter(group.tiers);
      group.tiers.forEach(([a,b],i)=>{
        const low=String(Math.min(a,b)),high=String(Math.max(a,b));
        const exact=lo.value===low&&hi.value===high;
        const open=falling?lo.value===''&&hi.value===high:lo.value===low&&hi.value==='';
        if(exact||open)tiers.add(i+1);
      });
    }
    const name=tiers.size===1?'T'+[...tiers][0]+(lo.value===''||hi.value===''?'+':''):'Tier';
    if(button.textContent!==name)button.textContent=name;
  }
  const dataIndex={};
  function allowed(game){
    if(dataIndex[game])return dataIndex[game];
    const map=new Map();
    for(const [s,bases] of Object.entries(bundledData[game].allowed)){
      const k=key(s);
      if(!map.has(k))map.set(k,new Set());
      for(const b of bases)map.get(k).add(b);
    }
    const weapons=localAttackSpeed(game);
    const speed=[...map.get('increased attack speed')||[]].filter(b=>weapons.has(b));
    if(speed.length)map.set('increased attack speed local',new Set(speed));
    return dataIndex[game]=map;
  }
  let validate=false;
  function validationSwitch(){
    const controls=document.createElement('label'),check=document.createElement('input');
    controls.dataset.tf='validate';check.type='checkbox';controls.append(check,' Validate stats');
    controls.title='Check selected stats across all groups against known affixes. Special sources may differ.';
    for(const type of ['pointerdown','mousedown','click'])controls.addEventListener(type,e=>e.stopPropagation());
    check.onchange=()=>{validate=check.checked;browser.storage.local.set({validate});scheduleCheck()};
    return controls;
  }
  browser.storage.local.get('validate').then(x=>{validate=!!x.validate;scheduleCheck()});
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&changes.validate){validate=!!changes.validate.newValue;scheduleCheck()}
  });
  function scheduleCheck(){const t=tradeURL(location.href);if(t?.kind==='search')sync(t.game)}
  const mapIcons={
 "quality": [
  "one-abrasive-catalyst.png",
  "two-cat.webp"
 ],
 "item level": [
  "ilvl.svg",
  null
 ],
 "gem level": [
  "1Fireball.webp",
  "g2-uncut-skill-gem.png"
 ],
 "gem experience %": [
  "1Facetors_Lens.webp",
  null
 ],
 "transfigured gem": [
  "1Prime_Regrading_Lens.webp",
  null
 ],
 "vaal gem": [
  "1Vaal_Fireball.webp",
  null
 ],
 "imbued gem": [
  "one-gcp.png",
  null
 ],
 "fractured item": [
  "one-fracturing-orb.png",
  "two-fracturing-orb.webp"
 ],
 "synthesised item": [
  "map1-SynthesisFragmentEntrance.webp",
  null
 ],
 "searing exarch item": [
  "1exceptional-eldritch-ember.png",
  null
 ],
 "eater of worlds item": [
  "1exceptional-eldritch-ichor.png",
  null
 ],
 "identified": [
  "one-wisdom.png",
  "two-wisdom.webp"
 ],
 "unidentified tier": [
  "one-wisdom.png",
  "two-wisdom.webp"
 ],
 "fated": [
  "Alchemist_Fate_icon.png",
  null
 ],
 "corrupted": [
  "one-vaal.png",
  "two-vaal.webp"
 ],
 "twice corrupted": [
  "one-vaal.png",
  "two-vaal.webp"
 ],
 "mirrored": [
  "one-mirror.png",
  "mirror.webp"
 ],
 "split": [
  "map1-BestiaryRareMonster.webp",
  null
 ],
 "crafted": [
  "CraftingBench.webp",
  "map2-Essence.webp"
 ],
 "veiled": [
  "1veiled-exalted-orb.png",
  null
 ],
 "foreseeing": [
  "1Hinekoras_Lock.webp",
  "2Hinekoras_Lock.webp"
 ],
 "vestigial": [
  "1Orb_of_Unravelling.webp",
  null
 ],
 "memory strands": [
  "1Orb_of_Remembrance.webp",
  null
 ],
 "intangibility": [
  "1Orb_of_Intention.webp",
  null
 ],
 "stored experience": [
  "1Facetors_Lens.webp",
  null
 ],
 "stack size": [
  "stack.svg",
  "stack.svg"
 ],
 "alternate art": [
  "1Ancient_Reliquary_Key.webp",
  null
 ],
 "foil variation": [
  "Uniques_reward_icon.png",
  null
 ],
 "corpse type": [
  "1Bestiary_Orb.webp",
  null
 ],
 "scourge tier": [
  "1Blood_Crucible.webp",
  null
 ],
 "crucible item": [
  "1Igneous_Geode.webp",
  null
 ],
 "foulborn": [
  "map1-Breach.webp",
  null
 ],
 "gem sockets": [
  null,
  "two-perfect-jewellers-orb.webp"
 ],
 "area level": [
  null,
  "area.svg"
 ],
 "fractured": [
  "one-fracturing-orb.png",
  "two-fracturing-orb.webp"
 ],
 "sanctified": [
  null,
  "map2-Sanctification.webp"
 ],
 "cultivated vaal unique": [
  null,
  "2vaal-cultivation-orb.webp"
 ],
 "unrevealed": [
  null,
  "2Preserved_Jawbone.webp"
 ],
 "desecrated": [
  null,
  "map2-Abyss.webp"
 ],
 "barya sacred water": [
  null,
  "2Djinn_Barya.webp"
 ],
 "sockets": [
  "one-jewellers.png",
  "two-perfect-jewellers-orb.webp"
 ],
 "gem quality": [
  "one-gcp.png",
  "two-gcp.webp"
 ],
 "waystone tier": [
  null,
  "g2-waystone-t1.png"
 ]
};
  function categoryIds(game,cat){
    const norm=s=>s.trim().toLowerCase().replace(/^(any|all) /,'').replace(/[- ]handed/,' hand').replace(/s?(?: \(.*\))?$/,'').replace(/^stave$/,'staff');
    const k=norm(cat);
    if(!k||k==='any'||k==='all')return [];
    const weapon=/\b(sword|axe|mace|wand|staff|warstaff|spear|flail|bow|crossbow|dagger|claw|sceptre|talisman)$/;
    return Object.entries(bundledData[game].names).filter(([,n])=>{
      const v=norm(n);
      if(k===v)return true;
      if(k==='weapon')return weapon.test(v);
      if(k==='jewel')return v.endsWith(' jewel');
      if(['axe','mace','dagger','sword','wand','staff','ring'].includes(k))return v.endsWith(' '+k);
      return false;
    }).map(([id])=>Number(id));
  }
  function candidates(row,el,map){
    const copy=el.cloneNode(true);
    for(const child of copy.querySelectorAll('[data-tf],button,select,input'))child.remove();
    const label=clean(copy.textContent);
    if(/pseudo/i.test(label+' '+row.dataset.statFilter)||row.querySelector('.pseudo,[data-type="pseudo"]')||/\btotal\b/i.test(label)){
      const resist=label.match(/\btotal\s+(?:to\s+)?(?:all\s+)?(fire|cold|lightning|chaos|elemental)\s+resistances?\b/i);
      if(resist){
        const type=resist[1].toLowerCase();
        const types=type==='elemental'?['fire','cold','lightning']:[type];
        return [...map.keys()].filter(k=>/^to /.test(k)&&/ resistances?$/.test(k)&&
          ((type!=='chaos'&&/elemental resistance/.test(k))||types.some(t=>k.split(' ').includes(t))));
      }
      const total=key(label.replace(/pseudo|\btotal\b/gi,''));
      return map.has(total)?[total]:[];
    }
    const k=identify(row,map);return k?[k]:[];
  }
  function attachValidation(){
    const selector='.filter-group-header,.filter-group-title,.filter-group > .filter-title,.filter-group > header,.filter-group > .header,.filter-group > .title,.stat-group-header,.stat-filters h3,h3';
    const groups='.filter-group,.stat-group,.filter-group-stat,.stat-filters,.search-stats,[data-filter="stats"]';
    const mounted=new Set();
    for(const header of document.querySelectorAll(selector)){
      if(header.closest('.results,[data-tf]'))continue;
      const group=header.closest(groups);
      const label=clean(header.textContent);
      const count=/^count\b/i.test(label)||!!header.querySelector('[data-type="count"],select option[value="count"]:checked');
      if(!/^stat filters\b/i.test(label)&&!(count&&(group||header.matches('.filter-group-header,.filter-group-title,.stat-group-header'))))continue;
      const owner=group||header;
      if(mounted.has(owner))continue;
      mounted.add(owner);
      let control=owner.querySelector('[data-tf=validate]');
      if(control&&control.closest(groups)!==group)control=null;
      if(!control){
        control=validationSwitch();
        const walker=document.createTreeWalker(header,NodeFilter.SHOW_TEXT);
        let node;
        while((node=walker.nextNode()))if(/^(?:stat filters|count)\b/i.test(clean(node.data)))break;
        if(node&&!node.parentElement.closest('button,label,select,a,.multiselect,.v-select'))node.after(control);
        else header.append(control);
        control.parentElement.classList.add('ts-heading');
      }
      control.querySelector('input').checked=validate;
    }
    for(const control of document.querySelectorAll('[data-tf=validate]')){
      if(!mounted.has(control.closest(groups)||control.closest(selector)))control.remove();
    }
  }
  const coins={"1": {"accelerating catalyst": "one-accelerating-catalyst.png", "chaos orb": "one-chaos.png", "blessed orb": "one-blessed.png", "divine orb": "one-divine.png", "abrasive catalyst": "one-abrasive-catalyst.png", "orb of alchemy": "one-alch.png", "orb of alteration": "one-alt.png", "ancient orb": "one-ancient-orb.png", "orb of annulment": "one-annul.png", "orb of augmentation": "one-aug.png", "awakener's orb": "one-awakeners-orb.png", "glassblower's bauble": "one-bauble.png", "orb of chance": "one-chance.png", "elder's exalted orb": "one-elders-exalted-orb.png", "eldritch chaos orb": "one-eldritch-chaos-orb.png", "eldritch exalted orb": "one-eldritch-exalted-orb.png", "eldritch orb of annulment": "one-eldritch-orb-of-annulment.png", "enkindling orb": "one-enkindling-orb.png", "exalted orb": "one-exalted.png", "exceptional eldritch ichor": "one-exceptional-eldritch-ichor.png", "fertile catalyst": "one-fertile-catalyst.png", "fracturing orb": "one-fracturing-orb.png", "fracturing shard": "one-fracturing-shard.png", "orb of fusing": "one-fusing.png", "grand eldritch ember": "one-grand-eldritch-ember.png", "grand eldritch ichor": "one-grand-eldritch-ichor.png", "greater eldritch ember": "one-greater-eldritch-ember.png", "greater eldritch ichor": "one-greater-eldritch-ichor.png", "imbued catalyst": "one-imbued-catalyst.png", "instilling orb": "one-instilling-orb.png", "intrinsic catalyst": "one-intrinsic-catalyst.png", "jeweller's orb": "one-jewellers.png", "lesser eldritch ember": "one-lesser-eldritch-ember.png", "lesser eldritch ichor": "one-lesser-eldritch-ichor.png", "maven's chisel of avarice": "one-mavens-chisel-of-avarice.png", "maven's chisel of threads": "one-mavens-chisel-of-threads.png", "orb of conflict": "one-orb-of-conflict.png", "orb of remembrance": "one-orb-of-remembrance.png", "orb of unmaking": "one-orb-of-unmaking.png", "orb of unravelling": "one-orb-of-unravelling.png", "primal crystallised lifeforce": "one-primal-lifeforce.png", "redeemer's exalted orb": "one-redeemers-exalted-orb.png", "reflecting mist": "one-reflecting-mist.png", "regal orb": "one-regal.png", "orb of regret": "one-regret.png", "sacred crystallised lifeforce": "one-sacred-lifeforce.png", "crystallised rancour": "one-sandswept-lifeforce.png", "orb of scouring": "one-scour.png", "armourer's scrap": "one-scrap.png", "shaper's exalted orb": "one-shapers-exalted-orb.png", "soul core of instability": "one-soul-core-of-instability.png", "tainted blacksmith's whetstone": "one-tainted-blacksmiths-whetstone.png", "tainted exalted orb": "one-tainted-exalted-orb.png", "tainted orb of fusing": "one-tainted-orb-of-fusing.png", "tempering catalyst": "one-tempering-catalyst.png", "turbulent catalyst": "one-turbulent-catalyst.png", "veiled exalted orb": "one-veiled-exalted-orb.png", "vivid crystallised lifeforce": "one-vivid-lifeforce.png", "wild crystallised lifeforce": "one-wild-lifeforce.png", "chromatic orb": "one-chrome.png", "refracting fog": "one-cluster-fog.png", "crusader's exalted orb": "one-crusaders-exalted-orb.png", "dextral catalyst": "one-dextral-catalyst.png", "hinekora's lock": "one-hinekoras-lock.png", "soul core of finesse": "one-soul-core-of-finesse.png", "soul core of might": "one-soul-core-of-might.png", "exceptional eldritch ember": "one-exceptional-eldritch-ember.png", "flesh of xesht": "one-flesh-of-xesht.png", "foulborn exalted orb": "one-foulborn-exalted-orb.png", "foulborn orb of augmentation": "one-foulborn-orb-of-augmentation.png", "foulborn regal orb": "one-foulborn-regal-orb.png", "gemcutter's prism": "one-gcp.png", "hunter's exalted orb": "one-hunters-exalted-orb.png", "maven's chisel of divination": "one-mavens-chisel-of-divination.png", "maven's chisel of procurement": "one-mavens-chisel-of-procurement.png", "maven's chisel of proliferation": "one-mavens-chisel-of-proliferation.png", "orb of dominance": "one-mavens-orb.png", "mirror of kalandra": "one-mirror.png", "mirror shard": "one-mirror-shard.png", "noxious catalyst": "one-noxious-catalyst.png", "originator's exalted orb": "one-originators-exalted-orb.png", "portal scroll": "one-portal.png", "primordial exalted orb": "one-primordial-exalted-orb.png", "prismatic catalyst": "one-prismatic-catalyst.png", "rogue's marker": "one-rogues-marker.png", "sacred orb": "one-sacred-orb.png", "sinistral catalyst": "one-sinistral-catalyst.png", "soul core of intellect": "one-soul-core-of-intellect.png", "stacked deck": "one-stacked-deck.png", "tailoring orb": "one-tailoring-orb.png", "tainted armourer's scrap": "one-tainted-armourers-scrap.png", "tainted catalyst": "one-tainted-catalyst.png", "tainted chaos orb": "one-tainted-chaos-orb.png", "tainted chromatic orb": "one-tainted-chromatic-orb.png", "volatile vaal orb": "one-tainted-divine-orb.png", "tainted divine teardrop": "one-tainted-divine-teardrop.png", "tainted jeweller's orb": "one-tainted-jewellers-orb.png", "tainted mythic orb": "one-tainted-mythic-orb.png", "tempering orb": "one-tempering-orb.png", "orb of transmutation": "one-transmute.png", "unstable catalyst": "one-unstable-catalyst.png", "vaal orb": "one-vaal.png", "veiled chaos orb": "one-veiled-chaos-orb.png", "warlord's exalted orb": "one-warlords-exalted-orb.png", "blacksmith's whetstone": "one-whetstone.png", "scroll of wisdom": "one-wisdom.png", "orb of intention": "1Orb_of_Intention.webp"}, "2": {"orb of alchemy": "two-alch.webp", "exalted orb": "exalted.webp", "ancient infuser": "two-ancient-infuser.webp", "chaos orb": "chaos.webp", "divine orb": "divine.webp", "orb of annulment": "two-annul.webp", "architect's orb": "two-architects-orb.webp", "artificer's orb": "two-artificers.webp", "artificer's shard": "two-artificers-shard.webp", "orb of augmentation": "two-aug.webp", "glassblower's bauble": "two-bauble.webp", "orb of chance": "two-chance.webp", "chance shard": "two-chance-shard.webp", "core destabiliser": "two-core-destabiliser.webp", "crystallised corruption": "two-crystallised-corruption.webp", "arcanist's etcher": "two-etcher.webp", "fracturing orb": "two-fracturing-orb.webp", "greater regal orb": "two-greater-regal-orb.webp", "kopec's orb of sacrifice": "two-kopecs-orb-of-sacrifice.webp", "lesser jeweller's orb": "two-lesser-jewellers-orb.webp", "perfect chaos orb": "two-perfect-chaos-orb.webp", "perfect exalted orb": "two-perfect-exalted-orb.webp", "perfect jeweller's orb": "two-perfect-jewellers-orb.webp", "perfect regal orb": "two-perfect-regal-orb.webp", "regal orb": "two-regal.webp", "regal shard": "two-regal-shard.webp", "armourer's scrap": "two-scrap.webp", "vaal arcanist's infuser": "two-vaal-arcanists-infuser.webp", "vaal armourer's infuser": "two-vaal-armourers-infuser.webp", "vaal blacksmith's infuser": "two-vaal-blacksmiths-infuser.webp", "vaal cultivation orb": "two-vaal-cultivation-orb.webp", "vaal siphoner": "two-vaal-siphoner.webp", "cryptic key": "two-cryptic-key.webp", "hinekora's lock": "two-hinekoras-lock.webp", "gemcutter's prism": "two-gcp.webp", "greater chaos orb": "two-greater-chaos-orb.webp", "greater exalted orb": "two-greater-exalted-orb.webp", "greater jeweller's orb": "two-greater-jewellers-orb.webp", "greater orb of augmentation": "two-greater-orb-of-augmentation.webp", "greater orb of transmutation": "two-greater-orb-of-transmutation.webp", "kamasa's orb of sacrifice": "two-kamasas-orb-of-sacrifice.webp", "mirror of kalandra": "mirror.webp", "orb of extraction": "two-orb-of-extraction.webp", "perfect orb of augmentation": "two-perfect-orb-of-augmentation.webp", "perfect orb of transmutation": "two-perfect-orb-of-transmutation.webp", "transmutation shard": "two-transmutation-shard.webp", "orb of transmutation": "two-transmute.webp", "vaal catalysing infuser": "two-vaal-catalysing-infuser.webp", "vaal orb": "two-vaal.webp", "blacksmith's whetstone": "two-whetstone.webp", "scroll of wisdom": "two-wisdom.webp", "yaomac's orb of sacrifice": "two-yaomacs-orb-of-sacrifice.webp", "yugul's orb of sacrifice": "two-yuguls-orb-of-sacrifice.webp"}};
  const buyoutBoxes=new WeakMap();
  function setupPrices(game){
    const selector='.filter-title,.filter-name,.filter-label,.filter-property,.filter > label';
    for(const title of document.querySelectorAll(selector+',[data-filter="price"],[data-field="price"]')){
      if(title.closest('.results,.resultset,.trade-results,[data-tf]'))continue;
      const tagged=title.matches('[data-filter="price"],[data-field="price"]');
      if(!tagged&&!/^buyout price\s*:?$/i.test(clean(title.textContent)))continue;
      const row=tagged?title:title.closest('.filter,.filter-row,.search-filter,.filter-group__filter,.filter-body')||title.parentElement;
      const box=row.querySelector('.multiselect,.v-select')||row;
      const prior=buyoutBoxes.get(box);
      if(prior?.game===game)continue;
      prior?.observer.disconnect();
      // Vue can assign role=option to a list item wrapping the real option.
      // Paint a single element per row, never its wrapper or the search input.
      const option='.multiselect__option,.vs__dropdown-option';
      function decorate(){
        for(const el of box.querySelectorAll(option+',[role="option"],.multiselect__single,.multiselect__placeholder,.vs__selected,[data-ts-coin]')){
          const nested=el.querySelector(option)||el.parentElement.closest(option);
          const name=clean(el.textContent).toLowerCase().replace(/’/g,"'");
          const key=name.replace(/^≈\s*|\s*(?:or\s+)?\(?equivalent\)?$/g,'').trim();
          const pair=/^exalted(?: orb)? or divine orbs?$/.test(key);
          const file=pair?coins[game]['exalted orb']:Object.hasOwn(coins[game],key)&&coins[game][key];
          if(nested||!file||el.querySelector('img')||(!el.matches(option)&&el.parentElement.closest('[role="option"]'))){
            if(el.hasAttribute('data-ts-coin')){
              el.removeAttribute('data-ts-coin');
              el.style.removeProperty('--ts-coin');el.style.removeProperty('--ts-pair');
            }
            continue;
          }
          const type=pair?'pair':key===name||name.startsWith('≈')?'exact':'equivalent';
          el.setAttribute('data-ts-coin',type);
          const asset=f=>'url("'+browser.runtime.getURL('icons/'+f)+'")';
          el.style.setProperty('--ts-coin',asset(file));
          if(pair)el.style.setProperty('--ts-pair',asset(coins[game]['divine orb']));
          else el.style.removeProperty('--ts-pair');
        }
      }
      const observer=new MutationObserver(decorate);
      observer.observe(box,{childList:true,characterData:true,subtree:true});
      buyoutBoxes.set(box,{observer,game});decorate();
    }
  }
  // Record positive evidence only for the exact base that rolled it.
  // Never borrow a tier range from another item.
  const observed={1:new Map(),2:new Map()};
  function noteAffix(game,k,base){
    const map=observed[game];
    if(!map.has(k))map.set(k,new Set());
    const names=map.get(k),before=names.size;
    names.add(base);
    return names.size!==before;
  }
  for(const k of ['increased ignite magnitude','damaging ailments deal damage faster'])
    noteAffix(2,k,'Runeforged Knightly Mitts');
  function hasObserved(game,k,base,ids){
    const names=observed[game].get(k);
    if(!names)return false;
    if(base)return names.has(base.name);
    for(const name of names)if(ids.includes(BASES[game][name]?.[0]))return true;
    return false;
  }
  const checkedContent=new WeakMap();
  function observeListings(game,entries,items){
    if(!validate)return;
    const map=allowed(game);
    let changed=false;
    entries.forEach((row,i)=>{
      const base=items[i].base;
      if(!base||row.querySelector('.uniquePopup,.item-popup--unique,[data-rarity="unique"]'))return;
      const content=row.querySelector('.item-popup__content,.itemBoxContent,.item-content');
      if(!content)return;
      const signature=base.name+'|'+content.textContent;
      if(checkedContent.get(content)===signature)return;
      checkedContent.set(content,signature);
      for(const value of listingAffixes(content.innerText||content.textContent)){
        const k=key(value);
        if(map.has(k)&&noteAffix(game,k,base.name))changed=true;
      }
    });
    if(changed)scheduleCheck();
  }
  function extra(game,unique){
    setupPrices(game);
    attachValidation();
    for(const el of document.querySelectorAll('.filter-title,.filter-name,.filter-label,.filter > label')){
      const name=clean(el.textContent).toLowerCase().replace(/\s*%$/,' %'),src=Object.hasOwn(mapIcons,name)&&mapIcons[name][game-1];
      const existing=el.querySelector('[data-tf=hint]');
      if(existing&&existing.dataset.file!==src)existing.remove();
      if(src&&!existing?.isConnected&&!el.querySelector('img')){
        const im=icon(src),badge=document.createElement('span');
        badge.dataset.tf='hint';badge.dataset.file=src;badge.setAttribute('aria-hidden','true');
        if(name==='unidentified tier'||name==='twice corrupted')badge.dataset.tag=name==='twice corrupted'?'2':'?';
        badge.append(im);el.prepend(badge);
      }
    }
    if(!validate&&!first('.ts-incompatible'))return;
    const base=lookupBase(game,query()),cat=category();
    const ids=base?[base.b]:categoryIds(game,cat);
    const map=allowed(game),u=uniqueStats[game][normal(query())];
    for(const row of document.querySelectorAll(statRow)){
      if(row.closest('.results'))continue;
      const el=first('.filter-title,.filter-name,.filter-text,.stat-name,[data-stat-text],.filter-label,.filter-property',row);
      if(!el||el.closest(statRow)!==row)continue;
      const tests=validate?candidates(row,el,map):[];
      const invalid=!!(tests.length&&(unique?Array.isArray(u)&&!tests.some(k=>u.includes(k)):ids.length&&!tests.some(k=>hasObserved(game,k,base,ids)||ids.some(b=>map.get(k)?.has(b)))));
      if(invalid){
        if(!el.classList.contains('ts-incompatible'))el.dataset.tsTitle=el.getAttribute('title')||'';
        el.title=!unique&&game===2&&tests.includes('increased critical damage bonus')&&ids.some(b=>map.get('to critical damage bonus')?.has(b))
          ?'For this weapon select +#% to Critical Damage Bonus instead. The increased modifier is a different stat.'
          :'No matching affix in this item pool. Special sources may differ.';
      }else if(!invalid&&el.classList.contains('ts-incompatible')){
        if(el.dataset.tsTitle)el.title=el.dataset.tsTitle;else el.removeAttribute('title');
        delete el.dataset.tsTitle;
      }
      el.classList.toggle('ts-incompatible',invalid);
    }
  }
  function sync(game){
    const unique=Array.isArray(uniqueStats[game][normal(query())])||uniqueSearch(game);

    if(unique){
      for(const state of records.values())discard(state);extra(game,unique);return;
    }
    const eligible=new Set();
    const lows=document.querySelectorAll('input[placeholder^="min" i],input[aria-label^="min" i],input[name="min"],input.min,.filter-min input,.filter .min input');
    if(!lows.length&&!first('.tf-tier')){extra(game,unique);return}
    const base=lookupBase(game,query()),cat=category(),map=index(game);
    for(const lo of lows){
      if(lo.closest('.results,[data-tf]'))continue;
      let row=lo.closest(statRow);
      if(!row)continue;
      const high='input[placeholder^="max" i],input[aria-label^="max" i],input[name="max"],input.max,.filter-max input,.max input';
      if(row.matches('.filter-body')&&row.parentElement.closest('.filter,.stat-filter'))row=row.parentElement.closest('.filter,.stat-filter');
      const hi=first(high,row);if(!hi||lo===hi)continue;
      const stat=identify(row,map);if(!stat)continue;
      const signature=[game,stat,base?.b,cat].join('|');
      let state=seen.get(lo);
      if(state?.signature!==signature||!state.button.isConnected||state.hi!==hi){
        discard(state);
        const groups=ranges(map.get(stat),base,cat,game);
        if(!groups.length)continue;
        const label=[...row.querySelectorAll('.filter-title,.filter-name,.filter-text,.stat-name,[data-stat-text],label,.filter-label,.filter-property')].find(x=>!x.contains(lo)&&!x.contains(hi)&&clean(x.textContent))||
          [...row.children].find(x=>!x.contains(lo)&&!x.contains(hi)&&clean(x.textContent)&&!x.matches('button,select'));
        if(!label)continue;
        const button=document.createElement('button');
        button.type='button';button.className='tf-tier';button.dataset.tf='tier';
        button.setAttribute('aria-label','Tier for '+stat);
        button.title=(/adds .*damage/i.test(stat)?'Average damage · ':'')+(base?.name||cat||'Choose a tier');
        state={signature,button,lo,hi,groups,label,row};
        button.setAttribute('aria-expanded','false');
        button.style.cssText=layer.style.cssText;button.dataset.theme=layer.dataset.theme;
        label.classList.add('ts-anchor','ts-long-label');row.classList.add('ts-wrap-row');
        label.append(button);seen.set(lo,state);records.set(button,state);
        for(const el of [lo,label,row])resize.observe(el);
      }
      eligible.add(state.button);update(state);
    }
    for(const [button,state] of records)if(!eligible.has(button))discard(state);
    schedule();
    extra(game,unique);
  }
  function rarityField(){
    return first('[data-filter="rarity"] .multiselect__single,.item-rarity .multiselect__single,select[name="rarity"] option:checked,[data-field="rarity"] .multiselect__single')||
      [...document.querySelectorAll('.filter .multiselect__single,.filter select option:checked')].find(el=>/\brarity\b/i.test(el.closest('.filter').textContent));
  }
  // Search constraints, never the first listing in a mixed result set.
  function historyRarity(game){
    const field=rarityField();
    const label=normal(field?.textContent||field?.value);
    if(field?.closest('.disabled,[aria-disabled="true"],select:disabled'))return 'unknown';
    if(['normal','magic','rare','unique'].includes(label))return label;
    if(/^unique(?:foil|relic| (?:foil|relic)| \((?:foil|relic)\))$/.test(label))return 'unique';
    if(label && !['any','any rarity','all'].includes(label))return 'unknown';
    const name=normal(query());
    if(!name)return 'unknown';
    if(Array.isArray(uniqueStats[game]?.[name]))return 'unique';
    const item=first('.search-left .multiselect__single,.search-bar .multiselect__single,.item-search .multiselect__single');
    const unique='.unique,.rarity-unique,[data-rarity="unique"]';
    return item && normal(item.textContent)===name && (item.matches(unique)||item.querySelector(unique))?'unique':'unknown';
  }
  function searchName(){
    const name=query();
    if(name)return name;
    const rarity=rarityField();
    const cat=category()||'Any',rank=clean(rarity?.textContent)||'Any';
    return /^any$/i.test(cat)&&/^any$/i.test(rank)?'':cat+' - '+rank;
  }
  return {observeListings,query,searchName,historyRarity,historyLabel:()=>searchName()||'All items',sync,reset(game){delete indexes[game];delete dataIndex[game];for(const state of records.values())discard(state)}};
})();
