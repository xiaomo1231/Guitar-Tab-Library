import { parentPort, workerData } from 'node:worker_threads'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { identify, skipDir, groupPages, type Source, type Piece } from '../src/practice/catalog'
import { loadDailyProgram } from '../server/daily'
async function run() {
  const rows: Piece[] = [],
    warnings: string[] = []
  for (const source of workerData.sources as Source[]) {
    const prefix = '@' + source.id + '/'
    if (workerData.daily) {
      try {
        const program = await loadDailyProgram(source.dir)
        if (program.days.length) return { prefix, days: program.days }
      } catch {
        warnings.push(source.dir)
      }
      continue
    }
    let batch = ['']
    while (batch.length) {
      const stack: string[] = []
      let index = 0
      await Promise.all(
        Array.from({ length: Math.min(12, batch.length) }, async () => {
          while (index < batch.length) {
            const rel = batch[index++]
            try {
              const entries = await fs.readdir(path.join(source.dir, rel), { withFileTypes: true })
              for (const entry of entries) {
                if (entry.isSymbolicLink()) continue
                const file = rel + entry.name
                if (entry.isDirectory()) {
                  if (!skipDir(entry.name)) stack.push(file + '/')
                } else if (entry.isFile()) {
                  const r = identify(file, prefix)
                  if (r) rows.push(r)
                }
              }
            } catch {
              warnings.push(path.join(source.dir, rel))
            }
          }
        }),
      )
      batch = stack
    }
  }
  if (workerData.daily) return { prefix: '', days: [] }
  return { sources: workerData.sources, pieces: groupPages(rows), warnings }
}
run().then((r) => parentPort!.postMessage(r))
