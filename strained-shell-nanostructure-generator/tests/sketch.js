/* The sketch and the settings around it: typed numbers, separate pieces, extrusion length. */
'use strict';
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  const seen = () => page.evaluate(() => ['brush', 'less', 'undo'].every(i => $(i).offsetParent !== null));
  for (const cell of ['rod 110', 'sheet 110', 'steps 110', 'rod 100']) {
    await page.click(`[data-cell="${cell}"]`);
    await page.waitForTimeout(400);
    check(`brush and zoom are there: ${cell}`, await seen());
  }
  await page.click('[data-cell="rod 110"]');
  const text = id => page.evaluate(i => document.getElementById(i).textContent, id);
  const rest = () => page.waitForTimeout(700);
  const load = async (key, name) => {
    await page.click(`[data-cell="${key}"]`);
    await page.evaluate(k => openExample(dir, k), name);
    await rest();
  };
  await load('rod 110', 'step');
  // Number fields do the same as the sliders.
  await page.fill('#repeatsTyped', '120');
  await page.press('#repeatsTyped', 'Tab');
  await rest();
  check('typing a number moves the slider', (await page.evaluate(() => [plan.repeats, $('repeats').value].join())) === '120,120');

  // Two rods in one drawing: both must be built.
  await load('rod 110', 'thin');
  const single = parseInt(await text('note'));
  await page.evaluate(() => {
    const more = new Map(
      [...sites.values()].map(v => [v.p.map((x, i) => x + [0, 0, 16][i]).join(), { ...v, p: v.p.map((x, i) => x + [0, 0, 16][i]) }])
    );
    sites = new Map([...sites, ...more]);
    changed();
  });
  await rest();
  const two = await text('note');
  check('two separate pieces', parseInt(two) === 2 * single && /2 separate pieces/.test(two), two);

  // Extrusion length.
  await load('rod 110', 'diagonal');
  const fields = () =>
    page.evaluate(() => ['exTurns', 'exStarts', 'exSlices'].map(i => ($(i).parentElement.hidden ? '-' : $(i).value)).join(':'));
  const type = async (id, v) => {
    await page.fill('#' + id, String(v));
    await page.press('#' + id, 'Tab');
    await rest();
  };
  await type('exStarts', 2);
  await type('exSlices', 11);
  check('slices carry over into starts', (await fields()) === '0:3:3', await fields());
  await type('exStarts', 0);
  check('too short is reported', await page.isVisible('#tooShort'), await text('tooShort'));
  await type('exStarts', 2);
  check('long enough again', !(await page.isVisible('#tooShort')), await text('lOut'));
  await load('rod 110', 'gear');
  check('straight gear counts slices only', /^-:-:\d+$/.test(await fields()), await fields());
  await load('rod 110', 'thread');
  check('thread counts turns and slices', /^\d+:-:\d+$/.test(await fields()), await fields());
  await load('rod 110', 'round');
  check('closed rings count rings', (await text('extrusion')).includes('rings'), await fields());
  // Every tooth gets the same number of slices, also where the slices per start are not whole.
  await load('rod 110', 'step');
  const strips = async (turns, starts, slices) => {
    await page.evaluate(
      ([n, e]) => {
        $('starts').value = 24;
        wanted = { ...wanted, steps: n };
        extrude = e;
        update();
      },
      [92, { turns, starts, slices }]
    );
    await rest();
    await rest();
    // Slices per start, counted over one turn.
    return page.evaluate(() => {
      const count = {};
      for (const c of M.copies(sys, rel.X, scenes.relaxed.half + 1.5 * Math.hypot(...sys.vec) * M.U + 4).list)
        if (within(span, c)) {
          const l = ((c.l % 24) + 24) % 24;
          count[l] = (count[l] || 0) + 1;
        }
      return [...new Set(Object.values(count))].sort().join() + ' in ' + Object.keys(count).length;
    });
  };
  const one = await strips(0, 0, 1);
  check('one slice in every tooth', one === '1 in 24', one);
  const start = await strips(0, 1, 0);
  check('one start: 3 or 4 slices, edge to edge', start === '3,4 in 24', start);
  const longest = await strips(1, 0, 0);
  check('too many atoms are reported', /^44/.test(longest) && /most that can be drawn/.test(await text('exNote')), longest);
  await load('rod 110', 'step');
  await page.evaluate(() => {
    $('repeats').value = $('repeats').max;
    $('repeats').dispatchEvent(new Event('input'));
  });
  await rest();
  const steep = await text('hOut');
  check('step dislocation gears beyond 45°', parseInt(steep.match(/slanted (\d+)/)[1]) > 60, steep);
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
