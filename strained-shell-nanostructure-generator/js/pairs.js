'use strict';
/* Pairs section: any two gears next to each other, or one inside the other. The parts come from the generator in app.js (window.Rings), each with its own crystal and
   tooth number. mesh.js then moves them as rigid bodies until they fit. */
{
  const $ = id => document.getElementById(id),
    R = window.Rings,
    list = R.list(),
    idOf = q => `${q.dir} ${q.key}`;
  const ring = { 110: '⟨1 1 0⟩', 100: '⟨1 0 0⟩', 111: '⟨1 1 1⟩' };
  // name: [A, B] as [example, crystal, teeth, inward, mirrored]
  const PAIRS = [
    ['45° teeth and three nested lattices each', ['110 twist3', 'C', 24], ['110 twist3', 'C', 24, false, true]],
    ['Gears with 45° teeth, axes parallel', ['110 diagonal', 'C', 16], ['110 diagonal', 'C', 24, false, true]],
    ['Gears with 45° teeth, axes at 90°', ['110 diagonal', 'C', 16], ['110 diagonal', 'C', 24]],
    ['Pump: twisted gear in a ring with one tooth more', ['110 rotor', 'C', 4], ['110 stator', 'C', 5, true]],
    ['Spline: gear that slides in a ring', ['110 thin6', 'C', 6], ['110 slot6', 'C', 6, true]],
    ['Large spline with 24 teeth', ['110 wide', 'C', 24], ['110 spline', 'C', 24, true]],
    ['Drexler’s large bearing', ['110 shaft', 'C', 0], ['110 housing', 'C', 0, true]],
    ['Slide bearing with two teeth', ['110 journal', 'C', 0], ['110 sleeve', 'C', 0, true]],
    ['Round rack and straight gear', ['110 round', 'C', 0], ['110 gear', 'C', 24]],
    ['Diamond gear with two lattices and silicon gear', ['110 high2', 'C', 24], ['110 gear', 'Si', 24]],
    ['Gear in a ring with inner teeth', ['110 gear', 'C', 24], ['110 inner', 'C', 30, true]],
    ['Gear in a ring with one tooth more', ['110 rotor6', 'C', 6], ['110 stator7', 'C', 7, true]],
    ['Gears with four nested lattices', ['110 stack4', 'C', 20], ['110 stack4', 'C', 20]],
    ['Two gears with two lattices each', ['110 step', 'C', 24], ['110 step', 'C', 24]],
    ['Gear with two lattices in a ring', ['110 step', 'C', 24], ['110 pump', 'C', 30, true]],
    ['Gears with rods along ⟨1 1 1⟩, trapezoid teeth', ['111 gear112', 'C', 39], ['111 gear112', 'C', 39]],
    ['Two lattices each, rods along ⟨1 1 1⟩', ['111 step112', 'C', 30], ['111 step112', 'C', 30]]
  ];
  // These need more than two gears or rings: they are made on the Rings page.
  const MORE = [
    ['nut', 'Screw and nut', 0],
    ['worm', 'Worm drive', 0],
    ['racks', 'Flat 45° racks, crossed', 1]
  ];
  const state = { A: {}, B: {} },
    level = { A: true, B: true },
    built = { A: null, B: null },
    cache = new Map();
  const own = { A: null, B: null };
  let fit = null,
    spin = 0,
    turning = false,
    timer = 0,
    feeler = 0,
    cam = null,
    zoom = 1,
    shift = [0, 0],
    look = 'full',
    paint = 'strain',
    elements = false,
    queued = false,
    open = false;

  const options = () =>
    [...new Set(list.map(q => q.dir))]
      .map(
        d =>
          `<optgroup label="Rods along ${ring[d]}">${list
            .filter(q => q.dir === d)
            .map(q => `<option value="${idOf(q)}">${q.name}, ${q.out} outward</option>`)
            .join('')}</optgroup>`
      )
      .join('') +
    '<optgroup label="Own drawing"><option value="own">Now on the Rings page</option><option value="file" hidden>From a file</option></optgroup>';
  const side =
    s => `<section id="side${s}"><h2>Part ${s}</h2><div class="row"><select data-k="key" aria-label="Shape of part ${s}">${options()}</select></div>
<div class="row" role="group" aria-label="Crystal of part ${s}">${Object.entries(R.CRYSTAL)
      .map(([m, t]) => `<button data-m="${m}" aria-pressed="false">${t[0].toUpperCase() + t.slice(1)}</button>`)
      .join('')}</div>
<div class="row"><label>Teeth: <output data-o="teeth"></output><input data-k="teeth" type="range" min="3" max="60" aria-label="Teeth of part ${s}"></label></div>
${s === 'B' ? '<div class="row"><label><input data-k="inner" type="checkbox"> Teeth pointing inward, around part A</label><label><input data-k="mirror" type="checkbox"> Mirror image</label></div>' : ''}
<p data-o="text" role="status"></p><div class="row"><span>Open on the Rings page</span><button data-do="ring">As ring</button><button data-do="flat">Flat</button><span>Save part ${s}</span><button data-file="mol">MOL</button><button data-file="xyz">XYZ</button></div></section>`;
  $('pairs').innerHTML =
    `<div class="row"><button id="twoTurn" class="play" aria-pressed="false" disabled>Turn</button><label>Examples <select id="pairList"><option value="">Own choice</option>${PAIRS.map(([t], i) => `<option value="${i}">${t}</option>`).join('')}${[
      'Threads, on the Rings page',
      'Flat parts, on the Rings page'
    ]
      .map(
        (g, i) =>
          `<optgroup label="${g}">${MORE.filter(q => q[2] === i)
            .map(([k, t]) => `<option value="${k}">${t}</option>`)
            .join('')}</optgroup>`
      )
      .join('')}</select></label></div>
<div id="stage"><canvas id="two" role="img" aria-label="Two parts in contact"></canvas><canvas id="twoGL" class="gl" aria-hidden="true"></canvas></div>
<p id="pairWorst"></p>
<div class="modes" id="twoModes"><button data-paint2="strain">Strain</button><button data-paint2="el">Element</button><i></i><button data-look="full">Full size</button><button data-look="ball">Balls</button><button data-look="stick">Bonds</button></div>
<div class="row" id="flatRow"><span>Cut ends flat through the teeth</span><label><input data-flat="A" type="checkbox"> Part A</label><label><input data-flat="B" type="checkbox"> Part B</label></div>
<p id="pairWarn" role="status" hidden></p>
<div class="row"><label>Speed <input id="twoSpeed" type="range" min="-1.5" max="1.5" step="0.1" value="0"></label><label id="openBox" hidden><input id="cutOpen" type="checkbox" checked> Outer ring cut open</label><label id="heldBox" hidden><input id="held" type="checkbox" checked autocomplete="off"> Hold the ring still</label><button id="twoFace">Along the axis</button><button id="twoTilt">Tilted</button><button id="twoNear">Closer / whole</button><label>Length shown: <output id="twoLongOut"></output><input id="twoLong" type="range" min="2" max="40" step="0.5" value="3.5"></label><label id="gapBox">Extra distance: <output id="twoGapOut"></output><input id="twoGap" type="range" min="0" max="3" step="0.1" value="0.5"></label><span>Save the pair</span><button data-both="mol">MOL</button><button data-both="xyz">XYZ</button><button id="pairSave">Drawings</button><button id="pairLoad">Load drawings</button><input id="pairFile" type="file" accept=".json,.txt" hidden></div>
<p id="pairSays" role="status"></p><p id="pairFeel" role="status"></p>
<div id="sides">${side('A')}${side('B')}</div>
<details><summary>Rules for a good pair</summary><p>Both parts need nearly the same distance between two teeth where they touch. Their crystals and their tooth numbers can differ. Twelve crystal slices of diamond are nearly as wide as eight crystal slices of silicon (3.03 and 3.07 nm), so those teeth fit.</p>
<p>Inside a ring the teeth of the ring sit closer to the axis than its neutral fiber, those of the gear sit farther out. The ring therefore needs more crystal slices per tooth, and the more so the smaller it is. With 24 teeth, 14 crystal slices in the ring suit 12 in the gear. With 4 teeth in 5, a gear with 8 crystal slices needs 16 in the ring, with 6 in 7 it needs 14. Such a pair has the tooth numbers of a progressive cavity pump. A pump also needs twisted teeth and enough height, so that closed chambers form and travel along the axis. The example has four teeth in five, slanted by 21° in the rotor and 35° in the housing. Both have the same distance between two teeth along the axis, and they need that to stay in contact all the way. The gaps then decide what can be pumped: hydrogen and helium are the smallest and slip through first. The chambers here are tiny. Larger ones need larger teeth, shaped more like those of real pumps.</p>
<p>Teeth shaped like a V centre themselves in the groove between two others. This allows contact without backlash, even with a passivated surface and with two different crystals.</p>
<p>Gears with slanted teeth on parallel axes need opposite slants: make part B a mirror image. A diamond crystal looks the same in a mirror, so such a part can be made. Without it the axes cross.</p></details>
<details><summary>Limits of this picture</summary><p>Each part is relaxed alone. Then both move as rigid bodies, with rough van der Waals forces between them. The teeth do not give way to each other, and heat is left out of the contact. At the proposed speeds of a few mm/s, heat from friction should hardly matter. The small arrows: x points from A to B, z along the axis of A. The three analyses are explained on the Rings page.</p><p>Drexler’s large bearing is the exception: its two rings are relaxed while they press on each other. Each ring feels the other one as evenly smeared around the axis. It was rebuilt here from the bonds in the <a href="https://github.com/mooreth/nanodynamics2/tree/main/Tutorials/Large_Bearing">original coordinates</a>. Those rings are up to 0.9 Å larger in radius, because they were relaxed with other forces between the atoms.</p></details>`;
  const gpu = View3D($('twoGL'));

  const scales = () => {
    if (open) R.scales(state.A.mat || 'C');
  };
  const el = (s, q) => $('side' + s).querySelector(q),
    entry = v => list.find(q => idOf(q) === v.key);
  function show() {
    for (const s of ['A', 'B']) {
      const v = state[s],
        e = entry(v),
        k = n => el(s, `[data-k="${n}"]`);
      k('key').value = v.key;
      k('teeth').value = v.teeth;
      el(s, '[data-do=flat]').hidden = !!e?.steps || (!e && own[s]?.design.wrap === 'steps');
      k('teeth').parentElement.hidden = !v.teeth;
      el(s, '[data-o=teeth]').textContent = v.teeth;
      for (const b of $('side' + s).querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === v.mat);
      if (s === 'B') {
        k('inner').checked = !!v.inner;
        k('inner').disabled = !!e?.steps;
        k('mirror').checked = !!v.mirror;
        k('mirror').disabled = !!v.inner;
      }
    }
    $('heldBox').hidden = !state.B.inner || state.A.teeth === state.B.teeth;
    document.querySelectorAll('[data-flat]').forEach(b => (b.checked = level[b.dataset.flat]));
    $('gapBox').hidden = !!state.B.inner && state.A.teeth === state.B.teeth;
    $('twoLongOut').textContent = (+$('twoLong').value).toFixed(1) + ' nm';
    $('twoGapOut').textContent = (+$('twoGap').value).toFixed(1) + ' Å';
    document.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === look));
    document.querySelectorAll('[data-paint2]').forEach(b => b.setAttribute('aria-pressed', b.dataset.paint2 === paint));
    scales();
  }
  function choose(i) {
    const [, ...both] = PAIRS[i];
    ['A', 'B'].forEach((s, j) => {
      const [key, mat, teeth, inner = false, mirror = false] = both[j];
      state[s] = { key, mat, teeth, inner, mirror };
    });
    $('pairList').value = i;
    $('held').checked = $('cutOpen').checked = true;
    $('twoGap').value = 0.5;
    $('twoLong').value = /Pump/.test(PAIRS[i][0]) ? 36 : /Slide bearing/.test(PAIRS[i][0]) ? 6 : 3.5;
    if (/Drexler/.test(PAIRS[i][0])) {
      paint = 'el';
      $('twoLong').value = 2;
    } else if (elements) paint = 'strain';
    elements = /Drexler/.test(PAIRS[i][0]); // shown in element colours, like the usual pictures of it
    cam = null;
    zoom = 1;
    shift = [0, 0];
    make();
  }

  const request = v => {
    const e = entry(v);
    return {
      ...(e ? { dir: e.dir, key: e.key } : { dir: own[v === state.A ? 'A' : 'B'].dir, design: own[v === state.A ? 'A' : 'B'].design }),
      mat: v.mat,
      teeth: v.teeth,
      inner: !!v.inner && !e?.steps
    };
  };
  function part(v, s) {
    const id = v.key === 'own' || v.key === 'file' ? null : [v.key, v.mat, v.teeth, !!v.inner, level[s], $('twoLong').value].join();
    if (id && cache.has(id)) return cache.get(id);
    const p = R.make({
      ...request(v),
      half: (entry(v)?.circles ?? !v.teeth) && state.B.teeth ? 45 : +$('twoLong').value * 5,
      even: level[s]
    });
    if (p && id) {
      cache.set(id, p);
      if (cache.size > 12) cache.delete(cache.keys().next().value);
    }
    return p;
  }
  const nm = x => (x / 10).toFixed(2) + ' nm',
    slant = p => Math.atan2(p.tooth[0], p.tooth[1]) - Math.round(Math.atan2(p.tooth[0], p.tooth[1]) / Math.PI) * Math.PI;
  function worst() {
    // one line for both parts, below the picture
    const out = $('pairWorst'),
      T = R.temp(),
      l = ['A', 'B'].map(s => (built[s] ? R.worst(built[s]) : Infinity)),
      s = l[0] <= l[1] ? 'A' : 'B',
      p = built[s];
    out.hidden = !p || !T;
    if (out.hidden) return;
    const busy = $('colour').value !== 'lone' && ['A', 'B'].some(q => built[q] && (!built[q].life || /computing/.test(built[q].life))),
      c = busy ? [214, 220, 230] : R.colour(l[s === 'A' ? 0 : 1]),
      text = R.lifetime(Math.min(...l)),
      dark = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] < 130;
    out.style.background = `rgb(${c})`;
    out.style.color = dark ? '#fff' : '#10131a';
    out.textContent = `Worst bond of both parts at ${T} K: ${busy ? 'still computing …' : text + (/universe/.test(text) ? '' : ` (part ${s})`) + WRONG}`;
  }
  const stretches = p => `+${(Math.max(...p.shape.m.stretch) * 100).toFixed(1)} %`;
  function tell(s) {
    const p = built[s];
    el(s, '[data-o=text]').textContent = p
      ? `Neutral fiber ⌀ ${(p.sys.R0 / 5).toFixed(1)} nm. ${p.single ? `${p.N} crystal slices around the ring. ` : `One tooth every ${nm(p.pitch)}, measured there. `}${p.circles && !p.single ? 'The teeth are closed rings around the axis. ' : ''}Bond stretch ${(Math.min(...p.shape.m.stretch) * 100).toFixed(1).replace('-', '−')} to +${(Math.max(...p.shape.m.stretch) * 100).toFixed(1)} %.${p.life ? ` Worst bond: ${p.life}` : ''}${p.rel.done ? '' : ' The relaxation stopped early.'}`
      : 'No ring comes out of this drawing. It needs at least two teeth.';
    worst();
  }
  const warn = t => {
    $('pairWarn').hidden = !t;
    $('pairWarn').textContent = t || '';
  };

  // Lifetimes of the bonds of one part at the chosen temperature.
  function lives(s) {
    const p = built[s];
    p.at = R.temp();
    R.hold(
      'part' + s,
      { sys: p.sys, X: p.rel.X, m: p.shape.m, hold: p.hold },
      () => built[s] === p,
      t => {
        p.life = t;
        tell(s);
      },
      dress
    );
  }
  // Makes both parts and looks for the place where they fit best.
  function make() {
    clearTimeout(timer);
    clearTimeout(feeler);
    fit = null;
    spin = 0;
    setTurning(false);
    $('twoTurn').disabled = true;
    show();
    warn('');
    $('pairFeel').textContent = '';
    $('pairSays').textContent = 'Relaxing both parts …';
    timer = setTimeout(() => {
      for (const s of ['A', 'B']) {
        const old = built[s],
          p = (built[s] = part(state[s], s));
        tell(s);
        if (p && (p !== old || p.at !== R.temp()) && (!p.life || p.at !== R.temp())) lives(s);
      }
      const { A, B } = built;
      if (!A || !B) {
        dress();
        return void ($('pairSays').textContent = '');
      }
      const inside = B.inner,
        mirror = !!state.B.mirror && !inside,
        tilt = inside || mirror ? 0 : Mesh.crossing(A.tooth, B.tooth),
        slides = A.circles,
        ratio = A.z / B.z,
        off = (Math.abs(slant(A) - slant(B)) * 180) / Math.PI;
      const bearing = inside && slides && B.circles;
      if (!bearing && (B.circles || (slides && inside))) {
        fit = null;
        dress();
        warn(
          'A round rack has to be part A, with a gear next to it as part B. Two round parts only fit into each other: part B then needs its teeth pointing inward.'
        );
        return void ($('pairSays').textContent = '');
      }
      const pressed = bearing && A.single && B.single;
      if (pressed) {
        const before = [stretches(A), stretches(B)];
        if (B.pressedOn !== A || A.pressedOn !== B) {
          if (!R.press(A, B)) {
            fit = null;
            dress();
            warn('These rings do not fit into each other. Try another ring size on the Rings page.');
            return void ($('pairSays').textContent = '');
          }
          A.pressedOn = B;
          B.pressedOn = A;
          A.before = before[0];
          B.before = before[1];
          for (const s of ['A', 'B']) {
            tell(s);
            lives(s);
          }
        }
      }
      const spline = inside && A.z === B.z && !bearing,
        now = {
          spline,
          bearing,
          pressed,
          slides: slides && !bearing,
          way: 1,
          inside,
          mirror,
          tilt,
          ratio,
          sense: inside ? 1 : Mesh.sense(mirror, tilt, A.tooth),
          best: null,
          tight: 0
        };
      fit = now;
      dress();
      $('pairSays').textContent = 'Looking for the best fit …';
      if (inside && B.z < A.z) {
        fit = null;
        warn('The ring needs at least as many teeth as the gear inside it.');
        $('pairSays').textContent = '';
        return;
      }
      if (inside && Math.abs(A.axial - B.axial) > 0.03 * Math.max(A.axial, B.axial))
        warn('Along the axis, the teeth of both parts have different distances. They stay in contact over a short height only.');
      else if (!inside && mirror && Math.min(off, 180 - off) > 3)
        warn(
          `The teeth slant differently by ${Math.min(off, 180 - off).toFixed(0)}°, but the axes are parallel. Take the same drawing for both, one as a mirror image.`
        );
      const job = bearing
        ? Mesh.findBearing(A.rig, B.rig, pressed ? 0.4 : A.pitch)
        : spline
          ? Mesh.findSpline(A.rig, B.rig, B.z, A.rise)
          : inside
            ? Mesh.findInside(A.rig, B.rig, B.z, A.rise, A.z)
            : Mesh.find(A.rig, mirror, tilt, B.z, A.rise, B.rig);
      const go = () => {
        if (fit !== now) return;
        for (const start = Date.now(); Date.now() - start < 16;) {
          const o = job.next();
          if (!o.done) continue;
          now.best = o.value;
          if (now.slides) now.way = Mesh.wayRack(A.rig, B.rig, now.tilt, { teeth: B.z, pitch: A.pitch }, now.best);
          now.tight = o.value.D;
          if (now.best.calm && $('twoGap').value === '0.5') $('twoGap').value = 0; // this place already suits the whole turn
          if ((now.misfit = !(o.value.E < 0) || o.value.gap < -1.2))
            warn(
              bearing
                ? 'These rings do not fit into each other. Try another ring size on the Rings page, or a shape with another distance between teeth.'
                : 'These teeth do not fit into each other. Try other tooth numbers, or a shape with another distance between teeth.'
            );
          else {
            $('twoTurn').disabled = false;
            if (!inside && !slides && o.value.tip + o.value.tip2 - o.value.D < 0.5)
              warn(
                'These teeth only touch at their tips. The distance between two teeth is not the same in both parts, or their slants do not match.'
              );
          }
          place();
          return;
        }
        timer = setTimeout(go);
      };
      timer = setTimeout(go);
    }, 40);
  }
  // Extra distance: outer gears move apart, a gear inside a ring moves towards the middle.
  const distance = () =>
    fit.spline || fit.bearing ? 0 : fit.inside ? Math.max(0, fit.tight - +$('twoGap').value) : fit.tight + +$('twoGap').value;
  function place() {
    show();
    clearTimeout(feeler);
    if (!fit?.best) return;
    if (fit.misfit) {
      $('pairSays').textContent = $('pairFeel').textContent = '';
      return draw();
    }
    const now = fit,
      { A, B } = built,
      D = distance(),
      { tip, tip2 } = now.best,
      deg = Math.abs((now.tilt * 180) / Math.PI),
      into = now.inside ? tip + D - tip2 : tip + tip2 - D;
    const pump = now.inside && B.z - A.z === 1,
      free = pump ? Mesh.leak(A.rig, B.rig, now.best, D, A.z, B.z, B.twist) : 0;
    $('pairSays').textContent = now.pressed
      ? `The inner ring is a little too large for the outer one, so they press on each other. Both were relaxed together for this picture. The inner ring gets squeezed: its most stretched bond goes from ${A.before} to ${stretches(A)}. The outer one gets widened: from ${B.before} to ${stretches(B)}. The rows of sulfur on the inner ring sit in the grooves of the outer one. With ${A.N} and ${B.N} repeats, the atoms never line up all at once.`
      : now.bearing
        ? `Both parts share one axis. The teeth are closed rings around it and reach ${nm(into)} into each other. So the inner part turns freely, but it cannot slide along the axis. The atom rows have ${A.N} and ${B.N} crystal slices around the ring, so they never line up all at once and turning stays smooth. The rings do not slide into each other from the side: the outer one would have to be closed around the inner one.`
        : now.spline
          ? `Both parts share one axis and turn together. The teeth reach ${nm(into)} into each other. The gear can slide along the axis.`
          : `Axes ${nm(D)} apart${deg > 0.5 ? `, crossed at ${deg.toFixed(0)}°` : ', parallel'}. ${into > 0.5 ? `The teeth reach ${nm(into)} into each other.` : 'The teeth do not reach into each other.'} ${now.slides ? `One turn of the gear moves the rack by ${nm(B.z * A.pitch)}. The rack can also turn about its own axis at any time.` : `One turn of part A turns part B by ${+(A.z / B.z).toFixed(3)} of a turn${now.inside || deg > 0.5 ? (now.inside ? ', the same way round' : '') : ', the other way round'}.${now.inside && B.z - A.z === 1 ? ' If part A only circles inside the ring, one full circle turns it back by one tooth.' : ''}`}${pump ? ` Widest gap at any tooth of the ring during a turn: ${free > 8 ? 'over 8' : Math.max(0, free).toFixed(1)} Å. For comparison, helium is about 2.6 Å wide and hydrogen molecules 2.9 Å.` : ''}${pump ? (B.axial ? ` A chamber runs once around the ring. Closed chambers need ${Math.round((B.axial * B.z) / 10) + ' nm'} of height or more.` : ' The teeth are straight, so the chambers stay open at both ends.') : ''}`;
    $('pairFeel').textContent = 'Working out the play …';
    draw();
    const job = now.bearing
      ? Mesh.feelBearing(A.rig, B.rig, now.best, A.N)
      : now.spline
        ? Mesh.feelSpline(A.rig, B.rig, now.best, A.rise, A.twist, A.z)
        : now.inside
          ? Mesh.feelInside(A.rig, B.rig, now, now.best, D, A.z)
          : now.slides
            ? Mesh.feelRack(A.rig, B.rig, now.tilt, { teeth: B.z, pitch: A.pitch }, now.best, D, now.way)
            : Mesh.feelGears(A.rig, B.rig, now, now.best, D, A.z);
    const go = () => {
      if (fit !== now || !open) return;
      for (const start = Date.now(); Date.now() - start < 14;) {
        const o = job.next();
        if (o.done) return R.feelText('pairFeel', o.value, '');
      }
      feeler = setTimeout(go);
    };
    feeler = setTimeout(go, 150);
  }

  // Where part B stands, as rows of a rotation and an offset. Everything is in the frame of part A: x outward to part B, z along the axis.
  const about = t => [
    [Math.cos(t), -Math.sin(t), 0],
    [Math.sin(t), Math.cos(t), 0],
    [0, 0, 1]
  ];
  const times = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const around = ({ m, o, slot }, t, x) => {
    const T = about(t),
      p = [o[0] - x, o[1], o[2]];
    return { m: times(T, m), o: T.map((r, i) => dot(r, p) + (i ? 0 : x)), slot };
  }; // everything turned about the axis at x
  const poses = () => {
    if (fit?.best && fit.bearing)
      return [
        { m: about(spin), o: [0, 0, 0], slot: 0 },
        { m: about(0), o: [0, 0, fit.best.z], slot: 1 }
      ];
    if (fit?.best && fit.spline) {
      const { phi, z } = fit.best,
        s = 12 * Math.sin(2 * spin);
      return [
        { m: about(spin + s * built.A.twist), o: [0, 0, s], slot: 0 },
        { m: about(phi + spin), o: [0, 0, z], slot: 1 }
      ];
    }
    if (fit?.best && fit.slides) {
      const {
          best: { phi, z },
          tilt,
          way
        } = fit,
        { A, B } = built,
        t = Math.sin(spin);
      return [
        { m: about(0), o: [0, 0, A.pitch * t], slot: 0 },
        { m: Mesh.matrix(false, tilt, phi + ((way * 2 * Math.PI) / B.z) * t), o: [distance(), 0, z], slot: 1 }
      ];
    }
    if (!fit?.best) return [{ m: about(0), o: [0, 0, 0], slot: 0 }];
    const {
        best: { phi, z },
        inside,
        mirror,
        tilt,
        sense,
        ratio
      } = fit,
      turn = phi + sense * ratio * spin,
      D = distance();
    return [
      { m: about(spin), o: [0, 0, 0], slot: 0 },
      { m: inside ? about(turn) : Mesh.matrix(mirror, tilt, turn), o: [inside ? -D : D, 0, z], slot: 1 }
    ].map(q => (inside && $('held').checked ? around(q, -ratio * spin, -D) : q));
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit = a => {
      const l = Math.hypot(...a);
      return a.map(v => v / l);
    };
  function aim(to) {
    const right = unit(cross([0, 1, 0], to));
    cam = [right, cross(to, right), to];
    draw();
  }
  const face = () => aim([0, 0, 1]),
    tilted = () => aim(unit(fit?.bearing ? [0.2, -0.9, 0.6] : fit && Math.abs(fit.tilt) > 0.1 ? [0.25, 0.55, 1] : [0.2, -0.55, 1]));
  const reach = p => {
    let r = 0;
    for (let i = 0; i < p.rig.size.length; i++) r = Math.max(r, Math.hypot(p.rig.pos[3 * i], p.rig.pos[3 * i + 1]));
    return r;
  };
  // Slide bearing: the third of the outer ring that faces the tilted view is not drawn, so that the teeth can be seen.
  const front = ({ shape: { count, pos } }) =>
    Uint8Array.from({ length: count }, (_, i) => Math.cos(Math.atan2(pos[3 * i + 1], pos[3 * i]) + 1.35) > 0.5);
  function dress() {
    if (!open) return;
    $('flatRow').hidden = $('twoLong').parentElement.hidden = !!fit?.pressed;
    $('openBox').hidden = !fit?.bearing;
    for (const [i, s] of ['A', 'B'].entries()) {
      const p = built[s];
      if (!p) continue;
      p.reach ||= reach(p);
      const { balls, sticks } = R.dress(p, look, paint, s === 'B' && fit?.bearing && $('cutOpen').checked ? front(p) : null);
      gpu?.set(balls, sticks, i);
    }
    if (!cam) fit?.bearing || /twist/.test(state.A.key) ? tilted() : face();
    else draw();
  }
  const draw = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        paintNow();
      });
    }
  };
  function frame() {
    // middle and half size of what is shown
    const { A, B } = built;
    if (!fit?.best) return [0, A.reach];
    const D = distance();
    return fit.inside ? [-D, B.reach] : [(D + B.reach - A.reach) / 2, (A.reach + D + B.reach) / 2];
  }
  function paintNow() {
    const c = $('two'),
      w = c.clientWidth,
      h = c.clientHeight;
    if (!open || !w || !cam) return;
    const d = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
      c.width = Math.round(w * d);
      c.height = Math.round(h * d);
    }
    const g = c.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!built.A || !built.B) return gpu?.draw(cam, [0, 0, 0], 1, 1, []);
    const [mid, one] = whole(w, h),
      z = zoom * one,
      centre = [0, 1, 2].map(i => (i ? 0 : mid) - (cam[0][i] * shift[0]) / one + (cam[1][i] * shift[1]) / one),
      all = poses();
    const at = p => {
      const q = p.map((v, i) => v - centre[i]);
      return [w / 2 + dot(q, cam[0]) * z, h / 2 - dot(q, cam[1]) * z];
    };
    g.strokeStyle = '#6b7280';
    g.lineWidth = 1.5;
    all.forEach(({ m, o }, i) => {
      const r = built[i ? 'B' : 'A'].sys.R0,
        [x, y] = at(o);
      g.setLineDash([]);
      g.beginPath();
      g.moveTo(x - 7, y);
      g.lineTo(x + 7, y);
      g.moveTo(x, y - 7);
      g.lineTo(x, y + 7);
      g.stroke();
      g.setLineDash([6, 5]);
      g.beginPath();
      for (let k = 0; k <= 90; k++) {
        const t = (k / 45) * Math.PI,
          p = [r * Math.cos(t), r * Math.sin(t), 0],
          q = at(m.map((v, j) => dot(v, p) + o[j]));
        k ? g.lineTo(...q) : g.moveTo(...q);
      }
      g.stroke();
      g.fillStyle = '#10131a';
      g.font = '600 18px Literata,serif';
      g.fillText(i ? 'B' : 'A', x + (fit?.inside && i ? -24 : 10), y - 8);
    });
    g.setLineDash([]);
    g.font = '14px Literata,serif';
    g.lineWidth = 2;
    [
      ['x', '#b3261e'],
      ['y', '#1b7a35'],
      ['z', '#1f4fc0']
    ].forEach(([t, c], i) => {
      const x = cam[0][i] * 22,
        y = -cam[1][i] * 22,
        a = [34, h - 34];
      g.strokeStyle = g.fillStyle = c;
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(a[0] + x, a[1] + y);
      g.stroke();
      g.fillText(t, a[0] + x * 1.3 - 4, a[1] + y * 1.3 + 4);
    });
    if (gpu) gpu.draw(cam, centre, z, frame()[1] * 3 + 60 + +$('twoLong').value * 5, all);
    else g.fillText('This view needs WebGL 2.', 12, 30);
  }
  let clock = 0;
  function setTurning(on) {
    turning = on;
    $('twoTurn').setAttribute('aria-pressed', on);
    if (on) {
      clock = 0;
      requestAnimationFrame(step);
    }
  }
  function step(t) {
    if (!turning || !open) return;
    if (clock) spin += Math.min(60, t - clock) * 0.00025 * 10 ** +$('twoSpeed').value;
    clock = t;
    paintNow();
    requestAnimationFrame(step);
  }
  // Middle of the picture and pixels per Å at which both parts fit in, long tubes seen from the side included.
  function whole(w, h) {
    const [mid, span] = frame(),
      high = fit?.inside ? span : Math.max(built.A.reach, built.B?.reach || 0),
      half = +$('twoLong').value * 5,
      more = i => Math.max(0, half * Math.abs(cam[i][2]) - 12);
    return [mid, Math.min(w / 2 / (span + 4 + more(0)), h / 2 / (high + 8 + more(1)))];
  }
  function closer() {
    if (!fit?.best) return;
    if (zoom > 1 || shift[0] || shift[1]) {
      zoom = 1;
      shift = [0, 0];
      return draw();
    }
    const c = $('two'),
      [mid, one] = whole(c.clientWidth, c.clientHeight),
      p = [fit.best.tip - mid, 0, 0];
    zoom = 4;
    shift = [-dot(p, cam[0]) * one, dot(p, cam[1]) * one];
    draw();
  }

  function structure(only) {
    const atoms = [],
      bonds = [];
    poses().forEach(({ m, o, slot }, i) => {
      const s = i ? 'B' : 'A',
        p = built[s];
      if (only && only !== s) return;
      const first = atoms.length,
        {
          shape: { el, pos, bond, ends }
        } = p;
      for (let k = 0; k < el.length; k++) {
        const q = [pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]];
        atoms.push([p.names[el[k]], ...(only ? q : m.map((v, j) => dot(v, q) + o[j])).map(v => v.toFixed(4))]);
      }
      Array.from(bond, (b, k) => bonds.push([ends[2 * k] + 1 + first, ends[2 * k + 1] + 1 + first]));
    });
    return { atoms, bonds };
  }
  const called = p => `${R.CRYSTAL[p.mat]} ${p.inner ? 'ring with inner teeth' : 'gear'}, rod along ${p.dir}, ${p.z} teeth`;
  function save(kind, only) {
    if (!built.A || !built.B || (!only && !fit?.best)) return;
    const { A, B } = built,
      { atoms, bonds } = structure(only),
      title = only ? 'Strained ' + called(built[only]) : `Pair: ${called(A)} and ${called(B)}`.slice(0, 200),
      note =
        'Cut from an endless tube, cut ends not relaxed' + (only ? '' : `. Placed as rigid bodies, axes ${distance().toFixed(2)} A apart`);
    R.save(
      (only ? `part-${only}` : 'pair') + `-${(only ? [built[only]] : [A, B]).map(p => p.mat + p.z).join('-')}.${kind}`,
      new Blob([R.write(kind, title, note, atoms, bonds)], { type: 'text/plain' })
    );
  }

  $('pairList').addEventListener('change', e => {
    const v = e.target.value;
    if (MORE.some(([k]) => k === v)) {
      e.target.value = '';
      jump();
      R.example(v);
    } else if (v !== '') choose(+v);
  });
  let wait = 0;
  const later = () => {
    $('pairList').value = '';
    show();
    clearTimeout(wait);
    wait = setTimeout(make, 250);
  };
  for (const s of ['A', 'B']) {
    $('side' + s).addEventListener('input', e => {
      const k = e.target.dataset.k,
        v = state[s];
      if (!k) return;
      if (k === 'key') {
        if (e.target.value === 'own') {
          const o = R.current();
          if (!o || o.teeth === 1) {
            e.target.value = v.key;
            return warn(
              'The drawing on the Rings page is no gear. It needs stripes side by side and at least two teeth, or teeth that are closed rings.'
            );
          }
          own[s] = o;
          Object.assign(v, { key: 'own', mat: o.mat, teeth: o.teeth, inner: s === 'B' && !!o.design.inward });
          if (s === 'A' && o.design.inward) warn('Part A sits inside, so its teeth point outward.');
        } else {
          v.key = e.target.value;
          const q = entry(v);
          v.teeth = q.teeth;
          v.inner = s === 'B' && q.inner;
        }
        v.mirror = false;
      } else v[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value;
      if (v.inner) v.mirror = false;
      later();
    });
    $('side' + s).addEventListener('click', e => {
      const { m, file, do: act } = e.target.dataset;
      if (m) {
        state[s].mat = m;
        later();
      }
      if (file) save(file, s);
      if (act) {
        jump();
        R.open(request(state[s]), act);
        $('whatRow').scrollIntoView();
      }
    });
  }
  {
    let soon = 0;
    $('twoLong').addEventListener('input', () => {
      show();
      clearTimeout(soon);
      soon = setTimeout(make, 300);
    });
  }
  $('flatRow').addEventListener('input', e => {
    level[e.target.dataset.flat] = e.target.checked;
    make();
  });
  document.querySelectorAll('[data-both]').forEach(b => (b.onclick = () => save(b.dataset.both)));
  $('pairSave').onclick = () => {
    const { A, B } = built;
    if (A && B)
      R.save(
        `pair-${A.mat}${A.z}-${B.mat}${B.z}.json`,
        new Blob([Design.writePair(A.drawing, { ...B.drawing, mirror: state.B.mirror }, +$('twoGap').value)], { type: 'application/json' })
      );
  };
  $('pairLoad').onclick = () => $('pairFile').click();
  $('pairFile').addEventListener('change', e =>
    R.pick(e.target, o => {
      if (!o.A) return warn('This file holds one ring. Load it on the Rings page, then choose "Now on the Rings page" here.');
      for (const s of ['A', 'B']) {
        own[s] = o[s];
        const { mat, teeth, inner, mirror } = o[s];
        state[s] = { key: 'file', mat, teeth, inner: s === 'B' && inner, mirror: s === 'B' && mirror };
      }
      $('twoGap').value = o.gap;
      cam = null;
      later();
    })
  );
  $('twoModes').addEventListener('click', e => {
    const { look: l, paint2: p } = e.target.dataset;
    if (l) look = l;
    if (p) paint = p;
    if (l || p) {
      show();
      dress();
    }
  });
  $('colour').addEventListener('input', () => {
    worst();
    dress();
  });
  $('temp').addEventListener('input', () => {
    for (const s of ['A', 'B'])
      if (built[s]) {
        if (built[s].at !== R.temp()) lives(s);
        tell(s);
      }
    dress();
  });
  $('twoGap').addEventListener('input', place);
  $('held').addEventListener('input', draw);
  $('cutOpen').addEventListener('input', dress);
  $('twoTurn').onclick = () => setTurning(!turning);
  $('twoFace').onclick = face;
  $('twoTilt').onclick = tilted;
  $('twoNear').onclick = closer;
  {
    const c = $('two');
    let last = null,
      pans = false;
    const both = twoFingers(c, (dx, dy, k) => {
      zoom = Math.max(0.5, Math.min(12, zoom * k));
      shift = [shift[0] + dx / zoom, shift[1] + dy / zoom];
      draw();
    });
    tapFirst(c);
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('dblclick', () => {
      zoom = 1;
      shift = [0, 0];
      face();
    });
    c.addEventListener('pointerdown', e => {
      if (e.button === 1) e.preventDefault();
      pans = e.shiftKey || e.button > 0;
      last = [e.clientX, e.clientY];
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', e => {
      if (both()) last = null;
      if (!last || !cam) return;
      const dx = e.clientX - last[0],
        dy = e.clientY - last[1];
      last = [e.clientX, e.clientY];
      if (pans) shift = [shift[0] + dx / zoom, shift[1] + dy / zoom];
      else {
        const a = dx * 0.008,
          b = dy * 0.008,
          [r, u, f] = cam,
          mix = (p, q, x, y) => p.map((v, i) => v * x + q[i] * y),
          r2 = mix(r, f, Math.cos(a), Math.sin(a)),
          f2 = mix(r, f, -Math.sin(a), Math.cos(a));
        cam = [r2, mix(u, f2, Math.cos(b), -Math.sin(b)), mix(u, f2, Math.sin(b), Math.cos(b))].map(unit);
      }
      draw();
    });
    for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => (last = null));
    c.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        zoom = Math.max(0.5, Math.min(12, zoom * Math.exp(-e.deltaY * 0.0015)));
        draw();
      },
      { passive: false }
    );
  }
  new ResizeObserver(() => {
    draw();
    scales();
  }).observe($('stage'));
  document.fonts?.ready.then(scales);
  R.picture($('two'), $('twoGL'), paintNow, () => `pair-${state.A.mat}-${state.B.mat}`);

  // The two sections of the page. The address keeps the choice, so that a reload or a link opens the same one.
  function tab(name) {
    open = name === 'pairs';
    $('pairs').hidden = !open;
    $('rings').hidden = open;
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === name));
    showAddress(open ? '#pairs' : ringsAddress());
    if (!open) {
      R.scales(null);
      return setTurning(false);
    }
    scales();
    if (!state.A.key) choose(0);
    else if (!fit?.best) make();
    else {
      dress();
      place();
    }
  }
  // Jumps to the Rings page leave a way back: a button, and the back button of the browser where the frame allows it.
  let cameFrom = 0;
  function jump() {
    cameFrom = scrollY;
    try {
      history.pushState(null, '', '#rings');
    } catch {
      /* not allowed in every frame */
    }
    tab('rings');
    $('back').hidden = false;
  }
  function back() {
    $('back').hidden = true;
    tab('pairs');
    requestAnimationFrame(() => scrollTo(0, cameFrom));
  }
  $('back').onclick = back;
  addEventListener('popstate', () => {
    if (['', '#pairs'].includes(location.hash)) {
      if (!open) back();
    } else if (location.hash === '#rings' && open) tab('rings');
  });
  document.querySelectorAll('[data-tab]').forEach(
    b =>
      (b.onclick = () => {
        $('back').hidden = true;
        tab(b.dataset.tab);
      })
  );
  if (['', '#rings', '#pairs'].includes(location.hash)) addEventListener('load', () => setTimeout(() => scrollTo(0, 0))); // the browser would jump past the warning and the colour scale
  // A link such as #110-year or #110-gear-Si opens that example and shows its picture.
  const exampleIn = hash => {
    const [, d, name, crystal = 'C'] = hash.match(/^#(110|100|111)-(\w+?)(?:-(C|SiC|Si|Ge))?$/) || [];
    return Object.hasOwn(EXAMPLES[d] || {}, name) && { d, name, crystal };
  };
  function follow({ d, name, crystal }) {
    lent = null;
    setMaterial(crystal);
    openExample(d, name);
    document.querySelector('#relaxedFig [data-paint=el]').click(); // looks like the picture in the gallery
    setTimeout(() => $('relaxedFig').scrollIntoView());
  }
  const wantedExample = exampleIn(location.hash);
  addressRead = true;
  // Another link typed or pasted into the address of the open page.
  addEventListener('hashchange', () => {
    const { hash } = location,
      e = exampleIn(hash);
    if (!e) return;
    if (open) tab('rings');
    showAddress(hash); // the tab has put its own there
    follow(e);
  });
  if (wantedExample) addEventListener('load', () => follow(wantedExample));
  else if (location.hash !== '#rings') tab('pairs'); // the page starts with a pair of gears
}
