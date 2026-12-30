const {test, expect} = require('@playwright/test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
const host='https://appassets.androidplatform.net/index.html';
const receiver='https://krystofkomanec.cz/zpevnik/report.php';

const {verify,createHash}=require('node:crypto');
async function open(page,enabled=true){
  const source=html.replace(/var receiver=(true|false);/,'var receiver='+enabled+';')
    .replace(/var privateRepository=(true|false);/,'var privateRepository=false;');
  await page.route('**/*',route=>route.request().url()===host?
    route.fulfill({contentType:'text/html',body:source}):route.abort());
  await page.goto(host);
  await page.locator('#list .item').first().waitFor();
}
const line=page=>page.locator('#score .line').filter({has:page.locator('.ch')}).first();
const first=page=>page.locator('#list .item').first().click();

async function device(page){
  const state={approved:false,posts:[],failOnce:false,code:''};
  await page.route(receiver,async route=>{
    const {signature,message,key}=route.request().postDataJSON();
    const der=Buffer.from(key,'base64');
    expect(createHash('sha256').update(der).digest('hex').slice(0,32)).toBe(state.code);
    expect(verify('RSA-SHA256',Buffer.from(message),{key:der,format:'der',type:'spki'},Buffer.from(signature,'base64'))).toBe(true);
    const action=JSON.parse(message);
    expect(action.scope).toBe('kk-reports/v1');
    expect(Math.abs(action.time-Date.now()/1000)).toBeLessThan(30);
    const headers={'Access-Control-Allow-Origin':'*'};
    if(!state.approved)return route.fulfill({status:403,headers,json:{}});
    if(action.action==='verify')return route.fulfill({headers,json:{state:'approved'}});
    state.posts.push(action);
    if(state.failOnce){state.failOnce=false;return route.abort()}
    await route.fulfill({headers,json:action.action==='submit'?{state:'accepted'}:{state:'published',number:123}});
  });
  await page.click('#library-settings');
  await page.click('#issue-device summary');
  await page.click('#device-create');
  await expect(page.locator('#device-code')).toHaveValue(/^[A-F0-9]{4}(-[A-F0-9]{4}){7}$/);
  expect(await page.locator('#device-code').evaluate(e=>e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight+1)).toBe(true);
  state.code=(await page.inputValue('#device-code')).toLowerCase().replaceAll('-','');
  return state;
}
async function approve(page){
  const state=await device(page);
  state.approved=true;
  await page.click('#device-check');
  await expect(page.locator('#device-status')).toContainText('Hlášení povoleno');
  await page.click('#library-settings');
  await first(page);
  return state;
}
test('disabled builds offer only private notes',async({page})=>{
  await open(page,false);
  await page.click('#library-settings');
  await expect(page.locator('#issue-device')).toBeHidden();
  await page.click('#library-settings');
  await first(page);
  await line(page).press('Enter');
  await expect(page.locator('#issue-open')).toBeHidden();
  await expect(page.locator('#report-form [type=submit]')).toBeVisible();
});
test('unapproved devices have only private feedback and a persistent device code',async({page})=>{
  await open(page);
  const state=await device(page);
  await page.click('#device-check');
  await expect(page.locator('#device-status')).toContainText('nemá přístup');
  const exportable=await page.evaluate(()=>new Promise(resolve=>{
    const db=indexedDB.open('kk-report-device');
    db.onsuccess=()=>{
      const get=db.result.transaction('keys').objectStore('keys').get('signing');
      get.onsuccess=()=>{resolve(get.result.privateKey.extractable);db.result.close()};
    };
  }));
  expect(exportable).toBe(false);
  await page.click('#library-settings');
  await first(page);
  await line(page).press('Enter');
  await expect(page.locator('#issue-open')).toBeHidden();
  await page.fill('#report-detail','Local');
  await page.click('#report-form [type=submit]');
  await page.reload();
  await page.click('#library-settings');
  await page.locator('#issue-device').evaluate(node=>node.open=true);
  await expect(page.locator('#device-code')).toHaveValue(state.code.toUpperCase().match(/.{4}/g).join('-'));
  expect(state.posts).toHaveLength(0);
});

test('private text stays local and approved devices send only the reviewed report',async ({page})=>{
  await page.setViewportSize({width:360,height:720});
  await open(page);
  const state=await approve(page);
  await line(page).press('Enter');
  await page.fill('#report-detail','Private previous note');
  await page.selectOption('#report-kind','wrong-chord');
  await page.click('#issue-open');
  await expect(page.locator('#report-detail')).toBeHidden();
  await expect(page.locator('#issue-detail')).toHaveValue('');
  await expect(page.locator('#issue-send')).toBeDisabled();
  await page.selectOption('#issue-chord','2');
  await page.fill('#issue-detail','Public test only');
  await page.click('#issue-send');
  await expect.poll(()=>state.posts.length).toBe(1);
  const payload=state.posts[0].data;
  expect(payload).toMatchObject({type:'wrong-chord',detail:'Public test only',chord:2,displayShift:0});
  expect(JSON.stringify(payload)).not.toContain('Private previous note');
  expect(payload).not.toHaveProperty('source');
  expect(payload).not.toHaveProperty('device');
  await page.click('#issue-back');
  await expect(page.locator('#report-detail')).toHaveValue('Private previous note');
  await expect(page.locator('#report-kind')).toHaveValue('wrong-chord');
  await page.click('#report-form [type=submit]');
  await expect(page.locator('#report-overlay')).toBeHidden();
  await line(page).press('Enter');
  await page.fill('#report-detail','Private previous note');
  await page.selectOption('#report-kind','wrong-chord');
  await page.click('#report-form [type=submit]');
  await expect(page.locator('#export-notes')).toContainText('(1)');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('access lost after approval disables sharing without losing local notes',async({page})=>{
  await open(page);
  const state=await approve(page);
  state.approved=false;
  await line(page).press('Enter');
  await page.fill('#report-detail','Keep this on the device');
  await page.click('#issue-open');
  await page.selectOption('#report-kind','lyrics');
  await page.click('#issue-send');
  await expect(page.locator('#report-error')).toContainText('Přístup ověř');
  await page.click('#issue-back');
  await expect(page.locator('#report-detail')).toHaveValue('Keep this on the device');
  await expect(page.locator('#issue-open')).toBeHidden();
  expect(state.posts).toHaveLength(0);
});

test('offline publishing retries with the same receipt and shows a verified issue number',async({page,context})=>{
  await open(page);
  const state=await approve(page),posts=state.posts;
  state.failOnce=true;
  await context.setOffline(true);
  await line(page).press('Enter');
  await page.click('#issue-open');
  await page.selectOption('#report-kind','line-break');
  await page.fill('#issue-detail','Layout');
  await page.click('#issue-send');
  expect(posts).toHaveLength(0);
  await context.setOffline(false);
  await expect.poll(()=>posts.length).toBe(1);
  await page.click('#report-cancel');
  await page.click('#home-button');
  await page.click('#library-settings');
  await expect(page.locator('#issue-queue')).toContainText('Přijato ke kontrole');
  await page.getByText('Ověřit stav',{exact:true}).click();
  await expect(page.locator('#issue-queue')).toContainText('GitHub #123');
  expect(posts.map(p=>p.action)).toEqual(['submit','submit','status']);
  expect(new Set(posts.map(p=>p.id)).size).toBe(1);
  expect(posts[0].data).toMatchObject({type:'line-break',mode:'read',detail:'Layout'});
  expect(posts[0].data.width).toBeGreaterThan(0);
  expect(posts[2]).not.toHaveProperty('data');
});

test('personal songs never offer publication',async({page})=>{
  await open(page);
  await approve(page);
  await page.click('#home-button');
  await page.click('#library-settings');
  await page.click('#add-song');
  await page.fill('#draft-title','Personal test');
  await page.fill('#draft-text','[C]Test');
  await page.click('#save-song');
  await expect(page.locator('#title')).toHaveText('Personal test');
  await line(page).press('Enter');
  await expect(page.locator('#issue-open')).toBeHidden();
  await expect(page.locator('#report-form [type=submit]')).toBeVisible();
});
test('only approved devices can queue a title and artist for the shared catalog',async({page,context})=>{
  await page.setViewportSize({width:360,height:720});
  await open(page);
  const state=await device(page);
  await expect(page.locator('#suggest-song')).toBeHidden();
  state.approved=true;
  await page.click('#device-check');
  await page.click('#suggest-song summary');
  await context.setOffline(true);
  await page.fill('#suggest-title','  Zkušební  most ');
  await page.fill('#suggest-artist','Test band');
  await page.click('#suggest-send');
  await expect(page.locator('#issue-queue')).toContainText('Zkušební most');
  await page.fill('#suggest-title','Zkusebni most');
  await page.fill('#suggest-artist','Test band');
  await page.click('#suggest-send');
  await expect(page.locator('#suggest-status')).toContainText('už je v seznamu');
  await expect(page.locator('#issue-outbox .issue-draft')).toHaveCount(1);
  expect(state.posts).toHaveLength(0);
  await context.setOffline(false);
  await expect(page.locator('#issue-queue')).toContainText('Přijato ke kontrole');
  expect(state.posts[0].data).toEqual({type:'song-request',title:'Zkušební most',artist:'Test band'});
  expect(state.posts).toHaveLength(1);
});
