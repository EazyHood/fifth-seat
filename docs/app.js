/* The ledger is the only source of truth. Every edit is replayed before it can replace a plan. */
(() => {
  'use strict';
  const D = window.Desk,
    { fold } = D,
    { icon: I, role: R, flag: F, track } = window.Pins;
  const SEL = 'fifth-seat:coach:1';
  const $ = (s) => document.querySelector(s),
    root = $('#shell'),
    card = $('#card');
  const h = (t) =>
    String(t ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  const n2 = (n) => String(n).padStart(2, '0');
  const button = (op, text, code = '', value = '', other = '') =>
    `<button type="button" class="${code}" data-do="${op}" data-n="${h(value)}" ${other}>${text}</button>`;
  const navBtn = (k, label) =>
    button('page', label, 'navbtn', k, screen === k ? 'aria-current="page"' : '');
  const title = (s, sub = '') =>
    `<div class="eyebrow">${s}</div>${sub ? `<p class="sub">${sub}</p>` : ''}`;
  const hint = (k, v) => `<span class="metric"><small>${k}</small><b>${v}</b></span>`;
  const N = ['Top', 'Jng', 'Mid', 'Bot', 'Sup'],
    marks = ['T', 'J', 'M', 'B', 'S'];
  const demo = () => D.clean(window.FIFTH_PRACTICE);
  let book = demo(),
    saved = [],
    prev = [],
    redo = [],
    focus = '',
    q = '',
    role = '',
    screen = 'draft',
    remove = [],
    savedOK = true;
  let view,
    opts = [],
    at,
    look,
    prior,
    messageTimer,
    ready = true;

  const teams = (i) => h(book.teams[i]);
  const dot = (i) => `<span class="club club${i}">${F(i)}${teams(i)}</span>`;
  const numSlot = (i) => teams(Number(i >= 5)) + ' ' + D.ROLES[i % 5];
  const opening = () =>
    book.best === 5 &&
    book.games.length === 4 &&
    at.moves.length === 19 &&
    opts.includes('Vale') &&
    opts.includes('Reed') &&
    opts.length === 2 &&
    JSON.stringify(book) === JSON.stringify(demo());
  const demoSource = () => JSON.stringify(book.pool) === JSON.stringify(window.FIFTH_PRACTICE.pool);
  const seatList = (names) => (names.length ? names.map(h).join(' · ') : 'None left');
  const empty = (txt) => `<p class="empty">${txt}</p>`;
  const inputLabel = (text, elem) => `<label>${text}${elem}</label>`;
  function say(message, urgent = false) {
    const el = $('#notice');
    clearTimeout(messageTimer);
    el.className = urgent ? 'show alert' : 'show';
    el.textContent = message;
    messageTimer = setTimeout(() => (el.className = ''), urgent ? 7200 : 3100);
  }
  function loadLocal() {
    try {
      const text = localStorage.getItem(SEL);
      if (!text) return;
      const obj = JSON.parse(text),
        b = D.clean(obj.book);
      const list = obj.saved
        .map((s) => ({ name: String(s.name).slice(0, 60), book: D.clean(s.book) }))
        .slice(0, 18);
      book = b;
      saved = list;
    } catch {
      savedOK = false;
      ready = false;
    }
  }
  function commit() {
    if (!ready) return;
    try {
      localStorage.setItem(SEL, JSON.stringify({ book, saved }));
      savedOK = true;
    } catch {
      savedOK = false;
    }
  }
  function mutate(next, tip = '') {
    if (book === next) return;
    const clean = D.clean(next);
    prev.push(book);
    if (prev.length > 105) prev.shift();
    redo = [];
    book = clean;
    commit();
    resetView();
    draw();
    if (tip) say(tip);
  }
  function resetView() {
    focus = '';
    q = '';
    role = '';
    remove = [];
    screen = 'draft';
  }
  function onUndo(forward = false) {
    const from = forward ? redo : prev,
      to = forward ? prev : redo;
    const oldMoves = JSON.stringify(book.games),
      oldFocus = focus,
      oldRemove = remove.slice();
    if (!from.length) {
      if (forward) return;
      const earlier = D.undo(book);
      if (earlier === book) return;
      redo.push(book);
      book = earlier;
    } else {
      to.push(book);
      book = from.pop();
    }
    commit();
    resetView();
    if (JSON.stringify(book.games) === oldMoves) {
      focus = oldFocus;
      remove = oldRemove;
    }
    draw();
  }
  function panel(cap, body, detail = '') {
    if (card.open) card.close();
    card.innerHTML = `<div class="dialogtop"><div>${detail ? title(detail) : ''}<h2 id="cardTitle">${cap}</h2></div>${button('close', I('close', 21), 'smallbtn', '', 'aria-label="Close window"')}</div><div class="dialogbody">${body}</div><p role="alert" class="err" id="invalid"></p>`;
    card.showModal();
    card.scrollTop = 0;
  }
  function gear() {
    const best = book.best,
      i = book.games.length;
    let score = `<div class="scoreline">${dot(0)}<strong>${view.score[0]}<em>:</em>${view.score[1]}</strong>${dot(1)}</div>`;
    let seq = Array.from({ length: best }, (_, k) => {
      const g = book.games[k],
        win = g?.winner;
      return button(
        'history',
        `<span>G${k + 1}</span>${win === 0 || win === 1 ? F(win, 16) : k + 1 === i ? '<i></i>' : ''}`,
        'gm ' + (k + 1 === i ? 'here' : g ? 'old t' + win : 'future'),
        k,
        `aria-label="Game ${k + 1}${g ? (win !== null ? ' won by ' + teams(win) : ' in progress') : ' not started'}" ${g ? '' : 'disabled'}`,
      );
    }).join('');
    return `<header><div class="bar">
  <button class="logo" data-do="page" data-n="draft" aria-label="Fifth Seat draft"><img src="./mark.svg" alt="" width="36" height="36">FIFTH<span>SEAT</span></button>
  <nav aria-label="Main">${navBtn('draft', 'Rehearse')}${navBtn('log', 'Draft log')}${navBtn('pool', 'Champion pools')}</nav>
  <div class="actions">${button('new', I('plus') + '<span>New series</span>', 'plain', '', 'aria-label="New series"')}
  ${button('files', I('folder') + '<span>Plans</span>' + (saved.length ? ' · ' + saved.length : ''), 'plain', '', 'aria-label="Saved plans"')}
  ${button('export', I('export') + '<span>Export</span>', 'outline', '', 'aria-label="Export or print"')}
  ${button('help', I('help', 19), 'plain only', '', 'aria-label="How to use Fifth Seat"')}</div>
  </div></header>
  <div class="ribbon"><div class="bar">
  ${score}<span class="format">BO${best}</span><div class="games">${seq}</div>
  <div class="historyBtns">
    ${button('undo', I('undo') + '<span>Undo</span>', 'plain', '', 'aria-label="Undo" title="Undo · Ctrl Z" ' + (!prev.length && D.undo(book) === book ? 'disabled' : ''))}
    ${button('redo', I('redo'), 'plain only', '', 'aria-label="Redo" title="Redo · Ctrl Shift Z" ' + (!redo.length ? 'disabled' : ''))}
    <i></i>${button('save', I('save') + '<span>Save line</span>', 'plain', '', 'aria-label="Save line"')}
  </div></div></div>`;
  }
  function stepRail() {
    return `<div class="steps" aria-label="Turns">${D.STEPS.map((s, j) => {
      const meta = D.action(at, j),
        done = at.moves.length > j,
        current = at.moves.length === j;
      const name = done ? (at.moves[j] ?? 'pass') : '';
      const detail = `Turn ${j + 1} · ${teams(meta.team)} ${s.pick ? 'pick' : 'ban'} ${h(name)}`;
      return button(
        'rewind',
        '<i></i>',
        (meta.team ? 'second' : 'first') +
          ' step ' +
          (s.pick ? 'pick ' : 'ban ') +
          (current ? 'now' : done ? 'done' : 'later'),
        j,
        `title="${detail}" aria-label="${detail}" ${done ? '' : 'disabled'}`,
      );
    }).join('')}</div>`;
  }
  function roleList(code) {
    return [...code]
      .map((s) => `<span class="pos">${R(marks.indexOf(s), 13)}${N[marks.indexOf(s)]}</span>`)
      .join('');
  }
  function activeTitle() {
    if (view.ended) return 'Series complete';
    if (at.winner !== null) return 'Game recorded';
    if (!view.turn) return 'Draft complete';
    if (at.moves.length === 19) return 'Last pick';
    return ['First bans', 'First picks', 'Second bans', 'Final picks'][view.turn.stage];
  }
  function activeBoard() {
    const turn = view.turn;
    const power = turn ? turn.team : (at.winner ?? 0);
    const label = turn
      ? `${dot(power)} <span class="subtle">${turn.pick ? 'to pick' : 'to ban'}</span>`
      : dot(power);
    const order = `${teams(at.blue)} on blue · ${teams(at.first)} picks first`;
    return `<div class="brief"><div class="capline"><b class="tag">G${book.games.length}</b>
   <span class="eyebrow">${turn ? 'TURN ' + n2(turn.index + 1) + ' / 20' : view.ended ? 'BEST OF ' + book.best : '20 / 20'}</span>
   ${button('order', I('swap', 16) + ' Sides', 'textbtn order', '', 'title="Side and first pick settings"')}</div>
   ${stepRail()}
   <div class="heading"><h1>${activeTitle()}</h1>${turn ? `<div class="clubnote">${label}</div>` : ''}</div>
   <p class="order-note">${order}</p>
   ${turn ? picker() : progression()}
  </div>`;
  }
  function picker() {
    const a = view.turn,
      end = a.index === 19,
      future = end && book.games.length < book.best;
    const full = opts.length;
    let helper = opening()
      ? 'Both mids fit. Which one leaves ten distinct picks if Harbor ties the series?'
      : future
        ? 'Preview each finish to test the next game.'
        : a.pick
          ? 'Only picks that fit this team’s open roles are listed.'
          : 'A ban expires after this game. You may also pass.';

    if (!full)
      helper = a.pick
        ? 'No eligible pick fits this lineup. Undo a turn or adjust the pool.'
        : 'No names remain. Pass this ban or expand the pool.';
    return `<p class="explain">${helper}</p>
  ${
    full > 6
      ? `<div class="filters"><label class="search">${I('search')}<input id="needle" placeholder="Find a champion" type="search" value="${h(q)}" autocomplete="off" aria-label="Find a champion"></label>
  <select id="lane" aria-label="Filter by role"><option value="">All roles</option>${D.ROLES.map((r, i) => `<option value="${marks[i]}" ${role === marks[i] ? 'selected' : ''}>${r}</option>`).join('')}</select></div>`
      : ''
  }
  <div id="options" class="options ${full <= 3 ? 'short' : ''}">${pickRows()}</div>
  ${!full && a.pick ? button('page', 'Edit champion pools', 'primary', 'pool') : ''}
  <div class="lockrail">
  ${!a.pick ? button('skip', 'Pass', 'outline') : ''}
  ${full ? button('lock', `<span>${a.pick ? 'Lock' : 'Ban'} ${h(focus)}</span>${I('arrow', 20)}`, 'primary', '', 'id="lock" ' + (!focus || !visibleChoices().includes(focus) ? 'disabled' : '')) : ''}
  </div>
  ${full && D.costs(view, focus) < 10 ? `<p class="alertline">${I('info')} This choice leaves a gap in the current draft.</p>` : ''}`;
  }
  function visibleChoices() {
    const a = view.turn;
    return opts.filter((n) => {
      const m = view.w.get(n);
      return (
        (!q || fold(n).includes(fold(q))) &&
        (!role || (a.pick ? m >> (5 * a.team) : m | (m >> 5)) & (1 << marks.indexOf(role)))
      );
    });
  }
  function pickRows() {
    const a = view.turn;
    const list = visibleChoices();
    if (!list.length) return empty('No matches. Change the role or clear your search.');
    return list
      .map((n) => {
        const row = book.pool.find((e) => e[0] === n),
          code = a.pick
            ? row[a.team + 1]
            : marks.filter((c) => row[1].includes(c) || row[2].includes(c)).join('');
        const aim =
          a.index === 19 && book.games.length < book.best
            ? D.next(D.replay(D.play(book, n))).filled
            : null;
        const fail = D.costs(view, n) < 10;
        const badge =
          aim !== null
            ? `<div class="scoretag ${aim === 10 ? 'good' : 'bad'}"><small>G${book.games.length + 1}</small> ${aim}/10</div>`
            : fail
              ? '<span class="scoretag bad">Gap</span>'
              : '';
        return button(
          'focus',
          `<i class="choose"></i><span class="word"><b>${h(n)}</b><span class="positions">${roleList(code)}</span></span>${badge}`,
          'pickrow' + (focus === n ? ' chosen' : ''),
          n,
          `aria-pressed="${focus === n}" aria-label="Preview ${h(n)}"`,
        );
      })
      .join('');
  }
  function progression() {
    if (view.ended) {
      const win = view.score[0] > view.score[1] ? 0 : 1;
      return `<p class="won">${dot(win)} wins ${view.score[win]}–${view.score[win ^ 1]}.</p>
   <p class="explain">Review every pick and ban, print the series or try another ending.</p>
   ${button('export', 'Get the series sheet ' + I('export'), 'primary')}
   ${button('page', 'Review the draft log', 'outline wide', 'log')}${button('new', 'Start another series', 'textbtn center')}`;
    }
    if (at.winner === null)
      return `<p class="explain">Each side has five picks. Choose a result for this rehearsal.</p>
 <div class="results">${[0, 1].map((s) => button('won', dot(s) + ' wins ' + I('arrow'), 'outline wide', s)).join('')}</div>${button('undo', I('undo') + ' Compare the last pick', 'textbtn center')}`;
    const loser = at.winner ^ 1;
    return `<p class="explain">${teams(at.winner)} wins game ${book.games.length}. Set the choices for the next game separately.</p>
 <div class="lined">${sides(loser, loser, 'next-')}</div>${button('next', 'Start game ' + (book.games.length + 1) + ' ' + I('arrow'), 'primary')}`;
  }
  function sides(first, blue, prefix = '') {
    const sel = (k, s) =>
      `<select id="${prefix}${k}">${book.teams.map((t, i) => `<option value="${i}" ${i === s ? 'selected' : ''}>${h(t)}</option>`).join('')}</select>`;
    return (
      inputLabel('First pick', sel('first', first)) + inputLabel('Blue side', sel('blue', blue))
    );
  }
  function lineup(data, showHome = true) {
    const gap = data.filled < 10;
    const bad = gap ? data.limit.seats : [];
    const lines = [0, 1]
      .map((s) => {
        const block = Array.from({ length: 5 }, (_, i) => {
          const slot = i + 5 * s,
            name = data.assigned[slot],
            highlight = bad.includes(slot);
          const joint =
            highlight &&
            data.limit.names.length === 1 &&
            data.limit.seats.length === 2 &&
            data.teamSlots[slot].length === 1;
          const value = joint ? data.limit.names[0] : name;
          const cls = highlight ? ' danger' : value ? ' solid' : ' vacant';
          const extra = joint ? 'Same option' : data.teamSlots[slot].length + ' listed';
          const label = `${numSlot(slot)} · ${joint ? 'Shares ' : ''}${h(value || 'Unfilled')} · ${extra}`;
          return button(
            'slot',
            `<span class="pin">${R(i, 23)}</span><span class="lane">${D.ROLES[i]}</span>
      <b title="${h(value || 'Open')}">${h(value || 'Open')}</b><small>${extra}</small>`,
            'tile' + cls,
            slot,
            `aria-label="${label}"`,
          );
        }).join('');
        return `<div class="half squads${s}"><div class="squadline">${dot(s)}<i></i><small>${data.assigned.slice(5 * s, 5 * s + 5).filter(Boolean).length}/5 fitted</small></div><div class="fieldrow">${block}</div></div>`;
      })
      .join('');
    return `<div class="field ${showHome ? '' : 'dim'}">${track()}${lines}</div>`;
  }
  function bottleneck(data) {
    const l = data.limit;
    if (data.filled === 10) {
      const opt = data.tolerance;
      const pressure = D.stress(data);
      const info = opt
        ? opt === 1
          ? 'Still works after any one additional ban.'
          : 'Still works after any ' + opt + ' additional bans.'
        : pressure.fails.length <= 4
          ? 'Remove ' + pressure.fails.map(h).join(' or ') + ' and a seat opens.'
          : 'A single targeted removal can break this plan.';
      return `<div class="summary green"><span class="seal">${I('check', 21)}</span>
    <div><b>Ten distinct picks fit.</b><span>${info}</span></div>
    ${button('stress', I('spark') + ' Test bans', 'proofbtn')}</div>`;
    }
    const s = l.seats;
    const sides = new Set(s.map((i) => i >= 5));
    const short = sides.size === 1;
    const k = s.map((i) => (short ? D.ROLES[i % 5] : numSlot(i)));
    const problem =
      s.length <= 3
        ? (short ? teams(Number(s[0] >= 5)) + ' ' : '') + k.join(' + ')
        : s.length + ' positions';
    const focusPair = short && l.names.length === 1 && s.length === 2;
    const detail = focusPair
      ? k[0] + ' and ' + k[1].toLowerCase() + ' share their only remaining option.'
      : !l.names.length
        ? 'No trained picks remain across these seats.'
        : l.names.length === 1
          ? 'Both need ' + h(l.names[0]) + '. Only one can lock it.'
          : l.names.length + ' different names for ' + s.length + ' positions.';
    return `<div class="summary red"><span class="seal">!</span>
    <div><b>${focusPair ? teams(Number(s[0] >= 5)) + ' needs ' + h(l.names[0]) + ' twice' : problem + (s.length === 1 ? ' is blocked' : ' collide')}.</b><span>${l.names.length === 1 && s.length !== 2 ? 'These seats share ' + h(l.names[0]) + '.' : detail}</span></div>
    ${button('explain', 'See proof ' + I('arrow', 16), 'proofbtn')}</div>`;
  }
  function fieldPanel() {
    const game = book.games.length,
      cut = at.moves.length,
      final = game === book.best;
    const canLook = !final && !view.ended && (cut === 20 || (cut === 19 && focus));
    if (!canLook) return liveBoard();
    const done = cut === 20,
      ok = look.filled === 10;
    const path = focus && !done ? `After ${h(focus)}` : 'Before new bans';
    return `<section class="pitch ${ok ? 'stable' : 'shortfall'}" aria-label="Next game projection">
   <div class="fieldtop"><div><div class="eyebrow">GAME ${game + 1} PROJECTION · ${path}</div>
     <h2>${ok ? 'Full lineup' : look.filled === 9 ? 'One seat short' : 10 - look.filled + ' seats short'}</h2></div>
   <div class="count"><b>${look.filled}</b><span>/10</span></div></div>
   ${remove.length ? `<div class="scratch">Out for this test · ${seatList(remove)} ${button('clear', 'Reset', 'textbtn')}</div>` : ''}
   ${lineup(look)}
   ${bottleneck(look)}
   <div class="pitchfoot"><span>${look.listed}/10 listed · ${look.filled}/10 fit</span>
    ${look.limit.slack <= 0 ? button('drills', I('plus', 16) + ' Find a flex', 'textbtn') : ''}
    ${!done && opts.length > 1 ? button('compare', I('swap', 16) + ' Compare endings', 'textbtn') : button('explain', I('info', 16) + ' See proof', 'textbtn')}</div>
 </section>`;
  }
  function liveBoard() {
    const active = view.turn && focus;
    const cand = active ? D.replay(D.play(book, focus)) : view;
    const fit = D.current(cand);
    const groups = [0, 1]
      .map((k) => {
        const mine = cand.slots.slice(5 * k, 5 * k + 5);
        const bans = at.moves.filter((n, j) => !D.STEPS[j].pick && D.action(at, j).team === k);
        if (active && !view.turn.pick && view.turn.team === k) bans.push(focus);
        return `<div class="sideboard squads${k}"><div class="squadline">${dot(k)}<i></i><small>${at.blue === k ? 'BLUE' : 'RED'} · ${at.first === k ? 'FIRST' : 'SECOND'}</small></div>
   <div class="fieldrow">${mine
     .map(
       (
         name,
         j,
       ) => `<div class="tile ${name && name === focus ? 'proposed' : name ? 'solid' : 'vacant'}">
   <span class="pin">${R(j, 23)}</span><span class="lane">${D.ROLES[j]}</span><b title="${h(name || 'Open')}">${h(name || '—')}</b>
   <small>${name === focus ? 'Preview' : name ? 'Locked' : 'Open'}</small></div>`,
     )
     .join('')}</div>
    <div class="banlist">${I('ban', 14)} <span>Bans</span> ${bans.map((v) => `<span class="${v === focus ? 'previewword' : ''}">${h(v ?? 'Pass')}</span>`).join('') || '<i>None yet</i>'}</div></div>`;
      })
      .join('');
    const closed = at.moves.length === 20;
    return `<section class="pitch live"><div class="fieldtop"><div>
   <div class="eyebrow">GAME ${book.games.length} · ${closed ? 'RESULT SHEET' : active ? 'PREVIEW · ' + h(focus) : 'ROLES'}</div>
   <h2>${closed ? 'Final draft' : active ? (view.turn.pick ? 'Pick preview' : 'Ban preview') : 'Current draft'}</h2></div>
   <div class="count"><b>${cand.locked.length}</b><span>/10</span></div></div>
   <div class="field">${track()}${groups}</div>
   <div class="pitchfoot"><span>${fit.filled === 10 ? 'A complete lineup fits the current pools.' : `Only ${fit.filled}/10 seats can be filled with these locks.`}</span>
    ${button('availability', I('list') + ' Available pool', 'textbtn')}</div></section>`;
  }
  function smallLine() {
    const team = view.turn?.team ?? 0;
    const groups = [team, team ^ 1]
      .map((s) => {
        let slots = view.slots.slice(s * 5, s * 5 + 5);
        return `<div class="stripline">${dot(s)}<div>${slots.map((val, j) => `<span title="${D.ROLES[j]}">${R(j, 14)}${h(val || '—')}</span>`).join('')}</div></div>`;
      })
      .join('');
    return `<div class="strips"><div class="striphead"><div class="eyebrow">GAME ${book.games.length} · LOCKED PICKS</div>
 ${button('page', I('list', 16) + ' All turns', 'textbtn', 'log')}</div>${groups}</div>`;
  }
  function board() {
    return `<div class="surface">${activeBoard()}${fieldPanel()}</div>
 <div class="under">${smallLine()}
   <aside class="turnovers"><div class="eyebrow">SERIES POOL</div>
    <div class="leftStat"><b>${view.w.size - view.retired.size}</b><span>of ${view.w.size} left<br>${view.retired.size} retired</span></div>
    ${button('availability', 'See exclusions ' + I('arrow', 15), 'textbtn')}</aside>
 </div>`;
  }
  function logTable() {
    return `<section class="page"><div class="pghead"><div>${title('Series workbook')}<h1>Draft log</h1>
 <p>Jump back to any turn. Later actions leave the active line. Save a copy first to keep both.</p></div>
 ${button('save', I('save') + ' Save line', 'outline')}</div>
 ${book.games
   .map(
     (g, i) => `<article class="ledger" id="ledger${i}">
 <div class="lineCap"><h3>Game ${i + 1}</h3><span>${teams(g.blue)} on blue · ${teams(g.first)} first · ${10 * i} retired at start</span>
 <b>${g.winner === null ? g.moves.length + '/20' : teams(g.winner) + ' wins'}</b></div>
 <div class="logGrid">
 ${['Bans 1', 'Picks 1', 'Bans 2', 'Picks 2']
   .map(
     (label, stage) =>
       `<div><div class="eyebrow">${label}</div>${D.STEPS.map((a, j) => {
         if (a.stage !== stage) return '';
         const n = g.moves[j],
           s = a.side ^ g.first;
         return button(
           'fork',
           `<small>${n2(j + 1)}</small> <span class="t${s}">${F(s, 16)}</span> <b>${n === undefined ? '—' : h(n ?? 'Pass')}</b>${I('undo', 13)}`,
           'logturn',
           i + '-' + j,
           n === undefined
             ? 'disabled'
             : `aria-label="Rewind to game ${i + 1} turn ${j + 1}, ${teams(s)} ${a.pick ? 'pick' : 'ban'} ${h(n ?? 'pass')}"`,
         );
       }).join('')}</div>`,
   )
   .join('')}</div>
 </article>`,
   )
   .reverse()
   .join('')}</section>`;
  }
  const csv = () => ['champion,home,away', ...book.pool.map((r) => r.join(','))].join('\n');
  function pools() {
    return `<section class="page"><div class="pghead"><div>${title('Team notebook')}<h1>Champion pools</h1>
  <p>Use your own call signs. Switch on every role each side has practised. Updates replay all previous locks.</p></div>
  <div class="inline">${button('csv', 'Paste table', 'outline')}${button('add', I('plus') + ' Add name', 'primary')}</div></div>
  <div class="poolbar"><label class="search">${I('search')}<input id="poolFind" type="search" placeholder="Find a champion" aria-label="Find a champion in pools"></label>
    <span>${book.pool.length} names · ${view.retired.size} picked</span>${button('downloadCSV', 'Get CSV ' + I('export'), 'textbtn')}</div>
  <div class="pooltbl"><div class="poolline poolhead"><span>Call sign</span>${dot(0)}${dot(1)}<span></span></div>
  <div id="poolbody">${poolRows('')}</div></div></section>`;
  }
  function poolRows(term) {
    return (
      book.pool
        .map(([name, a, b], i) => {
          if (!fold(name).includes(fold(term))) return '';
          return `<div class="poolline ${view.retired.has(name) ? 'spent' : ''}"><b>${h(name)}${view.retired.has(name) ? I('lock', 12) : ''}</b>
      ${[a, b]
        .map(
          (code, t) =>
            `<div class="poolroles">${marks
              .map((m, j) =>
                button(
                  'toggleRole',
                  `${R(j, 14)}<span>${N[j]}</span>`,
                  'rolebtn ' + (code.includes(m) ? 'on' : ''),
                  i + '-' + t + '-' + m,
                  `aria-label="${h(name)} ${teams(t)} ${D.ROLES[j]}" aria-pressed="${code.includes(m)}"`,
                ),
              )
              .join('')}</div>`,
        )
        .join('')}
    ${button('editName', 'Edit', 'textbtn', i, `aria-label="Edit ${h(name)}"`)}</div>`;
        })
        .join('') || empty('No matching names in either pool.')
    );
  }
  function updateFocus() {
    at = D.last(book);
    view = D.replay(book);
    opts = D.choices(view);
    if (!opts.includes(focus)) focus = opening() ? 'Vale' : opts[0] || '';
    look = null;
    prior = view;
    if (at.moves.length === 19 && focus) prior = D.replay(D.play(book, focus));
    if (
      !view.ended &&
      book.games.length < book.best &&
      (at.moves.length === 20 || (at.moves.length === 19 && focus))
    ) {
      remove = remove.filter((k) => prior.w.get(k) && !prior.retired.has(k));
      look = D.next(prior, remove);
    }
  }
  function draw() {
    updateFocus();
    const info = demoSource() ? 'Practice data · Fictional call signs' : 'Your practice pool';
    root.innerHTML =
      gear() +
      `<main id="board" tabindex="-1">
  ${!savedOK ? `<p class="warning">Temporary session. Download a plan to keep changes. ${button('enable', 'Enable local save', 'textbtn')}</p>` : ''}
  ${screen === 'draft' ? board() : screen === 'log' ? logTable() : pools()}
 </main><footer><div class="footleft"><b>FIFTH SEAT</b> ${info}</div>
 <div class="footright">${button('sample', 'Replay example', 'textbtn')}${button('method', 'Method & limits', 'textbtn')}
 <span class="loc">${savedOK ? 'Saved in this browser' : 'Session only'}</span></div></footer>
 <div class="legal">For pre-match planning. Fifth Seat isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</div>`;
  }
  function compare() {
    const lines = D.endings(book),
      details = lines
        .map((line) => {
          const { data, name } = line,
            heat = D.stress(data),
            ok = data.filled === 10;
          return `<div class="branch ${ok ? 'fine' : 'blocked'}"><div class="lineCap"><h3>${h(name)}</h3>
    ${button('previewFrom', 'Preview ' + I('arrow', 15), 'textbtn', name, `aria-label="Show ending with ${h(name)}"`)}</div>
    <div class="numbers">${hint('On paper', data.listed + '/10')}${hint('Distinct', data.filled + '/10')}
     ${hint('One veto', heat.tried - heat.fails.length + '/' + heat.tried)}</div>
    <p>${
      ok
        ? 'All ten seats fit. ' +
          (heat.fails.length
            ? 'Critical names · ' + seatList(heat.fails)
            : 'Every single additional ban still allows a lineup.')
        : data.limit.seats.map(numSlot).join(' + ') +
          ' need ' +
          data.limit.seats.length +
          ' distinct names. Available · ' +
          seatList(data.limit.names)
    }</p>
     </div>`;
        })
        .join('');
    panel(
      'Compare endings',
      `<p>Lock one more pick. Test both sides together before game ${book.games.length + 1} bans. “One veto” counts how many single-name removals still leave ten distinct picks. Each name counts once.</p>
 ${details}<small class="muted">Uses the full remaining pool. Custom stress tests are separate. No win odds are inferred.</small>`,
      'GAME ' + book.games.length + ' · FINAL PICK',
    );
  }
  function certificate() {
    const edge = look.limit;
    const issue = edge.slack < 0;
    const p = issue
      ? `${edge.seats.length} positions need ${edge.seats.length} unique picks, but have only ${edge.names.length} between them. Even moving every flex cannot close the gap.`
      : `Ten unique names can be assigned. The tightest group has ${edge.slack} extra ${edge.slack === 1 ? 'choice' : 'choices'}. That many arbitrary removals are safe. One more targeted removal can break coverage.`;
    panel(
      issue ? 'Why the lineup breaks' : 'A lineup that fits',
      `<p>${p}</p><div class="cert">
 <div class="eyebrow">Tightest group</div><h3>${edge.seats.map(numSlot).join(' + ')}</h3>
 <div class="eyebrow">Shared options</div><strong>${seatList(edge.names)}</strong></div>
 <p>A maximum matching for both teams is shown below. A dash is an unfilled seat. A different assignment may move the gap.</p>
 ${assignment(look)}
 <div class="inline mt">${button('stress', 'Test more bans ' + I('spark'), 'outline')}${button('drills', 'Find a flex', 'outline')}${button('method', 'How this works', 'textbtn')}</div>`,
      'GAME ' + (book.games.length + 1) + ' · COVERAGE PROOF',
    );
  }
  function assignment(data) {
    return `<div class="assignment"><div><b>Position</b>${dot(0)}${dot(1)}</div>
 ${D.ROLES.map((r, i) => `<div><span>${R(i, 14)} ${r}</span>${[i, 5 + i].map((j) => `<b>${h(data.assigned[j] || '—')}</b>`).join('')}</div>`).join('')}</div>`;
  }
  function workout() {
    const tips = D.drills(look),
      deficit = look.limit.slack;
    const label = deficit === 0 ? 'Survive one more ban' : 'Recover all ten seats';
    const prompt =
      deficit === 0
        ? 'Which one extra role would preserve all ten seats against <b>any</b> single additional ban?'
        : 'Which one extra role would fix the current gap? This test does not require the revised pool to survive an additional ban.';
    const warning =
      deficit < -1
        ? 'The gap is larger than one seat. A single new role cannot close it.'
        : deficit > 0
          ? 'The current pool already survives a single extra ban.'
          : 'No single new role for a name already practised by that team solves this case. Change the last pick, revisit the bans or widen the pool.';
    const rows = tips
      .map(
        ({ name, pos, side, roles }, j) => `<div class="drillrow"><div>${dot(side)}
  <b>${h(name)} ${I('arrow', 15)} ${D.ROLES[pos % 5]}</b>
  <small>Currently · ${roles.join(' / ')}</small></div>
  ${button('tryDrill', 'Rehearse', 'outline', j, `aria-label="Rehearse ${h(name)} at ${numSlot(pos)}"`)}</div>`,
      )
      .join('');
    panel(
      tips.length ? label : 'One-role check',
      `<p>${prompt}</p>
  <div class="cert">${
    !tips.length
      ? h(warning)
      : `<b>${tips.length} possible ${tips.length === 1 ? 'drill' : 'drills'}</b>
  <p>Only consider a flex your player could plausibly learn. Rehearse adds that role to your practice pool. Undo restores the original.</p>`
  }
  ${remove.length ? `<p>Holding out · ${seatList(remove)}</p>` : ''}</div>
  ${rows}${button('method', 'Method & limits', 'textbtn')}`,
      'GAME ' + (book.games.length + 1) + ' · WHAT TO PRACTISE',
    );
  }
  function tryDrill(index) {
    const { name, pos, side } = D.drills(look)[index];
    const b = D.clean(book),
      oldFocus = focus,
      excluded = remove.slice();
    const row = b.pool.find((e) => e[0] === name);
    row[side + 1] += marks[pos % 5];
    const valid = D.clean(b),
      branch = at.moves.length === 19 ? D.play(valid, oldFocus) : valid;
    const result = D.next(D.replay(branch), excluded);
    if (result.limit.slack !== look.limit.slack + 1) throw Error('Recheck the selected drill.');
    card.close();
    mutate(valid);
    focus = oldFocus;
    remove = excluded;
    draw();
    say(
      'Practice change · ' +
        name +
        ' now covers ' +
        book.teams[side] +
        ' ' +
        D.ROLES[pos % 5] +
        '. Undo to revert.',
    );
  }
  function stress() {
    const enabled = [...prior.w]
      .filter(([k, m]) => !prior.retired.has(k) && m)
      .map(([n]) => n)
      .sort();
    panel(
      'What if they ban it?',
      `<p>Select up to ten extra exclusions to test. The rehearsal stays intact. These exclusions apply only to the next-game forecast.</p>
 <div class="testline"><b>${look.filled}/10 seats fit</b><span>${remove.length} removed</span></div>
 <div class="chipset">${enabled.map((n) => button('take', h(n), 'chip' + (remove.includes(n) ? ' off' : ''), n, `aria-pressed="${remove.includes(n)}"`)).join('')}</div>
 <div class="inline mt">${button('close', 'View lineup', 'primary')}${button('clear', 'Clear test', 'textbtn')}</div>`,
      'SENSITIVITY · GAME ' + (book.games.length + 1),
    );
  }
  function availability() {
    const sections = [
      ['Retired before this game', [...view.past]],
      ['Locked this game', view.locked.map(([n]) => n)],
      ['Banned this game only', view.bans],
      [
        'Still available for either side',
        [...view.w.keys()].filter((k) => !view.past.has(k) && !view.used.has(k)),
      ],
    ];
    panel(
      'Series pool',
      `<p>Picks retire a name for both sides. Bans clear at the start of every game. A name may still be legal but outside a team’s practice pool.</p>
 ${sections.map(([label, names]) => `<h4>${label} · ${names.length}</h4><p>${names.length ? seatList(names.sort()) : 'None'}</p>`).join('')}
 ${button('page', 'Edit pools ' + I('arrow'), 'outline', 'pool')}`,
      'GAME ' + book.games.length,
    );
  }
  function saveWindow() {
    const name = `G${book.games.length} · ${at.moves.length}/20 · ${at.moves.filter(Boolean).slice(-1)[0] || 'Opening'}`;
    panel(
      'Save this line',
      `<p>This captures the locked picks, moves, pools and score. Previews and temporary exclusions will not be saved with this line.</p>
 ${inputLabel('Plan name', `<input id="planName" maxlength="60" value="${h(name)}">`)}
 ${button('saveNow', I('save') + ' Save plan', 'primary wide')}`,
      'IN THIS BROWSER · ' + saved.length + '/18',
    );
    $('#planName').select();
  }
  function files() {
    panel(
      'Saved plans',
      `<p>Keep up to 18 lines in this browser. Download a file to move a plan to another computer.</p>
 <div class="inline">${button('save', I('save') + ' Save this line', 'outline')}<label class="outline file">Open JSON<input id="jsonfile" type="file" accept=".json,application/json"></label></div>
 ${
   !saved.length
     ? empty('No saved lines yet. Your active draft is stored separately.')
     : saved
         .map(({ name, book: b }, i) => {
           const score = D.replay(b).score;
           return `<div class="snap"><div><b>${h(name)}</b><small>${h(b.teams[0])} ${score[0]}–${score[1]} ${h(b.teams[1])} · G${b.games.length}</small></div>
  ${button('recover', 'Open', 'textbtn', i)}${button('backup', I('export'), 'plain', i, 'aria-label="Download saved plan ' + (i + 1) + '"')}
  ${button('removePlan', I('close'), 'plain', i, 'aria-label="Remove saved plan ' + (i + 1) + '"')}</div>`;
         })
         .join('')
 }`,
      'LOCAL WORKBOOK',
    );
  }
  function saveFile(value, name, type) {
    const a = document.createElement('a'),
      url = URL.createObjectURL(new Blob([value], { type }));
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  const archive = (b) =>
    saveFile(
      JSON.stringify(b, null, 2) + '\n',
      'fifth-seat-g' + b.games.length + '-t' + D.last(b).moves.length + '.json',
      'application/json',
    );
  function getFile() {
    panel(
      'Take the plan with you',
      `<p>The JSON file captures only the locked decisions. Reopen it under Plans, or use the independent audit tool. The printable sheet includes the next-game projection and test bans when that projection is visible.</p>
 <div class="results">
 ${button('downloadJSON', I('export') + ' Download active line · JSON', 'primary wide')}
 ${button('downloadCSV', I('export') + ' Champion pools · CSV', 'outline wide')}
 ${button('print', I('print') + ' Print or save PDF', 'outline wide')}
 </div><p class="muted">Files contain your team names, call signs and selections. Nothing is sent to a server.</p>`,
      'G' + book.games.length + ' · ' + at.moves.length + ' LOCKED TURNS',
    );
  }
  function print() {
    card.close();
    const before = screen;
    screen = 'draft';
    draw();
    const sheet = document.createElement('article');
    sheet.className = 'sheet';
    sheet.innerHTML = `<div class="lineCap"><h2>Fifth Seat · BO${book.best}</h2>${dot(0)} ${view.score.join(' : ')} ${dot(1)}</div>
 <p>Pre-match workbook · ${demoSource() ? 'Practice data · fictional call signs' : 'Custom pool'} · ${book.pool.length} names</p>
 ${book.games
   .map(
     (
       game,
       i,
     ) => `<section><div class="lineCap"><h3>Game ${i + 1}</h3><b>${teams(game.blue)} blue · ${teams(game.first)} first</b>
 <span>${game.winner === null ? 'Rehearsal' : teams(game.winner) + ' wins'}</span></div>
 ${[0, 1]
   .map(
     (s) =>
       `<p><b>${teams(s)}</b> · ${game.moves
         .map((name, j) => {
           const a = D.action(game, j);
           return a.team === s
             ? `${n2(j + 1)}. ${a.pick ? h(name) : '<s>' + h(name ?? 'Pass') + '</s>'}`
             : '';
         })
         .filter(Boolean)
         .join(' · ')}</p>`,
   )
   .join('')}</section>`,
   )
   .join('')}
 <p>Numbered in turn order. Struck names are single-game bans.</p>
 ${
   look
     ? `<section><h3>Game ${book.games.length + 1} · ${at.moves.length === 19 ? 'if ' + h(focus) + ' is picked' : 'after locks'}</h3><p>Test bans · ${remove.length ? seatList(remove) : 'None'} · ${look.filled}/10 distinct picks</p>${assignment(look)}
 <p>Tightest group · ${look.limit.seats.map(numSlot).join(' + ')} · ${seatList(look.limit.names)}</p></section>`
     : ''
 }`;
    document.body.appendChild(sheet);
    try {
      window.print();
    } finally {
      sheet.remove();
      screen = before;
      draw();
    }
  }
  function fresh() {
    panel(
      'Start a new series',
      `<p>Choose the teams and starting order. Switch both independently in later games. Save your current line first to keep it across reloads.</p>
 <div class="lined">${[0, 1].map((s) => inputLabel(s ? 'Away team' : 'Home team', `<input id="team${s}" maxlength="31" value="${teams(s)}">`)).join('')}
 ${sides(0, 0)}
 ${inputLabel('Series', '<select id="best"><option value="5">Best of 5</option><option value="3">Best of 3</option></select>')}
 ${inputLabel('Practice pool', '<select id="source"><option value="mine">Current pool</option><option value="sample">Practice aliases</option></select>')}</div>
 ${button('begin', 'Start game 1 ' + I('arrow'), 'primary wide')}`,
      'WORKBOOK',
    );
  }
  function editName(i = -1) {
    const row = book.pool[i] || ['', '', ''];
    const inputs = [1, 2].map(
      (t) =>
        `<fieldset><legend>${teams(t - 1)}</legend>${marks.map((k, j) => `<label class="roletick"><input type="checkbox" name="side${t}" value="${k}" ${row[t].includes(k) ? 'checked' : ''}>${D.ROLES[j]}</label>`).join('')}</fieldset>`,
    );
    panel(
      i < 0 ? 'Add a call sign' : 'Update a call sign',
      `<p>Check every practised role. A name with no roles can still be banned.</p>
 ${inputLabel('Champion', `<input id="editName" maxlength="31" value="${h(row[0])}">`)}
 ${inputs.join('')}
 <div class="inline mt">${button('applyName', 'Apply changes', 'primary', i)}
 ${i >= 0 ? button('removeRow', 'Remove', 'textbtn', i) : ''}</div>`,
      'CHAMPION POOLS',
    );
  }
  function tableEntry() {
    panel(
      'Paste your pools',
      `<p>Columns are champion, home and away. Paste CSV or tab-separated cells with the header. Use T for top, J for jungle, M for mid, B for bot and S for support. TM means top or mid. Leave a team cell empty for no role.</p>
 ${inputLabel('Table · up to 256 rows', `<textarea id="table" rows="9" spellcheck="false">${h(csv())}</textarea>`)}
 <p>Replacing names used in a draft requires a new series. The home and away order is ${teams(0)}, then ${teams(1)}.</p>
 <div class="inline">${button('applyTable', 'Update current', 'primary')}${button('newTable', 'New series with table', 'outline')}</div>`,
      'IMPORT',
    );
  }
  function help() {
    panel(
      'Rehearse the decider',
      `<p>Fifth Seat is a scratchpad for a coach. Try the starting position before loading your own pools.</p>
 <ol><li>Harbor trails 1–2. Look at the two candidates for the final pick of game 4. Select Vale.</li>
 <li>Game 5 shows ten positions with choices, but two depend on Cairn. Open the proof or click either highlighted position.</li>
 <li>Preview Reed instead. Test a ban on Vale. Clear the test and lock Reed.</li>
 <li>Choose Harbor as the winner, then set map side and first pick for game 5 independently. Use Draft log to revisit an earlier turn.</li>
 <li>Use Find a flex to test practice changes. Only adopt a new role if your player can play it.</li><li>Save labelled branches under Plans. Export JSON to keep a copy, or print a briefing.</li></ol>
 <p><b>Keyboard</b> Use Tab to move and Enter to act. A slash focuses search where available. Ctrl or ⌘ Z undoes a change. Add Shift to redo.</p>
 <div class="inline">${button('sample', 'Load practice case', 'primary')}${button('method', 'Method & limits', 'textbtn')}</div>`,
      'FIFTH SEAT · GUIDE',
    );
  }
  function method() {
    panel(
      'What we can prove',
      `<p><b>Coach rehearsal only.</b> Two rosters, five roles each. Call signs in the sample are invented. No live data, patch rankings, scouting records or win probabilities.</p>
 <h4>Current game</h4><p>First selection separates map side from pick priority. The first drafter is A. Bans go ABABAB, picks ABBAAB, bans BABA, picks BAAB. Each pick must fit a distinct practised role, but flex picks can move. The tool allows a strategically bad ban and warns you.</p>
 <h4>Following game</h4><p>Both teams lose all picks, while bans expire. A maximum matching pairs open seats with distinct eligible names. Every nonempty group of seats is also checked. A group with fewer choices than seats proves a gap. With full coverage, the least spare capacity is the number of arbitrary further removals the lineup can always survive.</p>
 <h4>One extra role</h4><p>A new flex helps every tight group only if its new role belongs to every such group and its name is absent from their combined options. The tool checks the revised pool before suggesting a drill. Role suitability is a coaching decision.</p><h4>Boundaries</h4><p>Coverage means a legal joint lineup exists before opponents act. It does not guarantee that outcome in an adversarial draft or across later games. The model does not score synergies or predict results. Edit pools when the coaching assumptions change.</p>
 <p>Practice files stay in your browser. Keep an exported copy before clearing site data.</p>
 <p><a href="https://lolesports.com/en-PH/news/fearless-draft-takes-over-2025" target="_blank" rel="noopener noreferrer">Fearless rules ↗</a> · <a href="https://lolesports.com/news/2026-nacl-spring-split-primer" target="_blank" rel="noopener noreferrer">First selection ↗</a></p>`,
      'METHOD & LIMITS',
    );
  }
  function closeChange(b, tip) {
    const before = D.clean(b);
    card.close();
    mutate(before, tip);
    window.scrollTo(0, 0);
  }
  function updateRosters(b, tip = 'Pool updated.') {
    const clean = D.clean(b),
      position = window.scrollY,
      term = $('#poolFind')?.value || '';
    card.close();
    mutate(clean, tip);
    screen = 'pool';
    draw();
    $('#poolFind').value = term;
    $('#poolbody').innerHTML = poolRows(term);
    window.scrollTo(0, position);
  }
  function rewind(i, j) {
    if (i === book.games.length - 1 && j === at.moves.length - 1 && at.winner === null) {
      closeChange(D.rewind(book, i, j));
      return;
    }
    panel(
      'Rewind to turn ' + (j + 1) + '?',
      `<p>Game ${i + 1} will resume before this decision. All later turns and results will leave the active line. You can undo, or save a copy before rewinding.</p>
 <div class="inline">${button('acceptFork', 'Rewind', 'primary', i + '-' + j)}${button('save', 'Save a copy first', 'outline')}</div>`,
      'DRAFT LOG',
    );
  }
  function choose(v) {
    if (!opts.includes(v)) return;
    const old = $('#options')?.scrollTop || 0;
    focus = v;
    remove = [];
    draw();
    const list = $('#options');
    if (list) {
      list.scrollTop = old;
      const match = [...list.querySelectorAll('button')].find((x) => x.dataset.n === v);
      if (match) match.focus({ preventScroll: true });
    }
    if (look && innerWidth <= 840)
      say(v + ' · ' + look.filled + '/10 seats in game ' + (book.games.length + 1));
  }
  function directError(e) {
    const msg = e instanceof Error ? e.message : 'The plan could not be loaded.';
    if (card.open && $('#invalid')) $('#invalid').textContent = msg;
    else say(msg, true);
  }
  function click(doThis, v) {
    const i = Number(v);
    switch (doThis) {
      case 'close':
        card.close();
        break;
      case 'page':
        card.close();
        screen = v;
        draw();
        window.scrollTo(0, 0);
        break;
      case 'sample':
        panel(
          'Load the last-pick exercise?',
          `<p>Resume at game 4 with Harbor trailing 1–2. You can undo this switch or save your current plan first.</p><div class="inline">${button('loadDemo', 'Start exercise', 'primary')}${button('save', 'Save current', 'outline')}</div>`,
          'PRACTICE DATA',
        );
        break;
      case 'loadDemo':
        closeChange(demo());
        break;
      case 'enable':
        ready = true;
        commit();
        draw();
        if (!savedOK) say('The browser refused this save. Export a JSON backup.', true);
        break;
      case 'focus':
        choose(v);
        break;
      case 'lock':
        if (!focus || !visibleChoices().includes(focus) || !D.can(view, focus)) return;
        mutate(D.play(book, focus));
        break;
      case 'skip':
        mutate(D.play(book, null));
        break;
      case 'won':
        mutate(D.result(book, i));
        break;
      case 'next':
        mutate(D.advance(book, +$('#next-first').value, +$('#next-blue').value));
        break;
      case 'order': {
        const fixed = at.winner !== null;
        panel(
          'Side and pick order',
          `<p>The side of the map and first pick are separate choices. ${fixed ? 'The result has been recorded.' : at.moves.length ? 'Rewind to turn one to change who picks first.' : 'Either team may pick first on either side.'}</p>
    <div class="lined">${sides(at.first, at.blue)}</div>
    <div class="inline">${!fixed ? button('setOrder', 'Apply', 'primary') : ''}${at.moves.length ? button('rewind', 'Rewind to turn 1', 'textbtn', '0') : ''}</div>`,
          'GAME ' + book.games.length,
        );
        $('#first').disabled = !!at.moves.length;
        $('#blue').disabled = fixed;
        break;
      }
      case 'setOrder':
        closeChange(D.setOrder(book, +$('#first').value, +$('#blue').value));
        break;
      case 'undo':
        onUndo();
        break;
      case 'redo':
        onUndo(true);
        break;
      case 'history':
        if (i === book.games.length - 1 && screen === 'log') {
          screen = 'draft';
          draw();
          window.scrollTo(0, 0);
          break;
        }
        screen = 'log';
        draw();
        $('#ledger' + i)?.scrollIntoView({ block: 'nearest' });
        break;
      case 'rewind':
        rewind(book.games.length - 1, i);
        break;
      case 'fork':
        rewind(...v.split('-').map(Number));
        break;
      case 'acceptFork':
        closeChange(D.rewind(book, ...v.split('-').map(Number)));
        break;
      case 'explain':
        certificate();
        break;
      case 'method':
        method();
        break;
      case 'help':
        help();
        break;
      case 'compare':
        compare();
        break;
      case 'previewFrom':
        card.close();
        q = '';
        role = '';
        choose(v);
        $('.chosen')?.scrollIntoView({ block: 'nearest' });
        break;
      case 'stress':
        stress();
        break;
      case 'drills':
        workout();
        break;
      case 'tryDrill':
        tryDrill(i);
        break;
      case 'clear':
        remove = [];
        card.close();
        draw();
        break;
      case 'take': {
        if (remove.includes(v)) remove = remove.filter((x) => x !== v);
        else if (remove.length < 10) remove.push(v);
        else throw Error('You can exclude at most ten names in this test.');
        const scroll = card.scrollTop;
        draw();
        stress();
        [...card.querySelectorAll('button')]
          .find((b) => b.dataset.n === v)
          ?.focus({ preventScroll: true });
        card.scrollTop = scroll;
        break;
      }
      case 'slot': {
        const names = look.teamSlots[i],
          highlight = look.limit.seats.includes(i);
        panel(
          numSlot(i),
          `<p>${names.length} trained ${names.length === 1 ? 'choice' : 'choices'} before new bans. The assignment fits ${look.filled} positions at once.</p>
   <div class="chipset">${names.map((n) => `<span class="chip">${h(n)}</span>`).join('') || 'No options left.'}</div>
   <p>Assigned · <b>${h(look.assigned[i] || 'No distinct name left')}</b></p>
   ${highlight ? '<p>This seat belongs to the tightest group.</p>' : ''}
   <div class="inline">${button('explain', 'See full proof', 'outline')}${button('stress', 'Test bans', 'outline')}</div>`,
          'GAME ' + (book.games.length + 1) + ' · SEAT',
        );
        break;
      }
      case 'availability':
        availability();
        break;
      case 'save':
        saveWindow();
        break;
      case 'saveNow': {
        const name = $('#planName').value.trim();
        if (!name) throw Error('Enter a short name.');
        if (saved.length >= 18)
          throw Error('18 lines are saved. Download and remove one before adding another.');
        saved.unshift({ name, book });
        commit();
        card.close();
        draw();
        say(
          savedOK ? 'Plan saved. Find it in Plans.' : 'Session only. Download to keep it.',
          !savedOK,
        );
        break;
      }
      case 'recover':
        closeChange(saved[i].book, 'Saved line restored.');
        break;
      case 'files':
        files();
        break;
      case 'removePlan':
        panel(
          'Remove a saved line?',
          `<p>Only “${h(saved[i].name)}” will be removed. The active draft will stay open.</p>
    <div class="inline">${button('delete', 'Remove', 'primary', i)}${button('files', 'Cancel', 'outline')}</div>`,
        );
        break;
      case 'delete':
        saved.splice(i, 1);
        commit();
        draw();
        files();
        break;
      case 'backup':
        archive(saved[i].book);
        break;
      case 'export':
        getFile();
        break;
      case 'downloadCSV':
        saveFile(csv() + '\n', 'fifth-seat-pools.csv', 'text/csv');
        break;
      case 'downloadJSON':
        archive(book);
        break;
      case 'print':
        print();
        break;
      case 'new':
        fresh();
        break;
      case 'begin':
        closeChange(
          D.newBook(
            $('#source').value === 'mine' ? book.pool : demo().pool,
            [$('#team0').value.trim(), $('#team1').value.trim()],
            +$('#best').value,
            +$('#first').value,
            +$('#blue').value,
          ),
        );
        break;
      case 'csv':
        tableEntry();
        break;
      case 'applyTable':
        updateRosters({ ...book, pool: D.poolCSV($('#table').value) });
        break;
      case 'newTable':
        closeChange(D.newBook(D.poolCSV($('#table').value), book.teams, book.best));
        break;
      case 'add':
        editName();
        break;
      case 'editName':
        editName(i);
        break;
      case 'toggleRole': {
        const [pos, t, c] = v.split('-'),
          b = D.clean(book);
        const row = b.pool[+pos],
          key = +t + 1;
        row[key] = row[key].includes(c) ? row[key].replace(c, '') : row[key] + c;
        updateRosters(b, '');
        [...document.querySelectorAll('.rolebtn')]
          .find((x) => x.dataset.n === v)
          ?.focus({ preventScroll: true });
        break;
      }
      case 'removeRow': {
        const b = D.clean(book);
        b.pool.splice(i, 1);
        updateRosters(b);
        break;
      }
      case 'applyName': {
        const name = $('#editName').value.trim(),
          b = D.clean(book);
        const line = [
          name,
          ...[1, 2].map((t) =>
            [...card.querySelectorAll('input[name="side' + t + '"]:checked')]
              .map((x) => x.value)
              .join(''),
          ),
        ];
        if (i < 0) b.pool.push(line);
        else {
          const old = b.pool[i][0];
          b.pool[i] = line;
          for (const g of b.games) g.moves = g.moves.map((x) => (x === old ? name : x));
        }
        updateRosters(b);
        break;
      }
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled) return;
    try {
      click(b.dataset.do, b.dataset.n ?? '');
    } catch (err) {
      directError(err);
    }
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'needle' || el.id === 'lane') {
      q = $('#needle').value;
      role = $('#lane').value;
      $('#options').innerHTML = pickRows();
      const shown = [...$('#options').querySelectorAll('button')];
      if (!shown.some((b) => b.dataset.n === focus)) {
        const value = shown[0]?.dataset.n;
        if (value) {
          const id = el.id,
            pos = el.selectionStart;
          choose(value);
          $('#' + id).focus({ preventScroll: true });
          if (id === 'needle') $('#' + id).setSelectionRange(pos, pos);
        } else if ($('#lock')) $('#lock').disabled = true;
      } else if ($('#lock')) $('#lock').disabled = false;
    }
    if (el.id === 'poolFind') $('#poolbody').innerHTML = poolRows(el.value);
    if (el.id === 'team0' || el.id === 'team1') {
      for (const id of ['#first', '#blue']) {
        $(id).options[0].textContent = $('#team0').value || 'Home';
        $(id).options[1].textContent = $('#team1').value || 'Away';
      }
    }
  });
  document.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.id !== 'jsonfile' || !el.files.length) return;
    try {
      const file = el.files[0];
      if (file.size > 350000) throw Error('This file exceeds the 350 kB plan limit.');
      const input = await file.text();
      const next = D.clean(JSON.parse(input));
      closeChange(next, 'Plan checked and opened.');
    } catch (err) {
      el.value = '';
      directError(
        err instanceof SyntaxError ? new Error('Choose a valid Fifth Seat JSON file.') : err,
      );
    }
  });
  document.addEventListener('keydown', (e) => {
    if (card.open) {
      if (e.key === 'Enter' && e.target.id === 'planName') {
        e.preventDefault();
        card.querySelector('[data-do="saveNow"]').click();
      }
      return;
    }
    if (e.target.matches('input,select,textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      onUndo(e.shiftKey);
    } else if (e.key === '/' && ($('#needle') || $('#poolFind'))) {
      e.preventDefault();
      ($('#needle') || $('#poolFind')).focus();
    }
  });
  loadLocal();
  commit();
  draw();
})();
