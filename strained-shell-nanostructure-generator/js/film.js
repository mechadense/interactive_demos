'use strict';
// Plays the two recorded breaks from films.js: the ring in 3D and the length of the bond over time.
{
  const PER_SECOND = 400, // simulated femtoseconds per second of film
    PAST = 0.5; // a bond stretched by more than this is drawn as open
  const gl = View3D($('filmGL'));
  let film = null,
    time = 0,
    playing = false,
    fresh = true, // nothing played yet: the still picture shows the open bond
    view = null,
    near = 1,
    waiting = false;

  // Unpacks a recording. Atoms are numbered repeat by repeat, all the way around the ring.
  function unpackFilm(o) {
    const n = o.cell.length / 3,
      total = n * o.repeats,
      pieces = o.start.length / 3 / n,
      rest = new Float64Array(3 * total);
    for (let k = 0; k < o.repeats; k++)
      for (let i = 0; i < n; i++) {
        const at = 3 * (k * n + i),
          p = k < pieces ? o.start.slice(at, at + 3) : M.rotate(o.cell.slice(3 * i, 3 * i + 3), k * o.turn);
        rest.set(p, at);
      }
    // The bonds of one repeat in the middle of the piece stand for those of every repeat.
    const middle = Math.floor(pieces / 2) * n,
      pattern = o.bonds.filter(([i]) => i >= middle && i < middle + n).map(([i, j]) => [i - middle, j - middle]);
    const bonds = Array.from({ length: o.repeats }, (_, k) => pattern.map(([i, j]) => [k * n + i, (k * n + j + total) % total])).flat();
    const moves = Int8Array.from(atob(o.moves), c => c.charCodeAt(0)),
      size = 3 * (o.free[1] - o.free[0]);
    const at = t => {
      const X = rest.slice(),
        f = Math.max(0, Math.min(o.count - 1, t / o.frame)),
        a = Math.min(o.count - 2, Math.floor(f)),
        part = f - a;
      for (let i = 0; i < size; i++) X[3 * o.free[0] + i] += (moves[a * size + i] * (1 - part) + moves[(a + 1) * size + i] * part) * o.step;
      return X;
    };
    const length = (X, i, j) => Math.hypot(X[3 * i] - X[3 * j], X[3 * i + 1] - X[3 * j + 1], X[3 * i + 2] - X[3 * j + 2]);
    const curve = Array.from({ length: o.count }, (_, f) => length(at(f * o.frame), ...o.broken) / o.length - 1);
    return {
      ...o,
      n,
      bonds,
      at,
      stretchOf: (X, i, j) => length(X, i, j) / o.length - 1,
      curve,
      end: (o.count - 1) * o.frame,
      reach: Math.max(...Array.from({ length: total }, (_, i) => Math.hypot(rest[3 * i], rest[3 * i + 1])))
    };
  }

  // Camera in the ring's own axes, z is the ring axis. The broken bond sits at the upper right.
  function aimAt() {
    const X = film.at(0),
      [i, j] = film.broken,
      a = Math.atan2(X[3 * i + 1] + X[3 * j + 1], X[3 * i] + X[3 * j]) - Math.PI / 3,
      f = unit([0.45 * Math.sin(a), -0.45 * Math.cos(a), 1]),
      r = unit(cross([-Math.sin(a), Math.cos(a), 0], f));
    view = [r, cross(f, r), f];
    near = 1;
  }

  function drawFilm() {
    if (!$('filmGL').clientWidth || !film) return;
    const X = film.at(time),
      spot = i => [X[3 * i], X[3 * i + 1], X[3 * i + 2]],
      share = c => c.map(v => v / 255),
      still = share([205, 209, 214]),
      grey = share([128, 134, 144]),
      purple = share(PURPLE),
      limit = as(film.mat, b => b.limit),
      hot = new Set(),
      sticks = [];
    const moving = i => i >= film.free[0] && i < film.free[1];
    for (const [i, j] of film.bonds) {
      const s = film.stretchOf(X, i, j);
      if (s > limit) hot.add(i).add(j);
      if (s < PAST) sticks.push(...spot(i), 0.17, ...spot(j), ...[i, j].flatMap(q => (s > limit ? purple : moving(q) ? grey : still)));
    }
    const balls = Array.from({ length: X.length / 3 }, (_, i) => [
      ...spot(i),
      0.36,
      ...(hot.has(i) ? purple : moving(i) ? grey : still)
    ]).flat();
    const [g, w, h] = context($('film'));
    if (gl) {
      gl.set(Float32Array.from(balls), Float32Array.from(sticks));
      gl.draw(view, [0, 0, 0], (near * Math.min(w, h)) / 2 / (film.reach + 1.5), film.reach * 1.5 + 5, [{ m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], o: [0, 0, 0] }]); // prettier-ignore
    } else {
      g.fillStyle = '#10131a';
      g.font = '15px Literata,serif';
      g.fillText('This view needs WebGL 2.', 12, 60);
    }
    drawCurve(limit);
  }

  // Stretch of the bond over time, with the present moment marked.
  const LEFT = 52;
  function drawCurve(limit) {
    const [g, w, h] = context($('filmCurve')),
      style = getComputedStyle(document.body),
      soft = getComputedStyle($('filmText')).color,
      top = 1.4,
      low = -0.15,
      bottom = h - 40,
      x = t => LEFT + (t / film.end) * (w - LEFT - 8),
      y = s => 30 + ((top - s) / (top - low)) * (bottom - 30);
    g.font = '14px Literata,serif';
    g.fillStyle = style.color;
    g.fillText('Stretch of this bond', 0, 14);
    g.lineWidth = 1;
    g.strokeStyle = g.fillStyle = soft;
    for (const s of [0, 0.5, 1]) {
      g.globalAlpha = s ? 0.2 : 0.6;
      g.beginPath();
      g.moveTo(LEFT, y(s));
      g.lineTo(w - 8, y(s));
      g.stroke();
      g.globalAlpha = 1;
      g.fillText(Math.round(s * 100) + ' %', 0, y(s) + 5);
    }
    for (let p = 0; p * 1000 <= film.end; p++) g.fillText(String(p), x(p * 1000) - 4, bottom + 18);
    g.fillText('picoseconds', w - 8 - g.measureText('picoseconds').width, bottom + 36);
    g.strokeStyle = css(PURPLE);
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(LEFT, y(limit));
    g.lineTo(w - 8, y(limit));
    g.stroke();
    g.setLineDash([]);
    g.lineWidth = 2;
    g.strokeStyle = style.color;
    g.beginPath();
    film.curve.forEach((s, f) => g.lineTo(x(f * film.frame), y(s)));
    g.stroke();
    g.strokeStyle = '#ff5fae';
    g.beginPath();
    g.moveTo(x(time), 24);
    g.lineTo(x(time), bottom);
    g.stroke();
  }
  const filmSoon = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      drawFilm();
    });
  };

  function setPlaying(on) {
    playing = on;
    $('filmPlay').setAttribute('aria-pressed', on);
    if (!on) return;
    if (fresh) time = 0;
    fresh = false;
    let last = performance.now();
    const go = now => {
      if (!playing) return;
      if (!$('film').clientWidth) return setPlaying(false); // the section was left
      time += (Math.min(100, now - last) / 1000) * PER_SECOND;
      last = now;
      if (time > film.end) time = 0;
      drawFilm();
      requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }
  function pickFilm() {
    film = unpackFilm(FILMS[$('filmPick').value]);
    if (!playing) {
      fresh = true;
      time = Math.min(film.end, film.opened + 400);
    } else time = 0;
    $('filmText').textContent =
      `Bare diamond rod with 8 atoms per crystal slice, ${film.repeats} crystal slices, ${film.T} K. The most stretched bonds are at ${(film.stretch * 100).toFixed(1)} %. ` +
      (film.closed
        ? `One bond opens and closes again ${((film.closed - film.opened) / 1000).toFixed(1)} ps later.`
        : 'One bond opens and stays open. The bonds around it hold.');
    aimAt();
    filmSoon();
  }

  $('filmPlay').onclick = () => setPlaying(!playing);
  $('filmPick').addEventListener('input', pickFilm);
  {
    const c = $('film');
    let last = null;
    tapToTurn(c);
    const two = twoFingers(c, (dx, dy, k) => {
      near = Math.max(0.5, Math.min(8, near * k));
      filmSoon();
    });
    c.addEventListener('pointerdown', e => {
      last = [e.clientX, e.clientY];
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', e => {
      if (two()) last = null;
      if (!last) return;
      const dx = (e.clientX - last[0]) * 0.008,
        dy = (e.clientY - last[1]) * 0.008;
      last = [e.clientX, e.clientY];
      const [r, u, f] = view,
        f2 = unit(add(add(f, r, -dx), u, dy)),
        r2 = unit(add(r, f2, -dot(r, f2)));
      view = [r2, cross(f2, r2), f2];
      filmSoon();
    });
    for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => (last = null));
    c.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        near = Math.max(0.5, Math.min(8, near * Math.exp(-e.deltaY * 0.0015)));
        filmSoon();
      },
      { passive: false }
    );
    c.addEventListener('dblclick', () => {
      aimAt();
      filmSoon();
    });
  }
  // Clicking or dragging in the curve picks the moment.
  const seek = e => {
    if (!e.buttons) return;
    setPlaying(false);
    fresh = false;
    time = Math.max(0, Math.min(film.end, ((e.offsetX - LEFT) / ($('filmCurve').clientWidth - LEFT - 8)) * film.end));
    filmSoon();
  };
  for (const t of ['pointerdown', 'pointermove']) $('filmCurve').addEventListener(t, seek);
  new ResizeObserver(filmSoon).observe($('film'));
  pictureMenu($('film'), $('filmGL'), drawFilm, () => `break-${$('filmPick').value}`);
  pickFilm();
}
