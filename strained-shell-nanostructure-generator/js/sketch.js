'use strict';
// The sketch: painting, zoom, stripes and transition lines.
const layer = p => ((Math.round((p[0] + p[1] + p[2] - 3 * M.sublattice(p)) / 4) % 3) + 3) % 3; // 0, 1, 2 = A, B, C
// What a drawn atom really is, as a letter of the first lattice. The drawing of each lattice uses the letters of its own crystal, so its C, N and O fit in every crystal.
const realEl = v => {
  if (!v) return v;
  const s = part?.vec ? M.layer(v.p, part.vec) : null;
  return M.inFirst(M.inPlace(v.el, v.p, s), s);
};
// How near a place is to the viewer within one crystal slice: 0 = nearest. ⟨1 1 0⟩ has two heights, ⟨1 0 0⟩ four.
const depthOf = p => {
  const long = dot(M.AXIS, M.AXIS),
    steps = dir === '100' ? 4 : 2,
    up = (((dot(p, M.AXIS) % long) + long) % long) / long;
  return steps - 1 - (Math.round(up * steps) % steps);
};
const EMPTY = { 110: [0.24, 0.14], 100: [0.26, 0.21, 0.16, 0.11], 111: [0.28, 0.2, 0.12] }; // sizes of the grey dots
let sketchQueued = false;
const TINY = 1.8, // pixels per Å of diamond below which the empty grid is left out
  FARTHEST = 260; // of the grid, in Å of diamond
function widen(r) {
  const before = FIELD;
  growField(Math.min(FARTHEST, Math.ceil(r / 25) * 25));
  if (FIELD !== before) place();
}
const sketchSoon = () => {
  if (!sketchQueued) {
    sketchQueued = true;
    requestAnimationFrame(() => {
      sketchQueued = false;
      sketch();
    });
  }
};
// Left window: the own drawing, with everything outside the stripe kept but greyed out. Folded away: the stripe and its repeats.
const sketch = () => {
  place();
  sketchTo('sketch', false);
  if (part && $('tileBox').open) sketchTo('tiled', true);
};
function sketchTo(id, repeats) {
  const [g, w, h] = context($(id)),
    R = Math.min(w, h) / 2;
  if (!w) return;
  if (!repeats) $('draw').style.setProperty('--r', R - 22 + 'px');
  const z = (R - 46) / view,
    dotted = z * size();
  // The grid grows until it fills the picture. Lattices further out are drawn smaller and need more of it.
  if (dotted >= TINY)
    widen(
      (Math.hypot(w, h) / 2 / z + Math.hypot(...pan)) /
        size() /
        Math.min(1, trueWidth(), ...lattices().map(s => Math.min(s.f * trueWidth(), s.size)))
    );
  const X = p => [w / 2 + (p.g[0] * M.U - pan[0]) * z, h / 2 - (p.g[1] * M.U - pan[1]) * z],
    // r along the ring and q outward, both in Å of the first lattice
    at = (r, q) => {
      const [x, y] = inSketch(r, q);
      return [w / 2 + (x - pan[0]) * z, h / 2 - (y - pan[1]) * z];
    },
    two = part?.vec.second,
    edges = [];
  document.querySelectorAll('[data-out]').forEach(b => b.setAttribute('aria-pressed', b.dataset.out == outward));
  if (!repeats) {
    const [x, y] = flat(unit(M.OUT[outward])).map(q => q / M.U),
      side = Math.abs(x) > 0.5,
      s = $('centreMark').style;
    s.left = `calc(50% + ${(-x).toFixed(4)} * var(--r))`;
    s.top = `calc(50% + ${y.toFixed(4)} * var(--r))`;
    s.transform = `translate(${side ? (x > 0 ? '-30%' : '-70%') : '16px'}, ${side ? '16px' : '-50%'})`;
  }
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.fillStyle = '#fff';
  g.fill();
  g.clip();
  const inside = p => !part || inStripe(p);
  // The right border runs through a column that belongs to the next stripe. It is shown pale, as the copy of the one on the left border.
  const right = part && unit(part.step),
    onRight = p =>
      part &&
      Math.abs(
        (p.g[0] * dot(right, RIGHT) + p.g[1] * dot(right, UP)) * M.U - sideways((part.start + part.width) * Math.hypot(...part.step) * M.U)
      ) < 0.02;
  if (part) {
    // the stripe stays white, the rest is greyed out
    const P = Math.hypot(...part.step) * M.U,
      a = part.start * P,
      b = a + part.width * P,
      all = 150 / Math.min(1, trueWidth());
    g.fillStyle = repeats ? '#f3f5f8' : '#e4e7eb';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.beginPath();
    for (const c of [at(a, -150), at(b, -150), at(b, 150), at(a, 150)]) g.lineTo(...c);
    g.fill();
    for (const e of [a, b]) edges.push([at(e, -150), at(e, 150)]);
    for (const s of lattices()) {
      const y = heightOf(s),
        end = 150 * s.side;
      for (const [lo, hi, ink] of s.index % 2 === 0
        ? [
            [-all, all, '#e4e7eb'],
            [a, b, '#fff']
          ]
        : [
            [-all, all, '#fbeee2'],
            [a, b, '#fff8f1']
          ]) {
        g.fillStyle = ink;
        g.beginPath();
        for (const c of [at(lo, y), at(hi, y), at(hi, end), at(lo, end)]) g.lineTo(...c);
        g.fill();
      }
    }
  }
  // Colours follow the patched ring, so swapped or filled sites show as N or O.
  const el = new Map();
  if (stale) for (const k of kept) el.set(k, realEl(own(k)));
  else if (profile)
    for (const a of profile.atoms)
      if (a.p) {
        const k = column(a.p);
        if (!el.has(k) || a.role !== a.home) el.set(k, a.el);
      }
  if (!profile && !stale) for (const k of kept) el.set(k, realEl(own(k))); // too many atoms to compute, but the drawing itself is fine
  // What every visible site shows: here = inside the stripe, e = element in the ring or one of its repeats, v = own drawing.
  const seen = new Map(),
    look = p => {
      const { q, k } = p;
      let o = seen.get(k);
      if (!o) {
        const here = inside(q),
          copy = repeats || (!here && onRight(p));
        const mine = own(k);
        seen.set(
          k,
          (o = { here: here || repeats, v: here || !copy ? mine : null, ring: here || copy ? el.get(here ? k : column(q)) : realEl(mine) })
        );
      }
      return o;
    };
  const visible = q => q[0] > -30 && q[0] < w + 30 && q[1] > -30 && q[1] < h + 30;
  const tiny = dotted < TINY; // so small that empty places cannot be seen
  // Lines of the same look are drawn in one go, which is much faster.
  for (const pass of tiny ? [1] : [0, 1]) {
    const paths = new Map();
    for (const [a, b] of LINKS) {
      if (a.two !== b.two || (tiny && !look(a).ring && !look(a).v)) continue;
      const p = X(a),
        q = X(b);
      if (!visible(p)) continue;
      const c = look(a),
        d = look(b),
        both = !!(c.ring && d.ring),
        drawn = !!(c.here && d.here && c.v && d.v);
      if ((both || drawn) !== !!pass || (tiny && !pass)) continue;
      const ink = both ? (c.here || d.here ? '#4b5260' : '#a9b0ba') : drawn ? '#b5bbc4' : c.here && d.here ? '#e3e6ea' : '#d6dade',
        wide = both || drawn ? Math.max(1.5, 0.16 * dotted) : Math.min(1.5, 0.08 * dotted);
      const key = ink + wide;
      let path = paths.get(key);
      if (!path) paths.set(key, (path = { ink, wide, d: new Path2D() }));
      path.d.moveTo(...p);
      path.d.lineTo(...q);
    }
    for (const { ink, wide, d } of paths.values()) {
      g.strokeStyle = ink;
      g.lineWidth = wide;
      g.stroke(d);
    }
  }
  if (two) between(g, X, look, z, dotted, repeats);
  // Dots, later kinds on top: empty, carbon, N or O, then loose atoms and the own drawing outside the stripe.
  const dots = [[], [], [], []],
    full = new Map(),
    spotOf = ([x, y]) => Math.round(x * 4) + ',' + Math.round(y * 4),
    chain = new Set(profile && !stale ? [...profile.chain].map(i => column(profile.atoms[i].p)) : []);
  for (const p of FIELD) {
    const o = look(p);
    if (tiny && !o.ring && !o.v) continue;
    const at = X(p);
    if (!visible(at)) continue;
    if (o.ring) {
      const k = spotOf(at);
      if (!full.has(k)) full.set(k, []);
      full.get(k).push(o.ring);
    }
    dots[o.v && !o.ring ? 3 : o.ring ? (o.ring === 'C' || o.ring === M.MATERIALS[mat].pair ? 1 : 2) : 0].push([p, at, o]);
  }
  const back = tiers?.behind && drawingOf(tiers.at + tiers.behind); // the layer next to this one, muted
  if (back && part) {
    g.fillStyle = '#c9def2';
    const i = tiers.at + tiers.behind,
      W = part.vec.map(v => (v / M.U) * trueWidth()),
      put = placer(stripeIn(i)),
      list = asLayer(i, () => [...back.values()].filter(v => inStripe(v.p)).map(v => put(v.p, M.layer(v.p, part.vec))));
    for (const c of list)
      for (let k = repeats ? -5 : 0; k <= (repeats ? 5 : 0); k++) {
        const at = X({ g: add(c, flat(W), k) });
        if (!visible(at)) continue;
        g.beginPath();
        g.arc(...at, 0.62 * dotted, 0, 7);
        g.fill();
      }
  }
  if (dir !== '111') {
    // Empty places, all in one go.
    for (const inner of [true, false]) {
      const path = new Path2D();
      for (const [p, [x, y], { here }] of dots[0])
        if (!!here === inner) {
          const r = EMPTY[dir][depthOf(p)] * dotted;
          path.moveTo(x + r, y);
          path.arc(x, y, r, 0, 7);
        }
      g.fillStyle = inner ? '#d5d9df' : '#cbd0d6';
      g.fill(path);
    }
    dots[0] = [];
  }
  for (const [p, [x, y], { here, v, ring }] of dots.flat()) {
    const lone = here && v && !ring,
      l = dir === '111' ? layer(p) : 0,
      other = full.get(spotOf([x, y])) || [],
      upper = M.sublattice(p);
    // Along [1 1 1] a dot is a pair of atoms. If the two differ, each gets one half. Dot sizes tell the layers A, B, C apart.
    const halves = ring && other.length === 2 && other[0] !== other[1];
    g.beginPath();
    g.arc(
      x,
      y,
      (ring || lone ? [0.38, 0.33, 0.28][l] : EMPTY[dir][dir === '111' ? l : depthOf(p)]) * dotted,
      halves ? Math.PI * (upper ? -0.5 : 0.5) : 0,
      halves ? Math.PI * (upper ? 0.5 : 1.5) : 7
    );
    if (lone) {
      if (!other.length) {
        g.fillStyle = '#fff';
        g.fill();
      }
      g.setLineDash([3, 3]);
      g.strokeStyle = '#7b8492';
      g.lineWidth = 2;
      g.stroke();
      g.setLineDash([]);
      continue;
    }
    if (!ring && other.length && !v) continue;
    g.fillStyle = ring ? css(here ? COLOUR[ring] : mix(COLOUR[ring], [228, 231, 235], 0.55)) : here ? '#d5d9df' : '#cbd0d6';
    g.fill();
    if (ring && here && !stale && ring !== realEl(own(repeats ? column(p) : p.join()))) {
      g.beginPath();
      g.arc(x, y, 0.12 * dotted, 0, 7);
      g.fillStyle = '#fff';
      g.fill();
    } // placed automatically
    if (here && chain.has(repeats ? column(p) : p.join())) {
      g.beginPath();
      g.arc(x, y, 0.56 * dotted, 0, 7);
      g.strokeStyle = '#d01c8b';
      g.lineWidth = 2.5;
      g.stroke();
    }
  }
  // Along [1 1 1] every column belongs to one of the three layer positions A, B, C.
  if (dir === '111' && dotted > 20) {
    g.font = `${Math.min(14, 0.48 * dotted)}px Literata,serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [p, [x, y], { here, v, ring }] of dots.flat())
      if (M.sublattice(p) === 0 && ring && here) {
        g.fillStyle = '#fff';
        g.fillText('ABC'[layer(p)], x, y + 1);
      }
    g.textAlign = 'start';
    g.textBaseline = 'alphabetic';
  }
  if (sys && (stale || !isSteps() || fiberInside(0))) {
    // neutral fiber of the last computed ring: a line across the outward direction
    const u = sys.F.u,
      d = sys.cx - sys.dR,
      c = [d * dot(u, RIGHT), d * dot(u, UP)],
      t = [-dot(u, UP), dot(u, RIGHT)];
    g.setLineDash([6, 5]);
    g.strokeStyle = '#0b4f8a';
    g.lineWidth = 1.5;
    g.beginPath();
    // In stripe mode the lines run from border to border. The repeats show them all the way.
    const P = part && !repeats ? Math.hypot(...part.step) * M.U : 0,
      side = part && dot(unit(part.step), RIGHT) * t[0] + dot(unit(part.step), UP) * t[1] < 0 ? -1 : 1,
      ends = P ? [part.start * P, (part.start + part.width) * P].map(v => sideways(v) * side) : [-150, 150];
    for (const [i, q] of ends.entries())
      g[i ? 'lineTo' : 'moveTo'](w / 2 + (c[0] + q * t[0] - pan[0]) * z, h / 2 - (c[1] + q * t[1] - pan[1]) * z);
    g.stroke();
    g.setLineDash([]);
  }
  for (const s of lattices()) drawBorder(g, s, !repeats, at);
  g.strokeStyle = '#0b4f8a';
  g.lineWidth = 2;
  for (const [p, q] of edges) {
    g.beginPath();
    g.moveTo(...p);
    g.lineTo(...q);
    g.stroke();
  } // stripe borders on top of the drawing
  // Every lattice has its number at the border: 0 for the primary one, positive outward, negative inward. The filled one is active. A dot marks the chosen line.
  if (lattices().length && !repeats) {
    const r = part.start * Math.hypot(...part.step) * M.U;
    marks = [];
    g.font = '15px Literata,serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const i of [0, ...lattices().map(q => q.index)]) {
      const [low, top] = edgesOf(i),
        [x, y] = at(r, Number.isFinite(low) && Number.isFinite(top) ? (low + top) / 2 : Number.isFinite(low) ? low + 26 / z : top - 26 / z);
      marks.push({ i, x, y });
      g.beginPath();
      g.arc(x, y, 12, 0, 7);
      const on = i === active;
      g.fillStyle = on ? '#0b4f8a' : '#fff';
      g.fill();
      g.strokeStyle = '#0b4f8a';
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = on ? '#fff' : '#0b4f8a';
      g.fillText(numbered(i), x, y + 1);
    }
    const chosen = lattices().find(q => q.index == $('lineAt').value);
    if (chosen && lattices().length > 1) {
      g.beginPath();
      g.arc(...at(r, heightOf(chosen)), 6, 0, 7);
      g.fillStyle = '#0b4f8a';
      g.fill();
    }
    g.textAlign = 'start';
    g.textBaseline = 'alphabetic';
  }
  g.restore();
  if (mouse && mouse[2] === id && mode() !== 'hand') {
    g.strokeStyle = rubbing ? '#d7191e' : '#0b4f8a';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(mouse[0], mouse[1], Math.max(4, brush() * z), 0, 7);
    g.stroke();
  }
}
// N and O go on one site at a time, so the brush is small for them.
const brush = () => (element === 'C' || mode() === 'rub' ? +$('brush').value : 0.44) * size();
const spot = e => {
  const b = e.currentTarget.getBoundingClientRect();
  return [e.clientX - b.left, e.clientY - b.top, e.currentTarget.id];
};
function stroke(a, b) {
  // paint every column within the brush along the path from a to b, or at least the nearest one
  const c = $(a[2]),
    w = c.clientWidth,
    h = c.clientHeight,
    z = (Math.min(w, h) / 2 - 46) / view,
    reach = brush(),
    inv = p => [(p[0] - w / 2) / z + pan[0], (h / 2 - p[1]) / z + pan[1]];
  const [p, q] = [inv(a), inv(b)],
    dx = q[0] - p[0],
    dy = q[1] - p[1],
    l = dx * dx + dy * dy;
  let near = null,
    best = 0.8 * size(),
    hit = false;
  for (const f of FIELD) {
    const [x, y] = f.g.map(v => v * M.U),
      t = l ? Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l)) : 0,
      d = Math.hypot(x - p[0] - t * dx, y - p[1] - t * dy);
    if (d < reach) {
      hit = true;
      put(f);
    } else if (d < best) {
      best = d;
      near = [x, y];
    }
  }
  if (!hit && near)
    for (const f of FIELD) {
      const [x, y] = f.g.map(v => v * M.U);
      if (Math.hypot(x - near[0], y - near[1]) < 0.01) put(f);
    }
}
// The drawing place closest to a point of the picture.
function placeUnder([x, y, id]) {
  const { clientWidth: w, clientHeight: h } = $(id),
    z = (Math.min(w, h) / 2 - 46) / view,
    [a, b] = [(x - w / 2) / z + pan[0], (h / 2 - y) / z + pan[1]].map(v => v / M.U),
    far = p => Math.hypot(p.g[0] - a, p.g[1] - b);
  return FIELD.reduce((best, p) => (far(p) < far(best) ? p : best));
}
const perPixel = () => {
  const c = $('sketch');
  return view / (Math.min(c.clientWidth, c.clientHeight) / 2 - 46);
};
function zoomSketch(f, at) {
  // keeps the point under the cursor in place
  const c = $('sketch'),
    old = perPixel(),
    d = at ? [at[0] - c.clientWidth / 2, c.clientHeight / 2 - at[1]] : [0, 0];
  view = Math.max(4, Math.min(180 * size(), view * f));
  const k = perPixel();
  movePan(d[0] * (old - k), d[1] * (old - k));
}
const movePan = (x, y) => {
  pan = [pan[0] + x, pan[1] + y].map(v => Math.max(-150, Math.min(150, v)));
  sketchSoon();
};
/* Two lattices (step dislocations). Beyond the transition line sits a second lattice with `lost` slices per tooth less (inward) or more (outward) and the same number of
   teeth, so its neutral fiber has the radius R · ratio. In the sketch angles are drawn as lengths. The second lattice therefore appears scaled by f = 1 / ratio about the
   point where the line meets the middle of the stripe. There both are one crystal. The line stays where it is until it is moved with its buttons. */
/* Crystal slices lost per tooth across each line, counted going inward. lostTo(i): how many lattice i has less than the first one, negative if it has more. */
const lostTo = (i, l = lines) => {
    const list = l.lost[i < 0 ? 'in' : 'out'].slice(0, Math.abs(i)),
      sum = list.reduce((a, b) => a + b, 0);
    return i < 0 ? sum : -sum;
  },
  // Real heights in Å: beyond a line the atom layers are as far apart as in the crystal there.
  heightOf = s => s.base * M.U,
  heightAt = p => M.tall(p, part?.vec ? M.layer(p, part.vec) : null, M.OUT[outward]) * M.U,
  // The crystal of a lattice, how large its cell is compared with that of the first one, and how long its neutral fiber is per tooth.
  crystalOf = (i, l = lines) => (i && l?.mats?.[i < 0 ? 'in' : 'out'][Math.abs(i) - 1]) || mat,
  sizeOf = i => M.MATERIALS[crystalOf(i)].a / M.MATERIALS[mat].a,
  fiberShare = (i, w = +$('width').value) => ((w - lostTo(i)) / w) * sizeOf(i);
// Slanted teeth: whole slices by which lattice i shifts along the rod per tooth, and the exact value that would fit without skew.
const alongExact = (s, i, l = lines) =>
    M.alongFor((s.width - lostTo(i, l)) / s.width, wanted.steps || 0, M.turns(M.OUT[outward], s.vec, +$('starts').value)),
  alongNow = (s, i, l = lines) => Math.max(1 - M.REACH, Math.min(M.REACH - 1, Math.round(alongExact(s, i, l)))) || 0,
  steepness = w => Math.max(0, ...allLines().flatMap(l => [-l.want.in, l.want.out].map(i => Math.abs(1 - ((w - lostTo(i, l)) / w) ** 2))));
// The narrowest stripe whose innermost lattice still has two slices per tooth, or three with several lattices.
const narrowest = () => Math.max(2, ...allLines().map(l => l.want.in + (l.want.in > 1 ? 3 : 2)));
let levels = null; // heights of all atom layers, kept for the present field and direction
const heights = () => {
  if (levels?.of !== FIELD || levels.out !== M.OUT[outward])
    levels = { of: FIELD, out: M.OUT[outward], l: [...new Set(FIELD.map(p => dot(p, M.OUT[outward])))].sort((a, b) => a - b) };
  return levels.l;
};
const SIDES = { in: -1, out: 1 },
  linesOf = (l = lines) => [
    ...l.in.slice(0, l.want.in).map((line, k) => ({ index: -k - 1, line })),
    ...l.out.slice(0, l.want.out).map((line, k) => ({ index: k + 1, line }))
  ];
// Bonds cross a line where the slices are less than a quarter apart.
function second(s) {
  const out = M.OUT[outward],
    all = allLines().flatMap(l => linesOf(l));
  growField(Math.min(FARTHEST, ((Math.max(0, ...all.map(l => Math.abs(l.line))) / Math.hypot(...out)) * M.U) / size() + 25));
  lined(lines, s, s.vec);
}
// The stripe with the lines l, by default as a copy.
function lined(l, s = part, vec = Object.assign([...s.vec], { from: s.vec.from })) {
  const all = linesOf(l);
  M.withSecond(
    vec,
    s.step,
    M.OUT[outward],
    all.map(o => ({ ...o, lost: lostTo(o.index, l), along: alongNow(s, o.index, l), mat: crystalOf(o.index, l) }))
  );
  for (let q = vec.second; q; q = q.next) q.f = 1 / q.ratio;
  return vec;
}
// Places lines that have no place yet: the first one where it is balanced, every further one a ring distance beyond the last. list: what is drawn in the stripe.
// main: height of the neutral fiber of the first lattice, if it is known.
function placeLines(list, main = null, spread = 1) {
  lines ??= { in: [], out: [], want: { in: 1, out: 0 } };
  lines.lost ??= { in: [], out: [] };
  const w = Math.max(+$('width').value, narrowest()),
    least = lines.want.in > 1 ? 3 : 2,
    { lost, want } = lines;
  $('width').value = w;
  for (const side of ['in', 'out'])
    for (let k = 0; k < want[side]; k++)
      lost[side][k] ??= [lost[side][k - 1], lost.in[0], lost.out[0], +$('lost').value].find(v => v > 0) || 1;
  while (w - lostTo(-want.in) < least) {
    const k = lost.in.slice(0, want.in).findLastIndex(v => v > 1);
    if (k < 0) break;
    lost.in[k]--;
  }
  const high = Math.hypot(...M.OUT[outward]),
    step = M.U / size() / high,
    R = radius() * M.U,
    near = main !== null && planesOf(sites, hidden, shownBy || lines);
  for (const [side, way] of Object.entries(SIDES)) {
    // Real heights: of the last fiber and of the last line. Then the way back to the numbers in which the lines are kept.
    let fiber = main,
      last = null,
      base = 0;
    for (let k = 0; k < want[side]; k++) {
      const l = lines[side],
        i = way * k,
        [mine, next] = [fiberShare(i, w), fiberShare(i + way, w)],
        gap = way * (next - mine) * R * spread, // from one neutral fiber to the next, negative if they are the wrong way round
        cell = M.U * sizeOf(i),
        number = v => (last ?? 0) + ((v - base) / cell) * high;
      let aim =
        fiber !== null
          ? number(fiber + (way * gap * mine) / (mine + next))
          : k
            ? number(base + (way * (gap + way * (mine - fiberShare(i - way, w)) * R * spread)) / 2)
            : null;
      if (fiber !== null) fiber += way * gap;
      const beside = last ?? (way > 0 ? lines.in[0] : lines.out[0]) ?? null,
        done = () => {
          base += ((l[k] - (last ?? 0)) / high) * cell;
          last = l[k];
        };
      if (Number.isFinite(l[k]) && (beside === null || (l[k] - beside) * way > 0)) {
        done();
        continue;
      }
      const drawn = middle(list);
      growField(Math.min(FARTHEST, Math.abs(aim ?? (drawn / M.U) * high) * step + Math.abs(gap) / size() + 25));
      let v = aim === null ? ideal(drawn, way) : near ? clearGap(aim, way * k, way * (k + 1), near) : nearestGap(aim);
      if (beside !== null && (v - beside) * way <= 0) v = beyond(beside, way);
      // The next line keeps its place.
      const following = k + 1 < want[side] ? l[k + 1] : NaN;
      if ((following - v) * way <= 0) v = beyond(following, -way);
      l[k] = v;
      done();
    }
  }
}
let shownBy = null; // the lines through which the sketch is seen while new ones are placed
// All that is drawn for each lattice, shown or hidden.
function planesOf(sites, rest, l) {
  const all = {};
  const put = (i, v) => (all[i] ??= []).push(v.p);
  for (const [i, m] of Object.entries(rest || {})) for (const v of m.values()) put(i, v);
  for (const v of sites.values()) put(bandOf(v.p, l), v);
  return all;
}
// Is the atom layer at height y of a lattice filled around the ring?
function isWall(list, y, i) {
  const vec = periodOf(i),
    count = l => l.reduce((n, p) => n + (dot(p, M.OUT[outward]) === y && M.homeIn(p, vec).l === 0), 0);
  return count(list || []) > 0.7 * count(FIELD);
}
// The gap closest to a height that does not cut through the wall of one of the two lattices i and j. If there is none nearby, simply the closest one.
function clearGap(aim, i, j, planes) {
  const l = heights(),
    first = nearestGap(aim),
    at = l.findIndex(v => v > first);
  for (let d = 0; d < 6; d++)
    for (const k of [at + d, at - d])
      if (k > 0 && k < l.length && [i, j].every(q => !(isWall(planes[q], l[k], q) && isWall(planes[q], l[k - 1], q))))
        return (l[k] + l[k - 1]) / 2;
  return first;
}
function fillRests() {
  hidden ??= restOf(sites);
  // Older drawings have one set of lines for all layers.
  if (tiers) for (const [i, t] of tiers.list.entries()) if (i !== tiers.at) t.lines ??= copyLines(lines);
  eachOther(t => (t.hidden ??= restOf(t.sites)));
}
// The next gap between atom layers.
function beyond(line, way) {
  const l = heights(),
    i = l.findIndex(v => v > line),
    k = Math.max(1, Math.min(l.length - 1, i + way));
  return (l[k] + l[k - 1]) / 2;
}
// Which lattice a height belongs to.
function bandOf(p, l) {
  const y = dot(p, M.OUT[outward]);
  let own = 0;
  for (const { index, line } of linesOf(l)) if ((y - line) * index > 0) own = index;
  return own;
}
const eachHidden = (h, f) => h && Object.fromEntries(Object.entries(h).map(([i, m]) => [i, f(m, +i)])),
  periodOf = i => lattices().find(q => q.index === i)?.vec || part.vec;
// A drawing that was made as one: every lattice also gets what lies beyond its lines, up to the next wall. So lines can move, and no ring appears twice.
function restOf(sites) {
  const h = {},
    all = linesOf(),
    y = p => dot(p, M.OUT[outward]),
    list = [...sites.values()].map(v => v.p),
    full = new Map(),
    levels = [...new Set(list.map(y))].sort((a, b) => a - b);
  const count = (l, into) => {
    for (const p of l) if (levels.includes(y(p)) && inStripe(p)) into.set(y(p), (into.get(y(p)) || 0) + 1);
    return into;
  };
  count(FIELD, full);
  const drawn = count(list, new Map()),
    walls = levels.filter(v => drawn.get(v) > 0.7 * full.get(v));
  for (const i of [0, ...all.map(l => l.index)]) {
    const at = n => all.find(l => l.index === n)?.line,
      top = i < 0 ? at(i) : at(i + 1),
      low = i > 0 ? at(i) : at(i - 1),
      high = Math.min(Infinity, ...walls.filter(v => v > top)),
      deep = Math.max(-Infinity, ...walls.filter(v => v < low));
    h[i] = new Map([...sites].filter(([, v]) => bandOf(v.p, lines) !== i && y(v.p) < high && y(v.p) > deep).map(([k, v]) => [k, { ...v }]));
  }
  return h;
}
// The same sketches seen through other lines. Returns what shows and what is hidden. d: the lattice that becomes the first one.
function reveal(sites, rest, before, after, d = 0) {
  const shown = new Map(),
    h = {},
    put = (i, k, v) => (bandOf(v.p, after) === i ? shown : (h[i] ??= new Map())).set(k, v);
  for (const [i, m] of Object.entries(rest || {})) for (const [k, v] of m) put(i - d, k, v);
  for (const [k, v] of sites) put(bandOf(v.p, before) - d, k, v);
  return { sites: shown, hidden: h };
}
/* The first lattice is number 0, the primary one: drawn unstretched, its teeth meet edge to edge, and stripe width and crystal slices per turn count in it.
   Another one takes its place when the user chooses so (keep), or when the first one was removed from the outside (d < 0) or the inside (d > 0).
   Teeth, slant and all lines stay. With slanted teeth the ring size changes a little, because it follows the primary lattice. `first` counts these moves for undo. */
let first = 0;
const basis = () => ({ mat, first, start, width: $('width').value, steps: wanted.steps });
// Number of the lattice in another layer that is the same crystal as lattice d of the open one, or undefined.
const sameIn = (l, d, open = lines) =>
  [0, ...linesOf(l).map(o => o.index)].find(
    i => lostTo(i, l) === lostTo(d, open) && crystalOf(i, l) === crystalOf(d, open) && !(i && Math.sign(i) !== Math.sign(d))
  );
const canLead = d => allLines().every(l => sameIn(l, d) !== undefined);
function rebase(d, keep) {
  const next = lattices().find(q => q.index === d),
    lost = lostTo(d),
    was = mat,
    to = crystalOf(d),
    open = lines;
  wanted = { ...wanted, steps: Math.max(0, (wanted.steps || 0) + M.turns(M.OUT[outward], part.vec, +$('starts').value) * next.along) };
  eachOther(t => {
    const l = copyLines(lines),
      n = sameIn(l, d, open);
    renumber(l, n, true, was);
    Object.assign(t, reveal(t.sites, t.hidden, lines, l, n), { lines: l, past: [], future: [] });
  });
  $('width').max = Math.max(24, part.width - lost);
  $('width').value = part.width - lost;
  start += lost / 2; // the middle of the stripe stays where it is
  renumber(lines, d, keep, was);
  first += d;
  if (to !== mat) setMaterial(to);
}
// The same lines, counted from lattice d.
function renumber(l, d, keep, was) {
  const [near, far] = d < 0 ? ['in', 'out'] : ['out', 'in'],
    crystals = { in: l.in.map((_, k) => crystalOf(-k - 1, l)), out: l.out.map((_, k) => crystalOf(k + 1, l)) };
  let passed = was;
  for (let n = 0; n < Math.abs(d); n++) {
    l[far] = [l[near].shift(), ...l[far]];
    l.lost[far] = [l.lost[near].shift(), ...l.lost[far]];
    crystals[far] = [n ? passed : was, ...crystals[far]];
    passed = crystals[near].shift();
    l.want[near]--;
    if (keep) l.want[far]++;
  }
  l.mats = crystals;
}
// Another crystal for the first lattice only. The others keep theirs.
function setPrimary(to, was) {
  const keepRest = l => {
    const n = copyLines(l);
    for (const side of ['in', 'out']) n.mats[side] = l[side].map((_, k) => crystalOf(SIDES[side] * (k + 1), l));
    return n;
  };
  eachOther(t => (t.lines = keepRest(t.lines)));
  lines = keepRest(lines);
  setMaterial(to);
  convert(was);
  update();
}
function makePrimary(d) {
  if (!d) return;
  refit = true;
  active -= d; // the same lattice stays active under its new number
  moveLines(() => {}, { d, keep: true });
}
const copyLines = l => ({
  in: [...l.in],
  out: [...l.out],
  want: { ...l.want },
  lost: { in: [...(l.lost?.in || [])], out: [...(l.lost?.out || [])] },
  mats: { in: [...(l.mats?.in || [])], out: [...(l.mats?.out || [])] }
});
// Height of the neutral fiber of the first lattice for the present drawing and lines, and how far apart the fibers lie.
function fiberNow() {
  const { list, vec } = sort(),
    s =
      list.length &&
      M.makeSystem({
        rod: list,
        vec,
        out: M.OUT[outward],
        repeats: wanted.steps || 0,
        starts: +$('starts').value,
        patch: 'none',
        clash: 2
      });
  if (!s) return null;
  const all = M.fibers(s);
  return { main: all[0]?.height ?? s.cx - s.dR, spread: spreadOf(all, s.R0) };
}
// Puts the chosen line where it is balanced and leaves all others alone. It then shows other atoms, which moves the fibers a little, so this repeats until it rests.
function balanceLine() {
  const i = +$('lineAt').value,
    side = i < 0 ? 'in' : 'out',
    k = Math.abs(i) - 1;
  for (let n = 0; n < 8; n++) {
    const was = lines[side][k];
    moveLines(l => (l[side][k] = NaN), { fiber: fiberNow(), again: n > 0 });
    if (lines[side][k] === was) break;
  }
}
// Every change of the lines goes through here, so that nothing drawn gets lost.
function moveLines(
  change,
  {
    d = 0,
    keep = false,
    fiber = sys && !stale && sys.nested ? { main: fiberAt(0), spread: spreadOf(fibers.all) } : null,
    again = false
  } = {}
) {
  if (!isSteps() || !part) return;
  if (d && !canLead(d)) return toast('All layers share the primary lattice, and another layer does not have this one.');
  if (!again) remember(!!d);
  const before = lines;
  lines = copyLines(before);
  if (d) rebase(d, keep);
  change(lines);
  shownBy = d ? null : before;
  // After the first lattice changed, the fiber of the next one counts.
  if (d) fiber = null;
  placeLines(
    [...sites.values()].map(v => v.p).filter(p => inStripe(p) && bandOf(p, before) === d),
    fiber?.main,
    fiber?.spread
  );
  shownBy = null;
  ({ sites, hidden } = reveal(sites, hidden, before, lines, d));
  update();
}
// The gap between atom layers where the inner lattice is stretched as much as the outer one is squeezed. main: height of the neutral fiber of the first lattice.
const nearestGap = v => {
  const l = heights();
  let best = l[0];
  for (let i = 1; i < l.length; i++) {
    const c = (l[i] + l[i - 1]) / 2;
    if (Math.abs(c - v) < Math.abs(best - v)) best = c;
  }
  return best;
};
const radius = () =>
  Math.hypot(
    +$('starts').value * $('width').value * Math.hypot(...M.stripeStep(M.OUT[outward])),
    (wanted.steps || 0) * Math.hypot(...M.AXIS)
  ) /
  2 /
  Math.PI; // of the first neutral fiber, in quarters of the cell
// Where the line is balanced between the first lattice, with its neutral fiber at height main, and the next one inward (way -1) or outward (1).
const ideal = (main, way) => {
  const w = +$('width').value,
    share = fiberShare(way, w);
  return nearestGap((main / M.U - (radius() * (1 - share)) / (1 + share)) * Math.hypot(...M.OUT[outward]));
};
const middle = list => (list.length ? (list.reduce((t, p) => t + dot(p, unit(M.OUT[outward])), 0) / list.length) * M.U : 0);
let placedFor = '',
  marks = []; // where the numbers of the lattices are in the picture
// The numbers of the lattices are those of the open layer.
const inOpen = a => !sys.block || sys.layers[a.tier] === tiers.at;
let reaches = {},
  fibers = {};
// The band of a lattice between its lines, and the height of its neutral fiber.
const edgesOf = i => {
    const line = n => lattices().find(q => q.index === n),
      [top, low] = [line(i < 0 ? i : i + 1), line(i > 0 ? i : i - 1)];
    return [low ? heightOf(low) : -Infinity, top ? heightOf(top) : Infinity];
  },
  // Of an empty lattice: where it would be next to the others.
  fiberAt = i => {
    if (fibers.of !== sys) fibers = { of: sys, all: M.fibers(sys.block ? profile : sys) }; // a part with ends: as if it were endless
    return fibers.all[i]?.height ?? (fibers.all[0]?.height ?? sys.cx - sys.dR) - sys.R0 * (1 - shareOf(i)) * spreadOf(fibers.all);
  },
  // With slanted teeth the fibers lie further apart than the slices per tooth alone tell.
  spreadOf = (all, R = sys.R0) => {
    const [a, b] = [Math.min(...Object.keys(all)), Math.max(...Object.keys(all))],
      apart = shareOf(b) - shareOf(a);
    return Math.abs(apart) > 1e-3 ? Math.max(0.8, Math.min(1.8, (all[b].height - all[a].height) / (R * apart))) : 1;
  },
  shareOf = i => {
    const q = lattices().find(q => q.index === i);
    return q ? q.ratio * q.size : 1;
  },
  // From the lowest to the highest atom of a lattice, kept for the present ring.
  reachIn = i => {
    if (reaches.of !== sys) {
      reaches = { of: sys };
      for (const a of sys.atoms)
        if (a.p && inOpen(a)) {
          const o = (reaches[M.layer(a.p, part?.vec)?.index || 0] ??= [Infinity, -Infinity]),
            h = heightAt(a.p);
          o[0] = Math.min(o[0], h);
          o[1] = Math.max(o[1], h);
        }
    }
    return reaches[i];
  },
  // A fiber outside its band or beyond the last atom is only where it would be if the crystal went on. There is no material, so it is not shown.
  // 0: inside, -1: too far in, so the whole lattice is stretched, 1: too far out, so all of it is compressed.
  fiberOff = i => {
    const [low, top] = edgesOf(i),
      [first, last] = reachIn(i) || [Infinity, -Infinity],
      h = fiberAt(i);
    return h < Math.max(low, first) ? -1 : h > Math.min(top, last) ? 1 : 0;
  },
  fiberInside = i => !fiberOff(i),
  numbered = i => (i > 0 ? '+' : i < 0 ? '−' : '') + Math.abs(i),
  lineName = i => (i < 0 ? `${numbered(i + 1)} and ${numbered(i)}` : `${numbered(i)} and ${numbered(i - 1)}`);
const lattices = () => {
  const l = [];
  for (let q = part?.vec.second; q; q = q.next) l.push(q);
  return l;
};
function place() {
  // where every site is drawn, and which lattice it belongs to (null for the first)
  const s = part?.vec.second,
    all = lattices(),
    key = s ? [dir, outward, s.mid, ...all.map(q => [q.index, q.line, q.f, q.base, q.size]), trueWidth()].join() : dir;
  if (key === placedFor) return;
  placedFor = key;
  const put = placer(part?.vec);
  for (const p of [...FIELD, ...LINKS.flat()]) {
    p.two = s ? M.layer(p, part.vec) : null;
    p.g = put(p, p.two, p.f);
  }
}
// The active lattice keeps its true width in the sketch. This is how much narrower it is than the first one.
const trueWidth = () => (lattices().length ? shareOf(active) : 1),
  // A length along the ring in Å of the first lattice, as it is drawn: scaled about the middle of the stripe.
  sideways = r => {
    const mid = part?.vec.second ? part.vec.second.mid * Math.hypot(...part.step) * M.U : 0;
    return mid + (r - mid) * trueWidth();
  },
  inSketch = (r, q) => {
    const t = unit(part.step),
      o = unit(M.OUT[outward]);
    return [RIGHT, UP].map(e => sideways(r) * dot(t, e) + q * dot(o, e));
  };
// Along the ring every lattice is stretched or squeezed so that all teeth are as wide as those of the active one. Heights are those of its own crystal. Gives the place in quarters of the cell.
function placer(vec) {
  const s = vec?.second || part?.vec.second,
    k = trueWidth(),
    per = v => v / M.U,
    t = s && flat(unit(s.step)).map(per),
    o = s && flat(unit(M.OUT[outward])).map(per),
    mid = s && flat(s.step.map(v => v * s.mid)).reduce((d, v, i) => d + per(v) * t[i], 0);
  return (p, q, f = flat(p).map(per)) => {
    if (!q && (!s || k === 1)) return f;
    const more = ((q ? q.f : 1) * k - 1) * (f[0] * t[0] + f[1] * t[1] - mid),
      rise = q ? M.tall(p, q) - (f[0] * o[0] + f[1] * o[1]) : 0;
    return f.map((v, i) => v + more * t[i] + rise * o[i]);
  };
}
const ownIn = p => (p.two ? M.inFirst('C', p.two) : 'C'), // the crystal's own atom there, in the letters of the first one
  longBond = (p, q) => M.BOND[[ownIn(p), ownIn(q)].sort().join('')].r;
// Bonds across the line, repeated with every tooth. Red: stretched or squeezed by 10 % or more in the bent ring before any atom moves.
function between(g, X, look, z, dotted, repeats) {
  const s = part.vec.second,
    t = unit(part.step),
    x = unit(M.AXIS),
    W = Math.hypot(...part.vec) * M.U * z * trueWidth(),
    mid = s.mid * Math.hypot(...part.step) * M.U,
    main = sys && !stale ? sys.cx - sys.dR : null;
  const spot = p => {
    const R = sys.R0 * (p.two ? p.two.ratio : 1),
      a = (dot(p, t) * M.U - mid) / R,
      d = sys.R0 + heightAt(p) - main;
    return [d * Math.sin(a), d * Math.cos(a), dot(p, x) * M.U];
  };
  const put = placer(part.vec);
  // A bond at a green place further out goes to a site some slices further, see M.around. Such a pair is not one of LINKS.
  const pairs = LINKS.filter(([p, q]) => p.two !== q.two).flatMap(l =>
    [l, [l[1], l[0]]].flatMap(([p, q], other) => {
      if (!inStripe(p.q)) return [];
      const n = M.around(p.q, part.vec).find(n => !n.off && n.n.join() === add(q, add(p.q, p, -1)).join());
      if (!n || (other && !n.to)) return [];
      if (!n.to) return [[p, q]];
      const to = add(n.to, add(p, p.q, -1)),
        home = M.reduce(to).q;
      return [[p, Object.assign(to, { two: q.two, g: put(to, q.two), q: home, k: home.join() })]];
    })
  );
  for (const [p, q] of pairs) {
    const at = q.q || M.reduce(q).q,
      both = look(p).ring && look({ q: at, k: at.join(), g: q.g }).ring;
    const a = both && main !== null && spot(p).map((v, i) => v - spot(q)[i]),
      e = a ? Math.abs(Math.hypot(...a) / longBond(p, q) - 1) : 0;
    g.strokeStyle = both ? css(mix([75, 82, 96], RED, Math.min(1, e / 0.1))) : '#e3e6ea';
    g.lineWidth = both ? Math.max(2, 0.16 * dotted) : Math.min(1.5, 0.08 * dotted);
    for (let k = repeats ? -5 : 0; k <= (repeats ? 5 : 0); k++) {
      const [a, b] = [X(p), X(q)],
        d = [k * W * dot(t, RIGHT), -k * W * dot(t, UP)];
      g.beginPath();
      g.moveTo(a[0] + d[0], a[1] + d[1]);
      g.lineTo(b[0] + d[0], b[1] + d[1]);
      g.stroke();
    }
  }
}
// The transition line: green where the slices of both lattices line up (once for every slice lost per tooth), red where they are half a slice off or more. Dashed: neutral fiber of the second lattice.
function drawBorder(g, s, short, at) {
  const P = Math.hypot(...part.step) * M.U,
    W = P * s.w,
    mid = s.mid * P,
    y = heightOf(s),
    far = short ? W / 2 : 150 / Math.min(1, trueWidth()),
    own = M.drift(s).less;
  if (sys && !stale && fiberInside(s.index)) {
    const v = fiberAt(s.index);
    g.setLineDash([6, 5]);
    g.strokeStyle = '#0b4f8a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(...at((short ? mid : 0) - far, v));
    g.lineTo(...at((short ? mid : 0) + far, v));
    g.stroke();
    g.setLineDash([]);
  }
  g.lineWidth = 3.5;
  for (let r = -far; r < far; r += 0.5) {
    const o = r - Math.round(r / W) * W,
      turn = M.turnAt(s, (o / W) * M.drift(s).near),
      off = Number.isNaN(turn) ? 1 : Math.min(1, 2 * Math.abs((own * o) / W - turn));
    g.strokeStyle = css(off < 0.5 ? mix(GREEN, YELLOW, off * 2) : mix(YELLOW, RED, off * 2 - 1));
    g.beginPath();
    g.moveTo(...at(mid + r, y));
    g.lineTo(...at(mid + Math.min(far, r + 0.55), y));
    g.stroke();
  }
}
// Crystals that share the length of the part, but not the length of their slices.
function farApart(crystals) {
  const cells = crystals.map(c => M.MATERIALS[c].a),
    [a, b] = [Math.min(...cells), Math.max(...cells)],
    name = c => CRYSTAL[crystals[cells.indexOf(c)]];
  return b / a < 1.1
    ? ''
    : ` <b class="bad">Design limit:</b> along the extrusion a crystal slice of ${name(b)} is ${Math.round((b / a - 1) * 100)} % longer than one of ${name(a)}. Bonds across the line only bear this in very thin gears with straight teeth. ${tiers ? '' : 'Choose "the finite whole length of a single tooth" at the extrusion length to compute one, because an endless part is strained everywhere.'}`;
}
const listed = l => l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
function stepText() {
  const out = $('stepInfo'),
    s = part?.vec.second;
  if (!isSteps()) return;
  if (!s || !sys) {
    out.textContent = '';
    $('fiberBox').hidden = true;
    return;
  }
  $('fiberBox').hidden = false;
  const R = sys.R0,
    all = [...lattices(), { index: 0, lost: 0, ratio: 1 }].sort((a, b) => b.index - a.index),
    out3 = unit(M.OUT[outward]),
    gap = M.nearest(sys, rel.X),
    name = e => (e === 'H' ? 'H' : names[e]),
    shifts = lattices().map(q => Math.abs(q.along)),
    skew = Math.max(
      ...lattices().map(
        q => (((Math.abs(alongExact(part, q.index) - q.along) * Math.hypot(...M.AXIS)) / Math.hypot(...q.vec.across)) * 180) / Math.PI
      )
    );
  // Where the fiber of each lattice is, where it would be without the others, and between which lines the lattice sits.
  const rows = all.map(q => {
      const own = sys.atoms.filter(a => a.p && inOpen(a) && (M.layer(a.p, part.vec)?.index || 0) === q.index),
        fiber = fiberAt(q.index);
      return {
        i: q.index,
        n: s.w - q.lost,
        crystal: crystalOf(q.index),
        d: (R + fiber - sys.cx + sys.dR) / 5,
        way: fiberOff(q.index) < 0 ? 'stretched' : 'compressed',
        moved: own.length ? (fibers.all[q.index]?.moved ?? 0) : null
      };
    }),
    mixed = rows.some(v => v.crystal !== mat),
    away = rows.filter(v => v.moved !== null && !fiberInside(v.i)),
    signed = v => (Math.abs(v) < 0.05 ? '' : v < 0 ? '−' : '+') + Math.abs(v).toFixed(1);
  out.innerHTML =
    `<b>${listed(rows.map(v => v.n))} crystal slices per tooth, from the outside in.</b>` +
    farApart(rows.map(v => v.crystal)) +
    away
      .map(
        v =>
          ` <b class="bad">Bad design:</b> lattice ${numbered(v.i)} has no neutral fiber in its stripe, so all of it is ${v.way}. Move its lines or change the slices lost.`
      )
      .join('') +
    (rows.some(v => v.moved === null)
      ? ` Lattice ${numbered(rows.find(v => v.moved === null).i)} is empty. Draw a ring there and a pillar across the green part of the line.`
      : gap || (sys.block && sys.pieces < 2)
        ? ''
        : ' The lattices are not connected. Draw a pillar across the green part of the line.');
  $('fiberTable').innerHTML =
    `<table><tr><th>Lattice</th>${mixed ? '<th>Crystal</th>' : ''}<th>Crystal slices</th><th>Fiber ⌀</th><th>Moved by mating</th></tr>${rows.map(v => `<tr><td>${numbered(v.i)}</td>${mixed ? `<td>${CRYSTAL[v.crystal]}</td>` : ''}<td>${v.n}</td><td>${v.d.toFixed(1)} nm</td><td>${v.moved === null ? '–' : signed(v.moved) + ' Å'}</td></tr>`).join('')}</table>` +
    `<p>Alone, the fiber of a lattice runs through the middle of its atoms. Mated lattices keep a fixed distance between their fibers: ${mixed ? 'the difference in length of all their crystal slices around the ring / 2π' : 'teeth × slices lost × slice width / 2π'}, and more with slanted teeth. The stack then settles where all pulls cancel, and each fiber moves by the amount in the last column (+ is outward). Near 0 everywhere means that the lattices fit together. The sketch shows a fiber only inside the stripe of its lattice.</p>` +
    (sys.N
      ? `<p>The teeth are slanted, so the other lattice${shifts.length > 1 ? 's shift' : ' shifts'} by ${shifts.length > 1 ? listed(shifts) : shifts[0]} crystal slice${shifts.length === 1 && shifts[0] === 1 ? '' : 's'} along the rod per tooth. ${skew < 0.5 ? 'That fits well' : `What does not fit skews ${shifts.length > 1 ? 'them by up to' : 'it by'} ${skew.toFixed(1)}°`}.</p>`
      : '') +
    (gap ? `<p>Closest atoms of different rings after relaxing: ${gap.d.toFixed(1)} Å, ${name(gap.a)} and ${name(gap.b)}.</p>` : '');
}
function showLines() {
  if (!isSteps()) return;
  const all = linesOf().sort((a, b) => b.index - a.index),
    now = $('lineAt').value;
  $('lineAt').innerHTML = all.map(l => `<option value="${l.index}">${lineName(l.index)}</option>`).join('');
  if (all.length) $('lineAt').value = all.some(l => l.index == now) ? now : all[0].index;
  $('lineRow').hidden = !all.length;
  // The primary lattice can be chosen as soon as there are several.
  $('primaryRow').hidden = !all.length;
  $('primaryName').textContent =
    (sys?.block ? plan?.repeats : sys?.N) && Math.abs(+$('starts').value) > 1
      ? 'One start long teeth meet edge to edge in the lattice with'
      : 'Primary lattice, number 0';
  $('primary').innerHTML = [...lattices().filter(q => canLead(q.index)), { index: 0, lost: 0 }]
    .sort((a, b) => b.index - a.index)
    .map(q => `<option value="${q.index}">${part.width - q.lost} crystal slices per tooth (${numbered(q.index)})</option>`)
    .join('');
  $('primary').value = 0;
  const chosen = +$('lineAt').value;
  if (all.length) {
    const now = lines.lost[chosen < 0 ? 'in' : 'out'][Math.abs(chosen) - 1],
      differ = crystalOf(chosen) !== crystalOf(chosen - Math.sign(chosen));
    // Without a loss or with a gain the fibers only come apart if the crystals differ.
    $('lost').innerHTML = Array.from({ length: 19 }, (_, i) => 6 - i)
      .filter(n => n > 0 || differ || n === now)
      .map(n => `<option value="${n}">${n < 0 ? `−${-n} (gained)` : n}</option>`)
      .reverse()
      .join('');
    $('lost').value = now;
  }
  showCrystals();
  showElements();
  $('crystals').innerHTML = [...all.map(l => l.index), 0]
    .sort((a, b) => b - a)
    .map(
      i =>
        `<label>${numbered(i)} <select data-crystal="${i}" aria-label="Crystal of lattice ${numbered(i)}">${Object.entries(CRYSTAL)
          .map(
            ([c, name]) => `<option value="${c}"${c === crystalOf(i) ? ' selected' : ''}>${name[0].toUpperCase() + name.slice(1)}</option>`
          )
          .join('')}</select></label>`
    )
    .join(' ');
  $('lost').parentElement.hidden = !all.length;
  const { want, lost } = lines,
    inmost =
      +$('width').value - lostTo(-want.in) - (lost.in[want.in] ?? ([lost.in[want.in - 1], lost.in[0], lost.out[0]].find(v => v > 0) || 1)),
    narrow = inmost < 3,
    full = all.length > 6;
  document.querySelectorAll('[data-line]').forEach(b => {
    b.disabled = b.dataset.more > 0 ? full || (b.dataset.line < 0 && narrow) : !all.length;
  });
  $('lineWhy').textContent = full
    ? 'Eight lattices are the most.'
    : narrow
      ? `Inside there is no room for another line. The next lattice would have ${Math.max(0, inmost)} crystal slice${inmost === 1 ? '' : 's'} per tooth, and it needs three. Fewer lost slices or a wider stripe make room.`
      : '';
}
function fitSketch() {
  // whole stripe, or everything drawn
  let box = [...sites.values()]
    .filter(v => own(v.p.join()))
    .map(v => v.p)
    .filter(p => !part || kept.has(p.join()))
    .map(p => {
      const f = FIELD.find(q => q.k === p.join());
      return f ? f.g.map(v => v * M.U) : flat(p);
    });
  if (part) {
    const P = Math.hypot(...part.step) * M.U;
    for (const k of [part.start, part.start + part.width]) box.push(inSketch(k * P, 0));
  }
  for (const s of lattices()) {
    const o = unit(M.OUT[outward]),
      y = heightOf(s) + s.side * 4 * size();
    box.push([y * dot(o, RIGHT), y * dot(o, UP)]);
  }
  if (!box.length)
    box = [
      [-7, 0],
      [7, 0]
    ];
  const [a, b] = [0, 1].map(i => [Math.min(...box.map(p => p[i])), Math.max(...box.map(p => p[i]))]);
  pan = [(a[0] + a[1]) / 2, (b[0] + b[1]) / 2];
  view = Math.max(6, Math.min(180 * size(), Math.hypot(a[1] - a[0], b[1] - b[0]) / 2 + 2));
  sketchSoon();
}
const TOOLS = ['pen', 'rub', 'flip', 'hand'],
  mode = () => TOOLS.find(i => $(i).getAttribute('aria-pressed') === 'true');
let element = 'C',
  active = 0, // the lattice drawn at its true width, whose crystal the element buttons show
  touched = new Set(); // flip changes each site once per stroke: empty or another element becomes the chosen one, the chosen one becomes empty
const put = f => {
  if (part && mouse?.[2] === 'tiled') f = column(f).split(',').map(Number); // a repeat stands for its site in the stripe
  const k = f.join(),
    el = element,
    paint = () => {
      if (allowed(f, el)) sites.set(k, { p: f, el });
    };
  if (!rubbing && !fitsActive(f)) return; // the other crystal has its own buttons
  if (rubbing) sites.delete(k);
  else if (mode() === 'pen') paint();
  else if (!touched.has(k)) {
    touched.add(k);
    if (own(k)?.el === el) sites.delete(k);
    else paint();
  }
};
// Lattice of a place, and whether the element buttons are those of its crystal.
const latticeAt = p => (part?.vec ? M.layer(p, part.vec)?.index || 0 : 0),
  fitsActive = p => crystalOf(latticeAt(p)) === crystalOf(active);
// O takes two bonds and N at most three. Other places are refused. Along [1 1 1] one atom of the pair may fit and the other not.
function allowed(p, el) {
  const most = { C: 4, X: 4, Y: 4, N: 3, M: 3, V: 3, O: 2, Q: 2, W: 2 }[el],
    n = links(p);
  if (n <= most) return true;
  const twin =
    dir === '111' &&
    M.neighbours(p)
      .map(q => M.reduce(q).q)
      .find(q => Math.hypot(...flat(q).map((v, i) => v - flat(p)[i])) < 0.01);
  if (!twin || links(twin) > most)
    toast(
      `${names[realEl({ p, el })]} does not fit here. It takes ${most === 2 ? 'two' : 'at most three'} bonds, and this place has ${n}.`
    );
  return false;
}
let toasting = 0;
function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toasting);
  toasting = setTimeout(() => (t.hidden = true), 3500);
}
// A step to undo also knows where the lines were and what they hid.
// others: also the other layers, which only a change of crystal or of the primary lattice touches.
const snapshot = others =>
  Object.assign(new Map(sites), {
    hold: {
      lines,
      hidden,
      base: basis(),
      others: others && tiers?.list.map(t => ({ t, sites: t.sites, lines: t.lines, hidden: t.hidden }))
    }
  });
const remember = others => {
  past.push(snapshot(others));
  if (past.length > 100) past.shift();
  future = [];
};
const step = (from, to) => {
  if (from.length) {
    to.push(snapshot(from.at(-1).hold?.others));
    sites = from.pop();
    const { base: then, others } = sites.hold || {};
    if (then && then.mat !== mat) {
      const was = crystalsNow(),
        own = sites;
      setMaterial(then.mat);
      convert(was); // for layers that are newer than this step
      sites = own;
      refit = true;
    }
    for (const { t, sites, lines, hidden } of others || [])
      if (tiers?.list.includes(t) && t !== tiers.list[tiers.at]) Object.assign(t, { sites, lines, hidden });
    if (sites.hold && isSteps()) {
      const { base } = sites.hold;
      ({ lines, hidden } = sites.hold);
      if (base.first !== first) {
        ({ first, start } = base);
        $('width').max = Math.max(24, base.width);
        $('width').value = base.width;
        wanted = { ...wanted, steps: base.steps };
      }
    }
    changed();
  }
};
/* Two fingers on a 3D view or a sketch: moving them together pans, spreading them zooms. act gets the way of their middle in pixels, the factor of their distance and where their middle is.
   Gives a function that tells whether two fingers are down. */
function twoFingers(c, act) {
  const at = new Map(),
    middle = () => {
      const [a, b] = [...at.values()];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) || 1];
    };
  c.addEventListener('pointerdown', e => e.pointerType === 'touch' && at.set(e.pointerId, [e.clientX, e.clientY]));
  c.addEventListener('pointermove', e => {
    if (!at.has(e.pointerId)) return;
    const was = at.size === 2 && middle();
    at.set(e.pointerId, [e.clientX, e.clientY]);
    if (!was) return;
    const now = middle();
    act(now[0] - was[0], now[1] - was[1], now[2] / was[2], now);
  });
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, e => at.delete(e.pointerId));
  // Otherwise the browser would scroll the page.
  for (const t of ['touchstart', 'touchmove']) c.addEventListener(t, e => e.touches.length > 1 && e.preventDefault(), { passive: false });
  return () => at.size > 1;
}
for (const c of [$('sketch'), $('tiled')]) {
  let last = null,
    dragging = null,
    later = []; // what could be redone before the stroke
  const two = twoFingers(c, (dx, dy, k, [x, y]) => {
    const b = c.getBoundingClientRect();
    movePan(-dx * perPixel(), dy * perPixel());
    zoomSketch(1 / k, [x - b.left, y - b.top]);
  });
  const erase = () => mode() === 'rub',
    scrolls = e => e.pointerType === 'touch' && freeView !== c; // see tapFirst
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => {
    if (two()) {
      // The first finger has already drawn something: take it back.
      if (last) {
        sites = past.pop();
        future = later;
      }
      last = dragging = mouse = null;
      return sketch();
    }
    if (scrolls(e)) return;
    c.setPointerCapture(e.pointerId);
    if (mode() === 'hand' || e.button > 0 || e.shiftKey) {
      e.preventDefault();
      dragging = spot(e);
      return;
    }
    $('toast').hidden = true;
    const [x, y] = spot(e),
      mark = c.id === 'sketch' && lattices().length && marks.find(m => Math.hypot(m.x - x, m.y - y) < 13);
    if (mark) return activate(mark.i);
    // A click into another crystal first switches to it.
    const there = placeUnder(spot(e));
    if (!erase() && !fitsActive(there)) {
      activate(latticeAt(there));
      return toast(`Now drawing in lattice ${numbered(active)}, ${CRYSTAL[crystalOf(active)]}.`);
    }
    later = future;
    remember();
    touched = new Set();
    rubbing = erase();
    mouse = last = spot(e);
    stroke(last, last);
    sketch();
  });
  c.addEventListener('pointermove', e => {
    if (scrolls(e) || (e.pointerType === 'touch' && !last && !dragging)) return;
    mouse = spot(e);
    if (dragging) {
      const k = perPixel();
      movePan((dragging[0] - mouse[0]) * k, (mouse[1] - dragging[1]) * k);
      dragging = mouse;
      return;
    }
    if (last) {
      stroke(last, mouse);
      last = mouse;
    } else rubbing = erase();
    sketchSoon();
  });
  c.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      zoomSketch(Math.exp(e.deltaY * 0.0015), spot(e));
    },
    { passive: false }
  );
  c.addEventListener('pointerleave', () => {
    mouse = null;
    sketch();
  });
  for (const t of ['pointerup', 'pointercancel'])
    c.addEventListener(t, e => {
      dragging = null;
      if (last) {
        last = null;
        if (e.pointerType === 'touch') mouse = null;
        changed();
      }
    });
}
{
  for (const on of TOOLS)
    $(on).onclick = () => {
      for (const id of ['sketch', 'tiled']) $(id).style.cursor = on === 'hand' ? 'grab' : 'none';
      for (const i of TOOLS) $(i).setAttribute('aria-pressed', i === on);
    };
  $('activeRow').onclick = e => {
    const b = e.target.closest('[data-active]');
    if (b) activate(+b.dataset.active);
  };
  $('elements').onclick = e => {
    const b = e.target.closest('[data-el]');
    if (!b) return;
    element = b.dataset.el;
    for (const o of $('elements').children) o.setAttribute('aria-pressed', o === b);
    if (['rub', 'hand'].includes(mode())) $('flip').click();
  };
  $('left').onclick = () => {
    start--;
    update();
  };
  $('right').onclick = () => {
    start++;
    update();
  };
  const shiftLine = way =>
    moveLines(l => {
      const i = +$('lineAt').value,
        side = i < 0 ? 'in' : 'out',
        k = Math.abs(i) - 1,
        to = beyond(l[side][k], way);
      // Lines keep their order, with at least one atom layer between them.
      if (!linesOf(l).some(o => o.index !== i && (o.line - l[side][k]) * way > 0 && (o.line - to) * way <= 0)) l[side][k] = to;
    });
  $('lineUp').onclick = () => shiftLine(1);
  $('lineDown').onclick = () => shiftLine(-1);
  $('lineMid').onclick = balanceLine;
  $('lost').onchange = () => {
    const i = +$('lineAt').value;
    moveLines(l => (l.lost[i < 0 ? 'in' : 'out'][Math.abs(i) - 1] = +$('lost').value));
  };
  // Another crystal for one stripe. The other lines stay where they are.
  $('crystals').onchange = e => {
    const i = +e.target.dataset.crystal,
      to = e.target.value,
      was = crystalsNow();
    if (i) {
      remember(true);
      moveLines(
        l => {
          l.mats[i < 0 ? 'in' : 'out'][Math.abs(i) - 1] = to;
          convert(was);
        },
        { again: true }
      );
    } else {
      remember(true);
      setPrimary(to, was);
    }
    sayTurned('turnedOne');
    refit = true;
    legend();
  };
  $('lineAt').onchange = () => {
    showLines();
    activate(+$('lineAt').value); // the lattice beyond that line
  };
  $('stepRow').addEventListener('click', e => {
    const b = e.target.closest('[data-line]');
    if (!b) return;
    const side = b.dataset.line < 0 ? 'in' : 'out';
    // Without a line on that side, the first lattice itself is the outermost or innermost one.
    if (b.dataset.more < 0 && !lines.want[side]) moveLines(() => {}, { d: side === 'in' ? 1 : -1 });
    else moveLines(l => (l.want[side] += +b.dataset.more));
    refit = true;
  });
  $('apply').onclick = () => update();
  $('live').onclick = () => setInstant(!instant);
  $('undo').onclick = () => step(past, future);
  $('redo').onclick = () => step(future, past);
  $('clear').onclick = () => {
    remember();
    sites = new Map();
    hidden = isSteps() ? {} : null;
    changed();
  };
  document.querySelectorAll('[data-mat]').forEach(
    b =>
      (b.onclick = () => {
        if (b.dataset.mat !== mat || !$('mixed').hidden) {
          const was = crystalsNow();
          remember(true);
          const plainLines = l => l && { ...copyLines(l), mats: { in: [], out: [] } }; // the whole part
          if (isSteps()) {
            eachOther(t => (t.lines = plainLines(t.lines)));
            lines = plainLines(lines);
          }
          lent = null;
          setMaterial(b.dataset.mat);
          convert(was);
          sayTurned('turned');
          refit = true;
          update();
          legend();
        }
      })
  );
  document.querySelectorAll('[data-cell]').forEach(
    b =>
      (b.onclick = () => {
        const [w, d] = b.dataset.cell.split(' '); // the drawing cannot be taken along into another rod direction
        if (d !== dir) {
          go(d, w);
          update();
        } else if (w !== lastWrap) {
          $('wrap').value = w;
          $('wrap').dispatchEvent(new Event('input'));
        }
      })
  );
  $('less').onclick = () => zoomSketch(1.3);
  $('more').onclick = () => zoomSketch(1 / 1.3);
  $('fit').onclick = fitSketch;
  $('draw').addEventListener('click', e => {
    const b = e.target.closest('[data-out]');
    if (b) face(+b.dataset.out);
  });
}
$('tileBox').addEventListener('toggle', sketch);
