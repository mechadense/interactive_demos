/* Cubic silicon carbide: C and Si in turns, each site with its own surface atoms. node tests/carbide.js */
'use strict';
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  const ready = async () => {
    await page.waitForTimeout(300);
    await page.waitForFunction(() => rel.done, null, { timeout: 60000 });
  };
  const load = async (rod, name) => {
    await page.evaluate(([d, k]) => openExample(d, k), [rod, name]);
    await ready();
    if ((await page.evaluate(() => mat)) !== 'SiC') await page.click('[data-mat="SiC"]');
    await ready();
  };
  // Bonds by element, how many, and the largest stretch.
  const bonds = () =>
    page.evaluate(() => {
      const list = {};
      for (const b of sys.bonds) {
        const k = [b.i, b.j].map(i => names[sys.atoms[i].el]).sort();
        list[k.join('')] = (list[k.join('')] || 0) + 1;
      }
      return { ...list, most: Math.max(...M.measure(sys, rel.X).stretch) };
    });
  for (const [rod, name] of [
    ['110', 'gear'],
    ['110', 'thread'],
    ['100', 'gear'],
    ['111', 'gear'],
    ['110', 'high2']
  ]) {
    await load(rod, name);
    const b = await bonds();
    check(`${rod} ${name}: no C next to C and no Si next to Si`, b.CSi > 0 && !b.CC && !b.SiSi, JSON.stringify(b));
    check(
      `${rod} ${name}: P and S on Si sites, N and O on C sites`,
      !b.CN && !b.CO && !b.PSi && !b.SSi && b.most < 0.08,
      JSON.stringify(b)
    );
  }
  // Where two atoms share an empty site, they are of the same kind.
  await load('110', 'crown');
  const pairs = await page.evaluate(() => sys.bonds.filter(b => b.dimer).map(b => [b.i, b.j].map(i => names[sys.atoms[i].el]).join('')));
  check(
    'pairs in place of clashing H',
    pairs.includes('CC') && pairs.includes('SiSi') && !pairs.some(p => /^(CSi|SiC)$/.test(p)),
    pairs.length
  );

  // Saving and opening.
  await load('110', 'gear');
  const before = await page.evaluate(() => rel.E);
  const file = await page.evaluate(() => Design.write(designNow()));
  check('the file says that it needs version 4', JSON.parse(file).needs === 4 && JSON.parse(file).crystal === 'SiC');
  await page.click('[data-mat="C"]');
  await ready();
  const plain = await page.evaluate(() => Design.write(designNow()));
  check('a diamond part does not', JSON.parse(plain).needs === undefined);
  await page.evaluate(t => showDesign(Design.read(t).one), file);
  await ready();
  const after = await page.evaluate(() => rel.E);
  check('opened again', Math.abs(after - before) < 1e-3, `${before} ${after}`);

  // To silicon and back: the drawing stays the same.
  const drawn = () =>
    page.evaluate(() =>
      [...sites]
        .map(([k, v]) => k + v.el)
        .sort()
        .join(' ')
    );
  const first = await drawn();
  await page.click('[data-mat="Si"]');
  await ready();
  await page.click('[data-mat="SiC"]');
  await ready();
  check('the drawing survives a change of crystal', (await drawn()) === first);
  // As one of two crystals.
  await page.evaluate(() => openExample('110', 'high2'));
  await ready();
  await page.evaluate(() => {
    lines.mats = { in: lines.in.map(() => 'SiC'), out: lines.out.map(() => 'SiC') };
    update();
  });
  await ready();
  const mixed = await page.evaluate(() => [sys.carbide, JSON.parse(Design.write(designNow())).needs].join());
  check('silicon carbide inside a diamond gear', mixed === 'true,4', mixed);
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
