'use strict';
// Tüm sesler WebAudio ile anında üretilir, dosya gerekmez.
const Snd = (() => {
  let ac = null, master, sfxG, musG, noiseBuf = null, timer = null;
  const st = { sfx: true, music: true };
  try { Object.assign(st, JSON.parse(localStorage.getItem('carst-sound') || '{}')); } catch (e) {}

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.7; master.connect(ac.destination);
      sfxG = ac.createGain(); sfxG.connect(master);
      musG = ac.createGain(); musG.connect(master);
      apply();
      startMusic();
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function apply() {
    if (!ac) return;
    sfxG.gain.value = st.sfx ? 1 : 0;
    musG.gain.value = st.music ? 0.2 : 0;
  }
  function save() { try { localStorage.setItem('carst-sound', JSON.stringify(st)); } catch (e) {} }

  function tone(o) {
    if (!ac) return;
    const f = o.f || 440, d = o.d || 0.15, v = Math.max(0.0002, o.v == null ? 0.3 : o.v);
    const t = ac.currentTime + Math.max(0, o.at || 0);
    const os = ac.createOscillator(), g = ac.createGain();
    os.type = o.type || 'sine';
    os.frequency.setValueAtTime(f, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    os.connect(g); g.connect(o.dest || sfxG);
    os.start(t); os.stop(t + d + 0.05);
  }
  function noise(o) {
    if (!ac) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const d = o.d || 0.2, v = Math.max(0.0002, o.v == null ? 0.3 : o.v);
    const t = ac.currentTime + Math.max(0, o.at || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const fl = ac.createBiquadFilter(); fl.type = o.type || 'lowpass';
    fl.frequency.setValueAtTime(o.f || 1200, t);
    if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    fl.Q.value = o.q || 1;
    const g = ac.createGain();
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(o.dest || sfxG);
    s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
  }
  function kazoo(k) {
    if (!ac) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(330, t);
    o.frequency.linearRampToValueAtTime(460, t + 0.15);
    o.frequency.linearRampToValueAtTime(290, t + 0.5);
    const l = ac.createOscillator(); l.frequency.value = 13;
    const lg = ac.createGain(); lg.gain.value = 20; l.connect(lg); lg.connect(o.frequency);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1000; bp.Q.value = 1.5;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.45 * k + 0.001, t + 0.03);
    g.gain.setValueAtTime(0.45 * k + 0.001, t + 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.56);
    o.connect(bp); bp.connect(g); g.connect(sfxG);
    o.start(t); l.start(t); o.stop(t + 0.6); l.stop(t + 0.6);
  }

  const S = {
    splash(k) { noise({ d: 0.35, v: 0.5 * k, f: 3500, f2: 300 }); tone({ f: 190, f2: 60, d: 0.2, v: 0.45 * k }); },
    fire(k) { tone({ f: 280, f2: 950, d: 0.13, v: 0.2 * k, type: 'triangle' }); noise({ d: 0.1, v: 0.12 * k, f: 2200, type: 'bandpass' }); },
    bonk(k) { tone({ f: 170, f2: 70, d: 0.2, v: 0.35 * k, type: 'square' }); },
    boing(k) { tone({ f: 220, f2: 720, d: 0.12, v: 0.28 * k }); tone({ f: 720, f2: 240, d: 0.28, v: 0.22 * k, at: 0.1 }); },
    quack(k, at) {
      tone({ f: 640, f2: 430, d: 0.16, v: 0.22 * k, type: 'sawtooth', at });
      tone({ f: 920, f2: 620, d: 0.12, v: 0.08 * k, type: 'square', at });
    },
    beep() { tone({ f: 440, d: 0.25, v: 0.25, type: 'square' }); },
    go() { tone({ f: 880, d: 0.6, v: 0.25, type: 'square' }); tone({ f: 1320, d: 0.6, v: 0.1, type: 'square' }); },
    lap() { [523, 659, 784, 1047].forEach((f, i) => tone({ f, d: 0.14, v: 0.2, type: 'square', at: i * 0.08 })); },
    finish() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ f, d: 0.22, v: 0.22, type: 'square', at: i * 0.12 })); },
    applause() { for (let i = 0; i < 60; i++) noise({ d: 0.05, v: 0.2, f: 2000 + Math.random() * 2000, type: 'bandpass', q: 0.7, at: Math.random() * 2.2 }); },
    slip(k) { tone({ f: 1000, f2: 420, d: 0.35, v: 0.1 * k }); },
    ding(k) { tone({ f: 1318, d: 0.25, v: 0.15 * k, type: 'triangle' }); tone({ f: 1760, d: 0.3, v: 0.12 * k, type: 'triangle', at: 0.08 }); },
    click() { tone({ f: 700, d: 0.06, v: 0.12, type: 'triangle' }); },
  };

  const HORNS = [
    ['dut', 'Düt düt', k => { tone({ f: 392, d: 0.14, v: 0.28 * k, type: 'square' }); tone({ f: 392, d: 0.22, v: 0.28 * k, type: 'square', at: 0.18 }); }],
    ['ordek', 'Ördek', k => { S.quack(k * 1.5, 0); S.quack(k * 1.5, 0.2); }],
    ['tren', 'Tren', k => { [294, 370, 440].forEach(f => tone({ f, d: 0.65, v: 0.13 * k, type: 'sawtooth', attack: 0.03 })); }],
    ['kaydirak', 'Kaydırak', k => { tone({ f: 400, f2: 1400, d: 0.3, v: 0.22 * k }); tone({ f: 1400, f2: 450, d: 0.35, v: 0.22 * k, at: 0.3 }); }],
    ['zil', 'Bisiklet zili', k => { [0, 0.17].forEach(a => { tone({ f: 2100, d: 0.4, v: 0.13 * k, at: a }); tone({ f: 2650, d: 0.32, v: 0.09 * k, at: a }); }); }],
    ['kazoo', 'Kazoo', k => kazoo(k)],
  ];

  // Neşeli küçük müzik döngüsü (do majör, 132 bpm)
  const NOTE = n => {
    const m = /^([A-G])(#?)(\d)$/.exec(n || '');
    if (!m) return 0;
    const idx = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, ((+m[3] + 1) * 12 + idx - 69) / 12);
  };
  const MEL = ('C5 . E5 G5 A5 . G5 E5 F5 . E5 D5 C5 . . . ' +
    'D5 . F5 A5 B5 . A5 F5 G5 . F5 E5 D5 . . . ' +
    'E5 . G5 C6 B5 . A5 G5 A5 . G5 F5 E5 . C5 . ' +
    'D5 . E5 F5 G5 . A5 B5 C6 . G5 E5 C5 . . .').trim().split(/\s+/);
  const BASS = 'C3 C3 F3 C3 D3 D3 G3 G3 C3 E3 F3 C3 G3 G3 C3 C3'.split(' ');
  let step = 0, nextT = 0;
  function startMusic() {
    if (timer) return;
    nextT = ac.currentTime + 0.15;
    timer = setInterval(sched, 60);
  }
  function sched() {
    if (!ac) return;
    const dur = 60 / 132 / 2;
    if (nextT < ac.currentTime - 0.1) nextT = ac.currentTime + 0.05;
    while (nextT < ac.currentTime + 0.25) {
      const s = step % 64, at = nextT - ac.currentTime;
      const f = NOTE(MEL[s]);
      if (f) tone({ f, d: dur * 0.9, type: 'square', v: 0.07, at, dest: musG });
      if (s % 2 === 0) {
        const b = NOTE(BASS[Math.floor(s / 4)]);
        tone({ f: s % 4 === 0 ? b : b * 2, d: dur * 1.6, type: 'triangle', v: 0.22, at, dest: musG });
      }
      if (s % 4 === 2) noise({ d: 0.04, v: 0.05, f: 7000, type: 'highpass', at, dest: musG });
      nextT += dur; step++;
    }
  }

  return {
    ensure,
    HORNS,
    get state() { return st; },
    play(name, k = 1, at = 0) { if (ac && S[name]) S[name](k, at); },
    horn(id, k = 1) {
      if (!ac) return;
      const h = HORNS.find(x => x[0] === id) || HORNS[0];
      h[2](k);
    },
    toggle(which) { st[which] = !st[which]; apply(); save(); return st[which]; },
  };
})();
