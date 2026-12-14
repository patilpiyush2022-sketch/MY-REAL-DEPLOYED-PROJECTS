import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  FileText,
  Layers,
  RotateCcw,
  ScanLine,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  createDeskMatTexture,
  createProceduralDocumentTexture,
  createStudioEnvironment,
  detectSoftwareWebGL,
  disposeObject3D,
  isWebGLAvailable,
  useIsDarkMode,
} from '../utils/threeHelpers';

export type PaperFinish = 'matte' | 'thermal' | 'cardstock';

interface DocumentViewer3DProps {
  fileName: string;
  mimeType: string;
  previewDataUrl: string;
}

const FINISH_PRESETS: Record<
  PaperFinish,
  { label: string; roughness: number; metalness: number; curl: number }
> = {
  matte: {
    label: 'Matte Paper',
    roughness: 0.88,
    metalness: 0.02,
    curl: 1.0,
  },
  thermal: {
    label: 'Thermal Receipt',
    roughness: 0.34,
    metalness: 0.08,
    curl: 1.65,
  },
  cardstock: {
    label: 'Cardstock',
    roughness: 0.94,
    metalness: 0.01,
    curl: 0.3,
  },
};

export const DocumentViewer3D: React.FC<DocumentViewer3DProps> = ({
  fileName,
  mimeType,
  previewDataUrl,
}) => {
  const isDark = useIsDarkMode();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported] = useState(() => isWebGLAvailable());
  const [contextLost, setContextLost] = useState(false);

  const [paperFinish, setPaperFinish] = useState<PaperFinish>('matte');
  const [rakingLight, setRakingLight] = useState(false);
  const [scanSweep, setScanSweep] = useState(true);

  const rakingLightRef = useRef(rakingLight);
  rakingLightRef.current = rakingLight;

  const scanSweepRef = useRef(scanSweep);
  scanSweepRef.current = scanSweep;

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const deskMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const paperMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const paperGeometryRef = useRef<THREE.PlaneGeometry | null>(null);
  const basePositionsRef = useRef<Float32Array | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rakingDirectionalRef = useRef<THREE.DirectionalLight | null>(null);
  const scanBarRef = useRef<THREE.Group | null>(null);

  const isPdf = mimeType === 'application/pdf';

  const applyPaperCurl = (geo: THREE.PlaneGeometry, curlFactor: number) => {
    const base = basePositionsRef.current;
    if (!base) return;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      // Subtle edge & corner curl + mild natural paper ripple for raking-light inspection
      const cornerLift =
        (Math.max(0, Math.abs(bx) - 0.65) * 0.09 +
          Math.max(0, bz - 0.88) * 0.11) *
        curlFactor;
      const microRipple =
        Math.sin(bx * 4.2 + bz * 2.1) * 0.009 * curlFactor;
      pos.setY(i, by + cornerLift + microRipple);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };

  // Sync Dark / Light environment backdrop
  useEffect(() => {
    const scene = sceneRef.current;
    if (scene) {
      const bg = isDark ? 0x060911 : 0xe2e8f0;
      scene.background = new THREE.Color(bg);
      scene.fog = new THREE.FogExp2(bg, 0.075);
    }
    if (deskMaterialRef.current) {
      const oldMap = deskMaterialRef.current.map;
      deskMaterialRef.current.map = createDeskMatTexture(isDark);
      deskMaterialRef.current.needsUpdate = true;
      oldMap?.dispose();
    }
  }, [isDark]);

  // Sync Paper Finish material properties and physical curl
  useEffect(() => {
    const spec = FINISH_PRESETS[paperFinish];
    if (paperMaterialRef.current) {
      paperMaterialRef.current.roughness = spec.roughness;
      paperMaterialRef.current.metalness = spec.metalness;
      paperMaterialRef.current.needsUpdate = true;
    }
    if (paperGeometryRef.current) {
      applyPaperCurl(paperGeometryRef.current, spec.curl);
    }
  }, [paperFinish]);

  // Sync Raking Light vs Standard Studio Lighting
  useEffect(() => {
    if (keyLightRef.current) {
      keyLightRef.current.intensity = rakingLight ? 0.45 : 1.5;
    }
    if (rakingDirectionalRef.current) {
      rakingDirectionalRef.current.intensity = rakingLight ? 2.4 : 0.0;
    }
  }, [rakingLight]);

  // Sync Scan Sweep visibility
  useEffect(() => {
    if (scanBarRef.current) {
      scanBarRef.current.visible = scanSweep;
    }
  }, [scanSweep]);

  // Load real document image texture or procedural PDF sheet
  useEffect(() => {
    const mat = paperMaterialRef.current;
    if (!mat) return;

    if (!previewDataUrl || isPdf) {
      const shortName =
        fileName.length > 26 ? `${fileName.slice(0, 23)}...` : fileName;
      const procTex = createProceduralDocumentTexture(
        isPdf ? 'PDF DOCUMENT SHEET' : 'ARCHIVED DOCUMENT',
        shortName,
        isPdf ? 'MULTI-PAGE PDF' : 'EXTRACTED RECORD'
      );
      const old = mat.map;
      mat.map = procTex;
      mat.needsUpdate = true;
      old?.dispose();
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (cancelled || !paperMaterialRef.current) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      const old = paperMaterialRef.current.map;
      paperMaterialRef.current.map = tex;
      paperMaterialRef.current.needsUpdate = true;
      old?.dispose();
    };
    img.src = previewDataUrl;

    return () => {
      cancelled = true;
    };
  }, [previewDataUrl, isPdf, fileName]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !webglSupported) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 420);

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
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const bgHex = isDark ? 0x060911 : 0xe2e8f0;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.075);

    const envMap = createStudioEnvironment(renderer);
    scene.environment = envMap;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(0.35, 3.25, 2.55);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enableZoom = true;
    controls.minDistance = 1.8;
    controls.maxDistance = 7.0;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.target.set(0, 0.08, 0);

    // Studio & Raking Lights
    const hemiLight = new THREE.HemisphereLight(0xe0e7ff, 0x0f172a, 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.5);
    keyLight.position.set(3.2, 5.5, 3.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 2.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const rakingDirLight = new THREE.DirectionalLight(0xbae6fd, 0.0);
    rakingDirLight.position.set(-3.6, 0.72, 1.2);
    rakingDirLight.castShadow = !isSoftwareGl;
    scene.add(rakingDirLight);
    rakingDirectionalRef.current = rakingDirLight;

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-3.5, 3.2, -3.5);
    scene.add(rimLight);

    const deskGroup = new THREE.Group();
    scene.add(deskGroup);

    // Studio Desk Surface
    const deskTex = createDeskMatTexture(isDark);
    const deskMat = new THREE.MeshStandardMaterial({
      map: deskTex,
      roughness: 0.82,
      metalness: 0.12,
    });
    deskMaterialRef.current = deskMat;
    const deskMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.2, 0.14, 56),
      deskMat
    );
    deskMesh.position.y = -0.07;
    deskMesh.receiveShadow = true;
    deskGroup.add(deskMesh);

    // Brushed Aluminum Calibration Frame Under Sheet
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.82,
    });
    const trayMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 0.04, 3.04),
      trayMat
    );
    trayMesh.position.y = 0.02;
    trayMesh.castShadow = true;
    trayMesh.receiveShadow = true;
    deskGroup.add(trayMesh);

    // Calibration Corner Fiducials
    const fiducialMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.5,
    });
    const cornerOffsets: Array<[number, number]> = [
      [-1.12, -1.45],
      [1.12, -1.45],
      [-1.12, 1.45],
      [1.12, 1.45],
    ];
    cornerOffsets.forEach(([cx, cz]) => {
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.012, 0.08),
        fiducialMat
      );
      marker.position.set(cx, 0.045, cz);
      deskGroup.add(marker);
    });

    // Physical Document Sheet Mesh
    const paperGeo = new THREE.PlaneGeometry(2.1, 2.75, 24, 30);
    paperGeo.rotateX(-Math.PI / 2);
    basePositionsRef.current = new Float32Array(
      paperGeo.attributes.position.array
    );
    paperGeometryRef.current = paperGeo;

    const initialTex = createProceduralDocumentTexture(
      'LOADING DOCUMENT...',
      fileName,
      '3D INSPECTOR'
    );
    const paperMat = new THREE.MeshStandardMaterial({
      map: initialTex,
      roughness: FINISH_PRESETS[paperFinish].roughness,
      metalness: FINISH_PRESETS[paperFinish].metalness,
      side: THREE.DoubleSide,
    });
    paperMaterialRef.current = paperMat;
    applyPaperCurl(paperGeo, FINISH_PRESETS[paperFinish].curl);

    const paperMesh = new THREE.Mesh(paperGeo, paperMat);
    paperMesh.position.y = 0.052;
    paperMesh.castShadow = true;
    paperMesh.receiveShadow = true;
    deskGroup.add(paperMesh);

    // Optical Scan Sweep Beam
    const scanBarGroup = new THREE.Group();
    const beamBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 2.16, 12),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x22d3ee,
        emissiveIntensity: 2.0,
      })
    );
    beamBar.rotation.z = Math.PI / 2;
    scanBarGroup.add(beamBar);

    const curtain = new THREE.Mesh(
      new THREE.PlaneGeometry(2.12, 0.16),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    curtain.position.y = 0.08;
    scanBarGroup.add(curtain);
    scanBarGroup.position.set(0, 0.08, 0);
    scanBarGroup.visible = scanSweepRef.current;
    deskGroup.add(scanBarGroup);
    scanBarRef.current = scanBarGroup;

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
      controls.update();

      if (!prefersReducedMotion) {
        if (scanSweepRef.current) {
          scanBarGroup.position.z = Math.sin(elapsed * 1.1) * 1.25;
        }
        if (rakingLightRef.current) {
          const angle = Math.sin(elapsed * 0.7) * 0.85;
          rakingDirLight.position.set(
            -Math.cos(angle) * 3.6,
            0.72,
            Math.sin(angle) * 2.4
          );
        }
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
        const w = Math.max(entry.contentRect.width, 300);
        const h = Math.max(entry.contentRect.height, 360);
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
        onContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );
      disposeObject3D(scene);
      envMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      cameraRef.current = null;
      controlsRef.current = null;
      sceneRef.current = null;
      deskMaterialRef.current = null;
      paperMaterialRef.current = null;
      paperGeometryRef.current = null;
      basePositionsRef.current = null;
      keyLightRef.current = null;
      rakingDirectionalRef.current = null;
      scanBarRef.current = null;
    };
  }, [webglSupported]);

  const handleCameraZoom = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const offset = cam.position.clone().sub(ctrl.target);
    const nextLength = THREE.MathUtils.clamp(
      offset.length() * factor,
      1.8,
      7.0
    );
    offset.setLength(nextLength);
    cam.position.copy(ctrl.target).add(offset);
    ctrl.update();
  };

  const handleResetView = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.set(0.35, 3.25, 2.55);
    ctrl.target.set(0, 0.08, 0);
    ctrl.update();
  };

  return (
    <div className="relative w-full h-full min-h-[460px] lg:min-h-[600px] bg-slate-200 dark:bg-[#060911]">
      {!webglSupported || contextLost ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2 text-slate-500 dark:text-slate-400">
          <FileText className="w-9 h-9 text-cyan-500" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            3D Paper Desk Unavailable
          </p>
          <p className="text-xs max-w-xs">
            WebGL context is unavailable on this display. Switch back to 2D Flat mode in the toolbar above.
          </p>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D physical paper document inspector"
        />
      )}

      {/* Top HUD: Paper Finish Switcher */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-lg bg-slate-900/80 dark:bg-black/65 backdrop-blur-md border border-white/10">
          <Layers className="w-3.5 h-3.5 text-cyan-400 ml-1.5 mr-0.5 shrink-0" />
          {(Object.keys(FINISH_PRESETS) as PaperFinish[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPaperFinish(key)}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                paperFinish === key
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {FINISH_PRESETS[key].label}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto inline-flex items-center gap-1.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setRakingLight((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg backdrop-blur-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              rakingLight
                ? 'bg-amber-500/90 border-amber-300/60 text-slate-950'
                : 'bg-slate-900/80 dark:bg-black/65 border-white/10 text-slate-200 hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5 shrink-0" />
            <span>Raking Light</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setScanSweep((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg backdrop-blur-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              scanSweep
                ? 'bg-cyan-500/90 border-cyan-300/60 text-slate-950'
                : 'bg-slate-900/80 dark:bg-black/65 border-white/10 text-slate-200 hover:text-white'
            }`}
          >
            <ScanLine className="w-3.5 h-3.5 shrink-0" />
            <span>Scan Beam</span>
          </motion.button>
        </div>
      </div>

      {/* Bottom HUD: Zoom & Camera Reset */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 z-10">
        <span className="px-2.5 py-1 rounded-lg bg-slate-900/75 dark:bg-black/60 backdrop-blur-md border border-white/10 text-[11px] text-slate-300">
          Drag to orbit 360° &middot; Scroll to zoom
        </span>

        <div className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-lg bg-slate-900/80 dark:bg-black/65 backdrop-blur-md border border-white/10 text-slate-200">
          <button
            type="button"
            onClick={() => handleCameraZoom(0.84)}
            aria-label="Zoom in 3D view"
            title="Zoom in"
            className="p-1.5 rounded hover:bg-white/10 text-slate-200"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleCameraZoom(1.18)}
            aria-label="Zoom out 3D view"
            title="Zoom out"
            className="p-1.5 rounded hover:bg-white/10 text-slate-200"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset 3D camera"
            title="Reset camera"
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/10 text-[11px] font-medium text-slate-200"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
};
