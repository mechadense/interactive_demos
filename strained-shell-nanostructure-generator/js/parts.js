'use strict';
// What the pairs section needs from the generator, and the start of the page.
/* What the pairs section needs from this page. A part is made from an example or from a drawing, with its own crystal, tooth number and, if wanted, with teeth pointing
   inward. For that the generator is switched over for a moment, without drawing anything, and put back afterwards. */
const partOf = dir => Object.entries(EXAMPLES[dir]).filter(([, e]) => e[2] !== 'rod' && !e[8] && (e[4] > 1 || !e[4]));
const pointsIn = (d, key, design) => (design ? !!design.inward : !!EXAMPLES[d][key]?.[11]);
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
    const first = +$('starts').value,
      z = first ? teeth || Math.abs(first) : 0,
      N = Math.round((wanted[$('wrap').value] || 0) * (first ? z / Math.abs(first) : 1));
    if (isSteps()) {
      wanted = { ...wanted, steps: N };
      $('starts').value = z;
    }
    const { list, vec, cleaned } = sort();
    if (!cleaned.length || !isSheet() || cleaned.length > MOST) return null; // two lattices only fit with the teeth outward
    const S = M.makeSystem({
      rod: list,
      vec,
      out: M.OUT[outward],
      repeats: N,
      starts: Math.sign(first) * z,
      patch: $('patch').value,
      clash: +$('clash').value,
      elements: elementAt
    });
    if (!S) return null;
    S.mat = crystal;
    let R = M.relax(S, isSteps() ? 5000 : 3000, 2500),
      shape = assemble(R.X, false, half, S),
      rig = rigid(shape, S.F),
      near = z ? 18 : half;
    shape.pos = Float32Array.from(rig.pos); // only a piece of a long part is compared with the partner
    if (half > near) {
      const l = [];
      for (let i = 0; i < rig.size.length; i++) if (Math.abs(rig.pos[3 * i + 2]) < near) l.push(i);
      rig = {
        pos: Float64Array.from(l.flatMap(i => [rig.pos[3 * i], rig.pos[3 * i + 1], rig.pos[3 * i + 2]])),
        size: Float32Array.from(l, i => rig.size[i]),
        deep: Float32Array.from(l, i => rig.deep[i])
      };
    }
    shape.m = M.measure(S, R.X, false);
    const [t, w] = S.cell;
    made = {
      circles: !z,
      mat: crystal,
      dir: d,
      sys: S,
      rel: R,
      shape,
      rig,
      inner,
      steps: isSteps(),
      z,
      N,
      tooth: t,
      pitch: Math.abs(t[0] * w[1] - t[1] * w[0]) / Math.hypot(...t),
      axial: Math.abs(t[0]) > 1e-6 ? Math.abs(w[0] * t[1] - w[1] * t[0]) / Math.abs(t[0]) : 0,
      twist: t[0] / t[1] / S.R0,
      rise: Math.hypot(...M.AXIS) * M.U,
      drawing: {
        mat: crystal,
        dir: d,
        clash: $('clash').value,
        single: $('single').checked,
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
  if (dir !== '110') go('110');
  load(key);
  update();
  legend();
  $('whatRow').scrollIntoView();
}
// Shows a part in the generator.
function openPart({ dir: d, key, design, mat: crystal, teeth, inner }, shape = null) {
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
  $('pair').value = '';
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
const KEEP = ['gap', 'rackGap', 'pair', 'cut', 'teeth', 'rack', 'even', 'ends', 'single', 'clash', 'colour', 'temp'];
window.claude?.hot?.snapshot?.(() => {
  stow();
  return {
    ...Object.fromEntries(KEEP.map(i => [i, $(i).type === 'checkbox' ? $(i).checked : $(i).value])),
    form,
    tint,
    what,
    mat,
    dir,
    last,
    element,
    instant,
    desk: Object.fromEntries(Object.entries(desk).map(([k, d]) => [k, { ...d, past: [], future: [], sites: [...d.sites.values()] }]))
  };
});
window.claude?.hot?.ready?.(d => {
  if (!d) return;
  for (const k of KEEP) if (d[k] !== undefined) $(k)[$(k).type === 'checkbox' ? 'checked' : 'value'] = d[k];
  if (d.form) {
    form = d.form;
    tint = d.tint;
  }
  if (d.what) what = d.what;
  showModes();
  if (d.element) element = d.element;
  if (d.instant !== undefined) setInstant(d.instant);
  if (d.mat) setMaterial(d.mat);
  // Earlier drafts had one drawing for each rod direction.
  const all = d.desk || (d.sites ? { 110: { ...pack(), ...d, wanted: d.wanted || wanted, past: [], future: [] } } : null);
  if (!all) return;
  last = d.last || {};
  for (const [k, v] of Object.entries(all)) {
    const key = k.includes(' ') ? k : `${k} ${v.wrap} ${family(M.DIRS[k].out[v.outward])}`;
    if (key !== k) last[k] = last[k + ' ' + v.wrap] = key;
    desk[key] = { ...v, sites: new Map(v.sites.map(q => (Array.isArray(q) ? { p: q, el: 'C' } : q)).map(q => [q.p.join(), q])) };
  }
  const to = d.dir || '110';
  seat = null;
  go(to);
  update();
});
