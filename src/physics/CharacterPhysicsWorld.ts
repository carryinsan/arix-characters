import RAPIER from '@dimforge/rapier3d-compat';
import type { SurfaceType } from '../characters/CharacterTypes';

export const PLAYER_CAPSULE = {
  radius: 0.36,
  halfHeight: 0.54, // Total height = 2*(0.54 + 0.36) = 1.80m
  eyeOffsetFromFeet: 1.62,
  crouchEyeOffsetFromFeet: 1.15,
};

export interface ArenaObstacleBox {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
}

export const ARENA_OBSTACLES: ArenaObstacleBox[] = [
  { x: 0, y: 1.4, z: -18, hx: 6, hy: 1.4, hz: 1.2 },
  { x: -16, y: 1.5, z: -8, hx: 1.4, hy: 1.5, hz: 5.5 },
  { x: 18, y: 1.5, z: 6, hx: 3.5, hy: 1.5, hz: 3.5 },
  { x: -12, y: 0.9, z: 16, hx: 4.5, hy: 0.9, hz: 1.4 },
];

/**
 * Deterministic terrain elevation (gentle tactical slopes + flat central concrete plaza).
 */
export function sampleArenaHeight(x: number, z: number): number {
  const distCenter = Math.hypot(x, z);
  const plazaBlend = Math.min(1, Math.max(0, (distCenter - 14) / 10));
  const hills =
    Math.sin(x * 0.055) * Math.cos(z * 0.055) * 2.8 +
    Math.sin((x + z) * 0.03) * 1.6;
  return Number((Math.max(0, hills + 1.4) * plazaBlend).toFixed(4));
}

export function sampleArenaSlopeDeg(x: number, z: number): number {
  const eps = 0.6;
  const hL = sampleArenaHeight(x - eps, z);
  const hR = sampleArenaHeight(x + eps, z);
  const hD = sampleArenaHeight(x, z - eps);
  const hU = sampleArenaHeight(x, z + eps);
  const dx = (hR - hL) / (2 * eps);
  const dz = (hU - hD) / (2 * eps);
  return (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI;
}

export function sampleArenaSurface(x: number, z: number): SurfaceType {
  if (Math.abs(x) < 12 && Math.abs(z) < 12) return 'concrete';
  if (x > 12 && Math.abs(z) < 10) return 'metal';
  if (Math.abs(x) < 5 && z >= 12) return 'gravel';
  return 'grass';
}

/**
 * Single authoritative Rapier 3D physics world for the playable character capsule.
 * All 8 characters share identical collision dimensions regardless of cosmetics.
 */
export class CharacterPhysicsWorld {
  private world: RAPIER.World | null = null;
  private controller: RAPIER.KinematicCharacterController | null = null;
  private playerBody: RAPIER.RigidBody | null = null;
  private playerCollider: RAPIER.Collider | null = null;
  private ready = false;
  private feetPos = { x: 0, y: 0, z: 4 };

  public async init(): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -22.0, z: 0 });
    this.controller = this.world.createCharacterController(0.03);
    this.controller.enableAutostep(0.45, 0.25, true);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((48 * Math.PI) / 180);

    // Build ground heightfield collider (41x41 grid over 140x140m)
    const nrows = 40;
    const ncols = 40;
    const heights = new Float32Array((nrows + 1) * (ncols + 1));
    const size = 140;
    for (let r = 0; r <= nrows; r++) {
      for (let c = 0; c <= ncols; c++) {
        const wx = (r / nrows - 0.5) * size;
        const wz = (c / ncols - 0.5) * size;
        heights[r * (ncols + 1) + c] = sampleArenaHeight(wx, wz);
      }
    }
    const groundDesc = RAPIER.ColliderDesc.heightfield(nrows, ncols, heights, {
      x: size,
      y: 1.0,
      z: size,
    });
    this.world.createCollider(groundDesc);

    // Static cover/wall boxes
    for (const box of ARENA_OBSTACLES) {
      const groundY = sampleArenaHeight(box.x, box.z);
      const desc = RAPIER.ColliderDesc.cuboid(box.hx, box.hy, box.hz).setTranslation(
        box.x,
        groundY + box.y,
        box.z
      );
      this.world.createCollider(desc);
    }

    // Authoritative player kinematic capsule
    const startGround = sampleArenaHeight(0, 4);
    const centerY = startGround + PLAYER_CAPSULE.halfHeight + PLAYER_CAPSULE.radius;
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, centerY, 4);
    this.playerBody = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.capsule(PLAYER_CAPSULE.halfHeight, PLAYER_CAPSULE.radius);
    this.playerCollider = this.world.createCollider(colDesc, this.playerBody);
    this.feetPos = { x: 0, y: startGround, z: 4 };
    this.ready = true;
  }

  public isReady(): boolean {
    return this.ready;
  }

  public getPlayerFeetPosition(): { x: number; y: number; z: number } {
    return { ...this.feetPos };
  }

  public teleportFeet(x: number, z: number): void {
    const y = sampleArenaHeight(x, z);
    this.feetPos = { x, y, z };
    if (this.playerBody) {
      this.playerBody.setNextKinematicTranslation({
        x,
        y: y + PLAYER_CAPSULE.halfHeight + PLAYER_CAPSULE.radius,
        z,
      });
      this.world?.step();
    }
  }

  public movePlayer(dx: number, dy: number, dz: number): { x: number; y: number; z: number; grounded: boolean } {
    if (!this.world || !this.controller || !this.playerBody || !this.playerCollider) {
      this.feetPos.x += dx;
      this.feetPos.z += dz;
      this.feetPos.y = sampleArenaHeight(this.feetPos.x, this.feetPos.z);
      return { ...this.feetPos, grounded: true };
    }

    this.controller.computeColliderMovement(this.playerCollider, { x: dx, y: dy, z: dz });
    const corr = this.controller.computedMovement();
    const cur = this.playerBody.translation();
    const nx = Math.max(-64, Math.min(64, cur.x + corr.x));
    const nz = Math.max(-64, Math.min(64, cur.z + corr.z));
    const ny = cur.y + corr.y;

    this.playerBody.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.world.step();

    const feetY = ny - (PLAYER_CAPSULE.halfHeight + PLAYER_CAPSULE.radius);
    this.feetPos = { x: nx, y: feetY, z: nz };
    return {
      x: nx,
      y: feetY,
      z: nz,
      grounded: this.controller.computedGrounded(),
    };
  }

  public dispose(): void {
    this.world?.free();
    this.world = null;
    this.controller = null;
    this.playerBody = null;
    this.playerCollider = null;
    this.ready = false;
  }
}
