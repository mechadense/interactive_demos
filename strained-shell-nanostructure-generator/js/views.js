'use strict';
// Texts below the pictures, camera, 3D pictures and colour scales.
// How much the straight version changes its size: along the rod, and across it from stripe to stripe.
// On everything that shows lifetimes in large, because pictures of it may be passed on without the red warning.
const WRONG = ' (values mostly wrong ATM)';
function infoFlat(m) {
  const { S, X, E, done } = straight,
    at = M.copies(S, X, 1).at,
    len = (v, w) => pct(Math.hypot(v.s, v.y) / Math.hypot(...w) - 1),
    heavy = sys.atoms.filter(a => !M.isTip(a.el)).length;
  const rows = [
    ['Bond stretch', `${pct(Math.min(...m.stretch))} to ${pct(Math.max(...m.stretch))}`],
    ['Bond angles', `${deg(m.lo)} to ${deg(m.hi)}`],
    ...(straight.life ? [[`Weakest bond at ${$('temp').value} K`, straight.life]] : []),
    [S.block ? 'Length around the ring' : 'Length along the rod', len(at(1, 0), S.cell[0])],
    ...(S.vec && !S.loose ? [['Width of a stripe', len(at(0, 1), S.cell[1])]] : []),
    ['Strain energy', (E / heavy).toFixed(2) + ' eV per heavy atom'],
    ['Added by bending', `${((rel.E - E) / heavy).toFixed(3)} eV per heavy atom`]
  ];
  $('flatInfo').innerHTML =
    rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('') +
    (done ? '' : `<dt>${S.block ? 'Still relaxing' : 'Relaxation stopped early'}</dt><dd></dd>`);
}
function info(name, m, rel) {
  const T = +$('temp').value;
  let worst = Infinity,
    weak = 0,
    near = -Infinity;
  sys.bonds.forEach((b, q) => {
    const l = M.survival(b.par, m.stretch[q], T, holdOf(q));
    const c = m.stretch[q] / b.par.limit;
    if (l < worst || (l === worst && c > near)) {
      worst = l;
      weak = q;
      near = c;
    }
  });
  if (name === 'relaxed') {
    // What the chosen colours are about: the bond of analysis 1 or 2, the atom of analysis 3, or the angles.
    const how = $('colour').value,
      open = T && (how === 'len' ? unsettled : how === 'out' && pulled.of !== sys),
      least = how === 'out' && !open ? Math.min(...pulled.list.filter(E => E !== null)) : 0,
      best = how === 'out' ? (T && !open ? outLife(least) : Infinity) : worst,
      c = open || how === 'ang' ? [214, 220, 230] : how === 'out' && !T ? GREY : atomColour(best),
      dark = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114 < 140,
      at = T ? ` at ${T} K, analysis ${{ lone: 1, len: 2, out: 3 }[how]}` : '',
      says = open ? 'still computing …' : T ? lifetime(best) + WRONG : best === -Infinity ? 'breaks' : 'holds';
    $('badge').hidden = false;
    $('badge').style.background = css(c);
    $('badge').style.color = dark ? '#fff' : '#10131a';
    $('badge').textContent =
      (how === 'ang' ? `Bond angles ${deg(m.lo)} to ${deg(m.hi)}` : `${how === 'out' ? 'Loosest atom' : 'Worst bond'}${at}: ${says}`) +
      `${sys.block && sys.clashing ? `, ${sys.clashing} ${filler('H')} clash${sys.clashing > 1 ? 'es' : ''}` : ''}${sys.touching?.size ? ', layers touch' : ''}`;
  }
  const H = b => M.isTip(sys.atoms[b.i].el) || M.isTip(sys.atoms[b.j].el),
    count = e => sys.atoms.filter(a => a.el === e).length,
    heavy = sys.atoms.filter(a => !M.isTip(a.el)).length;
  const rows = [
    ...(name === 'straight' ? [] : [['Neutral fiber', `⌀ ${(sys.R0 / 5).toFixed(2)} nm`]]),
    ['Bond stretch', `${pct(Math.min(...m.stretch))} to ${pct(Math.max(...m.stretch))}`],
    ['Bond angles', `${deg(m.lo)} to ${deg(m.hi)}`]
  ];
  // Largest force in a bond between two heavy atoms, in nN, and as a pressure: all bonds through a {1 1 1} plane loaded like this one.
  if (name !== 'straight') {
    const dense = b => 4 / Math.sqrt(3) / (4 * M.U * ((sys.atoms[b.i].p && M.layer(sys.atoms[b.i].p, sys.lattices)?.size) || 1)) ** 2, // in the crystal of its stripe
      load = sys.bonds.map((b, q) => {
        const x = Math.exp(-b.par.b * b.par.r * m.stretch[q]);
        return H(b) ? 0 : 2 * b.par.D * b.par.b * x * (1 - x) * NEWTON;
      });
    for (const [text, sign] of [
      ['Strongest pull', 1],
      ['Strongest push', -1]
    ]) {
      const f = Math.max(...load.map(v => v * sign)),
        b = sys.bonds[load.indexOf(f * sign)];
      if (f > 0.005)
        rows.push([
          text,
          `${f.toFixed(2)} nN in ${names[sys.atoms[b.i].el]}–${names[sys.atoms[b.j].el]}, like ${Number((f * dense(b) * 1e6).toPrecision(2)).toLocaleString('en')} bar`
        ]);
    }
  }
  if (name === 'straight')
    rows.push(
      [
        'Per crystal slice',
        ['C', ...Object.keys(M.TIP), 'N', 'O', 'M', 'Q', 'V', 'W', 'X', 'Y']
          .filter(count)
          .map(e => count(e) + ' ' + names[e])
          .join(', ')
      ],
      ['Offset', `${(sys.dR >= 0 ? '+' : '−') + Math.abs(sys.dR).toFixed(2)} Å outward`],
      [filler('H') + ' clashes', sys.clashes + ' per crystal slice']
    );
  else {
    const E = name === 'mapped' ? M.energy(sys, sys.mapped, new Float64Array(sys.mapped.length)) : rel.E;
    const bonds = ['len', 'lone'].includes($('colour').value); // the other colours are not about bonds
    if (bonds) rows.push([`Weakest bond at ${T} K`, lifetime(worst)]);
    if (name === 'relaxed' && T && withPush()) {
      const s = m.stretch[weak];
      rows.push(['The same bond alone', lifetime(M.survival(sys.bonds[weak].par, s, T))]);
    }
    if (bonds && T && isFinite(worst)) {
      const [a, b] = M.survivalRange(sys.bonds[weak].par, m.stretch[weak], T, holdOf(weak));
      rows.push([
        'Error range',
        a > AGE ? 'no change' : `${lifetime(a) === lifetime(b) ? '' : lifetime(a) + ' to '}${lifetime(b)}`.replace(/about /g, '')
      ]);
    }
    rows.push(['Strain energy', (E / heavy).toFixed(2) + ' eV per heavy atom']);
    if (name === 'relaxed')
      rows.push(
        sys.block
          ? ['Teeth', sys.N]
          : sys.vec
            ? ['Tube length', pct(M.axialStrain(sys, rel.X))]
            : ['Rod rolled by', Math.abs(M.roll(sys, rel.X)).toFixed(0) + '°']
      );
  }
  if (name === 'relaxed' && share !== null)
    rows.push(['Bending resisted by', `${Math.round(share * 100)} % stretch, ${100 - Math.round(share * 100)} % angles`]);
  $(name + 'Info').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('');
}

// Camera: right, up and towards-viewer vectors in crystal coordinates. Shared by all three views.
const look = (to, up) => {
  const f = unit(to),
    r = unit(cross(up, f));
  cam = [r, cross(f, r), f];
  zoom = 1;
  shift = [0, 0];
  draw();
};
const crystalView = () => look([1, -0.45, 0.55], [0, 0, 1]);
const faceView = () => sys && look(sys.F.n, sys.F.e);
function turn(dx, dy) {
  const spin = (v, k, t) => {
    const c = Math.cos(t),
      s = Math.sin(t),
      d = dot(k, v) * (1 - c),
      x = cross(k, v);
    return v.map((q, i) => q * c + x[i] * s + k[i] * d);
  };
  const [r, u] = cam;
  cam = cam.map(v => spin(v, u, -dx));
  cam = cam.map(v => spin(v, r, -dy));
  cam[2] = unit(cam[2]);
  cam[0] = unit(cross(cam[1], cam[2]));
  cam[1] = cross(cam[2], cam[0]);
  draw();
}
const draw = () => {
  if (!queued) {
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      for (const [n] of NAMES) paint(n);
    });
  }
};
function context(cv) {
  const d = Math.min(2, devicePixelRatio || 1),
    w = cv.clientWidth,
    h = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
  }
  const g = cv.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  return [g, w, h];
}
// The straight view has a camera of its own, because the others may be zoomed in on a tooth. withCam() lends it to the usual functions.
const bench = { cam: null, zoom: 1, shift: [0, 0], of: '', aim: false, along: false };
function withCam(name, f) {
  if (name !== 'flat') return f();
  const kept = [cam, zoom, shift];
  if (sys) {
    const of = [sys.F.u, sys.F.e]
      .flat()
      .map(v => v.toFixed(3))
      .join();
    if (bench.of !== of) {
      bench.of = of;
      bench.aim = true;
      benchView();
    }
  }
  ({ cam, zoom, shift } = bench);
  if (!cam) cam = kept[0];
  f();
  Object.assign(bench, { cam, zoom, shift });
  [cam, zoom, shift] = kept;
}
// Along the teeth, a little from above. Two racks are seen nearly straight along the teeth, so that their profile shows.
function benchView() {
  const [s, y] = sys.cell[0],
    l = Math.hypot(s, y),
    two = !!rack?.best && bench.along,
    side = two || rack?.best ? 0.05 : 0.25,
    f = unit(
      world(
        sys.block
          ? [0.38, 0.25, 1]
          : !sys.vec
            ? [0.5, 0.3, 0.8]
            : [two ? 0.07 : rack?.best ? 0.75 : 0.38, s / l - (side * y) / l, y / l + (side * s) / l]
      )
    ),
    r = unit(cross(sys.F.u, f));
  Object.assign(bench, { cam: [r, cross(f, r), f], zoom: two ? 1 : 1.2, shift: [0, 0] });
}
const paint = name => withCam(name, () => paintView(name));
function paintView(name) {
  if (!$(name).clientWidth) return; // folded away
  const s = scenes[name],
    [g, w, h] = context($(name));
  if (!s) {
    gpu[name]?.set(new Float32Array(0), new Float32Array(0));
    gpu[name]?.draw(cam, [0, 0, 0], 1, 1, []);
    return;
  }
  const pose = poses(name),
    two = name === 'relaxed' && pose.length > 1,
    bed = name === 'flat',
    far =
      !two || partner.kind === 'nut'
        ? 0
        : partner.kind === 'worm'
          ? (partner.best.D + partner.best.tip2 - partner.best.tip) / 2
          : partner.best.D / 2;
  let c0 = bed
    ? world([rack?.best ? rack.high / 2 : (s.lo + s.hi) / 2, 0, 0])
    : s.flat
      ? world([sys.R0 / 2, 0, 0])
      : two
        ? world([far, 0, 0])
        : [0, 0, 0];
  const span =
    far +
    (bed
      ? Math.hypot(s.reach / 2, sys.vec ? s.half : 0) * 0.9 + (rack?.best ? 14 : 4)
      : s.flat
        ? Math.hypot(Math.PI * sys.R0, s.half) + 3
        : (s.half ? Math.hypot(s.reach, two ? s.half / 2 : s.half) : s.reach) + 2);
  const one = Math.min(w, h) / 2 / span;
  c0 = add(add(c0, cam[0], -shift[0] / one), cam[1], shift[1] / one);
  const z = zoom * one,
    pr = p => {
      const q = add(p, c0, -1);
      return [w / 2 + dot(q, cam[0]) * z, h / 2 - dot(q, cam[1]) * z, dot(q, cam[2])];
    };
  // Ring axis and neutral fiber lie behind the atoms.
  g.strokeStyle = '#6b7280';
  g.lineWidth = 1.5;
  for (const v of bed ? [] : pose.slice(0, partner?.mate ? 1 : 2)) {
    const o = pr(v.o);
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(o[0] - 7, o[1]);
    g.lineTo(o[0] + 7, o[1]);
    g.moveTo(o[0], o[1] - 7);
    g.lineTo(o[0], o[1] + 7);
    g.stroke();
    g.setLineDash([6, 5]);
    g.beginPath();
    s.line.forEach((p, i) => {
      const q = pr(moved(v, p));
      i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
    });
    g.stroke();
  }
  g.setLineDash([]);
  if (gpu[name]) gpu[name].draw(cam, c0, z, Math.hypot(span, s.reach, s.half) * 1.5 + 5, pose);
  else {
    g.fillStyle = '#10131a';
    g.font = '15px Literata,serif';
    g.fillText('This view needs WebGL 2.', 12, 60);
  }
  g.font = '14px Literata,serif';
  g.lineWidth = 2;
  const ax = [34, h - 34];
  [
    ['x', '#b3261e'],
    ['y', '#1b7a35'],
    ['z', '#1f4fc0']
  ].forEach(([t, c], i) => {
    const x = cam[0][i] * 22,
      y = -cam[1][i] * 22;
    g.strokeStyle = g.fillStyle = c;
    g.beginPath();
    g.moveTo(...ax);
    g.lineTo(ax[0] + x, ax[1] + y);
    g.stroke();
    g.fillText(t, ax[0] + x * 1.3 - 4, ax[1] + y * 1.3 + 4);
  });
}
// One colour bar with ticks above and below. Labels listed first win when space is short.
// gaps: ranges left empty, where the scale changes its meaning. wedge: which share of the bar above is magnified here.
function bar(id, lo, hi, colour, above, below, title, gaps = [], wedge = null) {
  const [g, w] = context($(id));
  g.translate(0, 14);
  const ink = getComputedStyle(document.body).color,
    X = s => ((s - lo) / (hi - lo)) * (w - 1);
  if (wedge) {
    g.fillStyle = ink;
    g.globalAlpha = 0.13;
    g.beginPath();
    g.moveTo(wedge[0] * w, -14);
    g.lineTo(wedge[1] * w, -14);
    g.lineTo(w, 24);
    g.lineTo(0, 24);
    g.fill();
    g.globalAlpha = 1;
  }
  for (let x = 0; x < w; x++) {
    const s = lo + (x / w) * (hi - lo);
    if (gaps.some(([a, b]) => s > a && s < b)) continue;
    g.fillStyle = css(colour(lo + (x / w) * (hi - lo)));
    g.fillRect(x, 24, 1.5, 20);
  }
  g.strokeStyle = g.fillStyle = ink;
  [lo, ...gaps.map(q => q[1])].forEach((a, i) => {
    const b = i < gaps.length ? gaps[i][0] : hi;
    g.strokeRect(X(a) + 0.5, 24.5, X(b) - X(a), 19);
  });
  g.font = '14px Literata,serif';
  for (const [list, y, ty] of [
    [above, 19, 14],
    [below, 44, 63]
  ]) {
    const used = [],
      drop = y < 24 ? -14 : 14;
    for (const [s, t] of list) {
      if (s < lo || s > hi) continue;
      g.fillRect(X(s), y, 1, 5);
      const tw = g.measureText(t).width,
        x = Math.max(0, Math.min(w - tw, X(s) - tw / 2));
      // A label that does not fit goes to a second row.
      const row = [0, 1].find(q => used.every(([a, b, c]) => c !== q || x > b + 8 || x + tw < a - 8));
      if (row !== undefined) {
        g.fillText(t, x, ty + row * drop);
        used.push([x, x + tw, row]);
        if (row) g.fillRect(X(s), y + (drop < 0 ? -3 : 3), 1, 5);
      }
    }
  }
  // A long title continues on a second line.
  const cut = g.measureText(title).width > w ? title.indexOf('. ') + 1 : 0;
  g.fillText(cut ? title.slice(0, cut) : title, 0, 96);
  if (cut) g.fillText(title.slice(cut + 1), 0, 113);
}
// The one scale at the top of the page. view: what the pairs section shows, {mat}, or null for the ring.
let paired = null;
function legend() {
  morse();
  const how = $('colour').value,
    T = +$('temp').value,
    m = paired?.mat || mat,
    was = [mat, names];
  if (!$('legend').clientWidth) return;
  const two = how === 'out' && T > 0;
  $('blank').hidden = !T || (how !== 'out' && how !== 'len');
  $('blankSays').textContent =
    how === 'len' ? 'not calculated yet' : `not calculated, such as ${filler('H')} and atoms held by four neighbours`;
  $('zoomed').hidden = !two;
  $('scale').classList.toggle('two', two);
  const narrow = $('legend').clientWidth < 620;
  M.material(m);
  [mat, names] = [m, M.MATERIALS[m].names];
  try {
    if (how === 'ang')
      return bar(
        'legend',
        0,
        35,
        angColour,
        [],
        [0, 10, 20, 30].map(a => [a, a + '°']),
        'Largest angle deviation at each atom'
      );
    if (how === 'out') return pullBar(T, narrow);
    if (how === 'lone' || !T) stretchBar(T, narrow);
    else barrierBar(T, narrow);
  } finally {
    [mat, names] = was;
    M.material(mat);
  }
}
const wrong = narrow => (narrow ? '. Values mostly wrong ATM' : WRONG); // a sentence of its own gets a line of its own
// Atom pulled out: the whole range of energies, and below it the narrow part where the lifetime matters, magnified.
function pullBar(T, narrow) {
  const all = !paired && pulled.of === sys ? pulled.list.filter(E => E !== null) : [],
    least = Math.min(...all),
    low = paired
      ? '. Only for the ring on the Rings page'
      : all.length
        ? `. Lowest here: ${least.toFixed(1)} eV${T && !narrow ? ', ' + lifetime(outLife(least)) : ''}`
        : '';
  const title =
      (narrow ? 'Atom pulled out, analysis 3' : 'Atom pulled out, analysis 3: energy, and the lifetime that follows from it') +
      (T ? ` at ${T} K${wrong(narrow)}` : '') +
      low,
    energy = l => (l + M.attempts(T)) * M.KB * T * Math.LN10,
    whole = [10, 8, 6, 4, 2, 0].map(E => [-E, E + ' eV']);
  if (!T) return bar('legend', -10, 0, () => GREY, whole, [], title);
  const from = -energy(AGE + 1.5),
    to = Math.min(0, -energy(-7.5));
  bar('legend', -10, 0, x => outColour(-x), whole, [], '');
  bar(
    'zoomed',
    from,
    to,
    x => outColour(-x),
    TIMES.map(([l, t]) => [-energy(l), t]),
    TIMES.map(([l]) => [-energy(l), energy(l).toFixed(2) + ' eV']),
    title,
    [],
    [(from + 10) / 10, (to + 10) / 10]
  );
}
const TIMES = [
    [AGE, 'age of universe'],
    [YEARS100, '100 years'],
    [0, '1 s'],
    [-6, '1 µs'],
    [YEAR + 6, '1 million years'],
    [Math.log10(86400), '1 day'],
    [YEAR, '1 year'],
    [-3, '1 ms'],
    [YEAR + 4, '10 000 years'],
    [Math.log10(3600), '1 hour']
  ],
  perc = s => (s * 100).toFixed(0).replace('-', '−') + ' %';
// Constant pull: the lifetime follows from the stretch. Times that even an unstretched bond does not reach at this temperature get no mark.
function stretchBar(T, narrow) {
  const CC = M.BOND[M.MATERIALS[mat].host],
    alone = s => M.survival(CC, s, T),
    at = l => {
      let lo = 0,
        hi = CC.limit;
      for (let i = 0; i < 50; i++) {
        const m = (lo + hi) / 2;
        if (alone(m) > l) lo = m;
        else hi = m;
      }
      return lo;
    };
  const marks = T
    ? TIMES.slice(0, 5)
        .filter(([l]) => l < alone(0))
        .map(([l, t]) => [at(l), t])
    : [];
  bar(
    'legend',
    NEG,
    0.25,
    s => bondColour(s, CC, alone(s)),
    [[CC.limit, 'Morse limit'], ...marks],
    [0, 0.1, 0.2, -0.05, 0.05, 0.15].map(s => [s, perc(s)]),
    `${[...M.MATERIALS[mat].host].map(e => names[e]).join('–')} stretch` +
      (T
        ? narrow
          ? `, analysis 1, ${T} K${wrong(true)}`
          : `, with the lifetime of a single bond at ${T} K, analysis 1${WRONG}`
        : ', no heat at 0 K')
  );
}
// With push-back the lifetime follows from the barrier, not from the stretch. So this scale has three parts: pushed bonds by stretch, pulled ones by lifetime, and those past the Morse limit.
function barrierBar(T, narrow) {
  const kT = M.KB * T * Math.LN10,
    energy = l => (l + M.attempts(T)) * kT,
    lo = -AGE - 1.5,
    wide = narrow ? 5 : 6,
    space = narrow ? 1 : 0.6,
    hi = 7.5,
    end = hi + space + 3,
    zero = lo - space,
    left = zero - wide;
  bar(
    'legend',
    left,
    end,
    x => (x <= zero ? pushColour(((zero - x) / wide) * NEG) : x > hi ? PURPLE : timeColour(-x)),
    [
      [end, narrow ? 'past limit' : 'past the Morse limit'],
      [left, narrow ? 'pushed' : 'pushed together'],
      ...TIMES.map(([l, t]) => [-l, t])
    ],
    [[left, perc(NEG)], [zero, '0 %'], ...TIMES.map(([l]) => [-l, energy(l).toFixed(2) + ' eV'])],
    narrow
      ? `Single bond, analysis 2, ${T} K${wrong(true)}`
      : `Single bond at ${T} K, analysis 2${WRONG}. Left: pushed bonds, by stretch. Middle: pulled bonds, by energy barrier and lifetime`,
    [
      [zero, lo],
      [hi, hi + space]
    ]
  );
}
// Every ring type has its own drawing, unless the current one is to be taken along.
$('wrap').addEventListener('input', () => {
  const now = $('wrap').value;
  if (now === lastWrap) return;
  $('wrap').value = lastWrap;
  if ($('carry').checked)
    take(() => {
      $('wrap').value = now;
    });
  else {
    const to = outward,
      f = family(M.OUT[to]);
    visit(now, f);
    if (outward !== to) turnTo(to);
  }
});
