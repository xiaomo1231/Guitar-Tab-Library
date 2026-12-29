import { useEffect, useState, useRef } from 'react'
import { useProfileStore } from '@/features/profile/profileStore'
import { Button } from '@/shared/ui/Button'
import { encodeWav } from '@/export/wav'
const code = `class Capture extends AudioWorkletProcessor{
 constructor(){super();this.start=Infinity;this.stop=false;this.port.onmessage=e=>{if(e.data==='stop')this.stop=true;else this.start=e.data}}
 process(inputs){
 if(this.stop){this.port.postMessage(null);return false}
 const ch=inputs[0]?.[0]
 if(ch&&currentFrame+ch.length>this.start){
 const data=ch.slice(Math.max(0,this.start-currentFrame))
 if(data.length)this.port.postMessage(data,[data.buffer])
 }
 return true
 }
}
registerProcessor('studio-capture',Capture)`
export function StudioRecorder({
  backing,
  save,
  disabled,
  lock,
}: {
  backing?: AudioBuffer
  save: (blob: Blob, offset: number) => void
  disabled: boolean
  lock: (on: boolean) => void
}) {
  const profile = useProfileStore((s) => s.profile)
  const [state, set] = useState(''),
    [level, meter] = useState(0),
    [seconds, clock] = useState(0),
    [error, warn] = useState('')
  const cleanup = useRef<() => void>(() => {}),
    stop = useRef<() => void>(() => {}),
    live = useRef(false)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
      cleanup.current()
    }
  }, [])
  async function record() {
    lock(true)
    warn('')
    set('准备设备')
    meter(0)
    clock(0)
    try {
      const mic = profile?.audioVoiceInputId
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(mic ? { deviceId: { exact: mic } } : {}),
          autoGainControl: false,
          echoCancellation: false,
          noiseSuppression: false,
          channelCount: 1,
        },
      })
      const release = () => stream.getTracks().forEach((t) => t.stop())
      if (!live.current) {
        release()
        return
      }
      cleanup.current = release
      const ctx = new AudioContext()
      let timer = 0
      cleanup.current = () => {
        clearInterval(timer)
        release()
        void ctx.close()
      }
      if (profile?.audioOutputId && 'setSinkId' in ctx)
        await (ctx as AudioContext & { setSinkId: (s: string) => Promise<void> }).setSinkId(
          profile.audioOutputId,
        )
      await ctx.resume()
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
      try {
        await ctx.audioWorklet.addModule(url)
      } finally {
        URL.revokeObjectURL(url)
      }
      if (!live.current) return
      const node = new AudioWorkletNode(ctx, 'studio-capture', {
        channelCount: 1,
        channelCountMode: 'explicit',
      })
      const gain = ctx.createGain()
      gain.gain.value = 10 ** ((profile?.micGainDb ?? 0) / 20)
      ctx.createMediaStreamSource(stream).connect(gain).connect(node)
      const silent = ctx.createGain()
      silent.gain.value = 0
      node.connect(silent).connect(ctx.destination)
      const at = ctx.currentTime + 3
      node.port.postMessage(Math.round(at * ctx.sampleRate))
      if (backing) {
        const src = ctx.createBufferSource()
        src.buffer = backing
        src.connect(ctx.destination)
        src.start(at)
      }
      let len = 0,
        peak = 0
      const parts: Float32Array[] = []
      const end = () => {
        cleanup.current()
        cleanup.current = () => {}
        lock(false)
        set('')
      }
      node.onprocessorerror = () => {
        end()
        warn('录音线程异常，请检查声卡后重试。')
      }
      node.port.onmessage = ({ data }: { data: Float32Array | null }) => {
        if (!live.current) return
        if (data) {
          len += data.length
          parts.push(data)
          for (const v of data) peak = Math.max(peak, Math.abs(v))
          return
        }
        const rate = ctx.sampleRate
        end()
        if (len < rate * 0.25) {
          warn('录音不足四分之一秒，未保存。')
          return
        }
        const x = new Float32Array(len)
        let n = 0
        for (const part of parts) {
          x.set(part, n)
          n += part.length
        }
        if (!x.some((a) => Math.abs(a) > 0.0001)) {
          warn('没有收到人声信号，请检查设置里的人声输入设备。')
          return
        }
        const latency = backing
          ? Math.min(1000, Math.max(0, profile?.singLatencyMs ?? profile?.deviceLatencyMs ?? 0))
          : 0
        save(new Blob([encodeWav([x], rate) as BlobPart], { type: 'audio/wav' }), -latency)
      }
      stop.current = () => {
        clearInterval(timer)
        set('正在保存')
        node.port.postMessage('stop')
      }
      stream.getAudioTracks()[0]?.addEventListener('ended', () => stop.current())
      set('3 秒后开始')
      timer = window.setInterval(() => {
        const dt = ctx.currentTime - at
        set(dt < 0 ? Math.ceil(-dt) + ' 秒后开始' : '录音中')
        meter(peak)
        peak = 0
        clock(Math.max(0, Math.floor(dt)))
        if (dt >= 1200) stop.current()
      }, 100)
    } catch (e) {
      cleanup.current()
      cleanup.current = () => {}
      lock(false)
      set('')
      warn('无法打开录音设备，请检查麦克风权限和设置中的人声输入。' + String(e))
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={disabled || state === '准备设备' || state === '正在保存'}
          variant="outline"
          onClick={() => (state ? stop.current() : void record())}
        >
          {state ? state + ' · 停止' : backing ? '跟伴奏录新一遍' : '录制干声'}
        </Button>
        {state ? (
          <>
            <span className="num">{seconds} 秒</span>
            <meter value={level} high={0.93} optimum={0.45} max={1} className="w-32" />
            <span className="text-xs">
              {level >= 0.98
                ? '输入过高'
                : level > 0.0001
                  ? Math.round(20 * Math.log10(level)) + ' dBFS'
                  : '等待输入'}
            </span>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">
            {profile?.audioVoiceInputLabel || '默认麦克风'} · 3 秒倒计时 · 请戴耳机
          </span>
        )}
      </div>
      {state && (
        <p className="text-sm text-amber">
          最长 20 分钟。请在离开页面前停止录音，停止后自动保存为新工程。
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-amber">
          {error}
        </p>
      )}
    </div>
  )
}
