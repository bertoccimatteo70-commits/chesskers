import { Chess, type Color } from 'chess.js'
import type { Engine, SearchResult } from '../engine/stockfish'
import { chessAt, type LocalGame } from '../game/chessGame'
import { isBookMove } from '../game/openings'
import {
  classifyMove,
  emptyCounts,
  materialFor,
  moveAccuracy,
  scoreToCp,
  type MoveClass,
  winPercent,
} from './classify'
import { evalKey, readEval, writeEval } from './cache'

// Analysis budget. Per position the search stops at whichever limit is reached
// first; the game-level cap guarantees the review always finishes.
export type BudgetPreset = 'fast' | 'deep'

export const BUDGETS: Record<
  BudgetPreset,
  { movetime: number; depth: number; totalMs: number; multiPv: number }
> = {
  fast: { movetime: 400, depth: 16, totalMs: 60_000, multiPv: 2 },
  deep: { movetime: 1200, depth: 20, totalMs: 180_000, multiPv: 2 },
}

/** Used automatically when positions take too long on a slow device. */
export const ADAPTIVE = { movetime: 220, depth: 14, multiPv: 2 }

export type ReviewMove = {
  /** Index of the position before the move (0 = start). */
  ply: number
  san: string
  cls: MoveClass
  accuracy: number
  winBefore: number
  winAfter: number
  drop: number
  bestSan: string | null
  bestLine: string[]
  /** Best line in SAN, ready to read without a board. */
  bestLineSan: string[]
  /** Evaluation before and after the move, human point of view, centipawns. */
  cpBefore: number
  cpAfter: number
  /** Centipawns thrown away by the played move. */
  lossCp: number
  sacrifice: boolean
}

export type Review = {
  version: 1
  moves: ReviewMove[]
  accuracy: number
  counts: Record<MoveClass, number>
  evals: (number | null)[]
  partial: boolean
  analyzed: number
  total: number
  preset: BudgetPreset
  engineVersion: string
  /** Depth and per-position budget actually used for the full review. */
  depth: number
  movetime: number
  createdAt: number
  elapsedMs: number
}

export type ReviewProgress = {
  done: number
  total: number
  elapsedMs: number
  etaMs: number
  movetime: number
  depth: number
}

export type ReviewOptions = {
  game: LocalGame
  preset: BudgetPreset
  signal?: AbortSignal
  onProgress?: (progress: ReviewProgress) => void
  onMove?: (move: ReviewMove) => void
}

type Needed = { ply: number; movetime: number; depth: number }

function humanPov(cp: number, human: Color) {
  return human === 'w' ? cp : -cp
}

function uciOf(game: LocalGame, ply: number): string {
  const chess = chessAt(game, ply)
  const move = chess.history({ verbose: true }).at(-1)
  if (!move) return ''
  return `${move.from}${move.to}${move.promotion ?? ''}`
}

function sanFor(chess: Chess, uci: string): string | null {
  if (!uci) return null
  try {
    const move = chess.move({
      from: uci.slice(0, 2) as never,
      to: uci.slice(2, 4) as never,
      promotion: uci.length === 5 ? uci[4] : undefined,
    })
    return move.san
  } catch {
    return null
  }
}

/**
 * Runs the review with a fixed budget. Returns partial results when cancelled
 * or when the game-level time cap is reached; positions already in the cache
 * are free and are reused by a later run.
 */
export async function runReview(
  engine: Engine,
  options: ReviewOptions,
): Promise<Review> {
  const { game, preset, onProgress, onMove } = options
  const budget = BUDGETS[preset]
  const started = Date.now()
  let movetime = budget.movetime
  let depth = budget.depth
  let cancelled = false
  let stop = false
  let adapted = false
  const durations: number[] = []

  const humanPlies: number[] = []
  for (let ply = 0; ply < game.sans.length; ply += 1) {
    if (chessAt(game, ply).turn() === game.humanColor) humanPlies.push(ply)
  }

  const needed = new Map<number, Needed>()
  for (const ply of humanPlies) needed.set(ply, { ply, movetime, depth })
  // The position after a human move is needed for its win probability. It is
  // normally free: it comes from the bot's own search during the game.
  for (const ply of humanPlies) {
    if (ply + 1 < game.sans.length && game.evals[ply + 1] === null)
      needed.set(ply + 1, { ply: ply + 1, movetime, depth })
  }

  const order = [...needed.values()].sort((a, b) => a.ply - b.ply)
  const total = order.length
  const results = new Map<number, SearchResult>()
  const evals: (number | null)[] = [...game.evals]
  let done = 0

  const abort = () => {
    cancelled = true
    engine.stop()
  }
  options.signal?.addEventListener('abort', abort, { once: true })

  for (const task of order) {
    if (cancelled || stop) break
    if (Date.now() - started > budget.totalMs) {
      stop = true
      break
    }
    if (!adapted && durations.length >= 5) {
      const average = durations.reduce((a, b) => a + b, 0) / durations.length
      if (average > 800 && preset === 'fast') {
        movetime = ADAPTIVE.movetime
        depth = ADAPTIVE.depth
        adapted = true
      }
    }
    const fen = game.fens[task.ply]
    const key = evalKey(fen, depth, movetime, budget.multiPv)
    const cached = await readEval(key)
    let result: SearchResult
    if (cached) {
      result = {
        lines: cached.lines.map((line, index) => ({ ...line, multipv: index + 1 })),
        bestMove: cached.lines[0]?.pv[0] ?? null,
        depth: cached.depth,
        timeMs: 0,
      }
      durations.push(0)
    } else {
      const moves = game.sans.slice(0, task.ply)
      result = await engine.search(game.fens[0], moves, {
        movetime,
        depth,
        multiPv: budget.multiPv,
      })
      durations.push(result.timeMs)
      const first = result.lines[0]
      if (first) {
        await writeEval({
          key,
          fen,
          depth: result.depth,
          movetime,
          lines: result.lines.map((line) => ({
            cp: line.cp,
            mate: line.mate,
            pv: line.pv,
            depth: line.depth,
          })),
          at: Date.now(),
        })
      }
    }
    results.set(task.ply, result)
    const score = result.lines[0]
    const cp = score ? scoreToCp(score.cp, score.mate) : 0
    const whitePov = task.ply % 2 === 0 ? cp : -cp
    evals[task.ply] = whitePov
    done += 1
    const elapsed = Date.now() - started
    const perPosition = elapsed / Math.max(1, done)
    onProgress?.({
      done,
      total,
      elapsedMs: elapsed,
      etaMs: Math.max(0, Math.round(perPosition * (total - done))),
      movetime,
      depth,
    })
  }

  const counts = emptyCounts()
  const moves: ReviewMove[] = []
  for (const ply of humanPlies) {
    const san = game.sans[ply]
    const before = results.get(ply)
    const afterEval = evals[ply + 1]
    if (!before || afterEval === null || afterEval === undefined) continue
    const best = before.lines[0]
    const second = before.lines[1]
    const playedUci = uciOf(game, ply)
    const isBest =
      playedUci === before.bestMove ||
      (best !== undefined &&
        playedUci.slice(0, 4) === (best.pv[0] ?? '').slice(0, 4) &&
        playedUci.slice(4) === (best.pv[0] ?? '').slice(4))
    const bestCp = scoreToCp(best?.cp ?? null, best?.mate ?? null)
    const bestWin = winPercent(bestCp, best?.mate ?? null)
    const secondWin =
      second === undefined ? null : winPercent(scoreToCp(second.cp, second.mate), second.mate)
    const winBefore = winPercent(bestCp, best?.mate ?? null)
    const winAfter = winPercent(humanPov(afterEval, game.humanColor))
    const position = chessAt(game, ply)

    const boardBefore = position.board().flat().filter((p) => p !== null)
    const materialBefore = materialFor(boardBefore, game.humanColor)
    const boardAfter = chessAt(game, ply + 1).board().flat().filter((p) => p !== null)
    const materialAfter = materialFor(boardAfter, game.humanColor)
    const sacrifice =
      materialBefore - materialAfter >= 200 && humanPov(afterEval, game.humanColor) > -120

    const cls = classifyMove({
      isBest,
      bestWin,
      secondWin,
      winBefore,
      winAfter,
      sacrifice,
      book: isBookMove(game.sans.slice(0, ply + 1)),
    })
    const lineBoard = new Chess(game.fens[ply])
    const bestLineSan: string[] = []
    for (const uci of (best?.pv ?? []).slice(0, 6)) {
      const lineSan = sanFor(lineBoard, uci)
      if (!lineSan) break
      bestLineSan.push(lineSan)
    }
    const cpBefore = bestCp
    const cpAfter = humanPov(afterEval, game.humanColor)
    const move: ReviewMove = {
      ply,
      san,
      cls,
      accuracy: moveAccuracy(winBefore, winAfter),
      winBefore,
      winAfter,
      drop: winBefore - winAfter,
      bestSan: bestLineSan[0] ?? sanFor(new Chess(game.fens[ply]), before.bestMove ?? ''),
      bestLine: best?.pv ?? [],
      bestLineSan,
      cpBefore,
      cpAfter,
      lossCp: Math.max(0, cpBefore - cpAfter),
      sacrifice,
    }
    counts[cls] += 1
    moves.push(move)
    onMove?.(move)
  }

  options.signal?.removeEventListener('abort', abort)

  const accuracy =
    moves.length > 0
      ? Math.round((moves.reduce((sum, move) => sum + move.accuracy, 0) / moves.length) * 10) / 10
      : 0

  return {
    version: 1,
    moves,
    accuracy,
    counts,
    evals,
    partial: cancelled || stop || moves.length < humanPlies.length,
    analyzed: done,
    total,
    preset,
    engineVersion: engine.version,
    depth,
    movetime,
    createdAt: Date.now(),
    elapsedMs: Date.now() - started,
  }
}
