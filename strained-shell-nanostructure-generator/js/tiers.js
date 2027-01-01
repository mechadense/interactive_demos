'use strict';
/* Layers along the extrusion: several drawings stacked end to end along the rod. Every slice belongs to exactly one of them.
   They share width, starts and ring size. `sites`, `past` and `future` always belong to the layer that is open, the others rest in tiers.list.
   Each has its own transition lines, but all share the primary lattice.
   tiers: null, or { list: [{ length, sites, lines, hidden, past, future }], at: the open one, cuts: [one more than layers, true = flat plane across the axis], behind: -1, 0 or 1 } */
let tiers = null;
const atomLimit = () => Math.max(1, +$('limit').value || 6000), // set by the user, the only limit
  overLimit = n =>
    `${n.toLocaleString('en')} atoms (without H) have to be relaxed one by one, your limit is ${atomLimit().toLocaleString('en')}. Raise the atom limit or make the part shorter.`;
const drawingOf = i => (i === tiers.at ? sites : tiers.list[i]?.sites);
// The open drawing goes back into its place before something else is done with the list.
function rest() {
  if (tiers) Object.assign(tiers.list[tiers.at], { sites, lines, hidden, past, future });
}
function openTier(i) {
  rest();
  tiers.at = i;
  const t = tiers.list[i];
  ({ sites, hidden = null, past, future } = t);
  if (t.lines) lines = copyLines(t.lines);
}
// Lines of a layer, and the stripe with these lines.
const linesIn = i => (i === tiers.at ? lines : tiers.list[i].lines || lines);
function stripeIn(i) {
  if (i === tiers.at || !lines) return part.vec;
  part.others ??= new Map();
  const l = linesIn(i);
  if (!part.others.has(l)) part.others.set(l, sameLines(l, lines) ? part.vec : lined(l));
  return part.others.get(l);
}
const linesText = l => JSON.stringify([linesOf(l).map(o => [o.index, o.line, lostTo(o.index, l), crystalOf(o.index, l)])]),
  sameLines = (a, b) => a === b || linesText(a) === linesText(b);
// Runs f as if layer i were the open one, as far as the lines are concerned.
function asLayer(i, f) {
  if (!lines || i === tiers.at) return f();
  const was = [part, lines];
  try {
    if (part) part = { ...part, vec: stripeIn(i) };
    lines = linesIn(i);
    return f();
  } finally {
    [part, lines] = was;
  }
}
const eachOther = f => {
    if (tiers) for (const [i, t] of tiers.list.entries()) if (i !== tiers.at) asLayer(i, () => f(t, i));
  },
  allLines = () => (tiers ? tiers.list.map((_, i) => linesIn(i)) : [lines]).filter(Boolean);
const packTiers = () =>
  tiers && {
    ...tiers,
    cuts: [...tiers.cuts],
    list: tiers.list.map((t, i) => (i === tiers.at ? { ...t, sites, lines: lines && copyLines(lines), hidden, past, future } : { ...t }))
  };
// Slices from one tooth to the next where they meet around the ring, 0 for straight teeth.
const perStart = () => ((sys?.block || tiers?.solo) && plan ? plan.repeats / Math.abs(plan.starts) : 0);
// Everything the model needs, or the reason why there is no part.
function stackPlan(plan) {
  // Empty layers are left out, the layers around them meet.
  const list = tiers.list
    .map((t, i) => ({
      length: t.length,
      sites: asLayer(i, () => [...drawingOf(i).values()].filter(v => inStripe(v.p))),
      vec: stripeIn(i),
      at: i
    }))
    .filter(t => t.sites.length);
  if (!plan.starts) return { why: 'With 0 starts the rings lie side by side and each closes on itself. There is nothing to stack.' };
  if (!list.length) return { why: 'Draw something in the stripe.' };
  const n = list.reduce((s, t) => s + t.sites.length * t.length, 0);
  if (n > atomLimit()) return { why: overLimit(n), n };
  return { ...plan, tiers: list, cuts: [...list.map(t => tiers.cuts[t.at]), tiers.cuts[list.at(-1).at + 1]] };
}
// Large parts take a while to relax. The page stays usable meanwhile, and a bar shows how far the forces have come down.
let easing = 0,
  easeOn = false, // the ring itself is still moving
  easeOff = null; // stops it and shows what there is, or goes on
// The bar stands under the picture it belongs to.
let easeFor = 'relaxed';
function seatEase(name = easeFor) {
  easeFor = name;
  const shown = $(name + 'Fig').hidden ? (name === 'flat' ? 'relaxed' : 'flat') : name,
    place = $(shown + 'Fig').querySelector('.result');
  if ($('easeRow').parentElement !== place) place.append($('easeRow'));
}
/* round: relaxes for a moment and gives the largest force left, or 0 at the end. show: draws the result. */
function easeUp(atoms, first, round, show) {
  const began = Date.now();
  let least = Math.max(first, 1e-3);
  const top = Math.log(least / 1e-3);
  const tell = word => {
    $('easeBar').hidden = $('easeStop').hidden = false;
    $('easeBar').value = top ? 1 - Math.log(least / 1e-3) / top : 0;
    $('easeStop').textContent = word === 'Relaxing' ? 'Stop here' : 'Go on';
    $('busy').textContent =
      `Energy minimization. ${word === 'Relaxing' ? 'Relaxing' : 'Stopped:'} ${easeFor === 'relaxed' && $('relaxedFig').hidden ? 'the ring first, ' : ''}${atoms.toLocaleString('en')} atoms, ${Math.round((Date.now() - began) / 1000)} s. Largest force ${Number((least * NEWTON).toPrecision(2))} nN, goal 0.0016 nN`;
  };
  const go = () => {
    const left = round();
    if (left === null) return; // another part has taken its place
    if (left) {
      least = Math.max(1e-3, Math.min(least, left));
      return on();
    }
    easeOff = null;
    $('easeBar').hidden = $('easeStop').hidden = true;
    $('busy').textContent = '';
    show(true);
  };
  const on = () => {
    tell('Relaxing');
    easeOff = off;
    easing = setTimeout(go, 10);
  };
  const off = () => {
    clearTimeout(easing);
    tell('Stopped');
    easeOff = on;
    show(false);
  };
  clearTimeout(easing);
  on();
}
function ease() {
  clearTimeout(easing);
  easeOff = null;
  $('easeBar').hidden = $('easeStop').hidden = true;
  seatEase('relaxed');
  if (!easeOn) return easeFlat();
  const s = sys;
  easeUp(
    s.atoms.length,
    rel.grad,
    () => {
      if (s !== sys) return null;
      const next = M.relax(s, 20000, 250, rel.X, rel.memory);
      rel = { ...next, iter: rel.iter + next.iter };
      return rel.done || !next.iter ? 0 : rel.grad;
    },
    ended => {
      if (ended) easeOn = false;
      X = shapes(); // the part may have been made anew with other atoms, see relax() in model.js
      for (const name of open3D()) scene(name);
      $('note').textContent = noteNow();
      showEnds();
      holdAll();
      warn();
      paintAll();
      pullAll();
      followRing();
      legend();
      if (ended && straight && sys.apart) makeFlat?.(); // made before some pairs got their H back
      if (ended) easeFlat();
    }
  );
}
// The uncoiled version follows after the ring, as long as it is shown.
function easeFlat() {
  const own = straight;
  if (!own || own.done || easeOn || $('flatFig').hidden) return;
  seatEase('flat');
  easeUp(
    own.S.atoms.length,
    own.grad,
    () => {
      if (own !== straight || $('flatFig').hidden) {
        if (own === straight) $('busy').textContent = '';
        $('easeBar').hidden = $('easeStop').hidden = true;
        return null;
      }
      const next = M.relax(own.S, 20000, 250, own.X, own.memory);
      Object.assign(own, { X: next.X, E: next.E, done: next.done, grad: next.grad, memory: next.memory });
      return own.done || !next.iter ? 0 : own.grad;
    },
    () => {
      if (own.done) seatEase('relaxed'); // what follows is about the ring
      if ($('flatFig').hidden) return void delete scenes.flat;
      scene('flat');
      infoFlat(scenes.flat.m);
      paintAll();
      draw();
      holdStraight();
    }
  );
}
const shapes = () => ({ straight: Float64Array.from(sys.straight.flat()), mapped: sys.mapped, relaxed: rel.X });
const drawnLayers = () => tiers.list.filter((_, i) => !isEmpty(i));
const weakNote = () =>
  sys.weak ? ` This made ${sys.weak} weak bond${sys.weak > 1 ? 's' : ''} between ${filler('N')} and ${filler('O')} atoms.` : '';
// Only the crystal's own atom becomes N or O. Other painted atoms keep their H.
function whyStuck() {
  if ($('patch').value === 'fill')
    return `They point at an atom of another lattice, or their parents are bonded to each other. No ${filler('O')} or ${filler('N')} fits in between.`;
  const painted = [...new Set([...sys.stuck].map(i => sys.atoms[i].role).filter(e => !'CNO'.includes(e)))];
  return painted.length
    ? `They sit on painted ${painted.map(e => names[e]).join(' or ')}, and only ${said('C')} is replaced by ${filler('N')} or ${filler('O')}.`
    : `The ${said('C')} atoms there already have ${filler('N')} or ${filler('O')} next to them.`;
}
// Stretched past the length of the largest force, a dimer bond is torn: the atoms could not hold each other.
const tornDimers = () => {
  const s = M.measure(sys, rel.X).stretch,
    n = sys.bonds.filter((b, i) => b.dimer && s[i] > b.par.limit).length;
  return n ? ` ${n} of these bonds ${n > 1 ? 'are' : 'is'} torn open again, because the atoms sit too far apart.` : '';
};
// Distance below which two H or F still clash in the relaxed part, as text.
const tight = () => {
  const all = halogens().map(([e, near]) => [e, (M.TIGHT * near).toFixed(1)]);
  if (!all.length) return M.TIGHT;
  return all.length === 1 && filler('H') === all[0][0] ? all[0][1] : `${M.TIGHT} (${all.map(([e, d]) => `two ${e} ${d}`).join(', ')})`;
};
const tightNote = () => {
  const n = M.closeH(sys, rel.X, M.TIGHT).length,
    bent = M.tilted(sys, rel.X, M.BENT);
  return (
    (n
      ? ` ${n} pair${n > 1 ? 's' : ''} of ${filler('H')} stay${n > 1 ? '' : 's'} closer than ${tight()} Å.`
      : ` All ${filler('H')} of different atoms end up at least ${tight()} Å apart.`) +
    (bent.length
      ? ` ${bent.length} ${filler('H')} ${bent.length > 1 ? 'are' : 'is'} bent aside by more than ${M.BENT}°, at most ${bent[0][1].toFixed(0)}°. A clash can hide there.`
      : '')
  );
};
const leftOutNote = () =>
  (sys.dimers
    ? ` ${sys.dimers} pair${sys.dimers > 1 ? 's' : ''} of ${said('C')} bonded to each other in place of two clashing ${filler('H')}.${rel.done ? tornDimers() : ''}`
    : '') +
  (sys.kept && $('patch').value === 'dimer'
    ? ` At ${sys.kept} place${sys.kept > 1 ? 's' : ''} such a bond would tear, so the two ${said('C')} keep their ${filler('H')} there.`
    : '') +
  (sys.apart && sys.filled
    ? ` At ${sys.filled} place${sys.filled > 1 ? 's' : ''} these ${filler('H')} would come too close, so an ${filler('O')} or ${filler('N')} fills the empty site.`
    : '') +
  (sys.radicals
    ? ` ${sys.radicals} clashing ${filler('H')} left out, which leaves ${sys.radicals} open bond${sys.radicals > 1 ? 's' : ''} (radical${sys.radicals > 1 ? 's' : ''}).`
    : '') +
  ($('patch').value === 'dimer' && rel.done && sys.clashes ? tightNote() : '');
// Taken down when a part is made, because the drawing may change while the part still relaxes.
const stackSize = () => {
  const n = tiers.list.length > 1 ? drawnLayers().length : tiers.list[0].length;
  return `in ${n} ${tiers.list.length > 1 ? 'layer' : 'crystal slice'}${n > 1 ? 's' : ''}`;
};
const stackNote = size =>
  `${sys.atoms.length} atoms per tooth ${size}, ends included.${leftOutNote()}` +
  (sys.swapped
    ? ` ${sys.swapped} ${said('C')} became ${filler('N')} or ${filler('O')} to keep ${filler('H')} atoms from clashing.${weakNote()}`
    : '') +
  (sys.clashing ? ` ${sys.clashing} ${filler('H')} clashes stay (pink ${filler('H')} atoms). ${whyStuck()}` : '') +
  (sys.touching?.size
    ? ` ${sys.touching.size} atoms of different lattices touch between two layers (pink). They are not bonded, and nothing pushes them apart here. Leave a crystal slice or a ring free there.`
    : '') +
  (sys.restored
    ? ` ${sys.restored} painted ${said('N')} or ${said('O')} at an end or a step became ${said('C')}, because they were in the way.`
    : '') +
  (sys.trimmed ? ` ${sys.trimmed} painted ${said('N')} at an end or a step became ${said('O')}, because an H would stick out there.` : '') +
  (sys.misfit
    ? ` ${sys.misfit} painted ${said('N')} or ${said('O')} have lost or gained a bond at an end or a step and count as ${said('C')}.`
    : '') +
  (rel.done ? '' : ' Not fully relaxed yet.');
const heightText = n => `${((n * Math.hypot(...M.AXIS) * M.U * Math.abs(Math.cos(leaning()))) / 10).toFixed(1)} nm`,
  leaning = () =>
    plan ? Math.atan2(plan.repeats * Math.hypot(...M.AXIS), Math.abs(plan.starts) * (plan.vec ? Math.hypot(...plan.vec) : 1)) : 0; // slant of the teeth
const isEmpty = i => asLayer(i, () => ![...drawingOf(i).values()].some(v => inStripe(v.p)));
// Crystal slices per tooth of each lattice of a layer, from the outside in.
const latticesText = i =>
  asLayer(i, () =>
    [0, ...linesOf().map(l => l.index)]
      .sort((a, b) => b - a)
      .map(n => part.width - lostTo(n))
      .join(', ')
  );
/* One row for each layer, in the order in which they lie along the axis: the last one of the list has the largest z and stands on top. */
function showTiers() {
  const box = $('tiers'),
    old = box.contains(document.activeElement) ? document.activeElement.name : '';
  box.hidden = !isSheet();
  $('walk').hidden = box.hidden || !tiers || tiers.list.length < 2;
  if (box.hidden) return;
  if (tiers) {
    $('walkAt').textContent = `${tiers.at + 1} of ${tiers.list.length}`;
    $('walkDown').disabled = !tiers.at;
    $('walkUp').disabled = tiers.at === tiers.list.length - 1;
  }
  const per = tiers ? perStart() : 0,
    flag = (j, text) => `<label class="tick"><input type="checkbox" data-cut="${j}"${tiers.cuts[j] ? ' checked' : ''}> ${text}</label>`;
  if (!tiers || tiers.list.length < 2) {
    // One drawing, perhaps with its ends. Its length is typed at the extrusion length.
    box.innerHTML =
      '<span>Layers along the extrusion</span><button data-add="1">Add a layer</button>' +
      (per > 0 ? `<span>Straight cut</span>${flag(1, 'upper end')}${flag(0, 'lower end')}` : '');
    return;
  }
  const { list, at, behind } = tiers,
    edge = (j, text) =>
      per > 0 ? `<tr class="edge"><td></td><td colspan="${isSteps() ? 7 : 6}">${flag(j, `straight cut ${text}`)}</td></tr>` : '',
    number = (name, value) => `<input name="${name}" type="number" min="0" value="${value}" aria-label="`,
    row = (t, i) =>
      `<tr${i === at ? ' class="open"' : ''} data-row="${i}"><td><button data-tier="${i}" aria-pressed="${i === at}" aria-label="Draw layer ${i + 1}">${i + 1}</button></td>` +
      (per > 0
        ? `<td>${number(`starts${i}`, Math.floor(t.length / per))}Starts of layer ${i + 1}"></td><td>${number(`slices${i}`, t.length % per)}Crystal slices of layer ${i + 1}"></td>`
        : `<td>${number(`slices${i}`, t.length)}Crystal slices of layer ${i + 1}"></td>`) +
      `<td>${isEmpty(i) ? 'empty' : heightText(t.length)}</td>` +
      (isSteps() ? `<td>${latticesText(i)}</td>` : '') +
      `<td><button data-move="1" data-of="${i}" aria-label="Move layer ${i + 1} up"${i < list.length - 1 ? '' : ' disabled'}>▲</button><button data-move="-1" data-of="${i}" aria-label="Move layer ${i + 1} down"${i ? '' : ' disabled'}>▼</button></td><td><button data-add="1" data-of="${i}" aria-label="Copy layer ${i + 1} above">▲</button><button data-add="0" data-of="${i}" aria-label="Copy layer ${i + 1} below">▼</button></td><td><button data-drop="${i}" aria-label="Remove layer ${i + 1}">✕</button></td></tr>`;
  box.innerHTML =
    `<div class="tierRow">Layers along the extrusion</div>` +
    `<table><thead><tr><th>Layer</th>${per > 0 ? `<th>Starts of ${per}</th><th>+ slices</th>` : '<th>Crystal slices</th>'}<th>Length</th>${isSteps() ? '<th>Lattices</th>' : ''}<th>Move</th><th>Copy</th><th></th></tr></thead><tbody>` +
    edge(list.length, 'at the top') +
    list
      .map((t, i) => row(t, i) + edge(i, i ? 'between' : 'at the bottom'))
      .reverse()
      .join('') +
    '</tbody></table>' +
    `<div class="tierRow"><label>Show behind <select id="tierBehind"><option value="0">Nothing</option><option value="1"${at < list.length - 1 ? '' : ' disabled'}>Layer above</option><option value="-1"${at ? '' : ' disabled'}>Layer below</option></select></label></div>`;
  $('tierBehind').value = list[at + behind] ? behind : 0;
  if (old) box.querySelector(`[name="${old}"]`)?.focus();
}
const walk = by => {
  openTier(tiers.at + by);
  update();
};
$('walkUp').onclick = () => walk(1);
$('walkDown').onclick = () => walk(-1);
function setLength(n, i = tiers.at) {
  tiers.list[i].length = Math.max(1, Math.round(n) || 1);
  update();
}
$('tiers').addEventListener('change', e => {
  const { id, name, dataset, checked, value } = e.target,
    per = perStart(),
    typed = n => +$('tiers').querySelector(`[name="${n}"]`)?.value || 0;
  if (name) {
    const i = +name.match(/\d+/)[0];
    setLength(typed(`slices${i}`) + typed(`starts${i}`) * per, i);
  } else if (dataset.cut) {
    tiers.cuts[+dataset.cut] = checked;
    update();
  } else if (id === 'tierBehind') {
    tiers.behind = +value;
    sketch();
  }
});
// The layer that was open stays open, wherever it moves.
function arrange(list) {
  const now = tiers.list[tiers.at];
  tiers.list = list;
  tiers.at = list.indexOf(now);
}
$('tiers').addEventListener('click', e => {
  const b = e.target.closest('button'),
    line = e.target.closest('tr[data-row]');
  if (!b) {
    if (!line || e.target.closest('input') || +line.dataset.row === tiers.at) return;
    openTier(+line.dataset.row);
    return update();
  }
  const { add, tier, move, of, drop } = b.dataset;
  if (add) {
    if (!tiers) tiers = { list: [{ length: 8 }], at: 0, cuts: [true, true], behind: -1 };
    rest();
    if (of) openTier(+of);
    const to = tiers.at + +add;
    tiers.list.splice(to, 0, { length: 4, sites: new Map(sites), lines: lines && copyLines(lines), hidden, past: [], future: [] });
    tiers.cuts.splice(tiers.at + 1, 0, true);
    if (!+add) tiers.at++;
    openTier(to);
  } else if (tier) openTier(+tier);
  else if (move) {
    rest();
    const list = [...tiers.list];
    list.splice(+of + +move, 0, list.splice(+of, 1)[0]);
    arrange(list);
  } else if (drop) {
    if (+drop === tiers.at) openTier(tiers.at ? tiers.at - 1 : 1);
    else rest();
    arrange(tiers.list.filter((_, i) => i !== +drop));
    tiers.cuts.splice(+drop || 1, 1);
    if (tiers.list.length < 2) tiers = null;
  } else return;
  update();
});

/* Extrusion length of a part without layers, counted like a clock: turns, thread starts, slices. One turn has as many slices as the ring has repeats, and after
   repeats / starts slices one start reaches the place where the next one began.
   extrude: { turns, starts, slices } as typed, or null for the length that comes with the example. */
let extrude = null,
  lengthNow = 0,
  most = Infinity;
const slicesOf = (e, N, z) => e.turns * N + (z && N ? Math.round((e.starts * N) / z) : 0) + e.slices;
// Half the length along the axis, in Å. At most a quarter of a million atoms are drawn.
function extrusion(N, z, W, A, atoms) {
  const rise = z ? (A * z * W) / Math.hypot(N * A, z * W) : W; // per slice. Closed rings side by side count as slices.
  if (extrude) {
    most = Math.max(4, Math.floor(2.5e5 / Math.max(1, atoms) / (z || N || 1)));
    lengthNow = Math.min(most, Math.max(1, slicesOf(extrude, N, z)));
    $('shown').value = Math.max(1, Math.round((lengthNow * rise) / W));
    return (lengthNow * rise) / 2;
  }
  most = Infinity;
  lengthNow = Math.round((W * $('shown').value) / rise);
  return (W * $('shown').value) / 2;
}
/* Every start gets its exact slices. Start l begins at slice begin(l). Counted in starts it ends where the start that many places further on begins, so two starts
   meet edge to edge. Slices are added on top. */
let span = null;
const begin = (N, h, l) => Math.round((l * N) / h);
function within({ N, h, turns, starts, slices, middle }, { k, l }) {
  const from = begin(N, h, l) - middle;
  return k >= from && k < begin(N, h, l + Math.sign(h) * starts) - middle + turns * N + slices;
}
// The present length as turns, starts and slices.
function lengthParts(N, z, n = lengthNow) {
  const turns = z && N ? Math.floor(n / N) : 0,
    left = n - turns * N;
  let starts = z > 1 && N ? Math.min(z - 1, Math.ceil((left * z) / N)) : 0;
  while (starts && Math.round((starts * N) / z) > left) starts--;
  return { turns, starts, slices: left - (z && N ? Math.round((starts * N) / z) : 0), middle: Math.floor(n / 2) };
}
const FIELDS = { exTurns: 'turns', exStarts: 'starts', exSlices: 'slices' };
// How far the wall moved in or out along the part, in Å: the same column of atoms in every slice, compared with its mean. From one end to the other.
function wallShape(parts = 11) {
  const columns = new Map(),
    all = [],
    X = rel.X;
  sys.atoms.forEach((a, i) => {
    if (!a.p || a.role !== a.home) return;
    const k = [a.p.own?.name, ...M.reduce(a.p).q].join();
    if (!columns.has(k)) columns.set(k, []);
    columns.get(k).push([X[3 * i + 2], Math.hypot(X[3 * i], X[3 * i + 1])]);
  });
  // Only columns through all layers show how these lie to each other.
  const longest = Math.max(...[...columns.values()].map(l => l.length));
  for (const l of columns.values()) {
    if (l.length < 0.8 * longest) continue;
    const mean = l.reduce((t, v) => t + v[1], 0) / l.length;
    if (l.length > 2) for (const [z, r] of l) all.push([z, r - mean]);
  }
  if (!all.length) return null;
  const z = all.map(v => v[0]),
    [low, high] = [Math.min(...z), Math.max(...z)],
    bins = Array.from({ length: parts }, () => []);
  for (const [h, v] of all) bins[Math.min(parts - 1, Math.floor(((h - low) / (high - low)) * parts))].push(v);
  return bins.map((l, i) => (l.length ? l.reduce((t, v) => t + v, 0) / l.length : (bins[i - 1]?.[0] ?? 0)));
}
// Side view of the part: straight walls that go on, or a part that ends, with its bulge drawn much larger than it is.
function showEnds() {
  if ($('extrusion').hidden) return;
  const ended = tiers && !tiers.solo,
    own = ended && sys?.block ? wallShape() : null,
    most = own ? Math.max(...own) - Math.min(...own) : 0,
    times = most > 0.02 ? 16 / most : 0,
    x = i => 70 + (200 * i) / 10,
    edge = (y, way) => (own || Array(11).fill(0)).map((v, i) => `${x(i).toFixed(1)} ${(y - way * v * times).toFixed(1)}`),
    wall = way => {
      const y = 48 - way * 26;
      return `<path d="M${edge(y - way * 5, way).join('L')}L${edge(y + way * 5, way)
        .reverse()
        .join('L')}Z" fill="#7b8fb0"/>`;
    },
    on = [
      [10, 68],
      [272, 330]
    ];
  $('endsPicture').innerHTML =
    '<path d="M4 48H336" stroke="#8a93a0" stroke-dasharray="10 4 2 4"/>' +
    [1, -1].map(wall).join('') +
    (ended
      ? ''
      : [22, 74]
          .map(y =>
            on.map(([a, b]) => `<path d="M${a} ${y - 5}H${b}M${a} ${y + 5}H${b}" stroke="#7b8fb0" stroke-dasharray="4 4"/>`).join('')
          )
          .join(''));
  const { abs } = Math,
    ends = own ? (own[0] + own.at(-1)) / 2 - own[5] : 0;
  $('endsNote').textContent = !ended
    ? tiers
      ? 'Side view of the open layer, cut from an endless tube. Bending towards the ends cannot be seen this way.'
      : 'Side view with the ring axis. The part is cut from an endless tube, so its wall is straight up to the cuts.'
    : 'Side view with the ring axis. One or two crystal slices are too short to show a bend.';
  if (own)
    $('endsNote').textContent =
      `Side view with the ring axis. ${abs(ends) < 0.05 ? 'The wall stays almost straight' : `The ends sit ${abs(ends).toFixed(1)} Å further ${ends < 0 ? 'in' : 'out'} than the middle`}. The bend is drawn far too large.${rel.done ? '' : ' Still relaxing.'}`;
}
function showLength(N, z) {
  if (!isSheet()) return;
  const n = tiers ? tiers.list.reduce((t, v) => t + v.length, 0) : lengthNow,
    now = lengthParts(N, z, n),
    step = N / (z || 1),
    gap = (Number.isInteger(step) ? '' : 'about ') + Number(step.toFixed(1));
  for (const [id, k] of Object.entries(FIELDS)) {
    $(id).parentElement.hidden = k === 'turns' ? !(z && N) : k === 'starts' ? !(z > 1 && N) : false;
    $(id).value = now[k];
  }
  $('exSlices').previousElementSibling.textContent = z ? 'crystal slices' : 'rings';
  $('exNote').textContent = !z || !N ? '' : (z > 1 ? `1 start = ${gap} crystal slices, ` : '') + `1 turn = ${N} crystal slices`;
  if (!tiers && n === most) $('exNote').textContent += `. ${n} crystal slices is the most that can be drawn here, about 250,000 atoms`;
  $(tiers && !tiers.solo ? 'finite' : 'slice').checked = true;
  const alone = tiers?.solo && tiers.list.length > 1;
  $('soloNote').hidden = !alone;
  $('soloNote').textContent = alone
    ? `Only the open layer is shown, layer ${tiers.at + 1} of ${tiers.list.length}, as an endless tube. This cheap mode repeats one crystal slice, so it cannot hold several layers. “The finite whole length” above shows them all.`
    : '';
  $('sliceNote').textContent =
    `One crystal slice is one crystal period along the rod: ${(Math.hypot(...M.AXIS) * M.U).toFixed(2)} Å, ${{ 110: 2, 100: 4, 111: 6 }[dir]} atom layers.`;
  // Where the teeth meet first.
  const way = Math.sign(sys?.h || 1),
    nearest = z > 1 ? Math.min(step, ...lattices().map(q => step + way * q.along)) : step,
    short = z && N && n < nearest + 1;
  $('tooShort').hidden = !short;
  $('tooShort').innerHTML = short
    ? `<b>Too short to hold together.</b> The next start begins only after ${nearest === step ? gap : 'about ' + Number(nearest.toFixed(1))} crystal slices, and this part has ${n}. ${n < Math.floor(nearest) ? 'It falls into separate strips' : 'The teeth touch only edge to edge'}.`
    : '';
}
// With and without the ends the length stays the same.
$('how').addEventListener('change', () => {
  if (tiers?.list.length > 1) {
    tiers.solo = $('slice').checked;
    return update();
  }
  if ($('finite').checked) tiers = { list: [{ length: Math.max(1, lengthNow) }], at: 0, cuts: [true, true], behind: 0 };
  else {
    extrude = { turns: 0, starts: 0, slices: tiers.list[0].length };
    tiers = null;
  }
  update();
});
for (const id of Object.keys(FIELDS))
  $(id).addEventListener('change', () => {
    if (tiers) {
      const e = Object.fromEntries(
        Object.entries(FIELDS).map(([i, k]) => [k, $(i).parentElement.hidden ? 0 : Math.round(+$(i).value) || 0])
      );
      return setLength(slicesOf(e, plan.repeats, Math.abs(plan.starts)));
    }
    extrude = Object.fromEntries(Object.entries(FIELDS).map(([i, k]) => [k, $(i).parentElement.hidden ? 0 : Math.round(+$(i).value) || 0]));
    update();
  });
// Another lattice becomes number 0. The typed turns and starts stay and now count in that one.
$('primary').addEventListener('change', () => {
  if (extrude === null && !$('exStarts').parentElement.hidden)
    extrude = Object.fromEntries(Object.entries(FIELDS).map(([i, k]) => [k, +$(i).value || 0]));
  makePrimary(+$('primary').value);
});

$('easeStop').onclick = () => easeOff?.();
$('limit').addEventListener('change', () => update());
