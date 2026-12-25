import * as THREE from 'three';
import type { WorldLandmark } from '../characters/CharacterAbilities';
import {
  ARENA_OBSTACLES,
  sampleArenaHeight,
  sampleArenaSurface,
} from '../physics/CharacterPhysicsWorld';

export const ARENA_LANDMARKS: WorldLandmark[] = [
  { id: 'central_plaza', name: 'Central Tactical Plaza', sector: 'Core Sector', x: 0, z: 0 },
  { id: 'north_relay', name: 'North Relay Beacon', sector: 'Highland North', x: 0, z: -38 },
  { id: 'east_catwalk', name: 'East Steel Platform', sector: 'Industrial East', x: 32, z: 2 },
  { id: 'west_overlook', name: 'West Ridge Overlook', sector: 'Timber West', x: -34, z: -12 },
  { id: 'south_trailhead', name: 'South Gravel Trailhead', sector: 'Coastal South', x: 2, z: 36 },
];

/**
 * Builds the realistic 140x140m outdoor proving ground for live TPP/FPP character
 * movement, surface-dependent footsteps, camera obstruction tests, and exploration abilities.
 */
export function buildExplorationArenaScene(): {
  group: THREE.Group;
  abilityRing: THREE.Mesh;
  routeLine: THREE.Line;
} {
  const group = new THREE.Group();
  group.name = 'ExplorationArena';

  // Terrain mesh matching physics heightfield exactly
  const size = 140;
  const segs = 56;
  const geom = new THREE.PlaneGeometry(size, size, segs, segs);
  geom.rotateX(-Math.PI / 2);
  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = sampleArenaHeight(x, z);
    pos.setY(i, y);

    const surf = sampleArenaSurface(x, z);
    if (surf === 'concrete') c.setHex(0x4b5159);
    else if (surf === 'metal') c.setHex(0x5d6770);
    else if (surf === 'gravel') c.setHex(0x6e6659);
    else c.setHex(0x3f4e3c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(
    geom,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 })
  );
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Tactical concrete/steel cover blocks matching Rapier static boxes
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x58606a, roughness: 0.78, metalness: 0.15 });
  for (const box of ARENA_OBSTACLES) {
    const groundY = sampleArenaHeight(box.x, box.z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(box.hx * 2, box.hy * 2, box.hz * 2), coverMat);
    mesh.position.set(box.x, groundY + box.y, box.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Landmark beacons
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xc8a96e, roughness: 0.45, metalness: 0.55 });
  for (const lm of ARENA_LANDMARKS) {
    const y = sampleArenaHeight(lm.x, lm.z);
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 10), beaconMat);
    pylon.position.set(lm.x, y + 1.6, lm.z);
    pylon.castShadow = true;
    group.add(pylon);
  }

  // Ability radial pulse ring (shown when Q ability activates)
  const ringGeom = new THREE.RingGeometry(0.9, 1.15, 36);
  ringGeom.rotateX(-Math.PI / 2);
  const abilityRing = new THREE.Mesh(
    ringGeom,
    new THREE.MeshBasicMaterial({ color: 0xc8a96e, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
  );
  abilityRing.visible = false;
  group.add(abilityRing);

  // Navigational route indicator line (Zara Route Planner / Vex Compass Trace / Aryan Route Awareness)
  const routeGeom = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.5, 0),
    new THREE.Vector3(0, 0.5, -10),
  ]);
  const routeLine = new THREE.Line(
    routeGeom,
    new THREE.LineBasicMaterial({ color: 0xc8a96e, transparent: true, opacity: 0.85 })
  );
  routeLine.visible = false;
  group.add(routeLine);

  return { group, abilityRing, routeLine };
}
