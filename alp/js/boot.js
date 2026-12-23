// Three.js ve efekt modüllerini yükler, ardından oyun dosyalarını sırayla çalıştırır.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

window.THREE = THREE;
window.PP = { EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass };

const VERSION = '62';
const FILES = ['audio', 'physics', 'track', 'world', 'karts', 'room', 'game', 'main'];
try {
  for (const f of FILES) {
    await new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'js/' + f + '.js?v=' + VERSION;
      s.onload = ok;
      s.onerror = () => fail(new Error(f + '.js yüklenemedi'));
      document.head.appendChild(s);
    });
  }
} catch (e) {
  const el = document.getElementById('loading');
  if (el) el.textContent = 'Oyun yüklenemedi: ' + e.message + '. Sayfayı yenile.';
  throw e;
}
