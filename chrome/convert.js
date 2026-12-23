'use strict';
// The calculator publishes a JSON object with an assignment prefix. Never run remote script.
function convertData(text,game){
  if(text.length>24000000)throw Error('Oversize response');
  const d=JSON.parse(text.trim().replace(/^poecd\s*=\s*/,'').replace(/;$/,''));
  const decode=s=>s.replace(/&amp;/g,'&').replace(/&#0*39;|&apos;/g,"'").replace(/&quot;/g,'"');
  const bases={},mods={},ranges={},allowed={};
  const names=new Map(d.bases.seq.map(x=>[+x.id_base,x.name_base]));
  const modifiers=new Map(d.modifiers.seq.map(x=>[+x.id_modifier,x]));
  for(const x of d.bitems.seq){
    if(x.name_bitem&&+x.id_base>0&&+x.id_bitem>0)bases[decode(x.name_bitem)]=[+x.id_base,+x.id_bitem];
  }
  for(const [b,ids] of Object.entries(d.basemods)){
    const list=mods[b]=[],name=names.get(+b);
    for(const id of ids){
      const m=modifiers.get(+id),rows=d.tiers[id]?.[b];
      if(!rows?.length||!m?.name_modifier)continue;
      const tiers=rows.map(t=>[Number(t.ilvl),JSON.parse(t.nvalues||'[]')]).reverse();
      if(tiers.some(([lv])=>!Number.isInteger(lv)||lv<0||lv>150))throw Error('Invalid level');
      const side=m.affix[0],label=decode(m.name_modifier);
      list.push([+id,Math.min(...tiers.map(t=>t[0])),+m.id_mgroup,tiers,side,label]);
      if(!name||label.includes('<'))continue;
      let start=0;
      for(const line of label.split(/\r?\n/)){
        if(line&&['prefix','suffix'].includes(m.affix))(allowed[line]??=new Set()).add(+b);
        const count=line.split('#').length-1,pos=start;start+=count;
        if(+m.id_mgroup!==1||!['prefix','suffix'].includes(m.affix)||!count||count>2||count===2&&!/# (?:to|-) # .*damage/i.test(line))continue;
        const nums=[];
        for(const [lv,vals] of tiers){
          if(!Array.isArray(vals)||vals.length!==label.split('#').length-1)break;
          const rolls=vals.slice(pos,pos+count).map(v=>Array.isArray(v)?v:[v,v]);
          if(rolls.some(r=>r.length!==2||!r.every(Number.isFinite)))break;
          const avg=op=>rolls.reduce((n,r)=>n+op(...r),0)/count;
          nums.push([avg(Math.min),avg(Math.max),lv]);
        }
        if(nums.length===tiers.length)(ranges[line]??=[]).push([+b,name,side,nums]);
      }
    }
    list.sort((a,b)=>(a[2]!==1)-(b[2]!==1)||b[3].length-a[3].length);
  }
  if(!bases['Sapphire Ring']||Object.keys(ranges).length<80||Object.keys(mods).length<25||!!bases['Ashen Staff']!==(game===2))throw Error('Unexpected game data');
  return {bases,mods,ranges,allowed:Object.fromEntries(Object.entries(allowed).map(([k,s])=>[k,[...s]])),names:Object.fromEntries(names)};
}
