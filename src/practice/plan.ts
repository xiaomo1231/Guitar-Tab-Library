import type { Progress } from './strings/schedule'
import { soloDrills } from './solo'
import { localDateKey } from '@/services/progressRules'
export type Mode = 'bass' | 'guitar'
export const names = { bass: '贝斯', guitar: '吉他' }
export const sections = ['热身', '技术', '乐理', '听练', '练曲']
export interface Target {
  title: string
  artist: string
  url: string
  part?: string
}
export interface Entry {
  id: string
  date: string
  mode: Mode
  minutes: number
  unit: number
  topic: number
  tempo: number
  startAt?: string
  lesson?: string
  lessons?: Record<string, Progress>
  found?: number
  clean?: number
  techBpm?: number
  done: number[]
  seconds: number[]
  rating?: '再练' | '稳定'
  wrong?: boolean
  answer?: number
  note?: string
  target?: Target
  day?: number
  songBpm?: number
  attempted?: boolean
}
export const drills: Record<Mode, string[][]> = {
  bass: [
    [
      '交替拨弦',
      'E · A · D · G',
      '每弦四拍，食指和中指轮换。换弦时用拇指贴住更低的弦，连续四轮保持音量一致。',
    ],
    [
      '休止与消音',
      'A — 休 — | A A 休 休',
      '在 A 弦空弦弹两小节。休止时右手贴弦、左手轻触，检查有没有空弦余响。',
    ],
    [
      '根音与五度',
      'C G C G | F C G D',
      'A 弦 3 品到 D 弦 5 品是 C 到 G。再从 E 弦 1 品、3 品出发，保持同一手型。',
    ],
    [
      '八度跳弦',
      'G G′ G G′ | A A′ A A′',
      'E 弦 3 品跳至 D 弦 5 品，再整体升两品。用左手轻触中间的 A 弦。',
    ],
    [
      '与底鼓对齐',
      '1 & 2 & 3 & 4 &',
      '在第 1 拍、2 的后半拍和第 3 拍弹 E，其余位置保持安静。先念拍再弹。',
    ],
    [
      '和弦分解',
      'C E G E | A C E C',
      'C 大三和弦用 A 弦 3 品、D 弦 2 和 5 品。换到 A 小三和弦时听小三度的变化。',
    ],
    [
      '经过音',
      'C E F F♯ | G D G B',
      '每拍一个音。让 F♯ 轻轻引向 G，让最后的 B 引回 C。录一轮检查重拍。',
    ],
    [
      '写一条低音线',
      'C | Am | F | G',
      '每小节先只弹根音，再加五度或八度。保留第 1 拍，把第 4 拍改成通往下一和弦的音。',
    ],
    ...soloDrills,
  ],
  guitar: [
    [
      '交替拨弦',
      '1 2 3 4 | 4 3 2 1',
      '第六弦起，每品一个手指。下上交替，到第一弦后折返，保持放松。',
    ],
    ['开放和弦', 'Em | Am | C | G', '每小节换一次和弦，先逐弦检查，再每拍向下扫一次。'],
    ['切分扫弦', '下 · 下 上 · 上 下 上', '右手保持八分音符摆动，圆点处不碰弦。四轮后再加速。'],
    [
      '强力和弦',
      'G5 | C5 | D5 | C5',
      '低音弦 3 品和相邻细弦 5 品一起弹，用掌侧轻贴琴桥附近控制延音。',
    ],
    ['小调五声', 'A C D E | G A G E', '六弦 5、8 品，五弦 5、7 品，四弦 5、7 品。唱出每个音再弹。'],
    ['击弦与勾弦', '5 h 7 p 5', '在第三弦 5 品拨一次，击到 7 品再勾回 5 品。让三个音一样清楚。'],
    ['目标音', 'C E G | A C E', '从两个三和弦中各选一个音，在换和弦的第一拍落到它上面。'],
    [
      '即兴问答',
      'Am | F | C | G',
      '先用两个音写一句节奏，下一轮保留节奏换掉结尾，每四小节留一次呼吸。',
    ],
  ],
}
export const concepts = [
  [
    '四分与八分',
    '四四拍里，四分音符占一拍，八分音符占半拍。',
    '一小节能放几个连续的八分音符？',
    '8',
    '4',
    '6',
    '每拍拨两次，重音只放在每拍第一次。',
  ],
  [
    '指板上的半音',
    '同一根弦上，每升一品提高一个半音，E 到 F 只隔半音。',
    '标准调弦最低的 E 弦第 3 品是什么音？',
    'G',
    'F♯',
    'A',
    '弹 E、F、F♯、G，再闭眼找回第 3 品。',
  ],
  [
    '纯五度',
    '从根音向上数 7 个半音是纯五度。',
    'C 上方的纯五度是？',
    'G',
    'F',
    'A',
    '在 A 弦 3 品与 D 弦 5 品来回弹，听稳定感。',
  ],
  [
    '八度',
    '同名音高八度，频率加倍，指板上相隔 12 品。',
    'A 弦空弦上方第一个 A 在几品？',
    '12',
    '7',
    '5',
    '对照空弦和第 12 品，听音高与音色。',
  ],
  [
    '大调顺阶和弦',
    'C 大调按音阶隔一个音叠三度，第六级是 A、C、E。',
    'C 大调的 vi 是？',
    'Am',
    'A',
    'Em',
    '弹 C、A、F、G 根音，唱出 I、vi、IV、V。',
  ],
  [
    '大小三度',
    '大三度有 4 个半音，小三度有 3 个。三音决定大小三和弦的性质。',
    '把 C 大三和弦的 E 降低半音会得到？',
    'Cm',
    'C7',
    'Csus4',
    '交替弹 C–E 和 C–E♭，比较听感。',
  ],
  [
    '导音解决',
    '大调的第七级音距离上方主音只有半音。',
    'C 大调里哪个音最接近上方的 C？',
    'B',
    'A',
    'G',
    '循环 G、B、C，在 C 停两拍。',
  ],
  [
    '转位与低音',
    '斜线右侧表示指定的最低音，左侧仍然是和弦名称。',
    '演奏 C/E 时低音应选哪个音？',
    'E',
    'C',
    'G',
    '对照 C、C/E、F 与 C、C、F 的低音走向。',
  ],
  [
    '和弦外音',
    '经过音连接两个稳定音，经常落在弱拍。',
    '从 F 半音上行到 G，中间经过哪个音？',
    'F♯',
    'E',
    'A♭',
    '在第 4 拍后半拍加 F♯，下一小节首拍弹 G。',
  ],
  [
    '属七和弦',
    'G7 由 G、B、D、F 构成，在 C 大调常解决到 C。',
    'G7 的七音是哪一个？',
    'F',
    'F♯',
    'E',
    '弹 B 到 C、F 到 E，听两条线怎样解决。',
  ],
]
export const weights = [1, 2, 2, 1, 3]
export function minutes(n: number) {
  const cells = weights.map((w) => Math.round((w * n) / 9))
  cells[4] += n - cells.reduce((a, b) => a + b, 0)
  return cells
}
export function makePlan(history: Entry[], mode: Mode, date = localDateKey()): Entry {
  const past = history
    .filter((x) => x.mode === mode && x.date < date)
    .sort((a, b) => b.date.localeCompare(a.date))
  const prev = past.find((x) => x.done.includes(1) && (!x.lesson || x.lesson === 'classic'))
  const advance = prev?.rating === '稳定'
  const unit =
    mode === 'bass'
      ? !prev
        ? 9
        : !advance
          ? prev.unit
          : prev.unit < 8 || prev.unit === drills.bass.length - 1
            ? 9
            : prev.unit + 1
      : prev
        ? (prev.unit + Number(advance)) % drills[mode].length
        : 0
  const last = past.find(
    (x) => x.done.includes(1) && x.unit === unit && (!x.lesson || x.lesson === 'classic'),
  )
  const reviewed = past.filter((x) => x.done.includes(2))
  const due = concepts.map((_, i) => {
    const logs = reviewed.filter((x) => x.topic === i)
    const day = logs[0]
    return {
      i,
      at: day
        ? Date.parse(day.date) +
          (day.wrong ? 1 : [2, 5, 12, 30][Math.min(3, logs.length - 1)]) * 86400000
        : Infinity,
      wrong: day?.wrong,
    }
  })
  const next = due
    .filter((x) => x.at <= Date.parse(date))
    .sort((a, b) => Number(!!b.wrong) - Number(!!a.wrong) || a.at - b.at)[0]
  const fresh = due.find((x) => !isFinite(x.at))
  const topic = (next?.wrong ? next : (fresh ?? next ?? due.sort((a, b) => a.at - b.at)[0])).i
  const target = past[0]?.target
  return {
    id: mode + date,
    date,
    mode,
    unit,
    topic,
    minutes: past[0]?.minutes ?? 45,
    tempo: last
      ? Math.max(
          30,
          Math.min(220, (last.techBpm ?? last.tempo) + (last.rating === '稳定' ? 4 : -4)),
        )
      : 60,
    seconds: [0, 0, 0, 0, 0],
    done: [],
    target,
    songBpm: undefined,
    day:
      mode === 'guitar'
        ? Math.min(365, 1 + Math.max(0, ...past.filter((x) => x.attempted).map((x) => x.day ?? 0)))
        : undefined,
  }
}
export function summary(logs: Entry[]) {
  const played = logs.filter(
    (x) =>
      x.found ||
      Object.values(x.lessons ?? {}).some((p) => p.lab || p.quiz !== undefined || p.rating) ||
      x.done.length ||
      x.seconds.some(Boolean),
  )
  return {
    days: new Set(played.map((x) => x.date)).size,
    seconds: played.reduce((t, x) => t + x.seconds.reduce((a, b) => a + b, 0), 0),
    tasks: played.reduce((t, x) => t + x.done.length, 0),
    review: played.filter(
      (x) =>
        x.wrong ||
        x.rating === '再练' ||
        Object.values(x.lessons ?? {}).some((r) => r.missed || r.rating === '再练'),
    ).length,
  }
}
