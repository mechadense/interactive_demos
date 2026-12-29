/* Gears whose lattices are different crystals.
   node crystals.js */
'use strict';
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  const rest = () => page.waitForTimeout(900);
  const pick = async (id, value) => {
    await page.selectOption(id, value);
    await rest();
  };
  const example = async name => {
    await page.evaluate(k => openExample(dir, k), name);
    await rest();
  };
  const energy = () => page.evaluate(() => rel.E / sys.atoms.length);
  const elements = () => page.evaluate(() => [...new Set(sys.atoms.map(a => names[a.el]))].sort().join());
  const moved = () => page.evaluate(() => [0, -1].map(i => (fiberAt(i), fibers.all[i].moved)));
  await page.click('[data-cell="steps 110"]');
  await example('step');
  const pure = {};
  for (const m of ['Si', 'C']) {
    await page.click(`[data-mat="${m}"]`);
    await rest();
    pure[m] = await energy();
  }
  // The same silicon gear, once as silicon and once as "silicon in a drawing whose first lattice was diamond".
  await pick('[data-crystal="-1"]', 'Si');
  await pick('[data-crystal="0"]', 'Si');
  check('two silicon lattices are a silicon gear', Math.abs((await energy()) / pure.Si - 1) < 1e-3, `${await energy()} ${pure.Si}`);
  await pick('[data-crystal="0"]', 'C');
  check('each lattice has its own surface atoms', /N/.test(await elements()) && /P/.test(await elements()), await elements());
  const text = () => page.evaluate(() => [mat, crystalOf(-1), crystalOf(1), lines.in.length, lines.want.out].join());
  await pick('#primary', '-1');
  check('another primary lattice takes its crystal along', (await text()).startsWith('Si,Si,C'), await text());
  await page.click('#undo');
  await rest();
  check('undo brings the crystals back', (await text()).startsWith('C,Si'), await text());
  check('far apart crystals are reported', /Design limit/.test(await page.textContent('#stepInfo')));

  // Another crystal and back leaves the drawing as it was.
  await example('step');
  const drawn = () => page.evaluate(() => JSON.stringify([...sites].map(([k, v]) => k + v.el).sort()));
  const before = await drawn();
  await pick('[data-crystal="-1"]', 'Ge');
  check('converted atoms are listed', /N became As/.test(await page.textContent('#turnedOne')), await page.textContent('#turnedOne'));
  await pick('[data-crystal="-1"]', 'C');
  check('another crystal and back loses nothing', (await drawn()) === before);
  // A second kind of three-bonded atom: it stays P, so N and P of diamond end up the same.
  await page.evaluate(() => {
    const v = [...sites.values()].find(v => v.el === 'N' && latticeAt(v.p) === 0 && inStripe(v.p));
    sites.set(v.p.join(), { ...v, el: 'M' });
    changed();
  });
  await rest();
  const withP = await drawn();
  await page.click('[data-mat="Si"]');
  await rest();
  check(
    'P stays P, and the loss is told',
    /N became P.*P stayed P.*Undo/.test(await page.textContent('#turned')),
    await page.textContent('#turned')
  );
  await page.click('[data-mat="C"]');
  await rest();
  check('changing back does not restore it', (await drawn()) !== withP);
  await page.click('#undo');
  await rest();
  await page.click('#undo');
  await rest();
  check('undo does', (await drawn()) === withP && (await page.evaluate(() => mat)) === 'C');
  await example('mixed');
  // The brush draws in one lattice at a time.
  const buttons = () => page.evaluate(() => active + $('elements').textContent.slice(0, 4)),
    size = await page.evaluate(() => sites.size);
  const click = async () => {
    await page.locator('#sketch').scrollIntoViewIfNeeded();
    // on an atom in the silicon part
    const [x, y] = await page.evaluate(() => {
      const c = $('sketch').getBoundingClientRect(),
        z = (Math.min(c.width, c.height) / 2 - 46) / view,
        p = FIELD.find(p => p.k === '0,0,-4');
      return [c.left + c.width / 2 + (p.g[0] * M.U - pan[0]) * z, c.top + c.height / 2 - (p.g[1] * M.U - pan[1]) * z];
    });
    await page.mouse.click(x, y);
    await rest();
  };
  const outside = await buttons();
  await click();
  check('a click into the other crystal switches to it', outside === '0GeAs' && (await buttons()) === '-1SiPS', await buttons());
  check('and draws nothing yet', (await page.evaluate(() => sites.size)) === size);
  await click();
  check('the next one draws', (await page.evaluate(() => sites.size)) === size - 1);
  await page.click('#undo');
  await rest();
  const both = await energy();
  check(
    'both fibers are near their own place',
    (await moved()).every(v => Math.abs(v) < 1),
    String(await moved())
  );
  check('no fiber outside', !/Bad design|Design limit/.test(await page.textContent('#stepInfo')));
  // Saved and loaded again.
  const same = await page.evaluate(async () => {
    const say = () => [mat, crystalOf(-1), lines.lost.in[0], $('relaxedInfo').textContent.split('Weakest')[0]].join('|'),
      was = say(),
      t = Design.write(designNow());
    load('step');
    update();
    showDesign(Design.read(t).one);
    await new Promise(r => setTimeout(r, 500));
    return [was, say()];
  });
  check('save and load', same[0] === same[1], same.join('\n'));
  await example('mixed');
  await pick('[data-crystal="0"]', 'Si');
  check('germanium outside takes strain away', both < 0.9 * (await energy()), `${both} ${await energy()}`);

  await example('foil');
  await page.waitForFunction(() => rel.done && !easeOn, null, { timeout: 40000 });
  const thin = await page.evaluate(() => Math.max(...M.measure(sys, rel.X).stretch));
  check('two slices of silicon on diamond hold', thin < 0.08, String(thin));
  await page.click('#slice');
  await rest();
  check('endless they do not', (await page.evaluate(() => Math.max(...M.measure(sys, rel.X).stretch))) > 0.1);
  await page.click('#finite');
  await rest();
  await example('mixed');
  await page.click('#finite');
  await rest();
  check('a long part gets a length that can be computed', await page.evaluate(() => !!sys?.block && $('noRing').hidden));
  check(
    'side view of the free ends',
    /Å|almost straight|too short/.test(await page.textContent('#endsNote')),
    await page.textContent('#endsNote')
  );
  check('finite part', await page.evaluate(() => !!sys.block && tiers.list.length === 1));
  await page.click('[data-mat="C"]');
  await example('mixed');
  await example('step');
  check('the next example has the crystal from before', (await text()).startsWith('C,C'), await text());
  await example('twist');
  await pick('[data-crystal="0"]', 'Ge');
  await pick('[data-crystal="-1"]', 'Si');
  check('slanted teeth', await page.evaluate(() => rel.done && Math.max(...M.measure(sys, rel.X).stretch) < 0.12));
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
