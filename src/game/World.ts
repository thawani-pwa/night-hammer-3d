import * as THREE from 'three';
import { buildForwardBase } from './Base';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export type VisionMode = 'VISUAL' | 'NVG' | 'FLIR';
type ScanPulse = { mesh: THREE.Mesh; ring: THREE.Mesh; start: THREE.Vector3; end: THREE.Vector3; elapsed: number; duration: number };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export class NightWorld {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(54, 1, 0.1, 1800);
  private readonly clock = new THREE.Clock();
  private readonly drone = new THREE.Group();
  private readonly propeller = new THREE.Group();
  private readonly targetMarker = new THREE.Group();
  private readonly composer: EffectComposer;
  private pulse: ScanPulse | null = null;
  private target = new THREE.Vector3(38, 2, -34);
  private cameraYaw = 0;
  private cameraPitch = -0.16;
  private zoom = 1;
  private frame = 0;
  private disposed = false;
  private audioContext: AudioContext | null = null;

  private readonly onResize = () => this.resize();

  constructor(private readonly canvas: HTMLCanvasElement, private readonly onScanComplete: () => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.65;
    this.scene.background = new THREE.Color(0x050b15);
    this.scene.fog = new THREE.FogExp2(0x111b2a, 0.0026);
    this.buildLighting();
    this.buildTerrain();
    this.buildCity();
    buildForwardBase(this.scene, (x, z) => this.terrainHeight(x, z));
    this.buildDrone();
    this.buildTargetMarker();
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.72, 0.48, 0.82));
    this.camera.position.set(0, 34, 100);
    this.camera.lookAt(0, 0, 0);
    window.addEventListener('resize', this.onResize);
    this.resize();
    this.animate();
  }

  private buildLighting() {
    this.scene.add(new THREE.HemisphereLight(0xa9c5e8, 0x303039, 1.65));
    const moon = new THREE.DirectionalLight(0xb5c9f0, 2.8);
    moon.position.set(-120, 180, 80);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -180; moon.shadow.camera.right = 180;
    moon.shadow.camera.top = 180; moon.shadow.camera.bottom = -180;
    this.scene.add(moon);
    const fill = new THREE.DirectionalLight(0x5878a2, 0.9);
    fill.position.set(100, 55, -120);
    this.scene.add(fill);
    const positions = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 1200;
      positions[i * 3 + 1] = 90 + Math.random() * 360;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1200;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xc7d8f4, size: 0.8, transparent: true, opacity: 0.72 })));
  }

  private terrainHeight(x: number, z: number) {
    return Math.sin(x * 0.018) * 2.7 + Math.cos(z * 0.021) * 2.2 + Math.sin((x + z) * 0.012) * 2.8;
  }

  private buildTerrain() {
    const geometry = new THREE.PlaneGeometry(620, 620, 140, 140);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i); const z = position.getZ(i);
      position.setY(i, this.terrainHeight(x, z));
    }
    geometry.computeVertexNormals();
    const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x303a3d, roughness: 1, metalness: 0.02 }));
    terrain.receiveShadow = true;
    this.scene.add(terrain);
    const mountainMaterial = new THREE.MeshStandardMaterial({ color: 0x222c35, roughness: 1, flatShading: true });
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2; const radius = 220 + (i % 4) * 22; const height = 48 + (i % 5) * 13;
      const mountain = new THREE.Mesh(new THREE.ConeGeometry(24 + (i % 3) * 10, height, 7), mountainMaterial);
      mountain.position.set(Math.cos(angle) * radius, height * 0.45 - 4, Math.sin(angle) * radius);
      mountain.scale.z = 1.25; mountain.rotation.y = angle; mountain.castShadow = true;
      this.scene.add(mountain);
    }
    const roadMaterial = new THREE.MeshStandardMaterial({ color: 0x171d22, roughness: 0.95 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(620, 13), roadMaterial);
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.18, 18); this.scene.add(road);
    const road2 = new THREE.Mesh(new THREE.PlaneGeometry(12, 360), roadMaterial);
    road2.rotation.x = -Math.PI / 2; road2.position.set(-62, 0.2, -35); this.scene.add(road2);
    const lineMaterial = new THREE.MeshBasicMaterial({ color: 0x9a9a83, transparent: true, opacity: 0.28 });
    for (let i = -290; i < 300; i += 24) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.28), lineMaterial);
      dash.rotation.x = -Math.PI / 2; dash.position.set(i, 0.24, 18); this.scene.add(dash);
    }
  }

  private addBuilding(x: number, z: number, width: number, depth: number, height: number, color: number, lit = false) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.12 }));
    body.position.set(x, height / 2 + this.terrainHeight(x, z), z); body.castShadow = true; body.receiveShadow = true; this.scene.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.8, depth + 0.5), new THREE.MeshStandardMaterial({ color: 0x242c34, roughness: 0.75 }));
    roof.position.set(x, height + this.terrainHeight(x, z) + 0.35, z); roof.castShadow = true; this.scene.add(roof);
    if (lit) {
      const lamp = new THREE.PointLight(0xffc77a, 10, 34, 2);
      lamp.position.set(x, height * 0.72 + 2, z + depth * 0.55); this.scene.add(lamp);
      const windowMat = new THREE.MeshBasicMaterial({ color: 0xffc982 });
      for (let row = 0; row < Math.min(3, Math.floor(height / 5)); row += 1) {
        for (let col = 0; col < Math.max(2, Math.floor(width / 5)); col += 1) {
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3), windowMat);
          pane.position.set(x - width * 0.35 + col * 3.2, 3 + row * 4.2, z + depth / 2 + 0.02); this.scene.add(pane);
        }
      }
    }
  }

  private buildCity() {
    for (let i = 0; i < 34; i += 1) {
      const x = -170 + (i % 9) * 18; const z = -145 - Math.floor(i / 9) * 17;
      this.addBuilding(x, z, 9 + (i % 3) * 3, 8 + (i % 2) * 4, 12 + (i % 5) * 5, 0x303943, i % 4 === 0);
    }
    const runway = new THREE.Mesh(new THREE.PlaneGeometry(175, 24), new THREE.MeshStandardMaterial({ color: 0x252b30, roughness: 0.94 }));
    runway.rotation.x = -Math.PI / 2; runway.position.set(12, 0.26, -45); this.scene.add(runway);
    const runwayEdge = new THREE.MeshBasicMaterial({ color: 0xaab2b7, transparent: true, opacity: 0.38 });
    for (let x = -70; x <= 90; x += 20) {
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.45), runwayEdge);
      mark.rotation.x = -Math.PI / 2; mark.position.set(x, 0.31, -45); this.scene.add(mark);
    }
    this.addBuilding(-20, -78, 38, 26, 13, 0x39434b, true);
    this.addBuilding(28, -82, 42, 30, 15, 0x3b454c, true);
    this.addBuilding(90, -8, 30, 22, 11, 0x333d43, true);
    this.addBuilding(112, -8, 22, 20, 8, 0x353e43, false);
    const tankMaterial = new THREE.MeshStandardMaterial({ color: 0x68757b, metalness: 0.68, roughness: 0.42 });
    for (let i = 0; i < 5; i += 1) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 10, 24), tankMaterial);
      tank.position.set(82 + (i % 3) * 14, 5.2, 38 + Math.floor(i / 3) * 16); tank.castShadow = true; this.scene.add(tank);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.7, 24), new THREE.MeshStandardMaterial({ color: 0x859197, metalness: 0.7 }));
      cap.position.set(tank.position.x, 10.4, tank.position.z); this.scene.add(cap);
      const beacon = new THREE.PointLight(0xffa95e, 3.5, 20); beacon.position.set(tank.position.x, 13, tank.position.z); this.scene.add(beacon);
    }
    for (let i = 0; i < 18; i += 1) {
      const x = -125 + (i % 6) * 15; const z = 55 + Math.floor(i / 6) * 18;
      this.addBuilding(x, z, 10 + (i % 2) * 3, 9, 5 + (i % 4) * 2, 0x343c42, i % 5 === 0);
    }
    const perimeter = new THREE.Group(); const postMaterial = new THREE.MeshStandardMaterial({ color: 0x657079, metalness: 0.55 });
    for (let i = 0; i < 32; i += 1) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.8, 6), postMaterial);
      const angle = (i / 32) * Math.PI * 2; post.position.set(122 * Math.cos(angle), 1.4, 122 * Math.sin(angle)); perimeter.add(post);
    }
    this.scene.add(perimeter);
  }

  private buildDrone() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x242c31, metalness: 0.42, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.05, 10, 16), dark); body.rotation.z = Math.PI / 2; this.drone.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 25), new THREE.MeshStandardMaterial({ color: 0x303b41, metalness: 0.35, roughness: 0.56 })); this.drone.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 8), dark); tail.position.set(-4.1, 0.1, 0); this.drone.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.1, 3), dark); fin.position.set(-4.2, 1.1, 0); this.drone.add(fin);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshStandardMaterial({ color: 0x4b5961, metalness: 0.6 })); nose.position.x = 4.6; this.drone.add(nose);
    const cameraPod = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 14), new THREE.MeshStandardMaterial({ color: 0x111b22, metalness: 0.7, roughness: 0.2 })); cameraPod.position.set(2.3, -1.1, 0); this.drone.add(cameraPod);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), new THREE.MeshBasicMaterial({ color: 0x42caff })); lens.position.set(2.8, -1.1, 0); this.drone.add(lens);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 5.8), new THREE.MeshBasicMaterial({ color: 0x89949b })); prop.position.set(-5.2, 0.15, 0); this.propeller.add(prop);
    this.drone.add(this.propeller); this.drone.position.set(0, 54, 16); this.scene.add(this.drone);
  }

  private buildTargetMarker() {
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.8, 4.35, 48), new THREE.MeshBasicMaterial({ color: 0xffc66d, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    ring.rotation.x = -Math.PI / 2; this.targetMarker.add(ring);
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.55, 24), new THREE.MeshBasicMaterial({ color: 0xffe5b1, side: THREE.DoubleSide }));
    inner.rotation.x = -Math.PI / 2; this.targetMarker.add(inner);
    this.targetMarker.position.copy(this.target); this.targetMarker.position.y = this.terrainHeight(this.target.x, this.target.z) + 0.7; this.scene.add(this.targetMarker);
  }

  setAim(x: number, z: number) {
    this.target.set(clamp(x, -220, 220), 0, clamp(z, -220, 220));
    this.target.y = this.terrainHeight(this.target.x, this.target.z) + 0.8;
    this.targetMarker.position.copy(this.target);
  }

  setZoom(value: number) {
    this.zoom = clamp(value, 1, 10);
    this.camera.fov = 54 / Math.sqrt(this.zoom);
    this.camera.updateProjectionMatrix();
  }

  orbit(deltaX: number, deltaY: number) {
    this.cameraYaw += deltaX * 0.003;
    this.cameraPitch = clamp(this.cameraPitch + deltaY * 0.002, -0.75, 0.2);
  }

  setVisionMode(mode: VisionMode) {
    if (mode === 'NVG') {
      this.scene.background = new THREE.Color(0x071b0d); this.scene.fog = new THREE.FogExp2(0x0b2112, 0.0048); this.renderer.toneMappingExposure = 1.8;
    } else if (mode === 'FLIR') {
      this.scene.background = new THREE.Color(0x160c1a); this.scene.fog = new THREE.FogExp2(0x1a1020, 0.0042); this.renderer.toneMappingExposure = 1.45;
    } else {
      this.scene.background = new THREE.Color(0x050b15); this.scene.fog = new THREE.FogExp2(0x07101d, 0.0038); this.renderer.toneMappingExposure = 1.15;
    }
  }

  async startEngineAudio() {
    if (this.audioContext) { await this.audioContext.resume(); return; }
    const Context = window.AudioContext;
    if (!Context) return;
    this.audioContext = new Context();
    const oscillator = this.audioContext.createOscillator();
    const filter = this.audioContext.createBiquadFilter();
    const gain = this.audioContext.createGain();
    oscillator.type = 'sawtooth'; oscillator.frequency.value = 78;
    filter.type = 'lowpass'; filter.frequency.value = 145;
    gain.gain.value = 0.018;
    oscillator.connect(filter); filter.connect(gain); gain.connect(this.audioContext.destination);
    oscillator.start(); await this.audioContext.resume();
  }

  launchSurveyPulse() {
    if (this.pulse) return false;
    const start = this.drone.position.clone().add(new THREE.Vector3(0, -3, 0));
    const end = this.target.clone().add(new THREE.Vector3(0, 1.5, 0));
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.1, 18, 12), new THREE.MeshBasicMaterial({ color: 0x7de8ff, transparent: true, opacity: 0.95 }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.6, 48), new THREE.MeshBasicMaterial({ color: 0x8cecff, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; this.scene.add(mesh, ring);
    this.pulse = { mesh, ring, start, end, elapsed: 0, duration: 1.65 };
    return true;
  }

  private animate = () => {
    if (this.disposed) return;
    this.frame = window.requestAnimationFrame(this.animate);
    const delta = Math.min(this.clock.getDelta(), 0.04);
    const time = this.clock.elapsedTime;
    this.drone.position.set(Math.sin(time * 0.12) * 9, 54 + Math.sin(time * 0.55) * 1.4, 16 + Math.cos(time * 0.12) * 8);
    this.drone.rotation.z = Math.sin(time * 0.12) * 0.025;
    this.propeller.rotation.x += delta * 35; this.targetMarker.rotation.y += delta * 0.25;
    const distance = 96 / this.zoom; const horizontal = Math.cos(this.cameraPitch) * distance;
    this.camera.position.set(this.drone.position.x - Math.sin(this.cameraYaw) * horizontal, this.drone.position.y + 17 + Math.sin(-this.cameraPitch) * distance * 0.55, this.drone.position.z + Math.cos(this.cameraYaw) * horizontal);
    const lookAt = this.drone.position.clone().add(new THREE.Vector3(Math.sin(this.cameraYaw) * 26, -13, -Math.cos(this.cameraYaw) * 26));
    this.camera.lookAt(lookAt);
    if (this.pulse) {
      this.pulse.elapsed += delta; const t = clamp(this.pulse.elapsed / this.pulse.duration, 0, 1); const eased = t * t * (3 - 2 * t);
      this.pulse.mesh.position.lerpVectors(this.pulse.start, this.pulse.end, eased);
      this.pulse.mesh.scale.setScalar(0.65 + Math.sin(time * 24) * 0.12);
      this.pulse.ring.position.set(this.pulse.end.x, this.pulse.end.y + 0.25, this.pulse.end.z);
      this.pulse.ring.scale.setScalar(0.8 + t * 10);
      (this.pulse.ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.7;
      if (t >= 1) {
        this.scene.remove(this.pulse.mesh, this.pulse.ring);
        this.pulse.mesh.geometry.dispose(); this.pulse.ring.geometry.dispose(); this.pulse = null; this.onScanComplete();
      }
    }
    this.composer.render();
  };

  private resize() {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false); this.composer.setSize(width, height);
  }

  dispose() {
    this.disposed = true; window.cancelAnimationFrame(this.frame); window.removeEventListener('resize', this.onResize);
    if (this.audioContext) void this.audioContext.close();
    this.composer.dispose(); this.renderer.dispose();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
  }
}
