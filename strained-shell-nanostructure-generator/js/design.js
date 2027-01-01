/* The small file format for a drawing with its settings. Everything on the page can be computed again from it, so it holds no relaxed positions.
   JSON, a few kilobytes. A file with less is filled up with the usual settings. Every later version of the tool must still open the files of this one.
   Unknown entries are ignored. A later version that adds an entry which changes the part must also write needs: its version number, in every drawing that uses this
   entry. A tool with a lower number then says that the file is newer, and does not show a wrong part. Example: a stripe with more teeth on the outside than inside.

     format   "strained-ring", version 4
     crystal  C, Si, Ge or SiC (needs version 4)   rod      direction along the rod: 110, 100 or 111
     out      crystal direction that points away from the ring axis
     ring     "rod": one rod closing on itself, "sheet": stripes side by side, "steps": gear with two or more lattices
     repeats  repeats along the rod in one turn
     starts   stripes in one turn (teeth), the sign tells which way a thread winds
     width, first   slices of one stripe and the number of its first slice
     surface, clash, single   how the surface is closed: rule, distance in Å below which H atoms clash, atoms with one bond kept
     weak, trim               weak O-O and N-O bonds allowed where nothing else solves a clash (else radicals stay there), N that loses a neighbour at a cut becomes O
     added    { C, Si, Ge }: elements that close the surface of this crystal, if others than the usual ones, as { H: 'H', 'F', 'Cl', 'Br' or 'I', N: 'P' or 'As', O: 'S' or 'Se' },
              in C only H, and no I (needs version 3, with Cl, Br or I version 4)
     inward                   teeth point to the axis
     lost     more lattices: { in, out }, crystal slices lost per tooth going inward across each line
     lines    { in, out }: heights of the transition lines inward and outward from the first lattice, in quarters of the cell times the length of `out`
     crystals { in, out }: C, Si, Ge or SiC for the lattice beyond each line, if they differ from the first one. Its atoms are written in the letters of its own crystal
     behind   { lattice: atoms }: what the lines hide of each lattice's own sketch. 0 is the first lattice, 1, 2 … lie further out, -1, -2 … further in
     length   without layers: { turns, starts, slices }, added up
     layers   more than one drawing along the rod: [{ length in repeats, atoms, lines, lost, crystals, behind }], cuts: one more than layers, true where the change or end is a flat plane,
              layer: the one that was open. `atoms` is then a copy of that one
     relax    with layers: "finite", the whole length of a tooth, or "slice", only one crystal slice of the open layer
     closed, flat   cut ends closed with H (and N or O), ends cut flat through the teeth
     second   second part next to the ring, if there is one: { part: parallel, crossed, nut or worm, teeth of the wheel on a worm, gap: extra distance in Å, cut: nut cut open }
     rack     second rack on the uncoiled version, if there is one: { part: crossed or parallel, gap }
     atoms    drawn atoms by element. Three whole numbers for each, in quarters of the cubic cell, one atom for each column along the rod

   A pair holds two of them as A and B, plus mirror for part B, and gap: the extra distance in Å. */
const Design = (() => {
  const M = typeof Model === 'undefined' ? require('./model.js') : Model,
    FORMAT = 'strained-ring',
    VERSION = 4,
    takes = (crystal, el) => el !== 'I' || crystal !== 'C', // I does not fit on diamond
    // N or P type and O or S type atoms that close the surface of a crystal, the suggested ones. In diamond all others are far too large.
    // H: H or a halogen on the open bonds of the crystal's own atoms.
    USUAL = { C: { H: 'H' }, Si: { H: 'H', N: 'P', O: 'S' }, Ge: { H: 'H', N: 'As', O: 'Se' } },
    CHOICE = { H: ['H', 'F', 'Cl', 'Br', 'I'], N: ['P', 'As'], O: ['S', 'Se'] },
    whole = v => Number.isInteger(v) && Math.abs(v) < 1e4,
    LENGTH = ['turns', 'starts', 'slices'],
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
        : null;
  function linesFrom(o) {
    if (!o.lines) return null;
    const l = { in: [].concat(o.lines.in || []), out: [].concat(o.lines.out || []) };
    if (![...l.in, ...l.out].every(Number.isFinite) || l.in.length + l.out.length > 7) throw new Error('bad lines');
    const lost = side => l[side].map((_, k) => Math.min(9, Math.max(-12, Math.round(o.lost?.[side]?.[k] ?? 1))));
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
  function pack({
    mat,
    dir,
    inner = false,
    design: d,
    clash = 2,
    single = false,
    weak = true,
    added,
    trim = true,
    closed = true,
    flat = false,
    second,
    rack
  }) {
    const all = [d.lines, ...(d.tiers?.list || []).map(t => t.lines)].map(l => l && crystalsOf(l, mat)),
      needs =
        JSON.stringify([mat, all]).includes('"SiC"') || Object.values(added || {}).some(a => ['Cl', 'Br', 'I'].includes(a.H))
          ? 4
          : added
            ? 3
            : 0; // see the top of this file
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
      ...(added ? { added } : {}),
      ...(needs ? { needs } : {}),
      trim: !!trim,
      inward: !!inner,
      closed: !!closed,
      flat: !!flat,
      ...(d.extrude && !d.tiers && d.wrap !== 'rod' ? { length: d.extrude } : {}),
      ...(second ? { second } : {}),
      ...(rack ? { rack } : {}),
      ...(d.wrap === 'steps' ? { ...linesTo(d.lines, mat), behind: (d.lines && writeRest(d.hidden)) || undefined } : {}),
      atoms: write(d.sites),
      ...(d.tiers
        ? {
            layer: d.tiers.at,
            relax: d.tiers.solo ? 'slice' : 'finite',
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
  const partOf = (o, known) =>
    known.includes(o?.part) ? { part: o.part, teeth: whole(o.teeth) ? o.teeth : 0, gap: +o.gap || 0, cut: !!o.cut } : null;
  // Files of a later version that this one would show wrongly. Checked before everything else, because they may also have a crystal or rule unknown here.
  const isNewer = o => o?.needs > VERSION,
    checkNeeds = o => {
      if (isNewer(o)) throw Object.assign(new Error('newer version'), { newer: true });
    };
  function unpack(o) {
    checkNeeds(o);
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
      list = Array.isArray(o.layers) && o.layers.length > 0 && o.ring !== 'rod' ? o.layers : null,
      tiers = list && {
        at: list[o.layer] ? o.layer : 0,
        solo: o.relax === 'slice',
        behind: -1,
        cuts: [...list, 0].map((_, i) => !!o.cuts?.[i]),
        list: list.map(t => ({
          length: whole(t.length) ? Math.max(1, t.length) : 1,
          sites: atomsOf(t.atoms),
          lines: o.ring === 'steps' ? linesFrom(t) : undefined,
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
      added: Object.fromEntries(
        Object.entries(USUAL).map(([c, usual]) => [
          c,
          Object.fromEntries(
            Object.entries(usual).map(([k, v]) => [k, CHOICE[k].includes(o.added?.[c]?.[k]) && takes(c, o.added[c][k]) ? o.added[c][k] : v])
          )
        ])
      ),
      trim: o.trim !== false,
      teeth: Math.abs(o.starts),
      inner: !!o.inward,
      mirror: !!o.mirror,
      closed: o.closed !== false,
      flat: !!o.flat,
      renewed: o.surface === 'h',
      second: partOf(o.second, ['parallel', 'crossed', 'nut', 'worm']),
      rack: partOf(o.rack, ['crossed', 'parallel']),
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
        patch: o.surface === 'h' ? 'dimer' : String(o.surface || 'swap'), // 'h' let clashes stay, up to January 2027
        extrude: !list && o.length ? Object.fromEntries(LENGTH.map(k => [k, whole(o.length[k]) ? o.length[k] : 0])) : null
      }
    };
  }
  const text = o => JSON.stringify({ format: FORMAT, version: VERSION, ...o }, null, 1) + '\n';
  // Gives { one } or { A, B }. Throws if the text is something else.
  function read(t) {
    const o = JSON.parse(t);
    if (o.format !== FORMAT || !(o.version >= 1)) throw new Error('another format');
    checkNeeds(o);
    return o.A && o.B ? { A: unpack(o.A), B: unpack(o.B), gap: Math.min(3, Math.max(0, +o.gap || 0)) } : { one: unpack(o) };
  }
  /* Many drawings in one file: { format: "strained-ring-collection", version, drawings: [{ name, picture, drawing }] }. drawing is what a single file holds.
     A file with one drawing or a pair counts too. Entries that cannot be read are left out and counted, those of a later version separately. */
  const COLLECTION = FORMAT + '-collection';
  function readMany(t) {
    const o = JSON.parse(t),
      list = o.format === COLLECTION ? [].concat(o.drawings || []) : o.A && o.B ? [{ drawing: o.A }, { drawing: o.B }] : [{ drawing: o }];
    if (o.format !== COLLECTION && o.format !== FORMAT) throw new Error('another format');
    let newer = 0;
    const good = list.filter(e => {
      try {
        checkNeeds(o);
        return unpack(e.drawing);
      } catch (error) {
        if (error.newer) newer++;
        return false;
      }
    });
    return {
      bad: list.length - good.length - newer,
      newer,
      list: good.map(({ name, picture, drawing }) => ({
        name: String(name || '').slice(0, 80),
        picture: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(picture) ? picture : '',
        drawing
      }))
    };
  }
  const writeMany = list => JSON.stringify({ format: COLLECTION, version: VERSION, drawings: list }, null, 1) + '\n';
  return {
    USUAL,
    CHOICE,
    takes,
    pack,
    unpack,
    readMany,
    writeMany,
    write: d => text(pack(d)),
    writePair: (a, b, gap = 0) => text({ gap, A: pack(a), B: { ...pack(b), mirror: !!b.mirror } }),
    read
  };
})();
if (typeof module !== 'undefined') module.exports = Design;
