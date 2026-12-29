import { useMemo, useRef, useState } from 'react'
import { Button } from '@/shared/ui/Button'
import { TuneControls } from './DeskExtras'
import type { RefNote } from '@/songs/singAlong'
import { reportFor, referenceTarget } from '@/audio/fx/voicePrep'
import type { VoiceReport } from '@/audio/fx/voiceJob'
import type { MixSettings } from '@/songs/singTypes'
import type { Region } from './mixPlayer'
import { cloneMix } from '@/songs/mixPresets'
import { encodeWav } from '@/export/wav'
type Tune = MixSettings['vocal']['tune']
const styles = [
  ['轻修', 0.42, 112, 13],
  ['自然', 0.72, 68, 8],
  ['紧实', 0.93, 24, 3],
] as const
const fmt = (t: number) => Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0')
const note = (m: number) =>
  ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][m % 12] +
  (Math.floor(m / 12) - 1)
function Plot({
  notes,
  edits,
  r,
  pos,
  duration,
  range,
  select,
  seek,
}: {
  notes?: RefNote[]
  edits: NonNullable<Tune['edits']>
  r: VoiceReport
  pos: number
  duration: number
  range: Region | null
  select: (r: Region | null) => void
  seek: (s: number) => void
}) {
  const [zoom, set] = useState(12)
  const [drag, show] = useState<Region | null>(null)
  const origin = useRef<number | null>(null)
  const width = Math.min(zoom || duration, duration)
  const left = Math.max(
    0,
    Math.min(duration - width, Math.floor(pos / (width * 0.75)) * width * 0.75),
  )
  const x = (t: number) => ((t - left) / width) * 1000
  const { lines, ticks, guide } = useMemo(() => {
    const start = Math.max(0, Math.floor((left - r.offset) / r.step))
    const end = Math.min(r.pitch.length, Math.ceil((left + width - r.offset) / r.step))
    let low = 128,
      high = 0
    for (let i = start; i < end; i++)
      for (const p of [r.pitch[i], r.shifted[i]])
        if (Number.isFinite(p)) {
          low = Math.min(low, p)
          high = Math.max(high, p)
        }
    const targets: [number, number][] = []
    if (notes?.length) {
      const goal = referenceTarget(notes, 'keep')
      for (let i = start; i < end; i++) {
        const m = r.pitch[i]!
        if (!Number.isFinite(m)) continue
        const target = goal((r.offset + i * r.step) * 1000, m)
        if (target === null) continue
        targets.push([i, target])
        low = Math.min(low, target)
        high = Math.max(high, target)
      }
    }
    if (low > high) {
      low = 58
      high = 64
    }
    low = Math.floor(low) - 1
    high = Math.ceil(high) + 1
    const y = (m: number) => 8 + (144 * (high - m)) / (high - low)
    const ticks = []
    for (let m = low; m <= high; m += Math.ceil((high - low) / 6)) ticks.push({ m, y: y(m) })
    const lines = [r.pitch, r.shifted].map((track) => {
      let d = '',
        draw = false,
        prev = 0
      for (let i = start; i < end; i += Math.max(1, Math.floor((end - start) / 2200))) {
        const p = track[i]!
        if (!Number.isFinite(p)) {
          draw = false
          continue
        }
        const px = ((r.offset + i * r.step - left) / width) * 1000
        d += (draw && Math.abs(p - prev) < 2 ? 'L' : 'M') + px.toFixed(1) + ' ' + y(p).toFixed(1)
        draw = true
        prev = p
      }
      return d
    })
    let guide = ''
    for (let j = 0; j < targets.length; j++) {
      const [i, m] = targets[j]!
      const px = ((r.offset + i * r.step - left) * 1000) / width
      if (j === 0 || targets[j - 1]![0] !== i - 1 || targets[j - 1]![1] !== m)
        guide += 'M' + px.toFixed(1) + ' ' + y(m).toFixed(1)
      if (targets[j + 1]?.[0] !== i + 1 || targets[j + 1]?.[1] !== m)
        guide += 'H' + (px + (r.step * 1000) / width).toFixed(1)
    }
    return { lines, ticks, guide }
  }, [left, width, r, notes])
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    return left + Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * width
  }
  const active = drag ?? range
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>
          <span className="text-amber">━ 原人声</span> <span className="text-cyan">━ 修后实测</span>{' '}
          {notes?.length ? ' ┄ 参考音高' : ''} {edits.length > 0 ? ' · 底部色条为局部调整' : ''}
        </span>
        <select
          className="rounded bg-muted p-1"
          aria-label="时间窗"
          value={zoom}
          onChange={(e) => set(+e.target.value)}
        >
          <option value={4}>4 秒</option>
          <option value={12}>12 秒</option>
          <option value={30}>30 秒</option>
          <option value={0}>全曲</option>
        </select>
      </div>
      <div className="relative ml-8">
        {ticks.map((t) => (
          <span
            key={t.m}
            className="absolute right-full mr-1 -translate-y-1/2 font-mono text-[10px] text-muted-foreground"
            style={{ top: t.y / 1.6 + '%' }}
          >
            {note(t.m)}
          </span>
        ))}
        <svg
          role="img"
          aria-label="音高曲线，点击定位或拖动选一段"
          viewBox="0 0 1000 160"
          preserveAspectRatio="none"
          className="h-40 w-full cursor-crosshair touch-none rounded-lg bg-background"
          onPointerDown={(e) => {
            origin.current = pick(e)
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (origin.current !== null)
              show({
                start: Math.min(origin.current, pick(e)),
                end: Math.max(origin.current, pick(e)),
              })
          }}
          onPointerCancel={() => {
            origin.current = null
            show(null)
          }}
          onPointerUp={(e) => {
            const a = origin.current,
              b = pick(e)
            origin.current = null
            show(null)
            if (a === null) return
            if (Math.abs(b - a) < 0.06) seek(b)
            else select({ start: Math.min(a, b), end: Math.max(a, b) })
          }}
        >
          {ticks.map((t) => (
            <path key={t.m} d={'M0 ' + t.y + ' H1000'} stroke="currentColor" opacity=".11" />
          ))}
          {active && (
            <rect
              x={x(active.start)}
              width={x(active.end) - x(active.start)}
              height="160"
              className="fill-cyan/15"
            />
          )}
          <path
            d={guide}
            stroke="currentColor"
            strokeDasharray="5 3"
            strokeWidth="2"
            opacity=".65"
            fill="none"
          />
          {edits.map((e, i) => (
            <rect
              key={i}
              x={x(e.startMs / 1000)}
              width={(e.endMs - e.startMs) / width}
              y="153"
              height="6"
              className={e.cents === null ? 'fill-amber' : 'fill-cyan'}
            >
              <title>{e.cents === null ? '保留原音' : e.cents + ' 音分'}</title>
            </rect>
          ))}
          {lines.map((d, i) => (
            <path
              d={d}
              key={i}
              vectorEffect="non-scaling-stroke"
              strokeWidth={i ? 1.5 : 2.5}
              className={i ? 'stroke-cyan' : 'stroke-amber/80'}
              fill="none"
            />
          ))}
          <path d={'M' + x(pos) + ' 0 v160'} stroke="currentColor" strokeWidth="2" />
        </svg>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{fmt(left)}</span>
          <span>点击定位 · 拖动选择 · 开启循环可反复听</span>
          <span>{fmt(left + width)}</span>
        </div>
      </div>
    </div>
  )
}
export function PitchStudio({
  source,
  voice,
  mix,
  apply,
  notes,
  progress,
  loading,
  error,
  retry,
  pos,
  seek,
  range,
  select,
  bypass,
  toggle,
  title,
  download,
  compare,
  listen,
  disabled,
}: {
  source: AudioBuffer
  voice: AudioBuffer
  mix: MixSettings
  apply: (m: MixSettings) => void
  notes?: RefNote[]
  progress: number
  loading: boolean
  error?: string
  retry: () => void
  pos: number
  seek: (s: number) => void
  range: Region | null
  select: (r: Region | null) => void
  bypass: boolean
  toggle: () => void
  title: string
  download: (b: Blob, n: string) => void
  compare: () => void
  listen?: string
  disabled: boolean
}) {
  const hasRef = !!notes?.length
  const t = mix.vocal.tune
  const report = loading || error ? undefined : reportFor(voice)
  const [cents, set] = useState(0)
  const [saved, remember] = useState<MixSettings>()
  const patch = (p: Partial<Tune>) =>
    apply({ ...mix, vocal: { ...mix.vocal, tune: { ...t, ...p } } })
  const edits = t.edits ?? []
  function edit(n: number | null) {
    if (!range) return
    const startMs = range.start * 1000,
      endMs = Math.min(source.duration, range.end) * 1000
    if (endMs > startMs) patch({ edits: [...edits, { startMs, endMs, cents: n }] })
  }
  const region = range && range.start < source.duration
  function recipe(amount: number, speedMs: number, tolerance: number) {
    remember(cloneMix(mix))
    patch({
      on: true,
      amount,
      speedMs,
      tolerance,
      scale: t.scale === 'reference' && !hasRef ? 'chromatic' : t.scale,
    })
  }
  function saveDry(b: AudioBuffer, label: string) {
    const channels = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i))
    download(
      new Blob([encodeWav(channels, b.sampleRate) as BlobPart], { type: 'audio/wav' }),
      title + '-' + label + '.wav',
    )
  }
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5" aria-label="修音台">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-semibold">人声修音</h3>
        {styles.map(([name, amount, speed, tolerance]) => (
          <Button
            key={name}
            size="sm"
            variant={t.on && amount === t.amount && speed === t.speedMs ? 'default' : 'outline'}
            onClick={() => recipe(amount, speed, tolerance)}
          >
            {name}
          </Button>
        ))}
        <Button size="sm" variant="outline" onClick={() => patch({ on: !t.on })}>
          {t.on ? '关闭修音' : '开启修音'}
        </Button>
        {saved && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              patch({
                amount: saved.vocal.tune.amount,
                speedMs: saved.vocal.tune.speedMs,
                tolerance: saved.vocal.tune.tolerance,
                on: saved.vocal.tune.on,
              })
              remember(undefined)
            }}
          >
            撤销预设
          </Button>
        )}
      </div>
      {loading && (
        <div role="status" className="flex items-center gap-3 text-sm">
          分析与修音 {progress}%
          <progress className="flex-1 accent-amber" value={progress} max={100} />
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              apply({
                ...mix,
                vocal: {
                  ...mix.vocal,
                  tune: { ...t, on: false },
                  autoLevel: { ...mix.vocal.autoLevel, on: false },
                },
              })
            }
          >
            停止预处理
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-amber">
          {error} <Button onClick={retry}>重试</Button>
        </p>
      )}
      {!t.on && (
        <p className="text-sm text-muted-foreground">
          从「自然」开始，保留颤音。清唱可选最近半音，已知调性可指定音阶。请使用独立人声轨。
        </p>
      )}
      {t.on && (
        <>
          <TuneControls mix={mix} onMix={apply} hasReference={hasRef} stats={report?.stats} />
          <label className="flex items-center gap-3 text-xs">
            保留细微偏差
            <input
              type="range"
              min={0}
              max={30}
              value={t.tolerance ?? 0}
              onChange={(e) => patch({ tolerance: +e.target.value })}
            />
            {t.tolerance ?? 0} 音分
          </label>
          {report &&
            report.step > 0 &&
            (report.pitch.some(Number.isFinite) ? (
              <Plot
                notes={t.scale === 'reference' ? notes : undefined}
                edits={edits}
                r={report}
                duration={source.duration}
                pos={pos}
                range={range}
                seek={seek}
                select={select}
              />
            ) : (
              <p className="text-amber">
                {t.amount === 0
                  ? '力度为零，音高保持原样。'
                  : '没检测到持续的单音，请检查录音电平或改用单独的人声轨。'}
              </p>
            ))}
          {report && report.clips > 4 && (
            <p className="text-sm text-amber">
              输入有 {report.clips} 个采样点接近满幅，请检查原录音是否削波。修音无法还原削波失真。
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-auto">
              {region && range ? fmt(range.start) + ' – ' + fmt(range.end) : '选区微调'}
            </span>
            <input
              type="range"
              aria-label="选区升降音分"
              min={-200}
              max={200}
              step={5}
              value={cents}
              onChange={(e) => set(+e.target.value)}
            />
            <span className="num">
              {cents > 0 ? '+' : ''}
              {cents} 音分
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={!region || !cents || edits.length >= 120}
              onClick={() => edit(cents)}
            >
              按原声升降
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!region || edits.length >= 120}
              onClick={() => edit(null)}
            >
              保留原音
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            100
            音分等于一个半音。选区覆盖自动修正，重叠处以最后一笔为准。关闭修音会暂时停用全部调整。
          </p>
          {!!edits.length && (
            <details>
              <summary className="cursor-pointer text-sm text-cyan">
                局部调整 · {edits.length} 处
              </summary>
              {edits.map((e, i) => (
                <div className="flex items-center gap-2 text-xs" key={i}>
                  <button
                    className="mr-auto py-2"
                    onClick={() => select({ start: e.startMs / 1000, end: e.endMs / 1000 })}
                  >
                    {fmt(e.startMs / 1000)} – {fmt(e.endMs / 1000)} ·{' '}
                    {e.cents === null ? '原音' : e.cents + ' 音分'}
                  </button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => patch({ edits: edits.filter((_, j) => i !== j) })}
                  >
                    移除
                  </Button>
                </div>
              ))}
            </details>
          )}
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={bypass ? 'default' : 'outline'}
          disabled={disabled || voice === source}
          onClick={toggle}
        >
          {bypass ? '正在听原始人声 · 切回处理后' : '切到原始人声'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={disabled || voice === source}
          onClick={compare}
        >
          {listen || '同段对比 A / B'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => saveDry(source, '原始人声')}>
          对齐原声 WAV
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={disabled || voice === source}
          onClick={() => saveDry(voice, '预处理人声')}
        >
          修后干声 WAV
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        对比只切换修音与逐句平衡，混音效果保持一致。导出始终使用处理后的版本。干声不含混响或伴奏。
      </p>
    </section>
  )
}
