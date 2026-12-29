import { DRUM, makeTrack } from '@/music/arrangement'
import { emptyScore, type Score, type ScoreNote, type Track, type TrackKind } from '@/music/score'

export interface EarExample {
  title: string
  cue: string
  variants: [{ label: string; score: Score }, { label: string; score: Score }]
}
const n = (midi: number, start: number, beats = 1): ScoreNote => ({ midi, start, beats })
const strikes = (midi: number, starts: number[], beats = 0.5) =>
  starts.map((t) => n(midi, t, beats))
const stack = (notes: number[], start = 0, beats = 2) => notes.map((m) => n(m, start, beats))
const pulse = [0, 1, 2, 3],
  offbeat = pulse.map((x) => x + 0.5)
const chord = [60, 64, 67]
const pad = stack(chord, 0, 4)
const hat = strikes(DRUM.hat, pulse, 0.25)
const kick = strikes(DRUM.kick, [0, 2], 0.25)
const snare = strikes(DRUM.snare, [1, 3], 0.25)
const kit = [...kick, ...snare, ...hat]
const bass = strikes(36, [0, 2], 1)
const call = [n(60, 0), n(64, 2)]
const hold = [n(67, 0, 2)]
const traits = {
  keys: ['block', 'epiano'],
  guitar: ['strum', 'clean'],
  bass: ['roots', 'finger'],
  drums: ['pop', 'kit'],
} as const
function track(kind: TrackKind, notes: ScoreNote[], pan = 0, volume = 0.67): Track {
  const [pattern, timbre] = traits[kind]
  return { ...makeTrack(kind, pattern, timbre), id: kind, source: 'manual', notes, pan, volume }
}
const keys = (notes: ScoreNote[], pan = 0) => track('keys', notes, pan, 0.48)
const low = (notes: ScoreNote[], volume = 0.67) => track('bass', notes, 0, volume)
const drums = (notes: ScoreNote[] = kit) => track('drums', notes)
const guitar = (notes: ScoreNote[], pan = 0) => track('guitar', notes, pan, 0.58)
const part = (melody: ScoreNote[], ...tracks: Track[]) => emptyScore({ bars: 1, melody, tracks })
const repeat = (notes: ScoreNote[]) => [
  ...notes,
  ...notes.map((e) => ({ ...e, start: e.start + 4 })),
]
const two = (s: Score): Score => ({ ...s, bars: 2 })
const examples: Record<string, () => EarExample> = {}
function pair(
  title: string,
  cue: string,
  a: string,
  first: Score,
  b: string,
  second: Score,
): EarExample {
  return {
    title,
    cue,
    variants: [
      { label: a, score: first },
      { label: b, score: second },
    ],
  }
}

examples.write01 = () =>
  pair(
    '只改第二个音的高度',
    '边数四拍边听第三拍。两个音之间空出的一拍，两版一样长。',
    '原地重复',
    part([n(60, 0), n(60, 2)]),
    '第三拍抬高',
    part(call),
  )
examples.write02 = () =>
  pair(
    '用脚打四拍，嘴里念节奏',
    '跟着踩镲数拍。B 的第二声落在第二拍的后半，跨过第三拍。',
    '三次正拍起音',
    part(strikes(64, [0, 1, 2], 1), drums(hat)),
    '后半拍延长',
    part([n(64, 0), n(64, 1.5, 1.5)], drums(hat)),
  )
examples.write03 = () =>
  pair(
    '第二小节还能认出第一小节吗',
    '先记起音的位置，再辨认第二小节的尾音。这里只改一个音高。',
    '原样重复',
    two(part(repeat(call))),
    '变化重复',
    two(part([...call, n(60, 4), n(67, 6)])),
  )
examples.write04 = () =>
  pair(
    '最高音前一步有多远',
    '唱出第二声和第三声的距离。B 从 C 跳到 G，最高点后往下走一级。',
    '依次上行',
    part([n(60, 0), n(62, 1), n(64, 2)]),
    '跳进后回落',
    part([n(60, 0), n(67, 1), n(65, 2)]),
  )
examples.write05 = () =>
  pair(
    '一个长音，两种背景',
    '高处的 E 始终不动。在 C 和弦里它是三音，在 Am 里它是五音。只哼这个 E，试着听下面的音。',
    'C 大三和弦',
    part([n(76, 0, 3)], keys(stack(chord, 0, 3))),
    'Am 小三和弦',
    part([n(76, 0, 3)], keys(stack([57, 60, 64], 0, 3))),
  )
examples.write06 = () =>
  pair(
    '经过与返回',
    '键盘持续弹 C 和弦。听 D 之后的方向，A 继续上行，B 回到原位。',
    '经过音',
    part([n(60, 0), n(62, 1), n(64, 2, 2)], keys(stack([48, 52, 55], 0, 4))),
    '辅助音',
    part([n(60, 0), n(62, 1), n(60, 2, 2)], keys(stack([48, 52, 55], 0, 4))),
  )
examples.write07 = () =>
  pair(
    '停在属和弦，还是回到主和弦',
    '在 C 大调里听最后两拍。试在 A 后接唱一个自己觉得能停下的音。',
    'C 到 G',
    part([], keys([...stack(chord), ...stack([55, 59, 62], 2)])),
    'G 到 C',
    part([], keys([...stack([55, 59, 62]), ...stack(chord, 2)])),
  )
const cp = [...stack(chord), ...stack([60, 65, 69], 2)]
examples.write08 = () =>
  pair(
    '只换最低音',
    '第三拍都转入 F。A 的贝斯从 C 到 F，B 从 E 到 F，只移一个半音。',
    '根音 C',
    part([], keys(cp), low([n(36, 0, 2), n(41, 2, 2)])),
    '转位 C/E',
    part([], keys(cp), low([n(40, 0, 2), n(41, 2, 2)])),
  )
examples.write09 = () =>
  pair(
    '把一个字唱长',
    '给三个音配三个字，跟着踩镲念。哪一个字获得了更多时间？',
    '第一个字长',
    part([n(64, 0, 2), n(64, 2, 0.5), n(64, 2.5, 0.5)], drums(hat)),
    '最后一个字长',
    part([n(64, 0, 0.5), n(64, 0.5, 0.5), n(64, 1, 2)], drums(hat)),
  )
examples.write10 = () =>
  pair(
    '同一节奏，抬高八度',
    '两遍起音间距相同。试着哼 B，若超出舒适音域，回到草稿只抬高几个音。',
    '低音区',
    part(call),
    '高音区',
    part(call.map((e) => ({ ...e, midi: e.midi + 12 }))),
  )
examples.write11 = () =>
  pair(
    '加一个音，还是换掉三音',
    '两版都有 C、D 和 G。听 A 多出的 E，留意大调色彩的变化。',
    'Cadd9',
    part([], keys(stack([60, 64, 67, 74], 0, 3))),
    'Csus2',
    part([], keys(stack([60, 67, 74], 0, 3))),
  )
examples.write12 = () =>
  pair(
    '把草稿中的旋律单独拿出来',
    '跟着 A 唱，再关掉和弦，检查自己能否唱准两个落点。',
    '带和声',
    part(call, keys(stack([48, 52, 55], 0, 4))),
    '只听旋律',
    part(call),
  )

examples.band01 = () =>
  pair(
    '旋律不动，替换伴奏',
    'A 由键盘托住长音，B 用短促吉他配鼓。先哼旋律再听节奏变化。',
    '键盘铺底',
    part(call, keys(pad), low(bass)),
    '吉他和套鼓',
    part(call, guitar(strikes(55, pulse)), low(bass), drums()),
  )
examples.band02 = () =>
  pair(
    '靠进入时机做层次',
    '同样的前两拍。听 B 第三拍贝斯和鼓加入时，音域和密度怎样改变。',
    '保持稀疏',
    part(call, keys(pad)),
    '后半加重',
    part(call, keys(pad), low([n(36, 2, 2)]), drums(kit.filter((x) => x.start >= 2))),
  )
examples.band03 = () =>
  pair(
    '只移动一下底鼓',
    '踩镲和军鼓都没动。数着第二拍的后半，听 B 的底鼓是否抢在第三拍之前。',
    '第 1、3 拍',
    part([], drums()),
    '第二下提前半拍',
    part([], drums([...hat, ...snare, ...strikes(DRUM.kick, [0, 1.5], 0.25)])),
  )
examples.band04 = () => {
  const common = repeat(kit).filter((e) => e.start < 3 || e.start >= 4)
  const next = [...common, n(DRUM.crash, 4, 0.25)]
  return pair(
    '过门与留白',
    '盯住第二小节开头的吊镲。A 中最后一拍空出来，B 中四下军鼓把你带过去。',
    '留空一拍',
    two(part([], drums(next))),
    '十六分连击',
    two(part([], drums([...next, ...strikes(DRUM.snare, [3, 3.25, 3.5, 3.75], 0.25)]))),
  )
}
examples.band05 = () =>
  pair(
    '底鼓与贝斯是否同一刻起音',
    '第一拍两版都对齐。听第三拍，B 的低音晚半拍。用脚踩底鼓，用手拍贝斯。',
    '两次都锁定',
    part([], drums(), low(bass)),
    '第二次错开',
    part([], drums(), low(strikes(36, [0, 2.5], 1))),
  )
examples.band06 = () =>
  pair(
    '低音如何从 C 接到 E',
    'B 第二拍经过 D，第三拍仍准时到 E。比较低音直跳和逐级连接。',
    '直接换低音',
    part([], drums(hat), low([n(36, 0, 2), n(40, 2, 2)])),
    '加经过音',
    part([], drums(hat), low([n(36, 0), n(38, 1), n(40, 2, 2)])),
  )
examples.band07 = () =>
  pair(
    '给贝斯留两拍回答',
    '旋律唱完再弹。B 的第三拍从 C2 跳到 C3，四弦标准调弦可从 A 弦 3 品换到 G 弦 5 品，再回到低音。',
    '低音重复',
    part(hold, low(strikes(36, [0, 2, 3], 0.5)), drums(hat)),
    '高八度回应',
    part(hold, low([n(36, 0, 0.5), n(48, 2, 0.5), n(36, 3, 0.5)]), drums(hat)),
  )
examples.band08 = () =>
  pair(
    '手指打拍，听吉他落点',
    '踩镲落在每一拍。A 的吉他和它同时响，B 弹在两拍之间的“和”。',
    '正拍',
    part([], guitar(strikes(60, pulse)), drums(hat)),
    '反拍',
    part([], guitar(strikes(60, offbeat)), drums(hat)),
  )
examples.band09 = () =>
  pair(
    '吉他怎样避开主旋律',
    '两版吉他音高一样。先跟唱前两拍长音，再听 B 中吉他如何等到句末再回答。',
    '同时发声',
    part(hold, guitar([n(60, 0), n(64, 1)])),
    '错开回答',
    part(hold, guitar([n(60, 2), n(64, 3)])),
  )
examples.band10 = () =>
  pair(
    '找出换和弦时不动的手指',
    '两版贝斯都从 C 到 A。看 B 中 C4、E4 留在原位，只有 G4 向上移动到 A4。',
    '都用原位',
    part([], keys([...stack(chord), ...stack([57, 60, 64], 2)]), low([n(36, 0, 2), n(33, 2, 2)])),
    '保留共同音',
    part([], keys([...stack(chord), ...stack([60, 64, 69], 2)]), low([n(36, 0, 2), n(33, 2, 2)])),
  )
examples.band11 = () =>
  pair(
    '先撤掉一件乐器',
    '两版第二小节完全相同。B 的鼓在第一小节休息，听第二小节进来的第一拍。',
    '鼓一直在',
    two(part(repeat(call), low(repeat(bass)), drums(repeat(kit)))),
    '第二小节才进鼓',
    two(
      part(repeat(call), low(repeat(bass)), drums(kit.map((e) => ({ ...e, start: e.start + 4 })))),
    ),
  )
examples.band12 = () =>
  pair(
    '用耳机听左右位置',
    'A 的键盘和吉他都在中央，B 的键盘偏左、吉他偏右。低音保持居中。单声道设备可能听不出左右差异。',
    '集中在中间',
    part([], keys(pad), guitar(strikes(55, offbeat)), low(bass)),
    '向两侧分开',
    part([], keys(pad, -0.7), guitar(strikes(55, offbeat), 0.7), low(bass)),
  )
examples.final01 = examples.write03!
examples.final02 = examples.band11!
examples.final03 = () =>
  pair(
    '收尾怎样停在一起',
    '听第三拍最后一次起音。A 中吉他继续弹，B 所有声部一起停，给尾音留出一拍。',
    '吉他多弹一下',
    part(call, guitar(strikes(55, pulse)), low(bass)),
    '同时收住',
    part(call, guitar(strikes(55, [0, 1, 2], 1)), low(bass)),
  )
examples.final04 = () =>
  pair(
    '低音留多少',
    '跟着旋律哼两遍，留意贝斯从较小音量回到正常位置时，鼓的冲击感有什么变化。',
    '贝斯较轻',
    part(call, low(bass, 0.17), drums()),
    '贝斯较响',
    part(call, low(bass, 0.67), drums()),
  )
examples.final05 = () =>
  pair(
    '交付伴奏前检查主旋律',
    '两版伴奏完全相同。先跟着 A 记住旋律，再对着 B 自己补唱。',
    '完整版本',
    part(call, keys(pad), low(bass), drums()),
    '去掉主旋律',
    part([], keys(pad), low(bass), drums()),
  )
examples.final06 = examples.final03!
export function earExample(id: string): EarExample | undefined {
  return Object.hasOwn(examples, id) ? examples[id]?.() : undefined
}
