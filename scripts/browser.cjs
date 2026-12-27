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
    if(url.pathname.startsWith('/auth/'))json={access_token:'mock',expires_in:3600};
    else if(req.method()==='POST')json=saved=[{...req.postDataJSON(),revision:'first'}];
    else if(req.method()==='PATCH')json=conflict?[]:saved=[{...saved[0],...req.postDataJSON(),revision:'second'}];
    return route.fulfill({json,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  page.setDefaultTimeout(6000);
  await page.goto(pathToFileURL('index.html').href);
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
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Browser checks passed at width',width);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{for(const width of [1280,360,320])await check(browser,width);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
