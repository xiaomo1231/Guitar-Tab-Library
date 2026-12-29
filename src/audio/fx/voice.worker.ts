import { processVoice, type VoiceJob } from './voiceJob'
self.onmessage = (event: MessageEvent<VoiceJob>) => {
  try {
    const result = processVoice(event.data, (n) => self.postMessage({ progress: n }))
    self.postMessage({ result }, { transfer: result.samples.map((a) => a.buffer as ArrayBuffer) })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e) })
  }
}
