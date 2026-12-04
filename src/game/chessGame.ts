import { Chess, type Color, type Square } from 'chess.js'

export type GameResult = '1-0' | '0-1' | '1/2-1/2'
export type GameReason =
  | 'checkmate'
  | 'stalemate'
  | 'repetition'
  | 'fifty-move'
  | 'material'
  | 'resignation'
  | 'agreement'

export type LocalGame = {
  id: string
  botId: string
  humanColor: Color
  sans: string[]
  /** fens[0] is the start position, fens[n] the position after n half-moves. */
  fens: string[]
  /** White-POV centipawns after each half-move, when the engine measured it. */
  evals: (number | null)[]
  result: GameResult | null
  reason: GameReason | null
  startedAt: number
  finishedAt: number | null
}

export const START_FEN = new Chess().fen()

export function startGame(botId: string, humanColor: Color): LocalGame {
  return {
    id: crypto.randomUUID(),
    botId,
    humanColor,
    sans: [],
    fens: [START_FEN],
    evals: [null],
    result: null,
    reason: null,
    startedAt: Date.now(),
    finishedAt: null,
  }
}

export function chessAt(game: LocalGame, ply = game.sans.length): Chess {
  // Replay from the recorded start position, so custom FEN records (tests and
  // future imported games) behave exactly like a normal game.
  const chess = new Chess(game.fens[0])
  for (let i = 0; i < ply; i += 1) chess.move(game.sans[i])
  return chess
}

export function fenAt(game: LocalGame, ply = game.sans.length): string {
  return game.fens[Math.min(ply, game.fens.length - 1)] ?? START_FEN
}

export function turnAt(game: LocalGame, ply = game.sans.length): Color {
  return (fenAt(game, ply).split(' ')[1] as Color) ?? 'w'
}

export function isHumanTurn(game: LocalGame): boolean {
  return turnAt(game) === game.humanColor && !game.result
}

export function outcomeOf(chess: Chess): {
  result: GameResult | null
  reason: GameReason | null
} {
  if (chess.isCheckmate())
    return {
      result: chess.turn() === 'w' ? '0-1' : '1-0',
      reason: 'checkmate',
    }
  if (!chess.isGameOver()) return { result: null, reason: null }
  if (chess.isStalemate()) return { result: '1/2-1/2', reason: 'stalemate' }
  if (chess.isThreefoldRepetition())
    return { result: '1/2-1/2', reason: 'repetition' }
  if (chess.isInsufficientMaterial())
    return { result: '1/2-1/2', reason: 'material' }
  return { result: '1/2-1/2', reason: 'fifty-move' }
}

export type MoveInput = { from: Square; to: Square; promotion?: string }

/** Applies a legal move and returns the new immutable game record. */
export function playMove(game: LocalGame, input: MoveInput): LocalGame | null {
  if (game.result) return null
  const chess = chessAt(game)
  let san: string
  try {
    const move = chess.move({ from: input.from, to: input.to, promotion: input.promotion })
    san = move.san
  } catch {
    return null
  }
  const { result, reason } = outcomeOf(chess)
  return {
    ...game,
    sans: [...game.sans, san],
    fens: [...game.fens, chess.fen()],
    evals: [...game.evals, null],
    result,
    reason,
    finishedAt: result ? Date.now() : null,
  }
}

/** Plays a UCI move string (e.g. "e2e4"), promoting to queen by default. */
export function playUci(game: LocalGame, uci: string): LocalGame | null {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null
  return playMove(game, {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: uci.length === 5 ? uci[4] : undefined,
  })
}

export function resign(game: LocalGame): LocalGame {
  if (game.result) return game
  return {
    ...game,
    result: game.humanColor === 'w' ? '0-1' : '1-0',
    reason: 'resignation',
    finishedAt: Date.now(),
  }
}

export function draw(game: LocalGame): LocalGame {
  if (game.result) return game
  return {
    ...game,
    result: '1/2-1/2',
    reason: 'agreement',
    finishedAt: Date.now(),
  }
}

export function setEval(game: LocalGame, ply: number, whitePov: number): LocalGame {
  const evals = [...game.evals]
  evals[ply] = Math.max(-10000, Math.min(10000, whitePov))
  return { ...game, evals }
}

export function toPgn(
  game: LocalGame,
  white: string,
  black: string,
  date = new Date(game.startedAt),
): string {
  const chess = chessAt(game)
  const iso = date.toISOString().slice(0, 10).replace(/-/g, '.')
  const result = game.result ?? '*'
  return [
    `[Event "Chesskers"]`,
    `[Site "Chesskers"]`,
    `[Date "${iso}"]`,
    `[White "${white}"]`,
    `[Black "${black}"]`,
    `[Result "${result}"]`,
    `[FEN "${START_FEN}"]`,
    `[SetUp "1"]`,
    '',
    `${chess.pgn({ newline: ' ', maxWidth: 80 })} ${result}`.trim(),
    '',
  ].join('\n')
}

export function lastMoveAt(
  game: LocalGame,
  ply: number,
): { from: Square; to: Square } | null {
  const move = chessAt(game, ply).history({ verbose: true }).at(-1)
  return move ? { from: move.from, to: move.to } : null
}

/** UCI string of the move that produced the position at `ply`. */
export function uciAt(game: LocalGame, ply: number): string {
  const move = chessAt(game, ply).history({ verbose: true }).at(-1)
  if (!move) return ''
  return `${move.from}${move.to}${move.promotion ?? ''}`
}

export function humanOutcome(game: LocalGame): 'win' | 'loss' | 'draw' | null {
  if (!game.result) return null
  if (game.result === '1/2-1/2') return 'draw'
  const humanIsWhite = game.humanColor === 'w'
  return (game.result === '1-0') === humanIsWhite ? 'win' : 'loss'
}
