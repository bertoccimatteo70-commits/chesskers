import type { SearchOptions, SearchResult } from '../engine/stockfish'
import type { Bot } from './bots'

/** Engine settings for one bot turn. */
export function botOptions(bot: Bot): SearchOptions {
  return {
    movetime: bot.search.movetime,
    depth: bot.search.depth,
    skill: bot.search.limitElo === undefined ? bot.search.skill : undefined,
    limitElo: bot.search.limitElo,
    multiPv: 1,
  }
}

/**
 * Chooses a move from an engine result. Weak bots deliberately play a random
 * legal move part of the time, which is what makes a 400-rated opponent feel
 * like a beginner instead of a slow engine.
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
  const candidate =
    result?.bestMove ?? result?.lines[0]?.pv[0] ?? null
  if (candidate && legalUci.includes(candidate)) return candidate
  return legalUci[0] ?? null
}
