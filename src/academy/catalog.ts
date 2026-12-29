import { write } from './write'
import { arrange } from './arrange'
import { final } from './final'
import { emptyScore, type ChordSlot } from '@/music/score'
export const units = [...write, ...arrange, ...final]
export const chapters = [
  {
    title: '写出主歌和副歌',
    lessons: write,
    tag: '作曲',
    video: 'BV15T4y1P7xb',
    label: '文龙音乐工作室 · 作曲教程第一季',
    cue: '先看第 2 部分的旋律写作。比较从伴奏出发与先哼旋律，试试哪一种更容易让你开始。',
  },
  {
    title: '编出五个声部',
    lessons: arrange,
    tag: '编曲',
    video: 'BV1Z4411A7Nu',
    label: 'Rivera零 · 流行歌曲实战编曲教程',
    cue: '第 1、4、8 集分别关注段落、副歌鼓组加花与主歌贝斯。找出一处乐器进入的时机，再在自己的谱上试一次。',
  },
  {
    title: '完成并交付作品',
    lessons: final,
    tag: '成曲',
    video: 'BV1Hx411S7zm',
    label: '皮皮老师 · 从零开始的完整编曲教程',
    cue: '在分集目录找鼓和贝斯、钢琴和吉他配合的示范。回听自己的终稿，选一处声部过密的位置做减法。',
  },
]
// An untitled chord drill for those studying rhythm section first. No completed song.
export function bandDrill() {
  const chords: ChordSlot[] = Array.from({ length: 16 }, (_, i) => ({
    start: i * 4,
    beats: 4,
    roman: (['I', 'vi', 'IV', 'V', 'I', 'IV', 'V', 'I'] as const)[i % 8]!,
  }))
  return emptyScore({
    bars: 16,
    chords,
    accompaniment: { comp: 'block', bass: 'roots', drums: 'pop' },
  })
}
