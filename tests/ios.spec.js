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
  await page.locator('#language').tap();
  await expect(page.locator('#ios-status')).toHaveText('Offline ready');
  await page.locator('#library-tools summary').first().tap();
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
