/* Fifth Seat | deterministic, serializable practice desk. No storage or DOM here. */
(function (api) {
  if (typeof module === 'object') module.exports = api;
  else window.Desk = api;
})(
  (function () {
    'use strict';
    const CODES = 'TJMBS',
      ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];
    const STEPS = ['010101', '011001', '1010', '1001'].flatMap((owners, i) =>
      Array.from(owners, (c) => ({ side: Number(c), pick: i % 2 === 1, stage: i })),
    );
    const SIZE = 1 << 10;
    const pop = new Uint8Array(SIZE);
    for (let i = 1; i < SIZE; i++) pop[i] = pop[i >> 1] + (i & 1);
    const eachBit = (mask, fn) => {
      for (let bits = mask; bits; bits &= bits - 1) fn(31 - Math.clz32(bits & -bits));
    };
    const check = (condition, message) => {
      if (!condition) throw new Error(message);
    };
    const last = (book) => book.games[book.games.length - 1];
    const over = (book, score) => Math.max(...score) > book.best / 2;
    const fold = (s) => s.toLowerCase();
    function title(s) {
      check(
        typeof s === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9 .'_&-]{0,30}$/.test(s) && s.trim() === s,
        'Use 1–31 characters. Start with a letter or number. Spaces, dots, apostrophes, & and dashes are allowed.',
      );
      return s;
    }
    function side(s) {
      check(s === 0 || s === 1, 'That team is missing.');
      return s;
    }
    function codes(s) {
      check(
        typeof s === 'string' && /^[TJMBS]*$/.test(s) && new Set(s).size === s.length,
        'Use T J M B S at most once each per team.',
      );
      return [...CODES].filter((x) => s.includes(x)).join('');
    }
    function cleanPool(rows) {
      check(
        Array.isArray(rows) && rows.length > 0 && rows.length <= 256,
        'Use 1–256 distinct champion names.',
      );
      const seen = new Set();
      return rows.map((row, i) => {
        check(
          Array.isArray(row) && row.length === 3,
          'Line ' + (i + 2) + ' needs exactly three columns.',
        );
        const [name, home, away] = row;
        try {
          title(name);
          check(!seen.has(fold(name)), name + ' is already listed.');
          seen.add(fold(name));
          return [name, codes(home), codes(away)];
        } catch (e) {
          throw new Error('Line ' + (i + 2) + '. ' + e.message);
        }
      });
    }
    function poolCSV(text) {
      const lines = text
        .replace(/^\uFEFF/, '')
        .split(/\r\n?|\n/)
        .filter((r) => r.trim().length);
      const Sep = lines[0]?.includes('\t') ? '\t' : ',';
      const table = lines.map((line) =>
        line.split(Sep).map((s) => s.trim().replace(/^"([^"]*)"$/, '$1')),
      );
      check(
        table.shift()?.join(',').toLowerCase() === 'champion,home,away',
        'First row must be champion,home,away.',
      );
      return cleanPool(table.map(([k, ...cols]) => [k, ...cols.map((x) => x.toUpperCase())]));
    }
    const mask = (s) => [...s].reduce((m, c) => m | (1 << CODES.indexOf(c)), 0);
    const weights = (book) =>
      new Map(book.pool.map(([name, a, b]) => [name, mask(a) | (mask(b) << 5)]));
    const fresh = (first = 0, blue = 0) => ({
      first: side(first),
      blue: side(blue),
      moves: [],
      winner: null,
    });
    function newBook(pool, teams, best, first = 0, blue = 0) {
      return clean({ v: 1, teams, pool, best, games: [fresh(first, blue)] });
    }
    function action(g, i = g.moves.length) {
      const s = STEPS[i];
      if (!s) return null;
      return { ...s, team: g.first ^ s.side, index: i };
    }
    // Augment one name at a time, starting with locks. Never displace a lock without reseating it.
    function seat(entries) {
      const assigned = Array(10).fill(null);
      const options = new Map(entries);
      let filled = 0,
        seen = 0;
      function land(name) {
        for (let m = options.get(name) & ~seen; m; m &= m - 1) {
          const bit = m & -m;
          if (seen & bit) continue;
          seen |= bit;
          const i = 31 - Math.clz32(bit);
          if (assigned[i] === null || land(assigned[i])) {
            assigned[i] = name;
            return true;
          }
        }
        return false;
      }
      for (const [name] of entries) {
        seen = 0;
        if (land(name) && ++filled === 10) break;
      }
      return { assigned, filled };
    }
    function replay(book) {
      const w = weights(book),
        retired = new Set(),
        score = [0, 0],
        games = [];
      for (const [i, g] of book.games.entries()) {
        check(!over(book, score), 'The series was decided before game ' + (i + 1) + '.');
        const locked = [],
          bans = [],
          used = new Set(),
          past = new Set(retired);
        for (const [j, n] of g.moves.entries()) {
          const a = action(g, j),
            where = 'Game ' + (i + 1) + ', turn ' + (j + 1) + '. ';
          if (n === null) {
            check(!a.pick, where + 'Picks cannot be skipped.');
            continue;
          }
          check(w.has(n), where + 'Unknown champion. Check your pool.');
          check(!past.has(n), where + n + ' was picked in a previous game.');
          check(!used.has(n), where + n + ' is already in this draft.');
          used.add(n);
          if (a.pick) {
            locked.push([n, w.get(n) & (31 << (a.team * 5))]);
            retired.add(n);
          } else bans.push(n);
        }
        const seats = seat(locked);
        check(
          seats.filled === locked.length,
          'Game ' + (i + 1) + '. The selected picks overlap or fall outside your role pools.',
        );
        if (g.winner !== null) {
          check(g.moves.length === 20, 'Finish all ten picks before recording a result.');
          score[side(g.winner)]++;
        } else check(i === book.games.length - 1, 'Missing game result.');
        games.push({ past, used, locked, bans, slots: seats.assigned });
      }
      return {
        ...games[games.length - 1],
        games,
        score,
        retired,
        w,
        ended: over(book, score),
        turn: action(last(book)),
      };
    }
    function clean(o) {
      check(o && o.v === 1 && [3, 5].includes(o.best), 'Open a Fifth Seat BO3 or BO5 plan.');
      check(Array.isArray(o.teams) && o.teams.length === 2, 'Supply exactly two team names.');
      const teams = o.teams.map(title);
      check(fold(teams[0]) !== fold(teams[1]), 'Use different team names.');
      check(
        Array.isArray(o.games) && o.games.length >= 1 && o.games.length <= o.best,
        'Invalid game count.',
      );
      const games = o.games.map((g) => {
        check(
          g && Array.isArray(g.moves) && g.moves.length <= 20,
          'Too many turns in a single game.',
        );
        return {
          first: side(g.first),
          blue: side(g.blue),
          winner: g.winner === null ? null : side(g.winner),
          moves: [...g.moves],
        };
      });
      const b = { v: 1, teams, best: o.best, pool: cleanPool(o.pool), games };
      replay(b);
      return b;
    }
    function replace(book, g) {
      const b = { ...book, games: [...book.games.slice(0, -1), g] };
      replay(b);
      return b;
    }
    function play(book, name) {
      const g = last(book);
      check(g.moves.length < 20, 'This draft is complete.');
      return replace(book, { ...g, moves: [...g.moves, name] });
    }
    function setOrder(book, first, blue) {
      const g = last(book);
      check(
        g.winner === null && (g.moves.length === 0 || first === g.first),
        'Rewind to turn 1 to change the pick order.',
      );
      return replace(book, { ...g, first: side(first), blue: side(blue) });
    }
    function result(book, team) {
      check(last(book).winner === null, 'A result is already recorded.');
      return replace(book, { ...last(book), winner: side(team) });
    }
    function advance(book, first, blue) {
      check(last(book).winner !== null && !replay(book).ended, 'No next game is available.');
      return { ...book, games: [...book.games, fresh(first, blue)] };
    }
    function rewind(book, index, turn) {
      check(
        Number.isInteger(index) &&
          book.games[index] &&
          Number.isInteger(turn) &&
          turn >= 0 &&
          turn <= book.games[index].moves.length,
        'Invalid turn.',
      );
      const g = book.games[index];
      return {
        ...book,
        games: [
          ...book.games.slice(0, index),
          { ...g, winner: null, moves: g.moves.slice(0, turn) },
        ],
      };
    }
    function undo(book) {
      const i = book.games.length - 1,
        g = last(book);
      if (g.winner !== null) return rewind(book, i, 20);
      if (g.moves.length) return rewind(book, i, g.moves.length - 1);
      if (i > 0) return { ...book, games: book.games.slice(0, i) };
      return book;
    }
    // Count all neighbours of any subset of ten seats via its disjoint complement.
    function proof(entries) {
      const bins = new Uint16Array(SIZE);
      for (const [, m] of entries) bins[m]++;
      for (let b = 1; b < SIZE; b *= 2) {
        for (let start = b; start < SIZE; start += 2 * b)
          for (let s = start; s < start + b; s++) bins[s] += bins[s - b];
      }
      let group = 0,
        best = Infinity;
      for (let i = 1; i < SIZE; i++) {
        const slack = entries.length - bins[1023 ^ i] - pop[i];
        if (slack < best || (slack === best && pop[i] < pop[group])) {
          best = slack;
          group = i;
        }
      }
      const seats = [];
      eachBit(group, (n) => seats.push(n));
      return {
        slack: best,
        seats,
        names: entries
          .filter(([, m]) => group & m)
          .map(([n]) => n)
          .sort(),
      };
    }
    function measure(entries) {
      const teamSlots = Array.from({ length: 10 }, () => []);
      for (const [name, m] of entries) eachBit(m, (j) => teamSlots[j].push(name));
      const fit = seat(entries);
      const limit = proof(entries);
      check(10 + Math.min(0, limit.slack) === fit.filled, 'Coverage failed its independent check.');
      return {
        ...fit,
        limit,
        teamSlots,
        listed: teamSlots.filter((x) => x.length).length,
        tolerance: limit.slack < 0 ? null : limit.slack,
        entries,
      };
    }
    function current(state) {
      return seat([
        ...state.locked,
        ...[...state.w].filter(([n]) => !state.past.has(n) && !state.used.has(n)),
      ]);
    }
    function next(state, omitted = []) {
      const removed = new Set(omitted);
      check(
        removed.size === omitted.length &&
          omitted.every((k) => state.w.has(k) && !state.retired.has(k)),
        'Only available names may be removed.',
      );
      return measure([...state.w].filter(([n]) => !state.retired.has(n) && !removed.has(n)));
    }
    function can(state, n) {
      const turn = state.turn;
      if (!turn || !state.w.has(n) || state.past.has(n) || state.used.has(n)) return false;
      if (!turn.pick) return true;
      return (
        seat([...state.locked, [n, state.w.get(n) & (31 << (5 * turn.team))]]).filled ===
        state.locked.length + 1
      );
    }
    function choices(state) {
      return [...state.w.keys()].filter((name) => can(state, name)).sort();
    }
    function costs(state, name) {
      const { team, pick } = state.turn;
      const locked = pick
        ? [...state.locked, [name, state.w.get(name) & (31 << (team * 5))]]
        : state.locked;
      return seat([
        ...locked,
        ...[...state.w].filter(([n]) => n !== name && !state.past.has(n) && !state.used.has(n)),
      ]).filled;
    }
    function stress(analysis) {
      const entries = analysis.entries.filter(([, m]) => m !== 0);
      const fails = [];
      for (const [n] of entries) {
        if (seat(entries.filter(([k]) => k !== n)).filled < 10) fails.push(n);
      }
      return { fails: fails.sort(), tried: entries.length };
    }
    // Every minimum-slack group must gain one neighbour. A single new edge can
    // do so iff its seat is in every tight group and its name is adjacent to none.
    // Check the resulting certificate independently before making a suggestion.
    function drills(analysis) {
      const { entries, limit } = analysis;
      if (limit.slack > 0 || limit.slack < -1) return [];
      let common = 1023,
        union = 0;
      const bins = new Uint16Array(SIZE);
      for (const [, m] of entries) bins[m]++;
      for (let bit = 1; bit < SIZE; bit *= 2)
        for (let i = 0; i < SIZE; i++) if (i & bit) bins[i] += bins[i ^ bit];
      for (let i = 1; i < SIZE; i++) {
        if (entries.length - bins[1023 ^ i] - pop[i] !== limit.slack) continue;
        common &= i;
        union |= i;
      }
      const results = [];
      eachBit(common, (pos) => {
        const side = Number(pos >= 5);
        for (const [name, m] of entries) {
          if (m & union || !(m & (31 << (side * 5)))) continue;
          const grown = entries.map(([n, w]) => [n, n === name ? w | (1 << pos) : w]);
          const result = measure(grown);
          check(result.limit.slack === limit.slack + 1, 'The suggested flex failed verification.');
          results.push({
            name,
            pos,
            side,
            roles: ROLES.filter((r, k) => m & (1 << (k + 5 * side))),
            tolerance: result.tolerance,
          });
        }
      });
      return results.sort((a, b) => a.pos - b.pos || a.name.localeCompare(b.name, 'en'));
    }
    function endings(book) {
      const view = replay(book);
      if (view.ended || book.games.length === book.best || last(book).moves.length !== 19)
        return [];
      return choices(view).map((name) => {
        const plan = play(book, name),
          data = next(replay(plan));
        return { name, plan, data };
      });
    }
    return Object.freeze({
      ROLES,
      CODES,
      fold,
      STEPS,
      last,
      side,
      action,
      clean,
      cleanPool,
      poolCSV,
      newBook,
      replay,
      play,
      setOrder,
      result,
      advance,
      rewind,
      undo,
      seat,
      proof,
      next,
      current,
      can,
      choices,
      costs,
      stress,
      endings,
      drills,
    });
  })(),
);
