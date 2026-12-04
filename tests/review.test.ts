import { describe, expect, test } from 'vitest'
import {
  classifyMove,
  CLASS_META,
  emptyCounts,
  MOVE_CLASSES,
  moveAccuracy,
  scoreToCp,
  winPercent,
} from '../src/review/classify'

const base = {
  isBest: false,
  bestWin: 50,
  secondWin: null as number | null,
  winBefore: 50,
  winAfter: 50,
  sacrifice: false,
  book: false,
}

describe('win probability model', () => {
  test('is symmetric around zero', () => {
    expect(winPercent(0)).toBeCloseTo(50, 5)
    expect(winPercent(300) + winPercent(-300)).toBeCloseTo(100, 5)
  })

  test('mate scores become deciding probabilities', () => {
    expect(winPercent(9990, 1)).toBe(100)
    expect(winPercent(-9990, -1)).toBe(0)
    expect(scoreToCp(0, 2)).toBe(9980)
    expect(scoreToCp(null, -3)).toBe(-9970)
  })

  test('accuracy is 100 when nothing is lost and falls with the drop', () => {
    expect(moveAccuracy(50, 50)).toBeCloseTo(100, 1)
    const small = moveAccuracy(70, 60)
    const large = moveAccuracy(70, 20)
    expect(small).toBeGreaterThan(large)
    expect(large).toBeGreaterThanOrEqual(0)
  })
})

describe('move classification', () => {
  test('a perfect move is best, a book move is book', () => {
    expect(classifyMove({ ...base, isBest: true, winAfter: 52 })).toBe('best')
    expect(classifyMove({ ...base, book: true })).toBe('book')
  })

  test('small losses are excellent or good, big ones are mistakes and blunders', () => {
    expect(classifyMove({ ...base, winBefore: 50, winAfter: 49 })).toBe('excellent')
    expect(classifyMove({ ...base, winBefore: 50, winAfter: 46 })).toBe('good')
    expect(classifyMove({ ...base, winBefore: 55, winAfter: 47 })).toBe('inaccuracy')
    expect(classifyMove({ ...base, winBefore: 60, winAfter: 45 })).toBe('mistake')
    expect(classifyMove({ ...base, winBefore: 70, winAfter: 30 })).toBe('blunder')
  })

  test('a missed win is a miss, not a plain blunder', () => {
    expect(
      classifyMove({
        ...base,
        winBefore: 80,
        bestWin: 90,
        secondWin: 20,
        winAfter: 55,
      }),
    ).toBe('miss')
  })

  test('only best sacrifices are brilliant, only clear best moves are great', () => {
    expect(
      classifyMove({ ...base, isBest: true, sacrifice: true, winAfter: 60 }),
    ).toBe('brilliant')
    expect(
      classifyMove({ ...base, isBest: true, winAfter: 60, bestWin: 70, secondWin: 40 }),
    ).toBe('great')
    expect(
      classifyMove({ ...base, isBest: true, sacrifice: true, winAfter: 10 }),
    ).toBe('best')
  })

  test('every class has a badge and a fresh counter starts at zero', () => {
    expect(MOVE_CLASSES).toHaveLength(10)
    for (const cls of MOVE_CLASSES) expect(CLASS_META[cls].symbol).toBeTruthy()
    const counts = emptyCounts()
    expect(Object.values(counts).every((value) => value === 0)).toBe(true)
  })
})
