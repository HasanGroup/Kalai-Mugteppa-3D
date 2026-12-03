import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildTerrain } from './buildTerrain';
import { buildFortress } from './buildFortress';
import { PESHTAK_POS, resolveWalkCollision, walkableHeightAt } from './footprint';
import { HERITAGE_PINS, LightingMode } from '../data/mugTepaData';

export interface CameraTargetRequest {
  position: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

interface MugTepaCanvasProps {
  lightingMode: LightingMode;
  cameraRequest: CameraTargetRequest | null;
  showPins: boolean;
  walkMode: boolean;
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
  onPinScreenUpdate: (positions: Record<string, { x: number; y: number; visible: boolean }>) => void;
  onWebGlError: (msg: string) => void;
}

// Pre-allocated scratch objects (Zero GC in render loop)
const _projVec = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _walkEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

const EYE_HEIGHT = 1.72;

interface LightingPresetValues {
  sunPos: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  skyTop: number;
  skyHorizon: number;
  nightFactor: number;
  exposure: number;
}

const LIGHTING_CONFIGS: Record<LightingMode, LightingPresetValues> = {
  sunset: {
    sunPos: [-110, 44, 82],
    sunColor: 0xffb870,
    sunIntensity: 2.45,
    hemiSky: 0x769ac7,
    hemiGround: 0x5d4936,
    hemiIntensity: 0.68,
    fogColor: 0xc29774,
    fogDensity: 0.0014,
    skyTop: 0x264473,
    skyHorizon: 0xd49b72,
    nightFactor: 0.0,
    exposure: 1.02,
  },
  day: {
    sunPos: [82, 132, 76],
    sunColor: 0xfff4e0,
    sunIntensity: 2.55,
    hemiSky: 0x9ac6eb,
    hemiGround: 0x5c5544,
    hemiIntensity: 0.8,
    fogColor: 0xb9cad4,
    fogDensity: 0.0011,
    skyTop: 0x356ea8,
    skyHorizon: 0xb8cddb,
    nightFactor: 0.0,
    exposure: 1.0,
  },
  night: {
    sunPos: [-65, 92, -65],
    sunColor: 0x7898db,
    sunIntensity: 0.42,
    hemiSky: 0x20325a,
    hemiGround: 0x1a1510,
    hemiIntensity: 0.36,
    fogColor: 0x0b1222,
    fogDensity: 0.0022,
    skyTop: 0x050914,
    skyHorizon: 0x14203b,
    nightFactor: 1.0,
    exposure: 1.15,
  },
};

export const MugTepaCanvas: React.FC<MugTepaCanvasProps> = ({
  lightingMode,
  cameraRequest,
  showPins,
  walkMode,
  joystickRef,
  onPinScreenUpdate,
  onWebGlError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const lightingModeRef = useRef<LightingMode>(lightingMode);
  const showPinsRef = useRef<boolean>(showPins);
  const walkModeRef = useRef<boolean>(walkMode);
  const onPinUpdateRef = useRef(onPinScreenUpdate);
  const onErrorRef = useRef(onWebGlError);
  const wakeLoopRef = useRef<() => void>(() => {});
  const onToggleWalkModeRef = useRef<(entering: boolean) => void>(() => {});
  const transitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });

  useEffect(() => {
    lightingModeRef.current = lightingMode;
    wakeLoopRef.current();
  }, [lightingMode]);

  useEffect(() => {
    showPinsRef.current = showPins;
    wakeLoopRef.current();
  }, [showPins]);

  useEffect(() => {
    const prev = walkModeRef.current;
    walkModeRef.current = walkMode;
    if (prev !== walkMode) {
      onToggleWalkModeRef.current(walkMode);
    }
    wakeLoopRef.current();
  }, [walkMode]);

  useEffect(() => {
    onPinUpdateRef.current = onPinScreenUpdate;
  }, [onPinScreenUpdate]);

  useEffect(() => {
    onErrorRef.current = onWebGlError;
  }, [onWebGlError]);

  useEffect(() => {
    if (!cameraRequest || walkModeRef.current) return;
    transitionRef.current.pos.set(...cameraRequest.position);
    transitionRef.current.target.set(...cameraRequest.target);
    transitionRef.current.active = true;
    wakeLoopRef.current();
  }, [cameraRequest]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      onErrorRef.current(
        err instanceof Error ? err.message : 'WebGL initialization failed on this device.'
      );
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onErrorRef.current('WebGL context was lost. Please reload to restore the 3D scene.');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const initialCfg = LIGHTING_CONFIGS[lightingModeRef.current];
    scene.fog = new THREE.FogExp2(initialCfg.fogColor, initialCfg.fogDensity);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.38;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.35, 1100);
    camera.position.set(0, 10.5, 96);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(-1.8, 17.5, 45);
    controls.minDistance = 10;
    controls.maxDistance = 260;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.04;
    controls.panSpeed = 0.85;

    // Sky Dome
    const skyGeo = new THREE.SphereGeometry(560, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(initialCfg.skyTop) },
        uHorizonColor: { value: new THREE.Color(initialCfg.skyHorizon) },
        uNightFactor: { value: initialCfg.nightFactor },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform float uNightFactor;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));
          if (uNightFactor > 0.05 && dir.y > 0.08) {
            vec2 starUv = floor(dir.xz / (dir.y + 0.15) * 90.0);
            float n = hash(starUv);
            if (n > 0.994) {
              col += vec3(0.85, 0.9, 1.0) * uNightFactor * smoothstep(0.08, 0.35, dir.y);
            }
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    const sunLight = new THREE.DirectionalLight(initialCfg.sunColor, initialCfg.sunIntensity);
    sunLight.position.set(...initialCfg.sunPos);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 380;
    const d = 125;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const hemiLight = new THREE.HemisphereLight(
      initialCfg.hemiSky,
      initialCfg.hemiGround,
      initialCfg.hemiIntensity
    );
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x9cbbe8, 0.28);
    rimLight.position.set(95, 48, -100);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const terrain = buildTerrain(maxAniso);
    const fortress = buildFortress(maxAniso);
    scene.add(terrain.group, fortress.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // First-Person Tourist Walk Mode State
    const savedOrbitPos = camera.position.clone();
    const savedOrbitTarget = controls.target.clone();
    let walkYaw = 0; // 0 = looking straight North (-Z)
    let walkPitch = 0.1;
    const pressedKeys = new Set<string>();
    let isDraggingLook = false;
    let activePointerId: number | null = null;
    let lastPtrX = 0;
    let lastPtrY = 0;

    let frameId = 0;
    let disposed = false;
    let loopRunning = false;
    let currentNightFactor = initialCfg.nightFactor;
    const clock = new THREE.Clock();
    const pinScreenCache: Record<string, { x: number; y: number; visible: boolean }> = {};
    const prevCamPos = camera.position.clone();
    const prevTarget = controls.target.clone();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const scheduleNext = () => {
      if (disposed || loopRunning) return;
      loopRunning = true;
      clock.getDelta();
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = scheduleNext;

    onToggleWalkModeRef.current = (entering: boolean) => {
      if (entering) {
        savedOrbitPos.copy(camera.position);
        savedOrbitTarget.copy(controls.target);
        controls.enabled = false;
        transitionRef.current.active = false;

        // Spawn at eye level (1.72m) on lower patterned plaza facing north toward the fan staircase & Peshtak
        const spawnX = PESHTAK_POS[0];
        const spawnZ = 82.0;
        camera.position.set(spawnX, walkableHeightAt(spawnX, spawnZ) + EYE_HEIGHT, spawnZ);
        walkYaw = 0;
        walkPitch = 0.08;
        _walkEuler.set(walkPitch, walkYaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(_walkEuler);
        camera.fov = 60;
        camera.updateProjectionMatrix();
      } else {
        if (document.pointerLockElement === renderer.domElement) {
          try {
            document.exitPointerLock();
          } catch {
            // ignore
          }
        }
        pressedKeys.clear();
        isDraggingLook = false;
        activePointerId = null;
        controls.enabled = true;
        camera.fov = 46;
        camera.updateProjectionMatrix();
        camera.position.copy(savedOrbitPos);
        controls.target.copy(savedOrbitTarget);
        controls.update();
      }
      scheduleNext();
    };

    // Walk Keyboard & Look Event Handlers
    const onKeyDown = (e: KeyboardEvent) => {
      if (!walkModeRef.current) return;
      if (document.activeElement?.tagName === 'INPUT') return;
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        pressedKeys.add(e.code);
        scheduleNext();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!walkModeRef.current) return;
      isDraggingLook = true;
      activePointerId = e.pointerId;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!walkModeRef.current) return;
      const locked = document.pointerLockElement === renderer.domElement;
      if (locked) {
        walkYaw -= e.movementX * 0.0024;
        walkPitch = THREE.MathUtils.clamp(walkPitch - e.movementY * 0.0022, -1.25, 1.15);
        scheduleNext();
        return;
      }
      if (!isDraggingLook || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      walkYaw += dx * 0.0042;
      walkPitch = THREE.MathUtils.clamp(walkPitch + dy * 0.0036, -1.25, 1.15);
      scheduleNext();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === activePointerId) {
        isDraggingLook = false;
        activePointerId = null;
      }
    };

    const onDoubleClick = () => {
      if (!walkModeRef.current) return;
      if (document.pointerLockElement === renderer.domElement) {
        try {
          document.exitPointerLock();
        } catch {
          // ignore
        }
      } else {
        try {
          renderer.domElement.requestPointerLock?.();
        } catch {
          // ignore iframe restriction cleanly — drag-to-look remains active
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);

    const cancelTransition = () => {
      transitionRef.current.active = false;
      scheduleNext();
    };
    controls.addEventListener('start', cancelTransition);
    controls.addEventListener('change', scheduleNext);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      scheduleNext();
    };
    window.addEventListener('resize', handleResize);

    // Expose a fast poll hook for virtual touch joystick movement
    const joyInterval = window.setInterval(() => {
      if (walkModeRef.current && (Math.abs(joystickRef.current.x) > 0.02 || Math.abs(joystickRef.current.y) > 0.02)) {
        scheduleNext();
      }
    }, 50);

    const tick = () => {
      loopRunning = false;
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.1) || 0.016;

      // Smooth Lighting Atmosphere Transition
      const targetCfg = LIGHTING_CONFIGS[lightingModeRef.current];
      const lDamp = 4.0;

      _targetCamPos.set(...targetCfg.sunPos);
      sunLight.position.x = THREE.MathUtils.damp(sunLight.position.x, _targetCamPos.x, lDamp, delta);
      sunLight.position.y = THREE.MathUtils.damp(sunLight.position.y, _targetCamPos.y, lDamp, delta);
      sunLight.position.z = THREE.MathUtils.damp(sunLight.position.z, _targetCamPos.z, lDamp, delta);

      _colA.setHex(targetCfg.sunColor);
      sunLight.color.lerp(_colA, 1 - Math.exp(-lDamp * delta));
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, targetCfg.sunIntensity, lDamp, delta);

      _colA.setHex(targetCfg.hemiSky);
      _colB.setHex(targetCfg.hemiGround);
      hemiLight.color.lerp(_colA, 1 - Math.exp(-lDamp * delta));
      hemiLight.groundColor.lerp(_colB, 1 - Math.exp(-lDamp * delta));
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetCfg.hemiIntensity, lDamp, delta);

      if (scene.fog instanceof THREE.FogExp2) {
        _colA.setHex(targetCfg.fogColor);
        scene.fog.color.lerp(_colA, 1 - Math.exp(-lDamp * delta));
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, targetCfg.fogDensity, lDamp, delta);
      }

      _colA.setHex(targetCfg.skyTop);
      _colB.setHex(targetCfg.skyHorizon);
      skyMat.uniforms.uTopColor.value.lerp(_colA, 1 - Math.exp(-lDamp * delta));
      skyMat.uniforms.uHorizonColor.value.lerp(_colB, 1 - Math.exp(-lDamp * delta));

      currentNightFactor = THREE.MathUtils.damp(currentNightFactor, targetCfg.nightFactor, lDamp, delta);
      skyMat.uniforms.uNightFactor.value = currentNightFactor;
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetCfg.exposure,
        lDamp,
        delta
      );
      scene.environmentIntensity = THREE.MathUtils.lerp(0.38, 0.18, currentNightFactor);

      terrain.lanternGlowMaterial.emissiveIntensity = 0.25 + currentNightFactor * 3.4;
      for (const pl of terrain.nightPointLights) {
        pl.intensity = currentNightFactor * 38;
      }
      for (const spot of fortress.nightSpotLights) {
        spot.intensity = currentNightFactor * 2200;
      }
      for (const acc of fortress.nightAccentLights) {
        acc.intensity = currentNightFactor * 95;
      }

      let walkMoving = false;
      if (walkModeRef.current) {
        _walkEuler.set(walkPitch, walkYaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(_walkEuler);

        // Compute horizontal forward & right axes from yaw
        _forward.set(-Math.sin(walkYaw), 0, -Math.cos(walkYaw));
        _right.set(Math.cos(walkYaw), 0, -Math.sin(walkYaw));

        let moveFwd = joystickRef.current.y;
        let moveRight = joystickRef.current.x;

        if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) moveFwd += 1;
        if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) moveFwd -= 1;
        if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) moveRight += 1;
        if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) moveRight -= 1;

        const mag = Math.hypot(moveFwd, moveRight);
        if (mag > 0.01) {
          walkMoving = true;
          const normFwd = moveFwd / Math.max(1, mag);
          const normRight = moveRight / Math.max(1, mag);
          const sprint = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');
          const speed = sprint ? 11.5 : 6.4;

          const nextX = camera.position.x + (_forward.x * normFwd + _right.x * normRight) * speed * delta;
          const nextZ = camera.position.z + (_forward.z * normFwd + _right.z * normRight) * speed * delta;
          const [resolvedX, resolvedZ] = resolveWalkCollision(
            camera.position.x,
            camera.position.z,
            nextX,
            nextZ
          );
          camera.position.x = resolvedX;
          camera.position.z = resolvedZ;
        }

        const targetEyeY = walkableHeightAt(camera.position.x, camera.position.z) + EYE_HEIGHT;
        if (Math.abs(camera.position.y - targetEyeY) > 0.005) {
          walkMoving = true;
        }
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetEyeY, 14, delta);
      } else {
        if (transitionRef.current.active) {
          const camDamp = 4.6;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, transitionRef.current.pos.x, camDamp, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, transitionRef.current.pos.y, camDamp, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, transitionRef.current.pos.z, camDamp, delta);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, transitionRef.current.target.x, camDamp, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, transitionRef.current.target.y, camDamp, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, transitionRef.current.target.z, camDamp, delta);

          const posErr = camera.position.distanceTo(transitionRef.current.pos);
          const tgtErr = controls.target.distanceTo(transitionRef.current.target);
          if (posErr < 0.2 && tgtErr < 0.2) {
            transitionRef.current.active = false;
          }
        }
        controls.update();
      }

      renderer.render(scene, camera);

      if (showPinsRef.current && !walkModeRef.current) {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        for (const pin of HERITAGE_PINS) {
          _projVec.set(pin.worldPos[0], pin.worldPos[1], pin.worldPos[2]);
          _projVec.project(camera);
          const visible = _projVec.z < 1 && _projVec.z > -1;
          pinScreenCache[pin.id] = {
            x: (_projVec.x * 0.5 + 0.5) * w,
            y: (-_projVec.y * 0.5 + 0.5) * h,
            visible,
          };
        }
        onPinUpdateRef.current(pinScreenCache);
      }

      const camMoved =
        camera.position.distanceToSquared(prevCamPos) > 1e-5 ||
        controls.target.distanceToSquared(prevTarget) > 1e-5;
      prevCamPos.copy(camera.position);
      prevTarget.copy(controls.target);

      const lightingMoving =
        Math.abs(currentNightFactor - targetCfg.nightFactor) > 0.004 ||
        Math.abs(sunLight.intensity - targetCfg.sunIntensity) > 0.01;

      if (transitionRef.current.active || camMoved || lightingMoving || walkMoving) {
        scheduleNext();
      }
    };

    renderer.render(scene, camera);
    scheduleNext();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearInterval(joyInterval);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      controls.removeEventListener('start', cancelTransition);
      controls.removeEventListener('change', scheduleNext);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();

      skyGeo.dispose();
      skyMat.dispose();
      envTex.dispose();
      for (const dItem of terrain.disposables) dItem.dispose();
      for (const dItem of fortress.disposables) dItem.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [joystickRef]);

  return <div ref={mountRef} className="w-full h-full touch-none" />;
};
