import * as THREE from 'three';
import type { CharacterAnimState } from '../characters/CharacterTypes';
import type { CharacterPhysicsWorld } from '../physics/CharacterPhysicsWorld';
import type { PlayerCameraRig } from './PlayerCameraRig';

export interface ControllerSnapshot {
  position: { x: number; y: number; z: number };
  bodyYawRad: number;
  cameraYawRad: number;
  headingDeg: number;
  speedMetersPerSec: number;
  grounded: boolean;
  verticalVelocity: number;
  crouching: boolean;
  turningRate: number;
  hideLocalMesh: boolean;
}

/**
 * Unified Playable Character Controller:
 * - Drives ONE authoritative Rapier 3D capsule across both TPP and FPP.
 * - Camera-relative WASD + Shift (Sprint) + C (Crouch) + Space (Jump).
 * - Smooth character body orientation in Third-Person view.
 */
export class CharacterController {
  private readonly physics: CharacterPhysicsWorld;
  private readonly cameraRig: PlayerCameraRig;
  private readonly domElement: HTMLElement | null;

  private active = false;
  private pointerLocked = false;
  private cameraYaw = 0;
  private cameraPitch = -0.18;
  private bodyYaw = Math.PI; // Facing -Z initially
  private verticalVelocity = 0;
  private grounded = true;
  private crouching = false;
  private jumpCooldown = 0;
  private sensitivity = 0.0022;
  private keys = new Set<string>();
  private lastSnap: ControllerSnapshot;
  private onPointerLockChange?: (locked: boolean) => void;

  constructor(
    physics: CharacterPhysicsWorld,
    cameraRig: PlayerCameraRig,
    domElement: HTMLElement | null,
    onPointerLockChange?: (locked: boolean) => void
  ) {
    this.physics = physics;
    this.cameraRig = cameraRig;
    this.domElement = domElement;
    this.onPointerLockChange = onPointerLockChange;

    this.lastSnap = {
      position: physics.getPlayerFeetPosition(),
      bodyYawRad: this.bodyYaw,
      cameraYawRad: this.cameraYaw,
      headingDeg: 0,
      speedMetersPerSec: 0,
      grounded: true,
      verticalVelocity: 0,
      crouching: false,
      turningRate: 0,
      hideLocalMesh: false,
    };

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
      window.addEventListener('blur', this.onBlur);
      document.addEventListener('mousemove', this.onMouseMove);
      document.addEventListener('pointerlockchange', this.onLockChange);
    }
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.exitPointerLock();
    }
  }

  public setKeyForTest(code: string, pressed: boolean): void {
    if (pressed) this.keys.add(code);
    else this.keys.delete(code);
  }

  public requestPointerLock(): void {
    if (!this.active || !this.domElement) return;
    try {
      this.domElement.requestPointerLock?.();
    } catch {
      // Ignore browser gesture rejections
    }
  }

  public exitPointerLock(): void {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public setSensitivity(mult: number): void {
    this.sensitivity = 0.0022 * Math.max(0.25, Math.min(3.0, mult));
  }

  public getSnapshot(): ControllerSnapshot {
    return this.lastSnap;
  }

  public step(dt: number, speedMultiplier = 1.0): ControllerSnapshot {
    if (this.jumpCooldown > 0) this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);

    const forward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.crouching;
    const baseSpeed = this.crouching ? 2.6 : sprinting ? 8.2 : 5.1;
    const targetSpeed = baseSpeed * speedMultiplier;

    let dx = 0;
    let dz = 0;
    let moveSpeed = 0;
    let turningRate = 0;

    if (this.active && (forward !== 0 || strafe !== 0)) {
      const len = Math.hypot(forward, strafe);
      const nf = forward / len;
      const ns = strafe / len;
      const sinY = Math.sin(this.cameraYaw);
      const cosY = Math.cos(this.cameraYaw);
      const dirX = -sinY * nf + cosY * ns;
      const dirZ = -cosY * nf - sinY * ns;
      dx = dirX * targetSpeed * dt;
      dz = dirZ * targetSpeed * dt;
      moveSpeed = targetSpeed;

      // Smoothly orient character body toward movement vector in TPP
      const desiredYaw = Math.atan2(dirX, dirZ);
      let diff = desiredYaw - this.bodyYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turningRate = diff / Math.max(0.016, dt);
      this.bodyYaw += diff * Math.min(1, dt * 11);
    }

    if (this.grounded) {
      this.verticalVelocity = -2.0;
      if (this.active && this.keys.has('Space') && this.jumpCooldown <= 0) {
        this.verticalVelocity = 8.4;
        this.grounded = false;
        this.crouching = false;
        this.jumpCooldown = 0.3;
      }
    } else {
      this.verticalVelocity = Math.max(-32, this.verticalVelocity - 22.0 * dt);
    }

    const res = this.physics.movePlayer(dx, this.verticalVelocity * dt, dz);
    this.grounded = res.grounded;

    const camRes = this.cameraRig.update(dt, res, this.cameraYaw, this.cameraPitch, this.crouching);
    const headingDeg = (((-this.cameraYaw * 180) / Math.PI) % 360 + 360) % 360;

    this.lastSnap = {
      position: { x: res.x, y: res.y, z: res.z },
      bodyYawRad: this.bodyYaw,
      cameraYawRad: this.cameraYaw,
      headingDeg,
      speedMetersPerSec: moveSpeed,
      grounded: this.grounded,
      verticalVelocity: this.verticalVelocity,
      crouching: this.crouching,
      turningRate,
      hideLocalMesh: camRes.hideLocalCharacterMesh,
    };
    return this.lastSnap;
  }

  public syncCameraOnly(dt = 0.016): { hideLocalCharacterMesh: boolean } {
    const pos = this.physics.getPlayerFeetPosition();
    const camRes = this.cameraRig.update(dt, pos, this.cameraYaw, this.cameraPitch, this.crouching);
    this.lastSnap = { ...this.lastSnap, position: pos, hideLocalMesh: camRes.hideLocalCharacterMesh };
    return camRes;
  }

  public getSuggestedAnimState(): CharacterAnimState {
    if (!this.grounded) return this.verticalVelocity > 0.5 ? 'jump' : 'fall';
    if (this.crouching) return 'crouch';
    if (this.lastSnap.speedMetersPerSec >= 7.2) return 'sprint';
    if (this.lastSnap.speedMetersPerSec >= 4.2) return 'run';
    if (this.lastSnap.speedMetersPerSec >= 0.35) return 'walk';
    return 'idle';
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.active) return;
    if (
      document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement ||
      document.activeElement instanceof HTMLSelectElement
    ) {
      return;
    }
    if (e.code === 'KeyC' && !e.repeat) {
      this.crouching = !this.crouching;
    }
    this.keys.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (!this.active || !this.pointerLocked) return;
    this.cameraYaw -= e.movementX * this.sensitivity;
    this.cameraPitch -= e.movementY * this.sensitivity;
    const minP = this.cameraRig.getMode() === 'third-person' ? -0.95 : -Math.PI * 0.47;
    const maxP = this.cameraRig.getMode() === 'third-person' ? 0.65 : Math.PI * 0.47;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch, minP, maxP);
  };

  private readonly onLockChange = (): void => {
    this.pointerLocked = !!this.domElement && document.pointerLockElement === this.domElement;
    if (!this.pointerLocked) this.keys.clear();
    this.onPointerLockChange?.(this.pointerLocked);
  };

  public dispose(): void {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
      document.removeEventListener('mousemove', this.onMouseMove);
      document.removeEventListener('pointerlockchange', this.onLockChange);
    }
  }
}
