// With Playwright installed, serve the project and pass the URL as BASE.
// Run with node tests/folio-turn.cjs to check the folded paper in Chromium.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function check(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: true, reducedMotion: 'no-preference'
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.BASE || 'http://127.0.0.1:8000/cycle/');
  await page.evaluate(() => openStudyBook(studyRoom.getVolumes()[0]));
  await page.locator('#readerOverlay').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));

  for (const direction of [1, -1]) {
    const result = await page.evaluate(direction => {
      const target = leftPage.getBoundingClientRect();
      const source = sheet.getBoundingClientRect();
      advance(direction);
      const layer = book.querySelector('.folio-turn');
      const animations = layer.getAnimations({ subtree: true });
      // Freeze on the last instant before removal (first instant in reverse).
      for (const a of animations) {
        a.pause();
        a.currentTime = direction > 0 ? a.effect.getTiming().duration - .001 : 0;
      }
      const back = layer.querySelector('.leaf-back').getBoundingClientRect();
      const offset = target.width ? Math.max(...['left','right','top','bottom']
        .map(edge => Math.abs(target[edge] - back[edge]))) : 0;
      const ids = Array.from(document.querySelectorAll('[id]'), el => el.id);
      animations.forEach(a => a.finish());
      return { offset, duplicateIds: ids.length - new Set(ids).size,
        mobile: !target.width, sheetWidth: source.width, leftWidth: target.width };
    }, direction);
    assert.equal(result.mobile, width <= 640);
    if (!result.mobile) assert(Math.abs(result.sheetWidth - result.leftWidth) < .05);
    assert(result.offset < .1, 'The leaf must land flush with the left page');
    assert.equal(result.duplicateIds, 0);
    await page.waitForFunction(() => !turning);
    assert.equal(await page.locator('.folio-turn').count(), 0);
    assert.equal(await page.locator('#sheet .question-title').getAttribute('href'),
      await page.evaluate(() => pageRecords[group].source));
  }

  // The last-page hint can wrap differently on narrow screens.
  await page.evaluate(() => { group = 8; render(); });
  const before = await page.locator('#book').boundingBox();
  await page.locator('#next').tap();
  await page.waitForFunction(() => group === 9 && !turning);
  assert.deepEqual(await page.locator('#book').boundingBox(), before);
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => turning);
  await page.setViewportSize({ width: width > 640 ? 390 : 820, height: 760 });
  await page.waitForFunction(() => group === 8 && !turning);
  assert.equal(await page.locator('.folio-turn').count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(width, height, 'passed');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const size of [[1280,820], [1111,732], [844,390], [390,844], [320,568]]) {
      await check(browser, ...size);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
