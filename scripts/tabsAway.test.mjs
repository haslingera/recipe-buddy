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

const ways = (changes) => changes.map(([, change]) => change);

/** Up and down by 400px, each way taking as long as `swings` says, from 2000. */
function swing(swings, first = -1) {
  let now = 0;
  return [[0, 2000], ...swings.map((time, index) => [(now += time), index % 2 ? 2000 : 2000 + first * 400])];
}

test('a turn after a scroll moves them at once, also when that was a short flick', () => {
  assert.deepEqual(ways(play(swing([450, 450, 1000]), resting(true, 2000), 5000)), ['come', 'go', 'come']);
});

test('turned round again quickly, they follow once it has gone that way for a moment', () => {
  const changes = play(swing([200, 1000]), resting(true, 2000), 5000);
  assert.deepEqual(ways(changes), ['come', 'go']);
  assert.ok(changes[1][0] >= 550 && changes[1][0] < 620);
  // A short correction changes nothing
  assert.deepEqual(ways(play(swing([200, 200]), resting(true, 2000), 5000)), ['come']);
});

test('up and down again and again only the first move counts, whichever way it goes, also with a slower swing between', () => {
  const quick = [250, 300, 250, 300, 250, 700, 250, 300];
  assert.deepEqual(ways(play(swing(quick), resting(true, 2000), 5000)), ['come']);
  assert.deepEqual(ways(play(swing(quick, 1), resting(false, 2000), 5000)), ['go']);
});

test('after that they follow a long scroll one way', () => {
  assert.deepEqual(ways(play(swing([250, 300, 250, 300, 250, 2000]), resting(true, 2000), 5000)), ['come', 'go']);
});

test('after a rest it is calm again, also when the first step is a tiny one', () => {
  let tabs = { ...resting(false, 500), way: 'up', turns: [0, -200, -400], wait: 1200, last: 0 };
  const away = [[505, 600], [510, 616], [520, 632]].map(([at, now]) => (tabs = followScroll(tabs, at, end, now)).away);
  assert.deepEqual(away, [false, false, true]);
});

test('scrolled on after a rest is a new move, so turning round right after it is quick', () => {
  let tabs = resting(true, 600);
  const away = [[600, 0], [500, 100], [480, 1500], [520, 1600], [440, 1750]].map(([at, now]) => (tabs = followScroll(tabs, at, end, now)).away);
  assert.deepEqual(away, [true, false, false, false, false]);
});

test('coming up with the end they come all the way, however quickly the page is turned round there', () => {
  const restless = { ...resting(true, 700), turns: [-100, -300, -500], wait: 1200, last: -10 };
  assert.deepEqual(ways(play([[0, 700], [200, 980], [400, 700], [600, 950]], restless)), ['come']);
});

// Two recordings of the owner scrolling Settings (December 2026): [ms, offset]
const upAndDownQuickly = [
  [0, 362], [468, 376], [516, 444], [616, 686], [725, 892], [907, 1121], [1157, 1280], [1439, 1346], [1524, 1311],
  [1606, 1100], [1748, 816], [1840, 840], [1998, 1194], [2074, 1180], [2133, 1068], [2165, 968], [2466, 968],
  [2675, 1169], [2824, 1235], [2900, 1161], [3082, 840], [3215, 676], [3274, 696], [3416, 1043], [3443, 1093],
  [3475, 1091], [3549, 947], [3633, 729], [3749, 505], [3817, 525], [3974, 901], [4009, 901], [4083, 780], [4107, 692],
  [4166, 551], [4283, 313], [4333, 318], [4367, 359], [4491, 666], [4559, 649], [4608, 526], [4717, 321], [4783, 324],
  [4825, 382], [4858, 496], [4958, 743], [5008, 742], [5042, 702], [5142, 425], [5266, 150], [5375, 172], [5509, 488],
  [5577, 617], [5752, 857], [5943, 1007], [6118, 1080], [6518, 1124], [6668, 1075], [7000, 1067], [7292, 761],
  [7359, 788], [7476, 1098], [7518, 1193], [7534, 1193], [7576, 1153], [7642, 1006], [7760, 889], [7925, 808],
  [8027, 813], [8092, 944], [8109, 1016], [8245, 1372], [8277, 1430], [8301, 1428], [8360, 1346], [8459, 1080],
  [8618, 753], [8634, 727], [8692, 728], [8743, 780], [8861, 1073], [8992, 1320], [9069, 1310], [9151, 1197],
  [9244, 1168], [9719, 1159], [9776, 1213], [9851, 1397], [9960, 1604], [10036, 1581], [10143, 1364], [10236, 1213],
  [10451, 997], [10529, 998], [10569, 1029], [10703, 1340], [10785, 1498], [10853, 1491], [10911, 1407], [10960, 1265],
  [11093, 968], [11177, 1009], [11243, 1183], [11352, 1406], [11402, 1399], [11486, 1277], [11604, 1177],
  [11719, 1127], [11778, 1132], [11844, 1269], [11853, 1319], [11944, 1583], [12003, 1552], [12119, 1202],
  [12203, 1225], [12245, 1343], [12253, 1400], [12302, 1568], [12320, 1601], [12404, 1597], [12520, 1427],
  [12671, 1402], [12878, 1405], [12920, 1467], [12969, 1602], [13139, 1598], [13170, 1551], [13219, 1383],
  [13337, 1060], [13421, 1095], [13470, 1222], [13579, 1439], [13637, 1535], [13679, 1532], [13712, 1488],
  [13811, 1153], [13945, 798], [14037, 815], [14173, 1153], [14220, 1243], [14254, 1240], [14296, 1194], [14387, 990],
  [14505, 788], [14680, 573], [14906, 432], [15212, 364], [15305, 387], [15387, 595], [15488, 806], [15663, 1064],
  [15712, 1036], [15855, 568], [15882, 568], [15921, 613], [16072, 947], [16238, 1192], [16271, 1188], [16314, 1117],
  [16396, 873], [16521, 581], [16605, 604], [16788, 976], [16880, 955], [16980, 740], [17088, 556], [17148, 557],
  [17247, 631], [17389, 855], [17515, 987], [17680, 1085], [17915, 1144], [18014, 1127], [18138, 763], [18180, 763],
  [18230, 845], [18255, 964], [18355, 1295], [18413, 1257], [18522, 878], [18556, 879], [18590, 932], [18622, 1029],
  [18639, 1124], [18714, 1389], [18798, 1356], [18972, 902], [19032, 903], [19081, 974], [19181, 1290], [19307, 1601],
  [19474, 1601], [19523, 1569], [19656, 1203], [19756, 991], [19883, 993], [20107, 1168], [20381, 1229], [20440, 1148],
  [20524, 961], [20564, 961], [20608, 1011], [20731, 1348], [20782, 1335], [20899, 1169], [21050, 1120], [22699, 1112],
];
const asUsual = [
  [0, 297], [672, 308], [845, 682], [1010, 931], [1220, 1101], [1476, 1189], [1593, 1388], [1654, 1433], [1744, 1415],
  [1945, 1050], [2028, 946], [2168, 829], [2237, 836], [2343, 1016], [2453, 1162], [2503, 1212], [2562, 1212],
  [2653, 1135], [2820, 885], [2937, 780], [3052, 717], [3129, 711], [3347, 577], [3721, 538], [3887, 321], [4053, 209],
  [4128, 225], [4228, 455], [4346, 676], [4436, 805], [4495, 805], [4537, 773], [4611, 635], [4770, 427], [4879, 399],
  [4980, 275], [5097, 180], [5230, 156], [5280, 228], [5379, 484], [5480, 687], [5646, 920], [5856, 1085],
  [6130, 1182], [6213, 1163], [6381, 896], [6523, 748], [6681, 657], [6899, 601], [7505, 588], [8023, 804],
  [8772, 827], [8990, 975], [9098, 1017], [9582, 1043], [9832, 837], [10058, 769], [10224, 764], [10450, 867],
  [10715, 876], [10941, 584], [11157, 449], [11273, 456], [11400, 587], [11524, 657], [11691, 702], [11916, 715],
  [12127, 790], [12283, 907], [12400, 956], [13083, 987], [13275, 1124], [13435, 1169], [14041, 1180], [14083, 1156],
  [14166, 1003], [14301, 819], [14535, 653], [14658, 612], [14793, 617], [15001, 831], [15209, 907], [15251, 877],
  [15394, 677], [15527, 565], [15709, 489], [15976, 455], [16153, 289], [16352, 213], [16587, 187], [18802, 187],
];

test('recorded up and down quickly: they move only around the few slower swings', () => {
  // 14 times when each turn was judged by the one before alone
  const changes = play(upAndDownQuickly, tabsThere, 1604);
  assert.deepEqual(ways(changes.slice(0, 2)), ['go', 'come']);
  assert.ok(changes.length <= 6, `${changes.length} changes`);
});

test('recorded as usual: they follow every turn, and nearly all at once', () => {
  const changes = play(asUsual, tabsThere, 1440);
  // Down and up eight times
  assert.deepEqual(ways(changes), Array.from({ length: 16 }, (_, index) => (index % 2 ? 'come' : 'go')));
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
