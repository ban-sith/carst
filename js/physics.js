'use strict';
// Kart fiziği: iki akslı (bisiklet) model, doyan lastikler. Birimler piksel ve saniye (1 px = 5 cm).
// Gerçek karttaki gibi: vites yok, arka ağır, direksiyon çok direkt, gazı kesince ya da
// virajda frene basınca arka hafifler ve kart kendiliğinden kayar.
const Phys = (() => {
  const G = 196;                       // 1 g (px/s²)
  const L = 42, A = 23, B = 19;        // dingil mesafesi; ağırlık merkezinin ön ve arka aksa uzaklığı
  const K2 = 16 * 16;                  // dönme ataleti yarıçapının karesi
  const VMAX = 450;                    // ~81 km/sa
  const MU = 2.3;                      // yanal tutuş (g)
  const TB = 13, TC = 1.42;            // lastik eğrisi: ~8 derecede tepe, sonra hafif düşüş
  const ENG = 300, BRAKE = 430, VLOW = 55;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const tire = (alpha, D) => -D * Math.sin(TC * Math.atan(TB * alpha));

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
      ax = vf < vmax ? ENG * (1 - u * u) + 14 : -(vf - vmax) * 2.5;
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
    const rate = tgt === 0 ? 7.5 : (tgt * k.steer < 0 ? 11 : 4.6);
    k.steer += clamp(tgt - k.steer, -rate * dt, rate * dt);
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    const grip = mod && mod.grip != null ? mod.grip : 1, vmax = mod && mod.vmax || VMAX;
    for (let i = 0; i < n; i++) sub(k, inp, h, grip, vmax, out);
    return out;
  }
  // havadayken: sadece süzül
  function air(k, dt) {
    k.x += k.vx * dt; k.y += k.vy * dt; k.a += k.w * dt; k.w *= Math.exp(-1.5 * dt);
    k.steer *= Math.exp(-6 * dt);
  }
  return { step, air, VMAX, G, MU };
})();
if (typeof module !== 'undefined') module.exports = Phys;
