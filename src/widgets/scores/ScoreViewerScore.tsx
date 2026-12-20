import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { model } from '@coderline/alphatab'
import { useThemeStore } from '@/features/theme/themeStore'
import { clampTranspose, transposedKey } from '@/songs/transpose'
import { AlphaTabView, type StaffMode } from '@/widgets/sheets/AlphaTabView'
import { TransposeControl } from '@/widgets/sheets/TransposeControl'
import { ExportPdfButton } from '@/widgets/sheets/ExportPdfButton'
import { ReadStatus, useLibraryBytes } from '@/widgets/scores/ScoreViewerFiles'
import { cleanArtist, fileBaseName, noteName } from '@/widgets/scores/ScoreViewerFormat'

const STAFF_LABEL: Record<StaffMode, string> = {
  ScoreTab: '五线谱 + 六线谱',
  Tab: '只看六线谱',
  Score: '只看五线谱',
}

/** Show the "cannot read" notice when alphaTab has not produced a score by then. */
const SLOW_MS = 20000

/** A Guitar Pro / MusicXML file from the library, shown and played by alphaTab (read in place). */
export function ScoreViewerScore({ path, fallback }: { path: string; fallback: ReactNode }) {
  const state = useLibraryBytes([path])
  if (state.status !== 'ready') return <ReadStatus state={state} />
  return <ScoreTabs path={path} bytes={state.bytes[0] ?? new Uint8Array()} fallback={fallback} />
}

function ScoreTabs({
  path,
  bytes,
  fallback,
}: {
  path: string
  bytes: Uint8Array
  fallback: ReactNode
}) {
  const theme = useThemeStore((s) => s.mode)
  const [score, setScore] = useState<model.Score | null>(null)
  const [slow, setSlow] = useState(false)
  const [track, setTrack] = useState(0)
  const [staff, setStaff] = useState<StaffMode>('ScoreTab')
  // Transposition is only for this view: nothing is saved (the library is read in place).
  const [transpose, setTranspose] = useState(0)

  useEffect(() => {
    if (score) return
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS)
    return () => window.clearTimeout(timer)
  }, [score])

  const tracks = score?.tracks ?? []
  const current = tracks.find((t) => t.index === track) ?? tracks[0]
  const bars = score?.masterBars.length ?? 0
  const range = useMemo(() => ({ from: 0, to: Math.max(1, bars) }), [bars])

  const keyLabel = useMemo(() => {
    const mb = score?.masterBars[0]
    if (!mb) return undefined
    const minor = Number(mb.keySignatureType) === 1
    const major = (((Number(mb.keySignature) * 7) % 12) + 12) % 12
    const tonic = 60 + (minor ? (major + 9) % 12 : major)
    const mode = minor ? 'minor' : 'major'
    return transpose
      ? `${transposedKey(tonic, mode, transpose)}（原调 ${transposedKey(tonic, mode, 0)}）`
      : `原调 ${transposedKey(tonic, mode, 0)}`
  }, [score, transpose])

  const tuning = [...(current?.staves[0]?.stringTuning.tunings ?? [])]
    .sort((a, b) => a - b)
    .map(noteName)
  const artist = cleanArtist(score?.artist)
  const study = useMemo(() => {
    if (!current) return null
    const chords = new Set<string>(),
      skills = new Set<string>()
    let peak = 0,
      hard = 0,
      events = 0
    for (const bar of current.staves[0]?.bars ?? []) {
      let count = 0
      for (const voice of bar.voices)
        for (const beat of voice.beats) {
          if (beat.chord?.name) chords.add(beat.chord.name)
          if (beat.notes.length) count++
          for (const note of beat.notes) {
            if (note.isHammerPullOrigin) skills.add('击弦 / 勾弦')
            if (note.isPalmMute) skills.add('闷音')
            if (note.bendPoints?.length) skills.add('推弦')
            if (note.slideOutType || note.slideInType) skills.add('滑音')
          }
        }
      if (count > peak) {
        peak = count
        hard = bar.index + 1
      }
      events += count
    }
    return { peak, hard, events, chords: [...chords], skills: [...skills] }
  }, [current])

  return (
    <div className="space-y-4">
      {score && (
        <div className="space-y-3">
          {study && study.events > 0 && (
            <details className="rounded-xl border border-border bg-card p-4 text-sm">
              <summary className="cursor-pointer font-medium text-amber">
                练习分析 · 第 {study.hard} 小节最密集 · {study.peak} 个发音节拍
              </summary>
              <p className="mt-3">
                当前声部 · {study.peak >= 16 ? '高密度' : study.peak >= 8 ? '中等密度' : '低密度'}
                （按最密一小节的发音次数估算，未计入速度与指法）
              </p>
              {study.skills.length > 0 && <p>谱面技巧 · {study.skills.join('、')}</p>}
              {study.chords.length > 0 ? (
                <p>已标注和弦 · {study.chords.slice(0, 20).join('、')}</p>
              ) : (
                <p>这条声部没有可读取的和弦标记。</p>
              )}
              <p className="mt-2 text-muted-foreground">
                先在最密小节前一小节开始慢练。找出每个和弦的根音和五度，听低音怎样连接下一小节。
              </p>
            </details>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {score.title?.trim() && <span className="text-foreground">{score.title.trim()}</span>}
            {artist && <span>{artist}</span>}
            {score.tempo > 0 && <span className="num">♩ = {Math.round(score.tempo)}</span>}
            {tuning.length > 0 && (
              <span className="font-mono text-xs">
                {current?.name ? `${current.name} · ` : ''}调弦 {tuning.join(' ')}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {tracks.length > 1 && (
              <label className="flex items-center gap-2">
                音轨
                <select
                  value={current?.index ?? 0}
                  onChange={(e) => setTrack(Number(e.target.value))}
                  className="focus-ring h-9 max-w-64 rounded-lg border border-border bg-background px-2"
                >
                  {tracks.map((t) => (
                    <option key={t.index} value={t.index}>
                      {t.name || `音轨 ${t.index + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex items-center gap-2">
              谱面
              <select
                value={staff}
                onChange={(e) => setStaff(e.target.value as StaffMode)}
                className="focus-ring h-9 rounded-lg border border-border bg-background px-2"
              >
                {(Object.keys(STAFF_LABEL) as StaffMode[]).map((m) => (
                  <option key={m} value={m}>
                    {STAFF_LABEL[m].replace(
                      '六线谱',
                      tuning.length === 4
                        ? '四线谱'
                        : tuning.length === 5
                          ? '五弦指法谱'
                          : tuning.length === 6
                            ? '六线谱'
                            : '指法谱',
                    )}
                  </option>
                ))}
              </select>
            </label>
            <ExportPdfButton
              source={{ kind: 'library', path }}
              track={current?.index ?? 0}
              trackCount={tracks.length}
              transpose={transpose}
              fileName={score.title?.trim() || fileBaseName(path).replace(/\.[^.]+$/, '')}
            />
          </div>
          <TransposeControl
            value={transpose}
            onChange={(n) => setTranspose(clampTranspose(n))}
            {...(keyLabel ? { keyLabel } : {})}
          />
        </div>
      )}

      <AlphaTabView
        key={theme}
        bytes={bytes}
        track={current?.index ?? 0}
        staff={staff}
        range={range}
        onScore={setScore}
        transpose={transpose}
      />

      {slow && !score && (
        <div className="space-y-3 rounded-2xl border border-destructive/40 p-4">
          <p className="text-sm text-destructive">读不懂这个文件</p>
          {fallback}
        </div>
      )}
    </div>
  )
}
