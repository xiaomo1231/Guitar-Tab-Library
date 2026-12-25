import { buildStage } from './blocks'
import type { StageInfo } from './types'
import { STAGE0_LESSONS } from './lessons/stage0'
import { STAGE0_ADDED, STAGE0_DEPTH } from './lessons/depth/stage0'
import { STAGE1_LESSONS } from './lessons/stage1'
import { STAGE1_ADDED, STAGE1_DEPTH } from './lessons/depth/stage1'
import { STAGE2_LESSONS } from './lessons/stage2'
import { STAGE2_ADDED, STAGE2_DEPTH } from './lessons/depth/stage2'
import { STAGE3_LESSONS } from './lessons/stage3'
import { STAGE3_ADDED, STAGE3_DEPTH } from './lessons/depth/stage3'
import { STAGE4_LESSONS } from './lessons/stage4'
import { STAGE4_ADDED, STAGE4_DEPTH } from './lessons/depth/stage4'
import { STAGE5_LESSONS } from './lessons/stage5'
import { STAGE5_ADDED, STAGE5_DEPTH } from './lessons/depth/stage5'

/**
 * Curriculum stages. Requirements are the training thresholds from the plan
 * (§3.5), expressed as "pass level N of module X", which the level system
 * already defines as ≥85 % over the last 10 answers at that level.
 */
export const STAGES: readonly StageInfo[] = [
  {
    stage: 0,
    title: '节奏与声音',
    tagline: '拍号、时值、切分、三连音与十六分，五线谱识谱入门。',
    lessons: buildStage(STAGE0_LESSONS, STAGE0_DEPTH, STAGE0_ADDED),
    requirements: [],
  },
  {
    stage: 1,
    title: '音高系统',
    tagline: '大小调、五声与布鲁斯、调号与五度圈、音程、调式入门。',
    lessons: buildStage(STAGE1_LESSONS, STAGE1_DEPTH, STAGE1_ADDED),
    requirements: [
      { module: 'E1', level: 3, label: '音高比较 第 3 级（半音）' },
      { module: 'R1', level: 1, label: '跟拍 第 1 级（稳住每一拍）' },
      { module: 'N1', level: 1, label: '五线谱识谱 第 1 级' },
    ],
  },
  {
    stage: 2,
    title: '和声基础',
    tagline: '三和弦、七和弦、级数与套路库、声部连接、十二小节布鲁斯。',
    lessons: buildStage(STAGE2_LESSONS, STAGE2_DEPTH, STAGE2_ADDED),
    requirements: [
      { module: 'E2', level: 3, label: '音程听辨 第 3 级' },
      { module: 'E3', level: 2, label: '级数听辨 第 2 级' },
      { module: 'S1', level: 2, label: '单音模仿 第 2 级（±35 音分）' },
    ],
  },
  {
    stage: 3,
    title: '旋律与歌曲结构',
    tagline: '动机与 riff、旋律节奏、曲式图、Hook、歌词与旋律。',
    lessons: buildStage(STAGE3_LESSONS, STAGE3_DEPTH, STAGE3_ADDED),
    requirements: [
      { module: 'E5', level: 3, label: '和弦性质 第 3 级' },
      { module: 'E6', level: 2, label: '和声进行 第 2 级' },
      { module: 'S5', level: 2, label: '级数演唱 第 2 级' },
    ],
  },
  {
    stage: 4,
    title: '进阶和声',
    tagline: '借用和弦、调式和声、副属、七和弦与挂留、半音低音线、转调。',
    lessons: buildStage(STAGE4_LESSONS, STAGE4_DEPTH, STAGE4_ADDED),
    requirements: [
      { module: 'E6', level: 4, label: '和声进行 第 4 级' },
      { module: 'E8', level: 3, label: '旋律听写 第 3 级' },
      { module: 'S6', level: 1, label: '视唱 第 1 级' },
    ],
  },
  {
    stage: 5,
    title: '编曲',
    tagline: '鼓贝斯锁定、半拍速、吉他与键盘声部、前奏尾奏、混音与导出。',
    lessons: buildStage(STAGE5_LESSONS, STAGE5_DEPTH, STAGE5_ADDED),
    requirements: [
      { module: 'E7', level: 3, label: '低音线 第 3 级' },
      { module: 'E9', level: 4, label: '节奏听写 第 4 级' },
      { module: 'E5', level: 6, label: '和弦性质 第 6 级（转位）' },
    ],
  },
]

export function stageInfo(stage: number): StageInfo | undefined {
  return STAGES.find((s) => s.stage === stage)
}

export function lessonById(id: string) {
  for (const s of STAGES) {
    const l = s.lessons.find((x) => x.id === id)
    if (l) return l
  }
  return undefined
}

export function allLessons() {
  return STAGES.flatMap((s) => s.lessons)
}
