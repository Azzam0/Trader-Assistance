// Run: node --test tests/build.test.mjs   (no packages needed)
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';
import {build} from '../build.mjs';
const firefox=build(),chrome=path.join(firefox,'../../chrome');
const read=(folder,name)=>fs.readFileSync(path.join(folder,name),'utf8');
const scripts=folder=>fs.readdirSync(folder).filter(n=>n.endsWith('.js'));

test('every script parses in both builds',()=>{
  for(const folder of [chrome,firefox])for(const name of scripts(folder))new vm.Script(read(folder,name),{filename:name});
});
test('Firefox build has no Chrome-only code',()=>{
  for(const name of scripts(firefox))assert.doesNotMatch(read(firefox,name),/(?<![-\w'"])chrome\.[a-z]|sidePanel|onTradeMessage|sendTradeMessage/,name);
});
test('files named by the manifests and pages exist',()=>{
  for(const folder of [chrome,firefox]){
    const names=[...read(folder,'manifest.json').matchAll(/"([\w/-]+\.(?:js|css|html|png))"/g)].map(m=>m[1]);
    for(const page of fs.readdirSync(folder).filter(n=>n.endsWith('.html')))
      names.push(...[...read(folder,page).matchAll(/(?:src|href)="([\w/.-]+\.(?:js|css|png))"/g)].map(m=>m[1]));
    for(const name of names)assert.ok(fs.existsSync(path.join(folder,name)),name);
  }
});
test('icons named in the code exist',()=>{
  for(const folder of [chrome,firefox]){
    const filters=[...read(folder,'filters.js').matchAll(/"([\w'.-]+\.(?:png|webp|svg))"/g)].map(m=>m[1]);
    const gallery=vm.runInNewContext(read(folder,'gallery.js')+';Object.values(gameIcons).flatMap(game=>Object.values(game)).flatMap(Object.keys)');
    for(const icon of [...filters,...gallery].filter(name=>/\.\w+$/.test(name)))assert.ok(fs.existsSync(path.join(folder,'icons',icon)),icon);
  }
});
test('Firefox keeps the ID and update address',()=>{
  const {gecko}=JSON.parse(read(firefox,'manifest.json')).browser_specific_settings;
  assert.equal(gecko.id,'tradefolio@local.invalid');
  assert.equal(gecko.update_url,'https://raw.githubusercontent.com/Azzam0/Trader-Assistance/main/updates.json');
  assert.ok(JSON.parse(fs.readFileSync(path.join(chrome,'../updates.json'),'utf8')).addons[gecko.id]);
});
