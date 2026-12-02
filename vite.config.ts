import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

function offlineShell(): Plugin {
  let output: string
  return {
    name: 'fjale-offline-shell',
    apply: 'build',
    configResolved(config) {
      output = resolve(config.root, config.build.outDir)
    },
    async writeBundle() {
      const files = (await readdir(output, { recursive: true, withFileTypes: true }))
        .filter((entry) => entry.isFile())
        .map((entry) => resolve(entry.parentPath, entry.name).slice(output.length + 1).replaceAll('\\', '/'))
        .filter((file) => file !== 'sw.js')
        .sort()
      const worker = await readFile(new URL('./pwa/sw.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(worker)
      for (const file of files) hash.update(file).update(await readFile(resolve(output, file)))
      await writeFile(resolve(output, 'sw.js'),
        'const VERSION = ' + JSON.stringify(hash.digest('hex').slice(0, 16)) + ';\n' +
        'const FILES = ' + JSON.stringify(files) + ';\n' + worker)
    },
  }
}

export default defineConfig({ base: './', plugins: [react(), tailwind(), offlineShell()] })
