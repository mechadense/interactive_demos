/* Layers with different transition lines. Part 1: bonds, gaps, primary lattice, undo, saving. Part 2: the example with a hub, turning, crystals.
   node tests/hubs.js 1 or 2, without a number both. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  // Waits for the picture. The relaxation goes on in the background and is only awaited where it matters.
  const state = async (relaxed = false) => {
    await page.waitForTimeout(150);
    if (relaxed) await page.waitForFunction(() => !/Relaxing/.test(document.getElementById('busy').textContent), null, { timeout: 80000 });
    return page.evaluate(() => {
      if (!sys) return { why: $('note').textContent };
      const name = a => a.p?.own?.name || '',
        real = sys.atoms.map((a, i) => i).filter(i => sys.atoms[i].p),
        X = sys.mapped;
      let mixed = 0,
        across = 0;
      for (const b of sys.bonds) {
        const [p, q] = [sys.atoms[b.i], sys.atoms[b.j]];
        if (!p.p || !q.p || p.tier === q.tier) continue;
        across++;
        if (name(p) !== name(q)) mixed++;
      }
      // Closest atoms of different layers and different lattices, in the first tooth, where the two layers do not have the same line.
      const agree = (p, q) => [p, q].every(a => [p, q].every(b => (M.layer([...a.p], b.p.vec)?.name || '') === name(a)));
      let near = 99;
      for (const i of real)
        for (const j of real) {
          const [p, q] = [sys.atoms[i], sys.atoms[j]];
          if (i >= j || p.tier === q.tier || name(p) === name(q)) continue;
          const d = Math.hypot(...[0, 1, 2].map(d => X[3 * i + d] - X[3 * j + d]));
          if (d < near && !agree(p, q)) near = d;
        }
      return {
        atoms: sys.atoms.length,
        heavy: real.length,
        bonds: sys.bonds.length,
        pieces: sys.pieces,
        touching: sys.touching?.size,
        mixed,
        across,
        near: +near.toFixed(2),
        finite: Number.isFinite(rel.E),
        done: rel.done,
        lattices: tiers && tiers.list.map((_, i) => latticesText(i)).join(' | ')
      };
    });
  };
  const same = (a, b) => a.atoms === b.atoms && a.bonds === b.bonds && a.lattices === b.lattices;
  const say = JSON.stringify;

  const wants = n => !process.argv[2] || +process.argv[2] === n;

  if (wants(1)) {
    await page.click('[data-cell="steps 110"]');
    await page.click('[data-add="1"]');
    await page.fill('[name=slices0]', '3');
    await page.press('[name=slices0]', 'Tab');
    await page.fill('[name=slices1]', '3');
    await page.press('[name=slices1]', 'Tab');
    const two = await state();
    check('two layers start with the same lattices', two.lattices === '12, 10 | 12, 10' && two.pieces === 1, say(two));

    // The upper layer loses its line. What is drawn there goes on in the first lattice.
    await page.click('[data-line="-1"][data-more="-1"]');
    const single = await state();
    check('only the open layer changes', single.lattices === '12, 10 | 12' && single.finite, say(single));
    check('no bonds between different lattices of two layers', !single.mixed && single.across > 0, say(single));
    check('the crystal of the first lattice goes on', single.pieces === 1, say(single));
    await page.click('#undo');
    const undone = await state();
    check('undo brings its line back', same(undone, two), say(undone));

    // Material in the upper layer right above another lattice.
    await page.click('[data-line="-1"][data-more="-1"]');
    await page.evaluate(() => {
      for (const p of FIELD) {
        const h = heightAt(p.q) / 0.89175;
        if (h < 1 && h > -24) sites.set(p.k, { p: p.q, el: 'C' });
      }
      update();
    });
    const full = await state();
    check('different lattices that touch are reported, not removed', !full.mixed && full.near < 2.9 && full.touching > 0, say(full));
    check('and there is a warning', /Layers collide/.test(await page.evaluate(() => $('warn').textContent)));

    // The primary lattice must exist in all layers.
    await page.click('[data-tier="0"]');
    await state();
    const options = await page.evaluate(() => [...$('primary').options].map(o => o.value).join());
    check('only a lattice that all layers have can be the primary one', options === '0', options);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ring-'));
    const save = async () => {
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#saveDesign')]);
      await download.saveAs(path.join(dir, 'drawing.json'));
    };
    const kept = await state();
    await save();
    await page.click('[data-cell="rod 111"]');
    await page.setInputFiles('#designFile', path.join(dir, 'drawing.json'));
    const loaded = await state();
    check('save and load', same(kept, loaded), say([kept, loaded]));
  }
  if (wants(2)) {
    // The example. Turned to the opposite direction it stays the same part.
    await page.click('[data-cell="rod 110"]');
    await page.evaluate(k => openExample(dir, k), 'hubs');
    const hub = await state(true);
    check(
      '45° gear with a hub of two lattices',
      hub.lattices === '12, 11, 10 | 12, 11 | 12, 11, 10' && hub.pieces === 1 && hub.done,
      say(hub)
    );
    const bend = await page.evaluate(() => {
      const w = wallShape();
      return Math.max(...w) - Math.min(...w);
    });
    check('it stays straight', bend < 0.12, `${bend.toFixed(3)} Å`);
    await page.click('[data-tier="0"]');
    await page.evaluate(() => makePrimary(-1)); // its menu stands at the extrusion length, which a part with several layers does not show
    const other = await state();
    check(
      'another primary lattice for all layers',
      other.lattices === '12, 11, 10 | 12, 11 | 12, 11, 10' && other.pieces === 1,
      say(other)
    );
    await page.click('#undo');
    const back = await state();
    check('undo for all layers', same(back, hub), say(back));
    await page.click('[data-out][aria-pressed=false][title*="[0 0 −1]"], [data-out][aria-pressed=false][title*="[0 0 1]"]', {
      timeout: 5000
    });
    const turned = await state();
    check(
      'turned to the opposite direction',
      Math.abs(turned.heavy - hub.heavy) < 0.01 * hub.heavy && turned.lattices === hub.lattices,
      say(turned)
    );

    // Another crystal for the whole part, and back.
    await page.click('[data-mat="Si"]');
    const silicon = await state();
    check('all layers become silicon', !!silicon.finite && silicon.lattices === hub.lattices, say(silicon));
  }
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
