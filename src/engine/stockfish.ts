// A thin UCI client around the Stockfish WASM worker. One search runs at a
// time; every caller awaits its turn. A search can be stopped, and stopping
// resolves with the best information collected so far instead of throwing.
//
// A stopped search may still send its `bestmove` after we moved on. That late
// line used to be able to close the *next* search, which made bots replay an
// old move. The drain counter below swallows every late bestmove before a new
// `go` is sent.

export type Score = { cp: number | null; mate: number | null }
export type Line = Score & { multipv: number; pv: string[]; depth: number }
export type SearchResult = {
  lines: Line[]
  bestMove: string | null
  depth: number
  timeMs: number
}
export type SearchOptions = {
  movetime?: number
  depth?: number
  multiPv?: number
  skill?: number
  limitElo?: number
}

export const ENGINE_URL = '/engine/stockfish-19-lite-single.js'
export const ENGINE_LABEL = 'Stockfish 19 lite'
/** 16 MB keeps the WASM heap small enough for a 1 GB phone. */
export const HASH_MB = 16

type Pending = {
  lines: Map<number, Line>
  depth: number
  started: number
  resolve: (result: SearchResult) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout> | null
  stopped: boolean
}

function parseLine(text: string): Line | null {
  if (!text.startsWith('info ') || !text.includes(' pv ')) return null
  const tokens = text.split(' ')
  const read = (name: string) => {
    const index = tokens.indexOf(name)
    return index >= 0 ? tokens[index + 1] : undefined
  }
  const multipv = Number(read('multipv') ?? 1)
  const depth = Number(read('depth') ?? 0)
  const scoreIndex = tokens.indexOf('score')
  if (scoreIndex < 0) return null
  const kind = tokens[scoreIndex + 1]
  const value = Number(tokens[scoreIndex + 2])
  if (!Number.isFinite(value)) return null
  const pvIndex = tokens.indexOf('pv')
  return {
    multipv: Number.isFinite(multipv) ? multipv : 1,
    depth: Number.isFinite(depth) ? depth : 0,
    cp: kind === 'cp' ? value : null,
    mate: kind === 'mate' ? value : null,
    pv: tokens.slice(pvIndex + 1),
  }
}

export class Engine {
  private worker: Worker | null = null
  private readyPromise: Promise<void> | null = null
  private chain: Promise<unknown> = Promise.resolve()
  private pending: Pending | null = null
  private handshake: ((line: string) => void) | null = null
  private options = new Map<string, string | number>()
  /** Late `bestmove` lines still owed by searches we already gave up on. */
  private drain = 0
  private drainWaiters: (() => void)[] = []
  /** UCI transcript of the last exchanges, shown by the debug panel. */
  log: string[] = []
  version = ENGINE_LABEL

  private ensure(): Promise<void> {
    if (this.readyPromise) return this.readyPromise
    this.readyPromise = new Promise<void>((resolve, reject) => {
      let settled = false
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        // A failed worker must not poison every later search: drop it and let
        // a retry build a fresh one.
        this.worker?.terminate()
        this.worker = null
        this.readyPromise = null
        this.handshake = null
        reject(error)
      }
      this.worker = new Worker(ENGINE_URL)
      this.worker.onerror = () => fail(new Error('Il motore non si è caricato.'))
      this.worker.onmessage = (event: MessageEvent<string>) => {
        const line = typeof event.data === 'string' ? event.data : ''
        this.handshake?.(line)
        if (line.startsWith('id name ')) this.version = line.slice(8).trim()
        if (line.startsWith('info') || line.startsWith('bestmove') || line === 'uciok' || line === 'readyok')
          this.record(`<< ${line}`)
        this.onLine(line)
      }
      this.handshake = (line) => {
        if (line === 'uciok') {
          this.send(`setoption name Hash value ${HASH_MB}`)
          this.send('setoption name Threads value 1')
          this.send('setoption name Skill Level value 20')
          this.send('isready')
        }
        if (line === 'readyok' && !settled) {
          settled = true
          this.handshake = null
          resolve()
        }
      }
      this.send('uci')
      setTimeout(() => fail(new Error('Il motore non risponde.')), 12000)
    })
    return this.readyPromise
  }

  private send(command: string) {
    this.record(`>> ${command}`)
    this.worker?.postMessage(command)
  }

  private record(line: string) {
    this.log.push(line)
    if (this.log.length > 240) this.log.splice(0, this.log.length - 240)
  }

  private drainDone() {
    if (this.drain > 0) return
    const waiters = this.drainWaiters
    this.drainWaiters = []
    for (const resolve of waiters) resolve()
  }

  /** Waits (briefly) until every late bestmove has arrived. */
  private settle(): Promise<void> {
    if (this.drain === 0) return Promise.resolve()
    return new Promise<void>((resolve) => {
      this.drainWaiters.push(resolve)
      setTimeout(resolve, 1200)
    })
  }

  private onLine(line: string) {
    if (line.startsWith('bestmove')) {
      if (this.drain > 0) {
        this.drain -= 1
        this.drainDone()
        return
      }
      const pending = this.pending
      if (!pending) return
      const bestMove = line.split(' ')[1]
      this.finish({
        lines: [...pending.lines.values()].sort((a, b) => a.multipv - b.multipv),
        bestMove: bestMove && bestMove !== '(none)' ? bestMove : null,
        depth: pending.depth,
        timeMs: Date.now() - pending.started,
      })
      return
    }
    const pending = this.pending
    if (!pending) return
    if (line.startsWith('info ')) {
      const parsed = parseLine(line)
      if (parsed) {
        pending.lines.set(parsed.multipv, parsed)
        pending.depth = Math.max(pending.depth, parsed.depth)
      }
    }
  }

  private finish(result: SearchResult) {
    const pending = this.pending
    if (!pending) return
    if (pending.timer) clearTimeout(pending.timer)
    this.pending = null
    pending.resolve(result)
  }

  private partial(pending: Pending): SearchResult {
    return {
      lines: [...pending.lines.values()].sort((a, b) => a.multipv - b.multipv),
      bestMove: pending.lines.get(1)?.pv[0] ?? null,
      depth: pending.depth,
      timeMs: Date.now() - pending.started,
    }
  }

  /**
   * Stop the running search. Stockfish answers with `bestmove`; we wait for it
   * so it cannot be mistaken for the answer to the next search.
   */
  stop() {
    const pending = this.pending
    if (!pending || pending.stopped) return
    pending.stopped = true
    this.send('stop')
    if (pending.timer) clearTimeout(pending.timer)
    pending.timer = setTimeout(() => {
      if (this.pending !== pending) return
      // The engine did not answer: close the search and swallow its bestmove.
      this.drain += 1
      this.finish(this.partial(pending))
      setTimeout(() => {
        if (this.drain > 0) {
          this.drain = 0
          this.drainDone()
        }
      }, 1500)
    }, 1500)
  }

  private applyOptions(options: SearchOptions) {
    const multiPv = options.multiPv ?? 1
    if (this.options.get('MultiPV') !== multiPv) {
      this.send(`setoption name MultiPV value ${multiPv}`)
      this.options.set('MultiPV', multiPv)
    }
    // Always set a skill level: a weak bot must not leave Skill Level 0 behind
    // for the live analysis that runs on the human's turn.
    if (options.limitElo !== undefined) {
      this.send('setoption name UCI_LimitStrength value true')
      this.send(`setoption name UCI_Elo value ${options.limitElo}`)
      return
    }
    this.send('setoption name UCI_LimitStrength value false')
    const skill = options.skill ?? 20
    if (this.options.get('Skill') !== skill) {
      this.send(`setoption name Skill Level value ${skill}`)
      this.options.set('Skill', skill)
    }
  }

  /** Call once per new game: clears the transposition table. */
  newGame() {
    this.send('ucinewgame')
    this.send('setoption name Clear Hash')
    this.options.clear()
  }

  /**
   * `fen` is the position *before* `moves`: it is sent as `position fen ...
   * moves ...`, so callers pass the start position and the full move list.
   */
  search(
    fen: string,
    moves: string[],
    options: SearchOptions,
  ): Promise<SearchResult> {
    const run = async () => {
      await this.ensure()
      await this.settle()
      this.applyOptions(options)
      return new Promise<SearchResult>((resolve, reject) => {
        const pending: Pending = {
          lines: new Map(),
          depth: 0,
          started: Date.now(),
          resolve,
          reject,
          timer: null,
          stopped: false,
        }
        this.pending = pending
        const budget = (options.movetime ?? 500) + 8000
        pending.timer = setTimeout(() => {
          if (this.pending !== pending) return
          this.stop()
        }, budget)
        const position = moves.length
          ? `position fen ${fen} moves ${moves.join(' ')}`
          : `position fen ${fen}`
        const limits = [
          options.movetime ? `movetime ${options.movetime}` : '',
          options.depth ? `depth ${options.depth}` : '',
        ]
          .filter(Boolean)
          .join(' ')
        this.send(position)
        this.send(`go ${limits || 'movetime 500'}`)
      })
    }
    const next = this.chain.then(run, run)
    this.chain = next.catch(() => undefined)
    return next
  }

  async bestMove(
    fen: string,
    moves: string[],
    options: SearchOptions,
  ): Promise<string | null> {
    const result = await this.search(fen, moves, options)
    return result.bestMove
  }

  dispose() {
    this.stop()
    this.worker?.terminate()
    this.worker = null
    this.readyPromise = null
    this.handshake = null
    this.pending = null
    this.options.clear()
    this.drain = 0
  }
}

let shared: Engine | null = null
/** One worker for the whole app: bot turns, live checks and the review queue. */
export function engine(): Engine {
  shared ??= new Engine()
  return shared
}

/** Rebuild the worker after a load failure; the next search starts clean. */
export function resetEngine(): void {
  shared?.dispose()
  shared = null
}
