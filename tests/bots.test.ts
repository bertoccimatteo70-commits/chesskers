import { describe, expect, test } from 'vitest'
import { Chess } from 'chess.js'
import { BOTS, botById, isMonotonic } from '../src/bots/bots'
import { avoidRepetition, botOptions, chooseMove } from '../src/bots/chooseMove'
import { quip } from '../src/bots/quips'
import { playUci, startGame } from '../src/game/chessGame'
import type { Line, SearchResult } from '../src/engine/stockfish'

const line = (uci: string, cp: number): Line => ({
  multipv: 1,
  pv: [uci],
  depth: 12,
  cp,
  mate: null,
})

describe('bot roster', () => {
  test('has twelve bots with unique ids and ascending ratings', () => {
    expect(BOTS).toHaveLength(12)
    expect(new Set(BOTS.map((bot) => bot.id)).size).toBe(12)
    for (let index = 1; index < BOTS.length; index += 1) {
      expect(BOTS[index].rating).toBeGreaterThan(BOTS[index - 1].rating)
    }
  })

  test('strength never goes backwards through the ladder', () => {
    expect(isMonotonic()).toBe(true)
    for (const bot of BOTS) {
      expect(bot.search.movetime).toBeGreaterThan(0)
      expect(bot.search.depth).toBeGreaterThan(0)
      expect(bot.search.blunderRate).toBeGreaterThanOrEqual(0)
      expect(bot.search.blunderRate).toBeLessThan(1)
      expect(bot.avatar).toMatch(/^\/bots\/.+\.webp$/)
    }
  })

  test('search options only send a skill level when no Elo cap is used', () => {
    for (const bot of BOTS) {
      const options = botOptions(bot)
      expect(options.movetime).toBe(bot.search.movetime)
      expect(options.multiPv).toBeGreaterThanOrEqual(4)
      if (bot.search.limitElo === undefined) expect(options.skill).toBe(bot.search.skill)
      else expect(options.skill).toBeUndefined()
    }
  })

  test('the weighted draw can reach every scored line, not only the first', () => {
    const bot = botById('marco')
    const result: SearchResult = {
      lines: [line('e2e4', 0), line('d2d4', 10), line('g1f3', 20), line('b1c3', 30)],
      bestMove: 'e2e4',
      depth: 12,
      timeMs: 1,
    }
    expect(chooseMove(bot, ['e2e4', 'd2d4', 'g1f3', 'b1c3'], result, () => 0)).toBe('e2e4')
    expect(chooseMove(bot, ['e2e4', 'd2d4', 'g1f3', 'b1c3'], result, () => 0.999)).toBe('b1c3')
  })

  test('repetition avoidance only considers moves the engine actually scored', () => {
    let game = startGame('ada', 'w')
    const replay = new Chess()
    for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1']) {
      const move = replay.move(san)
      game = playUci(game, `${move.from}${move.to}`)!
    }
    const result: SearchResult = {
      lines: [line('f6g8', 0), line('e7e5', -20)],
      bestMove: 'f6g8',
      depth: 12,
      timeMs: 1,
    }
    // a7a6 is legal but absent from the search result: it must never win the
    // fallback just because it happens to be first in the legal-move array.
    const legal = ['a7a6', 'f6g8', 'e7e5']
    expect(avoidRepetition(game, 'f6g8', legal, result)).toBe('e7e5')
    expect(
      avoidRepetition(game, 'f6g8', legal, {
        ...result,
        lines: [line('f6g8', 0)],
      }),
    ).toBe('f6g8')
  })

  test('a blunder rate of zero always plays the engine move', () => {
    const strong = botById('ada')
    expect(strong.search.blunderRate).toBe(0)
    expect(
      chooseMove(strong, ['e2e4', 'd2d4'], { lines: [], bestMove: 'd2d4', depth: 12, timeMs: 1 }),
    ).toBe('d2d4')
  })

  test('a certain blunder picks a legal move from the list', () => {
    const weak = { ...botById('pippo'), search: { ...botById('pippo').search, blunderRate: 1 } }
    const picked = chooseMove(weak, ['a2a3', 'b2b3'], null, () => 0.99)
    expect(['a2a3', 'b2b3']).toContain(picked)
    expect(chooseMove(weak, [], null)).toBeNull()
  })

  test('every bot answers in both languages', () => {
    for (const bot of BOTS) {
      expect(quip(bot, 'greeting', 'it')).not.toHaveLength(0)
      expect(quip(bot, 'greeting', 'en')).not.toHaveLength(0)
      expect(quip(bot, 'gameWin', 'it')).not.toBe(quip(bot, 'gameWin', 'en'))
    }
  })
})
