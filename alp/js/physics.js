'use strict';
// Kart fiziği: iki akslı (bisiklet) model, doyan lastikler. Birimler piksel ve saniye (1 px = 5 cm).
// Gerçek karttaki gibi: vites yok, arka ağır, direksiyon çok direkt, gazı kesince ya da
// virajda frene basınca arka hafifler ve kart kendiliğinden kayar.
const Phys = (() => {
  const G = 196;                       // 1 g (px/s²)
  const L = 42, A = 23, B = 19;        // dingil mesafesi; ağırlık merkezinin ön ve arka aksa uzaklığı
  const K2 = 16 * 16;                  // dönme ataleti yarıçapının karesi
  const VMAX = 465;                    // ~84 km/sa: daha diri tempo
  const MU = 2.45;                     // yanal tutuş (g): virajda daha keyifli ve affedici
  const TB = 12.5, TC = 1.4;           // lastik eğrisi: tepeye yumuşak çıkış, kontrollü kayma
  const ENG = 335, BRAKE = 440, VLOW = 55;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const tire = (alpha, D) => -D * Math.sin(TC * Math.atan(TB * alpha));

  let engMul = 1;
  function sub(k, inp, h, grip, vmax, out) {
    const c = Math.cos(k.a), s = Math.sin(k.a);
    let vf = k.vx * c + k.vy * s, vl = -k.vx * s + k.vy * c, w = k.w;
    const u = clamp(vf / vmax, 0, 1.2);

    // boyuna kuvvetler
    let ax = 0;
    if (inp.brake) {
      if (vf > 8) ax = -BRAKE * Math.min(1, grip + 0.2);
      else ax = vf > -130 ? -220 : 0;                         // geri vites
    } else if (inp.gas) {
      ax = vf < vmax ? ENG * engMul * (1 - u * u) + 14 : -(vf - vmax) * 2.5;
      if (vf < 0) ax = 420;
    } else {
      ax = -Math.sign(vf) * (45 + 0.32 * Math.abs(vf));      // motor freni
      if (Math.abs(vf) < 6) { ax = 0; vf *= 0.9; }
    }
    if (inp.drag) ax -= vf * inp.drag;

    // ağırlık aktarımı: fren ve gaz kesme arkayı hafifletir
    let fMul = 1, rMul = 1.06;
    if (inp.brake && vf > 60) { fMul = 1.08; rMul = 0.89; }
    else if (!inp.gas) { fMul = 1.06; rMul = 0.9; }
    else rMul = 1.06 - 0.07 * (1 - u);

    // hıza duyarlı direksiyon + kaymaya karşı otomatik karşı direksiyon
    const speed = Math.abs(vf);
    const beta = Math.atan2(vl, Math.max(speed, 40));
    const lim = Math.min(0.5, Math.atan(1.3 * MU * G * L / (vf * vf + 1)));
    let delta = k.steer * lim + clamp(beta * 0.7, -0.3, 0.3);
    delta = clamp(delta, -0.55, 0.55);

    if (speed > VLOW) {
      const dir = vf > 0 ? 1 : -1;
      const alf = Math.atan2(vl + A * w, speed) - delta * dir;
      const alr = Math.atan2(vl - B * w, speed);
      const Df = MU * G * grip * (B / L) * fMul, Dr = MU * G * grip * (A / L) * rMul;
      const Ff = tire(alf, Df), Fr = tire(alr, Dr), cd = Math.cos(delta);
      const dvl = Ff * cd + Fr - vf * w;
      const dvf = ax - Ff * Math.sin(delta) * dir + vl * w;
      const dw = (A * Ff * cd - B * Fr) / K2 - 1.0 * w;
      vf += dvf * h; vl += dvl * h; w += dw * h;
      out.slipR = Math.abs(alr) * TB / 1.9; out.slipF = Math.abs(alf) * TB / 1.9;
    } else {
      // düşük hız: kinematik
      vf += ax * h;
      const wk = vf * Math.tan(k.steer * 0.5) / L;
      w += (wk - w) * Math.min(1, 14 * h);
      vl *= Math.exp(-10 * h);
      out.slipR = out.slipF = 0;
    }
    k.a += w * h; k.w = w;
    const c2 = Math.cos(k.a), s2 = Math.sin(k.a);
    k.vx = c2 * vf - s2 * vl; k.vy = s2 * vf + c2 * vl;
    k.x += k.vx * h; k.y += k.vy * h;
    out.beta = beta; out.latG = vf * w / G; out.vf = vf; out.delta = delta;
  }

  const out = { slipR: 0, slipF: 0, beta: 0, latG: 0, vf: 0, delta: 0 };
  // k: {x,y,a,vx,vy,w,steer}  inp: {gas,brake,steer(-1..1),drag}  mod: {grip,vmax}
  function step(k, inp, dt, mod) {
    const tgt = clamp(inp.steer || 0, -1, 1);
    const rate = tgt === 0 ? 9.5 : (tgt * k.steer < 0 ? 13.5 : 5.4);
    k.steer += clamp(tgt - k.steer, -rate * dt, rate * dt);
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    const grip = mod && mod.grip != null ? mod.grip : 1, vmax = mod && mod.vmax || VMAX;
    engMul = mod && mod.eng || 1;
    for (let i = 0; i < n; i++) sub(k, inp, h, grip, vmax, out);
    return out;
  }
  // Yanlama (k.drift = -1 | 1): virajda frene dokununca arka atılır, kart hız yönüne açılı kayar.
  // Gaz açıkken geniş ve hızlı, gaz kesilince dar döner; fren yanlarken de yavaşlatır.
  const angd = (to, from) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  function drift(k, inp, dt, mod) {
    const grip = mod && mod.grip != null ? mod.grip : 1, vmax = mod && mod.vmax || VMAX, d = k.drift;
    const tgt = clamp(inp.steer || 0, -1, 1);
    k.steer += clamp(tgt - k.steer, -5 * dt, 5 * dt);
    let v = Math.hypot(k.vx, k.vy), th = Math.atan2(k.vy, k.vx);
    const u = clamp(v / vmax, 0, 1.2), into = clamp(k.steer * d, 0, 1);
    const alat = MU * G * grip * (inp.gas && !inp.brake ? 0.68 + 0.28 * into : 0.84 + 0.18 * into);
    const wv = d * alat / Math.max(v, 140);
    th += wv * dt;
    const ax = inp.brake ? -BRAKE * 0.5 : inp.gas ? ENG * (mod && mod.eng || 1) * (1 - u * u) - 85 : -(95 + 0.22 * v);
    v = Math.max(0, v + ax * dt);
    const bt = d * (0.34 + 0.22 * into + (inp.gas ? 0 : 0.1));
    const b0 = angd(k.a, th - wv * dt), nb = b0 + (bt - b0) * Math.min(1, 6 * dt), na = th + nb;
    k.w = dt > 0 ? angd(na, k.a) / dt : 0; k.a = na;
    k.vx = Math.cos(th) * v; k.vy = Math.sin(th) * v;
    k.x += k.vx * dt; k.y += k.vy * dt;
    out.slipR = 1.5 + Math.abs(nb); out.slipF = 0.6; out.beta = -nb; out.latG = v * wv / G; out.vf = v * Math.cos(nb);
    out.delta = clamp(-nb * 0.9, -0.5, 0.5);
    return out;
  }
  // yanlamadan çıkış: kart burnunun baktığı yöne doğru fırlar
  function driftEnd(k, snap) {
    const v = Math.hypot(k.vx, k.vy), th = Math.atan2(k.vy, k.vx), t2 = th + angd(k.a, th) * snap;
    k.vx = Math.cos(t2) * v; k.vy = Math.sin(t2) * v; k.w *= 0.35; k.drift = 0;
  }
  // havadayken: sadece süzül
  function air(k, dt) {
    k.x += k.vx * dt; k.y += k.vy * dt; k.a += k.w * dt; k.w *= Math.exp(-1.5 * dt);
    k.steer *= Math.exp(-6 * dt);
  }
  return { step, air, drift, driftEnd, VMAX, G, MU };
})();
if (typeof module !== 'undefined') module.exports = Phys;
