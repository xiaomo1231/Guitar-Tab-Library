import { arrangementEvents, ensureTracks, trackEvents } from '@/music/arrangement'
import { chordAt, slotPitchClasses, type ScoreNote, type TrackKind } from '@/music/score'
import type { Workbook } from './types'
export type Check = [pass: boolean, hint: string]
export function checkDraft(id: string, b: Workbook): Check[] {
  const s = b.score,
    n = s.melody,
    sec = s.sections ?? [],
    tracks = ensureTracks(s)
  const find = (kind: TrackKind) => tracks.find((t) => t.kind === kind)
  const manual = (k: TrackKind) => find(k)?.source === 'manual'
  const events = (k: TrackKind) => {
    const t = find(k)
    return t ? trackEvents(s, t) : []
  }
  const area = (from: number, beats: number) =>
    n.filter((t) => t.start >= from && t.start < from + beats)
  const pattern = (from: number, beats: number) =>
    area(from, beats)
      .map((t) => [t.start - from, t.midi, t.beats].join('/'))
      .join(',')
  const bars = (count: number): Check => {
    const miss = Array.from({ length: count }, (_, i) => i + 1).filter((i) =>
      Array.from({ length: 8 }, (_, j) => (i - 1) * 4 + j / 2).some((p) => !chordAt(s, p)),
    )
    return [
      !miss.length && s.bars >= count,
      miss.length
        ? '和弦未填满第 ' + miss.slice(0, 5).join('、') + ' 小节' + (miss.length > 5 ? ' 等' : '')
        : '前 ' + count + ' 小节和弦完整',
    ]
  }
  const inside = (m: ScoreNote) => {
    const c = chordAt(s, m.start)
    return !!c && slotPitchClasses(s, c).includes(m.midi % 12)
  }
  const bass = events('bass'),
    drums = events('drums'),
    g = find('guitar'),
    k = find('keys')
  const a = area(0, 8),
    x = area(0, 16)
  const ending = (m: ScoreNote | undefined) => !!m && (m.midi - s.keyTonic) % 12 === 0
  const saved: Check = [
    !!b.published && !!b.workId && !!b.title.trim(),
    '给当前版本命名并存入作品集',
  ]
  const noSolo: Check = [!s.lead?.solo && !tracks.some((t) => t.solo), '关闭所有 S 独奏']
  const enough: Check = [
    s.bars >= 16 && area(0, 32).length > 0 && area(32, 32).length > 0,
    '前后两段各写入旋律',
  ]
  const seconds = (s.bars * 240) / s.bpm
  switch (id) {
    case 'write01':
      return [
        [new Set(area(0, 4).map((m) => m.midi)).size >= 2, '第 1 小节至少两个不同音高'],
        [s.keyTonic === 60 && s.mode === 'major' && s.bpm === 96, '以 C 大调、96 BPM 起步'],
      ]
    case 'write02':
      return [
        [a.some((m) => m.start % 1 === 0.5), '前两小节有一次后半拍起音'],
        [
          a.length > 1 && a.some((m, i) => (a[i + 1]?.start ?? 8) - m.start - m.beats >= 0.5),
          '留至少半拍空隙',
        ],
      ]
    case 'write03':
      return [
        [
          area(0, 4).length > 0 &&
            area(0, 4)
              .map((m) => m.start)
              .join() ===
              area(8, 4)
                .map((m) => m.start - 8)
                .join(),
          '第 1、3 小节的起音位置相同',
        ],
        [
          area(4, 4).length > 0 && area(12, 4).length > 0 && pattern(4, 4) !== pattern(12, 4),
          '第 2、4 小节有不同写法',
        ],
      ]
    case 'write04':
      return [
        [
          x.some((p, i) => {
            const u = p.midi - (x[i - 1]?.midi ?? p.midi),
              v = (x[i + 1]?.midi ?? p.midi) - p.midi
            return Math.abs(u) >= 4 && u * v < 0 && Math.abs(v) <= 2
          }),
          '前四小节跳进至少四个半音，再反向走一至两个半音',
        ],
      ]
    case 'write05':
      return [
        bars(4),
        [
          new Set(s.chords.filter((c) => c.start < 16).map((c) => c.roman)).size >= 2,
          '前四小节至少两个和弦级数',
        ],
        [x.some(inside), '旋律里有与当前和弦相合的音'],
      ]
    case 'write06':
      return [
        [
          n.some(
            (m, i) =>
              m.beats <= 1 &&
              !!chordAt(s, m.start) &&
              !inside(m) &&
              !!n[i + 1] &&
              inside(n[i + 1]!) &&
              n[i + 1]!.start - m.start <= 2,
          ),
          '短非和弦音后，两拍内回到和弦音',
        ],
      ]
    case 'write07':
      return [
        bars(8),
        [
          chordAt(s, 15.5)?.roman === 'V' && chordAt(s, 31.5)?.roman === 'I',
          '第 4 小节末为 V，第 8 小节末为 I',
        ],
        [ending(area(28, 4).at(-1)), '第 8 小节末音回到主音'],
      ]
    case 'write08':
      return [
        [s.chords.some((c) => c.start < 32 && !!c.bass), '前八小节至少一个转位'],
        [!!chordAt(s, 31.5) && !chordAt(s, 31.5)?.bass, '第八小节末用根音低音'],
      ]
    case 'write09':
      return [[n.filter((m) => m.lyric?.trim()).length >= 4, '至少四个音符分配到歌词或练唱音节']]
    case 'write10':
      return [bars(16), enough, [pattern(0, 32) !== pattern(32, 32), '两段的音高或节奏有变化']]
    case 'write11':
      return [
        [
          s.chords.some((c) => c.start >= 32 && c.start < 64 && !!c.quality),
          '副歌用一处七和弦、加音或挂留等色彩',
        ],
      ]
    case 'write12':
      return [bars(16), enough, saved]
    case 'band01':
      return [
        [
          s.bpm === 96 && tracks.filter((t) => !t.mute).length >= 4 && !!s.chords.length,
          '四条伴奏打开，有和弦，速度恢复到 96 BPM',
        ],
        [!!b.progress[id]?.note?.trim(), '在本课笔记写下配器计划'],
      ]
    case 'band02':
      return [
        [
          sec.some((t) => t.start === 0 && t.bars === 8 && t.label === 'verse' && t.energy === 1),
          '第 1 小节起八小节主歌，能量选稀疏',
        ],
        [
          sec.some((t) => t.start === 8 && t.bars === 8 && t.label === 'chorus' && t.energy === 3),
          '第 9 小节起八小节副歌，能量选饱满',
        ],
      ]
    case 'band03':
      return [
        [
          manual('drums') &&
            drums.some((d) => d.part === 'kick') &&
            drums.some((d) => d.part === 'snare'),
          '手动鼓轨同时包含底鼓和军鼓',
        ],
      ]
    case 'band04':
      return [
        [
          manual('drums') && drums.some((d) => d.start === 32 && d.part === 'crash'),
          '第 9 小节开头有手写吊镲',
        ],
        [
          drums.some((d) => d.start >= 31 && d.start < 32 && d.part === 'snare'),
          '第 8 小节末拍有军鼓',
        ],
      ]
    case 'band05':
      return [
        [
          manual('bass') &&
            bass.some((v) => drums.some((d) => d.part === 'kick' && d.start === v.start)),
          '手动贝斯至少一处与底鼓同时起音',
        ],
      ]
    case 'band06':
      return [
        [
          manual('bass') &&
            bass.some(
              (v) =>
                v.start === 15.5 &&
                bass.some(
                  (t) =>
                    t.start === 16 &&
                    Math.abs(t.midi - v.midi) >= 1 &&
                    Math.abs(t.midi - v.midi) <= 2,
                ),
            ),
          '第 4 小节最后半拍的低音与第 5 小节首音相差一或两个半音',
        ],
      ]
    case 'band07':
      return [
        [
          manual('bass') &&
            bass.some(
              (v) =>
                v.start % 4 >= 2 &&
                v.midi >= 48 &&
                bass.some((t) => t.start === Math.floor(v.start / 4) * 4 + 4 && t.midi < v.midi),
            ),
          '后两拍出现 C3 或更高的贝斯音，下一小节第一拍回到较低音',
        ],
      ]
    case 'band08':
      return [
        [
          g?.pattern === 'offbeat' &&
            !g.mute &&
            g.timbre === 'clean' &&
            events('guitar').length > 0,
          '用清音吉他演奏反拍，确认有和弦且轨道未静音',
        ],
      ]
    case 'band09':
      return [
        [
          manual('guitar') &&
            events('guitar').some((m) => m.start >= 32 && m.start < 64 && m.start % 4 >= 2),
          '手动吉他轨在副歌小节的后两拍有音符，另听填句是否让开主旋律',
        ],
      ]
    case 'band10':
      return [
        [
          manual('keys') && events('keys').some((m) => m.beats >= 2),
          '键盘手写声部至少有一个两拍以上的长音',
        ],
      ]
    case 'band11':
      return [
        [
          sec.some((t) => t.label === 'verse' && t.off?.includes('guitar')) &&
            events('guitar').some((t) => t.start >= 32 && t.start < 64) &&
            !g?.mute,
          '主歌设置吉他休息，副歌有吉他起音',
        ],
      ]
    case 'band12':
      return [
        noSolo,
        [
          !!k && !!g && k.pan * g.pan < 0 && !tracks.some((t) => t.mute) && !s.lead?.mute,
          '键盘与吉他分居左右，关闭全曲静音',
        ],
      ]
    case 'final01':
      return [
        [s.bars === 56 && area(112, 112).length > 0, '共 56 小节，后半首有旋律'],
        [
          sec.filter((t) => t.label === 'verse').length >= 2 &&
            sec.filter((t) => t.label === 'chorus').length >= 2,
          '至少两次主歌与两次副歌',
        ],
      ]
    case 'final02':
      return [
        [
          sec.some(
            (t) =>
              t.label === 'bridge' &&
              t.bars >= 4 &&
              !!t.off?.length &&
              !!area(t.start * 4, 16).length &&
              pattern(t.start * 4, 16) !== pattern(0, 16),
          ),
          '桥段至少四小节，一件乐器休息，前四小节旋律区别于开头',
        ],
      ]
    case 'final03':
      return [
        [
          sec.some((t) => t.label === 'outro' && t.start + t.bars === s.bars),
          '尾奏延伸至最后一小节',
        ],
        [
          chordAt(s, s.bars * 4 - 0.5)?.roman === 'I' &&
            ending(area(s.bars * 4 - 4, 4).at(-1)) &&
            (n.at(-1)?.beats ?? 0) >= 2,
          '末小节为 I，终止在至少两拍的主音',
        ],
      ]
    case 'final04':
      return [
        noSolo,
        [seconds >= 120 && seconds <= 180, '时长为 2–3 分钟，当前 ' + Math.round(seconds) + ' 秒'],
        [
          new Set(
            arrangementEvents(s)
              .filter((e) =>
                e.track === 'lead'
                  ? (s.lead?.volume ?? 1) > 0
                  : tracks.some((t) => t.id === e.track && t.volume > 0),
              )
              .map((e) => e.track),
          ).size >= 4,
          '至少四条开启且有实际起音的轨道',
        ],
        saved,
      ]
    case 'final05':
      return ['mid', 'musicxml'].map(
        (fmt) => [!!b.exports?.includes(fmt), '当前版本已发起 ' + fmt + ' 导出'] as Check,
      )
    case 'final06':
      return [
        saved,
        [!!b.exports?.includes('wav'), '当前版本已发起 WAV 导出'],
        [!!b.progress[id]?.note?.trim(), '写下小节号和你的复盘'],
      ]
    default:
      return [[false, '此课暂不可用']]
  }
}
