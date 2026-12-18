// Three.js'i ve parlama (bloom) efektini modül olarak yükler, sonra oyun dosyalarını sırayla çalıştırır.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

window.THREE = THREE;
window.PP = { EffectComposer, RenderPass, UnrealBloomPass, OutputPass };

const VERSION = '30';
// Blender'da üretilen Tokyo modelleri (tools/tokyo_models.py). Yüklenemezse oyun onlarsız açılır.
window.MODELS = {};
const modelsReady = new Promise(done => {
  const t = setTimeout(done, 8000);
  new GLTFLoader().load('models/tokyo.glb?v=' + VERSION, g => { for (const ch of g.scene.children) window.MODELS[ch.name] = ch; clearTimeout(t); done(); }, undefined, () => { clearTimeout(t); done(); });
});
const FILES = ['audio', 'physics', 'track', 'scene3d', 'car3d', 'room', 'game', 'main'];
try {
  for (const f of FILES) {
    if (f === 'scene3d') await modelsReady;
    await new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'js/' + f + '.js?v=' + VERSION;
      s.onload = ok; s.onerror = () => fail(new Error(f + '.js yüklenemedi'));
      document.head.appendChild(s);
    });
  }
} catch (e) {
  const el = document.getElementById('loading');
  if (el) el.textContent = 'Oyun yüklenemedi: ' + e.message + '. Sayfayı yenile.';
  throw e;
}
