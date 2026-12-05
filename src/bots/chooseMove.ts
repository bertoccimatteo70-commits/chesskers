import type { SearchOptions, SearchResult } from '../engine/stockfish'
import type { Bot } from './bots'

/** Engine settings for one bot turn. */
export function botOptions(bot: Bot): SearchOptions {
  return {
    movetime: bot.search.movetime,
    depth: bot.search.depth,
    skill: bot.search.limitElo === undefined ? bot.search.skill : undefined,
    limitElo: bot.search.limitElo,
    multiPv: 3,
  }
}

/** Centipawns for a line, from mate scores when present. */
function lineCp(cp: number | null, mate: number | null): number {
  if (mate !== null) return mate > 0 ? 10000 - mate * 10 : -10000 - mate * 10
  return cp ?? 0
}

/** How far from the best move a bot is willing to look, in centipawns. */
export function varietyWindow(bot: Bot): number {
  if (bot.rating < 900) return 140
  if (bot.rating < 1700) return 90
  if (bot.rating < 2600) return 55
  return 30
}

/**
 * Chooses a move from an engine result. Weak bots deliberately play a random
 * legal move part of the time; every other bot picks among the near-best lines
 * with a weighted draw, so the same position does not always get the same
 * answer. The fallback is random too: a deterministic first legal move is what
 * made weak bots shuffle the same knight every game.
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
    .slice(0, 3)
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

  // Close moves are almost equally likely; a move at the edge of the window is
  // rarer. This keeps the play varied without throwing away the evaluation.
  const weights = pool.map((line) => {
    const gap = Math.max(0, bestCp - lineCp(line.cp, line.mate))
    return 1 / (1 + gap / 35)
  })
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let ticket = random() * total
  for (let index = 0; index < pool.length; index += 1) {
    ticket -= weights[index]
    if (ticket <= 0) return pool[index].pv[0]
  }
  return pool[0].pv[0]
}
