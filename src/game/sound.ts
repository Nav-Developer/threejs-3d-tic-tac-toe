class SoundEngine {
  private ctx: AudioContext | null = null;
  enabled = true;

  private getCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.18, delay = 0) {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  place(player: "X" | "O") {
    if (player === "X") {
      this.tone(520, 0.18, "triangle", 0.22);
      this.tone(780, 0.12, "sine", 0.12, 0.03);
    } else {
      this.tone(340, 0.2, "triangle", 0.22);
      this.tone(510, 0.12, "sine", 0.12, 0.03);
    }
  }

  click() {
    this.tone(600, 0.06, "sine", 0.08);
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.35, "triangle", 0.2, i * 0.09));
    this.tone(1319, 0.5, "sine", 0.12, 0.38);
  }

  lose() {
    const notes = [392, 330, 262];
    notes.forEach((n, i) => this.tone(n, 0.3, "triangle", 0.16, i * 0.11));
  }

  draw() {
    this.tone(440, 0.2, "sine", 0.15);
    this.tone(440, 0.2, "sine", 0.15, 0.22);
  }
}

export const sound = new SoundEngine();
