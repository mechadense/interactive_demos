/* F, Cl, Br and I in place of H on the surface. node tests/halogens.js */
'use strict';
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  // Builds an example with this crystal and surface atom and waits until it is relaxed.
  const make = async (name, crystal, el, patch) => {
    await page.evaluate(
      ([k, c, e, p]) => {
        adds = structuredClone(Design.USUAL);
        openExample('110', k);
        setMaterial(c);
        for (const a of Object.keys(adds)) if (Design.takes(a, e)) adds[a].H = e;
        $('patch').value = p;
        update();
      },
      [name, crystal, el, patch]
    );
    await page.waitForTimeout(400);
    await page.waitForFunction(() => rel.done, null, { timeout: 60000 });
    return page.evaluate(() => {
      const n = {};
      for (const a of sys.atoms) n[names[a.el]] = (n[names[a.el]] || 0) + 1;
      return { n, most: Math.max(...M.measure(sys, rel.X).stretch), warn: $('warn').textContent, big: $('bigTip').hidden };
    });
  };
  for (const [crystal, el] of [
    ['Si', 'Cl'],
    ['Si', 'Br'],
    ['Si', 'I'],
    ['Ge', 'Cl'],
    ['Ge', 'Br'],
    ['Ge', 'I']
  ]) {
    const r = await make('thin', crystal, el, 'dimer');
    check(`${el} on ${crystal}`, r.n[el] > 0 && !r.n.H && r.most < 0.05 && r.big && !/No room/.test(r.warn), JSON.stringify(r));
  }
  const text = await page.textContent('#cOut');
  check('the slider names the distance of two I', /two I below 3\.3 Å/.test(text), text);
  const offered = c => page.$$eval(`[data-filler="${c} H"] option`, l => l.map(o => o.value).join());
  check('I for germanium', (await offered('Ge')) === 'H,F,Cl,Br,I');

  let r = await make('thin', 'C', 'Cl', 'dimer');
  check('Cl on diamond, with a warning', r.n.Cl > 0 && !r.big, JSON.stringify(r));
  check('no I for diamond', (await offered('C')) === 'H,F,Cl,Br', await offered('C'));
  r = await make('thin', 'SiC', 'I', 'dimer');
  check('silicon carbide: I on Si, H on C', r.n.I === r.n.Si && r.n.H === r.n.C, JSON.stringify(r));

  // Saving and opening. A file that asks for I on diamond gets H.
  const file = JSON.parse(await page.evaluate(() => Design.write(designNow())));
  check('the file needs version 4', file.needs === 4 && file.added.Si.H === 'I', JSON.stringify(file.added));
  const read = await page.evaluate(
    t => Design.read(t).one.added,
    JSON.stringify({ ...file, added: { C: { H: 'I' }, Si: { H: 'Br', N: 'P', O: 'S' } } })
  );
  check('read again', read.C.H === 'H' && read.Si.H === 'Br', JSON.stringify(read));
  const plain = await page.evaluate(
    () => Design.pack({ mat: 'Si', dir: '110', design: designNow().design, added: { Si: { H: 'F', N: 'P', O: 'S' } } }).needs
  );
  check('F alone needs version 3', plain === 3, plain);

  // No room: atoms that are pushed off are reported.
  await page.evaluate(() => {
    rel = { ...rel, X: rel.X.slice() };
    const b = sys.bonds.find(b => names[sys.atoms[b.j].el] === 'I');
    rel.X[3 * b.j] += 9;
    warn();
  });
  check('atoms pushed off are reported', /1 I was pushed off/.test(await page.textContent('#warn')), await page.textContent('#warn'));
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
