import type { SearchOptions, SearchResult } from '../engine/stockfish'
import { chessAt, type LocalGame } from '../game/chessGame'
import type { Bot } from './bots'

/** Engine settings for one bot turn. */
export function botOptions(bot: Bot): SearchOptions {
  return {
    movetime: bot.search.movetime,
    depth: bot.search.depth,
    skill: bot.search.limitElo === undefined ? bot.search.skill : undefined,
    limitElo: bot.search.limitElo,
    multiPv: 4,
  }
}

/** Centipawns for a line, from mate scores when present. */
function lineCp(cp: number | null, mate: number | null): number {
  if (mate !== null) return mate > 0 ? 10000 - mate * 10 : -10000 - mate * 10
  return cp ?? 0
}

/**
 * How far from the best move a bot is willing to look, in centipawns. Wider
 * than the old values: a pool of one move was the real reason two games on the
 * same opening looked identical.
 */
export function varietyWindow(bot: Bot): number {
  if (bot.rating < 900) return 220
  if (bot.rating < 1700) return 140
  if (bot.rating < 2600) return 90
  return 60
}

/**
 * Chooses a move from an engine result. Weak bots deliberately play a random
 * legal move part of the time; every other bot draws from the four best lines
 * with a temperature, so the same position does not always get the same answer.
 * Aggressive and gambling personalities get a hotter draw.
 */
export function chooseMove(
  bot: Bot,
  legalUci: string[],
  result: SearchResult | null,
  random: () => number = Math.random,
): string | null {
  if (legalUci.length === 0) return null
  if (bot.search.blunderRate > 0 && random() < bot.search.blunderRate) {
    return legalUci[Math.floor(random() * legalUci.length)] ?? legalUci[0]
  }

  const candidates = (result?.lines ?? [])
    .filter((line) => line.pv[0] && legalUci.includes(line.pv[0]))
    .slice(0, 4)
  if (candidates.length === 0) {
    const best = result?.bestMove
    if (best && legalUci.includes(best)) return best
    return legalUci[Math.floor(random() * legalUci.length)] ?? legalUci[0]
  }

  const bestCp = lineCp(candidates[0].cp, candidates[0].mate)
  const window = varietyWindow(bot)
  const pool = candidates.filter(
    (line) => bestCp - lineCp(line.cp, line.mate) <= window,
  )
  if (pool.length === 1) return pool[0].pv[0]

  // Softmax instead of a linear weight: close moves are nearly interchangeable,
  // while a move at the edge of the window stays possible but rare.
  const hot = bot.style === 'aggressive' || bot.style === 'gambler' ? 1.35 : 1
  const temperature = (bot.rating < 900 ? 85 : bot.rating < 1700 ? 60 : 38) * hot
  const weights = pool.map((line) => {
    const gap = Math.max(0, bestCp - lineCp(line.cp, line.mate))
    return Math.exp(-gap / temperature)
  })
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let ticket = random() * total
  for (let index = 0; index < pool.length; index += 1) {
    ticket -= weights[index]
    if (ticket <= 0) return pool[index].pv[0]
  }
  return pool[0].pv[0]
}

/**
 * Replaces a move that walks into a third repetition with a *scored* near-equal
 * alternative. The previous fallback treated every unscored legal move as equal
 * to the best one, which could turn an avoidance into a random blunder. If no
 * scored alternative stays within 80 cp, keeping the repetition is honest.
 */
export function avoidRepetition(
  game: LocalGame,
  uci: string | null,
  legal: string[],
  result: SearchResult | null,
): string | null {
  if (!uci) return uci
  const probe = chessAt(game)
  try {
    probe.move({
      from: uci.slice(0, 2) as never,
      to: uci.slice(2, 4) as never,
      promotion: uci.length === 5 ? uci[4] : undefined,
    })
  } catch {
    return uci
  }
  if (!probe.isThreefoldRepetition()) return uci

  const scores = new Map<string, number>()
  for (const line of result?.lines ?? []) {
    if (line.pv[0] && legal.includes(line.pv[0])) {
      scores.set(line.pv[0], lineCp(line.cp, line.mate))
    }
  }
  if (!scores.size) return uci
  const best = Math.max(...scores.values())
  for (const [candidate, score] of scores) {
    if (candidate !== uci && best - score <= 80) return candidate
  }
  return uci
}
