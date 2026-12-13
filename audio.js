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
  let musicGain = null;
  let transitionTimer = null;
  let transitionVersion = 0;
  let warmTrackIndex = 0;
  let roomTone = 0;
  let fanGain = null;
  const recording = new Audio();
  recording.loop = true;
  recording.volume = 0.35;
  const meow = new Audio(window.libraryCycle ? 'assets/audio/cat-silas.mp3' : 'assets/audio/cat-silas.ogg');
  meow.volume = 0.48;
  const porcelain = window.libraryCycle && new Audio('assets/audio/cat-pearl.mp3');
  const familiar = window.libraryCycle && new Audio('assets/audio/cat-return.mp3');
  if (porcelain) {
    porcelain.volume = .30;
    familiar.volume = meow.volume;
  }
  let lastCat;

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
    },
    {
      en: '07 · Alexi Action · I Am a Robot',
      zh: '07 · Alexi Action · 我是机器人',
      url: 'assets/audio/robot-synthwave.mp3',
      source: 'https://commons.wikimedia.org/wiki/File:Alexi_Action_-_I_Am_a_Robot_(Dark_Synthwave).ogg'
    }
  ];
  const awakenedTrackIndex = TRACKS.length - 1;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.45;
      masterGain.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 1;
      musicGain.connect(masterGain);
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
      g.connect(musicGain);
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

  function sfxPurr(robot = false) {
    const sound = robot && porcelain ? porcelain : window.libraryCycle?.returned ? familiar : meow;
    if (lastCat && lastCat !== sound) lastCat.pause();
    lastCat = sound;
    sound.currentTime = 0;
    sound.play().catch(() => {});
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

  function setSynthLevel(level, seconds = 0) {
    if (!ctx || !musicGain) return;
    const gain = musicGain.gain;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(gain.value, ctx.currentTime);
    if (seconds) gain.linearRampToValueAtTime(level, ctx.currentTime + seconds);
    else gain.setValueAtTime(level, ctx.currentTime);
  }

  function cancelMusicTransition() {
    transitionVersion++;
    clearTimeout(transitionTimer);
    recording.volume = 0.35;
    setSynthLevel(1);
  }

  function notifyMusicChange() {
    document.dispatchEvent(new Event('study-music-change'));
  }

  function fadeRecording(target, duration, version, done) {
    const started = performance.now();
    const initial = recording.volume;
    function step() {
      if (version !== transitionVersion) return;
      const progress = Math.min(1, (performance.now() - started) / duration);
      recording.volume = Math.max(0, Math.min(1, initial + (target - initial) * progress));
      if (progress < 1) transitionTimer = setTimeout(step, 40);
      else if (done) done();
    }
    step();
  }

  function startRecording() {
    recording.src = TRACKS[trackIndex].url;
    const version = transitionVersion;
    recording.play().catch(() => {
      if (version !== transitionVersion) return;
      playing = false;
      updateRoomTone();
      notifyMusicChange();
    });
  }

  // A low pair of detuned harmonics slowly beats against the warm chords.
  // This layer belongs to the music, so pausing also silences the machinery.
  function updateRoomTone() {
    if (!ctx || !window.libraryCycle) return;
    if (!fanGain && playing && roomTone > 0) {
      fanGain = ctx.createGain();
      fanGain.gain.value = 0;
      fanGain.connect(masterGain);
      for (const frequency of [82.4, 83.1, 164.8]) {
        const fan = ctx.createOscillator();
        fan.frequency.value = frequency;
        fan.connect(fanGain);
        fan.start();
      }
    }
    if (fanGain) fanGain.gain.setTargetAtTime(playing ? roomTone : 0, ctx.currentTime, playing ? .48 : .04);
  }

  function setRoomTone(count, returned, cold) {
    roomTone = cold ? 0 : (returned ? .006 : 0) + Math.max(0, count - 2) * .008;
    updateRoomTone();
  }

  function switchToAwakenedTrack() {
    warmTrackIndex = trackIndex === awakenedTrackIndex ? 0 : trackIndex;
    changeRoomTrack(awakenedTrackIndex);
  }

  function changeRoomTrack(index) {
    if (trackIndex === index) return;
    cancelMusicTransition();
    const version = transitionVersion;
    const previousWasRecording = Boolean(TRACKS[trackIndex].url);
    trackIndex = index;
    stepIdx = 0;
    clearTimeout(chordTimer);

    if (!playing) {
      recording.pause();
      return;
    }

    function fadeInNewTrack() {
      if (version !== transitionVersion || !playing) return;
      recording.pause();
      if (!TRACKS[index].url) {
        setSynthLevel(0);
        scheduleLoop();
        setSynthLevel(1, 1.4);
        return;
      }
      recording.src = TRACKS[index].url;
      recording.volume = 0;
      recording.play().then(() => {
        if (version === transitionVersion && playing) fadeRecording(0.35, 1400, version);
      }).catch(() => {
        if (version !== transitionVersion) return;
        playing = false;
        updateRoomTone();
        recording.volume = 0.35;
        notifyMusicChange();
      });
    }

    if (previousWasRecording) {
      fadeRecording(0, 800, version, fadeInNewTrack);
    } else {
      setSynthLevel(0, 0.8);
      transitionTimer = setTimeout(fadeInNewTrack, 800);
    }
  }

  window.studyAudio = {
    togglePlay() {
      ensureContext();
      cancelMusicTransition();
      playing = !playing;
      updateRoomTone();
      clearTimeout(chordTimer);
      if (!playing) {
        recording.pause();
        setSynthLevel(0, 0.1);
      } else {
        setSynthLevel(1);
        if (TRACKS[trackIndex].url) startRecording();
        else scheduleLoop();
      }
      return playing;
    },
    nextTrack(dir = 1) {
      cancelMusicTransition();
      clearTimeout(chordTimer);
      recording.pause();
      trackIndex = (trackIndex + dir + TRACKS.length) % TRACKS.length;
      stepIdx = 0;
      if (playing) {
        if (TRACKS[trackIndex].url) startRecording();
        else scheduleLoop();
      }
      return TRACKS[trackIndex];
    },
    switchToAwakenedTrack,
    restoreWarmTrack() { changeRoomTrack(warmTrackIndex); },
    setRoomTone,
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
