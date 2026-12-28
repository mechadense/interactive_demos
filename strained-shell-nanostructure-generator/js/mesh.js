// Puts a second gear next to the first one, so that their teeth mesh. Both are treated as rigid. Lengths in Å.
// Frame: the axis of the first gear is z, the second gear sits in the direction x. The second gear is a copy of the first:
// mirrored for parallel axes (its teeth must slant the other way), unchanged for crossed axes.
const Mesh = (() => {
  /* Pose of the second gear: point p goes to M·p + [D, 0, z]. It is turned by half a turn plus phi about its own axis, so that its teeth face
     the first gear, then its axis is tilted about x by `tilt`. */
  function matrix(mirror, tilt, phi) {
    const c = Math.cos(Math.PI + phi),
      s = Math.sin(Math.PI + phi),
      C = Math.cos(tilt),
      S = Math.sin(tilt),
      m = mirror ? -1 : 1;
    return [
      [c, -s, 0],
      [C * s, C * c, -S * m],
      [S * s, S * c, C * m]
    ];
  }
  // Tilt that makes the teeth of an unchanged copy, or of another gear, parallel to those of the first gear where they touch. Arguments: direction of a tooth, [around the ring, along the axis].
  function crossing([s, y], [s2, y2] = [s, y]) {
    let t = Math.atan2(y, s) + Math.atan2(y2, s2) - Math.PI;
    while (t > Math.PI / 2 + 1e-9) t -= Math.PI;
    while (t <= -Math.PI / 2 + 1e-9) t += Math.PI;
    return t;
  }
  // Which way the second gear turns about its own, tilted axis when the first one turns by +1: the teeth must move along together, seen across the teeth.
  function sense(mirror, tilt, [s, y]) {
    const t = Math.atan2(y, s);
    return mirror || Math.sin(tilt - t) * Math.sin(t) < 0 ? -1 : 1;
  }
  const CUT = 6.5;
  /* Van der Waals energy (12-6 form, rough values) between the gears, and the closest pair measured as distance minus touching distance.
     gear: pos in the ring frame, size (radius) and deep (well depth) per atom. */
  const outside = ({ pos, size }) => {
    let t = 0;
    for (let i = 0; i < size.length; i++) t = Math.max(t, Math.hypot(pos[3 * i], pos[3 * i + 1]));
    return t;
  };
  function contact(gear, mirror, tilt, other = gear) {
    const { pos, size, deep } = gear,
      n = size.length,
      tip = outside(gear),
      tip2 = outside(other),
      Q = other.pos;
    // Only atoms close to the outside can touch the partner. Those of the first gear are sorted into boxes.
    const outer = [],
      box = new Map(),
      key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512;
    for (let i = 0; i < other.size.length; i++) if (Math.hypot(Q[3 * i], Q[3 * i + 1]) > tip2 - 14) outer.push(i);
    for (let i = 0; i < n; i++) {
      const x = pos[3 * i],
        y = pos[3 * i + 1];
      if (Math.hypot(x, y) < tip - 14) continue;
      if (x < tip - 14) continue;
      const k = key(Math.floor(x / CUT), Math.floor(y / CUT), Math.floor(pos[3 * i + 2] / CUT));
      (box.get(k) || box.set(k, []).get(k)).push(i);
    }
    const energy = (D, phi, z) => {
      const [[a, b], [c, d, e], [f, g, h]] = matrix(mirror, tilt, phi);
      let E = 0,
        gap = Infinity;
      for (const i of outer) {
        const p = Q[3 * i],
          q = Q[3 * i + 1],
          r = Q[3 * i + 2],
          x = a * p + b * q + D;
        if (x > tip + CUT) continue;
        const y = c * p + d * q + e * r,
          w = f * p + g * q + h * r + z;
        if (Math.hypot(x, y) > tip + CUT) continue;
        const X = Math.floor(x / CUT),
          Y = Math.floor(y / CUT),
          Z = Math.floor(w / CUT);
        for (let u = X - 1; u <= X + 1; u++)
          for (let v = Y - 1; v <= Y + 1; v++)
            for (let t = Z - 1; t <= Z + 1; t++) {
              const l = box.get(key(u, v, t));
              if (l)
                for (const j of l) {
                  const dx = pos[3 * j] - x,
                    dy = pos[3 * j + 1] - y,
                    dz = pos[3 * j + 2] - w,
                    r2 = dx * dx + dy * dy + dz * dz;
                  if (r2 > CUT * CUT) continue;
                  const s = other.size[i] + size[j],
                    o = ((s * s) / Math.max(r2, 1)) ** 3;
                  E += Math.sqrt(other.deep[i] * deep[j]) * (o * o - 2 * o);
                  gap = Math.min(gap, Math.sqrt(r2) - s);
                }
            }
      }
      return { E, gap };
    };
    return { tip, tip2, energy };
  }
  /* A gear inside a ring whose teeth point inward. The ring is turned by phi and moved by -D, so that both touch on the side +x. Here atoms can meet anywhere around,
     so the whole outer shell of the gear is compared with the whole inner shell of the ring. hollow: radius up to the tips of the ring. */
  function inside(gear, ring) {
    const { pos, size, deep } = gear,
      tip = outside(gear),
      Q = ring.pos,
      inner = [],
      box = new Map(),
      key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512;
    let hollow = Infinity;
    for (let i = 0; i < ring.size.length; i++) hollow = Math.min(hollow, Math.hypot(Q[3 * i], Q[3 * i + 1]));
    for (let i = 0; i < ring.size.length; i++) if (Math.hypot(Q[3 * i], Q[3 * i + 1]) < hollow + 14) inner.push(i);
    for (let i = 0; i < size.length; i++) {
      const x = pos[3 * i],
        y = pos[3 * i + 1];
      if (Math.hypot(x, y) < tip - 14) continue;
      const k = key(Math.floor(x / CUT), Math.floor(y / CUT), Math.floor(pos[3 * i + 2] / CUT));
      (box.get(k) || box.set(k, []).get(k)).push(i);
    }
    const energy = (D, phi, z) => {
      const c = Math.cos(phi),
        s = Math.sin(phi),
        far = (tip + CUT) ** 2;
      let E = 0,
        gap = Infinity;
      for (const i of inner) {
        const p = Q[3 * i],
          q = Q[3 * i + 1],
          x = c * p - s * q - D,
          y = s * p + c * q;
        if (x * x + y * y > far) continue;
        const w = Q[3 * i + 2] + z,
          X = Math.floor(x / CUT),
          Y = Math.floor(y / CUT),
          Z = Math.floor(w / CUT);
        for (let u = X - 1; u <= X + 1; u++)
          for (let v = Y - 1; v <= Y + 1; v++)
            for (let t = Z - 1; t <= Z + 1; t++) {
              const l = box.get(key(u, v, t));
              if (l)
                for (const j of l) {
                  const dx = pos[3 * j] - x,
                    dy = pos[3 * j + 1] - y,
                    dz = pos[3 * j + 2] - w,
                    r2 = dx * dx + dy * dy + dz * dz;
                  if (r2 > CUT * CUT) continue;
                  const s = ring.size[i] + size[j],
                    o = ((s * s) / Math.max(r2, 1)) ** 3;
                  E += Math.sqrt(ring.deep[i] * deep[j]) * (o * o - 2 * o);
                  gap = Math.min(gap, Math.sqrt(r2) - s);
                }
            }
      }
      return { E, gap };
    };
    return { tip, tip2: hollow, energy };
  }
  // With equal tooth numbers on one axis every tooth meets the same surroundings, so one tooth is enough. energy() then counts it `teeth` times.
  function oneTooth(gear, ring, teeth) {
    const { pos, size, deep } = shell(gear),
      l = [],
      half = Math.PI / teeth;
    for (let i = 0; i < size.length; i++) {
      const a = Math.atan2(pos[3 * i + 1], pos[3 * i]);
      if (a >= -half && a < half) l.push(i);
    }
    const one = inside(
        {
          pos: Float64Array.from(l.flatMap(i => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]])),
          size: Float32Array.from(l, i => size[i]),
          deep: Float32Array.from(l, i => deep[i])
        },
        ring
      ),
      { tip, tip2 } = inside(gear, ring);
    return {
      tip,
      tip2,
      energy: (...at) => {
        const e = one.energy(...at);
        return { ...e, E: e.E * teeth };
      }
    };
  }
  // Spline: as many teeth inside as outside, both on one axis. Only the turn and the shift along the axis are free.
  function* findSpline(gear, ring, teeth, rise) {
    const { tip, tip2, energy } = oneTooth(gear, ring, teeth);
    let best = { E: Infinity };
    const at = (phi, z) => {
      const e = energy(0, phi, z);
      if (e.E < best.E) best = { ...e, D: 0, phi, z };
    };
    for (let k = 0; k < 40; k++)
      for (let m = 0; m < 4; m++) {
        at(((k / 40) * 2 * Math.PI) / teeth, (m / 4) * rise);
        yield;
      }
    for (let s = 0.2; s > 0.015;) {
      const { phi, z, E } = best;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ]) {
        at(phi + (a * s) / tip2, z + b * s);
        yield;
      }
      if (best.E > E - 1e-6) s /= 2;
    }
    return { ...best, tip, tip2 };
  }
  // Side play, and the energy while the gear slides along the axis by one repeat of the crystal. twist: turn per Å of slide, for slanted teeth.
  function feelSpline(gear, ring, { phi, z, tip2 }, rise, twist, teeth) {
    const still = oneTooth(gear, ring, teeth);
    return feel(
      x => still.energy(0, phi + x / tip2, z).E,
      k => still.energy(0, phi + ((twist * k) / 24) * rise, z + (k / 24) * rise).E,
      24
    );
  }
  /* Slide bearing: the teeth of both parts are closed rings around one common axis, so one part turns freely in the other and only the place along the axis has to be found.
     A twelfth of the inner part stands for all of it during the search. The atom rows of both parts have different numbers of repeats, so turning hardly changes the energy. */
  function* findBearing(gear, ring, pitch) {
    const { tip, tip2, energy } = oneTooth(gear, ring, 12);
    let best = { E: Infinity };
    const at = z => {
      const e = energy(0, 0, z);
      if (e.E < best.E) best = { ...e, D: 0, phi: 0, z };
    };
    for (let k = -20; k < 20; k++) {
      at((k / 40) * pitch);
      yield;
    }
    for (let s = pitch / 80; s > 0.015; s /= 2)
      for (const d of [-s, s]) {
        at(best.z + d);
        yield;
      }
    return { ...best, ...inside(gear, ring).energy(0, 0, best.z), tip, tip2 };
  }
  // Play along the axis, and the energy while the inner part turns by one repeat of its atom rows.
  function feelBearing(gear, ring, { z }, repeats) {
    const part = oneTooth(gear, ring, 12),
      { energy } = inside(gear, ring);
    return feel(
      x => part.energy(0, 0, z + x).E,
      k => energy(0, (((2 * Math.PI) / repeats) * k) / 12, z).E,
      12
    );
  }
  /* Widest leak: every tooth of the ring separates two chambers, so each one has to touch the gear. Smallest free distance per tooth, van der Waals surface to surface, in a slice of 8 Å,
     and the largest of these numbers over all teeth and over the steps of the turn. twist: turn per Å along the axis of the ring, for slanted teeth. */
  function leak(gear, ring, { phi, z }, D, starts, teeth, twist, stages = 8) {
    const c = Math.cos(phi),
      s = Math.sin(phi),
      G = 4,
      tip = outside(gear),
      key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512,
      tips = [];
    let hollow = Infinity,
      re = 0,
      im = 0,
      worst = -Infinity;
    for (let i = 0; i < ring.size.length; i++) hollow = Math.min(hollow, Math.hypot(ring.pos[3 * i], ring.pos[3 * i + 1]));
    for (let i = 0; i < ring.size.length; i++) {
      const p = ring.pos[3 * i],
        q = ring.pos[3 * i + 1],
        r = Math.hypot(p, q),
        a = Math.atan2(q, p) - twist * ring.pos[3 * i + 2];
      if (r < hollow + 3) {
        re += Math.cos(teeth * a);
        im += Math.sin(teeth * a);
      }
      if (r < hollow + 8 && Math.abs(ring.pos[3 * i + 2] + z) < 4)
        tips.push([c * p - s * q, s * p + c * q, ring.pos[3 * i + 2] + z, ring.size[i], a]);
    }
    const first = Math.atan2(im, re) / teeth;
    for (const t of tips) t[4] = ((Math.round(((t[4] - first) / 2 / Math.PI) * teeth) % teeth) + teeth) % teeth;
    for (let k = 0; k < stages; k++) {
      const spin = (((2 * Math.PI) / starts) * k) / stages,
        { pos, size } = turned(gear, spin),
        box = new Map(),
        C = Math.cos((starts / teeth) * spin),
        S = Math.sin((starts / teeth) * spin),
        list = Array(teeth).fill(3 * G);
      for (let i = 0; i < size.length; i++) {
        const x = pos[3 * i],
          y = pos[3 * i + 1],
          w = pos[3 * i + 2];
        if (Math.abs(w) > 16 || Math.hypot(x, y) < tip - 20) continue;
        const g = key(Math.floor(x / G), Math.floor(y / G), Math.floor(w / G));
        (box.get(g) || box.set(g, []).get(g)).push([x, y, w, size[i]]);
      }
      for (const [p, q, w, r, n] of tips) {
        const x = C * p - S * q - D,
          y = S * p + C * q,
          X = Math.floor(x / G),
          Y = Math.floor(y / G),
          Z = Math.floor(w / G);
        for (let u = X - 3; u <= X + 3; u++)
          for (let v = Y - 3; v <= Y + 3; v++)
            for (let t = Z - 3; t <= Z + 3; t++)
              for (const b of box.get(key(u, v, t)) || []) {
                const d = Math.hypot(b[0] - x, b[1] - y, b[2] - w) - b[3] - r;
                if (d < list[n]) list[n] = d;
              }
      }
      worst = Math.max(worst, ...list);
    }
    return worst;
  }
  /* The first look around takes one turn after the other, and each has its own best distance. Wide tips that lie flat on each other can hold together more strongly than teeth that mesh.
     So the deepest place counts, as long as it holds together by a fair share of the strongest one. way: -1 if a smaller distance is deeper, 1 inside a ring. */
  function deepest(list, way) {
    const low = Math.min(...list.map(q => q.E)),
      ok = list.filter(q => q.E <= 0.2 * low && q.gap > -1.2);
    return (ok.length ? ok : list).reduce((a, b) => (way * (b.D - a.D) > 0.3 || (Math.abs(b.D - a.D) <= 0.3 && b.E < a.E) ? b : a));
  }
  // Best place inside the ring, as in find(). The gear starts where the tips just miss each other and moves outward.
  // starts: teeth of the gear. With one tooth more in the ring, the parts touch all around. Then the distance has to suit every step of the turn, not only the first one.
  function* findInside(gear, ring, teeth, rise, starts = 0) {
    const slab = ({ pos, size, deep }, h) => {
      const l = [];
      for (let i = 0; i < size.length; i++) if (Math.abs(pos[3 * i + 2]) < h) l.push(i);
      return {
        pos: Float64Array.from(l.flatMap(i => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]])),
        size: Float32Array.from(l, i => size[i]),
        deep: Float32Array.from(l, i => deep[i])
      };
    };
    let { tip, tip2, energy } = inside(slab(gear, 5), slab(ring, 5 + CUT + rise));
    const pitch = (2 * Math.PI) / teeth,
      first = Math.max(0, tip2 - tip - 3.5);
    let best = { E: Infinity };
    const at = (D, phi, z) => {
      if (D < 0) return Infinity;
      const e = energy(D, phi, z);
      if (e.E < best.E) best = { ...e, D, phi, z };
      return e.E;
    };
    const approach = function* (phi, z, from, to) {
      let low = Infinity;
      for (let D = from; D < to; D += 0.5) {
        const E = at(D, phi, z);
        yield;
        if (E > low + 0.5 && (low < 0 || (E > 1e5 && D > from + 3))) return;
        low = Math.min(low, E);
      }
    };
    const all = [];
    for (let k = 0; k < 20; k++) {
      best = { E: Infinity };
      yield* approach((k / 20) * pitch, 0, first, first + 16);
      if (best.E < Infinity) all.push(best);
    }
    best = deepest(all, 1);
    const { D, phi } = best;
    for (let k = 1; k < 4; k++)
      for (const d of [-0.05, 0, 0.05]) yield* approach(phi + d * pitch, (k / 4) * rise, Math.max(0, D - 1), D + 4);
    if (teeth === starts + 1) {
      const thick = teeth > 12 ? 12 : 99,
        flat = slab(gear, thick),
        wide = slab(ring, thick + CUT + rise),
        all = inside(flat, wide).energy,
        stages = [1, 2, 3, 4, 5].map(k => {
          const spin = (((2 * Math.PI) / starts) * k) / 6,
            { energy } = inside(turned(flat, spin), wide);
          return (D, phi, z) => energy(D, phi + (starts / teeth) * spin, z).E;
        }),
        { z } = best;
      let calm = { worst: Infinity };
      for (let D = 0; D < 12; D += 0.5)
        for (let k = 0; k < 40; k++) {
          const phi = (k / 40) * pitch,
            e = all(D, phi, z);
          yield;
          if (e.E > 0) continue;
          let worst = e.E;
          for (const s of stages) {
            worst = Math.max(worst, s(D, phi, z));
            yield;
            if (worst > Math.min(0, calm.worst)) break;
          }
          if (worst < calm.worst) calm = { ...e, D, phi, z, worst };
        }
      if (calm.worst < 0) {
        for (let s = 0.3; s > 0.06;) {
          const w = calm.worst;
          for (const [a, b] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1]
          ]) {
            const D = Math.max(0, calm.D + a * s),
              phi = calm.phi + (b * s) / tip2,
              e = all(D, phi, z);
            let worst = e.E;
            for (const q of stages) worst = Math.max(worst, q(D, phi, z));
            yield;
            if (worst < calm.worst) calm = { ...e, D, phi, z, worst };
          }
          if (calm.worst > w - 1e-6) s /= 2;
        }
        const e = inside(gear, ring).energy(calm.D, calm.phi, z);
        return { ...e, D: calm.D, phi: calm.phi, z, tip, tip2, calm: true };
      }
    }
    ({ energy } = inside(gear, ring));
    best = { ...best, E: Infinity };
    at(best.D, best.phi, best.z); // the search used a thin slice, the last steps use everything
    for (let s = 0.3; s > 0.015;) {
      const { D, phi, z, E } = best;
      for (const [a, b, c] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ]) {
        at(D + a * s, phi + (b * s) / tip2, z + c * s);
        yield;
      }
      if (best.E > E - 1e-6) s /= 2;
    }
    return { ...best, tip, tip2 };
  }
  /* Best place for the second gear: distance D of the axes, turn phi and shift z along the first axis. other: the second gear if it is not a copy. teeth: its number of teeth, rise: how far
     apart equal atoms are along a tooth. Written as steps, so that the page stays responsive. */
  function* find(gear, mirror, tilt, teeth, rise, other) {
    const { tip, tip2, energy } = contact(gear, mirror, tilt, other),
      both = tip + tip2,
      pitch = (2 * Math.PI) / teeth;
    let best = { E: Infinity };
    const at = (D, phi, z) => {
      const e = energy(D, phi, z);
      if (e.E < best.E) best = { ...e, D, phi, z };
      return e.E;
    };
    // From outside inwards until the gears push each other away.
    const approach = function* (phi, z, from) {
      let low = Infinity;
      for (let D = from; D > both - 12; D -= 0.5) {
        const E = at(D, phi, z);
        yield;
        if (E > low + 0.5) return;
        low = Math.min(low, E);
      }
    };
    const all = [];
    for (let k = 0; k < 20; k++) {
      best = { E: Infinity };
      yield* approach((k / 20) * pitch, 0, both + 3.5);
      all.push(best);
    }
    best = deepest(all, -1);
    const { D, phi } = best;
    for (let k = 1; k < 4; k++) for (const d of [-0.05, 0, 0.05]) yield* approach(phi + d * pitch, (k / 4) * rise, D + 1);
    for (let s = 0.3; s > 0.015;) {
      const { D, phi, z, E } = best;
      for (const [a, b, c] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ]) {
        at(D + a * s, phi + (b * s) / tip2, z + c * s);
        yield;
      }
      if (best.E > E - 1e-6) s /= 2;
    }
    return { ...best, tip, tip2 };
  }
  /* Two equal flat racks, tooth against tooth. The upper one is the lower one turned by half a turn about the direction of its teeth, or its mirror image (mirror). cell: atoms of one
     repeat as in contact(), but flat: [outward, s, y]. at(k, l): shift [s, y] of every repeat. Energies are per repeat, for endless racks. */
  function racks(cell, at, mirror) {
    const { pos, size, deep } = cell,
      n = size.length,
      a = at(1, 0),
      b = at(0, 1),
      A = Math.hypot(a.s, a.y),
      t = [a.s / A, a.y / A],
      q = [-t[1], t[0]],
      W = Math.abs(b.s * q[0] + b.y * q[1]);
    let tip = -Infinity,
      S = 0,
      Y = 0;
    for (let i = 0; i < n; i++) {
      tip = Math.max(tip, pos[3 * i]);
      S += pos[3 * i + 1] / n;
      Y += pos[3 * i + 2] / n;
    }
    const box = new Map(),
      key = (u, v, w) => (u + 512) * 1048576 + (v + 512) * 1024 + w + 512,
      P = [],
      far = 3 * W + 2 * A + 40,
      K = Math.ceil(far / A),
      L = Math.ceil(far / Math.hypot(b.s, b.y));
    for (let k = -K; k <= K; k++)
      for (let l = -L; l <= L; l++) {
        const c = at(k, l);
        if (Math.abs(c.s) > far || Math.abs(c.y) > far) continue;
        for (let i = 0; i < n; i++) {
          if (pos[3 * i] < tip - 14) continue;
          const p = [pos[3 * i] - tip, pos[3 * i + 1] - S + c.s, pos[3 * i + 2] - Y + c.y, i],
            g = key(...p.slice(0, 3).map(v => Math.floor(v / CUT)));
          (box.get(g) || box.set(g, []).get(g)).push(p);
        }
      }
    // Outward coordinates count from the tips, the others from the middle of the repeat. D: distance between the two tip planes, negative when the teeth overlap.
    const energy = (D, across, along) => {
      let E = 0,
        gap = Infinity;
      for (let i = 0; i < n; i++) {
        const x = D - pos[3 * i] + tip;
        if (x > CUT) continue;
        const s = pos[3 * i + 1] - S,
          y = pos[3 * i + 2] - Y,
          f = s * t[0] + y * t[1] + along,
          g = across + (mirror ? 1 : -1) * (s * q[0] + y * q[1]),
          u = f * t[0] + g * q[0],
          v = f * t[1] + g * q[1],
          X = Math.floor(x / CUT),
          U = Math.floor(u / CUT),
          V = Math.floor(v / CUT);
        for (let e = X - 1; e <= X + 1; e++)
          for (let c = U - 1; c <= U + 1; c++)
            for (let d = V - 1; d <= V + 1; d++)
              for (const p of box.get(key(e, c, d)) || []) {
                const r2 = (p[0] - x) ** 2 + (p[1] - u) ** 2 + (p[2] - v) ** 2;
                if (r2 > CUT * CUT) continue;
                const z = size[i] + size[p[3]],
                  o = ((z * z) / Math.max(r2, 1)) ** 3;
                E += Math.sqrt(deep[i] * deep[p[3]]) * (o * o - 2 * o);
                gap = Math.min(gap, Math.sqrt(r2) - z);
              }
      }
      return { E, gap };
    };
    return { tip, middle: [S, Y], t, q, W, A, energy };
  }
  function* findRacks(cell, at, mirror) {
    const R = racks(cell, at, mirror),
      { W, A, energy } = R;
    let best = { E: Infinity };
    const go = (D, across, along) => {
      const e = energy(D, across, along);
      if (e.E < best.E) best = { ...e, D, across, along };
      return e.E;
    };
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 4; j++) {
        let low = Infinity;
        for (let D = 3.5; D > -12; D -= 0.5) {
          const E = go(D, (i / 24) * W, (j / 4) * A);
          yield;
          if (E > low + 0.5) break;
          low = Math.min(low, E);
        }
      }
    for (let s = 0.3; s > 0.01;) {
      const { D, across, along, E } = best;
      for (const [a, b, c] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ]) {
        go(D + a * s, across + b * s, along + c * s);
        yield;
      }
      if (best.E > E - 1e-6) s /= 2;
    }
    return { ...R, ...best };
  }
  /* How freely two parts move once they are placed. side(x): energy with one part shifted by x Å against the flanks. move(k): energy at step k of the shared
     motion, out of `steps`. play is the distance between the two resting places, one at each flank. low and high: energy while moving. */
  function* feel(side, move, steps) {
    const rest = [];
    for (const way of [-1, 1]) {
      let last = Infinity,
        at = 0,
        down = true;
      for (let x = 0; x < 8; x += 0.1) {
        const E = side(way * x);
        yield;
        if (E > 0) break;
        if (E < last) down = true;
        else if (down) {
          at = Math.max(0, x - 0.1);
          down = false;
        }
        last = E;
      }
      rest.push(at);
    } // from the last dip on one side to the last dip on the other: flanks stick lightly, so there is a dip at each of them
    let low = Infinity,
      high = -Infinity;
    for (let k = 0; k < steps; k++) {
      const E = move(k);
      yield;
      low = Math.min(low, E);
      high = Math.max(high, E);
    }
    return { play: rest[0] + rest[1], low, high };
  }
  // Only the outer shell of a gear, turned by `spin` about its axis. Nothing further inside reaches the partner.
  function shell({ pos, size, deep }) {
    let t = outside({ pos, size });
    const l = [];
    for (let i = 0; i < size.length; i++) if (Math.hypot(pos[3 * i], pos[3 * i + 1]) > t - 14) l.push(i);
    return {
      pos: Float64Array.from(l.flatMap(i => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]])),
      size: Float32Array.from(l, i => size[i]),
      deep: Float32Array.from(l, i => deep[i])
    };
  }
  function turned({ pos, size, deep }, spin) {
    const c = Math.cos(spin),
      s = Math.sin(spin),
      p = pos.slice();
    for (let i = 0; i < p.length; i += 3) {
      p[i] = c * pos[i] - s * pos[i + 1];
      p[i + 1] = s * pos[i] + c * pos[i + 1];
    }
    return { pos: p, size, deep };
  }
  // The same for a gear inside a ring.
  function feelInside(gear, ring, { ratio }, { phi, z, tip2 }, D, starts) {
    const g = shell(gear),
      still = inside(g, ring),
      steps = 24;
    return feel(
      x => still.energy(D, phi + x / tip2, z).E,
      k => {
        const spin = (((2 * Math.PI) / starts) * k) / steps;
        return inside(turned(g, spin), ring).energy(D, phi + ratio * spin, z).E;
      },
      steps
    );
  }
  /* A round rack, whose teeth are closed rings, is the first part and slides along its axis while the gear turns. way: 1 or -1, which way round. A step of one tooth: `pitch`. */
  const rackAt = (still, { teeth, pitch }, { phi, z }, D, way, t) =>
    still.energy(D, phi + ((way * 2 * Math.PI) / teeth) * t, z - pitch * t).E;
  function wayRack(rack, gear, tilt, step, best) {
    const still = contact(shell(rack), false, tilt, shell(gear)),
      peak = way => Math.max(...[1, 2, 3, 4, 5, 6, 7].map(k => rackAt(still, step, best, best.D + 0.5, way, k / 8)));
    return peak(1) < peak(-1) ? 1 : -1;
  }
  function feelRack(rack, gear, tilt, step, best, D, way) {
    const still = contact(shell(rack), false, tilt, shell(gear));
    return feel(
      x => still.energy(D, best.phi + x / best.tip2, best.z).E,
      k => rackAt(still, step, best, D, way, k / 24),
      24
    );
  }
  // For two gears or worm and wheel. best: from find(), D: distance of the axes, starts: teeth of the first part, ratio: turns of the second per turn of the first.
  function feelGears(gear, other, { mirror, tilt, sense, ratio }, { phi, z, tip2 }, D, starts) {
    const g = shell(gear),
      o = shell(other),
      still = contact(g, mirror, tilt, o),
      steps = 24;
    return feel(
      x => still.energy(D, phi + x / tip2, z).E,
      k => {
        const spin = (((2 * Math.PI) / starts) * k) / steps;
        return contact(turned(g, spin), mirror, tilt, o).energy(D, phi + sense * ratio * spin, z).E;
      },
      steps
    );
  }
  /* A nut around a screw, both on the axis z. Atoms as in contact(), all given in the ring frame. Only a window is compared: a piece of the thread one tooth
     long and about 50 Å wide. grow widens the nut a little without changing its shape, which stands for one or a few repeats more. */
  function nest(screw, nut, pitch) {
    const radius = (g, i) => Math.hypot(g.pos[3 * i], g.pos[3 * i + 1]);
    let tip = 0,
      inner = Infinity;
    for (let i = 0; i < screw.size.length; i++) tip = Math.max(tip, radius(screw, i));
    for (let i = 0; i < nut.size.length; i++) inner = Math.min(inner, radius(nut, i));
    const wide = Math.min(Math.PI, 25 / tip),
      list = [],
      box = new Map(),
      key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512;
    for (let i = 0; i < nut.size.length; i++)
      if (radius(nut, i) < inner + 14 && Math.abs(Math.atan2(nut.pos[3 * i + 1], nut.pos[3 * i])) < wide + 15 / tip)
        list.push([radius(nut, i), Math.atan2(nut.pos[3 * i + 1], nut.pos[3 * i]), nut.pos[3 * i + 2], nut.size[i], nut.deep[i]]);
    const out = [];
    for (let i = 0; i < screw.size.length; i++)
      if (
        radius(screw, i) > tip - 14 &&
        Math.abs(screw.pos[3 * i + 2]) <= pitch / 2 &&
        Math.abs(Math.atan2(screw.pos[3 * i + 1], screw.pos[3 * i])) < wide
      )
        out.push(i);
    for (const i of out) {
      const k = key(...[0, 1, 2].map(d => Math.floor(screw.pos[3 * i + d] / CUT)));
      (box.get(k) || box.set(k, []).get(k)).push(i);
    }
    const energy = (grow, phi, z) => {
      let E = 0,
        gap = Infinity;
      for (const [r, t, h, s0, w0] of list) {
        const R = r + grow;
        if (R > tip + CUT) continue;
        const x = R * Math.cos(t + phi),
          y = R * Math.sin(t + phi),
          w = h + z,
          X = Math.floor(x / CUT),
          Y = Math.floor(y / CUT),
          Z = Math.floor(w / CUT);
        if (Math.abs(w) > pitch / 2 + CUT) continue;
        for (let u = X - 1; u <= X + 1; u++)
          for (let v = Y - 1; v <= Y + 1; v++)
            for (let q = Z - 1; q <= Z + 1; q++) {
              const l = box.get(key(u, v, q));
              if (l)
                for (const j of l) {
                  const dx = screw.pos[3 * j] - x,
                    dy = screw.pos[3 * j + 1] - y,
                    dz = screw.pos[3 * j + 2] - w,
                    r2 = dx * dx + dy * dy + dz * dz;
                  if (r2 > CUT * CUT) continue;
                  const s = s0 + screw.size[j],
                    o = ((s * s) / Math.max(r2, 1)) ** 3;
                  E += Math.sqrt(w0 * screw.deep[j]) * (o * o - 2 * o);
                  gap = Math.min(gap, Math.sqrt(r2) - s);
                }
            }
      }
      return { E, gap };
    };
    return { tip, inner, energy };
  }
  // Best grow, turn and shift of the nut, or only turn and shift if `fixed`. Written as steps like find().
  function* findNut(screw, nut, pitch, rise, fixed) {
    const { tip, inner, energy } = nest(screw, nut, pitch);
    let best = { E: Infinity };
    const at = (grow, phi, z) => {
      const e = energy(grow, phi, z);
      if (e.E < best.E) best = { ...e, grow, phi, z };
      return e.E;
    };
    for (let k = 0; k < 20; k++)
      for (const phi of [0, rise / 2 / tip]) {
        const z = (k / 20 - 0.5) * pitch;
        if (fixed) {
          at(0, phi, z);
          yield;
          continue;
        }
        let low = Infinity;
        for (let g = tip + 2.5 - inner; g > tip - 12 - inner; g -= 0.5) {
          const E = at(g, phi, z);
          yield;
          if (E > low + 0.5) break;
          low = Math.min(low, E);
        }
      }
    for (let s = 0.3; s > 0.015;) {
      const { grow, phi, z, E } = best;
      for (const [a, b, c] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ]) {
        if (a && fixed) continue;
        at(grow + a * s, phi + (b * s) / tip, z + c * s);
        yield;
      }
      if (best.E > E - 1e-6) s /= 2;
    }
    return { ...best, tip, inner };
  }
  return {
    findSpline,
    feelSpline,
    findBearing,
    feelBearing,
    leak,
    wayRack,
    feelRack,
    findInside,
    feelInside,
    matrix,
    crossing,
    sense,
    contact,
    find,
    feel,
    feelGears,
    racks,
    findRacks,
    nest,
    findNut
  };
})();
if (typeof module !== 'undefined') module.exports = Mesh;
