const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const page = read('../index.html');
const adapter = read('app/src/main/platform.js');

test('offline page still provides the interfaces used by Android', () => {
  const { appBuild, version } = JSON.parse(read('../version.json'));
  assert.ok(page.includes(appBuild));
  assert.match(page, new RegExp('libraryVersion\\s*=\\s*' + version + '\\b'));
  assert.ok(page.includes("classList.toggle('playing'"));
  assert.ok(page.includes('id="update-app"'));
  assert.ok(page.includes('https://raw.githubusercontent.com/krystofkomanec/zpevnik-kk/main/'));
  assert.ok(page.includes('songbook-settings.json'));
});

test('screen stays awake only during play and JSON exports go to the picker', async () => {
  const messages = [];
  let playing = false, listener, observe, prevented = false;
  const link = {dataset:{}};
  const context = {
    window: {prompt: (...args) => messages.push(args)},
    document: {
      body: {classList: {contains: name => name === 'playing' && playing}},
      documentElement: {lang:'en'},
      addEventListener: (type, cb) => {if (type === 'click') listener = cb;},
      getElementById: id => id === 'update-app' ? link : null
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
  assert.equal(link.href, 'https://github.com/krystofkomanec/zpevnik-kk/releases');
  playing = true;
  observe();
  observe();
  playing = false;
  observe();
  await listener({target:{closest: () => null}});
  assert.equal(messages.length, 3);
  await listener({
    target:{closest: () => ({href:'blob:local',download:'songbook-settings.json'})},
    preventDefault: () => {prevented = true;}
  });
  assert.equal(prevented, true);
  assert.deepEqual(messages, [
    ['kk-play', '0'], ['kk-play', '1'], ['kk-play', '0'],
    ['kk-export:songbook-settings.json', '{"songs":[]}']
  ]);
});
