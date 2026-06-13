export type TrackId = "focus" | "calm" | "meditate";

export type MusicTrack = {
  id: TrackId;
  title: string;
  caption: string;
  color: string;
};

export const tracks: MusicTrack[] = [
  {
    id: "focus",
    title: "Focus",
    caption: "soft pulse",
    color: "#4d8f83"
  },
  {
    id: "calm",
    title: "Calm",
    caption: "warm drift",
    color: "#e48d66"
  },
  {
    id: "meditate",
    title: "Meditate",
    caption: "slow breath",
    color: "#6d7fd3"
  }
];

type PlayingState = {
  master: GainNode;
  nodes: AudioNode[];
  timers: number[];
};

// Procedural Web Audio keeps the calming tracks instant and offline-friendly for competition demos.
export class CalmMusicEngine {
  private context: AudioContext | null = null;
  private state: PlayingState | null = null;
  currentTrack: TrackId | null = null;

  async play(trackId: TrackId) {
    const context = this.ensureContext();
    await context.resume();
    this.stop();

    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.18, context.currentTime + 1.2);
    master.connect(context.destination);

    const state: PlayingState = { master, nodes: [master], timers: [] };
    this.state = state;
    this.currentTrack = trackId;

    if (trackId === "focus") this.buildFocus(context, state);
    if (trackId === "calm") this.buildCalm(context, state);
    if (trackId === "meditate") this.buildMeditate(context, state);
  }

  stop() {
    if (!this.state || !this.context) return;

    const { master, nodes, timers } = this.state;
    const now = this.context.currentTime;
    timers.forEach((timer) => window.clearInterval(timer));
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    window.setTimeout(() => {
      nodes.forEach((node) => {
        if ("stop" in node && typeof node.stop === "function") {
          try {
            node.stop();
          } catch {
            // Already stopped.
          }
        }
        node.disconnect();
      });
    }, 650);

    this.state = null;
    this.currentTrack = null;
  }

  private ensureContext() {
    if (!this.context) {
      this.context = new AudioContext();
    }

    return this.context;
  }

  private buildFocus(context: AudioContext, state: PlayingState) {
    const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63];
    const playNote = (frequency: number, delay: number) => {
      const start = context.currentTime + delay;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.045, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
      osc.connect(gain).connect(state.master);
      osc.start(start);
      osc.stop(start + 0.85);
    };

    let index = 0;
    const timer = window.setInterval(() => {
      playNote(notes[index % notes.length], 0);
      index += 1;
    }, 720);
    state.timers.push(timer);
    playNote(notes[0], 0.15);
    this.addFilteredNoise(context, state, 0.012, 850);
  }

  private buildCalm(context: AudioContext, state: PlayingState) {
    const chord = [174.61, 220.0, 261.63];
    chord.forEach((frequency, index) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = index === 1 ? "triangle" : "sine";
      osc.frequency.value = frequency;
      gain.gain.value = 0.022;
      osc.connect(gain).connect(state.master);
      osc.start();
      state.nodes.push(osc, gain);
    });

    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(state.master.gain);
    lfo.start();
    state.nodes.push(lfo, lfoGain);
    this.addFilteredNoise(context, state, 0.018, 520);
  }

  private buildMeditate(context: AudioContext, state: PlayingState) {
    const ring = () => {
      [196.0, 293.66, 392.0].forEach((frequency, index) => {
        const start = context.currentTime + index * 0.18;
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = "sine";
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.055 / (index + 1), start + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 4.8);
        osc.connect(gain).connect(state.master);
        osc.start(start);
        osc.stop(start + 5);
      });
    };

    ring();
    state.timers.push(window.setInterval(ring, 6200));
    this.addFilteredNoise(context, state, 0.01, 310);
  }

  private addFilteredNoise(context: AudioContext, state: PlayingState, volume: number, cutoff: number) {
    const bufferSize = context.sampleRate * 2;
    const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }

    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    noise.buffer = buffer;
    noise.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.value = volume;
    noise.connect(filter).connect(gain).connect(state.master);
    noise.start();
    state.nodes.push(noise, filter, gain);
  }
}
