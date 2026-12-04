import { describe, expect, test } from 'vitest'
import { BOTS, botById, isMonotonic } from '../src/bots/bots'
import { botOptions, chooseMove } from '../src/bots/chooseMove'
import { quip } from '../src/bots/quips'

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
      if (bot.search.limitElo === undefined) expect(options.skill).toBe(bot.search.skill)
      else expect(options.skill).toBeUndefined()
    }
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
