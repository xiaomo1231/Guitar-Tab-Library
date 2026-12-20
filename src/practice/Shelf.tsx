import { useEffect, useMemo, useState, useDeferredValue } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FolderPlus, RefreshCw, Search } from 'lucide-react'
import { desktop } from '@/app/desktop'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { assign, fail, selected } from './store'
import type { Collection, Piece } from './catalog'
import { names } from './plan'
import { ScoreLibrary } from '@/features/scores/scoreLibraryClient'
let memory: Collection | undefined,
  revision = -1
function url(p: Piece) {
  const u = new URLSearchParams({ p: p.path, artist: p.artist, title: p.title })
  if (p.pages) u.set('pages', JSON.stringify(p.pages))
  return '/scores/view?' + u
}
const norm = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·_-]/g, '')
const state = { q: '', part: '全部', source: '', page: 0 }
export function Shelf() {
  const api = desktop()?.music
  const [lib, set] = useState(memory),
    [busy, wait] = useState(false),
    [error, show] = useState('')
  const [q, type] = useState(state.q),
    [part, choose] = useState(state.part),
    [source, pick] = useState(state.source),
    [page, turn] = useState(state.page)
  const [stars, setStars] = useState(new Set<string>()),
    [only, star] = useState(false)
  const navigate = useNavigate()
  const query = useDeferredValue(q)
  useEffect(() => {
    ScoreLibrary.favorites()
      .then((rows) => setStars(new Set(rows.map((x) => x.path))))
      .catch(fail)
  }, [])
  useEffect(() => {
    if (!api) return
    let alive = true,
      checking = false
    async function check() {
      if (!api || checking) return
      checking = true
      try {
        const r = await api.revision()
        if (r !== revision || !memory) {
          if (alive) wait(true)
          const data = await api.list()
          if (alive) {
            memory = data
            revision = r
            set(data)
            show('')
          }
        }
      } catch (e) {
        if (alive) show(String(e))
      } finally {
        checking = false
        if (alive) wait(false)
      }
    }
    void check()
    const timer = setInterval(check, 3500)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [api])
  async function modify(id?: string) {
    if (!api) return
    if (id && id !== 'refresh' && !confirm('从谱库移除此目录？磁盘上的文件会保留。')) return
    wait(true)
    try {
      if (id !== 'refresh' && !(await api.folders(id))) return
      const data = await api.list(id === 'refresh')
      revision = -1
      memory = data
      set(data)
      pick('')
      turn(0)
      show('')
    } catch (e) {
      show(String(e))
    } finally {
      wait(false)
    }
  }
  const groups = useMemo(() => {
    const words = query.trim().split(/\s+/).map(norm)
    const map = new Map<string, Piece[]>()
    for (const p of lib?.pieces ?? []) {
      if (
        (part !== '全部' && part !== p.part) ||
        (source && !p.path.startsWith('@' + source + '/')) ||
        (only && !stars.has(p.path))
      )
        continue
      if (query) {
        const s = norm(p.artist + p.title + p.part + p.ext + p.path.slice(22) + p.tags.join(''))
        if (!words.every((w) => s.includes(w))) continue
      }
      const id = norm(p.artist) + '/' + norm(p.title)
      const items = map.get(id)
      if (items) items.push(p)
      else map.set(id, [p])
    }
    return [...map.values()]
  }, [lib, query, part, source, only, stars])
  const last = Math.max(0, Math.ceil(groups.length / 30) - 1),
    num = Math.min(last, page)
  useEffect(() => {
    Object.assign(state, { q, part, source, page })
  }, [q, part, source, page])
  async function practice(p: Piece) {
    const mode = p.part === '贝斯' ? 'bass' : p.part.includes('吉他') ? 'guitar' : selected()
    await assign({ title: p.title, artist: p.artist, url: url(p), part: p.part }, mode)
    navigate('/today?task=song')
  }
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 text-sm text-muted-foreground">
            {lib?.sources.length ?? 0} 个文件夹 · {groups.length.toLocaleString()} 首匹配
          </p>
          <h1 className="text-4xl font-semibold">我的谱库</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {api && (
            <>
              <Button
                disabled={busy || lib?.loading}
                variant="outline"
                onClick={() => void modify('refresh')}
              >
                <RefreshCw className={busy ? 'animate-spin' : ''} />
                重新扫描
              </Button>
              <Button disabled={busy} onClick={() => void modify()}>
                <FolderPlus />
                添加文件夹
              </Button>
            </>
          )}
        </div>
      </header>
      <div className="flex flex-wrap gap-4 text-sm">
        <Link className="text-cyan" to="/sheets">
          单独导入谱子
        </Link>
        <Link className="text-cyan" to="/scores">
          经典谱库与拼音搜索
        </Link>
        <span className="text-muted-foreground">只读索引 · 保留原文件</span>
      </div>
      {lib && lib.sources.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm">管理文件夹</summary>
          {lib.sources.map((s) => (
            <div key={s.id} className="my-2 flex items-center justify-between gap-4 text-sm">
              <span className="break-all">{s.dir}</span>
              <Button disabled={busy} variant="outline" onClick={() => void modify(s.id)}>
                移除
              </Button>
            </div>
          ))}
        </details>
      )}
      {error && (
        <p role="alert" className="text-amber">
          {error} 请检查磁盘连接并重新扫描。
        </p>
      )}
      {!!lib?.warnings.length && (
        <details className="text-amber">
          <summary>有 {lib.warnings.length} 个目录读取失败</summary>
          {lib.warnings.slice(0, 10).map((d) => (
            <p key={d}>{d}</p>
          ))}
        </details>
      )}
      {(busy || lib?.loading) && (
        <p role="status" className="text-amber">
          正在整理曲名、乐器与分页，大型谱库首次扫描可能需要几分钟…
        </p>
      )}
      {!api ? (
        <p>请使用桌面版读取本地文件夹。</p>
      ) : !lib?.sources.length ? (
        !busy && (
          <div className="rounded-2xl border border-dashed border-border p-10">
            <h2 className="mb-3 text-xl">把整套谱子放进练习计划</h2>
            <p className="max-w-xl text-muted-foreground">
              添加以歌手或分类开头的目录，例如「谱子」和「吉他谱库」。可分次添加多个磁盘。包含「12-每日一练」的目录还能启用吉他
              365 天练习。
            </p>
          </div>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Search className="size-5 text-muted-foreground" />
            <Input
              className="min-w-52 flex-1"
              value={q}
              onChange={(e) => {
                type(e.target.value)
                turn(0)
              }}
              placeholder="歌手、歌名、版本、格式或文件名"
            />
            <select
              aria-label="目录"
              className="max-w-52 rounded-lg bg-muted p-2 text-sm"
              value={source}
              onChange={(e) => {
                pick(e.target.value)
                turn(0)
              }}
            >
              <option value="">所有目录</option>
              {lib.sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.dir}
                </option>
              ))}
            </select>
            <Button
              variant={only ? 'default' : 'outline'}
              onClick={() => {
                star(!only)
                turn(0)
              }}
            >
              收藏
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {['全部', '贝斯', '电吉他', '木吉他', '吉他', '鼓', '键盘', '综合'].map((s) => (
              <Button
                size="sm"
                key={s}
                variant={part === s ? 'default' : 'outline'}
                onClick={() => {
                  choose(s)
                  turn(0)
                }}
              >
                {s}
              </Button>
            ))}
          </div>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              {groups.length
                ? '第 ' + (num + 1) + ' / ' + (last + 1) + ' 页'
                : lib.loading
                  ? '正在读取曲目…'
                  : '没有匹配的谱子，试试切换到全部或清空搜索。'}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={num === 0}
                onClick={() => turn(num - 1)}
              >
                上一页
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={num >= last}
                onClick={() => turn(num + 1)}
              >
                下一页
              </Button>
            </div>
          </div>
          <div className="divide-y divide-border">
            {groups.slice(num * 30, num * 30 + 30).map((list) => {
              const first = list[0]
              return (
                <div className="grid gap-3 py-4 xl:grid-cols-[1fr_2fr]" key={first.path}>
                  <div className="min-w-0">
                    <h2 className="break-words text-lg font-semibold">{first.title}</h2>
                    <p className="text-sm text-muted-foreground">
                      {first.artist} · {list.length} 份
                    </p>
                  </div>
                  <div className="space-y-2">
                    {list.map((p) => (
                      <div key={p.path} className="flex items-center gap-3">
                        <Link
                          className="min-w-0 flex-1 rounded-lg bg-muted/60 px-3 py-2 hover:bg-accent"
                          title={p.path.slice(22)}
                          to={url(p)}
                        >
                          <div className="text-sm text-cyan">
                            {p.part} · {p.ext.toUpperCase()}{' '}
                            {p.pages && ' · ' + p.pages.length + ' 页'} {stars.has(p.path) && '★'}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {p.path.split('/').pop()}
                          </p>
                        </Link>
                        <Button size="sm" variant="outline" onClick={() => practice(p).catch(fail)}>
                          加入
                          {p.part === '贝斯'
                            ? '贝斯'
                            : p.part.includes('吉他')
                              ? '吉他'
                              : names[selected()]}
                          练习
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
