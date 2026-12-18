const { test, expect, devices } = require('@playwright/test');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

let server, url, incomplete=false;
const assets = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['sw.js', 'application/javascript'],
  ['apple-touch-icon.png', 'image/png'],
  ['manifest.webmanifest', 'application/manifest+json'],
]);
test.beforeAll(async () => {
  server = http.createServer(async (req, res) => {
    const file = req.url.split('?')[0].replace(/^\/zpevnik-kk\//, '') || 'index.html';
    if (!assets.has(file)) return res.writeHead(404).end();
    if(incomplete && file==='index.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<html>Incomplete');
    const dir = file === 'index.html' ? '..' : '../app';
    const data = await fs.readFile(path.join(__dirname, dir, file));
    res.writeHead(200, {'Content-Type':assets.get(file)}).end(data);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port + '/zpevnik-kk/';
});
test.afterAll(() => server.close());
test.use({userAgent:devices['iPhone 13'].userAgent, hasTouch:true, isMobile:true,
          viewport:{width:390,height:844}, deviceScaleFactor:1});

test('iPhone settings and Home keep mobile navigation stable',async({page})=>{
  await require('./mobile-library').checkLibraryNavigation(page,url,47);
});

test('iPhone can add the reader, share the web link and reopen offline', async ({page,context}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {value:async data => {window.shared = data.url}});
  });
  await page.goto(url);
  await expect(page.locator('#ios-status')).toHaveText('Připraveno offline');
  await page.locator('#ios-install summary').tap();
  await expect(page.locator('#ios-install p').first()).toContainText('Přidat na plochu');
  const icon = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  expect((await page.request.get(new URL(icon,url).href)).ok()).toBe(true);
  await page.locator('#library-tools > summary').tap();
  await page.locator('#language').selectOption('en');
  await expect(page.locator('#ios-status')).toHaveText('Offline ready');
  await page.locator('#ios-share').tap();
  expect(await page.evaluate(() => window.shared)).toBe(url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  const installed = await page.evaluate(async () => {
    const manifest = await (await fetch('./manifest.webmanifest')).json();
    const icon = await fetch(manifest.icons[0].src);
    return [manifest.display, icon.ok, icon.headers.get('Content-Type')];
  });
  expect(installed).toEqual(['standalone',true,'image/png']);
  await expect(page.locator('#ios-status')).toHaveText('Offline ready');
  await expect(page.locator('#list .item').first()).toBeVisible();
});

test('Home Screen mode keeps the score awake and releases the lock on exit', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', {value:true});
    Object.defineProperty(navigator, 'wakeLock', {value:{request:async () => {
      window.held = true;
      return {addEventListener(){}, release:async () => {window.held = false}};
    }}});
  });
  await page.goto(url);
  await expect(page.locator('#ios-install')).toBeHidden();
  const search = page.locator('#search');
  await search.fill('Runaway');
  await search.press('Enter');
  await expect(search).not.toBeFocused();
  await page.locator('#list .item').first().tap();
  await page.locator('#play').tap();
  await expect.poll(() => page.evaluate(() => window.held)).toBe(true);
  await page.locator('#play-controls-toggle').tap();
  for (const [width,height] of [[320,568],[390,844],[844,390]]) {
    await page.setViewportSize({width,height});
    await expect.poll(() => page.evaluate(() => {
      const controls = ['#play-bar','#play-controls','#page-nav','#next-page','#exit-play'];
      return controls.every(s => {
        const node = document.querySelector(s), box = node.getBoundingClientRect();
        return box.x >= -1 && box.right <= innerWidth+1 && box.bottom <= innerHeight+1
          && node.scrollWidth <= node.clientWidth+1;
      });
    })).toBe(true);
  }
  await page.locator('#exit-play').tap();
  await expect.poll(() => page.evaluate(() => window.held)).toBe(false);
});

test('Refresh restores an evicted copy and keeps it when connectivity drops',async({page,context})=>{
  await page.goto(url);
  await expect(page.locator('#ios-status')).toHaveClass(/ready/);
  await page.evaluate(()=>caches.delete('kk-songbook-offline-v1'));
  await page.locator('#ios-refresh').tap();
  await expect(page.locator('#ios-message')).toContainText('aktuální');
  await context.setOffline(true);
  await page.locator('#ios-refresh').tap();
  await expect(page.locator('#ios-message')).toContainText('zůstává dostupná');
  await page.reload();
  await expect(page.locator('#ios-status')).toHaveClass(/ready/);
  await expect(page.locator('#random-song')).toBeVisible();
});

test('an incomplete download cannot displace the cached reader',async({page,context})=>{
  await page.goto(url);
  await expect(page.locator('#ios-status')).toHaveClass(/ready/);
  incomplete=true;
  try {
    await page.locator('#ios-refresh').tap();
    await expect(page.locator('#ios-message')).toContainText('zůstává dostupná');
    await page.reload();
    await expect(page.locator('#list .item').first()).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#ios-status')).toHaveClass(/ready/);
  } finally {incomplete=false}
});

test('add, correct, play and reopen a personal song while offline',async({page,context})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await expect(page.locator('#ios-status')).toHaveClass(/ready/);
  await context.setOffline(true);
  await page.locator('#library-tools > summary').tap();
  await page.locator('#add-song').tap();
  const body=page.locator('#draft-text');
  await page.locator('#draft-title').fill('Noc u řeky');
  await page.locator('#draft-artist').fill('KK');
  await body.fill('C      G      Ami\nNaše loďka ještě spí\nRefrén:\nF       C\nUvidíme ráno');
  await expect(page.locator('#draft-preview .ch')).toHaveText(['C','G','Ami','F','C']);
  await page.locator('#draft-preview .ch').first().tap();
  await page.locator('#chord-right').tap();
  await page.locator('#draft-chord').fill('Hmi');
  await page.locator('#chord-apply').tap();
  await expect(body).toHaveValue(/^N\[Hmi\]a/);
  await page.locator('#leave-editor').tap();
  await page.reload();
  await page.locator('#resume-draft').tap();
  await expect(body).toHaveValue(/^N\[Hmi\]a/);
  await page.locator('#save-play').tap();
  await expect(page.locator('#playing-title')).toHaveText('Noc u řeky');
  await expect(page.locator('#score .ch').first()).toHaveText('Hmi');
  await page.locator('#play-controls-toggle').tap();
  await page.locator('#scroll-speed').fill('64');
  await page.locator('#exit-play').tap();
  await page.locator('#edit-song').tap();
  await page.locator('#draft-title').fill('U řeky');
  await page.locator('#save-song').tap();
  await expect(page.locator('#title')).toHaveText('U řeky');
  await page.locator('#toggle').tap();
  await page.locator('#mine-filter').tap();
  await expect(page.locator('#list .item')).toHaveCount(1);
  await page.locator('#search').fill('nase lodka');
  await page.locator('#list .item').tap();
  await page.reload();
  await expect(page.locator('#title')).toHaveText('U řeky');
  await expect(page.locator('#scroll-speed')).toHaveValue('64');
  await page.locator('#song-settings-button').tap();
  await page.locator('#trash-song').tap();
  await expect(page.locator('#library')).toBeVisible();
  await page.locator('#undo-trash').tap();
  await page.locator('#mine-filter').tap();
  await expect(page.locator('#list .item')).toContainText('U řeky');
  expect(errors).toEqual([]);
});

test('file import, duplicate guard, catalog update and backup round trip',async({page,browser})=>{
  await page.goto(url);
  const file={name:'kk.cho',mimeType:'text/plain',buffer:Buffer.from('{title: Pod lípou}\n{artist: Naše kapela}\n{capo: 3}\n[Am]Svítej [F]dál\n')};
  await page.locator('#library-tools > summary').tap();
  await page.locator('#add-song').tap();
  await page.locator('#source-file').setInputFiles(file);
  await expect(page.locator('#draft-title')).toHaveValue('Pod lípou');
  await expect(page.locator('#draft-artist')).toHaveValue('Naše kapela');
  await page.locator('#save-song').tap();
  await expect(page.locator('#cap')).toContainText('3.');
  await page.locator('#toggle').tap();
  await page.locator('#library-tools > summary').tap();
  await page.locator('#add-song').tap();
  await page.locator('#source-file').setInputFiles(file);
  await expect(page.locator('#draft-title')).toHaveValue('Pod lípou');
  await page.locator('#save-song').tap();
  await expect(page.locator('#editor-message')).toContainText('už existuje');
  await page.locator('#discard-draft').tap();
  await page.locator('#discard-draft').tap();
  const catalog={schema:1,version:10100,catalog:[],songs:[{file:'test.cho',title:'New catalog',artist:'KK',cho:'[C]New song'}]};
  await page.locator('#update-file').setInputFiles({name:'library.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(catalog))});
  await expect(page.locator('#count')).toContainText('2 skladby');
  await page.reload();
  await expect(page.locator('#count')).toContainText('2 skladby');
  await page.locator('#library-tools > summary').tap();
  const pending=page.waitForEvent('download');
  await page.locator('#export-personal').tap();
  const backup=await pending;
  const data=await fs.readFile(await backup.path());
  expect(JSON.parse(data).songs.map(s=>s.title)).toEqual(['Pod lípou']);
  const fresh=await browser.newPage();
  try{
    await fresh.goto(url);
    await fresh.locator('#library-tools > summary').click();
    for(let i=0;i<2;i++){
      await fresh.locator('#personal-file').setInputFiles({name:'test.json',mimeType:'application/json',buffer:data});
      await expect(fresh.locator('#personal-result')).toContainText('Přidáno: '+(1-i));
    }
    await fresh.locator('#mine-filter').click();
    await expect(fresh.locator('#list .item')).toHaveCount(1);
    await expect(fresh.locator('#list .item')).toContainText('Pod lípou');
  }finally{await fresh.close()}
});

test('small screens, older Czech TXT encoding and hands-free scroll delay',async({page})=>{
  await page.goto(url);
  await page.setViewportSize({width:320,height:568});
  await page.locator('#library-tools > summary').tap();
  await page.locator('#add-song').tap();
  const data=Buffer.concat([Buffer.from('C       G\nP'),Buffer.from([0xf8,0xed]),Buffer.from('liv je tu\n'+('[C]Voda se [G]vraci\n').repeat(45))]);
  await page.locator('#source-file').setInputFiles({name:'KK - Priliv.txt',mimeType:'text/plain',buffer:data});
  await expect(page.locator('#draft-artist')).toHaveValue('KK');
  await expect(page.locator('#draft-title')).toHaveValue('Priliv');
  await expect(page.locator('#draft-text')).toHaveValue(/Příliv/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator('#save-play').tap();
  await page.locator('#play-controls-toggle').tap();
  await page.locator('#scroll-delay').check();
  await page.locator('#auto-scroll').tap();
  await expect(page.locator('#scroll-countdown')).toHaveText('3');
  await expect(page.locator('#score')).toHaveJSProperty('scrollTop',0);
  await page.locator('#auto-scroll').tap();
  await expect(page.locator('#scroll-countdown')).toBeHidden();
  await page.locator('#auto-scroll').tap();
  await expect.poll(()=>page.locator('#score').evaluate(el=>el.scrollTop),{timeout:6500}).toBeGreaterThan(10);
  await page.locator('#exit-play').tap();
  await expect(page.locator('#auto-scroll')).toHaveAttribute('aria-pressed','false');
});
