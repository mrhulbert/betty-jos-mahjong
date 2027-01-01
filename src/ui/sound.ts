export type Cue = 'tap' | 'match' | 'shuffle' | 'win';

/** All sounds are made on the spot, so there are no audio files to load or license. */
export class Sound {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private level = 0;

  setLevel(level: number) {
    this.level = level;
    if (this.context && this.output) this.output.gain.setTargetAtTime(level, this.context.currentTime, 0.015);
  }

  /** Browsers only allow sound after a tap or key press, so call this from one. */
  unlock() {
    if (!this.context) {
      if (typeof AudioContext === 'undefined') return;
      this.context = new AudioContext();
      this.output = this.context.createGain();
      this.output.gain.value = this.level;
      this.output.connect(this.context.destination);
      this.noise = this.context.createBuffer(1, this.context.sampleRate * 0.05, this.context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => {});
  }

  play(cue: Cue) {
    if (this.level === 0) return;
    this.unlock();
    if (!this.context) return;
    const now = this.context.currentTime + 0.005;
    if (cue === 'tap') this.click(now, 1500, 0.3);
    if (cue === 'match') {
      this.click(now, 2100, 0.75);
      this.click(now + 0.085, 1650, 0.9);
    }
    if (cue === 'shuffle') {
      for (let i = 0; i < 16; i++) this.click(now + i * 0.034 + Math.random() * 0.02, 1100 + Math.random() * 1300, 0.2 + Math.random() * 0.25);
    }
    if (cue === 'win') [392, 493.88, 587.33, 783.99].forEach((pitch, i) => this.bell(now + i * 0.16, pitch));
  }

  /** Two hard, light things touching: a burst of filtered noise over a very short tone. */
  private click(at: number, pitch: number, loudness: number) {
    const { context, output, noise } = this;
    if (!context || !output || !noise) return;
    const burst = context.createBufferSource();
    burst.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = pitch * 1.7;
    filter.Q.value = 1.4;
    burst.connect(filter).connect(this.fade(at, loudness * 0.5, 0.03));
    burst.start(at);
    const body = context.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(pitch, at);
    body.frequency.exponentialRampToValueAtTime(pitch * 0.6, at + 0.04);
    body.connect(this.fade(at, loudness * 0.22, 0.045));
    body.start(at);
    body.stop(at + 0.06);
  }

  private bell(at: number, pitch: number) {
    for (const [ratio, loudness, length] of [[1, 0.16, 1.5], [2.01, 0.045, 0.8]] as const) {
      const tone = this.context!.createOscillator();
      tone.frequency.value = pitch * ratio;
      tone.connect(this.fade(at, loudness, length));
      tone.start(at);
      tone.stop(at + length + 0.05);
    }
  }

  private fade(at: number, loudness: number, length: number) {
    const gain = this.context!.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loudness, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(this.output!);
    return gain;
  }
}
