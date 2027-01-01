'use strict';
$('shortcut').onkeydown=e=>{
  if(e.key==='Tab')return;
  e.preventDefault();
  if(e.key==='Backspace'||e.key==='Delete'){$('shortcut').value='';return}
  if(!/^(Key[A-Z]|Digit[0-9]|F\d{1,2})$/.test(e.code))return;
  $('shortcut').value=[e.ctrlKey&&'Ctrl',e.altKey&&'Alt',e.metaKey&&'Command',e.shiftKey&&'Shift',e.code.replace(/^(Key|Digit)/,'')].filter(Boolean).join('+');
};
async function saveShortcut(){
  const shortcut=$('shortcut').value.trim();
  if(shortcut!==originalKey&&!await browser.runtime.sendMessage({type:'setShortcut',shortcut}))throw Error();
}
