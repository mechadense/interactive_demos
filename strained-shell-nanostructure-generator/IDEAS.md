# Vision and open ideas

## Vision

Make strained shell machine parts something anyone can design in a browser: bearings,
gears, screws and pumps, drawn atom by atom.

- Show honestly what would hold: strain, weak bonds, floppy spots and clashes are
  visible, and estimates are called estimates.
- Drawing stays atom by atom. Automation helps, but doesn't take over. There is
  intentionally no b-rep or f-rep CAD here: the smallest physically possible parts
  need control over every single atom.
- Offer only combinations that fit together, and say why something is not possible.
- Aim for whole assemblies, up to gearbearings, but step by step in manageable
  chunks. For complex features a mock-up comes first. Features that are independent
  of each other are built, and controlled, separately.

## Big topics

- **Big gear, small hub.** Going inward, some pillars end in a regular way, chosen by
  greatest common divisors and least common multiples. See the
  [mock-up](https://mechadense.github.io/interactive_demos/strained-shell-nanostructure-generator/mockups/big-gear-small-hub/), which only counts and doesn't check strain.
- **Lattices stacked along the axis that do not match.** Step dislocations with holes
  around them, as between nested rings today. A possible way to conical gears.
- **Radial XOR axial stacking (exclusive or).** One part stacks its lattices either
  radially or axially, never both. Both at once would overload the controls and
  probably strain the part too much. Joining finished radial and axial stacks may
  still make sense later.
- **Conical gears.** Approximated by split teeth that grow in height along the cone.
- **Better tooth contact.** Watch for hollow flanks. Bridges across a split tooth at
  every other height could make it more involute shaped.
- **Whole gearbearings.** Fit, play and energy while turning for more than two parts,
  and a file format for assemblies. Which tooth counts fit together follows the
  [periodic table of gearbearings](https://www.printables.com/model/430623-periodic-tabe-of-gearbearings)
  (OpenSCAD model; [background](http://apm.bplaced.net/w/index.php?title=Periodic_table_of_gearbearings)).
- **Coupling gears of different twist along the axis**, perhaps by shape alone.
- **Teeth inside and outside of one ring, at right angles to each other.**
- **Flat, unrolled parts.** Easier to find, and relaxed as a whole.
- **More tetragems.** Diamondoid crystals in which every atom has four neighbours.
  Diamond, silicon, germanium and cubic silicon carbide are built.
  - Two elements in turns, as in silicon carbide: BN, BP, AlN, later other III–V and
    II–VI crystals. Caution: elements left of the carbon group lack electrons, so it
    is easy to draw things that real chemistry doesn't allow.
  - Within the carbon group: tin, and the pairs GeSi, GeC, SnGe, SnSi and SnC.
  - Other stacking: hexagonal diamond (lonsdaleite), hexagonal silicon, wurtzite
    forms, and the 4H, 6H and 15R forms of silicon carbide.
- **Better lifetime estimates.** How long until bond damage changes the topology and
  can't heal, or heals too slowly? More realistic than today, but still very likely on
  the cautious side.
  - The neighbours of a stretched bond share its load and move along when it breaks.
    The estimate should include this collective effect.
  - The escape rate follows from the shape of the energy landscape around the
    transition state, which is strongly nonlinear there, and from the temperature.
  - Wanted: strong simplifications of this that keep the essence and are quick enough
    for the browser.
- **Stretch goal: other crystal structures, such as rutile.** Atoms there don't all
  have four neighbours, so how to passivate the surface is an open question.

## Good first contributions

- **Export for 3D printing:** only the outer surface, with colours, as 3MF. Probably
  the quickest one with a rewarding result.
- Sources for bond energies and stiffnesses, above all for germanium, for P and S in
  silicon, and for C–Si, C–Ge and Si–Ge bonds. Most are estimates today.
- Measured data on F, Cl, Br and I on diamond, silicon and germanium surfaces.
- Open exported .mol and .xyz files in other programs and report differences.
- Histograms of bond lifetimes and atom energies in the colours of the 3D view.
- A small command line script for checking designs: give it a saved drawing (JSON), get
  largest stretch, weakest bond, clashes and lifetime as text. For AI agents and for
  testing many designs in a row.

## More ideas

The list "Open ideas and ambitions" at the bottom of the
[demo page](https://mechadense.github.io/interactive_demos/strained-shell-nanostructure-generator/)
has the rest: more crystals, shapes, physics and tools.
