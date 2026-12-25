import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CHARACTER_REGISTRY } from '../characters/CharacterRegistry';
import { CharacterAssetLoader } from '../characters/CharacterAssetLoader';
import { applyCustomizationToRig } from '../characters/CharacterCustomization';

// Node headless stubs so Three.js GLTFLoader parses embedded PNG textures cleanly in Vitest
if (typeof (globalThis as Record<string, unknown>).self === 'undefined') {
  (globalThis as Record<string, unknown>).self = globalThis;
}
if (typeof (globalThis as Record<string, unknown>).createImageBitmap === 'undefined') {
  (globalThis as Record<string, unknown>).createImageBitmap = async () =>
    ({ width: 64, height: 64, close: () => {} }) as unknown as ImageBitmap;
}

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('ARIX 3D Character GLB, Portrait & Audio Assets (V3.1)', () => {
  it('verifies all 8 GLBs exist, have unique SHA-256 hashes, and parse via Three.js GLTFLoader', async () => {
    const loader = new GLTFLoader();
    const hashes = new Set<string>();
    let totalTriangles = 0;

    for (const profile of CHARACTER_REGISTRY) {
      const glbPath = path.join(PUBLIC_DIR, profile.modelPath.replace(/^\//, ''));
      expect(fs.existsSync(glbPath), `Missing GLB: ${glbPath}`).toBe(true);

      const buf = fs.readFileSync(glbPath);
      expect(buf.byteLength).toBeGreaterThan(20_000);
      expect(buf.subarray(0, 4).toString('ascii')).toBe('glTF');

      const hash = crypto.createHash('sha256').update(buf).digest('hex');
      hashes.add(hash);

      const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        loader.parse(arrayBuffer, '', (result) => resolve(result), reject);
      });

      let meshCount = 0;
      let charTriangles = 0;
      const nodeNames = new Set<string>();

      gltf.scene.traverse((obj) => {
        if (obj.name) nodeNames.add(obj.name);
        if ((obj as THREE.Mesh).isMesh) {
          meshCount++;
          const geom = (obj as THREE.Mesh).geometry;
          const pos = geom.getAttribute('position');
          const uv = geom.getAttribute('uv');
          expect(pos, `${profile.id} mesh missing position`).toBeTruthy();
          expect(uv, `${profile.id} mesh missing UV`).toBeTruthy();
          const idx = geom.getIndex();
          charTriangles += idx ? idx.count / 3 : pos.count / 3;
        }
      });

      expect(meshCount).toBeGreaterThanOrEqual(10);
      expect(charTriangles).toBeGreaterThanOrEqual(7_500);
      totalTriangles += charTriangles;

      // Verify articulated humanoid bone hierarchy exists
      expect(nodeNames.has('Hips')).toBe(true);
      expect(nodeNames.has('Spine')).toBe(true);
      expect(nodeNames.has('Head')).toBe(true);
      expect(nodeNames.has('LeftUpperArm')).toBe(true);
      expect(nodeNames.has('RightUpperArm')).toBe(true);
      expect(nodeNames.has('LeftThigh')).toBe(true);
      expect(nodeNames.has('RightThigh')).toBe(true);

      // Verify feet grounded near Y=0 and realistic humanoid height (1.65m - 2.05m)
      gltf.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.08);
      expect(box.min.y).toBeLessThanOrEqual(0.08);
      expect(box.max.y).toBeGreaterThanOrEqual(1.65);
      expect(box.max.y).toBeLessThanOrEqual(2.05);

      // Verify live cosmetic customization updates rig without throwing
      applyCustomizationToRig(gltf.scene, profile.id, profile.defaultCustomization);
    }

    expect(hashes.size).toBe(8);
    expect(totalTriangles).toBeGreaterThan(60_000);
  });

  it('verifies all 8 SVG portraits, 8 voice WAVs, 4 footstep WAVs, and manifest JSON', () => {
    const manifestPath = path.join(PUBLIC_DIR, 'assets/characters/character-manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    expect(manifest.version).toBe('4.0.0');
    expect(manifest.characters).toHaveLength(8);

    for (const profile of CHARACTER_REGISTRY) {
      const svgPath = path.join(PUBLIC_DIR, profile.portraitPath.replace(/^\//, ''));
      expect(fs.existsSync(svgPath)).toBe(true);
      expect(fs.readFileSync(svgPath, 'utf-8')).toContain('<svg');

      const wavPath = path.join(PUBLIC_DIR, profile.voicePreviewPath.replace(/^\//, ''));
      expect(fs.existsSync(wavPath)).toBe(true);
      const wavBuf = fs.readFileSync(wavPath);
      expect(wavBuf.subarray(0, 4).toString('ascii')).toBe('RIFF');
      expect(wavBuf.subarray(8, 12).toString('ascii')).toBe('WAVE');
    }

    for (const surface of ['concrete', 'grass', 'gravel', 'metal']) {
      const stepPath = path.join(PUBLIC_DIR, `assets/audio/footsteps/${surface}.wav`);
      expect(fs.existsSync(stepPath)).toBe(true);
      const stepBuf = fs.readFileSync(stepPath);
      expect(stepBuf.subarray(0, 4).toString('ascii')).toBe('RIFF');
    }
  });

  it('falls back cleanly to an articulated procedural proxy if GLB loading fails in runtime', async () => {
    const assetLoader = new CharacterAssetLoader();
    const loaded = await assetLoader.loadCharacter('nyra');
    expect(loaded.characterId).toBe('nyra');
    expect(loaded.isFallback).toBe(true);
    expect(loaded.scene.getObjectByName('Hips')).toBeTruthy();
    expect(loaded.scene.getObjectByName('Head')).toBeTruthy();
    assetLoader.disposeInstance(loaded.scene);
    assetLoader.disposeAllCache();
  });
});
