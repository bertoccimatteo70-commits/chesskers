import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { en, it, type Key, type Lang } from './dict'

export type { Key, Lang }

const DICTS: Record<Lang, Record<Key, string>> = { it, en }

export function translate(
  lang: Lang,
  key: Key,
  params?: Record<string, string | number>,
): string {
  const template = DICTS[lang][key] ?? DICTS.it[key] ?? key
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

type I18nValue = {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: Key, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({
  lang,
  setLang,
  children,
}: {
  lang: Lang
  setLang: (lang: Lang) => void
  children: ReactNode
}) {
  const value = useMemo<I18nValue>(
    () => ({
      lang,
      setLang,
      t: (key, params) => translate(lang, key, params),
    }),
    [lang, setLang],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside I18nProvider')
  return value
}
