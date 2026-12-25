import * as THREE from 'three';
import type { CameraMode } from '../characters/CharacterTypes';
import {
  ARENA_OBSTACLES,
  PLAYER_CAPSULE,
  sampleArenaHeight,
} from '../physics/CharacterPhysicsWorld';

export interface CameraRigConfig {
  mode: CameraMode;
  followDistance: number;
  verticalOffset: number;
  shoulderOffsetX: number;
  damping: number;
}

/**
 * Switchable First-Person <-> Third-Person Camera Rig.
 * - Switching modes NEVER teleports the player or alters physics state.
 * - Uses analytical terrain & obstacle-box obstruction clamping (zero heavy per-frame scene raycasts).
 */
export class PlayerCameraRig {
  private readonly camera: THREE.PerspectiveCamera;
  private config: CameraRigConfig;
  private currentPos = new THREE.Vector3();
  private desiredPos = new THREE.Vector3();
  private lookTarget = new THREE.Vector3();
  private initialized = false;

  constructor(camera: THREE.PerspectiveCamera, initialMode: CameraMode = 'third-person', followDistance = 3.8) {
    this.camera = camera;
    this.config = {
      mode: initialMode,
      followDistance,
      verticalOffset: 1.52,
      shoulderOffsetX: 0.35,
      damping: 12,
    };
  }

  public getMode(): CameraMode {
    return this.config.mode;
  }

  public setMode(mode: CameraMode): void {
    this.config.mode = mode;
  }

  public toggleMode(): CameraMode {
    this.config.mode = this.config.mode === 'third-person' ? 'first-person' : 'third-person';
    return this.config.mode;
  }

  public setFollowDistance(dist: number): void {
    this.config.followDistance = Math.max(2.2, Math.min(6.5, dist));
  }

  public getFollowDistance(): number {
    return this.config.followDistance;
  }

  public update(
    dt: number,
    playerFeet: { x: number; y: number; z: number },
    yawRad: number,
    pitchRad: number,
    crouching: boolean
  ): { hideLocalCharacterMesh: boolean } {
    const eyeH = crouching ? PLAYER_CAPSULE.crouchEyeOffsetFromFeet : PLAYER_CAPSULE.eyeOffsetFromFeet;

    if (this.config.mode === 'first-person') {
      this.camera.position.set(playerFeet.x, playerFeet.y + eyeH, playerFeet.z);
      this.camera.rotation.set(pitchRad, yawRad, 0, 'YXZ');
      this.currentPos.copy(this.camera.position);
      this.initialized = true;
      return { hideLocalCharacterMesh: true };
    }

    // Third-person over-shoulder follow behind player
    const anchorY = playerFeet.y + (crouching ? 1.1 : this.config.verticalOffset);
    const sinY = Math.sin(yawRad);
    const cosY = Math.cos(yawRad);
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);

    // Camera backward direction from yaw/pitch
    const backX = sinY * cosP;
    const backY = -sinP;
    const backZ = cosY * cosP;

    const rightX = cosY;
    const rightZ = -sinY;

    let dist = this.config.followDistance;

    // Fast lightweight obstruction check against arena obstacles
    for (const box of ARENA_OBSTACLES) {
      for (const frac of [0.35, 0.65, 0.95]) {
        const tx = playerFeet.x + backX * dist * frac + rightX * this.config.shoulderOffsetX;
        const tz = playerFeet.z + backZ * dist * frac + rightZ * this.config.shoulderOffsetX;
        const ty = anchorY + backY * dist * frac;
        const boxGround = sampleArenaHeight(box.x, box.z);
        if (
          Math.abs(tx - box.x) < box.hx + 0.35 &&
          Math.abs(tz - box.z) < box.hz + 0.35 &&
          ty > boxGround &&
          ty < boxGround + box.y + box.hy + 0.35
        ) {
          dist = Math.max(1.1, dist * (frac - 0.12));
          break;
        }
      }
    }

    const rawX = playerFeet.x + backX * dist + rightX * this.config.shoulderOffsetX;
    const rawZ = playerFeet.z + backZ * dist + rightZ * this.config.shoulderOffsetX;
    const minGroundY = sampleArenaHeight(rawX, rawZ) + 0.35;
    const rawY = Math.max(minGroundY, anchorY + backY * dist);

    this.desiredPos.set(rawX, rawY, rawZ);
    if (!this.initialized) {
      this.currentPos.copy(this.desiredPos);
      this.initialized = true;
    } else {
      const alpha = 1 - Math.exp(-this.config.damping * dt);
      this.currentPos.lerp(this.desiredPos, alpha);
    }

    this.camera.position.copy(this.currentPos);
    this.lookTarget.set(
      playerFeet.x + rightX * (this.config.shoulderOffsetX * 0.4),
      anchorY + 0.08,
      playerFeet.z + rightZ * (this.config.shoulderOffsetX * 0.4)
    );
    this.camera.lookAt(this.lookTarget);

    return { hideLocalCharacterMesh: false };
  }
}
