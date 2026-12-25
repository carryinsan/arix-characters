import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterAbilitySystem, type AbilityRuntimeState } from '../characters/CharacterAbilities';
import { CharacterAnimator } from '../characters/CharacterAnimator';
import { CharacterAssetLoader } from '../characters/CharacterAssetLoader';
import { CharacterAudioSystem } from '../characters/CharacterAudio';
import { applyCustomizationToRig } from '../characters/CharacterCustomization';
import { getCharacterById } from '../characters/CharacterRegistry';
import type {
  CameraMode,
  CharacterCustomizationConfig,
  CharacterId,
  SurfaceType,
} from '../characters/CharacterTypes';
import { SquadSyncManager } from '../characters/SquadSyncManager';
import { CharacterController, type ControllerSnapshot } from '../controls/CharacterController';
import { PlayerCameraRig } from '../controls/PlayerCameraRig';
import {
  CharacterPhysicsWorld,
  sampleArenaHeight,
  sampleArenaSlopeDeg,
  sampleArenaSurface,
} from '../physics/CharacterPhysicsWorld';
import { ARENA_LANDMARKS, buildExplorationArenaScene } from '../world/ExplorationArena';

export type AppViewMode = 'showcase' | 'world';

export interface WorldHudTelemetry {
  characterId: CharacterId;
  cameraMode: CameraMode;
  position: { x: number; y: number; z: number };
  headingDeg: number;
  surface: SurfaceType;
  slopeDeg: number;
  animState: string;
  grounded: boolean;
  crouching: boolean;
  ability: AbilityRuntimeState;
  nearestLandmark: string;
  nearestDistanceMeters: number;
  discoveredLandmarkId: string | null;
  distanceDeltaMeters: number;
  pointerLocked: boolean;
}

export class CharacterWorldEngine {
  public readonly loader = new CharacterAssetLoader();
  public readonly abilities = new CharacterAbilitySystem();
  public readonly audio = new CharacterAudioSystem();
  public readonly physics = new CharacterPhysicsWorld();
  public readonly squad: SquadSyncManager;

  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly showcaseControls: OrbitControls;
  private readonly cameraRig: PlayerCameraRig;
  private readonly controller: CharacterController;

  private readonly arenaGroup: THREE.Group;
  private readonly showcaseStage: THREE.Group;
  private readonly abilityRing: THREE.Mesh;
  private readonly routeLine: THREE.Line;

  private activeCharId: CharacterId = 'aryan';
  private activeCustomization: CharacterCustomizationConfig;
  private activeRig: THREE.Object3D | null = null;
  private readonly animator = new CharacterAnimator();

  private squadRigs = new Map<string, { rig: THREE.Object3D; animator: CharacterAnimator }>();
  private viewMode: AppViewMode = 'showcase';
  private rafId = 0;
  private clock = new THREE.Clock();
  private lastFeetPos = { x: 0, y: 0, z: 4 };
  private onHudUpdate?: (t: WorldHudTelemetry) => void;
  private hudTimer = 0;

  constructor(
    container: HTMLElement,
    initialCharId: CharacterId,
    initialCustomization: CharacterCustomizationConfig,
    initialCameraMode: CameraMode,
    followDistance: number,
    onHudUpdate?: (t: WorldHudTelemetry) => void
  ) {
    this.container = container;
    this.activeCharId = initialCharId;
    this.activeCustomization = { ...initialCustomization };
    this.onHudUpdate = onHudUpdate;
    this.squad = new SquadSyncManager(initialCharId);

    const w = Math.max(320, container.clientWidth);
    const h = Math.max(320, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.08, 300);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x131922);
    this.scene.fog = new THREE.FogExp2(0x131922, 0.0085);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const sun = new THREE.DirectionalLight(0xfff4e6, 2.2);
    sun.position.set(18, 28, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x9ab8d4, 1.0);
    rim.position.set(-14, 10, -14);
    this.scene.add(rim);

    this.scene.add(new THREE.HemisphereLight(0xd8e4f0, 0x202730, 0.75));

    // Showcase turntable pedestal (visible in Character Select / Wardrobe)
    this.showcaseStage = new THREE.Group();
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.6, metalness: 0.4 })
    );
    ped.position.y = -0.07;
    ped.receiveShadow = true;
    const rimRing = new THREE.Mesh(
      new THREE.RingGeometry(1.06, 1.13, 36),
      new THREE.MeshBasicMaterial({ color: 0xc8a96e, side: THREE.DoubleSide })
    );
    rimRing.rotation.x = -Math.PI / 2;
    rimRing.position.y = 0.004;
    this.showcaseStage.add(ped, rimRing);
    this.scene.add(this.showcaseStage);

    // Outdoor exploration arena (visible in Playable World mode)
    const arena = buildExplorationArenaScene();
    this.arenaGroup = arena.group;
    this.abilityRing = arena.abilityRing;
    this.routeLine = arena.routeLine;
    this.arenaGroup.visible = false;
    this.scene.add(this.arenaGroup);

    // Showcase OrbitControls
    this.showcaseControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.showcaseControls.enableDamping = true;
    this.showcaseControls.enablePan = false;
    this.showcaseControls.minDistance = 1.65;
    this.showcaseControls.maxDistance = 4.6;
    this.showcaseControls.minPolarAngle = 0.35;
    this.showcaseControls.maxPolarAngle = Math.PI * 0.52;
    this.resetShowcaseCamera();

    // Playable TPP/FPP Camera & Controller
    this.cameraRig = new PlayerCameraRig(this.camera, initialCameraMode, followDistance);
    this.controller = new CharacterController(this.physics, this.cameraRig, this.renderer.domElement);

    window.addEventListener('resize', this.handleResize);
  }

  public async init(): Promise<void> {
    await this.physics.init();
    this.lastFeetPos = this.physics.getPlayerFeetPosition();
    await this.selectCharacter(this.activeCharId, this.activeCustomization);
    this.clock.start();
    this.animate();
  }

  public async selectCharacter(id: CharacterId, customization: CharacterCustomizationConfig): Promise<void> {
    this.activeCharId = id;
    this.activeCustomization = { ...customization };
    this.abilities.setCharacter(id);

    if (this.activeRig) {
      this.scene.remove(this.activeRig);
      this.loader.disposeInstance(this.activeRig);
      this.activeRig = null;
    }

    const loaded = await this.loader.loadCharacter(id);
    this.activeRig = loaded.scene;
    applyCustomizationToRig(this.activeRig, id, this.activeCustomization);
    this.scene.add(this.activeRig);

    this.animator.bind(this.activeRig, loaded.clips, () => {
      if (this.viewMode === 'world') {
        const pos = this.physics.getPlayerFeetPosition();
        this.audio.playFootstep(sampleArenaSurface(pos.x, pos.z));
      }
    });

    if (this.viewMode === 'showcase') {
      this.activeRig.position.set(0, 0, 0);
      this.activeRig.rotation.set(0, 0, 0);
      this.animator.triggerAction('showcase', 1.8);
    } else {
      const pos = this.physics.getPlayerFeetPosition();
      this.activeRig.position.set(pos.x, pos.y, pos.z);
    }
  }

  public applyCustomization(config: CharacterCustomizationConfig): void {
    this.activeCustomization = { ...config };
    if (this.activeRig) {
      applyCustomizationToRig(this.activeRig, this.activeCharId, this.activeCustomization);
    }
  }

  public setViewMode(mode: AppViewMode): void {
    this.viewMode = mode;
    const isWorld = mode === 'world';
    this.arenaGroup.visible = isWorld;
    this.showcaseStage.visible = !isWorld;
    this.showcaseControls.enabled = !isWorld;
    this.controller.setActive(isWorld);

    if (!isWorld) {
      this.scene.background = new THREE.Color(0x131922);
      if (this.activeRig) {
        this.activeRig.visible = true;
        this.activeRig.position.set(0, 0, 0);
        this.activeRig.rotation.set(0, 0, 0);
      }
      this.setSquadVisible(false);
      this.resetShowcaseCamera();
    } else {
      this.scene.background = new THREE.Color(0x6e8ba8);
      this.scene.fog = new THREE.FogExp2(0x6e8ba8, 0.006);
      const pos = this.physics.getPlayerFeetPosition();
      if (this.activeRig) this.activeRig.position.set(pos.x, pos.y, pos.z);
      void this.syncSquadMeshes();
      this.setSquadVisible(true);
      this.controller.syncCameraOnly(0.016);
    }
  }

  public toggleCameraMode(): CameraMode {
    const mode = this.cameraRig.toggleMode();
    if (this.viewMode === 'world') {
      const res = this.controller.syncCameraOnly(0.016);
      if (this.activeRig) this.activeRig.visible = !res.hideLocalCharacterMesh;
    }
    return mode;
  }

  public getCameraMode(): CameraMode {
    return this.cameraRig.getMode();
  }

  public setFollowDistance(dist: number): void {
    this.cameraRig.setFollowDistance(dist);
  }

  public requestPointerLock(): void {
    this.controller.requestPointerLock();
  }

  public triggerEmote(state: 'emote' | 'victory' | 'interact'): void {
    this.animator.triggerAction(state, 2.2);
  }

  public triggerAbility(): AbilityRuntimeState {
    const pos = this.physics.getPlayerFeetPosition();
    const res = this.abilities.activate(pos, ARENA_LANDMARKS, sampleArenaSlopeDeg, ARENA_LANDMARKS[1]);
    if (res.activated) {
      this.audio.playVoicePreview(this.activeCharId);
      const spec = getCharacterById(this.activeCharId).activeAbility;
      (this.abilityRing.material as THREE.MeshBasicMaterial).color.set(spec.accentColor);
      (this.routeLine.material as THREE.LineBasicMaterial).color.set(spec.accentColor);
    }
    return res.state;
  }

  public triggerSquadVictory(): void {
    this.squad.triggerSquadEmote('victory');
    this.animator.triggerAction('victory', 2.6);
    for (const entry of this.squadRigs.values()) {
      entry.animator.triggerAction('victory', 2.6);
    }
    this.audio.playVoicePreview(this.activeCharId);
  }

  public resetShowcaseCamera(): void {
    this.camera.position.set(0.25, 1.38, 2.75);
    this.showcaseControls.target.set(0, 0.98, 0);
    this.showcaseControls.update();
  }

  public focusFaceShowcaseCamera(): void {
    const ch = getCharacterById(this.activeCharId);
    const faceY = ch.heightMeters * 0.885;
    this.camera.position.set(0.06, faceY + 0.01, 0.58);
    this.showcaseControls.target.set(0, faceY, 0.03);
    this.showcaseControls.update();
  }

  public async syncSquadMeshes(): Promise<void> {
    const members = this.squad.getMembers().filter((m) => !m.isLocal);
    const keepIds = new Set(members.map((m) => m.playerId));
    for (const [pid, entry] of this.squadRigs.entries()) {
      if (!keepIds.has(pid)) {
        this.scene.remove(entry.rig);
        entry.animator.dispose();
        this.loader.disposeInstance(entry.rig);
        this.squadRigs.delete(pid);
      }
    }

    for (const m of members) {
      const existing = this.squadRigs.get(m.playerId);
      if (existing) {
        this.scene.remove(existing.rig);
        existing.animator.dispose();
        this.loader.disposeInstance(existing.rig);
      }
      const loaded = await this.loader.loadCharacter(m.characterId);
      applyCustomizationToRig(loaded.scene, m.characterId, m.customization);
      const gy = sampleArenaHeight(m.position.x, m.position.z);
      loaded.scene.position.set(m.position.x, gy, m.position.z);
      loaded.scene.visible = this.viewMode === 'world';
      this.scene.add(loaded.scene);
      const anim = new CharacterAnimator();
      anim.bind(loaded.scene, loaded.clips);
      this.squadRigs.set(m.playerId, { rig: loaded.scene, animator: anim });
    }
  }

  private setSquadVisible(visible: boolean): void {
    for (const entry of this.squadRigs.values()) {
      entry.rig.visible = visible;
    }
  }

  private readonly handleResize = (): void => {
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(320, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private readonly animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());

    if (this.viewMode === 'showcase') {
      this.showcaseControls.update();
      this.animator.update(dt, {
        speedMetersPerSec: 0,
        grounded: true,
        verticalVelocity: 0,
        crouching: false,
        turningRate: 0,
      });
    } else {
      const abState = this.abilities.update(dt);
      const snap: ControllerSnapshot = this.controller.step(dt, abState.speedMultiplier);

      if (this.activeRig) {
        this.activeRig.visible = !snap.hideLocalMesh;
        this.activeRig.position.set(snap.position.x, snap.position.y, snap.position.z);
        this.activeRig.rotation.y = snap.bodyYawRad;
      }

      this.animator.update(dt, {
        speedMetersPerSec: snap.speedMetersPerSec,
        grounded: snap.grounded,
        verticalVelocity: snap.verticalVelocity,
        crouching: snap.crouching,
        turningRate: snap.turningRate,
      });

      // Update squadmate rigs
      for (const entry of this.squadRigs.values()) {
        entry.animator.update(dt, {
          speedMetersPerSec: 0,
          grounded: true,
          verticalVelocity: 0,
          crouching: false,
          turningRate: 0,
        });
      }

      this.squad.updateLocalState(
        this.activeCharId,
        this.activeCustomization,
        snap.position,
        snap.bodyYawRad,
        this.animator.getState()
      );

      // Visual ability feedback in 3D world
      this.abilityRing.visible = abState.active;
      if (abState.active) {
        this.abilityRing.position.set(snap.position.x, snap.position.y + 0.08, snap.position.z);
        const pulse = 1 + ((this.clock.elapsedTime * 2.5) % 3.5);
        this.abilityRing.scale.set(pulse, pulse, pulse);
      }

      const nearest = this.findNearestLandmark(snap.position.x, snap.position.z);
      this.routeLine.visible = abState.active;
      if (abState.active && nearest.lm) {
        const attr = this.routeLine.geometry.attributes.position as THREE.BufferAttribute;
        attr.setXYZ(0, snap.position.x, snap.position.y + 1.1, snap.position.z);
        attr.setXYZ(1, nearest.lm.x, sampleArenaHeight(nearest.lm.x, nearest.lm.z) + 2.4, nearest.lm.z);
        attr.needsUpdate = true;
      }

      this.hudTimer += dt;
      if (this.hudTimer >= 0.15) {
        this.hudTimer = 0;
        const distDelta = Math.hypot(
          snap.position.x - this.lastFeetPos.x,
          snap.position.z - this.lastFeetPos.z
        );
        this.lastFeetPos = { ...snap.position };
        const discovered = nearest.dist < 9 ? nearest.lm.id : null;

        this.onHudUpdate?.({
          characterId: this.activeCharId,
          cameraMode: this.cameraRig.getMode(),
          position: snap.position,
          headingDeg: snap.headingDeg,
          surface: sampleArenaSurface(snap.position.x, snap.position.z),
          slopeDeg: sampleArenaSlopeDeg(snap.position.x, snap.position.z),
          animState: this.animator.getState(),
          grounded: snap.grounded,
          crouching: snap.crouching,
          ability: abState,
          nearestLandmark: nearest.lm.name,
          nearestDistanceMeters: nearest.dist,
          discoveredLandmarkId: discovered,
          distanceDeltaMeters: distDelta,
          pointerLocked: this.controller.isPointerLocked(),
        });
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  private findNearestLandmark(x: number, z: number) {
    let best = ARENA_LANDMARKS[0];
    let bestDist = Infinity;
    for (const lm of ARENA_LANDMARKS) {
      const d = Math.hypot(lm.x - x, lm.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = lm;
      }
    }
    return { lm: best, dist: Math.round(bestDist) };
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.controller.dispose();
    this.animator.dispose();
    for (const e of this.squadRigs.values()) {
      e.animator.dispose();
      this.loader.disposeInstance(e.rig);
    }
    if (this.activeRig) this.loader.disposeInstance(this.activeRig);
    this.loader.disposeAllCache();
    this.physics.dispose();
    this.showcaseControls.dispose();
    this.renderer.dispose();
  }
}
