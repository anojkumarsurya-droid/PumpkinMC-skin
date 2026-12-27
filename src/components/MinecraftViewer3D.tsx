import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ArmModel } from '../types/plugin';

interface MinecraftViewer3DProps {
  skinSource: HTMLCanvasElement | string | null;
  capeSource: HTMLCanvasElement | string | null;
  armModel: ArmModel;
  pose: 'idle' | 'walk';
}

type CameraPreset = 'hero' | 'front' | 'back' | 'cape';

const CAMERA_TARGETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [2.8, 2.35, 3.6], target: [0, 1.05, 0] },
  front: { pos: [0, 1.45, 4.3], target: [0, 1.05, 0] },
  back: { pos: [0, 1.6, -4.3], target: [0, 1.05, 0] },
  cape: { pos: [-2.2, 1.5, -3.5], target: [0, 1.05, -0.2] },
};

/**
 * Sets UV coordinates on a BoxGeometry matching Minecraft's exact texture atlas net.
 * Three.js BoxGeometry face order: +X (right), -X (left), +Y (top), -Y (bottom), +Z (front), -Z (back).
 */
function applyBoxUVs(
  geo: THREE.BoxGeometry,
  texW: number,
  texH: number,
  faces: {
    px: [number, number, number, number];
    nx: [number, number, number, number];
    py: [number, number, number, number];
    ny: [number, number, number, number];
    pz: [number, number, number, number];
    nz: [number, number, number, number];
  }
) {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const order: Array<[number, number, number, number]> = [
    faces.px,
    faces.nx,
    faces.py,
    faces.ny,
    faces.pz,
    faces.nz,
  ];

  order.forEach(([x, y, w, h], faceIndex) => {
    const u0 = x / texW;
    const u1 = (x + w) / texW;
    const v1 = 1 - y / texH;
    const v0 = 1 - (y + h) / texH;
    const offset = faceIndex * 4;
    // Standard quad UV corners (top-left, top-right, bottom-left, bottom-right)
    uv.setXY(offset + 0, u0, v1);
    uv.setXY(offset + 1, u1, v1);
    uv.setXY(offset + 2, u0, v0);
    uv.setXY(offset + 3, u1, v0);
  });
  uv.needsUpdate = true;
}

function makePixelBox(
  w: number,
  h: number,
  d: number,
  texW: number,
  texH: number,
  u: number,
  v: number,
  mat: THREE.Material
) {
  // Minecraft voxel unit scale: 16 pixels = 1.0 world unit (player height = 2.0 units)
  const scale = 1 / 16;
  const geo = new THREE.BoxGeometry(w * scale, h * scale, d * scale);
  applyBoxUVs(geo, texW, texH, {
    py: [u + d, v, w, d], // top
    ny: [u + d + w, v, w, d], // bottom
    px: [u + d + w, v + d, d, h], // character left side (+X)
    nx: [u, v + d, d, h], // character right side (-X)
    pz: [u + d, v + d, w, h], // front (+Z)
    nz: [u + d + w + d, v + d, w, h], // back (-Z)
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function configurePixelTexture(tex: THREE.Texture, maxAniso: number) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
}

function detectSoftwareGl(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

const _camTarget = new THREE.Vector3();
const _ctrlTarget = new THREE.Vector3();

export function MinecraftViewer3D({
  skinSource,
  capeSource,
  armModel,
  pose,
}: MinecraftViewer3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('hero');

  const skinMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const hatMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const capeMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const capePivotRef = useRef<THREE.Group | null>(null);
  const rigRef = useRef<{
    root: THREE.Group;
    head: THREE.Group;
    rightArm: THREE.Group;
    leftArm: THREE.Group;
    rightLeg: THREE.Group;
    leftLeg: THREE.Group;
    rebuildArms: (model: ArmModel) => void;
  } | null>(null);
  const maxAnisoRef = useRef<number>(1);
  const poseRef = useRef(pose);
  const activeTransitionRef = useRef<{ active: boolean; preset: CameraPreset }>({
    active: false,
    preset: 'hero',
  });

  useEffect(() => {
    poseRef.current = pose;
  }, [pose]);

  // Mount Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    maxAnisoRef.current = renderer.capabilities.getMaxAnisotropy();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101318');
    scene.fog = new THREE.Fog('#101318', 9, 20);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(...CAMERA_TARGETS.hero.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.target.set(...CAMERA_TARGETS.hero.target);
    controls.update();

    controls.addEventListener('start', () => {
      activeTransitionRef.current.active = false;
    });

    // Balanced studio 3-point lighting with warm key and cool hemisphere fill
    const hemi = new THREE.HemisphereLight('#bfd6f5', '#2a221c', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffe4c4', 1.85);
    keyLight.position.set(3.8, 6.2, 4.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -2.5;
    keyLight.shadow.camera.right = 2.5;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -1.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7ea8e8', 0.9);
    rimLight.position.set(-4, 3.2, -3.5);
    scene.add(rimLight);

    // Subtle matte studio pedestal + contact shadow plane
    const pedestalGeo = new THREE.CylinderGeometry(1.15, 1.28, 0.14, 32);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#181c23',
      roughness: 0.72,
      metalness: 0.25,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.07;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ringGeo = new THREE.RingGeometry(1.11, 1.15, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#e66c2c',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    scene.add(ring);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.7,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.006;
    scene.add(shadowPlane);

    const gridFloor = new THREE.GridHelper(16, 16, '#232832', '#171b22');
    gridFloor.position.y = -0.14;
    scene.add(gridFloor);

    // Character materials
    const skinMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.85,
      metalness: 0.0,
    });
    const hatMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78,
      metalness: 0.0,
      transparent: true,
      alphaTest: 0.1,
    });
    const capeMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });

    skinMatRef.current = skinMat;
    hatMatRef.current = hatMat;
    capeMatRef.current = capeMat;

    // Articulated voxel player rig (pivot at bottom-center on pedestal y=0)
    const root = new THREE.Group();
    scene.add(root);

    const px = 1 / 16;

    // Legs (pivot at hip y = 12 * px)
    const rightLeg = new THREE.Group();
    rightLeg.position.set(-2 * px, 12 * px, 0);
    const rightLegMesh = makePixelBox(4, 12, 4, 64, 64, 0, 16, skinMat);
    rightLegMesh.position.y = -6 * px;
    rightLeg.add(rightLegMesh);
    root.add(rightLeg);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(2 * px, 12 * px, 0);
    const leftLegMesh = makePixelBox(4, 12, 4, 64, 64, 16, 48, skinMat);
    leftLegMesh.position.y = -6 * px;
    leftLeg.add(leftLegMesh);
    root.add(leftLeg);

    // Torso (y = 12..24 px)
    const torso = makePixelBox(8, 12, 4, 64, 64, 16, 16, skinMat);
    torso.position.set(0, 18 * px, 0);
    root.add(torso);

    // Head + outer hat/visor layer (pivot at neck y = 24 px)
    const head = new THREE.Group();
    head.position.set(0, 24 * px, 0);
    const headInner = makePixelBox(8, 8, 8, 64, 64, 0, 0, skinMat);
    headInner.position.y = 4 * px;
    head.add(headInner);

    const headOuter = makePixelBox(8.6, 8.6, 8.6, 64, 64, 32, 0, hatMat);
    headOuter.position.y = 4 * px;
    head.add(headOuter);
    root.add(head);

    // Arms (dynamic Classic 4px vs Slim 3px)
    const rightArm = new THREE.Group();
    const leftArm = new THREE.Group();
    root.add(rightArm, leftArm);

    const rebuildArms = (model: ArmModel) => {
      const clearGroup = (g: THREE.Group) => {
        while (g.children.length > 0) {
          const child = g.children[0] as THREE.Mesh;
          if (child.geometry) child.geometry.dispose();
          g.remove(child);
        }
      };
      clearGroup(rightArm);
      clearGroup(leftArm);

      const armW = model === 'slim' ? 3 : 4;
      const offsetX = model === 'slim' ? 5.5 : 6;
      rightArm.position.set(-offsetX * px, 22 * px, 0);
      leftArm.position.set(offsetX * px, 22 * px, 0);

      const rMesh = makePixelBox(armW, 12, 4, 64, 64, 40, 16, skinMat);
      rMesh.position.y = -4 * px;
      rightArm.add(rMesh);

      const lMesh = makePixelBox(armW, 12, 4, 64, 64, 32, 48, skinMat);
      lMesh.position.y = -4 * px;
      leftArm.add(lMesh);
    };

    rebuildArms(armModel);

    // Articulated cape hanging from upper back (pivot at shoulders)
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 23.2 * px, -2.15 * px);
    const capeGeo = new THREE.BoxGeometry(10 * px, 16 * px, 1 * px);
    applyBoxUVs(capeGeo, 64, 32, {
      py: [1, 0, 10, 1],
      ny: [11, 0, 10, 1],
      px: [11, 1, 1, 16],
      nx: [0, 1, 1, 16],
      pz: [12, 1, 10, 16], // inner side facing back
      nz: [1, 1, 10, 16], // outer back face visible behind player
    });
    const capeMesh = new THREE.Mesh(capeGeo, capeMat);
    capeMesh.position.set(0, -8 * px, -0.5 * px);
    capeMesh.castShadow = true;
    capeMesh.receiveShadow = true;
    capePivot.add(capeMesh);
    root.add(capePivot);
    capePivotRef.current = capePivot;

    rigRef.current = {
      root,
      head,
      rightArm,
      leftArm,
      rightLeg,
      leftLeg,
      rebuildArms,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize observer keeps viewport responsive inside split layouts
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation loop with software-WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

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

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      if (activeTransitionRef.current.active) {
        const dest = CAMERA_TARGETS[activeTransitionRef.current.preset];
        _camTarget.set(...dest.pos);
        _ctrlTarget.set(...dest.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, 6, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, 6, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, 6, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _ctrlTarget.x, 6, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _ctrlTarget.y, 6, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _ctrlTarget.z, 6, delta);
        if (camera.position.distanceTo(_camTarget) < 0.02) {
          activeTransitionRef.current.active = false;
        }
      }

      const rig = rigRef.current;
      if (rig) {
        if (poseRef.current === 'walk') {
          const swing = Math.sin(t * 5.2);
          rig.rightArm.rotation.x = swing * 0.55;
          rig.leftArm.rotation.x = -swing * 0.55;
          rig.rightLeg.rotation.x = -swing * 0.52;
          rig.leftLeg.rotation.x = swing * 0.52;
          rig.head.rotation.y = Math.sin(t * 1.4) * 0.14;
          rig.root.position.y = Math.abs(Math.sin(t * 5.2)) * 0.03;
          if (capePivotRef.current) {
            capePivotRef.current.rotation.x = 0.28 + Math.sin(t * 5.2) * 0.08 + Math.cos(t * 2.1) * 0.05;
          }
        } else {
          rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, Math.sin(t * 1.6) * 0.04, 6, delta);
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -Math.sin(t * 1.6) * 0.04, 6, delta);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 6, delta);
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 6, delta);
          rig.head.rotation.y = Math.sin(t * 0.85) * 0.16;
          rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, 0, 6, delta);
          if (capePivotRef.current) {
            capePivotRef.current.rotation.x = 0.14 + Math.sin(t * 1.7) * 0.05;
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      skinMat.map?.dispose();
      skinMat.dispose();
      hatMat.map?.dispose();
      hatMat.dispose();
      capeMat.map?.dispose();
      capeMat.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update arm geometry when switching classic (4px) <-> slim (3px)
  useEffect(() => {
    rigRef.current?.rebuildArms(armModel);
  }, [armModel]);

  // Swap skin texture cleanly
  useEffect(() => {
    if (!skinSource || !skinMatRef.current || !hatMatRef.current) return;

    const applyTex = (tex: THREE.Texture) => {
      configurePixelTexture(tex, maxAnisoRef.current);
      skinMatRef.current!.map?.dispose();
      skinMatRef.current!.map = tex;
      skinMatRef.current!.needsUpdate = true;

      hatMatRef.current!.map = tex;
      hatMatRef.current!.needsUpdate = true;
    };

    if (skinSource instanceof HTMLCanvasElement) {
      applyTex(new THREE.CanvasTexture(skinSource));
    } else {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(skinSource, (loaded) => {
        applyTex(loaded);
      });
    }
  }, [skinSource]);

  // Swap cape texture cleanly (hide mesh when null)
  useEffect(() => {
    if (!capeMatRef.current || !capePivotRef.current) return;

    if (!capeSource) {
      capePivotRef.current.visible = false;
      return;
    }

    capePivotRef.current.visible = true;
    const applyCape = (tex: THREE.Texture) => {
      configurePixelTexture(tex, maxAnisoRef.current);
      capeMatRef.current!.map?.dispose();
      capeMatRef.current!.map = tex;
      capeMatRef.current!.needsUpdate = true;
    };

    if (capeSource instanceof HTMLCanvasElement) {
      applyCape(new THREE.CanvasTexture(capeSource));
    } else {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(capeSource, (loaded) => {
        applyCape(loaded);
      });
    }
  }, [capeSource]);

  const handlePreset = (next: CameraPreset) => {
    setPreset(next);
    activeTransitionRef.current = { active: true, preset: next };
  };

  return (
    <div className="relative w-full h-full min-h-[420px] rounded-xl overflow-hidden border border-[#262b34] bg-[#101318]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full min-h-[420px] cursor-grab active:cursor-grabbing" />

      {/* Camera preset bar pinned unobtrusively at bottom-center (solid rgba, zero backdrop-blur over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 rounded-lg bg-[#14171c]/95 border border-[#262b34]">
        {(
          [
            { id: 'hero', label: '3/4 View' },
            { id: 'front', label: 'Front' },
            { id: 'back', label: 'Back' },
            { id: 'cape', label: 'Cape Angle' },
          ] as Array<{ id: CameraPreset; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handlePreset(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              preset === item.id
                ? 'bg-[#e66c2c] text-[#0d0f12]'
                : 'text-[#939cad] hover:text-[#eef1f5]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="pointer-events-none absolute top-3.5 left-4 text-xs text-[#939cad]">
        Drag to orbit · Scroll to zoom
      </div>
    </div>
  );
}
