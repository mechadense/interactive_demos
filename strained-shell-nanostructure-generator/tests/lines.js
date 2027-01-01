/* Gears with several lattices: moving, adding and removing transition lines, and what each lattice keeps of its sketch.
   node lines.js 1 or 2 runs one half, so that both can run side by side. */
'use strict';
const { open, run } = require('./browser.js');

const half = process.argv[2];

run(async check => {
  const { browser, page, errors } = await open();
  const text = id => page.evaluate(i => document.getElementById(i).textContent, id);
  const rest = () => page.waitForTimeout(700);
  const load = async (key, name) => {
    await page.click(`[data-cell="${key}"]`);
    await page.evaluate(k => openExample(dir, k), name);
    await rest();
  };
  // What each lattice shows, as text, and all lines.
  const state = () =>
    page.evaluate(() => JSON.stringify([[...sites.values()].map(v => v.p + v.el).sort(), linesOf().map(l => [l.index, l.line])]));
  const count = () => page.evaluate(() => [sites.size, lattices().length, sys?.pieces || 0].join());
  const press = async (id, times = 1) => {
    for (let i = 0; i < times; i++) {
      await page.click(id);
      await rest();
    }
  };
  const top = '[data-line="1"]',
    bottom = '[data-line="-1"]',
    add = '[data-more="1"]',
    drop = '[data-more="-1"]';
  if (half !== '2') {
    await load('rod 110', 'step');
    const first = await state();
    await press('#lineUp', 3);
    const moved = await state();
    check('a moved line shows other parts', moved !== first, await count());
    await press('#lineDown', 3);
    check('moving a line back brings everything back', (await state()) === first, await count());
    await press(top + add);
    const added = await count();
    await press(top + drop);
    check('a line added outside and removed again changes nothing', (await state()) === first && added !== (await count()), added);
    await press(bottom + add);
    await press('#lineMid');
    const three = await count();
    await press('#undo', 2);
    check('undo brings the lines back as well', (await state()) === first && three !== (await count()), three);
    // A lattice that was drawn in and taken away returns with its sketch.
    await press(bottom + add);
    await page.evaluate(() => {
      const line = lines.in[1];
      for (const p of FIELD)
        if (dot(p, M.OUT[outward]) < line && dot(p, M.OUT[outward]) > line - 6 && inStripe(p)) sites.set(p.q.join(), { p: p.q, el: 'C' });
      changed();
    });
    await rest();
    const drawn = await state();
    await press(bottom + drop);
    const gone = await state();
    await press(bottom + add);
    check('a removed lattice returns with its sketch', drawn === (await state()) && gone !== drawn, await count());
    // Turning to an equivalent direction and back keeps the hidden parts.
    await load('rod 110', 'step');
    const size0 = await page.evaluate(() =>
      Object.entries(hidden)
        .map(([i, m]) => [...m.values()].filter(v => M.homeIn(v.p, periodOf(+i)).l === 0).length)
        .join()
    );
    await page.evaluate(() => face(M.OUT.findIndex((v, i) => i !== outward && family(v) === family(M.OUT[outward]))));
    await rest();
    await press('#lineUp', 2);
    await press('#lineDown', 2);
    const size1 = await page.evaluate(() =>
      Object.entries(hidden)
        .map(([i, m]) => [...m.values()].filter(v => M.homeIn(v.p, periodOf(+i)).l === 0).length)
        .join()
    );
    check('hidden parts turn along', size0 === size1 && (await page.evaluate(() => sys.pieces)) === 1, size0 + ' / ' + size1);
    // Saving keeps the lines and what they hide.
    const same = await page.evaluate(() => {
      const d = { ...pack(), wrap: $('wrap').value },
        t = Design.write({ mat, dir, design: d }),
        back = Design.read(t).one.design;
      return [
        Design.write({ mat, dir, design: { ...d, ...back, wanted: d.wanted } }) === t,
        t.length,
        Object.values(back.hidden)
          .map(m => m.size)
          .join()
      ].join();
    });
    check('saving keeps the hidden parts', same.startsWith('true'), same);
    await load('rod 110', 'step');
    for (let n = 0; n < 6 && !(await page.isDisabled(bottom + add)); n++) await press(bottom + add);
    check('a grey button says why', /needs three/.test(await text('lineWhy')), await text('lineWhy'));
  }
  if (half !== '1') {
    await load('rod 110', 'step');
    await press('#clear');
    for (let n = 3; n < 9; n++) {
      await press(top + add);
      const [l, high] = await page.evaluate(() => [lattices().map(s => s.line), heights().at(-1)]);
      const out = l.slice(1);
      check(`${n} lattices`, l.length === n - 1 && out.every((v, i) => !i || v > out[i - 1]) && l.at(-1) < high - 4, l.join(' '));
    }
    check('eight is the most', await page.isDisabled(top + add));
    // The empty grid fills the picture, also far away.
    await load('rod 110', 'step');
    const full = await page.evaluate(() => {
      zoomSketch(4);
      sketch();
      const c = $('sketch'),
        z = perPixel();
      return [Math.max(...FIELD.map(p => Math.hypot(...p.g) * M.U)) * 1.03, (Math.hypot(c.clientWidth, c.clientHeight) / 2) * z];
    });
    check('the grid reaches the corners', full[0] > full[1], full.map(v => v.toFixed(0)).join(' / '));
    // Every line has its own number of lost slices, and going there and back changes nothing.
    await load('rod 110', 'stack4');
    const widths = () => page.evaluate(() => [part.width, ...lattices().map(q => q.w - q.lost)].join());
    const lose = async (line, n) => {
      await page.selectOption('#lineAt', String(line));
      await page.selectOption('#lost', String(n));
      await rest();
    };
    // The active lattice has its true width in the sketch, and changing it leaves the ring alone.
    const broad = () =>
        page.evaluate(() => {
          const t = flat(unit(part.step)),
            all = FIELD.filter(p => latticeAt(p) === active && inStripe(p)),
            along = (p, q) => (p[0] - q[0]) * t[0] + (p[1] - q[1]) * t[1],
            a = all[0],
            b = all.find(p => Math.abs(along(flat(p), flat(a))) > 1);
          return Math.abs(
            (along(b.g, a.g) * M.U) / along(flat(b), flat(a)) - (part.width / (part.width - lostTo(active))) * shareOf(active)
          );
        }),
      ringNow = await state();
    for (const i of [-3, -1, 0]) {
      const [x, y] = await page.evaluate(i => {
        $('sketch').scrollIntoView({ block: 'center' });
        const c = $('sketch').getBoundingClientRect(),
          m = marks.find(m => m.i === i);
        return [c.left + m.x, c.top + m.y];
      }, i);
      await page.mouse.click(x, y);
      await rest();
      const now = await page.evaluate(() => active),
        off = await broad();
      check(`lattice ${i} is active and has its true width`, now === i && off < 1e-6, `${now}, ${off}`);
    }
    check('the ring stays the same', (await state()) === ringNow);
    const plain4 = await state();
    await lose(-2, 2);
    check('lost slices belong to one line', (await widths()) === '12,11,9,8', await widths());
    await page.evaluate(() => face(1 - outward));
    await rest();
    await page.evaluate(() => face(1 - outward));
    await rest();
    await lose(-2, 1);
    check(
      'turning with fewer slices keeps the rest',
      !/left out/.test(await text('note')) && (await page.evaluate(() => kept.size)) === 275,
      await text('note')
    );
    await load('rod 110', 'stack4');
    check('the example is as before', (await state()) === plain4);
    // Each lattice keeps its neutral fiber between its lines, also when lattices go and come.
    const inside = () =>
      page.evaluate(() => {
        const main = sys.cx - sys.dR,
          line = i => lattices().find(q => q.index === i);
        return [0, ...lattices().map(q => q.index)].every(i => {
          const h = main - sys.R0 * (1 - (line(i)?.ratio || 1)),
            top = line(i < 0 ? i : i + 1),
            low = line(i > 0 ? i : i - 1);
          return (!top || h < heightOf(top)) && (!low || h > heightOf(low));
        });
      });
    const fibers = [await inside()];
    for (const b of [top + drop, top + drop, top + add, top + add, bottom + drop, bottom + add]) {
      await press(b);
      fibers.push(await inside());
    }
    check('one neutral fiber in each stripe', fibers.every(Boolean), fibers.join());
    // Balancing one line leaves the others alone.
    const at = () =>
      page.evaluate(() =>
        linesOf()
          .map(l => l.line)
          .join()
      );
    const others = await page.evaluate(() =>
      linesOf()
        .filter(l => l.index != $('lineAt').value)
        .map(l => l.line)
        .join()
    );
    await press('#lineUp', 2);
    await press('#lineMid');
    check(
      'balancing leaves the other lines alone',
      others ===
        (await page.evaluate(() =>
          linesOf()
            .filter(l => l.index != $('lineAt').value)
            .map(l => l.line)
            .join()
        )),
      await at()
    );
    check('balancing breaks nothing', (await inside()) && !/left out|pieces/.test(await text('note')), await text('note'));
    // Heights in the sketch are true, only widths are stretched.
    await load('rod 110', 'stack3');
    const tall = await page.evaluate(() => {
      const o = flat(unit(M.OUT[outward])).map(v => v / M.U);
      return Math.max(...FIELD.map(p => Math.abs((p.g[0] - p.f[0]) * o[0] + (p.g[1] - p.f[1]) * o[1])));
    });
    check('heights in the sketch are true', tall < 1e-9, String(tall));
    // The last line can go too, and comes back with its lattice.
    await load('rod 110', 'step');
    const whole = await state();
    await press(bottom + drop);
    const none = await count();
    await press(bottom + add);
    check('the last line can be removed and returns', (await state()) === whole && none.split(',')[1] === '0', none);
    // Removing the outermost lattice leaves the same gear without it, and the next one becomes the first.
    await load('rod 110', 'stack4');
    const size = () =>
      page.evaluate(() => [
        sys.R0,
        $('width').value,
        linesOf().length,
        sys.N,
        lattices()
          .map(q => q.along)
          .join('/')
      ]);
    const with4 = [await size(), await state()],
      second4 = await page.evaluate(() => lattices()[0].ratio * sys.R0);
    await press(top + drop);
    const with3 = await size();
    check(
      'the outermost lattice can be removed',
      with3[1] === '11' && with3[2] === 2 && Math.abs(with3[0] - second4) < 1e-6,
      with3.join(' ')
    );
    check('without loose ends', !/left out/.test(await text('note')), await text('note'));
    await press(top + add);
    const again = [await size(), await state()];
    const shape = v => JSON.stringify([v[0].slice(0, 1).map(x => x.toFixed(6)), JSON.parse(v[1])[0]]);
    check(
      'and returns as it was',
      (await page.evaluate(() => JSON.stringify([...sites.keys()].sort()))).length > 0 &&
        again[0][2] === 3 &&
        shape(again).length > 9 &&
        JSON.stringify(JSON.parse(again[1])[0]) === JSON.stringify(JSON.parse(with4[1])[0]),
      again[0].join(' ')
    );
    await press('#undo', 2);
    check(
      'undo restores the first lattice',
      (await state()) === with4[1] && (await size()).join() === with4[0].join(),
      (await size()).join(' ')
    );
    await load('rod 110', 'twist3');
    const slant = await page.evaluate(() => [sys.R0 * lattices()[0].ratio, sys.pieces]);
    await press(top + drop);
    const slant2 = await page.evaluate(() => [sys.R0, sys.pieces, sys.N]);
    check('also with slanted teeth', Math.abs(slant2[0] / slant[0] - 1) < 0.05 && slant2[1] === 1, slant.concat(slant2).join(' '));
    // A fiber outside its stripe is not shown, but reported.
    await load('rod 110', 'step');
    const fine = await text('stepInfo');
    await page.selectOption('#lost', '6');
    await rest();
    const bad = [await page.evaluate(() => [0, -1].map(fiberInside).join()), await text('stepInfo')];
    check(
      'a fiber outside its stripe is reported',
      !/Bad design/.test(fine) && bad[0].includes('false') && /Bad design/.test(bad[1]),
      bad.join(' ')
    );
    // A line through a wall leaves short strips in front of the other lattice. They cannot flip.
    await load('rod 110', 'stack3');
    await page.evaluate(() => {
      // Here both lattices have a wall at this height.
      hidden[-1] = new Map([...sites].filter(([, v]) => bandOf(v.p, lines) !== -1));
    });
    await page.selectOption('#lineAt', '-1');
    await press('#lineUp', 3);
    const wall = await page.evaluate(() => [sys.chain.size, sys.facing.size]);
    check('strips in front of the other lattice are not floppy', !wall[0] && wall[1] > 0, wall.join());
    // In each lattice, one start ends where the next one begins, if that lattice counts.
    await load('rod 110', 'step');
    await page.evaluate(() => {
      wanted = { ...wanted, steps: 107 };
      $('starts').value = 10;
      extrude = { turns: 0, starts: 1, slices: 0 };
      update();
    });
    await rest();
    const meet = () =>
      page.evaluate(() => {
        const s = null,
          ends = {};
        for (const c of M.copies(sys, rel.X, scenes.relaxed.half + 1.5 * Math.hypot(...sys.vec) * M.U + 4).list)
          if (within(span, c)) (ends[c.l] ??= []).push(c.k + c.l * (s?.along || 0));
        const l = Object.values(ends)
          .map(v => [Math.min(...v), Math.max(...v) + 1])
          .sort((a, b) => a[0] - b[0]);
        return [l.slice(1).every((v, i) => v[0] === l[i][1]), l.length, lengthNow, $('exNote').textContent].join(' ');
      });
    const outerMeet = await meet();
    const with10 = await page.evaluate(() =>
      lattices()
        .map(q => [q.index, q.line, q.w - q.lost].join(' '))
        .join()
    );
    await page.selectOption('#primary', '-1');
    await rest();
    const innerMeet = await meet();
    const [was, now] = [
      with10,
      await page.evaluate(() =>
        lattices()
          .map(q => [q.index, q.line, q.w - q.lost].join(' '))
          .join()
      )
    ];
    check('the primary lattice becomes number 0', was === '-1 -12.5 10' && now === '1 -12.5 12', was + ' / ' + now);
    check('starts meet edge to edge in the outer lattice', /^true 1[01] 11 /.test(outerMeet), outerMeet);
    check('or in the inner one', /^true 1[01] 8 /.test(innerMeet), innerMeet);
    await load('rod 110', 'step');
  }
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
