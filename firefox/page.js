'use strict';
browser.runtime.onMessage.addListener(msg=>{
  if(!['context','snapshot'].includes(msg.type))return;
  const page=referenceURL(location.href);
  if(!page)return;
  if(page.site==='craft'&&!new URL(page.url).searchParams.has('game'))page.ambiguous=true;
  const title=clean((page.site==='web'?document.title:'')||document.querySelector('h1')?.textContent||document.title).slice(0,90);
  return Promise.resolve({...page,name:title||sources[page.site]});
});
