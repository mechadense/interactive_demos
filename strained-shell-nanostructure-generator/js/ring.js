'use strict';
// From the drawing to the relaxed ring, and its balls and sticks.
// Drawing of one column.
const own = k => sites.get(k);
const plain = v => v.join(' ').replace(/-/g, '−'),
  elementAt = p => own(column(p))?.el;
// Column of the drawing an atom belongs to. In stripe mode all repeats map back into the stripe.
function column(p) {
  if (part?.vec.second) return M.home(p, part.vec).q.join();
  if (part?.vec) {
    const k = dot(p, part.step) / dot(part.step, part.step),
      w = part.width;
    p = add(p, part.vec, -Math.floor((k - part.start) / w));
  }
  return M.reduce(p).q.join();
}
// Sorts the drawing: what lies in the stripe, what holds together and gets built, and pieces that hold on their own but touch nothing.
function sort() {
  let list = [...sites.values()].map(v => v.p),
    vec;
  part = null;
  if (isSheet()) {
    const width = +$('width').value,
      cut = M.stripe(list, M.OUT[outward], width, start);
    list = cut.sites;
    vec = cut.vec;
    part = { vec, step: cut.step, width, start };
    if (isSteps()) {
      placeLines(list);
      second(part);
      fillRests();
      list = [...sites.values()].map(v => v.p).filter(inStripe);
    }
  }
  place();
  const cleaned = M.clean(list, vec);
  kept = new Set(cleaned.map(column));
  const lost = [...new Set(list.map(column))].filter(k => !kept.has(k)).length;
  return { list, vec, cleaned, lost };
}
// While drawing, only the sketch follows. The ring is computed after Apply.
let stale = false,
  instant = true;
function setStale(on) {
  stale = on;
  $('views').classList.toggle('stale', on);
  $('apply').disabled = !on;
}
function setInstant(on) {
  instant = on;
  $('apply').classList.toggle('shown', !on); // it keeps its place, so that Undo and Clear never move
  $('live').classList.toggle('on', on);
  $('live').textContent = on ? 'Apply manually' : 'Apply instantly';
  if (on && stale) update();
}
function changed() {
  if (instant) return update();
  sort();
  setStale(true);
  $('note').textContent = 'The drawing has changed. Press Apply to compute the new ring.';
  sketch();
}
let noteNow = null; // makes the text about the present ring
let built = null; // the drawing the current ring was made from
function build() {
  M.single($('single').checked);
  document.querySelectorAll('[data-cell]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cell === $('wrap').value + ' ' + dir));
  built = sites;
  $('width').min = isSteps() ? Math.max(3, narrowest()) : 1;
  const clash = +$('clash').value,
    out = M.OUT[outward],
    sheet = isSheet(),
    width = +$('width').value,
    steps = isSteps();
  let starts = sheet ? +$('starts').value : 0;
  $('starts').max = steps ? 60 : 48;
  $('starts').min = steps ? 8 : -48;
  document.querySelectorAll('.sheet').forEach(e => (e.hidden = !sheet));
  document.querySelectorAll('.endless').forEach(e => (e.hidden = !sheet || !!tiers));
  $('extrusion').hidden = !sheet;
  $('wholeNote').hidden = sheet && !!starts;
  $('extrusion').classList.toggle('several', tiers?.list.length > 1); // their lengths stand in the table
  document.querySelectorAll('.steps').forEach(e => (e.hidden = !steps));
  $('hName').textContent = 'Gear teeth = thread starts';
  $('sizeName').textContent = starts ? 'Slant and size, 0 = straight teeth' : 'Ring size';
  setStale(false);
  if (!steps) {
    showCrystals();
    showElements();
  }
  let { list, vec, cleaned, lost } = sort();
  const A = Math.hypot(...M.AXIS) * M.U,
    W = vec ? Math.hypot(...vec) * M.U : 0;
  // Keep the inside of the ring clear of its axis.
  const x = cleaned.map(p => heightAt(p)),
    room = x.length ? x.reduce((a, b) => a + b, 0) / x.length - Math.min(...x) + 2.5 : 0;
  if (steps) {
    starts = Math.min(60, Math.max(Math.abs(starts), Math.ceil((2 * Math.PI * Math.max(room, 4)) / (W || 1)), 8));
    $('starts').value = starts;
  }
  let least = sheet ? 0 : Math.round((20 * size()) / A);
  while (Math.hypot(least * A, starts * W) < 2 * Math.PI * Math.max(room, 4)) least++;
  const steepest = steps ? Math.floor(((M.REACH - 1.6) * starts) / steepness(width)) : Infinity;
  if (steps) wanted = { ...wanted, steps: Math.min(steepest, wanted.steps || 0) };
  let N = Math.max(least, wanted[$('wrap').value] || 0);
  const z = Math.abs(starts);
  if (tiers && z) N = Math.max(Math.ceil(least / z), Math.round(N / z)) * z; // with layers all teeth must be alike
  if (steps && lattices().some(q => q.along !== alongNow(part, q.index))) ({ list, vec, cleaned, lost } = sort()); // the tooth number changed on the way
  const half = tiers
    ? ((tiers.solo ? tiers.list[tiers.at].length : drawnLayers().reduce((t, v) => t + v.length, 0)) * A * z * W) /
      Math.hypot(N * A, z * W) /
      2
    : extrusion(N, z, W, A, cleaned.length);
  $('repeats').min = least;
  $('repeats').max = Math.max(Math.round((760 * size()) / A), 2 * least, N);
  // Up to a slant of about 70°.
  const slim = Math.ceil((2.75 * Math.abs(starts) * W) / A);
  if (starts && Math.abs(starts) > 2)
    $('repeats').max = Math.max(steps ? Math.min(steepest, Math.max(slim, 1)) : Math.max(+$('repeats').max, Math.min(1500, slim)), 1);
  $('repeats').value = N;
  $('nOut').textContent =
    `${N} crystal slices${starts ? ' per turn' : ''}, ⌀ ${(Math.hypot(N * A, starts * W) / Math.PI / 10).toFixed(1)} nm`;
  $('cOut').textContent =
    clash.toFixed(1) +
    ' Å' +
    halogens()
      .map(([e, near]) => `, two ${e} below ${(clash * near).toFixed(1)} Å`)
      .join('') +
    `, ${Math.round((100 * clash) / M.TOUCH)} % of the van der Waals distance`;
  $('clash').disabled = $('patch').value === 'none';
  $('wOut').textContent = `${width} step${width > 1 ? 's' : ''}, ${W.toFixed(1)} Å`;
  $('lOut').textContent = `${(half / 5).toFixed(1)} nm`;
  $('hOut').textContent = steps
    ? `${starts}, slanted ${((Math.atan2(N * A, starts * W) * 180) / Math.PI).toFixed(0)}° from the axis`
    : `${String(starts).replace('-', '−')}, slanted ${((Math.atan2(Math.abs(starts) * W, N * A) * 180) / Math.PI).toFixed(0)}°`;
  plan = {
    rod: list,
    vec,
    out,
    repeats: N,
    starts,
    patch: $('patch').value,
    clash,
    elements: elementAt,
    weak: $('weak').checked,
    added: adds,
    open: !$('weak').checked, // radicals instead of weak bonds
    trim: $('trim').checked
  };
  $('weakBox').hidden = $('patch').value !== 'swap';
  explainPatch(true);
  $('trimBox').hidden = !tiers;
  if (sys && shown && !(shown.of === mat + dir)) shown = null;
  sys = profile = cleaned.length > atomLimit() ? null : M.makeSystem(plan);
  const stack = tiers && !tiers.solo && stackPlan(plan);
  if (stack) sys = (profile || !cleaned.length) && !stack.why ? M.makeStack(stack) : null;
  if (sys && stack) sys.layers = stack.tiers.map(t => t.at); // empty layers are left out
  share = null;
  clearTimeout(probe);
  if (sys && !steps && !stack)
    probe = setTimeout(() => {
      if (!sys || sys !== profile) return; // another drawing came in between
      share = M.stretchShare(plan, sys);
      info('relaxed', scenes.relaxed.m, rel);
      warn();
    }, 200);
  const loose = lost;
  rel = sys && M.relax(sys, steps ? 5000 : 3000, stack ? 500 : steps ? 2500 : 1500);
  easeOn = !!(sys && !rel.done);
  straight = null;
  showWhat();
  lastWrap = $('wrap').value; // the unrolled version of two lattices would be strained in itself
  makeFlat =
    sys && !steps
      ? () => {
          const S = M.flatten(sys),
            R = M.relax(S, 3000, stack ? 300 : 800);
          S.long = Math.min(2 * Math.PI * sys.R0, sheet ? (flatRacks ? 10 : 5) * half : 90 * size());
          straight = { S, X: R.X, E: R.E, done: R.done, grad: R.grad, memory: R.memory, hold: sys.bonds.map(() => 0), life: '' };
        }
      : null;
  if (makeFlat && !$('flatFig').hidden) makeFlat();
  const howBig = stack && sys ? stackSize() : '';
  noteNow = () =>
    stack && (stack.why || sys || profile)
      ? stack.why ||
        (sys ? stackNote(howBig) : 'At this length the part does not hold together all the way around the axis. Make it longer.')
      : !list.length
        ? sites.size
          ? 'The stripe is empty. Draw in it or move it.'
          : 'Draw some atoms to start.'
        : cleaned.length > atomLimit()
          ? overLimit(cleaned.length)
          : !cleaned.length
            ? 'No continuous rod yet. Every atom needs at least two bonds.'
            : `${cleaned.length} atoms per crystal slice` +
              (loose
                ? `, ${loose} site${loose > 1 ? 's' : ''} left out: ${$('single').checked ? 'loose' : 'loose or singly bonded'}`
                : '') +
              (cleaned.pieces > 1 ? `, in ${cleaned.pieces} separate pieces. Only their ${filler('H')} atoms feel each other` : '') +
              `. Ring facing [${plain(out)}] outward.${leftOutNote()}` +
              (sheet && !cleaned.joined
                ? starts
                  ? ` The stripes do not touch, so this is ${!N ? 'a set of separate straight rods' : Math.abs(starts) > 1 ? Math.abs(starts) + ' separate coils' : 'a single coil'}, with the pitch held fixed.`
                  : ' The stripes do not touch, so these are separate rings.'
                : '') +
              (sys.swapped
                ? ` ${sys.swapped} ${said('C')} became ${filler('N')} or ${filler('O')} to keep ${filler('H')} atoms from clashing. To keep them, choose another "Surface passivation".${weakNote()}`
                : '') +
              (sys.clashing
                ? ` ${sys.clashing} ${filler('H')} clash${sys.clashing > 1 ? 'es' : ''} stay${sys.clashing > 1 ? '' : 's'}. ${whyStuck()}`
                : '') +
              (sys.misfit
                ? ` ${sys.misfit} painted ${said('N')} or ${said('O')} no longer fit${sys.misfit > 1 ? '' : 's'} and count${sys.misfit > 1 ? '' : 's'} as ${said('C')}.`
                : '') +
              (rel.done ? '' : ' Not fully relaxed yet.');
  $('note').textContent = noteNow();
  showEnds();
  $('noRing').hidden = !!sys;
  $('noRing').textContent = sys ? '' : $('note').textContent;
  X = sys && shapes();
  document.querySelectorAll('.early').forEach(p => (p.hidden = !sys || !sys.atoms.some(a => a.el !== 'C' && a.el !== 'H')));
  scenes = {};
  span = sys && sheet && !tiers && starts ? { of: sys, N, h: sys.h, ...lengthParts(N, z) } : null;
  if (!sys) {
    $('badge').hidden = true;
    for (const [n] of NAMES) $(n + 'Info').innerHTML = '';
  } else {
    const C = 2 * Math.PI * sys.R0;
    scene = name => {
      if (name === 'flat') {
        const { S, X: Y } = straight,
          shape = assemble(Y, true, half, S);
        let lo = Infinity,
          hi = -Infinity;
        for (let i = 0; i < S.atoms.length; i++) {
          lo = Math.min(lo, Y[3 * i]);
          hi = Math.max(hi, Y[3 * i]);
        }
        scenes.flat = { ...shape, half, m: M.measure(S, Y, true), line: [], flat: true, reach: S.long, lo, hi };
        return;
      }
      const flat = name === 'straight',
        Y = X[name],
        line = [],
        shape = assemble(Y, flat, half, sys);
      for (let i = 0; i <= 120; i++) {
        const t = i / 120;
        line.push(world(flat ? [sys.R0, (t - 0.5) * C, 0] : [sys.R0 * Math.cos(2 * Math.PI * t), sys.R0 * Math.sin(2 * Math.PI * t), 0]));
      }
      let reach = 0;
      for (const P of [X.mapped, X.relaxed])
        for (let i = 0; i < sys.atoms.length; i++) reach = Math.max(reach, Math.hypot(P[3 * i], P[3 * i + 1]));
      scenes[name] = { ...shape, half, m: M.measure(sys, Y, flat), line, flat, reach };
    };
    for (const name of open3D()) scene(name);
  }
  if (sys && hold.length !== sys.bonds.length) hold = sys.bonds.map(() => 0);
  holdAll();
  warn();
  pairUp();
  rackUp();
  holdStraight();
  if (refit) {
    refit = false;
    fitSketch();
  }
  // Brush, zoom and layers stand together below the stripe. A single rod has no stripe, there they join the other tools.
  if ([$('brushRow'), $('zooms'), $('fit')].some(e => $('strip').contains(e) !== sheet)) {
    if (sheet) $('strip').append($('brushRow'), $('zooms'), $('walk'), $('fit'));
    else {
      $('elements').after($('brushRow'));
      $('clear').after($('zooms'), $('fit'));
    }
  }
  stepText();
  showLines();
  showTiers();
  showLength(N, z);
  showTyped();
  sketch();
  paintAll();
  $('busy').textContent = '';
  ease();
  if (oblique && sys) {
    oblique = false;
    const { n, u, e } = sys.F;
    look(
      n.map((v, i) => v + 0.55 * u[i] + 0.3 * e[i]),
      u
    );
  }
}
/* All atoms to show, as long lists of numbers, because there can be a hundred thousand. Atoms: at = its number in the repeat or -1, host = atom that
   gives it its colour, el, pos in crystal axes. Bonds: ends = two atoms, bond = its number in the repeat or -1.
   A tube is endless, so it is cut at ±half. A flat strip is cut at its two ends as well.
   The cut is either even, right through the teeth, or keeps or drops whole repeats of the drawing. Atoms left with fewer than two bonds are dropped. If wanted, the open bonds are closed:
   a missing atom between two or three others becomes O or N, all other open bonds get H. With "some C bond to each other" pairs of C close them where two H would clash. These atoms are placed, not relaxed. */
let cutEven = null; // set while a part for the pairs section is made
function assemble(Y, flat, half, sys) {
  const n = sys.atoms.length,
    R0 = sys.R0,
    strip = !!sys.flat && !!sys.vec,
    tube = !!sys.vec && (!flat || strip),
    margin = strip ? 1.5 * Math.hypot(...sys.cell[0]) + Math.hypot(...sys.cell[1]) + 6 : 0,
    C = sys.flat ? sys.long + 2 * margin : 2 * Math.PI * R0;
  if (sys.flat) sys.mid = C / 2; // where s = 0 of the first repeat lands
  const cells = M.copies(
      margin ? Object.assign(Object.create(sys), { long: C }) : sys,
      Y,
      sys.vec ? half + (tube ? 1.5 * Math.hypot(...sys.vec) * M.U + 4 : 0) : half
    ),
    list = cells.list,
    all = n * list.length;
  const els = sys.atoms.map(a => a.role ?? a.el), // letters of the crystal each atom belongs to
    real = (e, i) => (sys.atoms[i].p ? M.inFirst(e, M.layer(sys.atoms[i].p, sys.lattices)) : e),
    H = els.map(M.isTip),
    kin = x => sys.atoms[x % els.length].home || 'C', // the crystal's own atom at this place
    pure = x => els[x % els.length] === kin(x),
    P = new Float64Array(3 * all),
    host = els.map((e, i) => i),
    beside = els.map(() => []),
    ids = [...new Set(sys.bonds.flatMap(b => [b.id, M.back(b.id)]))],
    place = new Map(ids.map((id, i) => [id, i]));
  list.forEach((c, k) => {
    const co = flat ? 1 : Math.cos(c.s / R0),
      si = flat ? 0 : Math.sin(c.s / R0),
      on = flat ? c.s - C / 2 : 0;
    for (let i = 0, o = 3 * k * n; i < n; i++, o += 3) {
      const x = Y[3 * i],
        y = Y[3 * i + 1];
      P[o] = co * x - si * y;
      P[o + 1] = si * x + co * y + on;
      P[o + 2] = Y[3 * i + 2] + c.y;
    }
  });
  // Neighbours: the same in every repeat, apart from the number of the repeat they sit in.
  sys.bonds.forEach(b => {
    beside[b.i].push([b.j, place.get(b.id)]);
    beside[b.j].push([b.i, place.get(M.back(b.id))]);
    if (H[b.j]) host[b.j] = b.i;
  });
  const next = new Int32Array(list.length * ids.length);
  list.forEach((c, k) =>
    ids.forEach((id, i) => {
      const to = cells.find(c, id);
      next[k * ids.length + i] = !to || (flat && to.turned) ? -1 : to.i;
    })
  );
  const near = x => {
      const k = Math.floor(x / n),
        l = [];
      for (const [j, i] of beside[x % n]) {
        const to = next[k * ids.length + i];
        if (to >= 0) l.push(to * n + j);
      }
      return l;
    },
    spot = x => [P[3 * x], P[3 * x + 1], P[3 * x + 2]];
  const live = new Uint8Array(all).fill(1),
    extra = [],
    ties = [];
  if (tube) {
    // Only repeats close to the cut need a closer look.
    let lo = Infinity,
      hi = -Infinity,
      lo2 = Infinity,
      hi2 = -Infinity;
    const end = strip ? sys.long / 2 : Infinity,
      exact = sys === span?.of && !strip ? span : null;
    for (let i = 0; i < n; i++) {
      lo = Math.min(lo, Y[3 * i + 2]);
      hi = Math.max(hi, Y[3 * i + 2]);
      lo2 = Math.min(lo2, Y[3 * i + 1]);
      hi2 = Math.max(hi2, Y[3 * i + 1]);
    }
    const dead = [],
      check = [];
    const even = cutEven ?? $('even').checked,
      step = sys.cell.reduce((w, v) => w + Math.hypot(...v), 3);
    list.forEach((c, k) => {
      const t = strip ? c.s - C / 2 : 0,
        over = Math.max(Math.abs(c.y) - half, Math.abs(t) - end),
        inside = exact ? within(exact, c) : over < 1e-6;
      if (even ? c.y + hi < -half - 3 || c.y + lo > half + 3 || t + hi2 < -end - 3 || t + lo2 > end + 3 : over > step)
        return live.fill(0, k * n, k * n + n);
      if (even ? c.y + lo > 3 - half && c.y + hi < half - 3 && t + lo2 > 3 - end && t + hi2 < end - 3 : over < -step) return;
      for (let x = k * n; x < k * n + n; x++)
        if (!H[x % n]) {
          if (even ? Math.abs(P[3 * x + 2]) > half || (strip && Math.abs(P[3 * x + 1]) > end) : !inside) {
            live[x] = 0;
            dead.push(x);
          } else check.push(x);
        }
    });
    const heavy = x => near(x).filter(y => live[y] && !H[y % n]);
    while (check.length) {
      const x = check.pop();
      if (!live[x]) continue;
      const l = heavy(x);
      if (l.length < ($('single').checked && pure(x) ? 1 : 2)) {
        live[x] = 0;
        dead.push(x);
        check.push(...l);
      }
    }
    const close = $('ends').checked && $('patch').value !== 'none',
      gaps = new Map(); // missing atoms next to the cut and who misses them
    if (close)
      for (const y of dead) {
        const l = heavy(y);
        if (l.length) gaps.set(y, l);
      }
    // O or N fits where all neighbours are C. Next to another O or N, the original atom goes back in and the search repeats.
    const filled = new Map(),
      at = x => (live[x] && !H[x % n] ? els[x % n] : filled.get(x)),
      around = y => near(y).filter(z => at(z)),
      onlyH = ['dimer', 'radical'].includes($('patch').value),
      open = new Set(onlyH ? [] : [...gaps.keys()].filter(y => around(y).length > 1));
    const search = y => {
      for (const z of near(y)) if (!at(z) && !H[z % n] && around(z).length > 1) open.add(z);
    };
    for (let k = 0; k < 20 * gaps.size && open.size; k++) {
      const y = open.values().next().value,
        l = around(y),
        odd = l.filter(z => at(z) !== kin(z));
      open.delete(y);
      if (at(y)) continue;
      const swap = odd.filter(z => !live[z] && pure(z));
      for (const z of swap) filled.set(z, kin(z));
      filled.set(
        y,
        swap.length === odd.length && l.length < 4
          ? M.given(adds, l.length === 2 ? 'O' : 'N', sys.atoms[y % n].p && M.layer(sys.atoms[y % n].p, sys.lattices), kin(y))
          : els[y % n]
      );
      for (const z of swap) search(z);
      if (filled.get(y) === els[y % n]) search(y);
    }
    const mul = (v, k) => add([0, 0, 0], v, k);
    // Next to dimers the other H turn aside where they are too close to each other, as they do in the ring when it relaxes.
    const spread = (placed, isH) => {
      const own = placed.filter(v => v.hold),
        cells = new Map(),
        cell = p => p.map(v => Math.floor(v / 3)),
        keep = v => {
          const k = cell(v.p).join();
          (cells.get(k) || cells.set(k, []).get(k)).push(v);
        },
        low = Math.min(...own.map(v => Math.abs(v.p[2]))) - 3;
      own.forEach(keep);
      for (let x = 0; x < all; x++) if (isH(x) && Math.abs(P[3 * x + 2]) > low) keep({ p: spot(x), x: near(x)[0], el: els[x % n] });
      const pairs = own.flatMap(v => {
        const [a, b, c] = cell(v.p),
          l = [];
        for (const i of [-1, 0, 1])
          for (const j of [-1, 0, 1])
            for (const k of [-1, 0, 1]) for (const w of cells.get([a + i, b + j, c + k].join()) || []) if (w.x !== v.x) l.push(w);
        return l.length ? [[v, l]] : [];
      });
      for (let k = 0; k < 40; k++)
        for (const [v, l] of pairs) {
          let p = add(v.p, add(v.first, v.p, -1), 0.05);
          for (const w of l) {
            const d = add(p, w.p, -1),
              far = Math.hypot(...d),
              least = 1.95 * M.WALLS[v.el + w.el].near;
            if (far < least) p = add(p, d, (w.hold ? 0.5 : 1) * (least / Math.max(far, 0.1) - 1));
          }
          v.p = add(v.hold, unit(add(p, v.hold, -1)), v.long);
        }
    };
    /* As in the ring itself, two C that miss the same atom bond to each other in place of two clashing H, each C once at most. Those with the fewest choices come first.
       Both move together by hand, because the ends are not relaxed. */
    const pairUp = gaps => {
      const mate = new Map(),
        bound = new Set(sys.bonds.filter(b => b.dimer).flatMap(b => [b.i, b.j])),
        ready = x => pure(x) && !mate.has(x) && !(bound.has(x % n) && near(x).some(z => live[z] && tied(x, z))),
        tied = (x, z) => sys.bonds.some(b => b.dimer && ((b.i === x % n && b.j === z % n) || (b.j === x % n && b.i === z % n))),
        rest = M.BOND[M.MATERIALS[mat].host].r,
        far = (a, b) => Math.hypot(...add(spot(a), spot(b), -1));
      const choice = new Map(); // the partners each C could have
      for (const l of gaps.values())
        for (const a of l)
          for (const b of l)
            if (a !== b && ready(a) && ready(b) && !near(a).includes(b) && far(a, b) < 1.9 * rest)
              (choice.get(a) || choice.set(a, new Set()).get(a)).add(b);
      const drop = x => {
        for (const z of choice.get(x) || []) choice.get(z)?.delete(x);
        choice.delete(x);
      };
      for (;;) {
        let a = null,
          few = Infinity;
        for (const [x, l] of choice)
          if (l.size && l.size < few) {
            a = x;
            few = l.size;
          }
        if (a === null) break;
        const b = [...choice.get(a)].sort((p, q) => choice.get(p).size - choice.get(q).size || far(a, p) - far(a, q))[0];
        mate.set(a, b).set(b, a);
        drop(a);
        drop(b);
      }
      // Springs along the bonds draw the pairs together. Only they and their neighbours give way, and the crystal below stays.
      const soft = new Set([...mate.keys()].flatMap(a => [a, ...heavy(a)])),
        home = new Map([...soft].map(a => [a, spot(a)])),
        bonds = [...soft].flatMap(a =>
          heavy(a)
            .filter(b => !soft.has(b) || a < b)
            .map(b => [a, b, far(a, b)])
        );
      for (const [a, b] of mate) if (a < b) bonds.push([a, b, 1.04 * rest]);
      const move = (x, v) => v.forEach((d, q) => (P[3 * x + q] += d));
      for (let k = 0; k < 60; k++) {
        for (const [a, b, long] of bonds) {
          const v = mul(unit(add(spot(b), spot(a), -1)), far(a, b) - long);
          move(a, mul(v, soft.has(b) ? 0.5 : 1));
          if (soft.has(b)) move(b, mul(v, -0.5));
        }
        for (const [a, p] of home) move(a, mul(add(p, spot(a), -1), 0.03));
      }
      for (const [a, p] of home) for (const h of near(a)) if (H[h % n]) move(h, add(spot(a), p, -1));
      for (const [a, b] of mate) if (a < b) ties.push([a, b]);
      return mate;
    };
    const id = new Map(),
      put = (el, p, i) => all + extra.push({ el, p, host: i }) - 1,
      body = x => (live[x] ? x : id.get(x));
    for (const [y, el] of filled) id.set(y, put(el, spot(y), y % n));
    const mates = $('patch').value === 'dimer' ? pairUp(gaps) : new Map(),
      one = $('patch').value === 'radical'; // of several H at the same empty place only one stays
    const cap = (x, y) => {
      const c = spot(x),
        m = mates.get(x),
        l = m === undefined ? [] : [...near(x).filter(z => live[z]), m].map(z => unit(add(spot(z), c, -1))),
        way =
          l.length === 3
            ? mul(
                l.reduce((a, b) => add(a, b)),
                -1
              )
            : add(spot(y), c, -1); // a dimer pulls its C to the side, so the H turns away
      const own = at(x),
        i = x % n,
        tip = own === 'C' || 'XY'.includes(own) ? M.given(adds, 'H', sys.atoms[i].p && M.layer(sys.atoms[i].p, sys.lattices), kin(i)) : 'H',
        long = M.BOND[[real(own, i), tip].sort().join('')].r,
        p = add(c, unit(way), long);
      ties.push([body(x), put(tip, p, x % n)]);
      Object.assign(extra.at(-1), { hold: c, first: p, long, x });
    };
    for (const [y, l] of gaps)
      if (!filled.has(y)) for (const x of one ? l.slice(0, 1) : l) if (!mates.has(x) || !l.includes(mates.get(x))) cap(x, y);
    for (const [y, el] of filled)
      for (const z of near(y)) {
        if ((at(z) && live[z]) || (filled.has(z) && z > y)) ties.push([id.get(y), body(z)]);
        else if (!filled.has(z) && el === els[y % n]) cap(y, z);
      }
    if ($('patch').value === 'dimer') spread(extra, x => H[x % n] && live[x - (x % n) + host[x % n]]);
    for (let k = 0; k < list.length; k++) for (let i = 0; i < n; i++) if (H[i]) live[k * n + i] = live[k * n + host[i]];
  }
  const number = new Int32Array(all + extra.length);
  let count = 0;
  for (let x = 0; x < number.length; x++) number[x] = x >= all || live[x] ? count++ : -1;
  const at = new Int32Array(count).fill(-1),
    from = new Int32Array(count),
    el = Array(count),
    pos = new Float32Array(3 * count),
    { u, e, n: axis } = sys.F;
  for (let x = 0; x < number.length; x++) {
    const c = number[x];
    if (c < 0) continue;
    const own = x < all,
      v = own ? null : extra[x - all],
      i = own ? x % n : v.host;
    if (own) at[c] = i;
    from[c] = host[i];
    el[c] = own ? sys.atoms[i].el : real(v.el, i);
    const a = own ? P[3 * x] : v.p[0],
      b = own ? P[3 * x + 1] : v.p[1],
      d = own ? P[3 * x + 2] : v.p[2];
    for (let q = 0; q < 3; q++) pos[3 * c + q] = a * u[q] + b * e[q] + d * axis[q];
  }
  const ends = new Int32Array(2 * (list.length * sys.bonds.length + ties.length)),
    bond = new Int32Array(ends.length / 2).fill(-1),
    way = sys.bonds.map(b => place.get(b.id));
  let m = 0;
  const tie = (x, y, q) => {
    ends[2 * m] = number[x];
    ends[2 * m + 1] = number[y];
    bond[m++] = q;
  };
  for (let k = 0; k < list.length; k++)
    for (let q = 0; q < sys.bonds.length; q++) {
      const to = next[k * ids.length + way[q]];
      if (to < 0) continue;
      const x = k * n + sys.bonds[q].i,
        y = to * n + sys.bonds[q].j;
      if (live[x] && live[y]) tie(x, y, q);
    }
  for (const [x, y] of ties) tie(x, y, -1);
  return { count, at, atom: at, host: from, el, pos, ends: ends.subarray(0, 2 * m), bond: bond.subarray(0, m), capped: extra.length };
}
// What the colours cannot show: chains that can snap between two shapes, and cross-sections that bend like a hinge.
function warn() {
  const t = [],
    n = sys ? sys.chain.size : 0;
  if (n)
    t.push(
      `<b>Floppy chain.</b> ${n} atoms (pink circles) form chains: in the cross-section, neighbours in a row hang on two single bonds each. Such chains can hinge or flip between two shapes.`
    );
  const four = sys ? sys.atoms.filter(a => 'CXY'.includes(a.el)) : [],
    guests = four.filter(a => a.role !== a.home);
  if (guests.length > 0.1 * four.length)
    t.push(
      `<b>Too many foreign atoms.</b> ${Math.round((100 * guests.length) / four.length)} % of the four-bonded atoms are ${[...new Set(guests.map(a => names[a.el]))].join(' and ')}. The rod still has the length of the ${CRYSTAL[mat]} crystal, so above about 10 % the result is no longer meaningful.`
    );
  const s = sys && rel.done ? M.measure(sys, rel.X).stretch : [],
    off = s.length ? sys.bonds.filter((b, q) => s[q] > b.par.limit && [b.i, b.j].some(i => M.isTip(sys.atoms[i].el))) : [];
  if (off.length)
    t.push(
      `<b>No room on the surface.</b> ${off.length} ${[...new Set(off.map(b => names[[b.i, b.j].map(i => sys.atoms[i].el).find(M.isTip)]))].join(' and ')} ${off.length > 1 ? 'were' : 'was'} pushed off while relaxing. Choose a smaller atom under "Hydro-halo", or "Pnicto-chalco, volume reducing".`
    );
  if (sys?.touching?.size)
    t.push(
      `<b>Layers collide.</b> ${sys.touching.size} atoms of different lattices touch between two layers (pink in the 3D view). Leave a crystal slice or a ring free there.`
    );
  if (share !== null && share < SOFT)
    t.push('<b>Soft to bend.</b> Bending changes almost only bond angles. A thicker cross-section would be much stiffer.');
  const tip = sys && !sys.vec && !sys.block && sys.pieces < 2 ? Math.abs(M.roll(sys, rel.X)) : 0;
  if (tip > 25)
    t.push(
      `<b>The ring rolled.</b> While relaxing, the rod turned about its own axis by ${tip.toFixed(0)}°, like a flexible torus rolling inside out. Another side than the chosen one may now face outward.`
    );
  $('warn').hidden = !t.length;
  $('warn').innerHTML = t.join('<br>');
}
const VDWS = {
  C: { C: 1.7, H: 1.2, F: 1.47, L: 1.75, B: 1.85, I: 1.98, N: 1.55, O: 1.52, M: 1.8, Q: 1.8, V: 1.85, W: 1.9, X: 2.1, Y: 2.11 },
  Si: { C: 2.1, H: 1.2, F: 1.47, L: 1.75, B: 1.85, I: 1.98, N: 1.8, O: 1.8, M: 1.55, Q: 1.52, V: 1.85, W: 1.9, X: 1.7, Y: 2.11 },
  Ge: { C: 2.11, H: 1.2, F: 1.47, L: 1.75, B: 1.85, I: 1.98, N: 1.85, O: 1.9, M: 1.8, Q: 1.8, V: 1.55, W: 1.52, X: 1.7, Y: 2.1 }
}; // van der Waals radii in Å (Bondi)
VDWS.SiC = VDWS.C;
// Balls and sticks for the graphics card. sys: the ring, s: its atoms as shown, held(q): barrier of bond q, hide: atoms to leave out.
function dress(sys, s, held, hide, out = null) {
  // out: energy to pull each atom out
  const pulls = $('colour').value === 'out',
    ang = $('colour').value === 'ang' || pulls,
    T = +$('temp').value,
    c01 = c => c.map(v => v / 255);
  const full = form === 'full',
    balls = new Float32Array(s.count * 7),
    sticks = new Float32Array(full ? 0 : s.bond.length * 13),
    H = sys.atoms.map(a => M.isTip(a.el));
  const plainEl = tint === 'el',
    host = sys.atoms.map((a, i) => i),
    worst = sys.atoms.map(() => null),
    push = sys.atoms.map(() => 0),
    open = new Set(), // analysis 2: bonds at risk without a result, and their atoms
    openAt = new Set(),
    lives = [];
  sys.bonds.forEach((b, q) => {
    // worst bond at every atom: shortest survival first, then relative stretch
    const l = (lives[q] = bondLife(b.par, s.m.stretch[q], T, held(q))),
      v = s.m.stretch[q] / b.par.limit;
    if (H[b.j]) host[b.j] = b.i;
    if ($('colour').value === 'len' && T && !held(q) && v < 1 && M.survival(b.par, s.m.stretch[q], T) < AGE) {
      open.add(q);
      openAt.add(b.i).add(b.j);
    }
    for (const i of [b.i, b.j]) {
      const w = worst[i];
      push[i] = Math.min(push[i], s.m.stretch[q]);
      if (!w || l < w.l || (l === w.l && v > w.v)) worst[i] = { l, v, q };
    }
  });
  const strain = i => {
    if (pulls) return outColour(out?.[i] ?? null);
    if (ang) return angColour(s.m.bend[i]);
    if (worst[i].l < AGE) return atomColour(worst[i].l);
    return openAt.has(i) ? BLANK : pushColour(push[i]);
  };
  // H atoms that clash and could not be avoided, and atoms of different lattices that touch
  const stuck = i => (sys.stuck?.has(host[i]) && H[i]) || sys.touching?.has(i);
  const tones = sys.atoms.map((a, i) => c01(sys.block && stuck(i) ? [255, 60, 170] : strain(i))),
    radius = el => (full ? VDWS[mat][el] : form === 'stick' ? STICK[el] || 0.15 : RADIUS[el]);
  // H and F show their own value: their bond, no angle, and no pull, because they only move along with the atom below. At a cut end they are only placed, so they have no strain.
  const calm = c01(pulls ? outColour(null) : pushColour(0)),
    toneOf = i => (M.isTip(s.el[i]) ? (s.atom[i] < 0 ? calm : tones[s.atom[i]]) : tones[s.host[i]]);
  const size = {},
    tint3 = {};
  for (const e of Object.keys(COLOUR)) {
    size[e] = radius(e);
    tint3[e] = c01(COLOUR[e]);
  }
  let o = 0;
  for (let i = 0; i < s.count; i++) {
    if (hide?.[i]) continue;
    const c = sys.block && stuck(s.atom[i]) ? tones[s.atom[i]] : plainEl ? tint3[s.el[i]] : toneOf(i);
    balls[o] = s.pos[3 * i];
    balls[o + 1] = s.pos[3 * i + 1];
    balls[o + 2] = s.pos[3 * i + 2];
    balls[o + 3] = size[s.el[i]];
    balls[o + 4] = c[0];
    balls[o + 5] = c[1];
    balls[o + 6] = c[2];
    o += 7;
  }
  // In angle mode each half takes the colour of its atom.
  const cb = sys.bonds.map((b, q) => {
    if (ang) return [c01(strain(b.i)), c01(strain(b.j))];
    const c = c01(open.has(q) ? BLANK : bondColour(s.m.stretch[q], b.par, lives[q]));
    return [c, c];
  });
  let l = 0;
  if (!full)
    for (let k = 0; k < s.bond.length; k++) {
      const x = s.ends[2 * k],
        y = s.ends[2 * k + 1];
      if (hide && (hide[x] || hide[y])) continue;
      const o = l;
      l += 13;
      const q = s.bond[k],
        own = M.isTip(s.el[y]) ? y : x, // a bond that the repeat does not have, at a cut end
        [c, d] = plainEl ? [tint3[s.el[x]], tint3[s.el[y]]] : q >= 0 ? cb[q] : [toneOf(own), toneOf(own)];
      for (let i = 0; i < 3; i++) {
        sticks[o + i] = s.pos[3 * x + i];
        sticks[o + 4 + i] = s.pos[3 * y + i];
        sticks[o + 7 + i] = c[i];
        sticks[o + 10 + i] = d[i];
      }
      sticks[o + 3] = STICK[s.el[y]] || 0.15;
    }
  return { balls: balls.subarray(0, o), sticks: sticks.subarray(0, l) };
}
// Colours and texts only. Needs no new relaxation.
function paintAll() {
  if (sys)
    for (const name of open3D()) {
      const s = scenes[name],
        { balls, sticks } =
          name === 'flat' ? dress(straight.S, s, q => straight.hold[q]) : dress(sys, s, holdOf, null, pulled.of === sys ? pulled.list : []);
      gpu[name]?.set(balls, sticks);
      if (name === 'flat') infoFlat(s.m);
      else info(name, s.m, rel);
    }
  if (sys && partner?.mate?.shape) {
    const { balls, sticks } = dress(partner.mate.sys, partner.mate.shape, q => partner.mate.hold[q] || 0, partner.mate.hide);
    gpu.relaxed?.set(balls, sticks, 1);
  }
  if (!cam) crystalView();
  else draw();
}
