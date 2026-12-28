/* Meshes the moving pairs of the Pairs section.

     node tests/pairs.js         all of them
     node tests/pairs.js 0 5     every fifth one, starting with number 0 */
'use strict';
const { open, run } = require('./browser.js');
const [first = 0, stride = 1] = process.argv.slice(2).map(Number);

run(async check => {
  const { browser, page, errors } = await open('pairs');
  const pairs = await page.$$eval('#pairList option', l => l.filter(o => /^\d+$/.test(o.value)).map(o => [o.value, o.text]));
  for (const [value, name] of pairs.filter((_, i) => i % stride === first)) {
    await page.selectOption('#pairList', value);
    const done = () => /Free play/.test(document.querySelector('#pairFeel').textContent) || !document.querySelector('#pairWarn').hidden;
    const ready = await page.waitForFunction(done, null, { timeout: 90000 }).then(
      () => true,
      () => false
    );
    const [warning, feel] = await page.evaluate(() => {
      const warn = document.querySelector('#pairWarn');
      return [warn.hidden ? '' : warn.textContent, document.querySelector('#pairFeel').textContent];
    });
    check(name, ready && !warning, warning || feel);
  }
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
