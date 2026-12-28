/* The small file format for a drawing with its settings. Everything on the page can be computed again from it, so it holds no relaxed positions.
   JSON, a few kilobytes. Unknown entries are ignored, so later versions can add some.

     format   "strained-ring", version 1
     crystal  C, Si or Ge                 rod      direction along the rod: 110, 100 or 111
     out      crystal direction that points away from the ring axis
     ring     "rod": one rod closing on itself, "sheet": stripes side by side, "steps": gear with two or more lattices
     repeats  repeats along the rod in one turn
     starts   stripes in one turn (teeth), the sign tells which way a thread winds
     width, first   slices of one stripe and the number of its first slice
     surface, clash, single   how the surface is closed: rule, distance in Å below which H atoms clash, atoms with one bond kept
     inward                   teeth point to the axis
     lattices, lost, side, border   more lattices: how many, slices lost from one to the next, where the second one is, height of the first border
     atoms    drawn atoms by element. Three whole numbers for each, in quarters of the cubic cell, one atom for each column along the rod

   A pair holds two of them as A and B, plus mirror for part B. */
const Design = (() => {
  const M = typeof Model === 'undefined' ? require('./model.js') : Model,
    FORMAT = 'strained-ring',
    whole = v => Number.isInteger(v) && Math.abs(v) < 1e4,
    RINGS = ['rod', 'sheet', 'steps'];
  // d: a drawing as the page keeps it, with crystal, rod direction and surface rule next to it.
  function pack({ mat, dir, inner = false, design: d, clash = 2, single = false }) {
    const atoms = {};
    for (const { p, el } of d.sites.values()) (atoms[el] ||= []).push(p.join(' '));
    return {
      crystal: mat,
      rod: dir,
      out: M.DIRS[dir].out[d.outward],
      ring: d.wrap,
      repeats: d.wanted[d.wrap] || 0,
      starts: d.wrap === 'rod' ? 0 : +d.starts,
      width: +d.width,
      first: d.start,
      surface: d.patch,
      clash: +clash,
      single: !!single,
      inward: !!inner,
      ...(d.wrap === 'steps' ? { lattices: +(d.stack || 2), lost: +d.lost, side: d.side, border: d.border } : {}),
      atoms: Object.fromEntries(Object.entries(atoms).map(([el, l]) => [el, l.join(', ')]))
    };
  }
  function unpack(o) {
    const dirs = M.DIRS[o?.rod],
      outward = dirs ? dirs.out.findIndex(v => v.join() === [].concat(o.out).join()) : -1,
      sites = new Map();
    if (
      !M.MATERIALS[o?.crystal] ||
      outward < 0 ||
      !RINGS.includes(o.ring) ||
      ![o.repeats, o.starts, o.width, o.first].every(whole) ||
      o.width < 1
    )
      throw new Error('bad settings');
    for (const [el, l] of Object.entries(o.atoms || {})) {
      if (!/^[A-Z][a-z]?$/.test(el)) throw new Error('bad element');
      for (const t of String(l).split(',')) {
        const p = t.trim().split(/\s+/).map(Number);
        if (p.length !== 3 || !p.every(whole)) throw new Error('bad atom');
        sites.set(p.join(), { p, el });
      }
    }
    if (!sites.size || sites.size > 3000) throw new Error('no atoms');
    return {
      mat: o.crystal,
      dir: o.rod,
      clash: +o.clash || 2,
      single: !!o.single,
      teeth: Math.abs(o.starts),
      inner: !!o.inward,
      mirror: !!o.mirror,
      design: {
        sites,
        inward: !!o.inward,
        past: [],
        future: [],
        outward,
        start: o.first,
        wanted: { rod: 24, sheet: 24, steps: 0, [o.ring]: o.repeats },
        border: Number.isFinite(o.border) ? o.border : null,
        wrap: o.ring,
        width: String(o.width),
        starts: String(o.starts),
        patch: String(o.surface || 'swap'),
        ...(o.ring === 'steps'
          ? {
              stack: String(whole(o.lattices) ? Math.min(8, Math.max(2, o.lattices)) : 2),
              lost: String(o.lost ?? 1),
              side: String(o.side || 'in')
            }
          : {})
      }
    };
  }
  const text = o => JSON.stringify({ format: FORMAT, version: 1, ...o }, null, 1) + '\n';
  // Gives { one } or { A, B }. Throws if the text is something else.
  function read(t) {
    const o = JSON.parse(t);
    if (o.format !== FORMAT || !(o.version >= 1)) throw new Error('another format');
    return o.A && o.B ? { A: unpack(o.A), B: unpack(o.B) } : { one: unpack(o) };
  }
  return { write: d => text(pack(d)), writePair: (a, b) => text({ A: pack(a), B: { ...pack(b), mirror: !!b.mirror } }), read };
})();
if (typeof module !== 'undefined') module.exports = Design;
