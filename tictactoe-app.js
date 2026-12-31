(() => {
  'use strict';

  const STORAGE_KEY = 'sunday-ttt-save-v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
    [0, 4, 8], [2, 4, 6]             // diags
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
    g.gain.linearRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  const sfx = {
    x: () => tone(520, 'triangle', 0.16, 0.09),
    o: () => tone(392, 'sine', 0.18, 0.11),
    click: () => tone(640, 'triangle', 0.1, 0.05),
    win: () => {
      tone(523.25, 'triangle', 0.16, 0.14, 0.0);
      tone(659.25, 'triangle', 0.16, 0.14, 0.09);
      tone(783.99, 'triangle', 0.18, 0.30, 0.18);
    },
    draw: () => {
      tone(330, 'sine', 0.13, 0.14, 0.0);
      tone(294, 'sine', 0.13, 0.22, 0.12);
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
      if (!p || !Array.isArray(p.board) || p.board.length !== 9) return null;
      return p;
    } catch (_) {
      return null;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, sfxOn }));
    } catch (_) {}
  }

  const defaultState = () => ({
    board: Array(9).fill(null),
    turn: 'X',
    starter: 'X',
    winner: null,
    winLine: null,
    isDraw: false,
    scores: { X: 0, O: 0, D: 0 }
  });

  const saved = loadState();
  let state = saved || defaultState();
  if (saved && typeof saved.sfxOn === 'boolean') sfxOn = saved.sfxOn;

  const gridEl = document.getElementById('grid');
  const winLineSvg = document.getElementById('win-line-svg');
  const turnBanner = document.getElementById('turn-banner');
  const pillX = document.getElementById('pill-x');
  const pillO = document.getElementById('pill-o');
  const scoreX = document.getElementById('score-x');
  const scoreO = document.getElementById('score-o');
  const scoreDraw = document.getElementById('score-draw');
  const btnNewRound = document.getElementById('btn-new-round');
  const btnResetScores = document.getElementById('btn-reset-scores');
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

  const cellButtons = [];
  for (let i = 0; i < 9; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cell';
    btn.setAttribute('role', 'gridcell');
    btn.setAttribute('aria-label', `Cell ${i + 1}`);
    btn.addEventListener('click', () => handleTap(i));
    gridEl.appendChild(btn);
    cellButtons.push(btn);
  }

  function makeMarkSVG(player) {
    const svg = svgEl('svg', { viewBox: '0 0 100 100', class: 'mark-svg', 'aria-hidden': 'true' });
    if (player === 'X') {
      svg.appendChild(svgEl('line', { x1: 18, y1: 18, x2: 82, y2: 82, class: 'mark-stroke mark-x' }));
      svg.appendChild(svgEl('line', { x1: 82, y1: 18, x2: 18, y2: 82, class: 'mark-stroke mark-x' }));
    } else {
      svg.appendChild(svgEl('circle', { cx: 50, cy: 50, r: 34, class: 'mark-stroke mark-o' }));
    }
    return svg;
  }

  function checkOutcome(board) {
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], winLine: line, isDraw: false };
      }
    }
    if (board.every(Boolean)) {
      return { winner: null, winLine: null, isDraw: true };
    }
    return { winner: null, winLine: null, isDraw: false };
  }

  function drawWinStrike(line, winner) {
    winLineSvg.textContent = '';
    if (!line) return;
    const center = (idx) => ({
      x: (idx % 3) * 100 + 50,
      y: Math.floor(idx / 3) * 100 + 50
    });
    const p1 = center(line[0]);
    const p2 = center(line[2]);
    winLineSvg.appendChild(svgEl('line', {
      x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
      stroke: winner === 'X' ? '#d93b3b' : '#296ed1',
      class: 'win-stroke'
    }));
  }

  function render(onlyCellIdx = null) {
    const over = Boolean(state.winner || state.isDraw);
    const winSet = new Set(state.winLine || []);

    cellButtons.forEach((btn, i) => {
      const val = state.board[i];
      btn.disabled = over || Boolean(val);
      btn.classList.toggle('win-cell-x', state.winner === 'X' && winSet.has(i));
      btn.classList.toggle('win-cell-o', state.winner === 'O' && winSet.has(i));
      if (onlyCellIdx === null || onlyCellIdx === i) {
        btn.textContent = '';
        if (val) btn.appendChild(makeMarkSVG(val));
      }
      btn.setAttribute('aria-label', val ? `Cell ${i + 1}, ${val}` : `Cell ${i + 1}`);
    });

    drawWinStrike(state.winLine, state.winner);

    scoreX.textContent = String(state.scores.X);
    scoreO.textContent = String(state.scores.O);
    scoreDraw.textContent = String(state.scores.D);

    pillX.classList.toggle('active', !over && state.turn === 'X');
    pillO.classList.toggle('active', !over && state.turn === 'O');

    turnBanner.className = 'turn-banner';
    if (state.winner) {
      turnBanner.textContent = `${state.winner} Wins!`;
      turnBanner.classList.add(state.winner === 'X' ? 'win-x' : 'win-o');
    } else if (state.isDraw) {
      turnBanner.textContent = "It's a Draw!";
      turnBanner.classList.add('draw');
    } else {
      turnBanner.textContent = `${state.turn}'s turn`;
    }

    btnSfx.classList.toggle('muted', !sfxOn);
    btnSfx.setAttribute('aria-pressed', String(sfxOn));
  }

  function handleTap(idx) {
    if (state.winner || state.isDraw || state.board[idx]) return;
    const player = state.turn;
    state.board[idx] = player;

    const outcome = checkOutcome(state.board);
    if (outcome.winner) {
      state.winner = outcome.winner;
      state.winLine = outcome.winLine;
      state.scores[outcome.winner] += 1;
      sfx.win();
    } else if (outcome.isDraw) {
      state.isDraw = true;
      state.scores.D += 1;
      sfx.draw();
    } else {
      state.turn = player === 'X' ? 'O' : 'X';
      if (player === 'X') sfx.x();
      else sfx.o();
    }

    render(idx);
    saveState();
  }

  btnNewRound.addEventListener('click', () => {
    sfx.click();
    const nextStarter = state.starter === 'X' ? 'O' : 'X';
    state = {
      ...state,
      board: Array(9).fill(null),
      starter: nextStarter,
      turn: nextStarter,
      winner: null,
      winLine: null,
      isDraw: false
    };
    render();
    saveState();
  });

  btnResetScores.addEventListener('click', () => {
    sfx.click();
    state = defaultState();
    render();
    saveState();
  });

  btnSfx.addEventListener('click', () => {
    sfxOn = !sfxOn;
    if (sfxOn) sfx.click();
    render();
    saveState();
  });

  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  render();
})();
