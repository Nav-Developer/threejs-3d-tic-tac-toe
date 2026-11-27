export type Player = "X" | "O";
export type Cell = Player | null;
export type Board = Cell[];

export const WIN_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function calculateWinner(board: Board): { winner: Player; line: number[] } | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a] as Player, line };
    }
  }
  return null;
}

export function isDraw(board: Board): boolean {
  return board.every((c) => c !== null) && !calculateWinner(board);
}

export function emptyMoves(board: Board): number[] {
  const moves: number[] = [];
  board.forEach((c, i) => {
    if (c === null) moves.push(i);
  });
  return moves;
}

function minimax(board: Board, isMax: boolean, ai: Player, human: Player, depth: number): number {
  const result = calculateWinner(board);
  if (result?.winner === ai) return 10 - depth;
  if (result?.winner === human) return depth - 10;
  if (board.every((c) => c !== null)) return 0;

  if (isMax) {
    let best = -Infinity;
    for (const i of emptyMoves(board)) {
      board[i] = ai;
      best = Math.max(best, minimax(board, false, ai, human, depth + 1));
      board[i] = null;
    }
    return best;
  } else {
    let best = Infinity;
    for (const i of emptyMoves(board)) {
      board[i] = human;
      best = Math.min(best, minimax(board, true, ai, human, depth + 1));
      board[i] = null;
    }
    return best;
  }
}

export function getBestMove(boardIn: Board, ai: Player, difficulty: "easy" | "hard"): number {
  const board = [...boardIn];
  const moves = emptyMoves(board);
  if (moves.length === 0) return -1;
  if (moves.length === 1) return moves[0];

  // Easy: play randomly 55% of the time, otherwise best move
  if (difficulty === "easy" && Math.random() < 0.55) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const human: Player = ai === "X" ? "O" : "X";
  let bestScore = -Infinity;
  let bestMove = moves[0];

  // shuffle order for variety among equal moves
  const shuffled = [...moves].sort(() => Math.random() - 0.5);

  for (const i of shuffled) {
    board[i] = ai;
    const score = minimax(board, false, ai, human, 0);
    board[i] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = i;
    }
  }
  return bestMove;
}

export function otherPlayer(p: Player): Player {
  return p === "X" ? "O" : "X";
}
