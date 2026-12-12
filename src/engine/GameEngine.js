import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const FOG_COLOR = 0x04050c;
const MOON_DIRECTION = new THREE.Vector3(-26, 44, -52).normalize();
const MAX_DYNAMIC_TORCH_LIGHTS = 8;

// Reusable module-scope math objects (zero GC in render loop)
const _torchWorldPos = new THREE.Vector3();
const _lightOffset = new THREE.Vector3();
const _targetColor = new THREE.Color();

function detectSoftwareWebGL() {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const param = debugInfo ? debugInfo.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export class GameEngine {
  constructor(container) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.running = false;
    this.frameId = 0;
    this.elapsedTime = 0;
    this.contextLost = false;

    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    // 2. Scene & Deep Nocturnal Gothic Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(FOG_COLOR);
    this.scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0215);

    // Subtle dark metallic environment reflections for blackened steel & wrought iron
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.14;
    envScene.dispose();
    pmrem.dispose();

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.12, 420);
    this.camera.position.set(0, 3.2, 4.5);

    // 4. Lighting Rig
    this._setupLighting();

    // 5. Sky Dome, Moon, Starfield & Drifting Nocturnal Motes
    this._setupSkyAndAtmosphere();

    // 6. Post-Processing (EffectComposer + RenderPass + UnrealBloomPass + OutputPass)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.58, // richer glow for torches, portals, glowing eyes & arcane crystals
      0.58, // radius
      0.76 // threshold tuned for high-contrast gothic gloom
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // Pooled dynamic point lights for intense warm torches & arcane portals
    this.torchLightPool = [];
    for (let i = 0; i < MAX_DYNAMIC_TORCH_LIGHTS; i++) {
      const light = new THREE.PointLight(0xff7b24, 0, 20, 1.75);
      light.castShadow = false;
      light.visible = false;
      this.scene.add(light);
      this.torchLightPool.push(light);
    }

    // Active candidate buffer reused every frame
    this._nearestBuffer = [];

    // Modular hooks for future phases
    this._updatables = new Set();

    // Events
    this._onResize = this._handleResize.bind(this);
    this._onContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this._onContextRestored = () => {
      this.contextLost = false;
      this._lastTimestamp = performance.now();
    };
    this._onVisibilityChange = () => {
      if (!document.hidden) {
        this._lastTimestamp = performance.now();
      }
    };

    window.addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this._onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this._onContextRestored);

    this._lastTimestamp = 0;
    this._frameCallback = null;
  }

  getMaxAnisotropy() {
    return this.renderer.capabilities.getMaxAnisotropy();
  }

  getDomElement() {
    return this.renderer.domElement;
  }

  registerUpdatable(fn) {
    this._updatables.add(fn);
    return () => this._updatables.delete(fn);
  }

  _setupLighting() {
    // Low-intensity cold nocturnal hemisphere fill for deep dramatic shadows
    this.hemiLight = new THREE.HemisphereLight(0x283862, 0x080610, 0.34);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    // Colder, dimmer directional moonlight preserving soft dramatic shadows
    this.moonLight = new THREE.DirectionalLight(0x7ca2e8, 1.04);
    this.moonLight.castShadow = !this.isSoftwareGl;
    this.moonLight.shadow.mapSize.width = 2048;
    this.moonLight.shadow.mapSize.height = 2048;
    this.moonLight.shadow.camera.near = 6;
    this.moonLight.shadow.camera.far = 130;

    const frustumHalf = 34;
    this.moonLight.shadow.camera.left = -frustumHalf;
    this.moonLight.shadow.camera.right = frustumHalf;
    this.moonLight.shadow.camera.top = frustumHalf;
    this.moonLight.shadow.camera.bottom = -frustumHalf;
    this.moonLight.shadow.bias = -0.0005;
    this.moonLight.shadow.normalBias = 0.03;
    this.moonLight.shadow.radius = 3.2;

    this.moonLight.position.copy(MOON_DIRECTION).multiplyScalar(64);
    this.moonLight.target.position.set(0, 0, -10);
    this.scene.add(this.moonLight);
    this.scene.add(this.moonLight.target);

    // Subtle cold indigo-violet back-rim fill to carve out silhouettes in the dark
    this.rimLight = new THREE.DirectionalLight(0x364478, 0.28);
    this.rimLight.position.set(24, 14, 28);
    this.scene.add(this.rimLight);
  }

  _setupSkyAndAtmosphere() {
    this.skyAnchor = new THREE.Group();
    this.scene.add(this.skyAnchor);

    // Near-black deep nocturnal indigo-violet sky dome with eerie lunar haze
    const skyGeo = new THREE.SphereGeometry(310, 24, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(0x010207) },
        uMidColor: { value: new THREE.Color(0x050614) },
        uHorizonColor: { value: new THREE.Color(0x090818) },
        uMoonDir: { value: MOON_DIRECTION.clone() },
        uMoonGlowColor: { value: new THREE.Color(0x2d3e72) },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uMoonDir;
        uniform vec3 uMoonGlowColor;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          sky = mix(sky, uZenithColor, smoothstep(0.22, 0.85, h));

          float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
          float halo = pow(moonDot, 16.0) * 0.26 + pow(moonDot, 110.0) * 0.42;
          sky += uMoonGlowColor * halo;

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyAnchor.add(this.skyDome);

    // Cold pale-silver gothic moon (emissive triggers eerie bloom halo)
    const moonGeo = new THREE.SphereGeometry(11.5, 24, 24);
    const moonMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.25, 1.38, 1.75),
      fog: false,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.position.copy(MOON_DIRECTION).multiplyScalar(240);
    this.skyAnchor.add(this.moonMesh);

    // Subtle crisp starfield across the upper sky dome
    const starCount = 460;
    const starPositions = new Float32Array(starCount * 3);
    let seed = 42019;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.14 + rand() * 0.86);
      const r = 275;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xc8daff,
      size: 1.5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.72,
      fog: false,
      depthWrite: false,
    });
    this.starField = new THREE.Points(starGeo, starMat);
    this.skyAnchor.add(this.starField);

    // Drifting nocturnal mist motes around the player for depth cues
    const moteCount = 160;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (rand() - 0.5) * 44;
      motePos[i * 3 + 1] = (rand() - 0.3) * 18;
      motePos[i * 3 + 2] = (rand() - 0.5) * 56;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0x8ea9dc,
      size: 0.14,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.motes = new THREE.Points(moteGeo, moteMat);
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
  }

  /**
   * Aligns directional moonlight shadow frustum, sky dome, drifting motes, and smooth biome
   * atmosphere transitions (fog, moonlight, hemisphere tint) to the player.
   */
  updateAtmosphereForTarget(
    targetPos,
    torches,
    checkpointBraziers,
    dt,
    extraLights = null,
    activeBiome = null
  ) {
    // Smooth biome atmosphere transition (lerp FogExp2, sky horizon, moonlight & hemisphere fill)
    if (activeBiome && dt > 0) {
      const lerpAlpha = 1 - Math.exp(-1.45 * dt);

      _targetColor.setHex(activeBiome.fogColor);
      this.scene.fog.color.lerp(_targetColor, lerpAlpha);
      this.scene.background.lerp(_targetColor, lerpAlpha);
      this.scene.fog.density += (activeBiome.fogDensity - this.scene.fog.density) * lerpAlpha;

      _targetColor.setHex(activeBiome.skyHorizonColor);
      this.skyDome.material.uniforms.uHorizonColor.value.lerp(_targetColor, lerpAlpha);

      _targetColor.setHex(activeBiome.moonColor);
      this.moonLight.color.lerp(_targetColor, lerpAlpha);
      this.moonLight.intensity += (activeBiome.moonIntensity - this.moonLight.intensity) * lerpAlpha;

      _targetColor.setHex(activeBiome.hemiSkyColor);
      this.hemiLight.color.lerp(_targetColor, lerpAlpha);
      _targetColor.setHex(activeBiome.hemiGroundColor);
      this.hemiLight.groundColor.lerp(_targetColor, lerpAlpha);
      this.hemiLight.intensity += (activeBiome.hemiIntensity - this.hemiLight.intensity) * lerpAlpha;
    }

    // Snap shadow target to texel-aligned grid (0.5m step) to eliminate shadow edge shimmer
    const snap = 0.5;
    const sx = Math.round(targetPos.x / snap) * snap;
    const sy = Math.round(targetPos.y / snap) * snap;
    const sz = Math.round(targetPos.z / snap) * snap;

    this.moonLight.target.position.set(sx, sy, sz);
    _lightOffset.copy(MOON_DIRECTION).multiplyScalar(62);
    this.moonLight.position.set(sx + _lightOffset.x, sy + _lightOffset.y, sz + _lightOffset.z);

    // Keep infinite sky dome centered on player
    this.skyAnchor.position.set(targetPos.x, targetPos.y * 0.25, targetPos.z);

    // Gently drift mist motes wrapping around player volume
    const posAttr = this.motes.geometry.attributes.position;
    const arr = posAttr.array;
    const spanX = 44;
    const spanY = 18;
    const spanZ = 56;

    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += Math.sin(this.elapsedTime * 0.4 + i) * 0.18 * dt;
      arr[i + 1] += 0.22 * dt;
      arr[i + 2] += Math.cos(this.elapsedTime * 0.35 + i) * 0.15 * dt;

      // Modular wrap relative to targetPos so long teleports / save loads stay instantly populated
      const rx = ((((arr[i] - targetPos.x + spanX * 0.5) % spanX) + spanX) % spanX) - spanX * 0.5;
      const ry = ((((arr[i + 1] - targetPos.y + spanY * 0.35) % spanY) + spanY) % spanY) - spanY * 0.35;
      const rz = ((((arr[i + 2] - targetPos.z + spanZ * 0.5) % spanZ) + spanZ) % spanZ) - spanZ * 0.5;
      arr[i] = targetPos.x + rx;
      arr[i + 1] = targetPos.y + ry;
      arr[i + 2] = targetPos.z + rz;
    }
    posAttr.needsUpdate = true;

    // Animate torches & assign pooled point lights to nearest torches, braziers & portals
    this._updateTorchLights(targetPos, torches, checkpointBraziers, extraLights);
  }

  _updateTorchLights(targetPos, torches, checkpointBraziers, extraLights = null) {
    const t = this.elapsedTime;
    const candidates = this._nearestBuffer;
    candidates.length = 0;

    for (let i = 0; i < torches.length; i++) {
      const torch = torches[i];
      if (!torch.group.parent) continue;

      // Animate flame mesh subtly
      const flicker =
        Math.sin(t * 9.5 + torch.phase) * 0.12 +
        Math.sin(t * 17.3 + torch.phase * 1.7) * 0.07 +
        Math.cos(t * 5.2 + torch.phase * 0.6) * 0.05;

      const scaleY = 1.0 + flicker * 1.1;
      const scaleXZ = 1.0 - flicker * 0.35;
      torch.flameCore.scale.set(scaleXZ, scaleY, scaleXZ);
      torch.flameOuter.scale.set(scaleXZ * 1.05, scaleY * 1.08, scaleXZ * 1.05);

      torch.group.localToWorld(_torchWorldPos.copy(torch.lightLocalPos));
      const dx = _torchWorldPos.x - targetPos.x;
      const dy = _torchWorldPos.y - targetPos.y;
      const dz = _torchWorldPos.z - targetPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq < 48 * 48) {
        const iScale = torch.intensityScale || 1.0;
        const dScale = torch.distanceScale || 1.0;
        candidates.push({
          x: _torchWorldPos.x,
          y: _torchWorldPos.y,
          z: _torchWorldPos.z,
          distSq: iScale > 1.2 ? distSq * 0.78 : distSq,
          color: torch.color || 0xff7b24,
          intensity: (13.8 + flicker * 6.2) * iScale,
          distance: 19.5 * dScale,
        });
      }
    }

    // Also include active/nearby checkpoint braziers with cool moonfire glow
    if (checkpointBraziers) {
      for (let i = 0; i < checkpointBraziers.length; i++) {
        const b = checkpointBraziers[i];
        if (!b.group.parent) continue;

        b.crystal.rotation.y = t * 0.9 + i;
        b.crystal.position.y = 1.64 + Math.sin(t * 2.2 + i) * 0.06;

        b.group.getWorldPosition(_torchWorldPos);
        _torchWorldPos.y += 1.85;
        const dx = _torchWorldPos.x - targetPos.x;
        const dy = _torchWorldPos.y - targetPos.y;
        const dz = _torchWorldPos.z - targetPos.z;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < 36 * 36) {
          const active = b.isActivated();
          candidates.push({
            x: _torchWorldPos.x,
            y: _torchWorldPos.y,
            z: _torchWorldPos.z,
            distSq: distSq * 0.7, // prioritize nearby checkpoints
            color: active ? 0x6ec3ff : 0x4b74b8,
            intensity: active ? 8.5 + Math.sin(t * 4.0) * 1.1 : 3.2,
            distance: 15,
          });
        }
      }
    }

    // Include magic shop portals, puzzle room portals, mural lamps & unlock flashes
    if (extraLights && extraLights.length > 0) {
      for (let i = 0; i < extraLights.length; i++) {
        const el = extraLights[i];
        const dx = el.x - targetPos.x;
        const dy = el.y - targetPos.y;
        const dz = el.z - targetPos.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 42 * 42) {
          candidates.push({
            x: el.x,
            y: el.y,
            z: el.z,
            distSq: distSq * (el.priorityScale || 0.75),
            color: el.color,
            intensity: el.intensity,
            distance: el.distance || 14,
          });
        }
      }
    }

    candidates.sort((a, b) => a.distSq - b.distSq);

    const count = Math.min(candidates.length, this.torchLightPool.length);
    for (let i = 0; i < this.torchLightPool.length; i++) {
      const light = this.torchLightPool[i];
      if (i < count) {
        const c = candidates[i];
        light.visible = true;
        light.position.set(c.x, c.y, c.z);
        light.color.setHex(c.color);
        light.intensity = c.intensity;
        light.distance = c.distance;
      } else {
        light.visible = false;
        light.intensity = 0;
      }
    }
  }

  _handleResize() {
    const width = Math.max(this.container.clientWidth || window.innerWidth, 1);
    const height = Math.max(this.container.clientHeight || window.innerHeight, 1);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  _afterSoftwareDraw(cb) {
    const gl = this.renderer.getContext();
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!this.running) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  start(frameCallback) {
    if (this.running) return;
    this.running = true;
    this._frameCallback = frameCallback;
    this._lastTimestamp = performance.now();

    // Pre-compile shaders once on hardware GPU to avoid first-jump stutter
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    const tick = () => {
      if (!this.running) return;

      const now = performance.now();
      const rawDt = (now - this._lastTimestamp) * 0.001;
      this._lastTimestamp = now;
      const safeDt = Math.min(Math.max(rawDt, 0), 0.05);
      this.elapsedTime += safeDt;

      if (!this.contextLost) {
        if (this._frameCallback) {
          this._frameCallback(safeDt, this.elapsedTime);
        }
        for (const fn of this._updatables) {
          fn(safeDt, this.elapsedTime);
        }

        if (this.isSoftwareGl) {
          this.renderer.render(this.scene, this.camera);
        } else {
          this.composer.render();
        }
      }

      if (this.isSoftwareGl) {
        this._afterSoftwareDraw(tick);
      } else {
        this.frameId = window.requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      tick();
    } else {
      this.frameId = window.requestAnimationFrame(tick);
    }
  }

  stop() {
    this.running = false;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this._onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this._onContextRestored);

    this.skyDome.geometry.dispose();
    this.skyDome.material.dispose();
    this.moonMesh.geometry.dispose();
    this.moonMesh.material.dispose();
    this.starField.geometry.dispose();
    this.starField.material.dispose();
    this.motes.geometry.dispose();
    this.motes.material.dispose();
    if (this.moonLight && typeof this.moonLight.dispose === 'function') this.moonLight.dispose();
    if (this.hemiLight && typeof this.hemiLight.dispose === 'function') this.hemiLight.dispose();
    if (this.fillLight && typeof this.fillLight.dispose === 'function') this.fillLight.dispose();
    for (let i = 0; i < this.torchLightPool.length; i++) {
      if (typeof this.torchLightPool[i].dispose === 'function') {
        this.torchLightPool[i].dispose();
      }
    }
    this.envRenderTarget.dispose();
    if (this.bloomPass && typeof this.bloomPass.dispose === 'function') this.bloomPass.dispose();
    if (this.outputPass && typeof this.outputPass.dispose === 'function') this.outputPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
