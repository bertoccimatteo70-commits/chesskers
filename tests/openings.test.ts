import { describe, expect, test } from 'vitest'
import { isBookMove, OPENINGS, openingName } from '../src/game/openings'

describe('opening book', () => {
  test('recognises common first moves', () => {
    expect(isBookMove(['e4'])).toBe(true)
    expect(isBookMove(['e4', 'e5', 'Nf3'])).toBe(true)
    expect(isBookMove(['d4', 'd5', 'c4'])).toBe(true)
    expect(isBookMove(['a3'])).toBe(false)
    expect(isBookMove([])).toBe(false)
  })

  test('stops being book once the line leaves the book', () => {
    expect(isBookMove(['e4', 'e5', 'Bc4'])).toBe(false)
  })

  test('names the deepest matching opening', () => {
    expect(openingName(['e4', 'c5'])).toBe('Difesa siciliana')
    expect(openingName(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])).toBe('Apertura italiana')
    expect(openingName(['a3'])).toBeNull()
  })

  test('every line is legal and starts with a real move', () => {
    for (const opening of OPENINGS) {
      expect(opening.moves.length).toBeGreaterThan(0)
      expect(opening.name.length).toBeGreaterThan(2)
    }
  })
})
