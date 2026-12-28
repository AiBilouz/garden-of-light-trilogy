/* =========================================================================
   audio.js — Gentle Islamic/Andalusian Web Audio Synthesizer & Arabic TTS
   100% Procedural & Offline-Safe | Per-Character Arabic Voice Read-Aloud
   ========================================================================= */

window.SoundFX = (function () {
  let ctx = null;
  let muted = false;
  let musicMuted = false;
  let ducked = false;
  let musicTimer = null;
  let musicMode = 'title';
  let stepIndex = 0;

  const SCALES = {
    title:       [293.66, 329.63, 369.99, 392.00, 440.00, 493.88, 554.37, 587.33], // Warm Peaceful D
    courtyard:   [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25], // Gentle Sunlit Pentatonic
    night:       [220.00, 246.94, 293.66, 329.63, 392.00, 440.00, 493.88, 587.33], // Starry Night Contemplation
    celebration: [329.63, 392.00, 440.00, 493.88, 587.33, 659.25, 783.99, 880.00]  // Joyful Noor
  };

  const MELODIES = {
    title:       [0, 2, 4, 3, 2, 1, 0, -1, 4, 5, 4, 3, 2, 3, 1, 0],
    courtyard:   [0, 2, 3, 4, 5, 4, 3, 2, 0, 3, 4, 5, 6, 5, 3, 2],
    night:       [0, 2, 3, 5, 4, 2, 1, -1, 3, 4, 5, 6, 5, 3, 2, 0],
    celebration: [0, 1, 2, 4, 5, 4, 3, 2, 4, 5, 6, 7, 6, 5, 4, 2]
  };

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function playOud(freq, time, duration = 0.52, vol = 0.055) {
    if (!ctx || muted) return;
    const gScale = ducked ? 0.25 : 1;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const g2 = ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1650, time);
    filter.frequency.exponentialRampToValueAtTime(340, time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol * gScale, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0007, time + duration);
    g2.gain.value = 0.18;

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(time); osc2.start(time);
    osc.stop(time + duration + 0.03); osc2.stop(time + duration + 0.03);
  }

  function playNey(freq, time, duration = 0.95, vol = 0.022) {
    if (!ctx || muted) return;
    const gScale = ducked ? 0.25 : 1;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.linearRampToValueAtTime(freq * 1.005, time + duration * 0.5);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol * gScale, time + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0006, time + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  function tone(freq, delay = 0, duration = 0.30, vol = 0.095, type = 'sine') {
    const c = ensureCtx();
    if (!c || muted) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0008, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0007, t + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function startMusic(mode = 'title') {
    musicMode = SCALES[mode] ? mode : 'title';
    if (musicTimer) return;
    musicTimer = setInterval(() => {
      if (muted || musicMuted || !ctx || ctx.state !== 'running') return;
      const scale = SCALES[musicMode] || SCALES.title;
      const mel = MELODIES[musicMode] || MELODIES.title;
      const noteIdx = mel[stepIndex % mel.length];
      const now = ctx.currentTime + 0.02;
      if (noteIdx >= 0 && scale[noteIdx]) {
        playOud(scale[noteIdx], now, 0.56, 0.048);
        if (stepIndex % 4 === 0) {
          playNey(scale[Math.min(scale.length - 1, noteIdx + 2)] * 0.5, now + 0.06, 0.95, 0.018);
        }
      }
      stepIndex++;
    }, 560);
  }

  function setMusicMode(mode) {
    if (SCALES[mode]) musicMode = mode;
  }

  function unlock() {
    ensureCtx();
    if (!musicMuted && !muted) startMusic(musicMode);
  }

  return {
    unlock,
    setMusicMode,
    setDuck(on) { ducked = !!on; },
    isMuted() { return muted; },
    isMusicMuted() { return musicMuted; },
    toggleMute() {
      muted = !muted;
      if (!muted) unlock();
      return muted;
    },
    toggleMusic() {
      musicMuted = !musicMuted;
      if (!musicMuted && !muted) unlock();
      return musicMuted;
    },
    click()   { tone(540, 0, 0.08, 0.07, 'triangle'); },
    step()    { tone(190 + Math.random() * 25, 0, 0.05, 0.028, 'sine'); },
    star()    { tone(587.33, 0, 0.16, 0.10, 'triangle'); tone(783.99, 0.08, 0.22, 0.10, 'sine'); tone(1046.5, 0.16, 0.32, 0.09, 'sine'); },
    lantern() { tone(440, 0, 0.22, 0.09, 'triangle'); tone(659.25, 0.09, 0.28, 0.09, 'sine'); tone(880, 0.18, 0.35, 0.08, 'sine'); },
    water()   { tone(480, 0, 0.09, 0.07, 'sine'); tone(690, 0.07, 0.12, 0.07, 'sine'); tone(840, 0.14, 0.14, 0.05, 'sine'); },
    hoopoe()  { tone(740, 0, 0.09, 0.08, 'sine'); tone(920, 0.10, 0.09, 0.08, 'sine'); tone(780, 0.21, 0.13, 0.07, 'sine'); },
    deed()    { tone(523.25, 0, 0.18, 0.09, 'triangle'); tone(659.25, 0.10, 0.20, 0.09, 'triangle'); tone(783.99, 0.20, 0.30, 0.10, 'sine'); },
    greet()   { tone(523.25, 0, 0.12, 0.08, 'sine'); tone(659.25, 0.10, 0.18, 0.08, 'triangle'); },
    wrong()   { tone(260, 0, 0.16, 0.08, 'triangle'); tone(215, 0.12, 0.20, 0.07, 'triangle'); },
    success() { tone(523.25, 0, 0.14, 0.09, 'triangle'); tone(659.25, 0.10, 0.16, 0.09, 'triangle'); tone(783.99, 0.20, 0.28, 0.10, 'sine'); },
    victory() {
      [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, i * 0.10, 0.36, 0.10, i % 2 === 0 ? 'triangle' : 'sine');
      });
    },
    note(freq) { tone(freq, 0, 0.34, 0.11, 'triangle'); }
  };
})();

window.VoiceReader = (function () {
  const PROFILES = {
    hero:      { female: false, pitch: 1.22, rate: 0.94 },
    youssef:   { female: false, pitch: 1.22, rate: 0.94 },
    amina:     { female: true,  pitch: 1.28, rate: 0.94 },
    hoopoe:    { female: true,  pitch: 1.46, rate: 1.00 },
    grandpa:   { female: false, pitch: 0.84, rate: 0.85 },
    khadija:   { female: true,  pitch: 1.02, rate: 0.90 },
    bilal:     { female: false, pitch: 0.96, rate: 0.92 },
    zaynab:    { female: true,  pitch: 0.92, rate: 0.86 },
    salim:     { female: false, pitch: 0.94, rate: 0.92 },
    anas:      { female: false, pitch: 1.15, rate: 0.95 },
    keeper:    { female: false, pitch: 0.82, rate: 0.84 },
    nooruddin: { female: false, pitch: 0.86, rate: 0.86 },
    narrator:  { female: true,  pitch: 1.00, rate: 0.88 }
  };

  function pickArabicVoice(wantFemale) {
    if (!('speechSynthesis' in window)) return null;
    const voices = speechSynthesis.getVoices().filter(v => /^ar/i.test(v.lang));
    if (!voices.length) return null;
    const ordered = [
      ...voices.filter(v => /ar[-_]MA/i.test(v.lang)),
      ...voices.filter(v => /ar[-_](SA|EG|AE)/i.test(v.lang)),
      ...voices
    ];
    const femRe = /Mouna|Zariyah|Salma|Hoda|Amina|Fatima|Laila|Rana|Sana|Noura|Amany|Mariam|Zeina|Hala|female/i;
    const malRe = /Jamal|Hamed|Shakir|Naayf|Omar|Bassel|Taim|Khalid|Rami|Hamdan|Moaz|Majed|male/i;
    return ordered.find(v => (wantFemale ? femRe : malRe).test(v.name) && !(wantFemale ? malRe : femRe).test(v.name)) || ordered[0];
  }

  function cleanArabic(text) {
    return String(text || '')
      .replace(/ﷺ/g, 'صلّى الله عليه وسلّم')
      .replace(/۝/g, '، ')
      .replace(/[«»""()✨🌙💎⭐💛🕌📖🎯🔍🐦🦊🧭👑🎉🏆]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  return {
    speak(text, speakerKey = 'narrator') {
      try {
        if (!('speechSynthesis' in window) || !text) return false;
        speechSynthesis.cancel();
        const cleaned = cleanArabic(text);
        if (!cleaned) return false;
        const prof = PROFILES[speakerKey] || PROFILES.narrator;
        const utt = new SpeechSynthesisUtterance(cleaned);
        const v = pickArabicVoice(prof.female);
        if (v) utt.voice = v;
        utt.lang = v ? v.lang : 'ar-SA';
        utt.pitch = prof.pitch;
        utt.rate = prof.rate;
        utt.onstart = () => window.SoundFX && window.SoundFX.setDuck(true);
        utt.onend = utt.onerror = () => window.SoundFX && window.SoundFX.setDuck(false);
        speechSynthesis.speak(utt);
        return true;
      } catch {
        return false;
      }
    },
    stop() {
      try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch {}
      if (window.SoundFX) window.SoundFX.setDuck(false);
    }
  };
})();
