/* Bonds across a transition line at every place where the slices of both lattices line up.
   node tests/spots.js */
'use strict';
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  const ready = async () => {
    await page.waitForTimeout(150);
    await page.waitForFunction(() => !/Relaxing/.test(document.getElementById('busy').textContent), null, { timeout: 60000 });
  };
  await page.click('[data-cell="rod 110"]');
  // Every bond must be found from both atoms, and the places must be as many as slices are lost. shift: slices along the rod from tooth to tooth.
  for (const [lost, shift, places] of [
    [1, 0, 1],
    [1, 5, 1],
    [2, 0, 2],
    [2, 3, 1],
    [2, 4, 2],
    [3, 0, 3],
    [-2, 0, 2],
    [-4, 0, 4]
  ]) {
    const [bad, found, bonds] = await page.evaluate(
      ([lost, shift]) => {
        const out = M.OUT[0],
          { vec, step } = M.stripe([], out, 12, -6),
          line = -12.5 * M.columns([0, 0, 0], 12).reduce((m, p) => Math.min(m, Math.abs(dot(p, out)) || m), 99);
        M.withSecond(vec, step, out, [{ index: -1, line, lost, along: shift }]);
        const key = (q, id) => [q.join(), id].join('/'),
          sites = [...new Map(M.columns([0, 0, 0], 40).map(p => [M.home(p, vec).q.join(), M.home(p, vec).q])).values()],
          turns = new Set();
        let bad = 0,
          bonds = 0;
        for (const p of sites)
          for (const n of M.around(p, vec)) {
            if (n.off || M.layer(p, vec) === M.layer(n.n, vec)) continue;
            bonds++;
            const b = n.to || n.n,
              turn = Math.round(M.layer(p, vec) ? 0 : (dot(b, step) - dot(n.n, step)) / dot(step, step));
            if (!M.layer(p, vec)) turns.add(((turn % lost) + lost) % lost);
            if (!M.around(n.q, vec).some(m => !m.off && key(m.q, m.id) === key(p, M.back(n.id)))) bad++;
          }
        return [bad, turns.size, bonds];
      },
      [lost, shift]
    );
    check(
      `${lost} slices lost, shift ${shift}: ${places} places`,
      !bad && bonds > 0 && found === places,
      `${bad} of ${bonds} bonds found from one side only, ${found} places`
    );
  }

  // The example with a second pillar on the border of the stripe.
  const most = async name => {
    await page.evaluate(k => openExample(dir, k), name);
    await ready();
    return page.evaluate(() => {
      const side = i => M.layer(sys.atoms[i].p, part.vec)?.index || 0,
        two = sys.bonds.filter(b => sys.atoms[b.i].p && sys.atoms[b.j].p && side(b.i) !== side(b.j));
      return { across: two.length, stretch: Math.max(...M.measure(sys, rel.X).stretch), done: rel.done, loose: !!sys.loose };
    });
  };
  const one = await most('step'),
    two = await most('pillars');
  check('second pillar, twice as many bonds across the line', two.across === 2 * one.across, `${one.across} and ${two.across}`);
  check(
    'and no more stretch',
    two.done && !two.loose && two.stretch < one.stretch + 0.005,
    `${one.stretch.toFixed(3)} and ${two.stretch.toFixed(3)}`
  );
  await page.fill('#exSlices', '4');
  await page.dispatchEvent('#exSlices', 'change');
  await page.click('#finite');
  await ready();
  const ends = await page.evaluate(() => ({ pieces: sys.pieces, block: !!sys.block, stretch: Math.max(...M.measure(sys, rel.X).stretch) }));
  check('with ends', ends.block && ends.pieces === 1 && ends.stretch < 0.08, JSON.stringify(ends));
  await page.evaluate(() => openExample(dir, 'foils'));
  await ready();
  const four = await page.evaluate(() => ({ pieces: sys.pieces, done: rel.done, stretch: Math.max(...M.measure(sys, rel.X).stretch) }));
  check('silicon on diamond, four pillars', four.pieces === 1 && four.done && four.stretch < 0.035, JSON.stringify(four));
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
