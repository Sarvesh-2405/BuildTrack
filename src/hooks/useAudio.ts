import { useCallback, useEffect, useRef } from 'react';

export interface AudioController {
  playClick: () => void;
  playPlace: () => void;
  playRotate: () => void;
  playRemove: () => void;
  playInvalid: () => void;
  playHint: () => void;
  playCorrectConnect: () => void;
  playWhistle: () => void;
  playChug: () => void;
  playArrival: () => void;
  playCelebration: () => void;
  playTrainStartMusic: () => void;
  playTrainEndMusic: () => void;
  playReward: () => void;
  playBridgePartPlace: (partType: string) => void;
  playBridgeBuild: () => void;
  playDrawbridgeMove: () => void;
  playTunnelWhoosh: () => void;
  unlockAudio: () => void;
}

/**
 * 100% procedural Web Audio API sound effects + cheerful music box / xylophone background loop.
 * Works cleanly when muted or before user gesture (never throws).
 */
export function useAudio(musicEnabled: boolean, sfxEnabled: boolean): AudioController {
  const ctxRef = useRef<AudioContext | null>(null);
  const musicTimerRef = useRef<number | null>(null);
  const musicStepRef = useRef(0);
  const sfxRef = useRef(sfxEnabled);
  const musicRef = useRef(musicEnabled);

  sfxRef.current = sfxEnabled;
  musicRef.current = musicEnabled;

  const ensureContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        ctxRef.current = new AC();
      } catch {
        return null;
      }
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration: number,
      type: OscillatorType = 'sine',
      volume = 0.14,
      delay = 0,
      slideToFreq?: number,
    ) => {
      if (!sfxRef.current) return;
      const ctx = ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideToFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },
    [ensureContext],
  );

  // Cheerful kid-friendly xylophone melody loop (C major pentatonic)
  useEffect(() => {
    if (musicTimerRef.current !== null) {
      window.clearInterval(musicTimerRef.current);
      musicTimerRef.current = null;
    }

    if (!musicEnabled) return;

    const melody = [
      523.25, 659.25, 783.99, 659.25,
      880.0, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99,
      659.25, 587.33, 523.25, 0,
    ];
    const bass = [261.63, 0, 196.0, 0, 220.0, 0, 196.0, 0];

    musicTimerRef.current = window.setInterval(() => {
      if (!musicRef.current) return;
      const ctx = ctxRef.current;
      if (!ctx || ctx.state !== 'running') return;

      const step = musicStepRef.current++;
      const note = melody[step % melody.length];
      const bassNote = bass[step % bass.length];
      const now = ctx.currentTime;

      if (note > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      }

      if (bassNote > 0) {
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bassNote, now);
        bGain.gain.setValueAtTime(0.0001, now);
        bGain.gain.linearRampToValueAtTime(0.032, now + 0.03);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        bOsc.connect(bGain);
        bGain.connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.48);
      }
    }, 360);

    return () => {
      if (musicTimerRef.current !== null) {
        window.clearInterval(musicTimerRef.current);
        musicTimerRef.current = null;
      }
    };
  }, [musicEnabled]);

  useEffect(() => {
    return () => {
      if (musicTimerRef.current !== null) {
        window.clearInterval(musicTimerRef.current);
      }
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, []);

  const unlockAudio = useCallback(() => {
    ensureContext();
  }, [ensureContext]);

  const playClick = useCallback(() => {
    playTone(620, 0.07, 'triangle', 0.11, 0, 760);
  }, [playTone]);

  const playPlace = useCallback(() => {
    // Warm wooden clack + friendly marimba pop
    playTone(260, 0.08, 'triangle', 0.16, 0, 190);
    playTone(523.25, 0.12, 'sine', 0.13, 0.03, 659.25);
  }, [playTone]);

  const playRotate = useCallback(() => {
    playTone(440, 0.09, 'sine', 0.11, 0, 587.33);
  }, [playTone]);

  const playRemove = useCallback(() => {
    playTone(420, 0.1, 'sine', 0.1, 0, 260);
  }, [playTone]);

  const playInvalid = useCallback(() => {
    playTone(240, 0.14, 'triangle', 0.12, 0, 180);
    playTone(190, 0.16, 'triangle', 0.1, 0.09, 150);
  }, [playTone]);

  const playHint = useCallback(() => {
    playTone(587.33, 0.12, 'sine', 0.12, 0);
    playTone(880, 0.2, 'sine', 0.12, 0.1);
  }, [playTone]);

  const playCorrectConnect = useCallback(() => {
    playTone(523.25, 0.14, 'triangle', 0.14, 0);
    playTone(659.25, 0.14, 'triangle', 0.14, 0.09);
    playTone(783.99, 0.22, 'triangle', 0.16, 0.18);
  }, [playTone]);

  const playWhistle = useCallback(() => {
    // Classic warm two-tone wooden train "CHOO-CHOO!" chord
    const playChord = (startDelay: number, dur: number) => {
      playTone(587.33, dur, 'triangle', 0.12, startDelay);
      playTone(739.99, dur, 'sine', 0.09, startDelay);
      playTone(880.0, dur, 'sine', 0.08, startDelay);
    };
    playChord(0, 0.26);
    playChord(0.32, 0.44);
  }, [playTone]);

  const playChug = useCallback(() => {
    if (!sfxRef.current) return;
    const ctx = ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.075);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }, [ensureContext]);

  const playArrival = useCallback(() => {
    // Station bell ding-ding!
    playTone(1046.5, 0.35, 'sine', 0.14, 0);
    playTone(1318.5, 0.45, 'sine', 0.14, 0.16);
  }, [playTone]);

  const playCelebration = useCallback(() => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.28, 'triangle', 0.15, idx * 0.11);
    });
  }, [playTone]);

  // Helper that plays musical notes whenever either Music OR SFX is enabled
  const playMusicNote = useCallback(
    (
      freq: number,
      duration: number,
      type: OscillatorType = 'triangle',
      volume = 0.12,
      delay = 0,
    ) => {
      if (!musicRef.current && !sfxRef.current) return;
      const ctx = ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    },
    [ensureContext],
  );

  const playTrainStartMusic = useCallback(() => {
    // Joyful "All Aboard!" Train Departure Song: warm steam whistle + bouncy rolling railroad melody!
    // 1. Two-tone cheerful train whistle intro ("Choo-Choo!")
    const whistleChord = (t: number, dur: number) => {
      playMusicNote(587.33, dur, 'triangle', 0.11, t);
      playMusicNote(739.99, dur, 'sine', 0.08, t);
      playMusicNote(880.0, dur, 'sine', 0.07, t);
    };
    whistleChord(0.0, 0.22);
    whistleChord(0.28, 0.34);

    // 2. Bouncy railroad chug-along calliope melody (C major bright fanfare)
    const lead: Array<[number, number, number]> = [
      [523.25, 0.65, 0.18], // C5
      [659.25, 0.82, 0.18], // E5
      [783.99, 0.99, 0.18], // G5
      [1046.5, 1.16, 0.26], // C6
      [880.0, 1.42, 0.16],  // A5
      [783.99, 1.58, 0.18], // G5
      [659.25, 1.76, 0.18], // E5
      [783.99, 1.94, 0.36], // G5!
    ];
    for (const [freq, delay, dur] of lead) {
      playMusicNote(freq, dur, 'triangle', 0.12, delay);
    }
    // Walking bouncy train bassline
    const bassLine: Array<[number, number]> = [
      [261.63, 0.65],
      [196.0, 0.99],
      [261.63, 1.16],
      [220.0, 1.42],
      [196.0, 1.76],
      [261.63, 1.94],
    ];
    for (const [freq, delay] of bassLine) {
      playMusicNote(freq, 0.28, 'sine', 0.09, delay);
    }
  }, [playMusicNote]);

  const playTrainEndMusic = useCallback(() => {
    // Festive Station Arrival & Victory Train Song: brass station bell + joyful storybook victory tune!
    // 1. Classic Station Bell "Ding-Ding!"
    playMusicNote(1046.5, 0.42, 'sine', 0.13, 0.0);
    playMusicNote(1318.51, 0.48, 'sine', 0.12, 0.16);

    // 2. Happy Station Arrival Melody
    const victoryLead: Array<[number, number, number]> = [
      [523.25, 0.38, 0.16], // C5
      [659.25, 0.54, 0.16], // E5
      [783.99, 0.7, 0.18],  // G5
      [880.0, 0.88, 0.16],  // A5
      [783.99, 1.04, 0.18], // G5
      [1046.5, 1.24, 0.55], // C6 triumphant finish!
    ];
    for (const [freq, delay, dur] of victoryLead) {
      playMusicNote(freq, dur, 'triangle', 0.13, delay);
    }
    // Warm final shimmering C-major chord
    playMusicNote(523.25, 0.65, 'sine', 0.08, 1.24);
    playMusicNote(659.25, 0.65, 'sine', 0.08, 1.24);
    playMusicNote(783.99, 0.65, 'sine', 0.08, 1.24);
    playMusicNote(261.63, 0.7, 'sine', 0.09, 1.24);
  }, [playMusicNote]);

  const playReward = useCallback(() => {
    playTone(783.99, 0.14, 'sine', 0.14, 0);
    playTone(987.77, 0.14, 'sine', 0.14, 0.09);
    playTone(1174.66, 0.26, 'sine', 0.15, 0.18);
  }, [playTone]);

  const playBridgePartPlace = useCallback(
    (partType: string) => {
      if (partType === 'stone_block' || partType === 'support_column') {
        // Heavy satisfying stone thud + chime
        playTone(145, 0.14, 'triangle', 0.19, 0, 88);
        playTone(392, 0.12, 'sine', 0.1, 0.04, 440);
      } else if (partType === 'metal_beam' || partType === 'bridge_rail' || partType === 'drawbridge_leaf') {
        // Crisp toy steel clink
        playTone(680, 0.11, 'triangle', 0.14, 0, 860);
        playTone(1020, 0.14, 'sine', 0.09, 0.03, 940);
      } else if (partType === 'rainbow_span' || partType === 'suspension_cable') {
        // Magical sparkle / cable twang
        playTone(523.25, 0.14, 'sine', 0.12, 0, 783.99);
        playTone(880, 0.18, 'triangle', 0.11, 0.06, 1046.5);
      } else {
        // Warm wooden plank knock
        playTone(240, 0.09, 'triangle', 0.17, 0, 175);
        playTone(493.88, 0.12, 'sine', 0.12, 0.03, 587.33);
      }
    },
    [playTone],
  );

  const playBridgeBuild = useCallback(() => {
    // Playful multi-phase construction assembly sequence (pillars -> deck -> rails -> sparkle!)
    playTone(196, 0.18, 'triangle', 0.16, 0.0, 293.66);
    playTone(261.63, 0.16, 'triangle', 0.15, 0.22, 349.23);
    playTone(392.0, 0.16, 'triangle', 0.15, 0.45, 523.25);
    playTone(523.25, 0.18, 'sine', 0.14, 0.72);
    playTone(659.25, 0.18, 'sine', 0.14, 0.86);
    playTone(783.99, 0.24, 'triangle', 0.16, 1.0);
    playTone(1046.5, 0.36, 'sine', 0.16, 1.15);
  }, [playTone]);

  const playDrawbridgeMove = useCallback(() => {
    // Gentle mechanical gear whir + brass lock bell
    playTone(180, 0.28, 'sawtooth', 0.05, 0, 260);
    playTone(260, 0.32, 'triangle', 0.07, 0.25, 220);
    playTone(880, 0.22, 'sine', 0.12, 0.56);
  }, [playTone]);

  const playTunnelWhoosh = useCallback(() => {
    playTone(320, 0.22, 'sine', 0.08, 0, 180);
  }, [playTone]);

  return {
    playClick,
    playPlace,
    playRotate,
    playRemove,
    playInvalid,
    playHint,
    playCorrectConnect,
    playWhistle,
    playChug,
    playArrival,
    playCelebration,
    playTrainStartMusic,
    playTrainEndMusic,
    playReward,
    playBridgePartPlace,
    playBridgeBuild,
    playDrawbridgeMove,
    playTunnelWhoosh,
    unlockAudio,
  };
}
