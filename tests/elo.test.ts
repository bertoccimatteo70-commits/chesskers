import { describe, expect, test } from 'vitest'
import {
  applyResult,
  emptyElo,
  expectedScore,
  kFactor,
  ratingDelta,
  START_RATING,
  winRate,
} from '../src/game/elo'

describe('local Elo', () => {
  test('starts at 1000 and expects 50% against an equal opponent', () => {
    const state = emptyElo()
    expect(state.rating).toBe(START_RATING)
    expect(expectedScore(1500, 1500)).toBeCloseTo(0.5, 6)
    expect(ratingDelta(state, START_RATING, 1)).toBe(20)
  })

  test('k factor falls as games accumulate', () => {
    expect(kFactor(0)).toBe(40)
    expect(kFactor(10)).toBe(32)
    expect(kFactor(30)).toBe(24)
  })

  test('winning against a stronger bot is worth more than beating a weaker one', () => {
    const state = emptyElo()
    const strong = ratingDelta(state, 2000, 1)
    const weak = ratingDelta(state, 500, 1)
    expect(strong).toBeGreaterThan(weak)
  })

  test('results update counters, streak and peak', () => {
    let state = emptyElo()
    state = applyResult(state, 1200, 'win')
    state = applyResult(state, 1200, 'win')
    expect(state.wins).toBe(2)
    expect(state.streak).toBe(2)
    expect(state.bestStreak).toBe(2)
    expect(state.rating).toBeGreaterThan(START_RATING)
    state = applyResult(state, 1200, 'loss')
    expect(state.streak).toBe(-1)
    expect(state.losses).toBe(1)
    expect(state.peak).toBeGreaterThanOrEqual(state.rating)
    expect(winRate(state)).toBeGreaterThan(0)
  })

  test('rating never falls below the floor', () => {
    let state = { ...emptyElo(), rating: 120 }
    for (let index = 0; index < 30; index += 1) state = applyResult(state, 2400, 'loss')
    expect(state.rating).toBeGreaterThanOrEqual(100)
  })
})
