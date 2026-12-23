// AudioDirector (capítulo 13). Todo se sintetiza con Web Audio: sin archivos,
// sin red y sin micrófono. Si el contexto no se desbloquea, todo sigue en silencio.
import type { ClassId } from '../content/classes';
import { CLASSES } from '../content/classes';

export type SfxId =
  | 'UI_PRESS' | 'UI_SELECT' | 'UI_SELECT_SOFT' | 'UI_CONFIRM' | 'UI_OPEN' | 'UI_BACK' | 'UI_HINT' | 'UI_HELP'
  | 'UI_TRANSITION' | 'LUMI_SPEAK' | 'SKILL_PICK' | 'PIECE_PLACE' | 'PREVIEW_START' | 'PUZZLE_TRY'
  | 'PUZZLE_COMPLETE' | 'MAGIC_RESOLVE' | 'MIST_CLEAR' | 'GEM_GET' | 'GOLEM_FRIEND' | 'PORTAL_OPEN'
  | 'REVEAL_SHORT' | 'IDLE_NOTICE' | 'TECH_NOTICE' | 'AUDIO_ON' | 'RESET_SOFT';

export type MusicId = 'MUS01' | 'MUS02' | 'MUS03' | 'MUS04' | 'MUS05' | null;
type Bus = 'music' | 'ui' | 'game' | 'notice';

const SFX_BUS: Partial<Record<SfxId, Bus>> = {
  IDLE_NOTICE: 'notice', TECH_NOTICE: 'notice', GEM_GET: 'game', MAGIC_RESOLVE: 'game', MIST_CLEAR: 'game',
  PUZZLE_COMPLETE: 'game', PIECE_PLACE: 'game', PUZZLE_TRY: 'game', PREVIEW_START: 'game', GOLEM_FRIEND: 'game',
  PORTAL_OPEN: 'game', REVEAL_SHORT: 'game', SKILL_PICK: 'game',
};

// Re dórico. Motivo del Prisma: Re4 Fa4 La4 Mi5 Re5 (corchea, corchea, negra, negra, blanca).
const N = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const D4 = 62, F4 = 65, A4 = 69, E5 = 76, D5 = 74;
const MOTIF: [number, number][] = [[D4, 0.5], [F4, 0.5], [A4, 1], [E5, 1], [D5, 2]];
const DORIAN = [62, 64, 65, 67, 69, 71, 72];

interface MusicDef { bpm: number; bars: number; chords: number[][]; lead?: [number, number][]; perc?: boolean; minor?: boolean; once?: boolean }
const MUSIC: Record<Exclude<MusicId, null>, MusicDef> = {
  MUS01: { bpm: 96, bars: 8, chords: [[50, 57, 62], [48, 55, 64], [53, 57, 65], [55, 59, 62]], lead: MOTIF },
  MUS02: { bpm: 112, bars: 8, chords: [[50, 57, 65], [55, 62, 67], [48, 55, 64], [57, 64, 69]] },
  MUS03: { bpm: 112, bars: 8, chords: [[50, 57, 65], [46, 53, 62], [48, 55, 64], [45, 52, 61]], perc: true, minor: true },
  MUS04: { bpm: 96, bars: 8, chords: [[50, 57, 62], [46, 53, 62], [43, 50, 58], [45, 52, 61]], minor: true },
  MUS05: { bpm: 96, bars: 8, chords: [[50, 57, 66], [55, 62, 71], [52, 59, 67], [57, 64, 69]], lead: MOTIF, once: true },
};

export class AudioDirector {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private buses = {} as Record<Bus, GainNode>;
  private enabled = false;
  private epoch = 0;
  private music: MusicId = null;
  private musicTimer: number | undefined;
  private musicGain: GainNode | null = null;
  private nextBeatTime = 0;
  private beat = 0;
  private layers = 0;
  private ducks = new Map<string, number>();
  private lastPlayed = new Map<string, number>();
  available = true;

  get isEnabled() { return this.enabled && !!this.ctx && this.available; }

  beginSession(epoch: number, enabled: boolean) {
    this.epoch = epoch;
    this.enabled = enabled;
    this.layers = 0;
    if (!enabled) this.stopMusic(0.05);
  }

  /** Crea o reanuda el contexto dentro de un gesto del usuario. */
  unlockFromGesture(): boolean {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext || (window as any).webkitAudioContext;
        if (!Ctor) { this.available = false; return false; }
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.8;
        this.master.connect(this.ctx.destination);
        for (const b of ['music', 'ui', 'game', 'notice'] as Bus[]) {
          const g = this.ctx.createGain();
          g.gain.value = b === 'music' ? 0.32 : 0.6;
          g.connect(this.master);
          this.buses[b] = g;
        }
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.available = true;
      return true;
    } catch {
      this.available = false;
      return false;
    }
  }

  setMuted(muted: boolean) {
    this.enabled = !muted;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(muted ? 0 : 0.8, t, 0.03);
    if (muted) this.stopMusic(0.05);
  }

  setVolume(v: number) {
    if (this.ctx) this.master.gain.value = Math.max(0, Math.min(1, v));
  }

  /** Aplica la mayor reducción activa: minirreto −6 dB, habilidad −4 dB, aviso −8 dB. */
  setDuck(reason: 'minigame' | 'skill' | 'idle', active: boolean) {
    const db = { minigame: 6, skill: 4, idle: 8 }[reason];
    if (active) this.ducks.set(reason, db); else this.ducks.delete(reason);
    if (!this.ctx) return;
    const max = Math.max(0, ...this.ducks.values());
    this.buses.music.gain.setTargetAtTime(0.32 * Math.pow(10, -max / 20), this.ctx.currentTime, 0.08);
  }

  /** Inicia o conserva el bloque musical; añade la capa de la gema. */
  enterScreen(music: MusicId, gems = 0, epoch = this.epoch) {
    if (epoch !== this.epoch) return;
    this.layers = gems;
    if (!this.isEnabled) { this.music = music; return; }
    if (music === this.music && this.musicTimer !== undefined) return;
    this.stopMusic(music && this.music ? 0.3 : 0.2);
    this.music = music;
    if (!music) return;
    this.startMusic(music);
  }

  private startMusic(id: Exclude<MusicId, null>) {
    const ctx = this.ctx!;
    const def = MUSIC[id];
    this.musicGain = ctx.createGain();
    this.musicGain.gain.setValueAtTime(0, ctx.currentTime);
    this.musicGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.35);
    this.musicGain.connect(this.buses.music);
    this.nextBeatTime = ctx.currentTime + 0.05;
    this.beat = 0;
    const out = this.musicGain;
    const spb = 60 / def.bpm;
    const totalBeats = def.bars * 4;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || out !== this.musicGain) return;
      while (this.nextBeatTime < this.ctx.currentTime + 0.25) {
        this.scheduleBeat(def, this.beat, this.nextBeatTime, spb, out);
        this.nextBeatTime += spb;
        this.beat++;
        if (this.beat >= totalBeats) {
          if (def.once) { this.stopMusic(1, this.nextBeatTime - this.ctx.currentTime); return; }
          this.beat = 0;
        }
      }
    }, 60);
  }

  private scheduleBeat(def: MusicDef, beat: number, t: number, spb: number, out: AudioNode) {
    const bar = Math.floor(beat / 4);
    const chord = def.chords[bar % def.chords.length];
    const inBar = beat % 4;
    // Pad cálido al inicio de cada compás
    if (inBar === 0) for (const m of chord) this.tone(out, N(m), t, spb * 4, 'triangle', 0.05, 0.08, 0.4);
    // Bajo
    if (inBar === 0 || inBar === 2) this.tone(out, N(chord[0] - 12), t, spb * 0.9, 'square', 0.045, 0.01, 0.1);
    // Arpegio de consola; gana instrumentos por gema
    if (this.layers >= 1) this.tone(out, N(chord[(beat) % 3] + 12), t + spb / 2, spb * 0.4, 'square', 0.022, 0.005, 0.08);
    if (this.layers >= 3) this.tone(out, N(chord[(beat + 1) % 3] + 24), t, spb * 0.25, 'sine', 0.025, 0.005, 0.1);
    if (def.perc || this.layers >= 2) { if (inBar % 2 === 1) this.noise(out, t, 0.05, 0.05, 6000); }
    if (def.perc && inBar === 0) this.tone(out, 70, t, 0.15, 'sine', 0.12, 0.002, 0.12);
    // Leitmotiv (variante menor y apagada si es la de Grisvald)
    if (def.lead && bar % 4 === 0 && inBar === 0) {
      let tt = t;
      for (const [m, beats] of def.lead) {
        this.tone(out, N(m + (def.minor ? -1 : 0)), tt, beats * spb * 0.9, 'square', 0.04, 0.01, 0.15);
        tt += beats * spb;
      }
    }
    if (def.minor && bar % 4 === 2 && inBar === 0) {
      let tt = t;
      for (const [m, beats] of MOTIF) { this.tone(out, N(m - 13), tt, beats * spb * 1.6, 'triangle', 0.03, 0.05, 0.3); tt += beats * spb * 1.5; }
    }
  }

  private stopMusic(fade: number, delay = 0) {
    if (this.musicTimer !== undefined) { clearInterval(this.musicTimer); this.musicTimer = undefined; }
    const g = this.musicGain;
    this.musicGain = null;
    if (g && this.ctx) {
      const t = this.ctx.currentTime + Math.max(0, delay);
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + fade);
      setTimeout(() => { try { g.disconnect(); } catch { /* ya desconectado */ } }, (delay + fade) * 1000 + 300);
    }
  }

  private tone(out: AudioNode, freq: number, t: number, dur: number, type: OscillatorType, gain: number, attack: number, release: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  private noise(out: AudioNode, t: number, dur: number, gain: number, cutoff: number) {
    const ctx = this.ctx!;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(out);
    src.start(t);
  }

  private seq(out: AudioNode, notes: [number, number][], t: number, step: number, type: OscillatorType = 'square', gain = 0.12) {
    notes.forEach(([f, d], i) => this.tone(out, f, t + i * step, d, type, gain, 0.005, Math.min(0.08, d / 2)));
  }

  /** Valida, deduplica y reproduce un efecto (un toque → una señal principal). */
  play(id: SfxId, payload: { gemIndex?: number } = {}, epoch = this.epoch) {
    if (epoch !== this.epoch || !this.isEnabled) return;
    const ctx = this.ctx!;
    const now = performance.now();
    const key = id + (payload.gemIndex ?? '');
    if ((this.lastPlayed.get(key) ?? 0) > now - 60) return;
    this.lastPlayed.set(key, now);
    const out = this.buses[SFX_BUS[id] ?? 'ui'];
    const t = ctx.currentTime + 0.005;
    switch (id) {
      case 'UI_PRESS': this.tone(out, 220, t, 0.045, 'triangle', 0.2, 0.003, 0.03); break;
      case 'UI_SELECT': this.seq(out, [[N(74), 0.05], [N(79), 0.06]], t, 0.05); break;
      case 'UI_SELECT_SOFT': this.seq(out, [[N(74), 0.05], [N(79), 0.06]], t, 0.05, 'square', 0.05); break;
      case 'UI_CONFIRM': { const o = this.tone(out, N(67), t, 0.18, 'square', 0.12, 0.005, 0.08); o.frequency.linearRampToValueAtTime(N(79), t + 0.15); break; }
      case 'UI_OPEN': this.noise(out, t, 0.13, 0.15, 2500); this.tone(out, N(72), t + 0.04, 0.08, 'triangle', 0.08, 0.01, 0.05); break;
      case 'UI_BACK': this.noise(out, t, 0.13, 0.15, 1500); this.tone(out, N(67), t + 0.04, 0.08, 'triangle', 0.08, 0.01, 0.05); break;
      case 'UI_HINT': this.seq(out, [[N(69), 0.07], [N(69), 0.07]], t, 0.1, 'triangle', 0.15); break;
      case 'UI_HELP': this.noise(out, t, 0.12, 0.1, 3000); this.seq(out, [[N(72), 0.08], [N(76), 0.1]], t + 0.05, 0.08, 'triangle', 0.1); break;
      case 'UI_TRANSITION': this.noise(out, t, 0.14, 0.12, 1200); break;
      case 'LUMI_SPEAK': this.seq(out, [[N(88), 0.06], [N(91), 0.06], [N(95), 0.08]], t, 0.05, 'sine', 0.08); break;
      case 'SKILL_PICK': { const o = this.tone(out, N(72), t, 0.26, 'sine', 0.12, 0.01, 0.15); o.frequency.linearRampToValueAtTime(N(84), t + 0.2); break; }
      case 'PIECE_PLACE': this.tone(out, N(60), t, 0.06, 'square', 0.12, 0.002, 0.04); this.tone(out, N(84), t + 0.02, 0.08, 'sine', 0.08, 0.002, 0.05); break;
      case 'PREVIEW_START': this.tone(out, N(64), t, 0.12, 'square', 0.08, 0.005, 0.06); break;
      case 'PUZZLE_TRY': this.seq(out, [[N(67), 0.1], [N(69), 0.1], [N(67), 0.12]], t, 0.1, 'triangle', 0.1); break;
      case 'PUZZLE_COMPLETE': for (const m of [62, 66, 69, 74]) this.tone(out, N(m), t, 0.65, 'triangle', 0.07, 0.02, 0.4); break;
      case 'MAGIC_RESOLVE': { this.noise(out, t, 0.35, 0.08, 8000); const o = this.tone(out, N(81), t, 0.55, 'sine', 0.08, 0.01, 0.4); o.frequency.exponentialRampToValueAtTime(N(93), t + 0.5); break; }
      case 'MIST_CLEAR': this.noise(out, t, 0.6, 0.12, 900); break;
      case 'GEM_GET': {
        const gi = payload.gemIndex ?? 0;
        const frag = MOTIF.slice(0, 2 + Math.min(3, gi));
        this.seq(out, frag.map(([m]) => [N(m + 12 + gi), 0.12] as [number, number]), t, 0.11, 'square', 0.08);
        break;
      }
      case 'GOLEM_FRIEND': this.tone(out, N(38), t, 0.5, 'sine', 0.25, 0.03, 0.3); this.tone(out, N(45), t + 0.05, 0.45, 'triangle', 0.08, 0.03, 0.3); break;
      case 'PORTAL_OPEN': { const o = this.tone(out, N(57), t, 0.8, 'triangle', 0.1, 0.1, 0.4); o.frequency.exponentialRampToValueAtTime(N(69), t + 0.7); break; }
      case 'REVEAL_SHORT': this.seq(out, MOTIF.map(([m, b]) => [N(m + 12), b * 0.28] as [number, number]), t, 0.3, 'square', 0.09); for (const m of [62, 69, 74]) this.tone(out, N(m), t + 1.2, 0.6, 'triangle', 0.06, 0.05, 0.4); break;
      case 'IDLE_NOTICE': this.seq(out, [[N(81), 0.15], [N(76), 0.18]], t, 0.17, 'sine', 0.14); break;
      case 'TECH_NOTICE': this.tone(out, N(64), t, 0.22, 'triangle', 0.1, 0.01, 0.1); break;
      case 'AUDIO_ON': this.seq(out, [[N(74), 0.05], [N(81), 0.07]], t, 0.05, 'square', 0.1); break;
      case 'RESET_SOFT': this.tone(out, N(62), t, 0.12, 'triangle', 0.08, 0.01, 0.08); break;
    }
  }

  /** Firma de clase (450 ms) seguida de SFX_MAGIC_RESOLVE; todas las clases con la misma duración. */
  playClass(classId: ClassId, epoch = this.epoch) {
    if (epoch !== this.epoch || !this.isEnabled) return;
    const ctx = this.ctx!;
    const out = this.buses.game;
    const t = ctx.currentTime + 0.01;
    const b = CLASSES[classId].sfxBase;
    const patterns: Record<ClassId, () => void> = {
      C01: () => { this.noise(out, t, 0.1, 0.1, 3000); this.seq(out, [[b, 0.1], [b * 1.25, 0.1], [b * 1.5, 0.15]], t + 0.1, 0.11, 'triangle'); },
      C02: () => this.seq(out, [[b, 0.06], [b, 0.06], [b * 1.5, 0.06], [b * 2, 0.15]], t, 0.1, 'square', 0.08),
      C03: () => this.seq(out, [[b, 0.1], [b * 1.335, 0.1], [b * 1.5, 0.15]], t, 0.14, 'square', 0.07),
      C04: () => { this.seq(out, [[b, 0.05], [b, 0.05]], t, 0.1, 'square', 0.1); this.tone(out, b * 2, t + 0.25, 0.18, 'sine', 0.1, 0.005, 0.12); },
      C05: () => { this.noise(out, t, 0.25, 0.08, 2000); this.tone(out, b * 2, t + 0.15, 0.3, 'sine', 0.08, 0.01, 0.15); },
      C06: () => { this.noise(out, t, 0.18, 0.12, 1200); this.tone(out, b / 2, t + 0.2, 0.12, 'triangle', 0.14, 0.002, 0.1); },
      C07: () => { for (let i = 0; i < 3; i++) { this.noise(out, t + i * 0.13, 0.06, 0.2, 900); this.tone(out, b / 2, t + i * 0.13, 0.08, 'triangle', 0.1, 0.002, 0.06); } },
      C08: () => this.seq(out, [[b, 0.08], [b * 1.2, 0.08], [b * 1.5, 0.14]], t, 0.16, 'triangle', 0.12),
      C09: () => { this.tone(out, b, t, 0.3, 'sine', 0.1, 0.01, 0.2); this.noise(out, t + 0.15, 0.3, 0.06, 6000); },
      C10: () => { this.seq(out, [[b, 0.12], [b * 1.5, 0.12]], t, 0.15, 'square', 0.08); this.seq(out, [[b * 1.5, 0.08], [b, 0.1]], t + 0.32, 0.06, 'triangle', 0.08); },
    };
    patterns[classId]();
    setTimeout(() => this.play('MAGIC_RESOLVE', {}, epoch), 450);
  }

  onHiddenOrDeviceLost() { this.stopMusic(0.05); }

  reset() {
    this.epoch++;
    this.stopMusic(0.05);
    this.music = null;
    this.ducks.clear();
    this.layers = 0;
    if (this.ctx) this.buses.music.gain.value = 0.32;
  }
}

export const audio = new AudioDirector();
export const _dorian = DORIAN;
