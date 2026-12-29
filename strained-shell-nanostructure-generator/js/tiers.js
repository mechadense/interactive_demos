'use strict';
/* Layers along the extrusion: several drawings stacked end to end along the rod. Every slice belongs to exactly one of them.
   They share width, starts and ring size. `sites`, `past` and `future` always belong to the layer that is open, the others rest in tiers.list.
   tiers: null, or { list: [{ length, sites, past, future }], at: the open one, cuts: [one more than layers, true = flat plane across the axis], behind: -1, 0 or 1 } */
let tiers = null;
const MOST_STACK = 6000, // heavy atoms in one tooth
  LONGEST = 60;
const drawingOf = i => (i === tiers.at ? sites : tiers.list[i]?.sites);
// The open drawing goes back into its place before something else is done with the list.
function rest() {
  if (tiers) Object.assign(tiers.list[tiers.at], { sites, hidden, past, future });
}
function openTier(i) {
  rest();
  tiers.at = i;
  ({ sites, hidden = null, past, future } = tiers.list[i]);
}
const packTiers = () =>
  tiers && {
    ...tiers,
    cuts: [...tiers.cuts],
    list: tiers.list.map((t, i) => (i === tiers.at ? { ...t, sites, hidden, past, future } : { ...t }))
  };
// Changes the open drawing and all others in the same way.
function forTiers(f) {
  if (tiers) for (const [i, t] of tiers.list.entries()) if (i !== tiers.at) t.sites = f(t.sites);
}
// Slices from one tooth to the next where they meet around the ring, 0 for straight teeth.
const perStart = () => (sys?.block && plan ? plan.repeats / Math.abs(plan.starts) : 0);
// Everything the model needs, or the reason why there is no part.
function stackPlan(plan) {
  const list = tiers.list.map((t, i) => ({ length: t.length, sites: [...drawingOf(i).values()].filter(v => inStripe(v.p)) }));
  if (Math.abs(plan.starts) < 3) return { why: 'Layers need at least three starts. Screws and closed rings cannot have them yet.' };
  if (list.some(t => !t.sites.length)) return { why: 'One layer is empty. Draw in it or remove it.' };
  const n = list.reduce((s, t) => s + t.sites.length * t.length, 0);
  if (n > MOST_STACK) return { why: `${n} atoms per tooth. The limit is ${MOST_STACK}. Make a layer shorter.` };
  return { ...plan, tiers: list, cuts: tiers.cuts };
}
// A stack can take some seconds to relax. The page stays usable meanwhile.
let easing = 0,
  easeOn = false;
function ease() {
  clearTimeout(easing);
  if (!easeOn) return;
  const s = sys;
  let rounds = 0;
  const go = () => {
    if (s !== sys) return;
    const next = M.relax(s, 20000, 250, rel.X);
    rel = { ...next, iter: rel.iter + next.iter };
    if (!rel.done && ++rounds < 100) {
      $('busy').textContent = 'Relaxing the layers …';
      easing = setTimeout(go, 10);
      return;
    }
    $('busy').textContent = '';
    easeOn = false;
    X.relaxed = rel.X;
    for (const name of open3D()) scene(name);
    $('note').textContent = stackNote();
    showEnds();
    holdAll();
    warn();
    paintAll();
    pullAll();
    followRing();
    legend();
  };
  $('busy').textContent = 'Relaxing the layers …';
  easing = setTimeout(go, 10);
}
const stackNote = () =>
  `${sys.atoms.length} atoms per tooth ${tiers.list.length > 1 ? `in ${tiers.list.length} layers` : `in ${tiers.list[0].length} crystal slice${tiers.list[0].length > 1 ? 's' : ''}`}, ends included.` +
  (sys.swapped ? ` ${sys.swapped} ${said('C')} became ${said('N')} or ${said('O')} to keep H atoms from clashing.` : '') +
  (sys.clashing ? ` ${sys.clashing} H clashes stay (pink H atoms), because two replacements must not touch.` : '') +
  (sys.restored
    ? ` ${sys.restored} painted ${said('N')} or ${said('O')} at an end or a step became ${said('C')}, because they were in the way.`
    : '') +
  (sys.misfit
    ? ` ${sys.misfit} painted ${said('N')} or ${said('O')} have lost or gained a bond at an end or a step and count as ${said('C')}.`
    : '') +
  (rel.done ? '' : ' Not fully relaxed yet.');
const heightText = n => `${((n * Math.hypot(...M.AXIS) * M.U * Math.abs(Math.cos(leaning()))) / 10).toFixed(1)} nm`,
  leaning = () =>
    plan ? Math.atan2(plan.repeats * Math.hypot(...M.AXIS), Math.abs(plan.starts) * (plan.vec ? Math.hypot(...plan.vec) : 1)) : 0; // slant of the teeth
function showTiers() {
  const box = $('tiers'),
    old = document.activeElement?.id;
  box.hidden = !isSheet();
  if (box.hidden) return;
  if (!tiers) {
    box.innerHTML = '<span>Layers along the extrusion</span><button id="tierAdd">Add a layer</button>';
    return;
  }
  const { list, at, cuts, behind } = tiers,
    t = list[at],
    per = perStart(),
    flag = (j, text) => `<label class="tick"><input type="checkbox" data-cut="${j}"${cuts[j] ? ' checked' : ''}> ${text}</label>`,
    side = j => (j === 0 || j === list.length ? 'end' : `step to layer ${j === at ? at : at + 2}`);
  if (list.length < 2) {
    // One drawing with its ends. Its length is typed at the extrusion length.
    box.innerHTML =
      '<span>Layers along the extrusion</span><button id="tierAdd">Add a layer</button>' +
      (per > 0 ? `<span>Straight cut</span>${flag(0, 'first end')}${flag(1, 'last end')}` : '');
    return;
  }
  box.innerHTML =
    '<span>Layers along the extrusion</span>' +
    `<span id="tierTabs" role="group" aria-label="Layers">${list.map((t, i) => `<button data-tier="${i}" aria-pressed="${i === at}">${i + 1}<small>${t.length} crystal slices</small></button>`).join('')}</span>` +
    `<button id="tierAdd"${list.length > 7 ? ' disabled' : ''}>Add a layer</button>` +
    `<div class="tierRow"><b>Layer ${at + 1}</b>` +
    (per > 0 ? `<label>Starts <input id="tierStarts" type="number" min="0" max="20" value="${Math.floor(t.length / per)}"></label>` : '') +
    `<label>${per > 0 ? '+ crystal slices' : 'Crystal slices'} <input id="tierLength" type="number" min="0" max="${LONGEST}" value="${per > 0 ? t.length % per : t.length}"></label><span>= ${heightText(t.length)}${per > 0 ? `, next start after ${per} crystal slices` : ''}</span>` +
    `<button id="tierBack"${at ? '' : ' disabled'}>← Move</button><button id="tierOn"${at < list.length - 1 ? '' : ' disabled'}>Move →</button><button id="tierDrop">Remove</button></div>` +
    `<div class="tierRow">${per > 0 ? `<span>Straight cut</span>${flag(at, side(at))}${flag(at + 1, side(at + 1))}` : ''}<label>Show behind <select id="tierBehind"><option value="0">Nothing</option><option value="-1"${at ? '' : ' disabled'}>Layer ${at || '–'}</option><option value="1"${at < list.length - 1 ? '' : ' disabled'}>Layer ${at < list.length - 1 ? at + 2 : '–'}</option></select></label></div>`;
  $('tierBehind').value = list[at + behind] ? behind : 0;
  if (old && $(old) && box.contains($(old))) $(old).focus();
}
function setLength(n) {
  tiers.list[tiers.at].length = Math.max(1, Math.min(LONGEST, Math.round(n) || 1));
  update();
}
$('tiers').addEventListener('change', e => {
  const { id, dataset, checked, value } = e.target,
    per = perStart();
  if (id === 'tierLength' || id === 'tierStarts') setLength(+$('tierLength').value + (per > 0 ? +$('tierStarts').value * per : 0));
  else if (dataset.cut) {
    tiers.cuts[+dataset.cut] = checked;
    update();
  } else if (id === 'tierBehind') {
    tiers.behind = +value;
    sketch();
  }
});
$('tiers').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'tierAdd') {
    const copy = new Map(sites);
    if (!tiers) tiers = { list: [{ length: 8 }], at: 0, cuts: [true, true], behind: -1 };
    rest();
    tiers.list.splice(tiers.at + 1, 0, { length: 4, sites: copy, hidden, past: [], future: [] });
    tiers.cuts.splice(tiers.at + 1, 0, true);
    openTier(tiers.at + 1);
  } else if (b.dataset.tier) openTier(+b.dataset.tier);
  else if (b.id === 'tierBack' || b.id === 'tierOn') {
    rest();
    const to = tiers.at + (b.id === 'tierOn' ? 1 : -1);
    tiers.list.splice(to, 0, tiers.list.splice(tiers.at, 1)[0]);
    tiers.at = to;
  } else if (b.id === 'tierDrop') {
    rest();
    const { list, at } = tiers;
    const to = at ? at - 1 : 1;
    ({ sites, hidden = null, past, future } = list[to]);
    list.splice(at, 1);
    tiers.cuts.splice(at ? at : 1, 1);
    tiers.at = at ? at - 1 : 0;
    if (list.length < 2) tiers = null;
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
    if (!a.p || a.role !== 'C') return;
    const k = M.reduce(a.p).q.join();
    if (!columns.has(k)) columns.set(k, []);
    columns.get(k).push([X[3 * i + 2], Math.hypot(X[3 * i], X[3 * i + 1])]);
  });
  for (const l of columns.values()) {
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
  const own = tiers && sys?.block ? wallShape() : null,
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
    (tiers
      ? ''
      : [22, 74]
          .map(y =>
            on.map(([a, b]) => `<path d="M${a} ${y - 5}H${b}M${a} ${y + 5}H${b}" stroke="#7b8fb0" stroke-dasharray="4 4"/>`).join('')
          )
          .join(''));
  const { abs } = Math,
    ends = own ? (own[0] + own.at(-1)) / 2 - own[5] : 0;
  $('endsNote').textContent = !tiers
    ? 'Side view with the ring axis. The part is cut from an endless tube, so its wall is straight up to the cuts.'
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
  $(tiers ? 'finite' : 'slice').checked = true;
  const top = Math.min(LONGEST, Math.floor(MOST_STACK / Math.max(1, kept.size)));
  if (tiers && n >= top) $('exNote').textContent += ` ${top} crystal slices is the most that can be relaxed in one piece here.`;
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
  const fits = Math.floor(MOST_STACK / Math.max(1, kept.size)); // as many slices as can be computed
  if ($('finite').checked)
    tiers = { list: [{ length: Math.max(1, Math.min(LONGEST, lengthNow, fits)) }], at: 0, cuts: [true, true], behind: 0 };
  else {
    extrude = { turns: 0, starts: 0, slices: tiers.list[0].length };
    tiers = null;
  }
  update();
});
for (const id of Object.keys(FIELDS))
  $(id).addEventListener('change', () => {
    if (tiers) {
      // Longer than can be computed: as long as possible.
      const e = Object.fromEntries(
        Object.entries(FIELDS).map(([i, k]) => [k, $(i).parentElement.hidden ? 0 : Math.round(+$(i).value) || 0])
      );
      return setLength(Math.min(slicesOf(e, plan.repeats, Math.abs(plan.starts)), Math.floor(MOST_STACK / Math.max(1, kept.size))));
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
