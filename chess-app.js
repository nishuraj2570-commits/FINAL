import {
  createInitialGameState,
  getLegalMovesForSquare,
  applyMove,
  undoMove,
  findKing,
  calculateMaterial
} from './chess-engine.js';
import { getPieceSVG, getPieceName } from './chess-pieces.js';

const STORAGE_KEY = 'sunday-chess-simple-v1';
const FILES = 'abcdefgh';
const OVER_STATUSES = new Set([
  'checkmate', 'stalemate', 'draw_insufficient', 'draw_repetition', 'draw_fifty'
]);

// Lightweight offline Web Audio SFX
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
  g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const sfx = {
  click: () => tone(620, 'triangle', 0.09, 0.045),
  move: () => tone(340, 'triangle', 0.16, 0.075),
  capture: () => {
    tone(220, 'triangle', 0.22, 0.1, 0);
    tone(420, 'triangle', 0.1, 0.05, 0.03);
  },
  castle: () => {
    tone(320, 'triangle', 0.15, 0.07, 0);
    tone(390, 'triangle', 0.15, 0.07, 0.09);
  },
  check: () => {
    tone(587.33, 'sine', 0.15, 0.18, 0);
    tone(880, 'sine', 0.1, 0.25, 0.05);
  },
  win: () => {
    tone(523.25, 'triangle', 0.16, 0.14, 0);
    tone(659.25, 'triangle', 0.16, 0.14, 0.09);
    tone(783.99, 'triangle', 0.18, 0.3, 0.18);
  }
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || !p.gameState || !Array.isArray(p.gameState.board)) return null;
    return p;
  } catch (_) {
    return null;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ gameState, sfxOn }));
  } catch (_) {}
}

// DOM
const boardEl = document.getElementById('board');
const pillWhite = document.getElementById('pill-white');
const pillBlack = document.getElementById('pill-black');
const advW = document.getElementById('adv-w');
const advB = document.getElementById('adv-b');
const turnBanner = document.getElementById('turn-banner');
const btnUndo = document.getElementById('btn-undo');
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

const promoModal = document.getElementById('promo-modal');
const promoChoices = document.getElementById('promo-choices');

const winModal = document.getElementById('win-modal');
const winTitle = document.getElementById('win-title');
const winSub = document.getElementById('win-sub');
const btnViewBoard = document.getElementById('btn-view-board');
const btnPlayAgain = document.getElementById('btn-play-again');

const saved = loadState();
let gameState = saved ? saved.gameState : createInitialGameState();
if (saved && typeof saved.sfxOn === 'boolean') sfxOn = saved.sfxOn;

let selected = null;
let legalMoves = [];
let pendingPromoMove = null;
let modalDismissed = false;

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

const isGameOver = () => OVER_STATUSES.has(gameState.status);

function handleTap(r, c) {
  if (isGameOver() || pendingPromoMove) return;

  if (selected) {
    if (selected.row === r && selected.col === c) {
      selected = null;
      legalMoves = [];
      render();
      return;
    }
    const chosen = legalMoves.find((m) => m.toRow === r && m.toCol === c);
    if (chosen) {
      if (chosen.isPromotion) {
        openPromotion(chosen);
      } else {
        commitMove(chosen);
      }
      return;
    }
  }

  const p = gameState.board[r][c];
  if (p && p.color === gameState.turn) {
    selected = { row: r, col: c };
    legalMoves = getLegalMovesForSquare(gameState, r, c);
  } else {
    selected = null;
    legalMoves = [];
  }
  render();
}

function openPromotion(move) {
  pendingPromoMove = move;
  promoChoices.textContent = '';
  for (const type of ['q', 'r', 'b', 'n']) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'promo-btn';
    btn.setAttribute('aria-label', `Promote to ${getPieceName(type)}`);
    btn.innerHTML = getPieceSVG(type, move.piece.color, 'staunton');
    btn.addEventListener('click', () => {
      const m = pendingPromoMove;
      pendingPromoMove = null;
      promoModal.classList.add('hidden');
      commitMove(m, type);
    });
    promoChoices.appendChild(btn);
  }
  promoModal.classList.remove('hidden');
}

function commitMove(move, promoType = 'q') {
  const res = applyMove(gameState, move, promoType);
  gameState = res.state;
  const ev = res.event;

  selected = null;
  legalMoves = [];
  modalDismissed = false;

  if (ev.isCheckmate || ev.isDraw) sfx.win();
  else if (ev.isCheck) sfx.check();
  else if (ev.isCastle) sfx.castle();
  else if (ev.isCapture) sfx.capture();
  else sfx.move();

  render();
  saveState();
}

function render() {
  const over = isGameOver();
  const checkKing = gameState.inCheck ? findKing(gameState.board, gameState.turn) : null;
  const last = gameState.lastMove;
  const moveMap = new Map();
  if (selected) {
    for (const m of legalMoves) moveMap.set(`${m.toRow},${m.toCol}`, m);
  }

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const btn = sqButtons[r][c];
      const p = gameState.board[r][c];
      const isSel = Boolean(selected && selected.row === r && selected.col === c);
      const isLast = Boolean(last && ((last.fromRow === r && last.fromCol === c) || (last.toRow === r && last.toCol === c)));
      const isChk = Boolean(checkKing && checkKing.row === r && checkKing.col === c);

      btn.classList.toggle('selected', isSel);
      btn.classList.toggle('last-move', !isSel && isLast);
      btn.classList.toggle('check', isChk);
      btn.setAttribute(
        'aria-label',
        p ? `${FILES[c]}${8 - r}, ${p.color === 'w' ? 'White' : 'Black'} ${getPieceName(p.type)}` : `${FILES[c]}${8 - r}`
      );
      btn.textContent = '';

      if (c === 0) {
        const rk = document.createElement('span');
        rk.className = 'coord-rank';
        rk.textContent = String(8 - r);
        btn.appendChild(rk);
      }
      if (r === 7) {
        const fl = document.createElement('span');
        fl.className = 'coord-file';
        fl.textContent = FILES[c];
        btn.appendChild(fl);
      }

      if (p) {
        const wrap = document.createElement('div');
        wrap.className = 'piece';
        wrap.innerHTML = getPieceSVG(p.type, p.color, 'staunton');
        btn.appendChild(wrap);
      }

      const cand = moveMap.get(`${r},${c}`);
      if (cand) {
        const hint = document.createElement('span');
        hint.className = cand.capture ? 'hint-ring' : 'hint-dot';
        btn.appendChild(hint);
      }
    }
  }

  const mat = calculateMaterial(gameState.captured);
  advW.textContent = mat.whiteAdvantage ? `+${mat.whiteAdvantage}` : '';
  advB.textContent = mat.blackAdvantage ? `+${mat.blackAdvantage}` : '';

  pillWhite.classList.toggle('active', !over && gameState.turn === 'w');
  pillBlack.classList.toggle('active', !over && gameState.turn === 'b');
  btnUndo.disabled = !(gameState.undoStack && gameState.undoStack.length > 0);

  turnBanner.className = 'turn-banner';
  if (over) {
    let title = 'Draw';
    let sub = gameState.reason || '';
    if (gameState.status === 'checkmate') {
      title = `${gameState.winner === 'w' ? 'White' : 'Black'} Wins!`;
      sub = 'Checkmate';
    }
    turnBanner.textContent = title;
    winTitle.textContent = title;
    winSub.textContent = sub;
    winModal.classList.toggle('hidden', modalDismissed);
  } else {
    winModal.classList.add('hidden');
    const name = gameState.turn === 'w' ? 'White' : 'Black';
    if (gameState.inCheck) {
      turnBanner.textContent = `${name} — Check!`;
      turnBanner.classList.add('in-check');
    } else {
      turnBanner.textContent = `${name}'s turn`;
    }
  }

  btnSfx.classList.toggle('muted', !sfxOn);
  btnSfx.setAttribute('aria-pressed', String(sfxOn));
}

function resetGame() {
  sfx.click();
  gameState = createInitialGameState();
  selected = null;
  legalMoves = [];
  pendingPromoMove = null;
  modalDismissed = false;
  promoModal.classList.add('hidden');
  winModal.classList.add('hidden');
  render();
  saveState();
}

btnUndo.addEventListener('click', () => {
  const prev = undoMove(gameState);
  if (!prev) return;
  sfx.click();
  gameState = prev;
  selected = null;
  legalMoves = [];
  modalDismissed = false;
  render();
  saveState();
});

btnNewGame.addEventListener('click', resetGame);
btnPlayAgain.addEventListener('click', resetGame);
btnViewBoard.addEventListener('click', () => {
  sfx.click();
  modalDismissed = true;
  winModal.classList.add('hidden');
});

btnSfx.addEventListener('click', () => {
  sfxOn = !sfxOn;
  if (sfxOn) sfx.click();
  render();
  saveState();
});

document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
render();
