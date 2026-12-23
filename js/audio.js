'use strict';
// Tüm sesler WebAudio ile üretilir. Efektler alçak geçiren filtre ve sıkıştırıcıdan geçer ki kulak tırmalamasın.
const Snd = (() => {
  let ac = null, master, sfxG, musG, musLp, noiseBuf = null, timer = null;
  let eng = null, sq = null;
  const musState = { speed: 0, boost: 0, drift: 0, duck: 0, duckT: 0 };
  const st = { sfx: true, music: true };
  try { Object.assign(st, JSON.parse(localStorage.getItem('carst3d-sound') || '{}')); } catch (e) {}

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.6;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
      master.connect(comp); comp.connect(ac.destination);
      const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5200; soft.Q.value = 0.3;
      sfxG = ac.createGain(); sfxG.connect(soft); soft.connect(master);
      musLp = ac.createBiquadFilter(); musLp.type = 'lowpass'; musLp.frequency.value = 1800; musLp.Q.value = 0.7;
      musG = ac.createGain(); musG.connect(musLp); musLp.connect(master);
      apply();
      startMusic();
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function apply() {
    if (!ac) return;
    sfxG.gain.value = st.sfx ? 1 : 0;
    musG.gain.value = st.music ? 0.16 : 0;
  }
  function save() { try { localStorage.setItem('carst3d-sound', JSON.stringify(st)); } catch (e) {} }
  function getNoise() {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  function tone(o) {
    if (!ac) return;
    const f = o.f || 440, d = o.d || 0.15, v = Math.max(0.0002, o.v == null ? 0.3 : o.v);
    const t = ac.currentTime + Math.max(0, o.at || 0);
    const os = ac.createOscillator(), g = ac.createGain();
    os.type = o.type || 'sine';
    os.frequency.setValueAtTime(f, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    os.connect(g); g.connect(o.dest || sfxG);
    os.start(t); os.stop(t + d + 0.05);
  }
  function noise(o) {
    if (!ac) return;
    const d = o.d || 0.2, v = Math.max(0.0002, o.v == null ? 0.3 : o.v);
    const t = ac.currentTime + Math.max(0, o.at || 0);
    const s = ac.createBufferSource(); s.buffer = getNoise();
    const fl = ac.createBiquadFilter(); fl.type = o.type || 'lowpass';
    fl.frequency.setValueAtTime(o.f || 1200, t);
    if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    fl.Q.value = o.q || 1;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(o.dest || sfxG);
    s.start(t, Math.random()); s.stop(t + d + 0.05);
  }

  const S = {
    // büyük kaza: tok bir gümleme, metal tıngırtısı
    crash(k) {
      noise({ d: 0.6, v: 0.5 * k, f: 1400, f2: 180 });
      tone({ f: 85, f2: 38, d: 0.45, v: 0.5 * k });
      [0.06, 0.15, 0.26, 0.4, 0.55].forEach((at, i) => { tone({ f: 420 + i * 130, f2: 260, d: 0.16, v: 0.06 * k, type: 'triangle', at }); noise({ d: 0.07, v: 0.1 * k, f: 2400, type: 'bandpass', q: 3, at }); });
    },
    chop(k) { noise({ d: 0.2, v: 0.38 * k, f: 2400, f2: 500, type: 'bandpass', q: 1.6 }); tone({ f: 320, f2: 80, d: 0.22, v: 0.26 * k, type: 'sawtooth' }); },
    crunch(k) { noise({ d: 0.2, v: 0.32 * k, f: 1300, f2: 350, type: 'bandpass', q: 1.5 }); tone({ f: 200, f2: 110, d: 0.14, v: 0.2 * k, type: 'triangle' }); },
    scrape(k) { noise({ d: 0.14, v: 0.1 * k, f: 2600, type: 'bandpass', q: 2 }); },
    thud(k) { tone({ f: 110, f2: 50, d: 0.18, v: 0.4 * k }); noise({ d: 0.1, v: 0.12 * k, f: 500 }); },
    pop(k, at) { tone({ f: 520 + Math.random() * 380, f2: 900, d: 0.06, v: 0.12 * k, type: 'triangle', at }); },
    slimeFire(k) { tone({ f: 190, f2: 520, d: 0.16, v: 0.16 * k, type: 'triangle' }); noise({ d: 0.12, v: 0.08 * k, f: 800 }); },
    splat(k) { noise({ d: 0.3, v: 0.4 * k, f: 1100, f2: 150 }); tone({ f: 220, f2: 70, d: 0.25, v: 0.28 * k }); },
    alarm(k) { for (let i = 0; i < 4; i++) tone({ f: i % 2 ? 760 : 570, d: 0.16, v: 0.05 * k, type: 'triangle', at: i * 0.17 }); },
    truck(k) { [110, 138, 165].forEach(f => tone({ f, d: 0.8, v: 0.1 * k, type: 'sawtooth', attack: 0.05 })); },
    land(k) { tone({ f: 100, f2: 45, d: 0.22, v: 0.4 * k }); noise({ d: 0.16, v: 0.18 * k, f: 500 }); },
    whoosh(k) { noise({ d: 0.45, v: 0.16 * k, f: 300, f2: 1800, type: 'bandpass', q: 1.2, attack: 0.15 }); },
    fire(k) { noise({ d: 0.5, v: 0.2 * k, f: 400, f2: 1100, attack: 0.1 }); },
    splash(k) { noise({ d: 0.45, v: 0.25 * k, f: 2600, f2: 500, attack: 0.05 }); },
    thunder(k) { noise({ d: 2.4, v: 0.12 * k, f: 240, f2: 70, attack: 0.35 }); tone({ f: 56, f2: 36, d: 1.7, v: 0.09 * k, type: 'sine' }); },
    rumble(k) { tone({ f: 62, f2: 48, d: 0.07, v: 0.22 * k, type: 'triangle' }); },
    beep() { tone({ f: 392, d: 0.22, v: 0.16 }); tone({ f: 784, d: 0.22, v: 0.04 }); },
    go() { tone({ f: 784, d: 0.5, v: 0.18 }); tone({ f: 1175, d: 0.5, v: 0.06 }); },
    lap() { [523, 659, 784].forEach((f, i) => tone({ f, d: 0.16, v: 0.1, type: 'triangle', at: i * 0.09 })); },
    finish() { [523, 659, 784, 1047].forEach((f, i) => tone({ f, d: 0.3, v: 0.12, type: 'triangle', at: i * 0.13 })); },
    applause() { for (let i = 0; i < 50; i++) noise({ d: 0.05, v: 0.1, f: 1800 + Math.random() * 1500, type: 'bandpass', q: 0.7, at: Math.random() * 2 }); },
    // turbo: kısa bir üfleme ve yükselen ton
    boost(k) { noise({ d: 0.5, v: 0.2 * k, f: 500, f2: 2600, type: 'bandpass', q: 1.4, attack: 0.04 }); tone({ f: 180, f2: 520, d: 0.35, v: 0.09 * k, type: 'triangle' }); },
    // yanlama doldu
    charge(k) { tone({ f: k > 1 ? 1175 : 880, d: 0.12, v: 0.07, type: 'triangle' }); tone({ f: k > 1 ? 1568 : 1175, d: 0.16, v: 0.05, type: 'triangle', at: 0.06 }); },
    ding(k) { tone({ f: 988, d: 0.22, v: 0.09 * k, type: 'triangle' }); tone({ f: 1319, d: 0.28, v: 0.07 * k, type: 'triangle', at: 0.08 }); },
    // jöle gibi sallanan gövde
    boing(k) { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(310, t + .5); l.frequency.setValueAtTime(17, t); l.frequency.linearRampToValueAtTime(9, t + .5); lg.gain.setValueAtTime(90, t); lg.gain.linearRampToValueAtTime(8, t + .55); l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2 * k, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .6); o.connect(g); g.connect(sfxG); o.start(t); l.start(t); o.stop(t + .65); l.stop(t + .65); },
    clank(k) { const f = 500 + Math.random() * 500; tone({ f, f2: f * .8, d: .09, v: .07 * k, type: 'triangle' }); noise({ d: .04, v: .07 * k, f: 2600, type: 'bandpass', q: 3 }); },
    bonk(k) { tone({ f: 340, f2: 150, d: .14, v: .24 * k, type: 'triangle' }); tone({ f: 690, f2: 420, d: .07, v: .08 * k }); },
    box(k) { noise({ d: .12, v: .26 * k, f: 700, f2: 250 }); tone({ f: 140, f2: 80, d: .1, v: .2 * k }); },
    fall(k) { tone({ f: 980, f2: 240, d: .75, v: .07 * k, type: 'triangle' }); },
    bell(k) { tone({ f: 740, d: .22, v: .08 * k, type: 'triangle' }); tone({ f: 1110, d: .16, v: .03 * k }); },
    trainHorn(k) { [277, 349, 415].forEach(f => tone({ f, d: .9, v: .07 * k, type: 'sawtooth', attack: .06 })); },
    trainPass(k) { noise({ d: 1.6, v: .32 * k, f: 320, f2: 160, attack: .3 }); },
    click() { tone({ f: 600, d: 0.05, v: 0.07, type: 'triangle' }); },
  };

  const HORNS = [
    ['dut', 'Düt düt', k => { [0, 0.2].forEach(at => { tone({ f: 392, d: 0.16, v: 0.14 * k, type: 'triangle', at }); tone({ f: 494, d: 0.16, v: 0.1 * k, type: 'triangle', at }); }); }],
    ['kamyon', 'Kamyon', k => S.truck(k * 1.2)],
    ['polis', 'Polis sireni', k => { tone({ f: 600, f2: 1100, d: 0.35, v: 0.09 * k, type: 'triangle' }); tone({ f: 1100, f2: 600, d: 0.35, v: 0.09 * k, type: 'triangle', at: 0.35 }); }],
    ['ordek', 'Lastik ördek', k => { tone({ f: 700, f2: 1100, d: 0.09, v: 0.14 * k, type: 'triangle' }); tone({ f: 1100, f2: 650, d: 0.16, v: 0.14 * k, type: 'triangle', at: 0.09 }); }],
    ['dans', 'Dans kornası', k => { [523, 523, 523, 698, 880].forEach((f, i) => tone({ f, d: i > 2 ? 0.3 : 0.1, v: 0.1 * k, type: 'triangle', at: [0, 0.12, 0.24, 0.36, 0.7][i] })); }],
    ['kazoo', 'Kazoo', k => {
      if (!ac) return;
      const t = ac.currentTime, o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(460, t + 0.15); o.frequency.linearRampToValueAtTime(290, t + 0.5);
      const l = ac.createOscillator(); l.frequency.value = 13; const lg = ac.createGain(); lg.gain.value = 20; l.connect(lg); lg.connect(o.frequency);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.5;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * k + 0.001, t + 0.03); g.gain.setValueAtTime(0.25 * k + 0.001, t + 0.42); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.56);
      o.connect(bp); bp.connect(g); g.connect(sfxG); o.start(t); l.start(t); o.stop(t + 0.6); l.stop(t + 0.6);
    }],
  ];

  // ---------- Yedek motor (kayıt yüklenemezse): sentez, tek silindir ----------
  function buildEngine() {
    const N = 28, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) im[n] = (1 / Math.pow(n, 0.85)) * (n === 2 ? 1.5 : n === 3 ? 1.25 : n === 5 ? 1.15 : 1) * (n % 2 ? 1 : 0.85);
    const wave = ac.createPeriodicWave(re, im);
    const o1 = ac.createOscillator(); o1.setPeriodicWave(wave);
    const o2 = ac.createOscillator(); o2.type = 'triangle';                 // yarım devir vuruşu (4 zamanlı tok ses)
    const g2 = ac.createGain(); g2.gain.value = 0.9;
    const ns = ac.createBufferSource(); ns.buffer = getNoise(); ns.loop = true;   // emme/mekanik hışırtı
    const nbp = ac.createBiquadFilter(); nbp.type = 'bandpass'; nbp.frequency.value = 900; nbp.Q.value = 0.8;
    const ng = ac.createGain(); ng.gain.value = 0.05;
    const pre = ac.createGain(); pre.gain.value = 0.6;
    const shaper = ac.createWaveShaper();
    const curve = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 255.5 - 1; curve[i] = Math.tanh(2.4 * x); }
    shaper.curve = curve;
    const res = ac.createBiquadFilter(); res.type = 'peaking'; res.frequency.value = 210; res.Q.value = 1.4; res.gain.value = 7;   // egzoz rezonansı
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 0.7;
    const out = ac.createGain(); out.gain.value = 0;
    // rölantide topaklı ses için hafif titreşim
    const lfo = ac.createOscillator(); lfo.type = 'sine'; const lg = ac.createGain(); lg.gain.value = 0.25; const am = ac.createGain(); am.gain.value = 1;
    lfo.connect(lg); lg.connect(am.gain);
    o1.connect(pre); o2.connect(g2); g2.connect(pre); ns.connect(nbp); nbp.connect(ng); ng.connect(pre);
    pre.connect(shaper); shaper.connect(res); res.connect(lp); lp.connect(am); am.connect(out); out.connect(sfxG);
    o1.start(); o2.start(); ns.start(); lfo.start();
    eng = { o1, o2, nbp, ng, lp, out, lfo, lg, rpm: 0.1 };
  }
  function synthEngine(on, rpm01, load) {
    if (!eng) { if (!on) return; buildEngine(); }
    const t = ac.currentTime;
    eng.rpm += (rpm01 - eng.rpm) * 0.25;
    const f = 34 + eng.rpm * 108;                     // ~2000..8500 d/d
    eng.o1.frequency.setTargetAtTime(f, t, 0.03);
    eng.o2.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    eng.lfo.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    eng.lg.gain.setTargetAtTime(0.3 * (1 - eng.rpm), t, 0.1);
    eng.nbp.frequency.setTargetAtTime(600 + eng.rpm * 1600, t, 0.05);
    eng.ng.gain.setTargetAtTime(0.03 + load * 0.07, t, 0.05);
    eng.lp.frequency.setTargetAtTime(320 + eng.rpm * 900 + load * 1500, t, 0.06);
    eng.out.gain.setTargetAtTime(on ? 0.035 + load * 0.05 + eng.rpm * 0.02 : 0, t, 0.07);
  }
  // ---------- Kart motoru: gerçek 6,5 beygirlik kart kaydından kesilmiş ateşleme darbeleri ----------
  // audio/motor.wav: 80 ms aralıklı yuvalarda 28 rölanti + 16 gazlı darbe (Freesound, Hanbaal, CC0).
  // Her ateşlemede bir darbe çalınır; devir arttıkça darbeler sıklaşır, ses perdesi bozulmaz.
  const GR = { url: 'audio/motor.wav', slot: 0.08, pre: 0.008, idle: { n: 28, len: 0.078, off: 0, f: 12 }, load: { n: 16, len: 0.054, off: 28, f: 18.8 }, F0: 12.5, F1: 45 };
  let grainBuf = null, grainSt = 0, mot = null;
  function loadGrains() {
    if (grainSt) return;
    grainSt = 1;
    fetch(GR.url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .then(buf => { grainBuf = buf; grainSt = 2; }, () => { grainSt = 3; });
  }
  function grain(bank, i, t, f, amp) {
    if (amp < 0.03) return;
    const rate = Math.pow(f / bank.f, 0.32), full = bank.len / rate;
    const dur = Math.min(full, Math.max(0.03, 1.7 / f) + GR.pre / rate);
    const when = Math.max(ac.currentTime, t - GR.pre / rate);
    const s = ac.createBufferSource(); s.buffer = grainBuf; s.playbackRate.value = rate;
    const g = ac.createGain(); g.gain.setValueAtTime(amp, when);
    if (dur < full) { g.gain.setValueAtTime(amp, when + dur * 0.6); g.gain.linearRampToValueAtTime(0, when + dur); }
    s.connect(g); g.connect(mot.lp);
    s.start(when, (bank.off + i) * GR.slot, dur * rate);
  }
  function fireSched() {
    if (!mot || !mot.on) return;
    const now = ac.currentTime;
    if (mot.next < now) mot.next = now + 0.02;
    while (mot.next < now + 0.13) {
      const f = GR.F0 + mot.rpm * (GR.F1 - GR.F0), ld = mot.load;
      const amp = (0.55 + 0.45 * ld) * (0.9 + Math.random() * 0.2) * Math.pow(GR.F0 / f, 0.22);
      mot.ii = (mot.ii + 1 + (Math.random() * 3 | 0)) % GR.idle.n;
      mot.li = (mot.li + 1 + (Math.random() * 3 | 0)) % GR.load.n;
      grain(GR.idle, mot.ii, mot.next, f, amp * (1 - 0.7 * ld));
      grain(GR.load, mot.li, mot.next, f, amp * ld);
      const jit = 0.008 + 0.035 * (1 - mot.rpm) * (1 - ld * 0.5);
      mot.next += (1 / f) * (1 + (Math.random() * 2 - 1) * jit);
    }
  }
  function sampleEngine(on, rpm01, load) {
    if (!mot) {
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.5;
      const out = ac.createGain(); out.gain.value = 0;
      lp.connect(out); out.connect(sfxG);
      mot = { lp, out, rpm: 0, load: 0, on: false, next: 0, ii: 0, li: 0, timer: null };
    }
    const t = ac.currentTime;
    mot.rpm += (Math.max(0, Math.min(1, rpm01)) - mot.rpm) * 0.25;
    mot.load += (Math.max(0, Math.min(1, load)) - mot.load) * 0.2;
    mot.lp.frequency.setTargetAtTime(1300 + mot.load * 2600 + mot.rpm * 1300, t, 0.06);
    mot.out.gain.setTargetAtTime(on ? 0.42 : 0, t, 0.08);
    if (on && !mot.on) { mot.on = true; mot.next = t + 0.03; mot.timer = setInterval(fireSched, 25); }
    else if (!on && mot.on) { mot.on = false; clearInterval(mot.timer); mot.timer = null; }
    fireSched();
  }
  // rpm01: 0 rölanti .. 1 tam devir, load: 0 gaz kesik .. 1 tam gaz
  function engine(on, rpm01, load) {
    if (!ac) return;
    loadGrains();
    if (grainSt === 2) { if (eng) synthEngine(false, rpm01, load); sampleEngine(on, rpm01, load); }
    else if (grainSt === 3) synthEngine(on, rpm01, load);
  }
  // pervane uğultusu: yaklaştıkça yükselir, kanat geçişleriyle titrer
  let fanS = null;
  function fan(level, hz) {
    if (!ac) return;
    if (!fanS) {
      if (level <= 0) return;
      const ns = ac.createBufferSource(); ns.buffer = getNoise(); ns.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 230; bp.Q.value = 0.9;
      const g = ac.createGain(); g.gain.value = 0;
      const lfo = ac.createOscillator(); lfo.type = 'sine'; const lg = ac.createGain(); lg.gain.value = 0;
      lfo.connect(lg); lg.connect(g.gain);
      ns.connect(bp); bp.connect(g); g.connect(sfxG); ns.start(); lfo.start();
      fanS = { g, lfo, lg };
    }
    const t = ac.currentTime, l = Math.max(0, Math.min(1, level));
    fanS.g.gain.setTargetAtTime(l * l * 0.2, t, 0.08);
    fanS.lg.gain.setTargetAtTime(l * l * 0.14, t, 0.08);
    fanS.lfo.frequency.setTargetAtTime(Math.max(0.3, hz), t, 0.1);
  }
  // lastik sesi: kayma arttıkça yükselir
  function squeal(level) {
    if (!ac) return;
    if (!sq) {
      const ns = ac.createBufferSource(); ns.buffer = getNoise(); ns.loop = true;
      const b1 = ac.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 1050; b1.Q.value = 7;
      const b2 = ac.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 1600; b2.Q.value = 9;
      const g = ac.createGain(); g.gain.value = 0;
      ns.connect(b1); ns.connect(b2); b1.connect(g); b2.connect(g); g.connect(sfxG); ns.start();
      sq = { g, b1, b2 };
    }
    const t = ac.currentTime, l = Math.max(0, Math.min(1, level));
    sq.g.gain.setTargetAtTime(l * 0.11, t, 0.06);
    sq.b1.frequency.setTargetAtTime(950 + l * 250, t, 0.1);
    sq.b2.frequency.setTargetAtTime(1500 + l * 300, t, 0.1);
  }

  // ---------- Dinamik gece müziği: hıza, drifte, turboya ve çarpmalara tepki verir ----------
  const NOTE = n => {
    const m = /^([A-G])(#?)(\d)$/.exec(n || '');
    if (!m) return 0;
    const idx = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, ((+m[3] + 1) * 12 + idx - 69) / 12);
  };
  const CH = [['A2', 'C4', 'E4', 'G4'], ['F2', 'A3', 'C4', 'E4'], ['C3', 'E4', 'G4', 'B4'], ['G2', 'B3', 'D4', 'F#4']];
  const LEAD = ('E5 . . G5 . . A5 . . . . . G5 . E5 . ' + 'C5 . . . . . . . A4 . C5 . . . . . ' +
    'G5 . . E5 . . D5 . . . . . E5 . . . ' + 'D5 . . . B4 . . . . . . . . . . .').trim().split(/\s+/);
  let step = 0, nextT = 0;
  function musicDyn(speed01, boost, drift) {
    musState.speed += (Math.max(0, Math.min(1.2, speed01 || 0)) - musState.speed) * 0.14;
    musState.boost = boost ? 1 : Math.max(0, musState.boost - 0.12);
    musState.drift = drift ? 1 : Math.max(0, musState.drift - 0.12);
    if (!ac || !musLp || !musG) return;
    const t = ac.currentTime;
    const hit = musState.duck;
    musState.duck = Math.max(0, musState.duck - 0.038);
    // Hız ve aksiyon arttıkça filtre parlaklaşır; çarpmada boğuk su-altı etkisi!
    const energy = Math.min(1, musState.speed * 0.8 + musState.boost * 0.4 + musState.drift * 0.25);
    const freq = hit > 0.05 ? Math.max(260, 2200 * (1 - hit * 0.86)) : 1400 + energy * 3200;
    musLp.frequency.setTargetAtTime(freq, t, 0.045);
    musLp.Q.setTargetAtTime(hit > 0.1 ? 1.8 : 0.65 + musState.drift * 0.6, t, 0.06);
    const gain = st.music ? (0.14 + energy * 0.07) * (1 - hit * 0.58) : 0;
    musG.gain.setTargetAtTime(gain, t, 0.04);
  }
  function musicHit(strength) {
    const s = Math.max(0.15, Math.min(1, strength || 0.7));
    musState.duck = Math.max(musState.duck, s);
  }
  function startMusic() { if (timer) return; nextT = ac.currentTime + 0.15; timer = setInterval(sched, 60); }
  function sched() {
    if (!ac) return;
    const energy = Math.min(1, musState.speed * 0.85 + musState.boost * 0.35 + musState.drift * 0.2);
    // Hızlandıkça tempo 88 -> 124 BPM'e çıkar, kazada anlık ağırlaşır
    const bpm = Math.max(70, 88 + energy * 28 + musState.boost * 10 - musState.duck * 18);
    const dur = 60 / bpm / 4;
    if (nextT < ac.currentTime - 0.1) nextT = ac.currentTime + 0.05;
    while (nextT < ac.currentTime + 0.24) {
      const s = step % 64, at = nextT - ac.currentTime, ch = CH[Math.floor(s / 16)];
      // Temel pad ve akor
      if (s % 16 === 0) {
        ch.slice(1).forEach(n => tone({ f: NOTE(n), d: dur * 15, v: 0.08, attack: 0.35, at, dest: musG }));
        tone({ f: NOTE(ch[0]), d: dur * 14, v: 0.28, type: 'triangle', attack: 0.04, at, dest: musG });
      }
      // Hız > 0.35: sürücü bas darbesi eklenir
      if (energy > 0.35 && s % 2 === 0) {
        tone({ f: NOTE(ch[0]) * (s % 4 === 2 ? 2 : 1), d: dur * 1.4, v: 0.14 * Math.min(1, (energy - 0.25) * 1.5), type: 'sawtooth', attack: 0.01, at, dest: musG });
      }
      // Hız / drift / turbo: hareketli arpej katmanı
      if (s % 4 === 2 || (energy > 0.6 && s % 2 === 1)) {
        const arpNote = NOTE(ch[1 + ((s >> 1) + s) % 3]) * (musState.boost > 0.2 ? 4 : 2);
        tone({ f: arpNote, d: dur * 1.8, v: 0.042 + energy * 0.032, type: 'triangle', at, dest: musG });
      }
      // Davul: hızla kick daha sık ve güçlü
      if (s % 8 === 0 || (energy > 0.65 && s % 8 === 4)) {
        tone({ f: 118, f2: 44, d: 0.2, v: 0.28 + energy * 0.16, at, dest: musG });
      }
      if (s % 8 === 4) noise({ d: 0.09, v: 0.06 + energy * 0.05, f: 1600, type: 'bandpass', at, dest: musG });
      if (s % 2 === 0 || (musState.drift > 0.2 && s % 2 === 1)) {
        noise({ d: 0.028, v: 0.02 + energy * 0.025, f: 5200, type: 'highpass', at, dest: musG });
      }
      const lf = NOTE(LEAD[s]);
      if (lf) tone({ f: lf, d: dur * 3.2, v: 0.065 + energy * 0.025, attack: 0.025, at, dest: musG });
      nextT += dur; step++;
    }
  }

  return {
    ensure, HORNS, engine, squeal, fan, musicDyn, musicHit,
    get state() { return st; },
    play(name, k = 1, at = 0) { if (ac && S[name]) S[name](Math.max(0.01, k), at); },
    horn(id, k = 1) { if (!ac) return; (HORNS.find(x => x[0] === id) || HORNS[0])[2](k); },
    toggle(which) { st[which] = !st[which]; apply(); save(); return st[which]; },
  };
})();
