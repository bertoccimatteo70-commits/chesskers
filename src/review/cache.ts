// IndexedDB cache for engine evaluations. Reviews reopen instantly and a
// cancelled analysis can resume without paying for positions already searched.
const DB_NAME = 'chesskers-evals'
const STORE = 'evals'
const VERSION = 1

export type CachedEval = {
  key: string
  fen: string
  depth: number
  movetime: number
  lines: { cp: number | null; mate: number | null; pv: string[]; depth: number }[]
  at: number
}

let dbPromise: Promise<IDBDatabase | null> | null = null

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null)
      return
    }
    const request = indexedDB.open(DB_NAME, VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
  })
  return dbPromise
}

export function evalKey(fen: string, depth: number, movetime: number, multiPv: number) {
  return `${fen}|d${depth}|t${movetime}|m${multiPv}`
}

export async function readEval(key: string): Promise<CachedEval | null> {
  const db = await open()
  if (!db) return null
  return new Promise((resolve) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
    request.onsuccess = () => resolve((request.result as CachedEval | undefined) ?? null)
    request.onerror = () => resolve(null)
  })
}

export async function writeEval(value: CachedEval): Promise<void> {
  const db = await open()
  if (!db) return
  return new Promise((resolve) => {
    const request = db.transaction(STORE, 'readwrite').objectStore(STORE).put(value)
    request.onsuccess = () => resolve()
    request.onerror = () => resolve()
  })
}

export async function clearEvals(): Promise<void> {
  const db = await open()
  if (!db) return
  return new Promise((resolve) => {
    const request = db.transaction(STORE, 'readwrite').objectStore(STORE).clear()
    request.onsuccess = () => resolve()
    request.onerror = () => resolve()
  })
}
