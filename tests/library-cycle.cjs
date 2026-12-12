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
