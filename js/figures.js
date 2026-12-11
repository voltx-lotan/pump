// איורים מקוריים של התרגילים: דמות פשוטה עם שתי תנוחות (התחלה וסוף) שמתחלפות באנימציה.
// קואורדינטות 100×100, הרצפה ב-y=91. מפתחות התנוחה:
// h ראש, s כתפיים, p אגן, e מרפק, w כף יד, k ברך, f כף רגל (e2/w2/k2/f2 לצד השני)
(() => {
  const P = (base, o) => ({ ...base, ...o });
  const mir = ([x, y]) => [100 - x, y];
  // מבט מלפנים: מגדירים צד אחד והשני משתקף
  const front = o => {
    const q = { h: [50, 17], s: [50, 30], p: [50, 55], a: [57, 31], l: [54, 56], e: [60, 43], w: [62, 55], k: [56, 73], f: [58, 90], ...o };
    for (const j of ['a', 'l', 'e', 'w', 'k', 'f']) q[j + '2'] = o[j + '2'] || mir(q[j]);
    return q;
  };

  const STAND = { h: [49, 17], s: [50, 29], p: [50, 54], e: [51, 42], w: [52, 55], k: [51, 72], f: [50, 90] };
  const SIT = { h: [40, 29], s: [41, 41], p: [43, 65], e: [46, 53], w: [56, 56], k: [62, 66], f: [64, 90] };
  const LIE = { h: [22, 60], s: [34, 63], p: [58, 65], e: [38, 74], w: [40, 61], k: [73, 56], f: [77, 90] };

  const bench = [['l', 18, 69, 64, 69], ['l', 26, 69, 26, 90], ['l', 56, 69, 56, 90]];
  const seat = [['l', 34, 69, 52, 69], ['l', 43, 69, 43, 90], ['l', 34, 69, 33, 36]];
  const stool = [['l', 34, 69, 52, 69], ['l', 43, 69, 43, 90]];
  const tower = x => [['l', x, 6, x, 91]];
  const pullBar = [['l', 30, 10, 74, 10]];

  // כל תנועה: a תנוחת התחלה, b תנוחת סוף, bg ציוד קבוע, cable נקודת העיגון, load היכן המשקל
  const M = {
    bench: { bg: bench, cable: [40, 92], a: LIE, b: P(LIE, { e: [36, 51], w: [36, 38] }) },
    incline: {
      bg: [['l', 24, 52, 52, 72], ['l', 52, 72, 66, 72], ['l', 40, 63, 40, 90], ['l', 60, 72, 60, 90]],
      a: { h: [25, 40], s: [33, 49], p: [54, 68], e: [39, 61], w: [43, 48], k: [71, 60], f: [75, 90] },
      b: { h: [25, 40], s: [33, 49], p: [54, 68], e: [38, 36], w: [42, 23], k: [71, 60], f: [75, 90] }
    },
    decline: {
      bg: [['l', 18, 76, 60, 64], ['l', 28, 74, 28, 90], ['l', 58, 65, 58, 90]],
      a: { h: [20, 69], s: [32, 69], p: [56, 60], e: [37, 80], w: [39, 67], k: [71, 52], f: [76, 70] },
      b: { h: [20, 69], s: [32, 69], p: [56, 60], e: [34, 57], w: [34, 44], k: [71, 52], f: [76, 70] }
    },
    chestPress: { bg: [...seat, ['l', 78, 25, 78, 90], ['l', 78, 52, 64, 52]], a: P(SIT, { e: [34, 51], w: [47, 47] }), b: P(SIT, { e: [55, 45], w: [69, 45] }) },
    inclinePress: { bg: [...seat, ['l', 78, 18, 78, 90]], a: P(SIT, { e: [37, 54], w: [48, 44] }), b: P(SIT, { e: [52, 33], w: [62, 25] }) },
    fly: {
      front: true,
      a: front({ e: [72, 33], w: [86, 28] }),
      b: front({ e: [63, 40], w: [52, 40] })
    },
    flyCable: {
      front: true, cableBoth: [8, 14],
      a: front({ e: [71, 33], w: [84, 30] }),
      b: front({ e: [64, 46], w: [53, 55] })
    },
    pecDeck: {
      front: true, bg: [['l', 34, 62, 66, 62], ['l', 50, 62, 50, 90]],
      a: front({ e: [74, 33], w: [75, 19], k: [62, 66], f: [62, 90], l: [54, 58] }),
      b: front({ e: [58, 41], w: [53, 27], k: [62, 66], f: [62, 90], l: [54, 58] })
    },
    pushup: {
      a: { h: [80, 54], s: [69, 61], p: [45, 70], e: [70, 74], w: [70, 90], k: [29, 78], f: [13, 87] },
      b: { h: [80, 71], s: [69, 78], p: [45, 80], e: [58, 80], w: [70, 90], k: [29, 83], f: [13, 87] }
    },
    dip: {
      bg: [['l', 36, 53, 64, 53], ['l', 40, 53, 40, 91], ['l', 60, 53, 60, 91]],
      a: { h: [50, 15], s: [50, 27], p: [48, 51], e: [50, 40], w: [51, 53], k: [53, 68], f: [40, 75] },
      b: { h: [56, 30], s: [54, 42], p: [47, 63], e: [40, 45], w: [51, 53], k: [55, 77], f: [41, 84] }
    },
    deadlift: {
      a: { h: [69, 40], s: [60, 47], p: [37, 58], e: [61, 61], w: [62, 76], k: [57, 71], f: [51, 90] },
      b: STAND
    },
    rdl: {
      a: STAND,
      b: { h: [72, 42], s: [61, 46], p: [37, 52], e: [62, 60], w: [63, 73], k: [49, 71], f: [50, 90] }
    },
    pullup: {
      bg: pullBar,
      a: { h: [50, 33], s: [50, 41], p: [49, 65], e: [51, 26], w: [52, 11], k: [52, 79], f: [42, 87] },
      b: { h: [48, 13], s: [47, 24], p: [46, 49], e: [62, 24], w: [52, 11], k: [52, 63], f: [40, 70] }
    },
    pulldown: {
      bg: stool, cable: [57, 4],
      a: P(SIT, { e: [50, 26], w: [57, 13] }),
      b: P(SIT, { h: [37, 29], s: [39, 41], e: [36, 58], w: [49, 45] })
    },
    rowBent: {
      cable: [80, 91],
      a: { h: [70, 38], s: [60, 43], p: [37, 54], e: [61, 57], w: [62, 71], k: [52, 71], f: [48, 90] },
      b: { h: [70, 38], s: [60, 43], p: [37, 54], e: [45, 40], w: [54, 54], k: [52, 71], f: [48, 90] }
    },
    rowSeated: {
      bg: [['l', 24, 73, 48, 73], ['l', 36, 73, 36, 90], ['l', 76, 56, 76, 90]], cable: [92, 56],
      a: { h: [44, 33], s: [43, 45], p: [35, 69], e: [57, 49], w: [70, 52], k: [56, 62], f: [74, 70] },
      b: { h: [33, 31], s: [34, 43], p: [35, 69], e: [23, 57], w: [40, 56], k: [56, 62], f: [74, 70] }
    },
    pullover: {
      bg: tower(84), cable: [84, 8],
      a: P(STAND, { e: [63, 26], w: [74, 20] }),
      b: P(STAND, { e: [52, 43], w: [55, 56] })
    },
    backExt: {
      bg: [['l', 44, 62, 58, 70], ['l', 50, 66, 50, 90], ['l', 24, 86, 24, 91]],
      a: { h: [70, 78], s: [66, 67], p: [48, 57], e: [60, 74], w: [67, 72], k: [36, 70], f: [25, 85] },
      b: { h: [74, 24], s: [66, 33], p: [48, 55], e: [60, 45], w: [68, 40], k: [36, 70], f: [25, 85] }
    },
    shrug: {
      front: true,
      a: front({ a: [59, 33], e: [62, 46], w: [63, 59] }),
      b: front({ h: [50, 16], s: [50, 26], a: [60, 26], e: [63, 39], w: [64, 52] })
    },
    ohp: { cable: [50, 92], a: P(STAND, { e: [57, 40], w: [57, 27] }), b: P(STAND, { e: [55, 18], w: [54, 9] }) },
    ohpFront: {
      front: true, cableBoth: [30, 92],
      a: front({ e: [69, 38], w: [69, 24] }),
      b: front({ e: [64, 19], w: [57, 6] })
    },
    ohpSeated: { bg: [...seat, ['l', 78, 8, 78, 90]], a: P(SIT, { e: [50, 51], w: [53, 38] }), b: P(SIT, { e: [47, 27], w: [49, 14] }) },
    latRaise: {
      front: true, cableBoth: [26, 91],
      a: front({ e: [61, 43], w: [62, 56] }),
      b: front({ e: [71, 31], w: [85, 32] })
    },
    frontRaise: { cable: [30, 92], a: STAND, b: P(STAND, { e: [63, 31], w: [76, 30] }) },
    reverseFly: {
      front: true,
      a: front({ h: [50, 35], s: [50, 42], p: [50, 57], a: [58, 43], e: [60, 57], w: [53, 68] }),
      b: front({ h: [50, 35], s: [50, 42], p: [50, 57], a: [58, 43], e: [73, 44], w: [86, 41] })
    },
    facePull: {
      bg: tower(86), cable: [86, 25],
      a: P(STAND, { e: [63, 29], w: [76, 27] }),
      b: P(STAND, { e: [39, 24], w: [52, 21] })
    },
    uprightRow: {
      front: true,
      a: front({ e: [59, 43], w: [55, 56] }),
      b: front({ e: [69, 27], w: [55, 34] })
    },
    curl: { cable: [76, 90], a: STAND, b: P(STAND, { e: [50, 43], w: [60, 33] }) },
    curlIncline: {
      bg: [['l', 28, 34, 46, 70], ['l', 46, 70, 62, 70], ['l', 46, 70, 46, 90]],
      a: { h: [31, 24], s: [36, 35], p: [50, 66], e: [38, 49], w: [40, 62], k: [68, 63], f: [72, 90] },
      b: { h: [31, 24], s: [36, 35], p: [50, 66], e: [38, 49], w: [47, 39], k: [68, 63], f: [72, 90] }
    },
    preacher: {
      bg: [...stool, ['l', 46, 47, 62, 62], ['l', 58, 58, 60, 90]],
      a: P(SIT, { e: [55, 53], w: [68, 60] }),
      b: P(SIT, { e: [55, 53], w: [53, 39] })
    },
    curlConc: {
      bg: stool,
      a: { h: [51, 34], s: [49, 45], p: [43, 65], e: [58, 59], w: [64, 72], k: [64, 63], f: [66, 90] },
      b: { h: [51, 34], s: [49, 45], p: [43, 65], e: [58, 59], w: [57, 46], k: [64, 63], f: [66, 90] }
    },
    pushdown: {
      bg: tower(80), cable: [68, 4],
      a: P(STAND, { e: [52, 43], w: [61, 34] }),
      b: P(STAND, { e: [52, 43], w: [56, 55] })
    },
    overheadExt: {
      bg: tower(14), cable: [14, 70],
      a: P(STAND, { e: [53, 16], w: [41, 22] }),
      b: P(STAND, { e: [53, 16], w: [57, 4] })
    },
    skull: { bg: bench, a: P(LIE, { e: [36, 50], w: [24, 51] }), b: P(LIE, { e: [36, 50], w: [37, 37] }) },
    closeBench: { bg: bench, a: P(LIE, { e: [42, 73], w: [43, 59] }), b: P(LIE, { e: [37, 51], w: [38, 38] }) },
    kickback: {
      a: { h: [70, 36], s: [60, 41], p: [38, 53], e: [47, 43], w: [49, 56], k: [50, 71], f: [47, 90] },
      b: { h: [70, 36], s: [60, 41], p: [38, 53], e: [47, 43], w: [34, 41], k: [50, 71], f: [47, 90] }
    },
    wristCurl: {
      bg: stool,
      a: P(SIT, { s: [45, 43], h: [46, 31], e: [49, 58], w: [66, 62] }),
      b: P(SIT, { s: [45, 43], h: [46, 31], e: [49, 58], w: [64, 52] })
    },
    squat: {
      load: 's',
      a: P(STAND, { e: [42, 40], w: [47, 31] }),
      b: { h: [62, 36], s: [56, 46], p: [37, 68], e: [47, 55], w: [53, 47], k: [60, 69], f: [50, 90] }
    },
    squatFront: {
      a: P(STAND, { e: [63, 35], w: [55, 29] }),
      b: { h: [51, 35], s: [49, 47], p: [38, 70], e: [63, 51], w: [54, 46], k: [61, 69], f: [50, 90] }
    },
    goblet: {
      a: P(STAND, { e: [55, 45], w: [60, 35] }),
      b: { h: [53, 35], s: [51, 47], p: [38, 70], e: [57, 62], w: [62, 52], k: [61, 69], f: [50, 90] }
    },
    squatRails: {
      load: 's', bg: [['l', 36, 4, 36, 91], ['l', 64, 4, 64, 91]],
      a: P(STAND, { e: [42, 40], w: [47, 31], f: [55, 90], k: [54, 72] }),
      b: { h: [52, 34], s: [50, 46], p: [40, 68], e: [41, 56], w: [47, 48], k: [60, 68], f: [55, 90] }
    },
    legPress: {
      bg: [['l', 14, 55, 34, 84], ['l', 34, 84, 48, 84], ['l', 30, 84, 28, 91], ['l', 56, 91, 90, 40]],
      load: 'f', plateAt: true,
      a: { h: [18, 45], s: [24, 55], p: [40, 78], e: [31, 68], w: [41, 76], k: [43, 54], f: [59, 66] },
      b: { h: [18, 45], s: [24, 55], p: [40, 78], e: [31, 68], w: [41, 76], k: [57, 62], f: [74, 47] }
    },
    legExt: {
      bg: seat, load: 'f',
      a: P(SIT, { e: [42, 55], w: [46, 67], f: [58, 86] }),
      b: P(SIT, { e: [42, 55], w: [46, 67], f: [86, 63] })
    },
    legCurlSeated: {
      bg: [...seat, ['l', 52, 58, 68, 58]], load: 'f',
      a: P(SIT, { e: [42, 55], w: [46, 63], f: [85, 70] }),
      b: P(SIT, { e: [42, 55], w: [46, 63], f: [55, 86] })
    },
    legCurlLying: {
      bg: [['l', 14, 70, 66, 70], ['l', 24, 70, 24, 90], ['l', 56, 70, 56, 90]], load: 'f',
      a: { h: [16, 58], s: [28, 63], p: [53, 64], e: [28, 77], w: [18, 74], k: [70, 66], f: [88, 66] },
      b: { h: [16, 58], s: [28, 63], p: [53, 64], e: [28, 77], w: [18, 74], k: [70, 66], f: [64, 50] }
    },
    lunge: {
      a: P(STAND, { k2: [48, 72], f2: [46, 90] }),
      b: { h: [51, 28], s: [50, 40], p: [49, 65], e: [51, 53], w: [52, 66], k: [69, 70], f: [68, 90], k2: [40, 84], f2: [24, 87] }
    },
    bulgarian: {
      bg: [['l', 12, 69, 30, 69], ['l', 21, 69, 21, 90]],
      a: P(STAND, { s: [52, 29], p: [50, 54], k: [58, 72], f: [60, 90], k2: [41, 70], f2: [26, 66] }),
      b: { h: [52, 31], s: [52, 43], p: [48, 68], e: [53, 56], w: [54, 69], k: [66, 69], f: [60, 90], k2: [40, 83], f2: [26, 66] }
    },
    hipThrust: {
      bg: [['l', 12, 63, 32, 63], ['l', 17, 63, 17, 90], ['l', 28, 63, 28, 90]], load: 'p',
      a: { h: [23, 46], s: [30, 58], p: [48, 83], e: [39, 71], w: [48, 80], k: [65, 66], f: [70, 90] },
      b: { h: [18, 54], s: [30, 60], p: [52, 63], e: [38, 70], w: [52, 60], k: [70, 65], f: [70, 90] }
    },
    gluteKickback: {
      bg: tower(86), cableAt: 'f2', cable: [86, 86],
      a: P(STAND, { h: [58, 21], s: [57, 32], e: [67, 40], w: [82, 44], k2: [52, 72], f2: [54, 89] }),
      b: P(STAND, { h: [61, 23], s: [59, 33], e: [69, 41], w: [82, 44], k2: [37, 68], f2: [22, 76] })
    },
    abductor: {
      front: true, bg: [['l', 34, 62, 66, 62], ['l', 50, 62, 50, 90]],
      a: front({ l: [54, 58], k: [56, 70], f: [57, 88], e: [61, 45], w: [60, 59] }),
      b: front({ l: [54, 58], k: [73, 66], f: [76, 86], e: [61, 45], w: [60, 59] })
    },
    adductor: {
      front: true, bg: [['l', 34, 62, 66, 62], ['l', 50, 62, 50, 90]],
      a: front({ l: [54, 58], k: [73, 66], f: [76, 86], e: [61, 45], w: [60, 59] }),
      b: front({ l: [54, 58], k: [55, 70], f: [55, 88], e: [61, 45], w: [60, 59] })
    },
    calfStand: {
      load: 's', bg: [['l', 44, 91, 62, 91], ['l', 74, 10, 74, 91]],
      a: P(STAND, { e: [57, 36], w: [58, 27] }),
      b: { h: [49, 10], s: [50, 22], p: [50, 47], e: [57, 29], w: [58, 20], k: [51, 65], f: [50, 83] }
    },
    calfSeated: {
      bg: stool, load: 'k',
      a: P(SIT, { e: [50, 53], w: [60, 63], k: [63, 66], f: [62, 90] }),
      b: P(SIT, { e: [50, 49], w: [60, 57], k: [63, 59], f: [62, 83] })
    },
    crunch: {
      a: { h: [19, 82], s: [31, 83], p: [55, 85], e: [34, 72], w: [24, 77], k: [68, 66], f: [78, 90] },
      b: { h: [32, 60], s: [39, 69], p: [55, 85], e: [48, 62], w: [36, 60], k: [68, 66], f: [78, 90] }
    },
    crunchCable: {
      bg: tower(86), cable: [72, 5],
      a: { h: [55, 35], s: [52, 47], p: [43, 70], e: [63, 48], w: [58, 35], k: [55, 89], f: [34, 89] },
      b: { h: [66, 70], s: [57, 62], p: [41, 69], e: [64, 77], w: [71, 68], k: [55, 89], f: [34, 89] }
    },
    crunchSeated: {
      bg: [...seat, ['l', 74, 20, 74, 90]],
      a: P(SIT, { e: [53, 45], w: [49, 31] }),
      b: P(SIT, { h: [60, 41], s: [52, 48], e: [64, 59], w: [66, 46] })
    },
    legRaise: {
      bg: pullBar,
      a: { h: [50, 33], s: [50, 41], p: [49, 64], e: [51, 26], w: [52, 11], k: [50, 78], f: [50, 91] },
      b: { h: [48, 33], s: [49, 41], p: [47, 64], e: [51, 26], w: [52, 11], k: [64, 58], f: [78, 55] }
    },
    twist: {
      a: { h: [29, 49], s: [35, 59], p: [48, 83], e: [38, 73], w: [51, 69], k: [66, 66], f: [79, 78] },
      b: { h: [29, 49], s: [35, 59], p: [48, 83], e: [31, 75], w: [34, 87], k: [66, 66], f: [79, 78] }
    },
    abWheel: {
      load: 'w', wheel: true,
      a: { h: [67, 49], s: [58, 57], p: [37, 62], e: [63, 70], w: [67, 83], k: [34, 87], f: [14, 88] },
      b: { h: [77, 75], s: [66, 75], p: [43, 74], e: [78, 80], w: [89, 83], k: [34, 87], f: [14, 88] }
    },
    plank: {
      dur: 3,
      a: { h: [80, 66], s: [68, 71], p: [44, 77], e: [69, 88], w: [83, 89], k: [29, 82], f: [13, 87] },
      b: { h: [80, 63], s: [68, 68], p: [44, 73], e: [69, 88], w: [83, 89], k: [29, 80], f: [13, 87] }
    },
    sidePlank: {
      dur: 3,
      a: { h: [79, 49], s: [68, 57], p: [45, 77], e: [70, 87], w: [82, 89], k: [29, 82], f: [13, 87], e2: [66, 42], w2: [66, 27] },
      b: { h: [79, 45], s: [68, 53], p: [45, 68], e: [70, 87], w: [82, 89], k: [29, 78], f: [13, 87], e2: [66, 38], w2: [66, 23] }
    },
    run: {
      dur: .8, noLoad: true, bg: [['l', 20, 93, 82, 93], ['l', 80, 93, 76, 48], ['l', 76, 48, 68, 46]],
      a: { h: [56, 19], s: [53, 31], p: [48, 55], e: [43, 40], w: [52, 47], k: [62, 68], f: [66, 87], e2: [62, 41], w2: [68, 31], k2: [40, 72], f2: [24, 76] },
      b: { h: [56, 19], s: [53, 31], p: [48, 55], e: [62, 41], w: [68, 31], k: [40, 72], f: [24, 76], e2: [43, 40], w2: [52, 47], k2: [62, 68], f2: [66, 87] }
    },
    bike: {
      dur: 1, noLoad: true, bg: [['c', 50, 78, 11], ['l', 36, 63, 50, 78], ['l', 50, 78, 70, 46], ['l', 30, 92, 76, 92], ['l', 50, 78, 50, 92], ['l', 33, 62, 42, 62]],
      a: { h: [57, 25], s: [53, 36], p: [37, 59], e: [61, 47], w: [70, 47], k: [60, 56], f: [52, 69], k2: [49, 70], f2: [48, 87] },
      b: { h: [57, 25], s: [53, 36], p: [37, 59], e: [61, 47], w: [70, 47], k: [49, 70], f: [48, 87], k2: [60, 56], f2: [52, 69] }
    },
    elliptical: {
      dur: 1.2, noLoad: true, bg: [['l', 18, 92, 84, 92], ['l', 74, 92, 70, 30]],
      a: { h: [50, 17], s: [50, 29], p: [48, 54], e: [61, 39], w: [70, 34], k: [58, 70], f: [64, 83], e2: [55, 43], w2: [67, 44], k2: [43, 72], f2: [32, 86] },
      b: { h: [50, 17], s: [50, 29], p: [48, 54], e: [55, 43], w: [67, 44], k: [43, 72], f: [32, 86], e2: [61, 39], w2: [70, 34], k2: [58, 70], f2: [64, 83] }
    },
    rowErg: {
      noLoad: true, bg: [['l', 12, 84, 90, 84], ['l', 20, 84, 20, 92], ['l', 84, 84, 84, 92], ['c', 84, 68, 11]], cable: [80, 66],
      a: { h: [52, 42], s: [49, 53], p: [43, 77], e: [61, 61], w: [72, 63], k: [58, 58], f: [68, 78] },
      b: { h: [21, 39], s: [26, 51], p: [32, 77], e: [20, 66], w: [37, 62], k: [50, 71], f: [68, 78] }
    },
    jump: {
      dur: .7, noLoad: true, rope: true,
      a: P(STAND, { e: [47, 42], w: [56, 52] }),
      b: { h: [49, 10], s: [50, 22], p: [50, 46], e: [47, 35], w: [56, 45], k: [55, 62], f: [49, 78] }
    }
  };

  const BY_ID = {
    'bench-bb': 'bench', 'bench-db': 'bench', 'incline-bb': 'incline', 'incline-db': 'incline', 'decline-bb': 'decline',
    'chest-press-m': 'chestPress', 'incline-press-m': 'inclinePress', 'fly-db': 'fly', 'fly-cable': 'flyCable',
    'pec-deck': 'pecDeck', 'push-up': 'pushup', 'dips-chest': 'dip', 'dips-tri': 'dip',
    'deadlift': 'deadlift', 'pull-up': 'pullup', 'pull-up-w': 'pullup', 'chin-up': 'pullup',
    'lat-pulldown': 'pulldown', 'lat-pulldown-close': 'pulldown', 'row-bb': 'rowBent', 'row-db': 'rowBent', 'row-tbar': 'rowBent',
    'row-cable': 'rowSeated', 'row-m': 'rowSeated', 'pullover-cable': 'pullover', 'back-ext': 'backExt', 'shrug-db': 'shrug',
    'ohp-bb': 'ohp', 'ohp-db': 'ohpFront', 'arnold': 'ohpFront', 'ohp-m': 'ohpSeated',
    'lat-raise-db': 'latRaise', 'lat-raise-cable': 'latRaise', 'lat-raise-m': 'latRaise', 'front-raise': 'frontRaise',
    'rear-delt-db': 'reverseFly', 'rear-delt-m': 'reverseFly', 'face-pull': 'facePull', 'upright-row': 'uprightRow',
    'curl-bb': 'curl', 'curl-ez': 'curl', 'curl-db': 'curl', 'curl-hammer': 'curl', 'curl-cable': 'curl',
    'curl-incline': 'curlIncline', 'curl-preacher': 'preacher', 'curl-conc': 'curlConc',
    'pushdown': 'pushdown', 'pushdown-rope': 'pushdown', 'overhead-ext': 'overheadExt', 'skullcrusher': 'skull',
    'close-bench': 'closeBench', 'kickback': 'kickback', 'wrist-curl': 'wristCurl', 'reverse-curl': 'curl',
    'squat-bb': 'squat', 'front-squat': 'squatFront', 'squat-smith': 'squatRails', 'hack-squat': 'squatRails',
    'leg-press': 'legPress', 'leg-ext': 'legExt', 'goblet': 'goblet', 'lunge-db': 'lunge', 'bulgarian': 'bulgarian',
    'rdl-bb': 'rdl', 'rdl-db': 'rdl', 'leg-curl-lying': 'legCurlLying', 'leg-curl-seated': 'legCurlSeated',
    'hip-thrust': 'hipThrust', 'glute-kickback': 'gluteKickback', 'abductor': 'abductor', 'adductor': 'adductor',
    'calf-standing': 'calfStand', 'calf-seated': 'calfSeated', 'calf-press': 'legPress',
    'crunch': 'crunch', 'crunch-cable': 'crunchCable', 'crunch-m': 'crunchSeated', 'leg-raise': 'legRaise',
    'russian-twist': 'twist', 'ab-wheel': 'abWheel', 'plank': 'plank', 'side-plank': 'sidePlank',
    'treadmill': 'run', 'bike': 'bike', 'elliptical': 'elliptical', 'rowing': 'rowErg', 'jump-rope': 'jump'
  };

  const SKIN = '#5b616d', FAR = '#a9aeb8', HOT = '#e5484d', STEEL = '#c3c7cf', IRON = '#23262d';

  function build(ex, move, animate) {
    const { a, b } = move;
    const dur = move.dur || 2.4;
    // מתחילים לפי השעון, כדי שרינדור חוזר (במסך חדר הכושר) לא יקפיץ את התנועה להתחלה
    const begin = -((Date.now() / 1000) % dur).toFixed(2);
    const anim = (attr, va, vb) => (animate && va !== vb
      ? `<animate attributeName="${attr}" values="${va};${vb};${va}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1"/>`
      : '');
    // תמונה קטנה בלי אנימציה מציגה את תנוחת הסוף
    const base = animate ? a : b;

    // קו שעובר בין מפרקים. joint = שם מפתח או נקודה קבועה
    const path = (joints, color, width, extra = '') => {
      const d = pose => 'M' + joints.map(j => (typeof j === 'string' ? pose[j] : j).join(' ')).join('L');
      return `<path d="${d(base)}" stroke="${color}" stroke-width="${width}" ${extra}>${anim('d', d(a), d(b))}</path>`;
    };
    // קבוצה שזזה יחד עם מפרק
    const follow = (joint, inner) => {
      const t = pose => pose[joint].join(' ');
      const move_ = animate && t(a) !== t(b)
        ? `<animateTransform attributeName="transform" type="translate" values="${t(a)};${t(b)};${t(a)}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1"/>`
        : '';
      return `<g transform="translate(${t(base)})">${move_}${inner}</g>`;
    };

    const m = ex.muscle;
    const col = (...muscles) => (muscles.includes(m) ? HOT : SKIN);
    const has = j => !!a[j];
    const arm = a.a ? 'a' : 's', leg = a.l ? 'l' : 'p';
    let out = '';

    // ציוד קבוע מאחורי הדמות
    for (const g of move.bg || []) {
      out += g[0] === 'l'
        ? `<path d="M${g[1]} ${g[2]}L${g[3]} ${g[4]}" stroke="${STEEL}" stroke-width="3.5"/>`
        : `<circle cx="${g[1]}" cy="${g[2]}" r="${g[3]}" stroke="${STEEL}" stroke-width="3.5"/>`;
    }
    // כבל מהעיגון אל היד (או הרגל)
    const equip = move.noLoad ? 'none' : ex.equipment;
    if (move.cableBoth && equip === 'cable') {
      const [cx, cy] = move.cableBoth;
      out += path([[cx, cy], 'w2'], IRON, 1) + path([[100 - cx, cy], 'w'], IRON, 1);
    } else if (move.cable && (equip === 'cable' || move.noLoad)) {
      out += path([move.cable, move.cableAt || 'w'], IRON, 1);
    }

    // הצד הרחוק
    const far = a.a || has('f2') || has('w2');
    const farColor = move.front ? null : FAR;
    if (has('w2')) {
      const o = a.a2 ? 'a2' : 's';
      out += path([o, 'e2'], farColor || col('biceps', 'triceps'), 6.5) + path(['e2', 'w2'], farColor || col('forearms'), 5.5);
    }
    if (has('f2')) {
      const o = a.l2 ? 'l2' : 'p';
      out += path([o, 'k2'], farColor || col('quads', 'hamstrings', 'cardio'), 8.5) + path(['k2', 'f2'], farColor || col('calves'), 7);
    }

    // גוף
    out += path(['s', 'p'], col('chest', 'back', 'core'), move.front ? 15 : 11);
    out += path([leg, 'k'], col('quads', 'hamstrings', 'cardio'), 8.5) + path(['k', 'f'], col('calves'), 7);
    if (m === 'glutes') out += follow('p', `<circle r="6.5" fill="${HOT}" stroke="none"/>`);
    out += follow('h', `<circle r="6.8" fill="${SKIN}" stroke="none"/>`);
    if (move.front && far) out += path(['a2', 'a'], col('chest', 'back'), 7);

    const dumbbell = `<g stroke="${IRON}"><path d="M-5.5 0H5.5" stroke-width="2.4"/><path d="M-5.5-3.5V3.5M5.5-3.5V3.5" stroke-width="3.6"/></g>`;
    const plate = `<circle r="8" fill="${IRON}" stroke="none"/><circle r="2.2" fill="${STEEL}" stroke="none"/>`;
    const handle = `<circle r="2.6" fill="${IRON}" stroke="none"/>`;
    const at = move.load || 'w';
    // מוט מאחורי הזרוע, כדי שהיד תיראה אוחזת בו
    if (equip === 'barbell' && !move.front) out += follow(at, plate);

    out += path([arm, 'e'], col('biceps', 'triceps'), 6.5) + path(['e', 'w'], col('forearms'), 5.5);
    if (m === 'shoulders') {
      out += follow(arm, `<circle r="5.2" fill="${HOT}" stroke="none"/>`);
      if (a.a2) out += follow('a2', `<circle r="5.2" fill="${HOT}" stroke="none"/>`);
    }

    // משקל ביד
    if (move.wheel) out += follow('w', `<circle r="7" stroke="${IRON}" stroke-width="3"/>${handle}`);
    else if (move.rope) out += path(['w', [78, 90], [50, 96], [22, 90], 'w'], IRON, 1.2);
    else if (equip === 'dumbbell' || (equip === 'bodyweight' && ex.id === 'pull-up-w')) {
      out += follow(ex.id === 'pull-up-w' ? 'p' : at, ex.id === 'pull-up-w' ? plate : dumbbell);
      if (a.w2) out += follow('w2', dumbbell);
    } else if (equip === 'barbell' && move.front) {
      out += path(['w2', 'w'], IRON, 2.6) + follow('w', plate) + follow('w2', plate);
    } else if (equip === 'cable' || equip === 'machine') {
      out += follow(at, move.plateAt ? `<path d="M-6-8L6 8" stroke="${IRON}" stroke-width="4"/>` : handle);
      if (a.w2 && move.front) out += follow('w2', handle);
    }
    return out;
  }

  // איור לתרגיל, או null אם אין (תרגיל מותאם אישית)
  window.exerciseFigure = (ex, { animate = false, label = '' } = {}) => {
    const move = M[BY_ID[ex.id]];
    if (!move) return null;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return `<svg viewBox="0 0 100 100" class="fig" fill="none" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${build(ex, move, animate && !reduce)}</svg>`;
  };
})();
