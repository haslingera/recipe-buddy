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

/** Scrolls along the points [ms, offset], with an event every 16ms, and says when the tabs went or came. */
function play(points, start, length = end) {
  let tabs = start;
  const changes = [];
  for (let index = 1; index < points.length; index += 1) {
    const [[from, a], [to, b]] = [points[index - 1], points[index]];
    for (let now = from; now < to; now += 16) {
      const at = Math.round(a + ((b - a) * (now - from)) / (to - from));
      // Resting there are no events
      if (at === tabs.furthest) continue;
      const next = followScroll(tabs, at, length, now);
      if (next.away !== tabs.away) changes.push([now, next.away ? 'go' : 'come']);
      tabs = next;
    }
  }
  return changes;
}

test('scrolled up and down quickly, they follow once the page has gone one way for a while', () => {
  // Up has them back, down 200ms later is too quick, and 1200ms further on it is calm again
  const down = play([[0, 1000], [200, 800], [2200, 2800]], resting(true, 1000), 5000);
  assert.deepEqual(down.map(([, change]) => change), ['come', 'go']);
  assert.ok(down[1][0] >= 1400 && down[1][0] < 1450);
  const up = play([[0, 3000], [200, 3200], [2200, 1200]], resting(false, 3000), 5000);
  assert.deepEqual(up.map(([, change]) => change), ['go', 'come']);
});

test('one slower swing or a short rest between quick ones changes nothing', () => {
  const slower = [[0, 1000], [250, 700], [500, 1000], [1400, 400], [1700, 700], [2000, 400], [2300, 700]];
  assert.equal(play(slower, resting(true, 1000), 5000).length, 1);
  const rests = [[0, 1000], [250, 700], [500, 1000], [900, 1000], [1100, 1200], [1500, 1200], [1700, 900]];
  assert.equal(play(rests, resting(true, 1000), 5000).length, 1);
});

test('a longer way up and then down is no quick turn, nor is one after a rest', () => {
  assert.deepEqual(play([[0, 1000], [600, 700], [700, 800]], resting(true, 1000)).map(([, change]) => change), ['come', 'go']);
  const rested = [[0, 1000], [200, 800], [400, 1000], [1100, 1000], [1200, 1100]];
  assert.deepEqual(play(rested, resting(true, 1000), 5000).map(([, change]) => change), ['come', 'go']);
});

test('after a rest it is calm again, also when the first step is a tiny one', () => {
  const quick = { ...resting(false, 500), way: 'up', quick: true, since: 0, last: 0 };
  let tabs = quick;
  const away = [[505, 600], [510, 616], [520, 632]].map(([at, now]) => (tabs = followScroll(tabs, at, end, now)).away);
  assert.deepEqual(away, [false, false, true]);
});

test('scrolled on after a rest is a new move, so turning round right after it is quick', () => {
  let tabs = resting(true, 600);
  const away = [[600, 0], [500, 100], [480, 1500], [520, 1600], [440, 1750]].map(([at, now]) => (tabs = followScroll(tabs, at, end, now)).away);
  assert.deepEqual(away, [true, false, false, false, false]);
});

test('coming up with the end they come all the way, however quickly the page is turned round there', () => {
  assert.deepEqual(play([[0, 700], [200, 980], [400, 700], [600, 950]], { ...resting(true, 700), quick: true }).map(([, change]) => change), ['come']);
});

// The owner's recording of Settings (December 2026), scrolled up and down quickly after the first way down: [ms, offset]
const recorded = [
  [0, 212], [468, 226], [725, 742], [907, 971], [1157, 1130], [1439, 1196], [1524, 1161], [1748, 666], [1840, 690],
  [1998, 1044], [2074, 1030], [2165, 818], [2466, 818], [2675, 1019], [2824, 1085], [3215, 526], [3274, 546],
  [3416, 893], [3475, 941], [3749, 355], [3817, 375], [3974, 751], [4009, 751], [4283, 163], [4367, 209], [4491, 516],
  [4559, 499], [4717, 171], [4783, 174], [4825, 232], [4958, 593], [5008, 592], [5266, 0], [5375, 22], [5577, 467],
  [5752, 707], [6118, 930], [6518, 974], [7000, 917], [7292, 611], [7359, 638], [7534, 1043], [7642, 856], [7760, 739],
  [8027, 663], [8245, 1222], [8301, 1278], [8360, 1196], [8618, 603], [8692, 578], [8743, 630], [8992, 1170],
  [9244, 1018], [9719, 1009], [9776, 1063], [9960, 1454], [10036, 1431], [10236, 1063], [10451, 847], [10569, 879],
  [10785, 1348], [10853, 1341], [10911, 1257], [11093, 818], [11177, 859], [11352, 1256], [11604, 1027], [11778, 982],
  [11844, 1119], [11944, 1433], [12003, 1402], [12119, 1052], [12203, 1075], [12320, 1451], [12404, 1447],
  [12520, 1277], [12671, 1252], [12878, 1255], [12969, 1452], [13139, 1448], [13337, 910], [13421, 945], [13579, 1289],
  [13637, 1385], [13679, 1382], [13712, 1338], [13811, 1003], [13945, 648], [14037, 665], [14173, 1003], [14254, 1090],
  [14505, 638], [14680, 423], [14906, 282], [15212, 214], [15305, 237], [15488, 656], [15663, 914], [15712, 886],
  [15855, 418], [15882, 418], [16072, 797], [16238, 1042], [16314, 967], [16521, 431], [16605, 454], [16788, 826],
  [16880, 805], [17088, 406], [17148, 407], [17247, 481], [17515, 837], [17915, 994], [18014, 977], [18138, 613],
  [18180, 613], [18230, 695], [18355, 1145], [18413, 1107], [18522, 728], [18556, 729], [18622, 879], [18714, 1239],
  [18798, 1206], [18972, 752], [19032, 753], [19081, 824], [19307, 1451], [19523, 1419], [19756, 841], [19883, 843],
  [20107, 1018], [20381, 1079], [20524, 811], [20564, 811], [20608, 861], [20731, 1198], [20782, 1185], [20899, 1019],
  [21050, 970], [22699, 962],
];

test('the recording: they go with the first way down, are back with the first way up, and stay', () => {
  assert.deepEqual(play(recorded, tabsThere, 1454).map(([, change]) => change), ['go', 'come']);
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
