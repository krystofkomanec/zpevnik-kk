// Run from a built checkout after installing Playwright and its Chromium binary.
// This makes no changes to the HTML or to a user's saved reader settings.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');

const root = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] || path.join(root, 'test-results/arrangement-layout'));
const library = JSON.parse(fs.readFileSync(path.join(root, 'library.json'), 'utf8'));
const original = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const anchor = 'personal.load().then(function(){';
assert.equal(original.split(anchor).length, 2, 'Reader initialization changed. Update the layout probe.');
const html = original.replace(anchor, () => '(' + install.toString() + ')();' + anchor);

// Install inside the bundled reader closure. Use the actual play-mode renderer
// and paginator, synchronously measuring each song after its DOM is populated.
function install() {
  window.audit = {
    enter() {
      showLibrary(false);
      playMode(true);
      return songs.map(s => [s.id, s.file, s.cho]);
    },
    show(song) {
      current = song;
      loadSongSettings();
      render();
      if (window.expandAllRepeats) {
        for (const toggle of document.querySelectorAll('#score .repeat-toggle[aria-expanded="false"]')) toggle.click();
      }
      if (layoutFrame) cancelAnimationFrame(layoutFrame);
      measurePages();
      return pages;
    }
  };
}

function measure(start) {
  return songs.slice(start, start + 20).map(song => {
    const pages = window.audit.show(song);
    const area = document.querySelector('#score');
    const frame = area.getBoundingClientRect();
    const unit = parseFloat(getComputedStyle(area).fontSize) * 0.6;
    const origin = frame.top - area.scrollTop;
    const source = song.cho.split('\n');
    const gaps = [], collisions = [], splits = [], clipped = [], lost = [], vertical = [];
    const lines = [...area.querySelectorAll('.line')];
    if (!pages.length || !lines.length) throw Error('Empty score for ' + song.file);
    const marks = [...area.querySelectorAll('.check-mark')];
    assertMarkers();
    function assertMarkers() {
      // Every reviewed source row is reachable, with one marker per equivalent set.
      const reviewed = [...area.querySelectorAll('[data-source-line]')].filter(row => row.reviewCodes);
      const groups = new Set(reviewed.map(row => row.checkPeers));
      if (reviewed.length !== Object.keys(song.review || {}).length || marks.length !== groups.size ||
          [...groups].some(group => !group[0].querySelector('.check-mark'))) {
        throw Error('Missing review row or grouped prompt in ' + song.file);
      }
      for (const mark of marks) {
        const r = mark.getBoundingClientRect();
        if (r.width < 18 || r.left < frame.left - 1 || r.right > mark.parentElement.getBoundingClientRect().left + 1) {
          throw Error('Check marker outside gutter for ' + song.file);
        }
      }
    }
    let lastY = null;
    for (const line of lines) {
      const n = Number(line.dataset.sourceLine) + 1;
      const boxes = [];
      const lr = line.getBoundingClientRect();
      if (lastY !== null && lr.top - lastY > unit * 10) vertical.push([n, Math.round(lr.top - lastY)]);
      lastY = lr.bottom;
      function checkBounds(rect) {
        if (rect.right > frame.right + 1 || rect.left < frame.left - 1) clipped.push(n);
        if (pages.slice(1).some(q => q.start > rect.top - origin + 1 && q.start < rect.bottom - origin - 1)) {
          splits.push(n);
        }
      }
      for (const badge of line.querySelectorAll('.ch')) {
        const rect = badge.getBoundingClientRect();
        checkBounds(rect);
        if (boxes.some(b => Math.abs(b.top - rect.top) < 2 && b.right > rect.left + 1)) collisions.push(n);
        boxes.push(rect);
      }
      // A mismatch may be a non-musical annotation. Exclude printed repeat counts.
      const expected = (source[n - 1].match(/\[(?!\*\d+×\])[^\]]+\]/g) || []).length;
      if (expected !== boxes.length) lost.push([n, expected, boxes.length]);

      const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let t, prev = null, largest = 0, where = '';
      while ((t = walk.nextNode())) {
        if (t.parentElement.closest('.ch') || !t.textContent.replace(/[\s\u200b]/g, '')) continue;
        range.selectNodeContents(t);
        const word = t.parentElement.closest('.word');
        for (const rect of range.getClientRects()) {
          checkBounds(rect);
          if (prev && Math.abs(rect.bottom - prev.bottom) < 2) {
            const distance = (rect.left - prev.right) / unit;
            const inside = word && word === prev.word;
            if (inside && distance >= 3.9) throw Error('Gap inside a word in ' + song.file + ':' + n);
            if (distance > largest) {
              largest = distance;
              where = inside ? 'within' : 'between';
            }
          }
          prev = { right: rect.right, bottom: rect.bottom, word };
        }
      }
      if (largest >= 3.9) gaps.push([n, +largest.toFixed(1), where]);
    }
    const blank = pages.slice(0, -1).map(x => area.clientHeight - (x.end - x.start));
    return {
      repeats: area.querySelectorAll('.repeat-toggle').length,
      file: song.file, id: song.id, markers: marks.length, lines: lines.length, pages: pages.length, gaps,
      collisions: [...new Set(collisions)], splits: [...new Set(splits)], clipped: [...new Set(clipped)],
      lost, vertical, maxBlank: Math.round(Math.max(0, ...blank)), overflow: area.scrollWidth - area.clientWidth
    };
  });
}

async function run() {
  fs.mkdirSync(output, { recursive: true });
  const failures = [];
  const browser = await chromium.launch();
  try {
    for (const [width, height] of [[800, 1280], [390, 844]]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', route => route.request().isNavigationRequest()
        ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : route.abort());
      await page.goto('https://appassets.androidplatform.net/index.html');
      await page.waitForSelector('#list .item', { timeout: 5000 });
      await page.evaluate(flag => {window.expandAllRepeats = flag}, process.env.KK_EXPAND_REPEATS === '1');
      const actual = await page.evaluate(() => window.audit.enter());
      const expected = new Map(library.songs.map(s => [s.id, s]));
      assert.equal(expected.size, library.songs.length, 'Duplicate arrangement IDs');
      assert.equal(actual.length, expected.size);
      for (const [id, file, cho] of actual) {
        const match = expected.get(id);
        assert(match && match.file === file && match.cho === cho, 'Rebuild HTML and library for ' + file);
        expected.delete(id);
      }
      const data = [];
      for (let i = 0; i < actual.length; i += 20) data.push(...await page.evaluate(measure, i));
      assert.equal(data.length, actual.length);
      assert.deepEqual(errors, []);
      const file = path.join(output, 'layout' + width + '.json');
      fs.writeFileSync(file, JSON.stringify(data));
      for (const song of data) {
        for (const key of ['lost', 'collisions', 'clipped', 'splits']) {
          if (song[key].length) failures.push([width, song.file, key, song[key]]);
        }
        if (song.overflow > 1) failures.push([width, song.file, 'overflow', song.overflow]);
      }
      const total = field => data.reduce((n, d) => n + (d[field].length ?? d[field]), 0);
      console.log(width, data.length, 'songs,', total('pages'), 'pages,', total('lost'), 'marker mismatches,',
        total('collisions'), 'box overlaps,', total('clipped'), 'clipped lines,', total('splits'), 'page cuts.', file);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  assert.equal(failures.length, 0, 'Layout regressions: ' + JSON.stringify(failures.slice(0, 20)));
}

run().catch(err => { console.error(err); process.exitCode = 1; });
