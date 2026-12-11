import * as THREE from 'three';

export const QUALITY = {
  hoch:    { ratio: 2,    shadow: 2048, shadows: true },
  mittel:  { ratio: 1.5,  shadow: 2048, shadows: true },
  niedrig: { ratio: 1,    shadow: 1024, shadows: true }
};

// Renderer, Szene, Licht. Einmal pro App-Start.
export class Engine {
  constructor(canvas, quality = 'mittel') {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.3, 160);

    this.hemi = new THREE.HemisphereLight('#c4d8ff', '#5a4a38', 1.6);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffd9b0', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.fill = new THREE.DirectionalLight('#8fb0ff', 0.35);
    this.fill.position.set(-20, 15, -10);
    this.scene.add(this.fill);
    this.setQuality(quality);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setQuality(q) {
    this.quality = QUALITY[q] ? q : 'mittel';
    const Q = QUALITY[this.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.ratio));
    this.sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.renderer.shadowMap.enabled = Q.shadows;
    this.resize();
  }

  applyAmbience(map) {
    const a = map.ambience ?? {};
    this.scene.background = new THREE.Color(a.sky ?? '#1c2433');
    this.scene.fog = new THREE.Fog(a.fog ?? '#2a3142', 38, 85);
    const { w, h } = map.size;
    const d = new THREE.Vector3(...(a.sunDir ?? [-0.5, 1, 0.4])).normalize();
    this.sun.color.set(a.sun ?? '#ffd9b0');
    this.sun.target.position.set(w / 2, 0, h / 2);
    this.sun.position.set(w / 2 + d.x * 40, d.y * 40, h / 2 + d.z * 40);
    const ext = Math.max(w, h) * 0.62;
    const c = this.sun.shadow.camera;
    c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext;
    c.near = 1; c.far = 100;
    c.updateProjectionMatrix();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Hochformat: weiter sehen
    this.camera.fov = w < h ? 62 : 48;
    this.camera.updateProjectionMatrix();
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
