// Measures how strong each bot really is.
//
// Why this is not just "play every bot against Stockfish":
//
//   1. `UCI_Elo` is not honest at the bottom of its range: a nominal 1800 plays
//      around 2280 at this time control. The anchors play each other first and
//      the fit uses their *measured* ratings. The 2850 anchor is the fixed point
//      of the scale.
//   2. Stockfish offers no anchor above 2850, so every bot over 2600 used to be
//      pinned to the same ceiling. Above that line the harness instead plays the
//      bots against each other, and one joint least-squares fit places all of
//      them on the same scale: anchor games set the absolute level, bot-vs-bot
//      games set the spacing.
//   3. The bots play at the movetime they use in the app, not at a flat 60 ms.
//      Games that reach the ply cap are adjudicated with a short full-strength
//      search rather than scored as draws, which would hand a free half point to
//      a bot that only shuffles.
//
// One record per game lives in .logs/bot-strength-games.json, so the run can be
// split into slices: every invocation resumes and only plays what is missing.
// `RUN_SECONDS` stops a slice cleanly; `REPORT_ONLY=1` just prints the report.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Chess } from 'chess.js'
import { BOTS, botById } from '../src/bots/bots.ts'

const ENGINE = new URL('../node_modules/stockfish/bin/stockfish-19-asm.js', import.meta.url).pathname
const LOGS = new URL('../.logs/', import.meta.url)
const RECORDS = new URL('bot-strength-games.json', LOGS)

const ANCHORS = {
  1800: { nominal: 1800, movetime: 90, limitElo: 1800 },
  2250: { nominal: 2250, movetime: 90, limitElo: 2250 },
  2850: { nominal: 2850, movetime: 90, limitElo: 2850 },
}
const ANCHOR_GAMES = Number(process.env.ANCHOR_GAMES || 16)
const GAMES = Number(process.env.GAMES || 16)

// Who plays whom. An anchor is a key of ANCHORS; anything else is a bot id.
// Elsa and Marco only need the two anchors around them; the three bots above
// 2600 need each other, because no calibrated anchor sits above them.
const MATCHES = [
  { a: 'elsa', b: '1800', games: GAMES },
  { a: 'elsa', b: '2250', games: GAMES },
  { a: 'marco', b: '1800', games: GAMES },
  { a: 'marco', b: '2250', games: GAMES },
  { a: 'iris', b: '2250', games: GAMES },
  { a: 'iris', b: '2850', games: GAMES },
  { a: 'viktor', b: '2850', games: GAMES },
  { a: 'ada', b: '2850', games: GAMES },
  { a: 'elsa', b: 'marco', games: 20 },
  { a: 'iris', b: 'viktor', games: 18 },
  { a: 'iris', b: 'ada', games: 18 },
  { a: 'viktor', b: 'ada', games: 18 },
]

const CONCURRENCY = Number(process.env.CONCURRENCY || 4)
const MAX_PLY = Number(process.env.MAX_PLY || 140)
const BOT_MS_CAP = Number(process.env.BOT_MS_CAP || 400)
const RUN_SECONDS = Number(process.env.RUN_SECONDS || 0)
const REPORT_ONLY = process.env.REPORT_ONLY === '1'
const RECALIBRATE = process.env.RECALIBRATE === '1'
const PINNED = 2850
const started = Date.now()
const deadline = RUN_SECONDS ? started + RUN_SECONDS * 1000 : Infinity

class Uci {
  constructor() {
    this.proc = spawn(process.execPath, [ENGINE], { stdio: ['pipe', 'pipe', 'pipe'] })
    this.lines = []
    this.waiters = []
    createInterface({ input: this.proc.stdout }).on('line', (line) => {
      this.lines.push(line)
      for (const waiter of [...this.waiters]) waiter(line)
    })
    this.proc.stderr.resume()
  }

  send(command) {
    this.proc.stdin.write(`${command}\n`)
  }

  once(predicate, timeout = 30000) {
    return new Promise((resolve, reject) => {
      const existing = this.lines.find(predicate)
      if (existing) return resolve(existing)
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((waiter) => waiter !== check)
        reject(new Error(`engine timeout; last lines: ${this.lines.slice(-6).join(' | ') || '(none)'}`))
      }, timeout)
      const check = (line) => {
        if (!predicate(line)) return
        clearTimeout(timer)
        this.waiters = this.waiters.filter((waiter) => waiter !== check)
        resolve(line)
      }
      this.waiters.push(check)
    })
  }

  async init() {
    this.send('uci')
    await this.once((line) => line === 'uciok')
    this.send('setoption name Hash value 16')
    this.send('setoption name Threads value 1')
    this.send('isready')
    await this.once((line) => line === 'readyok')
  }

  async search(fen, moves, { movetime, depth, skill, limitElo }) {
    this.send('setoption name MultiPV value 1')
    if (limitElo !== undefined) {
      this.send('setoption name UCI_LimitStrength value true')
      this.send(`setoption name UCI_Elo value ${limitElo}`)
    } else {
      this.send('setoption name UCI_LimitStrength value false')
      this.send(`setoption name Skill Level value ${skill ?? 20}`)
    }
    this.send('ucinewgame')
    this.send(moves.length ? `position fen ${fen} moves ${moves.join(' ')}` : `position fen ${fen}`)
    this.lines = []
    this.send(`go movetime ${movetime} depth ${depth}`)
    const best = await this.once((line) => line.startsWith('bestmove'), 30000)
    const candidate = best.split(' ')[1]
    let cp = null
    let mate = null
    for (const line of this.lines) {
      if (!line.startsWith('info ') || !line.includes(' score ')) continue
      const tokens = line.split(' ')
      const index = tokens.indexOf('score')
      const value = Number(tokens[index + 2])
      if (!Number.isFinite(value)) continue
      if (tokens[index + 1] === 'cp') {
        cp = value
        mate = null
      }
      if (tokens[index + 1] === 'mate') {
        mate = value
        cp = null
      }
    }
    return { uci: candidate && candidate !== '(none)' ? candidate : null, cp, mate }
  }

  close() {
    try {
      this.send('quit')
      this.proc.kill()
    } catch {
      /* already gone */
    }
  }
}

function rng(seed) {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let t = value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seedFor(text) {
  let hash = 2166136261
  for (const char of text) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function isAnchor(id) {
  return Object.hasOwn(ANCHORS, id)
}

function engineOptions(id) {
  if (isAnchor(id)) {
    const anchor = ANCHORS[id]
    return { movetime: anchor.movetime, depth: 18, limitElo: anchor.limitElo }
  }
  const bot = botById(id)
  return {
    movetime: Math.min(bot.search.movetime, BOT_MS_CAP),
    depth: Math.max(1, Math.min(bot.search.depth, 18)),
    skill: bot.search.skill,
  }
}

function blunderRate(id) {
  return isAnchor(id) ? 0 : botById(id).search.blunderRate
}

/** One game. Returns the score of the white side. */
async function playGame(white, black, random) {
  const chess = new Chess()
  const startFen = chess.fen()
  const moves = []
  let ply = 0
  while (!chess.isGameOver() && ply < MAX_PLY) {
    const whiteToMove = chess.turn() === 'w'
    const mover = whiteToMove ? white : black
    const legal = chess.moves({ verbose: true }).map((move) => `${move.from}${move.to}${move.promotion ?? ''}`)
    let uci = (await mover.engine.search(startFen, moves, mover.options)).uci
    if (!uci || !legal.includes(uci)) uci = legal[Math.floor(random() * legal.length)]
    if (mover.blunderRate > 0 && random() < mover.blunderRate) {
      uci = legal[Math.floor(random() * legal.length)]
    }
    try {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    } catch {
      break
    }
    moves.push(uci)
    ply += 1
  }
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 0 : 1
  if (chess.isGameOver()) return 0.5

  // Ply cap: adjudicate with a full-strength search instead of calling it a draw.
  const sideToMove = chess.turn()
  const judge = await (sideToMove === 'w' ? white : black).engine.search(startFen, moves, {
    movetime: 250,
    depth: 18,
    skill: 20,
  })
  let winner = 0
  if (judge.mate !== null) winner = (judge.mate > 0) === (sideToMove === 'w') ? 1 : -1
  else if (judge.cp !== null && Math.abs(judge.cp) >= 220)
    winner = (judge.cp > 0) === (sideToMove === 'w') ? 1 : -1
  if (winner > 0) return sideToMove === 'w' ? 1 : 0
  if (winner < 0) return sideToMove === 'w' ? 0 : 1
  return 0.5
}

/** Elo difference implied by a match score, clamped away from 0 and 1. */
function eloDiff(score, games) {
  const rate = Math.min(1 - 1 / (games * 2), Math.max(1 / (games * 2), score / games))
  return 400 * Math.log10(rate / (1 - rate))
}

function save(records) {
  mkdirSync(LOGS, { recursive: true })
  writeFileSync(RECORDS, JSON.stringify(records, null, 1))
}

function load() {
  if (!existsSync(RECORDS)) return { version: 3, anchors: [], games: [] }
  const parsed = JSON.parse(readFileSync(RECORDS, 'utf8'))
  if (parsed.version !== 3) return { version: 3, anchors: [], games: [] }
  return { version: 3, anchors: parsed.anchors ?? [], games: parsed.games ?? [] }
}

async function calibrate(records) {
  const pairs = [
    ['1800', '2250'],
    ['2250', '2850'],
  ]
  const played = []
  for (const [lowKey, highKey] of pairs) {
    const low = { engine: new Uci(), options: engineOptions(lowKey), blunderRate: 0 }
    const high = { engine: new Uci(), options: engineOptions(highKey), blunderRate: 0 }
    await low.engine.init()
    await high.engine.init()
    let score = 0
    try {
      for (let index = 0; index < ANCHOR_GAMES; index += 1) {
        const random = rng(seedFor(`${lowKey}/${highKey}/${index}`))
        const lowIsWhite = index % 2 === 0
        const result = await playGame(
          lowIsWhite ? low : high,
          lowIsWhite ? high : low,
          random,
        )
        score += lowIsWhite ? result : 1 - result
        console.log(`  calibration ${lowKey}/${highKey} ${index + 1}/${ANCHOR_GAMES}: ${score}`)
      }
    } finally {
      low.engine.close()
      high.engine.close()
    }
    played.push({ low: Number(lowKey), high: Number(highKey), lowScore: score, games: ANCHOR_GAMES })
    console.log(`calibration ${lowKey} vs ${highKey}: ${score}/${ANCHOR_GAMES}`)
  }
  // 2850 is the fixed point; 2250 and 1800 are derived from their games.
  const measured = new Map([[PINNED, PINNED]])
  const p2250 = played.find((row) => row.low === 2250)
  measured.set(2250, Math.round(PINNED + eloDiff(p2250.lowScore, p2250.games)))
  const p1800 = played.find((row) => row.low === 1800)
  measured.set(1800, Math.round(measured.get(2250) + eloDiff(p1800.lowScore, p1800.games)))
  records.anchors = Object.keys(ANCHORS).map((key) => ({
    key,
    nominal: Number(key),
    measured: measured.get(Number(key)),
  }))
  records.calibration = played
  save(records)
  console.log('anchors', records.anchors.map((anchor) => `${anchor.key}=${anchor.measured}`).join(', '))
}

function keyOf(game) {
  return `${game.a}/${game.b}`
}

function countFor(records, key) {
  return records.games.filter((game) => keyOf(game) === key).length
}

async function measureMatch(records, match) {
  const key = `${match.a}/${match.b}`
  const engines = { [match.a]: new Uci(), [match.b]: new Uci() }
  const players = Object.fromEntries(
    Object.entries(engines).map(([id, engine]) => [
      id,
      { engine, options: engineOptions(id), blunderRate: blunderRate(id) },
    ]),
  )
  await Promise.all(Object.values(engines).map((engine) => engine.init()))
  try {
    for (let index = countFor(records, key); index < match.games; index += 1) {
      if (Date.now() > deadline) return
      const aIsWhite = index % 2 === 0
      const random = rng(seedFor(`${key}/${index}`))
      const result = await playGame(
        aIsWhite ? players[match.a] : players[match.b],
        aIsWhite ? players[match.b] : players[match.a],
        random,
      )
      records.games.push({ a: match.a, b: match.b, score: aIsWhite ? result : 1 - result })
      save(records)
      console.log(`${key.padEnd(15)} ${countFor(records, key)}/${match.games}`)
    }
  } finally {
    Object.values(engines).forEach((engine) => engine.close())
  }
}

async function pool(items, limit, worker) {
  let cursor = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      await worker(items[index])
      if (Date.now() > deadline) return
    }
  })
  await Promise.all(runners)
}

function expected(a, b, ratings) {
  return 1 / (1 + 10 ** ((ratings[b] - ratings[a]) / 400))
}

/** Joint least-squares fit; anchors stay fixed at their measured ratings. */
function fit(games, fixed, { step = 5, passes = 6 } = {}) {
  const ratings = { ...fixed }
  const free = [...new Set(games.flatMap((game) => [game.a, game.b]))].filter(
    (id) => fixed[id] === undefined,
  )
  for (const id of free) ratings[id] ??= 2000
  for (let pass = 0; pass < passes; pass += 1) {
    for (const id of free) {
      let best = ratings[id]
      let bestError = Infinity
      for (let rating = 1200; rating <= 3400; rating += step) {
        ratings[id] = rating
        let total = 0
        for (const game of games) {
          if (game.a !== id && game.b !== id) continue
          const score = game.a === id ? game.score : 1 - game.score
          total += (score - expected(id, game.a === id ? game.b : game.a, ratings)) ** 2
        }
        if (total < bestError) {
          bestError = total
          best = rating
        }
      }
      ratings[id] = best
    }
  }
  return ratings
}

function report(records) {
  const fixed = Object.fromEntries(records.anchors.map((anchor) => [anchor.key, anchor.measured]))
  const games = records.games
  if (!games.length || !records.anchors.length) {
    console.log('no games recorded yet')
    return null
  }
  const ratings = fit(games, fixed)

  // Conditional bootstrap: resample the games and refit, which gives an honest
  // interval for each bot without pretending the anchors are uncertain.
  const random = rng(seedFor(JSON.stringify(games.map((game) => [game.a, game.b, game.score]))))
  const samples = new Map()
  for (let round = 0; round < 220; round += 1) {
    const sample = Array.from({ length: games.length }, () => games[Math.floor(random() * games.length)])
    const fitted = fit(sample, fixed, { step: 10, passes: 3 })
    for (const [id, rating] of Object.entries(fitted)) {
      if (fixed[id] !== undefined) continue
      if (!samples.has(id)) samples.set(id, [])
      samples.get(id).push(rating)
    }
  }

  const free = [...new Set(games.flatMap((game) => [game.a, game.b]))]
    .filter((id) => fixed[id] === undefined)
    .map((id) => {
      const values = (samples.get(id) ?? []).sort((a, b) => a - b)
      const low = values[Math.floor(values.length * 0.025)] ?? ratings[id]
      const high = values[Math.floor(values.length * 0.975)] ?? ratings[id]
      const own = games.filter((game) => game.a === id || game.b === id)
      const scores = own.reduce((sum, game) => sum + (game.a === id ? game.score : 1 - game.score), 0)
      const opponents = [...new Set(own.map((game) => (game.a === id ? game.b : game.a)))]
      return {
        id,
        name: botById(id).name,
        label: botById(id).rating,
        measured: ratings[id],
        low,
        high,
        games: own.length,
        score: scores,
        bound: scores === own.length ? 'lower' : scores === 0 ? 'upper' : null,
        byOpponent: opponents.map((opponent) => {
          const subset = own.filter((game) => (game.a === id ? game.b : game.a) === opponent)
          return {
            opponent,
            opponentRating: fixed[opponent] ?? ratings[opponent],
            score: subset.reduce((sum, game) => sum + (game.a === id ? game.score : 1 - game.score), 0),
            games: subset.length,
          }
        }),
      }
    })

  free.sort((a, b) => a.measured - b.measured)
  const lines = [
    '# Bot strength check',
    '',
    `Stockfish 19 lite (ASM) in Node. ${GAMES} games per anchor pair, bot-vs-bot matches above 2600, ${BOT_MS_CAP} ms cap per bot move, ${MAX_PLY}-ply adjudication at 220 cp.`,
    '',
    '## Anchors',
    '',
    '| Nominal | Measured |',
    '| --- | --- |',
    ...records.anchors.map((anchor) => `| ${anchor.nominal} | ${anchor.measured} |`),
    '',
    '`2850` is the fixed point of the scale; `2250` and `1800` are derived from',
    'their games against it. The fit uses the measured anchor ratings, and',
    'bot-vs-bot games supply the spacing above the anchor range.',
    '',
    '## Bots',
    '',
    '| Bot | Label | Measured (95%) | Games | vs anchors | vs bots |',
    '| --- | --- | --- | --- | --- | --- |',
    ...free.map((row) => {
      const anchorPart = row.byOpponent
        .filter((entry) => fixed[entry.opponent] !== undefined)
        .map((entry) => `${entry.opponent}: ${entry.score.toFixed(1)}/${entry.games}`)
        .join(' · ')
      const botPart = row.byOpponent
        .filter((entry) => fixed[entry.opponent] === undefined)
        .map((entry) => `${entry.botName ?? botById(entry.opponent).name}: ${entry.score.toFixed(1)}/${entry.games}`)
        .join(' · ')
      const shown = row.bound === 'lower' ? `≥ ${row.high}` : row.bound === 'upper' ? `≤ ${row.low}` : `${row.measured} (${row.low}–${row.high})`
      return `| ${row.name} | ${row.label} | ${shown} | ${row.games} | ${anchorPart || '—'} | ${botPart || '—'} |`
    }),
    '',
    '## Separation',
    '',
    ...free.flatMap((row, index) => {
      const next = free[index + 1]
      if (!next) return []
      const gap = next.measured - row.measured
      const overlap = next.low <= row.high && row.low <= next.high
      return [`${next.name} − ${row.name}: ${gap > 0 ? '+' : ''}${gap} Elo${overlap ? ' — intervals overlap' : ' — separated'}`]
    }),
    '',
    `Run time: ${((Date.now() - started) / 60000).toFixed(1)} minutes.`,
  ]
  const markdown = lines.join('\n')
  writeFileSync(new URL('bot-strength.md', LOGS), markdown)
  console.log(markdown)
  return { free, ratings, markdown }
}

const records = load()
const selected = process.env.BOTS
  ? BOTS.filter((bot) => process.env.BOTS.split(',').includes(bot.id)).map((bot) => bot.id)
  : BOTS.map((bot) => bot.id)

if (!REPORT_ONLY) {
  if (RECALIBRATE || !records.anchors.length) await calibrate(records)
  const work = MATCHES.filter(
    (match) => selected.includes(match.a) && (isAnchor(match.b) || selected.includes(match.b)),
  )
  const missing = work.reduce(
    (sum, match) => sum + Math.max(0, match.games - countFor(records, `${match.a}/${match.b}`)),
    0,
  )
  console.log(`need ${missing} games`)
  work.sort((a, b) => countFor(records, `${b.a}/${b.b}`) - countFor(records, `${a.a}/${a.b}`))
  await pool(work, CONCURRENCY, (match) => measureMatch(records, match))
  save(records)
}

const result = report(records)
if (result) {
  const byId = Object.fromEntries(result.free.map((row) => [row.id, row]))
  writeFileSync(
    new URL('bot-strength.json', LOGS),
    JSON.stringify(
      {
        engine: 'Stockfish 19 lite ASM',
        botMsCap: BOT_MS_CAP,
        maxPly: MAX_PLY,
        anchors: records.anchors,
        calibration: records.calibration,
        gamesPerPair: GAMES,
        games: records.games.length,
        minutes: Number(((Date.now() - started) / 60000).toFixed(1)),
        bots: Object.values(byId),
      },
      null,
      2,
    ),
  )
}
