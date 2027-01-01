'use strict';
// Updating, view buttons and mouse.
let updating = false; // several changes in one frame cost only one relaxation
const update = () => {
  if (!updating) {
    updating = true;
    requestAnimationFrame(() => {
      updating = false;
      build();
      followRing();
      if (!$('rings').hidden) showAddress(ringsAddress());
      legend();
    });
  }
};
for (const id of [
  'wrap',
  'width',
  'starts',
  'shown',
  'repeats',
  'patch',
  'clash',
  'ends',
  'even',
  'single',
  'singleOff',
  'weak',
  'weakOff',
  'trim'
])
  $(id).addEventListener('input', update);
$('adds').addEventListener('input', e => {
  const [c, k] = e.target.dataset.filler.split(' ');
  adds = { ...adds, [c]: { ...adds[c], [k]: e.target.value } };
  update();
});
$('addDrawn').onclick = () => {
  drawnOthers(true);
  changed();
};
for (const id of ['colour', 'temp'])
  $(id).addEventListener('input', () => {
    holdAll(); // first, so that the badge knows what is still to come
    pullAll();
    paintAll();
    legend();
    holdMate();
    holdStraight();
    openWeakest();
  });
document.querySelectorAll('[data-what]').forEach(b => (b.onclick = () => choose(b.dataset.what)));
$('face').onclick = faceView;
$('crys').onclick = crystalView;
/* Two fingers on a 3D view: moving them together pans, spreading them zooms. act gets the way of their middle in pixels and the factor of their distance.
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
    act(now[0] - was[0], now[1] - was[1], now[2] / was[2]);
  });
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, e => at.delete(e.pointerId));
  // Otherwise the browser would scroll the page.
  for (const t of ['touchstart', 'touchmove']) c.addEventListener(t, e => e.touches.length > 1 && e.preventDefault(), { passive: false });
  return () => at.size > 1;
}
/* Touch screens: at first a swipe up or down over a 3D view scrolls the page. After a tap on the view every swipe turns the part, until a tap elsewhere. */
let freeView = null;
function setFree(c) {
  freeView?.parentElement.classList.remove('free');
  freeView = c;
  c?.parentElement.classList.add('free');
}
function tapToTurn(c) {
  const hint = document.createElement('span');
  hint.className = 'tapHint';
  hint.textContent = 'Tap to turn freely';
  c.parentElement.append(hint);
  c.parentElement.classList.add('tappable');
}
{
  let from = null;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') from = e.isPrimary ? [e.clientX, e.clientY] : null; // a second finger makes it no tap
  });
  document.addEventListener('pointercancel', () => (from = null));
  document.addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch' || !from) return;
    if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 10) setFree(e.target.closest('.tappable')?.querySelector('canvas') || null);
    from = null;
  });
}
for (const [n] of NAMES) {
  tapToTurn($(n));
  const c = $(n),
    two = twoFingers(c, (dx, dy, k) =>
      withCam(n, () => {
        zoom = Math.max(0.5, Math.min(12, zoom * k));
        shift = [shift[0] + dx / zoom, shift[1] + dy / zoom];
        draw();
      })
    );
  let last = null,
    pans = false;
  c.addEventListener('dblclick', () => {
    if (n === 'flat' && sys) {
      benchView();
      draw();
    }
  });
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => {
    if (e.button === 1) e.preventDefault();
    pans = e.shiftKey || e.button > 0;
    last = [e.clientX, e.clientY];
    c.setPointerCapture(e.pointerId);
  });
  c.addEventListener('pointermove', e => {
    if (two()) last = null; // the finger that stays does not turn the part
    if (!last) return;
    const dx = e.clientX - last[0],
      dy = e.clientY - last[1];
    last = [e.clientX, e.clientY];
    if (pans)
      withCam(n, () => {
        shift = [shift[0] + dx / zoom, shift[1] + dy / zoom];
        draw();
      });
    else withCam(n, () => turn(dx * 0.008, dy * 0.008));
  });
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => (last = null));
  c.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      withCam(n, () => {
        zoom = Math.max(0.5, Math.min(12, zoom * Math.exp(-e.deltaY * 0.0015)));
      });
      draw();
    },
    { passive: false }
  );
}
// View mode buttons below every 3D view. They act on all three, so that the pictures stay comparable.
function showModes() {
  document.querySelectorAll('[data-form]').forEach(b => b.setAttribute('aria-pressed', b.dataset.form === form));
  document.querySelectorAll('[data-paint]').forEach(b => b.setAttribute('aria-pressed', b.dataset.paint === tint));
}
$('views').addEventListener('click', e => {
  const b = e.target.closest('[data-form],[data-paint]');
  if (!b) return;
  if (b.dataset.form) form = b.dataset.form;
  else tint = b.dataset.paint;
  showModes();
  paintAll();
  legend();
});
showModes();
$('early').onclick = () => {
  const show = $('mappedFig').hidden;
  for (const n of ['straight', 'mapped']) $(n + 'Fig').hidden = !show;
  $('early').setAttribute('aria-pressed', show);
  if (sys && show) for (const n of open3D()) if (!scenes[n]) scene(n);
  paintAll();
};

// A number field next to each slider, for exact values and for large parts that take long to compute.
const typed = ['repeats', 'starts', 'width', 'clash', 'teeth', 'gap', 'rackGap'].map(id => {
  const range = $(id),
    row = document.createElement('span'),
    field = document.createElement('input');
  row.className = 'slide';
  field.type = 'number';
  field.id = id + 'Typed';
  field.setAttribute('aria-label', range.parentElement.textContent.split(':')[0].trim() + ', as a number');
  range.before(row);
  row.append(range, field);
  field.addEventListener('input', e => e.stopPropagation());
  field.addEventListener('change', () => {
    if (field.value !== '') {
      range.value = field.value;
      range.dispatchEvent(new Event('input', { bubbles: true }));
    }
    field.value = range.value;
  });
  range.addEventListener('input', () => (field.value = range.value));
  return [range, field];
});
function showTyped() {
  for (const [range, field] of typed) {
    for (const k of ['min', 'max', 'step']) field[k] = range[k];
    if (document.activeElement !== field) field.value = range.value;
  }
}
