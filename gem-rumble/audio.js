// All sound is synthesised here; there are no audio files.
const Sound = (() => {
  let ac, out, bus = {}, noise, air, muted = false, next = 0, step = 0, place = 'quay';
  const vol = { music: 70, effects: 80 }; // percent, set from the menu
  try { const s = JSON.parse(localStorage.getItem('gem-rumble-sound')); for (const k in vol) if (s && Number.isFinite(s[k])) vol[k] = Math.max(0, Math.min(100, s[k])); } catch { /* use the defaults */ }
  const gainOf = k => (vol[k] / 100) ** 1.5 * (k === 'music' ? 1.7 : 1.4); // the defaults come out at the original loudness
  function init() {
    if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination);
    for (const k in vol) { bus[k] = ac.createGain(); bus[k].gain.value = gainOf(k); bus[k].connect(out); }
    noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // City air: a long loop of soft low noise, only heard at the crossroads.
    const long = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), L = long.getChannelData(0), n = L.length, fade = ac.sampleRate / 2;
    for (let i = 0, v = 0; i < n; i++) { v += (Math.random() * 2 - 1 - v) * 0.02; L[i] = v * 3; }
    for (let i = 0; i < fade; i++) L[i] = L[i] * i / fade + L[n - fade + i] * (1 - i / fade); // blend the ends so the loop has no click
    const hum = ac.createBufferSource(); air = ac.createGain(); air.gain.value = place === 'city' ? 0.16 : 0; hum.buffer = long; hum.loop = true; hum.loopEnd = (n - fade) / ac.sampleRate; hum.connect(air); air.connect(bus.effects); hum.start();
    next = ac.currentTime + 0.1;
    setInterval(music, 60);
  }
  function env(t, v, len, to = bus.effects) {
    const g = ac.createGain();
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    g.connect(to); return g;
  }
  function tone(type, f0, f1, len, v, t = ac.currentTime, to) {
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    o.connect(env(t, v, len, to)); o.start(t); o.stop(t + len);
  }
  function hiss(freq, len, v, t = ac.currentTime, to) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq;
    s.connect(f); f.connect(env(t, v, len, to)); s.start(t); s.stop(t + len);
  }
  const midi = n => 440 * 2 ** ((n - 69) / 12);
  const m = () => bus.music;
  // Harbour: a bouncy sea tune.
  const lead = [74,0,77,79,0,77,74,0, 72,0,74,77,0,0,69,0, 70,0,74,77,0,79,77,0, 76,0,72,69,0,72,76,0];
  const bass = [38, 36, 34, 33];
  function harbour(t) {
    const s = step % 32, b = bass[s >> 3];
    if (lead[s] && (step >> 5) % 4 !== 3) tone('triangle', midi(lead[s]), midi(lead[s]), 0.2, 0.09, t, m());
    if (s % 2 === 0) tone('square', midi(b + (s % 4 ? 12 : 0)), midi(b + (s % 4 ? 12 : 0)), 0.14, 0.05, t, m());
    if (s % 8 === 0) tone('sine', 130, 45, 0.14, 0.25, t, m());
    hiss(7000, 0.04, s % 4 === 2 ? 0.09 : 0.03, t, m());
    return 0.135;
  }
  // Crossroads: swung street funk. Four bars of 16 steps over Am7, D9, F and E.
  const funk = [[33,0,0,45,0,0,33,0,36,0,38,0,0,40,43,0], [38,0,0,50,0,0,38,0,42,0,45,0,0,48,45,0], [29,0,0,41,0,0,29,0,33,0,36,0,0,38,40,0], [28,0,0,40,0,0,28,0,32,0,35,0,38,0,32,0]];
  const chord = [[57, 60, 64, 67], [57, 60, 64, 66], [57, 60, 64, 65], [56, 59, 62, 64]];
  const tune = [[0,0,76,0,79,0,81,0,0,79,76,0,74,0,72,0], [74,0,0,76,0,0,74,0,72,0,69,0,0,0,0,0], [0,0,72,0,74,0,76,0,0,77,76,0,74,0,72,0], [71,0,0,74,0,0,76,0,80,0,0,76,0,0,0,0]];
  function street(t) {
    const s = step % 16, bar = (step >> 4) % 4, loop = (step >> 6) % 3, b = funk[bar][s], n = tune[bar][s];
    if (b) { tone('sawtooth', midi(b + 12), midi(b + 12), 0.13, 0.045, t, m()); tone('sine', midi(b), midi(b), 0.2, 0.22, t, m()); }
    if ([4, 7, 12].includes(s)) chord[bar].forEach(c => tone('square', midi(c), midi(c), s === 7 ? 0.05 : 0.11, 0.018, t, m()));
    if (n && loop) { tone('triangle', midi(n), midi(n), 0.22, 0.09, t, m()); if (loop === 2) tone('square', midi(n + 12), midi(n + 12), 0.08, 0.012, t, m()); }
    if (s === 0 || s === 6 || s === 10) tone('sine', 140, 42, 0.16, 0.3, t, m());
    if (s % 8 === 4) { hiss(1900, 0.13, 0.22, t, m()); tone('triangle', 220, 140, 0.08, 0.1, t, m()); }
    hiss(8500, s % 4 === 2 ? 0.09 : 0.03, s % 4 === 2 ? 0.06 : 0.035, t, m());
    return s % 2 ? 0.105 : 0.135;
  }
  function music() {
    if (ac.state !== 'running') return;
    if (next < ac.currentTime) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.2) {
      next += (place === 'city' ? street : harbour)(next); step++;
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
    horn: () => { const t = ac.currentTime; for (const [a, l] of [[0, 0.13], [0.2, 0.34]]) for (const f of [392, 494]) { tone('square', f, f, l, 0.07, t + a); tone('sawtooth', f, f * 0.99, l, 0.05, t + a); } },
    beep: () => tone('square', 1180, 1180, 0.07, 0.035),
    pass: () => { hiss(260, 1.1, 0.7); tone('sawtooth', 105, 62, 1, 0.09); },
    crunch: () => { hiss(700, 0.16, 1.1); hiss(3200, 0.3, 0.35); tone('square', 320, 55, 0.2, 0.25); tone('sine', 90, 34, 0.35, 0.6); },
    fly: () => { tone('sine', 420, 1500, 0.28, 0.13); tone('sine', 1500, 330, 0.6, 0.12, ac.currentTime + 0.26); },
    land: () => { hiss(420, 0.22, 0.7); tone('sine', 170, 60, 0.16, 0.35); tone('triangle', 300, 520, 0.12, 0.1, ac.currentTime + 0.1); },
    ko: () => [12, 7, 3, 0].forEach((n, i) => tone('square', midi(57 + n), midi(57 + n), 0.4, 0.13, ac.currentTime + i * 0.14)),
  };
  return {
    init, vol,
    // k is 'music' or 'effects'
    volume(k, v) { vol[k] = v; if (ac) bus[k].gain.setTargetAtTime(gainOf(k), ac.currentTime, 0.02); try { localStorage.setItem('gem-rumble-sound', JSON.stringify(vol)); } catch { /* not saved, still applied */ } },
    place(p) { if (p === place) return; place = p; step = 0; if (ac) air.gain.setTargetAtTime(p === 'city' ? 0.16 : 0, ac.currentTime, 0.4); },
    play: n => { if (ac && ac.state === 'running') fx[n](); },
    mute: () => { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.5; },
  };
})();
