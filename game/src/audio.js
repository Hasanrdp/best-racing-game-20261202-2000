// Sound, synthesized live with WebAudio — no audio files. Engine hum,
// tyre skid, pickup chime, countdown beeps and a finish jingle. Everything
// is guarded so the game still runs where audio is unavailable, and the
// context only starts after a user gesture (or a shot staging call).

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // Engine: two detuned saws through a low-pass, pitch follows speed.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 28;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();
      // Skid: looped filtered noise, gain follows drift.
      const noiseLen = ctx.sampleRate * 0.5;
      const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buffer;
      skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      skidSrc.start();
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  }

  function beep(freq, dur, type = 'sine', vol = 0.22, when = 0) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  const api = {
    resume,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    // Called every frame with the player car's speed and state.
    engine(speedNorm, drifting, racing) {
      if (!ensure()) return;
      const target = racing && !muted ? 0.05 + speedNorm * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      const freq = 52 + speedNorm * 165 + (drifting ? 22 : 0);
      engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.06);
      skidGain.gain.setTargetAtTime(drifting && racing ? 0.055 : 0, ctx.currentTime, 0.05);
    },
    count(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.16, 'square', 0.16);
    },
    pickup() {
      beep(660, 0.1, 'sine', 0.2);
      beep(990, 0.16, 'sine', 0.2, 0.07);
    },
    lap() {
      beep(523, 0.12, 'triangle', 0.22);
      beep(784, 0.2, 'triangle', 0.22, 0.1);
    },
    overtake() {
      beep(1175, 0.07, 'sine', 0.1);
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.28, 'triangle', 0.22, i * 0.13));
    },
    startMusic() {
      if (!ensure() || musicTimer) return;
      // A low, driving bass loop: roots of Am – F – C – G, eighth notes.
      const roots = [55, 43.65, 65.41, 49];
      const notes = [110, 130.81, 164.81, 196];
      musicStep = 0;
      musicTimer = setInterval(() => {
        if (muted || !ctx) return;
        const bar = Math.floor(musicStep / 8) % 4;
        const step = musicStep % 8;
        const freq = step % 2 === 0 ? roots[bar] : notes[(bar + step) % 4];
        beep(freq, 0.22, 'triangle', 0.055);
        musicStep++;
      }, 190);
    },
    stopMusic() {
      if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
  return api;
}
