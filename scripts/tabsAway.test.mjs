import assert from 'node:assert/strict';
import { test } from 'node:test';

import { followScroll, tabsThere } from '../src/lib/tabsAway.ts';

const end = 1000;
/** Tabs that are there or away with the page at `at`, long after it was last scrolled up. */
const resting = (away, at) => ({ ...tabsThere, away, turn: at, lowest: at });
/** Scrolls through the positions, `every` ms apart, and says after each whether the tabs are away. */
function scroll(positions, { start = tabsThere, length = end, every = 1000 } = {}) {
  let tabs = start;
  return positions.map((offset, index) => (tabs = followScroll(tabs, offset, length, (index + 1) * every)).away);
}

test('the tabs go after 80px down and are back with the first move up', () => {
  assert.deepEqual(scroll([200, 279, 280, 400, 389, 388]), [false, false, true, true, true, false]);
});

test('small steps add up, both ways, and a trembling finger does nothing', () => {
  assert.deepEqual(scroll([300, 330, 360, 380]), [false, false, false, true]);
  assert.deepEqual(scroll([300, 400, 396, 392, 388]), [false, true, true, true, false]);
  assert.deepEqual(scroll([300, 310, 300, 310, 300, 310]), [false, false, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 395, 400, 395, 400]), [false, true, true, true, true, true]);
});

test('a flick has them go as any other scroll down', () => {
  assert.deepEqual(scroll([0, 60, 200, 400, 600], { every: 16 }), [false, false, true, true, true]);
});

test('down right after up they stay, and go once the page has not been scrolled up for a moment', () => {
  assert.deepEqual(scroll([300, 500, 400, 500, 600, 700], { every: 250 }), [false, true, false, false, false, true]);
  // The way down counts from where it turned, also while they may not go yet
  assert.deepEqual(scroll([300, 500, 400, 440, 470, 479, 480], { every: 250 }), [false, true, false, false, false, false, true]);
});

test('up and down again and again they come back once and stay', () => {
  const frantic = [500, 300, 600, 250, 550, 300, 700, 400];
  assert.deepEqual(scroll(frantic, { start: resting(true, 480), every: 300 }), [true, ...frantic.slice(1).map(() => false)]);
  assert.deepEqual(scroll([400, 600, 300, 550, 300, 600], { start: resting(false, 500), every: 300 }), Array(6).fill(false));
});

test('from the top they go only once the title has finished shrinking, and a resting thumb there does nothing', () => {
  assert.deepEqual(scroll([0, 40, 80, 119, 120]), [false, false, false, false, true]);
  assert.deepEqual(scroll([0, 120, 115, 120, 115]), [false, true, true, true, true]);
  // Back up there, the way down counts from where it turned
  assert.deepEqual(scroll([0, 130, 90, 130, 90, 169, 170]), [false, true, false, false, false, false, true]);
});

test('back near the top, also bounced past it', () => {
  assert.deepEqual(scroll([300, 400, 95]), [false, true, false]);
  assert.deepEqual(scroll([0, -60, 0]), [false, false, false]);
  // The bounce isn't scrolling up, so scrolling down right after it has them go
  assert.deepEqual(scroll([0, -60, 0, 120], { every: 50 }), [false, false, false, true]);
});

test('there once the page has reached its end, and they stay as it scrolls back up', () => {
  assert.deepEqual(scroll([300, 400, 995, 1000]), [false, true, true, false]);
  assert.deepEqual(scroll([300, 400, 1000, 1060, 1030, 1000]), [false, true, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 1000, 995, 950, 700]), [false, true, false, false, false, false]);
  // Short of it they still come with a move up
  assert.deepEqual(scroll([300, 400, 960, 950, 948]), [false, true, true, true, false]);
  // A page gliding to its end by itself brings them too
  assert.equal(followScroll(resting(true, 500), 1000, end, 0, true).away, false);
});

test('near the end, tabs that are there stay', () => {
  assert.deepEqual(scroll([790, 879, 1000]), [false, true, false]);
  assert.deepEqual(scroll([800, 850, 880, 960, 1000, 970, 1000]), [false, false, false, false, false, false, false]);
});

test('a short page hides them on the way down, and has them back with its end', () => {
  assert.deepEqual(scroll([0, 60, 130, 250, 500], { length: 500 }), [false, false, true, true, false]);
  // A list of eleven recipes on a phone
  assert.deepEqual(scroll([0, 60, 120, 250, 300], { length: 300 }), [false, false, true, true, false]);
});

test('a page left scrolled down shows them until it is scrolled down again', () => {
  assert.deepEqual(scroll([800, 790, 780]), [false, false, false]);
});

test('a page with hardly anything to scroll keeps them', () => {
  assert.deepEqual(scroll([0, 10, 20], { length: 20 }), [false, false, false]);
  assert.deepEqual(scroll([0, 60, 119], { length: 119 }), [false, false, false]);
  assert.deepEqual(scroll([0, 130, 200], { length: 240 }), [false, false, false]);
});

test('a page moving by itself changes nothing, but its top still brings them back', () => {
  assert.equal(followScroll(resting(false, 100), 500, end, 0, true).away, false);
  const glided = followScroll(resting(true, 500), 300, end, 0, true);
  assert.equal(glided.away, true);
  // Nor does it count as the person scrolling up, then or afterwards
  assert.equal(glided.upAt, -Infinity);
  assert.equal(followScroll(glided, 295, end, 10).away, true);
  assert.equal(followScroll(resting(true, 500), 0, end, 0, true).away, false);
});
