const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test, expect } = require('@playwright/test');

const offlineFile = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const englishSong = {
  id: '01234567-89ab-cdef-0123-456789abcde1',
  title: 'An English Song',
  artist: 'The Test Band',
  file: 'English.cho',
  lang: 'en',
  lyricsLanguage: 'en',
  revision: 2,
  cho: '{capo: 2}\n[B]One [Bb]two [D/F#]three [Am/E]four\n',
};
const czechSong = {
  id: '01234567-89ab-cdef-0123-456789abcde2',
  title: 'Příliš žluťoučký kůň',
  artist: 'Česká kapela',
  file: 'Czech.cho',
  lang: 'cz',
  lyricsLanguage: 'cs',
  cho: '[H]První [B]druhý [Hmi/F#]třetí\n',
};

function library(songs, version = 10000) {
  return {schema: 1, version, songs, catalog: []};
}

function upload(page, selector, data) {
  return page.locator(selector).setInputFiles({
    name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
  });
}

async function openOffline(page) {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.route(/^https?:/, route => route.abort());
  await page.goto(offlineFile);
  await expect(page.locator('#library')).toBeVisible();
  await page.locator('#list .item').first().click();
  return failures;
}

async function install(page, songs, version) {
  await upload(page, '#update-file', library(songs, version));
  await expect(page.locator('#update-status')).toContainText(/Aktualizováno|Updated/);
}


test('Blues na cestu poslední shows its note in results, the song and play mode', async ({page}) => {
  await page.setViewportSize({width:360,height:740});
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  await page.locator('#search').fill('blues na cestu');
  const item=page.locator('#list .item').filter({hasText:'Blues na cestu poslední'}).first();
  await expect(item.locator('.note-icon')).toBeVisible();
  await expect(item.locator('.song-name mark')).toHaveText('Blues na cestu');
  await item.click();
  const panel=page.locator('#song-note');
  await expect(panel.locator('.note-icon')).toBeVisible();
  await expect(panel).toContainText('podle předchozí sloky');
  await expect(panel.locator('strong')).toHaveText('Poznámka ke skladbě');
  await expect(page.locator('#page-nav + #song-note')).toHaveCount(1);
  await page.locator('#head-note').click();
  await expect(page.locator('#song-note + #score-keys')).toHaveCount(1);
  await expect(page.locator('#title mark, #score mark')).toHaveCount(0);
  await page.locator('#play').click();
  await expect(panel).toBeHidden();
  const toggle=page.locator('#play-note');
  await toggle.click();
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#playing-title')).toHaveText('Blues na cestu poslední');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await toggle.click();
  await expect(panel).toBeHidden();
  await page.locator('#exit-play').click();
  await expect(panel).toBeVisible();
  await page.locator('#home-button').click();
  await page.locator('#search').clear();
  await expect(page.locator('#resume-title .note-icon')).toBeVisible();
  await page.locator('#search').fill('baroko');
  const next=page.locator('#list .item').first();
  await expect(next.locator('.note-icon')).toHaveCount(0);
  await next.click();
  await expect(panel).toBeHidden();
  await expect(page.locator('#head-note')).toBeHidden();
  await page.locator('#play').click();
  await expect(toggle).toBeHidden();
});

test('dismiss a song note permanently without hiding identical notes on other songs',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  const search=page.locator('#search');
  const item=page.locator('#list .item').filter({hasText:'Dlouho nejel žádnej vlak'}).first();
  await search.fill('dlouho nejel');
  await item.click();
  const panel=page.locator('#song-note');
  await expect(panel).toContainText('podle předchozí sloky');
  await page.locator('#dismiss-note').click();
  await expect(panel).toBeHidden();
  await expect(page.locator('#head-note')).toBeHidden();
  await page.locator('#home-button').click();
  await expect(item.locator('.note-icon')).toHaveCount(0);
  await search.clear();
  await expect(page.locator('#resume-title .note-icon')).toHaveCount(0);
  await page.reload();
  await search.fill('blues na cestu');
  await expect(page.locator('#list .item').first().locator('.note-icon')).toBeVisible();
  await search.fill('dlouho nejel');
  await item.click();
  await expect(panel).toBeHidden();
  await page.locator('#play').click();
  await expect(page.locator('#play-note')).toBeHidden();
  await page.locator('#exit-play').click();
  await page.locator('#song-settings-button').click();
  await expect(page.locator('#show-note')).not.toBeChecked();
  await page.locator('#show-note').check();
  await expect(panel).toBeVisible();
  await expect(page.locator('#head-note')).toBeVisible();
  await expect(item.locator('.note-icon')).toHaveCount(1);
});

test('accepting a song note in Play preserves saved feedback and only hides the original wording',async({page})=>{
  const errors=await openOffline(page);
  const song={...englishSong,note:'Check placement'};
  await install(page,[song]);
  await page.locator('#score .line').first().press('Enter');
  await page.locator('#report-form [type=submit]').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await page.locator('#play').click();
  await page.locator('#play-note').click();
  await page.locator('#dismiss-note').click();
  await expect(page.locator('#play-note')).toBeHidden();
  await expect(page.locator('#score .saved-note')).toBeVisible();
  await page.locator('#exit-play').click();
  await expect(page.locator('#list .item .issue-icon')).toHaveCount(1);
  await expect(page.locator('#export-notes')).toContainText('(1)');
  await install(page,[{...song,revision:3}],10001);
  await expect(page.locator('#song-note')).toBeHidden();
  await install(page,[{...song,revision:4,note:'New arrangement'}],10002);
  await expect(page.locator('#song-note')).toContainText('New arrangement');
  expect(errors).toEqual([]);
});

test('harmonica suggestion is optional per song and survives settings backup',async ({page})=>{
  const errors=await openOffline(page);
  await install(page,[{...englishSong,minor:9},{...czechSong,minor:9}]);
  await page.locator('#song-settings-button').click();
  const checkbox=page.locator('#show-harp'),harp=page.locator('#harp');
  await expect(harp).toContainText('Foukací harmonika');
  await checkbox.uncheck();
  await expect(harp).toBeHidden();
  await page.locator('#up').click();
  await page.locator('#down').click();
  await expect(checkbox).not.toBeChecked();
  await expect(harp).toBeHidden();
  await page.locator('#list .item').filter({hasText:czechSong.title}).click();
  await expect(harp).toBeVisible();
  await page.locator('#list .item').filter({hasText:englishSong.title}).click();
  await expect(harp).toBeHidden();
  await page.locator('#library-settings').click();
  const file=page.waitForEvent('download');
  await expect(page.locator('#export-settings')).toHaveAccessibleDescription(/kapodastru.*harmoniky/);
  await expect(page.locator('#import-settings')).toHaveAccessibleDescription(/přepíšou jen hodnoty/);
  await page.locator('#export-settings').click();
  await expect(page.locator('#settings-status')).toContainText('Záloha nastavení je připravená');
  const data=JSON.parse(await fs.readFile(await (await file).path(),'utf8'));
  expect(data.songs['id:'+englishSong.id].harp).toBe(0);
  await page.locator('#library-settings').click();
  await page.locator('#song-settings-button').click();
  await checkbox.check();
  await expect(harp).toBeVisible();
  await upload(page,'#settings-file',data);
  await expect(page.locator('#settings-status')).toContainText('Nastavení obnoveno');
  await expect(harp).toBeHidden();
  await expect(checkbox).not.toBeChecked();
  await install(page,[englishSong],10001);
  await expect(page.locator('#harp-setting')).toBeHidden();
  expect(errors).toEqual([]);
});

test('saved line notes can be read with audit prompts hidden and follow the revision', async ({page})=>{
  const errors=await openOffline(page);
  await install(page,[englishSong]);
  await page.locator('#score .line').first().press('Enter');
  await page.locator('#report-form [type=submit]').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await page.locator('#score .saved-note').click();
  await expect(page.locator('#saved-notes')).toContainText('Chybí akord');
  await page.locator('#report-detail').fill('Zkusit <D> v refrénu');
  await page.locator('#report-form [type=submit]').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  const note=page.locator('#score .saved-note');
  await expect(note.locator('.note-icon')).toBeVisible();
  await expect(page.locator('#list .item .note-icon')).toHaveCount(1);
  await page.locator('#show-checks').evaluate(e=>e.click());
  await page.locator('#up').evaluate(e=>e.click());
  await note.click();
  await expect(page.locator('#saved-notes')).toContainText('Zkusit <D> v refrénu');
  await expect(page.locator('#report-detail')).toHaveValue('');
  await page.locator('#report-cancel').click();
  await page.setViewportSize({width:360,height:740});
  await page.locator('#play').click();
  await expect(note).toBeInViewport({ratio:0.99});
  await page.locator('#exit-play').click();
  await install(page,[{...englishSong,revision:3}],10001);
  await expect(note).toHaveCount(0);
  await expect(page.locator('#list .item .note-icon')).toHaveCount(0);
  expect(errors).toEqual([]);
});


test('export and confirmed cleanup only affect saved reports and restore song markers', async ({page})=>{
  const errors=await openOffline(page);
  await install(page,[{...englishSong,note:'Solo',review:{2:['repeat:1']}}]);
  await page.locator('#score .line').first().press('Enter');
  await page.locator('#report-kind').selectOption('missing-chord');
  await page.locator('#report-form [type=submit]').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await page.locator('#home-button').click();
  await expect(page.locator('#list .issue-icon')).toHaveCount(1);
  await page.locator('#library-settings').click();
  const download=page.waitForEvent('download');
  await page.locator('#export-notes').click();
  const file=await download;
  expect(JSON.parse(await fs.readFile(await file.path(),'utf8'))).toMatchObject([{type:'missing-chord'}]);
  await page.locator('#clear-notes').click();
  await expect(page.locator('#clear-question')).toContainText('(1)');
  await page.locator('#clear-cancel').click();
  await expect(page.locator('#list .issue-icon')).toHaveCount(1);
  await page.locator('#clear-notes').click();
  const before=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith('zpevnik.line-note.'))));
  await page.locator('#clear-accept').click();
  await expect(page.locator('#export-notes')).toBeDisabled();
  await expect(page.locator('#clear-result')).toContainText('smazány');
  await expect(page.locator('#list .issue-icon,#resume-title .issue-icon,#score .reported')).toHaveCount(0);
  await expect(page.locator('#list .note-icon')).toHaveCount(1);
  expect(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).toEqual(before);
  await page.locator('#library-settings').click();
  await page.locator('#list .item').first().click();
  await expect(page.locator('#song-note')).toContainText('Solo');
  await expect(page.locator('#score .check-mark')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('scanning or tapping a QR routes by recipient OS with fallback for unknown clients',async ({browser})=>{
  const html=await fs.readFile(path.join(__dirname,'..','app','download.html'),'utf8');
  const url='https://krystofkomanec.github.io/zpevnik-kk/download.html';
  for(const [ua,platform,touches,target] of [
    ['Mozilla/5.0 (Linux; Android 7.1.1) Chrome/121','Linux',5,'zpevnik-kk.apk'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)','iPhone',5,'/zpevnik-kk/'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X)','MacIntel',5,'/zpevnik-kk/'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X)','MacIntel',0,'zpevnik-kk.html'],
    ['Mozilla/5.0 (Windows NT 10.0)','Win32',0,'zpevnik-kk.html'],
    ['Unknown reader','',0,null]
  ]){
    const p=await browser.newPage({userAgent:ua});
    await p.addInitScript(([platform,touches])=>{
      Object.defineProperty(navigator,'platform',{value:platform});
      Object.defineProperty(navigator,'maxTouchPoints',{value:touches});
    },[platform,touches]);
    await p.route('**/*',route=>route.request().url()===url?route.fulfill({contentType:'text/html',body:html}):route.fulfill({status:204}));
    const request=target?p.waitForRequest(r=>r.isNavigationRequest() && r.url().endsWith(target)):null;
    await p.goto(url,{waitUntil:'commit'});
    if(request)await request;
    await expect(p.locator('a:visible')).toHaveCount(target?1:3);
    await p.close();
  }
});

test('play-mode checks open feedback without turning a page and follow the revision', async ({browser}) => {
  const page = await browser.newPage({viewport:{width:390,height:760},hasTouch:true});
  try {
    const errors = await openOffline(page);
    const song = {...englishSong, cho:'{comment: Verse}\n[C]Hello [G]again\nHello again\n' +
      '[A]More text to turn the page\n'.repeat(40), review:{1:['section'],3:['repeat:2'],4:['<bad>']}};
    await install(page, [song]);
    await expect(page.locator('.check-mark')).toHaveCount(2);
    await page.locator('#play').click();
    const marker = page.locator('.line .check-mark');
    await expect(page.locator('#page-count')).toContainText('1');
    const before = await page.locator('#page-count').textContent();
    await marker.tap();
    await expect(page.locator('#report-title')).toHaveText('Kontrola řádku');
    await expect(page.locator('#report-check')).toHaveText('Jsou v opakování všechny potřebné akordy?');
    await expect(page.locator('#check-accept')).toHaveAccessibleName('✓ Označit řádek jako správný');
    await expect(page.locator('#check-accept')).toHaveAccessibleDescription(/Text ani akordy se nezmění.*zařízení.*exportu/);
    await expect(page.locator('#report-reference')).toContainText('[C]Hello [G]again');
    await expect(page.locator('#report-kind')).toHaveValue('missing-chord');
    await page.locator('#check-accept').tap();
    await expect(page.locator('#report-overlay')).toBeHidden();
    await expect(page.locator('.reported .check-mark')).toHaveCount(1);
    await expect(marker).toHaveAccessibleName(/označený jako správný/);
    await marker.tap();
    await expect(page.locator('#check-confirmed')).toBeVisible();
    await expect(page.locator('#check-accept')).toBeHidden();
    await expect(page.locator('#report-text')).toHaveText('Hello again');
    await page.locator('#report-cancel').tap();
    await expect(page.locator('#report-overlay')).toBeHidden();
    expect(await page.locator('#page-count').textContent()).toBe(before);
    await page.locator('#exit-play').click();
    await expect(page.locator('#play')).toBeVisible();
    const item = await page.evaluate(() => JSON.parse(localStorage.getItem(
      Object.keys(localStorage).find(key=>key.startsWith('zpevnik.line-note.')))));
    expect(item).toMatchObject({line:3, type:'as-written', id:song.id, revision:2, checks:['repeat:2']});
    await page.locator('#show-checks').evaluate(e=>e.click());
    await expect(marker).toBeHidden();
    await install(page,[{...song,revision:3,cho:song.cho.replace('[G]again','[D]again')}],10001);
    await expect(page.locator('.reported')).toHaveCount(0);
    await expect(marker).toBeHidden();
    await page.locator('#show-checks').evaluate(e=>e.click());
    await page.locator('.section .check-mark').click();
    await expect(page.locator('#report-kind')).toHaveValue('section-break');
    await expect(page.locator('#report-reference')).toBeHidden();
    expect(errors).toEqual([]);
  } finally { await page.close(); }
});

test('library counts distinct lines to check per revision and keeps local issues',async({page})=>{
  const errors=await openOffline(page);
  const song={...englishSong,cho:'[C]One\n[G]Two\n[F]Three\n[D]Four',review:{1:['word','gap'],2:['variant'],3:['notation'],4:['unknown']}};
  await install(page,[song]);
  const badge=page.locator('#list .review-count');
  await expect(badge).toHaveAccessibleName('Řádky ke kontrole: 3');
  await page.locator('#score .check-mark').first().click();
  await page.locator('#check-accept').click();
  await expect(badge).toHaveText('2× ?');
  await page.locator('#song-settings-button').click();
  await page.locator('#up').click();
  await page.locator('#score .reported .check-mark').click();
  await expect(page.locator('#check-confirmed')).toBeVisible();
  await page.locator('#report-cancel').click();
  const lines=page.locator('#score .line');
  for(const index of [1,1,3]){
    await lines.nth(index).press('Enter');
    if(index===3){
      await expect(page.locator('#check-choice')).toBeHidden();
      await expect(page.locator('#report-title')).toHaveText('Připomínka k řádku');
    }
    await page.locator('#report-form [type=submit]').click();
    await expect(page.locator('#report-overlay')).toBeHidden();
  }
  await expect(badge).toHaveText('3× ?');
  await page.locator('#show-checks').evaluate(e=>e.click());
  await expect(badge).toHaveText('2× ?');
  await page.locator('#show-checks').evaluate(e=>e.click());
  await install(page,[{...song,revision:3,review:{1:['word']}}],10001);
  await expect(badge).toHaveCount(0);
  await expect(page.locator('#list .issue-icon')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('identical checks share one marker and confirmation without merging other chords or issues',async({page})=>{
  const errors=await openOffline(page);
  const song={...englishSong,cho:'[C]One\n[D]One\n[C]One\n[C]One\n[C]One\n[C]One\n[C]One',
    review:{1:['gap'],2:['gap'],3:['gap'],4:['word'],5:['variant:1'],6:['variant:3'],7:['variant:2']}};
  await install(page,[song]);
  const badge=page.locator('#list .review-count'),lines=page.locator('#score .line');
  await expect(badge).toHaveText('5× ?');
  await expect(page.locator('#score .check-mark')).toHaveCount(5);
  await lines.nth(2).press('Enter');
  await expect(page.locator('#check-group')).toHaveText('Shodné řádky: 1, 3');
  await expect(page.locator('#report-kind-label')).toContainText('jen řádek 3');
  await page.locator('#check-accept').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await expect(page.locator('#score .reported')).toHaveCount(2);
  await expect(badge).toHaveText('4× ?');
  await expect(page.locator('#export-notes')).toContainText('(1)');
  await page.locator('#song-settings-button').click();
  await page.locator('#up').click();
  await lines.first().locator('.check-mark').click();
  await expect(page.locator('#check-confirmed')).toContainText('Všechny shodné');
  await expect(page.locator('#check-accept')).toBeHidden();
  await page.locator('#report-cancel').click();
  await lines.nth(5).press('Enter');
  await expect(page.locator('#check-group')).toHaveText('Shodné řádky: 5, 6');
  await page.locator('#report-detail').fill('Only here');
  await page.locator('#report-form [type=submit]').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await expect(lines.nth(5).locator('.saved-note')).toBeVisible();
  await expect(lines.nth(4).locator('.check-mark')).toBeHidden();
  await lines.nth(5).locator('.saved-note').click();
  await page.locator('#check-accept').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await expect(lines.nth(5).locator('.saved-note')).toBeVisible();
  await expect(badge).toHaveText('4× ?');
  await install(page,[{...song,revision:3,cho:song.cho.replaceAll('[C]One','[F]One')}],10001);
  await expect(badge).toHaveText('5× ?');
  await expect(page.locator('#score .reported')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('unchanged confirmations follow a moved line while edits to its check reopen it',async({page})=>{
  const errors=await openOffline(page);
  const song={...englishSong,cho:'[C]Intro\n[D]Before\n[G]Sing\n[A]After\n[C]Outro',
    review:{1:['gap'],3:['variant:1'],5:['placement']}};
  await install(page,[song]);
  const badge=page.locator('#list .review-count');
  await page.locator('#score .check-mark').nth(1).click();
  await page.locator('#check-accept').click();
  await expect(badge).toHaveText('2× ?');
  const moved={...song,revision:3,cho:'[A]Start\n'+song.cho,
    review:{2:['gap'],4:['variant:2'],6:['placement']}};
  await install(page,[moved],10001);
  await expect(badge).toHaveText('2× ?');
  await expect(page.locator('#score .reported')).toHaveText('GSing');
  await install(page,[{...moved,review:{...moved.review,4:['placement']}}],10002);
  await expect(badge).toHaveText('3× ?');
  await expect(page.locator('#score .reported')).toHaveCount(0);
  await install(page,[{...moved,revision:4,cho:moved.cho.replace('[D]Before','[H]Before')}],10003);
  await expect(badge).toHaveText('3× ?');
  await expect(page.locator('#export-notes')).toContainText('(1)');
  expect(errors).toEqual([]);
});

test('Californication plays international B minor as Czech H minor and transposes to C minor',async({page})=>{
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  await page.locator('#search').fill('californication');
  await page.locator('#list .item').first().click();
  const chords=chordLabels(page);
  await expect(chords.filter({hasText:/^Hm$/})).toHaveCount(2);
  await expect(chords.filter({hasText:/^Bm$/})).toHaveCount(0);
  await page.locator('#song-settings-button').click();
  await page.locator('#up').click();
  await expect(chords.filter({hasText:/^Cm$/})).toHaveCount(2);
});

test('Tichý muž shows the accompaniment and a check on both reported rap lines',async({page})=>{
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  await page.locator('#search').fill('tichy muz');
  await page.locator('#list .item').filter({hasText:'Traband'}).first().click();
  for(const n of [13,22]){
    const row=page.locator('#score [data-source-line="'+(n-1)+'"]');
    await expect(row.locator('.ch')).toHaveText('Ami');
    await row.locator('.check-mark').click();
    await expect(page.locator('#report-check')).toContainText('držení předchozího akordu');
    await page.locator('#report-cancel').click();
  }
});

test('Anděl groups the same added chords in both versions of a verse',async({page})=>{
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  await page.locator('#search').fill('andel');
  const item=page.locator('#list .item').filter({hasText:'Karel Kryl'}).first();
  await expect(item.locator('.review-count')).toHaveText('5× ?');
  await item.click();
  const markers=page.locator('#score .check-mark');
  await expect(markers).toHaveCount(5);
  await markers.first().click();
  await expect(page.locator('#check-group')).toContainText('23, 84');
  await page.locator('#check-accept').click();
  await expect(page.locator('#score .reported')).toHaveCount(2);
  await expect(item.locator('.review-count')).toHaveText('4× ?');
});

test('five repeated passages restore an older confirmation on a later repeat',async({page})=>{
  await openOffline(page);
  // Keep the five original line numbers independent of future song revisions.
  const repeated=[19,58,79,99,118];
  const cho=Array.from({length:118},(_,i)=>repeated.includes(i+1)?'[C]One [G]two':'[D]Line '+(i+1)).join('\n');
  const review=Object.fromEntries([...repeated,20,21,22,23,24,25,26].map(n=>[n,['gap']]));
  await install(page,[{...englishSong,cho,review}]);
  const item=page.locator('#list .item').first();
  await expect(item.locator('.review-count')).toHaveText('8× ?');
  const markers=page.locator('#score .check-mark');
  await expect(markers).toHaveCount(8);
  await markers.first().click();
  await expect(page.locator('#check-group')).toContainText('19, 58, 79, 99, 118');
  await page.locator('#check-accept').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await expect(page.locator('#score .reported')).toHaveCount(5);
  await expect(item.locator('.review-count')).toHaveText('7× ?');
  await page.evaluate(()=>{
    const key=Object.keys(localStorage).find(k=>k.startsWith('zpevnik.line-note.'));
    const old=JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key,JSON.stringify({...old,line:118}));
  });
  await page.reload();
  await expect(page.locator('#score .reported')).toHaveCount(5);
  await expect(page.locator('#score .reported .check-mark')).toHaveCount(1);
  await expect(page.locator('#export-notes')).toContainText('(1)');
});

test('Želva keeps lyric phrases and entire short verses together as the screen changes',async({page})=>{
  await page.setViewportSize({width:383,height:854});
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  await page.locator('#search').fill('zelva');
  await page.locator('#list .item').filter({hasText:'Olympic'}).first().click();
  const headings=page.locator('#score .section'),lines=page.locator('#score .line');
  await expect(headings).toHaveText(['1. sloka','2. sloka','Refrén','Solo','Refrén','3. sloka']);
  // Font metrics vary across platforms. The longer verse may need two or
  // three rows, but each row must start at a phrase boundary.
  async function checkPhrases(){
    await expect.poll(()=>lines.nth(2).locator('.continuation').evaluateAll(
      words=>words.map(word=>word.lyric).join(' ')
    )).toMatch(/^(na|co|až co)$/);
    await expect(lines.first().locator('.continuation')).toContainText('po');
    for(const [index,first,second] of [[0,'po','dně'],[2,'na','to,']]){
      await expect.poll(()=>lines.nth(index).evaluate((row,[a,b])=>{
        const words=Array.from(row.querySelectorAll('.word'));
        const i=words.findIndex(w=>w.lyric===a);
        return i>=0 && words[i+1]?.lyric===b && Math.abs(words[i].getBoundingClientRect().bottom-words[i+1].getBoundingClientRect().bottom)<1;
      },[first,second])).toBe(true);
    }
  }
  await checkPhrases();
  await page.locator('#play').click();
  await checkPhrases();
  await expect(page.locator('#next-page')).toBeEnabled();
  await page.locator('#next-page').click();
  await expect(headings.nth(1)).toBeInViewport();
  await page.setViewportSize({width:900,height:800});
  await expect(lines.first().locator('.verse-break')).toHaveCount(0);
  await page.setViewportSize({width:383,height:854});
  await checkPhrases();
});

test('song dice respect filters and reset the next score without leaving play mode', async ({page}) => {
  await page.setViewportSize({width:390,height:720});
  const errors = await openOffline(page);
  const a = {...englishSong, title:'Dice Alpha', cho:Array.from({length:60},(_,i)=>'[D]First line '+i).join('\n')};
  const b = {...czechSong, title:'Dice Beta', cho:Array.from({length:60},(_,i)=>'[G]Second line '+i).join('\n')};
  const c = {...englishSong, id:'01234567-89ab-cdef-0123-456789abcde3', file:'Third.cho', title:'Third'};
  await install(page,[a,b,c]);
  await page.locator('#home-button').click();
  await page.locator('#search').fill('Dice');
  await page.locator('#random-song').click();
  const first = await page.locator('#title').textContent();
  expect([a.title,b.title]).toContain(first);
  await page.locator('#song-random').click();
  await expect(page.locator('#title')).toHaveText(first===a.title ? b.title : a.title);
  await page.locator('#play').click();
  await page.locator('#next-page').click();
  await expect.poll(()=>page.locator('#score').evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
  await page.locator('#play-controls-toggle').click();
  await page.locator('#auto-scroll').click();
  await page.locator('#play-random').click();
  await expect(page.locator('#playing-title')).toHaveText(first);
  await expect(page.locator('#auto-scroll')).toHaveAttribute('aria-pressed','false');
  await expect.poll(()=>page.locator('#score').evaluate(e=>e.scrollTop)).toBe(0);
  await page.locator('#exit-play').click();
  await expect(page.locator('#title')).toHaveText(first);
  await page.locator('#home-button').click();
  await page.locator('#search').fill(first);
  await page.locator('#random-song').click();
  await page.locator('#song-random').click();
  await expect(page.locator('#title')).not.toHaveText(first);
  await install(page,[a],10001);
  await expect(page.locator('#song-random')).toBeDisabled();
  expect(errors).toEqual([]);
});

function chordLabels(page) {
  return page.locator('#score .ch');
}

test('search, language filtering, and Czech transposition of both roots and basses', async ({page}) => {
  const errors = await openOffline(page);
  const builtCount = JSON.parse(await fs.readFile(path.join(__dirname, '..', 'version.json'), 'utf8')).count;
  await expect(page.locator('#count')).toContainText(String(builtCount));
  expect(await page.locator('#list .item').count()).toBeLessThan(40);
  await install(page, [englishSong, czechSong]);
  await expect(chordLabels(page)).toHaveText(['H', 'B', 'D/F#', 'Am/E']);
  await page.locator('#song-settings-button').click();
  await page.locator('#up').click();
  await expect(chordLabels(page)).toHaveText(['C', 'H', 'D#/G', 'Bm/F']);
  await page.locator('#search').fill('zlutoucky');
  await expect(page.locator('#list .item')).toHaveCount(1);
  await page.locator('#list .item').click();
  await expect(chordLabels(page)).toHaveText(['H', 'B', 'Hmi/F#']);
  await page.locator('#song-settings-button').click();
  await page.locator('#up').click();
  await expect(chordLabels(page)).toHaveText(['C', 'H', 'Cmi/G']);
  await page.locator('#search').fill('test band');
  await expect(page.locator('#list .item')).toHaveCount(1);
  await page.locator('#search').clear();
  await page.locator('#library-settings').click();
  await page.locator('#language').selectOption('en');
  await expect(page.locator('#list .item')).toHaveText(['An English SongThe Test Band']);
  await expect(chordLabels(page)).toHaveText(['C', 'H', 'D#/G', 'Bm/F']);
  await page.locator('#language').selectOption('cs');
  await expect(page.locator('#list .item')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('migrates legacy storage, imports old backups, exports IDs and reloads persisted settings', async ({page}) => {
  const errors = await openOffline(page);
  const {id, ...oldSong} = englishSong;
  await page.evaluate(({file}) => {
    localStorage.setItem('zpevnik.capo.' + file, '0');
    localStorage.setItem('zpevnik.pitch.' + file, '-2');
    localStorage.setItem('zpevnik.zoom.' + file, '28');
    localStorage.setItem('zpevnik.line-note.original', JSON.stringify({
      file, revision: 2, line: 2, created: '2026-01-01T00:00:00.000Z',
    }));
  }, oldSong);
  await install(page, [oldSong]);
  await expect(page.locator('#cap')).toBeEmpty();
  await expect(page.locator('#score')).toHaveCSS('font-size', '28px');
  const renamed = {...englishSong, file: 'Renamed.cho', legacyFiles: [oldSong.file]};
  await install(page, [renamed, czechSong], 10001);
  await expect(page.locator('#title')).toHaveText(renamed.title);
  await expect(page.locator('#score .reported')).toHaveCount(1);
  const savedReport = await page.evaluate(() => JSON.parse(localStorage.getItem('zpevnik.line-note.original')));
  expect(savedReport).toMatchObject({id, file: oldSong.file, line: 2, revision: 2});
  await expect(chordLabels(page)).toHaveText(['A', 'Ab', 'C/E', 'Gm/D']);
  await upload(page, '#settings-file', {
    format: 'kk-songbook-settings', version: 1, songs: { [oldSong.file]: {capo: 5, pitch: 3} },
  });
  await expect(page.locator('#cap')).toContainText('5');
  await expect(page.locator('#score')).toHaveCSS('font-size', '28px');
  await page.locator('#song-settings-button').click();
  await page.locator('#big').click();
  await page.locator('#up').click();
  await page.locator('#capo-fret').selectOption('4');
  await page.reload();
  await expect(page.locator('#cap')).toContainText('4');
  await expect(page.locator('#pitch')).toHaveText('+4');
  await expect(page.locator('#score')).toHaveCSS('font-size', '30px');

  await page.locator('#library-settings').click();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export-settings').click();
  const download = await downloadPromise;
  const backup = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
  expect(backup).toEqual({
    format: 'kk-songbook-settings', version: 2, songs: { ['id:' + id]: {capo: 4, pitch: 4, zoom: 30} },
  });
  await upload(page, '#settings-file', {...backup, songs: {['id:' + id]: {pitch: 0, zoom: 20}}});
  await expect(page.locator('#pitch')).toHaveText('0');
  await expect(page.locator('#score')).toHaveCSS('font-size', '20px');
  await page.locator('#list .item').filter({hasText: czechSong.title}).click();
  await expect(page.locator('#pitch')).toHaveText('0');
  await expect(page.locator('#cap')).toBeEmpty();
  await page.locator('#list .item').filter({hasText: renamed.title}).click();
  await expect(page.locator('#cap')).toContainText('4');
  expect(errors).toEqual([]);
});

test('checks and installs newer libraries, keeps offline cache, and honors both language modes', async ({page}) => {
  const errors = await openOffline(page);
  const privateBuild = await page.evaluate(() => window.privateRepository);
  const endpoint = privateBuild ? 'https://api.github.com/repos/**' : 'https://krystofkomanec.github.io/zpevnik-kk/**';
  await page.route(endpoint, async route => {
    const checking = route.request().url().includes('version.json');
    await route.fulfill({json: checking ? {version: 10000} : library([englishSong, czechSong])});
  });
  await page.locator('#library-settings').click();
  await page.locator('#check-library').click();
  if (privateBuild) {
    await page.locator('#library-token').fill('offline-test-fixture');
    await page.locator('#private-update').click();
  }
  await expect(page.locator('#update-library')).toBeVisible();
  await page.locator('#update-library').click();
  await expect(page.locator('#list .item')).toHaveCount(2);
  await page.unroute(endpoint);
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.locator('#list .item')).toHaveCount(2);
  await page.locator('#library-settings').click();
  await page.locator('#language').selectOption('en');
  await install(page, [czechSong], 10001);
  await expect(page.locator('#list .item')).toHaveCount(0);
  await expect(page.locator('#title')).toBeEmpty();
  await page.locator('#language').selectOption('cs');
  await expect(page.locator('#title')).toHaveText(czechSong.title);
  await upload(page, '#update-file', library([englishSong]));
  await expect(page.locator('#update-status')).toContainText('nejnovější');
  await expect(page.locator('#title')).toHaveText(czechSong.title);
  expect(errors).toEqual([]);
});

test('guitar alternatives use playable shapes and keep harmonic suggestions separate', async ({page}) => {
  const screenshotDir = process.env.SONGBOOK_SCREENSHOTS;
  const errors = await openOffline(page);
  await install(page, [{...englishSong, cho: '[C]One [Dm]two [F]three [G]four [Am]five [Em]six\n'}]);
  const scoreTop = await page.locator('#score').evaluate(el=>el.getBoundingClientRect().top);
  await page.locator('#guitar').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const picker = page.locator('.chart-picker');
  const modes = page.locator('.chart-modes');
  const cards = page.locator('.chart-options .chart');
  await expect(cards.locator('small')).toHaveText('× 3 2 0 1 0');
  const position = await picker.boundingBox();
  await modes.getByRole('button', {name:'Další hmaty'}).click();
  await expect(picker).toHaveJSProperty('offsetWidth', Math.round(position.width));
  expect((await picker.boundingBox()).y).toBe(position.y);
  const voicings = cards;
  await expect(voicings.locator('svg')).toHaveCount(4);
  const shapes = await voicings.locator('small').allTextContents();
  expect(new Set(shapes).size).toBe(shapes.length);
  expect(shapes).not.toContain('× 3 2 0 1 0');
  for (const shape of shapes) {
    const frets = shape.split(' ');
    const notes = frets.flatMap((fret, index) => fret === '×' ? [] : [([40,45,50,55,59,64][index] + Number(fret)) % 12]);
    expect([...new Set(notes)].sort((a,b) => a-b)).toEqual([0,4,7]);
  }
  await modes.getByRole('button', {name:'Obměny akordu'}).click();
  await expect(cards.locator('b')).toHaveText(['Cadd9', 'Cmaj7', 'C/G']);
  await picker.getByRole('button', {name:'F',exact:true}).click();
  await expect(cards.locator('b')).toHaveText(['Fsus2', 'Fmaj7', 'F6']);
  await picker.getByRole('button', {name:'G',exact:true}).click();
  await expect(cards.locator('b').first()).toHaveText('Gsus4');
  await expect(chordLabels(page)).toHaveText(['C','Dm','F','G','Am','Em']);
  if (screenshotDir) await page.screenshot({path: path.join(screenshotDir, 'guitar-voicings.png'), fullPage: true});
  await page.locator('#chart-close').click();
  await expect(page.locator('#guitar')).toBeFocused();
  expect(await page.locator('#score').evaluate(el=>el.getBoundingClientRect().top)).toBe(scoreTop);
  await page.locator('#song-settings-button').click();
  await page.locator('#down').click();
  await page.locator('#guitar').click();
  await expect(picker.locator('button').first()).toHaveText('H');
  await page.keyboard.press('Escape');
  await expect(page.locator('#chart-dialog')).toBeHidden();
  expect(errors).toEqual([]);
});

const instrumental = '[G] [H] [B] [D]';
const longLyric = '[C]Never stop until [G]the morning light '.repeat(8);
const longScore = [
  '{comment: Verse 1}', ...Array.from({length: 4}, () => longLyric),
  '{comment: Interlude}', instrumental, '{start_of_tab}',
  ...Array.from({length: 65}, (_, i) => 'E|----0----2----3----0----2----3---|' + i),
  '{end_of_tab}', '{comment: Verse 2}',
  '[Am]We can stay together [F]through the night '.repeat(6), ...Array.from({length: 8}, () => longLyric),
].join('\n');

async function visibleScore(page) {
  return page.locator('#score').evaluate(score => {
    const viewport = score.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(score.parentElement, '::after').height) || 0;
    const top = viewport.top + (parseFloat(getComputedStyle(score.parentElement, '::before').height) || 0);
    const bottom = viewport.top + score.clientHeight - gap;
    const visible = [], clipped = [], misaligned = [];
    const chords = [...score.querySelectorAll('.ch')];
    chords.forEach((chord, i) => {
      const box = chord.getBoundingClientRect(), chunk = chord.closest('.chunk');
      const pair = chunk.getBoundingClientRect();
      const text = [...chunk.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
      const range = document.createRange();
      range.selectNode(text);
      const lyric = range.getBoundingClientRect();
      if (Math.abs(box.left - lyric.left) > 1 || box.bottom > lyric.bottom) misaligned.push(i);
      if (box.bottom <= top + 0.75 || box.top >= bottom - 0.75) return;
      if (pair.bottom > bottom + 0.75 || pair.top < top - 0.75) clipped.push({i, position: score.scrollTop, top, bottom, gap, pair: pair.toJSON(), box: box.toJSON(), line: chunk.closest('.line').getBoundingClientRect().toJSON()});
      else visible.push(i);
    });
    const headings = [...score.querySelectorAll('.section')].map(heading => ({
      heading: heading.getBoundingClientRect().toJSON(),
      next: heading.nextElementSibling?.getBoundingClientRect().toJSON(),
    }));
    const orphanHeading = headings.some(({heading, next}) =>
      next && heading.top >= top - 0.75 && heading.bottom <= bottom + 0.75 && next.top >= bottom - 0.75);
    return {visible, clipped, misaligned, orphanHeading, count: chords.length, position: score.scrollTop,
      horizontalOverflow: Math.max(score.scrollWidth - score.clientWidth, document.documentElement.scrollWidth - innerWidth)};
  });
}

async function inspectPages(page, advance) {
  const seen = new Set();
  let previous = -1;
  for (let i = 0; i < 160; i++) {
    const view = await visibleScore(page);
    const counter=page.locator('#page-count');
    await expect(counter).toHaveText(new RegExp('^Strana '+(i+1)+' z [0-9]+$'));
    expect(view.clipped).toEqual([]);
    expect(view.misaligned).toEqual([]);
    expect(view.orphanHeading).toBe(false);
    expect(view.horizontalOverflow).toBeLessThanOrEqual(1);
    expect(view.position).toBeGreaterThan(previous);
    view.visible.forEach(index => seen.add(index));
    if (await page.locator('#next-page').isDisabled()) {
      await expect(counter).toHaveText('Strana '+(i+1)+' z '+(i+1));
      expect(seen.size).toBe(view.count);
      return;
    }
    previous = view.position;
    await advance();
  }
  throw Error('Failed to reach last page');
}

for (const [device, width, height] of [['mobile',360,640], ['tablet',768,1024], ['desktop',1440,900]]) {
  test.describe(device, () => {
    test.use({viewport: {width, height}, hasTouch: device !== 'desktop'});

    test('play mode keeps wrapped chords and lyrics together and supports navigation', async ({page}) => {
      const errors = await openOffline(page);
      await install(page, [{...englishSong, cho: longScore}]);
      expect(await chordLabels(page).allTextContents()).toContain('H');
      await page.locator('#play').click();
      await expect(page.locator('#exit-play')).toBeFocused();
      await expect(page.locator('#next-page')).toBeEnabled();
      const screenshotDir = process.env.SONGBOOK_SCREENSHOTS;
      if (screenshotDir) await page.screenshot({path: path.join(screenshotDir, 'play-' + device + '.png')});
      await inspectPages(page, device === 'desktop' ?
        () => page.keyboard.press('PageDown') : () => page.locator('#next-page').tap());
      await expect(page.locator('#prev-page')).toBeEnabled();
      const last = (await visibleScore(page)).position;
      await page.keyboard.press('ArrowUp');
      expect((await visibleScore(page)).position).toBeLessThan(last);
      await page.keyboard.press('Escape');
      await expect(page.locator('#score-frame')).toHaveCSS('display', 'contents');
      expect(errors).toEqual([]);
    });
  });
}

test('repaginates after a touch zoom, rotation, and expansion of oversized tablature', async ({page}) => {
  await page.setViewportSize({width: 390, height: 650});
  await openOffline(page);
  await install(page, [{...englishSong, cho: longScore}]);
  await page.locator('#play').click();
  await page.locator('#score').evaluate(score => {
    function send(type, distance, active = true) {
      const touches = [0, distance].map((clientX, identifier) => new Touch({target: score, clientX, clientY: 100, identifier}));
      score.dispatchEvent(new TouchEvent(type, {touches: active ? touches : [], bubbles: true, cancelable: true}));
    }
    send('touchstart', 50);
    send('touchmove', 85);
    send('touchend', 85, false);
  });
  await expect(page.locator('#score')).toHaveCSS('font-size', '36px');
  await page.setViewportSize({width: 650, height: 390});
  await expect.poll(async () => (await visibleScore(page)).clipped).toEqual([]);
  await expect(page.locator('#next-page')).toBeEnabled();
  await inspectPages(page, () => page.keyboard.press('ArrowDown'));

  await page.keyboard.press('Escape');
  await page.locator('#play').click();
  await page.locator('#score details > summary').evaluate(summary => summary.click());
  const area = page.locator('#score');
  const tab = area.locator('pre');
  await expect(tab).toBeVisible();
  const bottomReached = [];
  for (let i = 0; i < 160; i++) {
    const reached = await tab.evaluate(pre => {
      const area = pre.closest('#score'), end = pre.getBoundingClientRect().bottom;
      return end > area.getBoundingClientRect().top && end < area.getBoundingClientRect().bottom;
    });
    bottomReached.push(reached);
    if (await page.locator('#next-page').isDisabled()) break;
    await page.keyboard.press('PageDown');
  }
  expect(bottomReached).toContain(true);
  await expect(page.locator('#next-page')).toBeDisabled();
});

test('auto-scroll yields to touch and stops at the end; the visual beat is independent', async ({page}) => {
  await page.setViewportSize({width:360,height:690});
  await openOffline(page);
  await install(page,[{...englishSong,cho:longScore}]);
  await page.locator('#play').click();
  await page.locator('#play-controls-toggle').click();
  const speed=page.locator('#scroll-speed'), tempo=page.locator('#beat-tempo');
  await speed.fill('80');await tempo.fill('120');
  await page.locator('#metronome').click();
  await expect(page.locator('#beat')).toHaveCSS('animation-duration','0.5s');
  await page.locator('#auto-scroll').click();
  const score=page.locator('#score'),top=()=>score.evaluate(e=>e.scrollTop);
  await expect.poll(top).toBeGreaterThan(30);
  await score.evaluate(el=>{const touch=new Touch({identifier:0,target:el,clientX:50,clientY:300});el.dispatchEvent(new TouchEvent('touchstart',{touches:[touch]}))});
  await score.evaluate(e=>{e.scrollTop=12});
  await page.waitForTimeout(250);
  expect(await top()).toBe(12);
  await score.dispatchEvent('touchend',{touches:[]});
  await expect.poll(top).toBeGreaterThan(25);
  await page.locator('#play-controls-toggle').click();
  await expect(page.locator('#beat')).toBeVisible();
  await score.evaluate(e=>{e.scrollTop=e.scrollHeight});
  await expect(page.locator('#auto-scroll')).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('#beat')).toBeVisible();
  await page.locator('#exit-play').click();
  await expect(page.locator('#beat')).toBeHidden();
  await page.reload();await page.locator('#play').click();await page.locator('#play-controls-toggle').click();
  await expect(speed).toHaveValue('80');await expect(tempo).toHaveValue('120');
});

test('counted chords in Swing Life Away stay anchored when wrapped and transposed', async ({page}) => {
  await openOffline(page);
  await page.locator('#search').fill('Swing Life Away');
  await page.locator('#list .item').filter({hasText:'Rise Against'}).first().click();
  await page.setViewportSize({width:360,height:640});
  const line=page.locator('#score .line').filter({hasText:'Am I loud'}).first();
  await expect(line.locator('.ch')).toHaveText(['E5','G5','C5 2×']);
  const chunk=line.locator('.chunk').last();
  const lyricBox=()=>chunk.evaluate(el=>{
    const range=document.createRange();
    range.selectNodeContents(el.lastChild);
    const word=range.getBoundingClientRect(), badge=el.querySelector('.ch').getBoundingClientRect();
    return Math.abs(word.left-badge.left)<2 && badge.bottom<=word.top+2;
  });
  await expect(chunk).toHaveText('C5 2×up');
  expect(await lyricBox()).toBe(true);
  await page.locator('#song-settings-button').click();
  await page.locator('#up').click();
  await expect(chunk).toHaveText('C#5 2×up');
  expect(await lyricBox()).toBe(true);
  await expect(page.locator('#chords')).not.toContainText('×');
});

test('tablet Back returns to the song and then the same library position', async ({page}) => {
  await page.setViewportSize({width:768,height:900});
  await openOffline(page);
  await page.locator('#toggle').click();
  await page.locator('#search').fill('a');
  await page.evaluate(()=>window.scrollTo(0,document.querySelector('#list').offsetTop+28*document.querySelector('.item').offsetHeight));
  await expect.poll(()=>page.locator('#list-window').evaluate(node=>parseInt(node.style.paddingTop))).toBeGreaterThan(0);
  const file=await page.locator('#list .item').nth(5).getAttribute('data-file');
  const row=page.locator('#list .item[data-file="'+file+'"]');
  await row.scrollIntoViewIfNeeded();
  const position=await page.evaluate(()=>scrollY);
  await row.click();
  const title=await page.locator('#title').textContent();
  await page.locator('#play').click();
  await page.goBack();
  await expect(page.locator('#score')).toBeVisible();
  await expect(page.locator('#exit-play')).toBeHidden();
  await expect(page.locator('#title')).toHaveText(title);
  await page.goBack();
  await expect(page.locator('#search')).toHaveValue('a');
  await expect(row).toBeVisible();
  expect(Math.abs(await page.evaluate(()=>scrollY)-position)).toBeLessThan(2);
  await row.click();
  await page.locator('#play').click();
  await page.locator('#exit-play').click();
  await page.locator('#toggle').click();
  await expect(row).toBeVisible();
});

test('fresh visits open the library and can resume the last choice', async ({page})=>{
  await page.goto(offlineFile);
  await expect(page.locator('article')).toBeHidden();
  await expect(page.locator('#resume-song')).toBeHidden();
  await page.locator('#search').fill('500 mil');
  await page.locator('#list .item').first().click();
  await expect(page.locator('#title')).toHaveText('500 mil');
  const next=await page.context().newPage();
  await next.goto(offlineFile);
  await expect(next.locator('article')).toBeHidden();
  await expect(next.locator('#resume-title')).toHaveText('500 mil');
  await next.locator('#resume-song').click();
  await expect(next.locator('#title')).toHaveText('500 mil');
  await next.locator('#home-button').click();
  await expect(next.locator('article')).toBeHidden();
});

test('tapping outside a report dismisses it and returns focus to the line', async ({page}) => {
  await page.setViewportSize({width: 390, height: 740});
  await openOffline(page);
  const line = page.locator('#score .line').first();
  await line.press('Enter');
  await page.locator('#report-detail').click();
  await expect(page.locator('#report-form')).toBeVisible();
  await page.locator('#report-overlay').click({position: {x: 4, y: 4}});
  await expect(page.locator('#report-overlay')).toBeHidden();
  await expect(line).toBeFocused();
  await expect(page.locator('#export-notes')).toBeDisabled();
});

test('report history, damaged notes and keyboard playback controls', async ({page}) => {
  await page.setViewportSize({width:360,height:740});
  await openOffline(page);
  await page.locator('#play').click();
  const line=page.locator('#score .line').first();
  await line.press('Enter');
  await page.goBack();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/playing/);
  await expect(line).toBeFocused();
  await page.goForward();
  await expect(page.locator('#report-form')).toBeVisible();
  await page.evaluate(()=>localStorage.setItem('zpevnik.line-note.broken','{'));
  await page.locator('#report-form [type=submit]').click();
  await expect(page.locator('#report-overlay')).toBeHidden();
  await expect(page.locator('#export-notes')).toBeEnabled();
  await page.locator('#play-controls-toggle').click();
  for(const id of ['scroll-speed','beat-tempo']){
    const slider=page.locator('#'+id), value=Number(await slider.inputValue());
    await slider.press('ArrowRight');
    expect(Number(await slider.inputValue())).toBeGreaterThan(value);
    await expect(page.locator('#page-count')).toContainText('Strana 1 ');
  }
});

test.describe('sky in Prague',()=>{
  test.use({timezoneId:'Europe/Prague'});
test('offline sky follows local time, lunar phase, motion preferences and the saved switch',async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(/^https?:/,route=>route.abort());
  await page.clock.setFixedTime(new Date('2026-12-24T01:28:00Z'));
  await page.goto(offlineFile);
  await expect(page.locator('#sky')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-sky','night');
  await expect(page.locator('#sky .twinkle')).toHaveCSS('animation-name','none');
  const moon=page.locator('#moon-light');
  const illuminated=()=>moon.evaluate(path=>[-6,6].map(x=>path.isPointInFill(new DOMPoint(x,0))));
  expect(await illuminated()).toEqual([true,true]);
  await page.clock.setFixedTime(new Date('2026-12-09T00:52:00Z'));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  expect(await illuminated()).toEqual([false,false]);
  for(const [date,sides] of [['2026-12-17T04:30:00Z',[false,true]],['2026-12-30T18:59:00Z',[true,false]]]){
    await page.clock.setFixedTime(new Date(date));
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    expect(await illuminated()).toEqual(sides);
  }
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  await expect(page.locator('body')).toHaveAttribute('data-sky','day');
  await expect(page.locator('#random-song')).toHaveAccessibleName('Náhodná skladba');
  await expect(page.locator('#random-song')).toHaveText('');
  await expect(page.locator('#random-song svg circle')).toHaveCount(5);
  await page.locator('#library-settings').click();
  await page.locator('#show-sky').uncheck();
  await page.reload();
  await expect(page.locator('#sky')).toBeHidden();
  await page.locator('#library-settings').click();
  await page.locator('#show-sky').check();
  await expect(page.locator('#sky')).toBeVisible();
});

});

test('same release with a different hash never advertises an update and status survives reopening settings',async({page})=>{
  const manifest=JSON.parse(await fs.readFile(path.join(__dirname,'..','version.json'),'utf8'));
  let checks=0;
  await page.route(/^https?:/,route=>{
    checks++;
    return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{...manifest,appBuild:'stale'}});
  });
  await page.goto(offlineFile);
  if(await page.evaluate(()=>window.privateRepository))return;
  const gear=page.locator('#library-settings');
  await gear.click();
  await expect(page.locator('#update-status')).toContainText('Zpěvník je aktuální');
  await gear.click();
  await gear.click();
  await expect(page.locator('#update-status')).toContainText('ověřeno v');
  await expect(page.locator('#update-app')).toBeHidden();
  await expect(page.locator('#update-notice')).toBeHidden();
  expect(checks).toBe(1);
});

test('offers the updated app independently of the song library', async ({page}) => {
  await openOffline(page);
  const manifest=JSON.parse(await fs.readFile(path.join(__dirname,'..','version.json'),'utf8'));
  const privateBuild=await page.evaluate(()=>window.privateRepository);
  await page.route(privateBuild?'https://api.github.com/repos/**':'https://krystofkomanec.github.io/zpevnik-kk/**',
    route=>route.fulfill({json:{...manifest,release:manifest.release+1,appBuild:'different'}}));
  await page.locator('#library-settings').click();
  await page.locator('#check-library').click();
  if(privateBuild){
    await page.locator('#library-token').fill('offline-test-fixture');
    await page.locator('#private-update').click();
  }
  await expect(page.locator('#update-app')).toBeVisible();
  await expect(page.locator('#update-library')).toBeHidden();
});

test('arrangement defaults distinguish versions and yield to local song settings', async ({page}) => {
  await openOffline(page);
  await page.locator('#search').fill('Amazonka');
  await page.locator('#list .item').first().click();
  await expect(page.locator('#title')).toHaveText('Amazonka');
  await expect(page.locator('#cap')).toContainText('2.');
  await page.locator('#song-settings-button').click();
  await page.locator('#capo-fret').selectOption('4');
  await expect(page.locator('#cap')).toContainText('4.');
  await page.locator('#search').fill('Exitlude');
  const versions=page.locator('#list .item');
  await expect(versions).toHaveCount(2);
  await expect(versions.filter({hasText:'bez kapodastru'})).toHaveCount(1);
  await expect(versions.filter({hasText:'kapodastr 2'})).toHaveCount(1);
  await page.locator('#search').fill('Mulholland Drive');
  await page.locator('#list .item').first().click();
  await expect(page.locator('#beat-tempo')).toHaveValue('158');
  await page.locator('#play').click();
  await page.locator('#play-controls-toggle').click();
  await page.locator('#beat-tempo').fill('140');
  await page.reload();
  await expect(page.locator('#beat-tempo')).toHaveValue('140');
});

test('settings switches support touch, keyboard and saved state',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  await page.locator('#library-settings').click();
  await expect(page.locator('input[role=switch]')).toHaveCount(6);
  const marker=page.getByRole('switch',{name:'Označit nejisté řádky otazníkem'});
  await expect(marker).toBeChecked();
  const box=await marker.boundingBox();
  expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);
  await page.locator('.check-example').click();
  await expect(marker).not.toBeChecked();
  await marker.press('Space');
  await expect(marker).toBeChecked();
  await page.getByRole('switch',{name:'Obloha podle času'}).click();
  await expect(page.locator('#sky')).toBeHidden();
  await page.reload();
  await page.locator('#library-settings').click();
  await expect(page.locator('#show-sky')).not.toBeChecked();
  await expect(marker).toBeChecked();
  await page.locator('#show-sky').press('Escape');
  await expect(page.locator('#library-settings')).toBeFocused();
  await expect(page.locator('#library-tools')).toBeHidden();
});

test('build info distinguishes the installed APK, reader and library across updates',async({page})=>{
  const html=await fs.readFile(path.join(__dirname,'..','index.html'),'utf8');
  const manifest=JSON.parse(await fs.readFile(path.join(__dirname,'..','version.json'),'utf8'));
  const base='https://appassets.androidplatform.net/index.html';
  await page.setViewportSize({width:360,height:800});
  await page.route(/^https?:/,route=>route.request().url().startsWith(base)?
    route.fulfill({contentType:'text/html; charset=utf-8',body:html.replace('id="count"','id="count" data-apk="1234"')}):route.abort());
  await page.goto(base+'?apk=1234&version=1.0.4.1234');
  await page.locator('#library-settings').click();
  await expect(page.locator('#build-label')).toHaveText('APK 1234');
  await expect(page.locator('#build-mismatch')).toBeHidden();
  await page.locator('#build-info summary').click();
  await expect(page.locator('#build-version')).toHaveText('1.0.4.1234');
  await expect(page.locator('#build-id')).toHaveText(manifest.appBuild);
  await expect(page.locator('#build-library')).toHaveText(String(manifest.version));
  await page.locator('#show-sky').uncheck();
  await install(page,[englishSong]);
  await expect(page.locator('#build-library')).toHaveText('10000');
  await page.goto(base+'?apk=1235&version=1.0.4.1235');
  await page.locator('#library-settings').click();
  await expect(page.locator('#show-sky')).not.toBeChecked();
  await expect(page.locator('#count')).toContainText('APK 1235');
  await expect(page.locator('#build-mismatch')).toBeVisible();
  await page.locator('#build-info summary').click();
  await expect(page.locator('#build-label')).toHaveText('APK 1235');
  await expect(page.locator('#build-ui')).toHaveText('APK 1234');
  await expect(page.locator('#build-library')).toHaveText('10000');
  await page.locator('#language').selectOption('en');
  await expect(page.locator('#build-info summary')).toContainText('Build info');
  await expect(page.locator('#build-mismatch')).toContainText('different build numbers');
});

test('cold start never paints the static preview while personal songs load',async({browser})=>{
  const html=await fs.readFile(path.join(__dirname,'..','index.html'),'utf8');
  for(const native of [true,false]){
    const page=await browser.newPage({viewport:{width:383,height:854},isMobile:true,hasTouch:true});
    try{
      const url=native?'https://appassets.androidplatform.net/index.html':offlineFile;
      const packaged=html.replace('id="count"','id="count" data-apk="1234"');
      await page.route(/^https?:/,route=>route.request().url()===url?
        route.fulfill({contentType:'text/html; charset=utf-8',body:packaged}):route.abort());
      await page.addInitScript(()=>{
        localStorage.setItem('zpevnik.dark','1');
        // Pause only the reader's database callback so the first frame is observable.
        const open=IDBFactory.prototype.open;
        IDBFactory.prototype.open=function(...args){
          const request=open.apply(this,args);
          if(args[0]==='kk-personal-library')request.addEventListener('success',event=>{
            event.stopImmediatePropagation();
            window.resumeLibrary=()=>request.onsuccess(event);
          },{once:true});
          return request;
        };
      });
      await page.goto(url);
      await page.waitForFunction(()=>!!window.resumeLibrary);
      await expect(page.locator('#file-preview')).toHaveCount(0);
      await expect(page.locator('body')).toHaveCSS('background-color',native?'rgb(25, 62, 50)':'rgb(23, 34, 29)');
      await expect(page.locator('#library')).toBeHidden();
      await page.evaluate(()=>window.resumeLibrary());
      await expect(page.locator('#list .item').first()).toBeVisible();
      await expect(page.locator('body')).toHaveCSS('background-color','rgb(23, 34, 29)');
      await expect(page.locator('body')).not.toHaveClass(/android-start|preview-mode/);
      await page.fill('#search','zelva');
      await expect(page.locator('#count')).toHaveText(native?/ · APK 1234$/:/skladb\S*$/);
      await page.locator('#library-settings').click();
      await expect(page.locator('#build-label')).toHaveText(native?'APK 1234':'HTML');
      await expect(page.locator('#build-mismatch')).toBeHidden();
    }finally{await page.close()}
  }
});

test.describe('offline file preview', () => {
  test.use({javaScriptEnabled:false, viewport:{width:390,height:844}, hasTouch:true});
  test('shows the bundled songs and opens lyrics without running the reader', async ({page}) => {
    await page.context().setOffline(true);
    await page.goto(offlineFile);
    const preview=page.locator('#file-preview');
    const manifest=JSON.parse(await fs.readFile(path.join(__dirname,'..','version.json'),'utf8'));
    await expect(preview.locator('details')).toHaveCount(manifest.count);
    await expect(page.locator('#library')).toBeHidden();
    const song=preview.locator('details').filter({has:page.locator('summary',{hasText:'500 mil'})});
    await song.locator('summary').tap();
    await expect(song.locator('pre')).toBeVisible();
    await expect(song.locator('pre')).toContainText('[G]');
  });
});

test.describe('older 16:10 Android tablet', () => {
  test.use({viewport:{width:800,height:1280}, deviceScaleFactor:1.5, isMobile:true, hasTouch:true});

  test('reuses search rows and repaginates on rotation without ResizeObserver', async ({page}) => {
    const errors=[];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      delete window.ResizeObserver;
      delete NodeList.prototype.forEach;
    });
    await page.context().setOffline(true);
    await page.goto(offlineFile);
    const items=page.locator('#list .item');
    const columns=() => items.evaluateAll(rows => {
      const top=rows[0].offsetTop;
      return rows.filter(row => row.offsetTop===top).length;
    });
    await expect(items.first()).toBeVisible();
    expect(await columns()).toBe(2);
    const row=await items.first().elementHandle();
    const search=page.locator('#search');
    await search.fill('zzzzzzzz');
    await page.locator('#clear-search').tap();
    expect(await row.evaluate(node => node===document.querySelector('#list .item'))).toBe(true);
    await page.setViewportSize({width:1280,height:800});
    await expect.poll(columns).toBe(3);
    await search.fill('Runaway');
    await items.filter({hasText:/aurora/i}).first().tap();
    await expect(page.locator('#library')).toBeHidden();
    await page.locator('#play').tap();
    const next=page.locator('#next-page');
    await expect(next).toBeEnabled();
    expect((await next.boundingBox()).height).toBeGreaterThanOrEqual(48);
    await next.tap();
    await expect(page.locator('#page-count')).toHaveText(/^Strana 2 z /);
    await page.locator('#prev-page').tap();
    await page.setViewportSize({width:800,height:1280});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await inspectPages(page, () => next.tap());
    expect(await page.locator('#score').evaluate(score => score.scrollWidth<=score.clientWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
});

test('search highlights Czech results only, never the open song or its headings', async ({page})=>{
  const errors=await openOffline(page);
  const song={...czechSong, title:'Příliš žluťoučký kůň',cho:
    "{comment: Sloka}\n[H]Prv[G]ní, druhý\n[Am]třetí\n[G]Příliš [C]příliš\n[A]Don't...   [E]stop\n"};
  await install(page,[song]);
  const search=page.locator('#search');
  const hits=selector=>page.locator(selector+' mark.search-hit').allTextContents();
  const geometry=()=>chordLabels(page).evaluateAll(nodes=>nodes.map(node=>{
    const rect=node.getBoundingClientRect();
    return [rect.x,rect.y,rect.width,rect.height,node.textContent];
  }));
  const before=await geometry();
  await search.fill('prilis');
  expect(await hits('#list .song-name')).toEqual(['Příliš']);
  expect(await hits('#list .lyric-match')).toEqual(['Příliš','příliš']);
  await page.locator('#list .item').first().click();
  await expect(page.locator('#title')).toHaveText(song.title);
  expect(await hits('#title')).toEqual([]);
  expect(await hits('#score')).toEqual([]);
  await search.fill('ceska');
  expect(await hits('#list .song-artist')).toEqual(['Česká']);
  expect(await hits('#artist')).toEqual([]);
  await search.fill('PRVNI druhy treti');
  expect(await hits('#list .lyric-match')).toEqual(['První, druhý třetí']);
  expect(await hits('#score')).toEqual([]);
  await expect(page.locator('#score .ch mark')).toHaveCount(0);
  expect(await geometry()).toEqual(before);
  await page.locator('#up').evaluate(button=>button.click());
  expect(await hits('#score')).toEqual([]);
  await search.fill('dont stop');
  expect(await hits('#list .lyric-match')).toEqual(["Don't... stop"]);
  expect(await hits('#score')).toEqual([]);
  await search.clear();
  await expect(page.locator('mark.search-hit')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('Android edge-to-edge library',()=>{
  test.use({viewport:{width:412,height:915},hasTouch:true,isMobile:true,
    userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'});
  test('settings and Home keep mobile navigation stable',async({page})=>{
    await require('./mobile-library').checkLibraryNavigation(page,offlineFile,65);
  });
});

test('the title and lyric search stay separate from sorting on small screens',async ({page})=>{
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  await expect(page.locator('#search')).toBeVisible();
  for(const width of [320,390,680,800,1024]){
    await page.setViewportSize({width,height:844});
    const search=await page.locator('#search').boundingBox();
    const tools=page.locator('#library-settings');
    const toggle=await page.locator('#random-song').boundingBox();
    expect(Math.abs(toggle.y-search.y)).toBeLessThan(1);
    expect(toggle.x-search.x-search.width).toBeGreaterThanOrEqual(12);
    expect(toggle.x+toggle.width).toBeLessThanOrEqual(width);
    expect(search.height).toBeGreaterThanOrEqual(48);
    await expect(page.locator('#library-order')).toBeHidden();
    await tools.click();
    const order=await page.locator('.library-order').boundingBox();
    expect(order.y-search.y-search.height).toBeGreaterThanOrEqual(14);
    expect(order.x+order.width).toBeLessThanOrEqual(width);
    await tools.click();
  }
  await page.locator('#search').fill('blowin in');
  const dylan=page.locator('#list .item').filter({hasText:'Bob Dylan'}).first();
  await expect(dylan.locator('.song-name mark')).toHaveText('Blowin’ in');
  await dylan.click();
  await expect(page.locator('#title')).toContainText('Blowin’ in');
  await expect(page.locator('#title mark, #artist mark, #score mark')).toHaveCount(0);
  await page.locator('#play').click();
  await expect(page.locator('#playing-title')).toContainText('Blowin’ in');
  await expect(page.locator('#playing-title mark, #score mark')).toHaveCount(0);
  await expect(page.locator('#score .check-mark')).toHaveCount(1);
});

test('search stays reachable with the keyboard and returns to the selected song',async ({page})=>{
  await page.setViewportSize({width:390,height:520});
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  const search=page.getByRole('searchbox');
  await search.press('ArrowDown');
  await expect(page.locator('#list .item').first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.locator('#list .item').last()).toBeFocused();
  await expect(search).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await search.fill('blowin in');
  await expect(page.locator('#resume-song')).toBeHidden();
  const result=page.locator('#list .item').filter({hasText:'Bob Dylan'}).first();
  await expect(result).toBeInViewport();
  await result.press('Enter');
  await expect(page.locator('#title')).toBeFocused();
  const first=page.locator('#score .line').first();
  await first.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#score .line').nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Kontrola řádku');
  await expect(page.locator('#report-check')).toContainText('poslední D');
  await expect(page.locator('#report-title')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#report-cancel')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#score .line').nth(1)).toBeFocused();
  await page.locator('#home-button').click();
  await expect(result).toBeFocused();
  await page.locator('#reset-query').click();
  await expect(search).toHaveValue('');
  await expect(page.locator('#resume-song')).toBeVisible();
});

test('narrow layouts reflow and playback leaves room for music in landscape',async ({page})=>{
  await page.setViewportSize({width:320,height:600});
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(offlineFile);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  await expect(page.locator('#search')).toBeVisible();
  expect(await fits()).toBe(true);
  await page.locator('#library-settings').click();
  await expect(page.locator('#library-order')).toBeVisible();
  expect(await fits()).toBe(true);
  await page.locator('#search').fill('blowin');
  await page.locator('#list .item').filter({hasText:'Bob Dylan'}).first().click();
  await page.locator('#song-settings-button').click();
  expect(await fits()).toBe(true);
  await page.locator('#play').click();
  await expect(page.locator('#exit-play')).toHaveAccessibleName('Zpět na skladbu');
  await expect(page.locator('#play-controls-toggle')).toHaveAccessibleName('Přehrávání');
  expect(await page.locator('article').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.evaluate(()=>document.documentElement.style.fontSize='');
  await page.setViewportSize({width:568,height:320});
  await page.locator('#play-controls-toggle').click();
  expect(await page.locator('#play-controls').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect((await page.locator('#score').boundingBox()).height).toBeGreaterThan(140);
  await expect(page.locator('#scroll-delay')).toBeInViewport();
});

test('Czech lyrics, artist and title searches ignore accents and exclude directives and tabs',async ({page})=>{
  await openOffline(page);
  await install(page,[englishSong,{...czechSong,cho:
    '{comment: signingtest}\n# signingtest\n{start_of_tab}\nsigningtest\n{end_of_tab}\n[H]Prv[G]ní, druhý\n[Am]třetí\n'}]);
  const search=page.locator('#search');
  for(const query of ['prilis zlutoucky kun','ceska kapela','prvni druhy treti','PRVNÍ DRUHY']){
    await search.fill(query);
    await expect(page.locator('#list .item')).toHaveCount(1);
    await expect(page.locator('#list .item')).toContainText(czechSong.title);
  }
  await expect(page.locator('.lyric-match')).toContainText('První, druhý třetí');
  await search.fill('signingtest');
  await expect(page.locator('#random-song')).toBeDisabled();
  await search.fill('druhy treti');
  await page.locator('#random-song').click();
  await expect(page.locator('#title')).toHaveText(czechSong.title);
  await search.clear();
  await page.locator('#random-song').click();
  await expect(page.locator('#title')).toHaveText(englishSong.title);
  await page.locator('#library-settings').click();
  await page.locator('#language').selectOption('en');
  await page.locator('#random-song').click();
  await expect(page.locator('#title')).toHaveText(englishSong.title);
});

test('one automatic version request on online open, no automatic song downloads',async ({page,context})=>{
  let requests=[];
  await page.route(/^https?:/,route=>{
    requests.push(route.request().url());
    return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{version:99999}});
  });
  await page.goto(offlineFile);
  if(await page.evaluate(()=>window.privateRepository)){
    expect(requests).toEqual([]);
    return;
  }
  await expect(page.locator('#update-notice')).toBeVisible();
  await expect(page.locator('#library-update #update-library')).toBeVisible();
  await expect(page.locator('#update-library')).toBeVisible();
  await page.locator('#random-song').click();
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain('/version.json?');
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#update-notice')).toBeHidden();
  expect(requests).toHaveLength(1);
});

test.describe('touch play and long libraries',()=>{
  test.use({viewport:{width:390,height:700},isMobile:true,hasTouch:true});
  test('window covers the end of the library, then search starts at the top',async({page})=>{
    await page.context().setOffline(true);
    await page.goto(offlineFile);
    await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
    const last=await page.evaluate(()=>songs[songs.length-1].file);
    await expect(page.locator('#list .item').last()).toHaveAttribute('data-file',last);
    await expect(page.locator('#list .item').last()).toBeInViewport();
    expect(await page.locator('#list .item').count()).toBeLessThan(25);
    await page.locator('#search').fill('500 mil');
    await expect(page.locator('#list .item').first()).toBeInViewport();
  });
  test('outer score thirds turn just one page while centre taps and swipes do not',async({page})=>{
    await openOffline(page);
    await page.locator('#play').tap();
    const box=await page.locator('#score').boundingBox();
    const tap=x=>page.touchscreen.tap(box.x+x*box.width,box.y+box.height*.52);
    const count=page.locator('#page-count');
    await expect(page.locator('#next-page')).toBeEnabled();
    await tap(.9);
    await expect(count).toHaveText(/^Strana 2 z /);
    await tap(.5);
    await expect(count).toHaveText(/^Strana 2 z /);
    await tap(.1);
    await expect(count).toHaveText(/^Strana 1 z /);
    await page.locator('#score').evaluate(score=>{
      for(const [type,y] of [['touchstart',120],['touchmove',160],['touchend',120]]){
        const touch=new Touch({identifier:1,target:score,clientX:340,clientY:y});
        score.dispatchEvent(new TouchEvent(type,{bubbles:true,touches:type==='touchend'?[]:[touch],changedTouches:[touch]}));
      }
    });
    await expect(count).toHaveText(/^Strana 1 z /);
  });
});

test('invalid update metadata never replaces the working offline library',async({page})=>{
  const errors=await openOffline(page);
  await install(page,[englishSong]);
  await page.locator('#library-settings').click();
  await page.locator('#library-order').selectOption('source');
  await upload(page,'#update-file',library([{...czechSong,sourceTimestamp:123}],10001));
  await expect(page.locator('#update-status')).toContainText('nepodařilo načíst');
  await page.reload();
  await expect(page.locator('#list .item')).toContainText(englishSong.title);
  expect(errors).toEqual([]);
});

test('counts adjacent copies, keeps the place of later returns and preserves variants',async({page})=>{
  const errors=await openOffline(page);
  const refrain=['{comment: Refrén}','[C]One','[D]Two'];
  const cho=[...refrain,'',...refrain,...refrain,'{comment: Sloka}','[F]Verse',
    ...refrain,'{comment: Refrén}','[C]One','[G]Two','{comment: Outro}','[D]End','[D]End'].join('\n');
  await install(page,[{...czechSong,cho}]);
  const score=page.locator('#score'),toggles=score.locator('.repeat-toggle');
  await expect(toggles).toHaveText(['(3×)','(2)','(2×)']);
  await expect(score.locator('.ch')).toHaveText(['C','D','F','C','G','D']);
  await toggles.nth(1).click();
  await expect(score.locator('.ch')).toHaveText(['C','D','F','C','D','C','G','D']);
  await page.click('#song-settings-button');
  await page.click('#up');
  await expect(toggles.nth(1)).toHaveAttribute('aria-expanded','true');
  await page.click('#play');
  await toggles.first().click();
  await toggles.last().click();
  await expect(score.locator('.line')).toHaveCount(13);
  await expect(score.locator('[data-source-line="5"]')).toBeVisible();
  await toggles.first().click();
  await expect(toggles.first()).toHaveText('(3×)');
  expect(errors).toEqual([]);
});

test('printed counts, review markers, saved notes and distinct endings stay visible',async({page})=>{
  await openOffline(page);
  const cho=['{soc: Refrén (2×)}','[C]a','[C]a','{eoc}','{comment: Bridge}','[D]a','[D]a',
    '{comment: Intro}','[G]a','[G]a','{comment: Outro}','[C]a','[C]b','[C]a','[C]c'].join('\n');
  await install(page,[{...czechSong,cho,review:{7:['word']}}]);
  const score=page.locator('#score');
  await expect(score.locator('.repeat-toggle')).toHaveText('(2×)');
  await expect(score.locator('.check-mark')).toHaveCount(1);
  await score.locator('.repeat-toggle').click();
  await score.locator('[data-source-line="9"]').press('Enter');
  await page.fill('#report-detail','This line only');
  await page.click('#report-form [type=submit]');
  await page.click('#song-settings-button');
  await page.click('#up');
  await expect(score.locator('.repeat-toggle')).toHaveCount(0);
  await expect(score.locator('.reported')).toHaveCount(1);
  await expect(score.locator('.line')).toHaveCount(10);
});
