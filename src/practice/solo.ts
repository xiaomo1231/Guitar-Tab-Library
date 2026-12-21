export const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const strings = [43, 38, 33, 28, 23]
export const scales = [
  { name: '小调五声', steps: [0, 3, 5, 7, 10], labels: ['1', '♭3', '4', '5', '♭7'] },
  { name: '大调五声', steps: [0, 2, 4, 7, 9], labels: ['1', '2', '3', '5', '6'] },
  {
    name: '自然小调',
    steps: [0, 2, 3, 5, 7, 8, 10],
    labels: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
  },
  { name: '大调', steps: [0, 2, 4, 5, 7, 9, 11], labels: ['1', '2', '3', '4', '5', '6', '7'] },
]
export const soloDrills = [
  [
    '指板定位',
    '同音异弦 · 先唱再找',
    '关闭提示，在指定弦上找音。弹出后再点指板核对，连续四题不看提示。',
  ],
  [
    '小调五声指型',
    '1 · ♭3 · 4 · 5 · ♭7',
    '从第一型起，每弦两音。食指负责低品，高两品用无名指，高三品用小指。先上行再下行。',
  ],
  [
    '五个把位',
    'Ⅰ → Ⅱ → Ⅲ → Ⅳ → Ⅴ',
    '每个指型练一轮，先找出所有橙色根音。换型时让前一型的高品成为下一型的低品。',
  ],
  [
    '跨把位连接',
    '相邻两型 · 滑音换把',
    '打开相邻型，先在一根弦上弹三个音，再沿下一型跨弦返回。换把前先看目标品。',
  ],
  [
    '大调五声',
    '1 · 2 · 3 · 5 · 6',
    '听大三度与根音的距离。每两拍换一根弦，把同一句移到两个不同把位。',
  ],
  [
    '自然小调模进',
    '1 2 ♭3 · 2 ♭3 4 · ♭3 4 5',
    '按三音一组上行。保持八分音符均匀，让每组的起点落在不同的拍位。',
  ],
  [
    '和弦音落点',
    '1 · ♭3 · 5 · ♭7',
    '在小调五声里瞄准根音、小三度和五度。句中穿插四度，句尾停在根音。',
  ],
  [
    'Solo 短句问答',
    '两小节提问 · 两小节回答',
    '先听短句再模仿。保留前半句，后半句只改两个音。留出空拍，最后落回根音。',
  ],
]
export interface Spot {
  row: number
  fret: number
  midi: number
  degree: number
}
export const mod = (n: number, d: number) => ((n % d) + d) % d
// Move two pentatonic or three diatonic degrees per fourth, anchored on the E string.
export function box(root: number, scale: number, position: number, five: boolean) {
  const steps = scales[scale].steps,
    n = steps.length,
    per = n === 5 ? 2 : 3
  const base = 28 + mod(root - 4, 12)
  const shape: Spot[] = []
  for (let row = five ? 4 : 3; row >= 0; row--) {
    for (let k = 0; k < per; k++) {
      const index = position + (3 - row) * per + k,
        degree = mod(index, n)
      const midi = base + steps[degree] + 12 * Math.floor(index / n)
      shape.push({ row, midi, fret: midi - strings[row], degree })
    }
  }
  return shape
}
export function layout(
  root: number,
  scale: number,
  position: number,
  five: boolean,
  linked: boolean,
) {
  const a = box(root, scale, position, five)
  const b = linked ? box(root, scale, position + 1, five) : []
  const all = [...a, ...b]
  const lo = Math.min(...all.map((s) => s.fret)),
    hi = Math.max(...all.map((s) => s.fret))
  const shift = lo < 0 ? 12 : hi > 22 && lo >= 12 ? -12 : 0
  const move = (s: Spot) => ({ ...s, fret: s.fret + shift, midi: s.midi + shift })
  return { main: a.map(move), adjacent: b.map(move) }
}
export function phrase(main: Spot[], adjacent: Spot[], unit: number) {
  const asc = main.filter((s) => s.row <= 3)
  if (adjacent.length) {
    const route = [...asc.slice(0, 2), ...adjacent.filter((s) => s.row <= 3).slice(1)]
    return [...route, ...route.slice(0, -1).reverse()]
  }
  if (unit === 13) return asc.slice(0, -2).flatMap((_, i) => asc.slice(i, i + 3))
  if (unit === 14 || unit === 15) {
    const line = unit === 14 ? [0, 1, 3, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 5, 4, 3, 1, 0]
    const start = asc.findIndex((s) => s.degree === 0)
    return line.map((i) => asc[(start + i) % asc.length])
  }
  return [...main, ...main.slice(0, -1).reverse()]
}
export function question(five: boolean, previous = -1) {
  const row = Math.floor(Math.random() * (five ? 5 : 4))
  let fret = Math.floor(Math.random() * 12)
  if (row * 12 + fret === previous) fret = (fret + 1) % 12
  return { row, fret, pitch: (strings[row] + fret) % 12 }
}
