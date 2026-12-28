// Opens the tool in Chromium for the tests. Every script error on the page counts as a failure.
'use strict';
const { chromium } = require('playwright');
const path = require('path');

async function open(hash = 'rings', { width = 1300, height = 1000, pictures = false } = {}) {
  const args = pictures ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
  const browser = await chromium.launch({ args });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack.slice(0, 400)));
  // Without pictures the 3D views stay empty, which makes the tests much faster.
  if (!pictures)
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return type === 'webgl2' ? null : get.call(this, type, ...rest);
      };
    });
  const folder = process.env.TOOL || path.join(__dirname, '..');
  await page.goto('file://' + path.resolve(folder, 'index.html') + (hash && '#' + hash));
  await page.waitForTimeout(600);
  return { browser, page, errors };
}

// Runs one test file: body(check, ...) reports through check(name, passed, details).
async function run(body) {
  let failed = 0;
  const check = (name, passed, details = '') => {
    if (!passed) failed++;
    console.log(passed ? 'ok  ' : 'FAIL', name, details);
  };
  try {
    await body(check);
  } catch (e) {
    check('no crash', false, e.stack);
  }
  process.exitCode = failed ? 1 : 0;
}

module.exports = { open, run };
