'use client';

import type { NarratorStyle } from '@/src/types/game';

export type AudioBank = 'crime' | 'horror' | 'scifi' | 'party';

export type SfxName =
  | 'gong'
  | 'typewriter'
  | 'alarm'
  | 'radio'
  | 'heartbeat'
  | 'stamp'
  | 'click'
  | 'twistDrop'
  | 'stampSlam'
  | 'sabotageGlitch'
  | 'leakRadio'
  | 'gavel'
  | 'threadPull'
  | 'coinClink'
  | 'lampClick';

const BANK_FREQS: Record<AudioBank, [number, number, number, OscillatorType]> = {
  crime: [55, 82.41, 210, 'sawtooth'],
  horror: [43.65, 61.74, 155, 'sawtooth'],
  scifi: [65.41, 98.0, 320, 'triangle'],
  party: [73.42, 110.0, 260, 'triangle'],
};

const NARRATOR_TUNING: Record<NarratorStyle, { rate: number; pitch: number }> = {
  noir: { rate: 0.96, pitch: 0.94 },
  kronikarz: { rate: 1.0, pitch: 1.02 },
  przyrodniczy: { rate: 0.94, pitch: 0.98 },
  reporter: { rate: 1.04, pitch: 1.01 },
  wujek: { rate: 0.96, pitch: 0.92 },
};

export function splitSpeechText(text: string, maxLength = 220): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const limit = Math.max(80, Math.min(600, Math.floor(maxLength)));
  const sentences = normalized.split(/(?<=[.!?…])\s+/u).filter(Boolean);
  const chunks: string[] = [];

  for (const sentence of sentences) {
    let remaining = sentence.trim();
    while (remaining.length > limit) {
      const probe = remaining.slice(0, limit + 1);
      const candidates = [
        probe.lastIndexOf(','),
        probe.lastIndexOf(';'),
        probe.lastIndexOf(':'),
        probe.lastIndexOf(' '),
      ];
      const boundary = Math.max(...candidates);
      const cut = boundary >= Math.floor(limit * 0.55)
        ? boundary + (probe[boundary] === ' ' ? 0 : 1)
        : limit;
      chunks.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).trim();
    }
    if (remaining) chunks.push(remaining);
  }

  return chunks.filter(Boolean);
}

export function splitSpeechAdaptive(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const baseChunks = splitSpeechText(normalized, 460);
  if (baseChunks.length === 0) return [];
  const [first, ...rest] = baseChunks;
  if (first.length <= 160) {
    return [first, ...rest];
  }
  const leadParts = splitSpeechText(first, 160);
  return [...leadParts, ...rest];
}

export interface SpeechPlaybackState {
  status: 'idle' | 'loading' | 'playing' | 'paused';
  engine: 'none' | 'gemini' | 'browser';
  chunkIndex: number;
  totalChunks: number;
  progressPct: number;
  hasReplayableText: boolean;
}

const TTS_CACHE_LIMIT = 24;

class LoboAudioEngine {
  private ctx: AudioContext | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientOscA: OscillatorNode | null = null;
  private ambientOscB: OscillatorNode | null = null;
  private currentBank: AudioBank = 'crime';
  private baseAmbientGain = 0.06;
  private sfxGainScale = 1;
  private unlocked = false;
  private voices: SpeechSynthesisVoice[] = [];
  private speaking = false;
  private queue: string[] = [];
  private speechRunId = 0;
  private ttsAbortController: AbortController | null = null;
  private activeTtsSource: AudioBufferSourceNode | null = null;
  private activeRate = 1.0;
  private activePitch = 1.0;
  private preferredVoiceURI = '';
  private wakeLock: WakeLockSentinel | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private speechCache = new Map<string, AudioBuffer>();
  private inFlightTts = new Map<string, Promise<AudioBuffer | null>>();
  private lastSpeechArgs: { text: string; rate: number; narrator: NarratorStyle } | null = null;
  private speechStateListeners = new Set<(state: SpeechPlaybackState) => void>();
  private speechState: SpeechPlaybackState = {
    status: 'idle',
    engine: 'none',
    chunkIndex: 0,
    totalChunks: 0,
    progressPct: 0,
    hasReplayableText: false,
  };

  public getSpeechState(): SpeechPlaybackState {
    return this.speechState;
  }

  public subscribeSpeechState(listener: (state: SpeechPlaybackState) => void): () => void {
    this.speechStateListeners.add(listener);
    listener(this.speechState);
    return () => {
      this.speechStateListeners.delete(listener);
    };
  }

  private emitSpeechState(patch: Partial<SpeechPlaybackState>): void {
    this.speechState = {
      ...this.speechState,
      ...patch,
      hasReplayableText: Boolean(this.lastSpeechArgs),
    };
    for (const listener of this.speechStateListeners) {
      listener(this.speechState);
    }
  }

  public vibrate(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Guarded for unsupported browsers
      }
    }
  }

  public setVolumes(sfxVolume: number, ambientVolume: number): void {
    this.sfxGainScale = Math.max(0, Math.min(1, sfxVolume));
    this.baseAmbientGain = Math.max(0, Math.min(1, ambientVolume)) * 0.06;
    if (this.ambientGain && this.ctx && !this.speaking) {
      this.ambientGain.gain.setTargetAtTime(this.baseAmbientGain, this.ctx.currentTime, 0.15);
    }
  }

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    this.unlocked = true;
    return this.ctx;
  }

  public loadVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    const list = window.speechSynthesis.getVoices();
    if (list.length > 0) this.voices = list;
    return this.voices;
  }

  private scorePolishVoice(voice: SpeechSynthesisVoice): number {
    const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
    let score = voice.lang.toLowerCase() === 'pl-pl' ? 30 : 10;
    if (/neural|natural|premium|enhanced/.test(name)) score += 40;
    if (/google|microsoft/.test(name)) score += 25;
    if (!voice.localService) score += 12;
    if (/compact|espeak|robot|legacy/.test(name)) score -= 60;
    return score;
  }

  public getPolishVoices(): SpeechSynthesisVoice[] {
    return this.loadVoices()
      .filter((voice) => voice.lang.toLowerCase().startsWith('pl'))
      .sort((a, b) => this.scorePolishVoice(b) - this.scorePolishVoice(a));
  }

  public getPreferredVoiceURI(): string {
    if (!this.preferredVoiceURI && typeof window !== 'undefined') {
      try {
        this.preferredVoiceURI = window.localStorage.getItem('lobo_tts_voice_v1') ?? '';
      } catch {
        // Private browsing may disable localStorage.
      }
    }
    return this.preferredVoiceURI;
  }

  public setPreferredVoiceURI(uri: string): void {
    this.preferredVoiceURI = uri;
    if (typeof window === 'undefined') return;
    try {
      if (uri) window.localStorage.setItem('lobo_tts_voice_v1', uri);
      else window.localStorage.removeItem('lobo_tts_voice_v1');
    } catch {
      // Voice selection still works for the current session.
    }
  }

  private choosePolishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
    const polish = voices.filter((voice) => voice.lang.toLowerCase().startsWith('pl'));
    const preferred = this.getPreferredVoiceURI();
    if (preferred) {
      const selected = polish.find((voice) => voice.voiceURI === preferred);
      if (selected) return selected;
    }
    return polish.sort((a, b) => this.scorePolishVoice(b) - this.scorePolishVoice(a))[0];
  }

  public initVoicesListener(onReady?: () => void): () => void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return () => undefined;
    const sync = () => {
      this.voices = window.speechSynthesis.getVoices();
      onReady?.();
    };
    sync();
    window.speechSynthesis.addEventListener('voiceschanged', sync);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', sync);
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public unlockAndTest(
    enableAmbient: boolean,
    subtitlesOnly: boolean,
    bank: AudioBank = 'crime',
    narrator: NarratorStyle = 'noir',
    rate = 1.0
  ): void {
    this.ensureContext();
    this.playSfx('stampSlam', true);
    if (enableAmbient) {
      this.startAmbient(bank);
    }
    if (!subtitlesOnly) {
      this.speak('Głośnik odblokowany. Akta gotowe do odczytu.', false, () => undefined, rate, narrator);
    }
  }

  public startAmbient(bank: AudioBank = 'crime'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.ambientOscA && this.currentBank === bank) return;
    if (this.ambientOscA && this.currentBank !== bank) {
      this.stopAmbient();
    }
    this.currentBank = bank;

    const [f1, f2, cutoff, wave] = BANK_FREQS[bank];
    const gain = ctx.createGain();
    gain.gain.value = this.speaking ? this.baseAmbientGain * 0.15 : this.baseAmbientGain;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;

    const oscA = ctx.createOscillator();
    oscA.type = wave;
    oscA.frequency.value = f1;

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = f2;

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    oscA.start();
    oscB.start();

    this.ambientGain = gain;
    this.ambientFilter = filter;
    this.ambientOscA = oscA;
    this.ambientOscB = oscB;
  }

  public stopAmbient(): void {
    this.stopHeartbeatPulse();
    try {
      this.ambientOscA?.stop();
      this.ambientOscB?.stop();
    } catch {
      // Already stopped
    }
    this.ambientOscA?.disconnect();
    this.ambientOscB?.disconnect();
    this.ambientFilter?.disconnect();
    this.ambientGain?.disconnect();
    this.ambientOscA = null;
    this.ambientOscB = null;
    this.ambientFilter = null;
    this.ambientGain = null;
  }

  public updateTensionHeartbeat(tension: number, enabled: boolean): void {
    this.stopHeartbeatPulse();
    if (!enabled || tension < 45 || !this.unlocked) return;
    const clamped = Math.max(0, Math.min(100, tension));
    const bpm = Math.round(68 + (clamped / 100) * (136 - 68));
    const intervalMs = Math.max(430, Math.round(60000 / bpm));
    this.heartbeatTimer = setInterval(() => {
      this.playSfx('heartbeat', true);
    }, intervalMs);
  }

  public stopHeartbeatPulse(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private setDucking(active: boolean): void {
    if (!this.ambientGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    const target = active ? this.baseAmbientGain * 0.15 : this.baseAmbientGain;
    this.ambientGain.gain.setTargetAtTime(target, now, 0.12);
  }

  public playSfx(name: SfxName, enabled: boolean): void {
    if (!enabled || this.sfxGainScale <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = this.sfxGainScale;

    if (name === 'click') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(640, now);
      o.frequency.exponentialRampToValueAtTime(190, now + 0.04);
      g.gain.setValueAtTime(0.035 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      o.connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.05);
      return;
    }

    if (name === 'typewriter') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(1400 + Math.random() * 400, now);
      g.gain.setValueAtTime(0.018 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      o.connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.03);
      return;
    }

    if (name === 'stamp' || name === 'stampSlam') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(name === 'stampSlam' ? 190 : 150, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 0.18);
      g.gain.setValueAtTime((name === 'stampSlam' ? 0.34 : 0.24) * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.21);
      this.vibrate(name === 'stampSlam' ? [35, 18, 60] : [25, 20, 45]);
      return;
    }

    if (name === 'twistDrop') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(140, now);
      o.frequency.exponentialRampToValueAtTime(32, now + 0.72);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, now);
      lp.frequency.exponentialRampToValueAtTime(90, now + 0.7);
      g.gain.setValueAtTime(0.24 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      o.connect(lp).connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.8);
      this.vibrate([50, 30, 90]);
      return;
    }

    if (name === 'sabotageGlitch') {
      [0, 0.06, 0.11].forEach((offset, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(idx % 2 === 0 ? 1120 : 280, now + offset);
        o.frequency.exponentialRampToValueAtTime(idx % 2 === 0 ? 140 : 880, now + offset + 0.05);
        g.gain.setValueAtTime(0.09 * vol, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
        o.connect(g).connect(ctx.destination);
        o.start(now + offset);
        o.stop(now + offset + 0.06);
      });
      this.vibrate([30, 20, 30, 20, 50]);
      return;
    }

    if (name === 'heartbeat') {
      [0, 0.19].forEach((offset, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(i === 0 ? 74 : 60, now + offset);
        o.frequency.exponentialRampToValueAtTime(32, now + offset + 0.11);
        g.gain.setValueAtTime((i === 0 ? 0.16 : 0.11) * vol, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
        o.connect(g).connect(ctx.destination);
        o.start(now + offset);
        o.stop(now + offset + 0.15);
      });
      return;
    }

    if (name === 'alarm') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(440, now);
      o.frequency.linearRampToValueAtTime(620, now + 0.18);
      o.frequency.linearRampToValueAtTime(360, now + 0.36);
      g.gain.setValueAtTime(0.09 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      o.connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.44);
      this.vibrate([40, 40, 80]);
      return;
    }

    if (name === 'radio' || name === 'leakRadio') {
      const dur = name === 'leakRadio' ? 0.24 : 0.14;
      const bufferSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.25;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = name === 'leakRadio' ? 2100 : 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime((name === 'leakRadio' ? 0.11 : 0.07) * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now);
      if (name === 'leakRadio') {
        const beep = ctx.createOscillator();
        const bg = ctx.createGain();
        beep.type = 'sine';
        beep.frequency.value = 1280;
        bg.gain.setValueAtTime(0.06 * vol, now + 0.18);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        beep.connect(bg).connect(ctx.destination);
        beep.start(now + 0.18);
        beep.stop(now + 0.3);
      }
      return;
    }

    if (name === 'gavel') {
      [0, 0.24].forEach((offset, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(idx === 0 ? 165 : 140, now + offset);
        o.frequency.exponentialRampToValueAtTime(42, now + offset + 0.14);
        g.gain.setValueAtTime((idx === 0 ? 0.34 : 0.42) * vol, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);
        o.connect(g).connect(ctx.destination);
        o.start(now + offset);
        o.stop(now + offset + 0.18);
      });
      this.vibrate([45, 50, 75]);
      return;
    }

    if (name === 'threadPull') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(280, now);
      o.frequency.exponentialRampToValueAtTime(520, now + 0.08);
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 920;
      g.gain.setValueAtTime(0.08 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      o.connect(lp).connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.12);
      return;
    }

    if (name === 'coinClink') {
      [0, 0.055].forEach((offset, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(idx === 0 ? 2280 : 3040, now + offset);
        g.gain.setValueAtTime((idx === 0 ? 0.07 : 0.05) * vol, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        o.connect(g).connect(ctx.destination);
        o.start(now + offset);
        o.stop(now + offset + 0.2);
      });
      return;
    }

    if (name === 'lampClick') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(980, now);
      o.frequency.exponentialRampToValueAtTime(240, now + 0.03);
      g.gain.setValueAtTime(0.055 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      o.connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.04);
      return;
    }

    // Default: gong
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, now);
    o.frequency.exponentialRampToValueAtTime(55, now + 1.1);
    g.gain.setValueAtTime(0.18 * vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 1.25);
  }

  public stopSpeech(): void {
    this.speechRunId += 1;
    this.ttsAbortController?.abort();
    this.ttsAbortController = null;
    try {
      this.activeTtsSource?.stop();
      this.activeTtsSource?.disconnect();
    } catch {
      // The audio source may already have ended.
    }
    this.activeTtsSource = null;
    this.queue = [];
    this.speaking = false;
    this.setDucking(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser-specific cancellation errors.
      }
    }
    this.emitSpeechState({
      status: 'idle',
      engine: 'none',
      chunkIndex: 0,
      totalChunks: 0,
      progressPct: 0,
    });
  }

  public pauseSpeech(): void {
    if (this.speechState.status === 'paused' || this.speechState.status === 'idle') return;
    if (this.speechState.engine === 'gemini' && this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => undefined);
      this.setDucking(false);
      this.emitSpeechState({ status: 'paused' });
      return;
    }
    if (
      this.speechState.engine === 'browser' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking &&
      !window.speechSynthesis.paused
    ) {
      try {
        window.speechSynthesis.pause();
        this.setDucking(false);
        this.emitSpeechState({ status: 'paused' });
      } catch {
        // Fallback when platform speechSynthesis refuses pause
      }
    }
  }

  public resumeSpeech(): void {
    if (this.speechState.status !== 'paused') return;
    if (this.speechState.engine === 'gemini' && this.ctx) {
      void this.ctx.resume().catch(() => undefined);
      this.setDucking(true);
      this.emitSpeechState({ status: 'playing' });
      return;
    }
    if (
      this.speechState.engine === 'browser' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.paused
    ) {
      try {
        window.speechSynthesis.resume();
        this.setDucking(true);
        this.emitSpeechState({ status: 'playing' });
      } catch {
        // Fallback when resume fails
      }
    }
  }

  public replayLastSpeech(onBlocked?: () => void): void {
    if (!this.lastSpeechArgs) return;
    const { text, rate, narrator } = this.lastSpeechArgs;
    this.speak(text, false, onBlocked, rate, narrator);
  }

  private startBrowserFallback(text: string, onBlocked?: () => void): void {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      this.speaking = false;
      this.setDucking(false);
      this.emitSpeechState({ status: 'idle', engine: 'none', progressPct: 0 });
      onBlocked?.();
      return;
    }
    this.queue = splitSpeechText(text);
    if (this.queue.length === 0) {
      this.speaking = false;
      this.setDucking(false);
      this.emitSpeechState({ status: 'idle', engine: 'none', progressPct: 0 });
      return;
    }
    this.emitSpeechState({
      status: 'playing',
      engine: 'browser',
      chunkIndex: 1,
      totalChunks: this.queue.length,
      progressPct: Math.round((1 / this.queue.length) * 100),
    });
    this.pumpQueue(onBlocked);
  }

  public previewSample(text: string, rate = 1.0, narrator: NarratorStyle = 'noir'): void {
    this.ensureContext();
    this.activeRate = Math.max(0.75, Math.min(1.4, rate));
    this.speak(text, false, () => undefined, rate, narrator);
  }

  public speak(
    text: string,
    subtitlesOnly: boolean,
    onBlocked?: () => void,
    rate?: number,
    narrator: NarratorStyle = 'noir'
  ): void {
    const cleanText = text.trim();
    if (subtitlesOnly || typeof window === 'undefined' || !cleanText) {
      this.stopSpeech();
      return;
    }

    const requestedRate = typeof rate === 'number' ? rate : 1.0;
    this.lastSpeechArgs = { text: cleanText, rate: requestedRate, narrator };
    const tuning = NARRATOR_TUNING[narrator];
    this.activeRate = Math.max(0.75, Math.min(1.35, requestedRate * tuning.rate));
    this.activePitch = tuning.pitch;

    this.stopSpeech();
    const runId = this.speechRunId;
    this.ensureContext();
    this.speaking = true;
    this.setDucking(true);
    void this.speakWithGeminiTts(cleanText, requestedRate, narrator, runId, onBlocked);
  }

  private makeTtsKey(text: string, narrator: NarratorStyle, rate: number): string {
    return `${narrator}:${rate.toFixed(2)}:${text}`;
  }

  private setCachedAudioBuffer(key: string, buffer: AudioBuffer): void {
    if (this.speechCache.has(key)) {
      this.speechCache.delete(key);
    } else if (this.speechCache.size >= TTS_CACHE_LIMIT) {
      const oldestKey = this.speechCache.keys().next().value;
      if (oldestKey) this.speechCache.delete(oldestKey);
    }
    this.speechCache.set(key, buffer);
  }

  private fetchChunkBuffer(
    chunk: string,
    narrator: NarratorStyle,
    rate: number,
    ctx: AudioContext,
    parentSignal?: AbortSignal
  ): Promise<AudioBuffer | null> {
    const key = this.makeTtsKey(chunk, narrator, rate);
    const cached = this.speechCache.get(key);
    if (cached) {
      this.speechCache.delete(key);
      this.speechCache.set(key, cached);
      return Promise.resolve(cached);
    }
    const existing = this.inFlightTts.get(key);
    if (existing) return existing;

    const promise = (async (): Promise<AudioBuffer | null> => {
      const timeoutSignal =
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(9000)
          : undefined;
      const signal =
        parentSignal && timeoutSignal && 'any' in AbortSignal
          ? AbortSignal.any([parentSignal, timeoutSignal])
          : parentSignal ?? timeoutSignal;

      try {
        const response = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: chunk, narrator, rate }),
          signal,
        });
        if (!response.ok) return null;
        const audioData = await response.arrayBuffer();
        if (audioData.byteLength < 1000) return null;
        const decoded = await ctx.decodeAudioData(audioData.slice(0));
        this.setCachedAudioBuffer(key, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.inFlightTts.delete(key);
      }
    })();

    this.inFlightTts.set(key, promise);
    return promise;
  }

  private async speakWithGeminiTts(
    text: string,
    rate: number,
    narrator: NarratorStyle,
    runId: number,
    onBlocked?: () => void
  ): Promise<void> {
    const ctx = this.ctx ?? this.ensureContext();
    if (!ctx) {
      this.startBrowserFallback(text, onBlocked);
      return;
    }

    const chunks = splitSpeechAdaptive(text);
    if (chunks.length === 0) {
      this.stopSpeech();
      return;
    }

    const controller = new AbortController();
    this.ttsAbortController = controller;
    let completedChunks = 0;

    this.emitSpeechState({
      status: 'loading',
      engine: 'gemini',
      chunkIndex: 0,
      totalChunks: chunks.length,
      progressPct: 0,
    });

    try {
      await ctx.resume();

      // Pre-warm chunk 0 and chunk 1 immediately for instant first audio and zero inter-chunk gaps.
      let currentPromise = this.fetchChunkBuffer(chunks[0], narrator, rate, ctx, controller.signal);
      if (chunks.length > 1) {
        void this.fetchChunkBuffer(chunks[1], narrator, rate, ctx, controller.signal);
      }

      for (let i = 0; i < chunks.length; i += 1) {
        if (runId !== this.speechRunId || !this.speaking) return;
        const decoded = await currentPromise;
        if (runId !== this.speechRunId || !this.speaking) return;

        if (!decoded) {
          throw new Error('Gemini TTS returned no playable clip.');
        }

        if (i + 1 < chunks.length) {
          currentPromise = this.fetchChunkBuffer(
            chunks[i + 1],
            narrator,
            rate,
            ctx,
            controller.signal
          );
          if (i + 2 < chunks.length) {
            void this.fetchChunkBuffer(chunks[i + 2], narrator, rate, ctx, controller.signal);
          }
        }

        const source = ctx.createBufferSource();
        source.buffer = decoded;
        source.connect(ctx.destination);
        this.activeTtsSource = source;

        this.emitSpeechState({
          status: 'playing',
          engine: 'gemini',
          chunkIndex: i + 1,
          totalChunks: chunks.length,
          progressPct: Math.min(95, Math.round(((i + 0.35) / chunks.length) * 100)),
        });

        await new Promise<void>((resolve, reject) => {
          source.onended = () => resolve();
          try {
            source.start();
          } catch (error) {
            reject(error);
          }
        });

        if (this.activeTtsSource === source) this.activeTtsSource = null;
        completedChunks += 1;

        this.emitSpeechState({
          chunkIndex: completedChunks,
          totalChunks: chunks.length,
          progressPct: Math.round((completedChunks / chunks.length) * 100),
        });
      }

      if (runId === this.speechRunId) {
        if (this.ttsAbortController === controller) this.ttsAbortController = null;
        this.speaking = false;
        this.setDucking(false);
        this.emitSpeechState({
          status: 'idle',
          engine: 'none',
          chunkIndex: chunks.length,
          totalChunks: chunks.length,
          progressPct: 100,
        });
      }
    } catch {
      if (runId !== this.speechRunId || !this.speaking) return;
      controller.abort();
      if (this.ttsAbortController === controller) this.ttsAbortController = null;
      this.activeTtsSource = null;
      const fallbackText =
        completedChunks > 0 ? chunks.slice(completedChunks).join(' ') : text;
      this.startBrowserFallback(fallbackText, onBlocked);
    }
  }

  private pumpQueue(onBlocked?: () => void): void {
    if (this.queue.length === 0) {
      this.speaking = false;
      this.setDucking(false);
      this.emitSpeechState({
        status: 'idle',
        engine: 'none',
        progressPct: 100,
      });
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.speaking = false;
      this.setDucking(false);
      this.emitSpeechState({ status: 'idle', engine: 'none', progressPct: 0 });
      onBlocked?.();
      return;
    }

    const total = Math.max(this.speechState.totalChunks, this.queue.length);
    const doneBefore = Math.max(0, total - this.queue.length);
    this.emitSpeechState({
      status: 'playing',
      engine: 'browser',
      chunkIndex: doneBefore + 1,
      totalChunks: total,
      progressPct: Math.round(((doneBefore + 0.5) / total) * 100),
    });

    const sentence = this.queue.shift()!;
    const utter = new SpeechSynthesisUtterance(sentence);
    utter.lang = 'pl-PL';
    utter.rate = this.activeRate;
    utter.pitch = this.activePitch;
    utter.volume = 1;

    const voices = this.voices.length > 0 ? this.voices : this.loadVoices();
    const selectedVoice = this.choosePolishVoice(voices);
    if (selectedVoice) {
      utter.voice = selectedVoice;
      utter.lang = selectedVoice.lang || 'pl-PL';
    }

    utter.onend = () => {
      if (this.speaking) this.pumpQueue(onBlocked);
    };
    utter.onerror = (event) => {
      if (!this.speaking) return;
      this.speaking = false;
      this.queue = [];
      this.setDucking(false);
      this.emitSpeechState({ status: 'idle', engine: 'none', progressPct: 0 });
      if (event.error === 'not-allowed') onBlocked?.();
    };

    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.speak(utter);
    } catch {
      this.speaking = false;
      this.setDucking(false);
      this.emitSpeechState({ status: 'idle', engine: 'none', progressPct: 0 });
      onBlocked?.();
    }
  }

  public async requestWakeLock(): Promise<void> {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      const wl = await navigator.wakeLock.request('screen');
      this.wakeLock = wl;
    } catch {
      // Ignore permission/unsupported errors
    }
  }

  public bindWakeLockResume(): () => void {
    if (typeof document === 'undefined') return () => undefined;
    const onVis = () => {
      if (document.visibilityState === 'visible' && this.wakeLock?.released) {
        void this.requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }
}

export const audioEngine = new LoboAudioEngine();
