'use strict';
// Only internal pointer drags. URLs never enter the system drag clipboard.
const dragSources=new WeakMap();
let libDrag=null,blockClick=false;
const dragRow=el=>el?.closest?.('#list .movable,#list .quickSave,#topDrop');
function cancelLibraryDrag(){
  const d=libDrag;if(!d)return;
  libDrag=null;
  clearInterval(d.scroll);
  d.mark?.removeAttribute('data-drop');
  d.node.classList.remove('dragging');
  document.body.classList.remove('moving');
  $('topDrop').hidden=true;
  if(d.node.hasPointerCapture(d.pointer))d.node.releasePointerCapture(d.pointer);
}
function targetFor(d,x,y){
  const node=dragRow(document.elementFromPoint(x,y));
  if(!node||node===d.node)return;
  if(node.id==='topDrop')return d.kind==='folder'?{node,parent:'',side:'inside'}:null;
  const t=dragSources.get(node);if(!t)return;
  const rect=node.getBoundingClientRect(),ratio=(y-rect.top)/rect.height;
  if(t.kind==='item'){
    if(d.kind!=='item')return;
    return {node,parent:t.parent,anchor:t.key,side:ratio<.5?'before':'after'};
  }
  if(d.kind==='item')return {node,parent:t.key,side:'inside'};
  const target=folderBy(t.key);
  if(!target||pathParts(t.key).some(f=>f.id===d.key))return;
  if(t.kind==='end'||(ratio>.28&&ratio<.72))return {node,parent:t.key,side:'inside'};
  return {node,parent:target.parent,anchor:t.key,side:ratio<.5?'before':'after'};
}
function paintDrop(d){
  const target=targetFor(d,d.x,d.y);
  if(d.mark!==target?.node)d.mark?.removeAttribute('data-drop');
  d.mark=target?.node;
  if(d.mark)d.mark.dataset.drop=target.side;
}
async function commitDrag(d,to){
  if(!to||d.game!==selected||mode!=='saved')return;
  const folder=d.kind==='folder',key=folder?'id':'url',parent=folder?'parent':'folder';
  const pool=folder?folders:saved;
  const source=pool.find(e=>e[key]===d.key);
  if(!source||(to.parent&&!folderBy(to.parent))||(!folder&&!to.parent))return;
  const changed=source[parent]!==to.parent;
  if(folder&&pathParts(to.parent).includes(source))return;
  if(folder&&changed&&folders.some(f=>f.parent===to.parent&&f.name.toLowerCase()===source.name.toLowerCase())){
    notice('A folder with that name already exists there.');return;
  }
  const next=pool.filter(e=>e!==source);
  let index=next.length;
  if(to.anchor){
    index=next.findIndex(e=>e[key]===to.anchor&&e[parent]===to.parent);
    if(index<0)return;
    if(to.side==='after')index++;
  }
  next.splice(index,0,{...source,[parent]:to.parent});
  let patch;
  if(folder){
    // Keep a parent before its descendants, even after moving a whole branch.
    const groups=new Map();
    for(const f of next){
      if(!groups.has(f.parent))groups.set(f.parent,[]);
      groups.get(f.parent).push(f);
    }
    const ordered=[];
    function visit(id,depth){
      for(const f of groups.get(id)||[]){
        if(depth>100)throw Error('Too deep');
        ordered.push(f);visit(f.id,depth+1);
      }
    }
    try{visit('',1)}catch{notice('This would exceed 100 folder levels.');return}
    if(ordered.length!==next.length)return;
    patch={folders:ordered};
  }else patch={saved:next};
  if(changed){
    const from=pathName(source[parent])||'Top level',dest=pathName(to.parent)||'Top level';
    if(!confirm('Move “'+source.name+'”'+(folder?' and all its contents':'')+'?\n\nFrom  '+from+'\nTo       '+dest))return;
  }
  if(d.game!==selected||pool!==(folder?folders:saved))return;
  try{
    await saveState(patch);
    for(const a of pathParts(to.parent))folded.delete(a.id);
    await read();
  }catch{notice('Could not save the new order.')}
}
document.addEventListener('pointerdown',e=>{
  blockClick=false;
  if(!e.isPrimary||e.button!==0||e.target.closest('.more,.quickSave'))return;
  const node=dragRow(e.target),src=dragSources.get(node);
  if(!src||src.kind==='end'||mode!=='saved')return;
  libDrag={...src,node,game:selected,pointer:e.pointerId,x:e.clientX,y:e.clientY};
},true);
document.addEventListener('dragstart',e=>{if(dragRow(e.target))e.preventDefault()});
window.addEventListener('pointermove',e=>{
  const d=libDrag;if(!d||d.pointer!==e.pointerId)return;
  if(!d.active){
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;
    d.active=true;blockClick=true;closeActions();d.node.setPointerCapture(d.pointer);
    d.node.classList.add('dragging');document.body.classList.add('moving');
    $('topDrop').hidden=d.kind!=='folder';
    d.scroll=setInterval(()=>{
      const box=$('library'),r=box.getBoundingClientRect();
      if(d.y<r.top+25||d.y>r.bottom-25){box.scrollTop+=d.y<r.top+25?-12:12;paintDrop(d)}
    },32);
  }
  d.x=e.clientX;d.y=e.clientY;paintDrop(d);
},true);
window.addEventListener('pointerup',e=>{
  const d=libDrag;if(!d||d.pointer!==e.pointerId)return;
  const to=d.active&&targetFor(d,e.clientX,e.clientY);
  cancelLibraryDrag();
  if(d.active){e.preventDefault();commitDrag(d,to)}
},true);
window.addEventListener('click',e=>{
  if(blockClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();blockClick=false}
},true);
window.addEventListener('pointercancel',cancelLibraryDrag);
window.addEventListener('blur',cancelLibraryDrag);
window.addEventListener('keydown',e=>{if(e.key==='Escape')cancelLibraryDrag()});
