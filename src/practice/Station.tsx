import { useState, useEffect, useRef } from 'react'
import { Button } from '@/shared/ui/Button'
import { getDb } from '@/infrastructure/db/database'
import { fail } from './store'
import type { Mode } from './plan'
export function Pulse({ tempo }: { tempo: number }) {
  const [on, set] = useState(false),
    [beat, show] = useState(-1)
  const [groove, setGroove] = useState(false)
  useEffect(() => {
    if (!on) return
    const ctx = new AudioContext()
    void ctx.resume()
    let count = 0,
      next = ctx.currentTime + 0.04
    const scheduled = new Set<number>()
    const tick = () => {
      while (next < ctx.currentTime + 0.11) {
        if (next < ctx.currentTime) next = ctx.currentTime + 0.02
        const n = count++ % 8
        const o = ctx.createOscillator(),
          v = ctx.createGain()
        o.connect(v).connect(ctx.destination)
        const kick = groove && (n === 0 || n === 3 || n === 4)
        o.frequency.setValueAtTime(kick ? 145 : n === 0 ? 1300 : n % 2 ? 520 : 880, next)
        if (kick) o.frequency.exponentialRampToValueAtTime(49, next + 0.09)
        v.gain.setValueAtTime(kick ? 0.35 : n % 2 ? (groove ? 0.035 : 0.06) : 0.13, next)
        v.gain.exponentialRampToValueAtTime(0.0001, next + (kick ? 0.2 : 0.05))
        o.start(next)
        o.stop(next + 0.21)
        const id = window.setTimeout(
          () => {
            scheduled.delete(id)
            show(n)
          },
          1000 * (next - ctx.currentTime),
        )
        scheduled.add(id)
        next += 30 / tempo
      }
    }
    tick()
    const timer = setInterval(tick, 30)
    return () => {
      clearInterval(timer)
      scheduled.forEach((i) => clearTimeout(i))
      void ctx.close()
    }
  }, [on, tempo, groove])
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="outline" onClick={() => set(!on)}>
        {on ? '停止' : '节拍器'}
      </Button>
      <button className="focus-ring text-sm text-cyan" onClick={() => setGroove(!groove)}>
        {groove ? '底鼓切分' : '四拍节奏'} ⇄
      </button>
      <div className="flex gap-1" aria-hidden>
        {'1+2+3+4+'.split('').map((n, i) => (
          <span
            key={i}
            className={
              'num grid h-7 w-6 place-items-center rounded text-xs ' +
              (on && i === beat
                ? 'bg-primary text-primary-foreground'
                : i % 2
                  ? 'text-muted-foreground'
                  : 'bg-muted')
            }
          >
            {n}
          </span>
        ))}
      </div>
    </div>
  )
}
export function Clip({ blob }: { blob: Blob }) {
  const [src, set] = useState('')
  useEffect(() => {
    const u = URL.createObjectURL(blob)
    set(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return <audio controls preload="none" src={src || undefined} className="h-9 max-w-full" />
}
export function Recorder({ id }: { id: string }) {
  const rec = useRef<MediaRecorder | null>(null),
    [state, set] = useState(''),
    [clips, list] = useState<{ id: string; blob: Blob }[]>([])
  useEffect(() => {
    let alive = true
    const load = () => {
      getDb()
        .practiceAudio.where('session')
        .equals(id)
        .toArray()
        .then((rows) => {
          if (alive) list(rows)
        })
        .catch(fail)
    }
    load()
    const listener = () => load()
    window.addEventListener('practiceClip', listener)
    return () => {
      alive = false
      window.removeEventListener('practiceClip', listener)
      if (rec.current?.state === 'recording') rec.current.stop()
    }
  }, [id])
  async function begin() {
    set('请求中')
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      if (!anchor.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const recorder = new MediaRecorder(stream)
      rec.current = recorder
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      recorder.onstop = () => {
        clearTimeout(limit)
        recorder.stream.getTracks().forEach((t) => t.stop())
        set('')
        if (chunks.length)
          getDb()
            .practiceAudio.put({
              session: id,
              id: id + '-' + Date.now(),
              blob: new Blob(chunks, { type: recorder.mimeType }),
            })
            .then(() => window.dispatchEvent(new Event('practiceClip')))
            .catch(fail)
      }
      recorder.start()
      set('录音中')
      const limit = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, 180000)
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop())
      set('')
      fail(e)
    }
  }
  const anchor = useRef<HTMLDivElement>(null)
  return (
    <div ref={anchor} className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          disabled={state === '请求中'}
          onClick={() => (state ? rec.current?.stop() : void begin())}
        >
          {state === '录音中' ? '停止并保存' : state || '录一段'}
        </Button>
        <span className="text-xs text-muted-foreground">
          单次最多 3 分钟 · 仅存本机 · 建议戴耳机
        </span>
      </div>
      {clips.map((c) => (
        <div className="flex items-center gap-2" key={c.id}>
          <Clip blob={c.blob} />
          <button
            className="text-xs text-muted-foreground"
            onClick={() => {
              if (confirm('删除这段练习录音？'))
                getDb()
                  .practiceAudio.delete(c.id)
                  .then(() => list(clips.filter((x) => x !== c)))
                  .catch(fail)
            }}
          >
            删除
          </button>
        </div>
      ))}
    </div>
  )
}
export function Board({ mode }: { mode: Mode }) {
  const notes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  const [five, setFive] = useState(() => localStorage.getItem('practice:five') === '1')
  const [root, choose] = useState(0)
  const audio = useRef<AudioContext | null>(null)
  useEffect(
    () => () => {
      void audio.current?.close()
    },
    [],
  )
  function sound(midi: number) {
    const c = (audio.current ??= new AudioContext())
    void c.resume()
    const o = c.createOscillator(),
      v = c.createGain()
    o.type = 'triangle'
    o.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    o.connect(v).connect(c.destination)
    v.gain.setValueAtTime(0.001, c.currentTime)
    v.gain.linearRampToValueAtTime(0.24, c.currentTime + 0.01)
    v.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 1.2)
    o.start()
    o.stop(c.currentTime + 1.25)
  }
  return (
    <div className="space-y-2">
      <label className="text-sm">
        指板找音{' '}
        <select
          className="rounded bg-muted p-1"
          value={root}
          onChange={(e) => choose(+e.target.value)}
        >
          {notes.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </select>{' '}
        <span className="text-amber">根音</span> · <span className="text-cyan">纯五度</span>{' '}
        点击听音
      </label>
      {mode === 'bass' && (
        <button
          aria-pressed={five}
          className="ml-3 rounded bg-muted px-2 py-1 text-xs"
          onClick={() => {
            localStorage.setItem('practice:five', five ? '0' : '1')
            setFive(!five)
          }}
        >
          {five ? '五弦 · B E A D G' : '四弦 · E A D G'} ⇄
        </button>
      )}
      <div className="overflow-x-auto">
        <div className="grid min-w-[460px] grid-cols-[repeat(13,1fr)] gap-px">
          {Array.from({ length: 13 }, (_, i) => (
            <span key={i} className="num text-center text-xs text-muted-foreground">
              {i}
            </span>
          ))}
          {(mode === 'bass'
            ? five
              ? [43, 38, 33, 28, 23]
              : [43, 38, 33, 28]
            : [64, 59, 55, 50, 45, 40]
          ).map((s, k) =>
            Array.from({ length: 13 }, (_, i) => {
              const n = (s + i) % 12
              return (
                <button
                  aria-label={String(k + 1) + '弦' + i + '品 ' + notes[n]}
                  key={s + '-' + i}
                  onClick={() => sound(s + i)}
                  className={
                    'focus-ring h-8 border-r border-border text-xs hover:bg-accent ' +
                    (n === root
                      ? 'bg-amber/20 text-amber'
                      : n === (root + 7) % 12
                        ? 'bg-cyan/10 text-cyan'
                        : 'bg-muted/50 text-muted-foreground')
                  }
                >
                  {notes[n]}
                </button>
              )
            }),
          )}
        </div>
      </div>
    </div>
  )
}
