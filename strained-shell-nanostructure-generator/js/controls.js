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
      legend();
    });
  }
};
for (const id of ['wrap', 'width', 'starts', 'shown', 'repeats', 'patch', 'clash', 'ends', 'even', 'single', 'singleOff', 'weak', 'trim'])
  $(id).addEventListener('input', update);
for (const id of ['colour', 'temp'])
  $(id).addEventListener('input', () => {
    paintAll();
    legend();
    holdAll();
    pullAll();
    holdMate();
    holdStraight();
    openWeakest();
  });
document.querySelectorAll('[data-what]').forEach(b => (b.onclick = () => choose(b.dataset.what)));
$('face').onclick = faceView;
$('crys').onclick = crystalView;
for (const [n] of NAMES) {
  const c = $(n);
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
    pans = dragMode || e.shiftKey || e.button > 0;
    last = [e.clientX, e.clientY];
    c.setPointerCapture(e.pointerId);
  });
  c.addEventListener('pointermove', e => {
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
  document.querySelectorAll('[data-drag]').forEach(b => b.setAttribute('aria-pressed', dragMode));
  for (const [n] of NAMES) {
    $(n).style.cursor = dragMode ? 'move' : '';
    $(n).style.touchAction = dragMode ? 'none' : '';
  }
}
$('views').addEventListener('click', e => {
  const b = e.target.closest('[data-form],[data-paint],[data-drag]');
  if (!b) return;
  if (b.dataset.form) form = b.dataset.form;
  else if (b.dataset.paint) tint = b.dataset.paint;
  else dragMode = !dragMode;
  showModes();
  if (!('drag' in b.dataset)) {
    paintAll();
    legend();
  }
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
