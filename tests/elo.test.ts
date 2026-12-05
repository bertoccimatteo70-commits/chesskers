import { describe, expect, test } from 'vitest'
import {
  applyResult,
  emptyElo,
  expectedScore,
  performanceRating,
  ratingDelta,
  START_RATING,
  winRate,
} from '../src/game/elo'

describe('local Elo', () => {
  test('starts at 1000 and expects 50% against an equal opponent', () => {
    const state = emptyElo()
    expect(state.rating).toBe(START_RATING)
    expect(expectedScore(1500, 1500)).toBeCloseTo(0.5, 6)
  })

  test('a performance rating follows the score and the opponent', () => {
    expect(performanceRating(1200, 0.5)).toBe(1200)
    expect(performanceRating(1200, 1)).toBeGreaterThan(1800)
    expect(performanceRating(1200, 0)).toBeLessThan(600)
  })

  test('beating a beginner is worth a few points, beating a master is worth much more', () => {
    const state = emptyElo()
    const beginner = ratingDelta(state, 400, 1)
    const master = ratingDelta(state, 2800, 1)
    const lossToBeginner = ratingDelta(state, 400, 0)
    expect(beginner).toBeGreaterThan(2)
    expect(master).toBeGreaterThan(150)
    expect(master).toBeGreaterThan(beginner * 10)
    expect(lossToBeginner).toBeLessThan(-80)
  })

  test('a result moves the rating by a visible amount, never by one point', () => {
    let state = emptyElo()
    const before = state.rating
    state = applyResult(state, 1400, 'win')
    expect(Math.abs(state.rating - before)).toBeGreaterThanOrEqual(10)
    expect(state.perf).toBeGreaterThan(1400)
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

  test('the rating is an average, so repeated games converge instead of exploding', () => {
    let state = emptyElo()
    for (let index = 0; index < 200; index += 1) state = applyResult(state, 1600, 'win')
    expect(state.rating).toBeGreaterThan(1500)
    expect(state.rating).toBeLessThan(2300)
    expect(state.games).toBe(200)
    expect(state.history).toHaveLength(200)
  })

  test('rating never falls below the floor', () => {
    let state = { ...emptyElo(), rating: 120 }
    for (let index = 0; index < 30; index += 1) state = applyResult(state, 2400, 'loss')
    expect(state.rating).toBeGreaterThanOrEqual(100)
  })
})
