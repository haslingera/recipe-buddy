import assert from 'node:assert/strict';
import { test } from 'node:test';

import { followScroll, tabsThere } from '../src/lib/tabsAway.ts';

const end = 1000;
/** Tabs that are there or away with the page at `at`, long after it was last scrolled. */
const resting = (away, at) => ({ ...tabsThere, away, furthest: at });
/** Scrolls through the positions, `every` ms apart, and says after each whether the tabs are away. */
function scroll(positions, { start = tabsThere, length = end, every = 1000 } = {}) {
  let tabs = start;
  return positions.map((offset, index) => (tabs = followScroll(tabs, offset, length, (index + 1) * every)).away);
}

test('the tabs go with the first move down and are back with the first move up', () => {
  assert.deepEqual(scroll([200, 211, 212, 400, 389, 388]), [false, false, true, true, true, false]);
});

test('small steps add up, both ways, and a trembling finger does nothing', () => {
  assert.deepEqual(scroll([300, 304, 308, 312]), [false, false, false, true]);
  assert.deepEqual(scroll([300, 400, 396, 392, 388]), [false, true, true, true, false]);
  assert.deepEqual(scroll([300, 310, 300, 310, 300, 310]), [false, false, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 395, 400, 395, 400]), [false, true, true, true, true, true]);
});

test('a flick has them go as any other scroll down', () => {
  assert.deepEqual(scroll([0, 60, 200, 400, 600], { every: 16 }), [false, false, true, true, true]);
});

test('up and down again and again only the first move counts, whichever way it goes', () => {
  const frantic = [500, 300, 600, 250, 550, 300, 700, 400];
  assert.deepEqual(scroll(frantic, { start: resting(true, 500), every: 300 }), [true, ...frantic.slice(1).map(() => false)]);
  assert.deepEqual(scroll([500, 700, 400, 650, 300, 600], { start: resting(false, 500), every: 300 }), [false, true, true, true, true, true]);
});

test('turned round quickly, they follow once the page has gone that way for a while', () => {
  // Up at 200ms has them back, down at 300ms is too quick, and from 700ms on it has gone down for long enough
  assert.deepEqual(scroll([400, 300, 350, 400, 450, 500, 550], { start: resting(true, 400), every: 100 }), [true, false, false, false, false, false, true]);
  // The same the other way
  assert.deepEqual(scroll([400, 500, 450, 400, 350, 300, 250], { start: resting(false, 400), every: 100 }), [false, true, true, true, true, true, false]);
});

test('a longer way up and then down is no quick turn, nor is one after a pause', () => {
  assert.deepEqual(scroll([600, 500, 450, 400, 350, 300, 312], { start: resting(true, 600), every: 100 }), [true, false, false, false, false, false, true]);
  assert.deepEqual(scroll([600, 580, 592], { start: resting(true, 600), every: 450 }), [true, false, true]);
});

test('scrolled on after a pause is a new move, so turning round right after it is quick', () => {
  let tabs = resting(true, 600);
  const away = [[600, 0], [500, 100], [480, 1500], [520, 1600], [440, 1750]].map(([at, now]) => (tabs = followScroll(tabs, at, end, now)).away);
  assert.deepEqual(away, [true, false, false, false, false]);
});

test('from the top they go only once the title has finished shrinking', () => {
  assert.deepEqual(scroll([0, 40, 80, 119, 120]), [false, false, false, false, true]);
  assert.deepEqual(scroll([0, 120, 115, 120, 115]), [false, true, true, true, true]);
  assert.deepEqual(scroll([0, 130, 90, 110, 119, 120]), [false, true, false, false, false, true]);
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
  assert.deepEqual(scroll([880, 900, 930, 960, 1000, 970, 1000]), [false, false, false, false, false, false, false]);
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
  // Nor does it count as the person scrolling up afterwards, or as a turn
  assert.equal(followScroll(glided, 295, end, 10).away, true);
  assert.equal(followScroll(glided, 288, end, 20).away, false);
  assert.equal(followScroll(resting(true, 500), 0, end, 0, true).away, false);
});
