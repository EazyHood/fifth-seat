/* Geometric crests. The artwork doesn't rely on a game's icons. */
window.Pins = (() => {
  'use strict';
  const art = {
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    back: 'M20 12H5m6 6-6-6 6-6',
    redo: 'M4 18v-3a7 7 0 0 1 7-7h9m-5-5 5 5-5 5',
    undo: 'M20 18v-3a7 7 0 0 0-7-7H4m5-5-5 5 5 5',
    help: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20zm-3-13a3 3 0 1 1 5 2c-1.5 1-2 1-2 3m0 3v.2',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    close: 'M5 5l14 14M5 19 19 5',
    save: 'M5 3h14v18l-7-5-7 5z',
    folder: 'M3 5h7l2 2h9v12H3zM3 10h17',
    ban: 'M5 5l14 14M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
    check: 'm4 12 5 5L20 6',
    export: 'M12 3v12m-5-5 5 5 5-5M3 14v6h18v-6',
    swap: 'M4 8h16l-4-4M20 16H4l4 4',
    caret: 'M6 9l6 6 6-6',
    spark: 'M3 12h4l3-8 4 16 3-8h4',
    reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    print: 'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM17 11h1',
    lock: 'M7 10V7a5 5 0 1 1 10 0v3M5 10h14v11H5zM12 14v3',
    list: 'M8 5h13M8 12h13M8 19h13M3 5h.3M3 12h.3M3 19h.3',
    info: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20zm0-11v6m0-10v.1',
    book: 'M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm-2 16a2 2 0 0 1 2-2h14M8 3v14M12 7h4',
  };
  const shapes = [
    'M2 22 13 3h6L8 22zm9 0 9-15 4 7-5 8z',
    'M4 3l7 7 2 9-7-5zm7-2 6 6-2 7-2-5zm6 15 6-9-1 10-9 7-4-5 5 2z',
    'M1 13 13 1l4 4L5 17zm7 7L20 8l4 4-12 12zm2-7 3-3 3 3-3 3z',
    'M3 20h5V9H3zm7 0h5V5h-5zm7 0h5V1h-5zm-14 2h19v2H3z',
    'M12 2 16 7l-4 4-4-4zm-11 5 9 6v5l-7-4zm22 0-9 6v5l7-4zm-11 8v-1l3 7-3 3-3-3z',
  ];
  function icon(name, size = 17) {
    return (
      '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" width="' +
      size +
      '" height="' +
      size +
      '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      art[name] +
      '"/></svg>'
    );
  }
  function role(i, size = 18) {
    return (
      '<svg class="crest" aria-hidden="true" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 25 25" fill="currentColor"><path d="' +
      shapes[i % 5] +
      '"/></svg>'
    );
  }
  function flag(i, size = 20) {
    return (
      '<svg class="flag" aria-hidden="true" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 32 32"><path fill="currentColor" d="' +
      (i === 0
        ? 'M2 6h28l-5 9H10l5 4h9l-8 10-6-6h3L4 14h17l2-3H5z'
        : 'M1 25 15 3l7 11-4 5-3-5-7 11zm11 0L24 8l7 17h-7l-2-5-3 5z') +
      '"/></svg>'
    );
  }
  function track() {
    return (
      '<svg class="track" aria-hidden="true" viewBox="0 0 860 300" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="currentColor" stroke-width="1">' +
      Array.from(
        { length: 15 },
        (_, i) =>
          '<path d="M-40 ' +
          (90 + i * 10) +
          'C60 ' +
          (270 + i * 5) +
          ' 195 ' +
          (-180 + i * 13) +
          ' 410 ' +
          (140 + i * 4) +
          'S790 ' +
          (i * 18 - 130) +
          ' 930 ' +
          (i * 4 + 90) +
          '"/>',
      ).join('') +
      '<path d="M430 -12V310M0 150h860" stroke-dasharray="4 7"/><circle cx="430" cy="150" r="110"/><circle cx="430" cy="150" r="115"/></g></svg>'
    );
  }
  return { icon, role, flag, track };
})();
