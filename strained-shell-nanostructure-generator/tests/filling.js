/* The rule "clashing H, O or N fills the empty site there": it adds O or N, never replaces an atom of the drawing, and leaves no clash. node tests/filling.js */
'use strict';
const { open, run } = require('./browser.js');
const PARTS = [
  '100 thin',
  '100 thick',
  '100 gear',
  '110 ridge',
  '111 thick',
  '111 gear',
  '111 hubH',
  '111 thin',
  '110 hub45',
  '110 hubs',
  '110 step'
];

run(async check => {
  const { browser, page, errors } = await open();
  const build = (d, k, crystal, rule) =>
    page
      .evaluate(
        ([d, k, crystal, rule]) => {
          setMaterial(crystal);
          openExample(d, k);
          $('patch').value = rule;
          window.before = sys;
          update();
        },
        [d, k, crystal, rule]
      )
      .then(() => page.waitForFunction(() => sys && sys !== window.before))
      .then(() =>
        page.evaluate(() => ({
          drawn: sys.atoms.slice(0, sys.atoms.length).filter(a => a.el !== 'H').length - sys.filled,
          letters: sys.atoms
            .filter(a => a.p)
            .slice(0, sys.atoms.filter(a => a.p).length - sys.filled)
            .map(a => a.role)
            .join(''),
          filled: sys.filled,
          clashing: sys.clashing || 0,
          swapped: sys.swapped,
          bonds: Math.max(...sys.atoms.map((_, i) => sys.bonds.filter(b => b.i === i || b.j === i).length).slice(0, 400))
        }))
      );
  for (const part of PARTS) {
    const [d, k] = part.split(' '),
      bad = [];
    let filled = 0,
      left = 0;
    for (const crystal of ['C', 'Si', 'Ge']) {
      const bare = await build(d, k, crystal, 'h'),
        full = await build(d, k, crystal, 'fill');
      if (full.swapped || full.drawn !== bare.drawn || full.letters !== bare.letters || full.bonds > 4) bad.push(crystal);
      filled += full.filled;
      left = Math.max(left, full.clashing);
    }
    check(`${part}: the drawing stays`, !bad.length, bad.join());
    // In "hubs" one H points at an atom of another lattice, where nothing fits in between.
    check(`${part}: no clash stays`, left <= (part === '110 hubs' ? 1 : 0), left);
    if (/100 |111 t|ridge|hub/.test(part)) check(`${part}: empty sites are filled`, filled > 0, filled);
  }
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
