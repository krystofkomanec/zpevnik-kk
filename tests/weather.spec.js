const path = require('node:path');
const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 360, height: 760 }, serviceWorkers: 'block' });
const home = 'https://reader.test/index.html';
async function reader(page, { deny = false, delayed = false } = {}) {
  const requests = [];
  const state = { requests, code: 63 };
  await page.addInitScript(({ deny, delayed }) => {
    window.locations = [];
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition(ok, fail, options) {
        window.locations.push(options);
        window.finishLocation = () => deny ? fail({code: 1}) :
          ok({coords: {latitude: 50.0755, longitude: 14.4378}});
        if (!delayed) window.finishLocation();
      }
    }});
  }, { deny, delayed });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.href === home) return route.fulfill({ path: path.resolve(__dirname, '../index.html') });
    if (!url.hostname.endsWith('.open-meteo.com')) return route.abort();
    requests.push(url);
    const json = url.pathname === '/v1/search'
      ? { results: [{name:'Invalid',latitude:91,longitude:10},
          {name:'Brno',country:'Česko',latitude:49.195,longitude:16.606}] }
      : { current: { temperature_2m: -2.6, weather_code: state.code } };
    return route.fulfill({json, headers: {'Access-Control-Allow-Origin': '*'}});
  });
  await page.goto(home);
  await page.locator('#library-settings').click();
  await expect(page.locator('#show-weather')).not.toBeChecked();
  await page.locator('#show-weather').check();
  expect(await page.evaluate(() => window.locations)).toEqual([]);
  expect(requests).toHaveLength(0);
  return state;
}

test('location is opt-in, rounded and reused without tracking, then erased on switch off', async ({page}) => {
  const { requests } = await reader(page);
  await page.locator('#weather-locate').click();
  await expect(page.locator('#sky')).toHaveAttribute('data-weather','rain');
  await expect(page.locator('#weather-temp')).toHaveText('-3°');
  expect(await page.evaluate(() => window.locations)).toEqual([expect.objectContaining({enableHighAccuracy:false})]);
  expect(requests[0].searchParams.get('latitude')).toBe('50.1');
  expect(requests[0].searchParams.get('longitude')).toBe('14.4');
  await page.reload();
  await expect(page.locator('#sky')).toHaveAccessibleName(/Déšť/);
  expect(await page.evaluate(() => window.locations)).toEqual([]);
  await page.locator('#library-settings').click();
  await page.locator('#show-sky').uncheck();
  await expect(page.locator('#weather-settings')).toBeHidden();
  await page.locator('#show-sky').check();
  await expect(page.locator('#weather-temp')).toBeVisible();
  await page.locator('#show-weather').uncheck();
  await expect(page.locator('#weather-temp')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('zpevnik.weather'))).toBeNull();
  expect(requests).toHaveLength(1);
});

test('manual selection works after denial, with translated reports and reduced motion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  const state = await reader(page,{deny:true});
  await page.locator('#weather-locate').click();
  await expect(page.locator('#weather-status')).toContainText('Zadej obec');
  expect(state.requests).toHaveLength(0);
  await page.locator('#weather-city').fill('Brno');
  await page.locator('#weather-search button').click();
  await expect(page.locator('#weather-results button')).toHaveCount(1);
  expect(state.requests[0].searchParams.get('name')).toBe('Brno');
  state.code = 71;
  await page.locator('#weather-results button').click();
  await expect(page.locator('#sky')).toHaveAttribute('data-weather','snow');
  await expect(page.locator('#sky .precip')).toHaveCSS('animation-name','none');
  await page.locator('#language').selectOption('en');
  await expect(page.locator('#weather-status')).toContainText('Brno, Česko · Snow');
  await page.locator('#weather-change').click();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(page.locator('#weather-choice')).toBeHidden();
  await page.locator('#weather-change').click();
  await page.locator('#weather-city').fill('Praha');
  await page.locator('#weather-city').press('Escape');
  await page.locator('#library-settings').click();
  await expect(page.locator('#weather-choice')).toBeHidden();
  await expect(page.locator('#weather-status')).toContainText('Brno');
  for (const [code,kind] of [[45,'fog'],[95,'storm'],[3,'overcast'],[2,'partly'],[0,'clear']]) {
    state.code = code;
    await page.locator('#weather-refresh').click();
    await expect(page.locator('#sky')).toHaveAttribute('data-weather',kind);
  }
  expect(await page.evaluate(() => window.locations.length)).toBe(1);
});

test('late location results cannot revive disabled weather', async ({page}) => {
  const state = await reader(page,{delayed:true});
  await page.locator('#weather-locate').click();
  await page.locator('#show-weather').uncheck();
  await page.evaluate(() => window.finishLocation());
  expect(await page.evaluate(() => localStorage.getItem('zpevnik.weather'))).toBeNull();
  expect(state.requests).toHaveLength(0);
});

test('stale weather falls back to the sky offline and stays paused during play', async ({page}) => {
  const state = await reader(page);
  await page.locator('#weather-locate').click();
  await expect(page.locator('#sky')).toHaveAttribute('data-weather','rain');
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('zpevnik.weather'));
    data.sample.at -= 3600001;
    localStorage.setItem('zpevnik.weather',JSON.stringify(data));
  });
  await page.addInitScript(() => Object.defineProperty(navigator,'onLine',{value:false,configurable:true}));
  await page.reload();
  await expect(page.locator('#sky')).toBeVisible();
  await expect(page.locator('#weather-temp')).toBeHidden();
  await page.locator('#random-song').click();
  await page.locator('#play').click();
  await page.evaluate(() => {
    Object.defineProperty(navigator,'onLine',{value:true});
    window.dispatchEvent(new Event('online'));
  });
  await expect(page.locator('#sky')).toHaveClass(/still/);
  expect(state.requests).toHaveLength(1);
  await page.locator('#exit-play').click();
  await expect(page.locator('#sky')).toHaveAttribute('data-weather','rain');
  expect(state.requests).toHaveLength(2);
});
