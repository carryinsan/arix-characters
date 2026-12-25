import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CharacterPhysicsWorld,
  PLAYER_CAPSULE,
  sampleArenaHeight,
} from '../physics/CharacterPhysicsWorld';
import { PlayerCameraRig } from '../controls/PlayerCameraRig';
import { CharacterController } from '../controls/CharacterController';
import { CharacterAnimator } from '../characters/CharacterAnimator';

describe('Rapier 3D Physics, TPP/FPP Camera Switching & Character Animator (V3.2 - V3.3)', () => {
  it('initializes Rapier 3D physics capsule and preserves exact player position across TPP/FPP switches', async () => {
    const physics = new CharacterPhysicsWorld();
    await physics.init();
    expect(physics.isReady()).toBe(true);
    expect(PLAYER_CAPSULE.radius * 2 + PLAYER_CAPSULE.halfHeight * 2).toBeCloseTo(1.8, 2);

    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 500);
    const rig = new PlayerCameraRig(camera, 'third-person', 3.8);
    expect(rig.getMode()).toBe('third-person');

    const controller = new CharacterController(physics, rig, null);
    controller.setActive(true);

    // Move forward in Third-Person mode
    controller.setKeyForTest('KeyW', true);
    for (let i = 0; i < 20; i++) {
      controller.step(1 / 60, 1.0);
    }
    controller.setKeyForTest('KeyW', false);

    const beforeSwitch = controller.getSnapshot();
    expect(beforeSwitch.position.z).not.toBeCloseTo(0, 1);

    // Switch to First-Person mode
    const newMode = rig.toggleMode();
    expect(newMode).toBe('first-person');
    const syncFpp = controller.syncCameraOnly(1 / 60);
    expect(syncFpp.hideLocalCharacterMesh).toBe(true);

    const afterFpp = controller.getSnapshot();
    expect(afterFpp.position.x).toBeCloseTo(beforeSwitch.position.x, 5);
    expect(afterFpp.position.y).toBeCloseTo(beforeSwitch.position.y, 5);
    expect(afterFpp.position.z).toBeCloseTo(beforeSwitch.position.z, 5);

    // Continue moving in First-Person mode
    controller.setKeyForTest('KeyW', true);
    controller.setKeyForTest('ShiftLeft', true);
    for (let i = 0; i < 15; i++) {
      controller.step(1 / 60, 1.0);
    }
    controller.setKeyForTest('KeyW', false);
    controller.setKeyForTest('ShiftLeft', false);

    const afterMoveInFpp = controller.getSnapshot();
    const movedDist = Math.hypot(
      afterMoveInFpp.position.x - afterFpp.position.x,
      afterMoveInFpp.position.z - afterFpp.position.z
    );
    expect(movedDist).toBeGreaterThan(0.5);

    // Switch back to Third-Person mode
    expect(rig.toggleMode()).toBe('third-person');
    const syncTpp = controller.syncCameraOnly(1 / 60);
    expect(syncTpp.hideLocalCharacterMesh).toBe(false);

    const afterBackToTpp = controller.getSnapshot();
    expect(afterBackToTpp.position.x).toBeCloseTo(afterMoveInFpp.position.x, 5);
    expect(afterBackToTpp.position.z).toBeCloseTo(afterMoveInFpp.position.z, 5);

    // Verify camera height stays above terrain
    const groundY = sampleArenaHeight(camera.position.x, camera.position.z);
    expect(camera.position.y).toBeGreaterThan(groundY + 0.15);

    controller.dispose();
    physics.dispose();
  });

  it('transitions CharacterAnimator across locomotion states and fires footstep callbacks', () => {
    const dummyRig = new THREE.Group();
    for (const name of [
      'Hips',
      'Spine',
      'Chest',
      'Head',
      'LeftUpperArm',
      'RightUpperArm',
      'LeftForearm',
      'RightForearm',
      'LeftThigh',
      'RightThigh',
      'LeftShin',
      'RightShin',
    ]) {
      const g = new THREE.Group();
      g.name = name;
      dummyRig.add(g);
    }

    let footsteps = 0;
    const animator = new CharacterAnimator();
    animator.bind(dummyRig, [], () => {
      footsteps++;
    });

    animator.update(0.1, {
      speedMetersPerSec: 0,
      verticalVelocity: 0,
      grounded: true,
      crouching: false,
      turningRate: 0,
    });
    expect(animator.getState()).toBe('idle');

    // Sprint for 1.5 seconds -> should transition to sprint and fire footsteps
    for (let i = 0; i < 45; i++) {
      animator.update(1 / 30, {
        speedMetersPerSec: 7.4,
        verticalVelocity: 0,
        grounded: true,
        crouching: false,
        turningRate: 0,
      });
    }
    expect(animator.getState()).toBe('sprint');
    expect(footsteps).toBeGreaterThanOrEqual(2);

    // Jump state
    animator.update(0.05, {
      speedMetersPerSec: 2,
      verticalVelocity: 5.5,
      grounded: false,
      crouching: false,
      turningRate: 0,
    });
    expect(animator.getState()).toBe('jump');

    animator.triggerAction('victory', 1.2);
    expect(animator.getState()).toBe('victory');
    animator.dispose();
  });
});
