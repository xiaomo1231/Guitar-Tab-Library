import { VocalWorkshop } from '@/widgets/mix/VocalWorkshop'
import { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useBlocker } from 'react-router-dom'
import { Mic, Music2, Upload } from 'lucide-react'
import {
  readGuide,
  VocalProjects,
  decodeTrack,
  firstMix,
  prepareTimeline,
  moveTimeline,
  type VocalProject,
} from '@/services/vocalProjects'
import { MixDesk } from '@/widgets/mix/MixDesk'
import { StudioRecorder } from '@/widgets/mix/StudioRecorder'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { clampMix } from '@/songs/mixPresets'
import type { MixSettings } from '@/songs/singTypes'
const field = 'min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm focus-ring'
const accept = 'audio/*,.wav,.flac,.m4a,.mp3,.ogg,.opus,.webm,.aac'
type Track = { buffer: AudioBuffer; blob: Blob; name: string }
type Open = { project: VocalProject; voice: AudioBuffer }
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))
export function VocalPage() {
  const [open, set] = useState<Open>(),
    [back, setBack] = useState<Track>()
  const [projects, list] = useState<VocalProject[]>([]),
    [takes, clips] = useState<Awaited<ReturnType<typeof VocalProjects.recent>>>([])
  const [busy, wait] = useState(''),
    [error, show] = useState(''),
    [saved, status] = useState(''),
    [recording, lock] = useState(false)
  const [offset, nudge] = useState(0)
  const [history, remember] = useState<MixSettings[]>([]),
    [forward, redo] = useState<MixSettings[]>([])
  const serial = useRef(0)
  const p = open?.project,
    raw = open?.voice
  const timeline = useMemo(
    () => (raw ? prepareTimeline(raw, p?.offset ?? 0) : null),
    [raw, p?.offset],
  )
  const backing = useMemo(() => (back ? [back.buffer] : []), [back])
  const labels = useMemo(() => (back ? ['伴奏'] : []), [back])
  const guideFile = useRef<HTMLInputElement>(null)
  const voiceFile = useRef<HTMLInputElement>(null),
    musicFile = useRef<HTMLInputElement>(null)
  const blocked = !!busy || recording
  const protect = recording || saved === '保存失败' || saved === '正在保存'
  const exit = useBlocker(protect)
  useEffect(() => {
    if (exit.state !== 'blocked') return
    if (!protect) {
      exit.proceed()
      return
    }
    if (recording) {
      show('请先停止录音，保存后再离开。')
      exit.reset()
      return
    }
    if (saved === '保存失败' && confirm('工程尚未保存，离开将丢失修改。仍要离开吗？'))
      exit.proceed()
    else exit.reset()
  }, [exit, protect, recording, saved])
  useEffect(() => {
    if (!protect) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [protect])
  async function guide(file: File) {
    if (!p) return
    wait('正在分析参考人声…')
    show('')
    try {
      const g = await readGuide(file, (r) => wait('分析参考音高 ' + Math.round(100 * r) + '%'))
      patch({
        guide: g,
        mix: {
          ...p.mix,
          vocal: {
            ...p.mix.vocal,
            tune: { ...p.mix.vocal.tune, on: true, scale: 'reference', gaps: 'keep' },
          },
        },
      })
      remember([])
      redo([])
    } catch (e) {
      fail(e)
    } finally {
      wait('')
    }
  }
  function fail(e: unknown) {
    show(errorText(e))
  }
  useEffect(() => {
    void VocalProjects.list().then(list).catch(fail)
    void VocalProjects.recent().then(clips).catch(fail)
  }, [])
  async function persist(next: VocalProject) {
    const token = ++serial.current
    status('正在保存')
    try {
      await VocalProjects.save(next)
      if (serial.current === token) {
        list((last) => [next, ...last.filter((x) => x.id !== next.id)])
        status('已保存到本机')
      }
    } catch (e) {
      if (serial.current === token) {
        status('保存失败')
        show('本机工程保存失败，请先导出音频并检查磁盘空间。' + errorText(e))
      }
    }
  }
  function patch(change: Partial<VocalProject>) {
    if (!open) return
    const next = { ...open.project, ...change, updated: Date.now() }
    set({ ...open, project: next })
    void persist(next)
  }
  function undoable(mix: MixSettings) {
    if (p) remember((a) => [...a.slice(-29), p.mix])
    redo([])
    patch({ mix })
  }
  function load(project: VocalProject, voice: AudioBuffer, track?: Track) {
    set({ project, voice })
    setBack(track)
    nudge(project.offset)
    remember([])
    redo([])
    status('已保存到本机')
  }
  async function create(blob: Blob, name: string, ms = 0, recorded = false) {
    wait('正在读取干声…')
    show('')
    try {
      const voice = await decodeTrack(blob, true)
      const copy =
        blob instanceof File ? new Blob([await blob.arrayBuffer()], { type: blob.type }) : blob
      const project: VocalProject = {
        id: crypto.randomUUID(),
        updated: Date.now(),
        title: name.replace(/\.[a-z0-9]{2,5}$/i, '') || '新录音',
        raw: copy,
        name,
        mix: firstMix(),
        snapshots: [],
        offset: Math.max(ms, -Math.floor(voice.duration * 900)),
        bpm: p?.bpm ?? 100,
        backing: back?.blob,
        backingName: back?.name,
      }
      if (back && p?.guide && recorded) {
        project.guide = p.guide
        project.mix.vocal.tune.scale = 'reference'
      }
      load(project, voice, back)
      await persist(project)
    } catch (e) {
      fail(e)
    } finally {
      wait('')
    }
  }
  async function openProject(project: VocalProject) {
    wait('正在打开工程…')
    show('')
    try {
      const voice = await decodeTrack(project.raw, true)
      const track = project.backing
        ? {
            blob: project.backing,
            name: project.backingName ?? '伴奏',
            buffer: await decodeTrack(project.backing, false),
          }
        : undefined
      load({ ...project, mix: clampMix(project.mix) }, voice, track)
    } catch (e) {
      fail(e)
    } finally {
      wait('')
    }
  }
  async function music(file?: File) {
    if (!file) {
      setBack(undefined)
      patch({ backing: undefined, backingName: undefined })
      return
    }
    wait('正在读取伴奏…')
    show('')
    try {
      const buffer = await decodeTrack(file, false)
      const blob = new Blob([await file.arrayBuffer()], { type: file.type })
      setBack({ buffer, blob, name: file.name })
      patch({ backing: blob, backingName: file.name })
    } catch (e) {
      fail(e)
    } finally {
      wait('')
    }
  }
  function alignVoice() {
    if (!p || !raw) return
    const ms = Math.max(-Math.floor(raw.duration * 990), Math.min(600000, Math.round(offset || 0)))
    patch({
      offset: ms,
      mix: moveTimeline(p.mix, ms - p.offset),
      snapshots: p.snapshots.map((s) => ({ ...s, mix: moveTimeline(s.mix, ms - p.offset) })),
    })
    nudge(ms)
    remember([])
    redo([])
  }
  async function remove() {
    if (!p || !confirm('删除本机工程「' + p.title + '」及其中的录音？外部文件和已存作品不会删除。'))
      return
    wait('正在删除…')
    try {
      await VocalProjects.remove(p.id)
      serial.current++
      list((a) => a.filter((x) => x.id !== p.id))
      set(undefined)
      setBack(undefined)
      status('')
      show('')
    } catch (e) {
      fail(e)
    } finally {
      wait('')
    }
  }
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-semibold">
            <Mic className="text-amber" />
            人声修音
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            独立人声与伴奏分轨处理。原始录音保存在本机工程里。
          </p>
        </div>
        <div className="flex gap-4 text-sm text-cyan">
          <Link to="/sing">跟唱与原曲分轨 →</Link>
          <Link to="/portfolio">作品集 →</Link>
        </div>
      </header>

      <VocalWorkshop desk />
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            className={field + ' max-w-full flex-1'}
            disabled={blocked || saved === '正在保存'}
            aria-label="本机工程"
            value={p?.id ?? ''}
            onChange={(e) => {
              const next = projects.find((x) => x.id === e.target.value)
              if (next) void openProject(next)
              else {
                set(undefined)
                setBack(undefined)
                show('')
                status('')
              }
            }}
          >
            <option value="">新建工程 · 已存 {projects.length} 个</option>
            {p && !projects.some((x) => x.id === p.id) && <option value={p.id}>{p.title}</option>}
            {projects.map((x) => (
              <option key={x.id} value={x.id}>
                {x.title} · {new Date(x.updated).toLocaleString('zh-CN')}
              </option>
            ))}
          </select>
          {p && (
            <>
              <Button
                size="sm"
                disabled={blocked}
                variant="ghost"
                onClick={() => {
                  const url = URL.createObjectURL(p.raw)
                  const a = document.createElement('a')
                  a.href = url
                  a.download =
                    p.name.replace(/[\\/:*?"<>|]/g, '-') +
                    (/\.[a-z0-9]{2,5}$/i.test(p.name)
                      ? ''
                      : p.raw.type.includes('webm')
                        ? '.webm'
                        : p.raw.type.includes('ogg')
                          ? '.ogg'
                          : p.raw.type.includes('mpeg')
                            ? '.mp3'
                            : p.raw.type.includes('wav')
                              ? '.wav'
                              : '')
                  a.click()
                  setTimeout(() => URL.revokeObjectURL(url), 60000)
                }}
              >
                下载原始录音
              </Button>
              <span role="status" className="text-xs text-muted-foreground">
                {saved}
              </span>
              {saved === '保存失败' && <Button onClick={() => void persist(p)}>重试保存</Button>}
              <Button
                size="sm"
                variant="ghost"
                disabled={blocked || saved === '正在保存'}
                onClick={() => void remove()}
              >
                删除工程
              </Button>
            </>
          )}
        </div>
        <div
          className={'space-y-4 rounded-2xl border border-border bg-card ' + (p ? 'p-4' : 'p-7')}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f && !blocked) void create(f, f.name)
          }}
        >
          {!p && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">拖一条清唱录音到这里</h2>
              <p className="text-sm text-muted-foreground">
                支持 WAV、MP3、FLAC 等可解码音频。也可以先添加伴奏，再跟着录。多人和声请分开处理。
              </p>
            </div>
          )}
          <input
            type="file"
            accept={accept}
            hidden
            ref={voiceFile}
            aria-label="选择干声文件"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void create(f, f.name)
            }}
          />
          <input
            type="file"
            hidden
            accept={accept}
            ref={guideFile}
            aria-label="选择参考人声"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void guide(f)
            }}
          />
          <input
            type="file"
            accept={accept}
            hidden
            ref={musicFile}
            aria-label="选择伴奏文件"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void music(f)
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={blocked} onClick={() => voiceFile.current?.click()}>
              <Upload />
              {p ? '导入新干声' : '导入干声'}
            </Button>
            <Button disabled={blocked} variant="outline" onClick={() => musicFile.current?.click()}>
              <Music2 />
              {back ? '更换伴奏' : '添加伴奏'}
            </Button>
            {p && (
              <Button
                disabled={blocked}
                variant="outline"
                onClick={() => guideFile.current?.click()}
              >
                {p.guide ? '更换参考人声' : '导入参考人声'}
              </Button>
            )}
            {!!takes.length && (
              <select
                aria-label="从录音新建工程"
                className={field + ' max-w-64'}
                value=""
                disabled={blocked}
                onChange={(e) => {
                  const take = takes[+e.target.value]
                  if (take) void create(take.blob, take.name)
                }}
              >
                <option value="" disabled>
                  从跟唱或练习录音新建
                </option>
                {takes.map((t, i) => (
                  <option key={i} value={i}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {p?.guide && (
            <p className="break-all text-sm">
              参考 · {p.guide.name} · {p.guide.method.toUpperCase()} · {p.guide.notes.length} 个音{' '}
              <button
                disabled={blocked}
                className="text-cyan"
                onClick={() => {
                  patch({
                    guide: undefined,
                    mix: {
                      ...p.mix,
                      vocal: { ...p.mix.vocal, tune: { ...p.mix.vocal.tune, scale: 'chromatic' } },
                    },
                  })
                  remember([])
                  redo([])
                }}
              >
                移除参考
              </button>
            </p>
          )}
          {p && !p.guide && (
            <p className="text-xs text-muted-foreground">
              参考人声需与干声时间对齐，用于校准旋律和音色，不混入成品。
            </p>
          )}
          {back && (
            <p className="break-all text-sm">
              伴奏 · {back.name} {back.buffer.duration.toFixed(1)} 秒{' '}
              <button disabled={blocked} className="text-cyan" onClick={() => void music()}>
                移除
              </button>
            </p>
          )}
          <StudioRecorder
            backing={back?.buffer}
            disabled={!!busy}
            lock={lock}
            save={(blob, ms) =>
              void create(blob, '录音 ' + new Date().toLocaleString('zh-CN'), ms, true)
            }
          />
          {p && (
            <p className="text-xs text-muted-foreground">
              录制或导入新干声会另存工程，并沿用当前伴奏。
            </p>
          )}
        </div>
        {busy && <p role="status">{busy}</p>}
        {error && (
          <p role="alert" className="rounded-lg border border-amber/40 p-3 text-sm text-amber">
            {error}
          </p>
        )}
      </section>
      {open && p && timeline && !recording && (
        <>
          <fieldset disabled={!!busy} className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Input
                className="min-w-48 flex-1 text-lg font-semibold"
                aria-label="工程名称"
                value={p.title}
                maxLength={100}
                onChange={(e) => patch({ title: e.target.value })}
              />
              <span className="text-xs text-muted-foreground">
                {open.voice.duration.toFixed(1)} 秒 · {timeline.phrases.length} 段
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={!history.length}
                onClick={() => {
                  redo((a) => [p.mix, ...a])
                  patch({ mix: history.at(-1)! })
                  remember((a) => a.slice(0, -1))
                }}
              >
                撤销
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!forward.length}
                onClick={() => {
                  remember((a) => [...a, p.mix])
                  patch({ mix: forward[0] })
                  redo((a) => a.slice(1))
                }}
              >
                重做
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label>
                速度{' '}
                <input
                  key={p.id}
                  className={field + ' w-20'}
                  type="number"
                  min={30}
                  max={280}
                  defaultValue={p.bpm}
                  onBlur={(e) => {
                    const bpm = Math.max(30, Math.min(280, +e.target.value || 100))
                    e.target.value = String(bpm)
                    if (bpm !== p.bpm) patch({ bpm })
                  }}
                />{' '}
                BPM
              </label>
              <label>
                人声偏移{' '}
                <input
                  className={field + ' w-24'}
                  type="number"
                  value={offset}
                  step={5}
                  onChange={(e) => nudge(+e.target.value)}
                />{' '}
                毫秒
              </label>
              <Button
                size="sm"
                variant="outline"
                onClick={alignVoice}
                disabled={offset === p.offset}
              >
                应用对齐
              </Button>
              <span className="text-xs text-muted-foreground">
                负数提前，正数延后。当前 {p.offset} ms
              </span>
            </div>
          </fieldset>
          <MixDesk
            key={p.id}
            compact
            locked={!!busy}
            refNotes={p.guide?.notes}
            loadReference={p.guide ? async () => decodeTrack(p.guide!.audio, true) : undefined}
            voice={timeline.buffer}
            backing={backing}
            backingNames={labels}
            bpm={p.bpm}
            phrases={timeline.phrases}
            mix={p.mix}
            onMix={undoable}
            title={p.title}
            songKey={'vocal:' + p.id}
            snapshots={p.snapshots}
            onSnapshots={(snapshots) => patch({ snapshots })}
          />
        </>
      )}
    </div>
  )
}
