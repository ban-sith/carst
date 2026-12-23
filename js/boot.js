// Three.js'i ve Blender modellerini yükler, sonra oyun dosyalarını sırayla çalıştırır.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const VERSION = '111';                 // oyun dosyaları değişince artır (index.html'deki ?v= ile birlikte)
const FILES = ['pist', 'fizik', 'audio', 'cizim', 'sehir', 'istanbul', 'kart', 'efekt', 'room', 'oyun', 'main'];
const bar = document.getElementById('loadbar'), msg = document.getElementById('loadmsg');
window.THREE = THREE;
try {
  const L = new GLTFLoader(), done = { n: 0 }, tick = p => { done.n++; if (bar) bar.style.transform = `scaleX(${done.n / (FILES.length + 3)})`; return p; };
  const [kart, sehir] = await Promise.all([L.loadAsync('models/kart.glb?v=' + VERSION).then(tick), L.loadAsync('models/sehir.glb?v=' + VERSION).then(tick),
    Promise.race([Promise.all(['64px "Dela Gothic One"', '64px "Russo One"', '700 32px Rubik'].map(f => document.fonts.load(f, 'カート祭ラーメンÇĞİŞ'))), new Promise(r => setTimeout(r, 2500))]).then(tick, tick)]);
  window.loadGLB = f => L.loadAsync('models/' + f + '?v=' + VERSION).then(g => g.scene); window.VERSION = VERSION;
  window.GLB = { kart: kart.scene, sehir: sehir.scene };
  for (const f of FILES) {
    await new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'js/' + f + '.js?v=' + VERSION; s.onload = ok; s.onerror = () => fail(new Error(f + '.js yüklenemedi'));
      document.head.appendChild(s);
    });
    tick();
  }
} catch (e) {
  if (msg) msg.textContent = 'Oyun yüklenemedi: ' + e.message + '. Sayfayı yenile.';
  throw e;
}
