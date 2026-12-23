'use strict';
async function sendTradeMessage(message){
 const result=await chrome.runtime.sendMessage(message);
 if(result?.tradeError)throw Error(result.tradeError);
 return result;
}

const pattern=new URLSearchParams(location.search).get('site');
const all=pattern==='https://*/*';
const get=id=>document.getElementById(id);
if(!all&&(!/^https:\/\/[a-z\d.-]+\/\*$/i.test(pattern)||new URL(pattern).origin+'/*'!==pattern))throw Error('Invalid site');
get('where').textContent=all?'Enable Trader Assistance on all permitted HTTPS websites?':'Enable Trader Assistance on '+new URL(pattern).hostname+'?';
get('stop').onclick=()=>window.close();
get('allow').onclick=async()=>{
  try{
    if(!await chrome.permissions.request({origins:[pattern]})){get('result').textContent='Permission declined.';return}
    await sendTradeMessage({type:'hostChange',pattern,add:true});
    get('result').textContent='Enabled. Reload any open pages on this site.';
    get('allow').hidden=true;get('stop').textContent='Close';
  }catch(e){get('result').textContent='Could not enable access. '+e.message}
};
