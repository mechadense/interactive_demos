'use strict';
// Colours, lifetimes and barriers of the bonds.
// Colour ramp with the blurry thermal zone between the 100 year mark and the 1 µs mark. Purple starts at the Morse limit.
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)),
  css = c => `rgb(${c})`;
const GREY = [176, 182, 190],
  BLUE = [20, 80, 200],
  YELLOW = [240, 190, 0],
  RED = [215, 25, 30],
  BLACK = [12, 12, 14],
  PURPLE = [165, 0, 255],
  GREEN = [40, 165, 95],
  BLANK = [255, 255, 255]; // not calculated
const YEAR = Math.log10(3.156e7),
  AGE = YEAR + Math.log10(1.38e10),
  YEARS100 = YEAR + 2,
  NEG = -0.08;
// Colour by survival time l = log10(seconds), blended evenly on the logarithmic time scale.
const STOPS = [
  [AGE, GREY],
  [YEAR + 6, GREEN],
  [YEARS100, YELLOW],
  [0, RED],
  [-6, BLACK]
];
function timeColour(l, stops = STOPS) {
  if (l >= AGE) return GREY;
  for (let i = 1; i < stops.length; i++) {
    const [a, p] = stops[i - 1],
      [b, q] = stops[i];
    if (l >= b) return mix(p, q, (a - l) / (a - b));
  }
  return BLACK;
}
// Colour of a bond with stretch s and survival time 10^l s. Atoms take the colour of the weakest of their bonds. Pushed bonds are grey to blue at every temperature.
const pushColour = s => mix(GREY, BLUE, Math.min(1, s / NEG)),
  bondColour = (s, b, l) => (s >= b.limit ? PURPLE : s < 0 ? pushColour(s) : mix(GREY, timeColour(l), Math.min(1, s / 0.005)));
// log10 of the survival time. E: barrier with push-back, 0 while it is not known. With analysis 1 the bond counts alone under a constant pull.
const bondLife = (b, s, T, E) => {
  const alone = M.survival(b, s, T);
  return $('colour').value === 'lone' ? alone : E ? M.survival(b, s, T, E) : alone > -Infinity ? AGE : alone;
};
// Energy in eV to pull an atom out, null: not calculated. The same colours as for the lifetimes, by the Arrhenius equation.
const outLife = E => E / (M.KB * +$('temp').value * Math.LN10) - M.attempts(+$('temp').value),
  outColour = E => (!+$('temp').value ? GREY : E === null ? BLANK : timeColour(outLife(E)));
const atomColour = l => (l === -Infinity ? PURPLE : timeColour(l));
// Barrier in eV of every bond at risk, found by opening it while its surroundings follow. Filled in shortly after relaxing, weakest bonds first.
// Until then the values of the previous ring stand in. Bonds that would last longer than the universe even alone are skipped.
// 0 means not computed yet. A bond without any barrier gets a tiny one.
let hold = [],
  holding = 0;
// The barriers belong to analysis 2 and are only worked out while it is chosen.
const withPush = () => $('colour').value === 'len',
  holdOf = q => (withPush() && hold[q]) || 0;
function holdAll() {
  clearTimeout(holding);
  if (!sys) return;
  if (easeOn) return void (unsettled = true);
  if (!withPush()) {
    unsettled = false;
    if (!easeOff) $('busy').textContent = '';
    return pullAll();
  }
  const s = sys,
    Y = rel.X,
    T = +$('temp').value || 300,
    m = scenes.relaxed.m,
    alone = q => M.survival(s.bonds[q].par, m.stretch[q], T);
  if (s.heldAt !== T) {
    s.heldAt = T;
    s.held = new Set();
    s.same = new Map();
  }
  const enough = (AGE + 3 + M.attempts(T)) * Math.LN10 * M.KB * T; // more than needed for the age of the universe
  const todo = s.bonds
      .map((b, q) => q)
      .filter(q => !s.held.has(q) && alone(q) < AGE)
      .sort((a, b) => alone(a) - alone(b)),
    all = todo.length,
    kind = q => s.atoms[s.bonds[q].i].el + s.atoms[s.bonds[q].j].el;
  s.bonds.forEach((b, q) => {
    if (alone(q) >= AGE) hold[q] = 0;
  });
  let drawn = Date.now(),
    cost = 0,
    fresh = false,
    job = null;
  unsettled = todo.length > 0;
  const go = () => {
    if (s !== sys) return;
    const start = Date.now();
    if (fresh) {
      cost = start - drawn;
      drawn = start;
      fresh = false;
    } // large rings take long to draw, so they are redrawn less often
    while (todo.length && Date.now() - start < 12) {
      const q = todo[0],
        key = [...kind(q)].sort().join('') + m.stretch[q].toFixed(5);
      if (!s.same.has(key)) {
        job ||= M.openingSteps(s, Y, q, 0, enough);
        const o = job.next();
        if (!o.done) continue;
        s.same.set(key, Math.max(1e-9, o.value.top));
        job = null;
      }
      hold[q] = s.same.get(key);
      s.held.add(q);
      todo.shift();
    }
    if (!easeOff)
      $('busy').textContent =
        todo.length > 3 ? `Analysis 2: opening bond ${(all - todo.length + 1).toLocaleString('en')} of ${all.toLocaleString('en')}` : '';
    if (todo.length) {
      holding = setTimeout(go);
      if (Date.now() - drawn > Math.max(1500, 8 * cost)) {
        drawn = Date.now();
        paintAll();
        fresh = true;
      }
    } else {
      unsettled = false;
      paintAll();
      followRing();
      legend();
      openWeakest();
    }
  };
  holding = setTimeout(go, 120);
  pullAll();
}
// Energy to pull every surface atom out of the relaxed ring, worked out in small portions once this colour is chosen.
let pulled = { of: null, list: [] },
  pulling = 0;
function pullAll() {
  clearTimeout(pulling);
  if ($('colour').value !== 'out' || !sys || easeOn || pulled.of === sys) return;
  const s = sys,
    Y = rel.X,
    list = s.atoms.map(() => null),
    // Atoms with the fewest neighbours first. They usually come out most easily, and the others can then stop early.
    todo = list
      .map((_, i) => [i, M.looseEnds(s, i)?.length])
      .filter(([, n]) => n)
      .sort((a, b) => a[1] - b[1])
      .map(([i]) => i),
    hottest = Math.max(...[...$('temp').options].map(o => +o.value)),
    grey = (AGE + 3 + M.attempts(hottest)) * Math.LN10 * M.KB * hottest; // above this an atom stays grey at every temperature of the menu
  let i = 0,
    least = Infinity,
    job = null;
  const go = () => {
    if (s !== sys) return;
    for (const start = Date.now(); i < todo.length && Date.now() - start < 14;) {
      job ||= M.pullingSteps(s, Y, todo[i], Math.max(least, grey));
      const o = job.next();
      if (!o.done) continue;
      list[todo[i++]] = o.value;
      least = Math.min(least, o.value);
      job = null;
    }
    if (!easeOff)
      $('busy').textContent =
        i < todo.length ? `Analysis 3: pulling out atom ${(i + 1).toLocaleString('en')} of ${todo.length.toLocaleString('en')}` : '';
    if (i < todo.length) pulling = setTimeout(go);
    else {
      pulled = { of: s, list };
      paintAll();
      legend();
    }
  };
  pulling = setTimeout(go, 200);
}
const angColour = d => {
  const t = Math.min(3, Math.abs(d) / 10);
  return t < 1 ? mix(GREY, YELLOW, t) : t < 2 ? mix(YELLOW, RED, t - 1) : mix(RED, BLACK, t - 2);
};

const pct = x => (Math.abs(x) < 5e-4 ? '0.0 %' : (x * 100 > 0 ? '+' : '') + (x * 100).toFixed(1).replace('-', '−') + ' %'),
  deg = x => (x > 0 ? '+' : '') + x.toFixed(0).replace('-', '−') + '°';
function lifetime(l) {
  if (l === Infinity) return 'unlimited';
  if (l === -Infinity) return 'breaks';
  if (l > AGE) return 'over the age of the universe';
  const s = 10 ** l;
  for (const [u, n] of [
    ['years', 3.156e7],
    ['days', 86400],
    ['s', 1],
    ['ms', 1e-3],
    ['µs', 1e-6],
    ['ns', 1e-9]
  ])
    if (s >= n) {
      const v = Number((s / n).toPrecision(2));
      return `about ${v.toLocaleString('en')} ${v === 1 ? u.replace(/^(year|day)s$/, '$1') : u}`;
    }
  return 'under 1 ns';
}
const add = (a, b, s = 1) => a.map((x, i) => x + s * b[i]),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = a => {
    const l = Math.hypot(...a);
    return a.map(x => x / l);
  };
const world = p => [0, 1, 2].map(i => p[0] * sys.F.u[i] + p[1] * sys.F.e[i] + p[2] * sys.F.n[i]); // ring frame to crystal axes
