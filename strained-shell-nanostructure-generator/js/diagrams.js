'use strict';
// Diagrams of the weakest bond and of small stretches.
/* Diagrams. First row: how the weakest bond of this ring opens, as forces and as energy. Second row: what stretch does to C–C and Si–Si in
   general. Energies in kT, because the lifetime depends on energy / kT only. */
const PAIR = [
    ['C', 'C–C', 'light-dark(#2a78d6,#3987e5)'],
    ['Si', 'Si–Si', 'light-dark(#eb6834,#d95926)'],
    ['Ge', 'Ge–Ge', 'light-dark(#00997a,#00a888)']
  ],
  WIDEST = 1.2,
  FAR = 0.3,
  NEWTON = 1.602177; // nN per eV/Å
const pull = (b, s) => {
  const x = Math.exp(-b.b * b.r * s);
  return 4 * x * (1 - x);
}; // share of the largest force
const energyOf = (b, s) => b.D * (1 - Math.exp(-b.b * b.r * s)) ** 2,
  force = (b, s) => (pull(b, s) * b.D * b.b) / 2,
  tilted = (b, s, s0) => energyOf(b, s) - energyOf(b, s0) - force(b, s0) * b.r * (s - s0);
const as = (m, f) => {
  M.material(m);
  const v = f(M.MATERIALS[m].bond.CC);
  M.material(mat);
  return v;
};
// Ring of the bare rod with 8 atoms per repeat along ⟨1 1 0⟩ in many sizes: stretch of its weakest bond and barrier from M.opening() in eV.
// One entry per ring size. The steep step is in the numbers: from there on the bond stays broken once it is open.
const RING8 = {
  C: [
    [0.0884, 3.507],
    [0.0916, 2.89],
    [0.0951, 2.395],
    [0.0989, 2.022],
    [0.1029, 0.389],
    [0.1073, 0.314],
    [0.1121, 0.25],
    [0.1173, 0.196],
    [0.1229, 0.147],
    [0.1292, 0.104],
    [0.136, 0.065],
    [0.1436, 0.042],
    [0.152, 0.02],
    [0.1615, 0.005],
    [0.1721, 0]
  ], // 34 to 20 repeats. Larger rings: the bond always closes again
  Si: [
    [0.0289, 4.197],
    [0.0305, 4.165],
    [0.0324, 4.092],
    [0.0353, 4.013],
    [0.0377, 3.939],
    [0.0396, 3.885],
    [0.0427, 3.79],
    [0.0439, 3.761],
    [0.0478, 3.638],
    [0.0492, 3.576],
    [0.0523, 3.484],
    [0.054, 3.422],
    [0.0578, 3.338],
    [0.0622, 3.182],
    [0.0646, 3.076],
    [0.0672, 3.076],
    [0.07, 2.91],
    [0.073, 0.413],
    [0.0763, 0.355],
    [0.0799, 0.302],
    [0.0838, 0.253],
    [0.0881, 0.207],
    [0.0928, 0.165],
    [0.098, 0.129],
    [0.1038, 0.094],
    [0.1103, 0.066],
    [0.1177, 0.043],
    [0.1259, 0.022],
    [0.1354, 0.011],
    [0.1463, 0.002],
    [0.159, 0]
  ], // 62 to 15 repeats
  Ge: [
    [0.0309, 3.507],
    [0.0327, 3.441],
    [0.0347, 3.407],
    [0.0369, 3.349],
    [0.0395, 3.296],
    [0.0424, 3.209],
    [0.0457, 3.149],
    [0.0497, 3.059],
    [0.0511, 3],
    [0.0527, 2.949],
    [0.0543, 2.939],
    [0.056, 2.879],
    [0.0579, 2.819],
    [0.0599, 2.817],
    [0.062, 2.708],
    [0.0642, 2.729],
    [0.0666, 2.603],
    [0.0692, 2.61],
    [0.072, 2.605],
    [0.075, 2.151],
    [0.0783, 0.301],
    [0.0818, 0.256],
    [0.0857, 0.215],
    [0.0899, 0.177],
    [0.0945, 0.143],
    [0.0996, 0.112],
    [0.1053, 0.082],
    [0.1116, 0.06],
    [0.1187, 0.039],
    [0.1266, 0.02],
    [0.1356, 0.011],
    [0.146, 0.003],
    [0.1579, 0]
  ]
}; // 62 to 16 repeats
function barrier8(m, s) {
  // below the first entry: carbon always closes again, for the others the barrier hardly grows any more
  const t = RING8[m],
    n = t.length;
  if (s < t[0][0]) return m === 'C' ? Infinity : t[0][1];
  for (let i = 1; i < n; i++)
    if (s <= t[i][0]) {
      const [a, p] = t[i - 1],
        [b, q] = t[i];
      return p + ((q - p) * (s - a)) / (b - a);
    }
  return 0;
}
const inRing = (m, s, T) => as(m, b => (s >= b.limit ? -Infinity : M.lasts(barrier8(m, s), T)));
let hover = null,
  follow = true,
  opening = 0;
// The bond to show in the first row: the weakest one of the ring or of the chosen kind.
function openWeakest() {
  if (!sys) {
    shown = null;
    return;
  }
  const s = scenes.relaxed.m.stretch,
    T = +$('temp').value || 300,
    kind = b => [sys.atoms[b.i].el, sys.atoms[b.j].el].sort((a, b) => 'CXYNOMQVWH'.indexOf(a) - 'CXYNOMQVWH'.indexOf(b)),
    menu = $('which'),
    kinds = [...new Set(sys.bonds.map(b => kind(b).join('')))].sort(),
    was = menu.value;
  const text = k => names[k[0]] + '–' + names[k[1]],
    options = '<option value="">Weakest of all</option>' + kinds.map(k => `<option value="${k}">Weakest ${text(k)}</option>`).join('');
  if (menu.dataset.now !== options) {
    menu.innerHTML = menu.dataset.now = options;
    menu.value = kinds.includes(was) ? was : '';
  }
  const lone = $('colour').value === 'lone';
  let q = -1,
    worst = Infinity;
  sys.bonds.forEach((b, i) => {
    if (menu.value && kind(b).join('') !== menu.value) return;
    const l = lone
      ? s[i] >= b.par.limit
        ? -1e3 - s[i]
        : M.survival(b.par, s[i], T)
      : hold[i] === Infinity
        ? 5e3 + M.survival(b.par, s[i], T)
        : M.survival(b.par, s[i], T, hold[i]) + (hold[i] ? 0 : 1e4);
    if (q < 0 || l < worst) {
      worst = l;
      q = i;
    }
  });
  clearTimeout(opening);
  if (!lone && !withPush()) return morse(); // hidden
  if (lone) {
    const b = sys.bonds[q];
    shown = { b: b.par, s0: s[q], name: text(kind(b)), way: null };
    morse();
    return;
  }
  const known = (sys.shown ||= new Map()),
    mine = sys,
    job = known.has(q) ? null : M.openingSteps(sys, rel.X, q, WIDEST);
  const go = () => {
    if (mine !== sys) return;
    for (const start = Date.now(); !known.has(q);) {
      const o = job.next();
      if (o.done) known.set(q, o.value);
      else if (Date.now() - start > 12) {
        opening = setTimeout(go);
        return;
      }
    }
    shown = { of: mat + dir, b: sys.bonds[q].par, s0: s[q], name: text(kind(sys.bonds[q])), ...known.get(q) };
    morse();
  };
  go();
}
// Only the diagrams of the chosen analysis are shown. Analysis 3 and the angles have none.
function morse() {
  const how = $('colour').value,
    lone = how === 'lone',
    has = lone || how === 'len';
  $('morse').hidden = !has;
  if (!has) return;
  for (const e of $('morse').querySelectorAll('.nr')) e.textContent = lone ? '(analysis 1)' : '(analysis 2)';
  for (const e of $('morse').querySelectorAll('[data-for]')) e.hidden = e.dataset.for !== how;
  const s0 = ((+$('pull').value) ** 2 * FAR) / 1e6,
    T = +$('temp').value,
    kT = T ? M.KB * T : 1,
    unit = T ? 'kT' : 'eV',
    num = v => (Math.abs(v) >= 20 ? v.toFixed(0) : v.toFixed(1)).replace('-', '−');
  const tone = c => {
      $('pull').style.color = c;
      const v = getComputedStyle($('pull')).color;
      $('pull').style.color = '';
      return v;
    },
    body = getComputedStyle(document.body),
    ink = body.color,
    soft = getComputedStyle($('pullNote')).color,
    sheet = body.backgroundColor;
  $('pullOut').textContent = s0 ? pct(s0) : '0 %';
  $('lifeFig').hidden = !T;
  const marks = [
    [-6, '1 µs'],
    [0, '1 s'],
    [YEARS100, '100 years'],
    [AGE, 'universe']
  ];
  const dot = (g, x, y, c) => {
    g.beginPath();
    g.arc(x, y, 5, 0, 7);
    g.fillStyle = c;
    g.fill();
    g.strokeStyle = sheet;
    g.lineWidth = 2;
    g.stroke();
  };
  const frame = (id, title, lo, hi, x0, x1, xs, step, right) => {
    const [g, w, h] = context($(id));
    if (!w) return null;
    const L = step ? 34 : 104,
      B = h - 40,
      Tp = 30,
      W = w - L - right,
      X = s => L + ((s - x0) / (x1 - x0)) * W,
      Y = e => B - ((e - lo) / (hi - lo)) * (B - Tp);
    g.font = '14px Literata,serif';
    g.fillStyle = ink;
    g.fillText(title, 0, 14);
    g.strokeStyle = g.fillStyle = soft;
    g.lineWidth = 1;
    if (step)
      for (let e = Math.ceil(lo / step) * step; e <= hi; e += step) {
        g.globalAlpha = e ? 0.2 : 0.6;
        g.beginPath();
        g.moveTo(L, Y(e));
        g.lineTo(L + W, Y(e));
        g.stroke();
        g.globalAlpha = 1;
        g.fillText(String(e).replace('-', '−'), 0, Y(e) + 5);
      }
    for (const s of xs) {
      const t = Math.round(s * 100) + ' %';
      g.fillText(t, Math.min(X(s), w - g.measureText(t).width / 2) - g.measureText(t).width / 2, B + 18);
    }
    g.fillText('bond stretch', L + W - g.measureText('bond stretch').width, B + 36);
    const inBox = f => {
      g.save();
      g.beginPath();
      g.rect(L, Tp - 4, W, B - Tp + 4);
      g.clip();
      f();
      g.restore();
    };
    return {
      g,
      w,
      h,
      L,
      B,
      Tp,
      W,
      X,
      Y,
      path(points, c, dash) {
        inBox(() => {
          g.strokeStyle = c;
          g.lineWidth = 2;
          g.setLineDash(dash || []);
          g.beginPath();
          for (const [s, y] of points) if (isFinite(y)) g.lineTo(X(s), Y(y));
          g.stroke();
        });
      },
      line(f, c, dash) {
        this.path(
          Array.from({ length: 301 }, (_, i) => {
            const s = x0 + ((x1 - x0) * i) / 300;
            return [s, f(s)];
          }),
          c,
          dash
        );
      },
      probe(text) {
        if (!hover || hover[0] !== id) return;
        const s = x0 + ((hover[1] - L) / W) * (x1 - x0);
        if (s < x0 || s > x1) return;
        g.strokeStyle = soft;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(X(s), Tp);
        g.lineTo(X(s), B);
        g.stroke();
        g.fillStyle = sheet;
        g.fillRect(0, 0, w, 20);
        g.fillStyle = ink;
        g.fillText(pct(s) + ':  ' + text(s), 0, 14);
      }
    };
  };
  // Strip of time colours. at(y) gives log10 of the time for a pixel row.
  const strip = (f, x, wide, at) => {
    for (let y = f.Tp; y < f.B; y++) {
      f.g.fillStyle = css(timeColour(at(y)));
      f.g.fillRect(x, y, wide, 1.5);
    }
  };
  // The strip next to the energy diagram: lifetime for a barrier of that height.
  const beside = (f, hill) => {
    const g = f.g;
    strip(f, f.L + f.W + 4, 10, y => M.lasts((((f.B - y) / (f.B - f.Tp)) * 1.12 - 0.12) * hill * kT, T));
    g.fillStyle = soft;
    for (const [l, t] of marks) {
      const e = (l + M.attempts(T)) * Math.LN10;
      if (e < hill) g.fillText(t, f.L + f.W + 20, f.Y(e) + 5);
    }
  };
  const nice = v => [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000].find(q => v / q <= 6) || 5000,
    ticks = [0, 0.25, 0.5, 0.75, 1];
  const ready = shown && !shown.way === lone;
  if (!ready) {
    for (const id of ['force', 'tilt']) context($(id));
    $('openText').textContent = sys ? 'Computing …' : 'No ring yet.';
  }
  if (ready && lone) {
    // the barrier is where the bond holds with the same force again, on the far side of the largest force
    const { b, name, s0: r0 } = shown,
      own = tone('light-dark(#2a78d6,#3987e5)'),
      env = tone('light-dark(#eb6834,#d95926)'),
      green = tone('light-dark(#00855f,#3fbf95)'),
      gone = r0 >= b.limit,
      F = force(b, r0),
      pushed = r0 <= 0;
    let summit = b.limit;
    if (!gone && !pushed)
      for (let lo = b.limit, hi = 9, i = 0; i < 40; i++) {
        summit = (lo + hi) / 2;
        if (force(b, summit) > F) lo = summit;
        else hi = summit;
      }
    const top = gone ? 0 : pushed ? Infinity : tilted(b, summit, r0),
      life = M.survival(b, r0, T);
    $('openText').textContent =
      `${$('which').value ? `Weakest ${name}` : `The weakest bond, ${name}`}, is stretched by ${pct(r0).replace('+', '')}. ` +
      (gone
        ? 'The constant pull is stronger than the bond can hold.'
        : pushed
          ? 'It is pushed together, so nothing pulls it open.'
          : `Barrier ${num(top / kT)} ${unit} at ${Math.round(summit * 100)} % stretch${T ? `, lasts ${lifetime(life).replace('over the', 'longer than the')} at ${T} K` : ''}. The pull never lets go, so past the barrier the bond flies apart.`);
    const least = Math.min(0, F * NEWTON) * 1.05 - (pushed ? 0 : F * NEWTON * 1.05),
      most = force(b, b.limit) * NEWTON * 1.08;
    let f = frame('force', 'Tug of war at this bond, nN', least, most, 0, WIDEST, ticks, nice(most - least), 8);
    if (f) {
      f.line(s => force(b, s) * NEWTON, own);
      f.path(
        [
          [r0, F * NEWTON],
          [WIDEST, F * NEWTON]
        ],
        env
      );
      f.line(s => (s < r0 ? NaN : (force(b, s) - F) * NEWTON), green);
      dot(f.g, f.X(r0), f.Y(F * NEWTON), own);
      f.probe(s => `bond ${num(force(b, s) * NEWTON)}, pull ${num(F * NEWTON)}, sum ${s < r0 ? '–' : num((force(b, s) - F) * NEWTON)} nN`);
    }
    const hill = Math.max(0.5 / kT, Math.min(T ? 160 : 9, Math.max(((top < Infinity ? top : 3) / kT) * 1.35, T ? 60 : 0)));
    f = frame('tilt', `Energy put in while it opens, ${unit}`, -0.12 * hill, hill, 0, WIDEST, ticks, nice(hill), T ? 96 : 8);
    if (f) {
      const g = f.g;
      if (T) beside(f, hill);
      f.line(s => (s < r0 ? NaN : tilted(b, s, r0) / kT), env);
      dot(g, f.X(Math.max(0, r0)), f.Y(0), env);
      if (top > 0 && top / kT < hill) {
        const y = top / kT,
          x = f.X(summit);
        if (T) {
          g.strokeStyle = css(timeColour(life));
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(x, f.Y(0));
          g.lineTo(x, f.Y(y));
          g.stroke();
        }
        dot(g, x, f.Y(y), env);
        g.fillStyle = ink;
        const t = `barrier ${num(y)} ${unit}`;
        g.fillText(t, Math.max(f.L + 4, x - g.measureText(t).width - 8), f.Y(y) - 10);
      }
      f.probe(s => `constant pull ${s < r0 ? '–' : num(tilted(b, s, r0) / kT)} ${unit}`);
    }
  }
  if (ready && !lone) {
    const { b, way, top, summit, name, s0: r0 } = shown,
      own = tone('light-dark(#2a78d6,#3987e5)'),
      env = tone('light-dark(#eb6834,#d95926)'),
      at = (s, i) => {
        for (let k = 1; k < way.length; k++)
          if (s <= way[k][0]) {
            const [p, q] = [way[k - 1], way[k]],
              t = (s - p[0]) / (q[0] - p[0]);
            return p[i] + t * (q[i] - p[i]);
          }
        return NaN;
      },
      gone = r0 >= b.limit;
    // Energy between the calculated steps: a smooth curve whose slope is the sum of forces there.
    const energy = s => {
      for (let k = 1; k < way.length; k++)
        if (s >= way[0][0] && s <= way[k][0]) {
          const [p, q] = [way[k - 1], way[k]],
            w = q[0] - p[0],
            t = (s - p[0]) / w,
            m = v => (v[2] - v[3]) * b.r * w;
          return p[1] * (1 + 2 * t) * (1 - t) ** 2 + m(p) * t * (1 - t) ** 2 + q[1] * t * t * (3 - 2 * t) - m(q) * t * t * (1 - t);
        }
      return NaN;
    };
    const zero = way.findIndex(p => p[3] <= 0),
      life = gone ? -Infinity : M.lasts(top, T);
    $('openText').textContent =
      `${$('which').value ? `Weakest ${name}` : `The weakest bond, ${name}`}, is stretched by ${pct(r0).replace('+', '')}. ` +
      (gone
        ? 'Its surroundings pull harder than it can hold.'
        : top === Infinity
          ? 'It cannot break on its own: at every length, the sum of forces pulls it closed. '
          : `Barrier ${num(top / kT)} ${unit} at ${Math.round(summit * 100)} % stretch${T ? `, lasts ${lifetime(life).replace('over the', 'longer than the')} at ${T} K` : ''}. `) +
      (zero > 0
        ? `The surroundings stop pulling at about ${Math.round(way[zero][0] * 100)} % stretch. A cut bond would come to rest near there.`
        : 'The surroundings still pull at 120 % stretch, so a cut bond would gape even wider.');
    const sum = way.map(p => [p[0], (p[2] - p[3]) * NEWTON]),
      green = tone('light-dark(#00855f,#3fbf95)'),
      most = Math.max(force(b, b.limit) * NEWTON, ...way.map(p => p[3] * NEWTON), ...sum.map(p => p[1])) * 1.08;
    let f = frame(
      'force',
      'Tug of war at this bond, nN',
      Math.min(0, ...way.map(p => p[3] * NEWTON)) * 1.05,
      most,
      0,
      WIDEST,
      ticks,
      nice(most - Math.min(0, ...way.map(p => p[3] * NEWTON))),
      8
    );
    if (f) {
      f.line(s => force(b, s) * NEWTON, own);
      f.path(
        way.map(p => [p[0], p[3] * NEWTON]),
        env
      );
      f.line(s => (s < r0 ? NaN : (force(b, s) - at(s, 3)) * NEWTON), green);
      dot(f.g, f.X(r0), f.Y(force(b, r0) * NEWTON), own);
      f.probe(
        s =>
          `bond ${num(force(b, s) * NEWTON)}, surroundings ${s < r0 ? '–' : num(at(s, 3) * NEWTON)}, sum ${s < r0 ? '–' : num((at(s, 2) - at(s, 3)) * NEWTON)} nN`
      );
    }
    const hill = Math.max(
      0.5 / kT,
      Math.min(
        T ? 160 : 9,
        Math.max(
          ((top < Infinity ? top : Math.max(...way.filter(p => p[0] <= WIDEST).map(p => p[1])) / 1.35) / kT) * 1.35,
          ...(T ? [60] : [])
        )
      )
    );
    f = frame('tilt', `Energy put in while it opens, ${unit}`, -0.12 * hill, hill, 0, WIDEST, ticks, nice(hill), T ? 96 : 8);
    if (f) {
      const g = f.g;
      if (T) beside(f, hill);
      if (!gone) {
        const x = summit,
          y = top / kT,
          broken = top < Infinity;
        if (broken && T && y < hill) {
          g.strokeStyle = css(timeColour(life));
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(f.X(x), f.Y(0));
          g.lineTo(f.X(x), f.Y(y));
          g.stroke();
        }
        f.line(s => energy(s) / kT, env);
        dot(g, f.X(r0), f.Y(0), env);
        if (broken && y < hill) {
          dot(g, f.X(x), f.Y(y), env);
          g.fillStyle = ink;
          const t = `barrier ${num(y)} ${unit}`,
            wide = g.measureText(t).width;
          g.fillText(t, Math.max(f.L + 4, f.X(x) - wide - 8), f.Y(y) - 10);
        } else if (!broken) {
          g.fillStyle = ink;
          g.fillText('no summit: the bond closes again', f.L + 12, f.Tp + 14);
        }
      }
      f.probe(s => `with neighbours ${s < r0 ? '–' : num(energy(s) / kT)} ${unit}`);
    }
  }
  const all = 3.8 / kT;
  let f = frame('curve', `Energy of the bond, ${unit}`, -0.03 * all, all, -0.15, WIDEST, ticks, nice(all), 8);
  if (f) {
    PAIR.forEach(([m, name, c]) => {
      const b = M.MATERIALS[m].bond.CC,
        e = s => energyOf(b, s) / kT;
      f.line(e, tone(c));
      f.g.fillStyle = ink;
      f.g.fillText(name, f.X(1), f.Y(e(1)) + (m === 'Ge' ? 18 : -9));
      dot(f.g, f.X(s0), f.Y(e(s0)), tone(c));
    });
    f.probe(s => PAIR.map(([m, name]) => `${name} ${num(energyOf(M.MATERIALS[m].bond.CC, s) / kT)} ${unit}`).join(',  '));
  }
  const lasting = (m, s) => (lone ? as(m, () => M.survival(M.MATERIALS[m].bond.CC, s, T)) : inRing(m, s, T));
  if (T) {
    const lo = -12,
      hi = AGE + 1;
    f = frame('span', `Lifetime at ${T} K`, lo, hi, 0, 0.2, [0, 0.05, 0.1, 0.15, 0.2], 0, 14);
    if (f) {
      const g = f.g;
      strip(f, f.L - 14, 10, y => lo + ((f.B - y) / (f.B - f.Tp)) * (hi - lo));
      g.lineWidth = 1;
      for (const [l, t] of [[-12, '1 ps'], [-9, '1 ns'], ...marks]) {
        g.fillStyle = soft;
        g.fillText(t, 0, f.Y(l) + 5);
        g.strokeStyle = soft;
        g.globalAlpha = 0.2;
        g.beginPath();
        g.moveTo(f.L, f.Y(l));
        g.lineTo(f.L + f.W, f.Y(l));
        g.stroke();
        g.globalAlpha = 1;
      }
      PAIR.forEach(([m, , c]) => {
        const y = s => Math.max(lo - 9, Math.min(hi + 9, lasting(m, s))),
          line = tone(c);
        if (lone) f.line(y, line);
        else {
          const first = RING8[m][0][0];
          f.path([...(m === 'C' ? [[first, hi + 9]] : []), ...RING8[m].map(([s]) => [s, y(s)])], line);
          g.fillStyle = line;
          for (const [s] of RING8[m])
            if (y(s) < hi && y(s) > lo) {
              g.beginPath();
              g.arc(f.X(s), f.Y(y(s)), 2.6, 0, 7);
              g.fill();
            }
        }
        const l = lasting(m, s0);
        if (l < hi && l > lo) dot(g, f.X(s0), f.Y(l), tone(c));
      });
      f.probe(s => PAIR.map(([m, name]) => `${name} ${lifetime(lasting(m, s)).replace('about ', '')}`).join(',  '));
    }
  }
  $('pullTable').innerHTML =
    `<tr><th></th><th>Force, share of the maximum</th>${T ? `<th>${lone ? 'Constant pull' : 'In the thinnest rod'} at ${T} K</th>` : ''}</tr>` +
    PAIR.map(([m, name, colour]) => {
      const b = M.MATERIALS[m].bond.CC,
        show = v => `<i style="background:${css(v === -Infinity ? PURPLE : timeColour(v))}"></i>${lifetime(v)}`;
      return `<tr><th><i style="background:${colour}"></i>${name}</th><td>${s0 >= b.limit ? 'past the maximum' : Math.round(pull(b, s0) * 100) + ' %'}</td>${T ? `<td>${show(lasting(m, s0))}</td>` : ''}</tr>`;
    }).join('');
}
// The slider is finer at small stretches: its position is the root of the stretch.
function followRing() {
  if (!follow || !sys) return;
  const s = scenes.relaxed.m.stretch;
  let top = 0;
  sys.bonds.forEach((b, q) => {
    if (b.par === M.BOND[M.MATERIALS[mat].host]) top = Math.max(top, s[q]);
  });
  $('pull').value = Math.round(Math.sqrt(Math.min(FAR, top) / FAR) * 1000);
}
$('pull').addEventListener('input', () => {
  follow = false;
  morse();
});
$('ringPull').onclick = () => {
  follow = true;
  followRing();
  morse();
};
$('which').addEventListener('input', openWeakest);
for (const id of ['curve', 'tilt', 'span', 'force']) {
  $(id).addEventListener('pointermove', e => {
    hover = [id, e.offsetX];
    morse();
  });
  $(id).addEventListener('pointerleave', () => {
    hover = null;
    morse();
  });
}
$('repeats').addEventListener('input', () => (wanted[$('wrap').value] = +$('repeats').value));
