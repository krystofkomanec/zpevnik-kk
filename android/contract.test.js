const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const page = read('../index.html');
const adapter = read('app/src/main/platform.js');

test('weather has two exact data endpoints and one-time approximate location for the reader', () => {
  const src = 'app/src/main/java/cz/zpevnikkk/songbook/';
  const policy = read(src + 'LocalContent.java');
  for (const [key,url] of [['FORECAST','https://api.open-meteo.com/v1/forecast'],
                           ['PLACES','https://geocoding-api.open-meteo.com/v1/search']]) {
    assert.ok(page.includes(url + '?'));
    assert.ok(policy.includes(key + ' = "' + url + '"'));
    assert.ok(policy.includes('base.equals(' + key + ')'));
    assert.ok(policy.includes('+ ' + key + ' +'));
  }
  const permissions = read('app/src/main/AndroidManifest.xml');
  assert.match(permissions,/ACCESS_COARSE_LOCATION/);
  assert.doesNotMatch(permissions,/ACCESS_(FINE|BACKGROUND)_LOCATION/);
  const activity = read(src + 'Songbook.java');
  assert.ok(activity.includes('LocalContent.ORIGIN.equals(origin)'));
  assert.ok(activity.includes('reply.invoke(origin, allowed && content.page.equals(book.getUrl()), false)'));
});

test('offline page still provides the interfaces used by Android', () => {
  const { appBuild, version } = JSON.parse(read('../version.json'));
  assert.ok(page.includes(appBuild));
  assert.match(page, new RegExp('libraryVersion\\s*=\\s*' + version + '\\b'));
  assert.ok(page.includes("classList.toggle('playing'"));
  assert.ok(page.includes('id="update-app"'));
  assert.ok(page.includes('https://krystofkomanec.github.io/zpevnik-kk/'));
  assert.ok(page.includes('songbook-settings.json'));
});

test('Android launch window, WebView and pending reader share one background', () => {
  const values = read('app/src/main/res/values/styles.xml');
  const [, color] = values.match(/<color name="launch_background">#([0-9a-f]{6})<\/color>/i);
  assert.match(read('app/src/main/AndroidManifest.xml'), /android:theme="@style\/SongbookTheme"/);
  for (const attr of ['windowBackground', 'windowSplashScreenBackground']) {
    assert.ok(values.includes('name="android:' + attr + '">@color/launch_background'));
  }
  assert.ok(read('app/src/main/java/cz/zpevnikkk/songbook/Songbook.java')
    .includes('book.setBackgroundColor(0xff' + color + ')'));
  assert.ok(page.includes('body.preview-mode.android-start { background:#' + color));
});

test('screen stays awake only during play and JSON exports go to the picker', async () => {
  const messages = [];
  let loading = true, playing = false, listener, observe, prevented = false;
  const link = {dataset:{}};
  const share = {target:'_blank'};
  const context = {
    window: {prompt: (...args) => messages.push(args)},
    document: {
      body: {classList: {contains: name => name === 'preview-mode' ? loading : name === 'playing' && playing}},
      documentElement: {lang:'en'},
      addEventListener: (type, cb) => {if (type === 'click') listener = cb;},
      getElementById: id => id === 'update-app' ? link : id === 'share-songbook' ? share : null
    },
    MutationObserver: class {
      constructor(cb) { observe = cb; }
      observe() {}
    },
    fetch: async url => {
      assert.equal(url, 'blob:local');
      return {text: async () => '{"songs":[]}'};
    }
  };
  vm.runInNewContext(adapter, context);
  assert.deepEqual(messages, []);
  loading = false;
  observe();
  assert.equal(share.target, '_self');
  assert.equal(link.href, 'https://github.com/krystofkomanec/zpevnik-kk/releases/latest/download/zpevnik-kk.apk');
  playing = true;
  observe();
  observe();
  playing = false;
  observe();
  await listener({target:{closest: () => null}});
  assert.equal(messages.length, 4);
  await listener({
    target:{closest: () => ({href:'blob:local',download:'songbook-settings.json'})},
    preventDefault: () => {prevented = true;}
  });
  assert.equal(prevented, true);
  assert.deepEqual(messages, [
    ['kk-ready', ''], ['kk-play', '0'], ['kk-play', '1'], ['kk-play', '0'],
    ['kk-export:songbook-settings.json', '{"songs":[]}']
  ]);
});

test('the QR destination is an exact allowed external link on Android', () => {
  const match = page.match(/<a id="share-songbook" href="([^"]+)"/);
  assert.ok(match);
  const asset = 'releases/latest/download/zpevnik-kk.apk';
  assert.equal(match[1], 'https://krystofkomanec.github.io/zpevnik-kk/download.html');
  const policy = read('app/src/main/java/cz/zpevnikkk/songbook/LocalContent.java');
  assert.ok(policy.includes('url.equals("' + match[1] + '")'));
  assert.ok(policy.includes('url.equals(REPO + "' + asset + '")'));
  assert.ok(policy.includes('request.isForMainFrame() && request.hasGesture()'));
});

test('reports allow the single receiver and published issue links only', () => {
  const policy=read('app/src/main/java/cz/zpevnikkk/songbook/LocalContent.java');
  const receiver='https://krystofkomanec.cz/zpevnik/report.php';
  assert.ok(page.includes(receiver) && policy.includes('REPORTS = "'+receiver+'"'));
  assert.ok(policy.includes('REPORTS.equals(u.toString())') && policy.includes('+ REPORTS +'));
  assert.ok(policy.includes('"POST".equals(request.getMethod())'));
  assert.ok(policy.includes('issues/[1-9][0-9]*'));
  assert.ok(!page.includes('issues/new') && !policy.includes('issues/new'));
});
