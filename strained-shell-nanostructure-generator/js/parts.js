'use strict';
// What the pairs section needs from the generator, and the start of the page.
/* What the pairs section needs from this page. A part is made from an example or from a drawing, with its own crystal, tooth number and, if wanted, with teeth pointing
   inward. For that the generator is switched over for a moment, without drawing anything, and put back afterwards. */
const partOf = dir =>
  Object.entries(EXAMPLES[dir]).filter(([, e]) => (e[2] !== 'rod' || e[1].drawn) && !e[8] && !e[9]?.crystals && (e[4] > 1 || !e[4]));
const pointsIn = (d, key, design) => (design ? !!design.inward : !!EXAMPLES[d][key]?.[11]);
// Atoms of a relaxed part, and the piece of it that is compared with the partner. Only a piece of a long part is needed for that.
function shapeOf(S, X, half, z) {
  const shape = assemble(X, false, half, S),
    near = z ? 18 : Math.max(half, S.vec ? 0 : Infinity);
  let rig = rigid(shape, S.F);
  shape.pos = Float32Array.from(rig.pos);
  if (half > near) {
    const l = [];
    for (let i = 0; i < rig.size.length; i++) if (Math.abs(rig.pos[3 * i + 2]) < near) l.push(i);
    rig = {
      pos: Float64Array.from(l.flatMap(i => [rig.pos[3 * i], rig.pos[3 * i + 1], rig.pos[3 * i + 2]])),
      size: Float32Array.from(l, i => rig.size[i]),
      deep: Float32Array.from(l, i => rig.deep[i])
    };
  }
  shape.m = M.measure(S, X, false);
  return { shape, rig };
}
/* Two single rings, B around A, relaxed while they press on each other. Both take turns until nothing moves any more. Returns whether they fit. */
function pressTogether(A, B) {
  const was = mat,
    kcal = 0.0433641;
  const both = [A, B].map(p => {
    p.alone ||= p.rel;
    M.material((mat = p.mat));
    const reach = p.sys.atoms.map(a => touchOf(a.el)).map(([size, deep]) => [size, deep * kcal]);
    return { p, X: p.alone.X.slice(), reach };
  });
  const circles = ({ p, X, reach }) => reach.map(([size, deep], i) => [Math.hypot(X[3 * i], X[3 * i + 1]), X[3 * i + 2], p.N, size, deep]);
  try {
    // The outer ring starts widened, so that no row of atoms begins on the wrong side of another.
    const a = circles(both[0]),
      b = circles(both[1]);
    let wide = 0;
    while (wide < 4 && a.some(([r, z, , s]) => b.some(([r2, z2, , s2]) => r2 + wide < r + 4 && Math.hypot(r2 + wide - r, z2 - z) < 0.7 * (s + s2)))) wide += 0.05; // prettier-ignore
    if (wide >= 4) return false;
    both[1].X = both[1].X.map((v, i) => {
      const o = i - (i % 3),
        r = Math.hypot(both[1].X[o], both[1].X[o + 1]);
      return i % 3 === 2 || o >= 3 * both[1].reach.length ? v : v * (1 + wide / r);
    });
    for (let k = 0, moved = 1; k < 12 && moved > 0.003; k++) {
      moved = 0;
      for (const [me, other] of [
        [both[1], both[0]],
        [both[0], both[1]]
      ]) {
        const S = me.p.sys,
          free = S.mapped;
        M.material((mat = me.p.mat));
        Object.assign(S, { rival: circles(other), sizes: me.reach, mapped: me.X });
        me.p.rel = M.relax(S, 2000, 1200);
        S.mapped = free;
        me.p.rel.X.forEach((v, i) => (moved = Math.max(moved, Math.abs(v - me.X[i]))));
        me.X = me.p.rel.X;
      }
    }
    for (const { p, X } of both) {
      M.material((mat = p.mat));
      Object.assign(p, shapeOf(p.sys, X, 0, 0), { hold: p.sys.bonds.map(() => 0), life: '', at: null, reach: 0 });
    }
    return true;
  } finally {
    M.material((mat = was));
  }
}
function makePart({ dir: d, key, design, mat: crystal, teeth, inner, half, even = null }) {
  stow();
  const was = { mat, dir, shape, aim, flatRacks, oblique, refit, desk: { ...desk }, last: { ...last } },
    held = ['pair', 'rack', 'gap', 'rackGap'].map(i => [i, $(i).value]);
  let made;
  cutEven = even;
  try {
    setMaterial(crystal);
    go(d);
    if (design) {
      unpack({ ...design, sites: new Map(design.sites) });
      lastWrap = $('wrap').value;
    } else load(key);
    if (inner && isSteps()) inner = false;
    if (inner !== pointsIn(d, key, design)) turnInward();
    const first = isSheet() ? +$('starts').value : 0,
      z = first ? teeth || Math.abs(first) : 0,
      N = Math.round((wanted[$('wrap').value] || 0) * (first ? z / Math.abs(first) : 1));
    if (isSteps()) {
      wanted = { ...wanted, steps: N };
      $('starts').value = z;
    }
    const { list, vec, cleaned } = sort();
    if (!cleaned.length || (!isSheet() && !EXAMPLES[d][key]?.[1].drawn) || cleaned.length > atomLimit()) return null; // two lattices only fit with the teeth outward
    const S = M.makeSystem({
      rod: list,
      vec,
      out: M.OUT[outward],
      repeats: N,
      starts: Math.sign(first) * z,
      patch: $('patch').value,
      clash: +$('clash').value,
      weak: $('weak').checked,
      open: !$('weak').checked,
      added: adds,
      elements: elementAt
    });
    if (!S) return null;
    S.mat = crystal;
    const R = M.relax(S, isSteps() ? 5000 : 3000, 2500);
    S.again = null; // from here on its atoms stay the same
    const { shape, rig } = shapeOf(S, R.X, half, z);
    const [t, w] = S.cell; // w is zero for a single ring
    made = {
      circles: !z,
      mat: crystal,
      dir: d,
      sys: S,
      rel: R,
      single: !vec,
      shape,
      rig,
      inner,
      steps: isSteps(),
      z,
      N,
      tooth: t,
      pitch: Math.abs(t[0] * w[1] - t[1] * w[0]) / Math.hypot(...t),
      axial: vec && Math.abs(t[0]) > 1e-6 ? Math.abs(w[0] * t[1] - w[1] * t[0]) / Math.abs(t[0]) : 0,
      twist: t[0] / t[1] / S.R0,
      rise: Math.hypot(...M.AXIS) * M.U,
      drawing: {
        mat: crystal,
        dir: d,
        clash: $('clash').value,
        single: $('single').checked,
        weak: $('weak').checked,
        added: addedNow(),
        trim: $('trim').checked,
        inner,
        design: { ...pack(), sites: new Map(sites) }
      },
      names,
      hold: S.bonds.map(() => 0),
      colours: COLOUR,
      life: ''
    };
  } finally {
    cutEven = null;
    desk = was.desk;
    last = was.last;
    seat = null;
    setMaterial(was.mat);
    go(was.dir);
    ({ shape, aim, flatRacks, oblique, refit } = was);
    for (const [i, v] of held) $(i).value = v;
    $('starts').max = isSteps() ? 60 : 48;
    $('starts').min = isSteps() ? 8 : -48;
    $('width').min = isSteps() ? 3 : 1;
    sort();
  }
  return made;
}
// Balls and sticks of a part in the look of its own crystal.
function dressPart(p, looks, paint, hide) {
  const was = [mat, COLOUR, form, tint];
  M.material(p.mat);
  [mat, COLOUR, form, tint] = [p.mat, p.colours, looks, paint];
  try {
    return dress(p.sys, p.shape, q => p.hold[q], hide);
  } finally {
    [mat, COLOUR, form, tint] = was;
    M.material(mat);
  }
}
// Shows one of the moving pairs that only exist on the Rings page.
function showExample(key) {
  if (mat !== 'C') setMaterial('C');
  openExample('110', key);
  legend();
  $('whatRow').scrollIntoView();
}
// Shows a part in the generator.
function openPart({ dir: d, key, design, mat: crystal, teeth, inner, second = null, rack = null }, shape = null) {
  if (shape) what = shape;
  if (crystal !== mat) setMaterial(crystal);
  if (d !== dir) go(d);
  if (design) {
    stow();
    unpack({ ...design, sites: new Map(design.sites) });
    lastWrap = $('wrap').value;
    seat = keyNow();
    last[dir] = last[dir + ' ' + lastWrap] = seat;
  } else load(key);
  if (!!inner !== pointsIn(d, key, design) && !isSteps()) {
    turnInward();
    if (design) design.inward = inner;
  }
  if (teeth && +$('starts').value) {
    const old = Math.abs(+$('starts').value) || 1;
    wanted = { ...wanted, [lastWrap]: Math.round(((wanted[lastWrap] || 0) * teeth) / old) };
    $('starts').value = Math.sign(+$('starts').value) * teeth;
  }
  $('pair').value = second?.part || '';
  $('rack').value = rack?.part || '';
  $('gap').value = second?.gap || 0;
  $('rackGap').value = rack?.gap || 0;
  if (second) {
    aim = true;
    if (second.part === 'nut') $('cut').checked = second.cut;
    if (second.teeth) $('teeth').value = second.teeth;
    $('tOut').textContent = $('teeth').value;
  }
  if (rack) {
    if (what === 'ring') what = 'flat';
    bench.aim = true;
    bench.along = rack.part === 'parallel';
  }
  update();
  legend();
}
// Teeth point inward if the drawing is wider at the inner side: fewer columns lie in its outermost layers there.
function pointsInNow() {
  const o = unit(M.OUT[outward]),
    h = [...sites.values()]
      .filter(v => !part || inStripe(v.p))
      .map(v => dot(v.p, o) * M.U)
      .sort((x, y) => x - y),
    n = h.length,
    w = 3 * size();
  return !isSteps() && n > 3 && h.filter(v => v < h[0] + w).length < 0.8 * h.filter(v => v > h[n - 1] - w).length;
}
window.Rings = {
  list: () =>
    Object.keys(EXAMPLES).flatMap(d =>
      partOf(d).map(([key, e]) => ({
        dir: d,
        key,
        name: e[0],
        out: miller(facingOf(e)),
        teeth: e[4],
        steps: e[2] === 'steps',
        circles: !e[4],
        inner: !!e[11]
      }))
    ),
  make: makePart,
  press: pressTogether,
  dress: dressPart,
  open: openPart,
  hold: holdPart,
  write: molText,
  pick,
  save: saveText,
  picture: pictureMenu,
  scales: m => {
    paired = m ? { mat: m } : null;
    legend();
  },
  lifetime,
  example: showExample,
  feelText,
  colour: timeColour,
  temp: () => +$('temp').value,
  worst: p => {
    const T = +$('temp').value,
      m = p.shape.m;
    let l = Infinity;
    if (T) M.material(p.mat);
    if (T)
      p.sys.bonds.forEach(
        (b, q) =>
          (l = Math.min(
            l,
            $('colour').value === 'lone' ? M.survival(b.par, m.stretch[q], T) : M.survival(b.par, m.stretch[q], T, p.hold[q])
          ))
      );
    M.material(mat);
    return l;
  },
  CRYSTAL,
  current: () => {
    if (!isSheet() || !sys) return null;
    const p = pack();
    return {
      dir,
      mat,
      teeth: Math.abs(+$('starts').value),
      design: { ...p, sites: new Map(p.sites), past: [], future: [], inward: pointsInNow() }
    };
  }
};
// Start with the first example.
go(110);
update();
const ro = new ResizeObserver(() => {
  draw();
  legend();
  sketch();
});
ro.observe($('views'));
ro.observe($('scale'));
document.fonts?.ready.then(() => {
  draw();
  legend();
});
new MutationObserver(legend).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
// Hands the drawings over when a newer version of the page is loaded.
const KEEP = [
  'gap',
  'rackGap',
  'pair',
  'cut',
  'teeth',
  'rack',
  'even',
  'ends',
  'single',
  'weak',
  'weakOff',
  'trim',
  'clash',
  'limit',
  'colour',
  'temp'
];
window.claude?.hot?.snapshot?.(() => {
  stow();
  return {
    ...Object.fromEntries(KEEP.map(i => [i, /checkbox|radio/.test($(i).type) ? $(i).checked : $(i).value])),
    form,
    tint,
    what,
    mat,
    adds,
    dir,
    last,
    element,
    instant,
    desk: Object.fromEntries(
      Object.entries(desk).map(([k, d]) => [
        k,
        {
          ...d,
          past: [],
          future: [],
          sites: [...d.sites.values()],
          hidden: eachHidden(d.hidden, m => [...m.values()]),
          tiers: d.tiers && {
            ...d.tiers,
            list: d.tiers.list.map(t => ({
              ...t,
              past: [],
              future: [],
              sites: [...t.sites.values()],
              hidden: eachHidden(t.hidden, m => [...m.values()])
            }))
          }
        }
      ])
    )
  };
});
window.claude?.hot?.ready?.(d => {
  if (!d) return;
  for (const k of KEEP) if (d[k] !== undefined) $(k)[/checkbox|radio/.test($(k).type) ? 'checked' : 'value'] = d[k];
  if (d.form) {
    form = d.form;
    tint = d.tint;
  }
  if (d.what) what = d.what;
  showModes();
  if (d.element) element = d.element;
  if (d.instant !== undefined) setInstant(d.instant);
  if (d.adds) adds = d.adds;
  if (d.mat) setMaterial(d.mat);
  // Earlier drafts had one drawing for each rod direction.
  const all = d.desk || (d.sites ? { 110: { ...pack(), ...d, wanted: d.wanted || wanted, past: [], future: [] } } : null);
  if (!all) return;
  last = d.last || {};
  for (const [k, v] of Object.entries(all)) {
    const key = k.includes(' ') ? k : `${k} ${v.wrap} ${family(M.DIRS[k].out[v.outward])}`;
    if (key !== k) last[k] = last[k + ' ' + v.wrap] = key;
    desk[key] = { ...v, sites: new Map(v.sites.map(q => (Array.isArray(q) ? { p: q, el: 'C' } : q)).map(q => [q.p.join(), q])) };
    const back = h => eachHidden(h, l => new Map(l.map(q => [q.p.join(), q]))) || null;
    desk[key].hidden = back(v.hidden);
    if (v.tiers)
      desk[key].tiers = {
        ...v.tiers,
        list: v.tiers.list.map(t => ({ ...t, sites: new Map(t.sites.map(q => [q.p.join(), q])), hidden: back(t.hidden) }))
      };
  }
  const to = d.dir || '110';
  seat = null;
  go(to);
  update();
});
