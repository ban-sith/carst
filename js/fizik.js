'use strict';
// Kart sürüşü. Vites yok, arka iter, direksiyon direkt. İki hal var:
//  tutunma: lastik yanal hızı söndürür ama tutuşun bir sınırı vardır, hızlı girersen önden açar.
//  yanlama: dönerken frene dokununca arka atılır; gaz genişletir, gazı kesmek ve direksiyonu içeri kırmak daraltır.
const Phys = (() => {
  const VMAX = 26, G = 9.81, MU = 2.15, ENG = 12.5, BRAKE = 21, L = 1.3, GRAV = 21;
  const out = { slip: 0, latG: 0, steer: 0 };
  function step(k, inp, dt, mod) {
    const vmax = mod.vmax, A = MU * G * mod.grip, tgt = clamp(inp.steer, -1, 1);
    const rate = !tgt ? 8.5 : tgt * k.steer < 0 ? 12 : 5.2;
    k.steer += clamp(tgt - k.steer, -rate * dt, rate * dt);
    if (k.drift) return drift(k, inp, dt, mod, vmax, A);
    const c = Math.cos(k.a), s = Math.sin(k.a); let vf = k.vx * c + k.vz * s, vl = -k.vx * s + k.vz * c; const sp = Math.abs(vf), u = clamp(vf / vmax, 0, 1.3);
    let ax = 0;
    if (inp.brake) ax = vf > .5 ? -BRAKE * Math.min(1, mod.grip + .2) : vf > -7 ? -9 : 0;
    else if (inp.gas) ax = vf < 0 ? 20 : vf < vmax ? ENG * mod.eng * (1 - u * u * u) + .6 : -(vf - vmax) * 2.4;
    else ax = Math.abs(vf) < .3 ? -vf * 6 : -Math.sign(vf) * (2 + .07 * sp);
    ax -= mod.slope * GRAV * .45; if (mod.drag) ax -= vf * mod.drag;
    // ağırlık aktarımı: gazı kesince burun daha iyi ısırır, tam gazda kart hafif açar
    const bite = inp.brake ? 1.06 : inp.gas ? 1 - .05 * u : 1.09, lim = Math.min(.5, Math.atan(1.16 * A * bite * L / (vf * vf + 1)));
    const want = vf * Math.tan(k.steer * lim) / L;
    k.w += (want - k.w) * Math.min(1, dt * (9.5 - 2.5 * u));
    const ta = clamp(-vl * 13, -A * bite, A * bite);
    vf += ax * dt; vl += ta * dt;
    k.vx = c * vf - s * vl; k.vz = s * vf + c * vl; k.a += k.w * dt;
    // lastik gövdeyi hız yönüne çekmeye çalışır: kurtarması kolay
    if (sp > 3) k.a += clamp(Math.atan2(vl, sp), -.3, .3) * dt * 1.2;
    out.slip = Math.abs(vl) / 3.2 + (sp > 8 ? Math.max(0, Math.abs(vf * k.w) / A - .96) * 6 : 0); out.latG = vf * k.w / G; out.steer = k.steer;
    return out;
  }
  function drift(k, inp, dt, mod, vmax, A) {
    const d = k.drift, into = clamp(k.steer * d, -1, 1); let v = Math.hypot(k.vx, k.vz), th = Math.atan2(k.vz, k.vx); const u = clamp(v / vmax, 0, 1.3), gas = inp.gas && !inp.brake;
    const w = d * A * ((gas ? .86 : 1.06) + (into > 0 ? .36 : .62) * into) / Math.max(v, 7);
    th += w * dt;
    const ax = (inp.brake ? -BRAKE * .45 : gas ? ENG * mod.eng * (1 - u * u * u) - 3.2 : -5.5 - .08 * v) - mod.slope * GRAV * .4;
    v = Math.max(0, v + ax * dt);
    // gövde açısı yaylı döner: arka gerçekten savrulur, hafifçe aşar, sonra oturur
    const want = d * (.36 + .20 * Math.max(0, into) + (gas ? 0 : .10)), b = angd(k.a, th);
    k.bv = (k.bv || 0) + ((want - b) * 62 - (k.bv || 0) * 10.5) * dt;
    const nb = clamp(b + k.bv * dt, -1.0, 1.0), na = th + nb; k.w = dt > 0 ? angd(na, k.a) / dt : 0; k.a = na;
    k.vx = Math.cos(th) * v; k.vz = Math.sin(th) * v;
    out.slip = 1.4 + Math.abs(nb); out.latG = v * w / G; out.steer = clamp(k.steer * .35 - nb * 1.25, -1, 1);
    return out;
  }
  // çıkışta kart burnunun baktığı yöne toparlar
  function driftEnd(k, snap) {
    const v = Math.hypot(k.vx, k.vz), th = Math.atan2(k.vz, k.vx), t2 = th + angd(k.a, th) * snap;
    k.vx = Math.cos(t2) * v; k.vz = Math.sin(t2) * v; k.w *= .35; k.bv = 0; k.drift = 0;
  }
  return { step, driftEnd, VMAX, G, GRAV };
})();
if (typeof module !== 'undefined') module.exports = Phys;
