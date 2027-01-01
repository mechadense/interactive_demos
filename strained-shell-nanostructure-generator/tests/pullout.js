/* Analysis 3 leaves out the most firmly held atoms and stops as soon as an atom is out of the race. Compared with pulling out every surface atom to the end:
   the lowest energy and all colours have to stay the same. Then: which analysis runs with which colours. */
'use strict';
const { open, run } = require('./browser.js');
run(async check => {
  const cases = [
    ['110', 'thin'],
    ['110', 'ratio3'],
    ['110', 'ratio3', 'dimer'],
    ['110', 'ratio3', 'radical'],
    ['111', 'gear', 'swap', 'Ge'],
    ['100', 'gear']
  ];
  await Promise.all(
    cases.map(async ([rod, name, patch = 'swap', crystal = 'C']) => {
      const { browser, page, errors } = await open();
      await page.evaluate(
        ([rod, name, patch, crystal]) => {
          document.querySelector(`[data-mat=${crystal}]`).click();
          openExample(rod, name);
          $('patch').value = patch;
          $('patch').dispatchEvent(new Event('change', { bubbles: true }));
        },
        [rod, name, patch, crystal]
      );
      await page.waitForTimeout(300);
      await page.waitForFunction(() => !/Relaxing/.test($('busy').textContent), null, { timeout: 60000 });
      await page.selectOption('#colour', 'out');
      await page.waitForFunction(() => pulled.of === sys, null, { timeout: 60000 });
      const { full, short, colours } = await page.evaluate(() => {
        const all = sys.atoms.map((a, i) => {
          const heavy = sys.around[i].filter(([j]) => sys.atoms[j].el !== 'H').length;
          if (a.el === 'H' || !heavy || heavy > 3) return null;
          const el = a.el;
          if (!M.looseEnds(sys, i)) a.el = 'left out'; // any other name lets the atom through
          const g = M.pullingSteps(sys, rel.X, i);
          let step;
          do step = g.next();
          while (!step.done);
          a.el = el;
          return step.value;
        });
        const least = l => Math.min(...l.filter(E => E !== null));
        return {
          full: least(all),
          short: least(pulled.list),
          colours: all.every((E, i) => String(outColour(E)) === String(outColour(pulled.list[i])))
        };
      });
      check(
        `${rod} ${name} ${crystal} ${patch}: same lowest energy and colours`,
        full === short && colours && !errors.length,
        `${full.toFixed(3)} ${short.toFixed(3)} eV ${errors.join()}`
      );
      await browser.close();
    })
  );
  // Only the analysis of the chosen colours runs, and the progress line says which.
  const { browser, page, errors } = await open('110-ratio3');
  await page.waitForTimeout(300);
  await page.waitForFunction(() => !/Relaxing/.test($('busy').textContent), null, { timeout: 60000 });
  for (const [colour, line, badge] of [
    ['lone', /^$/, /^Worst bond .*constant pull/],
    ['ang', /^$/, /^Bond angles/],
    ['out', /^Analysis 3: /, /^Loosest atom .*computing/],
    ['len', /^Analysis 2: /, /^Worst bond .*computing/]
  ]) {
    await page.selectOption('#colour', colour);
    await page.waitForTimeout(400);
    const [now, says] = await page.evaluate(() => [$('busy').textContent, $('badge').textContent]);
    check(`${colour}: progress line and badge`, line.test(now) && badge.test(says), `${now} | ${says}`);
  }
  check('no script errors', !errors.length, errors.join());
  await browser.close();
});
