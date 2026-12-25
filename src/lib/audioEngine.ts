import type { GameAudioProfile, MusicStyle } from '../shared/types.ts';

interface StylePreset {
  pattern: number[];
  bassRatio: number;
  accentEvery: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  staccato: boolean;
  chordOverlay?: boolean;
  swingMs?: number;
  percussive?: boolean;
  detuneCents?: number;
}

const STYLE_PRESETS: Record<MusicStyle, StylePreset> = {
  vegas: {
    pattern: [0, 2, 4, 2, 1, 3, 4, 2],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'triangle',
    bassWave: 'sine',
    staccato: true,
    swingMs: 22,
    percussive: true,
  },
  egypt: {
    pattern: [0, 1, 3, 2, 4, 3, 1, 0],
    bassRatio: 0.5,
    accentEvery: 3,
    leadWave: 'triangle',
    bassWave: 'sine',
    staccato: false,
    detuneCents: 9,
    percussive: true,
  },
  crystal: {
    pattern: [0, 3, 4, 2, 4, 3, 1, 2],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'sine',
    bassWave: 'triangle',
    staccato: false,
    chordOverlay: true,
  },
  tropical: {
    pattern: [0, 2, 1, 4, 2, 3, 1, 4],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'sine',
    bassWave: 'triangle',
    staccato: true,
    swingMs: 18,
    percussive: true,
  },
  oriental: {
    pattern: [0, 2, 4, 3, 2, 1, 3, 0],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'sine',
    bassWave: 'triangle',
    staccato: false,
    detuneCents: 5,
  },
  mystic: {
    pattern: [0, 1, 2, 4, 3, 1, 2, 0],
    bassRatio: 0.5,
    accentEvery: 4,
    leadWave: 'triangle',
    bassWave: 'sine',
    staccato: false,
    chordOverlay: true,
  },
  luxury: {
    pattern: [0, 2, 3, 4, 2, 3, 1, 4],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'sine',
    bassWave: 'sine',
    staccato: false,
    chordOverlay: true,
  },
  dragon: {
    pattern: [0, 0, 2, 3, 4, 2, 1, 0],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    staccato: true,
    percussive: true,
  },
  aztec: {
    pattern: [0, 3, 1, 3, 4, 2, 0, 2],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'triangle',
    bassWave: 'triangle',
    staccato: true,
    percussive: true,
  },
  western: {
    pattern: [0, 4, 2, 4, 1, 3, 2, 0],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    staccato: true,
    swingMs: 26,
    percussive: true,
  },
  royal: {
    pattern: [0, 2, 4, 3, 4, 2, 1, 2],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'triangle',
    bassWave: 'sine',
    staccato: false,
    chordOverlay: true,
  },
  synthwave: {
    pattern: [0, 0, 2, 0, 3, 0, 4, 2],
    bassRatio: 0.5,
    accentEvery: 1,
    leadWave: 'sawtooth',
    bassWave: 'square',
    staccato: true,
    percussive: true,
  },
  inferno: {
    pattern: [0, 1, 0, 3, 4, 2, 3, 1],
    bassRatio: 0.5,
    accentEvery: 1,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    staccato: true,
    percussive: true,
  },
  arcane: {
    pattern: [0, 3, 2, 4, 1, 3, 4, 2],
    bassRatio: 0.5,
    accentEvery: 3,
    leadWave: 'sine',
    bassWave: 'triangle',
    staccato: false,
    chordOverlay: true,
  },
  pirate: {
    pattern: [0, 2, 4, 4, 3, 2, 1, 2],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'triangle',
    bassWave: 'triangle',
    staccato: true,
    swingMs: 20,
    percussive: true,
  },
  safari: {
    pattern: [0, 1, 2, 1, 3, 2, 4, 1],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'triangle',
    bassWave: 'sine',
    staccato: true,
    percussive: true,
  },
  retro: {
    pattern: [0, 2, 1, 3, 0, 4, 2, 3],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'square',
    bassWave: 'triangle',
    staccato: true,
    swingMs: 14,
    percussive: true,
  },
  space: {
    pattern: [0, 4, 2, 3, 1, 4, 3, 2],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'sine',
    bassWave: 'sine',
    staccato: false,
    chordOverlay: true,
    detuneCents: 7,
  },
  vault: {
    pattern: [0, 2, 0, 4, 1, 3, 0, 2],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'triangle',
    bassWave: 'triangle',
    staccato: true,
    percussive: true,
  },
  baron: {
    pattern: [0, 2, 4, 2, 3, 4, 1, 4],
    bassRatio: 0.5,
    accentEvery: 2,
    leadWave: 'triangle',
    bassWave: 'sine',
    staccato: false,
    chordOverlay: true,
    percussive: true,
  },
};

class CasinoAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  private sfxMuted = false;
  private musicMuted = true;
  private currentProfile: GameAudioProfile | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  setSfxMuted(muted: boolean) {
    this.sfxMuted = muted;
  }

  setMusicMuted(muted: boolean) {
    this.musicMuted = muted;
    if (muted) {
      this.stopMusic();
    } else if (this.currentProfile) {
      this.startMusic(this.currentProfile);
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number,
    detuneCents = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), now);
    if (detuneCents) {
      osc.detune.setValueAtTime(detuneCents, now);
    }
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  private playPercussion(volume = 0.03, delay = 0, pitch = 110) {
    this.playTone(pitch, 0.06, 'triangle', volume, delay, 42);
  }

  startMusic(profile: GameAudioProfile) {
    this.currentProfile = profile;
    this.stopMusic();
    if (this.musicMuted) return;

    const preset = STYLE_PRESETS[profile.style] ?? STYLE_PRESETS.vegas;
    const beatMs = Math.max(210, Math.round((60000 / Math.max(70, profile.tempoBpm)) * 0.68));
    this.stepIdx = 0;

    this.musicTimer = window.setInterval(() => {
      if (this.musicMuted) return;
      const idx = this.stepIdx;
      const noteIdx = preset.pattern[idx % preset.pattern.length] % profile.scale.length;
      const freq = profile.scale[noteIdx] ?? 261.6;
      const swing = preset.swingMs && idx % 2 === 1 ? preset.swingMs / 1000 : 0;

      // Bass foundation
      this.playTone(
        freq * preset.bassRatio,
        preset.staccato ? 0.16 : 0.34,
        preset.bassWave === 'sawtooth' ? 'triangle' : preset.bassWave,
        preset.bassWave === 'square' ? 0.014 : 0.022,
        swing,
        undefined,
        preset.detuneCents
      );

      // Lead melody accent
      if (idx % preset.accentEvery === 0) {
        this.playTone(
          freq,
          preset.staccato ? 0.1 : 0.24,
          preset.leadWave === 'sawtooth' ? 'triangle' : preset.leadWave,
          preset.leadWave === 'square' ? 0.011 : 0.016,
          swing + 0.03,
          undefined,
          preset.detuneCents ? -preset.detuneCents : 0
        );
      }

      // Soft chord shimmer for atmospheric/luxury worlds
      if (preset.chordOverlay && idx % 4 === 0) {
        const fifth = profile.scale[(noteIdx + 2) % profile.scale.length] ?? freq * 1.5;
        this.playTone(fifth, 0.42, 'sine', 0.009, 0.06);
      }

      // Rhythmic drum pulse for energetic worlds
      if (preset.percussive && idx % 2 === 0) {
        this.playPercussion(idx % 4 === 0 ? 0.026 : 0.016, swing, idx % 4 === 0 ? 115 : 185);
      }

      this.stepIdx += 1;
    }, beatMs);
  }

  stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playClick() {
    if (this.sfxMuted) return;
    this.playTone(540, 0.055, 'triangle', 0.045, 0, 380);
  }

  playSpinStart(profile: GameAudioProfile) {
    if (this.sfxMuted) return;
    const base = profile.scale[0] ?? 260;
    if (profile.style === 'space') {
      this.playTone(base * 0.75, 0.2, 'sine', 0.06, 0, base * 2.6);
      this.playTone(base * 1.5, 0.14, 'triangle', 0.04, 0.06, base * 3);
    } else if (profile.style === 'retro' || profile.style === 'inferno') {
      this.playTone(base * 0.9, 0.09, 'square', 0.035, 0, base * 1.5);
      this.playTone(base * 1.3, 0.1, 'triangle', 0.05, 0.06, base * 2);
    } else if (profile.style === 'dragon' || profile.style === 'aztec') {
      this.playTone(120, 0.18, 'triangle', 0.09, 0, 62);
      this.playTone(base, 0.15, 'triangle', 0.06, 0.04, base * 1.4);
    } else {
      this.playTone(base, 0.12, 'triangle', 0.07, 0, base * 1.6);
      this.playTone(base * 1.25, 0.12, 'sine', 0.05, 0.07, base * 2);
    }
  }

  playReelStop(reelIndex: number, profile: GameAudioProfile) {
    if (this.sfxMuted) return;
    const note = profile.scale[reelIndex % profile.scale.length] ?? 320;
    if (profile.style === 'retro') {
      this.playTone(180 + reelIndex * 22, 0.07, 'square', 0.045, 0, 95);
    } else if (profile.style === 'crystal' || profile.style === 'arcane') {
      this.playTone(note * 1.5, 0.12, 'sine', 0.05, 0, note * 1.42);
    } else {
      this.playTone(125 + reelIndex * 16, 0.08, 'triangle', 0.085, 0, 72);
      this.playTone(note, 0.09, 'sine', 0.03, 0.01);
    }
  }

  playCascadePop(step: number, profile: GameAudioProfile) {
    if (this.sfxMuted) return;
    const root = profile.scale[step % profile.scale.length] ?? 380;
    const pitchBoost = 1 + Math.min(step, 6) * 0.14;
    this.playTone(root * pitchBoost, 0.12, 'sine', 0.07, 0, root * pitchBoost * 1.35);
    this.playTone(root * pitchBoost * 1.5, 0.09, 'triangle', 0.045, 0.045);
  }

  playExpandWild(profile: GameAudioProfile) {
    if (this.sfxMuted) return;
    const base = profile.scale[0] ?? 260;
    this.playTone(base, 0.28, 'triangle', 0.075, 0, base * 2.5);
    this.playTone(base * 1.5, 0.22, 'sine', 0.055, 0.08, base * 3);
  }

  playWheelTick() {
    if (this.sfxMuted) return;
    this.playTone(760, 0.032, 'triangle', 0.04, 0, 520);
  }

  playChestOpen() {
    if (this.sfxMuted) return;
    this.playTone(220, 0.14, 'triangle', 0.075, 0, 140);
    [523.3, 659.3, 784, 1046.5].forEach((freq, i) => {
      this.playTone(freq, 0.22, 'sine', 0.065, 0.08 + i * 0.055);
    });
  }

  playFreeSpinsAward(profile: GameAudioProfile) {
    if (this.sfxMuted) return;
    const base = profile.winAccent || 523.3;
    [1, 1.25, 1.5, 1.875, 2].forEach((m, idx) => {
      this.playTone(base * m, 0.26, 'triangle', 0.08, idx * 0.065);
    });
  }

  playJackpot(profile: GameAudioProfile) {
    if (this.sfxMuted) return;
    const base = profile.winAccent || 523.3;
    const fanfare = [1, 1.25, 1.5, 2, 1.5, 2, 2.5, 3];
    fanfare.forEach((m, idx) => {
      this.playTone(base * m, 0.32, 'triangle', 0.09, idx * 0.08);
      this.playTone(base * m * 0.5, 0.34, 'sine', 0.05, idx * 0.08);
    });
  }

  playWin(tier: 'win' | 'big' | 'mega' | 'jackpot' = 'win', profile?: GameAudioProfile) {
    if (this.sfxMuted) return;
    if (tier === 'jackpot' && profile) {
      this.playJackpot(profile);
      return;
    }
    const base = profile?.winAccent || 523.3;
    const chords =
      tier === 'mega'
        ? [1, 1.25, 1.5, 2, 2.5]
        : tier === 'big'
          ? [1, 1.25, 1.5, 2]
          : [1, 1.25, 1.5];

    chords.forEach((mult, idx) => {
      this.playTone(base * mult, 0.22, 'triangle', 0.085, idx * 0.085);
      if (tier === 'mega') {
        this.playTone(base * mult * 0.5, 0.3, 'sine', 0.05, idx * 0.085);
      }
    });
  }

  playLoss() {
    if (this.sfxMuted) return;
    this.playTone(210, 0.14, 'sine', 0.04, 0, 165);
    this.playTone(160, 0.18, 'triangle', 0.03, 0.09, 125);
  }

  playBonus() {
    if (this.sfxMuted) return;
    [523.3, 659.3, 784, 1046.5].forEach((freq, idx) => {
      this.playTone(freq, 0.24, 'triangle', 0.08, idx * 0.07);
    });
  }
}

export const audioEngine = new CasinoAudioEngine();
