// Model of strained shell diamondoid structures. Lengths in Å, energies in eV, angles in radians.
// Crystal coordinates are integers in units of a/4, so every lattice site is exact.
const Model = (() => {
  const AJ = 1 / 0.1602177,
    KB = 8.617333e-5,
    TET = Math.acos(-1 / 3),
    DEG = Math.PI / 180;

  /* Rod directions. axis: one repeat along the rod. right and up: the drawing, seen against the axis.
     out: crystal directions across the rod that can face outward. The ring plane follows from this choice. */
  const signs = v => [v, v.map(x => -x || 0)];
  const DIRS = {
    110: {
      axis: [2, 2, 0],
      right: [-1, 1, 0],
      up: [0, 0, 1],
      out: [
        [0, 0, 1],
        [0, 0, -1],
        [1, -1, 0],
        [-1, 1, 0],
        [1, -1, 1],
        [1, -1, -1],
        [-1, 1, 1],
        [-1, 1, -1],
        [1, -1, 2],
        [1, -1, -2],
        [-1, 1, 2],
        [-1, 1, -2]
      ]
    },
    100: {
      axis: [4, 0, 0],
      right: [0, 1, 0],
      up: [0, 0, 1],
      out: [
        [0, 0, 1],
        [0, 1, 0],
        [0, 1, 1],
        [0, -1, 1]
      ].flatMap(signs)
    },
    111: {
      axis: [4, 4, 4],
      right: [-1, -1, 2],
      up: [1, -1, 0],
      out: [
        [1, -1, 0],
        [1, 0, -1],
        [0, -1, 1],
        [-1, -1, 2],
        [-1, 2, -1],
        [2, -1, -1]
      ].flatMap(signs)
    }
  };
  let DIR = DIRS[110],
    AXIS = DIR.axis;
  const use = name => {
    DIR = DIRS[name];
    AXIS = DIR.axis;
    return DIR;
  };
  // Two small rods along [110]: all lattice sites within `radius` of a line through `centre`, singly bonded atoms removed.
  const RODS = { thin: { centre: [-1, 1, 1], radius: 3.0 }, thick: { centre: [0.5, 0.5, 0.5], radius: 3.0 } };
  /* Materials. The model knows four roles: C is the crystal's own atom, N and O are its replacements with three and
     two bonds, H closes what is left. In silicon the same letters stand for Si, P, S and H.
     Stretch: k in N/m, length r in Å, bond energy d in aJ. b follows from k = 2·d·b². Angles: [stiffness in aJ, ideal angle].
     Host-host stretch and angle stiffness (CC, CCC): fitted to the crystal's bulk modulus and (C11 - C12)/2. Host length from the lattice.
     Diamond: everything else from MM2.
     Silicon: Si-H and angles with H from MM2. Bond energies of Si-Si, Si-H, P-P and S-S are table averages. Si-P length and angle at P: electron diffraction of P(SiH3)3, k from tris(silyl)phosphanes. Si-S length and angle at S:
     electron diffraction of S(SiH3)2. F: in diamond from MM2, C-F energy of CH3F. Si-F and Ge-F: lengths of SiH3F and GeH3F, Si-F energy of SiH3F, k from their stretching
     vibrations. Ge-F energy from GeF4. Cl, Br and I: all from MM2 in diamond (file mm2.prm of Tinker), except the energies (table of bond dissociation energies, methyl halides).
     Lengths in silicon: SiH3Cl, SiH3Br and SiH3I (PMC11243611). Their energies, k (from the stretching vibrations) and everything in germanium are typical values without a checked source. Angle stiffnesses at Si and Ge next to F, Cl, Br and I are estimates. Estimates: energies of Si-P and Si-S, k of Si-S, all of P-S, and the angle stiffnesses at P and S. */
  const pairKey = (a, b) => (a < b ? a + b : b + a);
  const MATERIALS = {
    C: {
      a: 3.567,
      nu: 4e13,
      names: { C: 'C', H: 'H', F: 'F', L: 'Cl', B: 'Br', I: 'I', N: 'N', O: 'O', M: 'P', Q: 'S', V: 'As', W: 'Se', X: 'Si', Y: 'Ge' },
      size: { X: 1.17, Y: 1.22, N: 0.71, O: 0.66, M: 1.07, Q: 1.05, V: 1.19, W: 1.2 },
      bond: {
        CV: { k: 240, r: 1.96, d: 0.332 },
        CW: { k: 270, r: 1.945, d: 0.389 },
        HV: { k: 285, r: 1.52, d: 0.49 },
        HW: { k: 330, r: 1.46, d: 0.458 },
        CX: { k: 305, r: 1.88, d: 0.52 },
        CY: { k: 272, r: 1.945, d: 0.41 },
        XX: { k: 160, r: 2.352, d: 0.375 },
        YY: { k: 121, r: 2.45, d: 0.312 },
        XY: { k: 140, r: 2.4, d: 0.34 },
        HX: { k: 272, r: 1.489, d: 0.536 },
        HY: { k: 260, r: 1.52, d: 0.478 },
        CC: { k: 473, d: 0.556 },
        CH: { k: 460, r: 1.113, d: 0.686 },
        CF: { k: 510, r: 1.392, d: 0.764 },
        CL: { k: 323, r: 1.795, d: 0.563 },
        BC: { k: 230, r: 1.949, d: 0.472 },
        CI: { k: 220, r: 2.149, d: 0.385 },
        CN: { k: 510, r: 1.438, d: 0.506 },
        CO: { k: 536, r: 1.402, d: 0.594 },
        HN: { k: 610, r: 1.02, d: 0.65 },
        NN: { k: 560, r: 1.381, d: 0.266 },
        NO: { k: 500, r: 1.4, d: 0.334 },
        OO: { k: 395, r: 1.428, d: 0.242 },
        CM: { k: 294, r: 1.843, d: 0.438 },
        CQ: { k: 300, r: 1.805, d: 0.452 },
        HM: { k: 306, r: 1.42, d: 0.535 },
        HQ: { k: 387, r: 1.342, d: 0.603 },
        MM: { k: 200, r: 2.2, d: 0.347 },
        QQ: { k: 262, r: 2.019, d: 0.375 },
        MN: { k: 350, r: 1.7, d: 0.45 },
        MO: { k: 450, r: 1.63, d: 0.55 },
        MQ: { k: 230, r: 2.11, d: 0.36 },
        NQ: { k: 350, r: 1.7, d: 0.4 },
        OQ: { k: 400, r: 1.66, d: 0.4 }
      },
      angle: {
        CCC: [1.354, 109.471],
        CCH: [0.36, 109.39],
        HCH: [0.32, 109.4],
        CCF: [0.65, 109.5],
        FCF: [1.07, 107.1],
        CCL: [0.56, 108.2],
        LCL: [1.08, 111.7],
        BCC: [0.63, 108.2],
        BCB: [0.98, 109.7],
        CCI: [0.49, 108.9],
        ICI: [0.98, 109.7],
        CCN: [0.57, 109.47],
        CCO: [0.7, 107.5],
        HCN: [0.5, 108.8],
        HCO: [0.54, 106.7],
        NCN: [1.045, 110.74],
        OCO: [0.46, 99.9],
        NCO: [0.57, 109.47],
        CNC: [0.63, 107.7],
        COC: [0.77, 106.8],
        CNH: [0.5, 108],
        CCM: [0.6, 109.5],
        CCQ: [0.6, 109.5],
        CMC: [0.6, 98.6],
        CQC: [0.72, 98.9],
        CMH: [0.4, 96.5],
        CCV: [0.6, 109.5],
        CCW: [0.6, 109.5],
        CVC: [0.55, 96],
        CWC: [0.65, 96.2],
        CVH: [0.38, 95],
        XXX: [0.65, 107]
      }
    },
    Si: {
      a: 5.431,
      nu: 1.6e13,
      names: { C: 'Si', H: 'H', F: 'F', L: 'Cl', B: 'Br', I: 'I', N: 'P', O: 'S', M: 'N', Q: 'O', V: 'As', W: 'Se', X: 'C', Y: 'Ge' },
      size: { X: 0.77, Y: 1.22, N: 1.07, O: 1.05, M: 0.71, Q: 0.66, V: 1.19, W: 1.2 },
      bond: {
        CV: { k: 170, r: 2.355, d: 0.3 },
        CW: { k: 180, r: 2.275, d: 0.4 },
        HV: { k: 285, r: 1.52, d: 0.49 },
        HW: { k: 330, r: 1.46, d: 0.458 },
        CX: { k: 305, r: 1.88, d: 0.52 },
        CY: { k: 140, r: 2.4, d: 0.34 },
        XX: { k: 473, r: 1.545, d: 0.556 },
        YY: { k: 121, r: 2.45, d: 0.312 },
        XY: { k: 272, r: 1.945, d: 0.41 },
        HX: { k: 460, r: 1.113, d: 0.686 },
        HY: { k: 260, r: 1.52, d: 0.478 },
        CC: { k: 160, d: 0.375 },
        CH: { k: 272, r: 1.489, d: 0.536 },
        CF: { k: 530, r: 1.59, d: 1.056 },
        CL: { k: 296, r: 2.046, d: 0.757 },
        BC: { k: 244, r: 2.207, d: 0.62 },
        CI: { k: 193, r: 2.433, d: 0.5 },
        CN: { k: 195, r: 2.248, d: 0.36 },
        CO: { k: 220, r: 2.142, d: 0.487 },
        HN: { k: 333, r: 1.437, d: 0.53 },
        NN: { k: 200, r: 2.2, d: 0.347 },
        NO: { k: 230, r: 2.11, d: 0.36 },
        OO: { k: 310, r: 2.024, d: 0.375 },
        CM: { k: 400, r: 1.734, d: 0.59 },
        CQ: { k: 505, r: 1.636, d: 0.751 },
        HM: { k: 610, r: 1.02, d: 0.65 },
        HQ: { k: 460, r: 0.96, d: 0.77 },
        MM: { k: 560, r: 1.381, d: 0.266 },
        QQ: { k: 395, r: 1.428, d: 0.242 },
        MN: { k: 350, r: 1.7, d: 0.45 },
        MO: { k: 350, r: 1.7, d: 0.4 },
        MQ: { k: 500, r: 1.4, d: 0.334 },
        NQ: { k: 450, r: 1.63, d: 0.55 },
        OQ: { k: 400, r: 1.66, d: 0.4 }
      },
      angle: {
        CCC: [0.511, 109.471],
        CCH: [0.378, 109.4],
        HCH: [0.32, 109.4],
        CCF: [0.5, 109.5],
        FCF: [0.85, 107.1],
        CCL: [0.5, 109.5],
        LCL: [0.85, 109.5],
        BCC: [0.5, 109.5],
        BCB: [0.85, 109.5],
        CCI: [0.5, 109.5],
        ICI: [0.85, 109.5],
        CNC: [0.45, 96.45],
        COC: [0.5, 98.4],
        CNH: [0.4, 95],
        CMC: [0.4, 119.7],
        CQC: [0.15, 144],
        CMH: [0.4, 113],
        CVC: [0.42, 93.8],
        CWC: [0.48, 96.6],
        CVH: [0.36, 94],
        XXX: [0.4, 109.471]
      }
    },
    // Germanium, with As and Se as first choice. Measured: Ge-Ge (crystal), Ge-S length and angle and the Ge-H length (electron diffraction of S(GeH3)2). Everything else is an estimate.
    Ge: {
      a: 5.658,
      nu: 9e12,
      names: { C: 'Ge', H: 'H', F: 'F', L: 'Cl', B: 'Br', I: 'I', N: 'As', O: 'Se', M: 'P', Q: 'S', V: 'N', W: 'O', X: 'C', Y: 'Si' },
      size: { X: 0.77, Y: 1.17, N: 1.19, O: 1.2, M: 1.07, Q: 1.05, V: 0.71, W: 0.66 },
      bond: {
        CV: { k: 330, r: 1.836, d: 0.38 },
        CW: { k: 400, r: 1.766, d: 0.6 },
        HV: { k: 610, r: 1.02, d: 0.65 },
        HW: { k: 460, r: 0.96, d: 0.77 },
        CX: { k: 272, r: 1.945, d: 0.41 },
        CY: { k: 140, r: 2.4, d: 0.34 },
        XX: { k: 473, r: 1.545, d: 0.556 },
        YY: { k: 160, r: 2.352, d: 0.375 },
        XY: { k: 305, r: 1.88, d: 0.52 },
        HX: { k: 460, r: 1.113, d: 0.686 },
        HY: { k: 272, r: 1.489, d: 0.536 },
        CC: { k: 121, d: 0.312 },
        CH: { k: 260, r: 1.52, d: 0.478 },
        CF: { k: 425, r: 1.731, d: 0.78 },
        CL: { k: 254, r: 2.15, d: 0.58 },
        BC: { k: 217, r: 2.3, d: 0.46 },
        CI: { k: 175, r: 2.508, d: 0.35 },
        CN: { k: 150, r: 2.44, d: 0.332 },
        CO: { k: 170, r: 2.35, d: 0.4 },
        HN: { k: 285, r: 1.52, d: 0.49 },
        NN: { k: 150, r: 2.44, d: 0.243 },
        NO: { k: 170, r: 2.38, d: 0.27 },
        OO: { k: 190, r: 2.33, d: 0.286 },
        CM: { k: 175, r: 2.31, d: 0.35 },
        CQ: { k: 200, r: 2.209, d: 0.45 },
        HM: { k: 310, r: 1.42, d: 0.53 },
        HQ: { k: 387, r: 1.342, d: 0.603 },
        MM: { k: 200, r: 2.2, d: 0.347 },
        QQ: { k: 310, r: 2.024, d: 0.375 },
        MN: { k: 175, r: 2.33, d: 0.29 },
        MO: { k: 200, r: 2.24, d: 0.33 },
        MQ: { k: 230, r: 2.11, d: 0.36 },
        NQ: { k: 200, r: 2.24, d: 0.33 },
        OQ: { k: 240, r: 2.19, d: 0.33 }
      },
      angle: {
        CCC: [0.465, 109.471],
        CCH: [0.36, 109.4],
        HCH: [0.32, 109.4],
        CCF: [0.45, 109.5],
        FCF: [0.8, 107.1],
        CCL: [0.45, 109.5],
        LCL: [0.8, 109.5],
        BCC: [0.45, 109.5],
        BCB: [0.8, 109.5],
        CCI: [0.45, 109.5],
        ICI: [0.8, 109.5],
        CNC: [0.4, 95],
        COC: [0.45, 94.6],
        CNH: [0.35, 93],
        CMC: [0.4, 95.4],
        CQC: [0.45, 98.9],
        CMH: [0.35, 94],
        CVC: [0.35, 120],
        CWC: [0.15, 126.5],
        CVH: [0.35, 114],
        XXX: [0.38, 109.471]
      }
    }
  };
  // Roles: C is the host atom. N, M and V take up to three bonds, O, Q and W two. N and O are the first choice of every crystal.
  // X and Y are the other two of C, Si and Ge. They keep all four bonds.
  /* Cubic silicon carbide uses the letters and bonds of diamond, with Si as the own atom on every second site: no Si has an Si neighbour. Stiffness of Si-C and of the angles: fitted like the others,
     to C11 403.5 and C12 142.8 GPa (calculated, arXiv 2110.11888, because measured values of 3C-SiC scatter widely). Bond energy from the cohesive energy. Attempt rate: LO phonon, 972 per cm. */
  MATERIALS.SiC = {
    ...MATERIALS.C,
    a: 4.3596,
    nu: 2.9e13,
    pair: 'X',
    host: 'CX',
    bond: {
      ...Object.fromEntries(Object.entries(MATERIALS.C.bond).map(([k, b]) => [k, { ...b }])),
      CX: { k: 300, d: 0.508 },
      CC: { k: 473, r: 1.5446, d: 0.556 }
    },
    angle: { ...MATERIALS.C.angle, CXC: [0.677, 109.471], XCX: [0.677, 109.471] }
  };
  const twoBonds = el => 'OQW'.includes(el),
    AT_CUT = { N: 'O', M: 'Q', V: 'W' },
    guest = el => el === 'X' || el === 'Y',
    // Atoms that close an open bond. r, e: distance in Å and depth in kcal/mol of the MM2 formula for their repulsion, size: Bondi radius in Å. See WALLS.
    TIP = {
      H: { r: 1.5, e: 0.047, size: 1.2 },
      F: { r: 1.65, e: 0.078, size: 1.47 },
      L: { r: 2.03, e: 0.24, size: 1.75 },
      B: { r: 2.18, e: 0.32, size: 1.85 },
      I: { r: 2.32, e: 0.424, size: 1.98 }
    },
    isTip = el => el in TIP,
    patchy = el => el !== 'C' && !isTip(el) && !guest(el);
  // The letter that stands for a real element in a material, and a pair or triple of letters of one material written in those of another.
  const letterIn = (m, name) => Object.keys(m.names).find(k => m.names[k] === name),
    inTermsOf = (from, to, letters) => letters.map(l => (isTip(l) ? l : letterIn(to, from.names[l])));
  for (const m of Object.values(MATERIALS)) {
    m.letter = name => letterIn(m, name);
    m.host ||= 'CC'; // the bonds of the crystal itself
    m.bond[m.host].r = (m.a * Math.sqrt(3)) / 4;
  }
  // A bond that is missing in one table may be known in that of another crystal.
  const known = Object.values(MATERIALS).map(m => [m, { ...m.bond }]);
  for (const m of Object.values(MATERIALS)) {
    for (const [t, bonds] of known)
      if (t !== m)
        for (const [key, b] of Object.entries(bonds)) {
          const k = pairKey(...inTermsOf(t, m, [...key]));
          m.bond[k] ??= { k: b.k, r: b.r, d: b.d };
        }
    // Bonds between two patch atoms that have no entry of their own: length from the covalent radii, strength and stiffness are a rough guess.
    for (const a in m.size)
      for (const b in m.size)
        if (a <= b && !m.bond[a + b]) {
          const r = m.size[a] + m.size[b];
          m.bond[a + b] = { k: 850 / r ** 2, r, d: 0.33 };
        }
    for (const b of Object.values(m.bond)) {
      b.b = Math.sqrt(b.k / (2 * b.d) / 100);
      b.D = b.d * AJ;
      b.limit = Math.LN2 / b.b / b.r;
    }
  }
  let MAT = MATERIALS.C,
    BOND = MAT.bond,
    ANGLE = MAT.angle,
    U = MAT.a / 4;
  const material = name => {
    MAT = MATERIALS[name];
    BOND = MAT.bond;
    ANGLE = MAT.angle;
    U = MAT.a / 4;
    return MAT;
  };
  // Angle terms. Around C, Si and Ge next to or in place of each other, the stiffness is that of the central atom's own crystal and the ideal angle tetrahedral.
  const STIFF = { C: 1.354, Si: 0.511, Ge: 0.465 },
    // carbide: silicon carbide is one of the crystals in the part. Its angles at C between two Si, and at Si between two C, are softer than in diamond.
    angleOf = (a, c, b, carbide) => {
      if (
        carbide &&
        a === b &&
        [a, c]
          .map(e => MAT.names[e])
          .sort()
          .join('') === 'CSi'
      )
        return MATERIALS.SiC.angle.CXC;
      const p = ANGLE[a < b ? a + c + b : b + c + a];
      if (p) return p;
      // A patch atom or a guest among atoms of its own kind: as in that crystal.
      const near = guest(c) ? c : [a, b].find(guest),
        other = near && MATERIALS[MAT.names[near]];
      if (other) {
        const [x, y, z] = inTermsOf(MAT, other, [a, c, b]),
          q = other.angle[x < z ? x + y + z : z + y + x];
        if (q) return q;
      }
      const four = c === 'C' || guest(c);
      return four && (guest(a) || guest(b) || guest(c)) ? [isTip(a) || isTip(b) ? 0.36 : STIFF[MAT.names[c]], 109.471] : ANGLE.XXX;
    };
  // Repulsion between H and F of different atoms: MM2 exp-6 form, cut at its minimum so that only the repulsive wall remains. r: distance of the minimum, zero: depth there, in e.
  // near: how much farther apart two of them clash than two H, by their usual (Bondi) radii.
  const TOUCH = 2.4, // van der Waals distance of two H in Å, twice the Bondi radius
    WALLS = Object.fromEntries(
      Object.keys(TIP)
        .flatMap(a => Object.keys(TIP).map(b => [a, b]))
        .map(([a, b]) => [
          a + b,
          {
            r: TIP[a].r + TIP[b].r,
            e: Math.sqrt(TIP[a].e * TIP[b].e) * 0.0433641,
            zero: 2.9e5 * Math.exp(-12.5) - 2.25,
            low: (3 * (TIP[a].r + TIP[b].r)) / 10, // closer than this the formula would turn into a pull, so the push goes on with the same force
            near: (TIP[a].size + TIP[b].size) / (2 * TIP.H.size)
          }
        ])
    );

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const add = (a, b, s = 1) => [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / len(a));

  function sublattice(p) {
    for (const s of [0, 1]) {
      const q = p.map(x => (((x - s) % 4) + 4) % 4);
      if (q.every(x => x % 2 === 0) && (q[0] + q[1] + q[2]) % 4 === 0) return s;
    }
    return -1;
  }
  const NEIGH = [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1]
  ];
  const neighbours = p => {
    const s = sublattice(p) ? -1 : 1;
    return NEIGH.map(v => add(p, v, s));
  };
  // Split a lattice site into its representative inside one repeat and the repeat index.
  function reduce(p, vec = AXIS) {
    const k = Math.floor((dot(p, vec) - (vec.from || 0)) / dot(vec, vec));
    return { q: add(p, vec, -k), k };
  }
  // Repeats are counted along the rod (k) and, for a sheet, from stripe to stripe (l). Both fit into one number.
  // k reaches far, because slanted inner lattices shift along the rod by many slices from tooth to tooth.
  const REACH = 24,
    ID = (k, l) => (k + REACH) * 7 + l + 3,
    HERE = ID(0, 0),
    KL = id => [Math.floor(id / 7) - REACH, (id % 7) - 3],
    IDS = 2 * HERE + 1,
    back = id => 2 * HERE - id, // the same step the other way round
    ALL = Array.from({ length: IDS }, (_, i) => i);
  function reduce2(p, vec) {
    if (!vec) {
      const a = reduce(p);
      return { q: a.q, k: a.k, l: 0, id: ID(a.k, 0) };
    }
    const l = reduce(p, vec.across || vec).k;
    if (vec.whole) return { q: add(p, vec.whole, -l), k: l * vec.way, l: 0, id: ID(l * vec.way, 0) };
    const { q, k } = reduce(add(p, vec, -l));
    return { q, k, l, id: ID(k, l) };
  }

  /* Two lattices in one stripe. vec.second describes the other one: it has `lost` slices per tooth less than the stripe (more if negative) and the same number of teeth.
     It takes all sites on one side of a line across `out`: below `line` for side -1, above for side 1. A stripe can have such lattices on both sides, several on each,
     every one beyond the last. index: 1, 2 … outward, -1, -2 … inward, before: the lattice on the near side of its line, null for the first. Both are pieces of the same crystal, centred on the middle of the
     stripe. There, up to `reach` slices from the middle, atoms bond across the line. A line that loses n slices per tooth has n such places, evenly spaced: see `across`.
     lattices: [{ index, line, lost, along }], from the stripe outward and inward, with all slices counted from the stripe.
     along: whole repeats by which the second lattice also shifts along the rod from tooth to tooth. Slanted teeth need it, because the same screw is steeper further in. */
  function withSecond(vec, step, out, lattices) {
    const w = Math.round(dot(vec, step) / dot(step, step)),
      begin = vec.from / dot(step, vec),
      all = [];
    for (const { index, line, lost, along = 0, mat = MAT.names.C } of lattices) {
      const across = mul(step, w - lost),
        inner = add(across, AXIS, along),
        before = all.find(s => s.index === index - Math.sign(index)) || null,
        reach = w / 4 / Math.abs(lost - (before?.lost || 0));
      inner.across = across;
      across.from = (begin + lost / 2) * dot(step, across);
      const s = {
        vec: inner,
        step,
        out,
        line,
        side: Math.sign(index),
        lost,
        reach,
        along,
        mid: begin + w / 2,
        w,
        ratio: (w - lost) / w,
        index,
        before,
        mat,
        size: MATERIALS[mat].a / MAT.a, // of its crystal compared with that of the first lattice
        base: before ? before.base + ((line - before.line) / len(out)) * before.size : line / len(out), // real height of the line, in quarters of the first cell
        next: null
      };
      s.name = [lost, along, mat, Math.round((s.base - (line / len(out)) * s.size) * 1e4)].join(); // two lattices with the same name are one crystal
      if (all.length) all.at(-1).next = s;
      all.push(s);
    }
    vec.second = all[0];
    return vec;
  }
  const slice = (p, s) => dot(p, s.step) / dot(s.step, s.step) - s.mid,
    inSecond = (p, s) => (dot(p, s.out) - s.line) * s.side > 0;
  // Height along `out` in quarters of the first cell. Beyond a line the layers are as far apart as in the crystal there.
  const tall = (p, s, out) => (s ? s.base + ((dot(p, s.out) - s.line) / len(s.out)) * s.size : dot(p, out) / len(out));
  // A letter of lattice s in terms of the first lattice's crystal.
  const inFirst = (el, s) => (s && s.mat !== MAT.names.C ? inTermsOf(MATERIALS[s.mat], MAT, [el])[0] : el);
  /* The atom that closes a clash or a gap in lattice s, in the letters of its crystal: N for three bonds, O for two, or what was chosen for this crystal instead.
     added: { Si: { N: 'As', O: 'Se' } }, by crystal. */
  const given = (added, el, s, home = 'C') => {
    const m = s ? MATERIALS[s.mat] : MAT,
      site = MATERIALS[m.names[home]], // in silicon carbide, C sites take what diamond takes, and Si sites what silicon takes
      name = added?.[m.names[home]]?.[el] || site.names[el];
    return letterIn(m, name) || el;
  };
  // The own atom of lattice s at site p, in the letters of its crystal. Only silicon carbide has two kinds: the sites of one kind have even coordinates, those of the other odd ones.
  const homeAt = (p, s) => {
    const { pair } = s ? MATERIALS[s.mat] : MAT;
    return pair && p[0] & 1 ? pair : 'C';
  };
  /* What a drawn letter stands for at site p of lattice s, and back. C is the own atom of the site. In silicon carbide N and O are P and S on the Si sites, because N and O are far too small there. */
  const inPlace = (el, p, s) => {
      const home = homeAt(p, s);
      return el === 'C' ? home : home !== 'C' && 'NO'.includes(el) ? given(null, el, s, home) : el;
    },
    asDrawnAt = (el, p, s) => ['C', 'N', 'O'].find(k => inPlace(k, p, s) === el) || el;
  // Atoms of a part with layers know their lattice, because every layer has its own lines. p.vec: the stripe of that layer.
  const layer = (p, vec) => {
    if (p.own !== undefined) return p.own;
    let own = null;
    for (let s = (p.vec || vec)?.second; s; s = s.next) if (inSecond(p, s)) own = s;
    return own;
  }; // the lattice of a site, null for the first one
  // The place inside the stripe that a site belongs to, each lattice with its own period.
  // The shift along the rod per tooth that fits best: `repeats` along the rod and `starts` teeth close the ring, side = which way the teeth are counted (see makeSystem).
  const turns = (out, vec, starts) => -Math.sign(dot(cross(out, AXIS), vec)) * starts,
    alongFor = (ratio, repeats, h) => (h ? (-(1 - ratio * ratio) * repeats) / h : 0);
  // The largest shift along the rod from tooth to tooth among all lattices.
  const reachOf = vec => {
    let most = 0;
    for (let s = vec?.second; s; s = s.next) most = Math.max(most, Math.abs(s.along));
    return most;
  };
  const home = (p, vec) => reduce2(p, layer(p, vec)?.vec || vec);
  /* The bond from p across a line, in the crystal direction of its neighbour n. At the middle of the stripe both lattices are one crystal. From there on the slices drift apart, and after
     w / lost slices they are off by exactly one, so they line up again. There the partner is the site `turn` slices further. With slanted teeth the lattices also shift along the rod, and
     a place counts only if that shift is a multiple of the repeat. Returns the partner and the lattice it is in, or null where the slices do not line up. */
  const drift = line => ({
    less: line.lost - (line.before?.lost || 0),
    shift: line.along - (line.before?.along || 0),
    near: line.w - (line.before?.lost || 0),
    far: line.w - line.lost
  });
  // The green place next to a point `at` slices from the middle, in the lattice on the near side of the line (or the far side). NaN: no bonds there.
  function turnAt(line, at, far) {
    const d = drift(line),
      turn = d.less ? Math.round((at * d.less) / (far ? d.far : d.near)) : 0;
    return turn && (turn * d.shift) % d.less ? NaN : turn;
  }
  function across(p, n, own, s, vec) {
    const line = Math.abs(s?.index || 0) > Math.abs(own?.index || 0) ? s : own,
      far = line.index === own?.index,
      d = drift(line),
      at = slice(p, line),
      step = slice(n, line) - at,
      turn = turnAt(line, at + step / 2, far);
    if (Number.isNaN(turn)) return null;
    const by = far ? turn : -turn,
      to = turn ? add(add(n, line.step, by), AXIS, turn ? (-by * d.shift) / d.less : 0) : n,
      end = slice(to, line);
    // The partner has to find the same place, and both together must be close enough to it.
    if (turnAt(line, end - step / 2, !far) !== turn) return null;
    const off = (at + end) / 2 - (turn && (turn * (d.near + d.far)) / 2 / d.less);
    return Math.abs(off) <= line.reach + 1e-6 ? { to, turn, vec: s?.vec || vec } : null;
  }
  // The four neighbours of a site inside the stripe. to: the place of the bonded atom, if it is not n itself. off: the neighbour lies in the other lattice and does not line up.
  function around(p, vec) {
    if (vec?.atoms) return aroundIn(p, vec.atoms);
    const own = layer(p, vec);
    return neighbours(p).map(n => {
      const s = layer(n, vec);
      if (s === own) return { n, ...reduce2(n, s?.vec || vec) };
      const b = across(p, n, own, s, vec);
      if (b?.turn) return { n, to: b.to, ...reduce2(b.to, b.vec), off: false };
      return { n, ...(vec.whole ? { q: n, k: 0, l: 0, id: HERE } : reduce2(n)), off: !b };
    });
  }

  /* The same in a part with layers. find: all its atoms by name and place. An atom goes on in its own lattice, whatever layer that place belongs to. Across a line it may
     bond if both layers have this line. Otherwise different lattices of two layers are never bonded. */
  const nameOf = s => s?.name || '',
    keyOf = p => (p.own === undefined ? p.join() : nameOf(p.own) + '/' + p.join()),
    tag = (p, vec) => {
      p.vec = vec;
      p.own = layer(p, vec);
      return p;
    },
    fits = (vec, ...l) => l.every(p => nameOf(layer([...p], vec)) === nameOf(p.own));
  function goesOn(p, n, find) {
    const r = reduce2(n, p.own?.vec || p.vec),
      q = find.get(nameOf(p.own) + '/' + r.q.join());
    return q && { ...r, q };
  }
  function crosses(p, n, find) {
    for (const vec of find.stripes) {
      const s = layer([...n], vec),
        own = layer([...p], vec);
      if (nameOf(own) !== nameOf(p.own) || nameOf(s) === nameOf(own)) continue;
      const b = across(p, n, own, s, vec);
      if (!b) continue;
      const r = b.turn ? reduce2(b.to, b.vec) : { q: n, k: 0, l: 0, id: HERE },
        q = find.get(nameOf(s) + '/' + r.q.join());
      if (q && fits(p.vec, p, q) && fits(q.vec, p, q)) return { ...r, q };
    }
    return null;
  }
  const aroundIn = (p, find) =>
    neighbours(p).map(n => {
      let to = goesOn(p, n, find);
      if (!to) {
        to = crosses(p, n, find);
        const from = to && add(to.q, add(p, n, -1)); // the way back, in the crystal of the partner
        if (to && (goesOn(to.q, from, find) || crosses(to.q, from, find)?.q !== p)) to = null;
      }
      n.vec = p.vec;
      // An empty place next to the neighbouring tooth is the same one for both teeth.
      return to ? { n, ...to } : { n, ...reduce2(n, p.own?.vec || p.vec), off: true };
    });

  // All rod columns within `radius` Å of a line along the rod through `centre`, one site per column.
  function columns(centre, radius) {
    const map = new Map(),
      m = Math.ceil(radius / U) + 6;
    // Two coordinates are free. The third one, along which the axis runs, only has to cover one repeat.
    const c = AXIS.findIndex(v => v),
      [a, b] = [0, 1, 2].filter(i => i !== c),
      p0 = [0, 0, 0];
    for (let x = -m; x <= m; x++)
      for (let y = -m; y <= m; y++)
        for (let z = Math.ceil(-(x * AXIS[a] + y * AXIS[b]) / AXIS[c]), end = z + dot(AXIS, AXIS) / AXIS[c]; z < end; z++) {
          p0[a] = x;
          p0[b] = y;
          p0[c] = z;
          const p = [...p0],
            h = dot(p, AXIS);
          if (h < 0 || h >= dot(AXIS, AXIS) || sublattice(p) < 0) continue;
          const v = add(p, centre, -1),
            off = add(v, AXIS, -dot(v, AXIS) / dot(AXIS, AXIS));
          if (len(off) * U < radius) map.set(p.join(), p);
        }
    return [...map.values()].sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]);
  }
  // Keeps every continuous rod or sheet in which all atoms have at least two bonds. The rest is dropped. `pieces` counts them.
  // `vec` is the step from stripe to stripe of a sheet. The result's `joined` tells whether neighbouring stripes are bonded in one of them.
  let LEAST = 2;
  const single = on => {
    LEAST = on ? 1 : 2;
  }; // atoms with one bond only are dropped unless wanted
  function clean(sites, vec) {
    const map = new Map(sites.map(p => [keyOf(p), p])),
      links = p => around(p, vec).filter(n => !n.off && map.has(keyOf(n.q)));
    for (let again = true; again;) {
      again = false;
      for (const [key, p] of [...map])
        if (links(p).length < LEAST) {
          map.delete(key);
          again = true;
        }
    }
    const all = [];
    let joined = false,
      pieces = 0;
    const seen = new Set();
    for (const [key, p] of map)
      if (!seen.has(key)) {
        // Walk through the piece. A closed walk that ends some repeats further along shows that it is continuous.
        const shift = new Map([[key, [0, 0]]]),
          part = [p],
          loops = [];
        seen.add(key);
        for (let i = 0; i < part.length; i++)
          for (const { q, k, l } of links(part[i])) {
            const id = keyOf(q),
              from = shift.get(keyOf(part[i])),
              at = [from[0] + k, from[1] + l],
              old = shift.get(id);
            if (old) {
              if (at[0] !== old[0] || at[1] !== old[1]) loops.push([at[0] - old[0], at[1] - old[1]]);
            } else {
              shift.set(id, at);
              seen.add(id);
              part.push(q);
            }
          }
        if (!loops.length) continue;
        pieces++;
        for (const p of part) all.push(p);
        joined ||= loops.some(a => a[0] * loops[0][1] !== a[1] * loops[0][0]);
      }
    all.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    return Object.assign(all, { joined, pieces });
  }
  const buildRod = name => clean(columns(RODS[name].centre, (RODS[name].radius * MAT.a) / 3.567));

  // Shortest lattice step across the rod and across `out`, pointing right (or up) in the drawing. Stripes are whole numbers of these steps wide.
  function stripeStep(out) {
    let c = cross(AXIS, out);
    const right = dot(c, DIR.right);
    if (right < 0 || (right === 0 && dot(c, DIR.up) < 0)) c = mul(c, -1);
    const g = c.map(Math.abs).reduce((a, b) => {
      while (b) [a, b] = [b, a % b];
      return a;
    });
    for (let m = 1; ; m++) {
      const v = c.map(x => (x / g) * m);
      if (sublattice(v) === 0) return v;
    }
  }
  function stripe(sites, out, width, start) {
    const step = stripeStep(out),
      vec = mul(step, width);
    vec.from = start * dot(step, vec); // left edge of the stripe
    return {
      vec,
      step,
      sites: sites
        .filter(p => {
          const k = dot(p, step) / dot(step, step); // the stripe may begin in the middle of a slice
          return k >= start && k < start + width;
        })
        .map(p => reduce2(p, vec).q)
    };
  }

  /* System: atoms {el, x, s, y} with x outward, s around the ring and y along the ring axis.
     Bonds {i, j, id}: atom j sits in the repeat numbered `id`, atom i in the first one.
     Going `repeats` along the rod and `starts` stripes sideways leads back to the same atom. This closes the ring,
     and with starts ≠ 0 it turns the drawing into a screw thread, right-handed for starts > 0. One repeat of one stripe describes everything. */
  function makeSystem(o) {
    const vec = o.vec,
      block = !!vec?.whole, // one whole tooth with all its slices, repeated only around the ring. From here on it counts as a ring of `starts` repeats.
      sideways = vec ? turns(o.out, vec, o.starts || 0) : 0,
      N = block ? Math.abs(sideways) : o.repeats,
      h = block ? 0 : sideways,
      round = vec ? add(mul(AXIS, o.repeats), vec, sideways) : mul(AXIS, N);
    const e = unit(round),
      u = unit(o.out),
      F = { e, u, n: cross(u, e) },
      R0 = (len(round) * U) / (2 * Math.PI);
    const rod = Array.isArray(o.rod) ? clean(o.rod, vec) : buildRod(o.rod || 'thin'),
      index = new Map(rod.map((p, i) => [keyOf(p), i]));
    const local = p => ({ x: dot(p, F.u) * U, s: dot(p, F.e) * U, y: dot(p, F.n) * U });
    if (!rod.length) return null;
    // Atoms of the second lattice: the same height, but their slices are spread over the same angle per tooth, so that one tooth step of it is one of the first lattice.
    const two = vec?.second || vec?.atoms?.stripes.some(v => v.second),
      set = p => {
        const s = layer(p, vec);
        if (!s) return local(p);
        return { ...local(add(p, add(vec, s.vec, -1), slice(p, s) / (s.w - s.lost))), x: tall(p, s) * U };
      };
    const atoms = rod.map(p => {
      const s = layer(p, vec),
        home = homeAt(p, s);
      return { el: home, home, own: inFirst(home, s), p, ...set(p) };
    }); // home: the crystal's own atom there, in the letters of its lattice, own: in those of the first one
    const cx = atoms.reduce((t, a) => t + a.x, 0) / atoms.length,
      cy = atoms.reduce((t, a) => t + a.y, 0) / atoms.length;
    for (const a of atoms) {
      a.x -= cx;
      a.y -= cy;
    }
    const bonds = [],
      open = [],
      facing = new Set(); // atoms close to one of another lattice across a line, bonded or not
    rod.forEach((p, i) =>
      around(p, vec).forEach(({ n, q, id, off }) => {
        const j = off ? undefined : index.get(keyOf(q));
        if (j === undefined) open.push({ i, n, q, id });
        else if (j > i || (j === i && id > HERE)) bonds.push({ i, j, id });
      })
    );
    const sys = {
      vec: block ? null : vec,
      lattices: vec,
      block,
      facing,
      nested: !!two,
      pieces: rod.pieces,
      loose: vec && !rod.joined,
      misfit: 0,
      N,
      h,
      F,
      R0,
      cx,
      atoms,
      bonds,
      dR: 0,
      clashes: 0,
      clashing: 0,
      swapped: 0,
      trimmed: 0,
      filled: 0
    };
    // Step of one repeat along the rod and one stripe sideways: [along s, along y].
    sys.cell = block
      ? [
          [(2 * Math.PI * R0) / N, 0],
          [0, 0]
        ]
      : [AXIS, vec || [0, 0, 0]].map(v => [dot(v, F.e) * U, dot(v, F.n) * U]);
    // Repeats that are the same place after a full turn are listed once.
    sys.images = [];
    const far = block ? Math.min(3, Math.ceil(12 / sys.cell[0][0])) : 3 + reachOf(vec),
      wide = vec && !block ? 3 : 0;
    // The nearest ones come first, so that a part of one or two teeth keeps the tooth itself.
    const near = Array.from({ length: 2 * far + 1 }, (_, i) => i - far);
    if (block) near.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
    for (const k of near)
      for (let l = -wide; l <= wide; l++)
        if (
          !sys.images.some(q => {
            const [a, b] = KL(q);
            return (
              (Math.abs(a - k) === N && b - l === Math.sign(a - k || 1) * h) || (N === 0 && a === k && Math.abs(b - l) === Math.abs(h))
            );
          })
        )
          sys.images.push(ID(k, l));
    sys.dR = bestOffset(sys);
    // Does a point of the lattice of atom i come closer than `most` to an atom of another lattice? Atoms bonded to `but` do not count.
    const side = two && rod.map(p => nameOf(layer(p, vec))),
      spots = two && rod.map((p, i) => mapPoint(sys, atoms[i], 1)),
      boxes = new Map(), // all atoms of the rod and their repeats, sorted into cubes of 3 Å, so that only neighbours are compared
      box = p => p.map(x => Math.floor(x / 3)),
      meets = (i, at, most, but = -1) => {
        const c = box(at),
          r = Math.ceil(most / 3);
        for (let x = c[0] - r; x <= c[0] + r; x++)
          for (let y = c[1] - r; y <= c[1] + r; y++)
            for (let z = c[2] - r; z <= c[2] + r; z++)
              for (const { j, q } of boxes.get([x, y, z].join()) || [])
                if (
                  side[j] !== side[i] &&
                  len(add(q, at, -1)) < most &&
                  !bonds.some(b => (b.i === but && b.j === j) || (b.i === j && b.j === but))
                )
                  return true;
        return false;
      };
    if (two) {
      sys.still ||= motion(sys);
      spots.forEach((p, j) => {
        for (const id of sys.images) {
          const q = place(sys, p, id),
            key = box(q).join();
          (boxes.get(key) || boxes.set(key, []).get(key)).push({ j, q });
        }
      });
      rod.forEach((p, i) => meets(i, spots[i], 3) && facing.add(i));
    }
    // Hand-placed atoms: O needs exactly two bonds, N two or three. Everything else stays carbon.
    if (o.elements && !o.skeleton) {
      const bonded = atoms.map(() => 0),
        partners = atoms.map(() => []);
      for (const b of bonds) {
        bonded[b.i]++;
        bonded[b.j]++;
        partners[b.i].push(b.j);
        partners[b.j].push(b.i);
      }
      atoms.forEach((a, i) => {
        const s = layer(a.p, vec);
        let el = o.elements(a.p);
        if (!el || el === 'C') return;
        el = inPlace(el, a.p, s);
        // An N that lost its third neighbour at a cut would get an H that sticks out, often between the teeth. O of the same row of the periodic table needs none.
        if (
          o.trim !== false &&
          AT_CUT[el] &&
          bonded[i] === 2 &&
          o.cut?.(a.p) &&
          !partners[i].some(j => patchy(o.elements(atoms[j].p) || 'C'))
        ) {
          el = AT_CUT[el];
          sys.trimmed++;
        }
        if (guest(el) || (twoBonds(el) ? bonded[i] === 2 : bonded[i] < 4 && bonded[i] > 1)) a.el = el;
        else sys.misfit++;
      });
      // N closes only one of its open bonds, with the H that points outward most.
      const used = new Set();
      open.sort((a, b) => dot(b.n, F.u) - dot(a.n, F.u));
      for (let i = 0; i < open.length; i++) {
        const k = open[i].i;
        if (twoBonds(atoms[k].el) || (patchy(atoms[k].el) && (bonded[k] === 3 || used.has(k)))) open.splice(i--, 1);
        else if (patchy(atoms[k].el)) used.add(k);
      }
    }
    if (o.patch === 'none') return finish(sys);

    // Fill mode: an empty carbon site shared by two or three H gets one O or N instead. The atoms of the rod itself stay as they are.
    let left = open;
    if (o.patch === 'fill') {
      const sites = new Map();
      for (const w of open) {
        // With several lattices the site must belong to the lattice of the atom it is bonded to. The others are kept apart by their own name.
        const own = layer(rod[w.i], vec),
          key = two && layer(w.n, vec) !== own ? 'none' + sites.size : nameOf(own) + '/' + w.q.join();
        (sites.get(key) || sites.set(key, []).get(key)).push(w);
      }
      left = [];
      for (const list of sites.values()) {
        if (list.length < 2 || list.length > 3) {
          left.push(...list);
          continue;
        }
        const { q, i } = list[0],
          own = layer(rod[i], vec);
        if (two) q.own = own;
        const home = homeAt(q, own),
          a = {
            el: o.skeleton ? home : given(o.added, list.length === 2 ? 'O' : 'N', own, home),
            home,
            own: inFirst(home, own),
            p: q,
            ...set(q)
          };
        a.x -= cx;
        a.y -= cy;
        if (two && meets(i, mapPoint(sys, a, 1), 2.4, -1)) {
          left.push(...list); // too close to the other lattice
          continue;
        }
        const j = atoms.push(a) - 1;
        sys.filled++;
        for (const w of list) bonds.push({ i: w.i, j, id: w.id });
      }
    }
    if (o.skeleton) return finish(sys);
    // Hydrogen on every remaining open bond, placed after bending so that C-H keeps its length.
    let hs = left.map(w => {
      const site = set(w.n);
      site.x -= cx;
      site.y -= cy;
      const c = mapPoint(sys, atoms[w.i], 1),
        t = mapPoint(sys, site, 1);
      const own = layer(rod[w.i], vec),
        el = patchy(atoms[w.i].el) ? 'H' : given(o.added, 'H', own, atoms[w.i].home); // N and its kind always take H
      return { i: w.i, el, pos: add(c, unit(add(t, c, -1)), BOND[pairKey(inFirst(atoms[w.i].el, own), el)].r), site: w };
    });
    if (o.patch === 'fill' || o.patch === 'dimer') hs = bridge(sys, hs, o.clash, o.patch === 'dimer', o.apart, o.added);
    let pairs = [];
    sys.still ||= motion(sys);
    for (const [m, n, id] of closePairs(
      sys,
      hs.map(a => a.pos),
      o.clash * widest(hs)
    ))
      if (gapOf(sys, hs, m, n, id) >= o.clash) continue;
      else if (hs[m].i !== hs[n].i || id !== HERE) pairs.push([hs[m].i, hs[n].i, m, n, id]);
    // An H can also point straight into an atom of the lattice across a line.
    if (two) hs.forEach((h, m) => meets(h.i, h.pos, o.clash * WALLS['H' + h.el].near + 0.2, h.i) && pairs.push([h.i, h.i, m, m]));
    // Radicals: the H with the most clashes goes first, until none is left. Of two that only clash with each other, one goes.
    const leaveOut = list => {
      const out = new Set();
      for (let rest = list; rest.length; rest = rest.filter(p => !out.has(p[2]) && !out.has(p[3]))) {
        const n = new Map();
        for (const [, , a, b] of rest) for (const m of new Set([a, b])) n.set(m, (n.get(m) || 0) + 1);
        out.add([...n].reduce((a, b) => (b[1] > a[1] ? b : a))[0]);
      }
      hs = hs.filter((_, m) => !out.has(m));
      sys.radicals = out.size;
    };
    if (o.patch === 'radical') {
      leaveOut(pairs);
      pairs = [];
    }
    sys.clashes = pairs.length;
    // Filling never touches an atom of the rod. What is left here had no partner to be joined with. Next to dimers the other H move apart, so there only the relaxed part tells what is left.
    if (o.patch === 'fill' && pairs.length) {
      sys.clashing = pairs.length;
      sys.stuck = new Set(pairs.flatMap(p => p.slice(0, 2)));
    }
    // Swap: turn as few carbons as possible (greedy) into N or O and drop their hydrogens.
    const swap = new Set(),
      twin = two || block ? null : mirror(rod, o.out, vec),
      beside = atoms.map(() => []);
    for (const b of bonds) {
      beside[b.i].push(b.j);
      beside[b.j].push(b.i);
    }
    if (o.patch === 'swap')
      for (let rest = pairs; rest.length;) {
        // Two replacements never sit next to each other, because O-O, N-O and N-N bonds are weak. Only when nothing else helps, and if wanted (weak), one such bond is accepted,
        // and as the last resort chains such as N-O-N, with as few weak bonds as possible, so that no clash stays.
        const n = new Map(),
          close = i => beside[i].filter(j => swap.has(j) || patchy(atoms[j].el)),
          free = (most, chain) => {
            for (const p of rest)
              for (const i of new Set(p.slice(0, 2)))
                if (
                  atoms[i].el === atoms[i].home &&
                  beside[i].length > 1 &&
                  close(i).length <= most &&
                  (chain || close(i).every(j => !close(j).length))
                )
                  n.set(i, (n.get(i) || 0) + 1);
          };
        free(0);
        if (!n.size && o.weak) free(1);
        for (let most = 1; !n.size && o.weak && most < 5; most++) free(most, true);
        if (!n.size) {
          if (o.open) {
            leaveOut(rest); // the atoms chosen so far lose all their H anyway
            break;
          }
          sys.clashing = rest.length;
          sys.stuck = new Set(rest.flatMap(p => p.slice(0, 2)));
          break;
        }
        // Ties go to the innermost atom, then by position, so that equivalent directions give equal rings.
        const near = (p, q) => (Math.abs(p - q) < 1e-6 ? 0 : p - q),
          at = i => atoms[i];
        const i = [...n].sort(([a, p], [b, q]) => q - p || near(at(a).x, at(b).x) || near(at(a).y, at(b).y) || a - b)[0][0];
        // The mirror image of the atom in the drawing is swapped too, if it clashes as well. That keeps symmetric drawings symmetric.
        const both = twin && n.has(twin[i]) && !beside[i].includes(twin[i]) ? [i, twin[i]] : [i];
        for (const j of both) swap.add(j);
        rest = rest.filter(p => !p.slice(0, 2).some(j => both.includes(j)));
      }
    if (o.patch === 'swap') joinUp(sys, hs, pairs, swap, beside, o.apart);
    for (const i of swap) atoms[i].el = given(o.added, hs.filter(h => h.i === i).length > 1 ? 'O' : 'N', layer(rod[i], vec), atoms[i].home);
    sys.swapped = swap.size;
    const added = i => swap.has(i) || (i >= rod.length && patchy(atoms[i].el));
    sys.weak = bonds.filter(b => (added(b.i) && patchy(atoms[b.j].el)) || (added(b.j) && patchy(atoms[b.i].el))).length;
    for (const h of hs)
      if (!swap.has(h.i) && !h.gone) {
        const j = atoms.push({ el: h.el, pos: h.pos }) - 1;
        bonds.push({ i: h.i, j, id: HERE });
      }
    return finish(sys);
  }

  /* Two O or N that are bonded to each other are weak. Near a transition line one of them can sit much closer to a third one than in the crystal. Those two stay C then and bond to each other instead. Where an H they keep clashes, its partner is replaced too,
     as long as this leaves fewer weak bonds than before. The two may belong to different lattices: each keeps its own element. swap: atoms to be replaced, pairs: clashing H with their parents, beside: bonded atoms. */
  function joinUp(sys, hs, pairs, swap, beside, apart) {
    const { atoms, bonds } = sys,
      joined = new Set(),
      weakAt = (list, out, more) => {
        const added = i => (swap.has(i) || more.has(i) || patchy(atoms[i].el)) && !out.includes(i),
          seen = new Set();
        for (const i of list) if (added(i)) for (const k of beside[i]) if (added(k)) seen.add(Math.min(i, k) + ',' + Math.max(i, k));
        return seen.size;
      },
      none = new Set();
    for (;;) {
      let best = null;
      for (const [a, b, m, n, id] of pairs) {
        if (id === undefined || a === b || !swap.has(a) || !swap.has(b) || joined.has(a) || joined.has(b)) continue;
        if (
          !weakAt([a, b], [], none) ||
          beside[a].includes(b) ||
          beside[a].some(k => beside[b].includes(k)) ||
          apart?.has([a, b, id].join())
        )
          continue;
        const far = len(add(place(sys, mapPoint(sys, atoms[b], 1), id), mapPoint(sys, atoms[a], 1), -1));
        if (far > 1.45 * BOND[MAT.host].r || atoms[a].p?.vec !== atoms[b].p?.vec) continue;
        const more = new Set();
        let fits = true;
        for (const [c, d, x, y] of pairs) {
          const own = [c, d].map(q => q === a || q === b);
          if (own[0] === own[1] || [x, y].some(h => h === m || h === n || hs[h].gone)) continue;
          const q = own[0] ? d : c;
          if (swap.has(q)) continue;
          if (atoms[q].el !== atoms[q].home || joined.has(q) || beside[q].length < 2) fits = false;
          more.add(q);
        }
        const all = [a, b, ...more],
          gain = weakAt(all, [], none) - weakAt(all, [a, b], more),
          order = [-gain, more.size, far];
        if (!fits || gain < 1) {
          // Or nothing else is replaced, and the relaxed part tells whether the H they keep have room.
          more.clear();
          order[0] = 0.5 - weakAt([a, b], [], none) + weakAt([a, b], [a, b], none);
          order[1] = 9;
        }
        const d = best && order.map((x, i) => x - best.order[i]).find(x => Math.abs(x) > 1e-6);
        if (!best || d < 0) best = { a, b, m, n, id, more, order };
      }
      if (!best) return;
      const { a, b, m, n, id, more } = best;
      for (const i of more) swap.add(i);
      for (const i of [a, b]) {
        swap.delete(i);
        joined.add(i);
      }
      hs[m].gone = hs[n].gone = true;
      bonds.push({ i: a, j: b, id, dimer: true });
      sys.joined = sys.dimers = (sys.dimers || 0) + 1;
      sys.closing = CLOSING;
    }
  }
  // A part with dimers can be made once more with some of them left out, even when the drawing has changed meanwhile. apart: [atom, atom, step] of the pairs that stay two C with H, or get an O or N between them, see relax().
  function remade(make, o) {
    if (o.patch !== 'dimer' && o.patch !== 'swap') return make(o);
    const asked = new Map(),
      elements =
        o.elements &&
        (p => {
          const k = p.join();
          if (!asked.has(k)) asked.set(k, o.elements(p));
          return asked.get(k);
        }),
      again = apart => make({ ...o, elements, apart }),
      first = again(null),
      name = s => s && Object.assign(s, { again: apart => name(again(apart)) });
    return name(first);
  }
  /* Two H can clash although they point at two different empty sites. These sites are neighbours, and the clash lies between them. One O there, bonded to both parents, takes the place
     of both H. Three H that all clash with each other get one N. H are paired until no two clashing H are left without a bridge. dimer: no atom is added, two parents that share an empty site bond to each other instead. Each parent gets one such bond at most: it pulls the two away from their other neighbours, so every second clash is enough. Pairs in `apart` get an O or N instead. Returns the H that stay. */
  // How far to look for clashes. Never less than for two F, so that parts with H come out as in earlier versions: the order of the pairs depends on it.
  const widest = hs => hs.reduce((t, h) => Math.max(t, WALLS[h.el + h.el].near), WALLS.FF.near);
  // Distance of two H or F, measured in H: larger atoms count as closer.
  const gapOf = (sys, hs, m, n, id) => len(add(place(sys, hs[n].pos, id), hs[m].pos, -1)) / WALLS[hs[m].el + hs[n].el].near;
  function bridge(sys, hs, reach, dimer, apart, added) {
    const { atoms, bonds } = sys,
      near = hs.map(() => []),
      gone = new Set(),
      paired = new Set(), // parents that have a dimer bond
      spare = [], // H whose parents cannot hold a bond to each other
      step = (a, b) => a + b - HERE, // one step after the other
      tied = new Set(bonds.flatMap(b => [[b.i, b.j, b.id].join(), [b.j, b.i, back(b.id)].join()]));
    sys.still ||= motion(sys);
    for (const [m, n, id] of closePairs(
      sys,
      hs.map(h => h.pos),
      reach * widest(hs)
    )) {
      if (gapOf(sys, hs, m, n, id) >= reach) continue;
      // Not for one H and its own copy, two H of one atom, or parents that are bonded to each other.
      if (m === n || (hs[m].i === hs[n].i && id === HERE) || tied.has([hs[m].i, hs[n].i, id].join())) continue;
      // A dimer needs two parents that share an empty site. Others would form a ring of four, which the model tears open again.
      const [a, b] = [hs[m].site, hs[n].site];
      if (dimer && (a.q.join() !== b.q.join() || a.q.own !== b.q.own || a.id !== step(id, b.id))) continue;
      if (dimer && apart?.has([hs[m].i, hs[n].i, id].join())) {
        if (apart.get([hs[m].i, hs[n].i, id].join()) === 'O') spare.push([m, n, id]);
        continue;
      }
      const far = len(add(place(sys, hs[n].pos, id), hs[m].pos, -1));
      near[m].push({ n, id, far });
      near[n].push({ n: m, id: back(id), far });
    }
    const free = m =>
        near[m].filter(v => !gone.has(v.n) && !(dimer && (paired.has(hs[m].i) || paired.has(hs[v.n].i) || hs[m].i === hs[v.n].i))),
      // list: [H, its copy], the first one in its own place
      put = (list, bond = dimer) => {
        if (bond) {
          const [[m], [n, id]] = list,
            i = hs[m].i,
            j = hs[n].i;
          bonds.push({ i, j, id, dimer: true });
          paired.add(i).add(j);
          gone.add(m).add(n);
          sys.dimers = (sys.dimers || 0) + 1;
          sys.closing = CLOSING;
          return;
        }
        const spots = list.map(([m, id]) => place(sys, hs[m].pos, id)),
          { q, id: home } = hs[list[0][0]].site,
          mid = mul(
            spots.reduce((a, b) => add(a, b)),
            1 / spots.length
          ),
          [x, y, z] = place(sys, mid, back(home)),
          side = atoms[hs[list[0][0]].i].s / sys.R0,
          turn = Math.atan2(y, x),
          t = turn + 2 * Math.PI * Math.round((side - turn) / (2 * Math.PI));
        const j =
          atoms.push({
            el: given(added, list.length === 2 ? 'O' : 'N', layer(q, sys.lattices), homeAt(q, layer(q, sys.lattices))),
            home: homeAt(q, layer(q, sys.lattices)),
            own: atoms[hs[list[0][0]].i].own,
            p: q,
            x: Math.hypot(x, y) - sys.R0 - sys.dR,
            s: t * sys.R0,
            y: z
          }) - 1;
        sys.filled++;
        sys.bridged = (sys.bridged || 0) + 1;
        for (const [m, id] of list) {
          bonds.push({ i: hs[m].i, j, id: step(home, back(id)) });
          gone.add(m);
        }
      };
    hs.forEach((h, m) => {
      if (gone.has(m) || dimer) return;
      for (const a of free(m))
        for (const b of free(m)) {
          if (b.n <= a.n || gone.has(m)) continue;
          const parents = new Set([h.i, hs[a.n].i, hs[b.n].i]);
          if (parents.size === 3 && free(a.n).some(v => v.n === b.n && step(a.id, v.id) === b.id))
            put([
              [m, HERE],
              [a.n, a.id],
              [b.n, b.id]
            ]);
        }
    });
    // Those with the fewest possible partners come first, so that few H are left next to a new O. Then the closest pair.
    for (;;) {
      let best = null;
      hs.forEach((_, m) => {
        if (gone.has(m)) return;
        for (const v of free(m)) {
          if (v.n < m) continue;
          const weak = [m, v.n].some(k => patchy(atoms[hs[k].i].el)) ? 1 : 0,
            few = Math.min(free(m).length, free(v.n).length),
            order = [weak, few, v.far];
          const d = best && order.map((x, i) => x - best.order[i]).find(x => Math.abs(x) > 1e-6);
          if (!best || d < 0) best = { m, v, order };
        }
      });
      if (!best) break;
      put([
        [best.m, HERE],
        [best.v.n, best.v.id]
      ]);
    }
    // Where such a bond would tear, one O closes the empty site between the two, or one N if a third H is left that points there.
    for (const [m, n, id] of spare) {
      if (gone.has(m) || gone.has(n)) continue;
      const third = spare
        .flatMap(([a, b, to]) => (a === m && b !== n ? [[b, to]] : b === m && a !== n ? [[a, back(to)]] : []))
        .find(([k]) => !gone.has(k));
      const from = [[m, HERE], [n, id], ...(third ? [third] : [])];
      put(from, false);
      atoms[atoms.length - 1].plug = from.flatMap(([a, x]) => from.map(([b, y]) => [hs[a].i, hs[b].i, step(back(x), y)].join()));
    }
    return hs.filter((_, m) => !gone.has(m));
  }

  /* A part made of several drawings, stacked end to end along the rod, with real ends. o: as for makeSystem, and
       tiers   [{ sites, length, vec }], from one end to the other. sites: one atom {p, el} for each column of the stripe, length in repeats along the rod,
               vec: the stripe with the lines of this layer, if it has lines
       cuts    [...], one more than tiers: true where the change of drawing (or the end) is a flat plane across the ring axis. Otherwise it comes after the same number of slices in every tooth
     The teeth must be alike, so `repeats` has to be a multiple of `starts`. */
  function makeStack(o) {
    const { vec, tiers, cuts } = o,
      sideways = turns(o.out, vec, o.starts),
      way = Math.sign(sideways),
      m = o.repeats / Math.abs(sideways);
    if (!Number.isInteger(m)) throw new Error('teeth differ');
    // Drawn sites with three neighbours, as long as nothing is cut.
    const firm = tiers.map(t => {
      const all = new Set(t.sites.map(({ p }) => p.join()));
      return new Set(
        t.sites.filter(({ p }) => around(p, t.vec || vec).filter(n => !n.off && all.has(n.q.join())).length === 3).map(({ p }) => p.join())
      );
    });
    const stripes = [...new Set([vec, ...tiers.map(t => t.vec || vec)])],
      every = f => {
        for (const v of stripes) for (let s = { vec: v, next: v.second }; s; s = s.next) f(s.vec);
      };
    every(v => {
      v.whole = add(v, AXIS, way * m);
      v.way = way;
    });
    const e = unit(add(mul(AXIS, o.repeats), vec, sideways)),
      n = cross(unit(o.out), e),
      rise = dot(AXIS, n),
      begin = (vec.from / dot(vec, vec) + 0.5) * dot(vec, n), // height of the middle of the stripe
      flat = p => {
        const s = layer(p),
          q = s ? add(p, add(vec, s.vec, -1), slice(p, s) / (s.w - s.lost)) : p;
        return (dot(q, n) - begin) / rise;
      };
    const ends = [0];
    for (const t of tiers) ends.push(ends.at(-1) + t.length);
    const lean = Math.ceil(Math.abs(dot(vec, n) / rise)) + 1,
      what = new Map(),
      find = new Map();
    const rod = [];
    let touching = new Set();
    tiers.forEach((t, i) => {
      for (const { p, el } of t.sites)
        for (let k = ends[i] - lean; k < ends[i + 1] + lean; k++) {
          const q = tag(add(p, AXIS, k), t.vec || vec),
            f = flat(q) + 1e-6,
            past = j => (cuts[j] ? f >= ends[j] : k >= ends[j]);
          let j = -1;
          while (j < tiers.length && past(j + 1)) j++;
          if (j !== i) continue;
          rod.push(q);
          what.set(keyOf(q), { el, tier: i, firm: firm[i].has(p.join()) });
        }
    });
    const tierOf = p => what.get(keyOf(p))?.tier ?? 0;
    if (new Set(tiers.map(t => t.vec || vec)).size > 1) touching = contacts(rod, tierOf, o, n);
    for (const p of rod) find.set(keyOf(p), p);
    find.stripes = stripes;
    vec.atoms = find;
    // Where H atoms clash and a drawn N or O next to them stands in the way, that one becomes the crystal's own atom again. The best try counts.
    let sys = null,
      back = 0,
      best;
    const attempt = (weak, open = false) =>
      makeSystem({ ...o, weak, open, rod, elements: p => what.get(keyOf(p))?.el, cut: p => what.get(keyOf(p))?.firm });
    for (let round = 0, gone = 0; round < 6; round++) {
      const s = attempt(false);
      if (!sys || (s && s.clashing < sys.clashing)) {
        sys = s;
        back = gone;
        best = new Map([...what].map(([k, v]) => [k, v.el]));
      }
      if (!s?.clashing || o.patch !== 'swap') break;
      const asDrawn = a => {
        const { el } = what.get(keyOf(a.p)) || {};
        return !!el && [a.role, Object.keys(AT_CUT).find(k => AT_CUT[k] === a.role)].includes(inPlace(el, a.p, layer(a.p, s.lattices)));
      };
      const block = new Set();
      for (const b of s.bonds)
        for (const [i, j] of [
          [b.i, b.j],
          [b.j, b.i]
        ])
          if (s.stuck.has(i) && s.atoms[j].p && asDrawn(s.atoms[j]) && patchy(s.atoms[j].role)) block.add(j);
      for (const i of s.stuck) if (patchy(s.atoms[i].role) && asDrawn(s.atoms[i])) block.add(i);
      for (const j of block) if (!what.has(keyOf(s.atoms[j].p))) block.delete(j); // bridges that were not drawn
      if (!block.size) break;
      for (const j of block) what.get(keyOf(s.atoms[j].p)).el = 'C';
      gone += block.size;
    }
    if (sys?.clashing && (o.weak || o.open) && o.patch === 'swap') {
      for (const [k, el] of best) what.get(k).el = el;
      sys = attempt(o.weak, !o.weak);
    }
    if (sys) sys.restored = back;
    every(v => delete v.whole);
    delete vec.atoms;
    if (sys) for (const a of sys.atoms) if (a.p) a.tier = tierOf(a.p);
    if (sys) sys.touching = new Set(sys.atoms.flatMap((a, i) => (a.p && touching.has(keyOf(a.p)) ? [i] : [])));
    return sys;
  }
  /* Atoms of different lattices in two layers that lie closer than GAP Å. They are not bonded, and nothing in this force field pushes C, N or O apart, so they are only reported. */
  const GAP = 2.9;
  function contacts(rod, tierOf, o, n) {
    const { vec } = o,
      N = Math.abs(o.starts),
      e = unit(add(mul(AXIS, o.repeats), vec, turns(o.out, vec, o.starts))),
      u = unit(o.out),
      R = (len(add(mul(AXIS, o.repeats), vec, turns(o.out, vec, o.starts))) * U) / (2 * Math.PI),
      spot = rod.map(p => {
        const s = p.own,
          q = s ? add(p, add(vec, s.vec, -1), slice(p, s) / (s.w - s.lost)) : p,
          t = (dot(q, e) * U) / R,
          r = R + (s ? tall(p, s) : dot(p, u)) * U;
        return [r * Math.cos(t), r * Math.sin(t), dot(q, n) * U];
      }),
      boxes = new Map(),
      box = p => p.map(x => Math.floor(x / GAP)),
      close = new Set(),
      tier = rod.map(tierOf);
    spot.forEach((p, j) => {
      for (const turn of [-1, 0, 1]) {
        const q = rotate(p, (2 * Math.PI * turn) / N),
          k = box(q).join();
        (boxes.get(k) || boxes.set(k, []).get(k)).push([j, q]);
      }
    });
    rod.forEach((p, i) => {
      const [x, y, z] = box(spot[i]);
      for (const a of [-1, 0, 1])
        for (const b of [-1, 0, 1])
          for (const c of [-1, 0, 1])
            for (const [j, q] of boxes.get([x + a, y + b, z + c].join()) || []) {
              if (tier[j] === tier[i] || nameOf(p.own) === nameOf(rod[j].own) || len(add(q, spot[i], -1)) >= GAP) continue;
              if (fits(p.vec, p, rod[j]) && fits(rod[j].vec, p, rod[j])) continue;
              close.add(keyOf(p));
            }
    });
    return close;
  }
  // Mirror partner of every drawn atom for a mirror line along `out`, or null if the drawing has none.
  function mirror(rod, out, vec) {
    const side = stripeStep(out),
      W = vec ? dot(vec, side) : 0,
      wrap = t => (W ? ((t % W) + W) % W : t);
    const key = (p, t) => dot(p, out) + '/' + wrap(t),
      at = rod.map(p => dot(p, side)),
      map = new Map(rod.map((p, i) => [key(p, at[i]), i]));
    for (const t of at)
      for (const c of [at[0] + t, at[0] + t + W]) {
        const twin = rod.map((p, i) => map.get(key(p, c - at[i])));
        if (twin.every(j => j !== undefined)) return twin;
      }
    return null;
  }

  const rotate = (p, t) => {
    const c = Math.cos(t),
      s = Math.sin(t);
    return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
  };
  // Turn and shift of every repeat. For a sheet two numbers stay free: extra twist (qa, in Å at the neutral fiber) and extra stretch along the axis (qd).
  function motion(sys, qa = 0, qd = 0, qs = 0) {
    if (sys.flat) return flatMotion(sys, qa, qd, qs);
    const turn = [],
      shift = [],
      free = [],
      [[s1, y1], [s2, y2]] = sys.cell,
      norm = Math.hypot(sys.N, sys.h);
    for (const id of sys.ids || ALL) {
      const [k, l] = KL(id),
        f = sys.vec ? (l * sys.N - k * sys.h) / norm : 0;
      free[id] = f;
      turn[id] = (k * s1 + l * s2 + f * qa) / sys.R0;
      shift[id] = k * y1 + l * y2 + f * qd;
    }
    return { turn, shift, free };
  }
  /* The straight version of the same rod or sheet: coordinates [outward, along s, along y] and plain shifts from repeat to repeat.
     Its repeat may stretch along s (qa), shear (qd) and stretch along y (qs), each in Å per 10 Å. Separate stripes keep their distance. It stays flat,
     so it cannot curl, even if its two faces pull differently. */
  function flatten(sys) {
    const S = Object.create(sys);
    S.flat = true;
    S.again = null; // its bonds are those of the ring
    if (sys.dimers) S.closing = CLOSING;
    if (sys.block) S.loose = !sys.bonds.some(b => KL(b.id)[0]); // teeth that do not touch keep their distance
    S.mapped = Float64Array.from([...sys.straight.flat(), 0, 0, 0]);
    if (sys.block && sys.N < 3) {
      // Around the ring a part of one or two teeth meets itself again. Unrolled, its neighbours are repeats of their own.
      const root = new Map(sys.bonds.filter(b => isTip(sys.atoms[b.j].el)).map(b => [b.j, b.i])),
        h = [...root.keys()],
        step = id => flatStep(sys, ...KL(id), 0, 0, 0);
      S.images = [0, 1, -1, 2, -2].map(k => ID(k, 0));
      S.hh = closePairs(
        S,
        h.map(i => sys.straight[i]),
        7,
        (p, id) => [p[0], p[1] + step(id).s, p[2] + step(id).y]
      )
        .filter(([a, b, id]) => id !== HERE || root.get(h[a]) !== root.get(h[b]))
        .map(([a, b, id]) => [h[a], h[b], id, WALLS[sys.atoms[h[a]].el + sys.atoms[h[b]].el]]);
      S.ids = [...new Set([...sys.ids, ...S.images])];
    }
    return S;
  }
  function flatStep(sys, k, l, qa, qd, qs) {
    const [[s1, y1], [s2, y2]] = sys.cell,
      s = k * s1 + l * s2,
      y = k * y1 + l * y2;
    return { s: s + (s * qa + y * qd) / 10, y: y + (y * qs) / 10 };
  }
  function flatMotion(sys, qa, qd, qs) {
    const turn = [],
      shift = [],
      free = [];
    for (const id of sys.ids || ALL) {
      const [k, l] = KL(id),
        a = flatStep(sys, k, l, 0, 0, 0),
        b = flatStep(sys, k, l, qa, qd, qs);
      free[id] = [a.s / 10, a.y / 10];
      turn[id] = b.s / sys.R0;
      shift[id] = b.y;
    }
    return { turn, shift, free };
  }
  function place(sys, p, id) {
    const m = (sys.still ||= motion(sys)),
      q = rotate(p, m.turn[id]);
    q[2] += m.shift[id];
    return q;
  }
  function mapPoint(sys, a) {
    const r = sys.R0 + sys.dR + a.x,
      t = a.s / sys.R0;
    return [r * Math.cos(t), r * Math.sin(t), a.y];
  }

  function morse(b, r) {
    const q = 1 - Math.exp(-b.b * (r - b.r));
    return b.D * q * q;
  }
  // Shift of the rod along the radius that gives the lowest total C-C stretch energy (golden section).
  function bestOffset(sys, bonds = sys.bonds, range = null) {
    const kinds = bonds.map(b => BOND[pairKey(sys.atoms[b.i].own || 'C', sys.atoms[b.j].own || 'C')]);
    const f = d => {
      sys.dR = d;
      const X = sys.atoms.map(a => mapPoint(sys, a));
      let E = 0;
      for (const [q, b] of bonds.entries()) E += morse(kinds[q], len(add(place(sys, X[b.j], b.id), X[b.i], -1)));
      return E;
    };
    // The lower end keeps the innermost atom at least 1 Å away from the ring axis.
    const xs = sys.atoms.map(a => a.x).filter(isFinite),
      w = Math.max(...xs) - Math.min(...xs);
    let a = Math.max(sys.nested ? -2 - w : -2, 1 - sys.R0 - Math.min(...xs)),
      b = Math.max(a, 0) + 4 + (sys.nested ? w : w / 2);
    if (range) [a, b] = [Math.max(range[0], 1 - sys.R0 - Math.min(...xs)), range[1]];
    const g = (Math.sqrt(5) - 1) / 2;
    for (let i = 0; i < 60; i++) {
      const c = b - g * (b - a),
        d = a + g * (b - a);
      if (f(c) < f(d)) b = d;
      else a = c;
    }
    return (a + b) / 2;
  }

  /* Floppy chains, seen in the cross-section. Atoms along the rod count as one place. Ends that hang on to one place only
     are ignored. A link is a place that then holds on to exactly two others, by a single bond each. A single such place
     between firm parts is a bridge. Two or more in a row are a chain that can hinge or flip. facing: places at a transition line right in front of the other
     lattice. They have no room to flip. */
  function chains(atoms, at, facing) {
    const near = at.map((l, i) => {
      const m = new Map();
      if (isTip(atoms[i].el)) return m;
      for (const [j, id] of l)
        if (!isTip(atoms[j].el)) {
          const key = j + ',' + KL(id)[1];
          m.set(key, { j, n: (m.get(key)?.n || 0) + 1 });
        }
      return m;
    });
    for (let again = true; again;) {
      again = false;
      near.forEach((m, i) => {
        if (m.size !== 1) return;
        const { j } = [...m.values()][0];
        m.clear();
        again = true;
        for (const [key, v] of near[j]) if (v.j === i) near[j].delete(key);
      });
    }
    const link = near.map((m, i) => !facing?.has(i) && m.size === 2 && [...m.values()].every(v => v.n === 1)),
      out = new Set();
    near.forEach((m, i) => {
      if (link[i]) for (const { j } of m.values()) if (link[j]) out.add(i).add(j);
    });
    return out;
  }
  // All pairs of points closer than r, as [i, j, repeat of j], each once. The points are sorted into cubes, so that large parts stay quick.
  function closePairs(sys, spots, r, put = (p, id) => place(sys, p, id)) {
    const boxes = new Map(),
      box = p => p.map(x => Math.floor(x / r)),
      out = [];
    sys.still ||= motion(sys);
    sys.images.forEach((id, order) =>
      spots.forEach((p, j) => {
        const q = put(p, id),
          k = box(q).join();
        (boxes.get(k) || boxes.set(k, []).get(k)).push([j, q, id, order]);
      })
    );
    spots.forEach((p, i) => {
      const [x, y, z] = box(p),
        list = [];
      for (let a = x - 1; a <= x + 1; a++)
        for (let b = y - 1; b <= y + 1; b++)
          for (let c = z - 1; c <= z + 1; c++)
            for (const [j, q, id, order] of boxes.get([a, b, c].join()) || [])
              if ((j > i || (j === i && id > HERE)) && len(add(q, p, -1)) < r) list.push([i, j, id, order]);
      list.sort((a, b) => a[1] - b[1] || a[3] - b[3]);
      for (const v of list) out.push(v);
    });
    return out;
  }
  function finish(sys) {
    const { atoms, bonds } = sys,
      at = atoms.map(() => []);
    // Up to here every lattice used the letters of its own crystal. role keeps them.
    for (const a of atoms) {
      a.role = a.el;
      if (a.own && sys.lattices) a.el = inFirst(a.el, layer(a.p, sys.lattices));
    }
    for (const b of bonds) {
      b.par = BOND[pairKey(atoms[b.i].el, atoms[b.j].el)];
      at[b.i].push([b.j, b.id]);
      at[b.j].push([b.i, back(b.id)]);
    }
    sys.chain = chains(atoms, at, sys.facing);
    sys.angles = [];
    sys.carbide = MAT === MATERIALS.SiC;
    for (let s = sys.lattices?.second; s; s = s.next) sys.carbide ||= s.mat === 'SiC';
    at.forEach((l, c) => {
      for (let m = 0; m < l.length; m++)
        for (let n = m + 1; n < l.length; n++) {
          const p = angleOf(atoms[l[m][0]].el, atoms[c].el, atoms[l[n][0]].el, sys.carbide);
          sys.angles.push({ c, a: l[m], b: l[n], k: p[0] * AJ, t0: p[1] * DEG });
        }
    });
    const h = atoms.map((a, i) => (isTip(a.el) ? i : -1)).filter(i => i >= 0);
    sys.hh = [];
    sys.still ||= motion(sys);
    for (const [m, n, id] of closePairs(
      sys,
      h.map(i => atoms[i].pos),
      7
    ))
      if (id !== HERE || at[h[m]][0][0] !== at[h[n]][0][0]) sys.hh.push([h[m], h[n], id, WALLS[atoms[h[m]].el + atoms[h[n]].el]]);
    sys.ids = [...new Set([HERE, ...bonds.flatMap(b => [b.id, back(b.id)]), ...sys.hh.map(v => v[2])])]; // the only steps that the energy needs
    // A sheet carries its twist and axial stretch as two extra coordinates at the end.
    sys.mapped = Float64Array.from([...atoms.flatMap(a => a.pos || mapPoint(sys, a)), ...(sys.vec ? [0, 0] : [])]);
    // Straight rod at the same offset from the ring axis, tangent to the ring.
    sys.straight = atoms.map(a => (a.pos ? null : [sys.R0 + sys.dR + a.x, a.s, a.y]));
    for (const b of bonds)
      if (isTip(atoms[b.j].el)) {
        // undo the bend for these
        const p = atoms[b.j].pos,
          r = Math.hypot(p[0], p[1]),
          t = Math.atan2(p[1], p[0]);
        const q = [r, t * sys.R0, p[2]],
          c = sys.straight[b.i];
        sys.straight[b.j] = add(c, unit(add(q, c, -1)), b.par.r);
      }
    return sys;
  }

  // Written out in plain numbers, because it is called hundreds of times per ring. put() writes atom j of repeat id to T at place o, push() adds f·g to its gradient.
  const T = new Float64Array(9);
  function energy(sys, X, G) {
    G.fill(0);
    let E = 0;
    const n = 3 * sys.atoms.length,
      m = motion(sys, X[n], X[n + 1], X[n + 2]),
      flat = sys.flat,
      co = m.turn.map(Math.cos),
      si = m.turn.map(Math.sin),
      free = !sys.loose && (sys.vec || flat),
      R0 = sys.R0;
    const put = (j, id, o) => {
      if (flat) {
        T[o] = X[3 * j];
        T[o + 1] = X[3 * j + 1] + m.turn[id] * R0;
        T[o + 2] = X[3 * j + 2] + m.shift[id];
        return;
      }
      const c = co[id],
        s = si[id],
        x = X[3 * j],
        y = X[3 * j + 1];
      T[o] = c * x - s * y;
      T[o + 1] = s * x + c * y;
      T[o + 2] = X[3 * j + 2] + m.shift[id];
    };
    const push = (j, id, x, y, z) => {
      if (flat) {
        const k = 3 * j;
        G[k] += x;
        G[k + 1] += y;
        G[k + 2] += z;
        if (free) {
          const [s, t] = m.free[id];
          G[n] += s * y;
          G[n + 1] += t * y;
          G[n + 2] += t * z;
        }
        return;
      }
      const c = co[id],
        s = si[id],
        k = 3 * j;
      G[k] += c * x + s * y;
      G[k + 1] += c * y - s * x;
      G[k + 2] += z;
      if (free && m.free[id]) {
        // separate coils keep their pitch, otherwise they would unwind
        const p = c * X[k] - s * X[k + 1],
          q = s * X[k] + c * X[k + 1];
        G[n] += (m.free[id] * (p * y - q * x)) / R0;
        G[n + 1] += m.free[id] * z;
      }
    };
    for (const { i, j, id, par } of sys.bonds) {
      put(j, id, 0);
      const x = T[0] - X[3 * i],
        y = T[1] - X[3 * i + 1],
        z = T[2] - X[3 * i + 2],
        r = Math.sqrt(x * x + y * y + z * z),
        e = Math.exp(-par.b * (r - par.r));
      E += par.D * (1 - e) ** 2;
      const f = (2 * par.D * par.b * (1 - e) * e) / r;
      push(j, id, f * x, f * y, f * z);
      push(i, HERE, -f * x, -f * y, -f * z);
    }
    for (const t of sys.angles) {
      put(t.a[0], t.a[1], 0);
      put(t.b[0], t.b[1], 3);
      const o = 3 * t.c,
        ax = T[0] - X[o],
        ay = T[1] - X[o + 1],
        az = T[2] - X[o + 2],
        bx = T[3] - X[o],
        by = T[4] - X[o + 1],
        bz = T[5] - X[o + 2];
      const la = Math.sqrt(ax * ax + ay * ay + az * az),
        lb = Math.sqrt(bx * bx + by * by + bz * bz),
        c = Math.max(-1, Math.min(1, (ax * bx + ay * by + az * bz) / la / lb)),
        d = Math.acos(c) - t.t0;
      E += 0.5 * t.k * d * d;
      const f = (-t.k * d) / Math.max(1e-6, Math.sqrt(1 - c * c)),
        u = f / la / lb,
        v = (f * c) / la / la,
        w = (f * c) / lb / lb;
      const gx = bx * u - ax * v,
        gy = by * u - ay * v,
        gz = bz * u - az * v,
        hx = ax * u - bx * w,
        hy = ay * u - by * w,
        hz = az * u - bz * w;
      push(t.a[0], t.a[1], gx, gy, gz);
      push(t.b[0], t.b[1], hx, hy, hz);
      push(t.c, HERE, -gx - hx, -gy - hy, -gz - hz);
    }
    if (sys.rival) E += pressed(sys, X, G);
    for (const [i, j, id, HH] of sys.hh) {
      put(j, id, 0);
      const x = T[0] - X[3 * i],
        y = T[1] - X[3 * i + 1],
        z = T[2] - X[3 * i + 2],
        real = Math.max(Math.sqrt(x * x + y * y + z * z), 1e-3),
        r = Math.max(real, HH.low); // closer than that the push stays as strong as it is there. The formula itself would turn into a pull.
      if (r >= HH.r) continue;
      const q = r / HH.r,
        w = 2.9e5 * Math.exp(-12.5 * q),
        p = 2.25 / q ** 6;
      const slope = (HH.e * (-12.5 * w + (6 * p) / q)) / HH.r,
        f = slope / real;
      E += HH.e * (w - p - HH.zero) + slope * (real - r);
      push(j, id, f * x, f * y, f * z);
      push(i, HERE, -f * x, -f * y, -f * z);
    }
    return E;
  }

  // L-BFGS with a backtracking line search and a step length cap.
  /* Van der Waals energy (12-6 form) with a second ring on the same axis. Its repeat number differs, so the rows of both rings never line up. That is why
     each of its atoms counts as evenly smeared around its circle. rival: [radius, height, number of atoms, size, depth in eV] per circle, sizes: the same size and depth
     for every atom of sys. */
  function pressed(sys, X, G) {
    const STEP = 0.6,
      CUT = 7;
    let E = 0;
    sys.sizes.forEach((own, i) => {
      if (!own) return;
      const [size, deep] = own;
      const o = 3 * i,
        rho = Math.hypot(X[o], X[o + 1]);
      let radial = 0;
      for (const [r, z, count, size2, deep2] of sys.rival) {
        const h = X[o + 2] - z,
          flat2 = (rho - r) ** 2 + h * h;
        if (flat2 > CUT * CUT) continue;
        const s2 = (size + size2) ** 2,
          turn = STEP / r,
          edge = (s2 / (CUT * CUT)) ** 3,
          e = (Math.sqrt(deep * deep2) * count * turn) / (2 * Math.PI);
        for (let k = 0; k * turn < Math.PI; k++) {
          const c = Math.cos(k * turn),
            d2 = Math.max(1, rho * rho + r * r - 2 * rho * r * c + h * h);
          if (d2 > CUT * CUT) break;
          const q = (s2 / d2) ** 3,
            w = k ? 2 * e : e,
            f = (-12 * w * (q * q - q)) / d2; // derivative by distance, divided by the distance
          E += w * (q * q - 2 * q - edge * edge + 2 * edge); // zero at the cutoff
          radial += f * (rho - r * c);
          G[o + 2] += f * h;
        }
      }
      G[o] += (radial * X[o]) / rho;
      G[o + 1] += (radial * X[o + 1]) / rho;
    });
    return E;
  }
  // memory: the steps an earlier call has learned from, to go on where it stopped.
  /* The atoms of a new dimer start about 2.5 Å or more apart, where a bond hardly pulls any more. For the first steps these bonds get a much deeper and wider well of the same stiffness,
     which draws the atoms together. Then the usual bond takes over. So a dimer that ends up open could not hold its atoms. */
  const CLOSING = 400;
  /* A dimer that tears open, or that tears a bond next to it, would leave two open bonds. Its two C keep their H instead. Where these H end up closer than TIGHT, or tear a bond, an O or N takes the empty site between the two C,
     and where that tears as well, the H stay after all. The part is made anew each time, in the same object, and relaxes once more, until all bonds hold.
     sys.apart: 'H' for two C that got their H back, 'O' for those with an O or N between them, 'end' where the H stay although they are close. */
  const MENDS = 10,
    TIGHT = 1.7, // H of different atoms closer than this still clash in the relaxed part. The shortest distance measured in a crystal is about 1.57 Å.
    BENT = 15; // degrees. H bent aside by more may hide a clash.
  function relax(sys, maxIter = 3000, maxMs = 3000, from = sys.mapped, memory = []) {
    const start = Date.now(),
      r = calmDown(sys, maxIter, maxMs, from, memory);
    if (!r.done || !sys.again || !(sys.dimers || sys.filled || sys.apart) || (sys.mends || 0) >= MENDS) return r;
    const { stretch } = measure(sys, r.X),
      // Two C that replace weak O and N have to hold well: more than a quarter of the limit is too much there.
      torn = sys.bonds.filter((b, i) => stretch[i] > (sys.joined ? 0.25 : 1) * b.par.limit),
      weak = new Set(torn.flatMap(b => [b.i, b.j])),
      bad = sys.bonds.filter(b => b.dimer && (torn.includes(b) || weak.has(b.i) || weak.has(b.j))),
      // An O or N is stiff, so it can also tear a bond one atom further on.
      near = new Set([...weak, ...sys.bonds.flatMap(b => (weak.has(b.i) || weak.has(b.j) ? [b.i, b.j] : []))]),
      loose = sys.atoms.filter((a, i) => a.plug && near.has(i)),
      apart = new Map(sys.apart),
      both = (i, j, id) => [[i, j, id].join(), [j, i, back(id)].join()],
      host = new Map(sys.bonds.flatMap(b => (isTip(sys.atoms[b.j].el) ? [[b.j, b.i]] : isTip(sys.atoms[b.i].el) ? [[b.i, b.j]] : []))),
      tight = closeH(sys, r.X, TIGHT, true),
      close = tight.map(([a, b, id]) => both(host.get(a), host.get(b), id)).filter(([k]) => apart.get(k) === 'H'),
      // H next to two joined C that come too close or are bent aside
      squeezed = sys.joined
        ? new Set([...tight.flatMap(([a, b]) => [host.get(a), host.get(b)]), ...tilted(sys, r.X, BENT).map(([j]) => host.get(j))])
        : null,
      burst = [...apart].filter(([k, v]) => v === 'H' && weak.has(+k.split(',')[0])).map(([k]) => both(...k.split(',').map(Number)));
    if (squeezed) for (const b of sys.bonds) if (b.dimer && !bad.includes(b) && (squeezed.has(b.i) || squeezed.has(b.j))) bad.push(b);
    if (!bad.length && !loose.length && !close.length && !burst.length) return r;
    for (const k of [...close, ...burst].flat()) apart.set(k, 'O');
    for (const b of bad) for (const k of both(b.i, b.j, b.id)) apart.set(k, 'H');
    for (const a of loose) for (const k of a.plug) apart.set(k, 'end');
    const { layers, mat } = sys,
      mends = (sys.mends || 0) + 1,
      kept = Math.round([...apart.values()].filter(v => v !== 'O').length / 2), // places where the H stay
      next = sys.again(apart);
    for (const k of Object.keys(sys)) delete sys[k];
    Object.assign(sys, next, { apart, mends, kept, layers, mat });
    return relax(sys, maxIter, Math.max(50, maxMs - (Date.now() - start)));
  }
  function calmDown(sys, maxIter, maxMs, from, memory) {
    if (!sys.closing) return descend(sys, maxIter, maxMs, from, memory);
    const start = Date.now(),
      own = sys.bonds.filter(b => b.dimer).map(b => [b, b.par]);
    for (const [b, par] of own) b.par = { ...par, D: 9 * par.D, b: par.b / 3 };
    const first = descend(sys, Math.min(sys.closing, maxIter), maxMs, from, memory);
    for (const [b, par] of own) b.par = par;
    sys.closing = first.done || !first.iter ? 0 : sys.closing - first.iter;
    if (sys.closing) return { ...first, done: false };
    const left = maxMs - (Date.now() - start),
      then = descend(sys, Math.max(1, maxIter - first.iter), Math.max(left, 50), first.X);
    return { ...then, iter: first.iter + then.iter };
  }
  function descend(sys, maxIter, maxMs, from, memory = []) {
    const start = Date.now();
    let X = from.slice(),
      G = new Float64Array(X.length),
      E = energy(sys, X, G);
    const n = X.length,
      S = memory,
      it = { E0: E };
    const d3 = (a, b) => {
      let t = 0;
      for (let i = 0; i < n; i++) t += a[i] * b[i];
      return t;
    };
    let iter = 0;
    for (; iter < maxIter; iter++) {
      let gm = 0;
      for (const g of G) gm = Math.max(gm, Math.abs(g));
      it.g = gm;
      if (gm < 1e-4 || Date.now() - start > maxMs) break;
      const d = G.slice(),
        al = [];
      for (let m = S.length - 1; m >= 0; m--) {
        const q = S[m];
        al[m] = d3(q.s, d) / q.r;
        for (let i = 0; i < n; i++) d[i] -= al[m] * q.y[i];
      }
      const l = S[S.length - 1],
        sc = l ? l.r / d3(l.y, l.y) : 0.01;
      for (let i = 0; i < n; i++) d[i] *= sc;
      S.forEach((q, m) => {
        const be = d3(q.y, d) / q.r;
        for (let i = 0; i < n; i++) d[i] += (al[m] - be) * q.s[i];
      });
      let gd = d3(G, d);
      if (gd <= 0) {
        S.length = 0;
        d.set(G);
        gd = d3(G, G);
      }
      let big = 0;
      for (const x of d) big = Math.max(big, Math.abs(x));
      let t = Math.min(1, 0.15 / big),
        X2,
        G2 = new Float64Array(n),
        E2;
      for (let b = 0; ; b++) {
        X2 = X.map((x, i) => x - t * d[i]);
        E2 = energy(sys, X2, G2);
        if (E2 <= E - 1e-4 * t * gd || b > 25) break;
        t /= 2;
      }
      if (E2 > E) {
        if (S.length) {
          S.length = 0;
          continue;
        }
        break;
      }
      const s = X2.map((x, i) => x - X[i]),
        y = G2.map((g, i) => g - G[i]),
        r = d3(s, y);
      if (r > 1e-12) {
        S.push({ s, y, r });
        if (S.length > 12) S.shift();
      }
      X = X2;
      G = G2;
      E = E2;
    }
    return { X, E, iter, grad: it.g, done: it.g < 1e-3, memory: S };
  }

  // Bond stretch (fraction) and angle deviation (degrees) for one repeat.
  function measure(sys, X, straight) {
    const m = motion(sys, X[3 * sys.atoms.length], X[3 * sys.atoms.length + 1], X[3 * sys.atoms.length + 2]);
    const img = (j, id) => {
      const p = [X[3 * j], X[3 * j + 1], X[3 * j + 2]];
      if (straight) return [p[0], p[1] + m.turn[id] * sys.R0, p[2] + m.shift[id]];
      const q = rotate(p, m.turn[id]);
      q[2] += m.shift[id];
      return q;
    };
    const stretch = sys.bonds.map(b => len(add(img(b.j, b.id), img(b.i, HERE), -1)) / b.par.r - 1);
    const bend = sys.atoms.map(() => 0);
    let lo = 0,
      hi = 0;
    const off = [];
    for (const t of sys.angles) {
      const o = img(t.c, HERE),
        a = add(img(...t.a), o, -1),
        b = add(img(...t.b), o, -1);
      const d = (Math.acos(Math.max(-1, Math.min(1, dot(a, b) / len(a) / len(b)))) - t.t0) / DEG;
      if (Math.abs(d) > Math.abs(bend[t.c])) bend[t.c] = d;
      off.push(d);
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    return { stretch, bend, lo, hi, off };
  }
  // H and F that the relaxing bends aside by more than most (degrees) from the natural angle of their bond. So a clash can hide although the distances look fine.
  function tilted(sys, X, most) {
    const tips = sys.angles.flatMap(t => [t.a[0], t.b[0]].filter(j => isTip(sys.atoms[j].el)).map(j => [t, j])),
      { off } = measure({ ...sys, bonds: [], angles: tips.map(([t]) => t) }, X),
      far = new Map();
    tips.forEach(([, j], i) => far.set(j, Math.max(far.get(j) || 0, Math.abs(off[i]))));
    return [...far].filter(([, d]) => d > most).sort((a, b) => b[1] - a[1]);
  }
  /* Repeats to draw, as [turn × R0, shift] with a lookup for neighbours. A sheet is endless along its axis,
     so only the part within ±half (Å) is listed. Of a straight version, sys.long is the length to list. */
  function copies(sys, X, half) {
    if (sys.flat) {
      const q = Array.from(X.slice(-3)),
        list = [],
        index = new Map(),
        at = (k, l) => flatStep(sys, k, l, ...q),
        [a, b] = sys.cell.map(v => Math.hypot(...v)),
        far = sys.long + 2 * half,
        K = Math.ceil(far / a) + 1,
        L = sys.vec ? Math.ceil(far / b) + 1 : 0;
      for (let k = -K; k <= K; k++)
        for (let l = -L; l <= L; l++) {
          const { s, y } = at(k, l);
          if (s < -1e-6 || s > sys.long - 1e-6 || (sys.vec && Math.abs(y) > half + 1e-6)) continue;
          index.set(k + ',' + l, list.length);
          list.push({ k, l, s, y });
        }
      return {
        list,
        at,
        find: (c, id) => {
          const [a, b] = KL(id),
            i = index.get(c.k + a + ',' + (c.l + b));
          return i === undefined ? null : { i, turned: false };
        }
      };
    }
    const end = 3 * sys.atoms.length,
      qa = X?.[end] || 0,
      qd = X?.[end + 1] || 0,
      [[s1, y1], [s2, y2]] = sys.cell,
      C = 2 * Math.PI * sys.R0,
      norm = Math.hypot(sys.N, sys.h),
      list = [],
      index = new Map();
    const K = sys.vec ? Math.ceil((C + half * 2) / Math.hypot(s1, y1)) + 1 : sys.N,
      L = sys.vec ? Math.ceil((C + half * 2) / Math.hypot(s2, y2)) + 1 : 0;
    for (let k = sys.vec ? -K : 0; k < K; k++)
      for (let l = -L; l <= L; l++) {
        const s = k * s1 + l * s2,
          y = k * y1 + l * y2;
        if (s < -1e-6 || s > C - 1e-6 || (sys.vec && (y < -half - 1e-6 || y > half - 1e-6))) continue;
        const f = sys.vec ? (l * sys.N - k * sys.h) / norm : 0;
        index.set(k + ',' + l, list.length);
        list.push({ k, l, s: s + f * qa, y: y + f * qd });
      }
    const find = (c, id) => {
      const [a, b] = KL(id),
        k = c.k + a,
        l = c.l + b;
      for (const t of [0, 1, -1]) {
        const i = index.get(k + t * sys.N + ',' + (l + t * sys.h));
        if (i !== undefined) return { i, turned: t !== 0 };
      }
      return null;
    };
    return {
      list,
      find,
      at: (k, l) => {
        const f = sys.vec ? (l * sys.N - k * sys.h) / norm : 0;
        return { s: k * s1 + l * s2 + f * qa, y: k * y1 + l * y2 + f * qd };
      }
    };
  }
  /* How a sheet or rod resists bending. The same cross-section, with every atom treated as carbon and no hydrogen, is
     rolled up in the same direction to a radius of about 300 Å, where bending is gentle. Flat it has no strain at all.
     Returned is the part of the bending energy that sits in stretched bonds. The rest sits in bond angles. */
  /* Neutral fibers of all lattices. Alone, the fiber of a lattice runs through the middle of its atoms, and the lattice would sit where its own bonds are strained least.
     In the common ring all lattices share one offset. moved: how far the fiber is therefore from where it would be alone. Heights in Å along `out`, + is outward. */
  function fibers(sys) {
    const all = {},
      side = sys.atoms.map(a => (a.p && isFinite(a.x) ? layer(a.p, sys.vec)?.index || 0 : null)), // atoms placed afterwards have no x
      dR = sys.dR;
    for (const i of new Set(side.filter(v => v !== null))) {
      const own = sys.atoms.filter((a, n) => side[n] === i),
        bonds = sys.bonds.filter(b => side[b.i] === i && side[b.j] === i);
      let ratio = 1;
      for (let s = sys.vec?.second; s; s = s.next) if (s.index === i) ratio = s.ratio * s.size;
      if (!bonds.length) continue;
      const x = own.reduce((t, a) => t + a.x, 0) / own.length,
        guess = sys.R0 * (ratio - 1) - x,
        wide = Math.max(6, 0.1 * sys.R0),
        moved = bestOffset(sys, bonds, [guess - wide, guess + wide]) - dR;
      all[i] = { moved, height: x + sys.cx + moved };
    }
    sys.dR = dR;
    return all;
  }
  // Closest two atoms of different lattices that are more than four bonds apart: { d, a, b }.
  function nearest(sys, X) {
    const S = sys.vec?.second;
    if (!S) return null;
    const n = sys.atoms.length,
      at = sys.atoms.map(() => []),
      side = sys.atoms.map(a => (a.p ? layer(a.p, sys.vec)?.index || 0 : null));
    for (const b of sys.bonds) {
      const [k, l] = KL(b.id);
      at[b.i].push([b.j, k, l]);
      at[b.j].push([b.i, -k, -l]);
    }
    sys.atoms.forEach((a, i) => {
      if (side[i] === null) side[i] = side[at[i][0][0]];
    });
    if (new Set(side).size < 2) return null;
    const cells = copies(sys, X, 1),
      spots = [];
    const far = 2 + reachOf(sys.vec);
    for (let k = -far; k <= far; k++)
      for (let l = -1; l <= 1; l++) {
        const { s, y } = cells.at(k, l);
        for (let j = 0; j < n; j++) {
          const q = rotate([X[3 * j], X[3 * j + 1], X[3 * j + 2]], s / sys.R0);
          spots.push([q[0], q[1], q[2] + y, j, k, l]);
        }
      }
    let best = { d: 99 };
    for (let i = 0; i < n; i++) {
      let near = null;
      const p = [X[3 * i], X[3 * i + 1], X[3 * i + 2]];
      for (const v of spots) {
        if (side[v[3]] <= side[i]) continue;
        const d = Math.hypot(v[0] - p[0], v[1] - p[1], v[2] - p[2]);
        if (d >= best.d) continue;
        if (!near) {
          near = new Set();
          let edge = [[i, 0, 0]];
          for (let step = 0; step < 5; step++) {
            const next = [];
            for (const o of edge) {
              const key = o.join();
              if (near.has(key)) continue;
              near.add(key);
              for (const [j, k, l] of at[o[0]]) next.push([j, o[1] + k, o[2] + l]);
            }
            edge = next;
          }
        }
        if (!near.has([v[3], v[4], v[5]].join())) best = { d, a: sys.atoms[i].el, b: sys.atoms[v[3]].el };
      }
    }
    return best.d < 99 ? best : null;
  }
  function stretchShare(o, sys) {
    const f = Math.max(1, Math.round(300 / sys.R0)),
      s = makeSystem({ ...o, repeats: o.repeats * f, starts: (o.starts || 0) * f, skeleton: true });
    if (!s) return null; // the rod direction has changed since
    const r = relax(s, 3000, 800);
    s.angles = [];
    return r.done ? energy(s, r.X, new Float64Array(r.X.length)) / r.E : null;
  }
  // Distances in Å between H atoms of different parents that lie closer than r in the relaxed part, or with `pairs` the atoms themselves. For F, r grows with the size of the atoms.
  function closeH(sys, X, r, pairs = false) {
    const m = motion(sys, ...X.slice(3 * sys.atoms.length, 3 * sys.atoms.length + 3)),
      at = i => [X[3 * i], X[3 * i + 1], X[3 * i + 2]];
    return sys.hh
      .map(([a, b, id, wall]) => {
        const q = rotate(at(b), m.turn[id]);
        q[2] += m.shift[id];
        return [len(add(q, at(a), -1)), wall.near, [a, b, id]];
      })
      .filter(([d, near]) => d < r * near)
      .map(v => v[pairs ? 2 : 0]);
  }
  // Relative change of the tube's length along its axis while relaxing.
  function axialStrain(sys, X) {
    const [[, y1], [, y2]] = sys.cell,
      qd = X[3 * sys.atoms.length + 1],
      norm = Math.hypot(sys.N, sys.h);
    return Math.abs(y2) > Math.abs(y1) ? (qd * sys.N) / norm / y2 : (-qd * sys.h) / norm / y1;
  }
  // Rotation of the cross-section about the rod's own axis between the mapped and relaxed ring, in degrees.
  function roll(sys, X) {
    const c = Y => {
      const q = sys.atoms.map((a, i) => (isTip(a.el) ? null : [Math.hypot(Y[3 * i], Y[3 * i + 1]), Y[3 * i + 2]])).filter(Boolean);
      const m = [0, 1].map(d => q.reduce((t, p) => t + p[d], 0) / q.length);
      return q.map(p => [p[0] - m[0], p[1] - m[1]]);
    };
    const a = c(sys.mapped),
      b = c(X);
    let s = 0,
      t = 0;
    a.forEach((p, i) => {
      s += p[0] * b[i][1] - p[1] * b[i][0];
      t += p[0] * b[i][0] + p[1] * b[i][1];
    });
    return Math.atan2(s, t) / DEG;
  }

  // A Morse bond under constant force F = f·Fmax still has an energy barrier. Its survival time is
  // tau = exp(barrier / kT) / attempts per second. survival() returns log10(tau in s), stretchLimit() inverts it.

  const barrier = (b, f) => {
    const w = Math.sqrt(1 - f);
    return b.D * (w - (f / 2) * Math.log((1 + w) / (1 - w)));
  };
  // Attempts per second. nu is the highest vibration frequency of the crystal. A vibration that fast is quantised: it holds more energy than
  // kT when it is cold, which helps the bond over the barrier. The factor sinh(u) / u with u = h nu / 2 kT accounts for that. log10 is returned.
  const H_EV = 4.135668e-15,
    attempts = T => {
      const u = (H_EV * MAT.nu) / (2 * KB * T);
      return Math.log10(MAT.nu) + (u + Math.log((1 - Math.exp(-2 * u)) / (2 * u))) / Math.LN10;
    };
  const lasts = (E, T) => (T <= 0 ? Infinity : E / (KB * T) / Math.LN10 - attempts(T)); // log10 of the time in s for a barrier in eV
  function survival(b, stretch, T, E = 0) {
    // E: barrier from opening(). Without it the bond counts as alone under a constant pull.
    if (stretch >= b.limit) return -Infinity;
    if (E) return lasts(E, T);
    if (stretch <= 0) return lasts(b.D, T);
    const x = Math.exp(-b.b * stretch * b.r),
      f = 4 * x * (1 - x);
    return lasts(barrier(b, Math.min(f, 1 - 1e-12)), T);
  }
  const links = sys => {
    const at = sys.atoms.map(() => []);
    sys.bonds.forEach((b, q) => {
      at[b.i].push([b.j, b.id, q]);
      at[b.j].push([b.i, back(b.id), q]);
    });
    return at;
  };
  /* A piece of the ring around bond q: atoms up to `depth` bonds away, the outermost ones fixed. All forces vanish at the start, because what the
     piece misses from the rest of the ring is replaced by constant forces. Angle terms fade out when one of their bonds opens. */
  function piece(sys, X, q, depth = 7) {
    const cut = sys.bonds[q],
      n3 = 3 * sys.atoms.length,
      [[s1, y1], [s2, y2]] = sys.cell,
      norm = Math.hypot(sys.N, sys.h),
      at = (sys.around ||= links(sys));
    const list = [],
      index = new Map(),
      get = (i, k, l) => {
        const key = i + ',' + k + ',' + l;
        let v = index.get(key);
        if (v === undefined) {
          if (sys.flat) {
            const { s, y } = flatStep(sys, k, l, X[n3], X[n3 + 1], X[n3 + 2]);
            index.set(key, (v = list.push({ i, k, l, p: [X[3 * i], X[3 * i + 1] + s, X[3 * i + 2] + y], nb: null }) - 1));
            return v;
          }
          const f = sys.vec ? (l * sys.N - k * sys.h) / norm : 0,
            p = rotate([X[3 * i], X[3 * i + 1], X[3 * i + 2]], (k * s1 + l * s2 + f * (X[n3] || 0)) / sys.R0);
          p[2] += k * y1 + l * y2 + f * (X[n3 + 1] || 0);
          index.set(key, (v = list.push({ i, k, l, p, nb: null }) - 1));
        }
        return v;
      };
    const bonds = [],
      angles = [],
      seen = new Map(),
      [ck, cl] = KL(cut.id);
    let edge = [get(cut.i, 0, 0), get(cut.j, ck, cl)];
    const [A, B] = edge;
    for (let d = 0; d < depth; d++) {
      const next = [];
      for (const v of edge) {
        const o = list[v];
        if (o.nb) continue;
        o.nb = at[o.i].map(([j, id, b]) => {
          const [a, c] = KL(id),
            w = get(j, o.k + a, o.l + c),
            key = Math.min(v, w) + ',' + Math.max(v, w);
          let e = seen.get(key);
          if (e === undefined) seen.set(key, (e = bonds.push([v, w, sys.bonds[b].par, b]) - 1));
          next.push(w);
          return [w, e];
        });
      }
      edge = next;
    }
    list.forEach((o, v) => {
      const l = o.nb;
      if (l)
        for (let i = 0; i < l.length; i++)
          for (let j = i + 1; j < l.length; j++) {
            const p = angleOf(sys.atoms[list[l[i][0]].i].el, sys.atoms[o.i].el, sys.atoms[list[l[j][0]].i].el, sys.carbide);
            angles.push([v, l[i][0], l[j][0], l[i][1], l[j][1], p[0] * AJ, p[1] * DEG]);
          }
    });
    const n = 3 * list.length,
      c = {
        bonds,
        angles,
        free: list.map(o => !!o.nb),
        kind: list.map(o => sys.atoms[o.i].el),
        main: seen.get(A < B ? A + ',' + B : B + ',' + A),
        rival: sys.rival, // the ring that presses on this one
        sizes: sys.rival && list.map(o => (o.nb ? sys.sizes[o.i] : null)),
        start: Float64Array.from(list.flatMap(o => o.p)),
        hold: new Float64Array(n),
        S: new Float64Array(bonds.length),
        dS: new Float64Array(bonds.length),
        len: new Float64Array(bonds.length),
        dE: new Float64Array(bonds.length)
      };
    // H atoms repel each other, except two on the same atom.
    const hs = list.map((o, v) => (isTip(c.kind[v]) ? v : -1)).filter(v => v >= 0),
      host = new Map();
    for (const [v, w] of bonds) {
      if (isTip(c.kind[v])) host.set(v, w);
      if (isTip(c.kind[w])) host.set(w, v);
    }
    c.hh = [];
    hs.forEach((v, i) => {
      for (const w of hs.slice(i + 1))
        if ((c.free[v] || c.free[w]) && host.get(v) !== host.get(w) && len(add(list[v].p, list[w].p, -1)) < 5)
          c.hh.push([v, w, WALLS[c.kind[v] + c.kind[w]]]);
    });
    const G = new Float64Array(n);
    c.zero = 0;
    c.zero = pieceEnergy(c, c.start, G);
    c.hold.set(G);
    return c;
  }
  // Energy of a piece, relative to the start. want, stiff: the main bond is pulled to the length `want` (not part of the energy).
  function pieceEnergy(c, X, G, want = 0, stiff = 0) {
    const { bonds, angles, S, dS, len: R, dE, hold, start } = c,
      n = X.length;
    let E = -c.zero;
    for (let i = 0; i < n; i++) {
      G[i] = -hold[i];
      E -= hold[i] * (X[i] - start[i]);
    }
    for (let q = 0; q < bonds.length; q++) {
      const [i, j, b] = bonds[q],
        x = X[3 * j] - X[3 * i],
        y = X[3 * j + 1] - X[3 * i + 1],
        z = X[3 * j + 2] - X[3 * i + 2],
        r = Math.sqrt(x * x + y * y + z * z),
        e = Math.exp(-b.b * (r - b.r));
      R[q] = r;
      E += b.D * (1 - e) ** 2;
      dE[q] = 2 * b.D * b.b * (1 - e) * e;
      if (e < 1) {
        S[q] = 2 * e - e * e;
        dS[q] = -b.b * (2 * e - 2 * e * e);
      } else {
        S[q] = 1;
        dS[q] = 0;
      }
    }
    if (stiff) dE[c.main] += stiff * (R[c.main] - want);
    for (const [o, a, b, p, q, k, t0] of angles) {
      const s = S[p] * S[q];
      if (s < 1e-6) continue;
      const ax = X[3 * a] - X[3 * o],
        ay = X[3 * a + 1] - X[3 * o + 1],
        az = X[3 * a + 2] - X[3 * o + 2],
        bx = X[3 * b] - X[3 * o],
        by = X[3 * b + 1] - X[3 * o + 1],
        bz = X[3 * b + 2] - X[3 * o + 2],
        la = R[p],
        lb = R[q];
      const cs = Math.max(-0.99999, Math.min(0.99999, (ax * bx + ay * by + az * bz) / la / lb)),
        d = Math.acos(cs) - t0,
        e = 0.5 * k * d * d;
      E += e * s;
      dE[p] += e * dS[p] * S[q];
      dE[q] += e * dS[q] * S[p];
      const f = (-k * d * s) / Math.sqrt(1 - cs * cs),
        u = f / la / lb,
        v = (f * cs) / la / la,
        w = (f * cs) / lb / lb,
        g0 = bx * u - ax * v,
        g1 = by * u - ay * v,
        g2 = bz * u - az * v,
        h0 = ax * u - bx * w,
        h1 = ay * u - by * w,
        h2 = az * u - bz * w;
      G[3 * a] += g0;
      G[3 * a + 1] += g1;
      G[3 * a + 2] += g2;
      G[3 * b] += h0;
      G[3 * b + 1] += h1;
      G[3 * b + 2] += h2;
      G[3 * o] -= g0 + h0;
      G[3 * o + 1] -= g1 + h1;
      G[3 * o + 2] -= g2 + h2;
    }
    if (c.rival) E += pressed(c, X, G);
    for (const [i, j, HH] of c.hh) {
      const x = X[3 * j] - X[3 * i],
        y = X[3 * j + 1] - X[3 * i + 1],
        z = X[3 * j + 2] - X[3 * i + 2],
        real = Math.max(Math.sqrt(x * x + y * y + z * z), 1e-3),
        r = Math.max(real, HH.low);
      if (r >= HH.r) continue;
      const q = r / HH.r,
        w = 2.9e5 * Math.exp(-12.5 * q),
        p = 2.25 / q ** 6;
      const slope = (HH.e * (-12.5 * w + (6 * p) / q)) / HH.r,
        f = slope / real;
      E += HH.e * (w - p - HH.zero) + slope * (real - r);
      G[3 * j] += f * x;
      G[3 * j + 1] += f * y;
      G[3 * j + 2] += f * z;
      G[3 * i] -= f * x;
      G[3 * i + 1] -= f * y;
      G[3 * i + 2] -= f * z;
    }
    for (let q = 0; q < bonds.length; q++) {
      const [i, j] = bonds[q],
        f = dE[q] / R[q];
      for (let d = 0; d < 3; d++) {
        const v = f * (X[3 * j + d] - X[3 * i + d]);
        G[3 * j + d] += v;
        G[3 * i + d] -= v;
      }
    }
    return E;
  }
  // FIRE: moves along like a ball that is stopped whenever it goes uphill.
  function settle(c, X, want, stiff, tol, max) {
    const n = X.length,
      V = new Float64Array(n),
      G = new Float64Array(n);
    let dt = 0.03,
      a = 0.1,
      good = 0,
      E = 0;
    X = X.slice();
    for (let it = 0; it < max; it++) {
      E = pieceEnergy(c, X, G, want, stiff);
      let gm = 0,
        p = 0,
        vv = 0,
        gg = 0;
      for (let i = 0; i < n; i++) {
        if (!c.free[(i / 3) | 0]) G[i] = 0;
        const g = G[i];
        gm = Math.max(gm, Math.abs(g));
        p -= g * V[i];
        vv += V[i] * V[i];
        gg += g * g;
      }
      if (gm < tol) break;
      if (p > 0) {
        if (++good > 5) {
          dt = Math.min(dt * 1.1, 0.12);
          a *= 0.99;
        }
      } else {
        V.fill(0);
        dt *= 0.5;
        a = 0.1;
        good = 0;
        vv = 0;
      }
      const s = Math.sqrt(vv / (gg || 1));
      for (let i = 0; i < n; i++) {
        V[i] = (1 - a) * V[i] - a * s * G[i] - dt * G[i];
        X[i] += Math.max(-0.1, Math.min(0.1, dt * V[i]));
      }
    }
    return { X, E };
  }
  /* Open bond q step by step while its surroundings follow. Returns the way as [stretch, energy in eV, force of the bond in eV/Å, pull of the surroundings] and the barrier.
     The bond breaks where its surroundings start to pull harder than it holds: the energy has a summit there, and its height is the barrier. Without such a summit up to four
     times the natural length, the bond is always pulled closed again, and the barrier is infinite. Stops early once the energy is above `enough`. upTo: go at least this far, for the diagram. */
  const FARTHEST = 3;
  function* openingSteps(sys, X, q, upTo = 0, enough = Infinity, step = 0.06) {
    const c = piece(sys, X, q),
      b = sys.bonds[q].par,
      s0 = c.len[c.main] / b.r - 1,
      way = [],
      G = new Float64Array(c.start.length);
    let Y = c.start,
      high = 0,
      top = Infinity,
      summit = null;
    const note = E => {
      const s = c.len[c.main] / b.r - 1,
        x = Math.exp(-b.b * b.r * s),
        f = 2 * b.D * b.b * x * (1 - x);
      way.push([s, E, f]);
      return s;
    };
    note(0);
    if (s0 >= b.limit) {
      top = 0;
      summit = s0;
    }
    for (let s = s0 + step; s <= Math.max(FARTHEST, upTo) && (s < upTo + 1e-9 || summit === null); s += step) {
      const o = settle(c, Y, (1 + s) * b.r, 200, 5e-3, 1200),
        E = pieceEnergy(c, o.X, G);
      Y = o.X; // the pull is what is left when the energy slope is taken off the force of the bond
      const u = [0, 1, 2].map(d => {
          const [i, j] = c.bonds[c.main];
          return (Y[3 * j + d] - Y[3 * i + d]) / c.len[c.main];
        }),
        [i, j] = c.bonds[c.main];
      note(E);
      const w = way[way.length - 1],
        slope = [0, 1, 2].reduce((t, d) => t + (u[d] * (G[3 * j + d] - G[3 * i + d])) / 2, 0);
      w.push(w[2] - slope);
      if (summit === null && (slope < -0.01 || E < high - 0.002)) {
        top = high;
        summit = way.reduce((a, p) => (p[1] > a[1] ? p : a))[0];
      }
      high = Math.max(high, E);
      if (summit === null && high > enough) {
        top = high;
        break;
      }
      yield;
    }
    way[0].push(way[0][2]);
    return { way, top, summit, atoms: c.free.length };
  }
  /* The neighbours of atom i besides H, if it can come loose. Left out are atoms inside, which have four, and crystal atoms held by three of them and an H.
     In the ten cases checked those are among the most firmly held. Radicals, with an open bond in place of the H, stay in. With dimers they all stay in, since the strained bond of a dimer gives way more easily. */
  function looseEnds(sys, i) {
    const at = (sys.around ||= links(sys))[i],
      heavy = at.filter(([j]) => !isTip(sys.atoms[j].el)),
      el = sys.atoms[i].el;
    return isTip(el) ||
      heavy.length > 3 ||
      !heavy.length ||
      ((el === 'C' || (MAT.pair && el === sys.atoms[i].own)) && heavy.length === 3 && at.length > 3 && !sys.dimers)
      ? null
      : heavy;
  }
  /* Pull atom i out of the surface, away from all its neighbours, while everything around it settles. H on the atom goes along. Gives the largest energy on the way in eV,
     or null for atoms that looseEnds leaves out. Stops early once the energy is above `enough`. */
  function* pullingSteps(sys, X, i, enough = Infinity, far = 3.2, step = 0.2) {
    const heavy = looseEnds(sys, i);
    if (!heavy) return null;
    const q = heavy[0][2],
      c = piece(sys, X, q, 4),
      [a, b] = c.bonds[c.main],
      me = sys.bonds[q].i === i ? a : b,
      near = [],
      own = [me],
      G = new Float64Array(c.start.length);
    let Y = c.start.slice(),
      top = 0;
    for (const [v, w] of c.bonds) {
      const o = v === me ? w : w === me ? v : -1;
      if (o >= 0) (isTip(c.kind[o]) ? own : near).push(o);
    }
    const away = [0, 1, 2].map(
        d => -near.reduce((t, o) => t + (Y[3 * o + d] - Y[3 * me + d]) / Math.hypot(...[0, 1, 2].map(e => Y[3 * o + e] - Y[3 * me + e])), 0)
      ),
      l = Math.hypot(...away) || 1;
    c.free[me] = false;
    for (let s = step; s < far + 1e-9; s += step) {
      for (const o of own) for (let d = 0; d < 3; d++) Y[3 * o + d] += (step * away[d]) / l;
      Y = settle(c, Y, 0, 0, 1e-2, 400).X;
      top = Math.max(top, pieceEnergy(c, Y, G));
      if (top > enough) break;
      yield;
    }
    return top;
  }
  // The page takes these steps in small portions, so that it never freezes. opening() does all of them at once.
  const opening = (...o) => {
    const g = openingSteps(...o);
    for (;;) {
      const s = g.next();
      if (s.done) return s.value;
    }
  };
  // Survival range when bond energy and stiffness are each off by 10 % and the attempt rate by a factor of 10.
  function survivalRange(b, stretch, T, E = 0) {
    if (E) return [lasts(0.9 * E, T) - 1, lasts(1.1 * E, T) + 1];
    const v = [];
    for (const d of [0.9, 1.1])
      for (const k of [0.9, 1.1]) {
        const c = { r: b.r, D: b.D * d, b: b.b * Math.sqrt(k / d) };
        c.limit = Math.LN2 / c.b / c.r;
        const l = survival(c, stretch, T);
        v.push(l - 1, l + 1);
      }
    return [Math.min(...v), Math.max(...v)];
  }
  function stretchLimit(b, T, logTau) {
    if (T <= 0) return b.limit;
    let lo = 0,
      hi = b.limit;
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      if (survival(b, m, T) > logTau) lo = m;
      else hi = m;
    }
    return lo;
  }
  return {
    get BOND() {
      return BOND;
    },
    get U() {
      return U;
    },
    material,
    MATERIALS,
    DIRS,
    use,
    get OUT() {
      return DIR.out;
    },
    get AXIS() {
      return AXIS;
    },
    RODS,
    sublattice,
    stripeStep,
    stripe,
    columns,
    clean,
    single,
    withSecond,
    homeIn: reduce2,
    turns,
    alongFor,
    inSecond,
    layer,
    tall,
    inFirst,
    given,
    homeAt,
    inPlace,
    asDrawnAt,
    isTip,
    WALLS,
    TOUCH,
    TIP,
    TIGHT,
    BENT,
    tilted,
    home,
    around,
    turnAt,
    drift,
    neighbours,
    reduce,
    survivalRange,
    KB,
    lasts,
    attempts,
    piece,
    pieceEnergy,
    settle,
    nearest,
    fibers,
    opening,
    openingSteps,
    pullingSteps,
    looseEnds,
    buildRod,
    makeSystem: o => remade(makeSystem, o),
    makeStack: o => remade(makeStack, o),
    back,
    REACH,
    flatten,
    relax,
    energy,
    measure,
    copies,
    stretchShare,
    closeH,
    axialStrain,
    roll,
    survival,
    stretchLimit,
    rotate
  };
})();
if (typeof module !== 'undefined') module.exports = Model;
