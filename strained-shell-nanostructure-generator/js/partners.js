'use strict';
// The second part next to the ring: gear, nut, worm wheel, straight racks.
/* Second gear: a copy of the relaxed one, placed by mesh.js so that the teeth fit. It uses the same atoms on the graphics card, only turned and moved.
   partner: {mirror, tilt, best, tip} once found. spin turns the first gear, the second one follows equally fast, because both have equally many teeth. sense: which way round. */
let pairing = 0,
  aim = false;
const pairWanted = () => {
  const v = $('pair').value;
  return isSheet() &&
    !tiers &&
    sys &&
    sys.h &&
    (v === 'nut' ? sys.N > 0 : v === 'worm' ? sys.N > 0 && Math.abs(sys.h) <= 4 : Math.abs(sys.h) > 1)
    ? v
    : '';
};
const IDENTITY = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ],
  times = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])),
  about = t => [
    [Math.cos(t), -Math.sin(t), 0],
    [Math.sin(t), Math.cos(t), 0],
    [0, 0, 1]
  ];
const toWorld = (T, d) => {
  const { u, e, n } = sys.F,
    W = [0, 1, 2].map(i => [u[i], e[i], n[i]]),
    V = [u, e, n];
  return { m: times(times(W, T), V), o: world(d) };
}; // from the ring frame to crystal axes
function poses(name) {
  if (name === 'flat' && rack?.best) return rackPoses();
  if (name !== 'relaxed' || !partner?.best) return [{ m: IDENTITY, o: [0, 0, 0] }];
  if (partner.kind === 'worm') {
    const { F } = partner.mate.sys,
      W = [0, 1, 2].map(i => [sys.F.u[i], sys.F.e[i], sys.F.n[i]]),
      { best, tilt, sense, ratio } = partner;
    return [
      toWorld(about(spin), [0, 0, 0]),
      {
        m: times(times(W, Mesh.matrix(false, tilt, best.phi + sense * ratio * spin)), [F.u, F.e, F.n]),
        o: world([best.D, 0, best.z]),
        slot: 1
      }
    ];
  }
  if (partner.mate) {
    // the screw turns back and forth and moves along its own thread, the nut stands still
    const { F } = partner.mate.sys,
      W = [0, 1, 2].map(i => [sys.F.u[i], sys.F.e[i], sys.F.n[i]]),
      t = partner.turns * Math.sin(spin);
    return [
      toWorld(about(2 * Math.PI * t), [0, 0, t * partner.lead]),
      { m: times(times(W, about(partner.best.phi)), [F.u, F.e, F.n]), o: world([0, 0, partner.best.z]), slot: 1 }
    ];
  }
  const { best, mirror, tilt, sense } = partner;
  return [toWorld(about(spin), [0, 0, 0]), toWorld(Mesh.matrix(mirror, tilt, best.phi + sense * spin), [best.D, 0, best.z])];
}
const moved = ({ m, o }, p) => m.map((r, i) => dot(r, p) + o[i]);
// Size in Å and depth in kcal/mol of the van der Waals force between two parts.
const touchOf = el =>
  el === 'H' ? [1.4, 0.04] : el === 'F' ? [1.65, 0.06] : M.isTip(el) ? [M.TIP[el].r, M.TIP[el].e] : [VDWS[mat][el], 0.1];
// Atoms as rigid balls for mesh.js, in the ring frame F.
function rigid(s, { u, e, n }) {
  const pos = new Float64Array(s.pos.length),
    size = new Float32Array(s.count),
    deep = new Float32Array(s.count);
  for (let i = 0; i < s.count; i++) {
    const p = [s.pos[3 * i], s.pos[3 * i + 1], s.pos[3 * i + 2]];
    pos[3 * i] = dot(p, u);
    pos[3 * i + 1] = dot(p, e);
    pos[3 * i + 2] = dot(p, n);
    [size[i], deep[i]] = touchOf(s.el[i]);
  }
  return { pos, size, deep };
}
/* Nut: the same drawing and the same number of starts, but rolled up the other way round, so that its teeth point inward, with more repeats.
   First a nut of roughly the right size is relaxed and widened in thought until it fits best, then the nut with the nearest whole number of repeats is relaxed. */
function threadOf(S, Y) {
  const c = M.copies(S, Y, 1),
    a = c.at(0, 0),
    b = c.at(1, 0),
    lead = (2 * Math.PI * S.R0 * (b.y - a.y)) / (b.s - a.s);
  return { lead, pitch: Math.abs(lead / S.h) };
} // rise per turn, distance between two teeth along the axis
function nutUp() {
  const mine = sys,
    text = $('pairOut'),
    found = { kind: 'nut' },
    half = scenes.relaxed.half,
    W = Math.hypot(...sys.vec) * M.U,
    A = Math.hypot(...M.AXIS) * M.U,
    long = Math.max(1, +$('shown').value - 3),
    thread = threadOf(sys, rel.X),
    screw = rigid(scenes.relaxed, sys.F);
  partner = found;
  text.textContent = 'Looking for the nut that fits …';
  const make = N => {
    const S = M.makeSystem({ ...plan, out: plan.out.map(v => -v), repeats: N }),
      R = M.relax(S, 3000, 1500);
    return {
      sys: S,
      rel: R,
      done: R.done,
      shape: assemble(R.X, false, (W * long) / 2, S),
      ring: rigid(assemble(R.X, false, 1.2 * thread.pitch, S), S.F)
    };
  }; // ring: long enough for the search, wherever it shifts the nut
  const rise = ((A / 2 / Math.PI) * sys.N * A) / Math.hypot(sys.N * A, sys.h * W); // one repeat more, in Å of radius
  function* job() {
    const deepest = sys.atoms.map((a, i) => Math.hypot(rel.X[3 * i], rel.X[3 * i + 1])),
      tall = Math.max(...deepest) - sys.R0;
    yield;
    const first = make(sys.N + Math.max(1, Math.round((((2 * Math.PI * 2 * tall) / A) * sys.N * A) / Math.hypot(sys.N * A, sys.h * W))));
    yield;
    const off = Math.abs(threadOf(first.sys, first.rel.X).pitch - thread.pitch);
    if (off * long > 1) return { off };
    const rough = yield* Mesh.findNut(screw, first.ring, thread.pitch, A, false),
      R = first.sys.R0 + rough.grow,
      N = Math.max(sys.N + 1, Math.ceil(Math.sqrt(Math.max(0, (2 * Math.PI * R) ** 2 - (sys.h * W) ** 2)) / A));
    // Rather a bit too loose than too tight: the smallest nut that would not lower the energy by growing.
    for (let n = Math.max(sys.N + 1, N - 1); ; n++) {
      const nut = make(n);
      yield;
      const best = yield* Mesh.findNut(screw, nut.ring, thread.pitch, A, true);
      yield;
      const { energy } = Mesh.nest(screw, nut.ring, thread.pitch),
        at = g => energy(g, best.phi, best.z).E;
      if (at(0.05) < at(-0.05) && n < N + 6) continue;
      let spare = 0;
      while (spare < 3 && at(-spare - 0.05) < at(-spare)) {
        spare += 0.05;
        yield;
      }
      // Extra play: more repeats. The nut stays centred between the flanks, as at the closest fit.
      const more = Math.round(+$('gap').value / rise),
        loose = more ? make(n + more) : nut;
      yield;
      return { mate: loose, best, spare: spare + more * rise, more, rise, thread, screw };
    }
  }
  const steps = job(),
    go = () => {
      if (mine !== sys || partner !== found) return;
      for (const start = Date.now(); Date.now() - start < 14;) {
        const o = steps.next();
        if (!o.done) continue;
        const v = o.value;
        if (v.off) {
          text.textContent = `No nut fits here: from tooth to tooth, the threads of screw and nut would differ by ${v.off.toFixed(1)} Å. Use fewer starts or a larger ring.`;
          draw();
          return;
        }
        Object.assign(found, v, { lead: thread.lead, turns: Math.min(1, ((half - (W * long) / 2) * 2) / 3 / Math.abs(thread.lead)) });
        found.mate.hold = found.mate.sys.bonds.map(() => 0);
        found.mate.shape.m = M.measure(found.mate.sys, found.mate.rel.X, false);
        cutNut();
        holdMate();
        setGap();
        $('turn').disabled = false;
        if (aim) {
          aim = false;
          closeUp(5);
        }
        paintAll();
        return;
      }
      pairing = setTimeout(go);
    };
  pairing = setTimeout(go, 250);
  draw();
}
// Looks along the ring at the edge of the cut, where the teeth of both parts show in profile. near = 1 shows the whole thing.
function closeUp(near) {
  const t = Math.PI / 3;
  look(world(near > 1 ? [Math.sin(t), -Math.cos(t), 0.1] : [0.85, 0.1, 0.6]), world([0, 0, 1]));
  if (near === 1) return;
  const c = $('relaxed'),
    s = scenes.relaxed,
    one = Math.min(c.clientWidth, c.clientHeight) / 2 / (Math.hypot(s.reach, s.half / 2) + 2);
  zoom = near;
  shift = [-partner.best.tip * one, 0];
  draw();
}
// Cut open: the third of the nut that faces the viewer is not drawn. It is still there in the computation and in the export.
function cutNut() {
  const { shape, sys: S } = partner.mate,
    hide = (partner.mate.hide = $('cut').checked ? new Uint8Array(shape.count) : null);
  if (!hide) return;
  for (let i = 0; i < shape.count; i++) {
    const p = [shape.pos[3 * i], shape.pos[3 * i + 1], shape.pos[3 * i + 2]],
      t = Math.atan2(dot(p, S.F.e), dot(p, S.F.u)) + partner.best.phi;
    hide[i] = Math.cos(t) > 0.5 ? 1 : 0;
  }
}
// Barriers of the bonds at risk in a second part or in the straight version, as in holdAll() for the ring itself. part: {sys, X, m, hold}. alive() tells whether it is still shown.
const pending = {};
function holdPart(id, { sys: S, X: Y, m, hold: held }, alive, tell, after = paintAll) {
  const as = f => {
    if (!S.mat || S.mat === mat) return f();
    M.material(S.mat);
    try {
      return f();
    } finally {
      M.material(mat);
    }
  }; // parts of the pairs section can be of another crystal
  as(() => {
    clearTimeout(pending[id]);
    const T = +$('temp').value || 300,
      enough = (AGE + 3 + M.attempts(T)) * Math.LN10 * M.KB * T,
      alone = q => M.survival(S.bonds[q].par, m.stretch[q], T),
      same = new Map();
    let job = null;
    held.fill(0);
    const todo = S.bonds
        .map((b, q) => q)
        .filter(q => alone(q) < AGE)
        .sort((a, b) => alone(a) - alone(b)),
      say = () => {
        let worst = Infinity;
        S.bonds.forEach((b, q) => (worst = Math.min(worst, M.survival(b.par, m.stretch[q], T, held[q]))));
        tell(+$('temp').value ? (todo.length ? 'still computing …' : lifetime(worst)) : '');
      };
    const go = () =>
      as(() => {
        if (!alive()) return;
        for (const start = Date.now(); todo.length && Date.now() - start < 12;) {
          const q = todo[0],
            key = [S.atoms[S.bonds[q].i].el, S.atoms[S.bonds[q].j].el].sort().join('') + m.stretch[q].toFixed(5);
          if (!same.has(key)) {
            job ||= M.openingSteps(S, Y, q, 0, enough);
            const o = job.next();
            if (!o.done) continue;
            same.set(key, Math.max(1e-9, o.value.top));
            job = null;
          }
          held[q] = same.get(key);
          todo.shift();
        }
        if (todo.length) pending[id] = setTimeout(go);
        else {
          say();
          after();
        }
      });
    say();
    pending[id] = setTimeout(go, 50);
  });
}
function holdMate() {
  const found = partner,
    v = found?.mate;
  if (!v) return;
  if (!withPush()) {
    clearTimeout(pending.mate);
    v.life = '';
    return pairText();
  }
  const S = v.sys,
    m = v.shape.m,
    worm = found.kind === 'worm',
    T = $('temp').value;
  holdPart(
    'mate',
    { sys: S, X: v.rel.X, m, hold: v.hold },
    () => partner === found,
    life => {
      v.life = life;
      pairText();
    }
  );
}
function pairText() {
  const v = partner,
    text = $('pairOut'),
    T = $('temp').value;
  if (!v?.best) return;
  if (!v.mate) {
    const { D, tip } = v.best;
    text.textContent = `Axes ${(D / 10).toFixed(2)} nm apart${v.mirror ? ', parallel' : `, crossed at ${Math.abs((v.tilt * 180) / Math.PI).toFixed(0)}°`}. The teeth reach ${((2 * tip - D) / 10).toFixed(2)} nm into each other.`;
    return;
  }
  const {
      sys: S,
      shape: { m },
      life
    } = v.mate,
    worm = v.kind === 'worm';
  text.textContent = `${worm ? `Wheel with ${Math.abs(S.h)} teeth` : `Nut with ${S.N} crystal slices per turn`}, ⌀ ${(S.R0 / 5).toFixed(1)} nm, bond stretch ${pct(Math.min(...m.stretch))} to ${pct(Math.max(...m.stretch))}. ${life ? `Its worst bond at ${T} K: ${life}${life.endsWith('…') ? '' : '.'} ` : ''}${worm ? `The axes are ${(v.best.D / 10).toFixed(2)} nm apart and cross at ${Math.abs((v.tilt * 180) / Math.PI).toFixed(1)}°. One turn of the worm moves the wheel by ${Math.abs(sys.h) > 1 ? Math.abs(sys.h) + ' teeth' : 'one tooth'}.` : `It is ${v.spare.toFixed(2)} Å wider in radius than the closest fit. One turn moves the screw by ${(Math.abs(v.lead) / 10).toFixed(2)} nm.`}${v.mate.done ? '' : ` The relaxation of the ${worm ? 'wheel' : 'nut'} stopped early.`}`;
}
/* Extra distance between the parts, set by the slider. Gears and worm wheel only move apart. A nut is built anew, because it can only grow by whole repeats.
   Afterwards the free play and the energy along the motion are worked out in small portions. */
let feeling = 0,
  rackFeeling = 0;
const gapText = () => ($('gapOut').textContent = '+' + (+$('gap').value).toFixed(1) + '\u00a0Å'),
  rackGapText = () => ($('rackGapOut').textContent = '+' + (+$('rackGap').value).toFixed(1) + '\u00a0Å');
function feelText(out, o, unit) {
  $(out).textContent =
    `Free play ${o.play < 0.15 ? 'below 0.1' : 'about ' + o.play.toFixed(1)} Å between the flanks. While moving, the rough energy lies between ${[o.low, o.high].map(v => (Math.abs(v) < 10 ? v.toFixed(1) : v.toFixed(0)).replace('-', '−')).join(' and ')} kcal/mol${unit}.`;
}
function feelIt(out, steps, alive, unit) {
  $(out).textContent = 'Working out the play …';
  const go = () => {
      if (!alive()) return;
      for (const start = Date.now(); Date.now() - start < 12;) {
        const o = steps.next();
        if (o.done) return feelText(out, o.value, unit);
      }
      later(setTimeout(go));
    },
    later = id => {
      if (out === 'feelOut') feeling = id;
      else rackFeeling = id;
    };
  later(setTimeout(go, 150));
}
function setGap() {
  clearTimeout(feeling);
  gapText();
  const v = partner;
  if (!v?.best) return;
  let steps;
  if (v.kind === 'nut') {
    const {
        best: { phi, z },
        thread: { pitch, lead },
        screw,
        mate
      } = v,
      { energy } = Mesh.nest(screw, mate.ring, pitch),
      A = Math.hypot(...M.AXIS) * M.U;
    steps = Mesh.feel(
      x => energy(0, phi, z + x).E,
      k => {
        const w = ((k / 12) * A) / sys.R0;
        return energy(0, phi - w, z - (lead * w) / 2 / Math.PI).E;
      },
      12
    );
  } else {
    v.best.D = v.fit + +$('gap').value;
    steps = Mesh.feelGears(...v.parts(), v, v.best, v.best.D, Math.abs(sys.h));
    pairText();
    draw();
  }
  feelIt('feelOut', steps, () => partner === v, v.kind === 'nut' ? ' for a piece of one thread, 5 nm wide' : '');
}
function setRackGap() {
  clearTimeout(rackFeeling);
  rackGapText();
  const v = rack;
  if (!v?.best) return;
  const { best } = v,
    D = best.D + +$('rackGap').value;
  v.high = 2 * best.tip + D;
  rackText();
  draw();
  feelIt(
    'rackFeel',
    Mesh.feel(
      x => best.energy(D, best.across + x, best.along).E,
      k => best.energy(D, best.across, best.along + (k / 12) * best.A).E,
      12
    ),
    () => rack === v,
    ' per slice'
  );
}
$('gap').addEventListener('input', () => {
  if (partner?.kind === 'nut' || pairWanted() === 'nut') {
    gapText();
    clearTimeout(feeling);
    feeling = setTimeout(pairUp, 200);
  } else setGap();
});
$('rackGap').addEventListener('input', setRackGap);
function holdStraight() {
  const v = straight;
  if (v && scenes.flat && !withPush()) {
    clearTimeout(pending.straight);
    v.life = '';
    infoFlat(scenes.flat.m);
  } else if (v && scenes.flat)
    holdPart(
      'straight',
      { sys: v.S, X: v.X, m: scenes.flat.m, hold: v.hold },
      () => straight === v,
      life => {
        v.life = life;
        infoFlat(scenes.flat.m);
      }
    );
}
/* Worm drive: the thread is the worm. The wheel is the same drawing without repeats along the rod, so its teeth are straight and only its axis is tilted
   by the slant of the thread. Both have the same distance between teeth. */
function wormUp() {
  const mine = sys,
    text = $('pairOut'),
    found = { kind: 'worm' },
    teeth = +$('teeth').value;
  partner = found;
  text.textContent = 'Building the wheel …';
  function* job() {
    const S = M.makeSystem({ ...plan, repeats: 0, starts: teeth }),
      R = M.relax(S, 3000, 1500),
      shape = assemble(R.X, false, 20 * size(), S);
    yield;
    const tooth = sys.cell[0],
      other = S.cell[0],
      tilt = Mesh.crossing(tooth, other),
      worm = rigid(scenes.relaxed, sys.F),
      wheel = rigid(shape, S.F),
      best = yield* Mesh.find(worm, false, tilt, teeth, Math.hypot(...M.AXIS) * M.U, wheel);
    return {
      best,
      fit: best.D,
      mirror: false,
      parts: () => [worm, wheel],
      tilt,
      sense: Mesh.sense(false, tilt, tooth),
      ratio: Math.abs(sys.h) / teeth,
      mate: { sys: S, rel: R, done: R.done, shape, hold: S.bonds.map(() => 0) }
    };
  }
  const steps = job(),
    go = () => {
      if (mine !== sys || partner !== found) return;
      for (const start = Date.now(); Date.now() - start < 14;) {
        const o = steps.next();
        if (!o.done) continue;
        Object.assign(found, o.value);
        found.mate.shape.m = M.measure(found.mate.sys, found.mate.rel.X, false);
        setGap();
        holdMate();
        $('turn').disabled = false;
        if (aim) {
          aim = false;
          wormView();
        }
        paintAll();
        return;
      }
      pairing = setTimeout(go);
    };
  pairing = setTimeout(go, 250);
  draw();
}
function wormView(near) {
  look(world(near ? [0.05, 1, 0.12] : [0.12, 0.9, 0.45]), world([0, 0, 1]));
  if (!near) return;
  const c = $('relaxed'),
    s = scenes.relaxed,
    { D, tip, tip2 } = partner.best,
    mid = (D + tip2 - tip) / 2,
    one = Math.min(c.clientWidth, c.clientHeight) / 2 / (mid + Math.hypot(s.reach, s.half / 2) + 2),
    d = dot(world([tip - mid, 0, 0]), cam[0]);
  zoom = 5;
  shift = [-d * one, 0];
  draw();
}
/* Two straight racks, tooth against tooth. The lower one slides along s, the way around the ring. The upper one is either the same rack turned over about its teeth,
   so that the lengths cross at twice the slant, or a mirror image with parallel length, which is pushed sideways.
   With teeth nearly along or across that way, one rack slides along the teeth of the other instead. */
function rackUp() {
  clearTimeout(racking);
  rack = null;
  slid = 0;
  const mirror = $('rack').value === 'parallel',
    on = $('rack').value && isSheet() && !tiers && sys && straight,
    text = $('rackOut');
  $('slide').disabled = $('profile').disabled = true;
  text.textContent = $('rackFeel').textContent = '';
  $('rackGapRow').hidden = !on;
  clearTimeout(rackFeeling);
  if (!on) {
    setSliding(false);
    return draw();
  }
  const { S, X } = straight,
    found = (rack = {}),
    n = S.atoms.length,
    cells = M.copies(S, X, 1),
    job = Mesh.findRacks(
      { pos: X.slice(0, 3 * n), size: S.atoms.map(a => touchOf(a.el)[0]), deep: S.atoms.map(a => touchOf(a.el)[1]) },
      cells.at,
      mirror
    );
  text.textContent = 'Looking for the best fit …';
  const go = () => {
    if (rack !== found) return;
    for (const start = Date.now(); Date.now() - start < 14;) {
      const o = job.next();
      if (!o.done) continue;
      const best = o.value,
        { t, q, W, A, D, tip, middle } = best,
        slant = (Math.atan2(Math.abs(t[1]), Math.abs(t[0])) * 180) / Math.PI;
      // Shift of the upper rack as drawn: the picture starts half its length further along s. Whole repeats are taken off, so that the racks lie over each other.
      const flip = v => {
          if (mirror) return v;
          const f = 2 * (v[0] * t[0] + v[1] * t[1]);
          return [f * t[0] - v[0], f * t[1] - v[1]];
        },
        h = S.mid,
        m = flip([h - middle[0], -middle[1]]);
      let o2 = [m[0] + middle[0] - h + best.across * q[0] + best.along * t[0], m[1] + middle[1] + best.across * q[1] + best.along * t[1]];
      const b = cells.at(0, 1),
        side = b.s * q[0] + b.y * q[1],
        l = Math.round((o2[0] * q[0] + o2[1] * q[1]) / side);
      o2 = [o2[0] - l * b.s, o2[1] - l * b.y];
      const k = Math.round((o2[0] * t[0] + o2[1] * t[1]) / A);
      o2 = [o2[0] - k * A * t[0], o2[1] - k * A * t[1]];
      Object.assign(found, { best, shift: o2, mirror, slant, cross: slant > 15 && slant < 75, t, q, W, high: 2 * tip + D });
      $('slide').disabled = $('profile').disabled = false;
      setRackGap();
      if (bench.aim) {
        bench.aim = false;
        benchView();
      }
      draw();
      return;
    }
    racking = setTimeout(go);
  };
  racking = setTimeout(go, 60);
  draw();
}
let racking = 0;
function rackText() {
  const { best, high, slant, mirror, q, cross } = rack;
  const angle = 2 * slant > 90 ? 180 - 2 * slant : 2 * slant;
  $('rackOut').textContent =
    `The teeth reach ${((best.tip * 2 - high) / 10).toFixed(2)} nm into each other and slant by ${slant.toFixed(0)}°. ${mirror ? '' : `The racks cross at ${angle.toFixed(0)}°. `}${!cross ? 'With this slant they only guide each other: one rack slides along the teeth of the other. Teeth between 15° and 75° pass the motion on.' : mirror ? `Moving one rack by 1 nm along its length pushes the other one ${Math.abs(q[0] / q[1]).toFixed(2)} nm sideways.` : 'Moving one rack along its length moves the other one equally far along its own length.'}`;
}
function rackPoses() {
  const {
      t,
      q,
      W,
      shift: [a, b],
      high,
      cross: moves,
      mirror
    } = rack,
    w = Math.sin(slid) * (flatRacks ? 3 : 1),
    { u, e, n } = sys.F,
    R = [0, 1, 2].map(i => [u[i], e[i], n[i]]),
    T = mirror
      ? [
          [-1, 0, 0],
          [0, 1, 0],
          [0, 0, 1]
        ]
      : [
          [-1, 0, 0],
          [0, 2 * t[0] * t[0] - 1, 2 * t[0] * t[1]],
          [0, 2 * t[0] * t[1], 2 * t[1] * t[1] - 1]
        ];
  // Both move equally far across the teeth: the first along its length s, the second along its own length, or sideways if the two are parallel.
  const go = (w * W) / Math.abs(q[0]),
    one = moves ? [go, 0] : [w * W * t[0], w * W * t[1]],
    two = !moves ? [0, 0] : mirror ? [0, (go * q[0]) / q[1]] : [go * (1 - 2 * t[0] * t[0]), -go * 2 * t[0] * t[1]];
  return [
    { m: IDENTITY, o: world([0, ...one]) },
    { m: times(times(R, T), [u, e, n]), o: world([high, a + two[0], b + two[1]]) }
  ];
}
function setSliding(on) {
  sliding = on;
  $('slide').setAttribute('aria-pressed', on);
  let last = performance.now();
  const go = t => {
    if (!sliding) return;
    slid += Math.min(100, t - last) / 1500;
    last = t;
    draw();
    requestAnimationFrame(go);
  };
  if (on) requestAnimationFrame(go);
}
$('profile').onclick = () => {
  bench.along = !bench.along;
  benchView();
  draw();
};
$('rack').addEventListener('input', () => {
  bench.aim = true;
  bench.along = $('rack').value === 'parallel';
  rackUp();
  if (!$('rack').value) {
    benchView();
    draw();
  }
});
$('slide').onclick = () => setSliding(!sliding);
$('teeth').addEventListener('input', () => {
  $('tOut').textContent = $('teeth').value;
  pairUp();
});
function pairUp() {
  clearTimeout(pairing);
  partner = null;
  spin = 0;
  const kind = pairWanted(),
    text = $('pairOut');
  $('turn').disabled = true;
  text.textContent = '';
  clearTimeout(feeling);
  $('feelOut').textContent = '';
  gapText();
  $('gapRow').hidden = !kind;
  $('cutRow').hidden = !['nut', 'worm'].includes(kind);
  $('cutBox').hidden = kind !== 'nut';
  $('wormRow').hidden = kind !== 'worm';
  if ($('pair').value && !kind)
    text.textContent = ['nut', 'worm'].includes($('pair').value)
      ? `Needs a thread: ${$('pair').value === 'worm' ? 'one to four starts' : 'at least one start'} and a ring size above 0.`
      : 'Needs at least two starts.';
  if (!kind) {
    setTurning(false);
    return draw();
  }
  if (kind === 'nut') return nutUp();
  if (kind === 'worm') return wormUp();
  const mine = sys,
    gear = rigid(scenes.relaxed, sys.F);
  const mirror = kind === 'parallel',
    tilt = mirror ? 0 : Mesh.crossing(sys.cell[0]),
    job = Mesh.find(gear, mirror, tilt, Math.abs(sys.h), Math.hypot(...M.AXIS) * M.U);
  const found = { mirror, tilt, sense: Mesh.sense(mirror, tilt, sys.cell[0]) };
  partner = found;
  text.textContent = 'Looking for the best fit …';
  const go = () => {
    if (mine !== sys || partner !== found) return;
    for (const start = Date.now(); Date.now() - start < 14;) {
      const o = job.next();
      if (!o.done) continue;
      found.best = o.value;
      found.fit = found.best.D;
      found.ratio = 1;
      found.parts = () => [gear, gear];
      setGap();
      $('turn').disabled = false;
      if (aim) {
        aim = false;
        const B = [0, -Math.sin(tilt), Math.cos(tilt)],
          to = unit(world([0.3, B[1] + (mirror ? 0.45 : 0.15), 1 + B[2]]));
        look(to, cross(to, world([1, 0, 0])));
      } // both gears side by side, seen between their axes
      draw();
      return;
    }
    pairing = setTimeout(go);
  };
  pairing = setTimeout(go, 250);
  draw();
}
// Turning: one tooth passes in about two seconds. This only shows the motion, no forces are computed.
function setTurning(on) {
  turning = on;
  $('turn').setAttribute('aria-pressed', on);
  let last = performance.now();
  const go = t => {
    if (!turning) return;
    spin +=
      (Math.min(100, t - last) / 2000) *
      (partner?.kind === 'worm'
        ? 2
        : partner?.mate
          ? 0.5 / Math.max(0.3, partner.turns)
          : (2 * Math.PI) / Math.max(2, Math.abs(sys?.h || 2)));
    last = t;
    draw();
    requestAnimationFrame(go);
  };
  if (on) requestAnimationFrame(go);
}
$('pair').addEventListener('input', () => {
  shift = [0, 0];
  aim = true;
  pairUp();
});
$('turn').onclick = () => setTurning(!turning);
$('near').onclick = () => {
  if (partner?.kind === 'nut') closeUp(zoom > 2 ? 1 : 5);
  else if (partner?.kind === 'worm') wormView(zoom < 2);
};
$('cut').addEventListener('input', () => {
  if (partner?.kind === 'nut') {
    cutNut();
    paintAll();
  }
});
