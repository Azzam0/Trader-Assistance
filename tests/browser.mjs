// Runs the Chrome build in a real browser with sample pages. It never contacts the trade site.
// Needs Playwright and Chromium: npm install --no-save playwright-core
// Run: CHROMIUM=/path/to/chrome node tests/browser.mjs
import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=await import('playwright-core');
const ext=path.join(path.dirname(fileURLToPath(import.meta.url)),'../chrome');
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'ta-')),{headless:false,viewport:{width:1300,height:900},executablePath:process.env.CHROMIUM,
  args:['--no-sandbox','--load-extension='+ext,'--disable-extensions-except='+ext]});
let latest='9.9';
const row=`<div class="row" data-id="1"><div class="item-popup__header--item"><div class="item-popup__header-line">Ruby Ring</div></div><div class="price"><span data-field="price"><span>7</span> <span class="currency-text">Divine Orb</span></span></div></div>`;
const trade=u=>`<div class="search-left"><input placeholder="Search Items" value="${u.searchParams.get('item')||'Ruby Ring'}"></div>
<div class="filter-group"><div class="filter-group-title">Stat Filters</div><div class="filter"><span class="filter-title">${u.searchParams.get('stat')||''}</span><input placeholder="min"><input placeholder="max"></div></div>
<div class="results">${u.pathname.endsWith('empty')?'':row}</div>`;
await ctx.route(/^https?:/,r=>{
  const u=new URL(r.request().url());
  if(u.host==='raw.githubusercontent.com')return latest?r.fulfill({headers:{'access-control-allow-origin':'*'},body:JSON.stringify({version:latest})}):r.abort();
  if(/poe\.ninja|craftofexile/.test(u.host))return r.abort();
  return r.fulfill({contentType:'text/html; charset=utf-8',body:trade(u)});
});
const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
const id=new URL(worker.url()).host,base='https://pathofexile2.com/trade/search/poe2/Standard/';
const put=data=>worker.evaluate(d=>chrome.storage.local.set(d),data);
const get=key=>worker.evaluate(k=>chrome.storage.local.get(k).then(d=>d[k]),key);
const saved=(slug,name,extra={})=>({url:base+slug,name,folder:'a',price:{id:'divine',amount:2},savedAt:1700000000000,done:false,...extra});
const library=list=>({folders:[{id:'a',name:'Build',parent:'',icon:'',unit:'divine'}],saved:list});
const reset=list=>put({setupComplete:true,merged20:true,lastGame:2,appearance:{autoData:false},library1:{saved:[],folders:[]},library2:library(list)});
const page=await ctx.newPage(),errors=[],dialogs=[];let accept=true,panel;
page.on('pageerror',e=>errors.push(String(e)));
page.on('dialog',d=>{dialogs.push(d.message());accept?d.accept():d.dismiss()});
const pause=ms=>page.waitForTimeout(ms);
async function visit(slug,open=true){
  await page.goto(base+slug);
  panel=page.frameLocator('#tf-drawer');
  if(open&&!await page.locator('#tf-drawer').count()){await pause(300);if(!await page.locator('#tf-drawer').count())await page.locator('#tf-edge').click()}
  await panel.locator('#list .item').first().waitFor();await pause(600);
}
const menu=name=>panel.locator('#list .item',{hasText:name}).locator('.more').click();
const action=text=>panel.locator('#actions button',{hasText:text});
const save=()=>panel.locator('#edit button:not([type=button])').last().click();
const check=async(name,fn)=>{await fn();console.log('ok  '+name)};

await reset([saved('old','Mine',{done:true}),saved('two','Two'),saved('three','Three')]);
await visit('new');
await check('cancelling Replace search changes nothing',async()=>{
  accept=false;await menu('Mine');await action('Replace search').click();await pause(300);accept=true;
  assert.equal((await get('library2')).saved[0].url,base+'old');
});
await check('Replace search swaps the link and keeps the rest',async()=>{
  await menu('Mine');await action('Replace search').click();await pause(400);
  assert.equal(await panel.locator('#amount').inputValue(),'7');await save();await pause(600);
  const e=(await get('library2')).saved[0];
  assert.deepEqual([e.url,e.name,e.price.amount,e.done,e.savedAt],[base+'new','Mine',7,true,1700000000000]);
});
await check('Replace search is off for the search already open',async()=>{
  await menu('Mine');assert.ok(await action('Replace search').isDisabled());await page.keyboard.press('Escape');
});
await check('Copy link works in the sidebar',async()=>{
  const before=dialogs.length;await menu('Two');await action('Copy link').click();await pause(400);
  assert.equal(await panel.locator('#notice').textContent(),'Copied.');assert.equal(dialogs.length,before);
});
await check('an open menu survives a rate refresh',async()=>{
  const frame=page.frames().find(f=>f.url().includes('panel.html'));
  await menu('Two');await frame.evaluate(()=>refresh());await pause(300);
  assert.ok(await action('Copy link').isVisible());await page.keyboard.press('Escape');
});
await check('Open all searches spaces the tabs',async()=>{
  const times=[],note=()=>times.push(Date.now());ctx.on('page',note);
  await panel.locator('#list summary .more').click();await action('Open all searches').click();await pause(4500);ctx.off('page',note);
  assert.equal(times.length,3);assert.ok(times[1]-times[0]>1000&&times[2]-times[1]>1000);
  for(const p of ctx.pages())if(p!==page)await p.close();
});
await check('a search without listings keeps the saved price',async()=>{
  await visit('empty');await menu('Three');await action('Replace search').click();await pause(400);
  assert.equal(await panel.locator('#amount').inputValue(),'2');await panel.locator('#cancel').click();
});
await check('one unreadable link does not hide the library',async()=>{
  await reset([saved('ok','Good'),{url:'https://example.invalid:99/x',name:'Bad',folder:'a'},null]);await visit('ok');
  assert.equal(await panel.locator('#list .item').count(),1);assert.equal((await get('unreadable2')).length,2);
});
await check('update notice: newer, same and offline',async()=>{
  const tab=await ctx.newPage(),own=await worker.evaluate(()=>chrome.runtime.getManifest().version);
  for(const [value,visible] of [['9.9',true],[own,false],[null,false]]){
    latest=value;await worker.evaluate(()=>chrome.storage.local.remove('updateCheck'));
    await tab.goto(`chrome-extension://${id}/panel.html`);await tab.waitForTimeout(600);
    assert.equal(await tab.locator('#update').isVisible(),visible,String(value));
  }
  const retry=(await get('updateCheck')).time+6*3600e3-Date.now();assert.ok(retry>25*60e3&&retry<=30*60e3);await tab.close();
});
await check('Settings shows the installed version',async()=>{
  const tab=await ctx.newPage(),own=await worker.evaluate(()=>chrome.runtime.getManifest().version);
  await tab.goto(`chrome-extension://${id}/panel.html`);await tab.locator('#prefs').click();
  await tab.locator('#version').scrollIntoViewIfNeeded();
  assert.equal(await tab.locator('#version').textContent(),'Version '+own);assert.ok(await tab.locator('#version').isVisible());
  if(process.env.SHOT){await tab.setViewportSize({width:360,height:700});await tab.locator('#version').scrollIntoViewIfNeeded();await tab.screenshot({path:process.env.SHOT})}
  await tab.close();
});
await check('closing the sidebar leaves nothing behind',async()=>{
  // Firefox can fire focus on the page while the focused sidebar is being removed.
  const contexts=[],cdp=await ctx.newCDPSession(page);
  cdp.on('Runtime.executionContextCreated',e=>contexts.push(e.context));
  await visit('ok');await cdp.send('Runtime.enable');
  const script=contexts.findLast(c=>c.origin==='chrome-extension://'+id&&c.auxData?.type==='isolated');
  await cdp.send('Runtime.evaluate',{contextId:script.id,expression:`(()=>{const remove=Element.prototype.remove;
    Element.prototype.remove=function(){remove.call(this);if(this.id==='tf-drawer')window.dispatchEvent(new Event('focus'))}})()`});
  await page.locator('#tf-edge').click();await pause(600);
  assert.equal(await page.locator('#tf-drawer').count(),0);
  await page.locator('#tf-edge').click();await panel.locator('#list .item').first().waitFor();
});
await check('Minimum only follows the better direction',async()=>{
  await put({tierMinimumOnly:true});
  for(const [item,stat,want] of [['Iron Flask','Immunity to Poison during Effect, #% less Duration',['','44']],['Sapphire Ring','+# to maximum Life',['85','']]]){
    const tab=await ctx.newPage();await tab.goto('https://www.pathofexile.com/trade/search/Standard?'+new URLSearchParams({item,stat}));
    await tab.locator('button.tf-tier').click();await tab.locator('.ts-tier-menu button').filter({hasText:/^T2 /}).click();
    assert.deepEqual(await tab.locator('.filter input').evaluateAll(a=>a.map(x=>x.value)),want);await tab.close();
  }
});
assert.deepEqual(errors,[]);
await ctx.close();console.log('All browser checks passed');
