/* Every example, also with changed settings, is written to the small file format and read back. node tests/files.js [part parts], for example 0 3. */
'use strict';
const { open, run } = require('./browser.js');
const [part = 0, parts = 1] = process.argv.slice(2).map(Number);

run(async check => {
  const { browser, page, errors } = await open();
  const all = await page.evaluate(() => Object.keys(DIRNAME).flatMap(d => Object.keys(EXAMPLES[d]).map(k => [d, k])));
  // Everything that makes the part what it is. E: energy before relaxing.
  const look = () =>
    page.evaluate(() =>
      JSON.stringify({
        file: Design.write(designNow()),
        part: sys && [sys.atoms.length, sys.N, sys.h, +M.relax(sys, 0, 1).E.toFixed(3)],
        length: isSheet() && !tiers ? lengthNow : tiers?.list.map(t => t.length),
        relax: document.querySelector('[name=how]:checked')?.id,
        ends: [$('ends').checked, $('even').checked],
        second: pairWanted() && [$('pair').value, $('gap').value, $('teeth').value, $('cut').checked],
        rack: isSheet() && !tiers && $('rack').value && [$('rack').value, $('rackGap').value]
      })
    );
  const bad = [];
  let count = 0;
  for (const [i, [d, k]] of all.entries()) {
    if (i % parts !== part) continue;
    await page.evaluate(([d, k]) => openExample(d, k), [d, k]);
    await page.waitForTimeout(250);
    await page.evaluate(i => {
      $('ends').checked = i % 2 > 0;
      $('even').checked = i % 3 > 0;
      if (pairWanted()) $('gap').value = 0.7;
      if (pairWanted() === 'worm') $('teeth').value = 31;
      if (pairWanted() === 'nut') $('cut').checked = false;
      if ($('rack').value) $('rackGap').value = 1.1;
      if (tiers) tiers.solo = i % 2 > 0;
      else if (isSheet() && i % 4) extrude = { turns: 0, starts: 1, slices: 3 };
      update();
    }, i);
    await page.waitForTimeout(250);
    const before = await look();
    await page.evaluate(() => {
      openExample('100', 'thin');
      $('ends').checked = $('cut').checked = true;
      $('even').checked = false;
      $('gap').value = $('rackGap').value = 0;
      $('teeth').value = 24;
    });
    await page.waitForTimeout(100);
    await page.evaluate(t => showDesign(Design.read(t).one), JSON.parse(before).file);
    await page.waitForTimeout(300);
    const after = await look();
    count++;
    if (after !== before) {
      const [a, b] = [before, after].map(t => JSON.parse(t));
      bad.push(
        `${d} ${k}: ${Object.keys(a)
          .filter(q => JSON.stringify(a[q]) !== JSON.stringify(b[q]))
          .map(q => (q === 'file' ? q : `${q} ${a[q]} > ${b[q]}`))}`
      );
    }
  }
  check('all come back as they were', count > 0 && !bad.length, bad.join('\n') || count);
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
