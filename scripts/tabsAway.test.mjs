import assert from 'node:assert/strict';
import { test } from 'node:test';

import { followBar, followPace, followScroll, unlessBarLeads } from '../src/lib/tabsAway.ts';

const end = 1000;
/** Scrolls through the positions, one after the other, and says after each whether the tabs are away. */
function scroll(positions, start = { away: false, turn: null }, length = end) {
  let tabs = start;
  return positions.map((offset) => (tabs = followScroll(tabs, offset, length)).away);
}

test('the tabs go after 80px down and are back after 48px up', () => {
  assert.deepEqual(scroll([200, 279, 280, 400, 353, 352]), [false, false, true, true, true, false]);
});

test('counted from where the scroll last turned, so small steps add up and a resting thumb does nothing', () => {
  assert.deepEqual(scroll([300, 330, 360, 380]), [false, false, false, true]);
  assert.deepEqual(scroll([300, 310, 300, 310, 300, 310]), [false, false, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 395, 400, 395, 400]), [false, true, true, true, true, true]);
});

test('small ups and downs of the thumb change nothing, whether they are there or away', () => {
  const small = [500, 550, 520, 570, 530, 575, 540];
  assert.deepEqual(scroll(small), small.map(() => false));
  assert.deepEqual(scroll(small, { away: true, turn: 500 }), small.map(() => true));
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
});

test('there once the page has reached its end, and they stay as it scrolls back up', () => {
  assert.deepEqual(scroll([300, 400, 995, 1000]), [false, true, true, false]);
  assert.deepEqual(scroll([300, 400, 1000, 1060, 1030, 1000]), [false, true, false, false, false, false]);
  assert.deepEqual(scroll([300, 400, 1000, 995, 950, 700]), [false, true, false, false, false, false]);
  // Short of it they still come with 48px up
  assert.deepEqual(scroll([300, 400, 960, 950, 912]), [false, true, true, true, false]);
  // A page gliding to its end by itself brings them too
  assert.deepEqual(followScroll({ away: true, turn: 500 }, 1000, end, true), { away: false, turn: 1000 });
});

test('near the end, tabs that are there stay', () => {
  assert.deepEqual(scroll([790, 879, 1000]), [false, true, false]);
  assert.deepEqual(scroll([800, 850, 880, 960, 1000, 970, 1000]), [false, false, false, false, false, false, false]);
});

test('a short page hides them on the way down, and has them back with its end', () => {
  assert.deepEqual(scroll([0, 60, 130, 250, 500], undefined, 500), [false, false, true, true, false]);
  // A list of eleven recipes on a phone
  assert.deepEqual(scroll([0, 60, 120, 250, 300], undefined, 300), [false, false, true, true, false]);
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
  assert.deepEqual(followScroll({ away: false, turn: 100 }, 500, end, true), { away: false, turn: 500 });
  assert.deepEqual(followScroll({ away: true, turn: 500 }, 300, end, true), { away: true, turn: 300 });
  assert.deepEqual(followScroll({ away: true, turn: 500 }, 0, end, true), { away: false, turn: 0 });
});

test('with a browser bar that goes, the tabs go and come as far as it does, and never turn back for it', () => {
  assert.equal(followBar(0, 0, 0.4), 0.4);
  assert.equal(followBar(0.4, 0.4, 1), 1);
  assert.equal(followBar(1, 1, 0.7), 0.7);
  // Brought back while the bar was away: they stay as it comes
  assert.equal(followBar(0, 1, 0.5), 0);
  assert.equal(followBar(0.8, 0.2, 0.5), 0.8);
});

test('where the browser bar leads, the scroll alone moves the tabs only once that bar is where they are going', () => {
  const there = { away: false, turn: 0 };
  const away = { away: true, turn: 500 };
  assert.equal(unlessBarLeads(there, away, 0.5, false).away, false);
  assert.equal(unlessBarLeads(there, away, 1, false).away, true);
  assert.equal(unlessBarLeads(away, there, 0.5, false).away, true);
  assert.equal(unlessBarLeads(away, there, 0, false).away, false);
  // At the page's top and end they are back whatever the bar does
  assert.equal(unlessBarLeads(away, there, 1, true).away, false);
});
