import { useEffect, useState } from 'react'
import { desktop } from '@/app/desktop'
import type { DailyDay } from '@/songs/scoreServerTypes'
import { ScoreLibrary } from '@/features/scores/scoreLibraryClient'
import { ScoreImages } from '@/widgets/scores/ScoreViewerFiles'
import { Link } from 'react-router-dom'
import { fail } from './store'
function Demo({ path }: { path: string }) {
  const [url, set] = useState('')
  useEffect(() => {
    let active = true,
      src = ''
    ScoreLibrary.read(path)
      .then((b) => {
        if (active) {
          src = URL.createObjectURL(new Blob([new Uint8Array(b)], { type: 'audio/mpeg' }))
          set(src)
        }
      })
      .catch(fail)
    return () => {
      active = false
      URL.revokeObjectURL(src)
    }
  }, [path])
  return url ? <audio className="h-10 w-full" loop src={url} controls /> : <p>正在读取音频…</p>
}
export function Aerobics({
  day,
  select,
  complete,
  completed,
}: {
  complete: () => void
  completed: boolean
  day: number
  select: (n: number, bpm?: number) => void
}) {
  const [program, save] = useState<{ days: DailyDay[]; prefix: string }>()
  const [track, choose] = useState('')
  useEffect(() => {
    desktop()
      ?.music?.daily()
      .then(save)
      .catch((e) => {
        fail(e)
        save({ days: [], prefix: '' })
      })
  }, [])
  if (!desktop()?.music || (program && !program.days.length))
    return (
      <Link className="text-cyan" to="/music">
        添加包含「12-每日一练」的谱库，启用 365 天练习
      </Link>
    )
  if (!program) return <p>正在查找每日一练…</p>
  const d = program.days.find((x) => x.day === day) ?? program.days[0]
  const image = d.imageZh || d.imageEn
  const audio = track || d.demo || d.backingList[0]?.path
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <select
          className="bg-muted p-2"
          aria-label="练习日"
          value={d.day}
          onChange={(e) => {
            choose('')
            select(+e.target.value)
          }}
        >
          {program.days.map((x) => (
            <option value={x.day} key={x.day}>
              第 {x.day} 天 · {x.technique}
            </option>
          ))}
        </select>
        <select
          className="bg-muted p-2"
          aria-label="示范或伴奏"
          value={audio ?? ''}
          onChange={(e) => {
            choose(e.target.value)
            select(d.day, d.backingList.find((t) => t.path === e.target.value)?.bpm)
          }}
        >
          {d.demo && <option value={d.demo}>示范</option>}
          {d.backingList.map((t) => (
            <option key={t.path} value={t.path}>
              伴奏 · {t.bpm} BPM
            </option>
          ))}
        </select>
      </div>
      <button className="rounded-lg bg-muted p-2 text-amber" onClick={complete}>
        {completed ? '已练完这一天 · 撤销' : '标记这一天已练完'}
      </button>
      {d.method && <p>{d.method}</p>}
      {audio && <Demo key={audio} path={program.prefix + audio} />}
      {image && <ScoreImages key={image} paths={[program.prefix + image]} />}
    </div>
  )
}
