import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    (gl as WebGLRenderingContext)
      .getExtension('WEBGL_lose_context')
      ?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer
): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTexture = pmremGenerator.fromScene(
    new RoomEnvironment(),
    0.04
  ).texture;
  pmremGenerator.dispose();
  return envTexture;
}

export function createDeskMatTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#0c1322' : '#e2e8f0';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = isDark
      ? 'rgba(56, 189, 248, 0.08)'
      : 'rgba(15, 23, 42, 0.06)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralDocumentTexture(
  title = 'NORTHSTAR CLOUD SYSTEMS',
  docNumber = 'INV-2026-4819',
  totalText = '$6,635.73 USD'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 680;
  canvas.height = 880;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Crisp cream-white paper stock
    ctx.fillStyle = '#fbfbfc';
    ctx.fillRect(0, 0, 680, 880);

    // Subtle top accent band
    ctx.fillStyle = '#312e81';
    ctx.fillRect(0, 0, 680, 14);

    // Header text
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(title, 48, 82);

    ctx.fillStyle = '#475569';
    ctx.font = '15px monospace';
    ctx.fillText(`DOCUMENT # ${docNumber}`, 48, 114);
    ctx.fillText('ISSUE DATE: 2026-12-10   TERMS: NET 30', 48, 138);

    // Divider
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(48, 168);
    ctx.lineTo(632, 168);
    ctx.stroke();

    // Table header
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(48, 194, 584, 38);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('DESCRIPTION', 64, 218);
    ctx.fillText('QTY', 390, 218);
    ctx.fillText('TOTAL', 540, 218);

    // Line items
    const rows = [
      ['Compute Cluster Nodes - High Perf', '4', '$5,000.00'],
      ['Managed Storage - 10TB Persistent', '2', '$680.00'],
      ['Enterprise SLA Support - 24/7', '1', '$450.00'],
      ['Sales Tax (8.25%)', '—', '$505.73'],
    ];
    rows.forEach((row, idx) => {
      const y = 266 + idx * 54;
      ctx.fillStyle = '#0f172a';
      ctx.font = '16px sans-serif';
      ctx.fillText(row[0], 64, y);
      ctx.font = '16px monospace';
      ctx.fillText(row[1], 396, y);
      ctx.fillText(row[2], 516, y);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(48, y + 18);
      ctx.lineTo(632, y + 18);
      ctx.stroke();
    });

    // Total box
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(360, 520, 272, 74);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('TOTAL DUE', 382, 548);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(totalText, 382, 578);

    // Stamp watermark outline
    ctx.save();
    ctx.translate(150, 670);
    ctx.rotate(-0.18);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 180, 56);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('RECONCILED', 24, 35);
    ctx.restore();

    // Footer barcode stripes
    ctx.fillStyle = '#1e293b';
    for (let x = 48; x < 340; x += 9) {
      const w = (x % 18 === 0 ? 4 : 2);
      ctx.fillRect(x, 780, w, 44);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        const texKeys: Array<keyof THREE.MeshStandardMaterial> = [
          'map',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'aoMap',
          'emissiveMap',
          'alphaMap',
        ];
        for (const k of texKeys) {
          const maybeTex = std[k];
          if (maybeTex instanceof THREE.Texture) {
            maybeTex.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}
