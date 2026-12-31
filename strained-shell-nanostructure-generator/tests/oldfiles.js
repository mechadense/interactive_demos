/* Files that people have saved must open in every later version. saved-version-2.json holds drawings as version 2 wrote them, with the part that came out.
   Do not write it anew when the format changes: add saved-version-3.json and so on. node tests/oldfiles.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  for (const name of fs.readdirSync(__dirname).filter(f => /^saved-version-\d+\.json$/.test(f))) {
    const text = fs.readFileSync(path.join(__dirname, name), 'utf8');
    const { bad, newer, list } = await page.evaluate(t => Design.readMany(t), text);
    check(`${name}: all readable`, list.length && !bad && !newer, `${list.length} drawings`);
    for (const { name: title, drawing } of JSON.parse(text).drawings) {
      const { gives, ...rest } = drawing;
      await page.evaluate(d => showDesign(Design.unpack(d)), rest);
      await page.waitForTimeout(500);
      const now = await page.evaluate(() => ({
        atoms: sys.atoms.length,
        teeth: sys.N,
        lattices: lines ? lines.want.in + lines.want.out + 1 : 1,
        layers: tiers?.list.length || 1,
        second: pairWanted() || $('rack').value || ''
      }));
      check(`${name}: ${title}`, JSON.stringify(now) === JSON.stringify(gives), JSON.stringify(now));
    }
  }
  // A drawing that needs a later version, alone, in a pair and in a collection.
  const said = await page.evaluate(() => {
    const now = Design.pack(designNow()),
      late = { ...now, ring: 'something new', needs: 99 },
      top = { format: 'strained-ring', version: 99 },
      newer = o => {
        try {
          Design.read(JSON.stringify(o));
          return false;
        } catch (e) {
          return !!e.newer;
        }
      },
      many = Design.readMany(
        Design.writeMany([
          { name: 'a', drawing: now },
          { name: 'b', drawing: late },
          { name: 'c', drawing: {} }
        ])
      );
    return [
      newer({ ...top, ...late }),
      newer({ ...top, A: now, B: late }),
      newer({ ...top, ...now }),
      many.list.length,
      many.newer,
      many.bad
    ].join();
  });
  check('files of a later version', said === 'true,true,false,1,1,1', said);
  await page.setInputFiles('#designFile', {
    name: 'late.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'strained-ring', version: 99, needs: 99 }))
  });
  await page.waitForTimeout(300);
  check('message on the page', (await page.innerText('#toast')).includes('newer version'), await page.innerText('#toast'));
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
