// Synthesised sound: propeller engine, wind rush, ring chime, cargo thump.
// No audio files — everything is oscillators and filtered noise, started on
// the first key press or click so the browser's autoplay rules stay happy.

export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = "sawtooth";
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(lp).connect(engineGain).connect(ctx.destination);
    engine.start();
    // Wind: looping noise through a bandpass that opens with airspeed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 700; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(bp).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function blip(freq, dur, type = "sine", vol = 0.16, slide = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }

  return {
    unlock: ensure,
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    // Engine note follows throttle; wind follows speed. Called per frame.
    update(f) {
      if (!ctx) return;
      const on = !muted && f.state === "flying";
      engine.frequency.value = 52 + f.throttle * 96 + f.speed * 0.12;
      engineGain.gain.value = on ? 0.028 + f.throttle * 0.05 : 0;
      windGain.gain.value = on ? Math.min(0.09, f.speed / 2400) : 0;
    },
    ring() { blip(880, 0.28); setTimeout(() => blip(1318, 0.4), 110); },
    drop() { blip(320, 0.35, "triangle", 0.14, -180); },
    gear() { blip(190, 0.16, "square", 0.07); },
    win() { [523, 659, 784, 1046].forEach((n, i) => setTimeout(() => blip(n, 0.5), i * 140)); },
    crash() { blip(110, 0.9, "sawtooth", 0.22, -80); },
    stall() { blip(1180, 0.12, "square", 0.05); },
  };
}
