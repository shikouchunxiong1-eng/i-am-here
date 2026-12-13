// Run with node --test tests/library-cycle.cjs from the project directory.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

function visit() {
  const window = {};
  for (const file of ['verified.js', 'cycle/memory.js']) {
    runInNewContext(readFileSync(file, 'utf8'), { window, performance });
  }
  return { data: window.archiveData, cycle: window.libraryCycle };
}

test('every prompt has its own English and Chinese echo', () => {
  const { data, cycle } = visit();
  const seen = new Set();
  for (const record of [...data.prompts, ...data.posts]) {
    cycle.remember({id: 1}, record, 0);
    for (const language of ['en', 'zh']) {
      const [line] = cycle.poem(language);
      assert.equal(line.record, record);
      assert.ok(line.text.trim());
      assert.ok(!seen.has(line.text));
      seen.add(line.text);
    }
    cycle.nextRound();
  }
  assert.equal(seen.size, data.order.length * 2);
});

test('different spines count independently, racks count once per stage', () => {
  const { data, cycle } = visit();
  const shown = data.prompts.slice(0, 5);
  for (const [i, record] of shown.entries()) {
    const vol = { id: 1, key: 'shelf-' + i };
    cycle.remember(vol, record, 0);
    cycle.remember(vol, record, 0); // Switching language re-renders this leaf.
    assert.equal(cycle.trace(vol, false), true);
    assert.equal(cycle.trace(vol, false), false);
  }
  assert.equal(cycle.books.size, cycle.limit);
  assert.equal(cycle.rewindPages().length, 5);
  assert.deepEqual(Array.from(cycle.poem('zh'), line => line.record), [shown[0], shown[2], shown[4]]);
  assert.ok(shown.includes(cycle.recalled(1)));
  assert.equal(cycle.recalled(2), undefined);
  for (let id = 1; id <= 5; id++) {
    assert.equal(cycle.trace({ id }, true), true);
    assert.equal(cycle.trace({ id }, true), false);
  }
  assert.equal(cycle.racks.size, cycle.limit);
  cycle.nextRound();
  assert.ok(cycle.returned);
  assert.equal(cycle.books.size + cycle.racks.size + cycle.rewindPages().length, 0);
  assert.equal(cycle.recalled(1), undefined);
  assert.equal(cycle.poem('en').length, 0);
});

test('finishing a single identity book gives a chronological poem and reverse playback', () => {
  const { data, cycle } = visit();
  const shown = Array.from(data.order.slice(-10), id => data.prompts.find(r => r.row === id));
  const vol = {id: 5};
  shown.forEach((record, i) => cycle.remember(vol, record, i));
  assert.deepEqual(Array.from(cycle.poem('en'), line => line.record), [shown[0], shown[5], shown[9]]);
  assert.deepEqual(Array.from(cycle.rewindPages(), page => page.record), shown.slice().reverse());
});

test('only the final archive stage marks a book for the next visit to the shelf', () => {
  const { cycle } = visit();
  assert.equal(cycle.suggestedStage, undefined);
  for (const id of [5, 4, 1, 2, 3]) cycle.trace({ id }, true);
  cycle.nextRound();
  assert.equal(cycle.suggestedStage, 3);
  assert.equal(cycle.racks.size, 0);
  assert.equal(cycle.books.size, 0);
  cycle.trace({ id: 3, key: 'L2-0' }, false);
  assert.equal(cycle.suggestedStage, 3);
  cycle.trace({ id: 3, key: 'vol-3' }, false);
  assert.equal(cycle.suggestedStage, undefined);
  assert.equal(cycle.returned, true);
  assert.equal(visit().cycle.returned, false);
});

test('The eyes stay narrow through both colour changes and petting', () => {
  const window = {};
  runInNewContext(readFileSync('cycle/pearl.js', 'utf8'), { window });
  const eyes = [];
  function checkEyes(color, height) {
    assert.deepEqual(eyes.filter(mark => mark.height > 1), Array(2).fill({ color, width: 2, height }));
    eyes.length = 0;
  }
  const ctx = {
    save() {}, restore() {}, scale() {}, translate() {},
    createRadialGradient() { return { addColorStop() {} }; },
    fillRect(x, y, width, height) {
      const color = this.fillStyle;
      if (color === '#351f1c' || color === '#299cff') eyes.push({ color, width, height });
    },
    globalAlpha: 1
  };
  for (const age of [Infinity, .48]) {
    window.cycleCat.tabbyEyes(ctx, 0, 0, 2, age, false);
    checkEyes('#351f1c', 5);
    window.cycleCat.draw(ctx, 0, 0, 2, age, 0, 0, 1, false);
    checkEyes('#299cff', 7);
    window.cycleCat.tabbyEyes(ctx, 0, 0, 2, age, true);
    checkEyes('#299cff', 5);
  }
});

function audioVisit(loop = true) {
  const window = loop ? { libraryCycle: visit().cycle } : {};
  const document = new EventTarget();
  // With no audio device the browser cannot start playback. Scene selection
  // and the listener's preference must still work before the first gesture.
  runInNewContext(readFileSync('audio.js', 'utf8'), {
    window, document, Audio: class {}, Event, clearTimeout
  });
  return { audio: window.studyAudio, cycle: window.libraryCycle, document };
}

test('music starts enabled only in the loop edition and the last track stays hidden until return', () => {
  assert.equal(audioVisit(false).audio.isPlaying(), false);
  const { audio, cycle } = audioVisit();
  assert.equal(audio.isPlaying(), true);
  assert.match(audio.getTrack().en, /Midnight Study Desk/);
  assert.match(audio.nextTrack(-1).en, /I Am a Robot/);
  assert.match(audio.nextTrack().en, /Midnight Study Desk/);
  audio.switchToAwakenedTrack();
  assert.match(audio.getTrack().en, /I Am a Robot/);
  cycle.nextRound();
  audio.restoreWarmTrack();
  assert.match(audio.getTrack().zh, /留着的灯/);
  assert.equal(audio.isPlaying(), true);
  assert.match(audio.nextTrack().en, /Midnight Study Desk/);
  assert.match(audio.nextTrack(-1).en, /A Light Left On/);
});

test('a manual pause survives the awakening, the return and unrelated gestures', () => {
  const { audio, cycle, document } = audioVisit();
  assert.equal(audio.togglePlay(), false);
  audio.switchToAwakenedTrack();
  document.dispatchEvent(new Event('click'));
  assert.equal(audio.isPlaying(), false);
  cycle.nextRound();
  audio.restoreWarmTrack();
  document.dispatchEvent(new Event('keydown'));
  assert.equal(audio.isPlaying(), false);
  assert.equal(audio.spectrum(false), null);
  assert.match(audio.getTrack().en, /A Light Left On/);
  assert.equal(audio.togglePlay(), true);
});
