import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Camera,
  Crown,
  Grid3X3,
  Handshake,
  Loader2,
  MousePointerClick,
  Orbit,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Undo2,
  User,
  Users,
  Volume2,
  VolumeX,
  X as XIcon,
  Circle,
} from "lucide-react";
import TicTacToeCanvas from "./components/TicTacToeCanvas";
import { calculateWinner, getBestMove, isDraw, otherPlayer, type Board, type Player } from "./game/logic";
import { THEMES } from "./game/themes";
import { sound } from "./game/sound";
import { cn } from "./utils/cn";

type Mode = "pvp" | "ai";
type Difficulty = "easy" | "hard";

const EMPTY: Board = Array(9).fill(null);

export default function App() {
  const [board, setBoard] = useState<Board>(EMPTY);
  const [currentPlayer, setCurrentPlayer] = useState<Player>("X");
  const [starter, setStarter] = useState<Player>("X");
  const [scores, setScores] = useState({ X: 0, O: 0, draws: 0 });
  const [mode, setMode] = useState<Mode>("ai");
  const [difficulty, setDifficulty] = useState<Difficulty>("hard");
  const [humanPlayer, setHumanPlayer] = useState<Player>("X");
  const [themeId, setThemeId] = useState("neon");
  const [soundOn, setSoundOn] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [history, setHistory] = useState<{ board: Board; player: Player; lastMove: number | null }[]>([]);
  const [lastMove, setLastMove] = useState<number | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [round, setRound] = useState(1);

  const theme = useMemo(() => THEMES.find((t) => t.id === themeId) ?? THEMES[0], [themeId]);

  const result = useMemo(() => calculateWinner(board), [board]);
  const winner = result?.winner ?? null;
  const winningLine = result?.line ?? null;
  const draw = useMemo(() => isDraw(board), [board]);
  const gameOver = !!winner || draw;

  const aiPlayer: Player = otherPlayer(humanPlayer);
  const isHumanTurn = mode === "pvp" || currentPlayer === humanPlayer;
  const interactive = !gameOver && isHumanTurn && !aiThinking;

  const scoredRef = useRef(false);

  // Sound toggle sync
  useEffect(() => {
    sound.enabled = soundOn;
  }, [soundOn]);

  // Score + sound on game over (once per board)
  useEffect(() => {
    if (!gameOver) {
      scoredRef.current = false;
      setShowBanner(false);
      return;
    }
    if (scoredRef.current) return;
    scoredRef.current = true;
    if (winner) {
      setScores((s) => ({ ...s, [winner]: s[winner] + 1 }));
      if (mode === "ai") {
        if (winner === humanPlayer) sound.win();
        else sound.lose();
      } else {
        sound.win();
      }
    } else {
      setScores((s) => ({ ...s, draws: s.draws + 1 }));
      sound.draw();
    }
    const t = setTimeout(() => setShowBanner(true), 900);
    return () => clearTimeout(t);
  }, [gameOver, winner, mode, humanPlayer]);

  const placePiece = useCallback(
    (index: number, currentBoard: Board, player: Player) => {
      const next = [...currentBoard];
      next[index] = player;
      setHistory((h) => [...h, { board: currentBoard, player, lastMove }]);
      setBoard(next);
      setLastMove(index);
      sound.place(player);
      if (!calculateWinner(next) && !isDraw(next)) {
        setCurrentPlayer(otherPlayer(player));
      }
    },
    [lastMove]
  );

  const handleTileClick = useCallback(
    (index: number) => {
      if (board[index] !== null || gameOver || aiThinking) return;
      if (mode === "ai" && currentPlayer !== humanPlayer) return;
      placePiece(index, board, currentPlayer);
    },
    [board, gameOver, aiThinking, mode, currentPlayer, humanPlayer, placePiece]
  );

  // AI move
  useEffect(() => {
    if (mode !== "ai" || gameOver || currentPlayer === humanPlayer) return;
    setAiThinking(true);
    const t = setTimeout(() => {
      const move = getBestMove(board, aiPlayer, difficulty);
      setAiThinking(false);
      if (move >= 0) placePiece(move, board, aiPlayer);
    }, 650 + Math.random() * 350);
    return () => {
      clearTimeout(t);
      setAiThinking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, gameOver, currentPlayer, humanPlayer, board, aiPlayer, difficulty]);

  const newRound = useCallback(() => {
    const nextStarter: Player = starter === "X" ? "O" : "X";
    setStarter(nextStarter);
    setBoard(EMPTY);
    setCurrentPlayer(nextStarter);
    setHistory([]);
    setLastMove(null);
    setRound((r) => r + 1);
    setShowBanner(false);
    sound.click();
  }, [starter]);

  const resetMatch = useCallback(() => {
    setScores({ X: 0, O: 0, draws: 0 });
    setBoard(EMPTY);
    setCurrentPlayer("X");
    setStarter("X");
    setHistory([]);
    setLastMove(null);
    setRound(1);
    setShowBanner(false);
    sound.click();
  }, []);

  const undo = useCallback(() => {
    if (history.length === 0 || aiThinking) return;
    // In AI mode, undo back to human's last turn (2 steps if possible)
    let steps = 1;
    if (mode === "ai") {
      steps = history.length >= 2 ? 2 : 1;
      // If AI hasn't moved yet, just undo 1
      if (currentPlayer === aiPlayer) steps = 1;
    }
    const target = history[history.length - steps];
    setBoard(target.board);
    setCurrentPlayer(target.player);
    setLastMove(history[history.length - steps - 1]?.lastMove ?? null);
    setHistory((h) => h.slice(0, h.length - steps));
    setShowBanner(false);
    sound.click();
  }, [history, mode, aiThinking, currentPlayer, aiPlayer]);

  const changeMode = (m: Mode) => {
    setMode(m);
    setBoard(EMPTY);
    setCurrentPlayer("X");
    setStarter("X");
    setHistory([]);
    setLastMove(null);
    setShowBanner(false);
    sound.click();
  };

  const changeHuman = (p: Player) => {
    setHumanPlayer(p);
    setBoard(EMPTY);
    setCurrentPlayer("X");
    setStarter("X");
    setHistory([]);
    setLastMove(null);
    setShowBanner(false);
    sound.click();
  };

  const turnLabel = gameOver
    ? draw
      ? "It's a draw"
      : `${winner} wins the round`
    : aiThinking
      ? "Computer is thinking…"
      : mode === "ai"
        ? currentPlayer === humanPlayer
          ? "Your turn"
          : "Computer's turn"
        : `${currentPlayer}'s turn`;

  const movesPlayed = board.filter(Boolean).length;

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-hidden text-white select-none max-md:landscape:flex-row md:block"
      style={{ background: theme.bg, fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
    >
      <div className="relative min-h-0 min-w-0 flex-1 md:absolute md:inset-0">
        <div className="absolute inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top)+3.25rem)] md:inset-0">
        <TicTacToeCanvas
          board={board}
          winningLine={winningLine}
          currentPlayer={currentPlayer}
          lastMove={lastMove}
          theme={theme}
          interactive={interactive}
          autoRotate={autoRotate}
          resetSignal={resetSignal}
          onTileClick={handleTileClick}
        />

        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.45)_100%)]" />
        </div>

        <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 px-3 pt-[max(0.65rem,env(safe-area-inset-top))] sm:p-6">
          <div className="pointer-events-auto flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-lg backdrop-blur-md sm:h-11 sm:w-11">
              <Grid3X3 className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: theme.accentCss }} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold leading-none tracking-wide sm:text-xl sm:tracking-[0.18em]">
                TIC·TAC·TOE <span style={{ color: theme.accentCss }}>3D</span>
              </h1>
              <p className="mt-1 hidden text-[11px] uppercase tracking-[0.22em] text-white/50 sm:block">Three in a row wins</p>
            </div>
          </div>

          <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setSoundOn((v) => !v)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 backdrop-blur-md transition hover:bg-white/20"
              title="Toggle sound"
              aria-label="Toggle sound"
            >
              {soundOn ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5" />}
            </button>
            <button
              onClick={() => setAutoRotate((v) => !v)}
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition",
                autoRotate ? "border-white/40 bg-white/25" : "border-white/15 bg-white/10 hover:bg-white/20"
              )}
              title="Auto-rotate camera"
              aria-label="Auto-rotate camera"
            >
              <Orbit className="h-4.5 w-4.5" />
            </button>
            <button
              onClick={() => setResetSignal((v) => v + 1)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 backdrop-blur-md transition hover:bg-white/20"
              title="Reset camera"
              aria-label="Reset camera"
            >
              <Camera className="h-4.5 w-4.5" />
            </button>
          </div>
        </header>

        <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 md:block">
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/35 px-4 py-2 text-xs text-white/55 backdrop-blur-md">
            <Orbit className="h-3.5 w-3.5" style={{ color: theme.accentCss }} />
            Drag to orbit · Scroll to zoom · Click a tile to play
          </div>
        </div>
      </div>

      {/* Control Panel */}
      <aside className="z-20 flex h-[min(46dvh,400px)] w-full shrink-0 flex-col overflow-hidden px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] max-md:landscape:h-full max-md:landscape:w-[min(320px,46vw)] max-md:landscape:max-h-none max-md:landscape:py-3 max-md:landscape:pr-[max(0.6rem,env(safe-area-inset-right))] max-md:landscape:pb-3 max-md:landscape:pl-[max(0.6rem,env(safe-area-inset-left))] md:absolute md:bottom-6 md:left-6 md:h-auto md:max-h-[calc(100dvh-3rem)] md:w-[340px] md:px-0 md:pb-0">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-white/12 bg-black/35 shadow-2xl backdrop-blur-xl">
          <div className="shrink-0 p-3 sm:p-5 sm:pb-0">
          {/* Scoreboard */}
          <div className="grid grid-cols-3 gap-2">
            <ScoreCard label="X" value={scores.X} color={theme.xCss} active={!gameOver && currentPlayer === "X"} />
            <ScoreCard label="Draws" value={scores.draws} color="#94a3b8" active={false} neutral />
            <ScoreCard label="O" value={scores.O} color={theme.oCss} active={!gameOver && currentPlayer === "O"} />
          </div>

          {/* Turn indicator */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {!gameOver && (
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-lg font-black"
                  style={{
                    background: currentPlayer === "X" ? theme.xCss : theme.oCss,
                    color: "#0b0b14",
                    boxShadow: `0 0 18px ${currentPlayer === "X" ? theme.xCss : theme.oCss}66`,
                  }}
                >
                  {currentPlayer}
                </span>
              )}
              {gameOver && (
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15">
                  {draw ? <Handshake className="h-4 w-4" /> : <Trophy className="h-4 w-4 text-amber-300" />}
                </span>
              )}
              <span className="truncate text-sm font-semibold">{turnLabel}</span>
              {aiThinking && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-white/60" />}
            </div>
            <span className="shrink-0 text-[11px] uppercase tracking-widest text-white/40">Round {round}</span>
          </div>

          {/* Actions — pinned so they stay reachable on a short screen */}
          <div className="mt-3 flex gap-2">
            <button
              onClick={newRound}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold text-black shadow-lg transition hover:scale-[1.02] active:scale-[0.98]"
              style={{ background: `linear-gradient(135deg, ${theme.xCss}, ${theme.oCss})` }}
            >
              <Play className="h-4 w-4" /> New Round
            </button>
            <button
              onClick={undo}
              disabled={history.length === 0}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 text-sm font-semibold transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Undo"
            >
              <Undo2 className="h-4 w-4" /> <span className="hidden min-[380px]:inline">Undo</span>
            </button>
            <button
              onClick={resetMatch}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 text-sm font-semibold transition hover:bg-white/20"
              title="Reset match scores"
              aria-label="Reset match scores"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-center text-[11px] text-white/40 md:hidden">Tap a tile · drag to spin · pinch to zoom</p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 sm:px-5 sm:pb-5">
          {/* Mini board + meta */}
          <div className="mt-3 flex gap-3">
            <div className="grid shrink-0 grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-white/5 p-2">
              {board.map((cell, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-lg text-sm font-black transition sm:h-8 sm:w-8",
                    winningLine?.includes(i) ? "bg-amber-400/90 text-black" : "bg-white/8",
                    lastMove === i && !winningLine && "ring-1 ring-white/50"
                  )}
                  style={
                    cell && !winningLine?.includes(i)
                      ? { color: cell === "X" ? theme.xCss : theme.oCss }
                      : undefined
                  }
                >
                  {cell ?? ""}
                </div>
              ))}
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 text-xs text-white/55">
              <p className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accentCss }} />
                {movesPlayed}/9 moves played
              </p>
              <p className="flex items-center gap-1.5">
                <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                {scores.X === scores.O && scores.X === 0
                  ? "First round — good luck!"
                  : scores.X > scores.O
                    ? "X is leading the match"
                    : scores.O > scores.X
                      ? "O is leading the match"
                      : "Match is tied"}
              </p>
              <p className="flex items-center gap-1.5">
                <MousePointerClick className="h-3.5 w-3.5 shrink-0" />
                Tap a glowing tile to place
              </p>
            </div>
          </div>

          {/* Mode */}
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">Game mode</p>
            <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
              <button
                onClick={() => changeMode("ai")}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition",
                  mode === "ai" ? "bg-white text-black shadow" : "text-white/60 hover:text-white"
                )}
              >
                <Bot className="h-4 w-4" /> Vs Computer
              </button>
              <button
                onClick={() => changeMode("pvp")}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition",
                  mode === "pvp" ? "bg-white text-black shadow" : "text-white/60 hover:text-white"
                )}
              >
                <Users className="h-4 w-4" /> 2 Players
              </button>
            </div>
          </div>

          {/* AI options */}
          {mode === "ai" && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">Difficulty</p>
                <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
                  {(["easy", "hard"] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className={cn(
                        "min-h-10 rounded-xl px-2 py-1.5 text-xs font-bold capitalize transition",
                        difficulty === d ? "bg-white text-black" : "text-white/60 hover:text-white"
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">You play as</p>
                <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
                  {(["X", "O"] as Player[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => changeHuman(p)}
                      className={cn(
                        "flex min-h-10 items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-black transition",
                        humanPlayer === p ? "bg-white text-black" : "text-white/60 hover:text-white"
                      )}
                    >
                      {p === "X" ? <XIcon className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Themes */}
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">Board theme</p>
            <div className="flex gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setThemeId(t.id)}
                  title={t.name}
                  className={cn(
                    "flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-semibold transition",
                    themeId === t.id ? "border-white/50 bg-white/15" : "border-white/10 bg-white/5 hover:bg-white/10"
                  )}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.swatchX }} />
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.swatchO }} />
                  <span className="hidden sm:inline">{t.name}</span>
                </button>
              ))}
            </div>
          </div>

          </div>
        </div>
      </aside>

      {/* Winner banner */}
      {showBanner && gameOver && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setShowBanner(false)} />
          <div className="animate-pop relative w-full max-w-sm rounded-[28px] border border-white/15 bg-[#0d0d1a]/90 p-5 text-center shadow-2xl backdrop-blur-xl sm:p-7">
            <div
              className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl"
              style={{
                background: draw ? "rgba(255,255,255,0.1)" : `linear-gradient(135deg, ${winner === "X" ? theme.xCss : theme.oCss}, #f59e0b)`,
                boxShadow: draw ? undefined : `0 12px 40px ${winner === "X" ? theme.xCss : theme.oCss}55`,
              }}
            >
              {draw ? <Handshake className="h-8 w-8" /> : <Trophy className="h-8 w-8 text-black" />}
            </div>
            <h2 className="text-3xl font-black tracking-tight">
              {draw ? "Draw!" : mode === "ai" ? (winner === humanPlayer ? "You Win!" : "Computer Wins") : `${winner} Wins!`}
            </h2>
            <p className="mt-2 text-sm text-white/55">
              {draw
                ? "No winner this round. Run it back?"
                : mode === "ai"
                  ? winner === humanPlayer
                    ? "Brilliant — three in a row. The computer bows to you."
                    : "The computer got three in a row. Try again!"
                  : `${winner} got three in a row. Great game!`}
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={newRound}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold text-black transition hover:scale-[1.02]"
                style={{ background: `linear-gradient(135deg, ${theme.xCss}, ${theme.oCss})` }}
              >
                <Play className="h-4 w-4" /> Play Again
              </button>
              <button
                onClick={() => setShowBanner(false)}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold transition hover:bg-white/20"
              >
                <User className="h-4 w-4" /> View Board
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes pop {
          0% { transform: scale(0.85) translateY(16px); opacity: 0; }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        .animate-pop { animation: pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
      `}</style>
    </div>
  );
}

function ScoreCard({ label, value, color, active, neutral }: { label: string; value: number; color: string; active?: boolean; neutral?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-2xl border px-2 py-2 text-center transition-all duration-300 sm:px-3 sm:py-3",
        active ? "border-white/30 bg-white/12 scale-[1.03]" : "border-white/10 bg-white/5"
      )}
      style={active ? { boxShadow: `0 0 24px ${color}33` } : undefined}
    >
      <div className="text-xl font-black leading-none sm:text-2xl" style={{ color }}>
        {value}
      </div>
      <div className={cn("mt-1.5 text-[10px] font-bold uppercase tracking-[0.2em]", neutral ? "text-white/40" : "text-white/50")}>
        {label}
      </div>
    </div>
  );
}
