import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
const root=process.cwd(); const BASE=pathToFileURL(root+'/docs/index.html').href; const out=process.argv[2];
const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto(`${BASE}?industry=building&country=US&persona=admin#/admin`); await p.waitForTimeout(700);
await p.click('[data-act="admin-tab"][data-tab="data"]');
await p.setInputFiles('#import-customers', root+'/samples/fictional-building-us-customers.csv'); await p.waitForTimeout(300);
await p.setInputFiles('#import-orders', root+'/samples/fictional-building-us-orders.csv'); await p.waitForTimeout(300);
await p.click('#import-check'); await p.waitForSelector('#import-report'); await p.click('#import-apply'); await p.waitForSelector('[data-screen="today"]');
const txt={}; const shots=process.argv.slice(3);
const id=await p.$eval('.acc-row',a=>a.dataset.account);
for (const h of ['#/today',`#/stop/${id}`,`#/brief/${id}`,`#/order/${id}`,'#/numbers','#/route',`#/account/${id}`,'#/load', `#/visit/${id}`]){
  await p.evaluate(x=>location.hash=x,h); await p.waitForTimeout(500);
  txt[h]=(await p.innerText('#screen')).slice(0,1800);
  await p.screenshot({path:`${out}/peek-${h.replace(/[^a-z]/g,'')}.png`,fullPage:true});
}
console.log(JSON.stringify(txt,null,1)); console.log('ERRORS',errs);
await b.close();
