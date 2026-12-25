import type { Rng } from '@/music/random'
import { majorKeySignature } from '@/music/keys'
import { LETTERS, letterPitchClass, type Letter } from '@/music/pitch'
import { scaleNotes } from '@/music/scales'
import { spell, spelledName, type Accidental, type SpelledNote } from '@/music/spelling'
import type { TheoryTopic } from './levelsP2'

export interface TheoryItem {
  topic: TheoryTopic
  prompt: string
  answer: string
  options: Array<{ value: string; label: string }>
  explanation: string
  staff?: { clef: 'treble' | 'bass'; notes: SpelledNote[]; keySignature?: string }
}

/** Options from an answer plus distractors (deduplicated, shuffled, max 4). */
function opts(rng: Rng, answer: string, distractors: string[], label: (v: string) => string = (v) => v): TheoryItem['options'] {
  const pool = Array.from(new Set(distractors.filter((d) => d !== answer)))
  const chosen = rng.shuffle(pool).slice(0, 3)
  return rng.shuffle([answer, ...chosen]).map((v) => ({ value: v, label: label(v) }))
}

/** A fixed question: prompt, answer, distractors, explanation. */
interface Fact {
  q: string
  a: string
  d: string[]
  e: string
}

function factItem(topic: TheoryTopic, rng: Rng, facts: readonly Fact[]): TheoryItem {
  const f = rng.pick(facts)
  return { topic, prompt: f.q, answer: f.a, options: opts(rng, f.a, f.d), explanation: f.e }
}

const pretty = (name: string) => name.replace('#', '♯').replace(/([A-G])b/, '$1♭')

// ---------------------------------------------------------------------------

const DURATIONS: Array<{ name: string; beats: number }> = [
  { name: '全音符', beats: 4 },
  { name: '二分音符', beats: 2 },
  { name: '附点二分音符', beats: 3 },
  { name: '四分音符', beats: 1 },
  { name: '附点四分音符', beats: 1.5 },
  { name: '八分音符', beats: 0.5 },
  { name: '十六分音符', beats: 0.25 },
]

function beatsLabel(b: number): string {
  if (b === 0.5) return '半拍'
  if (b === 0.25) return '四分之一拍'
  if (b === 0.75) return '四分之三拍'
  if (b === 1.5) return '一拍半'
  if (b % 1 === 0.5) return `${Math.floor(b)} 拍半`
  return `${b} 拍`
}

/** Add up two or three note values. */
function sumItem(rng: Rng): TheoryItem {
  const pool = DURATIONS.filter((d) => d.beats >= 0.5 && d.beats <= 3)
  const parts = Array.from({ length: rng.int(2, 3) }, () => rng.pick(pool))
  const total = parts.reduce((t, d) => t + d.beats, 0)
  const near = [total - 1, total - 0.5, total + 0.5, total + 1].filter((b) => b > 0)
  return {
    topic: 'rhythm',
    prompt: `${parts.map((d) => d.name).join(' + ')}，一共是几拍？`,
    answer: String(total),
    options: opts(rng, String(total), near.map(String), (v) => beatsLabel(Number(v))),
    explanation: `${parts.map((d) => `${d.name}是${beatsLabel(d.beats)}`).join('，')}，加起来是${beatsLabel(total)}。`,
  }
}

/** How much is missing to fill the bar. */
function missingItem(rng: Rng): TheoryItem {
  const meter = rng.pick([
    { sig: '4/4', bar: 4 },
    { sig: '3/4', bar: 3 },
    { sig: '2/4', bar: 2 },
  ])
  const pool = DURATIONS.filter((d) => d.beats >= 0.5 && d.beats < meter.bar)
  const parts = [rng.pick(pool)]
  const second = rng.pick(pool)
  if (parts[0]!.beats + second.beats < meter.bar) parts.push(second)
  const used = parts.reduce((t, d) => t + d.beats, 0)
  const left = meter.bar - used
  return {
    topic: 'rhythm',
    prompt: `一小节 ${meter.sig} 里已经写了${parts.map((d) => d.name).join('和')}，还差几拍才满？`,
    answer: String(left),
    options: opts(rng, String(left), [left - 1, left - 0.5, left + 0.5, left + 1, used].filter((b) => b > 0).map(String), (v) => beatsLabel(Number(v))),
    explanation: `${meter.sig} 每小节 ${meter.bar} 拍，已经用掉${beatsLabel(used)}，所以还差${beatsLabel(left)}。每个小节的时值加起来必须刚好填满。`,
  }
}

function rhythmItem(rng: Rng): TheoryItem {
  const kind = rng.int(0, 5)
  if (kind === 4) return sumItem(rng)
  if (kind === 5) return missingItem(rng)
  if (kind === 0) {
    const d = rng.pick(DURATIONS)
    return {
      topic: 'rhythm',
      prompt: `在 4/4 拍里，一个${d.name}占几拍？`,
      answer: String(d.beats),
      options: opts(
        rng,
        String(d.beats),
        DURATIONS.map((x) => String(x.beats)),
        (v) => beatsLabel(Number(v)),
      ),
      explanation: `4/4 拍以四分音符为一拍，${d.name}等于${beatsLabel(d.beats)}。附点让音符延长一半。`,
    }
  }
  if (kind === 1) {
    const ts = rng.pick([
      { sig: '4/4', beats: 4, unit: '四分音符' },
      { sig: '3/4', beats: 3, unit: '四分音符' },
      { sig: '2/4', beats: 2, unit: '四分音符' },
      { sig: '6/8', beats: 6, unit: '八分音符' },
    ])
    return {
      topic: 'rhythm',
      prompt: `${ts.sig} 拍每小节有几个${ts.unit}？`,
      answer: String(ts.beats),
      options: opts(rng, String(ts.beats), ['2', '3', '4', '6', '8']),
      explanation: `拍号上面的数字是每小节的拍数，下面的数字是以什么音符为一拍。${ts.sig} 就是每小节 ${ts.beats} 个${ts.unit}。`,
    }
  }
  if (kind === 2) {
    const pairs = [
      {
        q: '一个附点四分音符等于几个八分音符？',
        a: '3',
        e: '附点四分 = 四分 + 八分 = 3 个八分音符。',
      },
      { q: '一个二分音符等于几个八分音符？', a: '4', e: '二分音符 = 2 拍 = 4 个八分音符。' },
      { q: '一个四分音符等于几个十六分音符？', a: '4', e: '一拍可以分成 4 个十六分音符。' },
      { q: '一个全音符等于几个四分音符？', a: '4', e: '全音符在 4/4 拍里占满整小节，即 4 拍。' },
      {
        q: '三连音的三个八分音符一共占几拍？',
        a: '1',
        e: '八分三连音把一拍平均分成三份，三个加起来正好一拍。',
      },
    ]
    const p = rng.pick(pairs)
    return {
      topic: 'rhythm',
      prompt: p.q,
      answer: p.a,
      options: opts(rng, p.a, ['1', '2', '3', '4', '6']),
      explanation: p.e,
    }
  }
  return factItem('rhythm', rng, RHYTHM_FACTS)
}

const RHYTHM_FACTS: readonly Fact[] = [
  {
    q: '流行和摇滚里，军鼓通常打在 4/4 拍的哪两拍？',
    a: '2 和 4',
    d: ['1 和 3', '1 和 2', '3 和 4'],
    e: '军鼓落在第 2、4 拍叫“后拍”（backbeat），是流行摇滚律动的核心。',
  },
  {
    q: '“切分”指的是什么？',
    a: '重音落在弱拍或弱位上',
    d: ['音符一个接一个连续不断', '速度越来越快', '所有音都一样长'],
    e: '切分把重音移到本来不强调的位置，制造推动感。',
  },
  {
    q: 'BPM 表示什么？',
    a: '每分钟的拍数',
    d: ['每小节的音符数', '音量大小', '每秒的音符数'],
    e: 'BPM = beats per minute，数字越大速度越快。',
  },
  {
    q: '60 BPM 时，一拍有多长？',
    a: '1 秒',
    d: ['半秒', '2 秒', '60 秒'],
    e: '每分钟 60 拍，正好每秒一拍。120 BPM 就是每拍半秒。',
  },
  {
    q: '120 BPM 时，一小节 4/4 有多长？',
    a: '2 秒',
    d: ['1 秒', '4 秒', '半秒'],
    e: '每拍 0.5 秒，4 拍就是 2 秒。',
  },
  {
    q: '休止符表示什么？',
    a: '这段时间不发声，但拍子继续走',
    d: ['拍子停下来等一等', '这个音弹轻一点', '回到开头重来'],
    e: '休止也有准确的长度。手停下，心里的拍子不能停。',
  },
  {
    q: '数“1 & 2 & 3 & 4 &”时，“&”在哪里？',
    a: '两个拍点的正中间',
    d: ['每小节的开头', '每一拍的正拍上', '两小节之间'],
    e: '“&”就是后半拍，也叫反拍。',
  },
]

// ---------------------------------------------------------------------------

const NATURAL_STEPS: Array<[Letter, Letter, 'whole' | 'half']> = [
  ['C', 'D', 'whole'],
  ['D', 'E', 'whole'],
  ['E', 'F', 'half'],
  ['F', 'G', 'whole'],
  ['G', 'A', 'whole'],
  ['A', 'B', 'whole'],
  ['B', 'C', 'half'],
]

function pitchItem(rng: Rng): TheoryItem {
  const kind = rng.int(0, 2)
  if (kind === 0) {
    const [a, b, step] = rng.pick(NATURAL_STEPS)
    const ans = step === 'whole' ? '全音' : '半音'
    return {
      topic: 'pitch',
      prompt: `${a} 到 ${b} 是全音还是半音？`,
      answer: ans,
      options: [
        { value: '全音', label: '全音' },
        { value: '半音', label: '半音' },
      ],
      explanation: '白键之间只有 E–F 和 B–C 是半音（中间没有黑键），其余相邻白键都是全音。',
    }
  }
  if (kind === 1) {
    const letter = rng.pick(LETTERS)
    const up = rng.chance(0.5)
    const pc = (letterPitchClass(letter) + (up ? 1 : -1) + 12) % 12
    const answer = spelledName(spell(60 + pc, { preferFlats: !up }))
    const alt = spelledName(spell(60 + pc, { preferFlats: up }))
    const distract = [spelledName(spell(60 + ((pc + 1) % 12))), spelledName(spell(60 + ((pc + 11) % 12))), letter]
    const answers = new Set([answer, alt])
    return {
      topic: 'pitch',
      prompt: `${letter} ${up ? '升高' : '降低'}半音是哪个音？`,
      answer,
      options: opts(
        rng,
        answer,
        distract.filter((d) => !answers.has(d)),
      ),
      explanation: answer === alt ? `${letter} ${up ? '升高' : '降低'}半音正好落在白键 ${answer} 上。` : `${letter} ${up ? '升高' : '降低'}半音是 ${answer}（与 ${alt} 是同一个琴键，叫等音）。`,
    }
  }
  return factItem('pitch', rng, PITCH_FACTS)
}

const PITCH_FACTS: readonly Fact[] = [
  {
    q: '一个八度里有几个半音？',
    a: '12',
    d: ['7', '8', '10', '13'],
    e: '一个八度包含 12 个半音，也就是钢琴上连续的 12 个键（白键 + 黑键）。',
  },
  {
    q: '钢琴上一个八度有几个白键？',
    a: '7',
    d: ['5', '8', '12'],
    e: '白键是 C D E F G A B 七个音名。',
  },
  { q: '一个全音等于几个半音？', a: '2', d: ['1', '3', '4'], e: '全音 = 2 个半音。' },
  {
    q: '吉他同一根弦上，往高一品是升高多少？',
    a: '半音',
    d: ['全音', '小三度', '一个八度'],
    e: '相邻两品差一个半音，隔一品（两品距离）是全音。',
  },
  {
    q: 'C♯ 和 D♭ 是什么关系？',
    a: '同一个高度，写法不同（等音）',
    d: ['相差半音', '相差全音', '相差八度'],
    e: '在钢琴和吉他上，它们是同一个键、同一品。写哪个名字取决于所在的调。',
  },
  {
    q: '还原号 ♮ 的作用是？',
    a: '取消前面的升号或降号',
    d: ['升高半音', '降低半音', '升高八度'],
    e: '还原号让这个音回到没有升降的样子。',
  },
  {
    q: '写在音符前面的升降号，管到哪里？',
    a: '这一小节结束',
    d: ['只管这一个音符', '整首歌', '下一个休止符'],
    e: '临时升降号只在本小节里、对同一高度的音有效；写在谱号后面的调号才管整首歌。',
  },
  {
    q: '高音谱号的第二线是哪个音？',
    a: 'G',
    d: ['E', 'F', 'B'],
    e: '高音谱号的圈绕着第二线，标出 G4。',
  },
  {
    q: '低音谱号的第四线是哪个音？',
    a: 'F',
    d: ['G', 'D', 'A'],
    e: '低音谱号的两个点夹着第四线，标出 F3。',
  },
]

// ---------------------------------------------------------------------------

/** Major keys up to 4 accidentals: tonic MIDI near C4. */
const MAJOR_KEYS = [60, 67, 62, 69, 64, 65, 70, 63, 68]

function keyLabel(tonic: number, minor = false): string {
  return `${spelledName(spell(tonic, { keyTonic: minor ? tonic + 3 : tonic }))} ${minor ? '小调' : '大调'}`
}

function sigLabel(n: number): string {
  if (n === 0) return '没有升降号'
  return n > 0 ? `${n} 个升号` : `${-n} 个降号`
}

const MAJOR_FACTS: readonly Fact[] = [
  {
    q: '大调音阶相邻两音的距离依次是？',
    a: '全 全 半 全 全 全 半',
    d: ['全 半 全 全 半 全 全', '全 全 全 半 全 全 半', '半 全 全 全 半 全 全'],
    e: '两个半音在 3–4 级和 7–8 级之间。',
  },
  {
    q: '大调音阶里，半音出现在哪两处？',
    a: '3–4 级和 7–8 级',
    d: ['2–3 级和 6–7 级', '1–2 级和 5–6 级', '4–5 级和 7–8 级'],
    e: '在 C 大调里就是 E–F 和 B–C。',
  },
  {
    q: '大调的第 7 级为什么叫“导音”？',
    a: '离主音只差半音，很想往上走到主音',
    d: ['它是音阶里最低的音', '它和主音是同一个音', '它总是最长的音'],
    e: '半音的距离让耳朵强烈期待它走到主音，这是“回家”感的来源之一。',
  },
  {
    q: '调号里升号出现的先后顺序，前三个是？',
    a: 'F C G',
    d: ['C G D', 'B E A', 'G D A'],
    e: '升号顺序是 F C G D A E B，每次往上纯五度。降号正好倒过来：B E A D G C F。',
  },
  {
    q: '调号里降号出现的先后顺序，前三个是？',
    a: 'B E A',
    d: ['F C G', 'E A D', 'A B C'],
    e: '降号顺序 B E A D G C F，是升号顺序的倒序。',
  },
  {
    q: '五度圈上相邻的两个大调，音阶里有几个音不同？',
    a: '1 个',
    d: ['2 个', '4 个', '全部不同'],
    e: '比如 C 大调和 G 大调只差 F 和 F♯，所以在它们之间转调很自然。',
  },
]

function majorItem(rng: Rng): TheoryItem {
  const tonic = rng.pick(MAJOR_KEYS)
  const sig = majorKeySignature(tonic % 12)
  const kind = rng.int(0, 3)
  if (kind === 3) return factItem('major', rng, MAJOR_FACTS)
  if (kind === 0) {
    return {
      topic: 'major',
      prompt: `${keyLabel(tonic)}的调号是？`,
      answer: String(sig),
      options: opts(rng, String(sig), ['0', '1', '2', '3', '4', '-1', '-2', '-3', '-4'], (v) => sigLabel(Number(v))),
      explanation: `沿五度圈：C 大调没有升降号，每往上一个纯五度多一个升号（G D A E…），每往下一个纯五度多一个降号（F B♭ E♭ A♭…）。${keyLabel(tonic)}是${sigLabel(sig)}。`,
    }
  }
  if (kind === 1) {
    const degree = rng.int(2, 7)
    const notes = scaleNotes(tonic, 'major', false)
    const target = spelledName(spell(notes[degree - 1]!, { keyTonic: tonic }))
    const others = notes.map((n) => spelledName(spell(n, { keyTonic: tonic })))
    return {
      topic: 'major',
      prompt: `${keyLabel(tonic)}的第 ${degree} 级是什么音？`,
      answer: target,
      options: opts(rng, target, others, pretty),
      explanation: `大调音阶的结构是 全 全 半 全 全 全 半。${keyLabel(tonic)}：${others.map(pretty).join(' ')}，第 ${degree} 级是 ${pretty(target)}。`,
      staff: { clef: 'treble', notes: notes.map((n) => spell(n, { keyTonic: tonic })) },
    }
  }
  const answerKey = keyLabel(tonic)
  return {
    topic: 'major',
    prompt: `哪个大调有${sigLabel(sig)}？`,
    answer: answerKey,
    options: opts(
      rng,
      answerKey,
      MAJOR_KEYS.map((k) => keyLabel(k)),
      pretty,
    ),
    explanation: `${sigLabel(sig)}对应${answerKey}。记忆诀窍：升号调的主音是最后一个升号往上半音；降号调的主音是倒数第二个降号。`,
  }
}

// ---------------------------------------------------------------------------

const QUALITY_BY: Record<number, Record<number, string>> = {
  // letter steps → semitones → name
  0: { 0: '纯一度' },
  1: { 1: '小二度', 2: '大二度' },
  2: { 3: '小三度', 4: '大三度' },
  3: { 5: '纯四度', 6: '增四度' },
  4: { 6: '减五度', 7: '纯五度' },
  5: { 8: '小六度', 9: '大六度' },
  6: { 10: '小七度', 11: '大七度' },
  7: { 12: '纯八度' },
}

export function intervalNameFromSpelling(a: SpelledNote, b: SpelledNote): string | null {
  const steps = b.octave * 7 + LETTERS.indexOf(b.letter) - (a.octave * 7 + LETTERS.indexOf(a.letter))
  const semis = b.midi - a.midi
  return QUALITY_BY[steps]?.[semis] ?? null
}

const INVERSIONS: ReadonlyArray<[string, string]> = [
  ['小二度', '大七度'],
  ['大二度', '小七度'],
  ['小三度', '大六度'],
  ['大三度', '小六度'],
  ['纯四度', '纯五度'],
  ['增四度', '减五度'],
]

function intervalItem(rng: Rng): TheoryItem {
  if (rng.chance(0.25)) {
    const pair = rng.pick(INVERSIONS)
    const [from, to] = rng.chance(0.5) ? pair : [pair[1], pair[0]]
    return {
      topic: 'interval',
      prompt: `${from}转位（把低音移高八度）以后是什么音程？`,
      answer: to,
      options: opts(rng, to, INVERSIONS.flat()),
      explanation: `转位的两条规律：度数相加等于 9；大变小、小变大、增变减、减变增，纯还是纯。所以${from}变成${to}。`,
    }
  }
  for (let attempt = 0; attempt < 20; attempt++) {
    const aLetter = rng.pick(LETTERS)
    const steps = rng.int(1, 7)
    const aIdx = LETTERS.indexOf(aLetter)
    const bLetter = LETTERS[(aIdx + steps) % 7]!
    const bOct = 4 + Math.floor((aIdx + steps) / 7)
    const accB: Accidental = rng.chance(0.25) ? rng.pick(['#', 'b'] as Accidental[]) : ''
    const a: SpelledNote = {
      letter: aLetter,
      accidental: '',
      octave: 4,
      midi: 60 + letterPitchClass(aLetter),
    }
    const bMidi = (bOct + 1) * 12 + letterPitchClass(bLetter) + (accB === '#' ? 1 : accB === 'b' ? -1 : 0)
    const b: SpelledNote = { letter: bLetter, accidental: accB, octave: bOct, midi: bMidi }
    const name = intervalNameFromSpelling(a, b)
    if (!name) continue
    const all = Object.values(QUALITY_BY).flatMap((x) => Object.values(x))
    return {
      topic: 'interval',
      prompt: `${spelledName(a)} 到上方的 ${spelledName(b)} 是什么音程？`,
      answer: name,
      options: opts(rng, name, all),
      explanation: `先数音名得到“度数”（${spelledName(a)} 到 ${b.letter} 共 ${steps + 1} 度），再数半音得到“性质”（${b.midi - a.midi} 个半音），所以是${name}。`,
      staff: { clef: 'treble', notes: [a, b] },
    }
  }
  return majorItem(rng)
}

// ---------------------------------------------------------------------------

const MINOR_FACTS: readonly Fact[] = [
  {
    q: '自然小调音阶相邻两音的距离依次是？',
    a: '全 半 全 全 半 全 全',
    d: ['全 全 半 全 全 全 半', '半 全 全 全 半 全 全', '全 半 全 全 全 半 全'],
    e: '半音在 2–3 级和 5–6 级之间。',
  },
  {
    q: '和声小调比自然小调改了哪一级？',
    a: '升高第 7 级',
    d: ['升高第 6 级', '降低第 2 级', '升高第 3 级'],
    e: '第 7 级升高后离主音只差半音，变成导音，V 级和弦也因此变成大三和弦。',
  },
  {
    q: 'C 大调和 C 小调是什么关系？',
    a: '同主音大小调（主音相同，音不同）',
    d: ['关系大小调（音相同，主音不同）', '同一个调的两种写法', '相差一个八度'],
    e: '同主音看“家”是不是同一个音；关系调看用的是不是同一组音。C 大调的关系小调是 A 小调。',
  },
  {
    q: '旋律小调上行时，比自然小调升高了哪两级？',
    a: '第 6 级和第 7 级',
    d: ['第 3 级和第 7 级', '第 2 级和第 6 级', '第 4 级和第 5 级'],
    e: '升高第 7 级得到导音，再升高第 6 级避免两者之间出现增二度，唱起来更顺。',
  },
  {
    q: '大调和小调听感差别最大的一级是？',
    a: '第 3 级',
    d: ['第 1 级', '第 4 级', '第 5 级'],
    e: '大三度明亮，小三度偏暗。第 1、4、5 级在两种调里是一样的。',
  },
]

function minorItem(rng: Rng): TheoryItem {
  const majorTonic = rng.pick(MAJOR_KEYS)
  const minorTonic = majorTonic - 3
  const kind = rng.int(0, 3)
  if (kind === 3) return factItem('minor', rng, MINOR_FACTS)
  if (kind === 0) {
    const ans = keyLabel(majorTonic)
    return {
      topic: 'minor',
      prompt: `${keyLabel(minorTonic, true)}的关系大调是？`,
      answer: ans,
      options: opts(
        rng,
        ans,
        MAJOR_KEYS.map((k) => keyLabel(k)),
        pretty,
      ),
      explanation: `关系大小调共用同一个调号。小调主音往上小三度就是关系大调的主音。`,
    }
  }
  if (kind === 1) {
    const ans = keyLabel(minorTonic, true)
    return {
      topic: 'minor',
      prompt: `${keyLabel(majorTonic)}的关系小调是？`,
      answer: ans,
      options: opts(
        rng,
        ans,
        MAJOR_KEYS.map((k) => keyLabel(k - 3, true)),
        pretty,
      ),
      explanation: `大调主音往下小三度（也就是大调的第 6 级）就是关系小调的主音。`,
    }
  }
  const sig = majorKeySignature(majorTonic % 12)
  return {
    topic: 'minor',
    prompt: `${keyLabel(minorTonic, true)}的调号是？`,
    answer: String(sig),
    options: opts(rng, String(sig), ['0', '1', '2', '3', '4', '-1', '-2', '-3', '-4'], (v) => sigLabel(Number(v))),
    explanation: `${keyLabel(minorTonic, true)}与${keyLabel(majorTonic)}是关系调，调号相同：${sigLabel(sig)}。`,
  }
}

// ---------------------------------------------------------------------------

const METER_FACTS: readonly Fact[] = [
  {
    q: '每小节“强 弱 弱”循环，最可能是什么拍号？',
    a: '3/4',
    d: ['4/4', '2/4', '6/8'],
    e: '三拍一组、第一拍最强，就是 3/4，也叫华尔兹的拍子。',
  },
  {
    q: '每小节“强 弱 次强 弱”循环，是什么拍号？',
    a: '4/4',
    d: ['3/4', '2/4', '6/8'],
    e: '4/4 的第 3 拍是次强拍，比第 1 拍轻一点。',
  },
  {
    q: '6/8 拍里，身体通常跟着几个大拍晃？',
    a: '2 个',
    d: ['3 个', '6 个', '4 个'],
    e: '6 个八分音符分成 3 + 3 两组，每组是一个大拍（附点四分音符）。',
  },
  {
    q: '3/4 和 6/8 每小节都等于 6 个八分音符，区别在哪里？',
    a: '分组不同：3/4 是 2+2+2，6/8 是 3+3',
    d: ['6/8 一定更快', '3/4 不能用八分音符', '没有区别，写法而已'],
    e: '同样多的音，重音放的位置不同，律动就完全不同。',
  },
  {
    q: '拍号下面的数字 8 表示什么？',
    a: '以八分音符为单位来数',
    d: ['每小节 8 拍', '速度是 8', '重复 8 次'],
    e: '上面的数字说有几个，下面的数字说是哪种音符。',
  },
  {
    q: '连音线（把两个同高的音连起来）的意思是？',
    a: '只弹第一个，声音延续到两个加起来的长度',
    d: ['两个音都要弹，但要连贯', '两个音同时弹', '第二个音弹轻一点'],
    e: '同高的叫连音线（tie），时值相加。不同高的弧线叫圆滑线（slur），意思是弹得连贯。',
  },
  {
    q: '一个二分音符用连音线连到一个八分音符，一共多长？',
    a: '2 拍半',
    d: ['2 拍', '3 拍', '1 拍半'],
    e: '2 + 0.5 = 2.5 拍。连音线能写出单个音符写不出来的长度，也能跨过小节线。',
  },
  {
    q: '谱面上的 p 和 f 表示什么？',
    a: '弱和强',
    d: ['慢和快', '低和高', '短和长'],
    e: 'p 是 piano（弱），f 是 forte（强）。mp、mf 是中弱、中强，pp、ff 更弱、更强。',
  },
  {
    q: '渐强记号（开口向右的“＜”）的意思是？',
    a: '声音逐渐变大',
    d: ['速度逐渐变快', '音高逐渐升高', '声音逐渐变小'],
    e: '开口越来越大，声音也越来越大；反过来“＞”是渐弱。',
  },
  {
    q: '音符上面或下面有一个小圆点（顿音），应该怎么弹？',
    a: '弹得短促、断开',
    d: ['延长一半', '弹得更响', '重复一次'],
    e: '在音符右边的点是附点（延长一半），在头上或脚下的点是顿音 staccato（弹短）。',
  },
  {
    q: '“‖: … :‖”这对记号表示什么？',
    a: '中间的部分重复一遍',
    d: ['中间的部分跳过', '中间的部分弹轻', '乐曲结束'],
    e: '反复记号。只有右边一个时，回到最开头。',
  },
  {
    q: 'D.C. al Fine 是什么意思？',
    a: '回到开头，弹到 Fine 结束',
    d: ['回到 “S”形记号（segno），弹到结尾', '跳到尾奏', '逐渐变慢到结束'],
    e: 'D.C. 是 da capo（从头），D.S. 是 dal segno（从 “S”形记号（segno））。Fine 是结束的地方。',
  },
  {
    q: '两个八分音符弹成“长–短”的摇摆感觉，叫什么？',
    a: 'Shuffle（摇摆）',
    d: ['Staccato', 'Backbeat', 'Rubato'],
    e: '一拍分成三份，前一个音占两份、后一个占一份。布鲁斯和爵士里到处都是。',
  },
  {
    q: '一拍里平均放三个音，叫什么？',
    a: '三连音',
    d: ['附点', '切分', '三和弦'],
    e: '三连音把一拍均分成三份，记谱时上面写一个 3。',
  },
]

// ---------------------------------------------------------------------------
// Chords
// ---------------------------------------------------------------------------

/** The note `steps` letters and `semis` semitones above a root, spelled with the right letter. */
export function noteAbove(root: string, steps: number, semis: number): string {
  const letter = root[0] as Letter
  const acc = root.includes('♯') ? 1 : root.includes('♭') ? -1 : 0
  const idx = LETTERS.indexOf(letter) + steps
  const target = LETTERS[idx % 7]!
  const natural = letterPitchClass(target) + 12 * Math.floor(idx / 7) - (letterPitchClass(letter) + acc)
  const diff = semis - natural
  return `${target}${diff > 0 ? '♯'.repeat(diff) : '♭'.repeat(-diff)}`
}

const TRIADS = [
  { suffix: '', name: '大三和弦', third: 4, fifth: 7, build: '大三度 + 小三度' },
  { suffix: 'm', name: '小三和弦', third: 3, fifth: 7, build: '小三度 + 大三度' },
  { suffix: 'dim', name: '减三和弦', third: 3, fifth: 6, build: '小三度 + 小三度' },
  { suffix: 'aug', name: '增三和弦', third: 4, fifth: 8, build: '大三度 + 大三度' },
] as const

const TRIAD_ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B♭', 'E♭']

function triadItem(rng: Rng): TheoryItem {
  const root = rng.pick(TRIAD_ROOTS)
  // Mostly major and minor: that is what songs are made of.
  const t = rng.chance(0.75) ? TRIADS[rng.int(0, 1)]! : TRIADS[rng.int(2, 3)]!
  const spellTriad = (r: string, x: (typeof TRIADS)[number]) => [r, noteAbove(r, 2, x.third), noteAbove(r, 4, x.fifth)]
  const notes = spellTriad(root, t)
  const kind = rng.int(0, 3)
  if (kind === 0) {
    return {
      topic: 'triad',
      prompt: `${root}${t.suffix}（${t.name}）由哪三个音组成？`,
      answer: notes.join(' '),
      options: opts(
        rng,
        notes.join(' '),
        TRIADS.map((x) => spellTriad(root, x).join(' ')),
      ),
      explanation: `${t.name} = ${t.build}。从 ${root} 往上数：${notes.join(' – ')}。三个音名总是隔一个取一个。`,
    }
  }
  if (kind === 1) {
    return {
      topic: 'triad',
      prompt: `${notes.join(' – ')} 是什么和弦？`,
      answer: `${root}${t.suffix}`,
      options: opts(
        rng,
        `${root}${t.suffix}`,
        TRIADS.map((x) => `${root}${x.suffix}`),
      ),
      explanation: `根音到三音是 ${t.third} 个半音，根音到五音是 ${t.fifth} 个半音，所以是 ${t.name}。`,
    }
  }
  if (kind === 2) {
    const major = TRIADS[0]!
    const third = noteAbove(root, 2, major.third)
    return {
      topic: 'triad',
      prompt: `把 ${root} 大三和弦变成小三和弦，要改哪个音？`,
      answer: `${third} 降半音`,
      options: opts(rng, `${third} 降半音`, [`${root} 降半音`, `${noteAbove(root, 4, 7)} 降半音`, `${third} 升半音`]),
      explanation: `大三和弦和小三和弦只差三音：${third} 降半音变成 ${noteAbove(root, 2, 3)}，根音和五音不动。`,
    }
  }
  return factItem('triad', rng, TRIAD_FACTS)
}

const TRIAD_FACTS: readonly Fact[] = [
  {
    q: '强力和弦（C5）缺了哪个音，所以不分大小？',
    a: '三音',
    d: ['根音', '五音', '七音'],
    e: '三音决定大小。强力和弦只有根音和五音。',
  },
  {
    q: '挂四和弦（sus4）把三音换成了什么？',
    a: '纯四度',
    d: ['大二度', '小七度', '减五度'],
    e: '四度悬在三音上方半音，常常往下落回三音。',
  },
  {
    q: '和弦记号 C/E 是什么意思？',
    a: 'C 和弦，最低音是 E',
    d: ['C 和弦或者 E 和弦', '先弹 C 再弹 E 和弦', 'E 和弦，最低音是 C'],
    e: '斜线右边是低音。C/E 就是 C 大三和弦的第一转位。',
  },
  {
    q: '三和弦的五音在最低时，叫什么？',
    a: '第二转位',
    d: ['原位', '第一转位', '第三转位'],
    e: '根音最低是原位，三音最低是第一转位，五音最低是第二转位。',
  },
  {
    q: 'Cadd9 比 C 多了哪个音？',
    a: 'D',
    d: ['B', 'B♭', 'F'],
    e: '九度就是高八度的二度。add9 不含七音，C9 才含有 ♭7。',
  },
]

// ---------------------------------------------------------------------------

const ROMAN_NAMES = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'] as const
const ROMAN_KEYS = [
  { key: 'C', chords: ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'] },
  { key: 'G', chords: ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯dim'] },
  { key: 'D', chords: ['D', 'Em', 'F♯m', 'G', 'A', 'Bm', 'C♯dim'] },
  { key: 'A', chords: ['A', 'Bm', 'C♯m', 'D', 'E', 'F♯m', 'G♯dim'] },
  { key: 'E', chords: ['E', 'F♯m', 'G♯m', 'A', 'B', 'C♯m', 'D♯dim'] },
  { key: 'F', chords: ['F', 'Gm', 'Am', 'B♭', 'C', 'Dm', 'Edim'] },
  { key: 'B♭', chords: ['B♭', 'Cm', 'Dm', 'E♭', 'F', 'Gm', 'Adim'] },
] as const

function romanItem(rng: Rng): TheoryItem {
  const k = rng.pick(ROMAN_KEYS)
  const i = rng.int(1, 5)
  const kind = rng.int(0, 3)
  if (kind === 0) {
    return {
      topic: 'roman',
      prompt: `${k.key} 大调的 ${ROMAN_NAMES[i]} 级和弦是？`,
      answer: k.chords[i]!,
      options: opts(rng, k.chords[i]!, k.chords.slice(0, 6)),
      explanation: `${k.key} 大调的顺阶和弦：${k.chords.join(' · ')}。第 ${i + 1} 个就是 ${ROMAN_NAMES[i]}。`,
    }
  }
  if (kind === 1) {
    return {
      topic: 'roman',
      prompt: `在 ${k.key} 大调里，${k.chords[i]} 是第几级？`,
      answer: ROMAN_NAMES[i]!,
      options: opts(rng, ROMAN_NAMES[i]!, ROMAN_NAMES.slice(0, 6)),
      explanation: `从 ${k.key} 数起，${k.chords[i]} 的根音是第 ${i + 1} 级。大写表示大三和弦，小写表示小三和弦。`,
    }
  }
  if (kind === 2) {
    const other = rng.pick(ROMAN_KEYS.filter((x) => x.key !== k.key))
    const prog = rng.pick([
      [0, 4, 5, 3],
      [5, 3, 0, 4],
      [0, 5, 3, 4],
      [1, 4, 0, 0],
      [0, 3, 4, 3],
    ])
    const inKey = (x: (typeof ROMAN_KEYS)[number], p: number[]) => p.map((d) => x.chords[d]!).join(' – ')
    const answer = inKey(other, prog)
    return {
      topic: 'roman',
      prompt: `${k.key} 大调的 ${inKey(k, prog)}，移到 ${other.key} 大调是？`,
      answer,
      options: opts(
        rng,
        answer,
        [
          [0, 3, 5, 4],
          [5, 4, 0, 3],
          [0, 4, 3, 5],
          [1, 3, 0, 4],
        ].map((p) => inKey(other, p)),
      ),
      explanation: `先换成级数：${prog.map((d) => ROMAN_NAMES[d]).join(' – ')}，再在 ${other.key} 大调里按级数写出来：${answer}。`,
    }
  }
  return factItem('roman', rng, ROMAN_FACTS)
}

const ROMAN_FACTS: readonly Fact[] = [
  {
    q: '大调里哪三级是大三和弦？',
    a: 'I、IV、V',
    d: ['I、ii、iii', 'ii、iii、vi', 'I、V、vi'],
    e: 'I、IV、V 是大三，ii、iii、vi 是小三，vii° 是减三。',
  },
  {
    q: '哪个和弦最想回到 I？',
    a: 'V',
    d: ['vi', 'iii', 'IV'],
    e: 'V 里有导音（第 7 级），离主音只差半音，这是“属功能”。',
  },
  {
    q: 'vi 能替代 I，是因为什么？',
    a: '两个和弦有两个相同的音',
    d: ['它们的根音相同', '它们都是大三和弦', '它们的低音相同'],
    e: 'C 大调里 C = C E G，Am = A C E，共有 C 和 E，所以功能相近。',
  },
  {
    q: 'ii 和哪个和弦功能最接近？',
    a: 'IV',
    d: ['I', 'V', 'iii'],
    e: 'Dm = D F A，F = F A C，共有 F 和 A，都是下属功能。',
  },
]

// ---------------------------------------------------------------------------

const SEVENTHS = [
  { suffix: 'maj7', name: '大七和弦', third: 4, fifth: 7, seventh: 11, build: '大三和弦 + 大七度' },
  { suffix: '7', name: '属七和弦', third: 4, fifth: 7, seventh: 10, build: '大三和弦 + 小七度' },
  { suffix: 'm7', name: '小七和弦', third: 3, fifth: 7, seventh: 10, build: '小三和弦 + 小七度' },
  {
    suffix: 'm7♭5',
    name: '半减七和弦',
    third: 3,
    fifth: 6,
    seventh: 10,
    build: '减三和弦 + 小七度',
  },
] as const

function seventhItem(rng: Rng): TheoryItem {
  const root = rng.pick(['C', 'D', 'E', 'F', 'G', 'A', 'B♭'])
  const t = rng.pick(SEVENTHS)
  const notesOf = (x: (typeof SEVENTHS)[number]) => [root, noteAbove(root, 2, x.third), noteAbove(root, 4, x.fifth), noteAbove(root, 6, x.seventh)]
  const kind = rng.int(0, 3)
  if (kind === 0) {
    const answer = notesOf(t).join(' ')
    return {
      topic: 'seventh',
      prompt: `${root}${t.suffix} 由哪四个音组成？`,
      answer,
      options: opts(
        rng,
        answer,
        SEVENTHS.map((x) => notesOf(x).join(' ')),
      ),
      explanation: `${t.name} = ${t.build}：${notesOf(t).join(' – ')}。`,
    }
  }
  if (kind === 1) {
    return {
      topic: 'seventh',
      prompt: `${notesOf(t).join(' – ')} 应该怎么写和弦记号？`,
      answer: `${root}${t.suffix}`,
      options: opts(
        rng,
        `${root}${t.suffix}`,
        SEVENTHS.map((x) => `${root}${x.suffix}`),
      ),
      explanation: `先看三和弦的性质，再看七音：${t.build}，写作 ${root}${t.suffix}。`,
    }
  }
  if (kind === 2) {
    const k = rng.pick(ROMAN_KEYS)
    const i = rng.pick([0, 1, 3, 4, 5])
    const suffix = i === 0 || i === 3 ? 'maj7' : i === 4 ? '7' : '7'
    const chord = `${k.chords[i]}${suffix}`
    const base = k.chords[i]!.replace('m', '')
    return {
      topic: 'seventh',
      prompt: `${k.key} 大调的 ${ROMAN_NAMES[i]} 级，顺着音阶叠出来的七和弦是？`,
      answer: chord,
      options: opts(rng, chord, [`${base}maj7`, `${base}7`, `${base}m7`, `${base}m7♭5`]),
      explanation: `大调里 I、IV 是大七，ii、iii、vi 是小七，只有 V 是属七，vii 是半减七。`,
    }
  }
  return factItem('seventh', rng, SEVENTH_FACTS)
}

const SEVENTH_FACTS: readonly Fact[] = [
  {
    q: 'C7 和 Cmaj7 差在哪里？',
    a: '七音：B♭ 和 B',
    d: ['三音：E♭ 和 E', '五音：G♭ 和 G', '没有区别'],
    e: '只写“7”是小七度（属七），写“maj7”才是大七度。',
  },
  {
    q: '属七和弦里，哪两个音之间是最紧张的三全音？',
    a: '三音和七音',
    d: ['根音和五音', '根音和三音', '五音和七音'],
    e: 'G7 里是 B 和 F。B 往上到 C，F 往下到 E，正好解决到 C 和弦。',
  },
  {
    q: '大调里只有哪一级天然是属七和弦？',
    a: 'V',
    d: ['I', 'IV', 'ii'],
    e: '所以一听到属七和弦，耳朵就会猜“接下来往上四度回家”。',
  },
  {
    q: 'C9 和 Cadd9 的区别是？',
    a: 'C9 含有小七度，Cadd9 没有',
    d: ['C9 没有三音', '两个完全一样', 'Cadd9 没有五音'],
    e: '写数字 9、11、13 时默认带着小七度；写 add 才是单独加一个音。',
  },
]

// ---------------------------------------------------------------------------

const CADENCES = [
  { name: '正格终止', to: 'V → I', feel: '最强的句号' },
  { name: '变格终止', to: 'IV → I', feel: '温和的句号' },
  { name: '半终止', to: '停在 V', feel: '逗号或问号，话没说完' },
  { name: '阻碍终止', to: 'V → vi', feel: '以为要回家，结果拐了弯' },
] as const

function cadenceItem(rng: Rng): TheoryItem {
  const c = rng.pick(CADENCES)
  const kind = rng.int(0, 2)
  if (kind === 0)
    return {
      topic: 'cadence',
      prompt: `乐句结尾是 ${c.to}，叫什么终止？`,
      answer: c.name,
      options: opts(
        rng,
        c.name,
        CADENCES.map((x) => x.name),
      ),
      explanation: `${c.to} 是${c.name}：${c.feel}。`,
    }
  if (kind === 1)
    return {
      topic: 'cadence',
      prompt: `想要“${c.feel}”的效果，用哪种结尾？`,
      answer: c.to,
      options: opts(
        rng,
        c.to,
        CADENCES.map((x) => x.to),
      ),
      explanation: `${c.name}（${c.to}）：${c.feel}。`,
    }
  const k = rng.pick(ROMAN_KEYS)
  const chords = (name: string) => (name === '正格终止' ? [4, 0] : name === '变格终止' ? [3, 0] : name === '阻碍终止' ? [4, 5] : [0, 4]).map((d) => k.chords[d]!).join(' → ')
  return {
    topic: 'cadence',
    prompt: `${k.key} 大调里，哪一个是${c.name}？`,
    answer: chords(c.name),
    options: opts(
      rng,
      chords(c.name),
      CADENCES.map((x) => chords(x.name)),
    ),
    explanation: `${c.name}是 ${c.to}，在 ${k.key} 大调里就是 ${chords(c.name)}。`,
  }
}

// ---------------------------------------------------------------------------

const MODE_FACTS: readonly Fact[] = [
  {
    q: '多利亚调式和自然小调差在哪一级？',
    a: '第 6 级升高半音',
    d: ['第 7 级升高半音', '第 2 级降低半音', '第 3 级升高半音'],
    e: '多利亚的大六度让小调多了一点明朗，所以 i – IV 是它的招牌。',
  },
  {
    q: '混合利底亚调式和大调差在哪一级？',
    a: '第 7 级降低半音',
    d: ['第 4 级升高半音', '第 3 级降低半音', '第 6 级降低半音'],
    e: '♭7 带来 ♭VII 和弦，I – ♭VII – IV 就是这个味道。',
  },
  {
    q: '利底亚调式和大调差在哪一级？',
    a: '第 4 级升高半音',
    d: ['第 7 级降低半音', '第 2 级降低半音', '第 6 级降低半音'],
    e: '♯4 听起来漂浮、梦幻，电影配乐很爱用。',
  },
  {
    q: '弗里几亚调式和自然小调差在哪一级？',
    a: '第 2 级降低半音',
    d: ['第 6 级升高半音', '第 7 级升高半音', '第 5 级降低半音'],
    e: '♭2 紧贴着主音，带来暗沉的西班牙味道，金属乐也常用。',
  },
  {
    q: '只弹白键，从 D 弹到 D，是什么调式？',
    a: '多利亚',
    d: ['混合利底亚', '利底亚', '弗里几亚'],
    e: '白键从 C 到 B 起步依次是：大调、多利亚、弗里几亚、利底亚、混合利底亚、自然小调、洛克里亚。',
  },
  {
    q: '只弹白键，从 G 弹到 G，是什么调式？',
    a: '混合利底亚',
    d: ['多利亚', '利底亚', '自然小调'],
    e: 'G 到 G 的白键里第 7 级是 F，比 G 大调的 F♯ 低半音。',
  },
  {
    q: '只弹白键，从 F 弹到 F，是什么调式？',
    a: '利底亚',
    d: ['多利亚', '混合利底亚', '弗里几亚'],
    e: 'F 到 F 的白键里第 4 级是 B，比 F 大调的 B♭ 高半音。',
  },
  {
    q: 'Dm – G 两个和弦来回循环，一直以 D 为家，是什么调式的味道？',
    a: 'D 多利亚',
    d: ['D 自然小调', 'G 大调', 'D 弗里几亚'],
    e: 'G 和弦里的 B 是 D 的大六度，正是多利亚的特征音。自然小调里这里会是 Gm。',
  },
]

const SECONDARY = [
  { to: 'V', in: 'G', chord: 'D7', note: 'F♯' },
  { to: 'vi', in: 'Am', chord: 'E7', note: 'G♯' },
  { to: 'IV', in: 'F', chord: 'C7', note: 'B♭' },
  { to: 'ii', in: 'Dm', chord: 'A7', note: 'C♯' },
] as const

function chromaticItem(rng: Rng): TheoryItem {
  const kind = rng.int(0, 2)
  if (kind === 0) {
    const s = rng.pick(SECONDARY)
    return {
      topic: 'chromatic',
      prompt: `C 大调里，想推向 ${s.in}（${s.to} 级），它的副属和弦是？`,
      answer: s.chord,
      options: opts(
        rng,
        s.chord,
        SECONDARY.map((x) => x.chord),
      ),
      explanation: `从目标和弦的根音往上数纯五度，搭一个属七：${s.chord} → ${s.in}。里面的 ${s.note} 是调外音，像临时的导向。`,
    }
  }
  if (kind === 1) {
    const s = rng.pick(SECONDARY)
    return {
      topic: 'chromatic',
      prompt: `C 大调的歌里出现了 ${s.chord}，接下来最可能去哪个和弦？`,
      answer: s.in,
      options: opts(
        rng,
        s.in,
        SECONDARY.map((x) => x.in),
      ),
      explanation: `属七和弦最爱往下五度（往上四度）走：${s.chord} → ${s.in}，也就是 ${s.to} 级。`,
    }
  }
  return factItem('chromatic', rng, CHROMATIC_FACTS)
}

const CHROMATIC_FACTS: readonly Fact[] = [
  {
    q: 'C 大调里的 ♭VII 是哪个和弦？',
    a: 'B♭',
    d: ['Bdim', 'B', 'A♭'],
    e: '从同主音的 C 小调借来，根音比调内的 B 低半音。',
  },
  {
    q: 'C 大调里的 ♭VI 是哪个和弦？',
    a: 'A♭',
    d: ['Am', 'B♭', 'E♭'],
    e: 'C 小调的 VI 级：A♭ – C – E♭。',
  },
  {
    q: 'C 大调里的小 iv 是哪个和弦？',
    a: 'Fm',
    d: ['F', 'Gm', 'Dm'],
    e: '把 F 和弦的 A 降成 A♭，那半音的下行就是“叹息”。',
  },
  {
    q: '借用和弦是从哪里借来的？',
    a: '同主音的小调（比如 C 小调）',
    d: ['关系小调（比如 A 小调）', '高五度的大调', '任意一个调'],
    e: '关系小调的音和大调一样，没什么可借。同主音小调才有新的音。',
  },
  {
    q: '转调和副属和弦的区别是？',
    a: '转调换了新的“家”并停在那里，副属只是临时借力',
    d: ['两者完全一样', '副属会改变调号', '转调只能升高半音'],
    e: '副属和弦走完就回到原调；转调之后，新的主音会被终止式确认。',
  },
  {
    q: '从 C 大调转到 G 大调，哪个和弦可以当“共同和弦”？',
    a: 'Am（C 的 vi，G 的 ii）',
    d: ['F（C 的 IV）', 'Dm（C 的 ii）', 'B♭（借用和弦）'],
    e: '两个调都有的和弦最适合当桥：C、Em、G、Am 都在 G 大调里；F 和 Dm 含有 F，不在 G 大调里。',
  },
]

// ---------------------------------------------------------------------------

export function generateTheoryItem(topic: TheoryTopic, rng: Rng): TheoryItem {
  switch (topic) {
    case 'rhythm':
      return rhythmItem(rng)
    case 'meter':
      return factItem('meter', rng, METER_FACTS)
    case 'pitch':
      return pitchItem(rng)
    case 'major':
      return majorItem(rng)
    case 'interval':
      return intervalItem(rng)
    case 'minor':
      return minorItem(rng)
    case 'triad':
      return triadItem(rng)
    case 'roman':
      return romanItem(rng)
    case 'seventh':
      return seventhItem(rng)
    case 'cadence':
      return cadenceItem(rng)
    case 'mode':
      return factItem('mode', rng, MODE_FACTS)
    case 'chromatic':
      return chromaticItem(rng)
  }
}
