import { autoMix } from './autoMix'
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: autoMix(data.input, data.mix) })
  } catch (err) {
    self.postMessage({ error: String(err) })
  }
}
