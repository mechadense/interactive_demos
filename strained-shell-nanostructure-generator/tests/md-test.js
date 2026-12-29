/* Molecular dynamics test behind the table in the section on survival times. Needs only Node.js and js/model.js.

     node md-test.js <C|Si> <repeats> <temperature in K> <runs> <longest run in ns>
     node md-test.js C 40 2000 50 0.06

   With "break" or "heal" and a file name behind that, it stores the first lasting break, or the first opening that lasts 0.8 to 2.5 ps, as a film
   for the page (js/films.js):

     node md-test.js C 26 300 50 0.06 break film.json

   Takes the relaxed bare rod with 8 atoms per repeat along <110>, bent into a ring with that many repeats, and cuts out nine repeats.
   Two repeats at each end stay fixed, the five in between move. Same bonds as on the page: Morse stretch, harmonic angles that fade
   as one of their bonds opens. Langevin thermostat with a relaxation time of 0.5 ps, time step 1 fs. A bond counts as opened when it is longer than 1.5 times its natural
   length, as closed again below 1.25 times, and as broken when it stays open for 20 ps. Openings shorter than 45 fs are left out. Stops after about 95 s. */
'use strict';
const M = require('../js/model.js');
const [mat = 'C', repeats = 40, T = 1600, runs = 8, longest = 0.1] = process.argv.slice(2).map((v, i) => (i ? +v : v));
const [wish, film] = process.argv.slice(7),
  FRAME = 20,
  LEAD = 1000; // film: one frame every 20 fs, starting 1 ps before the bond opens
const CELLS = 9,
  FIXED = 2,
  FS = 1 / 10.1805,
  MASS = { C: 12.011, Si: 28.086 }[mat]; // time unit: 10.18 fs, from eV, Å and atomic mass units

function cutout() {
  M.use('110');
  M.material(mat);
  const sys = M.makeSystem({ rod: M.buildRod('thin'), out: M.OUT[1], repeats, patch: 'none', clash: 2 }),
    X = M.relax(sys, 6000, 20000).X,
    n = sys.atoms.length,
    turn = sys.cell[0][0] / sys.R0;
  const start = Float64Array.from(
    Array.from({ length: CELLS }, (_, k) => sys.atoms.flatMap((_, i) => M.rotate([X[3 * i], X[3 * i + 1], X[3 * i + 2]], k * turn))).flat()
  );
  const bonds = [],
    near = Array.from({ length: n * CELLS }, () => []);
  for (let k = 0; k < CELLS; k++)
    for (const b of sys.bonds) {
      const to = k + Math.floor(b.id / 7) - 3;
      if (to < 0 || to >= CELLS) continue;
      const i = k * n + b.i,
        j = to * n + b.j,
        q = bonds.push([i, j, b.par]) - 1;
      near[i].push([j, q]);
      near[j].push([i, q]);
    }
  const { k, t0 } = sys.angles[0],
    angles = near.flatMap((l, c) => l.flatMap(([a, p], i) => l.slice(i + 1).map(([b, q]) => [c, a, b, p, q, k, t0]))),
    size = () => new Float64Array(bonds.length);
  const free = near.map((_, i) => i >= FIXED * n && i < (CELLS - FIXED) * n);
  const c = {
    bonds,
    angles,
    free,
    start,
    hh: [],
    main: 0,
    zero: 0,
    hold: new Float64Array(start.length),
    S: size(),
    dS: size(),
    len: size(),
    dE: size()
  };
  c.start = M.settle(c, start, 0, 0, 1e-4, 6000).X;
  return { c, sys, X, turn, stretch: Math.max(...M.measure(sys, X).stretch) };
}
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

function run(c) {
  const X = c.start.slice(),
    G = new Float64Array(X.length),
    V = new Float64Array(X.length),
    move = [],
    heat = Math.sqrt((M.KB * T) / MASS),
    keep = Math.exp(-1 / 500),
    kick = Math.sqrt(1 - keep * keep) * heat;
  for (let i = 0; i < X.length; i++)
    if (c.free[Math.floor(i / 3)]) {
      move.push(i);
      V[i] = heat * normal();
    }
  M.pieceEnergy(c, X, G);
  const nb = c.bonds.length,
    since = new Int32Array(nb).fill(-1),
    last = new Int32Array(nb).fill(-1);
  let closed = [],
    out = [];
  const frames = [],
    sum = new Float64Array(X.length);
  let event = null;
  for (let t = 0; t < longest * 1e6; t++) {
    for (const i of move) {
      V[i] -= (0.5 * FS * G[i]) / MASS;
      X[i] += 0.5 * FS * V[i];
      V[i] = keep * V[i] + kick * normal();
      X[i] += 0.5 * FS * V[i];
    }
    M.pieceEnergy(c, X, G);
    for (const i of move) V[i] -= (0.5 * FS * G[i]) / MASS;
    if (wish) {
      // every frame is the mean of five positions, 4 fs apart
      if (t % 4 === 0) for (let i = 0; i < sum.length; i++) sum[i] += X[i] / 5;
      if (t % FRAME === FRAME - 1) {
        frames.push(sum.slice());
        sum.fill(0);
        if (!event && frames.length > 3000 / FRAME + LEAD / FRAME) frames.shift();
      }
      if (event && t >= event.end)
        return { t, closed, lasting: true, open: 1, len: 0, film: { ...event, frames, first: t - FRAME * frames.length } };
    }
    if (t % 5 === 0)
      for (let q = 0; q < nb; q++) {
        const r = c.len[q] / c.bonds[q][2].r;
        if (r > 1.5) {
          if (since[q] < 0) since[q] = t;
          last[q] = t;
        } else if (r < 1.25 && since[q] >= 0) {
          const d = last[q] - since[q];
          if (d >= 45) closed.push(d);
          if (wish === 'heal' && !event && d > 800 && d < 2500 && t > LEAD + 3000)
            event = { q, opened: since[q], closed: last[q], end: t + 1000 };
          since[q] = -1;
        }
        if (wish === 'break' && !event && since[q] >= LEAD && t - since[q] >= 2500) event = { q, opened: since[q], end: t + 500 };
        if (since[q] >= 0 && t - since[q] === 20000) {
          return {
            t,
            closed,
            lasting: true,
            open: Array.from(since).filter(v => v >= 0).length,
            len: Math.max(...c.len.map((v, k) => v / c.bonds[k][2].r))
          };
        }
      }
    if (Date.now() - begun > 95000) return { t, closed, lasting: false, stopped: true };
  }
  return { t: longest * 1e6, closed, lasting: false };
}
// Only the atoms that move are stored, as shifts from the resting place in steps of 0.015 Å, one byte each.
function store({ q, opened, closed = null, frames, first }) {
  const n = sys.atoms.length,
    lead = Math.max(0, Math.floor((opened - LEAD - first) / FRAME)),
    used = frames.slice(lead),
    from = 3 * FIXED * n,
    to = 3 * (CELLS - FIXED) * n;
  let clipped = 0;
  const bytes = Int8Array.from(
    used.flatMap(f =>
      Array.from(f.slice(from, to), (v, i) => {
        const s = Math.round((v - c.start[from + i]) / 0.015);
        if (Math.abs(s) > 127) clipped++;
        return Math.max(-127, Math.min(127, s));
      })
    )
  );
  const round = l => Array.from(l, v => +v.toFixed(3)),
    shown = first + lead * FRAME;
  require('fs').writeFileSync(
    film,
    JSON.stringify({
      mat,
      repeats,
      T,
      stretch: +stretch.toFixed(4),
      frame: FRAME,
      step: 0.015,
      opened: opened - shown,
      closed: closed && closed - shown,
      broken: c.bonds[q].slice(0, 2),
      length: c.bonds[q][2].r,
      count: used.length,
      free: [FIXED * n, (CELLS - FIXED) * n],
      axis: Array.from(sys.F.n, v => +v.toFixed(6)),
      turn,
      cell: round(rest),
      start: round(c.start),
      bonds: c.bonds.map(b => b.slice(0, 2)),
      moves: Buffer.from(bytes.buffer).toString('base64')
    })
  );
  console.log('film', used.length, 'frames, bond', c.bonds[q].slice(0, 2), 'opened at', opened, 'fs,', clipped, 'shifts too large');
}
const begun = Date.now(),
  { c, sys, X: rest, turn, stretch } = cutout();
let time = 0,
  all = [],
  last = 0,
  open = [];
for (let i = 0; i < runs && Date.now() - begun < 90000; i++) {
  const o = run(c);
  if (o.film) {
    store(o.film);
    break;
  }
  time += o.t;
  all.push(...o.closed);
  if (o.lasting) {
    last++;
    open.push(o.open + ':' + o.len.toFixed(1));
  }
}
console.log(
  `${mat} ${repeats} ${(100 * stretch).toFixed(1)}% ${T} K: ${(time / 1000).toFixed(0)} ps, opened and closed again ${all.length} (mean ${(all.reduce((a, b) => a + b, 0) / (all.length || 1)).toFixed(0)} fs, longest ${Math.max(0, ...all)}), broken ${last}${last ? ` (number of open bonds : length of the longest) ${open.join(', ')}` : ''}`
);
