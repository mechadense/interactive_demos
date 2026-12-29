'use strict';
/* All examples as pictures, sorted by what the part is. The pictures lie in pictures/examples and are made with workshop/thumbs.js. */
{
  const BEARINGS = ['shaft', 'housing', 'journal', 'sleeve', 'round', 'ribs'];
  const kinds = [
    ['Gears with a hub', e => e[12]],
    ['Gears with nested lattices', e => e[2] === 'steps'],
    ['Rings with teeth inward', e => e[11]],
    ['Plain rings', e => e[2] === 'rod'],
    ['Screw threads', e => Math.abs(e[4]) === 1],
    ['Gears', () => true]
  ];
  const kindOf = (k, e) =>
    e[8]
      ? 'Moving pairs'
      : e[9]?.crystals
        ? 'Different crystals in one gear'
        : BEARINGS.includes(k)
          ? 'Slide bearings and round racks'
          : kinds.find(([, is]) => is(e))[0];
  const RODS = ['110', '100', '111'];
  const ORDER = [
    'Gears',
    'Gears with a hub',
    'Gears with nested lattices',
    'Different crystals in one gear',
    'Moving pairs',
    'Screw threads',
    'Rings with teeth inward',
    'Slide bearings and round racks',
    'Plain rings'
  ];
  const box = document.body.appendChild(document.createElement('dialog'));
  box.id = 'gallery';
  box.setAttribute('aria-label', 'Examples');
  let rod = '';

  function fill() {
    const all = RODS.filter(d => !rod || d === rod).flatMap(d =>
      Object.entries(EXAMPLES[d]).map(([k, e]) => ({ d, k, e, kind: kindOf(k, e) }))
    );
    const card = ({ d, k, e }) =>
      `<button data-example="${d}:${k}"><img src="pictures/examples/${d}-${k}.webp" alt="" width="150" height="150" loading="lazy"><b>${e[0]}</b><small><span>rod ${DIRNAME[d]}</span>${e[2] === 'rod' ? '' : ` <span>${e[11] ? 'inward' : 'outward'} ${miller(facingOf(e, d))}</span>`}</small></button>`;
    box.querySelector('div').innerHTML = ORDER.map(t => [t, all.filter(o => o.kind === t)])
      .filter(([, l]) => l.length)
      .map(([t, l]) => `<h3>${t}</h3><section>${l.map(card).join('')}</section>`)
      .join('');
    for (const b of box.querySelectorAll('[data-rod]')) b.setAttribute('aria-pressed', b.dataset.rod === rod);
  }
  box.innerHTML =
    `<header><h2>Examples</h2><button data-close>Close</button><span role="group" aria-label="Rod along"><span>Rod along</span><button data-rod="">all</button>` +
    RODS.map(d => `<button data-rod="${d}">${DIRNAME[d]}</button>`).join('') +
    `</span></header><p>Colours show the elements: H white, C grey, N blue, O red, S yellow. In the gears made of two crystals, Si and Ge have colours of their own.</p><div></div>`;
  $('browse').onclick = () => {
    fill();
    box.showModal();
  };
  box.onclick = ({ target }) => {
    const b = target.closest('button');
    if (target === box || (b && 'close' in b.dataset)) return box.close();
    if (b?.dataset.rod !== undefined) {
      rod = b.dataset.rod;
      fill();
      box.scrollTop = 0;
    } else if (b) {
      box.close();
      openExample(...b.dataset.example.split(':'));
    }
  };
}
