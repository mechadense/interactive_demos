'use strict';
// Names, state and the switch between ring and flat part.
const $ = id => document.getElementById(id),
  M = Model;
const NAMES = [
  ['straight', 'Straight, at its offset'],
  ['mapped', 'Mapped, not relaxed'],
  ['relaxed', 'Relaxed ring'],
  ['flat', 'Relaxed flat, not bent']
];
$('views').innerHTML =
  `<figure><b id="seen"></b><div id="draw"><canvas id="sketch" role="img" aria-label="Cross-section sketcher"></canvas><span id="centreMark">ring center</span><div id="toast" role="status" hidden></div></div><figcaption>
<div id="tools"><button id="flip" aria-pressed="true">Flip</button><button id="pen" aria-pressed="false">Draw</button><button id="rub" aria-pressed="false">Erase</button><button id="hand" aria-pressed="false">Move</button><span id="elements" role="group" aria-label="Atom the brush sets"></span><label>Brush<input id="brush" type="range" min="0.5" max="4" step="0.25" value="0.75"></label>
<button id="apply" disabled hidden>Apply</button><button id="live" class="on">Apply manually</button><button id="undo">Undo</button><button id="redo">Redo</button><button id="clear">Clear</button><span id="zooms">Zoom <button id="less" aria-label="Zoom out">−</button> <button id="more" aria-label="Zoom in">+</button></span><button id="fit">Fit viewport</button><label><input id="carry" type="checkbox"> Take this drawing along to another ring type or direction</label></div>
<div id="key"></div><span id="note" role="status"></span><p id="warn" role="status" hidden></p></figcaption></figure><figure class="sheet" hidden><b>The stripe and its repeats</b><div id="tile"><canvas id="tiled" role="img" aria-label="Cross-section with all repeats of the stripe"></canvas></div><figcaption><div id="strip"><label><span>Screw profile stripe width: <output id="wOut"></output></span><input id="width" type="range" min="1" max="24" value="5"></label><span>Move stripe <button id="left" aria-label="Move stripe left">←</button> <button id="right" aria-label="Move stripe right">→</button></span></div><div class="steps" id="stepRow" hidden><label>Further lattices <select id="side"><option value="in">Inward</option><option value="out">Outward</option></select></label><label>Lattices <select id="stack"><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option><option>7</option><option>8</option></select></label><label>Slices lost per tooth, going inward <select id="lost"><option>1</option><option selected>2</option><option>3</option><option>4</option></select></label><span>Transition line <button id="lineUp" aria-label="Move transition line outward">↑</button> <button id="lineDown" aria-label="Move transition line inward">↓</button> <button id="lineMid">Balance</button></span><output id="stepInfo" role="status"></output></div><span>This is what gets built. You can draw here too, every repeat changes along.</span></figcaption></figure>` +
  NAMES.map(
    ([k, t]) =>
      `<figure id="${k}Fig"${k === 'relaxed' || k === 'flat' ? '' : ' hidden'}><div class="title">${k === 'relaxed' ? '<button id="turn" class="play" aria-pressed="false" disabled>Turn</button>' : k === 'flat' ? '<button id="slide" class="play" aria-pressed="false" disabled>Slide</button>' : ''}<b>${t}</b></div><div class="view"><canvas id="${k}" role="img" aria-label="${t}"></canvas><canvas class="gl" id="${k}GL" aria-hidden="true"></canvas></div>${k === 'relaxed' ? '<div id="badge" role="status" hidden></div>' : ''}<div class="modes" role="group" aria-label="View mode"><button data-paint="strain">Strain</button><button data-paint="el">Element</button><i></i><button data-form="full" title="Van der Waals radii">Full size</button><button data-form="ball">Balls</button><button data-form="stick">Bonds</button><i></i><button data-drag>Move</button></div>${k === 'relaxed' ? '<div class="modes"><button id="face">Face the ring</button><button id="crys">Tilted, z up</button><button id="early" aria-pressed="false">Also show before relaxing</button></div>' : ''}${k === 'relaxed' ? '<label id="pick">Load an example <select id="preset"></select></label><div id="ringSet"></div>' : k === 'flat' ? '<div id="rackRow" class="sheet" hidden><label>Second rack <select id="rack"><option value="">None</option><option value="crossed">Crossed, same rack</option><option value="parallel">Parallel, mirror image</option></select></label><button id="profile" disabled>Along the teeth / tilted</button><label id="rackGapRow" hidden>Extra distance: <output id="rackGapOut"></output><input id="rackGap" type="range" min="0" max="3" step="0.1" value="0"></label><output id="rackOut" role="status"></output><output id="rackFeel" role="status"></output></div>' : ''}<figcaption><dl id="${k}Info"></dl>${k === 'relaxed' ? '<div id="export"><span>Export this ring</span><button data-file="mol">.mol (V3000)</button><button data-file="xyz">.xyz</button></div><div id="designs"><span>Drawing with settings</span><button id="saveDesign">Save</button><button id="loadDesign">Load</button><input id="designFile" type="file" accept=".json,.txt" hidden></div>' : k === 'flat' ? '<div id="exportFlat"><span>Export this part</span><button data-file="mol">.mol (V3000)</button><button data-file="xyz">.xyz</button></div>' : ''}${k === 'relaxed' || k === 'flat' ? '' : `<p class="early" hidden>Bonds to <span class="rep">N and O</span> look overstretched here. These atoms still sit where an atom of the crystal would be, but their natural bonds are shorter. Their colours count only after relaxing.</p>`}</figcaption></figure>`
  ).join('');
$('ringSet').append($('pairRow'), ...document.querySelectorAll('.toRing')); // ring controls belong to the relaxed view
const SOFT = 0.05; // stretch share of the bending energy below which a warning shows
// Looks per material. The letters are the roles from model.js: in silicon C, N, O stand for Si, P, S.
const RADIUS = { C: 0.34, H: 0.2, N: 0.36, O: 0.36, M: 0.36, Q: 0.36, V: 0.36, W: 0.36, X: 0.34, Y: 0.34 };
const LOOKS = {
  C: {
    C: [120, 126, 136],
    H: [250, 250, 252],
    N: [48, 80, 220],
    O: [225, 40, 40],
    M: [240, 120, 0],
    Q: [222, 190, 20],
    V: [170, 100, 215],
    W: [165, 70, 35],
    X: [150, 128, 105],
    Y: [95, 140, 140]
  },
  Si: {
    C: [150, 128, 105],
    H: [250, 250, 252],
    N: [240, 120, 0],
    O: [222, 190, 20],
    M: [48, 80, 220],
    Q: [225, 40, 40],
    V: [170, 100, 215],
    W: [165, 70, 35],
    X: [120, 126, 136],
    Y: [95, 140, 140]
  },
  Ge: {
    C: [95, 140, 140],
    H: [250, 250, 252],
    N: [170, 100, 215],
    O: [165, 70, 35],
    M: [240, 120, 0],
    Q: [222, 190, 20],
    V: [48, 80, 220],
    W: [225, 40, 40],
    X: [120, 126, 136],
    Y: [150, 128, 105]
  }
};
const CRYSTAL = { C: 'diamond', Si: 'silicon', Ge: 'germanium' };
let mat = 'C',
  COLOUR = LOOKS.C,
  names = M.MATERIALS.C.names;
let wanted = { rod: 24, sheet: 24, steps: 0 };
const isSheet = () => $('wrap').value !== 'rod',
  isSteps = () => $('wrap').value === 'steps';
let lastWrap = 'rod',
  border = null; // border: height of the transition line between two lattices, p · out
const gpu = Object.fromEntries(NAMES.map(([k]) => [k, View3D($(k + 'GL'))]));
const open3D = () => NAMES.map(([n]) => n).filter(n => n === 'relaxed' || !$(n + 'Fig').hidden); // the 3D views in use. The ring is always computed.
/* Ring, flat or both. The controls that both share move along to the picture that is shown. Two or more lattices only exist as a ring. */
let what = 'ring',
  makeFlat = null;
function showWhat() {
  const now = isSteps() ? 'ring' : what;
  $('relaxedFig').hidden = now === 'flat';
  $('flatFig').hidden = now === 'ring';
  document.querySelectorAll('[data-what]').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.what === now);
    b.disabled = isSteps() && b.dataset.what !== 'ring';
  });
  const host = now === 'flat' ? 'flat' : 'relaxed',
    info = $(host + 'Info').parentElement;
  if ($('pick').parentElement !== $(host + 'Fig')) {
    info.before($('pick'), $('ringSet'));
    info.append($('designs'));
  }
  if (now === 'flat') setTurning(false);
  else if (now === 'ring') setSliding(false);
  $('pairRow').hidden = now === 'flat' || !isSheet();
}
function choose(to) {
  what = to;
  showWhat();
  if (!straight && !$('flatFig').hidden && makeFlat) {
    makeFlat();
    rackUp();
    holdStraight();
  }
  for (const n of open3D()) if (sys && !scenes[n]) scene(n);
  paintAll();
  draw();
}
let straight = null,
  rack = null,
  slid = 0,
  sliding = false,
  plan = null,
  shown = null,
  unsettled = false,
  partner = null,
  spin = 0,
  turning = false,
  scene = null,
  sys = null,
  rel = null,
  X = null,
  part = null,
  scenes = {},
  share = null,
  probe = 0,
  form = 'full',
  tint = 'strain',
  shift = [0, 0],
  dragMode = false,
  cam = null,
  zoom = 1,
  queued = false;
