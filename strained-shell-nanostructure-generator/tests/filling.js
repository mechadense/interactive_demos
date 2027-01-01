/* The rule "clashing H, O or N fills the empty site there": it adds O or N, never replaces an atom of the drawing, and leaves no clash. node tests/filling.js [part parts], for example 0 4 */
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
          // 'h' leaves every clash as it is. The page no longer offers this, here it is the part to compare with.
          if (rule === 'h' && !$('patch').querySelector('[value=h]')) $('patch').add(new Option('h'));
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
          clashes: sys.clashes,
          dimers: sys.dimers || 0,
          twice: Math.max(0, ...sys.atoms.map((_, i) => sys.bonds.filter(b => b.dimer && (b.i === i || b.j === i)).length)),
          tight: rel.done ? M.closeH(sys, rel.X, 1.7).length : 0,
          radicals: sys.radicals || 0,
          hydrogens: sys.atoms.filter(a => a.el === 'H').length,
          swapped: sys.swapped,
          bonds: Math.max(...sys.atoms.map((_, i) => sys.bonds.filter(b => b.i === i || b.j === i).length).slice(0, 400))
        }))
      );
  const [at, of] = [process.argv[2] || 0, process.argv[3] || 1].map(Number);
  for (const part of PARTS.filter((_, i) => i % of === at)) {
    const [d, k] = part.split(' '),
      bad = [];
    let filled = 0,
      left = 0;
    for (const crystal of ['C', 'Si', 'Ge']) {
      const bare = await build(d, k, crystal, 'h'),
        full = await build(d, k, crystal, 'fill');
      if (full.swapped || full.drawn !== bare.drawn || full.letters !== bare.letters || full.bonds > 4) bad.push(crystal);
      // The two rules with H only: two H less for each dimer, one less for each radical, and no other change.
      const pairs = await build(d, k, crystal, 'dimer'),
        open = await build(d, k, crystal, 'radical'),
        most = await build(d, k, crystal, 'swap');
      for (const [one, gone] of [
        [pairs, 2 * pairs.dimers],
        [open, open.radicals]
      ])
        if (one.letters !== bare.letters || one.filled || one.swapped || one.bonds > 4 || one.hydrogens !== bare.hydrogens - gone)
          bad.push(crystal + ' H');
      if (pairs.twice > 1 || pairs.tight) bad.push(crystal + ' dimer');
      if (open.clashing || (bare.clashes && !open.radicals) || most.clashing || most.filled) bad.push(crystal + ' clash');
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
