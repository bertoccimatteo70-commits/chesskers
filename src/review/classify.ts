// Move classification and accuracy. The centipawn-to-win-percentage curve is
// the standard logistic model used by open chess analysis tools; accuracy is
// derived from how much win probability a move throws away.

export type MoveClass =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'miss'

export const MOVE_CLASSES: MoveClass[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
  'miss',
]

/** Centipawns to win percentage for the side the score belongs to. */
export function winPercent(cp: number, mate: number | null = null): number {
  if (mate !== null) return mate > 0 ? 100 : 0
  const capped = Math.max(-2000, Math.min(2000, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * capped)) - 1)
}

export function scoreToCp(cp: number | null, mate: number | null): number {
  if (mate !== null) return mate > 0 ? 10000 - mate * 10 : -10000 - mate * 10
  return cp ?? 0
}

/** Per-move accuracy in percent, from the win probability the move cost. */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter)
  const raw = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669
  return Math.max(0, Math.min(100, raw))
}

export type ClassifyInput = {
  /** Played the engine's first choice (within a tiny margin). */
  isBest: boolean
  /** Win percentage of the best line before the move, mover's point of view. */
  bestWin: number
  /** Win percentage of the second line, when MultiPV returned one. */
  secondWin: number | null
  /** Win percentage before the move with best play. */
  winBefore: number
  /** Win percentage after the played move. */
  winAfter: number
  /** The move gives up material while staying playable. */
  sacrifice: boolean
  /** The move is a known opening move. */
  book: boolean
}

export function classifyMove(input: ClassifyInput): MoveClass {
  const drop = input.winBefore - input.winAfter
  const missedWin =
    input.winBefore >= 70 && input.bestWin >= 85 && drop >= 12

  if (input.book && drop <= 10) return 'book'

  if (input.isBest) {
    if (input.sacrifice && input.winAfter >= 45) return 'brilliant'
    if (
      input.secondWin !== null &&
      input.bestWin - input.secondWin >= 10 &&
      input.winAfter >= 45
    )
      return 'great'
    return 'best'
  }

  if (drop <= 2) return 'excellent'
  if (drop <= 5) return 'good'
  if (missedWin) return 'miss'
  if (drop <= 10) return 'inaccuracy'
  if (drop <= 20) return 'mistake'
  return 'blunder'
}

/** Simple material count used to recognise sacrifices. */
const VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }

export function materialFor(board: { type: string; color: string }[], color: string) {
  return board.reduce(
    (sum, piece) => (piece.color === color ? sum + (VALUES[piece.type] ?? 0) : sum),
    0,
  )
}

export function emptyCounts(): Record<MoveClass, number> {
  return Object.fromEntries(MOVE_CLASSES.map((cls) => [cls, 0])) as Record<
    MoveClass,
    number
  >
}

/** Human labels and badge symbols shared by the board, list and summary. */
export const CLASS_META: Record<
  MoveClass,
  { symbol: string; color: string; weight: 'good' | 'neutral' | 'bad' }
> = {
  brilliant: { symbol: '!!', color: '#0f6f66', weight: 'good' },
  great: { symbol: '!', color: '#245a9e', weight: 'good' },
  best: { symbol: '★', color: '#1f6b43', weight: 'good' },
  excellent: { symbol: '✓', color: '#2f6a4d', weight: 'good' },
  good: { symbol: '·', color: '#5c6659', weight: 'neutral' },
  book: { symbol: '≡', color: '#6b5a3a', weight: 'neutral' },
  inaccuracy: { symbol: '?!', color: '#8a650f', weight: 'bad' },
  mistake: { symbol: '?', color: '#9a4a12', weight: 'bad' },
  blunder: { symbol: '??', color: '#9e2f28', weight: 'bad' },
  miss: { symbol: '✗', color: '#7a2f67', weight: 'bad' },
}
