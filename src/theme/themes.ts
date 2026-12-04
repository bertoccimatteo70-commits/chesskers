export type ThemeId = 'green' | 'walnut' | 'slate'
export type PieceSet = 'classic' | 'minimal'

export type BoardTheme = {
  id: ThemeId
  light: string
  dark: string
  accent: string
  frame: string
  nameIt: string
  nameEn: string
}

export const THEMES: BoardTheme[] = [
  {
    id: 'green',
    light: '#ecdfc6',
    dark: '#7c9b72',
    accent: '#2f6f4e',
    frame: '#2b3a30',
    nameIt: 'Verde classico',
    nameEn: 'Classic green',
  },
  {
    id: 'walnut',
    light: '#e8d5b5',
    dark: '#a97b52',
    accent: '#8a4f2d',
    frame: '#3b2a1e',
    nameIt: 'Noce',
    nameEn: 'Walnut',
  },
  {
    id: 'slate',
    light: '#c9d3da',
    dark: '#5a7280',
    accent: '#33495a',
    frame: '#1d2830',
    nameIt: 'Ardesia',
    nameEn: 'Slate',
  },
]

export function themeById(id: ThemeId): BoardTheme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]
}
