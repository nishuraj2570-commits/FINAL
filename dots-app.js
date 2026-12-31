(() => {
  'use strict';

  const STORAGE_KEY = 'sunday-dots-save-v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const PLAYERS = [
    { id: 0, name: 'Red', short: 'R', color: '#d93b3b', soft: '#f9dcdc' },
    { id: 1, name: 'Blue', short: 'B', color: '#296ed1', soft: '#d9e8fa' },
    { id: 2, name: 'Green', short: 'G', color: '#279955', soft: '#d6f0df' },
    { id: 3, name: 'Gold', short: 'Y', color: '#d69e10', soft: '#faf0cc' }
  ];

  // Minimal offline Web Audio SFX
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;
  let sfxOn = true;

  function ensureAudio() {
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function tone(freq, type, peak, dur, offset = 0) {
    if (!sfxOn) return;
    const c = ensureAudio();
    if (!c) return;
    const t = c.currentTime + offset;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  const sfx = {
    click: () => tone(620, 'triangle', 0.1, 0.045),
    line: () => tone(440, 'triangle', 0.14, 0.07),
    box: (count) => {
      tone(523.25, 'triangle', 0.18, 0.12, 0.0);
      tone(count >= 2 ? 783.99 : 659.25, 'sine', 0.18, 0.2, 0.06);
    },
    win: () => {
      tone(523.25, 'triangle', 0.16, 0.14, 0.0);
      tone(659.25, 'triangle', 0.16, 0.14, 0.09);
      tone(783.99, 'triangle', 0.18, 0.30, 0.18);
    }
  };

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (!p || !p.hEdges || !p.vEdges || !p.boxes) return null;
      return p;
    } catch (_) {
      return null;
    }
  }

  function saveState() {
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, sfxOn }));
    } catch (_) {}
  }

  function clearSave() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
  }

  function createMatch(playerCount, size) {
    const boxesN = size - 1;
    return {
      playerCount,
      size, // dots per side (4, 5, 6)
      turn: 0,
      hEdges: Array.from({ length: size }, () => Array(boxesN).fill(null)),
      vEdges: Array.from({ length: boxesN }, () => Array(size).fill(null)),
      boxes: Array.from({ length: boxesN }, () => Array(boxesN).fill(null)),
      scores: Array(playerCount).fill(0),
      lastEdge: null,
      statusText: '',
      over: false
    };
  }

  // DOM
  const setupScreen = document.getElementById('setup-screen');
  const gameScreen = document.getElementById('game-screen');
  const playerBtns = Array.from(document.querySelectorAll('#player-selector .sel-btn'));
  const sizeBtns = Array.from(document.querySelectorAll('#size-selector .sel-btn'));
  const btnStart = document.getElementById('btn-start');
  const btnResume = document.getElementById('btn-resume');
  const btnSetup = document.getElementById('btn-setup');
  const btnRestart = document.getElementById('btn-restart');
  const btnSfx = document.getElementById('btn-sfx');
  const btnMusic = document.getElementById('btn-music');
  const BGMusic = window.LudoAudio;

  function syncMusicBtn() {
    if (!BGMusic || !btnMusic) return;
    btnMusic.classList.toggle('muted', !BGMusic.musicOn);
    btnMusic.setAttribute('aria-pressed', String(BGMusic.musicOn));
  }

  if (btnMusic && BGMusic) {
    btnMusic.addEventListener('click', () => {
      BGMusic.setMusicOn(!BGMusic.musicOn);
      syncMusicBtn();
    });
    BGMusic.startMusic();
    syncMusicBtn();
  }
  const scoreRow = document.getElementById('score-row');
  const turnStatus = document.getElementById('turn-status');
  const dotsSvg = document.getElementById('dots-svg');
  const winModal = document.getElementById('win-modal');
  const winTitle = document.getElementById('win-title');
  const winScores = document.getElementById('win-scores');
  const btnWinSetup = document.getElementById('btn-win-setup');
  const btnWinAgain = document.getElementById('btn-win-again');

  let selPlayers = 2;
  let selSize = 5;
  let state = null;

  function syncSetup() {
    playerBtns.forEach((b) => b.classList.toggle('selected', Number(b.dataset.players) === selPlayers));
    sizeBtns.forEach((b) => b.classList.toggle('selected', Number(b.dataset.size) === selSize));
    const saved = loadState();
    btnResume.classList.toggle('hidden', !(saved && !saved.over));
  }

  function showSetup() {
    winModal.classList.add('hidden');
    syncSetup();
    gameScreen.classList.remove('active');
    setupScreen.classList.add('active');
  }

  function showGame() {
    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    render();
  }

  function claimCompletedBoxes(playerIdx) {
    const boxesN = state.size - 1;
    let gained = 0;
    for (let r = 0; r < boxesN; r++) {
      for (let c = 0; c < boxesN; c++) {
        if (state.boxes[r][c] !== null) continue;
        const top = state.hEdges[r][c] !== null;
        const bot = state.hEdges[r + 1][c] !== null;
        const left = state.vEdges[r][c] !== null;
        const right = state.vEdges[r][c + 1] !== null;
        if (top && bot && left && right) {
          state.boxes[r][c] = playerIdx;
          state.scores[playerIdx] += 1;
          gained += 1;
        }
      }
    }
    return gained;
  }

  function handleEdge(kind, r, c) {
    if (!state || state.over) return;
    const grid = kind === 'h' ? state.hEdges : state.vEdges;
    if (grid[r][c] !== null) return;

    const p = state.turn;
    grid[r][c] = p;
    state.lastEdge = `${kind}:${r}:${c}`;

    const gained = claimCompletedBoxes(p);
    const totalBoxes = (state.size - 1) * (state.size - 1);
    const claimed = state.scores.reduce((a, b) => a + b, 0);

    if (claimed === totalBoxes) {
      state.over = true;
      sfx.win();
      render();
      clearSave();
      showWin();
      return;
    }

    if (gained > 0) {
      sfx.box(gained);
      state.statusText = gained >= 2
        ? `${PLAYERS[p].name} claimed 2 boxes! Go again`
        : `${PLAYERS[p].name} got a box! Go again`;
    } else {
      sfx.line();
      state.turn = (p + 1) % state.playerCount;
      state.statusText = `${PLAYERS[state.turn].name}'s turn`;
    }

    render();
    saveState();
  }

  function showWin() {
    const maxScore = Math.max(...state.scores);
    const leaders = [];
    for (let i = 0; i < state.playerCount; i++) {
      if (state.scores[i] === maxScore) leaders.push(PLAYERS[i]);
    }
    if (leaders.length === 1) {
      winTitle.textContent = `${leaders[0].name} Wins!`;
      winTitle.style.color = leaders[0].color;
    } else {
      winTitle.textContent = `Tie: ${leaders.map((l) => l.name).join(' & ')}`;
      winTitle.style.color = '#2c2620';
    }
    winScores.textContent = state.scores
      .map((s, i) => `${PLAYERS[i].name}: ${s}`)
      .join('  ·  ');
    winModal.classList.remove('hidden');
  }

  function render() {
    if (!state) return;

    // Score chips
    scoreRow.textContent = '';
    for (let i = 0; i < state.playerCount; i++) {
      const p = PLAYERS[i];
      const chip = document.createElement('div');
      const isTurn = !state.over && state.turn === i;
      chip.className = `score-chip${isTurn ? ' active' : ''}`;
      if (isTurn) {
        chip.style.borderColor = p.color;
        chip.style.background = p.soft;
      }
      const left = document.createElement('span');
      left.className = 'chip-left';
      const dot = document.createElement('span');
      dot.className = 'chip-dot';
      dot.style.background = p.color;
      left.appendChild(dot);
      left.appendChild(document.createTextNode(p.name));

      const val = document.createElement('span');
      val.textContent = String(state.scores[i]);
      val.style.color = p.color;

      chip.appendChild(left);
      chip.appendChild(val);
      scoreRow.appendChild(chip);
    }

    const activePlayer = PLAYERS[state.turn];
    turnStatus.textContent = state.statusText || `${activePlayer.name}'s turn`;
    turnStatus.style.color = state.over ? '#2c2620' : activePlayer.color;

    btnSfx.classList.toggle('muted', !sfxOn);
    btnSfx.setAttribute('aria-pressed', String(sfxOn));

    // Render SVG board
    const N = state.size;
    const boxesN = N - 1;
    const step = 100;
    const pad = 42;
    const total = boxesN * step + pad * 2;
    dotsSvg.setAttribute('viewBox', `0 0 ${total} ${total}`);
    dotsSvg.textContent = '';

    const pos = (idx) => pad + idx * step;

    // 1. Filled Boxes
    for (let r = 0; r < boxesN; r++) {
      for (let c = 0; c < boxesN; c++) {
        const owner = state.boxes[r][c];
        if (owner === null) continue;
        const p = PLAYERS[owner];
        dotsSvg.appendChild(svgEl('rect', {
          x: pos(c) + 8, y: pos(r) + 8, width: step - 16, height: step - 16,
          rx: 12, ry: 12, fill: p.soft, stroke: p.color, 'stroke-width': 2.5,
          class: 'box-fill'
        }));
        const label = svgEl('text', {
          x: pos(c) + step / 2, y: pos(r) + step / 2 + 12,
          'text-anchor': 'middle',
          fill: p.color,
          'font-size': 36,
          'font-weight': 800,
          'font-family': '-apple-system, BlinkMacSystemFont, sans-serif'
        });
        label.textContent = p.short;
        dotsSvg.appendChild(label);
      }
    }

    // 2. Horizontal edges
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < boxesN; c++) {
        const x1 = pos(c), y1 = pos(r), x2 = pos(c + 1), y2 = pos(r);
        const owner = state.hEdges[r][c];
        if (owner === null) {
          const g = svgEl('g', { class: 'edge-group' });
          g.appendChild(svgEl('line', { x1: x1 + 14, y1, x2: x2 - 14, y2, class: 'edge-guide' }));
          const hit = svgEl('line', { x1: x1 + 8, y1, x2: x2 - 8, y2, class: 'edge-hit' });
          hit.addEventListener('pointerdown', (e) => { e.preventDefault(); handleEdge('h', r, c); });
          g.appendChild(hit);
          dotsSvg.appendChild(g);
        } else {
          dotsSvg.appendChild(svgEl('line', {
            x1, y1, x2, y2,
            stroke: PLAYERS[owner].color,
            class: 'edge-drawn'
          }));
        }
      }
    }

    // 3. Vertical edges
    for (let r = 0; r < boxesN; r++) {
      for (let c = 0; c < N; c++) {
        const x1 = pos(c), y1 = pos(r), x2 = pos(c), y2 = pos(r + 1);
        const owner = state.vEdges[r][c];
        if (owner === null) {
          const g = svgEl('g', { class: 'edge-group' });
          g.appendChild(svgEl('line', { x1, y1: y1 + 14, x2, y2: y2 - 14, class: 'edge-guide' }));
          const hit = svgEl('line', { x1, y1: y1 + 8, x2, y2: y2 - 8, class: 'edge-hit' });
          hit.addEventListener('pointerdown', (e) => { e.preventDefault(); handleEdge('v', r, c); });
          g.appendChild(hit);
          dotsSvg.appendChild(g);
        } else {
          dotsSvg.appendChild(svgEl('line', {
            x1, y1, x2, y2,
            stroke: PLAYERS[owner].color,
            class: 'edge-drawn'
          }));
        }
      }
    }

    // 4. Dots on top
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        dotsSvg.appendChild(svgEl('circle', {
          cx: pos(c), cy: pos(r), r: 10.5, fill: '#2c2620'
        }));
      }
    }
  }

  // Events
  playerBtns.forEach((b) => {
    b.addEventListener('click', () => {
      sfx.click();
      selPlayers = Number(b.dataset.players);
      syncSetup();
    });
  });

  sizeBtns.forEach((b) => {
    b.addEventListener('click', () => {
      sfx.click();
      selSize = Number(b.dataset.size);
      syncSetup();
    });
  });

  btnStart.addEventListener('click', () => {
    sfx.click();
    state = createMatch(selPlayers, selSize);
    saveState();
    showGame();
  });

  btnResume.addEventListener('click', () => {
    sfx.click();
    const saved = loadState();
    if (saved && !saved.over) {
      state = saved;
      if (typeof saved.sfxOn === 'boolean') sfxOn = saved.sfxOn;
      showGame();
    }
  });

  btnSetup.addEventListener('click', () => { sfx.click(); showSetup(); });
  btnWinSetup.addEventListener('click', () => { sfx.click(); showSetup(); });

  btnRestart.addEventListener('click', () => {
    sfx.click();
    state = createMatch(state.playerCount, state.size);
    saveState();
    render();
  });

  btnWinAgain.addEventListener('click', () => {
    sfx.click();
    winModal.classList.add('hidden');
    state = createMatch(state.playerCount, state.size);
    saveState();
    render();
  });

  btnSfx.addEventListener('click', () => {
    sfxOn = !sfxOn;
    if (sfxOn) sfx.click();
    render();
    saveState();
  });

  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  const saved = loadState();
  if (saved && typeof saved.sfxOn === 'boolean') sfxOn = saved.sfxOn;
  syncSetup();
})();
