/**
 * Percussive one-shots (metronome clicks, rhythm patterns) on monophonic
 * Tone.js voices. Such a voice throws when it gets a note at or before its last
 * scheduled one, which would silence the rest of the pattern, so every hit goes
 * to a voice that is free by then and a new voice is added when none is.
 */
export interface HitVoice {
  triggerAttackRelease(note: string, duration: number, time: number): unknown
  dispose(): unknown
}

export class HitPool {
  private voices: Array<{ voice: HitVoice; freeAt: number }> = []
  constructor(private make: () => HitVoice) {}

  play(note: string, duration: number, time: number): void {
    let v = this.voices.find((x) => x.freeAt < time)
    if (!v) {
      v = { voice: this.make(), freeAt: -Infinity }
      this.voices.push(v)
    }
    v.freeAt = time + duration
    v.voice.triggerAttackRelease(note, duration, time)
  }

  /** Cancel everything, including hits scheduled for later. */
  clear(): void {
    this.voices.forEach((x) => x.voice.dispose())
    this.voices = []
  }
}
