/* Zero-dependency Web Audio Lofi synth player & cozy room micro-SFX. */
(() => {
  let ctx = null;
  let playing = false;
  let rainOn = false;
  let trackIndex = 0;
  let chordTimer = 0;
  let stepIdx = 0;
  let rainNode = null;
  let rainGain = null;
  let masterGain = null;
  const recording = new Audio();
  recording.loop = true;
  recording.volume = 0.35;
  const meow = new Audio('assets/audio/cat-silas.ogg');
  meow.volume = 0.48;

  const TRACKS = [
    {
      en: '01 · Midnight Study Desk',
      zh: '01 · 深夜自习书桌',
      tempoMs: 2200,
      chords: [
        [261.63, 329.63, 392.00, 493.88], // Cmaj7
        [220.00, 261.63, 329.63, 392.00], // Am7
        [174.61, 220.00, 261.63, 349.23], // Fmaj7
        [196.00, 246.94, 293.66, 349.23]  // G7
      ]
    },
    {
      en: '02 · Snowy Window & Warm Light',
      zh: '02 · 雪窗与暖灯',
      tempoMs: 2500,
      chords: [
        [293.66, 349.23, 440.00, 523.25], // Dm7
        [196.00, 246.94, 329.63, 392.00], // G6
        [261.63, 329.63, 392.00, 493.88], // Cmaj7
        [220.00, 261.63, 329.63, 415.30]  // Am/Ab
      ]
    },
    {
      en: '03 · Espresso & Cat Purrs',
      zh: '03 · 热浓缩与猫鼾',
      tempoMs: 2050,
      chords: [
        [233.08, 293.66, 349.23, 440.00], // Bbmaj7
        [196.00, 233.08, 293.66, 349.23], // Gm7
        [174.61, 207.65, 261.63, 311.13], // Fm7
        [207.65, 261.63, 311.13, 392.00]  // Abmaj7
      ]
    },
    {
      en: '04 · Beethoven · Piano Sonata No. 28',
      zh: '04 · 贝多芬 · 第28号钢琴奏鸣曲',
      url: 'assets/audio/piano.ogg',
      source: 'https://commons.wikimedia.org/wiki/File:Beethoven_-_Piano_Sonata_No._28_in_A_Major,_Op._101_-_II._Lebhaft._Marschm%C3%A4%C3%9Fig.ogg'
    },
    {
      en: '05 · Tuxedo Syncopaters · Afghanistan',
      zh: '05 · Tuxedo Syncopaters · Afghanistan',
      url: 'assets/audio/jazz.ogg',
      source: 'https://commons.wikimedia.org/wiki/File:%22Afghanistan%22_performed_by_Tuxedo_Syncopaters_~_Scratchy_INSTRUMENTAL_song_from_1920.ogg'
    },
    {
      en: '06 · MusicLM · Ambient Loop',
      zh: '06 · MusicLM · 环境音乐循环',
      url: 'assets/audio/ambient.mp3',
      source: 'https://commons.wikimedia.org/wiki/File:Hypnotic_ambient_electronic_music_by_MusicLM.mp3'
    }
  ];

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.45;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function playWarmChord(freqs) {
    if (!ctx || !playing) return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      // Slight Lofi tape pitch drift
      osc.frequency.setValueAtTime(f * (1 + (Math.random() - 0.5) * 0.003), now + idx * 0.035);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(780, now);

      g.gain.setValueAtTime(0.0001, now + idx * 0.035);
      g.gain.linearRampToValueAtTime(0.055, now + idx * 0.035 + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.1);

      osc.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      osc.start(now + idx * 0.035);
      osc.stop(now + 2.2);
    });
  }

  function scheduleLoop() {
    clearTimeout(chordTimer);
    if (!playing) return;
    const track = TRACKS[trackIndex];
    const chord = track.chords[stepIdx % track.chords.length];
    stepIdx++;
    playWarmChord(chord);
    chordTimer = setTimeout(scheduleLoop, track.tempoMs);
  }

  function updateRainAudio() {
    if (!rainOn) {
      if (rainGain && ctx) {
        rainGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
      }
      return;
    }
    if (!ensureContext()) return;
    if (!rainNode) {
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const out = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        out[i] = (lastOut + 0.014 * white) / 1.014; // soft deep winter snow-wind hush
        lastOut = out[i];
      }
      rainNode = ctx.createBufferSource();
      rainNode.buffer = noiseBuffer;
      rainNode.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;
      filter.Q.value = 0.7;

      rainGain = ctx.createGain();
      rainGain.gain.value = 0.0001;
      rainNode.connect(filter);
      filter.connect(rainGain);
      rainGain.connect(masterGain);
      rainNode.start();
    }
    rainGain.gain.setTargetAtTime(0.18, ctx.currentTime, 0.35);
  }

  // Subtle cozy sound effects
  function sfxBubble() {
    if (!ensureContext()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(760 + Math.random() * 180, now + 0.09);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function sfxPurr() {
    meow.currentTime = 0;
    meow.play().catch(() => {});
  }

  function sfxBrew() {
    if (!ensureContext()) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 1.1);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.35;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1400, now);
    f.frequency.linearRampToValueAtTime(650, now + 1.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    src.connect(f);
    f.connect(g);
    g.connect(masterGain);
    src.start(now);
  }

  function sfxClick(freq = 520) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.018, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.025);
  }

  window.studyAudio = {
    togglePlay() {
      ensureContext();
      playing = !playing;
      clearTimeout(chordTimer);
      if (!playing) recording.pause();
      else if (TRACKS[trackIndex].url) {
        recording.src = TRACKS[trackIndex].url;
        recording.play().catch(() => { playing = false; });
      } else scheduleLoop();
      return playing;
    },
    nextTrack(dir = 1) {
      clearTimeout(chordTimer);
      recording.pause();
      trackIndex = (trackIndex + dir + TRACKS.length) % TRACKS.length;
      stepIdx = 0;
      if (playing) {
        if (TRACKS[trackIndex].url) {
          recording.src = TRACKS[trackIndex].url;
          recording.play().catch(() => { playing = false; });
        } else scheduleLoop();
      }
      return TRACKS[trackIndex];
    },
    toggleRain() {
      rainOn = !rainOn;
      updateRainAudio();
      return rainOn;
    },
    getTrack() { return TRACKS[trackIndex]; },
    isPlaying() { return playing; },
    isRaining() { return rainOn; },
    sfxBubble,
    sfxPurr,
    sfxBrew,
    sfxClick
  };
})();
