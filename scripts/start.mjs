// Release entry point: `bun run start` must work from a clean install, so it
// builds the app when dist/ is missing and then serves it.
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const target = process.env.CHESSKERS_DIR || 'dist'
const debug = target === 'dist-debug'

if (!existsSync(join(root, target, 'index.html'))) {
  console.log(
    debug
      ? 'No debug build found, building the debug bundle...'
      : 'No release build found, building the release bundle...',
  )
  const build = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    debug
      ? ['vite', 'build', '--mode', 'development', '--minify', 'false', '--outDir', 'dist-debug']
      : ['vite', 'build'],
    { cwd: root, stdio: 'inherit' },
  )
  if (build.status !== 0) process.exit(build.status || 1)
}

await import('./serve.mjs')
