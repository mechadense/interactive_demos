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
    return `${await text('tierTabs').catch(() => 'no layers')} | ${await text('note')} | ${(await text('relaxedInfo')).split('Bond angles')[0]}`;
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
  await page.fill('#tierLength', '10');
  await page.press('#tierLength', 'Tab');
  const longer = await ready();
  check('longer hub', good(longer) && longer !== hub && /10 crystal slices/.test(longer), longer);
  await page.click('#tierBack');
  const turned = await ready();
  check('hub on the other side', good(turned) && /^110 crystal slices/.test(turned), turned);

  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ring-')), 'drawing.json');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#saveDesign')]);
  await download.saveAs(file);

  await page.click('#tierDrop');
  await ready();
  check('one layer left is an endless gear', !(await page.$('#tierTabs')) && /per crystal slice/.test(await text('note')));
  await page.click('[data-cell="rod 111"]');
  await page.setInputFiles('#designFile', file);
  const again = await ready();
  check('save and load', again === turned, again);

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
  if (!(await page.$('#tierTabs'))) await page.click('#tierAdd');
  const nested = await ready();
  check('two lattices with layers', /layers, ends/.test(nested) && !/NaN/.test(nested), deep + nested);
  await page.selectOption('#preset', 'thread');
  await ready();
  await page.click('#tierAdd');
  await ready();
  check('screws say that they cannot have layers', /at least three starts/.test(await text('note')));
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
