/* Layers along the extrusion: examples, lengths, order, straight cuts, saving. node tests/layers.js 1 to 5, without a number all. */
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
    await page.evaluate(k => openExample(dir, k), name);
    return ready();
  };
  const wants = n => !process.argv[2] || +process.argv[2] === n;

  if (wants(1)) {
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
  }
  if (wants(2)) {
    // Quick look at one layer alone, as if it went on forever.
    await load('hub');
    const whole = await page.evaluate(() => sys.atoms.length);
    await page.click('#slice');
    await ready();
    const one = await page.evaluate(() => [sys.atoms.length, !!sys.block, tiers.list.length]);
    check('several layers, only the open one', one[0] < whole / 4 && !one[1] && one[2] === 2, one.join());
    check('and the tool says so', (await page.textContent('#soloNote')).includes('of 2') && (await page.isVisible('#soloNote')));
    await page.click('#finite');
    await ready();
    check('and back to the whole part', (await page.evaluate(() => sys.atoms.length)) === whole);
    check('without the note', await page.isHidden('#soloNote'));

    const small = await load('small');
    check('small gear with a long hub', good(small), small);
    const sticking = () =>
      page.evaluate(() => {
        const H = new Set(sys.bonds.flatMap(b => (sys.atoms[b.j].el === 'H' ? [b.i] : [])));
        return [...H].filter(i => 'NMV'.includes(sys.atoms[i].el)).length + ' of ' + sys.trimmed;
      });
    check('O instead of NH where a flank is cut', (await sticking()) === '0 of 6', await sticking());
    await page.click('#trim');
    await ready();
    check('or N keeps its H when the box is off', /^[1-9]\d* of 0$/.test(await sticking()), await sticking());
    await page.click('#trim');
    await ready();

    await page.click('[data-cell="rod 111"]');
    await page.evaluate(k => openExample(dir, k), 'hubH');
    const plain = await ready();
    const made = await page.evaluate(() => ({
      elements: [...new Set(sys.atoms.map(a => a.el))].sort().join(),
      chain: sys.chain.size,
      stretch: Math.max(...M.measure(sys, rel.X).stretch)
    }));
    check(
      'gear with a long hub',
      good(plain) && made.elements === 'C,H,N,O' && !made.chain && made.stretch < 0.055,
      JSON.stringify(made) + plain
    );

    // H atoms on painted germanium stay, but never on top of each other.
    await load('hub');
    await page.evaluate(() => {
      for (const [k, v] of sites)
        if (['0,0,4', '1,1,3', '2,2,4', '1,1,1', '0,2,2', '2,0,2', '3,1,1', '1,3,1'].includes(v.p.join())) sites.delete(k);
      sites.set('1,1,5', { p: [1, 1, 5], el: 'Y' });
      update();
    });
    await ready();
    const close = await page.evaluate(() => {
      const X = rel.X,
        gap = ([i, j]) => Math.hypot(...[0, 1, 2].map(d => X[3 * i + d] - X[3 * j + d]));
      return [Math.min(...sys.hh.filter(v => v[2] === sys.ids[0]).map(gap)), sys.clashing, $('note').textContent];
    });
    check('H atoms keep apart', close[0] > 1.5 && close[1] > 0 && /painted Ge/.test(close[2]), close.join(' | '));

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
  }

  if (wants(4)) {
    // Cut ends of an endless part with slanted teeth: there, too, two C bond to each other in place of two clashing H.
    for (const [d, name, even] of [
      ['110', 'thin6', true],
      ['110', 'thin6', false],
      ['100', 'gear', true]
    ]) {
      await page.evaluate(
        ([d, name, even]) => {
          openExample(d, name);
          $('patch').value = 'dimer';
          $('even').checked = even;
          wanted = { ...wanted, sheet: 66 };
          update();
        },
        [d, name, even]
      );
      await ready();
      const least = await page.evaluate(() => {
        const A = assemble(rel.X, false, 12, sys),
          host = {},
          hs = [];
        for (let q = 0; q < 2 * A.bond.length; q++) if (A.el[A.ends[q]] === 'H') host[A.ends[q]] = A.ends[q ^ 1];
        for (let i = 0; i < A.count; i++) if (A.el[i] === 'H') hs.push(i);
        let least = 9;
        for (const i of hs)
          for (const j of hs)
            if (i < j && host[i] !== host[j])
              least = Math.min(least, Math.hypot(...[0, 1, 2].map(q => A.pos[3 * i + q] - A.pos[3 * j + q])));
        return least;
      });
      check(`no clashing H on cut ends, ${d} ${name}${even ? ', cut flat' : ''}`, least > 1.7, least.toFixed(2));
    }
    await page.evaluate(() => ($('even').checked = false));
    // Two C bonded to each other in place of two H: pairs that would tear get their H back, or an O or N where these H would be too close.
    await load('ratio3');
    await page.selectOption('#patch', 'dimer');
    await ready();
    const mended = await page.evaluate(() => {
      const s = M.measure(sys, rel.X).stretch;
      return [
        sys.bonds.filter((b, i) => s[i] > b.par.limit).length,
        M.closeH(sys, rel.X, 1.7).length,
        sys.dimers > 0,
        sys.apart?.size > 0 && sys.kept > 0,
        rel.done
      ].join();
    });
    check('no torn bond and no H too close next to dimers', mended === '0,0,true,true,true', mended);
    // Clashes that single N or O cannot solve: weak bonds or radicals, as chosen. No H clash stays either way.
    await load('ratio3');
    const solved = [];
    for (const way of ['weak', 'weakOff']) {
      await page.click('#' + way);
      await ready();
      solved.push(await page.evaluate(() => [sys.weak > 0, sys.radicals > 0, !!sys.clashing].join()));
    }
    await page.click('#weak');
    check('weak bonds or radicals', solved.join(' ') === 'true,false,false false,true,false', solved.join(' '));
    // Thin in the middle, thicker at the rim, thickest at the hub.
    for (const [name, deep, most] of [
      ['ratio3', '2 crystal slices, 2 crystal slices, 3 crystal slices, 2 crystal slices, 2 crystal slices', 6],
      ['ratio5', '2 crystal slices, 2 crystal slices, 3 crystal slices, 2 crystal slices, 2 crystal slices', 6]
    ]) {
      const t = await load(name),
        high = await page.evaluate(() => 100 * Math.max(...M.measure(sys, rel.X, false).stretch));
      check(`gear with a small, taller hub, ${name}`, good(t) && t.startsWith(deep) && (await page.evaluate(() => sys.pieces)) === 1, t);
      check('no bond is stretched too far', high < most, high.toFixed(1));
    }
    // Larger holes leave room for H, so that few of them are bent aside.
    for (const [name, most] of [
      ['ratio3open', 1],
      ['ratio3wide', 12],
      ['ratio5open', 12]
    ]) {
      await load(name);
      const t = await page.evaluate(() => [
        M.tilted(sys, rel.X, 15).length,
        M.closeH(sys, rel.X, 1.7).length,
        100 * Math.max(...M.measure(sys, rel.X).stretch),
        sys.pieces,
        $('patch').value
      ]);
      check(`larger holes, ${name}`, t[0] < most && !t[1] && t[2] < 20 && t[3] === 1 && t[4] === 'dimer', t.join());
    }
  }
  if (wants(5)) {
    await page.click('[data-cell="rod 110"]');
    // O that nearly touch across the gap beside a pillar: two C take their place and bond to each other, and no weak bond is left.
    await load('ratio3wide');
    await page.selectOption('#patch', 'swap');
    await ready();
    const joined = await page.evaluate(() => {
      const s = M.measure(sys, rel.X).stretch,
        own = sys.bonds.map((b, i) => (b.dimer ? s[i] : 0));
      return [sys.joined, sys.weak, Math.max(...own) < 0.03, M.closeH(sys, rel.X, 1.7).length].join();
    });
    check('two C bond to each other in place of O beside O–O', joined === '6,0,true,0', joined);
    // With F this part is made anew while it relaxes, with fewer atoms. The view once stayed empty after that.
    await page.selectOption('[data-filler="C H"]', 'F');
    await page.waitForTimeout(300);
    await page.waitForFunction(() => rel.done, null, { timeout: 60000 });
    const again = await page.evaluate(() => [sys.mends > 0, scenes.relaxed.reach > 30, X.mapped.length === 3 * sys.atoms.length].join());
    check('the view still has a size after a repair', again === 'true,true,true', again);
    await page.selectOption('[data-filler="C H"]', 'H');
    // The largest stretch of examples with layers. In gears of C and H only, C pairs that lost their clashing H sit in the corners between layers and are stretched the most. The Morse limit is 21.8 %.
    for (const [name, most] of [
      ['lantern', 0.14],
      ['crown', 0.12],
      ['sprocket', 0.07],
      ['year', 0.08]
    ]) {
      await load(name);
      const worst = await page.evaluate(() => Math.max(...M.measure(sys, rel.X).stretch));
      check(`${name}, largest stretch below ${most}`, worst < most, worst.toFixed(3));
    }
  }
  if (wants(3)) {
    // Screws with one or two starts have ends and layers like everything else.
    await page.click('[data-cell="rod 100"]');
    await page.evaluate(() => openExample(dir, 'thread'));
    await ready();
    const set = (id, v) =>
      page.evaluate(
        ([i, x]) => {
          $(i).value = x;
          for (const e of ['input', 'change']) $(i).dispatchEvent(new Event(e, { bubbles: true }));
        },
        [id, v]
      );
    for (const z of [1, 2]) {
      await page.click('#slice');
      await set('starts', z);
      await ready();
      await page.click('#finite');
      for (const id of ['exTurns', 'exStarts']) await set(id, 0);
      await set('exSlices', 84);
      // On the free flanks at both ends the turn that would share the empty sites is missing. O between neighbouring sites removes the clashes there.
      const screw = await ready(),
        kept = await page.evaluate(() => [sys.swapped, sys.filled, sys.clashing]);
      check('the filling rule replaces nothing at the ends', kept[0] === 0 && kept[1] > 0 && !kept[2], kept);
      const [N, length] = await page.evaluate(() => [sys?.N, tiers.list[0].length]);
      check(
        `screw with ${z} start${z > 1 ? 's' : ''} and real ends`,
        N === z && length === 84 && /ends included/.test(screw) && !/clashes stay|Not fully/.test(screw),
        screw
      );
      // The uncoiled version of a long screw takes minutes, so that only its start is checked.
      await page.click('[data-what=flat]');
      await page.waitForFunction(() => easeFor === 'flat' && /Relaxing/.test($('busy').textContent), null, { timeout: 20000 });
      const before = await page.evaluate(() => straight.E);
      await page.waitForTimeout(3000);
      await page.click('#easeStop');
      const after = await page.evaluate(() => straight.E);
      check('its uncoiled version relaxes too', after > 0 && after < before && /Stopped/.test(await text('busy')), [before, after]);
      const seat = () => page.evaluate(() => $('easeRow').closest('figure').id);
      const under = await seat();
      await page.click('[data-what=ring]');
      check(
        'the bar stands under the picture that is shown',
        [under, await seat()].join() === 'flatFig,relaxedFig',
        [under, await seat()].join()
      );
    }
    await page.click('[data-add="1"]');
    const two = await ready();
    check('a second layer on a screw', /ends/.test(two) && !/NaN|at least/.test(two), two);
    // The atom limit is the user's, nothing is shortened to meet it.
    await set('limit', 500);
    const over = await ready();
    check('over the atom limit', /your limit is 500/.test(over) && /84 crystal slices/.test(over), over);
    await set('limit', 20000);
    await set('exSlices', 0);
    await page.evaluate(() => setLength(200));
    await page.waitForFunction(() => /Relaxing/.test($('busy').textContent), null, { timeout: 20000 });
    await page.click('#easeStop');
    const [stopped, bar, name] = await page.evaluate(() => [$('busy').textContent, $('easeBar').value, $('easeStop').textContent]);
    check('stopping the relaxation', /Stopped/.test(stopped) && bar < 1 && name === 'Go on', [stopped, bar, name].join());
    check('the note says so', /Not fully relaxed/.test(await text('note')));
    await page.click('#easeStop');
    check('going on ends well', !/Not fully|over/.test(await ready()), await text('note'));
  }
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
