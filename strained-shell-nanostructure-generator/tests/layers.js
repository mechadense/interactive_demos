/* Layers along the extrusion: examples, lengths, order, straight cuts, saving. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  const text = id => page.evaluate(i => document.getElementById(i).textContent, id);
  // Waits until the picture has caught up and the relaxation has ended.
  const ready = async () => {
    await page.waitForTimeout(150);
    await page.waitForFunction(() => !/Relaxing/.test(document.getElementById('busy').textContent), null, { timeout: 60000 });
    return `${await page.evaluate(() => (tiers ? tiers.list.map(t => t.length + (t.length > 1 ? ' crystal slices' : '')).join(', ') : 'no layers'))} | ${await text('note')} | ${(await text('relaxedInfo')).split('Bond angles')[0]}`;
  };
  const good = t => /layers, ends included/.test(t) && !/clashes stay|Not fully|NaN/.test(t);
  const load = async name => {
    await page.click('[data-cell="rod 110"]');
    await page.selectOption('#preset', name);
    return ready();
  };
  const hub = await load('hub');
  check('straight gear with a hub', good(hub), hub);
  await page.click('[data-tier="1"]');
  check('opening a layer keeps the part', (await ready()).split('|')[1] === hub.split('|')[1]);
  await page.fill('[name=slices1]', '10');
  await page.press('[name=slices1]', 'Tab');
  const longer = await ready();
  check('longer hub', good(longer) && longer !== hub && /10 crystal slices/.test(longer), longer);
  await page.click('[data-move="-1"][data-of="1"]');
  const turned = await ready();
  check('hub on the other side', good(turned) && /^10 crystal slices/.test(turned), turned);

  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ring-')), 'drawing.json');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#saveDesign')]);
  await download.saveAs(file);

  await page.click('[data-drop="0"]');
  await ready();
  check('one layer left is an endless gear', !(await page.$('#tiers table')) && /per crystal slice/.test(await text('note')));
  await page.click('[data-cell="rod 111"]');
  await page.setInputFiles('#designFile', file);
  const again = await ready();
  // The relaxation works in slices of time, so the last digit can differ.
  const parts = t => t.split('Bond stretch'),
    numbers = t => [...parts(t)[1].matchAll(/[\d.]+/g)].map(Number);
  check(
    'save and load',
    parts(again)[0] === parts(turned)[0] && numbers(again).every((v, i) => Math.abs(v - numbers(turned)[i]) < 0.2),
    again
  );

  // The flat version of a part with layers.
  await load('hub');
  await page.click('[data-what="both"]');
  await page.waitForFunction(() => straight?.done, null, { timeout: 60000 }).catch(() => {});
  const flat = await page.evaluate(() => ({
    done: straight?.done,
    block: !!straight?.S.block,
    most: Math.max(...scenes.flat.m.stretch),
    least: straight.E < rel.E
  }));
  check('flat version with layers', flat.done && flat.block && flat.most < 0.08 && flat.least, JSON.stringify(flat));
  await page.click('[data-what="ring"]');

  // Adding on either side, and an empty layer.
  await load('hub');
  const sizes = () => page.evaluate(() => tiers.list.map((_, i) => drawingOf(i).size).join() + ' open ' + tiers.at);
  const two = await sizes();
  await page.click('[data-add="0"][data-of="0"]');
  await ready();
  const below = await sizes();
  check('copy below', below.split(' ')[0].split(',').length === 3 && below.endsWith('open 0'), below);
  await page.click('[data-tier="2"]');
  await ready();
  await page.click('[data-add="1"][data-of="2"]');
  await ready();
  const above = await sizes();
  check('copy above', above.split(' ')[0].split(',').length === 4 && above.endsWith('open 3'), above);
  await page.click('#walkDown');
  await ready();
  check('walking through the layers', (await sizes()).endsWith('open 2') && (await text('walkAt')) === '3 of 4');
  await page.click('#walkUp');
  await ready();
  await page.click('#live');
  check('manual mode changes no drawing', (await sizes()) === above);
  await page.click('#live');
  await page.click('#clear');
  const bare = await ready();
  check('an empty layer is left out', good(bare) && /in 3 layers/.test(bare), bare);
  check('its row says so', /empty/.test(await text('tiers')));
  await page.click('#undo');
  await ready();
  check('undo after Clear', (await sizes()) === above, two);
  const places = () => page.evaluate(() => ['undo', 'redo', 'clear'].map(i => JSON.stringify($(i).getBoundingClientRect())).join());
  const before = await places();
  await page.click('#live');
  check('buttons stay in place', (await places()) === before);
  await page.click('#live');

  // Quick look at one layer alone, as if it went on forever.
  await load('hub');
  const whole = await page.evaluate(() => sys.atoms.length);
  await page.click('#slice');
  await ready();
  const one = await page.evaluate(() => [sys.atoms.length, !!sys.block, tiers.list.length]);
  check('several layers, only the open one', one[0] < whole / 4 && !one[1] && one[2] === 2, one.join());
  await page.click('#finite');
  await ready();
  check('and back to the whole part', (await page.evaluate(() => sys.atoms.length)) === whole);

  const small = await load('small');
  check('small gear with a long hub', good(small), small);
  const sticking = () =>
    page.evaluate(() => {
      const H = new Set(sys.bonds.flatMap(b => (sys.atoms[b.j].el === 'H' ? [b.i] : [])));
      return [...H].filter(i => 'NMV'.includes(sys.atoms[i].el)).length + ' of ' + sys.trimmed;
    });
  check('O instead of NH where a flank is cut', (await sticking()) === '0 of 6', await sticking());

  // H atoms on painted germanium stay, but never on top of each other.
  await load('hub');
  const close = await page.evaluate(() => {
    for (const [k, v] of sites) if (v.p.join() === '0 0 4'.split(' ').join() || v.p.join() === '2 2 4') sites.delete(k);
    sites.set('1,1,5', { p: [1, 1, 5], el: 'Y' });
    update();
    const X = rel.X;
    let least = 9;
    for (const [i, j, id] of sys.hh)
      if (id === sys.ids[0]) least = Math.min(least, Math.hypot(...[0, 1, 2].map(d => X[3 * i + d] - X[3 * j + d])));
    return [least, sys.clashing, $('note').textContent];
  });
  check('H atoms keep apart', close[0] > 0.7, close.join(' | '));

  const both = await load('hub45');
  check('45° gear with two hubs', good(both), both);
  await page.click('[data-cut="1"]');
  const stepped = await ready();
  check('one step without straight cut', stepped !== both && /layers, ends/.test(stepped), stepped);
  await page.click('[data-out][aria-pressed=false][title*="[0 0 −1]"]');
  const down = await ready();
  check('turned to the opposite direction', /layers, ends/.test(down), down);

  await page.click('[data-cell="steps 110"]');
  const deep = await ready();
  if (!(await page.$('#tiers table'))) await page.click('[data-add="1"]');
  const nested = await ready();
  check('two lattices with layers', /layers, ends/.test(nested) && !/NaN/.test(nested), deep + nested);
  await page.selectOption('#preset', 'thread');
  await ready();
  await page.click('[data-add="1"]');
  await ready();
  check('screws say that they cannot have layers', /at least three starts/.test(await text('note')));
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
