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
     weak, trim               weak O-O and N-O bonds allowed where nothing else solves a clash, N that loses a neighbour at a cut becomes O
     inward                   teeth point to the axis
     lost     more lattices: { in, out }, crystal slices lost per tooth going inward across each line. One number if all are equal
     lines    { in, out }: heights of the transition lines inward and outward from the first lattice, in quarters of the cell times the length of `out`
     crystals { in, out }: C, Si or Ge for the lattice beyond each line, if they differ from the first one. Its atoms are written in the letters of its own crystal
     behind   { lattice: atoms }: what the lines hide of each lattice's own sketch. 0 is the first lattice, 1, 2 … lie further out, -1, -2 … further in
              Older files have lattices, side, border instead: how many, where the second one is, height of the first line
     layers   more than one drawing along the rod: [{ length in repeats, atoms, lines, lost, crystals, behind }], cuts: one more than layers, true where the change or end is a flat plane,
              layer: the one that was open. `atoms` is then a copy of that one
     atoms    drawn atoms by element. Three whole numbers for each, in quarters of the cubic cell, one atom for each column along the rod

   A pair holds two of them as A and B, plus mirror for part B. */
const Design = (() => {
  const M = typeof Model === 'undefined' ? require('./model.js') : Model,
    FORMAT = 'strained-ring',
    whole = v => Number.isInteger(v) && Math.abs(v) < 1e4,
    RINGS = ['rod', 'sheet', 'steps'];
  const write = sites => {
    const atoms = {};
    for (const { p, el } of sites.values()) (atoms[el] ||= []).push(p.join(' '));
    return Object.fromEntries(Object.entries(atoms).map(([el, l]) => [el, l.join(', ')]));
  };
  const writeRest = h =>
      h &&
      Object.fromEntries(
        Object.entries(h)
          .filter(([, m]) => m.size)
          .map(([i, m]) => [i, write(m)])
      ),
    restOf = o =>
      o
        ? Object.fromEntries(
            Object.entries(o)
              .filter(([i]) => whole(+i) && Math.abs(i) < 8)
              .map(([i, a]) => [i, atomsOf(a)])
          )
        : null,
    oldLines = (side, border, count = 2) => {
      if (!Number.isFinite(border)) return null;
      const at = side === 'out' ? 'out' : 'in',
        l = { in: [], out: [], want: { in: 0, out: 0 } };
      l[at] = [border];
      l.want[at] = whole(+count) ? Math.min(7, Math.max(1, count - 1)) : 1;
      return l;
    };
  function linesFrom(o) {
    if (!o.lines) return oldLines(o.side, o.border, o.lattices);
    const l = { in: [].concat(o.lines.in || []), out: [].concat(o.lines.out || []) };
    if (![...l.in, ...l.out].every(Number.isFinite) || l.in.length + l.out.length > 7) throw new Error('bad lines');
    const lost = side => l[side].map((_, k) => Math.min(9, Math.max(-12, Math.round((o.lost?.[side] ? o.lost[side][k] : o.lost) ?? 1))));
    const mats = side => l[side].map((_, k) => (M.MATERIALS[o.crystals?.[side]?.[k]] ? o.crystals[side][k] : undefined));
    return {
      ...l,
      want: { in: l.in.length, out: l.out.length },
      lost: { in: lost('in'), out: lost('out') },
      mats: { in: mats('in'), out: mats('out') }
    };
  }
  const linesTo = (l, mat) => ({
    lost: { in: l?.lost?.in.slice(0, l.want.in) || [], out: l?.lost?.out.slice(0, l.want.out) || [] },
    ...(l ? { lines: { in: l.in.slice(0, l.want.in), out: l.out.slice(0, l.want.out) }, crystals: crystalsOf(l, mat) } : {})
  });
  // Only written if a lattice has another crystal than the first one.
  function crystalsOf({ mats, want }, mat) {
    const all = Object.fromEntries(['in', 'out'].map(s => [s, Array.from({ length: want[s] }, (_, k) => mats?.[s][k] || mat)]));
    return [...all.in, ...all.out].some(m => m !== mat) ? all : undefined;
  }
  function atomsOf(o) {
    const sites = new Map();
    for (const [el, l] of Object.entries(o || {})) {
      if (!/^[A-Z][a-z]?$/.test(el)) throw new Error('bad element');
      for (const t of String(l).split(',')) {
        const p = t.trim().split(/\s+/).map(Number);
        if (p.length !== 3 || !p.every(whole)) throw new Error('bad atom');
        sites.set(p.join(), { p, el });
      }
    }
    if (!sites.size || sites.size > 3000) throw new Error('no atoms');
    return sites;
  }
  // d: a drawing as the page keeps it, with crystal, rod direction and surface rule next to it.
  function pack({ mat, dir, inner = false, design: d, clash = 2, single = false, weak = true, trim = true }) {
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
      weak: !!weak,
      trim: !!trim,
      inward: !!inner,
      ...(d.wrap === 'steps' ? { ...linesTo(d.lines, mat), behind: (d.lines && writeRest(d.hidden)) || undefined } : {}),
      atoms: write(d.sites),
      ...(d.tiers
        ? {
            layer: d.tiers.at,
            cuts: d.tiers.cuts,
            layers: d.tiers.list.map(t => ({
              length: t.length,
              atoms: write(t.sites),
              ...(d.wrap === 'steps' ? { ...(t.lines && linesTo(t.lines, mat)), behind: writeRest(t.hidden) || undefined } : {})
            }))
          }
        : {})
    };
  }
  function unpack(o) {
    const dirs = M.DIRS[o?.rod],
      outward = dirs ? dirs.out.findIndex(v => v.join() === [].concat(o.out).join()) : -1;
    if (
      !M.MATERIALS[o?.crystal] ||
      outward < 0 ||
      !RINGS.includes(o.ring) ||
      ![o.repeats, o.starts, o.width, 2 * o.first].every(whole) ||
      o.width < 1
    )
      throw new Error('bad settings');
    const sites = atomsOf(o.atoms),
      list = Array.isArray(o.layers) && o.layers.length > 0 && o.layers.length < 9 && o.ring !== 'rod' ? o.layers : null,
      tiers = list && {
        at: list[o.layer] ? o.layer : 0,
        behind: -1,
        cuts: [...list, 0].map((_, i) => !!o.cuts?.[i]),
        list: list.map(t => ({
          length: whole(t.length) ? Math.min(60, Math.max(1, t.length)) : 1,
          sites: atomsOf(t.atoms),
          lines: o.ring === 'steps' && t.lines ? linesFrom(t) : undefined, // files from before have one set of lines for all layers
          hidden: restOf(t.behind),
          past: [],
          future: []
        }))
      };
    return {
      mat: o.crystal,
      dir: o.rod,
      clash: +o.clash || 2,
      single: !!o.single,
      weak: o.weak !== false,
      trim: o.trim !== false,
      teeth: Math.abs(o.starts),
      inner: !!o.inward,
      mirror: !!o.mirror,
      design: {
        sites,
        inward: !!o.inward,
        tiers,
        past: [],
        future: [],
        outward,
        start: o.first,
        wanted: { rod: 24, sheet: 24, steps: 0, [o.ring]: o.repeats },
        lines: o.ring === 'steps' ? linesFrom(o) : null,
        hidden: o.ring === 'steps' ? restOf(o.behind) : null,
        wrap: o.ring,
        width: String(o.width),
        starts: String(o.starts),
        patch: String(o.surface || 'swap'),
        ...(o.ring === 'steps' ? { lost: String(whole(o.lost) ? o.lost : 1) } : {})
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
  return { write: d => text(pack(d)), writePair: (a, b) => text({ A: pack(a), B: { ...pack(b), mirror: !!b.mirror } }), read, oldLines };
})();
if (typeof module !== 'undefined') module.exports = Design;
