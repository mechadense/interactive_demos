/* The atoms that close the surface can be chosen: H or F for every crystal, P or As and S or Se for silicon and germanium. node tests/adds.js */
'use strict';
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open('rings');
  await page.selectOption('#colour', 'lone');
  // f runs in the page and changes something. Waits for the new part and gives its elements, by crystal and name.
  const after = async (f, arg) => {
    await page.evaluate(() => (window.before = sys));
    await page.evaluate(f, arg);
    await page.waitForFunction(() => sys && sys !== window.before);
    return page.evaluate(() => {
      const n = {};
      for (const a of sys.atoms) n[names[a.el]] = (n[names[a.el]] || 0) + 1;
      return n;
    });
  };
  const has = (n, list) =>
    Object.keys(n)
      .filter(e => e !== 'H')
      .sort()
      .join() === list;
  const choose = (what, el) =>
    after(
      ([what, el]) => {
        const s = document.querySelector(`[data-filler="${what}"]`);
        s.value = el;
        s.dispatchEvent(new Event('input', { bubbles: true }));
      },
      [what, el]
    );
  await after(() => openExample('110', 'ratio3'));
  const row = () => page.evaluate(() => [...document.querySelectorAll('[data-filler]')].map(e => e.dataset.filler + e.value).join());
  check('diamond chooses between H and F only', (await row()) === 'C HH', await row());
  let n = await after(() => setMaterial('Si') || update());
  const first = n;
  check('suggested for silicon', has(n, 'P,S,Si') && (await page.isVisible('#adds')), JSON.stringify(n));
  n = await choose('Si N', 'As');
  n = await choose('Si O', 'Se');
  check('chosen for silicon', has(n, 'As,Se,Si') && n.As === first.P && n.Se === first.S, JSON.stringify(n));
  check('the texts name them', /becomes As or Se/.test(await page.textContent('#patchSays')), await page.textContent('#patchSays'));
  for (const mode of ['fill', 'dimer']) {
    await after(m => {
      $('patch').value = m;
      update();
    }, mode);
    await page.waitForFunction(() => rel.done, null, { timeout: 40000 }); // pairs that tear get their S or Se while the part relaxes
    const made = await page.evaluate(() => [...new Set(sys.atoms.map(a => names[a.el]))].sort().join());
    check(
      `chosen for silicon, ${mode}`,
      (mode === 'dimer' ? ['As,H,Se,Si', 'H,Se,Si', 'H,Si'] : ['As,H,Se,Si', 'H,Se,Si']).includes(made),
      made
    );
  }
  n = await after(() => setMaterial('Ge') || (($('patch').value = 'swap') && update()));
  check('germanium keeps its own choice', has(n, 'As,Ge,Se'), JSON.stringify(n));

  // Saved and opened again. A tool from before this choice must say that the file is newer.
  n = await after(() => setMaterial('Si') || update());
  const file = await page.evaluate(() => Design.write(designNow()));
  check('silicon remembers its choice', has(n, 'As,Se,Si'), JSON.stringify(n));
  check(
    'the file holds the choice',
    JSON.parse(file).needs === 3 && JSON.parse(file).added.Si.N === 'As' && !JSON.parse(file).added.Ge,
    ''
  );
  n = await after(() => {
    adds = structuredClone(Design.USUAL);
    update();
  });
  check(
    'without a choice the file is as before',
    has(n, 'P,S,Si') && !(await page.evaluate(() => Design.write(designNow()))).includes('added')
  );
  n = await after(t => showDesign(Design.read(t).one), file);
  check('opened with the choice', has(n, 'As,Se,Si'), JSON.stringify(n));

  // Two crystals in one part, each with its own atoms.
  n = await after(() => {
    adds = structuredClone(Design.USUAL);
    openExample('110', 'ratio3');
  });
  await after(() => setMaterial('Si') || update());
  n = await after(() => {
    adds = { ...adds, Ge: { N: 'P', O: 'Se', H: 'H' } };
    for (const l of [lines, ...tiers.list.map(t => t.lines)]) if (l) l.mats = { in: l.in.map(() => 'Ge'), out: l.out.map(() => 'Ge') };
    update();
  });
  const mixed = await page.evaluate(() => {
    const seen = {};
    for (const a of sys.atoms)
      if (a.p && a.role !== 'C') {
        const c = M.layer(a.p, sys.lattices)?.mat || mat;
        (seen[c] ||= new Set()).add(names[a.el]);
      }
    return Object.entries(seen)
      .map(([c, s]) => c + ':' + [...s].sort().join())
      .sort()
      .join(' ');
  });
  check('each crystal has its own', /^Ge:P,Se Si:(P,)?S$/.test(mixed), mixed);
  const rows = (await row()).split(',').sort().join();
  check('one row for each crystal', rows === 'Ge HH,Ge NP,Ge OSe,Si HH,Si NP,Si OS', rows);

  // F instead of H. Only the atoms of the crystal itself carry F, and each crystal has its own choice.
  n = await after(() => {
    adds = { ...structuredClone(Design.USUAL), Ge: { N: 'P', O: 'Se', H: 'F' } };
    $('patch').value = 'dimer';
    update();
  });
  const tips = () =>
    page.evaluate(() => {
      const seen = new Set();
      for (const b of sys.bonds)
        for (const [t, a] of [
          [b.i, b.j],
          [b.j, b.i]
        ])
          if (M.isTip(sys.atoms[t].el)) seen.add(names[sys.atoms[a].el] + names[sys.atoms[t].el]);
      return [...seen].sort().join();
    });
  check('F on germanium, H on silicon', (await tips()) === 'GeF,SiH', await tips());
  await after(() => {
    adds = structuredClone(Design.USUAL);
    $('patch').value = 'dimer';
    openExample('110', 'ratio3');
  });
  await after(() => {
    $('patch').value = 'dimer';
    update();
  });
  await after(() => setMaterial('C') || update());
  const plain = await page.evaluate(() => sys.atoms.length);
  n = await choose('C H', 'F');
  check('F takes the place of every H', n.F > 0 && !n.H && (await page.evaluate(() => sys.atoms.length)) > 0.9 * plain, JSON.stringify(n));
  await page.waitForFunction(() => rel.done, null, { timeout: 60000 });
  const least = await page.evaluate(() => Math.min(...M.closeH(sys, rel.X, 9)));
  check('no two F end up on the same spot', least > 1.8, least);
  check(
    'the slider gives the van der Waals distance, the text the F that are bent aside',
    /two F below 2\.5 Å, 83 %/.test(await page.textContent('#cOut')) &&
      (await page.evaluate(
        () => M.tilted(sys, rel.X, 15).length > 20 && / F are bent aside by more than 15°/.test(document.body.textContent)
      ))
  );
  const withF = await page.evaluate(() => Design.write(designNow()));
  check('the file holds F', JSON.parse(withF).needs === 3 && JSON.parse(withF).added.C.H === 'F');
  await after(() => {
    adds = structuredClone(Design.USUAL);
    update();
  });
  n = await after(t => showDesign(Design.read(t).one), withF);
  check('opened with F', n.F > 0 && !n.H, JSON.stringify(n));

  // Drawn atoms stay, unless asked for.
  await after(() => {
    adds = structuredClone(Design.USUAL);
    openExample('110', 'gear');
  });
  await after(() => setMaterial('Si') || update());
  n = await choose('Si N', 'As');
  check('drawn atoms stay', n.P > 0 && !n.As && (await page.isVisible('#addDrawn')), JSON.stringify(n));
  n = await after(() => $('addDrawn').click());
  check('and change on request', !n.P && n.As > 0 && (await page.isHidden('#addDrawn')), JSON.stringify(n));
  n = await after(() => $('undo').click());
  check('which can be undone', n.P > 0 && !n.As, JSON.stringify(n));
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
