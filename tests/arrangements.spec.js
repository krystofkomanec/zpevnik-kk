const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

async function open(page, title) {
  await page.route(/^https?:/, route => route.abort());
  await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
  await page.locator('#search').fill(title);
  await page.locator('#list .item').filter({hasText:title}).first().click();
  await expect(page.locator('#play')).toBeVisible();
}

test('Oasis keeps the disputed final progression and asks about its order', async ({page}) => {
  await open(page, 'Don’t Look Back in Anger');
  const row = page.locator('#score [data-source-line="84"]');
  await expect(row.locator('.ch')).toHaveText(['C','G','Am']);
  await row.locator('.check-mark').click();
  await expect(page.locator('#report-check')).toContainText('akordy i jejich pořadí');
});

test('Hurá! separates all three choruses from its instrumental breaks', async ({page}) => {
  await open(page, 'Hurá!');
  const blocks = page.locator('#score .stanza-block');
  const refrains = blocks.filter({has:page.locator('.section',{hasText:'Refrén'})});
  await expect(refrains).toHaveCount(3);
  for (const refrain of await refrains.all()) await expect(refrain.locator('.line')).toHaveCount(4);
  await expect(blocks.filter({has:page.locator('.section',{hasText:'Mezihra'})})).toHaveCount(2);
});

for (const [width, height] of [[390,844],[800,1280]]) {
  test.describe('reviewed scores at ' + width, () => {
    test.use({viewport:{width,height}});
    test('nearby long chord symbols leave syllables joined in Ukolébavka', async ({page}) => {
      await open(page, 'Ukolébavka');
      const row = page.locator('#score [data-source-line="21"]');
      const word = row.locator('.word').filter({has:page.locator('.ch').nth(1)}).last();
      for (const step of ['original','transposed','play']) {
        if (step === 'transposed') {
          await page.click('#song-settings-button');
          await page.click('#up');
        }
        if (step === 'play') await page.click('#play');
        await expect(word.locator('.ch')).toHaveCount(2);
        const metrics = await word.evaluate(node => {
          const badges = [...node.querySelectorAll('.ch')].map(e=>e.getBoundingClientRect());
          const syllables = [...node.querySelectorAll('.chunk')].map(e=>{
            const range = document.createRange();
            range.selectNodeContents(e.lastChild);
            return range.getBoundingClientRect();
          });
          return {space:syllables[1].left-syllables[0].right,
            overlap:badges[0].right-badges[1].left,offset:badges[0].top-badges[1].top};
        });
        expect(Math.abs(metrics.space)).toBeLessThan(1);
        expect(metrics.overlap).toBeLessThan(0);
        expect(Math.abs(metrics.offset)).toBeLessThan(1);
      }
    });
    test('God And Satan keeps the verse, chorus extension and vocal ending separate', async ({page}) => {
      await open(page, 'God And Satan');
      const score = page.locator('#score');
      // The first four outro lines are two copies of the same pair.
      const repeat = score.locator('.section').filter({hasText:'Outro'}).locator('.repeat-toggle');
      await expect(repeat).toHaveText('(2×)');
      await expect(score.locator('.ch')).toHaveCount(96);
      await expect(score.locator('.stanza-block').last().locator('.line')).toHaveCount(3);
      await repeat.click();
      for (const play of [false,true]) {
        if (play) await page.locator('#play').click();
        await expect(score.locator('.ch')).toHaveCount(103);
        await expect(score.locator('.check-mark')).toHaveCount(6);
        const sizes = await score.locator('.stanza-block').evaluateAll(blocks =>
          blocks.map(block => block.querySelectorAll('.line').length));
        // The last block includes the printed end cue.
        expect(sizes.slice(4)).toEqual([7,5,3,4,5,4,4,3]);
      }
    });

    for (const [title, endings] of [
      ['Stairway to Heaven', [[39,'D Am Em D C D'],[46,'D Am Em D C D'],[52,'C G Am C G Am'],[61,'G F G Am']]],
      // The Czech reader displays the original international B7 as H7.
      ['Nothing Else Matters', [[19,'G H7 Em C A'],[30,'G H7 Em C A']]]
    ]) {
      test(title + ' renders instrumental beats after the sung chords in PDF order', async ({page}) => {
        await open(page, title);
        for (const play of [false,true]) {
          if (play) await page.locator('#play').click();
          for (const [line, chords] of endings) {
            const row = page.locator('#score [data-source-line="' + (line - 1) + '"]');
            await expect(row.locator('.ch')).toHaveText(chords.split(' '));
          }
        }
      });
    }
  });
}
