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
<div id="tools"><button id="flip" aria-pressed="true">Flip</button><button id="pen" aria-pressed="false">Draw</button><button id="rub" aria-pressed="false">Erase</button><button id="hand" aria-pressed="false">Move</button><span id="activeRow" role="group" aria-label="Active lattice" hidden></span><span id="elements" role="group" aria-label="Atom the brush sets"></span><label class="sheet" id="widthRow"><span>Screw profile stripe width: <output id="wOut"></output></span><input id="width" type="range" min="1" max="24" value="5"></label><span class="sheet">Move stripe <button id="left" aria-label="Move stripe left">←</button> <button id="right" aria-label="Move stripe right">→</button></span>
<button id="live" class="on">Apply manually</button><button id="apply" disabled>Apply</button><button id="undo">Undo</button><button id="redo">Redo</button><button id="clear">Clear</button><span id="zooms">Zoom <button id="less" aria-label="Zoom out">−</button> <button id="more" aria-label="Zoom in">+</button></span><span id="walk" hidden>Layer <button id="walkDown" aria-label="Open the layer below">▼</button> <output id="walkAt"></output> <button id="walkUp" aria-label="Open the layer above">▲</button></span><button id="fit">Fit viewport</button><label><input id="carry" type="checkbox"> Keep this drawing when I change the ring type or outward direction. Otherwise each of them has a drawing of its own.</label></div>
<details id="keyBox"><summary>Key/Legend for colors &amp; shapes</summary><div id="key"></div></details><span id="note" role="status"></span><p id="warn" role="status" hidden></p></figcaption></figure><figure class="sheet" hidden><b>Stripe</b><details id="tileBox"><summary>Show the stripe with its repeats</summary><div id="tile"><canvas id="tiled" role="img" aria-label="Cross-section with all repeats of the stripe"></canvas></div><span>You can draw here too, every repeat changes along.</span></details><figcaption><div id="strip"><label id="brushRow">Brush<input id="brush" type="range" min="0.5" max="4" step="0.25" value="0.75"></label></div><fieldset class="steps" id="stepRow" hidden><legend>Step dislocation transition lines</legend><span>Outside <button data-line="1" data-more="1">Add line</button> <button data-line="1" data-more="-1">Remove</button></span><span>Inside <button data-line="-1" data-more="1">Add line</button> <button data-line="-1" data-more="-1">Remove</button></span><span id="lineRow">Line between <select id="lineAt" aria-label="Which transition line"></select> <button id="lineUp">Outwards</button> <button id="lineDown">Inwards</button> <button id="lineMid">Balance</button></span><label>Crystal slices lost across this line <select id="lost"><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select></label><small id="lineWhy"></small><div id="crystalRow">Crystal of each lattice <span id="crystals"></span></div><output id="turnedOne" class="turned" role="status"></output><output id="stepInfo" role="status"></output><details id="fiberBox" hidden><summary>Neutral fibers, alone and mated</summary><div id="fiberTable"></div></details></fieldset></figcaption></figure>` +
  NAMES.map(
    ([k, t]) =>
      `<figure id="${k}Fig"${k === 'relaxed' || k === 'flat' ? '' : ' hidden'}><div class="title">${k === 'relaxed' ? '<button id="turn" class="play" aria-pressed="false" disabled>Turn</button>' : k === 'flat' ? '<button id="slide" class="play" aria-pressed="false" disabled>Slide</button>' : ''}<b>${t}</b></div><div class="view"><canvas id="${k}" role="img" aria-label="${t}"></canvas><canvas class="gl" id="${k}GL" aria-hidden="true"></canvas>${k === 'relaxed' ? '<p id="noRing" hidden></p>' : ''}</div>${k === 'relaxed' ? '<div class="result"><div id="badge" role="status" hidden></div><div id="easeRow"><div><progress id="easeBar" max="1" value="0" aria-label="Progress of the relaxation" hidden></progress><output id="busy" role="status"></output></div><button id="easeStop" type="button" hidden>Stop here</button></div></div>' : k === 'flat' ? '<div class="result"></div>' : ''}<div class="modes" role="group" aria-label="View mode"><button data-paint="strain">Strain</button><button data-paint="el">Element</button><i></i><button data-form="full" title="Van der Waals radii">Full size</button><button data-form="ball">Balls</button><button data-form="stick">Bonds</button><i></i><button data-keep>Put in My models</button></div>${k === 'relaxed' ? '<div class="modes"><button id="face">Face the ring</button><button id="crys">Tilted, z up</button><button id="early" aria-pressed="false">Also show before relaxing</button></div>' : ''}${k === 'relaxed' ? '<span id="pick" hidden></span><div id="ringSet"></div>' : k === 'flat' ? '<div id="rackRow" class="sheet" hidden><label>Second rack <select id="rack"><option value="">None</option><option value="crossed">Crossed, same rack</option><option value="parallel">Parallel, mirror image</option></select></label><button id="profile" disabled>Along the teeth / tilted</button><label id="rackGapRow" hidden>Extra distance: <output id="rackGapOut"></output><input id="rackGap" type="range" min="0" max="3" step="0.1" value="0"></label><output id="rackOut" role="status"></output><output id="rackFeel" role="status"></output></div>' : ''}<figcaption><dl id="${k}Info"></dl>${k === 'relaxed' ? '<div id="export"><span>Export this ring</span><button data-file="mol">.mol (V3000)</button><button data-file="xyz">.xyz</button></div><div id="designs"><span>Drawing with settings</span><button id="saveDesign">Save</button><button id="loadDesign">Load</button><input id="designFile" type="file" accept=".json,.txt" hidden></div>' : k === 'flat' ? '<div id="exportFlat"><span>Export this part</span><button data-file="mol">.mol (V3000)</button><button data-file="xyz">.xyz</button></div>' : ''}${k === 'straight' || k === 'mapped' ? `<div class="exportEarly" data-from="${k}"><span>Export, not relaxed</span><button data-file="mol">.mol (V3000)</button><button data-file="xyz">.xyz</button></div>` : ''}${k === 'relaxed' || k === 'flat' ? '' : `<p class="early" hidden>Bonds to <span class="rep">N and O</span> look overstretched here. These atoms still sit where an atom of the crystal would be, but their natural bonds are shorter. Their colours count only after relaxing.</p>`}</figcaption></figure>`
  ).join('');
$('ringSet').append($('pairRow'), ...document.querySelectorAll('.toRing')); // ring controls belong to the relaxed view
const SOFT = 0.05; // stretch share of the bending energy below which a warning shows
// Looks per material. The letters are the roles from model.js: in silicon C, N, O stand for Si, P, S.
const STICK = { H: 0.07, F: 0.11, L: 0.13, B: 0.14, I: 0.15 }, // radius of a bond to these, all others 0.15
  RADIUS = { C: 0.34, H: 0.2, F: 0.28, L: 0.32, B: 0.34, I: 0.36, N: 0.36, O: 0.36, M: 0.36, Q: 0.36, V: 0.36, W: 0.36, X: 0.34, Y: 0.34 };
const LOOKS = {
  C: {
    C: [120, 126, 136],
    H: [250, 250, 252],
    F: [110, 205, 90],
    L: [25, 140, 60],
    B: [125, 25, 30],
    I: [95, 20, 150],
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
    F: [110, 205, 90],
    L: [25, 140, 60],
    B: [125, 25, 30],
    I: [95, 20, 150],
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
    F: [110, 205, 90],
    L: [25, 140, 60],
    B: [125, 25, 30],
    I: [95, 20, 150],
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
LOOKS.SiC = LOOKS.C;
const CRYSTAL = { C: 'diamond', Si: 'silicon', Ge: 'germanium', SiC: 'silicon carbide' };
let mat = 'C',
  COLOUR = LOOKS.C,
  names = M.MATERIALS.C.names;
let wanted = { rod: 24, sheet: 24, steps: 0 };
const isSheet = () => $('wrap').value !== 'rod',
  isSteps = () => $('wrap').value === 'steps';
let lastWrap = 'rod',
  /* Transition lines between lattices, null before they are placed. in, out: their heights p · out, from the first lattice inward and outward.
     lost: crystal slices lost per tooth across each line, going inward. want: how many of each are in use. Those beyond were removed, and their place is remembered.
     Every lattice has a sketch of its own that fills the plane, and the lines decide which part of it shows. `sites` is what shows,
     hidden the rest: { lattice: sites }. Lattice 0 is the first one, 1, 2 … lie further out, -1, -2 … further in. */
  lines = null,
  hidden = null;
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
  $('whyRing').textContent = isSteps() ? 'Several lattices of different length cannot all lie flat.' : '';
  $('rackRow').hidden = !isSheet() || !!tiers; // pairs of racks are made from endless ones
  const host = now === 'flat' ? 'flat' : 'relaxed',
    info = $(host + 'Info').parentElement;
  if ($('pick').parentElement !== $(host + 'Fig')) {
    info.before($('pick'), $('ringSet'));
    info.append($('designs'));
  }
  seatEase();
  if (now === 'flat') setTurning(false);
  else if (now === 'ring') setSliding(false);
  $('pairRow').hidden = now === 'flat' || !isSheet() || !!tiers;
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
  easeFlat();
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
  profile = null, // the endless ring of the open drawing. Without layers it is the ring itself.
  rel = null,
  X = null,
  part = null,
  scenes = {},
  share = null,
  probe = 0,
  form = 'full',
  tint = 'strain',
  shift = [0, 0],
  cam = null,
  zoom = 1,
  queued = false;
