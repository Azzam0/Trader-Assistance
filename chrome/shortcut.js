'use strict';
$('shortcut').readOnly=true;
$('chromeKeys').onclick=()=>chrome.tabs.create({url:'chrome://extensions/shortcuts'});
async function saveShortcut(){}
