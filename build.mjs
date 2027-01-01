// Builds the Firefox package from the chrome folder, which is the only copy of the code.
// Usage: node build.mjs   Output: dist/firefox
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const source=path.join(root,'chrome'),overrides=path.join(root,'firefox'),output=path.join(root,'dist','firefox');
const chromeOnly=['worker.js','updates.js'];

// Text that exists in one browser only. Each entry must match exactly once.
const replacements={
  'common.js':[[/async function sendTradeMessage[\s\S]*?(?=const NINJA)/,'']],
  'access.js':[[/async function sendTradeMessage[\s\S]*?\n}\n\n/,'']],
  'setup.js':[['const api=chrome,','const api=browser,']],
  'background.js':[
    ['if(tab)return chrome.sidePanel.open({windowId:tab.windowId});','return browser.sidebarAction.toggle();'],
    [/\nchrome\.runtime\.onInstalled\.addListener\(\(\)=>chrome\.sidePanel\.setPanelBehavior\(.*\)\);\n/,'']
  ],
  'services.js':[
    ["if(name==='toggle-trade-slop'&&tab)","if(name==='toggle-trade-slop')"],
    [/(if\(m\.type==='shortcut'\)return .*\n)/,"$1  if(m.type==='setShortcut')return browser.commands.update({name,shortcut:m.shortcut}).then(()=>true);\n"]
  ],
  'edge.js':[["drawer.allow='clipboard-write';",'']],
  'panel.js':[['chrome.windows.getCurrent().then(w=>chrome.sidePanel.close({windowId:w.id}))','browser.sidebarAction.close()']],
  'panel.html':[
    ['<script defer src="updates.js"></script>',''],
    ['<div id="update" role="status" hidden></div>\n',''],
    ['<p><button type="button" id="chromeKeys">Edit in Chrome shortcuts</button></p>','<p>Click and press a shortcut for the Firefox sidebar. Backspace clears it.</p>']
  ],
  'README.txt':[
    [/^[\s\S]*?(?=Version 1\.1\.1\n)/,()=>fs.readFileSync(path.join(overrides,'readme-intro.txt'),'utf8')],
    ['View your Chrome sidebar shortcut','Choose your Firefox sidebar shortcut']
  ]
};

function toFirefox(name,text){
  for(const [from,to] of replacements[name]||[]){
    const found=typeof from==='string'?text.split(from).length-1:(text.match(new RegExp(from.source,from.flags+'g'))||[]).length;
    if(found!==1)throw Error(`${name}: expected one match, found ${found}: ${from}`);
    text=text.replace(from,to);
  }
  if(name.endsWith('.js'))text=text
    .replaceAll('onTradeMessage(','browser.runtime.onMessage.addListener(')
    .replaceAll('sendTradeMessage(','browser.runtime.sendMessage(')
    .replace(/(?<![-\w'"])chrome\.(?=[a-z])/g,'browser.');
  return text.replace(/\bChrome\b/g,'Firefox');
}

export function build(){
  fs.rmSync(output,{recursive:true,force:true});
  fs.cpSync(source,output,{recursive:true});
  for(const name of chromeOnly)fs.rmSync(path.join(output,name));
  for(const name of fs.readdirSync(output))if(/\.(js|html|txt)$/.test(name)){
    const file=path.join(output,name);
    fs.writeFileSync(file,toFirefox(name,fs.readFileSync(file,'utf8')));
  }
  fs.cpSync(overrides,output,{recursive:true,filter:file=>path.basename(file)!=='readme-intro.txt'});
  const version=folder=>JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8')).version;
  if(version(source)!==version(output))throw Error('Set the same version in chrome/manifest.json and firefox/manifest.json');
  return output;
}

if(process.argv[1]===fileURLToPath(import.meta.url))console.log('Built '+path.relative(process.cwd(),build()));
