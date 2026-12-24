// All sound is synthesised here; there are no audio files.
const Sound = (() => {
  let ac, out, noise, muted = false, next = 0, step = 0;
  function init() {
    if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + 0.1;
    setInterval(music, 60);
  }
  function env(t, v, len) {
    const g = ac.createGain();
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    g.connect(out); return g;
  }
  function tone(type, f0, f1, len, v, t = ac.currentTime) {
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    o.connect(env(t, v, len)); o.start(t); o.stop(t + len);
  }
  function hiss(freq, len, v, t = ac.currentTime) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq;
    s.connect(f); f.connect(env(t, v, len)); s.start(t); s.stop(t + len);
  }
  const midi = n => 440 * 2 ** ((n - 69) / 12);
  const lead = [74,0,77,79,0,77,74,0, 72,0,74,77,0,0,69,0, 70,0,74,77,0,79,77,0, 76,0,72,69,0,72,76,0];
  const bass = [38, 36, 34, 33];
  function music() {
    if (ac.state !== 'running') return;
    if (next < ac.currentTime) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.2) {
      const s = step % 32, b = bass[s >> 3];
      if (lead[s] && (step >> 5) % 4 !== 3) tone('triangle', midi(lead[s]), midi(lead[s]), 0.2, 0.09, next);
      if (s % 2 === 0) tone('square', midi(b + (s % 4 ? 12 : 0)), midi(b + (s % 4 ? 12 : 0)), 0.14, 0.05, next);
      if (s % 8 === 0) tone('sine', 130, 45, 0.14, 0.25, next);
      hiss(7000, 0.04, s % 4 === 2 ? 0.09 : 0.03, next);
      next += 0.135; step++;
    }
  }
  const fx = {
    swing: () => hiss(1500, 0.09, 0.2),
    hit: () => { hiss(900, 0.12, 0.7); tone('square', 190, 70, 0.1, 0.18); },
    big: () => { hiss(500, 0.28, 1); tone('sawtooth', 160, 38, 0.28, 0.28); },
    jump: () => tone('sine', 260, 540, 0.14, 0.16),
    grab: () => tone('triangle', 200, 330, 0.09, 0.2),
    toss: () => { hiss(2000, 0.15, 0.25); tone('sine', 420, 220, 0.15, 0.12); },
    crash: () => { hiss(1200, 0.25, 0.8); hiss(400, 0.2, 0.7); },
    boom: () => { hiss(180, 0.5, 1.6); tone('sine', 110, 28, 0.5, 0.6); },
    gem: () => [0, 4, 7].forEach((n, i) => tone('triangle', midi(84 + n), midi(84 + n), 0.18, 0.18, ac.currentTime + i * 0.05)),
    heal: () => tone('sine', 520, 1040, 0.25, 0.2),
    power: () => [0, 4, 7, 12, 16].forEach((n, i) => tone('sawtooth', midi(62 + n), midi(62 + n), 0.35, 0.11, ac.currentTime + i * 0.07)),
    shot: () => { tone('sawtooth', 700, 160, 0.25, 0.16); hiss(2500, 0.2, 0.3); },
    ko: () => [12, 7, 3, 0].forEach((n, i) => tone('square', midi(57 + n), midi(57 + n), 0.4, 0.13, ac.currentTime + i * 0.14)),
  };
  return {
    init,
    play: n => { if (ac && ac.state === 'running') fx[n](); },
    mute: () => { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.5; },
  };
})();
