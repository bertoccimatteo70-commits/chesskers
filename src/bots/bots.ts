// Twelve opponents. Strength is a combination of search limits, skill level and
// an explicit blunder rate, so the ladder is reproducible offline. Names come
// from different chess cultures but stay in the Latin alphabet, and the ids
// never change: saved games keep pointing at the right opponent.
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
    search: { movetime: 350, depth: 4, skill: 0, blunderRate: 0.34 },
  },
  {
    id: 'nina',
    name: 'Nina',
    rating: 575,
    country: 'ESP',
    style: 'beginner',
    voice: 'kind',
    avatar: '/bots/nina.webp',
    search: { movetime: 450, depth: 5, skill: 2, blunderRate: 0.26 },
  },
  {
    id: 'bruno',
    name: 'Bruno',
    rating: 750,
    country: 'BRA',
    style: 'aggressive',
    voice: 'cocky',
    avatar: '/bots/bruno.webp',
    search: { movetime: 550, depth: 6, skill: 3, blunderRate: 0.2 },
  },
  {
    id: 'zoe',
    name: 'Sofia',
    rating: 1100,
    country: 'ARG',
    style: 'gambler',
    voice: 'cocky',
    avatar: '/bots/zoe.webp',
    search: { movetime: 650, depth: 7, skill: 5, blunderRate: 0.13 },
  },
  {
    id: 'orazio',
    name: 'Orazio',
    rating: 1400,
    country: 'ITA',
    style: 'solid',
    voice: 'grim',
    avatar: '/bots/orazio.webp',
    search: { movetime: 750, depth: 8, skill: 7, blunderRate: 0.09 },
  },
  {
    id: 'vera',
    name: 'Greta',
    rating: 1600,
    country: 'GER',
    style: 'positional',
    voice: 'kind',
    avatar: '/bots/vera.webp',
    search: { movetime: 850, depth: 9, skill: 9, blunderRate: 0.06 },
  },
  {
    id: 'kaito',
    name: 'Tom',
    rating: 1850,
    country: 'ENG',
    style: 'tactical',
    voice: 'nerdy',
    avatar: '/bots/kaito.webp',
    search: { movetime: 950, depth: 11, skill: 11, blunderRate: 0.04 },
  },
  {
    id: 'elsa',
    name: 'Elsa',
    rating: 2385,
    country: 'SWE',
    style: 'solid',
    voice: 'kind',
    avatar: '/bots/elsa.webp',
    search: { movetime: 1100, depth: 12, skill: 13, blunderRate: 0.018 },
  },
  {
    id: 'marco',
    name: 'Marco',
    rating: 2465,
    country: 'ITA',
    style: 'positional',
    voice: 'grim',
    avatar: '/bots/marco.webp',
    search: { movetime: 1250, depth: 14, skill: 14, blunderRate: 0.012 },
  },
  {
    id: 'iris',
    name: 'Iris',
    rating: 2895,
    country: 'NED',
    style: 'tactical',
    voice: 'nerdy',
    avatar: '/bots/iris.webp',
    search: { movetime: 1450, depth: 16, skill: 16, blunderRate: 0.004 },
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
    search: { movetime: 1650, depth: 18, skill: 18, blunderRate: 0 },
  },
  {
    id: 'ada',
    name: 'Ada',
    rating: 3400,
    country: 'USA',
    title: 'GM',
    style: 'engine',
    voice: 'nerdy',
    avatar: '/bots/ada.webp',
    search: { movetime: 1900, depth: 20, skill: 20, blunderRate: 0 },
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
