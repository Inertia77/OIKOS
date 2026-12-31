const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:850}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  let saved=[],conflict=false;
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.protocol==='file:')return route.continue();
    if(!url.hostname.endsWith('.supabase.co'))return route.abort();
    let json=saved;
    if(url.pathname.startsWith('/auth/'))json={access_token:'mock',refresh_token:'fixture',expires_in:3600};
    else if(req.method()==='POST')json=saved=[{...req.postDataJSON(),revision:'first'}];
    else if(req.method()==='PATCH')json=conflict?[]:saved=[{...saved[0],...req.postDataJSON(),revision:'second'}];
    return route.fulfill({json,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  page.setDefaultTimeout(6000);
  await page.goto(pathToFileURL('index.html').href);
  await page.evaluate(() => {
    const link = document.querySelector('a.iap');
    const rect = link.getBoundingClientRect();
    if (link.href !== 'https://inertia77.github.io/IAP/' || link.target !== '_blank' ||
        !link.relList.contains('noopener') || !link.relList.contains('noreferrer') ||
        rect.width < 40 || rect.height < 36 || rect.left < 0 || rect.right > innerWidth ||
        !link.contains(document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2))) {
      throw Error('IAP portal link unavailable at width ' + innerWidth);
    }
  });
  await page.click('#edit');
  for(const [name,n] of Object.entries({reserve:7,other:2,debt:10,income:8,expenses:6,goal:12}))
    await page.fill('#balance [name='+name+']',String(n));
  assert.equal(await page.textContent('#net'),'-1 円');
  await page.click('#account');
  await page.fill('#email','test@example.invalid');
  await page.fill('#password','synthetic');
  await page.click('#signIn');
  await page.click('#saveMonth');
  await page.locator('#status').filter({hasText:/已保存并回读/}).waitFor();
  assert.equal(saved[0].reserve,7);
  await page.fill('#balance [name=reserve]','１１');
  await page.click('#saveMonth');
  await page.click('nav a[href="#history"]');
  await page.locator('#months td:nth-child(2)').getByText('3 円',{exact:true}).waitFor();
  assert.equal(saved[0].reserve,11);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert(await page.evaluate(()=>document.querySelector('.scroll').scrollWidth<=document.querySelector('.scroll').clientWidth));
  await page.click('#months button');
  conflict=true;
  await page.click('#saveMonth');
  await page.locator('#status').filter({hasText:/未确认保存/}).waitFor();
  await page.click('#signOut');
  assert.equal(await page.textContent('#net'),'—');
  assert.equal(await page.locator('#months tbody tr').count(),0);
  await page.click('nav a[href="#simulate"]');
  for(const field of await page.locator('#calculator input').all())await field.fill('12');
  await page.click('#compare');
  await page.waitForSelector('#projection svg');
  assert.equal(await page.locator('#report tbody tr').count(),13);
  assert.ok(await page.locator('#projection polyline').last().getAttribute('stroke-dasharray'));
  await page.fill('#calculator [name=upfront]','0');
  await page.click('#compare');
  assert.match(await page.innerText('#projection'),/全程重合/);
  await page.evaluate(()=>plot(document.querySelector('#curve'),[[-1,0,1]],'Test',['2024-12','2025-01','2025-04']));
  assert.match(await page.textContent('#curve'),/缺 2 个月/);
  assert.equal(await page.locator('#curve circle').count(),3);
  assert.equal(await page.locator('#curve polyline[stroke-dasharray=none]').count(),1);
  assert.match(await page.locator('#curve svg').getAttribute('aria-label'),/0 円/);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Browser checks passed at width',width);
}
async function sessionChecks(browser,remember){
 const ctx=await browser.newContext({serviceWorkers:'block'});
 let passwords=0,refreshes=0,writes=0,reject=false;
 const url=pathToFileURL('index.html').href;
 await ctx.route('https://*.supabase.co/**',async route=>{
   const req=route.request(),headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,GET,PATCH,OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(req.url().includes('/token?')){
     if(req.url().includes('grant_type=password'))passwords++;else refreshes++;
     return route.fulfill({headers,json:{access_token:'sample'+refreshes,refresh_token:'fixture'+refreshes,expires_in:3600}});
   }
   if(req.url().includes('/rest/')){
     if(req.method()!=='GET')writes++;
     if(reject&&req.headers().authorization==='Bearer sample0')return route.fulfill({headers,status:401,json:{}});
   }
   return route.fulfill({headers,json:[]});
 });
 ctx.setDefaultTimeout(7000);
 let p=await ctx.newPage();await p.goto(url);
 await p.click('#account');
 await p.fill('#email','demo@example.invalid');await p.fill('#password','synthetic');
 if(remember)await p.check('#remember');
 await p.click('#signIn');
 const ready=()=>p.locator('#status').filter({hasText:/已读取月度记录/}).waitFor();
 await ready();reject=true;
 for(let n=0;n<4;n++){await p.reload();await ready()}
 assert.equal(passwords,1);assert.equal(refreshes,1);
 await p.close();p=await ctx.newPage();await p.goto(url);
 if(remember){
   await ready();
   await p.click('#signOut');await p.reload();
 }
 await p.waitForSelector('#account');
 assert.equal(writes,0);assert.equal(passwords,1);assert.equal(refreshes,1);
 await ctx.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{for(const remember of [false,true])await sessionChecks(browser,remember);for(const width of [1280,360,320])await check(browser,width);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
