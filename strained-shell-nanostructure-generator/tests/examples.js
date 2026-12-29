/* Builds every example of one rod direction and compares size, strain and forces with expected.json.

     node tests/examples.js 110            compare
     node tests/examples.js 110 --write    store the present results as the expected ones */
'use strict';
const fs = require('fs');
const path = require('path');
const { open, run } = require('./browser.js');
const direction = process.argv[2] || '110';
const file = path.join(__dirname, `expected-${direction}.json`);

run(async check => {
  const { browser, page, errors } = await open();
  await page.click(`[data-cell="rod ${direction}"]`);
  const names = await page.$$eval('#preset option', l => l.map(o => o.value).filter(v => v && !v.includes(':') && !EXAMPLES[dir][v]?.[12])); // layers.js tests the ones with layers
  const found = {};
  for (const name of names) {
    await page.click(`[data-cell="rod ${direction}"]`); // examples for one ring type only change to it by themselves
    await page.selectOption('#preset', name);
    found[name] = await page.evaluate(async () => {
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      const text = id => document.getElementById(id).textContent;
      return [text('note'), text('hOut'), text('nOut'), text('relaxedInfo').split('Weakest bond')[0]].join(' | ');
    });
  }
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
  if (process.argv.includes('--write')) return fs.writeFileSync(file, JSON.stringify(found, null, 1) + '\n');
  const expected = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const name of new Set([...Object.keys(expected), ...names]))
    check(
      name,
      found[name] === expected[name],
      found[name] === expected[name] ? '' : `\n  expected ${expected[name]}\n  found    ${found[name]}`
    );
});
