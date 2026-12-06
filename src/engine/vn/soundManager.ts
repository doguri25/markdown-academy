'use client';

import type { BgmTrack, TrackSpec } from '@/engine/vn/bgmTracks';
export type { BgmTrack };
export type SfxName =
  | 'click'
  | 'type'
  | 'choice'
  | 'toolbar'
  | 'success'
  | 'levelup'
  | 'error'
  | 'hint';

export const BGM_TRACK_TITLES: Record<BgmTrack, string> = {
  title: '서막 // 아르카나 아카이브',
  ch1: 'Ch.1 // 아카데미의 아침',
  ch2: 'Ch.2 // 고문헌 서고의 야상곡',
  ch3: 'Ch.3 // 편찬 공방의 박동',
  ch4: 'Ch.4 // 항해 장부의 황금률',
  ch5: 'Ch.5 // 아키텍트의 성좌',
  ch6: 'Ch.6 // 황혼의 출항과 배포',
  boss: '심사 // 그랜드 아키텍트 대심사',
};

export function getTrackForStage(chapterId: number, isBoss: boolean): BgmTrack {
  if (isBoss) return 'boss';
  switch (chapterId) {
    case 0:
      return 'title';
    case 1:
      return 'ch1';
    case 2:
      return 'ch2';
    case 3:
      return 'ch3';
    case 4:
      return 'ch4';
    case 5:
      return 'ch5';
    case 6:
      return 'ch6';
    default:
      return 'title';
  }
}

const STORAGE_KEY = 'script_guild_audio_v3';

interface AudioPrefs {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  volume: number; // 0..1
}

const KEYPAD_FREQS = [
  587.33, // 0
  293.66, // 1
  329.63, // 2
  369.99, // 3
  440.0, // 4
  493.88, // 5
  554.37, // 6
  587.33, // 7
  659.25, // 8
  739.99, // 9
];

class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private activeBgmNodes = new Set<AudioScheduledSourceNode>();
  private tracksCache: Record<BgmTrack, TrackSpec> | null = null;
  private loadingTracks = false;

  private prefs: AudioPrefs = { bgmEnabled: true, sfxEnabled: true, volume: 0.45 };
  private schedulerTimer: number | null = null;
  private currentTrack: BgmTrack = 'title';
  private nextNoteTime = 0;
  private stepIdx = 0;
  private lastTypeSfxMs = 0;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
          this.prefs = {
            bgmEnabled:
              typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : this.prefs.bgmEnabled,
            sfxEnabled:
              typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : this.prefs.sfxEnabled,
            volume:
              typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
                ? Math.max(0, Math.min(1, parsed.volume))
                : this.prefs.volume,
          };
        }
      } catch {
        // Ignore storage read errors
      }

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'hidden') {
            this.clearSchedulerInterval();
          } else if (this.prefs.bgmEnabled && this.ctx) {
            if (this.ctx.state === 'suspended') {
              void this.ctx.resume().catch(() => {});
            }
            this.nextNoteTime = this.ctx.currentTime + 0.05;
            this.startSequencer();
          }
        });
      }
    }
  }

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 3;

      const warmFilter = ctx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.value = 9200;

      const master = ctx.createGain();
      master.gain.value = this.prefs.volume;

      const dry = ctx.createGain();
      dry.gain.value = 0.86;

      const reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.24;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createHallImpulse(ctx, 0.65, 2.8);

      const bgmBus = ctx.createGain();
      bgmBus.gain.value = 1;
      bgmBus.connect(dry);
      bgmBus.connect(reverbSend);

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 1;
      sfxBus.connect(dry);

      dry.connect(warmFilter);
      reverbSend.connect(convolver);
      convolver.connect(warmFilter);

      warmFilter.connect(compressor);
      compressor.connect(master);
      master.connect(ctx.destination);

      this.masterGain = master;
      this.dryBus = dry;
      this.reverbSend = reverbSend;
      this.bgmBus = bgmBus;
      this.sfxBus = sfxBus;
      this.noiseBuffer = this.createNoiseBuffer(ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          if (this.prefs.bgmEnabled && this.schedulerTimer === null) {
            this.startSequencer();
          }
        })
        .catch(() => {});
    }
    if (this.masterGain) {
      const safeVol = Number.isFinite(this.prefs.volume)
        ? Math.max(0, Math.min(1, this.prefs.volume))
        : 0.45;
      this.masterGain.gain.setTargetAtTime(safeVol, this.ctx.currentTime, 0.03);
    }
    return this.ctx;
  }

  private createHallImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * durationSec));
    const buffer = ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private savePrefs() {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs));
      } catch {
        // Ignore
      }
    }
    this.listeners.forEach((fn) => fn());
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  getCurrentTrack(): BgmTrack {
    return this.currentTrack;
  }

  unlock() {
    const ctx = this.ensureGraph();
    if (ctx && this.prefs.bgmEnabled && this.schedulerTimer === null) {
      this.startSequencer();
    }
  }

  setBgmEnabled(enabled: boolean) {
    this.prefs.bgmEnabled = enabled;
    this.savePrefs();
    if (enabled) {
      this.unlock();
      this.startSequencer();
    } else {
      this.stopSequencer();
    }
  }

  setSfxEnabled(enabled: boolean) {
    this.prefs.sfxEnabled = enabled;
    this.savePrefs();
  }

  setVolume(vol: number) {
    const safeVol = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.45;
    this.prefs.volume = safeVol;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.prefs.volume, this.ctx.currentTime, 0.03);
    }
    this.savePrefs();
  }

  setTrack(track: BgmTrack) {
    if (this.currentTrack === track) {
      if (this.prefs.bgmEnabled && this.ctx && this.schedulerTimer === null) {
        this.startSequencer();
      }
      return;
    }
    this.currentTrack = track;
    this.stepIdx = 0;
    this.listeners.forEach((fn) => fn());
    if (this.prefs.bgmEnabled && this.ctx) {
      this.stopSequencer();
      this.startSequencer();
    }
  }

  // ---- Instruments ----

  private trackBgmNodes(nodes: AudioScheduledSourceNode[]) {
    for (const node of nodes) {
      this.activeBgmNodes.add(node);
      node.onended = () => {
        this.activeBgmNodes.delete(node);
      };
    }
  }

  private connectVoicing(
    node: AudioNode,
    panValue = 0,
    wetAmount = 0.28,
    channel: 'bgm' | 'sfx' = 'bgm'
  ) {
    const ctx = this.ctx;
    const targetBus = channel === 'bgm' ? this.bgmBus ?? this.dryBus : this.sfxBus ?? this.dryBus;
    if (!ctx || !targetBus || !this.reverbSend) return;

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = panValue;
      node.connect(panner);
      panner.connect(targetBus);
      if (wetAmount > 0 && channel === 'sfx') {
        const wet = ctx.createGain();
        wet.gain.value = wetAmount;
        panner.connect(wet);
        wet.connect(this.reverbSend);
      }
    } else {
      node.connect(targetBus);
    }
  }

  private playHarp(
    freq: number,
    time: number,
    duration = 0.85,
    gainPeak = 0.085,
    pan = -0.15,
    channel: 'bgm' | 'sfx' = 'bgm'
  ) {
    const ctx = this.ctx;
    if (!ctx) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, time);
    filter.frequency.exponentialRampToValueAtTime(520, time + duration * 0.85);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    const h2Gain = ctx.createGain();
    h2Gain.gain.value = 0.24;

    osc1.connect(filter);
    osc2.connect(h2Gain);
    h2Gain.connect(filter);
    filter.connect(env);
    this.connectVoicing(env, pan, 0.28, channel);

    if (channel === 'bgm') this.trackBgmNodes([osc1, osc2]);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.05);
    osc2.stop(time + duration + 0.05);
  }

  private playStrings(
    freqs: number[],
    time: number,
    duration = 1.9,
    gainPeak = 0.03,
    channel: 'bgm' | 'sfx' = 'bgm'
  ) {
    const ctx = this.ctx;
    if (!ctx) return;

    const safeDur = Math.max(0.55, duration);
    const attackEnd = Math.min(0.35, safeDur * 0.3);
    const sustainEnd = Math.max(attackEnd + 0.05, safeDur - 0.35);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + attackEnd);
    env.gain.linearRampToValueAtTime(gainPeak * 0.88, time + sustainEnd);
    env.gain.exponentialRampToValueAtTime(0.0001, time + safeDur);

    filter.connect(env);
    this.connectVoicing(env, 0, 0.32, channel);

    const created: AudioScheduledSourceNode[] = [];
    for (const f of freqs) {
      for (const detune of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, time);
        osc.detune.setValueAtTime(detune, time);
        osc.connect(filter);
        osc.start(time);
        osc.stop(time + safeDur + 0.05);
        created.push(osc);
      }
    }
    if (channel === 'bgm') this.trackBgmNodes(created);
  }

  private playFlute(freq: number, time: number, duration = 0.65, gainPeak = 0.072) {
    const ctx = this.ctx;
    if (!ctx) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, time);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 5.2;
    lfoGain.gain.value = freq * 0.0065;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.14;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.06);
    env.gain.linearRampToValueAtTime(gainPeak * 0.85, time + duration * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);
    this.connectVoicing(env, 0.14, 0.3, 'bgm');
    this.trackBgmNodes([lfo, osc, overtone]);

    lfo.start(time);
    osc.start(time);
    overtone.start(time);
    lfo.stop(time + duration + 0.05);
    osc.stop(time + duration + 0.05);
    overtone.stop(time + duration + 0.05);
  }

  private playCelesta(
    freq: number,
    time: number,
    duration = 0.8,
    gainPeak = 0.068,
    pan = 0.18,
    channel: 'bgm' | 'sfx' = 'bgm'
  ) {
    const ctx = this.ctx;
    if (!ctx) return;

    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(freq, time);

    const bell = ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 3, time);

    const bellEnv = ctx.createGain();
    bellEnv.gain.setValueAtTime(gainPeak * 0.35, time);
    bellEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    body.connect(env);
    bell.connect(bellEnv);
    bellEnv.connect(env);
    this.connectVoicing(env, pan, 0.25, channel);
    if (channel === 'bgm') this.trackBgmNodes([body, bell]);

    body.start(time);
    bell.start(time);
    body.stop(time + duration + 0.04);
    bell.stop(time + duration + 0.04);
  }

  private playSynthLead(freq: number, time: number, duration = 0.5, gainPeak = 0.055) {
    const ctx = this.ctx;
    if (!ctx) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq, time);
    osc1.detune.setValueAtTime(-7, time);
    osc2.detune.setValueAtTime(7, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(1400, time);
    filter.frequency.exponentialRampToValueAtTime(3400, time + 0.08);
    filter.frequency.exponentialRampToValueAtTime(1100, time + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.02);
    env.gain.linearRampToValueAtTime(gainPeak * 0.78, time + duration * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    this.connectVoicing(env, 0.12, 0.25, 'bgm');
    this.trackBgmNodes([osc1, osc2]);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.05);
    osc2.stop(time + duration + 0.05);
  }

  private playCyberBass(freq: number, time: number, duration = 0.22, gainPeak = 0.095) {
    const ctx = this.ctx;
    if (!ctx) return;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.5;
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(env);
    this.connectVoicing(env, 0, 0.08, 'bgm');
    this.trackBgmNodes([osc]);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private playTimpani(
    freq: number,
    time: number,
    gainPeak = 0.11,
    channel: 'bgm' | 'sfx' = 'bgm'
  ) {
    const ctx = this.ctx;
    if (!ctx) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.28, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.09);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.38);

    osc.connect(env);
    this.connectVoicing(env, 0, 0.2, channel);
    if (channel === 'bgm') this.trackBgmNodes([osc]);
    osc.start(time);
    osc.stop(time + 0.42);
  }

  private playPercussion(kind: 'kick' | 'hat' | 'snare', time: number, gainPeak = 0.08) {
    const ctx = this.ctx;
    if (!ctx) return;

    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainPeak * 1.3, time + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

      osc.connect(env);
      this.connectVoicing(env, 0, 0.04, 'bgm');
      this.trackBgmNodes([osc]);
      osc.start(time);
      osc.stop(time + 0.22);
      return;
    }

    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
    filter.frequency.value = kind === 'hat' ? 6800 : 1900;

    const dur = kind === 'hat' ? 0.055 : 0.14;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(kind === 'hat' ? gainPeak * 0.45 : gainPeak * 0.85, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(filter);
    filter.connect(env);
    this.connectVoicing(env, kind === 'hat' ? 0.18 : 0, kind === 'snare' ? 0.18 : 0.06, 'bgm');
    this.trackBgmNodes([src]);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  private playTypeClick(time: number) {
    const ctx = this.ctx;
    const targetBus = this.sfxBus ?? this.dryBus;
    if (!ctx || !targetBus) return;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680 + Math.random() * 140, time);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.028, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    osc.connect(env);
    env.connect(targetBus);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  // ---- Sequencer ----

  private scheduleStep(step: number, time: number, tracks: Record<BgmTrack, TrackSpec>) {
    const spec = tracks[this.currentTrack];
    const barIdx = Math.floor(step / spec.stepsPerBar) % spec.chords.length;
    const stepInBar = step % spec.stepsPerBar;
    const chord = spec.chords[barIdx]!;

    // 1. Warm strings pad on bar start
    if (stepInBar === 0) {
      this.playStrings(chord.slice(0, 3), time, spec.stepSec * spec.stepsPerBar * 0.98, spec.padGain);
    }

    // 2. Arpeggio voice
    const arpDegree = spec.arpPattern[stepInBar % spec.arpPattern.length] ?? 0;
    const arpFreq = (chord[arpDegree] ?? chord[0]!) * 1.5;
    if (spec.arpInstrument === 'celesta') {
      this.playCelesta(arpFreq * 1.25, time, 0.6, stepInBar === 0 ? 0.062 : 0.042, stepInBar % 2 === 0 ? -0.2 : 0.2);
    } else {
      this.playHarp(arpFreq, time, 0.8, stepInBar === 0 ? 0.08 : 0.05, stepInBar % 2 === 0 ? -0.18 : 0.18);
    }

    // 3. Cyber bass
    if (spec.bassMode === 'driving') {
      this.playCyberBass(chord[0]! / 2, time, spec.stepSec * 0.85, stepInBar % 2 === 0 ? 0.095 : 0.07);
    } else if (spec.bassMode === 'pulse' && (stepInBar === 0 || stepInBar === 3 || stepInBar === 6)) {
      this.playCyberBass(chord[0]! / 2, time, spec.stepSec * 1.2, 0.068);
    }

    // 4. Percussion
    if (spec.drums === 'lounge') {
      if (stepInBar === 0 || stepInBar === 4) this.playPercussion('kick', time, 0.06);
      if (stepInBar % 2 === 1) this.playPercussion('hat', time, 0.045);
    } else if (spec.drums === 'synthwave') {
      if (stepInBar === 0 || stepInBar === 4) this.playPercussion('kick', time, 0.095);
      if (stepInBar === 2 || stepInBar === 6) this.playPercussion('snare', time, 0.075);
      if (stepInBar % 2 === 1) this.playPercussion('hat', time, 0.065);
    } else if (spec.drums === 'boss') {
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 4) this.playTimpani(chord[0]! / 2, time, 0.11);
      if (stepInBar === 0 || stepInBar === 4) this.playPercussion('kick', time, 0.1);
      if (stepInBar === 2 || stepInBar === 6) this.playPercussion('snare', time, 0.085);
      this.playPercussion('hat', time, 0.05);
    }

    // 5. Lead melody
    const melFreq = spec.melody[step % spec.melody.length];
    if (melFreq) {
      if (spec.leadInstrument === 'flute') {
        this.playFlute(melFreq, time, spec.stepSec * 2.1, 0.072);
      } else if (spec.leadInstrument === 'celesta') {
        this.playCelesta(melFreq, time, 0.9, 0.072, 0.16);
      } else if (spec.leadInstrument === 'synth') {
        this.playSynthLead(melFreq, time, spec.stepSec * 1.85, 0.056);
      } else {
        this.playFlute(melFreq, time, spec.stepSec * 1.9, 0.058);
        this.playSynthLead(melFreq, time, spec.stepSec * 1.6, 0.032);
      }
    }
  }

  private clearSchedulerInterval() {
    if (typeof window !== 'undefined' && this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private startSequencer() {
    if (typeof window === 'undefined' || !this.prefs.bgmEnabled) return;
    if (this.schedulerTimer !== null) return;
    const ctx = this.ensureGraph();
    if (!ctx || ctx.state !== 'running') return;

    if (!this.tracksCache) {
      if (!this.loadingTracks) {
        this.loadingTracks = true;
        void import('./bgmTracks').then((mod) => {
          this.tracksCache = mod.TRACKS;
          this.loadingTracks = false;
          if (this.prefs.bgmEnabled && this.ctx?.state === 'running') {
            this.startSequencer();
          }
        });
      }
      return;
    }

    if (this.bgmBus && this.dryBus) {
      this.bgmBus.gain.cancelScheduledValues(ctx.currentTime);
      this.bgmBus.gain.setTargetAtTime(1, ctx.currentTime, 0.02);
    }

    this.nextNoteTime = ctx.currentTime + 0.05;

    const tick = () => {
      if (!this.ctx || !this.prefs.bgmEnabled || this.ctx.state !== 'running' || !this.tracksCache) {
        return;
      }
      const tracks = this.tracksCache;
      const spec = tracks[this.currentTrack];
      if (this.nextNoteTime < this.ctx.currentTime - 0.15) {
        this.nextNoteTime = this.ctx.currentTime + 0.04;
      }
      let stepsScheduled = 0;
      while (this.nextNoteTime < this.ctx.currentTime + 0.18 && stepsScheduled < 4) {
        this.scheduleStep(this.stepIdx, this.nextNoteTime, tracks);
        this.nextNoteTime += spec.stepSec;
        this.stepIdx = (this.stepIdx + 1) % spec.lengthSteps;
        stepsScheduled++;
      }
    };

    tick();
    this.schedulerTimer = window.setInterval(tick, 60);
  }

  private stopSequencer() {
    this.clearSchedulerInterval();
    const ctx = this.ctx;
    if (ctx && this.bgmBus && this.dryBus) {
      const oldBus = this.bgmBus;
      const oldNodes = Array.from(this.activeBgmNodes);
      this.activeBgmNodes.clear();

      try {
        oldBus.gain.cancelScheduledValues(ctx.currentTime);
        oldBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.015);
      } catch {
        // Ignore gain automation errors
      }

      const freshBus = ctx.createGain();
      freshBus.gain.value = 1;
      freshBus.connect(this.dryBus);
      if (this.reverbSend) freshBus.connect(this.reverbSend);
      this.bgmBus = freshBus;

      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          for (const node of oldNodes) {
            try {
              node.stop();
            } catch {
              // Ignore already-stopped nodes
            }
          }
          try {
            oldBus.disconnect();
          } catch {
            // Ignore disconnect errors
          }
        }, 45);
      }
    }
  }

  // ---- SFX ----

  playKeypad(digit: number) {
    this.unlock();
    if (!this.prefs.sfxEnabled || !this.ctx) return;
    const freq = KEYPAD_FREQS[digit % 10] ?? 440;
    this.playCelesta(freq, this.ctx.currentTime, 0.32, 0.14, ((digit % 3) - 1) * 0.15, 'sfx');
  }

  playSfx(name: SfxName) {
    this.unlock();
    if (!this.prefs.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    switch (name) {
      case 'click':
        this.playCelesta(880.0, now, 0.09, 0.09, 0, 'sfx');
        break;
      case 'type': {
        const ms = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (ms - this.lastTypeSfxMs < 50) return;
        this.lastTypeSfxMs = ms;
        this.playTypeClick(now);
        break;
      }
      case 'choice':
        this.playHarp(587.33, now, 0.24, 0.11, -0.1, 'sfx');
        this.playCelesta(880.0, now + 0.05, 0.32, 0.11, 0.1, 'sfx');
        break;
      case 'toolbar':
        this.playHarp(783.99, now, 0.15, 0.09, 0, 'sfx');
        break;
      case 'hint':
        this.playCelesta(783.99, now, 0.35, 0.11, -0.15, 'sfx');
        this.playCelesta(1174.66, now + 0.09, 0.45, 0.11, 0.15, 'sfx');
        break;
      case 'error':
        this.playTimpani(196.0, now, 0.1, 'sfx');
        this.playTimpani(164.81, now + 0.11, 0.09, 'sfx');
        break;
      case 'success':
        [587.33, 739.99, 880.0, 1108.73, 1318.51].forEach((f, i) => {
          this.playHarp(f, now + i * 0.06, 0.72, 0.12, (i - 2) * 0.15, 'sfx');
        });
        break;
      case 'levelup':
        this.playStrings([293.66, 440.0, 587.33], now, 1.4, 0.06, 'sfx');
        [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((f, i) => {
          this.playCelesta(f, now + i * 0.08, 0.85, 0.13, (i - 2) * 0.16, 'sfx');
        });
        break;
    }
  }
}

export const soundManager = new SoundManager();
