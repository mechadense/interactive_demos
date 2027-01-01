# Tests

They need [Node.js](https://nodejs.org) and [Playwright](https://playwright.dev) with Chromium.

| Command | Checks |
| --- | --- |
| `node tests/examples.js 110` (also `100`, `111`) | Every example gives the same ring as before (`expected-….json`). After an intended change, store the new results with `--write`. |
| `node tests/pairs.js` | Every moving pair meshes. `node tests/pairs.js 0 3`, `1 3` and `2 3` share the work between three windows. |
| `node tests/layers.js` | Parts from several drawings along the rod: lengths, order, straight cuts, saving. `1` to `5` run one part each, `3` is about screws, the atom limit and the stop button, `4` about the strain of the gears of C and H only, `5` about two C bonded to each other in place of O, and the view after a repair. |
| `node tests/hubs.js` | Layers with different transition lines: gaps, undo, primary lattice, the gear with a balanced hub |
| `node tests/sketch.js` | Number fields, separate pieces, extrusion length |
| `node tests/lines.js` | Several lattices: transition lines, what each lattice keeps of its sketch, neutral fibers. `1` and `2` run one half each. |
| `node tests/crystals.js` | Lattices of different crystals in one gear |
| `node tests/carbide.js` | Cubic silicon carbide: C and Si in turns, surface atoms of each site, saving, as one of two crystals. |
| `node tests/halogens.js` | F, Cl, Br and I in place of H: each crystal, warnings, saving. |
| `node tests/gallery.js` | Every example has a picture in the gallery, and a click loads it. Own drawings: keep, name, delete, download all, upload |
| `node tests/files.js` | Every example goes into the small file format and back without loss, also with changed length, ends and second part. `0 3`, `1 3` and `2 3` run one third each. |
| `node tests/oldfiles.js` | Drawings saved with version 2 of the file format (`saved-version-2.json`) still give the same parts, and files that need a later version are refused with a message. Never change the saved drawings, only add a file for each later version. |
| `node tests/filling.js 0 4` (then 1 4, 2 4, 3 4) | The filling rule of the surface passivation adds atoms at empty sites, never replaces one of the drawing and leaves no clash. The same for the two rules with H only. |
| `node tests/adds.js` | P or As, S or Se as chosen for silicon and germanium: each crystal on its own, in files, and in drawn atoms only on request |
| `node tests/page.js` | Phone width, diagrams of the analyses, films of a break, saved drawings and pictures |
| `node tests/touch.js` | Touch screens: a swipe over a 3D view scrolls the page until the view is tapped, then it turns the part |
| `node tests/pullout.js` | Analysis 3 leaves out atoms and stops early without a change of the lowest energy or of a colour. |
| `node tests/spots.js` | Bonds across a transition line at every place where the slices of both lattices line up. |

`md-test.js` is the molecular dynamics run behind the table under "Survival times". It needs Node.js only.
