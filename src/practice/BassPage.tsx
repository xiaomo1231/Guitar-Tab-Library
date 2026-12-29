import { SoloBoard } from './SoloBoard'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/shared/ui/Button'
import { Board, Pulse } from './Station'
import { drills, makePlan } from './plan'
import { useJournal, update, fail } from './store'
import { localDateKey } from '@/services/progressRules'

export function BassPage() {
  const history = useJournal() ?? []
  const logs = history.filter((x) => x.mode === 'bass')
  const p = logs.find((x) => x.date === localDateKey()) ?? makePlan(logs, 'bass')
  const [pick, set] = useState<number | null>(null),
    [bpm, change] = useState<number>()
  const selected = pick ?? p.unit,
    unit = drills.bass[selected]
  const past = logs.filter(
    (x) => x.unit === selected && (!x.lesson || x.lesson === 'classic') && x.done.includes(1),
  )
  const top = Math.max(
    0,
    ...past.filter((x) => x.rating === '稳定').map((x) => x.techBpm ?? x.tempo),
  )
  const speed = bpm ?? (selected === p.unit ? p.tempo : top || 60)
  const go = useNavigate()
  async function schedule() {
    if (!p.done.includes(1))
      await update('bass', { unit: selected, tempo: speed, rating: undefined, lesson: 'classic' })
    localStorage.setItem('practice:mode', 'bass')
    go('/today?task=tech')
  }
  return (
    <div className="space-y-7">
      <header>
        <p className="mb-2 text-sm text-muted-foreground">Solo · 指板定位 · 音阶指型 · 乐句</p>
        <h1 className="text-4xl font-semibold">贝斯工坊</h1>
      </header>
      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <div className="flex flex-col">
          {[...drills.bass.keys()]
            .sort((a, b) => Number(b >= 8) - Number(a >= 8))
            .map((i) => (
              <div key={i}>
                {(i === 8 || i === 0) && (
                  <p className="pb-2 pt-4 text-xs font-semibold text-amber">
                    {i === 8 ? 'Solo 专项' : '基础与律动'}
                  </p>
                )}
                <button
                  key={i}
                  aria-pressed={selected === i}
                  className={
                    'focus-ring flex w-full items-center gap-3 border-b border-border px-3 py-4 text-left text-sm hover:bg-muted ' +
                    (selected === i ? 'bg-amber/10 text-amber' : '')
                  }
                  onClick={() => {
                    set(i)
                    change(undefined)
                  }}
                >
                  <span className="num text-xs">0{(i % 8) + 1}</span>
                  {drills.bass[i][0]}
                  {p.unit === i && (
                    <span className="ml-auto text-xs text-muted-foreground">今日</span>
                  )}
                </button>
              </div>
            ))}
        </div>
        <section className="min-w-0 space-y-5 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl font-semibold">{unit[0]}</h2>
          <p className="text-sm text-muted-foreground">
            完成 {past.length} 次 · {top ? '最高稳定速度 ' + top + ' BPM' : '还没有记录稳定速度'}
          </p>
          <p className="rounded-lg bg-muted p-4 font-mono text-xl text-amber">{unit[1]}</p>
          <p>{unit[2]}</p>
          <label className="flex gap-4">
            <span className="num w-24 shrink-0">{speed} BPM</span>
            <input
              className="w-full accent-amber"
              type="range"
              min={30}
              max={220}
              value={speed}
              onChange={(e) => change(+e.target.value)}
            />
          </label>
          <Pulse tempo={speed} />
          {selected >= 8 ? (
            <SoloBoard key={selected} unit={selected} tempo={speed} />
          ) : (
            <Board mode="bass" />
          )}
          <Button onClick={() => schedule().catch(fail)}>
            {p.done.includes(1) ? '今日技术已完成 · 查看记录' : '设为今日技术练习'}
          </Button>
        </section>
      </div>
    </div>
  )
}
