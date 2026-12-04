// Copies the Stockfish 19 lite, single-threaded build from node_modules into
// public/engine so the browser can load it as a plain classic Web Worker
// (the loader resolves its own .wasm file next to itself).
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const source = join(root, 'node_modules', 'stockfish', 'bin')
const target = join(root, 'public', 'engine')
const files = ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']

if (!existsSync(source)) {
  console.error(
    'Stockfish is not installed yet. Run "npm install" before the engine sync.',
  )
  process.exit(1)
}

mkdirSync(target, { recursive: true })
for (const name of files) {
  const from = join(source, name)
  if (!existsSync(from)) {
    const available = readdirSync(source)
      .filter((file) => file.includes('lite'))
      .join(', ')
    console.error(`Missing ${name}. Available lite builds: ${available}`)
    process.exit(1)
  }
  copyFileSync(from, join(target, name))
}
console.log(`Engine ready in public/engine (${files.join(', ')})`)
