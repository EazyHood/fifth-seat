/* Offline integration tests. The UI scripts receive real DOM events and a local origin.
   Layout, focus, file dialogs and printing still need a browser. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { JSDOM, VirtualConsole } = require('jsdom');

const read = (file) => fs.readFileSync(path.join(__dirname, 'docs', file), 'utf8');
function openDesk(t, stored = null) {
  const errors = [];
  const vc = new VirtualConsole().on('jsdomError', (e) => errors.push(e.message));
  const dom = new JSDOM(read('index.html'), {
    url: 'https://example.invalid/desk/',
    runScripts: 'outside-only',
    virtualConsole: vc,
  });
  const w = dom.window;
  const q = (sel) => w.document.querySelector(sel);
  t.after(() => {
    w.close();
    assert.deepEqual(errors, []);
  });
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  if (!w.HTMLDialogElement.prototype.showModal) {
    w.HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    w.HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
  }
  if (stored) w.localStorage.setItem('fifth-seat:coach:1', stored);
  for (const s of w.document.querySelectorAll('script[src]')) {
    const name = s.getAttribute('src').split('?')[0];
    w.eval(read(name));
  }
  const store = () => w.localStorage.getItem('fifth-seat:coach:1');
  const play = (op, argument) => {
    const key = argument == null ? '' : '[data-n="' + argument + '"]';
    const node = q('button[data-do="' + op + '"]' + key);
    assert.ok(node && !node.disabled, 'Missing control ' + op + ' ' + argument);
    node.click();
    assert.equal(errors.length, 0, errors[0]);
    assert.equal(q('#notice').classList.contains('alert'), false, q('#notice').textContent);
  };
  const type = (selector, term) => {
    const input = q(selector);
    input.value = term;
    input.dispatchEvent(new w.Event('input', { bubbles: true }));
    assert.equal(errors.length, 0, errors[0]);
  };
  return { w, q, play, type, store };
}

test('every local script and style uses its actual revision', (t) => {
  const { w } = openDesk(t);
  for (const tag of w.document.querySelectorAll('script[src],link[rel=stylesheet]')) {
    const u = new URL(tag.src || tag.href);
    const data = read(path.basename(u.pathname));
    assert.equal(
      u.searchParams.get('v'),
      crypto.createHash('sha256').update(data).digest('hex').slice(0, 10),
    );
  }
});

test('pool search, edit and reload keep the revised drill and no unrelated rows', (t) => {
  const { play, type, q, store } = openDesk(t);
  play('page', 'pool');
  assert.equal(q('h1').textContent, 'Champion pools');
  type('#poolFind', 'KiTE');
  assert.equal(q('#poolbody').querySelectorAll('.poolline').length, 1);
  const selector = 'button[aria-label="Kite Harbor Support"]';
  assert.equal(q(selector).getAttribute('aria-pressed'), 'false');
  q(selector).click();
  assert.equal(q('#poolFind').value, 'KiTE');
  assert.equal(q(selector).getAttribute('aria-pressed'), 'true');
  type('#poolFind', 'No such name');
  assert.match(q('#poolbody').textContent, /No matching/);
  const after = openDesk(t, store());
  after.play('page', 'pool');
  assert.equal(after.q(selector).getAttribute('aria-pressed'), 'true');
});

test('a drill flips a single veto and a pair still breaks the plan', (t) => {
  const { play, q } = openDesk(t);
  play('compare');
  play('previewFrom', 'Reed');
  play('stress');
  play('take', 'Cairn');
  assert.match(q('#card').textContent, /9\/10 seats fit/);
  play('clear');
  play('drills');
  assert.match(q('#card').textContent, /9 possible drills/);
  q('[aria-label="Rehearse Kite at Harbor Support"]').click();
  play('stress');
  play('take', 'Cairn');
  assert.match(q('#card').textContent, /10\/10 seats fit/);
  play('take', 'Vale');
  assert.match(q('#card').textContent, /9\/10 seats fit/);
  play('clear');
  play('undo');
  play('stress');
  play('take', 'Cairn');
  assert.match(q('#card').textContent, /9\/10 seats fit/);
});

function tied(t) {
  const desk = openDesk(t);
  const { play, q } = desk;
  play('focus', 'Reed');
  play('lock');
  play('won', '0');
  assert.equal(q('#next-first').value, '1');
  q('#next-blue').value = '0';
  play('next');
  return desk;
}

test('case-insensitive draft search disables a missing pick and then recovers', (t) => {
  const { type, q, play, store } = tied(t);
  type('#needle', 'kITe');
  assert.match(q('#lock').textContent, /Ban Kite/);
  type('#needle', 'zzzzz');
  assert.ok(q('#lock').disabled);
  type('#needle', 'vAlE');
  assert.equal(q('#lock').disabled, false);
  assert.match(q('#lock').textContent, /Ban Vale/);
  play('lock');
  const last = JSON.parse(store()).book.games.at(-1);
  assert.deepEqual([last.blue, last.first, ...last.moves], [0, 1, 'Vale']);
});

test('twenty real UI moves, two reloads, rewind and undo to the completed series', (t) => {
  let desk = tied(t);
  const names =
    'Acre Wisp Dawn Brass Crane Jet Iris Vale Cairn Knot Fjord Coral Kite Grove Elmwood Glass Orchid Vane Merit Lime'.split(
      ' ',
    );
  names.forEach((name, i) => {
    if (i === 9) desk = openDesk(t, desk.store());
    desk.play('focus', name);
    desk.play('lock');
  });
  desk.play('won', '0');
  const { play, q, store } = openDesk(t, desk.store());
  assert.match(q('main').textContent, /wins 3–2/);
  assert.match(q('main').textContent, /50 retired/);
  play('page', 'log');
  play('fork', '4-0');
  play('acceptFork', '4-0');
  assert.equal(q('h1').textContent, 'First bans');
  play('undo');
  assert.match(q('main').textContent, /wins 3–2/);
  assert.deepEqual(JSON.parse(store()).book.games.at(-1).moves, names);
});

test('a bad pasted table stays editable and leaves the rehearsal intact', (t) => {
  const { play, q, type, store } = openDesk(t);
  const original = store();
  play('page', 'pool');
  play('csv');
  const csv = q('#table').value;
  type('#table', csv + '\nkItE,J,M');
  play('applyTable');
  assert.match(q('#invalid').textContent, /already listed/);
  assert.ok(q('#card').open);
  assert.equal(store(), original);
  type('#table', csv.replaceAll(',', '\t') + '\nNorthstar\tj\tmb');
  play('applyTable');
  assert.deepEqual(JSON.parse(store()).book.pool.at(-1), ['Northstar', 'J', 'MB']);
});

test('the briefing records temporary bans. Saved lines retain only locked moves', (t) => {
  const { play, w, q, store } = openDesk(t);
  play('focus', 'Reed');
  play('stress');
  play('take', 'Cairn');
  play('close');
  let brief = '';
  w.print = () => {
    brief = q('.sheet').textContent;
  };
  play('export');
  play('print');
  assert.match(brief, /if Reed is picked/);
  assert.match(brief, /Test bans · Cairn · 9\/10 distinct picks/);
  assert.equal(q('.sheet'), null);
  play('save');
  play('saveNow');
  const saved = JSON.parse(store()).saved[0].book;
  assert.equal(saved.games.at(-1).moves.length, 19);
  assert.equal(saved.remove, undefined);
  assert.equal(saved.focus, undefined);
});

test('side selectors in a new book stay independent from the next game controls', (t) => {
  const { q, type, play, w, store } = openDesk(t);
  play('focus', 'Reed');
  play('lock');
  play('won', '0');
  play('order');
  assert.equal(w.document.querySelectorAll('#first').length, 1);
  assert.ok(q('#card #first').disabled);
  assert.ok(q('#card #blue').disabled);
  play('close');
  assert.equal(q('#next-first').disabled, false);
  assert.equal(q('#next-blue').disabled, false);
  play('new');
  type('#team0', 'Pier');
  type('#team1', 'Reef');
  assert.equal(q('#next-first').options[0].textContent, 'Harbor');
  assert.equal(q('#next-blue').options[1].textContent, 'Summit');
  assert.equal(q('#first').options[0].textContent, 'Pier');
  assert.equal(q('#blue').options[1].textContent, 'Reef');
  assert.equal(q('#next-first').value, '1');
  assert.equal(q('#next-blue').value, '1');
  play('begin');
  const fresh = JSON.parse(store()).book;
  assert.deepEqual(fresh.teams, ['Pier', 'Reef']);
  assert.deepEqual([fresh.games[0].first, fresh.games[0].blue], [0, 0]);
});

test('undo removes a temporary ban if that call sign leaves the practice pool', (t) => {
  const { play, type, q, store } = openDesk(t);
  play('page', 'pool');
  play('csv');
  type('#table', q('#table').value + '\nNorthstar,J,M');
  play('applyTable');
  play('page', 'draft');
  play('focus', 'Reed');
  play('stress');
  play('take', 'Northstar');
  play('close');
  assert.match(q('main').textContent, /Northstar/);
  play('undo');
  assert.doesNotMatch(q('main').textContent, /Northstar/);
  assert.doesNotMatch(store(), /Northstar/);
  assert.match(q('main').textContent, /10\/10 fit/);
});

test('an empty match list cannot lock an invisible name after changing views', (t) => {
  const { q, type, play, store } = tied(t);
  const before = store();
  type('#needle', 'zzzzz');
  play('page', 'pool');
  play('page', 'draft');
  assert.match(q('#options').textContent, /No matches/);
  assert.ok(q('#lock').disabled);
  q('#lock').click();
  assert.equal(store(), before);
  type('#needle', 'ACRE');
  play('lock');
  assert.deepEqual(JSON.parse(store()).book.games.at(-1).moves, ['Acre']);
});
