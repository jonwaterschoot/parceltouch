/* Draws the Simple Touch as a 100 by 160 pixel picture and tells which pad is where.
   Places come from the board itself: P pads, S knobs, faders and switches. No game logic in here. */
(function (root) {
  const PT = root.PT = root.PT || {};
  // Places are in panel units, as in github.com/jonwaterschoot/simple-touch-labels (core.js and play.js, MIT).
  const X0 = 93.67, Y0 = 97.61, UNIT = 8.94; // one drawn pixel is 8.94 panel units
  const W = 100, H = 160;
  const px = (x, y) => [(x - X0) / UNIT, (y - Y0) / UNIT];
  const PADS = [
    '282,956 452,956 452,995 488,1037 516,1089 510,1097 458,1104 438,1106 423,1094 407,1088 329,1082 310,1088 284,1118 278,1120 243,1019 295,982 296,978',
    '470,956 628,956 615,977 611,996 601,1012 560,1077 552,1087 547,1087 526,1069 517,1046 474,999',
    '641,956 735,956 791,1105 826,1176 823,1179 802,1164 737,1099 702,1077 675,1079 662,1089 652,1091 649,1024 641,992',
    '209,1070 265,1112 277,1127 250,1194 246,1213 250,1295 270,1376 266,1385 249,1397 201,1411 172,1431 150,1441 132,1467 128,1494 122,1505 115,1505 108,1511 100,1508 95,1464 103,1401 96,1297 99,1226 97,1124 123,1183 127,1184 149,1171 190,1177 197,1166 202,1099',
    '342,1100 384,1103 422,1114 439,1149 438,1177 448,1229 450,1277 447,1312 451,1332 401,1331 375,1344 294,1372 289,1367 287,1350 276,1326 269,1295 267,1225 277,1172 289,1135 316,1106',
    '526,1107 533,1109 538,1121 522,1154 522,1161 578,1199 578,1236 600,1360 592,1407 575,1457 577,1504 570,1510 545,1512 530,1504 521,1489 516,1444 495,1396 496,1366 487,1353 472,1343 464,1321 464,1231 457,1197 453,1143 442,1127 442,1123 456,1118 520,1111',
    '627,1015 632,1039 635,1100 640,1112 663,1113 687,1094 711,1100 776,1162 784,1180 794,1191 825,1195 840,1214 841,1229 833,1253 829,1335 823,1353 827,1387 835,1410 822,1410 806,1401 791,1388 741,1370 671,1366 648,1361 608,1333 597,1257 595,1186 590,1180 542,1157 539,1151',
    '974,1121 981,1125 982,1173 973,1270 985,1450 979,1471 979,1499 973,1504 961,1496 957,1482 941,1456 932,1446 911,1437 885,1433 864,1420 850,1400 845,1382 845,1358 851,1333 849,1274 861,1217 847,1183 874,1166 927,1145',
    '418,1348 453,1352 474,1364 475,1399 496,1446 500,1465 497,1488 505,1505 463,1509 323,1504 293,1504 260,1510 226,1507 221,1499 224,1482 207,1443 210,1432 274,1401 296,1396 330,1375 373,1359',
    '618,1364 631,1368 653,1385 713,1382 744,1388 771,1399 811,1426 855,1436 871,1451 859,1478 862,1504 815,1502 722,1503 627,1511 603,1507 590,1487 590,1460',
    '464,115 475,116 478,124 487,128 484,138 497,157 509,156 514,145 535,157 531,195 534,209 528,221 526,212 517,202 506,210 502,224 494,232 489,220 485,219 476,226 465,214 456,196 455,182 449,176 426,201 413,204 411,189 415,157 409,151 388,150 384,145 384,131 392,117 444,119',
    '691,109 707,117 709,131 704,164 718,207 704,205 700,219 694,225 688,205 677,200 668,209 667,226 662,206 656,200 639,205 619,205 614,210 613,226 609,209 595,186 586,142 611,123 623,122 640,114 652,114 658,122 668,154 675,158 681,152 678,135 680,117',
  ].map(t => t.split(' ').flatMap(p => px(...p.split(',').map(Number))));
  const LABELS = [[323.6, 1010.5], [560, 1002], [706.5, 1013.4], [180.1, 1277.9], [359.9, 1226.2], [525.2, 1270.5], [710.9, 1258.7], [916.8, 1328.2], [384.6, 1447.9], [700.7, 1452.3], [448.4, 169.7], [647.1, 169.7]];
  const inside = (p, x, y) => {
    let hit = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
      if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
    return hit;
  };
  // Pad number per pixel, or -1.
  const map = new Int8Array(W * H).fill(-1);
  for (const n of [10, 11, 0, 1, 2, 8, 4, 5, 6, 7, 9, 3]) { const p = PADS[n]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(p, x + 0.5, y + 0.5)) map[y * W + x] = n; }
  const middle = LABELS.map(p => px(...p));

  // The top plate: its upper edge runs down in a curve and leaves the Daisy free.
  const CURVE = [[0, 12], [31, 12], [38, 14], [45, 18], [58, 34], [66, 40], [73, 41.6], [100, 41.6]];
  const edge = x => { const i = CURVE.findIndex(p => p[0] > x), [a, b] = [CURVE[i - 1], CURVE[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };

  // Fill, grain and edge colour of a pad, by state.
  const LOOK = { off: 'dnn', idle: 'nmo', hint: 'nml', done: 'nmg', held: 'oho', hit: 'lbl' };

  PT.board = {
    W, H, middle,
    knobs: [[287.39, 800.66], [287.39, 611.53], [457.21, 611.53], [629.43, 611.53], [800.08, 611.53], [800.08, 800.66]].map(p => px(...p)), // S30 to S35
    faders: [152.3, 928.7].map(x => [px(x, 0)[0], px(0, 618)[1], px(0, 861)[1]]), // S36, S37: x, top, bottom
    // S09/S10 lies flat (left, centre, right). S07/S08 stands tilted (up, centre, down).
    switches: [{ at: px(433.2, 1044), turn: 86 }, { at: px(590.7, 1117), turn: 25 }],
    padAt: (x, y) => map[Math.floor(y) * W + Math.floor(x)] ?? -1,
    // s: pads (12 states), pots (8 values from 0 to 1), switches (2 positions from 0 to 2), on (connected)
    draw(canvas, s) {
      const c = canvas.getContext('2d'), C = PT.art.colours;
      const r = (x, y, w, h, k) => { c.fillStyle = C[k]; c.fillRect(Math.round(x), Math.round(y), w, h); };
      r(0, 0, W, H, 'd');
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const n = map[y * W + x];
        if (n < 0) {
          const plate = y < 94 && y > edge(x);
          if (plate) r(x, y, 1, 1, y === 93 || y - 1 <= edge(x) ? 'b' : 'n');
          else if (y > 95 && y < 124 && (x < 17 && x < y - 88 || x > 82 && 100 - x < y - 88) && (x + (x < 50 ? y : -y)) % 3 === 0) r(x, y, 1, 1, 'm'); // etched triangles
          continue;
        }
        const [fill, grain, side] = LOOK[s.pads[n]], [mx, my] = middle[n];
        const rim = [n !== map[y * W + x - 1] || !x, n !== map[y * W + x + 1] || x === W - 1, n !== map[y * W - W + x], n !== map[y * W + W + x]].some(Boolean);
        const ring = Math.hypot((x - mx) * 0.8 + 5, y - my + 9) + 1.4 * Math.sin((x + y * 0.6 + n * 9) / 4);
        r(x, y, 1, 1, rim ? side : ring % 4 < 1.3 ? grain : fill);
      }
      for (const y of [20.8, 40]) { r(3, y - 4, 8, 8, 'b'); r(5, y - 2, 4, 4, 'd'); } // audio in and out
      r(67, 20, 30, 17, 'm'); r(68, 21, 29, 15, 'n'); // the Daisy, as far as the plate leaves it free
      for (let x = 69; x < 96; x += 3) { r(x, 22, 1, 1, 'o'); r(x, 34, 1, 1, 'o'); }
      r(74, 26, 7, 5, 'd'); r(94, 26, 5, 5, 'b'); r(87, 25, 3, 3, s.on ? 'h' : 'm');
      this.knobs.forEach(([x, y], i) => {
        for (let b = -5; b < 5; b++) { const w = Math.round(Math.sqrt(25 - (b + 0.5) ** 2)); r(x - w, y + b, w * 2, 1, b > 2 ? 'm' : 'b'); }
        const a = (s.pots[i] * 270 - 135) * Math.PI / 180;
        for (let d = 1; d < 5; d++) r(x - 1 + Math.sin(a) * d, y - 1 - Math.cos(a) * d, 2, 2, 'd');
      });
      this.faders.forEach(([x, top, bottom], i) => {
        r(x - 1, top, 2, bottom - top, 'm');
        const y = bottom - s.pots[6 + i] * (bottom - top);
        r(x - 5, y - 3, 10, 6, 'b'); r(x - 5, y - 1, 10, 2, 'l');
      });
      this.switches.forEach(({ at: [x, y], turn }, i) => {
        const a = turn * Math.PI / 180 * (i ? 1 : -1), up = [Math.sin(a), -Math.cos(a)], knob = (1 - s.switches[i]) * 3.2;
        for (let v = -8; v < 8; v++) for (let u = -8; u < 8; u++) {
          const along = Math.abs(u * up[0] + v * up[1]), side = Math.abs(u * up[1] - v * up[0]);
          if (along > 6.8 || side > 3.6) continue;
          const lever = Math.abs(u * up[0] + v * up[1] - knob) < 2.2 && side < 2.2;
          r(x + u, y + v, 1, 1, lever ? 'l' : along > 5.6 || side > 2.5 ? 'b' : 'd');
        }
      });
    },
  };
})(globalThis);
