import assert from 'node:assert/strict';
import { test } from 'node:test';

import { followPace, followScroll } from '../src/lib/tabsAway.ts';

const end = 1000;
/** Scrolls through the positions, one after the other, and says after each whether the tabs are away. */
function scroll(positions, start = { away: false, turn: null }, length = end) {
  let tabs = start;
  return positions.map((offset) => (tabs = followScroll(tabs, offset, length)).away);
}

test('the tabs go after 24px down and are back after 12px up', () => {
  assert.deepEqual(scroll([200, 220, 224, 400, 390, 388]), [false, false, true, true, true, false]);
});

test('counted from where the scroll last turned, so small steps add up and a resting thumb does nothing', () => {
  assert.deepEqual(scroll([300, 310, 320, 324]), [false, false, false, true]);
  assert.deepEqual(scroll([300, 310, 300, 310, 300, 310]), [false, false, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 395, 400, 395, 400]), [false, true, true, true, true, true]);
});

test('from the top they go only once the title has finished shrinking, and a resting thumb there does nothing', () => {
  assert.deepEqual(scroll([0, 40, 80, 119, 120]), [false, false, false, false, true]);
  assert.deepEqual(scroll([0, 120, 115, 120, 115]), [false, true, true, true, true]);
});

test('back near the top, also bounced past it', () => {
  assert.deepEqual(scroll([300, 400, 95]), [false, true, false]);
  assert.deepEqual(scroll([0, -60, 0]), [false, false, false]);
});

test('there once the page has reached its end, and they stay as it scrolls back up', () => {
  assert.deepEqual(scroll([300, 400, 995, 1000]), [false, true, true, false]);
  assert.deepEqual(scroll([300, 400, 1000, 1060, 1030, 1000]), [false, true, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 1000, 995, 950, 700]), [false, true, false, false, false, false]);
  // Short of it they still come with 12px up
  assert.deepEqual(scroll([300, 400, 960, 950, 948]), [false, true, true, true, false]);
  // A page gliding to its end by itself brings them too
  assert.deepEqual(followScroll({ away: true, turn: 500 }, 1000, end, true), { away: false, turn: 1000, stays: true });
});

test('near the end, tabs that are there stay', () => {
  assert.deepEqual(scroll([700, 759, 1000]), [false, true, false]);
  assert.deepEqual(scroll([750, 780, 900, 960, 1000, 970, 1000]), [false, false, false, false, false, false, false]);
});

test('back near the end they stay while one flicks up and down there, until the page is well away from it', () => {
  assert.deepEqual(scroll([1000, 1500, 2000, 1600, 1700, 1450, 1900, 2000], undefined, 2000), [false, true, false, false, false, false, false, false]);
  // Also back by scrolling up, before they came with the end
  assert.deepEqual(scroll([1000, 1600, 1580, 1700, 1500, 1750], undefined, 2000), [false, true, false, false, false, false]);
  // Well away from it, they go again
  assert.deepEqual(scroll([1000, 2000, 1300, 1340, 790, 830], undefined, 2000), [false, false, false, false, false, true]);
  // A short page still hides them on the way down
  assert.deepEqual(scroll([0, 60, 130, 250, 500], undefined, 500), [false, false, true, true, false]);
});

test('flicked towards the end they stay, as they would only come straight back, and go once it slows down', () => {
  const there = { away: false, turn: 300 };
  // 1500 left at 3.5px a millisecond: there in less time than it takes them to be gone
  assert.equal(followScroll(there, 500, 2000, false, 3.5).away, false);
  assert.equal(followScroll(there, 500, 2000, false, 0.5).away, true);
  // A long page has them go at once
  assert.equal(followScroll(there, 500, 9000, false, 3.5).away, true);
});

test('the speed counts once a scroll has gone one way for a moment, and falls gradually', () => {
  const paces = (steps) => {
    let pace = null;
    return steps.map(([offset, time]) => (pace = followPace(pace, offset, time)).speed);
  };
  assert.deepEqual(paces([[0, 1000], [30, 1050], [230, 1100], [430, 1150]]), [Infinity, Infinity, 4, 4]);
  // Turned round, or after a pause, it isn't known again
  assert.deepEqual(paces([[0, 0], [200, 100 - 1], [400, 150], [300, 200], [310, 400]]).slice(2), [200 / 51, Infinity, Infinity]);
  const slowing = paces([[0, 0], [200, 50], [400, 100], [401, 150], [402, 200]]);
  assert.equal(slowing[2], 4);
  assert.ok(slowing[3] > 3 && slowing[4] < slowing[3]);
});

test('a page left scrolled down shows them until it is scrolled down again', () => {
  assert.deepEqual(scroll([800, 790, 780]), [false, false, false]);
});

test('a page with hardly anything to scroll keeps them', () => {
  assert.deepEqual(scroll([0, 10, 20], undefined, 20), [false, false, false]);
  assert.deepEqual(scroll([0, 60, 119], undefined, 119), [false, false, false]);
  assert.deepEqual(scroll([0, 130, 200], undefined, 240), [false, false, false]);
});

test('a page moving by itself changes nothing, but its top still brings them back', () => {
  assert.deepEqual(followScroll({ away: false, turn: 100 }, 500, end, true), { away: false, turn: 500, stays: false });
  assert.deepEqual(followScroll({ away: true, turn: 500 }, 300, end, true), { away: true, turn: 300, stays: false });
  assert.deepEqual(followScroll({ away: true, turn: 500 }, 0, end, true), { away: false, turn: 0 });
});
