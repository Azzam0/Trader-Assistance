// Signs the Firefox build with Mozilla as an unlisted version, then writes signed/*.xpi and updates.json.
// Runs in GitHub Actions. Running it again picks up a version that was still in review.
import {createHash,createHmac} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from './build.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const api=process.env.AMO_BASE_URL||'https://addons.mozilla.org/api/v5/';
const key=process.env.AMO_JWT_ISSUER?.trim(),secret=process.env.AMO_JWT_SECRET?.trim();
if(!key||!secret)throw Error('Add the AMO_JWT_ISSUER and AMO_JWT_SECRET secrets to the repository first.');
if(!/^user:\d+:\d+$/.test(key))throw Error('AMO_JWT_ISSUER should look like user:123:456. Check that the two secrets are not swapped.');
const waitLimit=Number(process.env.WAIT_MINUTES||20)*60000,interval=Number(process.env.POLL_SECONDS||15)*1000;

const folder=build();
const {version,browser_specific_settings:{gecko}}=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'));

function authorization(){
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url'),now=Math.floor(Date.now()/1000);
  const body=encode({alg:'HS256',typ:'JWT'})+'.'+encode({iss:key,jti:String(Math.random()),iat:now,exp:now+240});
  return 'JWT '+body+'.'+createHmac('sha256',secret).update(body).digest('base64url');
}
const request=url=>fetch(url,{headers:{Authorization:authorization()}});
async function signedFile(){
  const response=await request(`${api}addons/addon/${encodeURIComponent(gecko.id)}/versions/v${version}/`);
  if(response.status===404)return null;
  if(!response.ok){
    const {detail=''}=await response.json().catch(()=>({}));
    throw Error('Mozilla answered '+response.status+' when asked about version '+version+'. '+detail);
  }
  return (await response.json()).file;
}

let file=await signedFile();
if(!file){
  execFileSync('npx',['--yes','web-ext@10.10.0','sign','--channel=unlisted','--source-dir',folder,'--artifacts-dir',path.join(root,'dist'),'--amo-base-url',api,'--approval-timeout=0'],
    {cwd:root,stdio:'inherit',env:{...process.env,WEB_EXT_API_KEY:key,WEB_EXT_API_SECRET:secret}});
  file=await signedFile();
}
const deadline=Date.now()+waitLimit;
while(file?.status!=='public'){
  if(file?.status==='disabled')throw Error('Mozilla rejected or disabled version '+version+'. Check the add-on page on addons.mozilla.org.');
  if(Date.now()>deadline)throw Error('Version '+version+' is still in review. Run this workflow again later.');
  await new Promise(next=>setTimeout(next,interval));
  file=await signedFile();
}

const response=await request(file.url);
if(!response.ok)throw Error('Could not download the signed file: '+response.status);
const data=Buffer.from(await response.arrayBuffer());
if(!data.includes('META-INF/mozilla.rsa'))throw Error('The downloaded file is not signed.');
const name=`trader-assistance-${version}.xpi`;
fs.mkdirSync(path.join(root,'signed'),{recursive:true});
fs.writeFileSync(path.join(root,'signed',name),data);
fs.writeFileSync(path.join(root,'updates.json'),JSON.stringify({addons:{[gecko.id]:{updates:[{
  version,
  update_link:`https://github.com/Azzam0/Trader-Assistance/releases/download/v${version}/${name}`,
  update_hash:'sha256:'+createHash('sha256').update(data).digest('hex'),
  applications:{gecko:{strict_min_version:gecko.strict_min_version}}
}]}}},null,4)+'\n');
console.log('Signed '+name);
