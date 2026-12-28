'use strict';
// The sketch: painting, zoom, stripes and transition lines.
const layer = p => ((Math.round((p[0] + p[1] + p[2] - 3 * M.sublattice(p)) / 4) % 3) + 3) % 3; // 0, 1, 2 = A, B, C
let sketchQueued = false;
const sketchSoon = () => {
  if (!sketchQueued) {
    sketchQueued = true;
    requestAnimationFrame(() => {
      sketchQueued = false;
      sketch();
    });
  }
};
// Left window: the own drawing, with everything outside the stripe kept but greyed out. Right window: the stripe and its repeats.
const sketch = () => {
  sketchTo('sketch', false);
  if (part) sketchTo('tiled', true);
};
function sketchTo(id, repeats) {
  const [g, w, h] = context($(id)),
    R = Math.min(w, h) / 2;
  if (!w) return;
  if (!repeats) $('draw').style.setProperty('--r', R - 22 + 'px');
  const z = (R - 46) / view,
    dotted = z * size(),
    X = p => [w / 2 + (p.g[0] * M.U - pan[0]) * z, h / 2 - (p.g[1] * M.U - pan[1]) * z],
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
  g.arc(w / 2, h / 2, R - 42, 0, 7);
  g.fillStyle = '#fff';
  g.fill();
  g.clip();
  const inside = p => !part || inStripe(p);
  if (part) {
    // the stripe stays white, the rest is greyed out
    const u = unit(M.OUT[outward]),
      t = unit(part.step),
      P = Math.hypot(...part.step) * M.U,
      a = part.start * P - 0.3,
      b = a + part.width * P,
      at = (r, q) => [w / 2 + (r * dot(t, RIGHT) + q * dot(u, RIGHT) - pan[0]) * z, h / 2 - (r * dot(t, UP) + q * dot(u, UP) - pan[1]) * z];
    g.fillStyle = repeats ? '#f3f5f8' : '#e4e7eb';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.beginPath();
    for (const c of [at(a, -150), at(b, -150), at(b, 150), at(a, 150)]) g.lineTo(...c);
    g.fill();
    for (const e of [a, b]) edges.push([at(e, -150), at(e, 150)]);
    for (const [i, s] of lattices().entries()) {
      const y = heightOf(s),
        end = 150 * s.side;
      for (const [lo, hi, ink] of i % 2
        ? [
            [-150, 150, '#e4e7eb'],
            [a, b, '#fff']
          ]
        : [
            [-150, 150, '#fbeee2'],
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
  if (stale) for (const k of kept) el.set(k, own(k).el);
  else if (sys)
    for (const a of sys.atoms)
      if (a.p) {
        const k = column(a.p);
        if (!el.has(k) || a.el !== 'C') el.set(k, a.el);
      }
  if (!sys && !stale) for (const k of kept) el.set(k, 'C'); // too many atoms to compute, but the drawing itself is fine
  // What every visible site shows: here = inside the stripe, e = element in the ring or one of its repeats, v = own drawing.
  const seen = new Map(),
    look = p => {
      const { q, k } = p;
      let o = seen.get(k);
      if (!o) {
        const here = inside(q);
        const mine = own(k);
        seen.set(
          k,
          (o = {
            here: here || repeats,
            v: here || !repeats ? mine : null,
            ring: here || repeats ? el.get(here ? k : column(q)) : mine?.el
          })
        );
      }
      return o;
    };
  const visible = q => Math.hypot(q[0] - w / 2, q[1] - h / 2) < R;
  for (const pass of [0, 1])
    for (const [a, b] of LINKS) {
      if (a.two !== b.two) continue;
      const p = X(a),
        q = X(b);
      if (!visible(p)) continue;
      const c = look(a),
        d = look(b),
        both = !!(c.ring && d.ring),
        drawn = !!(c.here && d.here && c.v && d.v);
      if ((both || drawn) !== !!pass) continue;
      g.strokeStyle = both ? (c.here || d.here ? '#4b5260' : '#a9b0ba') : drawn ? '#b5bbc4' : c.here && d.here ? '#e3e6ea' : '#d6dade';
      g.lineWidth = both || drawn ? Math.max(1.5, 0.16 * dotted) : Math.min(1.5, 0.08 * dotted);
      g.beginPath();
      g.moveTo(...p);
      g.lineTo(...q);
      g.stroke();
    }
  if (two) between(g, X, look, z, dotted, repeats);
  // Dots, later kinds on top: empty, carbon, N or O, then loose atoms and the own drawing outside the stripe.
  const dots = [[], [], [], []],
    full = new Map(),
    spotOf = ([x, y]) => Math.round(x * 4) + ',' + Math.round(y * 4),
    chain = new Set(sys && !stale ? [...sys.chain].map(i => column(sys.atoms[i].p)) : []);
  for (const p of FIELD) {
    const at = X(p);
    if (!visible(at)) continue;
    const o = look(p);
    if (o.ring) {
      const k = spotOf(at);
      if (!full.has(k)) full.set(k, []);
      full.get(k).push(o.ring);
    }
    dots[o.v && !o.ring ? 3 : o.ring ? (o.ring === 'C' ? 1 : 2) : 0].push([p, at, o]);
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
      (ring || lone ? [0.38, 0.33, 0.28][l] : dir === '111' ? [0.28, 0.2, 0.12][l] : 0.2) * dotted * (p.two ? p.two.f : 1),
      halves ? Math.PI * (upper ? -0.5 : 0.5) : 0,
      halves ? Math.PI * (upper ? 0.5 : 1.5) : 7
    );
    if (lone && floating.has(p.join())) {
      g.fillStyle = '#cfe8dc';
      g.fill();
      g.strokeStyle = '#2a7f5f';
      g.lineWidth = 2;
      g.stroke();
      continue;
    }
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
    if (ring && here && !stale && ring !== own(repeats ? column(p) : p.join())?.el) {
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
  if (sys) {
    // neutral fiber of the last computed ring: a line across the outward direction
    const u = sys.F.u,
      d = sys.cx - sys.dR,
      c = [d * dot(u, RIGHT), d * dot(u, UP)],
      t = [-dot(u, UP), dot(u, RIGHT)];
    g.setLineDash([6, 5]);
    g.strokeStyle = '#0b4f8a';
    g.lineWidth = 1.5;
    g.beginPath();
    for (const q of [-150, 150])
      g[q < 0 ? 'moveTo' : 'lineTo'](w / 2 + (c[0] + q * t[0] - pan[0]) * z, h / 2 - (c[1] + q * t[1] - pan[1]) * z);
    g.stroke();
    g.setLineDash([]);
  }
  for (const s of lattices())
    drawBorder(g, s, (r, q) => {
      const t = unit(part.step),
        o = unit(M.OUT[outward]);
      return [w / 2 + (r * dot(t, RIGHT) + q * dot(o, RIGHT) - pan[0]) * z, h / 2 - (r * dot(t, UP) + q * dot(o, UP) - pan[1]) * z];
    });
  g.strokeStyle = '#0b4f8a';
  g.lineWidth = 2;
  for (const [p, q] of edges) {
    g.beginPath();
    g.moveTo(...p);
    g.lineTo(...q);
    g.stroke();
  } // stripe borders on top of everything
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
const perPixel = () => {
  const c = $('sketch');
  return view / (Math.min(c.clientWidth, c.clientHeight) / 2 - 46);
};
function zoomSketch(f, at) {
  // keeps the point under the cursor in place
  const c = $('sketch'),
    old = perPixel(),
    d = at ? [at[0] - c.clientWidth / 2, c.clientHeight / 2 - at[1]] : [0, 0];
  view = Math.max(4, Math.min(45 * size(), view * f));
  const k = perPixel();
  movePan(d[0] * (old - k), d[1] * (old - k));
}
const movePan = (x, y) => {
  pan = [pan[0] + x, pan[1] + y].map(v => Math.max(-40, Math.min(40, v)));
  sketchSoon();
};
/* Two lattices (step dislocations). Beyond the transition line sits a second lattice with `lost` slices per tooth less (inward) or more (outward) and the same number of
   teeth, so its neutral fiber has the radius R · ratio. In the sketch angles are drawn as lengths. The second lattice therefore appears scaled by f = 1 / ratio about the
   point where the line meets the middle of the stripe. There both are one crystal. The line stays where it is until it is moved with its buttons. */
const slicesLost = () => ($('side').value === 'out' ? -1 : 1) * +$('lost').value,
  heightOf = s => (s.y / Math.hypot(...M.OUT[outward])) * M.U;
// Slanted teeth: whole repeats by which the second lattice shifts along the rod per tooth, and the exact value that would fit without skew. More than 3 is not possible here.
const stacked = () => +$('stack').value,
  alongExact = (s, i = 1) =>
    M.alongFor((s.width - i * slicesLost()) / s.width, wanted.steps || 0, M.turns(M.OUT[outward], s.vec, +$('starts').value)),
  alongNow = (s, i) => Math.max(-3, Math.min(3, Math.round(alongExact(s, i)))) || 0;
const heights = () => [...new Set(FIELD.map(p => dot(p, M.OUT[outward])))].sort((a, b) => a - b);
function second(s) {
  // bonds cross the line where the slices are less than a quarter apart
  const out = M.OUT[outward],
    way = $('side').value === 'out' ? 1 : -1;
  if (s.width - slicesLost() < 2) $('lost').value = 1;
  const m = slicesLost(),
    w = s.width;
  while (stacked() > 2 && w - m * (stacked() - 1) < 3) $('stack').value = stacked() - 1; // the innermost ring keeps three slices per tooth
  // Every further line lies one ring distance beyond the last one.
  const far = ((radius() * Math.abs(m)) / w) * Math.hypot(...out),
    more = Array.from({ length: stacked() - 2 }, (_, i) => ({
      line: nearestGap(border + way * (i + 1) * far),
      lost: (i + 2) * m,
      along: alongNow(s, i + 2)
    }));
  M.withSecond(s.vec, s.step, out, { line: border, side: way, lost: m, reach: w / 4 / Math.abs(m), along: alongNow(s, 1), more });
  for (let q = s.vec.second, y = border, last = null; q; last = q, q = q.next) {
    q.f = 1 / q.ratio;
    if (last) y += last.f * (q.line - last.line);
    q.y = y;
  } // y: height of the line in the sketch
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
const ideal = main => {
  const w = +$('width').value,
    m = Math.min(slicesLost(), w - 2),
    R = radius();
  return nearestGap((main / M.U - (R * m) / (2 * w - m)) * Math.hypot(...M.OUT[outward]));
};
const balance = list => ideal(list.length ? (list.reduce((t, p) => t + dot(p, unit(M.OUT[outward])), 0) / list.length) * M.U : 0);
let placedFor = '';
const lattices = () => {
  const l = [];
  for (let q = part?.vec.second; q; q = q.next) l.push(q);
  return l;
};
function place() {
  // where every site is drawn, and which lattice it belongs to (null for the first)
  const s = part?.vec.second,
    all = lattices(),
    key = s ? [dir, outward, s.mid, s.side, ...all.map(q => [q.line, q.f])].join() : dir;
  if (key === placedFor) return;
  placedFor = key;
  const o = M.OUT[outward],
    at = (q, y) => flat([0, 1, 2].map(i => s.step[i] * s.mid + (o[i] * y) / dot(o, o))).map(v => v / M.U);
  for (const q of all) {
    q.from = at(q, q.line);
    q.to = at(q, q.y);
  }
  for (const p of [...FIELD, ...LINKS.flat()]) {
    const q = (p.two = s ? M.layer(p, part.vec) : null);
    p.g = q ? p.f.map((v, i) => q.to[i] + q.f * (v - q.from[i])) : p.f;
  }
}
// Bonds across the line, repeated with every tooth. Red: stretched or squeezed by 10 % or more in the bent ring before any atom moves.
function between(g, X, look, z, dotted, repeats) {
  const s = part.vec.second,
    t = unit(part.step),
    u = unit(M.OUT[outward]),
    x = unit(M.AXIS),
    W = Math.hypot(...part.vec) * M.U * z,
    mid = s.mid * Math.hypot(...part.step) * M.U,
    main = sys && !stale ? sys.cx - sys.dR : null;
  const spot = p => {
    const R = sys.R0 * (p.two ? p.two.ratio : 1),
      a = (dot(p, t) * M.U - mid) / R,
      d = sys.R0 + dot(p, u) * M.U - main;
    return [d * Math.sin(a), d * Math.cos(a), dot(p, x) * M.U];
  };
  for (const [p, q] of LINKS)
    if (p.two !== q.two) {
      const n = M.around(p.q, part.vec).find(n => !n.off && n.n.join() === add(q, add(p.q, p, -1)).join());
      if (!n || !inStripe(p.q)) continue;
      const both = look(p).ring && look({ q: M.reduce(q).q, k: M.reduce(q).q.join() }).ring;
      const a = both && main !== null && spot(p).map((v, i) => v - spot(q)[i]),
        e = a ? Math.abs(Math.hypot(...a) / M.BOND.CC.r - 1) : 0;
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
// The transition line: green where the slices of both lattices line up, red where they are half a slice off or more. Dashed: neutral fiber of the second lattice.
function drawBorder(g, s, at) {
  const P = Math.hypot(...part.step) * M.U,
    W = P * s.w,
    mid = s.mid * P,
    y = heightOf(s),
    far = 150,
    own = s.lost - (s.index > 1 ? lattices()[s.index - 2].lost : 0);
  if (sys && !stale) {
    const v = y + s.f * (sys.cx - sys.dR - sys.R0 * (1 - s.ratio) - (s.line / Math.hypot(...M.OUT[outward])) * M.U);
    g.setLineDash([6, 5]);
    g.strokeStyle = '#0b4f8a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(...at(-far, v));
    g.lineTo(...at(far, v));
    g.stroke();
    g.setLineDash([]);
  }
  g.lineWidth = 3.5;
  for (let r = -far; r < far; r += 0.5) {
    const o = r - Math.round(r / W) * W,
      off = Math.min(1, 2 * Math.abs((own * o) / W));
    g.strokeStyle = css(off < 0.5 ? mix(GREEN, YELLOW, off * 2) : mix(YELLOW, RED, off * 2 - 1));
    g.beginPath();
    g.moveTo(...at(mid + r, y));
    g.lineTo(...at(mid + r + 0.55, y));
    g.stroke();
  }
}
const listed = l => l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
function stepText() {
  const out = $('stepInfo'),
    s = part?.vec.second;
  if (!isSteps()) return;
  if (!s || !sys) {
    out.textContent = '';
    return;
  }
  const R = sys.R0,
    D = Math.abs(R * (1 - s.ratio)),
    best = ideal(sys.cx - sys.dR),
    off = ((best - s.line) / Math.hypot(...M.OUT[outward])) * M.U,
    gap = M.nearest(sys, rel.X),
    name = e => (e === 'H' ? 'H' : names[e]);
  const skew = (((Math.abs(alongExact(part) - s.along) * Math.hypot(...M.AXIS)) / Math.hypot(...s.vec.across)) * 180) / Math.PI;
  out.innerHTML =
    `<b>${listed([s.w, ...lattices().map(q => q.w - q.lost)])} slices per tooth.</b> The neutral fibers are ${D.toFixed(1)} Å apart, ⌀ ${listed([1, ...lattices().map(q => q.ratio)].map(q => ((R * q) / 5).toFixed(1)))} nm. At a balanced line, lattice that spans the whole tooth is strained by ${((100 * Math.abs(s.lost)) / (2 * s.w - s.lost)).toFixed(1)} %. ` +
    (sys.N
      ? `The teeth are slanted, so the second lattice also shifts by ${Math.abs(s.along)} repeat${Math.abs(s.along) === 1 ? '' : 's'} along the rod per tooth. ${skew < 0.5 ? 'That fits well' : `It stays skewed by ${skew.toFixed(1)}°`}. `
      : '') +
    (off ? `For balance the line would sit ${Math.abs(off).toFixed(1)} Å further ${off > 0 ? 'out' : 'in'}. ` : '') +
    (gap
      ? `Closest atoms of different rings after relaxing: ${gap.d.toFixed(1)} Å, ${name(gap.a)} and ${name(gap.b)}.`
      : 'A lattice is empty or not connected. Draw a pillar across the green part of the line.');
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
    const t = unit(part.step),
      P = Math.hypot(...part.step) * M.U;
    for (const k of [part.start, part.start + part.width]) box.push([k * P * dot(t, RIGHT), k * P * dot(t, UP)]);
  }
  if (!box.length)
    box = [
      [-7, 0],
      [7, 0]
    ];
  const [a, b] = [0, 1].map(i => [Math.min(...box.map(p => p[i])), Math.max(...box.map(p => p[i]))]);
  pan = [(a[0] + a[1]) / 2, (b[0] + b[1]) / 2];
  view = Math.max(6, Math.min(45 * size(), Math.hypot(a[1] - a[0], b[1] - b[0]) / 2 + 2));
  sketchSoon();
}
const TOOLS = ['pen', 'rub', 'flip', 'hand'],
  mode = () => TOOLS.find(i => $(i).getAttribute('aria-pressed') === 'true');
let element = 'C',
  touched = new Set(); // flip changes each site once per stroke: empty or another element becomes the chosen one, the chosen one becomes empty
const put = f => {
  if (part && mouse?.[2] === 'tiled') f = column(f).split(',').map(Number); // a repeat stands for its site in the stripe
  const k = f.join(),
    el = element,
    paint = () => {
      if (allowed(f, el)) sites.set(k, { p: f, el });
    };
  if (rubbing) sites.delete(k);
  else if (mode() === 'pen') paint();
  else if (!touched.has(k)) {
    touched.add(k);
    if (own(k)?.el === el) sites.delete(k);
    else paint();
  }
};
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
    toast(`${names[el]} does not fit here. It takes ${most === 2 ? 'two' : 'at most three'} bonds, and this place has ${n}.`);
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
const remember = () => {
  past.push(new Map(sites));
  if (past.length > 100) past.shift();
  future = [];
};
const step = (from, to) => {
  if (from.length) {
    to.push(new Map(sites));
    sites = from.pop();
    changed();
  }
};
for (const c of [$('sketch'), $('tiled')]) {
  let last = null,
    dragging = null;
  const erase = () => mode() === 'rub';
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => {
    c.setPointerCapture(e.pointerId);
    if (mode() === 'hand' || e.button > 0 || e.shiftKey) {
      e.preventDefault();
      dragging = spot(e);
      return;
    }
    remember();
    $('toast').hidden = true;
    touched = new Set();
    rubbing = erase();
    mouse = last = spot(e);
    stroke(last, last);
    sketch();
  });
  c.addEventListener('pointermove', e => {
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
  const shiftLine = way => {
    const l = heights(),
      i = l.findIndex(v => v > border),
      k = Math.max(1, Math.min(l.length - 1, i + way));
    border = (l[k] + l[k - 1]) / 2;
    update();
  };
  $('lineUp').onclick = () => shiftLine(1);
  $('lineDown').onclick = () => shiftLine(-1);
  $('lineMid').onclick = () => {
    border = sys ? ideal(sys.cx - sys.dR) : null;
    update();
  };
  $('side').addEventListener('input', () => {
    border = null;
  });
  $('apply').onclick = () => update();
  $('live').onclick = () => setInstant(!instant);
  $('undo').onclick = () => step(past, future);
  $('redo').onclick = () => step(future, past);
  $('clear').onclick = () => {
    remember();
    sites = new Map();
    changed();
  };
  $('preset').onchange = e => {
    const k = e.target.value;
    if (k) {
      load(k);
      e.target.value = '';
      update();
    }
  };
  document.querySelectorAll('[data-mat]').forEach(
    b =>
      (b.onclick = () => {
        if (b.dataset.mat !== mat) {
          setMaterial(b.dataset.mat);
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
