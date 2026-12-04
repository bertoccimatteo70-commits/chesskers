import { describe, expect, test } from 'vitest'
import { en, it } from '../src/i18n/dict'
import { translate } from '../src/i18n'

describe('translations', () => {
  test('both languages expose exactly the same keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(it).sort())
  })

  test('no translation is empty and placeholders match', () => {
    for (const key of Object.keys(it) as (keyof typeof it)[]) {
      expect(it[key].trim().length).toBeGreaterThan(0)
      expect(en[key].trim().length).toBeGreaterThan(0)
      const placeholders = (text: string) => (text.match(/\{(\w+)\}/g) ?? []).sort()
      expect(placeholders(en[key])).toEqual(placeholders(it[key]))
    }
  })

  test('interpolation fills named parameters', () => {
    expect(translate('it', 'review.progress', { done: 3, total: 10 })).toContain('3/10')
    expect(translate('en', 'history.vs', { name: 'Ada' })).toBe('against Ada')
    expect(translate('it', 'home.elo')).toBe('Il tuo Elo')
  })
})
