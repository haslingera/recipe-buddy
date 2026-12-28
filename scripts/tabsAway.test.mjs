import assert from 'node:assert/strict';
import { test } from 'node:test';

import { downAt, followScroll, settlesAt, startWhenOut, staysIn } from '../src/lib/tabsAway.ts';

const travel = 86;
const end = 2000;
/** Scrolls through the positions, one after the other, and says after each how far down the tabs are. */
function scroll(positions, start = staysIn, length = end) {
  let from = start;
  return positions.map((offset) => {
    from = followScroll(from, offset, length, travel);
    return Math.min(downAt(from, offset, travel), Math.max(0, length - offset));
  });
}
/** As far as the page scrolls, in steps of a few px, as a finger does. */
const drag = (...stops) => [stops[0], ...stops.slice(1).flatMap((to, index) => {
  const from = stops[index];
  const steps = Math.ceil(Math.abs(to - from) / 4);
  return Array.from({ length: steps }, (_, step) => from + ((to - from) * (step + 1)) / steps);
})];
const last = (list) => list[list.length - 1];

test('48px down they start to go, then 1px for each px, and stay out after 86', () => {
  assert.deepEqual(scroll([300, 340, 348, 358, 400, 434, 500]), [0, 0, 0, 10, 52, 86, 86]);
});

test('48px up they start to come back, then 1px for each px', () => {
  assert.equal(last(scroll(drag(300, 700, 652))), 86);
  assert.equal(last(scroll(drag(300, 700, 632))), 66);
  assert.equal(last(scroll(drag(300, 700, 566))), 0);
});

test('on their way they follow both ways, without waiting', () => {
  assert.equal(last(scroll(drag(300, 388))), 40);
  assert.equal(last(scroll(drag(300, 388, 378))), 30);
  assert.equal(last(scroll(drag(300, 388, 378, 398))), 50);
});

test('small ups and downs of the thumb change nothing, whether they are in or out', () => {
  const small = drag(500, 540, 510, 545, 505, 540);
  assert.deepEqual([...new Set(scroll(small))], [0]);
  const out = scroll(drag(300, 700, 660, 690, 655, 700, 660));
  assert.deepEqual([...new Set(out.slice(-60))], [86]);
});

test('from the top the title goes first: nothing before 120px, and all the way in again by then', () => {
  assert.deepEqual([...new Set(scroll(drag(0, 120)))], [0]);
  assert.equal(last(scroll(drag(0, 163))), 43);
  const up = drag(0, 220, 0);
  scroll(up).forEach((down, index) => up[index] <= 120 && assert.equal(down, 0));
  // Never further down than the page is past it
  scroll(up).forEach((down, index) => assert.ok(down <= Math.max(0, up[index] - 120)));
});

test('a flick, with few scroll events far apart, ends in the same place', () => {
  assert.deepEqual(scroll([300, 320, 900]), [0, 0, 86]);
  assert.deepEqual(scroll([300, 900, 400]), [0, 86, 0]);
  assert.deepEqual(scroll([300, 900, 0]), [0, 86, 0]);
});

test('with the page’s end they come up, and then stay as it scrolls back up', () => {
  assert.equal(last(scroll(drag(1500, 1960))), 40);
  assert.equal(last(scroll(drag(1500, 2000))), 0);
  assert.deepEqual([...new Set(scroll(drag(1500, 2000, 1700)).slice(-60))], [0]);
  // Bounced past it
  assert.deepEqual(scroll([1500, 1700, 2000, 2060, 2030, 2000, 1990]), [0, 86, 0, 0, 0, 0, 0]);
});

test('turned round before the end they go back down with the page, and come after 48px up', () => {
  assert.equal(last(scroll(drag(1500, 1960, 1980 - 40))), 60);
  assert.equal(last(scroll(drag(1500, 1960, 1960 - 60))), 74);
});

test('without room to go all the way out and come back, tabs that are in stay', () => {
  assert.deepEqual([...new Set(scroll(drag(1790, 2000)))], [0]);
  assert.deepEqual([...new Set(scroll(drag(0, 280), staysIn, 280))], [0]);
  assert.deepEqual([...new Set(scroll(drag(0, 20), staysIn, 20))], [0]);
  // A list of eleven recipes on a phone has it
  assert.ok(scroll(drag(0, 300), staysIn, 300).includes(86));
});

test('a page left scrolled down shows them until it is scrolled', () => {
  assert.deepEqual(scroll([800, 790, 780]), [0, 0, 0]);
});

test('let go on their way they settle to the nearer side', () => {
  assert.equal(settlesAt(400, 443, end, travel), 0);
  assert.equal(settlesAt(400, 444, end, travel), travel);
  assert.equal(settlesAt(400, 400, end, travel), null);
  assert.equal(settlesAt(400, 486, end, travel), null);
});

test('let go near the top they come in, and at the end they stay with the page', () => {
  assert.equal(settlesAt(120, 200, end, travel), 0);
  assert.equal(settlesAt(1900, 1960, end, travel), null);
  assert.equal(settlesAt(1500, 1980, end, travel), null);
});

test('settled out, they wait again before they come back', () => {
  const start = startWhenOut(700, travel);
  assert.equal(downAt(start, 700, travel), travel);
  assert.equal(downAt(start, 652, travel), travel);
  assert.equal(downAt(start, 642, travel), travel - 10);
  // Right under the top there is less to wait
  assert.equal(startWhenOut(210, travel), 120);
});
