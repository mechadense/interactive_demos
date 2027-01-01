'use strict';
// Saving pictures, structures and drawings.
// Export of the relaxed ring in crystal axes, atoms and bonds as shown.
function structure(name) {
  const parts = poses(name).map(v => ({ v, s: v.slot ? partner.mate.shape : scenes[name] })),
    first = parts[0].s.count;
  return {
    atoms: parts.flatMap(({ v, s }) =>
      s.el.map((e, i) => [names[e], ...moved(v, [s.pos[3 * i], s.pos[3 * i + 1], s.pos[3 * i + 2]]).map(x => x.toFixed(4))])
    ),
    bonds: parts.flatMap(({ s }, k) => Array.from(s.bond, (b, i) => [s.ends[2 * i] + 1 + k * first, s.ends[2 * i + 1] + 1 + k * first]))
  };
}
function fileText(kind, name = 'relaxed') {
  const bed = name === 'flat',
    { atoms, bonds } = structure(name),
    title =
      name === 'mapped'
        ? `${CRYSTAL[mat]}, rod along ${dir}, wrapped onto a cylinder, NOT relaxed`
        : name === 'straight'
          ? `${CRYSTAL[mat]} rod along ${dir}, straight crystal, NOT relaxed`
          : bed
            ? `Straight ${CRYSTAL[mat]} ${sys.vec ? 'rack' : 'rod'}, along ${dir}, relaxed${rack?.best ? '. Two racks, placed as rigid bodies' : ''}`
            : sys.block
              ? `Strained ${CRYSTAL[mat]} gear, rod along ${dir}, ${sys.N} teeth, layers of ${tiers.list.map(t => t.length).join(' and ')} crystal slices, ends relaxed`
              : `Strained ${CRYSTAL[mat]} ring, rod along ${dir}, ${sys.N} crystal slices${sys.vec ? `, ${$('starts').value} starts` : ''}`,
    open =
      name === 'straight' || bed
        ? ''
        : sys.vec
          ? `Cut from an endless tube, ${scenes.relaxed.capped ? 'cut ends closed with ' + filler('H') + ', ' + filler('N') + ' and ' + filler('O') + ', not relaxed' : 'open bonds at both ends'}${partner?.best ? (partner.kind === 'worm' ? `. With a wheel of ${partner.ratio ? Math.round(Math.abs(sys.h) / partner.ratio) : 0} teeth, axes ${partner.best.D.toFixed(2)} A apart, placed as rigid bodies` : partner.mate ? `. With a nut of ${partner.mate.sys.N} crystal slices around it, placed as rigid bodies` : `. Two gears, axes ${partner.best.D.toFixed(2)} A apart, placed as rigid bodies`) : ''}`
          : '';
  return molText(kind, title, open, atoms, bonds);
}
function molText(kind, title, open, atoms, bonds) {
  if (kind === 'xyz') return [atoms.length, title + (open && '. ' + open), ...atoms.map(a => a.join(' '))].join('\n') + '\n';
  const d = new Date(),
    stamp = [d.getMonth() + 1, d.getDate(), d.getFullYear() % 100, d.getHours(), d.getMinutes()]
      .map(v => String(v).padStart(2, '0'))
      .join('');
  return (
    [
      title,
      '  DiamRing' + stamp + '3D',
      open,
      '  0  0  0     0  0            999 V3000',
      'M  V30 BEGIN CTAB',
      `M  V30 COUNTS ${atoms.length} ${bonds.length} 0 0 0`,
      'M  V30 BEGIN ATOM',
      ...atoms.map((a, i) => `M  V30 ${i + 1} ${a.join(' ')} 0`),
      'M  V30 END ATOM',
      'M  V30 BEGIN BOND',
      ...bonds.map((b, i) => `M  V30 ${i + 1} 1 ${b[0]} ${b[1]}`),
      'M  V30 END BOND',
      'M  V30 END CTAB',
      'M  END'
    ].join('\n') + '\n'
  );
}
/* Right click on a 3D picture: save it as JPEG. A right drag still moves the picture. paint: draws the view anew, because the graphics card forgets its picture right after showing it.
   The labels lie on a canvas of their own on top. */
const shot = document.body.appendChild(document.createElement('button'));
shot.id = 'shot';
shot.hidden = true;
shot.textContent = 'Save picture (JPEG)';
document.addEventListener(
  'pointerdown',
  e => {
    if (e.target !== shot && !shot.hidden) shot.hidden = true;
  },
  true
);
addEventListener('scroll', () => (shot.hidden = true), true);
addEventListener('keydown', e => {
  if (e.key === 'Escape') shot.hidden = true;
});
// Both layers of a view in one picture. small: only the square in the middle, that many pixels wide.
function pictureOf(c, gl, small = 0) {
  const p = document.createElement('canvas'),
    g = p.getContext('2d'),
    side = Math.min(c.width, c.height);
  p.width = small || c.width;
  p.height = small || c.height;
  g.fillStyle = getComputedStyle(c).backgroundColor === 'rgba(0, 0, 0, 0)' ? '#f3f5f7' : getComputedStyle(c).backgroundColor;
  g.fillRect(0, 0, p.width, p.height);
  for (const l of getComputedStyle(gl).zIndex > getComputedStyle(c).zIndex ? [c, gl] : [gl, c]) {
    if (!l.width) continue;
    const k = l.width / c.width;
    if (small) g.drawImage(l, ((c.width - side) / 2) * k, ((c.height - side) / 2) * k, side * k, side * k, 0, 0, small, small);
    else g.drawImage(l, 0, 0, p.width, p.height);
  }
  return p;
}
function pictureMenu(c, gl, paint, name) {
  let from = null;
  c.addEventListener('pointerdown', e => (from = e.button === 2 ? [e.clientX, e.clientY] : null));
  c.addEventListener('pointerup', e => {
    if (!from || e.button !== 2 || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 4) return;
    shot.hidden = false;
    shot.style.left = Math.min(e.clientX, innerWidth - 200) + 'px';
    shot.style.top = Math.min(e.clientY, innerHeight - 50) + 'px';
    shot.onclick = () => {
      shot.hidden = true;
      paint();
      pictureOf(c, gl).toBlob(b => saveText(name() + '.jpg', b, true), 'image/jpeg', 0.93);
    };
  });
}
for (const [n] of NAMES)
  pictureMenu(
    $(n),
    $(n + 'GL'),
    () => paint(n),
    () => `${n}-${names.C}-${dir}`
  );
async function saveText(filename, data, known = false) {
  if (window.claude?.use) {
    try {
      const d = await window.claude.use('downloads');
      if (!d) throw 0;
      await d.save({ filename: known ? filename : filename + '.txt', data });
    } catch {
      toast('The file was not saved.');
    }
    return;
  } // claude.ai allows only common file endings
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
for (const box of [$('export'), $('exportFlat'), ...document.querySelectorAll('.exportEarly')])
  box.addEventListener('click', async e => {
    const kind = e.target.dataset.file;
    if (!kind || !sys) return;
    const from = box.dataset.from,
      bed = box.id === 'exportFlat',
      data = new Blob([fileText(kind, from || (bed ? 'flat' : 'relaxed'))], { type: 'text/plain' }),
      filename = from
        ? `${from}-not-relaxed-${names.C}-${dir}.${kind}`
        : bed
          ? `straight-${names.C}-${dir}${rack?.best ? '-pair' : ''}.${kind}`
          : `ring-${names.C}-${dir}-${sys.N}x${sys.h ? Math.abs(sys.h) : 0}${partner?.mate ? '-' + partner.kind : partner?.best ? '-pair' : ''}.${kind}`;
    saveText(filename, data);
  });
/* The address of the page names the open example, so that it can be copied: #110-gear, or #110-gear-Si with another crystal than diamond.
   After any change of the drawing or its settings it is #rings again, because the link would show something else. */
function ringsAddress() {
  if (!linked) return '#rings';
  if (!linked.look) {
    linked.look = Design.write(designNow());
    // Settings that an example leaves as they are must be the usual ones.
    const usual =
      $('clash').value === $('clash').defaultValue &&
      !addedNow() &&
      ['single', 'weak', 'trim', 'ends', 'even'].every(k => $(k).checked === $(k).defaultChecked);
    if (!usual) linked = null;
  } else if (linked.look !== Design.write(designNow())) linked = null;
  return linked ? `#${linked.example}${lent || mat === 'C' ? '' : '-' + mat}` : '#rings';
}
let addressRead = false; // the first pictures come before the end of the page has looked at the address
function showAddress(hash) {
  if (!addressRead || location.hash === hash) return;
  try {
    history.replaceState(null, '', hash);
  } catch {
    /* not allowed in every frame */
  }
}
// The small file with only the drawing and its settings, see design.js.
const designNow = () => {
  const p = pack(),
    mine = m => new Map([...m].filter(([, v]) => !part || inStripe(v.p)));
  return {
    mat,
    dir,
    inner: pointsInNow(),
    clash: $('clash').value,
    single: $('single').checked,
    weak: $('weak').checked,
    added: addedNow(),
    trim: $('trim').checked,
    closed: $('ends').checked,
    flat: $('even').checked,
    second: pairWanted() && {
      part: $('pair').value,
      gap: +$('gap').value,
      ...($('pair').value === 'worm' ? { teeth: +$('teeth').value } : {}),
      ...($('pair').value === 'nut' ? { cut: $('cut').checked } : {})
    },
    rack: isSheet() && !tiers && $('rack').value && { part: $('rack').value, gap: +$('rackGap').value },
    design: {
      ...p,
      extrude: p.extrude || (lengthNow > 0 ? { turns: 0, starts: 0, slices: lengthNow } : null),
      sites: mine(sites),
      tiers: p.tiers && { ...p.tiers, list: p.tiers.list.map((t, i) => ({ ...t, sites: asLayer(i, () => mine(t.sites)) })) }
    }
  };
};
function pick(input, use) {
  // reads the chosen file and hands over what is in it
  const f = input.files[0];
  input.value = '';
  if (!f) return;
  if (f.size > 1e6) return toast('This file is too large for a drawing.');
  f.text().then(t => {
    let o;
    try {
      o = Design.read(t);
    } catch (error) {
      return toast(error.newer ? 'This file needs a newer version of this tool.' : 'This file holds no drawing of this page.');
    }
    use(o);
  });
}
function showDesign(o) {
  $('clash').value = o.clash;
  $(o.single ? 'single' : 'singleOff').checked = true;
  $(o.weak ? 'weak' : 'weakOff').checked = true;
  $('trim').checked = o.trim;
  adds = { ...o.added };
  $('ends').checked = o.closed;
  $('even').checked = o.flat;
  if (o.renewed) toast('This drawing was saved with H clashes left in. They are now resolved with "All hydro-halo, dimerization".');
  openPart(o);
}
$('saveDesign').onclick = () => {
  if (sites.size) saveText(`ring-${mat}-${dir}.json`, new Blob([Design.write(designNow())], { type: 'application/json' }));
};
$('loadDesign').onclick = () => $('designFile').click();
$('designFile').addEventListener('change', e =>
  pick(e.target, o => {
    if (o.A) toast('This file holds a pair. Here is its part A, the Pairs section shows both.');
    showDesign(o.one || o.A);
  })
);
