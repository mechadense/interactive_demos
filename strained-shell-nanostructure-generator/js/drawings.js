'use strict';
// Examples, and the drawings kept for every rod direction, ring type and outward direction.
/* Cross-section sketcher. The view looks against the rod direction. Each dot is a whole column of atoms.
   Along ⟨1 1 0⟩ and ⟨1 0 0⟩ it holds one atom per repeat, along ⟨1 1 1⟩ a bonded pair. */
const fields = {},
  flat = p => [dot(p, RIGHT) * M.U, dot(p, UP) * M.U];
// sites: column → {p, el}. start: left edge of the stripe in lattice steps.
// Every rod direction, ring type and class of outward directions has its own drawing with its settings: desk['110 sheet 100']. seat: the one in use, last: the latest per rod direction (and ring type).
let dir,
  RIGHT,
  UP,
  FIELD,
  LINKS,
  desk = {},
  seat = null,
  last = {},
  shape = 'thin';
const family = v => {
    const f = v
      .map(Math.abs)
      .sort((a, b) => b - a)
      .join('');
    return f === '211' ? '112' : f;
  },
  miller = f => `⟨${f.split('').join(' ')}⟩`,
  keyNow = () => `${dir} ${$('wrap').value} ${family(M.OUT[outward])}`;
const FAMILY = { 100: '#1a66b8', 110: '#b8500f', 111: '#178255', 112: '#8b45b5' }; // arrow colours
let sites = new Map(),
  kept = new Set(),
  outward = 0,
  start = -2,
  oblique = false,
  refit = false,
  past = [],
  future = [],
  view = 9,
  pan = [0, 0],
  mouse = null,
  rubbing = false;
/* Examples per rod direction: which columns are filled, then ring type, repeats along the rod, starts, surface, stripe width.
   None of them contains a floppy chain. */
// Teeth that touch on both flanks before the tip reaches the ground: the tip is wider than the ground between two teeth.
// The flanks are {1 1 1} faces, where every atom has one open bond. That is just right for N. O goes on the tip, the ground and the inside.
// pitch, tip: in lattice steps. height, base: in atom layers.
const wedge =
  (pitch, height, base, tip, mid = 0) =>
  (x, y) => {
    const z = Math.round(y / 0.89175),
      h = Math.round(x / 1.2611) - mid,
      t = ((((h + pitch) % (2 * pitch)) + 2 * pitch) % (2 * pitch)) - pitch;
    return z <= 0 ? z > -base : z <= height && Math.abs(t) <= (tip + height - z) / 2 + 0.01;
  };
// Gear ring, pillar and inner ring. The pillar is thinnest at the transition line, height in atom layers.
const TWO = (x, y) => {
  const z = Math.round(y / 0.89175),
    h = Math.abs(Math.round(x / 1.2611)) / 2;
  return wedge(12, 9, 4, 8)(x, y) || (z >= -25 && z <= -20) || (z < 0 && z > -20 && h <= 1 + Math.abs(z + 12.5) / 4 + 0.01);
};
// The same with a second pillar on the border of the stripe. Two slices are lost there, so the lattices line up twice per tooth: 6 slices from the middle outside, 5 inside.
const PILLARS = (x, y) => {
  const z = Math.round(y / 0.89175),
    h = Math.abs(Math.round(x / 1.2611)) / 2;
  return TWO(x, y) || (z < 0 && z > -20 && (z > -12.5 ? 6 : 5) - h <= 1 + Math.abs(z + 12.5) / 4 + 0.01);
};
// Silicon teeth on diamond: four slices more inside, so there are four such places per tooth, 3 slices apart outside and 4 inside.
const FOUR = (x, y) => {
  const z = Math.round(y / 0.89175),
    h = Math.abs(Math.round(x / 1.2611)) / 2,
    gap = z > -9.5 ? 3 : 4,
    off = Math.abs(h - gap * Math.round(h / gap));
  return (z >= 0 && TWO(x, y)) || (z >= -25 && z <= -20) || (z < 0 && z > -20 && off <= 0.5 + Math.abs(z + 9.5) / 4 + 0.01);
};
/* The zero of the New Year card for 2027: three nested rings of 12, 10 and 8 slices per tooth with two pillars per tooth between each two, and teeth on both sides.
   RINGS_AT: middle of the inner rings, RIM: half their thickness, LINES_AT: the transition lines, all in atom layers. The layers along the axis form terraces. */
const RIM = 2.6,
  RINGS_AT = [-18.5, -34.5],
  LINES_AT = [-9.5, -26.5];
const YEAR_RING = (x, y) => {
  const z = Math.round(y / 0.89175),
    h = Math.abs(Math.round(x / 1.2611)) / 2,
    [mid, low] = RINGS_AT,
    gap = z > LINES_AT[0] ? 6 : z > LINES_AT[1] ? 5 : 4;
  if (z >= 0) return wedge(12, 9, 4, 8)(x, y);
  if (RINGS_AT.some(c => Math.abs(z - c) < RIM)) return true;
  if (z < low) return z >= low - RIM - 5 && h <= 1.5 + (z - (low - RIM - 5)) / 4 + 0.01;
  // A pillar is narrow at the line and at its widest where it meets a ring.
  const [line, top, bottom] = z > mid ? [LINES_AT[0], -3, mid + RIM] : [LINES_AT[1], mid - RIM, low + RIM],
    wide = Math.max(1 + Math.abs(z - line) / 8, 3.2 - Math.max(0, Math.min(top - z, z - bottom)) / 2);
  return Math.abs(h - gap * Math.round(h / gap)) <= wide + 0.01;
};
const upTo = most => (x, y) => Math.round(y / 0.89175) <= most;
const TERRACES = [
  [2, (x, y) => Math.abs(Math.round(y / 0.89175) - RINGS_AT[1]) < RIM],
  [2, upTo(-16)],
  [2, upTo(-1)]
];
// One piece without a gap: teeth on a ring of layers.
const SOLID = (x, y) => wedge(12, 9, 4, 8)(x, y) || (y <= 0 && Math.round(y / 0.89175) >= -8);
const TWIST = (x, y) => {
  const z = Math.round(y / 0.89175),
    h = Math.abs(Math.round(x / 1.2611)) / 2;
  return wedge(12, 9, 4, 8)(x, y) || (z >= -22 && z <= -17) || (z < 0 && z > -17 && h <= 1 + Math.abs(z + 11.5) / 4 + 0.01);
}; // for 45° teeth, one slice lost
/* Hub for TWIST with two lattices of its own. The outer one is the inner one of the gear. Thicknesses are chosen so that hub and gear, each alone, have their common
   neutral fiber at the same height. Then neither pulls the other in or out. */
const HUB = (x, y) => {
  const z = Math.round(y / 0.89175),
    h = Math.abs(Math.round(x / 1.2611)) / 2;
  return (z <= -13 && z >= -22) || (z <= -36 && z >= -41) || (z < -22 && z > -36 && h <= 1 + Math.abs(z + 30.5) / 4 + 0.01);
};
// Nested rings of `thick` layers with a pillar between each two, one slice per tooth less from ring to ring. teeth sets how far the rings lie apart, in atom layers.
const nested = (teeth, count, floor, thick, tooth = wedge(12, 9, floor, 8)) => {
  const far = teeth * 0.45012,
    line = Math.floor(-far / 2) + 0.5,
    lines = Array.from({ length: count - 1 }, (_, i) => Math.floor(line - i * far) + 0.5);
  const pile = (h, z, l) => Math.abs(h) / 2 <= 1 + Math.abs(z - l) / 4 + 0.01;
  return {
    line,
    fill: (x, y) => {
      const z = Math.round(y / 0.89175),
        h = Math.round(x / 1.2611);
      let k = 0;
      while (k < count - 1 && z < lines[k]) k++;
      if (!k) return tooth(x, y) || (z <= 0 && pile(h, z, line));
      const mid = -k * far;
      return (
        Math.abs(z - (thick % 2 ? Math.round(mid) : 2 * Math.round((mid - 0.5) / 2) + 0.5)) <= (thick - 1) / 2 ||
        (z > mid ? pile(h, z, lines[k - 1]) : k < count - 1 && pile(h, z, lines[k]))
      );
    }
  };
};
const stack = (teeth, count, floor, thick, tooth) => {
  const { line, fill } = nested(teeth, count, floor, thick, tooth);
  return [
    `Gear with ${count} nested lattices, ⌀ ${((teeth * 12 * 2.5222) / 10 / Math.PI).toFixed(0)} nm`,
    fill,
    'steps',
    0,
    teeth,
    'swap',
    12,
    'apart',
    '',
    { line, lost: 1, stack: count },
    '100'
  ];
};
/* A big gear on a small hub: rings of four atom layers and between them a pillar at every place where two lattices line up, with several teeth and pillars in one stripe.
   width: slices of the stripe, teeth: in the stripe, high and tip: height of a tooth in atom layers and its width in half slices, lost: slices fewer from ring to ring, tops: outermost atom layer of every ring.
   deep: crystal slices along the axis that [hub, rim, all rings] have, rims: number of rings in the thicker rim, hubs: in the hub.
   The thin rings need three slices. One slice is a corrugated sheet, and two are joined by flexible spiro centres. Only three are cages throughout.
   every: between two rings only every such pillar is built, which joins the small holes to larger ones with room for H.
   full: rings that start at an odd atom layer get one layer more on the outside, because four layers from there do not form cages throughout.
   lower: atom layers by which the line between two rings lies further in. It decides whether the pillar crosses it with one bond or with two, seen along the axis.
   wide: slices that the pillars are wider on each side. */
const spokes = (
  name,
  starts,
  {
    width,
    teeth,
    high,
    tip,
    lost,
    tops,
    deep: [hub, rim, all],
    rims,
    hubs,
    every = [],
    surface = 'swap',
    full = false,
    lower = [],
    wide = 0
  }
) => {
  const slices = lost.reduce((all, l) => [...all, all.at(-1) - l], [width]),
    lines = lost.map((_, i) => Math.floor((tops[i] - 3 + tops[i + 1]) / 2) + 0.5 - (lower[i] || 0)),
    pitch = width / teeth;
  // from the middle of the nearest tooth or pillar, in slices
  const off = (h, gap) => Math.abs(h - gap * Math.round(h / gap));
  const fill = (x, y) => {
    const z = Math.round(y / 0.89175),
      h = Math.round(x / 1.2611) / 2;
    if (z > 0) return z <= high && off(h, pitch) <= (tip + high - z) / 4 + 0.01;
    const i = tops.findLastIndex(t => z <= t + (full ? t & 1 : 0)); // the ring here or next further out
    if (z >= tops[i] - 3) return true;
    if (i === lost.length) return false;
    const line = z > lines[i] ? i : i + 1,
      gap = (slices[line] / lost[i]) * (every[i] || 1),
      foot = Math.min(z - tops[i + 1], tops[i] - 3 - z) < 2 ? 0.25 : 0; // wider where it meets a ring
    return off(h, gap) <= Math.min(0.5 + wide + Math.abs(z - lines[i]) / 6 + foot, gap * 0.36) + 0.01;
  };
  fill.reach = 45 - Math.min(0, 35 + tops.at(-1) * 0.89175); // Å, down to the hub
  // One atom layer more on the hub than its rings have. Without it the O bridges on its outside would be stretched by 7 to 8 %.
  const inner = y => Math.round(y / 0.89175) <= tops.at(-hubs) + 1,
    both = (x, y) => inner(y) || Math.round(y / 0.89175) >= tops[rims - 1] - 3,
    layers = [
      [(hub - rim) / 2, (x, y) => inner(y)],
      [(rim - all) / 2, both],
      [all],
      [(rim - all) / 2, both],
      [(hub - rim) / 2, (x, y) => inner(y)]
    ];
  return [name, fill, 'steps', 0, starts, surface, width, false, '', { line: lines, lost }, '100', false, layers];
};
const FLANK = wedge(8, 9, 5, 4),
  FINE = FLANK,
  RIBS = (x, y) => FLANK(x, y) && Math.abs(Math.round(x / 1.2611)) <= 24;
// Seats for the rollers of a chain between pointed teeth. pitch in slices, seat: radius of a roller in Å, high: height of the teeth and base: wall below the seats in atom layers.
const chain =
  (pitch, seat, high, base, up = 2) =>
  (x, y) => {
    const z = Math.round(y / 0.89175),
      P = pitch * 2.5222,
      t = Math.abs(((((x + P / 2) % P) + P) % P) - P / 2);
    return (
      z > -base &&
      z <= high &&
      Math.hypot(P / 2 - t, y - seat - up) > seat &&
      (y <= seat + up || t <= P / 2 - seat - 0.55 * (y - seat - up))
    );
  };
// Crown gear: a plain ring and blocks on its end that get narrower from layer to layer. half: half their width in half slices, taken around the axis.
const RING = (x, y) => Math.abs(Math.round(y / 0.89175) - 0.5) <= 3.5,
  block = half => (x, y) => RING(x, y) && Math.abs(Math.round(x / 1.2611)) <= half;
// Lantern gear: two rings joined by oval pins. The list of layers has the ring at both ends.
const HOOP = (x, y) => Math.abs(Math.round(y / 0.89175) - 0.5) <= 4.5;
const disc = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) < r,
  wall =
    (lo, hi, half, top, mid = 0) =>
    (x, y) =>
      (y > lo && y < hi) || (Math.abs(x - mid) < half && y > 0 && y < top);
const CUBE = wall(-0.85, 1.4, 1.6, 5.6);
/* Shapes for the other outward directions, found by trying many and keeping the ones that last. x: along the stripe, y: outward, both in Å for diamond, s: width of a slice.
   top: ground between the teeth, thick: wall, high: teeth, off: sideways shift in slices, wide and tip: half width of a tooth as a share of the pitch.
   duo adds a second ring further in (inner: its thickness, D: distance of the neutral fibers), with a pillar of half width pw at the transition line that widens by sl. */
const local = f => Object.assign(f, { local: true }),
  wrapTo = (x, W) => ((((x + W / 2) % W) + W) % W) - W / 2;
const tooth = (w, top, thick, high, off, wide, tip) =>
  local((x, y, s) =>
    y < top ? y > top - thick : y < top + high && Math.abs(wrapTo(x - off * s, w * s)) <= w * s * (wide + ((tip - wide) * (y - top)) / high)
  );
const duo = (w, z, top, thick, inner, high, off, pw, sl, line, unit) =>
  local((x, y, s) => {
    const W = w * s,
      mid = ((w % 2) * s) / 2,
      ph = (off - 0.5) * s,
      yi = top - thick / 2 + high * 0.2 - (z * s) / 2 / Math.PI,
      yl = line * unit;
    x -= mid;
    if (y > yl) {
      if (y < top && y > top - thick) return true;
      if (y >= top && y < top + high) return Math.abs(wrapTo(x, W) - ph) <= W * (0.3 - (0.14 * (y - top)) / high);
    } else if (Math.abs(y - yi) < inner / 2) return true;
    return y < top && y > yi && Math.abs(x - ph) <= pw + Math.abs(y - yl) * sl;
  });
const U0 = 0.89175,
  RT2 = Math.SQRT2,
  RT3 = Math.sqrt(3),
  RT6 = Math.sqrt(6);
// A gear, a thread of the same shape and a rod for one class of outward directions.
const facing = (f, w, z, repeats, shape, rod, rodRepeats) => ({
  ['thin' + f]: [EXAMPLE_ROD, rod, 'rod', rodRepeats, 0, 'swap', 0, false, '', null, f],
  ['thread' + f]: ['Screw thread', shape, 'sheet', repeats, 1, 'swap', w, false, '', null, f],
  ['gear' + f]: ['Straight gear', shape, 'sheet', 0, z, 'swap', w, false, '', null, f]
});
const pillar = (f, w, z, line, shape) => ({
  ['step' + f]: ['Straight gear on a second ring, two lattices', shape, 'steps', 0, z, 'swap', w, 'apart', '', { line, lost: 1 }, f]
});
const TRAP = tooth(4, 0, 3.6, 9.5, 0.5, 0.36, 0.1); // rods along ⟨1 1 1⟩: both flanks touch an equal tooth before its tip reaches the ground
const EXAMPLE_ROD = 'Thin rod';
/* Drexler's large bearing. Each entry is one atom layer from the inside to the outside: the element (Q: sulfur) and where the columns sit, in half
   steps along the ring axis, mirrored to the other side. The outer ring is turned inward, so its list starts at the outside. */
const layers = (...rows) =>
  Object.assign(
    (x, y) => {
      const row = rows[Math.round(y / 0.89175) + 1];
      return !!row && row.slice(1).includes(Math.abs(Math.round(x / 1.2611))) && row[0];
    },
    { drawn: true }
  );
const SHAFT = layers(['O', 1, 3, 5], ['C', 0, 2, 4, 6], ['C', 0, 2, 4, 6], ['C', 1, 3, 5], ['N', 1, 3, 5], ['C', 0, 4], ['Q', 0, 4]);
const HOUSING = layers(['O', 1, 3], ['C', 0, 2, 4], ['C', 0, 2, 4], ['C', 1, 3], ['N', 1, 3], ['C', 2], ['O', 2]);
// The gear with a three times smaller hub and larger holes, in two versions.
const OPEN3 = {
  width: 12,
  teeth: 2,
  high: 6,
  tip: 5,
  lost: [4, 4],
  tops: [0, -14, -29],
  deep: [11, 7, 3],
  rims: 1,
  hubs: 1,
  every: [2, 4],
  surface: 'dimer',
  full: true
};
const EXAMPLES = {
  110: {
    thin: ['Rod, 8 atoms per crystal slice', 'thin', 'rod', 100],
    thick: ['Rod, 14 atoms per crystal slice', 'thick', 'rod', 150],
    ridge: ['With ridge', (x, y) => (Math.abs(x) < 5.2 && Math.abs(y) < 1.4) || (Math.abs(x) < 1.4 && y > 0 && y < 5), 'rod', 100],
    thread: ['Screw thread, meshing teeth', wedge(6, 6, 4, 3), 'sheet', 280, 1, 'swap', 6, true],
    fine: ['Large thread, meshing teeth', FINE, 'sheet', 360, 1, 'swap', 8, true],
    slanted: ['Slanted gear, meshing teeth', FLANK, 'sheet', 36, 20, 'swap', 8, true],
    pair90: ['Helical gears crossed at 90°', FLANK, 'sheet', 128, 16, 'swap', 8, true, 'crossed'],
    pair25: ['Helical gears crossed at 25°', FLANK, 'sheet', 36, 20, 'swap', 8, true, 'crossed'],
    pair0: ['Helical gears, parallel axes', FLANK, 'sheet', 36, 20, 'swap', 8, true, 'parallel'],
    nut: ['Screw and nut', wedge(6, 6, 4, 3), 'sheet', 280, 1, 'swap', 6, true, 'nut'],
    racks: ['Flat 45° racks, crossed', wedge(12, 11, 5, 6), 'sheet', 192, 16, 'swap', 12, true, 'racks'],
    worm: ['Worm drive, tilted wheel', wedge(6, 6, 4, 3), 'sheet', 280, 1, 'swap', 6, true, 'worm'],
    step: ['Straight gear on a second ring, two lattices', TWO, 'steps', 0, 24, 'swap', 12, 'apart', '', { line: -12.5, lost: 2 }],
    pillars: [
      'Straight gear on a second ring, two pillars per tooth',
      PILLARS,
      'steps',
      0,
      24,
      'swap',
      12,
      'apart',
      '',
      { line: -12.5, lost: 2 }
    ],
    twist: [
      'Gear with 45° teeth on a second ring, two lattices',
      TWIST,
      'steps',
      288,
      24,
      'swap',
      12,
      'apart',
      '',
      { line: -11.5, lost: 1 },
      '100'
    ],
    hubs: [
      'Gear with 45° teeth and a balanced hub, lattices differ by layer',
      TWIST,
      'steps',
      288,
      24,
      'swap',
      12,
      'apart',
      '',
      { line: -11.5, lost: 1 },
      '100',
      false,
      [[3, { fill: HUB, in: [-11.5, -30.5], lost: [1, 1] }], [6], [3, { fill: HUB, in: [-11.5, -30.5], lost: [1, 1] }]]
    ],
    stack3: stack(24, 3, 5, 5),
    twist3: (() => {
      const e = stack(24, 3, 5, 5);
      return ['Gear with 45° teeth, three nested lattices', e[1], e[2], 288, ...e.slice(4)];
    })(),
    high2: ['Straight gear, high teeth, two lattices', ...stack(24, 2, 5, 5, wedge(12, 13, 5, 7)).slice(1)],
    stack4: stack(20, 4, 5, 4),
    stack6: stack(20, 6, 5, 4),
    ratio3: spokes('16 teeth on a small, taller hub, 3 times smaller', 8, {
      width: 12,
      teeth: 2,
      high: 6,
      tip: 5,
      lost: [3, 3, 2],
      tops: [0, -11, -22, -29],
      deep: [11, 7, 3],
      rims: 1,
      hubs: 2
    }),
    ratio3open: spokes('16 teeth on a small, taller hub, 3 times smaller, larger holes', 8, OPEN3),
    ratio3wide: spokes('16 teeth on a small, taller hub, 3 times smaller, larger holes, wide pillars', 8, { ...OPEN3, wide: 1 }),
    ratio5: spokes('16 teeth on a small, taller hub, 5 times smaller', 8, {
      width: 20,
      teeth: 2,
      high: 8,
      tip: 7,
      lost: [4, 4, 3, 3, 2],
      tops: [0, -14, -29, -39, -50, -58],
      deep: [11, 7, 3],
      rims: 2,
      hubs: 2
    }),
    ratio5open: spokes('16 teeth on a small, taller hub, 5 times smaller, larger holes', 8, {
      width: 20,
      teeth: 2,
      high: 8,
      tip: 7,
      lost: [4, 4, 4, 4],
      tops: [0, -14, -29, -43, -58],
      deep: [11, 7, 3],
      rims: 1,
      hubs: 2,
      every: [1, 2, 2, 4],
      lower: [0, 0, 0, 1],
      surface: 'dimer',
      full: true
    }),
    mixed: [
      'Germanium teeth on a silicon ring',
      SOLID,
      'steps',
      0,
      30,
      'swap',
      12,
      true,
      '',
      { line: -1.5, lost: 0, crystals: ['Ge', 'Si'] },
      '100'
    ],
    foil: [
      'Two slices thin: silicon teeth on a diamond ring',
      TWO,
      'steps',
      0,
      24,
      'swap',
      12,
      true,
      '',
      { line: -9.5, lost: -4, crystals: ['Si', 'C'] },
      '100',
      false,
      [[2]]
    ],
    foils: [
      'Two slices thin: silicon teeth on a diamond ring, four pillars per tooth',
      FOUR,
      'steps',
      0,
      24,
      'swap',
      12,
      true,
      '',
      { line: -9.5, lost: -4, crystals: ['Si', 'C'] },
      '100',
      false,
      [[2]]
    ],
    year: [
      'Happy New Year 2027: three nested rings, terraces, germanium on silicon',
      YEAR_RING,
      'steps',
      0,
      18,
      'swap',
      12,
      true,
      '',
      { line: LINES_AT[0], lost: 2, stack: 3, crystals: ['Ge', 'Si', 'Si'] },
      '100',
      false,
      [...TERRACES, [4], ...[...TERRACES].reverse()]
    ],
    round: ['Round rack: teeth are closed rings', FLANK, 'sheet', 288, 0, 'swap', 8, true],
    ribs: ['One ring with three teeth', RIBS, 'rod', 288, 0, 'swap', 0, true],
    diagonal: ['Gear with 45° teeth, meshing', FLANK, 'sheet', 128, 16, 'swap', 8, true],
    wide: ['Straight gear, high teeth', wedge(12, 13, 5, 7), 'sheet', 0, 24, 'swap', 12, true],
    inner: ['Ring with teeth pointing inward', wedge(10, 9, 5, 4), 'sheet', 0, 30, 'swap', 10, true, '', null, undefined, true],
    pump: ['Ring with high teeth pointing inward', wedge(14, 15, 5, 7), 'sheet', 0, 25, 'swap', 14, true, '', null, undefined, true],
    shaft: ['Drexler’s large bearing, inner part', SHAFT, 'rod', 34, 0, 'dimer'],
    housing: ['Drexler’s large bearing, outer part', HOUSING, 'rod', 46, 0, 'dimer', , , '', null, undefined, true],
    journal: ['Slide bearing, inner part', wedge(12, 8, 4, 8, 12), 'sheet', 240, 0, 'swap', 12, true],
    sleeve: ['Slide bearing, outer part', wedge(12, 8, 4, 8), 'sheet', 261, 0, 'swap', 12, true, '', null, undefined, true],
    spline: ['Large ring with 24 teeth inward', wedge(14, 14, 5, 7), 'sheet', 0, 24, 'swap', 14, true, '', null, undefined, true],
    thin6: ['Thin gear with six teeth', wedge(12, 13, 4, 7), 'sheet', 0, 6, 'swap', 12, true],
    slot6: ['Thin ring with six teeth inward', wedge(22, 15, 4, 7), 'sheet', 0, 6, 'swap', 22, true, '', null, undefined, true],
    rotor6: ['Straight rotor, six teeth', wedge(8, 8, 4, 6), 'sheet', 0, 6, 'swap', 8, true],
    stator7: ['Straight housing, seven teeth inward', wedge(14, 9, 4, 4), 'sheet', 0, 7, 'swap', 14, true, '', null, undefined, true],
    rotor: ['Twisted rotor, four teeth', wedge(8, 8, 4, 4), 'sheet', 12, 4, 'swap', 8, true],
    stator: ['Twisted housing, five teeth inward', wedge(13, 10, 4, 6), 'sheet', 45, 5, 'swap', 13, true, '', null, undefined, true],
    gear: ['Straight gear, meshing teeth', FLANK, 'sheet', 0, 24, 'swap', 8, true],
    hub: ['Straight gear with a hub, two layers', FLANK, 'sheet', 0, 24, 'swap', 8, true, '', null, undefined, false, [[8], [6, 0]]],
    small: [
      'Small straight gear with 12 teeth and a long hub',
      FLANK,
      'sheet',
      0,
      12,
      'swap',
      8,
      true,
      '',
      null,
      undefined,
      false,
      [[6], [14, 0]]
    ],
    sprocket: [
      'Sprocket for a roller chain, only C and H',
      chain(12, 8.5, 17, 5),
      'sheet',
      0,
      14,
      'dimer',
      12,
      false,
      '',
      null,
      undefined,
      false,
      [[5], [6, 0, true]]
    ],
    lantern: [
      'Lantern gear, oval pins between two rings, only C and H',
      HOOP,
      'sheet',
      0,
      20,
      'dimer',
      10,
      false,
      '',
      null,
      undefined,
      false,
      [[5], [16, (x, y) => Math.hypot(x / 4.4, (y - 0.45) / 3.2) < 1], [5, () => true]]
    ],
    crown: [
      'Crown gear, teeth along the axis, only C and H',
      RING,
      'sheet',
      0,
      16,
      'dimer',
      12,
      false,
      '',
      null,
      undefined,
      false,
      [[5], [4, block(8)], [4, block(6)], [4, block(4)]]
    ],
    hub45: [
      'Gear with 45° teeth and two hubs, three layers',
      FLANK,
      'sheet',
      128,
      16,
      'swap',
      8,
      true,
      '',
      null,
      undefined,
      false,
      [[4, 0], [8], [4, 0]]
    ],
    ...facing('110', 6, 26, 224, tooth(6, 0.6305, 3.4, 6.5, 0.75, 0.3, 0.12), 'thin', 100),
    ...pillar('110', 7, 24, -9, duo(7, 24, 2, 4.6, 3.4, 7, 0.5, 3.6, 0.35, -9, U0 / RT2)),
    ...facing('111', 3, 43, 224, tooth(3, 1.287, 4.6, 6.5, 0, 0.27, 0.2), 'thin', 100),
    ...pillar('111', 5, 24, -17.5, duo(5, 24, 0, 3.4, 5, 3.2, 0.5, 1.3, 0.35, -17.5, U0 / RT3)),
    ...facing('112', 2, 46, 224, tooth(2, 1.82, 3.4, 6.5, 0.25, 0.24, 0.24), 'thin', 100),
    ...pillar('112', 4, 18, -27, duo(4, 18, 0, 3.4, 3.4, 5, 0.25, 1.3, 0.35, -27, U0 / RT6))
  },
  100: {
    thin: ['Rod, 9 atoms per crystal slice', disc(0, 0, 2), 'rod', 17],
    thick: ['Rod, 15 atoms per crystal slice', disc(0, 1.08, 2.8), 'rod', 17],
    thread: ['Screw thread', CUBE, 'sheet', 42, 1, 'fill', 3],
    slanted: ['Slanted gear', CUBE, 'sheet', 10, 9, 'fill', 3],
    gear: ['Straight gear', CUBE, 'sheet', 0, 10, 'fill', 3],
    ...pillar('100', 6, 24, -7.5, duo(6, 24, 1, 3.4, 3.4, 5, 0, 3.6, 0.35, -7.5, U0)),
    ...facing('110', 6, 37, 158, tooth(6, 0.6305, 3.4, 6.5, 0.5, 0.3, 0.12), disc(0, 0, 2), 17),
    ...pillar('110', 12, 30, -11, duo(12, 30, 0, 3.4, 3.4, 5, 0.25, 2.4, 0.35, -11, U0 / RT2))
  },
  111: {
    thin: ['Rod, 14 atoms per crystal slice', disc(0, 0, 1.6), 'rod', 10],
    thick: ['Rod, 20 atoms per crystal slice', disc(0.36, 0.72, 2.4), 'rod', 16],
    thread: ['Screw thread, trapezoid teeth', TRAP, 'sheet', 110, 1, 'swap', 4, false, '', null, '110'],
    slanted: ['Slanted gear, trapezoid teeth', TRAP, 'sheet', 28, 40, 'swap', 4, false, '', null, '110'],
    gear: ['Straight gear, trapezoid teeth', TRAP, 'sheet', 0, 40, 'swap', 4, false, '', null, '110'],
    hubH: [
      'Straight gear with a long hub',
      tooth(4, 0, 4.8, 9.5, 0.5, 0.36, 0.1),
      'sheet',
      0,
      16,
      'swap',
      4,
      false,
      '',
      null,
      '110',
      false,
      [[3], [6, -1, true]]
    ],
    ...facing('112', 7, 39, 92, tooth(7, 0.7, 3.6, 8, 0.5, 0.33, 0.1), disc(0, 0, 1.6), 10),
    ...pillar('112', 6, 30, -13, duo(6, 30, 2.5, 4.6, 3.4, 5, 0, 1.3, 0.35, -13, U0 / RT6))
  }
};
const facingOf = (e, d = dir) => e[10] || family(M.DIRS[d].out[0]);
// The opposite side faces outward, while the drawing stays as it is. Teeth that pointed outward then point inward.
function turnInward() {
  const o = M.OUT[outward].map(v => -v).join();
  outward = M.OUT.findIndex(v => v.join() === o);
}
let lent = null;
let flatRacks = false; // the example with two flat racks is shown
function load(name) {
  for (const e of document.querySelectorAll('.turned')) e.textContent = '';
  const e = EXAMPLES[dir][name] || EXAMPLES[dir].thin,
    [, fill, wrap, repeats, starts, patch, width, dressed, pair, two, , inward] = e,
    was = seat,
    before = new Map(sites);
  stow();
  // Some examples bring their own crystals. The next one without goes back to the crystal chosen before.
  const crystals = two?.crystals;
  if (crystals) {
    lent ??= { before: mat };
    lent.now = crystals[0];
    setMaterial(crystals[0]);
  } else if (lent) {
    if (mat === lent.now) setMaterial(lent.before);
    lent = null;
  }
  tiers = null;
  extrude = null;
  lines = hidden = null;
  active = 0;
  shape = name;
  $('wrap').value = lastWrap = wrap;
  outward = e[10] ? M.OUT.findIndex(v => family(v) === e[10]) : typeof fill === 'string' ? 1 : 0;
  if (inward) turnInward();
  seat = keyNow();
  if (was === seat) past = [...past, before].slice(-100);
  else {
    const old = desk[seat];
    past = old && old.outward === outward ? [...old.past, old.sites].slice(-100) : [];
  }
  future = [];
  const out = unit(M.OUT[outward]),
    side = M.stripeStep(M.OUT[outward]),
    along = unit(side),
    s = Math.hypot(...side) * U0;
  const list =
    typeof fill === 'string'
      ? M.buildRod(fill)
      : FIELD.filter(p => Math.hypot(...flat(p)) < (fill.reach || 45) * size()).filter(p =>
          fill.local ? fill(dot(p, along) * U0, dot(p, out) * U0, s) : fill(...flat(p).map(v => v / size()))
        );
  sites = new Map((wrap === 'rod' ? M.clean(list) : list).map(p => [p.join(), { p, el: 'C' }]));
  part = null;
  if (fill.drawn) for (const v of sites.values()) v.el = fill(...flat(v.p).map(v => v / size()));
  if (dressed === true) dressUp();
  if (pair === 'racks') {
    $('rack').value = 'crossed';
    bench.aim = true;
    bench.along = false;
  } else if (flatRacks) $('rack').value = '';
  flatRacks = pair === 'racks';
  $('pair').value = pair && !flatRacks ? pair : '';
  aim = !!pair && !flatRacks;
  if (pair) what = flatRacks ? 'flat' : 'ring';
  wanted = { ...wanted, [wrap]: mat === 'Ge' && dir === '111' && name.startsWith('thin') ? 18 : repeats };
  refit = true;
  $('patch').value = patch || 'swap';
  $('gap').value = $('rackGap').value = 0;
  if (wrap !== 'rod') {
    start = -Math.floor(width / 2);
    $('width').min = 1;
    $('width').max = 24;
    $('width').value = width;
    $('shown').value = pair === 'nut' || pair === 'worm' ? 6 : two || pair === 'racks' ? 2 : 3;
    $('starts').min = -60;
    $('starts').max = 60;
    $('starts').value = starts;
    oblique = true;
  }
  if (two) {
    const at = [two.line].flat(), // one entry where further lines follow at the same distance
      count = Math.max(at.length, (two.stack || 2) - 1);
    lines = {
      in: at,
      out: [],
      want: { in: count, out: 0 },
      lost: { in: Array.isArray(two.lost) ? [...two.lost] : Array(count).fill(two.lost), out: [] },
      mats: { in: crystals ? crystals.slice(1) : [], out: [] }
    };
  }
  if (e[10] && wrap !== 'rod') {
    sort();
    for (const [k, v] of sites) if (!kept.has(column(v.p))) sites.delete(k);
  } // no loose ends in the examples
  if (dressed === 'apart') {
    // N and O only where they do not touch each other
    sort();
    const mine = [...sites.values()].filter(v => inStripe(v.p));
    for (const [n, el] of [
      [2, 'O'],
      [3, 'N']
    ])
      for (const v of mine) {
        const near = beside(v.p);
        if (near.length === n && near.every(o => o.el === 'C')) v.el = el;
      }
    for (const v of sites.values()) if (!inStripe(v.p)) v.el = own(column(v.p))?.el || 'C';
  }
  if (e[10] && wrap === 'sheet' && !e[12]) {
    const { list, vec } = sort();
    settle(
      M.makeSystem({
        rod: list,
        vec,
        out: M.OUT[outward],
        repeats,
        starts,
        patch: $('patch').value,
        clash: +$('clash').value,
        elements: elementAt
      })
    );
  }
  hidden = null; // the lattices start with the same drawing
  if (e[12]) pile(e[12]);
  last[dir] = last[dir + ' ' + wrap] = seat;
}
// O where a site has two neighbours, N where it has three.
function dressUp() {
  for (const v of sites.values()) {
    const n = links(v.p);
    v.el = n === 2 ? 'O' : n === 3 ? 'N' : 'C';
  }
  for (const v of sites.values()) if (v.el === 'O' && M.neighbours(v.p).filter(q => sites.get(q.join())?.el === 'N').length > 1) v.el = 'C'; // no N–O–N bridges
}
// Layers of an example: [length, height in atom layers up to which its drawing is kept, true to add no N or O to it]
// or [length, { fill, in, lost }] with a drawing and lines of its own, or [length, f] with the sites of the example where f(x, y) is true.
function pile(spec) {
  const whole = sites,
    u = unit(M.OUT[outward]);
  part = null;
  tiers = {
    at: spec.findIndex(([, how]) => how === undefined),
    behind: -1,
    cuts: [true, ...spec.map(() => true)],
    list: spec.map(([length, how = Infinity, plain]) => {
      if (how.fill) {
        const list = FIELD.map(p => [p, flat(p).map(v => v / size())]).filter(([, q]) => how.fill(...q));
        return {
          length,
          sites: new Map(list.map(([p]) => [p.join(), { p, el: 'C' }])),
          lines: copyLines({ ...lines, in: how.in, lost: { in: how.lost, out: [] }, want: { in: how.in.length, out: 0 } }),
          past: [],
          future: []
        };
      }
      if (typeof how === 'function')
        return {
          length,
          sites: new Map([...whole].filter(([, v]) => how(...flat(v.p).map(q => q / size()))).map(([k, v]) => [k, { ...v }])),
          past: [],
          future: []
        };
      const top = how;
      sites = new Map(
        [...whole].filter(([, v]) => Math.round((dot(v.p, u) * M.U) / size() / 0.89175) <= top).map(([k, v]) => [k, { ...v }])
      );
      if (top < Infinity && !plain) dressUp();
      return { length, sites, past: [], future: [] };
    })
  };
  sites = whole;
}
// Writes the automatically placed N and O of a ring into the drawing. Otherwise they could end up elsewhere once the drawing is turned.
function settle(ring) {
  for (const x of ring?.atoms || [])
    if (x.p) {
      const v = sites.get(column(x.p));
      const el = M.asDrawnAt(x.role, x.p, M.layer(x.p, ring.lattices));
      if (v && v.el !== el) sites.set(column(x.p), { ...v, el });
    }
  if (part)
    for (const [k, v] of sites)
      if (!inStripe(v.p)) {
        const el = own(column(v.p))?.el;
        if (el && el !== v.el) sites.set(k, { ...v, el });
      }
}
// Puts the current drawing aside.
function stow() {
  if (seat) desk[seat] = { ...pack(), wrap: lastWrap };
}
function openDrawing(key) {
  unpack(desk[key]);
  seat = key;
  lastWrap = $('wrap').value;
  last[dir] = last[dir + ' ' + lastWrap] = key;
}
// Drawing for a ring type and a class of outward directions: the one used before, or an example, if possible of the same kind as now.
function visit(wrap, f) {
  const key = `${dir} ${wrap} ${f}`;
  if (desk[key]) {
    stow();
    return openDrawing(key);
  }
  const kind = shape.replace(/\d+$/, ''),
    fit = Object.entries(EXAMPLES[dir])
      .filter(([, e]) => e[2] === wrap && facingOf(e) === f && !e[8] && !e[9]?.crystals)
      .map(([k]) => k),
    best = fit.find(k => k.replace(/\d+$/, '') === kind) || fit.find(k => k.startsWith('gear')) || fit[0];
  if (best) return load(best);
  // No example with two lattices here: start from the single gear.
  load(Object.entries(EXAMPLES[dir]).find(([k, e]) => k.startsWith('gear') && facingOf(e) === f)[0]);
  take(() => {
    $('wrap').value = wrap;
    $('patch').value = 'swap';
  });
  toast('No example with two lattices is known for this direction. This is the gear with one.');
}
// Same drawing, other ring type or outward direction.
function take(change) {
  const from = lastWrap;
  stow();
  change();
  const now = $('wrap').value;
  if (keyNow() !== seat) {
    past = [];
    future = [];
  }
  sites = new Map([...sites].filter(([, v]) => from === 'rod' || now !== 'rod' || !part || inStripe(v.p)));
  if (now === 'rod') tiers = null;
  wanted = { ...wanted };
  seat = keyNow();
  lastWrap = now;
  lines = hidden = null;
  refit = true;
  $('starts').min = -60;
  $('starts').max = 60;
  if (now === 'steps' && from !== 'steps')
    wanted = { ...wanted, steps: Math.abs(+$('starts').value) >= 8 && from === 'sheet' ? wanted.sheet || 0 : 0 };
  if (now === 'steps' && from !== 'steps') $('starts').value = Math.abs(+$('starts').value) >= 8 ? Math.abs(+$('starts').value) : 24;
  last[dir] = last[dir + ' ' + now] = seat;
}
/* Turns the drawing to an equivalent outward direction with a rotation of the crystal: a signed permutation R of the axes and a shift t that map the lattice onto itself,
   the rod onto itself and one outward direction onto the other. Preferred are shifts that keep the stripe borders on whole slices. Where none exists, the borders of a periodic
   drawing may move by part of a slice. With two lattices they may not, so there a mirror image is taken instead. Straight teeth have no handedness, so the gear stays the same.
   Opposite ⟨1 1 0⟩ directions across a ⟨1 1 1⟩ rod are always mirror images. */
function turnTo(to) {
  sort();
  if (profile && !stale && built === sites) settle(profile);
  const o = M.OUT[outward],
    O = M.OUT[to],
    A = M.AXIS,
    step = M.stripeStep(o),
    next = M.stripeStep(O),
    n2 = dot(next, next),
    w = +$('width').value,
    tries = [];
  for (const p of [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
    [0, 2, 1],
    [2, 1, 0],
    [1, 0, 2]
  ])
    for (let b = 0; b < 8; b++) {
      const g = [b & 1 ? -1 : 1, b & 2 ? -1 : 1, b & 4 ? -1 : 1],
        R = v => p.map((i, k) => g[k] * v[i]),
        det = dot(R([1, 0, 0]), cross(R([0, 1, 0]), R([0, 0, 1])));
      if (R(o).join() !== O.join() || Math.abs(dot(R(A), A)) !== dot(A, A)) continue;
      for (let x = -4; x <= 4; x++)
        for (let y = -4; y <= 4; y++)
          for (let z = -4; z <= 4; z++) {
            const t = [x, y, z],
              c = dot(t, next) / n2,
              off = Math.abs(c - Math.round(c));
            if (
              [[0, 0, 0], ...M.neighbours([0, 0, 0])].some(v => M.sublattice(add(R(v), t)) < 0) ||
              M.neighbours([0, 0, 0]).some(v => !M.neighbours(t).some(q => q.join() === add(R(v), t).join()))
            )
              continue;
            tries.push({
              R,
              t,
              c: Math.round(c),
              flip: dot(R(step), next) < 0,
              cost:
                (Math.abs(dot(t, O)) / Math.hypot(...O)) * 10 +
                Math.abs(c) * 5 +
                Math.hypot(...t) +
                (dot(R(A), A) < 0 ? 1 : 0) +
                (part ? off * (isSteps() ? 1000 : 100) : 0) +
                (det < 0 ? (isSteps() ? 50 : 1000) : 0)
            });
          }
    }
  tries.sort((a, b) => a.cost - b.cost);
  const { R, t, c, flip } = tries[0],
    inside = new Set(part ? [...sites.keys()].filter(k => inStripe(sites.get(k).p)) : []),
    move = p => M.reduce(add(R(p), t)).q;
  const others = tiers ? tiers.list.filter((t, i) => i !== tiers.at) : [];
  const insides = [];
  eachOther(t => insides.push(new Set([...t.sites].filter(([, v]) => inStripe(v.p)).map(([k]) => k))));
  // The parts of each lattice's sketch that the lines hide move along.
  const restMoved = h => eachHidden(h, (m, i) => [...m.values()].map(v => [M.homeIn(v.p, periodOf(i)).l === 0, { ...v, p: move(v.p) }])),
    rests = [restMoved(hidden)];
  eachOther(t => rests.push(restMoved(t.hidden)));
  const mine = 1 + past.length + future.length,
    all = [sites, ...past, ...future, ...others.map(t => t.sites)].map((m, n) =>
      [...m].map(([k, v]) => [(n < mine ? inside : insides[n - mine]).has(k), { ...v, p: move(v.p) }])
    );
  outward = to;
  if (isSheet()) start = (flip ? -(start + w) : start) + c;
  const shifted = l => l && { ...l, in: l.in.map(v => v + dot(t, O)), out: l.out.map(v => v + dot(t, O)) };
  lines = shifted(lines);
  for (const t of others) t.lines = shifted(t.lines);
  sites = new Map();
  sort(); // new borders
  // f with the lines of the layer that list n belongs to
  const theirs = (n, f) => (n < 0 ? f() : asLayer(tiers.list.indexOf(others[n]), f));
  const settled = l => {
    const m = new Map();
    for (const [mine, v] of l) if (!mine && !(part && inStripe(v.p))) m.set(v.p.join(), v);
    for (const [mine, v] of l)
      if (mine || (part && inStripe(v.p))) {
        const k = column(v.p);
        if (mine || !m.has(k)) m.set(k, { ...v, p: k.split(',').map(Number) });
        // A mirrored border slice moves to the other side. It also stays where it was, for a stripe that gets wider later.
        if (k !== v.p.join() && !m.has(v.p.join())) m.set(v.p.join(), v);
      }
    return m;
  };
  const maps = all.map((l, n) => theirs(n - mine, () => settled(l)));
  sites = maps[0];
  const turned = rests.map((h, n) =>
    theirs(n - 1, () =>
      eachHidden(
        h,
        (l, i) =>
          new Map(
            // Inside the stripe wins where two end up in one place.
            l
              .sort((a, b) => a[0] - b[0])
              .flatMap(([mine, v]) => {
                const p = mine ? M.homeIn(v.p, periodOf(i)).q : v.p;
                return mine
                  ? [
                      [v.p.join(), v],
                      [p.join(), { ...v, p }]
                    ]
                  : [[v.p.join(), v]];
              })
          )
      )
    )
  );
  hidden = turned[0];
  others.forEach((t, i) => Object.assign(t, { sites: maps.at(i - others.length), hidden: turned[i + 1], past: [], future: [] }));
  future = maps.slice(1 + past.length, maps.length - others.length);
  past = maps.slice(1, 1 + past.length);
  refit = true;
}
function face(to) {
  // an arrow was pressed
  if (to === outward) return;
  const f = family(M.OUT[to]);
  if ($('carry').checked)
    take(() => {
      outward = to;
    });
  else {
    if (f !== family(M.OUT[outward])) visit($('wrap').value, f);
    if (outward !== to) turnTo(to);
  }
  update();
}
const DESK = ['wrap', 'width', 'starts', 'shown', 'patch', 'lost'];
const pack = () => ({
  sites,
  past,
  future,
  outward,
  start,
  wanted,
  lines: lines && copyLines(lines),
  hidden,
  extrude,
  tiers: packTiers(),
  ...Object.fromEntries(DESK.map(i => [i, $(i).value]))
});
const unpack = d => {
  ({ sites, past, future, outward, start, wanted, tiers = null, hidden = null, extrude = null } = d);
  lines = d.lines?.want ? copyLines(d.lines) : null;
  if (tiers) tiers = packTiers();
  $('width').min = 1;
  $('width').max = Math.max(24, d.width || 0);
  $('starts').min = -60;
  $('starts').max = 60;
  for (const i of DESK) if (d[i] !== undefined) $(i).value = d[i];
  refit = true;
};
// Number of drawn neighbours of a site. Inside the stripe its repeats count too.
const links = p => beside(p).length;
function beside(p) {
  const here = part && inStripe(M.reduce(p).q);
  if (part?.vec.second)
    return M.around(p, part.vec)
      .filter(n => !n.off)
      .map(n => own(here ? n.q.join() : M.reduce(n.to || n.n).q.join()))
      .filter(Boolean);
  return M.neighbours(p)
    .map(n => own(here ? column(n) : M.reduce(n).q.join()))
    .filter(Boolean);
}
const inStripe = p => {
  if (part.vec.second) return M.home(p, part.vec).l === 0;
  const k = dot(p, part.step) / dot(part.step, part.step);
  return k >= part.start && k < part.start + part.width;
};
// Lengths of this crystal compared with diamond. Shapes and brush follow it, so the drawing stays the same.
const size = () => M.U / 0.89175;
function setMaterial(name) {
  mat = name;
  names = M.material(name).names;
  COLOUR = LOOKS[name];
  relabel();
}
// Element buttons for the crystal of the active lattice.
function showElements() {
  const own = crystalOf(active),
    called = { ...M.MATERIALS[own].names, ...(own === 'SiC' ? { C: 'C, Si', N: 'N, P', O: 'O, S' } : {}) },
    text = ['C', 'N', 'O', 'M', 'Q', 'V', 'W', 'X', 'Y']
      .filter(e => e !== M.MATERIALS[own].pair)
      .map(
        (e, i) =>
          `<button data-el="${e}"${i > 2 ? ` class="odd" title="${i > 6 ? `Sparse ${called[e]} in ${CRYSTAL[own]}, keeps four bonds` : `${called[e]} fits the bond lengths of ${CRYSTAL[own]} less well`}"` : ''} aria-pressed="${e === element}"><i style="background:${css(LOOKS[own][e])}"></i>${called[e]}</button>`
      )
      .join('');
  if ($('elements').shows !== text) $('elements').innerHTML = $('elements').shows = text;
}
// The own atom, N or O of all crystals in the part, such as Ge/Si.
const said = el => {
  const all = [0, ...(isSteps() && lines ? linesOf() : []).map(l => l.index)].sort((a, b) => b - a);
  return [...new Set(all.map(i => crystalOf(i)).flatMap(kinds))].map(c => M.MATERIALS[c].names[el]).join('/');
};
// Chosen N and O type atoms for the surface of each crystal. Choices for crystals outside the part are kept.
let adds = structuredClone(Design.USUAL);
// Silicon carbide has the sites of two crystals: its C takes what diamond takes, its Si what silicon takes.
const kinds = c => (c === 'SiC' ? ['C', 'Si'] : [c]),
  crystalsHere = () => [
    ...new Set(
      crystalsNow()
        .flatMap(l => Object.values(l))
        .flatMap(kinds)
    )
  ],
  // The same for the atoms that the page places by itself: the chosen ones of all crystals in the part.
  filler = el => [...new Set(crystalsHere().map(c => adds[c]?.[el] || M.MATERIALS[c].names[el]))].join('/'),
  // Chosen halogens, each with how much farther apart two of them clash than two H.
  halogens = () =>
    filler('H')
      .split('/')
      .filter(e => e !== 'H')
      .map(e => [e, M.WALLS[M.MATERIALS.C.letter(e).repeat(2)].near]),
  // What differs from the usual choice, for files.
  addedNow = () => {
    const list = crystalsHere().filter(c => adds[c] && Object.keys(adds[c]).some(k => adds[c][k] !== Design.USUAL[c][k]));
    return list.length ? Object.fromEntries(list.map(c => [c, adds[c]])) : undefined;
  };
/* Drawn P, As, S and Se that differ from the choice for their crystal. Gives their number, or with `turn` changes them. Only on request, because drawn atoms are the user's own. */
function drawnOthers(turn) {
  let n = 0;
  const other = (v, c) => {
      const { names, letter } = M.MATERIALS[c],
        k = Object.keys(adds[c] || {}).find(k => Design.CHOICE[k].includes(names[v.el]));
      if (!k || names[v.el] === adds[c][k]) return v;
      n++;
      return { ...v, el: letter(adds[c][k]) };
    },
    all = o => {
      const own = new Map([...o.sites].map(([k, v]) => [k, other(v, crystalOf(isSteps() && lines ? bandOf(v.p, lines) : 0))])),
        rest = eachHidden(o.hidden, (m, i) => new Map([...m].map(([k, v]) => [k, other(v, crystalOf(i))])));
      return turn ? { sites: own, hidden: rest } : {};
    };
  if (turn) remember(true);
  const mine = all({ sites, hidden });
  if (turn) ({ sites, hidden } = mine);
  eachOther(t => Object.assign(t, all(t)));
  return n;
}
// One line for each crystal in the part. Diamond only takes N and O, so there only H or a halogen is a choice.
function showAdds(ready) {
  const here = crystalsHere(),
    alone = new Set(crystalsNow().flatMap(l => Object.values(l))),
    list = here.filter(c => adds[c]),
    text = list
      .map(
        c =>
          `<span>${alone.has(c) ? CRYSTAL[c][0].toUpperCase() + CRYSTAL[c].slice(1) : c + ' in SiC'}</span>` +
          Object.entries(Design.CHOICE)
            .map(
              ([k, l]) =>
                `<label${k === 'H' ? '' : ' class="heavier"'}>${{ H: 'Hydro-halo', N: 'Pnicto', O: 'Chalco' }[k]}${
                  adds[c][k]
                    ? `<select data-filler="${c} ${k}">${l
                        .filter(e => Design.takes(c, e))
                        .map(e => `<option${e === adds[c][k] ? ' selected' : ''} value="${e}">${e}</option>`)
                        .join('')}</select>`
                    : ` <b>${k}</b>`
                }</label>`
            )
            .join('')
      )
      .join('');
  const mode = $('patch').value,
    heavier = list.filter(c => c !== 'C');
  $('adds').hidden = mode === 'none';
  $('adds').classList.toggle('onlyH', mode === 'radical');
  const big = here.includes('C') && ['Cl', 'Br'].includes(adds.C.H) ? adds.C.H : '';
  $('bigTip').hidden = !big || mode === 'none';
  $('bigTip').textContent =
    `${big} is very large on C. Measured diamond surfaces were never fully covered with it, so a closed layer as shown here is doubtful.`;
  $('addsToo').hidden = mode === 'radical' || !heavier.length;
  $('addsToo').textContent = `Suggested: ${heavier.map(c => `${Design.USUAL[c].N} and ${Design.USUAL[c].O} in ${CRYSTAL[c]}`).join(', ')}.`;
  const drawn = ['none', 'radical'].includes(mode) || !ready ? 0 : drawnOthers();
  $('addDrawn').hidden = !drawn;
  $('addDrawn').textContent = drawn === 1 ? 'Change the 1 drawn atom too' : `Change the ${drawn} drawn atoms too`;
  if ($('addRows').shows !== text) $('addRows').innerHTML = $('addRows').shows = text;
}
/* Drawn atoms when a lattice becomes another crystal. The own atom and its two best replacements become those of the new crystal, all others stay the elements they are.
   N and P of diamond both become P in silicon, and that P becomes N in diamond. Then only undo leads back. was: crystals of the lattices of every layer before the change. */
let turnedText = '';
// The element a drawn letter stands for. In silicon carbide it depends on the site.
const called = (m, el) => (m.pair && 'NO'.includes(el) ? { N: 'N/P', O: 'O/S' }[el] : m.names[el]);
const role = (el, from, to) => ('CNO'.includes(el) ? el : to.letter(from.names[el]));
function convert(was) {
  const seen = new Map();
  let old = was[tiers ? tiers.at : 0];
  const turn = (m, lattice) =>
    m &&
    new Map(
      [...m].map(([k, v]) => {
        const i = lattice(v),
          [from, to] = [M.MATERIALS[old[i] ?? crystalOf(i)], M.MATERIALS[crystalOf(i)]];
        if (from === to) return [k, v];
        const el = role(v.el, from, to);
        if (v.el !== 'C') seen.set([i, v.el].join(), { from: called(from, v.el), to: called(to, el), back: role(el, to, from) === v.el });
        return [k, { ...v, el }];
      })
    );
  const all = o => ({
    sites: turn(o.sites, v => (isSteps() && lines ? bandOf(v.p, lines) : 0)),
    hidden: o.hidden && Object.fromEntries(Object.entries(o.hidden).map(([i, m]) => [i, turn(m, () => +i)]))
  });
  ({ sites, hidden } = all({ sites, hidden }));
  eachOther((t, i) => {
    old = was[i] || {};
    Object.assign(t, all(t));
  });
  const list = [...seen.values()],
    said = [...new Set(list.map(o => (o.from === o.to ? `${o.from} stayed ${o.to}` : `${o.from} became ${o.to}`)))].sort(),
    lossy = list.some(o => !o.back);
  turnedText = list.length
    ? `Drawn atoms: ${said.join(', ')}. ${lossy ? 'Changing back does not restore all of them. Undo does.' : 'Changing back restores the drawing.'}`
    : '';
}
function sayTurned(id) {
  for (const e of document.querySelectorAll('.turned')) e.textContent = '';
  $(id).textContent = turnedText;
}
const crystalsNow = () =>
  (tiers ? tiers.list.map((_, i) => linesIn(i)) : [lines]).map(l =>
    Object.fromEntries([0, ...(isSteps() && l ? linesOf(l) : []).map(o => o.index)].map(i => [i, crystalOf(i, l)]))
  );
// Small print beside the chosen surface passivation. ready: crystal, direction and lines belong together, which is not so halfway through a change of drawing.
function explainPatch(ready) {
  const t = {
    swap: `Clashing ${filler('H')} go, their parent ${said('C')} becomes ${filler('N')} or ${filler('O')}.`,
    fill: `Clashing ${filler('H')} go, ${filler('O')} or ${filler('N')} fills the empty site there.`,
    dimer: `Clashing ${filler('H')} go, some ${said('C')} bond to each other. Where that would tear, the ${filler('H')} stay. ${filler('O')} or ${filler('N')} only as the last resort.`,
    radical: `Clashing ${filler('H')} go, radicals stay.`,
    none: 'No H or halogen, all open bonds stay.'
  };
  $('patchSays').textContent = t[$('patch').value] || '';
  $('weakPair').textContent = `${filler('O')}–${filler('O')} and ${filler('N')}–${filler('O')}`;
  for (const el of 'HNO') document.querySelectorAll('.put' + el).forEach(e => (e.textContent = filler(el)));
  showAdds(ready);
}
// Everything that names crystals: one for the whole part, or one for each lattice.
function showCrystals() {
  const all = [0, ...(isSteps() && lines ? linesOf() : []).map(l => l.index)].sort((a, b) => b - a),
    crystals = [...new Set(all.map(i => crystalOf(i)))],
    mixed = crystals.length > 1;
  if (!all.includes(active)) active = 0;
  document.querySelectorAll('[data-mat]').forEach(b => b.setAttribute('aria-pressed', !mixed && b.dataset.mat === mat));
  $('mixed').hidden = !mixed;
  $('mixed').textContent = `${listed(all.map(i => CRYSTAL[crystalOf(i)]))}, from the outside in. A button here changes all lattices.`;
  $('activeRow').hidden = all.length < 2;
  if (all.length > 1)
    $('activeRow').innerHTML =
      '<span title="It has its true width in the sketch. The others are stretched or squeezed to match it.">Active lattice</span> ' +
      all
        .map(
          i =>
            `<button data-active="${i}" aria-pressed="${i === active}">${numbered(i)}${mixed ? ' ' + CRYSTAL[crystalOf(i)] : ''}</button>`
        )
        .join(' ');
  document.querySelectorAll('.repN').forEach(e => (e.textContent = said('N')));
  document.querySelectorAll('.repO').forEach(e => (e.textContent = said('O')));
  document.querySelectorAll('.rep').forEach(e => (e.textContent = `${said('N')} and ${said('O')}`));
  explainPatch();
}
// The brush draws in one lattice at a time, with the elements of its crystal. The own atom and its two best replacements turn into those of the new crystal, any other element stays the same.
function activate(i) {
  const [from, to] = [active, i].map(q => M.MATERIALS[crystalOf(q)]);
  if (!'CNO'.includes(element)) element = to.letter(from.names[element]);
  active = i;
  showElements();
  showCrystals();
  sketch();
}
function relabel() {
  const dot = (e, t) => `<span><i style="${e}"></i>${t}</span>`,
    abc =
      dir === '111'
        ? ['A', 'B', 'C']
            .map((t, i) => dot(`background:#7b8492;width:${[15, 11, 7][i]}px;height:${[15, 11, 7][i]}px`, 'layer ' + t))
            .join('')
        : `<span>${EMPTY[dir].map(v => `<i style="background:#cbd0d6;width:${Math.round(v * 54)}px;height:${Math.round(v * 54)}px"></i>`).join('')}grey dots: large = near to you, small = far, within one crystal slice</span>`;
  $('key').innerHTML =
    [...new Set(M.OUT.map(family))].map(f => dot(`background:${FAMILY[f]};border-radius:2px`, `${miller(f)} outward`)).join('') +
    dot('background:radial-gradient(#fff 28%,#7b8492 32%)', 'placed to avoid H overlap') +
    dot('border:2px dashed #7b8492', 'left out') +
    dot('border:2.5px solid #d01c8b', 'floppy chain') +
    dot('background:#ff3caa', 'in the 3D view: atoms too close to each other. This has nothing to do with the Morse limit') +
    abc;
  showElements();
  showCrystals();
}
// All places to draw on, out to a distance of r Å in diamond, and as many in the other crystals. They are made anew when a drawing needs more.
function growField(r) {
  if (!(fields[dir]?.r >= r)) {
    const field = M.columns([0, 0, 0], r * size()),
      links = field.filter(p => M.sublattice(p) === 0).flatMap(p => M.neighbours(p).map(q => [p, q]));
    for (const p of [...field, ...links.flat()])
      if (!p.k) {
        p.f = flat(p).map(v => v / M.U);
        p.q = M.reduce(p).q;
        p.k = p.q.join();
      } // for quick drawing
    fields[dir] = { r, field, links };
    placedFor = '';
  }
  ({ field: FIELD, links: LINKS } = fields[dir]);
}
const DIRNAME = { 110: '⟨1 1 0⟩', 100: '⟨1 0 0⟩', 111: '⟨1 1 1⟩' };
// Rod direction. Every direction keeps its own drawing and settings.
function go(name, wrap) {
  stow();
  seat = null;
  dir = String(name);
  const d = M.use(dir);
  RIGHT = unit(d.right);
  UP = unit(d.up);
  growField(100);
  document.querySelectorAll('[data-out]').forEach(b => b.remove());
  $('draw').insertAdjacentHTML(
    'beforeend',
    d.out
      .map((v, i) => {
        const [x, y] = flat(unit(v)).map(q => q / M.U),
          f = family(v),
          t = `[${plain(v)}] outward, one of ${miller(f)}. The arrow points away from the ring center.`;
        return `<button data-out="${i}" title="${t}" aria-label="${t}" style="color:${FAMILY[f]};left:calc(50% + ${x.toFixed(4)} * var(--r));top:calc(50% - ${y.toFixed(4)} * var(--r))"><svg width="22" height="22" viewBox="-11 -11 22 22"><path transform="rotate(${(-Math.atan2(y, x) * 180) / Math.PI})" d="M-9-2.5H1V-8L10 0L1 8V2.5H-9Z" fill="currentColor"/></svg></button>`;
      })
      .join('')
  );
  part = null;
  relabel();
  $('seen').textContent = `Cross-section, seen along [${dir.split('').join(' ')}]`;
  if (!wrap && last[dir]) return openDrawing(last[dir]);
  if (wrap && last[dir + ' ' + wrap]) return openDrawing(last[dir + ' ' + wrap]);
  sites = new Map();
  past = [];
  future = [];
  lines = hidden = null;
  extrude = null;
  tiers = null;
  const fits = k => EXAMPLES[dir][k] && (!wrap || EXAMPLES[dir][k][2] === wrap);
  load(fits(shape) ? shape : Object.keys(EXAMPLES[dir]).find(k => fits(k) && (k === 'gear' || k.startsWith('step'))) || 'thin');
}
// The example that is open, for the address of the page. look: the drawing and settings right after opening.
let linked = null;
function openExample(d, name) {
  if (d !== dir) go(d);
  load(name);
  linked = { example: `${d}-${name}`, look: null };
  update();
}
