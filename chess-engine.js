/**
 * chess-engine.js
 * Complete, zero-dependency standard chess rules engine for Sunday Tabletop Chess.
 * Board coordinates: row 0 = rank 8 (Black back rank, top), row 7 = rank 1 (White back rank, bottom).
 */

export const PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0
};

export const SORT_ORDER = {
  q: 0,
  r: 1,
  b: 2,
  n: 3,
  p: 4,
  k: 5
};

const FILES = 'abcdefgh';

export function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { color: cell.color, type: cell.type } : null)));
}

export function createEmptyBoard() {
  return Array.from({ length: 8 }, () => Array(8).fill(null));
}

export function createStartingBoard() {
  const board = createEmptyBoard();
  const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }
  return board;
}

export function inBounds(row, col) {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

export function oppositeColor(color) {
  return color === 'w' ? 'b' : 'w';
}

export function squareName(row, col) {
  return `${FILES[col]}${8 - row}`;
}

export function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

/**
 * Check if square (row, col) is attacked by any piece of `attackerColor`.
 */
export function isSquareAttacked(board, row, col, attackerColor) {
  // Pawn attacks
  const pawnRow = attackerColor === 'w' ? row + 1 : row - 1;
  if (inBounds(pawnRow, col - 1)) {
    const p = board[pawnRow][col - 1];
    if (p && p.color === attackerColor && p.type === 'p') return true;
  }
  if (inBounds(pawnRow, col + 1)) {
    const p = board[pawnRow][col + 1];
    if (p && p.color === attackerColor && p.type === 'p') return true;
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];
  for (const [dr, dc] of knightOffsets) {
    const r = row + dr;
    const c = col + dc;
    if (inBounds(r, c)) {
      const p = board[r][c];
      if (p && p.color === attackerColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (inBounds(r, c)) {
        const p = board[r][c];
        if (p && p.color === attackerColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal (Rook / Queen)
  const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthoDirs) {
    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal (Bishop / Queen)
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isInCheck(board, color) {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.row, king.col, oppositeColor(color));
}

function generatePseudoLegalMoves(state, row, col) {
  const { board, castling, enPassant } = state;
  const piece = board[row][col];
  if (!piece) return [];

  const moves = [];
  const { color, type } = piece;
  const enemy = oppositeColor(color);

  const pushMove = (toRow, toCol, extra = {}) => {
    moves.push({
      fromRow: row,
      fromCol: col,
      toRow,
      toCol,
      piece: { color, type },
      capture: extra.isEnPassant ? { color: enemy, type: 'p' } : board[toRow][toCol] ? { ...board[toRow][toCol] } : null,
      isCastle: extra.isCastle || null,
      isEnPassant: Boolean(extra.isEnPassant),
      isPromotion: Boolean(extra.isPromotion),
      promotion: null
    });
  };

  if (type === 'p') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    const promoRow = color === 'w' ? 0 : 7;

    // Single push
    const r1 = row + dir;
    if (inBounds(r1, col) && !board[r1][col]) {
      pushMove(r1, col, { isPromotion: r1 === promoRow });

      // Double push
      const r2 = row + dir * 2;
      if (row === startRow && inBounds(r2, col) && !board[r2][col]) {
        pushMove(r2, col);
      }
    }

    // Diagonal captures + En Passant
    for (const dc of [-1, 1]) {
      const tc = col + dc;
      if (!inBounds(r1, tc)) continue;
      const target = board[r1][tc];
      if (target && target.color === enemy) {
        pushMove(r1, tc, { isPromotion: r1 === promoRow });
      } else if (enPassant && enPassant.row === r1 && enPassant.col === tc) {
        // Verify adjacent enemy pawn exists
        const epPawn = board[row][tc];
        if (epPawn && epPawn.color === enemy && epPawn.type === 'p') {
          pushMove(r1, tc, { isEnPassant: true });
        }
      }
    }
  } else if (type === 'n') {
    const offsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1]
    ];
    for (const [dr, dc] of offsets) {
      const r = row + dr;
      const c = col + dc;
      if (!inBounds(r, c)) continue;
      const target = board[r][c];
      if (!target || target.color === enemy) {
        pushMove(r, c);
      }
    }
  } else if (type === 'b' || type === 'r' || type === 'q') {
    const dirs = [];
    if (type === 'b' || type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    if (type === 'r' || type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);

    for (const [dr, dc] of dirs) {
      let r = row + dr;
      let c = col + dc;
      while (inBounds(r, c)) {
        const target = board[r][c];
        if (!target) {
          pushMove(r, c);
        } else {
          if (target.color === enemy) pushMove(r, c);
          break;
        }
        r += dr;
        c += dc;
      }
    }
  } else if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = row + dr;
        const c = col + dc;
        if (!inBounds(r, c)) continue;
        const target = board[r][c];
        if (!target || target.color === enemy) {
          pushMove(r, c);
        }
      }
    }

    // Castling
    const homeRow = color === 'w' ? 7 : 0;
    if (row === homeRow && col === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
      const ksRight = color === 'w' ? castling.wK : castling.bK;
      if (
        ksRight &&
        !board[homeRow][5] &&
        !board[homeRow][6] &&
        board[homeRow][7] &&
        board[homeRow][7].color === color &&
        board[homeRow][7].type === 'r' &&
        !isSquareAttacked(board, homeRow, 5, enemy) &&
        !isSquareAttacked(board, homeRow, 6, enemy)
      ) {
        pushMove(homeRow, 6, { isCastle: 'K' });
      }

      const qsRight = color === 'w' ? castling.wQ : castling.bQ;
      if (
        qsRight &&
        !board[homeRow][3] &&
        !board[homeRow][2] &&
        !board[homeRow][1] &&
        board[homeRow][0] &&
        board[homeRow][0].color === color &&
        board[homeRow][0].type === 'r' &&
        !isSquareAttacked(board, homeRow, 3, enemy) &&
        !isSquareAttacked(board, homeRow, 2, enemy)
      ) {
        pushMove(homeRow, 2, { isCastle: 'Q' });
      }
    }
  }

  return moves;
}

function applyMoveToBoard(board, move, promotionType = 'q') {
  const next = cloneBoard(board);
  const moving = next[move.fromRow][move.fromCol];
  next[move.fromRow][move.fromCol] = null;

  if (move.isEnPassant) {
    next[move.fromRow][move.toCol] = null;
  }

  if (move.isCastle === 'K') {
    next[move.fromRow][5] = next[move.fromRow][7];
    next[move.fromRow][7] = null;
  } else if (move.isCastle === 'Q') {
    next[move.fromRow][3] = next[move.fromRow][0];
    next[move.fromRow][0] = null;
  }

  if (move.isPromotion) {
    next[move.toRow][move.toCol] = { color: moving.color, type: promotionType };
  } else {
    next[move.toRow][move.toCol] = moving;
  }

  return next;
}

export function getLegalMovesForSquare(state, row, col) {
  const piece = state.board[row][col];
  if (!piece || piece.color !== state.turn) return [];

  const pseudo = generatePseudoLegalMoves(state, row, col);
  return pseudo.filter((move) => {
    const nextBoard = applyMoveToBoard(state.board, move, 'q');
    return !isInCheck(nextBoard, state.turn);
  });
}

export function getAllLegalMoves(state, color = state.turn) {
  const tempState = color === state.turn ? state : { ...state, turn: color };
  const all = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = tempState.board[r][c];
      if (p && p.color === color) {
        all.push(...getLegalMovesForSquare(tempState, r, c));
      }
    }
  }
  return all;
}

/**
 * Generates a unique position key for threefold repetition detection:
 * piece placement + active turn + castling rights + valid en passant square.
 */
export function getPositionKey(state) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let rowStr = '';
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += empty;
          empty = 0;
        }
        rowStr += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) rowStr += empty;
    rows.push(rowStr);
  }

  const { wK, wQ, bK, bQ } = state.castling;
  const castleStr = `${wK ? 'K' : ''}${wQ ? 'Q' : ''}${bK ? 'k' : ''}${bQ ? 'q' : ''}` || '-';

  // Only record EP square if an enemy pawn can actually capture en passant legally
  let epStr = '-';
  if (state.enPassant) {
    const { row, col } = state.enPassant;
    const pawnRow = state.turn === 'w' ? row + 1 : row - 1;
    const canCaptureEP = [-1, 1].some((dc) => {
      const tc = col + dc;
      if (!inBounds(pawnRow, tc)) return false;
      const p = state.board[pawnRow][tc];
      if (!p || p.color !== state.turn || p.type !== 'p') return false;
      const moves = getLegalMovesForSquare(state, pawnRow, tc);
      return moves.some((m) => m.isEnPassant && m.toRow === row && m.toCol === col);
    });
    if (canCaptureEP) epStr = squareName(row, col);
  }

  return `${rows.join('/')} ${state.turn} ${castleStr} ${epStr}`;
}

export function isInsufficientMaterial(board) {
  const pieces = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type !== 'k') {
        pieces.push({ ...p, row: r, col: c });
      }
    }
  }

  if (pieces.length === 0) return true; // K vs K
  if (pieces.length === 1) {
    const t = pieces[0].type;
    return t === 'b' || t === 'n'; // K+B vs K or K+N vs K
  }
  if (pieces.length === 2) {
    const [a, b] = pieces;
    if (a.type === 'b' && b.type === 'b' && a.color !== b.color) {
      const aLight = (a.row + a.col) % 2 === 0;
      const bLight = (b.row + b.col) % 2 === 0;
      return aLight === bLight; // K+B vs K+B same color square
    }
  }
  return false;
}

export function calculateMaterial(captured) {
  const whiteScore = (captured.w || []).reduce((sum, type) => sum + PIECE_VALUES[type], 0);
  const blackScore = (captured.b || []).reduce((sum, type) => sum + PIECE_VALUES[type], 0);
  return {
    whiteCaptured: [...(captured.w || [])].sort((a, b) => SORT_ORDER[a] - SORT_ORDER[b]),
    blackCaptured: [...(captured.b || [])].sort((a, b) => SORT_ORDER[a] - SORT_ORDER[b]),
    whiteAdvantage: whiteScore > blackScore ? whiteScore - blackScore : 0,
    blackAdvantage: blackScore > whiteScore ? blackScore - whiteScore : 0
  };
}

export function inferCastlingRights(board) {
  const wKing = board[7][4];
  const bKing = board[0][4];
  return {
    wK: Boolean(wKing && wKing.color === 'w' && wKing.type === 'k' && board[7][7]?.color === 'w' && board[7][7]?.type === 'r'),
    wQ: Boolean(wKing && wKing.color === 'w' && wKing.type === 'k' && board[7][0]?.color === 'w' && board[7][0]?.type === 'r'),
    bK: Boolean(bKing && bKing.color === 'b' && bKing.type === 'k' && board[0][7]?.color === 'b' && board[0][7]?.type === 'r'),
    bQ: Boolean(bKing && bKing.color === 'b' && bKing.type === 'k' && board[0][0]?.color === 'b' && board[0][0]?.type === 'r')
  };
}

export function evaluateGameStatus(state) {
  const legalMoves = getAllLegalMoves(state, state.turn);
  const inCheck = isInCheck(state.board, state.turn);

  if (legalMoves.length === 0) {
    if (inCheck) {
      return {
        status: 'checkmate',
        winner: oppositeColor(state.turn),
        reason: 'Checkmate',
        inCheck: true
      };
    }
    return {
      status: 'stalemate',
      winner: null,
      reason: 'Stalemate',
      inCheck: false
    };
  }

  if (isInsufficientMaterial(state.board)) {
    return {
      status: 'draw_insufficient',
      winner: null,
      reason: 'Insufficient Material',
      inCheck
    };
  }

  const key = getPositionKey(state);
  if ((state.positionCounts[key] || 0) >= 3) {
    return {
      status: 'draw_repetition',
      winner: null,
      reason: 'Threefold Repetition',
      inCheck
    };
  }

  if (state.halfMoveClock >= 100) {
    return {
      status: 'draw_fifty',
      winner: null,
      reason: 'Fifty-Move Rule',
      inCheck
    };
  }

  return {
    status: inCheck ? 'check' : 'playing',
    winner: null,
    reason: inCheck ? 'Check' : null,
    inCheck
  };
}

export function createInitialGameState(customBoard = null, firstTurn = 'w') {
  const board = customBoard ? cloneBoard(customBoard) : createStartingBoard();
  const castling = customBoard ? inferCastlingRights(board) : { wK: true, wQ: true, bK: true, bQ: true };

  const state = {
    board,
    turn: firstTurn,
    castling,
    enPassant: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    captured: { w: [], b: [] }, // w = pieces captured BY White (black pieces), b = captured BY Black
    lastMove: null,
    moveHistory: [],
    positionCounts: {},
    undoStack: [],
    status: 'playing',
    winner: null,
    reason: null,
    inCheck: false,
    isCustomStart: Boolean(customBoard),
    hasMoved: false
  };

  const initialKey = getPositionKey(state);
  state.positionCounts[initialKey] = 1;

  const evalResult = evaluateGameStatus(state);
  state.status = evalResult.status;
  state.winner = evalResult.winner;
  state.reason = evalResult.reason;
  state.inCheck = evalResult.inCheck;

  return state;
}

function cloneSnapshot(state) {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    castling: { ...state.castling },
    enPassant: state.enPassant ? { ...state.enPassant } : null,
    halfMoveClock: state.halfMoveClock,
    fullMoveNumber: state.fullMoveNumber,
    captured: { w: [...state.captured.w], b: [...state.captured.b] },
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    moveHistory: [...state.moveHistory],
    positionCounts: { ...state.positionCounts },
    status: state.status,
    winner: state.winner,
    reason: state.reason,
    inCheck: state.inCheck,
    hasMoved: state.hasMoved
  };
}

function formatSimpleSAN(move, promotionType, gaveCheck, gaveMate) {
  if (move.isCastle === 'K') return `O-O${gaveMate ? '#' : gaveCheck ? '+' : ''}`;
  if (move.isCastle === 'Q') return `O-O-O${gaveMate ? '#' : gaveCheck ? '+' : ''}`;

  const pieceLetter = move.piece.type === 'p' ? '' : move.piece.type.toUpperCase();
  const originFile = move.piece.type === 'p' && move.capture ? FILES[move.fromCol] : '';
  const cap = move.capture ? 'x' : '';
  const dest = squareName(move.toRow, move.toCol);
  const promo = move.isPromotion ? `=${(promotionType || 'q').toUpperCase()}` : '';
  const suffix = gaveMate ? '#' : gaveCheck ? '+' : '';

  return `${pieceLetter}${originFile}${cap}${dest}${promo}${suffix}`;
}

export function applyMove(state, move, promotionType = 'q') {
  const snapshot = cloneSnapshot(state);
  const nextBoard = applyMoveToBoard(state.board, move, promotionType);
  const nextCastling = { ...state.castling };

  // Update castling rights when king or rook moves or is captured
  if (move.piece.type === 'k') {
    if (move.piece.color === 'w') {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (move.fromRow === 7 && move.fromCol === 7) nextCastling.wK = false;
  if (move.fromRow === 7 && move.fromCol === 0) nextCastling.wQ = false;
  if (move.fromRow === 0 && move.fromCol === 7) nextCastling.bK = false;
  if (move.fromRow === 0 && move.fromCol === 0) nextCastling.bQ = false;
  if (move.toRow === 7 && move.toCol === 7) nextCastling.wK = false;
  if (move.toRow === 7 && move.toCol === 0) nextCastling.wQ = false;
  if (move.toRow === 0 && move.toCol === 7) nextCastling.bK = false;
  if (move.toRow === 0 && move.toCol === 0) nextCastling.bQ = false;

  // En passant target after double pawn push
  let nextEnPassant = null;
  if (move.piece.type === 'p' && Math.abs(move.toRow - move.fromRow) === 2) {
    nextEnPassant = {
      row: (move.fromRow + move.toRow) / 2,
      col: move.fromCol
    };
  }

  const nextCaptured = {
    w: [...state.captured.w],
    b: [...state.captured.b]
  };
  if (move.capture) {
    nextCaptured[move.piece.color].push(move.capture.type);
  }

  const nextHalfMove = move.piece.type === 'p' || move.capture ? 0 : state.halfMoveClock + 1;
  const nextTurn = oppositeColor(state.turn);
  const nextFullMove = state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const nextState = {
    ...state,
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfMoveClock: nextHalfMove,
    fullMoveNumber: nextFullMove,
    captured: nextCaptured,
    lastMove: {
      fromRow: move.fromRow,
      fromCol: move.fromCol,
      toRow: move.toRow,
      toCol: move.toCol,
      isCapture: Boolean(move.capture),
      isCastle: Boolean(move.isCastle),
      isPromotion: Boolean(move.isPromotion)
    },
    positionCounts: { ...state.positionCounts },
    undoStack: [...state.undoStack, snapshot],
    hasMoved: true
  };

  const posKey = getPositionKey(nextState);
  nextState.positionCounts[posKey] = (nextState.positionCounts[posKey] || 0) + 1;

  const evalResult = evaluateGameStatus(nextState);
  nextState.status = evalResult.status;
  nextState.winner = evalResult.winner;
  nextState.reason = evalResult.reason;
  nextState.inCheck = evalResult.inCheck;

  const san = formatSimpleSAN(move, promotionType, evalResult.inCheck, evalResult.status === 'checkmate');
  nextState.moveHistory = [...state.moveHistory, san];

  return {
    state: nextState,
    event: {
      isCapture: Boolean(move.capture),
      isCastle: Boolean(move.isCastle),
      isPromotion: Boolean(move.isPromotion),
      isCheck: evalResult.inCheck,
      isCheckmate: evalResult.status === 'checkmate',
      isDraw: ['stalemate', 'draw_insufficient', 'draw_repetition', 'draw_fifty'].includes(evalResult.status),
      san
    }
  };
}

export function undoMove(state) {
  if (!state.undoStack || state.undoStack.length === 0) return null;
  const previous = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    ...previous,
    undoStack: state.undoStack.slice(0, -1)
  };
}

/**
 * Validates a custom Board Editor arrangement.
 */
export function validateEditorPosition(board, firstTurn) {
  let whiteKings = 0;
  let blackKings = 0;
  const errors = [];
  const warnings = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type === 'k') {
        if (p.color === 'w') whiteKings++;
        else blackKings++;
      }
      if (p.type === 'p' && (r === 0 || r === 7)) {
        errors.push('Pawns cannot be placed on the 1st or 8th rank.');
      }
    }
  }

  if (whiteKings !== 1) errors.push(`Need exactly 1 White King (found ${whiteKings}).`);
  if (blackKings !== 1) errors.push(`Need exactly 1 Black King (found ${blackKings}).`);

  if (whiteKings === 1 && blackKings === 1) {
    const nonMoving = oppositeColor(firstTurn);
    if (isInCheck(board, nonMoving)) {
      const sideName = nonMoving === 'w' ? 'White' : 'Black';
      warnings.push(`${sideName} (non-moving side) is already in check.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    warnings
  };
}
