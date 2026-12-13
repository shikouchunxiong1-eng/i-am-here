/* Zero-dependency Web Audio Lofi synth player & cozy room micro-SFX. */
(() => {
  let ctx = null;
  const loopEdition = Boolean(window.libraryCycle);
  // Only the listener changes this preference. A suspended context is waiting
  // for a gesture, and a scene change may select a track while still paused.
  let playing = loopEdition;
  let rainOn = false;
  let trackIndex = 0;
  let rainNode = null;
  let rainGain = null;
  let masterGain = null;
  let musicGain = null;
  let analyser, bins;
  let current = null;
  let pending = null;
  let resumeAt = 0;
  let pausedBuffer = null;
  let legacyFadeTimer;
  const voices = new Set();
  let warmTrackIndex = 0;
  let roomTone = 0;
  let fanGain = null;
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
  const returnedTrackIndex = TRACKS.length;
  if (loopEdition) {
    TRACKS.push({en: '08 · A Light Left On', zh: '08 · 留着的灯', url: 'assets/audio/a-light-left-on.mp3'});
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.45;
      masterGain.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.connect(masterGain);
      if (loopEdition) {
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.minDecibels = -83;
        analyser.maxDecibels = -20;
        bins = new Uint8Array(analyser.frequencyBinCount);
        musicGain.connect(analyser);
        ctx.addEventListener('statechange', () => {
          if (playing && ctx.state === 'running' && current?.index !== trackIndex && !pending) startTrack();
          notifyMusicChange();
        });
      }
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
    return ctx;
  }

  function playWarmChord(freqs, output) {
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
      g.connect(output);
      osc.start(now + idx * 0.035);
      osc.stop(now + 2.2);
    });
  }

  function scheduleLoop(voice) {
    const track = TRACKS[voice.index];
    if (ctx.state === 'running' || !loopEdition) {
      playWarmChord(track.chords[voice.step % track.chords.length], voice.gain);
      voice.step++;
    }
    voice.timer = setTimeout(() => scheduleLoop(voice), track.tempoMs);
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

  function notifyMusicChange() {
    document.dispatchEvent(new Event('study-music-change'));
  }

  function spectrum(reduced) {
    if (!analyser || !playing || !current || ctx.state !== 'running' || current.stream?.paused) return null;
    if (reduced) return [2, 5, 7, 4, 2];
    analyser.getByteFrequencyData(bins);
    let start = 1;
    return [150, 330, 550, 1000, 3200].map(hz => {
      const end = Math.ceil(hz * analyser.fftSize / ctx.sampleRate);
      let peak = 0;
      while (start < end) peak = Math.max(peak, bins[start++]);
      return 1 + Math.round(6 * peak / 255);
    });
  }

  function stopVoice(voice) {
    clearTimeout(voice.timer);
    voice.source?.stop();
    voice.stream?.pause();
    voice.gain.disconnect();
    voices.delete(voice);
  }

  function fadeOut(voice, seconds) {
    clearTimeout(voice.timer);
    const gain = voice.gain.gain;
    const level = gain.value;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(level, ctx.currentTime);
    gain.linearRampToValueAtTime(0, ctx.currentTime + seconds);
    voice.timer = setTimeout(() => stopVoice(voice), seconds * 1000 + 40);
  }

  // Stream the long optional recordings. The two automatic scene changes use
  // buffer sources in the already unlocked context, even after a long rewind.
  function streamTrack(voice, track) {
    const el = voice.stream = new Audio();
    el.loop = true;
    el.src = track.url;
    if (resumeAt) el.currentTime = resumeAt;
    // A file opened directly has an opaque origin. Browsers can play local
    // recordings, but will mute them if they are routed through Web Audio.
    if (location.protocol === 'file:') el.volume = .35;
    else ctx.createMediaElementSource(el).connect(voice.gain);
    el.addEventListener('playing', notifyMusicChange);
    el.play().catch(() => {
      if (voice === current && playing) notifyMusicChange();
    });
  }

  async function startTrack(fade = .12) {
    if (!playing || !ensureContext() || (loopEdition && ctx.state !== 'running')) return;
    const index = trackIndex;
    const track = TRACKS[index];
    const request = pending = new AbortController();
    let buffer = pausedBuffer;
    pausedBuffer = null;
    if (!buffer && loopEdition && index >= awakenedTrackIndex && location.protocol !== 'file:') {
      try {
        const res = await fetch(track.url, {signal: request.signal});
        if (!res.ok) throw new Error(res.statusText);
        buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      } catch (error) {
        if (!request.signal.aborted) console.warn('Using streamed audio for', track.url, error);
      }
    }
    // A pause or another selection supersedes an unfinished download/decode.
    if (request !== pending || !playing) return;
    pending = null;
    if (current) fadeOut(current, fade);
    const gain = ctx.createGain();
    gain.connect(musicGain);
    const now = ctx.currentTime;
    const voice = current = { index, gain, started: now - resumeAt, step: resumeAt };
    voices.add(voice);
    const level = buffer ? (index === returnedTrackIndex ? .41 : .30) : track.url ? .78 : 1;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + fade);
    if (buffer) {
      const source = voice.source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start(now, resumeAt);
    } else if (track.url) {
      streamTrack(voice, track);
    } else {
      scheduleLoop(voice);
    }
    notifyMusicChange();
  }

  function cancelPending() {
    clearTimeout(legacyFadeTimer);
    pending?.abort();
    pending = null;
  }

  function pauseMusic() {
    cancelPending();
    if (current?.index === trackIndex) {
      pausedBuffer = current.source?.buffer;
      resumeAt = pausedBuffer ? (ctx.currentTime - current.started) % pausedBuffer.duration
        : current.stream?.currentTime ?? current.step;
    }
    current = null;
    for (const voice of voices) stopVoice(voice);
  }

  function changeRoomTrack(index, isSceneChange = true) {
    if (trackIndex === index) return;
    cancelPending();
    trackIndex = index;
    resumeAt = 0;
    pausedBuffer = null;
    if (!loopEdition && current && index === awakenedTrackIndex && isSceneChange) {
      // Keep the original single-awakening edition's fade to silence.
      fadeOut(current, .8);
      current = null;
      legacyFadeTimer = setTimeout(() => startTrack(1.4), 800);
    } else if (playing) {
      startTrack(isSceneChange ? 1.25 : .18);
    }
    notifyMusicChange();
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

  window.studyAudio = {
    togglePlay() {
      playing = !playing;
      if (playing) startTrack();
      else pauseMusic();
      updateRoomTone();
      notifyMusicChange();
      return playing;
    },
    nextTrack(dir = 1) {
      // Keep the new score a surprise until the room has returned once.
      const count = loopEdition && !window.libraryCycle.returned ? returnedTrackIndex : TRACKS.length;
      changeRoomTrack((trackIndex + dir + count) % count, false);
      return TRACKS[trackIndex];
    },
    switchToAwakenedTrack,
    restoreWarmTrack() { changeRoomTrack(loopEdition ? returnedTrackIndex : warmTrackIndex); },
    spectrum,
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

  if (loopEdition) {
    function unlock(event) {
      if (!playing || event.target?.id === 'playTrackBtn') return;
      if (event.type === 'touchend' && event.target?.id === 'studyCanvas') return;
      if (!ctx || ctx.state !== 'running') ensureContext();
      if (current?.stream?.paused) current.stream.play().catch(() => {});
    }
    // Click bubbles after the shelf's own toggle, so clicking the gramophone
    // first can opt out without a brief burst of music.
    for (const name of ['click', 'keydown', 'touchend']) {
      document.addEventListener(name, unlock, { passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && playing && ctx?.state !== 'running') ensureContext();
    });
    startTrack();
  }
})();
