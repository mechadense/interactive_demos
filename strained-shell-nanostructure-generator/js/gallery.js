'use strict';
/* All examples as pictures, sorted by what the part is. The pictures lie in pictures/examples and are made with workshop/thumbs.js. */
{
  const BEARINGS = ['shaft', 'housing', 'journal', 'sleeve', 'round', 'ribs'];
  const kinds = [
    ['Gears', (e, k) => ['crown', 'lantern'].includes(k)],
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
          : kinds.find(([, is]) => is(e, k))[0];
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
  let rod = '',
    own = false; // the user's models instead of the examples

  /* The user's own models. They lie in the storage of this browser only, so they can vanish at any time. Where a page may not store anything, they last until it is closed. */
  const KEY = 'ssdsg-my-drawings',
    esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  let loose = null; // the list where nothing can be stored
  function mine() {
    if (loose) return loose;
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch {
      return (loose = []);
    }
  }
  // The open gallery covers the usual messages, so it has a line of its own.
  const say = t => (box.open ? (($('mineSays').hidden = false), ($('mineSays').textContent = t)) : toast(t));
  function store(list) {
    if (loose) return ((loose = list), true);
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      return true;
    } catch {
      say('No space left in the browser. Download your models, then delete some.');
      return false;
    }
  }
  const about = o =>
    `<span>rod ${DIRNAME[o.rod]}</span>${o.ring === 'rod' ? '' : ` <span>${o.inward ? 'inward' : 'outward'} ${miller(family(o.out))}</span>`}`;
  function ownHtml() {
    const all = mine(),
      list = all.map((e, i) => ({ ...e, i })).filter(e => !rod || String(e.drawing.rod) === rod);
    return (
      `<div id="fleeting" role="note"><b>These can vanish at any time.</b> ${
        loose
          ? 'This browser does not let the page store anything, so they are gone as soon as you close or reload it.'
          : 'They are stored only in this browser on this device. They are gone if you clear the browser data, and some browsers delete them on their own after a while.'
      } To keep them, download them. You can upload the file again.</div><p id="mineTools"><button data-keep>Put the present model in</button><button data-all ${all.length ? '' : 'disabled'}>Download all (JSON)</button><button data-more>Upload (JSON)</button></p><p id="mineSays" role="status" hidden></p>` +
      (list.length
        ? `<section>${list
            .map(
              e =>
                `<div class="own"><button data-own="${e.i}" aria-label="Open ${esc(e.name)}">${e.picture ? `<img src="${e.picture}" alt="" width="150" height="150">` : '<i>no picture</i>'}<small>${about(e.drawing)}</small></button><input data-name="${e.i}" value="${esc(e.name)}" maxlength="80" aria-label="Name"><button data-drop="${e.i}">Delete</button></div>`
            )
            .join('')}</section>`
        : `<p>${all.length ? 'None along this direction.' : 'Nothing here yet.'}</p>`)
    );
  }
  function keep() {
    if (!sites.size) return toast('Draw something first.');
    const list = mine(),
      view = $('relaxedFig').hidden ? 'flat' : 'relaxed',
      numbers = list.map(e => +(e.name.match(/^Model (\d+)$/)?.[1] || 0));
    let picture = '';
    if (sys && scenes[view]) {
      paint(view);
      picture = pictureOf($(view), $(view + 'GL'), 240).toDataURL('image/jpeg', 0.8);
    }
    const name = `Model ${Math.max(0, ...numbers) + 1}`;
    if (!store([...list, { name, picture, drawing: Design.pack(designNow()) }])) return;
    if (box.open) fill();
    say(`Put in My models as "${name}", only in this browser.`);
  }
  $('views').addEventListener('click', e => e.target.closest('[data-keep]') && keep());
  const upload = document.body.appendChild(document.createElement('input'));
  upload.type = 'file';
  upload.id = 'mineFile';
  upload.accept = '.json,.txt,application/json,text/plain';
  upload.hidden = true;
  upload.multiple = true;
  upload.onchange = async () => {
    const texts = await Promise.all([...upload.files].map(f => f.text()));
    upload.value = '';
    const list = mine(),
      same = e => JSON.stringify([e.name, e.drawing]),
      known = new Set(list.map(same));
    let added = 0,
      twice = 0,
      bad = 0,
      newer = 0;
    for (const t of texts) {
      let o;
      try {
        o = Design.readMany(t);
      } catch {
        bad++;
        continue;
      }
      bad += o.bad;
      newer += o.newer;
      for (const e of o.list) {
        e.name ||= `Model ${list.length + 1}`;
        if (known.has(same(e))) {
          twice++;
          continue;
        }
        known.add(same(e));
        list.push(e);
        added++;
      }
    }
    if (added && !store(list)) return;
    fill();
    say(
      `${added} added${twice ? `, ${twice} already there` : ''}${newer ? `, ${newer} made for a newer version of this tool` : ''}${bad ? `, ${bad} not readable` : ''}.`
    );
  };

  function fill() {
    box.querySelector('h2').textContent = own ? 'My models' : 'Examples';
    box.setAttribute('aria-label', own ? 'My models' : 'Examples');
    for (const b of box.querySelectorAll('[data-rod]')) b.setAttribute('aria-pressed', b.dataset.rod === rod);
    if (own) return void (box.querySelector('div').innerHTML = ownHtml());
    const all = RODS.filter(d => !rod || d === rod).flatMap(d =>
      Object.entries(EXAMPLES[d]).map(([k, e]) => ({ d, k, e, kind: kindOf(k, e) }))
    );
    const card = ({ d, k, e }) =>
      `<button data-example="${d}:${k}"><img src="pictures/examples/${d}-${k}.webp" alt="" width="150" height="150" loading="lazy"><b>${e[0]}</b><small><span>rod ${DIRNAME[d]}</span>${e[2] === 'rod' ? '' : ` <span>${e[11] ? 'inward' : 'outward'} ${miller(facingOf(e, d))}</span>`}</small></button>`;
    box.querySelector('div').innerHTML =
      '<p class="soft">Colours show the elements: H white, C grey, N blue, O red, S yellow. In the gears made of two crystals, Si and Ge have colours of their own.</p>' +
      ORDER.map(t => [t, all.filter(o => o.kind === t)])
        .filter(([, l]) => l.length)
        .map(([t, l]) => `<h3>${t}</h3><section>${l.map(card).join('')}</section>`)
        .join('');
  }
  box.innerHTML =
    `<header><h2>Examples</h2><button data-close>Close</button><span role="group" aria-label="Rod along"><span>Rod along</span><button data-rod="">all</button>` +
    RODS.map(d => `<button data-rod="${d}">${DIRNAME[d]}</button>`).join('') +
    `</span></header><div></div>`;
  for (const [id, mine] of [
    ['browse', false],
    ['models', true]
  ])
    $(id).onclick = () => {
      own = mine;
      fill();
      box.showModal();
      box.scrollTop = 0;
    };
  box.onchange = ({ target }) => {
    if (target.dataset.name === undefined) return;
    const list = mine();
    list[target.dataset.name].name = target.value.trim() || 'Without a name';
    store(list);
  };
  box.onclick = ({ target }) => {
    const b = target.closest('button'),
      has = k => b && k in b.dataset;
    if (has('all')) return void saveText('my-models.json', new Blob([Design.writeMany(mine())], { type: 'application/json' }));
    if (has('keep')) return keep();
    if (has('more')) return upload.click();
    if (has('drop')) {
      if (b.textContent === 'Delete') return void (b.textContent = 'Delete for good?');
      store(mine().filter((_, i) => i !== +b.dataset.drop));
      return fill();
    }
    if (has('own')) {
      box.close();
      return showDesign(Design.unpack(mine()[b.dataset.own].drawing));
    }
    if (target === box || (b && 'close' in b.dataset)) return box.close();
    if (b?.dataset.rod !== undefined) {
      rod = b.dataset.rod;
      fill();
      box.scrollTop = 0;
    } else if (has('example')) {
      box.close();
      openExample(...b.dataset.example.split(':'));
    }
  };
}
