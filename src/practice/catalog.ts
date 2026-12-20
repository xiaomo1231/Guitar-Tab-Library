import { locate, parseName, PLAIN_TOOLS, formatOf } from '../songs/scoreLibrary'
export type Part = '贝斯' | '电吉他' | '木吉他' | '吉他' | '鼓' | '键盘' | '综合'
export interface Piece {
  artist: string
  title: string
  part: Part
  path: string
  ext: string
  pages?: string[]
  tags: string[]
}
export interface Source {
  dir: string
  id: string
}
export interface Collection {
  loading?: boolean
  sources: Source[]
  pieces: Piece[]
  warnings: string[]
}
const parts: [Part, RegExp][] = [
  ['贝斯', /贝斯|貝斯|贝司|低音吉他|\bbass(?:line)?\b/i],
  ['电吉他', /电吉他|電吉他|electric guitar/i],
  ['木吉他', /木吉他|民谣吉他|acoustic|指弹/i],
  ['吉他', /吉他|guitar/i],
  ['鼓', /架子鼓|鼓谱|\bdrums?\b/i],
  ['键盘', /钢琴|键盘|piano/i],
]
export function skipDir(s: string) {
  return /^(\.|~|_工具|_扒谱进度|_crop$|_work$|音色(预设)?$|node_modules$|__MACOSX$|备份$|\d+-(每日一练|非谱文件)$)/i.test(
    s,
  )
}
export function identify(rel: string, prefix: string): Piece | null {
  const dirs = rel.split('/'),
    file = dirs.pop()!,
    ext = file.split('.').pop()!.toLowerCase()
  if (
    !['score', 'legacy', 'image', 'pdf', 'midi', 'text'].includes(formatOf(ext)) ||
    dirs.some(skipDir) ||
    /^(~|\.|进度|说明|readme|封面|cover\.|folder\.)|\.bars\.txt$|\.bak\./i.test(file)
  )
    return null
  if (dirs.includes('截图') && !/^(截图[_-]?\d|页|第?\d|page|p\d)/i.test(file)) return null
  const base = file.slice(0, -ext.length - 1)
  const std = /^\d+-/.test(dirs[0] ?? '')
  const at = std ? locate(rel) : null
  const duo = base.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  const lessons = dirs[0] === '_教程与练习'
  const artist = lessons
    ? dirs[1] || '练习素材'
    : (at ? at.artist.split('/').pop() : dirs[0]) || duo?.[1] || '待整理'
  const folder =
    !std &&
    !lessons &&
    dirs.length >= 2 &&
    !parts.some(([, re]) => re.test(dirs[1]) && dirs[1].length < 7)
      ? dirs[1]
      : undefined
  const parsed = parseName(
    base,
    formatOf(ext),
    [artist],
    folder ?? at?.inner[0] ?? null,
    PLAIN_TOOLS,
  )
  const title = lessons ? base : folder || (duo && !dirs.length ? duo[2] : parsed.title) || base
  const part =
    parts.find(([, re]) => re.test([...dirs.slice(std ? 3 : 1), base].join(' ')))?.[0] ?? '综合'
  return { artist, title, part, path: prefix + rel, ext, tags: parsed.tags }
}
export function groupPages(rows: Piece[]) {
  const map = new Map<string, Piece>(),
    out: Piece[] = []
  for (const r of rows) {
    if (formatOf(r.ext) !== 'image') {
      out.push(r)
      continue
    }
    const key = [
      r.artist,
      r.title,
      r.part,
      r.path.slice(0, r.path.lastIndexOf('/')),
      r.tags.join(','),
    ].join('\t')
    const old = map.get(key)
    if (old) {
      ;(old.pages ??= [old.path]).push(r.path)
    } else {
      map.set(key, r)
      out.push(r)
    }
  }
  const cmp = new Intl.Collator('zh-CN', { numeric: true })
  for (const r of out)
    if (r.pages) {
      r.pages.sort(cmp.compare)
      r.path = r.pages[0]
    }
  return out.sort(
    (a, b) =>
      cmp.compare(a.artist, b.artist) ||
      cmp.compare(a.title, b.title) ||
      cmp.compare(a.path, b.path),
  )
}
