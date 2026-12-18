'use strict';
// Karakter seçenekleri ve kart / sürücü çizimleri.
const COLORS = ['#ff4d4d', '#ff9f1c', '#ffd23f', '#3ddc84', '#2ec4ff', '#4361ee', '#b15cff', '#ff6fb5'];
const HATS = [['yok', 'Yok'], ['tac', 'Taç'], ['kask', 'Kask'], ['tavsan', 'Tavşan kulağı'], ['gozluk', 'Güneş gözlüğü'], ['kovboy', 'Kovboy'], ['parti', 'Parti şapkası']];
const FACES = [['gulen', 'Gülen'], ['kizgin', 'Kızgın'], ['saskin', 'Şaşkın'], ['dil', 'Dil çıkaran']];
// Yarışta anlık surat değişimleri
const EXPR = { 1: 'islak', 2: 'sirit', 3: 'sok', 4: 'utangac' };

function sanitizeProfile(p) {
  p = p && typeof p === 'object' ? p : {};
  const name = String(p.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Sürücü';
  return {
    name,
    color: COLORS.includes(p.color) ? p.color : COLORS[0],
    hat: HATS.some(h => h[0] === p.hat) ? p.hat : 'yok',
    face: FACES.some(f => f[0] === p.face) ? p.face : 'gulen',
    horn: Snd.HORNS.some(h => h[0] === p.horn) ? p.horn : 'dut',
  };
}

function shade(hex, amt) {
  const c = parseInt(String(hex).slice(1), 16) || 0;
  let r = c >> 16, g = (c >> 8) & 255, b = c & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round(r + (t - r) * p); g = Math.round(g + (t - g) * p); b = Math.round(b + (t - b) * p);
  return `rgb(${r},${g},${b})`;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }

// Suratın kendisi, 10 birim yarıçaplı kafa koordinatlarında
function drawFace(ctx, e) {
  const dark = '#2a1a12';
  ctx.fillStyle = dark; ctx.strokeStyle = dark; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  const blush = a => { ctx.fillStyle = `rgba(255,110,120,${a})`; circ(ctx, -6.3, 3, 2.1); ctx.fill(); circ(ctx, 6.3, 3, 2.1); ctx.fill(); ctx.fillStyle = dark; };
  const dots = r => { circ(ctx, -3.5, -1.5, r); ctx.fill(); circ(ctx, 3.5, -1.5, r); ctx.fill(); };
  const bigEyes = (r, pr) => {
    ctx.fillStyle = '#fff'; circ(ctx, -3.6, -1.6, r); ctx.fill(); circ(ctx, 3.6, -1.6, r); ctx.fill();
    ctx.lineWidth = 0.6; circ(ctx, -3.6, -1.6, r); ctx.stroke(); circ(ctx, 3.6, -1.6, r); ctx.stroke(); ctx.lineWidth = 1.3;
    ctx.fillStyle = dark; circ(ctx, -3.6, -1.4, pr); ctx.fill(); circ(ctx, 3.6, -1.4, pr); ctx.fill();
  };
  switch (e) {
    case 'kizgin':
      dots(1.3);
      ctx.beginPath(); ctx.moveTo(-6.2, -5.4); ctx.lineTo(-1.6, -3.6); ctx.moveTo(6.2, -5.4); ctx.lineTo(1.6, -3.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 7.2, 3.2, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
      break;
    case 'saskin':
      blush(0.4); bigEyes(2.4, 1.1);
      ctx.beginPath(); ctx.arc(-3.6, -5.6, 2, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(3.6, -5.6, 2, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 4.6, 1.8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'dil':
      blush(0.5);
      ctx.beginPath(); ctx.arc(-3.5, -0.8, 1.8, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(3.5, -0.8, 1.8, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff6b8b'; ctx.beginPath(); ctx.ellipse(1.2, 5.6, 2, 2.6, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 2.2, 3.6, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
      break;
    case 'islak':
      ctx.beginPath(); ctx.moveTo(-5.5, -2.8); ctx.lineTo(-2, -1.2); ctx.moveTo(5.5, -2.8); ctx.lineTo(2, -1.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3.5, 4.6);
      for (let i = 1; i <= 4; i++) ctx.lineTo(-3.5 + i * 1.75, 4.6 + (i % 2 ? -1 : 0.4));
      ctx.stroke();
      ctx.fillStyle = 'rgba(60,170,255,.9)';
      [[-7, -6], [6.5, -7.5], [0, -9.5]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(x, y - 2.6); ctx.quadraticCurveTo(x + 2, y + 0.6, x, y + 1.4); ctx.quadraticCurveTo(x - 2, y + 0.6, x, y - 2.6); ctx.fill(); });
      ctx.fillStyle = dark;
      break;
    case 'sirit':
      blush(0.35);
      circ(ctx, -3.5, -1.5, 1.3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(1.8, -1.4); ctx.lineTo(5.2, -1.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1.6, -4.6); ctx.lineTo(5.4, -5.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3.2, 3.4); ctx.quadraticCurveTo(1, 6.4, 4.6, 2); ctx.stroke();
      break;
    case 'sok':
      bigEyes(3, 0.8);
      ctx.beginPath(); ctx.ellipse(0, 5, 2.5, 3.1, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'utangac':
      blush(0.85);
      ctx.beginPath(); ctx.arc(-3.5, -2.2, 1.7, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(3.5, -2.2, 1.7, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, 4.4); ctx.quadraticCurveTo(-1, 3.4, 0, 4.4); ctx.quadraticCurveTo(1, 5.4, 2, 4.4); ctx.stroke();
      break;
    default: // gulen
      blush(0.5); dots(1.35);
      ctx.beginPath(); ctx.arc(0, 2, 3.8, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
}

function drawHead(ctx, x, y, r, p, expr) {
  ctx.save(); ctx.translate(x, y);
  const s = r / 10; ctx.scale(s, s);
  if (p.hat === 'tavsan') {
    [-1, 1].forEach(d => {
      ctx.save(); ctx.translate(d * 4.5, -13); ctx.rotate(d * 0.25);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9c9d4'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#ffb3c7'; ctx.beginPath(); ctx.ellipse(0, 0.5, 1.6, 5.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }
  // kafa
  ctx.fillStyle = '#ffd8ad'; circ(ctx, 0, 0, 10); ctx.fill();
  ctx.fillStyle = 'rgba(200,120,70,.18)'; ctx.beginPath(); ctx.arc(1.5, 1.5, 9, -0.3, Math.PI * 0.9); ctx.fill();
  ctx.strokeStyle = '#c98d5a'; ctx.lineWidth = 1.1; circ(ctx, 0, 0, 10); ctx.stroke();
  // saç perçemi
  if (p.hat === 'yok' || p.hat === 'gozluk') {
    ctx.fillStyle = '#5a3825';
    ctx.beginPath(); ctx.moveTo(-6, -7.6); ctx.quadraticCurveTo(-1, -13, 2, -9.2); ctx.quadraticCurveTo(4, -12, 6.5, -7.4); ctx.quadraticCurveTo(0, -10, -6, -7.6); ctx.fill();
  }
  drawFace(ctx, expr);
  switch (p.hat) {
    case 'tac': {
      ctx.fillStyle = '#ffcc00'; ctx.strokeStyle = '#c99400'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(-7.5, -15); ctx.lineTo(-3.5, -10.5); ctx.lineTo(0, -16.5); ctx.lineTo(3.5, -10.5); ctx.lineTo(7.5, -15); ctx.lineTo(7, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff4d6d'; circ(ctx, 0, -9.5, 1.4); ctx.fill();
      ctx.fillStyle = '#4dc3ff'; circ(ctx, -4.5, -9, 1); ctx.fill(); circ(ctx, 4.5, -9, 1); ctx.fill();
      break;
    }
    case 'kask': {
      ctx.save(); ctx.beginPath(); ctx.rect(-13, -15, 26, 11); ctx.clip();
      ctx.fillStyle = p.color; circ(ctx, 0, 0, 11.2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(-1.4, -12, 2.8, 8);
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(-5, -8.5, 2.6, 1.4, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = shade(p.color, -0.35); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-10.6, -4); ctx.lineTo(10.6, -4); ctx.stroke();
      break;
    }
    case 'gozluk': {
      ctx.fillStyle = '#1b1b25';
      rr(ctx, -7.2, -3.6, 6, 4, 1.6); ctx.fill(); rr(ctx, 1.2, -3.6, 6, 4, 1.6); ctx.fill();
      ctx.strokeStyle = '#1b1b25'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-1.2, -2.4); ctx.lineTo(1.2, -2.4); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-6.2, -3, 2, 1); ctx.fillRect(2.2, -3, 2, 1);
      break;
    }
    case 'kovboy': {
      ctx.fillStyle = '#9a6332'; ctx.beginPath(); ctx.ellipse(0, -7.6, 14.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b47a42'; rr(ctx, -6.5, -16, 13, 9.5, 4); ctx.fill();
      ctx.fillStyle = '#5c3415'; ctx.fillRect(-6.5, -9.6, 13, 2.2);
      break;
    }
    case 'parti': {
      ctx.save(); ctx.beginPath(); ctx.moveTo(-6, -7.5); ctx.lineTo(6, -7.5); ctx.lineTo(1, -22); ctx.closePath();
      ctx.fillStyle = p.color === '#b15cff' ? '#ff6fb5' : '#b15cff'; ctx.fill(); ctx.clip();
      ctx.fillStyle = '#ffd23f'; for (let i = 0; i < 4; i++) ctx.fillRect(-8, -10 - i * 4, 18, 1.6);
      ctx.restore();
      ctx.fillStyle = '#fff'; circ(ctx, 1, -22, 2.4); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

// Kartı yukarıdan çizer; sürücünün kafası her zaman dik durur ki surat görünsün.
function drawKart(ctx, x, y, a, p, o) {
  o = o || {};
  const z = o.z || 0;
  ctx.save(); ctx.translate(x, y);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.fillStyle = 'rgba(20,40,10,.25)';
  ctx.beginPath(); ctx.ellipse(4, 6, 25 - z * 0.06, 17 - z * 0.05, a, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -z);
  ctx.save(); ctx.rotate(a);
  const c = p.color, dk = shade(c, -0.35), lt = shade(c, 0.45);
  ctx.fillStyle = '#26262e';
  [[10, -14], [10, 14], [-13, -15], [-13, 15]].forEach(([wx, wy]) => { rr(ctx, wx - 6.5, wy - 4.5, 13, 9, 3); ctx.fill(); });
  ctx.fillStyle = dk; rr(ctx, -26, -14, 7, 28, 3); ctx.fill();
  ctx.fillStyle = c; rr(ctx, -21, -11.5, 41, 23, 9); ctx.fill();
  ctx.fillStyle = lt; rr(ctx, -16, -9.5, 30, 5, 2.5); ctx.fill();
  ctx.fillStyle = dk; rr(ctx, 15, -8.5, 8, 17, 4); ctx.fill();
  ctx.fillStyle = '#fff'; circ(ctx, 21, -5.5, 1.8); ctx.fill(); circ(ctx, 21, 5.5, 1.8); ctx.fill();
  ctx.fillStyle = '#33323d'; ctx.beginPath(); ctx.ellipse(-5, 0, 9.5, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  const hx = -Math.cos(a) * 4, hy = -Math.sin(a) * 4 - 9;
  drawHead(ctx, hx, hy, o.head || 12.5, p, o.expr || p.face);
  if (o.note) {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1d5e28'; ctx.lineWidth = 3;
    ctx.font = '800 22px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
    ctx.strokeText('♪♫', hx + 20, hy - 18); ctx.fillText('♪♫', hx + 20, hy - 18);
  }
  if (o.label) {
    ctx.font = '800 13px "Baloo 2", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = Math.max(30, ctx.measureText(p.name).width + 14), ly = hy - (p.hat === 'parti' || p.hat === 'tavsan' ? 44 : 34);
    ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, hx - w / 2, ly - 9, w, 18, 9); ctx.fill();
    ctx.fillStyle = shade(c, -0.45); ctx.fillText(p.name, hx, ly + 1);
  }
  ctx.restore();
}

// Menüdeki büyük önizleme ve listelerdeki küçük resimler
function drawPreview(cv, p, t, opt) {
  opt = opt || {};
  const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
  if (!opt.clear) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#bfe9a6'); g.addColorStop(1, '#8fcf72');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9a98a3'; ctx.fillRect(0, h * 0.62, w, h * 0.3);
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    const off = (t * 160) % 80;
    for (let x = -off; x < w; x += 80) ctx.fillRect(x, h * 0.765, 40, 4);
    ctx.fillStyle = '#e63946'; ctx.fillRect(0, h * 0.6, w, h * 0.025);
  }
  const s = Math.min(w / 110, h / 80) * (opt.zoom || 1);
  ctx.translate(w / 2, h * (opt.clear ? 0.66 : 0.7)); ctx.scale(s, s);
  const bob = opt.still ? 0 : Math.abs(Math.sin(t * 7)) * 1.2;
  drawKart(ctx, 0, 0, opt.angle == null ? -0.12 : opt.angle, p, { z: bob, expr: opt.expr, note: opt.note, head: 13 });
}

// Ödül simgeleri
function drawAwardIcon(ctx, k, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (k === 'su') {
    ctx.fillStyle = '#2ec4ff'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a8fc7'; ctx.beginPath(); ctx.moveTo(-3, 15); ctx.lineTo(3, 15); ctx.lineTo(0, 19); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-5, -6, 3, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffcc00';
    ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-10, -22); ctx.lineTo(-5, -17); ctx.lineTo(0, -24); ctx.lineTo(5, -17); ctx.lineTo(10, -22); ctx.lineTo(10, -14); ctx.fill();
  } else if (k === 'islak') {
    ctx.fillStyle = '#2ec4ff';
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(16, 0, 12, 8); ctx.arc(0, 6, 12.5, 0.15, Math.PI - 0.15); ctx.quadraticCurveTo(-16, 0, 0, -20); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.beginPath(); ctx.ellipse(-5, 2, 2.5, 5, 0.3, 0, Math.PI * 2); ctx.fill();
  } else if (k === 'duvar') {
    for (let r = 0; r < 4; r++) for (let c = -2; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#d9653b' : '#c4532c';
      ctx.fillRect(c * 12 + (r % 2 ? 6 : 0) - 6, r * 9 - 18, 11, 8);
    }
    ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.moveTo(14, -16); ctx.bezierCurveTo(14, -22, 22, -22, 22, -16); ctx.bezierCurveTo(22, -12, 18, -9, 14, -6); ctx.bezierCurveTo(10, -9, 6, -12, 6, -16); ctx.bezierCurveTo(6, -22, 14, -22, 14, -16); ctx.fill();
  } else {
    // altın kaplumbağa kupası
    ctx.fillStyle = '#c99400';
    [[-12, 8], [12, 8], [-11, -6], [11, -6]].forEach(([lx, ly]) => { ctx.beginPath(); ctx.ellipse(lx, ly, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill(); });
    circ(ctx, 0, -16, 6); ctx.fill();
    ctx.fillStyle = '#ffcc00'; ctx.beginPath(); ctx.ellipse(0, 1, 14, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c99400'; ctx.lineWidth = 1.6;
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const an = i * Math.PI / 3; ctx.lineTo(Math.cos(an) * 6, 1 + Math.sin(an) * 5.5); } ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#2a1a12'; circ(ctx, -2, -17, 1); ctx.fill(); circ(ctx, 2, -17, 1); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-6, -4, 3, 2, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a6332'; ctx.fillRect(-12, 14, 24, 6);
  }
  ctx.restore();
}
