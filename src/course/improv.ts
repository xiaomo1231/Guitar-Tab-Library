import { midiToName } from '@/music/pitch'
import { BASS_STANDARD, GUITAR_STANDARD } from '@/music/fretboard'
export interface ImprovTopic {
  id: string
  title: string
  idea: string
  prompt: string
  /** MIDI pitches in concert register for four-string bass. First candidate is correct. */
  choices: [number, number, number]
  chord: number[]
  chordName: string
  answer: string
  play: string
  self: string
}
export const topics: ImprovTopic[] = [
  {
    id: 'L0-2',
    title: '同音与八度',
    idea: '一品相差半音。标准贝斯上，从粗弦往细弦走两根、再升两品，合计十二个半音。吉他跨过 G、B 两弦的交界时，这个形状要额外升一品。',
    prompt: '在最低弦第 5 品找到 A，试出高八度的 A。',
    choices: [45, 40, 33],
    chord: [57, 60, 64],
    chordName: 'Am',
    answer: 'A 往上十二个半音还是 A。最低弦换到相邻弦再升两品只有七个半音，是 E。',
    play: '从最低弦第 5 品开始。第一遍顺同一根弦走到第 17 品，第二遍换到 D 弦第 7 品。两处终点应同高。再用 D 弦第 7 品作起点，吉他试 B 弦第 10 品，贝斯改走同一根 D 弦第 19 品。',
    self: '闭眼哼出高音再弹。先听是否同音高，再比较换弦后的音色。',
  },
  {
    id: 'L1-6',
    title: '五声与落点',
    idea: 'A 小调五声有 A、C、D、E、G。Am 三和弦用 A、C、E。选音阶决定可用材料，选目标音决定一句话停在哪里。',
    prompt: '只靠一个音强调 Am 的小调色彩。选它的小三音。',
    choices: [36, 38, 40],
    chord: [57, 60, 64],
    chordName: 'Am',
    answer: 'C 距 A 三个半音。E 是五音，大和弦小和弦里都能出现。D 是四度，适合试着走向 C 或 E。',
    play: '限定最低两根弦 5–8 品。第一轮从 A 出发，在第 3 拍停到 C。第二轮保留节奏，把落点换 E。两轮都在第 4 拍休止。',
    self: '不能看图也能找到 A 和 C 吗？再将按住的音整体移高两品，在 Bm 上找到对应的小三音 D。',
  },
  {
    id: 'L1-9',
    title: '跨把位不断句',
    idea: '同一个音高能在两根弦找到。选共同音作为换把的交接点，先让耳朵记住声音，再记手怎么移动。',
    prompt: 'A 弦第 7 品和哪一个音同高？请在 D 弦上找到它。',
    choices: [40, 43, 45],
    chord: [57, 60, 64],
    chordName: 'Am',
    answer:
      'A 弦第 7 品、D 弦第 2 品和最低 E 弦第 12 品同高。同音换弦先减五品，吉他从 G 到 B 只减四品。',
    play: '用四拍说一个短句，第三拍落 E。第一次用 A 弦第 7 品，第二次用 D 弦第 2 品，随后利用低把位接一个新音。每次弹完把闲弦止住。',
    self: '换把时不要在第三拍前额外停顿。用节拍器慢练，连续三轮落点都对齐再加速。',
  },
  {
    id: 'L2-1',
    title: '换和弦换三音',
    idea: 'Am 和 Dm 共同拥有 A。一直停在 A 可以保持连贯。如果想让听者听见和弦变化，就比较两个和弦的三音 C 和 F。F 不在 A 小调五声内，但属于 A 自然小调与 Dm。',
    prompt: '从 Am 切到 Dm 的第一拍，哪个音点出了 Dm 的小三度？',
    choices: [41, 40, 45],
    chord: [50, 53, 57],
    chordName: 'Dm',
    answer: '以 D 为根，F 是小三音，A 是五音。E 在 Dm 上是九度，可以制造悬念。',
    play: '两小节一轮。第一小节 Am，只弹根和三音。第二小节 Dm，先停在 A，下一轮改为 F。轮换时不要改变节奏。',
    self: '先唱 F 再换和弦，录一遍听第二小节是否在第一拍就交代了变化。',
  },
  {
    id: 'L2-6',
    title: '转位与贝斯',
    idea: '斜线左边写和弦，右边写指定低音。弹贝斯时要先确认最低声部的职责。弹独奏时可以暂时离开低音，再回到下一拍的目标。',
    prompt: '键盘保持 C 大三和弦，贝斯弹什么才会得到 C/E？',
    choices: [40, 36, 43],
    chord: [60, 64, 67],
    chordName: 'C',
    answer: 'C/E 的根音仍是 C，最低音是三音 E。听低音变了多少，注意上面的 C、E、G 始终没变。',
    play: '先让最低声部在 C 和 E 之间每两拍切换。再让高声部维持 G。一个人练时先录低音，再跟录音弹长音。',
    self: '能分别说出根音、实际低音和旋律音吗？若低音听不清，先减少其他声部的起音次数。',
  },
  {
    id: 'L3-4',
    title: '给经过音一个去处',
    idea: '经过音连接两个相邻方向的落点。经过音是否合适，需要结合前后音、拍位和当时的和弦听。',
    prompt: '在 C 和弦上，从 C 级进到 E。中间放哪个调内音？',
    choices: [38, 41, 43],
    chord: [60, 64, 67],
    chordName: 'C',
    answer: 'D 位于 C 和 E 之间，在 C 大三和弦里不是和弦音。把 D 放在弱位快速通过，再在 E 稳住。',
    play: '先把 C 保持一拍半，再在第 2 拍后半加入 D，第 3 拍到 E，最后一拍静音。下一轮延长 D，缩短 E，比较拉力。',
    self: '若 D 抢走了重心，缩短它并把 E 放回稳定拍。试着自己设计一条下行的连接。',
  },
  {
    id: 'L1-7',
    title: '蓝调音与滑入',
    idea: 'A 小调布鲁斯比 A 小调五声多一个降五级 E♭。在平均律品格上它和 D♯ 同高，名称反映这里将五级 E 降低半音的作用。',
    prompt: '把 D 滑向 E 的过程中，会经过哪个品位上的音？',
    choices: [39, 38, 41],
    chord: [57, 60, 64, 67],
    chordName: 'Am7',
    answer: 'D 到 E 隔两品，中间一品是 E♭。让它先短后长，就能听见摩擦持续时间的差别。',
    play: '在 A 弦第 5–7 品找三个相邻音。先滑过第 6 品落在第 7 品，再单独拨响第 6 品并停半拍。空出一拍后自己接一句。',
    self: '比较滑过和停住的紧张度。随后的回答试一次避开蓝调音，判断哪一版更像自己的语气。',
  },
  {
    id: 'L1-13',
    title: '让调式听得出来',
    idea: '以 D 为中心，D 自然小调使用 B♭，D 多利亚使用 B。两者都含有小三音 F。要听出差别，只改六级，并把低音与句尾留在 D。',
    prompt: '在 Dm 上想听到多利亚的特征大六度，选哪个音？',
    choices: [47, 46, 45],
    chord: [50, 53, 57],
    chordName: 'Dm',
    answer: 'B 比 D 高九个半音。B♭ 是自然小调里的小六度，A 是两种调式共有的五度。',
    play: '用 D 作持续低音。在 G 弦依次试第 3 和第 4 品。保持终止音和节奏不变，只替换这个六级。',
    self: '先不看指板复唱两种颜色。再把主音换到 A，分别找出自然小调的 F 和多利亚的 F♯。',
  },
  {
    id: 'L5-3',
    title: '鼓点与 Solo 留白',
    idea: '重音可以交给鼓与贝斯一起承担，其他位置留给回答句。保留第一拍这个锚点，试着把第二个重音向前或向后挪半拍。',
    prompt: '下一小节是 G 和弦。想让贝斯在底鼓上稳住根音，该选哪个音？',
    choices: [31, 35, 38],
    chord: [55, 59, 62],
    chordName: 'G',
    answer: '低音 G 与底鼓同时出现能明确换和弦的时刻。B 是三音，D 是五音，可以挪到弱位试。',
    play: '脚踩四拍，嘴念每拍的后半。前一小节后两拍写一句不超过三个音的回答，末半拍不弹。下一小节第一拍回到 G。',
    self: '录下三轮，听每次回 G 是否都与脚同时落下。若总是赶拍，先把回答减为一个音。',
  },
]
export function location(midi: number, guitar: boolean) {
  const strings = (guitar ? GUITAR_STANDARD : BASS_STANDARD).strings
  const target = midi + (guitar ? 12 : 0)
  const positions = strings.flatMap((open) => {
    const fret = target - open
    return fret >= 0 && fret <= 12 ? [midiToName(open) + ' 弦 ' + fret + ' 品'] : []
  })
  return { target, name: midiToName(target, { octave: true, flats: true }), positions }
}
