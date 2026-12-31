(() => {
  'use strict';

  const PREFS_KEY = 'plain-ludo-audio-v1';

  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let musicTimer = null;
  let stepIndex = 0;

  // Cozy pentatonic melody & warm bass loop (frequencies in Hz, null = rest)
  const BPM = 94;
  const STEP_MS = (60 / BPM / 2) * 1000; // eighth notes

  // 32-step (4 bar) C-major / F-major / G-major gentle music-box pattern
  const MELODY = [
    523.25, null, 659.25, 783.99, null, 659.25, 587.33, null,
    523.25, null, 440.00, 523.25, null, 392.00, null, null,
    698.46, null, 659.25, 523.25, null, 587.33, 659.25, null,
    587.33, null, 523.25, 440.00, null, 392.00, null, null
  ];

  const BASS = [
    130.81, null, null, null, 196.00, null, null, null,
    130.81, null, null, null, 164.81, null, null, null,
    174.61, null, null, null, 220.00, null, null, null,
    196.00, null, null, null, 146.83, null, null, null
  ];

  const CHORD_PAD = [
    [261.63, 329.63, 392.00], // C
    [261.63, 329.63, 392.00], // C
    [174.61, 220.00, 261.63], // F
    [196.00, 246.94, 293.66]  // G
  ];

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return { sfxOn: true, musicOn: true };
      const parsed = JSON.parse(raw);
      return {
        sfxOn: parsed.sfxOn !== false,
        musicOn: parsed.musicOn !== false
      };
    } catch (_) {
      return { sfxOn: true, musicOn: true };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ sfxOn, musicOn }));
    } catch (_) {
      // Ignore storage errors
    }
  }

  const initialPrefs = loadPrefs();
  let sfxOn = initialPrefs.sfxOn;
  let musicOn = initialPrefs.musicOn;
  let musicRequested = false;

  function ensureContext() {
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = musicOn ? 0.13 : 0.0;
      musicGain.connect(masterGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = sfxOn ? 0.9 : 0.0;
      sfxGain.connect(masterGain);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (musicOn && musicRequested && !musicTimer) {
      startMusicLoop();
    }
  }

  function setSfxOn(enabled) {
    sfxOn = Boolean(enabled);
    savePrefs();
    if (sfxGain && ctx) {
      sfxGain.gain.setTargetAtTime(sfxOn ? 0.9 : 0.0, ctx.currentTime, 0.02);
    }
    if (sfxOn) playClick();
  }

  function setMusicOn(enabled) {
    musicOn = Boolean(enabled);
    savePrefs();
    ensureContext();
    if (musicGain && ctx) {
      musicGain.gain.setTargetAtTime(musicOn ? 0.13 : 0.0, ctx.currentTime, 0.08);
    }
    if (musicOn && musicRequested) {
      startMusicLoop();
    } else {
      stopMusicLoop();
    }
  }

  function startMusic() {
    musicRequested = true;
    if (!musicOn) return;
    const c = ensureContext();
    if (!c || c.state !== 'running') return;
    startMusicLoop();
  }

  function stopMusic() {
    musicRequested = false;
    stopMusicLoop();
  }

  function startMusicLoop() {
    if (musicTimer || !ctx || !musicOn) return;
    if (musicGain) {
      musicGain.gain.setTargetAtTime(0.13, ctx.currentTime, 0.15);
    }
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || !musicOn) return;
      const now = ctx.currentTime;
      const idx = stepIndex % MELODY.length;

      // Soft marimba-like melody pluck
      const mFreq = MELODY[idx];
      if (mFreq) {
        playTone(mFreq, 'sine', 0.24, 0.34, now, musicGain, 0.015);
        playTone(mFreq * 2, 'triangle', 0.05, 0.14, now, musicGain, 0.01);
      }

      // Warm bass note
      const bFreq = BASS[idx];
      if (bFreq) {
        playTone(bFreq, 'triangle', 0.28, 0.55, now, musicGain, 0.02);
      }

      // Gentle chord pad at the start of each bar
      if (idx % 8 === 0) {
        const chord = CHORD_PAD[Math.floor(idx / 8)];
        for (const f of chord) {
          playTone(f, 'sine', 0.075, 1.45, now, musicGain, 0.14);
        }
      }

      stepIndex += 1;
    }, STEP_MS);
  }

  function stopMusicLoop() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  // Helper: clean envelope tone
  function playTone(freq, type, peakGain, duration, startTime, destination, attack = 0.008) {
    if (!ctx || !destination) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  // Helper: short filtered noise burst (wooden rattle/tap)
  function playNoiseBurst(duration, freq, q, peakGain, startTime) {
    if (!ctx || !sfxGain) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);

    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  // Public Sound Effects
  function playClick() {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    playTone(620, 'triangle', 0.14, 0.06, now, sfxGain, 0.004);
  }

  function playDiceRoll() {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Tactile wooden dice clacks synchronized to ~0.4s animation
    const times = [0.0, 0.06, 0.125, 0.195, 0.27, 0.34];
    times.forEach((offset, i) => {
      const pitch = 700 + (i % 3) * 260 + Math.random() * 140;
      playNoiseBurst(0.045, pitch, 3.2, 0.32, now + offset);
      playTone(220 + (i % 2) * 55, 'triangle', 0.08, 0.04, now + offset, sfxGain, 0.002);
    });
  }

  function playDiceLand(value) {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    if (value === 6) {
      playTone(523.25, 'triangle', 0.22, 0.14, now, sfxGain, 0.005);
      playTone(783.99, 'sine', 0.22, 0.22, now + 0.055, sfxGain, 0.006);
    } else {
      playTone(320 + value * 28, 'triangle', 0.18, 0.09, now, sfxGain, 0.004);
    }
  }

  function playHop(stepIdx = 0) {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const baseFreq = 340 + (stepIdx % 6) * 32;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.42, now + 0.075);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  function playExitYard() {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    playTone(392.00, 'triangle', 0.22, 0.12, now, sfxGain, 0.005);
    playTone(587.33, 'sine', 0.24, 0.18, now + 0.07, sfxGain, 0.006);
  }

  function playCapture() {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Playful downward bonk + crisp accent pop
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.22);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.27);

    playTone(659.25, 'triangle', 0.18, 0.14, now + 0.16, sfxGain, 0.005);
  }

  function playNoMoves() {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    playTone(310, 'sine', 0.16, 0.12, now, sfxGain, 0.006);
    playTone(240, 'sine', 0.16, 0.18, now + 0.11, sfxGain, 0.006);
  }

  function playThreeSixes() {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    playTone(440, 'triangle', 0.18, 0.1, now, sfxGain, 0.005);
    playTone(349.23, 'triangle', 0.18, 0.1, now + 0.11, sfxGain, 0.005);
    playTone(261.63, 'triangle', 0.22, 0.24, now + 0.22, sfxGain, 0.005);
  }

  function playHome() {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((f, i) => {
      playTone(f, 'triangle', 0.2, 0.24, now + i * 0.065, sfxGain, 0.006);
    });
  }

  function playWin() {
    if (!sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const fanfare = [
      [523.25, 0.00, 0.16],
      [659.25, 0.11, 0.16],
      [783.99, 0.22, 0.16],
      [1046.50, 0.34, 0.48],
      [783.99, 0.34, 0.42],
      [659.25, 0.34, 0.42]
    ];
    for (const [f, t, d] of fanfare) {
      playTone(f, 'triangle', 0.22, d, now + t, sfxGain, 0.008);
    }
  }

  // Unlock on first pointer interaction anywhere on iPad Safari
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('click', unlock, { passive: true });

  window.LudoAudio = {
    get sfxOn() { return sfxOn; },
    get musicOn() { return musicOn; },
    unlock,
    setSfxOn,
    setMusicOn,
    startMusic,
    stopMusic,
    playClick,
    playDiceRoll,
    playDiceLand,
    playHop,
    playExitYard,
    playCapture,
    playNoMoves,
    playThreeSixes,
    playHome,
    playWin
  };
})();
