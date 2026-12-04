// A thin UCI client around the Stockfish WASM worker. One search runs at a
// time; every caller awaits its turn. A search can be stopped, and stopping
// resolves with the best information collected so far instead of throwing.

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
          this.send('setoption name Hash value 32')
          this.send('setoption name Threads value 1')
          this.send('isready')
        }
        if (line === 'readyok' && !settled) {
          settled = true
          this.handshake = null
          resolve()
        }
      }
      this.send('uci')
      setTimeout(() => fail(new Error('Il motore non risponde.')), 20000)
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

  private onLine(line: string) {
    const pending = this.pending
    if (!pending) return
    if (line.startsWith('info ')) {
      const parsed = parseLine(line)
      if (parsed) {
        pending.lines.set(parsed.multipv, parsed)
        pending.depth = Math.max(pending.depth, parsed.depth)
      }
      return
    }
    if (line.startsWith('bestmove')) {
      const bestMove = line.split(' ')[1]
      this.finish({
        lines: [...pending.lines.values()].sort((a, b) => a.multipv - b.multipv),
        bestMove: bestMove && bestMove !== '(none)' ? bestMove : null,
        depth: pending.depth,
        timeMs: Date.now() - pending.started,
      })
    }
  }

  private finish(result: SearchResult) {
    const pending = this.pending
    if (!pending) return
    if (pending.timer) clearTimeout(pending.timer)
    this.pending = null
    pending.resolve(result)
  }

  /** Stop the running search; it resolves with whatever was found so far. */
  stop() {
    const pending = this.pending
    if (!pending) return
    pending.stopped = true
    this.send('stop')
    if (pending.timer) clearTimeout(pending.timer)
    setTimeout(() => {
      if (this.pending === pending) this.finish(this.partial(pending))
    }, 400)
  }

  private partial(pending: Pending): SearchResult {
    return {
      lines: [...pending.lines.values()].sort((a, b) => a.multipv - b.multipv),
      bestMove: pending.lines.get(1)?.pv[0] ?? null,
      depth: pending.depth,
      timeMs: Date.now() - pending.started,
    }
  }

  private applyOptions(options: SearchOptions) {
    const multiPv = options.multiPv ?? 1
    if (this.options.get('MultiPV') !== multiPv) {
      this.send(`setoption name MultiPV value ${multiPv}`)
      this.options.set('MultiPV', multiPv)
    }
    const skill = options.skill
    if (skill !== undefined) {
      this.send(`setoption name Skill Level value ${skill}`)
      this.send('setoption name UCI_LimitStrength value false')
    }
    if (options.limitElo !== undefined) {
      this.send('setoption name UCI_LimitStrength value true')
      this.send(`setoption name UCI_Elo value ${options.limitElo}`)
    }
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
          this.send('stop')
          setTimeout(() => {
            if (this.pending === pending) this.finish(this.partial(pending))
          }, 500)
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
        this.send(`ucinewgame`)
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
    this.options.clear()
  }
}

let shared: Engine | null = null
/** One worker for the whole app: bot turns, live checks and the review queue. */
export function engine(): Engine {
  shared ??= new Engine()
  return shared
}
