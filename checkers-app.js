(() => {
  'use strict';

  const STORAGE_KEY = 'sunday-checkers-save-v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Offline Web Audio SFX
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
    move: () => tone(360, 'triangle', 0.16, 0.075),
    capture: () => {
      tone(290, 'triangle', 0.22, 0.1, 0.0);
      tone(520, 'sine', 0.16, 0.12, 0.05);
    },
    king: () => {
      tone(523.25, 'triangle', 0.16, 0.11, 0.0);
      tone(659.25, 'triangle', 0.16, 0.11, 0.07);
      tone(783.99, 'sine', 0.18, 0.22, 0.14);
    },
    win: () => {
      tone(523.25, 'triangle', 0.16, 0.14, 0.0);
      tone(659.25, 'triangle', 0.16, 0.14, 0.09);
      tone(783.99, 'triangle', 0.18, 0.28, 0.18);
    }
  };

  function makeInitialBoard() {
    const b = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) {
          if (r < 3) b[r][c] = { color: 'b', king: false };
          else if (r > 4) b[r][c] = { color: 'r', king: false };
        }
      }
    }
    return b;
  }

  function createGame() {
    return {
      board: makeInitialBoard(),
      turn: 'r', // Red moves first (bottom, moving UP)
      selected: null,
      chainPiece: null, // { r, c } during multi-jump
      lastMove: null,
      winner: null,
      winReason: ''
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (!p || !Array.isArray(p.board) || p.board.length !== 8) return null;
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

  const inBounds = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

  function getDirs(piece) {
    if (piece.king) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    return piece.color === 'r' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
  }

  function getCapturesForPiece(board, r, c) {
    const p = board[r][c];
    if (!p) return [];
    const caps = [];
    for (const [dr, dc] of getDirs(p)) {
      const mr = r + dr, mc = c + dc;
      const tr = r + dr * 2, tc = c + dc * 2;
      if (inBounds(tr, tc) && board[mr][mc] && board[mr][mc].color !== p.color && !board[tr][tc]) {
        caps.push({ fromR: r, fromC: c, toR: tr, toC: tc, capR: mr, capC: mc });
      }
    }
    return caps;
  }

  function getSimpleMovesForPiece(board, r, c) {
    const p = board[r][c];
    if (!p) return [];
    const moves = [];
    for (const [dr, dc] of getDirs(p)) {
      const tr = r + dr, tc = c + dc;
      if (inBounds(tr, tc) && !board[tr][tc]) {
        moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, capR: null, capC: null });
      }
    }
    return moves;
  }

  function getAllMoves(board, color, chainPiece) {
    if (chainPiece) {
      return getCapturesForPiece(board, chainPiece.r, chainPiece.c);
    }
    const allCaps = [];
    const allSimple = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p || p.color !== color) continue;
        allCaps.push(...getCapturesForPiece(board, r, c));
        allSimple.push(...getSimpleMovesForPiece(board, r, c));
      }
    }
    // Mandatory capture rule
    return allCaps.length > 0 ? allCaps : allSimple;
  }

  function countPieces(board) {
    let r = 0, b = 0;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const p = board[row][col];
        if (p) {
          if (p.color === 'r') r += 1;
          else b += 1;
        }
      }
    }
    return { r, b };
  }

  function makeCrownSVG() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'king-crown');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M3 18h18l1.2-9.5-5.7 3.8L12 5 7.5 12.3 1.8 8.5 3 18z');
    path.setAttribute('fill', '#f5c94d');
    path.setAttribute('stroke', '#5c4100');
    path.setAttribute('stroke-width', '1.6');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  // DOM
  const boardEl = document.getElementById('board');
  const pillRed = document.getElementById('pill-red');
  const pillDark = document.getElementById('pill-dark');
  const countRed = document.getElementById('count-red');
  const countDark = document.getElementById('count-dark');
  const turnBanner = document.getElementById('turn-banner');
  const btnNewGame = document.getElementById('btn-new-game');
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
  const winModal = document.getElementById('win-modal');
  const winTitle = document.getElementById('win-title');
  const winSub = document.getElementById('win-sub');
  const btnPlayAgain = document.getElementById('btn-play-again');

  const saved = loadState();
  let state = saved || createGame();
  if (saved && typeof saved.sfxOn === 'boolean') sfxOn = saved.sfxOn;

  const sqButtons = [];
  for (let r = 0; r < 8; r++) {
    const row = [];
    for (let c = 0; c < 8; c++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sq ${(r + c) % 2 === 0 ? 'sq-light' : 'sq-dark'}`;
      btn.setAttribute('role', 'gridcell');
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        handleTap(r, c);
      });
      boardEl.appendChild(btn);
      row.push(btn);
    }
    sqButtons.push(row);
  }

  function handleTap(r, c) {
    if (state.winner) return;
    if ((r + c) % 2 === 0) return;

    const available = getAllMoves(state.board, state.turn, state.chainPiece);
    const hasMandatoryCap = available.some((m) => m.capR !== null);

    // Check if tapping a legal destination for the selected piece
    if (state.selected) {
      const chosen = available.find(
        (m) => m.fromR === state.selected.r && m.fromC === state.selected.c && m.toR === r && m.toC === c
      );
      if (chosen) {
        executeMove(chosen);
        return;
      }
    }

    // Cannot deselect during mandatory multi-jump chain
    if (state.chainPiece) return;

    const piece = state.board[r][c];
    if (piece && piece.color === state.turn) {
      const pieceMoves = available.filter((m) => m.fromR === r && m.fromC === c);
      if (pieceMoves.length > 0) {
        state.selected = { r, c };
      } else if (hasMandatoryCap) {
        // Ignore non-capturing piece when a capture is required
        state.selected = null;
      } else {
        state.selected = null;
      }
      render();
    } else {
      state.selected = null;
      render();
    }
  }

  function executeMove(move) {
    const piece = state.board[move.fromR][move.fromC];
    state.board[move.fromR][move.fromC] = null;
    state.board[move.toR][move.toC] = piece;

    const isCapture = move.capR !== null;
    if (isCapture) {
      state.board[move.capR][move.capC] = null;
    }

    state.lastMove = { fromR: move.fromR, fromC: move.fromC, toR: move.toR, toC: move.toC };

    // Promote to King if reaching far rank
    let promoted = false;
    if (!piece.king && ((piece.color === 'r' && move.toR === 0) || (piece.color === 'b' && move.toR === 7))) {
      piece.king = true;
      promoted = true;
    }

    // Check multi-jump continuation (standard American checkers stops turn on kinging)
    if (isCapture && !promoted) {
      const moreCaps = getCapturesForPiece(state.board, move.toR, move.toC);
      if (moreCaps.length > 0) {
        state.chainPiece = { r: move.toR, c: move.toC };
        state.selected = { r: move.toR, c: move.toC };
        sfx.capture();
        render();
        saveState();
        return;
      }
    }

    // End turn
    state.chainPiece = null;
    state.selected = null;
    const nextTurn = state.turn === 'r' ? 'b' : 'r';
    const counts = countPieces(state.board);
    const nextMoves = getAllMoves(state.board, nextTurn, null);

    if (counts[nextTurn] === 0) {
      state.winner = state.turn;
      state.winReason = 'All opponent pieces captured.';
      sfx.win();
    } else if (nextMoves.length === 0) {
      state.winner = state.turn;
      state.winReason = 'Opponent has no legal moves.';
      sfx.win();
    } else {
      state.turn = nextTurn;
      if (promoted) sfx.king();
      else if (isCapture) sfx.capture();
      else sfx.move();
    }

    render();
    saveState();
  }

  function render() {
    const counts = countPieces(state.board);
    countRed.textContent = String(counts.r);
    countDark.textContent = String(counts.b);

    pillRed.classList.toggle('active', !state.winner && state.turn === 'r');
    pillDark.classList.toggle('active', !state.winner && state.turn === 'b');

    const available = state.winner ? [] : getAllMoves(state.board, state.turn, state.chainPiece);
    const mustJumpPieces = new Set(
      available.filter((m) => m.capR !== null).map((m) => `${m.fromR},${m.fromC}`)
    );
    const hasMandatoryCap = mustJumpPieces.size > 0;

    if (state.winner) {
      const name = state.winner === 'r' ? 'Red' : 'Black';
      turnBanner.textContent = `${name} Wins!`;
      winTitle.textContent = `${name} Wins!`;
      winTitle.style.color = state.winner === 'r' ? '#d43737' : '#2c2620';
      winSub.textContent = state.winReason;
      winModal.classList.remove('hidden');
    } else {
      winModal.classList.add('hidden');
      const name = state.turn === 'r' ? 'Red' : 'Black';
      turnBanner.textContent = state.chainPiece
        ? `${name}: Jump again!`
        : hasMandatoryCap
          ? `${name}: Must capture`
          : `${name}'s turn`;
    }

    const targets = new Map();
    if (state.selected) {
      available
        .filter((m) => m.fromR === state.selected.r && m.fromC === state.selected.c)
        .forEach((m) => targets.set(`${m.toR},${m.toC}`, m.capR !== null));
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const btn = sqButtons[r][c];
        const key = `${r},${c}`;
        const p = state.board[r][c];

        const isSel = Boolean(state.selected && state.selected.r === r && state.selected.c === c);
        const isLast = Boolean(
          state.lastMove &&
          ((state.lastMove.fromR === r && state.lastMove.fromC === c) ||
            (state.lastMove.toR === r && state.lastMove.toC === c))
        );

        btn.classList.toggle('selected', isSel);
        btn.classList.toggle('last-move', !isSel && isLast);
        btn.classList.toggle('must-jump', mustJumpPieces.has(key) && !isSel);
        btn.setAttribute(
          'aria-label',
          p ? `Row ${r + 1} column ${c + 1}, ${p.color === 'r' ? 'Red' : 'Black'}${p.king ? ' King' : ''}` : `Row ${r + 1} column ${c + 1}`
        );
        btn.textContent = '';

        if (p) {
          const pieceEl = document.createElement('div');
          pieceEl.className = `checker checker-${p.color}`;
          if (p.king) pieceEl.appendChild(makeCrownSVG());
          btn.appendChild(pieceEl);
        } else if (targets.has(key)) {
          const hint = document.createElement('span');
          hint.className = targets.get(key) ? 'hint-jump' : 'hint-dot';
          btn.appendChild(hint);
        }
      }
    }

    btnSfx.classList.toggle('muted', !sfxOn);
    btnSfx.setAttribute('aria-pressed', String(sfxOn));
  }

  function resetGame() {
    sfx.click();
    state = createGame();
    render();
    saveState();
  }

  btnNewGame.addEventListener('click', resetGame);
  btnPlayAgain.addEventListener('click', resetGame);

  btnSfx.addEventListener('click', () => {
    sfxOn = !sfxOn;
    if (sfxOn) sfx.click();
    render();
    saveState();
  });

  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  render();
})();
