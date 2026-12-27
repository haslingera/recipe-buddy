import assert from 'node:assert/strict';
import { test } from 'node:test';

import { followFinger, followScroll, tabsThere } from '../src/lib/tabsAway.ts';

const end = 1000;
/** Tabs that are there or away with the page at `at`. */
const resting = (away, at) => ({ ...tabsThere, away, furthest: at });
/** Scrolls through the positions, one after the other ('down' and 'lift': the finger), and says after each position whether the tabs are away. */
function scroll(steps, { start = tabsThere, length = end } = {}) {
  let tabs = start;
  const away = [];
  for (const step of steps) {
    if (typeof step === 'string') tabs = followFinger(tabs, step === 'down');
    else away.push((tabs = followScroll(tabs, step, length)).away);
  }
  return away;
}

test('the tabs go 12px down and are back 12px up', () => {
  assert.deepEqual(scroll([200, 211, 212, 400, 389, 388, 400]), [false, false, true, true, true, false, true]);
});

test('small steps add up, both ways, and a trembling finger does nothing', () => {
  assert.deepEqual(scroll([300, 304, 308, 312]), [false, false, false, true]);
  assert.deepEqual(scroll([300, 400, 396, 392, 388]), [false, true, true, true, false]);
  assert.deepEqual(scroll([300, 310, 300, 310, 300, 310]), [false, false, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 395, 400, 395, 400]), [false, true, true, true, true, true]);
});

test('back under a finger they stay until it is lifted and the page is touched again', () => {
  assert.deepEqual(scroll(['down', 300, 400, 350, 450, 300, 500]), [false, true, false, false, false, false]);
  // Also when they were away as the finger came
  assert.deepEqual(scroll(['down', 400, 350, 450, 300], { start: resting(true, 400) }), [true, false, false, false]);
  // Lifted, the page rolls on without them going; the next touch counts again
  assert.deepEqual(scroll(['down', 400, 350, 450, 'lift', 550, 'down', 550, 600], { start: resting(true, 400) }), [true, false, false, false, false, true]);
});

test('there already, a move up under the finger holds nothing', () => {
  assert.deepEqual(scroll(['down', 400, 350, 400]), [false, false, true]);
});

test('each flick counts, down or up, also while the page still rolls', () => {
  const flicks = ['down', 300, 330, 'lift', 500, 600, 'down', 600, 560, 'lift', 400, 'down', 400, 430, 'lift', 600];
  assert.deepEqual(scroll(flicks), [false, true, true, true, true, false, false, false, true, true]);
});

test('back once the finger is lifted, they go with the next touch as usual', () => {
  assert.deepEqual(scroll(['down', 500, 492, 'lift', 460, 'down', 460, 480], { start: resting(true, 500) }), [true, true, false, false, true]);
});

test('from the top they go only once the title has finished shrinking', () => {
  assert.deepEqual(scroll([0, 40, 80, 119, 120]), [false, false, false, false, true]);
  assert.deepEqual(scroll([0, 120, 115, 120, 115]), [false, true, true, true, true]);
  assert.deepEqual(scroll([0, 130, 90, 110, 119, 120]), [false, true, false, false, false, true]);
});

test('back near the top, also bounced past it', () => {
  assert.deepEqual(scroll([300, 400, 95]), [false, true, false]);
  assert.deepEqual(scroll([0, -60, 0, 120]), [false, false, false, true]);
});

test('there once the page has reached its end, and they stay as it scrolls back up', () => {
  assert.deepEqual(scroll([300, 400, 995, 1000]), [false, true, true, false]);
  assert.deepEqual(scroll([300, 400, 1000, 1060, 1030, 1000]), [false, true, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 1000, 995, 950, 700]), [false, true, false, false, false, false]);
  // Short of it they still come with a move up
  assert.deepEqual(scroll([300, 400, 960, 950, 948]), [false, true, true, true, false]);
  // A page gliding to its end by itself brings them too
  assert.equal(followScroll(resting(true, 500), 1000, end, true).away, false);
});

test('near the end, tabs that are there stay', () => {
  assert.deepEqual(scroll([790, 879, 1000]), [false, true, false]);
  assert.deepEqual(scroll([880, 900, 930, 960, 1000, 970, 1000]), Array(7).fill(false));
});

test('a short page hides them on the way down, and has them back with its end', () => {
  // A list of eleven recipes on a phone
  assert.deepEqual(scroll([0, 60, 120, 250, 300], { length: 300 }), [false, false, true, true, false]);
});

test('a page with hardly anything to scroll keeps them', () => {
  assert.deepEqual(scroll([0, 10, 20], { length: 20 }), [false, false, false]);
  assert.deepEqual(scroll([0, 60, 119], { length: 119 }), [false, false, false]);
  assert.deepEqual(scroll([0, 130, 200], { length: 240 }), [false, false, false]);
});

test('a page moving by itself changes nothing, but its top still brings them back', () => {
  assert.equal(followScroll(resting(false, 100), 500, end, true).away, false);
  const glided = followScroll(resting(true, 500), 300, end, true);
  assert.equal(glided.away, true);
  // Nor does it count as the person scrolling up afterwards
  assert.equal(followScroll(glided, 295, end).away, true);
  assert.equal(followScroll(glided, 288, end).away, false);
  assert.equal(followScroll(resting(true, 500), 0, end, true).away, false);
});
