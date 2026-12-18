const {expect} = require('@playwright/test');

async function checkLibraryNavigation(page, url, inset) {
  await page.route('https://krystofkomanec.github.io/**',route=>route.abort());
  await page.goto(url);
  // Desktop WebKit has no simulated notch. Supply the system inset to the
  // same CSS rules used by the standalone app, without changing its layout.
  await page.evaluate(top=>{
    const css=document.querySelector('style');
    css.textContent=css.textContent.replace(/env\(safe-area-inset-top[^)]*\)/g,top+'px');
  },inset);
  const search=page.locator('#search'), gear=page.locator('#library-tools > summary');
  const home=page.locator('#home-button');
  const row=async()=>Promise.all([search,gear].map(async el=>Math.round((await el.boundingBox()).y)));
  const toggle=async open=>{
    await gear.tap();
    await expect(page.locator('.library-filters.expanded')).toHaveCount(open?1:0);
  };
  await expect(page.locator('#list .item').first()).toBeVisible();
  const top=await row();
  const heading=await page.locator('.library-title').boundingBox();
  expect(top[0]-heading.y-heading.height).toBeLessThan(36);
  expect(top[0]).toBe(top[1]);
  await expect(page.locator('#add-song')).toBeHidden();
  await toggle(true);
  await expect(page.locator('#library-tools #add-song')).toBeVisible();
  expect(await row()).toEqual(top);
  await home.tap();
  await expect(page.locator('#library-order')).toBeHidden();
  expect(await row()).toEqual(top);
  const headerGeometry=()=>page.evaluate(()=>['header','#home-button span','#sky','#theme'].map(selector=>{
    const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();
    return [x,y,width,height];
  }));
  const initialHeader=await headerGeometry();
  await page.locator('#list .item').filter({hasText:'500 mil'}).first().tap();
  await expect(page.locator('#title')).toHaveText('500 mil');
  expect(await headerGeometry()).toEqual(initialHeader);
  const back=page.getByRole('button',{name:'Zpět do knihovny',exact:true});
  await expect(back).toBeVisible();
  const backBox=await back.boundingBox();
  expect(backBox.y).toBeGreaterThanOrEqual(initialHeader[0][3]);
  expect(backBox.x+backBox.width).toBeLessThanOrEqual((await page.locator('#artist').boundingBox()).x);
  await back.tap();
  await expect(page.locator('#resume-song')).toBeVisible();
  await page.locator('#resume-song').tap();
  await expect(back).toBeVisible();
  expect(await headerGeometry()).toEqual(initialHeader);
  await home.tap();
  await expect(search).toBeVisible();
  await home.tap();
  await expect(search).toBeFocused();
  await search.fill('blowin');
  await page.locator('#list .item').first().tap();
  await expect(page.locator('#title')).toBeVisible();
  await home.tap();
  await expect(search).toHaveValue('blowin');
  await home.tap();
  await expect(search).toHaveValue('');
  await page.evaluate(()=>window.scrollTo(0,2000));
  const header=page.locator('body > header');
  const height=Math.round((await header.boundingBox()).height);
  const pinned=[height+8,height+8];
  await expect(header).toBeInViewport({ratio:1});
  await expect(page.locator('#sky')).toBeInViewport({ratio:1});
  await expect.poll(row).toEqual(pinned);
  await toggle(true);
  await expect.poll(row).toEqual(pinned);
  await toggle(false);
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(2000);
  expect(await row()).toEqual(pinned);
  await home.tap();
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);
  await search.fill('dlouho nejel');
  await page.locator('#list .item').first().tap();
  await page.evaluate(()=>window.scrollTo(0,600));
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(0);
  await expect(header).toBeInViewport({ratio:1});
  await expect(page.locator('#sky')).toBeInViewport({ratio:1});
  await page.locator('#dismiss-note').scrollIntoViewIfNeeded();
  await page.locator('#dismiss-note').tap();
  await expect(page.locator('#song-note')).toBeHidden();
  await home.tap();
  await expect(search).toHaveValue('dlouho nejel');
}
module.exports={checkLibraryNavigation};
