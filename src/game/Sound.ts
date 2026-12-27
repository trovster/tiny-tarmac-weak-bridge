const MASTER = 0.75
type Wave = OscillatorType

/** Everything is synthesised: timber, an engine and a river. Never changes the game. */
export class Sound {
  private ctx: AudioContext
  private master: GainNode
  private noise: AudioBuffer
  private wait: Record<string, number> = {}
  private motor?: { gain: GainNode; voices: { o: OscillatorNode; k: number }[] }

  /** Construct inside a tap or key press, which iOS needs before it will play sound. */
  constructor(muted: boolean) {
    const ctx = this.ctx = new AudioContext()
    this.master = ctx.createGain(); this.master.gain.value = muted ? 0 : MASTER; this.master.connect(ctx.destination)
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    void ctx.resume()
  }
  setMuted(muted: boolean) { this.master.gain.setTargetAtTime(muted ? 0 : MASTER, this.ctx.currentTime, 0.03) }
  wake() { void this.ctx.resume() }
  private tone(type: Wave, from: number, to: number, length: number, level: number, delay = 0) {
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.008); g.gain.setValueAtTime(level, t + Math.max(0.01, length * 0.35)); g.gain.exponentialRampToValueAtTime(0.0005, t + length)
    o.connect(g).connect(this.master); o.start(t); o.stop(t + length + 0.02)
  }
  private crunch(frequency: number, length: number, level: number, delay = 0, type: BiquadFilterType = 'lowpass') {
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain()
    s.buffer = this.noise; f.type = type; f.frequency.value = frequency
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0005, t + length)
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + length)
  }
  /** The truck's diesel: `power` is 0 when it is off, and higher the harder it works. Call it as often as you like. */
  engine(power: number) {
    const t = this.ctx.currentTime
    if (!this.motor) {
      if (!power) return
      const gain = this.ctx.createGain(), filter = this.ctx.createBiquadFilter(), voices = [1, 2.01, 0.5].map(k => {
        const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 40 * k; o.connect(filter); o.start(); return { o, k }
      })
      gain.gain.value = 0; filter.type = 'lowpass'; filter.frequency.value = 340; filter.connect(gain).connect(this.master)
      this.motor = { gain, voices }
    }
    this.motor.gain.gain.setTargetAtTime(power ? 0.05 + power * 0.05 : 0, t, 0.12)
    for (const { o, k } of this.motor.voices) o.frequency.setTargetAtTime((34 + power * 26) * k, t, 0.15)
  }
  play(name: 'place' | 'take' | 'no' | 'creak' | 'snap' | 'splash' | 'thud' | 'star' | 'win' | 'horn' | 'tap', power = 1) {
    const t = this.ctx.currentTime
    if (t < (this.wait[name] ?? 0)) return
    this.wait[name] = t + 0.04
    switch (name) {
      case 'place': this.crunch(1300, 0.05, 0.2); this.tone('triangle', 240 + power * 40, 150, 0.09, 0.2); break
      case 'take': this.crunch(900, 0.07, 0.16); this.tone('triangle', 200, 320, 0.07, 0.09); break
      case 'no': this.tone('square', 150, 120, 0.12, 0.05); break
      case 'creak': { const f = 170 + Math.random() * 130; this.tone('sawtooth', f, f * (0.7 + Math.random() * 0.7), 0.16 + Math.random() * 0.18, 0.02 + power * 0.03); break }
      case 'snap': this.crunch(2600, 0.09, 0.6, 0, 'highpass'); this.crunch(700, 0.22, 0.5); this.tone('sawtooth', 300, 60, 0.2, 0.18); break
      case 'splash': this.crunch(900, 1.1, 0.5 * power); this.crunch(2600, 0.7, 0.2 * power, 0.08, 'highpass'); this.tone('sine', 120, 45, 0.35, 0.4 * power); break
      case 'thud': this.tone('sine', 110, 42, 0.3, 0.5); this.crunch(320, 0.3, 0.5); break
      case 'star': this.tone('triangle', 660 * power, 660 * power, 0.22, 0.16); this.tone('triangle', 990 * power, 990 * power, 0.3, 0.1, 0.06); break
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, i === 3 ? 0.5 : 0.15, 0.15, i * 0.11)); break
      case 'horn': for (const d of [0, 0.2]) for (const f of [392, 494]) this.tone('square', f, f, d ? 0.4 : 0.12, 0.04, d); break
      case 'tap': this.tone('triangle', 520, 640, 0.07, 0.09); break
    }
  }
  dispose() { void this.ctx.close() }
}
