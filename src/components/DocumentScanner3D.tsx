import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Eye, Pause, Play, RotateCcw, ScanLine } from 'lucide-react';
import {
  createDeskMatTexture,
  createProceduralDocumentTexture,
  createStudioEnvironment,
  detectSoftwareWebGL,
  disposeObject3D,
  isWebGLAvailable,
  useIsDarkMode,
} from '../utils/threeHelpers';

interface DocumentScanner3DProps {
  previewImageUrl?: string | null;
  activeLabel?: string;
  isDark?: boolean;
}

type CameraPreset = 'studio' | 'top' | 'side';

export const DocumentScanner3D: React.FC<DocumentScanner3DProps> = ({
  previewImageUrl,
  activeLabel = 'Optical Extraction Rig',
  isDark: isDarkProp,
}) => {
  const themeIsDark = useIsDarkMode();
  const isDark = isDarkProp ?? themeIsDark;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported] = useState(() => isWebGLAvailable());
  const [contextLost, setContextLost] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('studio');

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const targetPresetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    dirty: boolean;
  }>({
    pos: new THREE.Vector3(3.15, 2.35, 3.35),
    target: new THREE.Vector3(0, 0.25, 0),
    dirty: false,
  });

  const docMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const defaultDocTexRef = useRef<THREE.CanvasTexture | null>(null);
  const deskMatMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const selectPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    if (preset === 'studio') {
      targetPresetRef.current = {
        pos: new THREE.Vector3(3.15, 2.35, 3.35),
        target: new THREE.Vector3(0, 0.25, 0),
        dirty: true,
      };
    } else if (preset === 'top') {
      targetPresetRef.current = {
        pos: new THREE.Vector3(0.05, 4.1, 0.9),
        target: new THREE.Vector3(0, 0.1, 0),
        dirty: true,
      };
    } else {
      targetPresetRef.current = {
        pos: new THREE.Vector3(3.9, 1.05, 0.35),
        target: new THREE.Vector3(0, 0.4, 0),
        dirty: true,
      };
    }
  };

  // Sync dark/light backdrop & desk mat when theme switches
  useEffect(() => {
    const scene = sceneRef.current;
    if (scene) {
      const bgColor = isDark ? 0x090e1a : 0xf1f5f9;
      scene.background = new THREE.Color(bgColor);
      scene.fog = new THREE.FogExp2(bgColor, 0.085);
    }
    if (deskMatMaterialRef.current) {
      const oldTex = deskMatMaterialRef.current.map;
      deskMatMaterialRef.current.map = createDeskMatTexture(isDark);
      deskMatMaterialRef.current.needsUpdate = true;
      oldTex?.dispose();
    }
  }, [isDark]);

  // Dynamically swap platen sheet texture when hovering/selecting sample docs
  useEffect(() => {
    const mat = docMaterialRef.current;
    if (!mat) return;

    if (!previewImageUrl) {
      if (defaultDocTexRef.current && mat.map !== defaultDocTexRef.current) {
        const prev = mat.map;
        mat.map = defaultDocTexRef.current;
        mat.needsUpdate = true;
        if (prev && prev !== defaultDocTexRef.current) prev.dispose();
      }
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (cancelled || !docMaterialRef.current) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      const prev = docMaterialRef.current.map;
      docMaterialRef.current.map = tex;
      docMaterialRef.current.needsUpdate = true;
      if (prev && prev !== defaultDocTexRef.current) prev.dispose();
    };
    img.src = previewImageUrl;

    return () => {
      cancelled = true;
    };
  }, [previewImageUrl]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !webglSupported) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 280);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener(
      'webglcontextlost',
      handleContextLost
    );
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const bgHex = isDark ? 0x090e1a : 0xf1f5f9;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.085);

    const envMap = createStudioEnvironment(renderer);
    scene.environment = envMap;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(3.15, 2.35, 3.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false; // Prevent hijacking page scroll
    controls.enablePan = false;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.target.set(0, 0.25, 0);

    // Three-Point Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xc7d2fe, 0x0f172a, 0.6);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    keyLight.position.set(4.5, 6.2, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 3.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.95);
    rimLight.position.set(-4, 3.5, -4);
    scene.add(rimLight);

    // Build Multi-Part Procedural Optical Scanner Rig (THREE.Group)
    const rigGroup = new THREE.Group();
    scene.add(rigGroup);

    // 1. Inspection Desk Surface
    const deskMatTex = createDeskMatTexture(isDark);
    const deskMaterial = new THREE.MeshStandardMaterial({
      map: deskMatTex,
      roughness: 0.78,
      metalness: 0.15,
    });
    deskMatMaterialRef.current = deskMaterial;
    const deskFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.6, 0.12, 48),
      deskMaterial
    );
    deskFloor.position.y = -0.06;
    deskFloor.receiveShadow = true;
    rigGroup.add(deskFloor);

    // 2. Anodized Aluminum Plinth Base (ExtrudeGeometry with bevel)
    const plinthShape = new THREE.Shape();
    const pw = 2.35;
    const pd = 2.85;
    const pr = 0.14;
    plinthShape.moveTo(-pw / 2 + pr, -pd / 2);
    plinthShape.lineTo(pw / 2 - pr, -pd / 2);
    plinthShape.quadraticCurveTo(pw / 2, -pd / 2, pw / 2, -pd / 2 + pr);
    plinthShape.lineTo(pw / 2, pd / 2 - pr);
    plinthShape.quadraticCurveTo(pw / 2, pd / 2, pw / 2 - pr, pd / 2);
    plinthShape.lineTo(-pw / 2 + pr, pd / 2);
    plinthShape.quadraticCurveTo(-pw / 2, pd / 2, -pw / 2, pd / 2 - pr);
    plinthShape.lineTo(-pw / 2, -pd / 2 + pr);
    plinthShape.quadraticCurveTo(-pw / 2, -pd / 2, -pw / 2 + pr, -pd / 2);

    const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 3,
    });
    plinthGeo.rotateX(Math.PI / 2);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      roughness: 0.45,
      metalness: 0.78,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.y = 0.125;
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    rigGroup.add(plinthMesh);

    // 3. Recessed Platen Bezel & Rubber Corner Guides
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.88,
    });
    const bezelMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.02, 0.03, 2.52),
      bezelMat
    );
    bezelMesh.position.y = 0.155;
    bezelMesh.receiveShadow = true;
    rigGroup.add(bezelMesh);

    // 4. Physical Document Sheet on Platen (slightly curved/elevated paper)
    const docTex = createProceduralDocumentTexture();
    defaultDocTexRef.current = docTex;
    const docMaterial = new THREE.MeshStandardMaterial({
      map: docTex,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    docMaterialRef.current = docMaterial;

    const paperGeo = new THREE.PlaneGeometry(1.72, 2.22, 16, 20);
    paperGeo.rotateX(-Math.PI / 2);
    const posAttr = paperGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      // Realistic subtle corner curl on physical paper
      const edgeCurl =
        Math.max(0, (Math.abs(x) - 0.55) * 0.05) +
        Math.max(0, (z - 0.75) * 0.06);
      posAttr.setY(i, edgeCurl);
    }
    paperGeo.computeVertexNormals();
    const paperMesh = new THREE.Mesh(paperGeo, docMaterial);
    paperMesh.position.set(0, 0.178, 0.04);
    paperMesh.castShadow = true;
    paperMesh.receiveShadow = true;
    rigGroup.add(paperMesh);

    // 5. Twin Brushed-Titanium Gantry Pillars + Overhead Optical Arch
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.24,
      metalness: 0.9,
    });
    const pillarGeo = new THREE.CylinderGeometry(0.055, 0.075, 1.38, 20);
    const leftPillar = new THREE.Mesh(pillarGeo, titaniumMat);
    leftPillar.position.set(-1.02, 0.8, -0.82);
    leftPillar.castShadow = true;
    rigGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, titaniumMat);
    rightPillar.position.set(1.02, 0.8, -0.82);
    rightPillar.castShadow = true;
    rigGroup.add(rightPillar);

    // Overhead bridge rail
    const archBridge = new THREE.Mesh(
      new THREE.BoxGeometry(2.24, 0.1, 0.24),
      plinthMat
    );
    archBridge.position.set(0, 1.48, -0.82);
    archBridge.castShadow = true;
    rigGroup.add(archBridge);

    // 6. Articulated Dual Optical Camera Head + Sapphire Lens Ring
    const cameraArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.09, 0.78),
      titaniumMat
    );
    cameraArm.position.set(0, 1.45, -0.42);
    cameraArm.castShadow = true;
    rigGroup.add(cameraArm);

    const lensBarrelMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.2,
      metalness: 0.92,
    });
    const cyanRingMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.6,
    });

    [-0.14, 0.14].forEach((offsetX) => {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.075, 0.14, 24),
        lensBarrelMat
      );
      barrel.position.set(offsetX, 1.36, -0.14);
      rigGroup.add(barrel);

      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.068, 0.011, 12, 24),
        cyanRingMat
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(offsetX, 1.29, -0.14);
      rigGroup.add(glowRing);
    });

    // 7. Sweeping Optical Laser Scan Bar + Translucent Beam Plane
    const scanBarGroup = new THREE.Group();
    const scanBarMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.5,
    });
    const scanBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 1.82, 16),
      scanBarMat
    );
    scanBar.rotation.z = Math.PI / 2;
    scanBarGroup.add(scanBar);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamCurtain = new THREE.Mesh(
      new THREE.PlaneGeometry(1.76, 0.22),
      beamMat
    );
    beamCurtain.position.y = 0.11;
    scanBarGroup.add(beamCurtain);
    scanBarGroup.position.set(0, 0.21, 0);
    rigGroup.add(scanBarGroup);

    // 8. Floating Structured Field Nodes (Indigo / Cyan / Emerald accents)
    const nodeColors = [0x6366f1, 0x22d3ee, 0x10b981];
    const floatingNodes: THREE.Mesh[] = nodeColors.map((hex, i) => {
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.75,
      });
      const cube = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.075, 0),
        mat
      );
      cube.position.set(-0.68 + i * 0.68, 0.86 + (i % 2) * 0.18, 0.45);
      cube.castShadow = true;
      rigGroup.add(cube);
      return cube;
    });

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();

      if (targetPresetRef.current.dirty) {
        camera.position.lerp(targetPresetRef.current.pos, 0.1);
        controls.target.lerp(targetPresetRef.current.target, 0.1);
        if (camera.position.distanceTo(targetPresetRef.current.pos) < 0.03) {
          targetPresetRef.current.dirty = false;
        }
      }

      controls.autoRotate =
        !isSoftwareGl && !prefersReducedMotion && autoRotateRef.current;
      controls.autoRotateSpeed = 1.1;
      controls.update();

      if (!prefersReducedMotion) {
        // Sweep optical scan bar across the paper platen
        scanBarGroup.position.z = Math.sin(elapsed * 1.15) * 0.96;

        // Hover & rotate floating extracted field nodes
        floatingNodes.forEach((node, idx) => {
          node.rotation.y = elapsed * (0.8 + idx * 0.25);
          node.rotation.x = Math.sin(elapsed * 0.9 + idx) * 0.25;
          node.position.y =
            0.82 + (idx % 2) * 0.16 + Math.sin(elapsed * 1.7 + idx * 1.4) * 0.05;
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 260);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      disposeObject3D(scene);
      envMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      docMaterialRef.current = null;
      defaultDocTexRef.current = null;
      deskMatMaterialRef.current = null;
      sceneRef.current = null;
    };
  }, [webglSupported]);

  return (
    <div className="relative w-full h-[320px] lg:h-[360px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#090E1A]">
      {!webglSupported || contextLost ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2 text-slate-500 dark:text-slate-400">
          <ScanLine className="w-8 h-8 text-cyan-500" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            3D Optical Desk Preview
          </p>
          <p className="text-xs max-w-xs">
            Interactive 3D WebGL preview paused; all upload &amp; extraction tools remain ready.
          </p>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D document scanner visualization"
        />
      )}

      {/* Semantic Overlay HUD */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2 z-10">
        <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/75 dark:bg-black/55 backdrop-blur-md border border-white/10 text-xs text-slate-100">
          <ScanLine className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="font-medium truncate max-w-[180px]">
            {activeLabel}
          </span>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => setAutoRotate((a) => !a)}
          aria-label={autoRotate ? 'Pause 3D orbit' : 'Resume 3D orbit'}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/75 dark:bg-black/55 backdrop-blur-md border border-white/10 text-xs font-medium text-slate-100 hover:bg-slate-800/80"
        >
          {autoRotate ? (
            <>
              <Pause className="w-3 h-3 text-cyan-400" />
              <span>Pause Orbit</span>
            </>
          ) : (
            <>
              <Play className="w-3 h-3 text-emerald-400" />
              <span>Orbit</span>
            </>
          )}
        </motion.button>
      </div>

      {/* Camera Angle Presets Bottom HUD */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 z-10">
        <div className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-lg bg-slate-900/75 dark:bg-black/55 backdrop-blur-md border border-white/10">
          {(
            [
              { id: 'studio', label: '3/4 Studio' },
              { id: 'top', label: 'Top Scan' },
              { id: 'side', label: 'Side Rig' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => selectPreset(cam.id)}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                cameraPreset === cam.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => selectPreset('studio')}
          aria-label="Reset 3D camera"
          className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900/75 dark:bg-black/55 backdrop-blur-md border border-white/10 text-[11px] font-medium text-slate-200 hover:text-white"
        >
          <RotateCcw className="w-3 h-3" />
          <Eye className="w-3 h-3 hidden sm:inline" />
          <span>Drag to Orbit</span>
        </button>
      </div>
    </div>
  );
};
