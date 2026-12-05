// Measures how strong each bot really is.
//
// Anchors are Stockfish 19 limited with `UCI_Elo`, at the same short time
// control the bots play at. Three things matter for the numbers to mean
// something:
//
//   1. `UCI_Elo` only exists above Stockfish's floor (1320), so the anchors
//      stay inside its supported range instead of asking for 1100 and getting
//      1320 back.
//   2. The anchors play each other with the same options, so the report can
//      show how much of the nominal ladder a limited Stockfish really covers
//      at this time control.
//   3. Games that reach the ply cap are adjudicated with a short search
//      instead of being scored as draws, which would hand half a point to a
//      bot that only shuffles against a much stronger anchor.
//
// The harness uses the ASM build of the same engine, because Node cannot run
// the browser Worker build. Results are written to .logs/bot-strength.{json,md}.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Chess } from 'chess.js'
import { BOTS } from '../src/bots/bots.ts'

const ENGINE = new URL('../node_modules/stockfish/bin/stockfish-19-asm.js', import.meta.url).pathname
// Spread across the roster: 1350 sits just above Stockfish's own floor, 2850 is
// near the top of the range the limiter supports. The three weakest bots stay
// below the bottom anchor and are reported as a bound.
const ANCHORS = [1350, 1800, 2250, 2850]
const ANCHOR_MOVETIME = Number(process.env.ANCHOR_MS || 60)
// The anchors also play each other, so the report can show how much of the
// nominal ladder a limited Stockfish really covers at this time control.
const ANCHOR_GAMES = Number(process.env.ANCHOR_GAMES || 8)
// The strongest anchor is the one the whole scale hangs on: Stockfish's limiter
// is closest to its nominal rating at the top of its range.
const PINNED = ANCHORS[ANCHORS.length - 1]
const GAMES_PER_ANCHOR = Number(process.env.GAMES || 8)
const CONCURRENCY = Number(process.env.CONCURRENCY || 4)
const MAX_PLY = 200
const TIME_CAP = 60

class Uci {
  constructor() {
    this.proc = spawn(process.execPath, [ENGINE], { stdio: ['pipe', 'pipe', 'pipe'] })
    this.lines = []
    this.waiters = []
    createInterface({ input: this.proc.stdout }).on('line', (line) => {
      if (line.startsWith('id name ')) this.name = line.slice(8)
      this.lines.push(line)
      for (const waiter of [...this.waiters]) waiter(line)
    })
    this.proc.stderr.resume()
  }

  send(command) {
    this.proc.stdin.write(`${command}\n`)
  }

  once(predicate, timeout = 15000) {
    return new Promise((resolve, reject) => {
      const existing = this.lines.find(predicate)
      if (existing) return resolve(existing)
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((waiter) => waiter !== check)
        reject(
          new Error(
            `engine timeout; last lines: ${this.lines.slice(-6).join(' | ') || '(none)'}`,
          ),
        )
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
    const options = []
    options.push('setoption name MultiPV value 1')
    if (limitElo !== undefined) {
      options.push('setoption name UCI_LimitStrength value true')
      options.push(`setoption name UCI_Elo value ${limitElo}`)
    } else {
      options.push('setoption name UCI_LimitStrength value false')
      options.push(`setoption name Skill Level value ${skill ?? 20}`)
    }
    for (const option of options) this.send(option)
    this.send('ucinewgame')
    this.send(moves.length ? `position fen ${fen} moves ${moves.join(' ')}` : `position fen ${fen}`)
    this.lines = []
    this.send(`go movetime ${movetime} depth ${depth}`)
    const best = await this.once((line) => line.startsWith('bestmove'), 20000)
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
      /* the process may already be gone */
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

function anchorOptions(elo) {
  return { movetime: ANCHOR_MOVETIME, depth: 18, limitElo: elo }
}

function botOptions(bot) {
  return {
    movetime: Math.min(bot.search.movetime, TIME_CAP),
    depth: Math.max(1, Math.min(bot.search.depth, 18)),
    skill: bot.search.skill,
  }
}

/** One game between two UCI searches. Returns the score of the white side. */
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
    if (!uci || !legal.includes(uci)) {
      // A discarded or illegal move is treated like a blunder: pick a legal move.
      uci = legal[Math.floor(random() * legal.length)]
    }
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

  // Ply cap: adjudicate with a short full-strength search instead of calling the
  // game a draw. Counting it as half a point would let a bot that only shuffles
  // "draw" against an anchor it is nowhere near.
  const sideToMove = chess.turn()
  const judge = await (sideToMove === 'w' ? white : black).engine.search(startFen, moves, {
    movetime: 200,
    depth: 18,
    skill: 20,
  })
  let winner = 0
  if (judge.mate !== null) winner = (judge.mate > 0) === (sideToMove === 'w') ? 1 : -1
  else if (judge.cp !== null && Math.abs(judge.cp) >= 250)
    winner = (judge.cp > 0) === (sideToMove === 'w') ? 1 : -1
  if (winner > 0) return sideToMove === 'w' ? 1 : 0
  if (winner < 0) return sideToMove === 'w' ? 0 : 1
  return 0.5
}

/**
 * Goodness of fit as a squared error on the score. A win/loss likelihood that
 * treats a draw as a constant cannot place a bot that only draws and loses —
 * it falls to the bottom of the range — so the fit follows the standard
 * "score minus expected score" least-squares Elo estimate instead.
 */
function likelihood(results, rating) {
  let total = 0
  for (const { score, opponent } of results) {
    const expected = 1 / (1 + 10 ** ((opponent - rating) / 400))
    total -= (score - expected) ** 2
  }
  return total
}

function estimateElo(results, { min = 200, max = 3400 } = {}) {
  let bestRating = min
  let bestLikelihood = -Infinity
  for (let rating = min; rating <= max; rating += 5) {
    const value = likelihood(results, rating)
    if (value > bestLikelihood) {
      bestLikelihood = value
      bestRating = rating
    }
  }
  // All wins or all losses: the fit is only a bound, not a rating.
  const score = results.reduce((sum, result) => sum + result.score, 0)
  const bound = score === results.length ? 'lower' : score === 0 ? 'upper' : null
  return { rating: bestRating, bound }
}

/** A rating outside the anchors' span is reported as a bound, not a number. */
function shown(row) {
  if (row.bound === 'upper') return `≤ ${ANCHORS[0] - 350}`
  if (row.bound === 'lower') return `≥ ${ANCHORS[ANCHORS.length - 1]}`
  return `${row.measured}`
}

function signed(value) {
  if (value === null) return '—'
  return `${value >= 0 ? '+' : ''}${value}`
}

/** Elo difference implied by a match score, clamped away from 0 and 1. */
function eloDiff(score, games) {
  const rate = Math.min(1 - 1 / (games * 2), Math.max(1 / (games * 2), score / games))
  return 400 * Math.log10(rate / (1 - rate))
}

async function calibrateAnchors() {
  const pairs = []
  for (let a = 0; a < ANCHORS.length; a += 1) {
    for (let b = a + 1; b < ANCHORS.length; b += 1) {
      const low = ANCHORS[a]
      const high = ANCHORS[b]
      const games = ANCHOR_GAMES
      const lowEngine = new Uci()
      const highEngine = new Uci()
      await lowEngine.init()
      await highEngine.init()
      const lowPlayer = { engine: lowEngine, options: anchorOptions(low), blunderRate: 0 }
      const highPlayer = { engine: highEngine, options: anchorOptions(high), blunderRate: 0 }
      let score = 0
      try {
        for (let index = 0; index < games; index += 1) {
          const random = rng(low * 7919 + high * 104729 + index)
          const lowIsWhite = index % 2 === 0
          const result = await playGame(
            lowIsWhite ? lowPlayer : highPlayer,
            lowIsWhite ? highPlayer : lowPlayer,
            random,
          )
          score += lowIsWhite ? result : 1 - result
        }
      } finally {
        lowEngine.close()
        highEngine.close()
      }
      pairs.push({ low, high, score, games })
      console.log(`anchor ${low} vs ${high}: ${score}/${games}`)
    }
  }
  // The strongest anchor keeps its nominal rating; the others are derived down
  // the chain, so every anchor rating comes from games rather than from the
  // option it was set with.
  const measured = new Map([[PINNED, PINNED]])
  const chain = ANCHORS.filter((elo) => elo !== PINNED).sort((a, b) => b - a)
  for (const elo of chain) {
    const below = [...measured.keys()].filter((value) => value !== elo).sort((a, b) => a - b)[0]
    const pair =
      pairs.find((entry) => entry.low === elo && entry.high === below) ??
      pairs.find((entry) => entry.low === below && entry.high === elo)
    if (!pair) continue
    const lowScore = pair.low === elo ? pair.score : pair.games - pair.score
    measured.set(elo, Math.round(measured.get(below) + eloDiff(lowScore, pair.games)))
  }
  const rows = ANCHORS.map((elo) => ({
    nominal: elo,
    measured: measured.get(elo) ?? elo,
    delta: (measured.get(elo) ?? elo) - elo,
  }))
  console.log('anchor calibration', rows.map((row) => `${row.nominal}->${row.measured}`).join(', '))
  return { rows, pairs }
}

async function measureBot(bot) {
  const games = []
  for (const anchor of ANCHORS) {
    const botEngine = new Uci()
    const anchorEngine = new Uci()
    await botEngine.init()
    await anchorEngine.init()
    const botPlayer = { engine: botEngine, options: botOptions(bot), blunderRate: bot.search.blunderRate }
    const anchorPlayer = { engine: anchorEngine, options: anchorOptions(anchor), blunderRate: 0 }
    try {
      for (let game = 0; game < GAMES_PER_ANCHOR; game += 1) {
        const botIsWhite = game % 2 === 0
        const random = rng(bot.rating * 1000 + anchor * 10 + game)
        const score = await playGame(
          botIsWhite ? botPlayer : anchorPlayer,
          botIsWhite ? anchorPlayer : botPlayer,
          random,
        )
        games.push({ anchor, score: botIsWhite ? score : 1 - score })
      }
    } finally {
      botEngine.close()
      anchorEngine.close()
    }
    const subset = games.filter((entry) => entry.anchor === anchor)
    const score = subset.reduce((sum, entry) => sum + entry.score, 0)
    console.log(
      `${bot.name.padEnd(8)} vs ${anchor}: ${score.toFixed(1)}/${GAMES_PER_ANCHOR} ` +
        `(${((score / GAMES_PER_ANCHOR) * 100).toFixed(0)}%)`,
    )
  }
  const { rating: measured, bound } = estimateElo(
    games.map((game) => ({ score: game.score, opponent: game.anchor })),
  )
  return {
    id: bot.id,
    name: bot.name,
    label: bot.rating,
    measured,
    bound,
    delta: bound ? null : measured - bot.rating,
    games: games.length,
    byAnchor: ANCHORS.map((anchor) => {
      const subset = games.filter((entry) => entry.anchor === anchor)
      return { anchor, score: subset.reduce((sum, entry) => sum + entry.score, 0), games: subset.length }
    }),
  }
}

async function pool(items, limit, worker) {
  const results = []
  let cursor = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await worker(items[index])
    }
  })
  await Promise.all(runners)
  return results
}

mkdirSync(new URL('../.logs', import.meta.url), { recursive: true })
const selected = process.env.BOTS
  ? BOTS.filter((bot) => process.env.BOTS.split(',').includes(bot.id))
  : BOTS
console.log(
  `Measuring ${selected.length} bots, ${GAMES_PER_ANCHOR} games per anchor x ${ANCHORS.length} anchors`,
)

const started = Date.now()
const calibration = await calibrateAnchors()
const rows = await pool(selected, CONCURRENCY, async (bot) => {
  const row = await measureBot(bot)
  console.log(
    `${row.name.padEnd(8)} label ${row.label} measured ${shown(row)} (${signed(row.delta)})`,
  )
  return row
})

const report = {
  engine: 'Stockfish 19 lite ASM',
  timeCapMs: TIME_CAP,
  anchors: ANCHORS,
  anchorMovetimeMs: ANCHOR_MOVETIME,
  anchorCalibration: calibration.rows,
  gamesPerAnchor: GAMES_PER_ANCHOR,
  minutes: Number(((Date.now() - started) / 60000).toFixed(1)),
  bots: rows,
}
writeFileSync(new URL('../.logs/bot-strength.json', import.meta.url), JSON.stringify(report, null, 2))

const lines = [
  '# Bot strength check',
  '',
  `Stockfish 19 lite (ASM) in Node, ${GAMES_PER_ANCHOR} games per anchor against Elo-limited anchors ${ANCHORS.join(', ')} at ${ANCHOR_MOVETIME} ms, ${TIME_CAP} ms per bot move cap.`,
  '',
  '## Anchor calibration',
  '',
  'The anchors play each other with the same options; the strongest one keeps its',
  'nominal rating and the others are derived from those games.',
  '',
  '| Nominal | Measured | Delta |',
  '| --- | --- | --- |',
  ...calibration.rows.map(
    (row) => `| ${row.nominal} | ${row.measured} | ${row.delta >= 0 ? '+' : ''}${row.delta} |`,
  ),
  '',
  '## Bots',
  '',
  `| Bot | Label | Measured | Delta | ${ANCHORS.map((anchor) => `vs ${anchor}`).join(' | ')} |`,
  `| --- | --- | --- | --- | ${ANCHORS.map(() => '---').join(' | ')} |`,
  ...rows.map(
    (row) =>
      `| ${row.name} | ${row.label} | ${shown(row)} | ${signed(row.delta)} | ${row.byAnchor
        .map((entry) => `${entry.score.toFixed(1)}/${entry.games}`)
        .join(' | ')} |`,
  ),
  '',
  `Run time: ${report.minutes} minutes.`,
]
writeFileSync(new URL('../.logs/bot-strength.md', import.meta.url), lines.join('\n'))
console.log(lines.join('\n'))
