// Things around the pictures: phone width, analyses and their diagrams, saved drawings, saved pictures.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { open, run } = require('./browser.js');

const phone = async (check, hash) => {
  const { browser, page, errors } = await open(hash, { width: 390, height: 800, pictures: true });
  await page.waitForTimeout(2000);
  check(`390 px wide, ${hash}`, (await page.evaluate(() => document.documentElement.scrollWidth)) === 390);
  check(`no script errors, phone, ${hash}`, !errors.length, errors.join('\n'));
  await browser.close();
};

const analyses = async check => {
  const { browser, page, errors } = await open();
  for (const [value, heading] of [
    ['len', 'analysis 2'],
    ['lone', 'analysis 1'],
    ['out', ''],
    ['ang', '']
  ]) {
    await page.selectOption('#colour', value);
    await page.waitForTimeout(1500);
    const shown = await page.isVisible('#morse');
    const text = shown ? await page.innerText('#morse') : '';
    check(`diagrams for ${value}`, shown === !!heading && text.includes(heading) && !/Computing/.test(text));
  }
  for (const value of ['0', '700', '300']) {
    await page.selectOption('#temp', value);
    await page.waitForTimeout(500);
  }
  check('no script errors, analyses', !errors.length, errors.join('\n'));
  await browser.close();
};

// A saved drawing must give the same ring again, even when another crystal and direction were in use before.
const drawings = async check => {
  const { browser, page, errors } = await open();
  const look = () => page.evaluate(() => ['note', 'hOut', 'nOut'].map(id => document.getElementById(id).textContent).join(' | '));
  for (const name of ['gear', 'thread', 'step']) {
    await page.click('[data-cell="rod 110"]');
    await page.click('[data-mat=C]');
    await page.evaluate(k => openExample(dir, k), name);
    await page.waitForTimeout(2500);
    const before = await look();
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#saveDesign')]);
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ring-')), 'drawing.json');
    await download.saveAs(file);
    await page.click('[data-cell="rod 111"]');
    await page.click('[data-mat=Si]');
    await page.waitForTimeout(500);
    await page.setInputFiles('#designFile', file);
    await page.waitForTimeout(2500);
    check(`save and load ${name}`, before === (await look()), before);
  }
  check('no script errors, drawings', !errors.length, errors.join('\n'));
  await browser.close();
};

// The rings before relaxing can be saved too, and they differ from the relaxed one.
const unrelaxed = async check => {
  const { browser, page, errors } = await open();
  await page.click('#early');
  const save = async from => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click(`${from} [data-file=xyz]`)]);
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ring-')), 'atoms.xyz');
    await download.saveAs(file);
    return [download.suggestedFilename(), ...fs.readFileSync(file, 'utf8').split('\n')];
  };
  const relaxed = await save('#export');
  for (const from of ['mapped', 'straight']) {
    const file = await save(`[data-from=${from}]`);
    check(
      `export ${from}`,
      file[0].startsWith(from + '-not-relaxed') && /NOT relaxed/.test(file[2]) && +file[1] === file.length - 4 && file[4] !== relaxed[4],
      file.slice(0, 4).join(' | ')
    );
  }
  check('no script errors, export', !errors.length, errors.join('\n'));
  await browser.close();
};

const films = async check => {
  const { browser, page, errors } = await open('rings', { pictures: true });
  const picture = () => page.locator('#breaking .pair').screenshot();
  for (const run of ['breaks', 'heals']) {
    await page.selectOption('#filmPick', run);
    await page.waitForTimeout(500);
    const before = await picture();
    await page.click('#filmPlay');
    await page.waitForTimeout(1500);
    await page.click('#filmPlay');
    const text = await page.innerText('#breaking');
    check(`film ${run}`, !before.equals(await picture()) && !/NaN|undefined/.test(text));
  }
  check('no script errors, films', !errors.length, errors.join('\n'));
  await browser.close();
};

const pictures = async check => {
  const { browser, page, errors } = await open('rings', { pictures: true });
  await page.waitForTimeout(2500);
  await page.locator('#relaxed').scrollIntoViewIfNeeded();
  await page.click('#relaxed', { button: 'right' });
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#shot')]);
  const size = fs.statSync(await download.path()).size;
  check('right click saves a picture', /\.jpg$/.test(download.suggestedFilename()) && size > 2e4, `${size} bytes`);
  check('no script errors, pictures', !errors.length, errors.join('\n'));
  await browser.close();
};

run(async check => {
  await Promise.all([analyses(check), drawings(check)]);
  await Promise.all([phone(check, 'rings'), phone(check, 'pairs')]);
  await Promise.all([pictures(check), films(check), unrelaxed(check)]);
});
