// Twelve opponents. Strength is a combination of search limits, skill level and
// an explicit blunder rate, so the ladder is reproducible offline.
export type BotStyle =
  | 'beginner'
  | 'solid'
  | 'aggressive'
  | 'positional'
  | 'gambler'
  | 'tactical'
  | 'engine'

export type BotSearch = {
  movetime: number
  depth: number
  skill: number
  limitElo?: number
  blunderRate: number
}

export type Bot = {
  id: string
  name: string
  rating: number
  country: string
  title?: string
  style: BotStyle
  voice: 'shy' | 'cocky' | 'kind' | 'grim' | 'nerdy'
  avatar: string
  search: BotSearch
}

export const BOTS: Bot[] = [
  {
    id: 'pippo',
    name: 'Pippo',
    rating: 400,
    country: 'ITA',
    style: 'beginner',
    voice: 'shy',
    avatar: '/bots/pippo.webp',
    search: { movetime: 40, depth: 1, skill: 0, blunderRate: 0.45 },
  },
  {
    id: 'nina',
    name: 'Nina',
    rating: 575,
    country: 'ESP',
    style: 'beginner',
    voice: 'kind',
    avatar: '/bots/nina.webp',
    search: { movetime: 40, depth: 1, skill: 1, blunderRate: 0.34 },
  },
  {
    id: 'bruno',
    name: 'Bruno',
    rating: 750,
    country: 'BRA',
    style: 'aggressive',
    voice: 'cocky',
    avatar: '/bots/bruno.webp',
    search: { movetime: 60, depth: 1, skill: 2, blunderRate: 0.24 },
  },
  {
    id: 'zoe',
    name: 'Zoe',
    rating: 1100,
    country: 'GRE',
    style: 'gambler',
    voice: 'cocky',
    avatar: '/bots/zoe.webp',
    search: { movetime: 60, depth: 2, skill: 3, blunderRate: 0.16 },
  },
  {
    id: 'orazio',
    name: 'Orazio',
    rating: 1400,
    country: 'ITA',
    style: 'solid',
    voice: 'grim',
    avatar: '/bots/orazio.webp',
    search: { movetime: 80, depth: 2, skill: 4, blunderRate: 0.11 },
  },
  {
    id: 'vera',
    name: 'Vera',
    rating: 1600,
    country: 'POL',
    style: 'positional',
    voice: 'kind',
    avatar: '/bots/vera.webp',
    search: { movetime: 100, depth: 3, skill: 6, blunderRate: 0.07 },
  },
  {
    id: 'kaito',
    name: 'Kaito',
    rating: 1850,
    country: 'JPN',
    style: 'tactical',
    voice: 'nerdy',
    avatar: '/bots/kaito.webp',
    search: { movetime: 120, depth: 4, skill: 8, blunderRate: 0.05 },
  },
  {
    id: 'elsa',
    name: 'Elsa',
    rating: 2385,
    country: 'SWE',
    style: 'solid',
    voice: 'kind',
    avatar: '/bots/elsa.webp',
    search: { movetime: 160, depth: 5, skill: 10, blunderRate: 0.035 },
  },
  {
    id: 'marco',
    name: 'Marco',
    rating: 2465,
    country: 'ITA',
    style: 'positional',
    voice: 'grim',
    avatar: '/bots/marco.webp',
    search: { movetime: 200, depth: 6, skill: 12, blunderRate: 0.02 },
  },
  {
    id: 'iris',
    name: 'Iris',
    rating: 2895,
    country: 'NED',
    style: 'tactical',
    voice: 'nerdy',
    avatar: '/bots/iris.webp',
    search: { movetime: 260, depth: 8, skill: 15, blunderRate: 0.01 },
  },
  {
    id: 'viktor',
    name: 'Viktor',
    rating: 3125,
    country: 'RUS',
    title: 'IM',
    style: 'engine',
    voice: 'grim',
    avatar: '/bots/viktor.webp',
    search: { movetime: 340, depth: 10, skill: 18, blunderRate: 0 },
  },
  {
    id: 'ada',
    name: 'Ada',
    rating: 3400,
    country: 'GBR',
    title: 'GM',
    style: 'engine',
    voice: 'nerdy',
    avatar: '/bots/ada.webp',
    search: { movetime: 500, depth: 12, skill: 20, blunderRate: 0 },
  },
]

export function botById(id: string): Bot {
  return BOTS.find((bot) => bot.id === id) ?? BOTS[0]
}

/** Strength must never go backwards from the weakest to the strongest bot. */
export function isMonotonic(bots: Bot[] = BOTS): boolean {
  return bots.every((bot, index) => {
    if (index === 0) return true
    const previous = bots[index - 1]
    return (
      bot.rating > previous.rating &&
      bot.search.depth >= previous.search.depth &&
      bot.search.movetime >= previous.search.movetime &&
      bot.search.skill >= previous.search.skill &&
      bot.search.blunderRate <= previous.search.blunderRate
    )
  })
}
