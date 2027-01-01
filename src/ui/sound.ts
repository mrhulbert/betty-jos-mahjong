export type Cue = 'tap' | 'putDown' | 'match' | 'undo' | 'shuffle' | 'win';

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
    // A small change each time keeps a sound heard all game from wearing thin.
    const vary = (amount: number) => 1 + (Math.random() * 2 - 1) * amount;
    if (cue === 'tap') this.click(now, 1500 * vary(0.03), 0.42 * vary(0.08));
    if (cue === 'putDown') this.click(now, 1250 * vary(0.03), 0.39 * vary(0.08));
    if (cue === 'undo') this.click(now, 950 * vary(0.03), 0.4 * vary(0.08));
    if (cue === 'match') {
      const pitch = vary(0.05);
      this.click(now, 2100 * pitch * vary(0.015), 0.7 * vary(0.1));
      this.click(now + 0.085 * vary(0.1), 1650 * pitch * vary(0.015), 0.85 * vary(0.1));
    }
    if (cue === 'shuffle') {
      // Busy at first, then the last few tiles settle.
      const clicks = 26;
      for (let i = 0; i < clicks; i++) {
        const along = i / (clicks - 1);
        this.click(now + 0.95 * along ** 1.7 + Math.random() * 0.02, 1000 + Math.random() * 1200, (0.32 - 0.1 * along) * vary(0.3));
      }
    }
    // The winning pair clicks first, so the chime waits for it.
    if (cue === 'win') [392, 493.88, 587.33, 783.99].forEach((pitch, i) => this.bell(now + 0.35 + i * 0.17, pitch));
  }

  /** Two hard, light things touching: a burst of filtered noise over a very short tone, with a lower knock for weight. */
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
    burst.start(at, Math.random() * 0.015);
    for (const [type, ratio, share, length] of [['triangle', 1, 0.22, 0.045], ['sine', 0.36, 0.2, 0.07]] as const) {
      const body = context.createOscillator();
      body.type = type;
      body.frequency.setValueAtTime(pitch * ratio, at);
      body.frequency.exponentialRampToValueAtTime(pitch * ratio * 0.6, at + length);
      body.connect(this.fade(at, loudness * share, length));
      body.start(at);
      body.stop(at + length + 0.015);
    }
  }

  /** A struck bar: two nearly equal low tones for warmth, and higher ones that die away first. */
  private bell(at: number, pitch: number) {
    for (const [ratio, loudness, length] of [[1, 0.05, 1.9], [1.003, 0.035, 1.6], [2, 0.02, 1], [3.01, 0.01, 0.5], [4.2, 0.006, 0.22]] as const) {
      const tone = this.context!.createOscillator();
      tone.frequency.value = pitch * ratio;
      tone.connect(this.fade(at, loudness, length, 0.008));
      tone.start(at);
      tone.stop(at + length + 0.05);
    }
  }

  private fade(at: number, loudness: number, length: number, attack = 0.003) {
    const gain = this.context!.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loudness, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(this.output!);
    return gain;
  }
}
