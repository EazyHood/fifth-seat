/* Run with node --test check.cjs. No packages or game data required. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('./docs/desk.js');
const fs = require('node:fs'),
  path = require('node:path');
const practice = () => D.clean(require('./example.json'));
const clone = (book) => JSON.parse(JSON.stringify(book));
const line = () => D.play(practice(), 'Reed');
const names =
  'Acre Wisp Dawn Brass Crane Jet Iris Vale Cairn Knot Fjord Coral Kite Grove Elmwood Glass Orchid Vane Merit Lime'.split(
    ' ',
  );
const opt = (book, n) => D.play(book, n);
function rng(seed) {
  let x = seed;
  return (n) => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return Math.floor((x * n) / 4294967296);
  };
}
test('Strict side and round order, independent of map colour', () => {
  for (const first of [0, 1])
    for (const blue of [0, 1]) {
      const b = D.newBook(practice().pool, ['H', 'O'], 5, first, blue);
      const t = D.STEPS.map((a, i) => D.action(D.last(b), i));
      assert.equal(t.map((s) => (s.team === first ? 'a' : 'b')).join(''), 'ababababbaabbababaab');
      assert.equal(t.map((s) => (s.pick ? 'p' : 'x')).join(''), 'xxxxxxppppppxxxxpppp');
      for (const k of [0, 1])
        for (const p of [true, false])
          assert.equal(t.filter((a) => a.team === k && a.pick === p).length, 5);
    }
});
test('Removing a flex can leave two positions competing for the same name', () => {
  const [left, right] = D.endings(practice());
  assert.deepEqual([left.name, right.name], ['Reed', 'Vale']);
  assert.equal(left.data.filled, 10);
  assert.equal(right.data.filled, 9);
  assert.equal(right.data.listed, 10);
  assert.deepEqual(right.data.limit, { slack: -1, seats: [0, 4], names: ['Cairn'] });
  assert.equal(new Set(left.data.assigned).size, 10);
  assert.deepEqual(D.stress(left.data), { fails: ['Cairn', 'Vale'], tried: 23 });
  assert.equal(D.stress(right.data).fails.length, 23);
});
test('Game five through result, serialization after each action, rewind to game four', () => {
  let b = D.advance(D.result(line(), 0), 1, 0);
  const original = clone(b);
  for (const name of names) {
    const state = D.replay(b);
    assert.ok(D.choices(state).includes(name));
    assert.equal(D.costs(state, name), 10);
    const next = opt(b, name);
    assert.deepEqual(D.undo(next), b);
    b = D.clean(clone(next));
  }
  assert.equal(D.replay(b).retired.size, 50);
  assert.equal(D.replay(b).past.size, 40);
  assert.deepEqual(D.rewind(b, 3, 19), practice());
  assert.deepEqual(D.rewind(b, 4, 0), original);
  const done = D.result(b, 0);
  assert.deepEqual(D.replay(done).score, [3, 2]);
  assert.ok(D.replay(done).ended);
  assert.deepEqual(D.undo(done), b);
  assert.throws(() => D.advance(done, 0, 1));
  assert.throws(() => D.result(done, 1));
  assert.throws(() => opt(done, 'Acre'));
});
test('Only picks retire. Flex picks move. A passed ban consumes one turn only.', () => {
  const p = practice(),
    q = D.replay(p);
  assert.equal(q.past.size, 30);
  assert.ok(q.bans.includes('Cairn'));
  const start = D.advance(D.result(line(), 0), 0, 1);
  assert.ok(D.can(D.replay(start), 'Cairn'));
  assert.throws(() => D.play(start, 'Reed'));
  let b = start;
  for (let i = 0; i < 6; i++) b = D.play(b, null);
  assert.throws(() => D.play(b, null));
  assert.throws(() => D.setOrder(b, 1, 1));
  assert.doesNotThrow(() => D.setOrder(b, 0, 0));
  b = D.play(b, 'Cairn');
  assert.equal(D.replay(b).slots[0], 'Cairn');
  for (const n of ['Vane', 'Knot', 'Vale']) b = D.play(b, n);
  assert.equal(D.replay(b).slots[4], 'Cairn');
  assert.equal(D.replay(b).slots[0], 'Vale');
  assert.throws(() => D.play(b, 'Knot'));
  assert.throws(() => D.play(b, 'Ice'));
  assert.throws(() => D.next(D.replay(b), ['Vale']));
});
test('BO3 clinch prevents a game after the deciding win', () => {
  let b = practice();
  b.best = 3;
  b.games = b.games.slice(0, 2);
  b.games[0].winner = 0;
  assert.ok(D.replay(D.clean(b)).ended);
  assert.throws(() => D.advance(b, 1, 1));
  assert.throws(
    () => D.clean({ ...b, games: [...b.games, practice().games[2]] }),
    /series was decided/,
  );
});
test('Reject broken plans, extra names, false passes and two identical signs', () => {
  for (const op of [
    (b) => (b.games[1].moves[0] = 'Anchor'),
    (b) => (b.games[2].moves[6] = null),
    (b) => (b.games[3].moves[19] = 'Kite'),
    (b) => (b.games[0].moves[1] = b.games[0].moves[0]),
    (b) => (b.games[2].winner = null),
    (b) => (b.games[3].winner = 0),
    (b) => (b.games[2].first = true),
    (b) => (b.teams[0] = 'Summit'),
    (b) => b.pool.push(['ECHO', 'T', 'M']),
    (b) => (b.games[2].moves[0] = 'No such name'),
    (b) => (b.pool[0][1] = 'TQ'),
    (b) => (b.pool[0][1] = 'JJ'),
    (b) => (b.teams[0] = 'Island\n'),
    (b) => (b.pool[1][0] = '=one'),
    (b) => (b.pool[1][0] = '<blue>'),
    (b) => b.games.push({}),
  ]) {
    const b = practice();
    op(b);
    assert.throws(() => D.clean(b));
  }
  const b = practice();
  b.extraneous = 'x';
  assert.equal(D.clean(b).extraneous, undefined);
  const sample = fs.readFileSync(path.join(__dirname, 'analyst/pool.csv'), 'utf8');
  assert.deepEqual(D.poolCSV(sample), practice().pool);
  assert.deepEqual(D.poolCSV('champion\thome\taway\nKai\ttj\t'), [['Kai', 'TJ', '']]);
  assert.throws(() => D.poolCSV('champion,home,away\nEcho,J,B\nEcho,T,'));
  assert.throws(() => D.poolCSV('champion,home,away\nRook,T'));
});
test('10,000 random 1–10 seat drafts checked by literal reachability of seat subsets', () => {
  const roll = rng(576);
  for (let rep = 0; rep < 10000; rep++) {
    const roles = 1 + roll(10),
      n = roll(14),
      entries = Array.from({ length: n }, (_, i) => [String(i), roll(1 << roles)]);
    const fit = D.seat(entries);
    const reachable = new Set([0]);
    for (const [, mask] of entries)
      for (const u of [...reachable])
        for (let bits = mask & ~u; bits; bits &= bits - 1) reachable.add(u | (bits & -bits));
    const optimum = Math.max(...[...reachable].map((u) => u.toString(2).split('1').length - 1));
    assert.equal(fit.filled, optimum);
    const chosen = fit.assigned.filter((x) => x !== null);
    assert.equal(new Set(chosen).size, optimum);
    for (let i = 0; i < fit.assigned.length; i++)
      if (fit.assigned[i] !== null) assert.ok(entries[Number(fit.assigned[i])][1] & (1 << i));
  }
});
test('One extra practice role is necessary and sufficient in the exercise', () => {
  const branches = D.endings(practice());
  const target = [9, 20];
  for (const [i, { data }] of branches.entries()) {
    const tips = D.drills(data);
    assert.equal(tips.length, target[i]);
    const t = tips.find((x) => x.name === 'Kite' && x.pos === 4);
    assert.equal(t.tolerance, 1 - i);
    const flex = data.entries.map(([n, m]) => [n, n === 'Kite' ? m | 16 : m]);
    const tested = D.stress({ entries: flex });
    if (!i) {
      assert.deepEqual(tested, { fails: [], tried: 23 });
      assert.equal(D.seat(flex.filter(([k]) => !['Cairn', 'Vale'].includes(k))).filled, 9);
    }
  }
});
test("Exact drill search agrees with trying every single extra edge in a team's practice pool", () => {
  const run = rng(7589),
    dataSets = D.endings(practice()).map((v) => v.data);
  for (let j = 0; j < 120; j++) {
    const cnt = 9 + run(10),
      pool = Array.from({ length: cnt }, (_, idx) => {
        const a = run(10),
          b = run(10);
        const codes = (t) =>
          Array.from('TJMBS')
            .filter((k, r) => [a, b].includes(t * 5 + r))
            .join('');
        return ['K' + idx, codes(0), codes(1)];
      });
    dataSets.push(D.next(D.replay(D.newBook(pool, ['A', 'B'], 3))));
  }
  for (const s of dataSets) {
    const guesses = D.drills(s)
      .map((t) => t.name + ':' + t.pos)
      .sort();
    const expected = [];
    if ([-1, 0].includes(s.limit.slack)) {
      for (const [key, m] of s.entries)
        for (let k = 0; k < 10; k++) {
          if (m & (1 << k) || !(m & (k < 5 ? 31 : 992))) continue;
          const rows = s.entries.map(([name, mask]) => [
            name,
            name === key ? mask | (1 << k) : mask,
          ]);
          if (D.proof(rows).slack > s.limit.slack) expected.push(key + ':' + k);
        }
    }
    assert.deepEqual(guesses, expected.sort());
  }
});
test('Cross-team collisions and empty options are different cases', () => {
  const two = Array.from({ length: 8 }, (_, i) => [
    'Hero' + i,
    i < 4 ? 'TJMBS' : '',
    i >= 4 ? 'TJMBS' : '',
  ]);
  const data = (p) => D.next(D.replay(D.newBook(p, ['A', 'B'], 3)));
  const shared = data([...two, ['Flex', 'TJMBS', 'TJMBS']]);
  assert.equal(shared.filled, 9);
  assert.equal(shared.limit.seats.length, 10);
  assert.equal(shared.limit.slack, -1);
  assert.equal(D.drills(shared).length, 0);
  const none = data([['Out', '', '']]);
  assert.equal(none.filled, 0);
  assert.deepEqual(none.limit.names, []);
  assert.equal(none.limit.slack, -10);
});
