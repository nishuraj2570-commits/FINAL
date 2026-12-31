(() => {
  'use strict';

  const STORAGE_KEY = 'plain-ludo-save-v1';
  const CELL = 100; // 15x15 board inside viewBox 0 0 1500 1500
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const COLORS = {
    red: { name: 'Red', fill: '#d93b3b', dark: '#a62525', light: '#fae2e2', startIdx: 0 },
    green: { name: 'Green', fill: '#279955', dark: '#196b3a', light: '#ddf3e6', startIdx: 13 },
    yellow: { name: 'Yellow', fill: '#eab51f', dark: '#b38509', light: '#fcf1cc', startIdx: 26 },
    blue: { name: 'Blue', fill: '#296ed1', dark: '#1a4d96', light: '#dfebfb', startIdx: 39 }
  };

  const SEATING = {
    2: ['red', 'yellow'],
    3: ['red', 'green', 'yellow'],
    4: ['red', 'green', 'yellow', 'blue']
  };

  // 52-square clockwise outer track (col, row) on 15x15 grid
  const OUTER_TRACK = [
    // Red side going UP (0..4)
    [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
    // Going LEFT along bottom of left arm (5..10)
    [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    // Left edge going UP (11..12)
    [0, 7], [0, 6],
    // Green side going RIGHT (13..17)
    [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
    // Going UP along left of top arm (18..23)
    [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
    // Top edge going RIGHT (24..25)
    [7, 0], [8, 0],
    // Yellow side going DOWN (26..30)
    [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
    // Going RIGHT along top of right arm (31..36)
    [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
    // Right edge going DOWN (37..38)
    [14, 7], [14, 8],
    // Blue side going LEFT (39..43)
    [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
    // Going DOWN along right of bottom arm (44..49)
    [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
    // Bottom edge going LEFT (50..51)
    [7, 14], [6, 14]
  ];

  // 4 colored starting squares + 4 star squares (8 steps ahead of each start)
  const START_INDICES = { 0: 'red', 13: 'green', 26: 'yellow', 39: 'blue' };
  const STAR_INDICES = new Set([8, 21, 34, 47]);
  const SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

  // 5-square colored home columns (steps 51..55)
  const HOME_COLUMNS = {
    red: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    yellow: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]]
  };

  // Corner yard origins (col, row) of the 6x6 yards
  const YARD_ORIGINS = {
    green: [0, 0],
    yellow: [9, 0],
    red: [0, 9],
    blue: [9, 9]
  };

  // 4 token home slots inside each 6x6 yard (in grid units relative to yard origin)
  const YARD_SLOTS = [
    [2.1, 2.1],
    [3.9, 2.1],
    [2.1, 3.9],
    [3.9, 3.9]
  ];

  // Positions inside the center finish triangles (in board SVG px) for up to 4 tokens
  const FINISH_SLOTS = {
    red: [[750, 845], [705, 868], [795, 868], [750, 808]],
    green: [[655, 750], [632, 705], [632, 795], [692, 750]],
    yellow: [[750, 655], [705, 632], [795, 632], [750, 692]],
    blue: [[845, 750], [868, 705], [868, 795], [808, 750]]
  };

  // Standard die pip coordinates on a 100x100 SVG viewBox
  const DIE_PIPS = {
    1: [[50, 50]],
    2: [[26, 26], [74, 74]],
    3: [[26, 26], [50, 50], [74, 74]],
    4: [[26, 26], [74, 26], [26, 74], [74, 74]],
    5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
    6: [[26, 24], [74, 24], [26, 50], [74, 50], [26, 76], [74, 76]]
  };

  // DOM References
  const homeScreen = document.getElementById('home-screen');
  const startScreen = document.getElementById('start-screen');
  const gameScreen = document.getElementById('game-screen');
  const btnOpenLudo = document.getElementById('btn-open-ludo');
  const btnBackHub = document.getElementById('btn-back-hub');
  const startActionsFresh = document.getElementById('start-actions-fresh');
  const startActionsResume = document.getElementById('start-actions-resume');
  const countButtons = Array.from(document.querySelectorAll('.count-btn'));
  const btnStart = document.getElementById('btn-start');
  const btnResume = document.getElementById('btn-resume');
  const btnStartNew = document.getElementById('btn-start-new');
  const btnHome = document.getElementById('btn-home');
  const btnNewGame = document.getElementById('btn-new-game');
  const btnMusic = document.getElementById('btn-music');
  const btnSfx = document.getElementById('btn-sfx');
  const Audio = window.LudoAudio;

  function syncAudioButtons() {
    if (!Audio) return;
    btnMusic.classList.toggle('muted', !Audio.musicOn);
    btnMusic.setAttribute('aria-pressed', String(Audio.musicOn));
    btnSfx.classList.toggle('muted', !Audio.sfxOn);
    btnSfx.setAttribute('aria-pressed', String(Audio.sfxOn));
  }

  const confirmModal = document.getElementById('confirm-modal');
  const btnConfirmCancel = document.getElementById('btn-confirm-cancel');
  const btnConfirmYes = document.getElementById('btn-confirm-yes');

  const winModal = document.getElementById('win-modal');
  const winSwatch = document.getElementById('win-swatch');
  const winTitle = document.getElementById('win-title');
  const winSubtitle = document.getElementById('win-subtitle');
  const btnKeepPlaying = document.getElementById('btn-keep-playing');
  const btnPlayAgain = document.getElementById('btn-play-again');

  const boardBase = document.getElementById('board-base');
  const boardHighlights = document.getElementById('board-highlights');
  const boardTokens = document.getElementById('board-tokens');

  const trays = {};
  const diceBoxes = {};
  const trayStatuses = {};
  const badgeRanks = {};
  for (const c of ['red', 'green', 'yellow', 'blue']) {
    trays[c] = document.querySelector(`.dice-tray[data-player="${c}"]`);
    diceBoxes[c] = document.querySelector(`.dice-box[data-player="${c}"]`);
    trayStatuses[c] = trays[c].querySelector('.tray-status');
    badgeRanks[c] = trays[c].querySelector('.badge-rank');
  }

  // App State
  let selectedCount = 4;
  let state = null;
  let isAnimating = false;
  let pendingTimeout = null;
  let diceRollTimer = null;
  let activeMoveOverride = null; // Used during hop animation: { color, tokenIdx, x, y }

  // Safe localStorage helpers
  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.players) || parsed.players.length < 2) return null;
      if (!parsed.tokens || typeof parsed.tokens !== 'object') return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function saveState() {
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota or private mode failures
    }
  }

  function clearSavedState() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      // Ignore
    }
  }

  function clearTimers() {
    if (pendingTimeout !== null) {
      clearTimeout(pendingTimeout);
      pendingTimeout = null;
    }
    if (diceRollTimer !== null) {
      clearInterval(diceRollTimer);
      diceRollTimer = null;
    }
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function ordinal(n) {
    if (n === 1) return '1st';
    if (n === 2) return '2nd';
    if (n === 3) return '3rd';
    return `${n}th`;
  }

  // Create a fresh game state
  function createFreshState(playerCount) {
    const players = SEATING[playerCount].slice();
    const tokens = {};
    for (const c of players) {
      tokens[c] = [-1, -1, -1, -1];
    }
    return {
      playerCount,
      players,
      activeIdx: 0,
      phase: 'roll', // 'roll' | 'move' | 'busy' | 'over'
      dieValue: null,
      consecutiveSixes: 0,
      tokens,
      winners: [],
      statusText: 'Tap to roll',
      statusNeutral: false
    };
  }

  // Draw the static 15x15 classic Ludo board SVG
  function buildBoardBase() {
    boardBase.textContent = '';

    // Outer background
    boardBase.appendChild(svgEl('rect', {
      x: 0, y: 0, width: 1500, height: 1500, fill: '#ffffff'
    }));

    // Draw 52 outer track squares
    OUTER_TRACK.forEach(([col, row], idx) => {
      const startColor = START_INDICES[idx];
      const fill = startColor ? COLORS[startColor].fill : '#ffffff';
      boardBase.appendChild(svgEl('rect', {
        x: col * CELL, y: row * CELL, width: CELL, height: CELL,
        fill, stroke: '#3b332b', 'stroke-width': 4
      }));

      // Subtle directional chevron inside start squares or crisp star inside safe squares
      if (startColor) {
        drawStartArrow(boardBase, col, row, startColor);
      } else if (STAR_INDICES.has(idx)) {
        drawStar(boardBase, col * CELL + 50, row * CELL + 50, 32, 13, '#6f6559', '#d8d0c0');
      }
    });

    // Draw 4 colored 5-square home columns
    for (const [color, squares] of Object.entries(HOME_COLUMNS)) {
      squares.forEach(([col, row]) => {
        boardBase.appendChild(svgEl('rect', {
          x: col * CELL, y: row * CELL, width: CELL, height: CELL,
          fill: COLORS[color].fill, stroke: '#3b332b', 'stroke-width': 4
        }));
      });
    }

    // Entry arrows pointing into home columns
    drawEntryArrow(boardBase, 7, 14, 'up', COLORS.red.fill);
    drawEntryArrow(boardBase, 0, 7, 'right', COLORS.green.fill);
    drawEntryArrow(boardBase, 7, 0, 'down', COLORS.yellow.fill);
    drawEntryArrow(boardBase, 14, 7, 'left', COLORS.blue.fill);

    // Draw 4 corner yards (6x6 each)
    for (const [color, [ox, oy]] of Object.entries(YARD_ORIGINS)) {
      const x = ox * CELL;
      const y = oy * CELL;
      boardBase.appendChild(svgEl('rect', {
        x, y, width: 600, height: 600,
        fill: COLORS[color].fill, stroke: '#3b332b', 'stroke-width': 5
      }));

      // Inner white square (4x4 centered inside 6x6)
      boardBase.appendChild(svgEl('rect', {
        x: x + 100, y: y + 100, width: 400, height: 400,
        rx: 26, ry: 26, fill: '#fffdf8', stroke: '#3b332b', 'stroke-width': 5
      }));

      // 4 circular token pads
      YARD_SLOTS.forEach(([sx, sy]) => {
        boardBase.appendChild(svgEl('circle', {
          cx: x + sx * CELL, cy: y + sy * CELL, r: 58,
          fill: COLORS[color].light, stroke: COLORS[color].fill, 'stroke-width': 6
        }));
      });
    }

    // Center 3x3 finish triangles
    const centerBorder = { stroke: '#3b332b', 'stroke-width': 5, 'stroke-linejoin': 'round' };
    boardBase.appendChild(svgEl('polygon', {
      points: '600,600 600,900 750,750', fill: COLORS.green.fill, ...centerBorder
    }));
    boardBase.appendChild(svgEl('polygon', {
      points: '600,600 900,600 750,750', fill: COLORS.yellow.fill, ...centerBorder
    }));
    boardBase.appendChild(svgEl('polygon', {
      points: '900,600 900,900 750,750', fill: COLORS.blue.fill, ...centerBorder
    }));
    boardBase.appendChild(svgEl('polygon', {
      points: '600,900 900,900 750,750', fill: COLORS.red.fill, ...centerBorder
    }));
    boardBase.appendChild(svgEl('circle', {
      cx: 750, cy: 750, r: 16, fill: '#fffdf8', stroke: '#3b332b', 'stroke-width': 4
    }));

    // Outer crisp frame border
    boardBase.appendChild(svgEl('rect', {
      x: 4, y: 4, width: 1492, height: 1492,
      fill: 'none', stroke: '#3b332b', 'stroke-width': 8
    }));
  }

  function drawStar(parent, cx, cy, outerR, innerR, stroke, fill) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      pts.push(`${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`);
    }
    parent.appendChild(svgEl('polygon', {
      points: pts.join(' '),
      fill, stroke, 'stroke-width': 3.5, 'stroke-linejoin': 'round'
    }));
  }

  function drawStartArrow(parent, col, row, color) {
    // Draw a subtle white star inside colored starting squares to clearly mark them safe
    drawStar(parent, col * CELL + 50, row * CELL + 50, 30, 12, '#ffffff', 'rgba(255,255,255,0.32)');
  }

  function drawEntryArrow(parent, col, row, dir, color) {
    const cx = col * CELL + 50;
    const cy = row * CELL + 50;
    let pts = '';
    if (dir === 'up') pts = `${cx},${cy - 22} ${cx - 20},${cy + 14} ${cx + 20},${cy + 14}`;
    if (dir === 'down') pts = `${cx},${cy + 22} ${cx - 20},${cy - 14} ${cx + 20},${cy - 14}`;
    if (dir === 'left') pts = `${cx - 22},${cy} ${cx + 14},${cy - 20} ${cx + 14},${cy + 20}`;
    if (dir === 'right') pts = `${cx + 22},${cy} ${cx - 14},${cy - 20} ${cx - 14},${cy + 20}`;
    parent.appendChild(svgEl('polygon', {
      points: pts, fill: color, opacity: 0.9
    }));
  }

  // Coordinate helpers
  function getGlobalIndex(color, pos) {
    return (COLORS[color].startIdx + pos) % 52;
  }

  function getSquareCenter(color, pos, tokenIdx) {
    if (pos === -1) {
      const [ox, oy] = YARD_ORIGINS[color];
      const [sx, sy] = YARD_SLOTS[tokenIdx];
      return { x: (ox + sx) * CELL, y: (oy + sy) * CELL };
    }
    if (pos >= 0 && pos <= 50) {
      const [col, row] = OUTER_TRACK[getGlobalIndex(color, pos)];
      return { x: col * CELL + 50, y: row * CELL + 50 };
    }
    if (pos >= 51 && pos <= 55) {
      const [col, row] = HOME_COLUMNS[color][pos - 51];
      return { x: col * CELL + 50, y: row * CELL + 50 };
    }
    // pos === 56 (finished)
    const [fx, fy] = FINISH_SLOTS[color][tokenIdx];
    return { x: fx, y: fy };
  }

  function getSquareGroupKey(color, pos) {
    if (pos === -1) return `yard:${color}`;
    if (pos >= 0 && pos <= 50) return `track:${getGlobalIndex(color, pos)}`;
    if (pos >= 51 && pos <= 55) return `home:${color}:${pos}`;
    return `finish:${color}`;
  }

  // Compute neat mini-grid offsets for multiple tokens sharing a square
  function getStackLayout(count) {
    if (count === 1) return { r: 33, offsets: [[0, 0]] };
    if (count === 2) return { r: 23, offsets: [[-22, 0], [22, 0]] };
    if (count === 3) return { r: 21, offsets: [[0, -18], [-22, 16], [22, 16]] };
    if (count === 4) return { r: 20, offsets: [[-21, -20], [21, -20], [-21, 20], [21, 20]] };
    if (count <= 6) {
      return {
        r: 17,
        offsets: [
          [-26, -18], [0, -18], [26, -18],
          [-26, 18], [0, 18], [26, 18]
        ]
      };
    }
    // Up to 9+ tokens (extreme safe-square crowding)
    const offsets = [];
    const cols = 3;
    const rows = Math.ceil(count / cols);
    const stepX = 27;
    const stepY = rows <= 3 ? 27 : 22;
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      offsets.push([
        (c - 1) * stepX,
        (r - (rows - 1) / 2) * stepY
      ]);
    }
    return { r: 14, offsets };
  }

  // Dice face SVG builder
  function renderDieSVG(value) {
    const svg = svgEl('svg', { viewBox: '0 0 100 100', class: 'die-svg', 'aria-hidden': 'true' });
    if (value && DIE_PIPS[value]) {
      for (const [cx, cy] of DIE_PIPS[value]) {
        svg.appendChild(svgEl('circle', { cx, cy, r: 9.5, fill: '#2c2620' }));
      }
    } else {
      // Ready state subtle center dot
      svg.appendChild(svgEl('circle', { cx: 50, cy: 50, r: 8, fill: '#c8bfb0' }));
    }
    return svg;
  }

  // Rules helpers
  function getActiveColor() {
    return state.players[state.activeIdx];
  }

  function isPlayerFinished(color) {
    return state.tokens[color].every((pos) => pos === 56);
  }

  function getMovableTokenIndices(color, dieValue) {
    const list = [];
    if (!dieValue || dieValue < 1 || dieValue > 6) return list;
    state.tokens[color].forEach((pos, idx) => {
      if (pos === -1) {
        if (dieValue === 6) list.push(idx);
      } else if (pos >= 0 && pos <= 55 && pos + dieValue <= 56) {
        list.push(idx);
      }
    });
    return list;
  }

  function getNextUnfinishedIndex(fromIdx) {
    const len = state.players.length;
    for (let i = 1; i <= len; i++) {
      const idx = (fromIdx + i) % len;
      if (!isPlayerFinished(state.players[idx])) return idx;
    }
    return -1;
  }

  // Render entire game UI
  function render() {
    if (!state) return;
    renderTrays();
    renderBoardHighlights();
    renderTokens();
  }

  function renderTrays() {
    const activeColor = getActiveColor();

    for (const c of ['red', 'green', 'yellow', 'blue']) {
      const tray = trays[c];
      const box = diceBoxes[c];
      const status = trayStatuses[c];
      const rankEl = badgeRanks[c];

      const isPlaying = state.players.includes(c);
      tray.classList.toggle('inactive-seat', !isPlaying);
      if (!isPlaying) continue;

      const winIdx = state.winners.indexOf(c);
      const isFinished = winIdx !== -1;
      const isTurn = !isFinished && state.phase !== 'over' && activeColor === c;
      const canRoll = isTurn && state.phase === 'roll' && !isAnimating;

      tray.classList.toggle('active-turn', isTurn);
      tray.classList.toggle('can-roll', canRoll);
      tray.classList.toggle('finished', isFinished);

      rankEl.textContent = isFinished ? `(${ordinal(winIdx + 1)})` : '';
      box.disabled = !canRoll;

      // Die display: show active player's value, or subtle blank pip for idle players
      const showVal = isTurn ? state.dieValue : null;
      box.textContent = '';
      box.appendChild(renderDieSVG(showVal));

      if (isTurn) {
        status.textContent = state.statusText || '';
        status.classList.toggle('neutral', Boolean(state.statusNeutral));
      } else if (isFinished) {
        status.textContent = 'Finished';
        status.classList.add('neutral');
      } else {
        status.textContent = '';
        status.classList.remove('neutral');
      }
    }
  }

  function renderBoardHighlights() {
    boardHighlights.textContent = '';
    if (!state || state.phase === 'over') return;

    const activeColor = getActiveColor();
    if (isPlayerFinished(activeColor)) return;

    const [ox, oy] = YARD_ORIGINS[activeColor];
    boardHighlights.appendChild(svgEl('rect', {
      x: ox * CELL + 12,
      y: oy * CELL + 12,
      width: 576,
      height: 576,
      rx: 18,
      ry: 18,
      fill: 'none',
      stroke: '#ffffff',
      'stroke-width': 12,
      class: 'active-yard-ring'
    }));
  }

  function renderTokens() {
    boardTokens.textContent = '';
    if (!state) return;

    const activeColor = getActiveColor();
    const movableSet = new Set(
      state.phase === 'move' && !isAnimating
        ? getMovableTokenIndices(activeColor, state.dieValue).map((i) => `${activeColor}:${i}`)
        : []
    );

    // Group tokens by shared square so multiple tokens scale down and arrange neatly
    const groups = new Map();
    const finishTokens = [];
    const yardTokens = [];

    for (const color of state.players) {
      state.tokens[color].forEach((pos, idx) => {
        if (activeMoveOverride && activeMoveOverride.color === color && activeMoveOverride.tokenIdx === idx) {
          return; // Drawn on top separately while animating
        }
        if (pos === -1) {
          yardTokens.push({ color, idx, pos });
        } else if (pos === 56) {
          finishTokens.push({ color, idx, pos });
        } else {
          const key = getSquareGroupKey(color, pos);
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push({ color, idx, pos });
        }
      });
    }

    const drawList = [];

    // Yard tokens
    for (const t of yardTokens) {
      const c = getSquareCenter(t.color, -1, t.idx);
      drawList.push({ ...t, x: c.x, y: c.y, r: 34, movable: movableSet.has(`${t.color}:${t.idx}`) });
    }

    // Track & Home column tokens
    for (const list of groups.values()) {
      const first = list[0];
      const base = getSquareCenter(first.color, first.pos, first.idx);
      const layout = getStackLayout(list.length);
      list.forEach((t, i) => {
        const [dx, dy] = layout.offsets[i] || [0, 0];
        drawList.push({
          ...t,
          x: base.x + dx,
          y: base.y + dy,
          r: layout.r,
          movable: movableSet.has(`${t.color}:${t.idx}`)
        });
      });
    }

    // Finished tokens inside center triangles
    for (const t of finishTokens) {
      const c = getSquareCenter(t.color, 56, t.idx);
      drawList.push({ ...t, x: c.x, y: c.y, r: 22, movable: false });
    }

    // Draw non-movable tokens first, then movable tokens on top for easy tapping
    drawList.sort((a, b) => Number(a.movable) - Number(b.movable));

    for (const t of drawList) {
      boardTokens.appendChild(createTokenNode(t.color, t.idx, t.x, t.y, t.r, t.movable));
    }

    // Draw actively hopping token on very top
    if (activeMoveOverride) {
      const { color, tokenIdx, x, y } = activeMoveOverride;
      boardTokens.appendChild(createTokenNode(color, tokenIdx, x, y, 36, false));
    }
  }

  function createTokenNode(color, tokenIdx, x, y, r, movable) {
    const g = svgEl('g', {
      class: `token-group${movable ? ' movable' : ''}`,
      'data-color': color,
      'data-token': tokenIdx
    });

    if (movable) {
      g.appendChild(svgEl('circle', {
        cx: x, cy: y, r: r + 13,
        fill: 'none',
        stroke: '#2c2620',
        'stroke-width': 6,
        class: 'token-pulse-ring'
      }));
      g.appendChild(svgEl('circle', {
        cx: x, cy: y, r: r + 9,
        fill: 'none',
        stroke: '#ffffff',
        'stroke-width': 4,
        class: 'token-pulse-ring'
      }));
    }

    // Ground shadow
    g.appendChild(svgEl('circle', {
      cx: x, cy: y + Math.max(3, r * 0.14), r: r,
      fill: 'rgba(28, 22, 16, 0.28)'
    }));

    // Outer white rim
    g.appendChild(svgEl('circle', {
      cx: x, cy: y, r: r,
      fill: '#ffffff',
      stroke: '#2c2620',
      'stroke-width': Math.max(3.5, r * 0.14)
    }));

    // Colored core
    g.appendChild(svgEl('circle', {
      cx: x, cy: y, r: r * 0.72,
      fill: COLORS[color].fill,
      stroke: COLORS[color].dark,
      'stroke-width': Math.max(2, r * 0.08)
    }));

    // Crisp specular dot
    g.appendChild(svgEl('circle', {
      cx: x - r * 0.22, cy: y - r * 0.22, r: r * 0.2,
      fill: 'rgba(255, 255, 255, 0.55)'
    }));

    if (movable) {
      // Generous invisible tap target for comfortable iPad touch
      g.appendChild(svgEl('circle', {
        cx: x, cy: y, r: Math.max(r + 18, 48),
        class: 'token-hit'
      }));
      g.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleTokenTap(color, tokenIdx);
      });
    }

    return g;
  }

  // Dice roll flow
  function handleRoll(color) {
    if (!state || isAnimating) return;
    if (state.phase !== 'roll') return;
    if (getActiveColor() !== color) return;

    if (Audio) Audio.playDiceRoll();
    isAnimating = true;
    const box = diceBoxes[color];
    box.disabled = true;
    box.classList.add('rolling');

    trayStatuses[color].textContent = 'Rolling…';
    trayStatuses[color].classList.remove('neutral');

    const finalValue = Math.floor(Math.random() * 6) + 1;
    let ticks = 0;

    diceRollTimer = setInterval(() => {
      ticks += 1;
      const tempVal = Math.floor(Math.random() * 6) + 1;
      box.textContent = '';
      box.appendChild(renderDieSVG(tempVal));
      if (ticks >= 7) {
        clearInterval(diceRollTimer);
        diceRollTimer = null;
        box.classList.remove('rolling');
        finishRoll(color, finalValue);
      }
    }, 55);
  }

  function finishRoll(color, dieValue) {
    state.dieValue = dieValue;
    if (Audio) Audio.playDiceLand(dieValue);

    if (dieValue === 6) {
      state.consecutiveSixes += 1;
      if (state.consecutiveSixes >= 3) {
        // Three 6s in a row forfeits the turn
        if (Audio) Audio.playThreeSixes();
        state.phase = 'busy';
        state.statusText = 'Three 6s!';
        state.statusNeutral = false;
        isAnimating = false;
        render();
        saveState();

        pendingTimeout = setTimeout(() => {
          advanceTurn();
        }, 950);
        return;
      }
    } else {
      state.consecutiveSixes = 0;
    }

    const movable = getMovableTokenIndices(color, dieValue);
    if (movable.length === 0) {
      if (Audio) Audio.playNoMoves();
      state.phase = 'busy';
      state.statusText = 'No moves';
      state.statusNeutral = true;
      isAnimating = false;
      render();
      saveState();

      pendingTimeout = setTimeout(() => {
        advanceTurn();
      }, 900);
      return;
    }

    state.phase = 'move';
    state.statusText = 'Tap a token';
    state.statusNeutral = false;
    isAnimating = false;
    render();
    saveState();
  }

  // Token movement with smooth square-by-square hopping animation
  function handleTokenTap(color, tokenIdx) {
    if (!state || isAnimating) return;
    if (state.phase !== 'move') return;
    if (getActiveColor() !== color) return;

    const movable = getMovableTokenIndices(color, state.dieValue);
    if (!movable.includes(tokenIdx)) return;

    const fromPos = state.tokens[color][tokenIdx];
    const toPos = fromPos === -1 ? 0 : fromPos + state.dieValue;
    const rolledSix = state.dieValue === 6;

    isAnimating = true;
    state.phase = 'busy';
    state.statusText = '';
    render();

    const stepSequence = fromPos === -1
      ? [[-1, 0]]
      : Array.from({ length: toPos - fromPos }, (_, i) => [fromPos + i, fromPos + i + 1]);

    animateStepSequence(color, tokenIdx, stepSequence, () => {
      activeMoveOverride = null;
      state.tokens[color][tokenIdx] = toPos;

      // Check capture on non-safe outer track squares
      let captured = false;
      if (toPos >= 0 && toPos <= 50) {
        const landingGlobal = getGlobalIndex(color, toPos);
        if (!SAFE_INDICES.has(landingGlobal)) {
          for (const opp of state.players) {
            if (opp === color) continue;
            state.tokens[opp].forEach((oppPos, oppIdx) => {
              if (oppPos >= 0 && oppPos <= 50 && getGlobalIndex(opp, oppPos) === landingGlobal) {
                state.tokens[opp][oppIdx] = -1;
                captured = true;
              }
            });
          }
        }
      }

      const reachedHome = toPos === 56;
      const finishedAll = isPlayerFinished(color);

      if (captured && Audio) Audio.playCapture();
      else if (reachedHome && !finishedAll && Audio) Audio.playHome();

      if (finishedAll) {
        if (Audio) Audio.playWin();
        if (!state.winners.includes(color)) {
          state.winners.push(color);
        }
        isAnimating = false;
        render();
        showWinModal(color, state.winners.indexOf(color) + 1);
        return;
      }

      const bonusRoll = rolledSix || captured || reachedHome;
      isAnimating = false;

      if (bonusRoll) {
        state.phase = 'roll';
        state.dieValue = null;
        if (captured) state.statusText = 'Capture! Roll again';
        else if (reachedHome) state.statusText = 'Home! Roll again';
        else state.statusText = 'Bonus roll!';
        state.statusNeutral = false;
        render();
        saveState();
      } else {
        advanceTurn();
      }
    });
  }

  function animateStepSequence(color, tokenIdx, steps, onDone) {
    let stepIndex = 0;

    function nextStep() {
      if (stepIndex >= steps.length) {
        onDone();
        return;
      }
      const [fromP, toP] = steps[stepIndex];
      const startPt = getSquareCenter(color, fromP, tokenIdx);
      const endPt = getSquareCenter(color, toP, tokenIdx);
      const duration = fromP === -1 ? 210 : 125;
      const arcHeight = fromP === -1 ? 56 : 34;
      const startTime = performance.now();

      if (Audio) {
        if (fromP === -1) Audio.playExitYard();
        else Audio.playHop(stepIndex);
      }

      function frame(now) {
        const rawT = Math.min(1, (now - startTime) / duration);
        // Smooth ease-in-out
        const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const x = startPt.x + (endPt.x - startPt.x) * t;
        const y = startPt.y + (endPt.y - startPt.y) * t - Math.sin(rawT * Math.PI) * arcHeight;
        activeMoveOverride = { color, tokenIdx, x, y };
        renderTokens();

        if (rawT < 1) {
          requestAnimationFrame(frame);
        } else {
          stepIndex += 1;
          nextStep();
        }
      }

      requestAnimationFrame(frame);
    }

    nextStep();
  }

  function advanceTurn() {
    const nextIdx = getNextUnfinishedIndex(state.activeIdx);
    if (nextIdx === -1) {
      state.phase = 'over';
      clearSavedState();
      render();
      return;
    }
    state.activeIdx = nextIdx;
    state.phase = 'roll';
    state.dieValue = null;
    state.consecutiveSixes = 0;
    state.statusText = 'Tap to roll';
    state.statusNeutral = false;
    isAnimating = false;
    render();
    saveState();
  }

  // Win modal handling
  function showWinModal(color, place) {
    const remaining = state.players.filter((c) => !isPlayerFinished(c));
    winSwatch.style.background = COLORS[color].fill;

    if (place === 1) {
      winTitle.textContent = `${COLORS[color].name} Wins!`;
      winSubtitle.textContent = 'All 4 tokens reached home.';
    } else {
      winTitle.textContent = `${COLORS[color].name} Finishes ${ordinal(place)}!`;
      winSubtitle.textContent = remaining.length <= 1
        ? `${COLORS[remaining[0]].name} finishes ${ordinal(state.players.length)}.`
        : 'All 4 tokens reached home.';
    }

    const canKeepPlaying = state.players.length >= 3 && remaining.length >= 2;
    btnKeepPlaying.classList.toggle('hidden', !canKeepPlaying);

    if (!canKeepPlaying) {
      state.phase = 'over';
      clearSavedState();
    } else {
      saveState();
    }

    winModal.classList.remove('hidden');
  }

  // Screen navigation
  function showHubScreen() {
    clearTimers();
    isAnimating = false;
    activeMoveOverride = null;
    confirmModal.classList.add('hidden');
    winModal.classList.add('hidden');
    if (Audio) Audio.stopMusic();
    startScreen.classList.remove('active');
    gameScreen.classList.remove('active');
    homeScreen.classList.add('active');
  }

  function showStartScreen() {
    clearTimers();
    isAnimating = false;
    activeMoveOverride = null;
    confirmModal.classList.add('hidden');
    winModal.classList.add('hidden');
    if (Audio) Audio.stopMusic();

    const saved = loadSavedState();
    const hasActiveSave = Boolean(saved && saved.phase !== 'over');
    startActionsFresh.classList.toggle('hidden', hasActiveSave);
    startActionsResume.classList.toggle('hidden', !hasActiveSave);

    if (saved && saved.playerCount) {
      setSelectedCount(saved.playerCount);
    }

    homeScreen.classList.remove('active');
    gameScreen.classList.remove('active');
    startScreen.classList.add('active');
  }

  function showGameScreen() {
    homeScreen.classList.remove('active');
    startScreen.classList.remove('active');
    gameScreen.classList.add('active');
    if (Audio) Audio.startMusic();
    render();
  }

  function startNewMatch(playerCount) {
    clearTimers();
    isAnimating = false;
    activeMoveOverride = null;
    confirmModal.classList.add('hidden');
    winModal.classList.add('hidden');
    state = createFreshState(playerCount);
    saveState();
    showGameScreen();
  }

  function setSelectedCount(count) {
    selectedCount = count;
    countButtons.forEach((btn) => {
      const isSel = Number(btn.dataset.count) === count;
      btn.classList.toggle('selected', isSel);
      btn.setAttribute('aria-pressed', String(isSel));
    });
  }

  // Event Listeners
  countButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (Audio) Audio.playClick();
      setSelectedCount(Number(btn.dataset.count));
    });
  });

  btnStart.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    startNewMatch(selectedCount);
  });
  btnStartNew.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    startNewMatch(selectedCount);
  });

  btnResume.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    const saved = loadSavedState();
    if (saved && saved.phase !== 'over') {
      state = saved;
      // Recover cleanly if page closed mid-animation/busy
      if (state.phase === 'busy') {
        advanceTurn();
      } else {
        showGameScreen();
      }
    } else {
      startNewMatch(selectedCount);
    }
  });

  btnMusic.addEventListener('click', () => {
    if (!Audio) return;
    Audio.setMusicOn(!Audio.musicOn);
    syncAudioButtons();
  });

  btnSfx.addEventListener('click', () => {
    if (!Audio) return;
    Audio.setSfxOn(!Audio.sfxOn);
    syncAudioButtons();
  });

  btnOpenLudo.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    showStartScreen();
  });

  btnBackHub.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    showHubScreen();
  });

  btnHome.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    if (state && state.phase !== 'over') {
      saveState();
    }
    showHubScreen();
  });

  btnNewGame.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    confirmModal.classList.remove('hidden');
  });

  btnConfirmCancel.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    confirmModal.classList.add('hidden');
  });

  btnConfirmYes.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    startNewMatch(state ? state.playerCount : selectedCount);
  });

  btnKeepPlaying.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    winModal.classList.add('hidden');
    advanceTurn();
  });

  btnPlayAgain.addEventListener('click', () => {
    if (Audio) Audio.playClick();
    startNewMatch(state ? state.playerCount : selectedCount);
  });

  for (const c of ['red', 'green', 'yellow', 'blue']) {
    diceBoxes[c].addEventListener('click', () => handleRoll(c));
  }

  // Prevent iPad Safari pinch-zoom gesture
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });

  // Initialize
  syncAudioButtons();
  buildBoardBase();
  showHubScreen();
})();
