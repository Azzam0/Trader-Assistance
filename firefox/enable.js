document.querySelector('#allow').onclick=async()=>{
  const ok=await browser.permissions.request(NINJA);
  if(ok)window.close();
  document.querySelector('#status').textContent=ok?'Access granted. Return to the trade page.':'No access granted. You can still enter rates manually.';
};
