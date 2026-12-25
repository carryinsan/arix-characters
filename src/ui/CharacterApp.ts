import { getCosmeticsForSlot } from '../characters/CharacterCustomization';
import {
  loadPersistedProfile,
  savePersistedProfile,
} from '../characters/CharacterPersistence';
import {
  CharacterProgressionManager,
  PROGRESSION_MILESTONES,
  XP_PER_LEVEL,
} from '../characters/CharacterProgression';
import { CHARACTER_REGISTRY, getCharacterById } from '../characters/CharacterRegistry';
import type {
  CharacterCustomizationConfig,
  CharacterId,
  PersistedCharacterProfile,
  WardrobeSlot,
} from '../characters/CharacterTypes';
import { CharacterWorldEngine, type WorldHudTelemetry } from '../engine/CharacterWorldEngine';

type ScreenTab = 'select' | 'wardrobe' | 'squad' | 'world';

export class CharacterDivisionApp {
  private readonly root: HTMLElement;
  private profile: PersistedCharacterProfile;
  private progression: CharacterProgressionManager;
  private engine!: CharacterWorldEngine;
  private activeTab: ScreenTab = 'select';
  private genderFilter: 'all' | 'male' | 'female' = 'all';
  private lastHud: WorldHudTelemetry | null = null;
  private notice = '';

  constructor(root: HTMLElement) {
    this.root = root;
    this.profile = loadPersistedProfile();
    this.progression = new CharacterProgressionManager(this.profile.progressionByCharacter);

    this.root.innerHTML = `
      <div class="app-root">
        <div id="stage-canvas" class="canvas-stage"></div>
        <header class="topbar" id="topbar"></header>
        <div id="ui-layer" style="position:relative;z-index:5;flex:1;display:flex;flex-direction:column;pointer-events:none;"></div>
      </div>
    `;

    const canvasHost = this.root.querySelector<HTMLElement>('#stage-canvas')!;
    const initChar = this.profile.selectedCharacterId;
    const initCust = this.getCustomization(initChar);

    this.engine = new CharacterWorldEngine(
      canvasHost,
      initChar,
      initCust,
      this.profile.cameraMode,
      this.profile.followDistance,
      (hud) => this.handleHudTelemetry(hud)
    );

    window.addEventListener('keydown', this.handleGlobalKeys);
    this.renderUI();
    void this.engine.init();
  }

  private getCustomization(id: CharacterId): CharacterCustomizationConfig {
    if (!this.profile.customizationByCharacter[id]) {
      this.profile.customizationByCharacter[id] = { ...getCharacterById(id).defaultCustomization };
    }
    return this.profile.customizationByCharacter[id]!;
  }

  private persist(): void {
    this.profile.progressionByCharacter = this.progression.getAllRecords();
    savePersistedProfile(this.profile);
  }

  private handleHudTelemetry(hud: WorldHudTelemetry): void {
    this.lastHud = hud;
    if (hud.distanceDeltaMeters > 0.05) {
      this.progression.recordTravelDistance(hud.characterId, hud.distanceDeltaMeters);
    }
    if (hud.discoveredLandmarkId) {
      const newly = this.progression.recordLandmarkDiscovery(hud.characterId, hud.discoveredLandmarkId);
      if (newly) {
        this.notice = `Discovered ${hud.nearestLandmark} (+250 Exploration XP)`;
        this.persist();
      }
    }
    if (this.activeTab === 'world') {
      this.updateWorldHudDom(hud);
    }
  }

  private readonly handleGlobalKeys = (e: KeyboardEvent): void => {
    if (
      document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLSelectElement
    ) {
      return;
    }
    if (this.activeTab !== 'world') return;
    if (e.code === 'KeyV' && !e.repeat) {
      const mode = this.engine.toggleCameraMode();
      this.profile.cameraMode = mode;
      this.persist();
      this.notice = `Camera switched to ${mode.toUpperCase()} (position & physics preserved)`;
      this.renderTopbar();
    } else if (e.code === 'KeyQ' && !e.repeat) {
      const st = this.engine.triggerAbility();
      this.notice = st.hudMessage || `${st.abilityName} cooldown: ${st.cooldownRemainingSec}s`;
    } else if (e.code === 'KeyG' && !e.repeat) {
      this.engine.triggerEmote('emote');
    } else if (e.code === 'KeyH' && !e.repeat) {
      this.engine.triggerSquadVictory();
    } else if (e.code === 'KeyE' && !e.repeat) {
      this.engine.triggerEmote('interact');
    }
  };

  private switchTab(tab: ScreenTab): void {
    this.activeTab = tab;
    this.engine.setViewMode(tab === 'world' ? 'world' : 'showcase');
    this.renderUI();
  }

  private renderUI(): void {
    this.renderTopbar();
    const layer = this.root.querySelector<HTMLElement>('#ui-layer')!;
    if (this.activeTab === 'select') this.renderCharacterSelect(layer);
    else if (this.activeTab === 'wardrobe') this.renderWardrobe(layer);
    else if (this.activeTab === 'squad') this.renderSquadPanel(layer);
    else this.renderWorldHud(layer);
  }

  private renderTopbar(): void {
    const ch = getCharacterById(this.profile.selectedCharacterId);
    const prog = this.progression.getRecord(ch.id);
    const top = this.root.querySelector<HTMLElement>('#topbar')!;
    top.innerHTML = `
      <div class="brand">
        <img src="./${ch.portraitPath}" alt="${ch.name}" style="width:32px;height:32px;border-radius:6px;" />
        <div>
          <h1>ARIX / VEYRA CHARACTERS</h1>
          <div class="sub">v4.0.0 &bull; Active: ${ch.name} (Lv ${prog.level}) &bull; Camera: ${this.profile.cameraMode.toUpperCase()}</div>
        </div>
      </div>
      <div class="nav-group">
        <button class="btn ${this.activeTab === 'select' ? 'active' : ''}" data-tab="select">1. Character Roster</button>
        <button class="btn ${this.activeTab === 'wardrobe' ? 'active' : ''}" data-tab="wardrobe">2. Wardrobe</button>
        <button class="btn ${this.activeTab === 'squad' ? 'active' : ''}" data-tab="squad">3. Squad Sync (V3.6)</button>
        <button class="btn primary ${this.activeTab === 'world' ? 'active' : ''}" data-tab="world">4. Deploy 3D World (TPP/FPP)</button>
      </div>
    `;
    top.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => this.switchTab(b.dataset.tab as ScreenTab))
    );
  }

  private renderCharacterSelect(layer: HTMLElement): void {
    const ch = getCharacterById(this.profile.selectedCharacterId);
    const prog = this.progression.getRecord(ch.id);
    const pct = this.progression.getProgressPercent(ch.id);

    layer.innerHTML = `
      <div class="overlay-layout">
        <aside class="panel">
          <h2>Character Division (8 Playable)</h2>
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <button class="btn" id="btn-random-char" style="flex:1;">Random Preview</button>
            <button class="btn" id="btn-voice-cue">Voice Cue</button>
          </div>
          <div style="display:flex;gap:5px;margin-bottom:8px;">
            <button class="btn ${this.genderFilter === 'all' ? 'active' : ''}" data-gfilter="all" style="flex:1;font-size:11px;">All (8)</button>
            <button class="btn ${this.genderFilter === 'male' ? 'active' : ''}" data-gfilter="male" style="flex:1;font-size:11px;">Male (4)</button>
            <button class="btn ${this.genderFilter === 'female' ? 'active' : ''}" data-gfilter="female" style="flex:1;font-size:11px;">Female (4)</button>
          </div>
          <div class="roster-list">
            ${CHARACTER_REGISTRY.filter((c) => this.genderFilter === 'all' || c.gender === this.genderFilter).map(
              (c) => `
              <button class="roster-card ${c.id === ch.id ? 'selected' : ''}" data-cid="${c.id}">
                <img src="./${c.portraitPath}" alt="${c.name}" />
                <div>
                  <div class="cname">${c.number}. ${c.name} <span style="font-size:10px;opacity:0.75;">(${c.gender === 'female' ? 'F' : 'M'})</span></div>
                  <div class="crole">${c.callsign} &bull; ${c.ethnicity}</div>
                </div>
              </button>
            `
            ).join('')}
          </div>
        </aside>

        <div style="display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:8px;">
          <div class="hud-pill" style="display:flex;gap:8px;align-items:center;">
            <span style="font-size:11px;color:var(--muted)">Drag to Rotate &bull; Scroll to Zoom</span>
            <button class="btn" id="btn-face-cam">Face Close-Up</button>
            <button class="btn" id="btn-reset-cam">Full Body</button>
            <button class="btn" id="btn-preview-emote">Emote</button>
            <button class="btn" id="btn-preview-victory">Victory</button>
          </div>
        </div>

        <aside class="panel">
          <h2>${ch.name} &mdash; ${ch.callsign}</h2>
          <div style="font-size:11px;color:var(--muted);margin-bottom:6px;">
            Gender: <strong style="color:var(--text)">${ch.gender.toUpperCase()}</strong> &bull;
            Age: <strong style="color:var(--text)">${ch.age}</strong> &bull;
            Height: <strong style="color:var(--text)">${ch.heightMeters}m</strong><br/>
            Heritage: <strong style="color:var(--text)">${ch.ethnicity}</strong> &bull;
            Role: <strong style="color:var(--text)">${ch.role}</strong>
          </div>
          <p style="margin:6px 0;">${ch.biography}</p>
          <p style="margin:6px 0;font-style:italic;color:var(--accent);">${ch.voiceLineText}</p>
          <div style="font-size:11px;color:var(--muted);margin-bottom:10px;">
            <strong>Facial Profile:</strong> ${ch.faceFeatures}<br/>
            <strong>Silhouette & Gear:</strong> ${ch.appearanceDescription}<br/>
            <strong>Personality:</strong> ${ch.personality}
          </div>

          <h3>Exploration Abilities (Non-Combat)</h3>
          <div class="ability-box">
            <div style="font-weight:700;color:var(--good)">Passive: ${ch.passiveAbility.name}</div>
            <div style="font-size:11.5px;color:var(--muted)">${ch.passiveAbility.description}</div>
          </div>
          <div class="ability-box">
            <div style="font-weight:700;color:var(--accent)">Active [Q]: ${ch.activeAbility.name}</div>
            <div style="font-size:11.5px;color:var(--muted)">${ch.activeAbility.description}</div>
            <div style="font-size:11px;margin-top:4px;">Duration: ${ch.activeAbility.durationSec}s &bull; Cooldown: ${ch.activeAbility.cooldownSec}s</div>
          </div>
        </aside>

        <section class="panel bottom-bar">
          <div style="min-width:240px;">
            <div style="font-size:11px;color:var(--muted)">PROGRESSION &mdash; ${ch.name} LEVEL ${prog.level} (${pct}%)</div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div style="font-size:11px;color:var(--muted)">${prog.xp} / ${XP_PER_LEVEL} XP &bull; Landmarks: ${prog.discoveredLandmarks.length}/5</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${PROGRESSION_MILESTONES.map(
              (m) => `<span class="btn ${prog.level >= m.level ? 'active' : ''}" style="cursor:default;font-size:11px;">Lv ${m.level}: ${m.label}</span>`
            ).join('')}
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn" id="btn-go-wardrobe">Customize Wardrobe</button>
            <button class="btn primary" id="btn-deploy-world">Deploy as ${ch.name}</button>
          </div>
        </section>
      </div>
    `;

    layer.querySelectorAll<HTMLButtonElement>('[data-cid]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextId = b.dataset.cid as CharacterId;
        this.profile.selectedCharacterId = nextId;
        this.persist();
        void this.engine.selectCharacter(nextId, this.getCustomization(nextId));
        this.engine.audio.playVoicePreview(nextId);
        this.renderUI();
      });
    });

    layer.querySelector('#btn-random-char')?.addEventListener('click', () => {
      const others = CHARACTER_REGISTRY.filter((c) => c.id !== this.profile.selectedCharacterId);
      const pick = others[Math.floor(Math.random() * others.length)];
      this.profile.selectedCharacterId = pick.id;
      this.persist();
      void this.engine.selectCharacter(pick.id, this.getCustomization(pick.id));
      this.engine.audio.playVoicePreview(pick.id);
      this.renderUI();
    });
    layer.querySelector('#btn-voice-cue')?.addEventListener('click', () =>
      this.engine.audio.playVoicePreview(ch.id)
    );
    layer.querySelector('#btn-face-cam')?.addEventListener('click', () => this.engine.focusFaceShowcaseCamera());
    layer.querySelector('#btn-reset-cam')?.addEventListener('click', () => this.engine.resetShowcaseCamera());
    layer.querySelectorAll<HTMLButtonElement>('[data-gfilter]').forEach((b) =>
      b.addEventListener('click', () => {
        this.genderFilter = b.dataset.gfilter as 'all' | 'male' | 'female';
        this.renderUI();
      })
    );
    layer.querySelector('#btn-preview-emote')?.addEventListener('click', () => this.engine.triggerEmote('emote'));
    layer.querySelector('#btn-preview-victory')?.addEventListener('click', () => this.engine.triggerEmote('victory'));
    layer.querySelector('#btn-go-wardrobe')?.addEventListener('click', () => this.switchTab('wardrobe'));
    layer.querySelector('#btn-deploy-world')?.addEventListener('click', () => this.switchTab('world'));
  }

  private renderWardrobe(layer: HTMLElement): void {
    const ch = getCharacterById(this.profile.selectedCharacterId);
    const prog = this.progression.getRecord(ch.id);
    const cust = this.getCustomization(ch.id);
    const slots: Array<{ key: WardrobeSlot; label: string }> = [
      { key: 'outfit', label: 'Complete Outfit' },
      { key: 'upperBody', label: 'Upper Body' },
      { key: 'lowerBody', label: 'Lower Body' },
      { key: 'footwear', label: 'Footwear' },
      { key: 'hairstyle', label: 'Hairstyle' },
      { key: 'headwear', label: 'Headwear' },
      { key: 'accessory', label: 'Accessories / Pack' },
      { key: 'gloves', label: 'Gloves' },
      { key: 'emote', label: 'Equipped Emote' },
    ];

    layer.innerHTML = `
      <div class="overlay-layout">
        <aside class="panel">
          <h2>Wardrobe &mdash; ${ch.name} (Lv ${prog.level})</h2>
          <p style="font-size:11px;color:var(--muted);margin-top:0;">
            Cosmetic customization updates the live 3D rig and persists locally. Hitboxes and physics remain identical across all cosmetics.
          </p>
          <div class="wardrobe-grid">
            ${slots
              .map(({ key, label }) => {
                const opts = getCosmeticsForSlot(ch.id, key, prog.level);
                return `
                  <div>
                    <div style="font-size:11px;color:var(--muted);margin-bottom:3px;">${label}</div>
                    <select data-slot="${key}">
                      ${opts
                        .map(
                          (o) =>
                            `<option value="${o.id}" ${cust[key] === o.id ? 'selected' : ''} ${!o.unlocked ? 'disabled' : ''}>${o.label}${!o.unlocked ? ` [Locked Lv ${o.unlockLevel}]` : ''}</option>`
                        )
                        .join('')}
                    </select>
                  </div>
                `;
              })
              .join('')}
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button class="btn" id="btn-reset-wardrobe">Reset Default</button>
            <button class="btn primary" id="btn-test-emote">Preview Emote</button>
          </div>
        </aside>
        <div></div>
        <aside class="panel">
          <h2>Progression Unlocks</h2>
          <p style="font-size:11.5px;color:var(--muted)">Explore landmarks in the 3D World to earn XP and unlock cosmetic milestones.</p>
          <button class="btn primary" id="btn-grant-demo-xp" style="width:100%;margin-bottom:10px;">Simulate Milestone (+350 Exploration XP)</button>
          ${PROGRESSION_MILESTONES.map(
            (m) => `
            <div class="ability-box">
              <strong style="color:${prog.level >= m.level ? 'var(--good)' : 'var(--muted)'}">Level ${m.level} &mdash; ${m.label}</strong>
              <div style="font-size:11px;color:var(--muted)">${prog.level >= m.level ? 'Unlocked' : `Requires Level ${m.level}`}</div>
            </div>
          `
          ).join('')}
        </aside>
      </div>
    `;

    layer.querySelectorAll<HTMLSelectElement>('[data-slot]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const slot = sel.dataset.slot as WardrobeSlot;
        cust[slot] = sel.value;
        this.engine.applyCustomization(cust);
        this.persist();
      });
    });

    layer.querySelector('#btn-reset-wardrobe')?.addEventListener('click', () => {
      this.profile.customizationByCharacter[ch.id] = { ...ch.defaultCustomization };
      this.engine.applyCustomization(this.getCustomization(ch.id));
      this.persist();
      this.renderUI();
    });
    layer.querySelector('#btn-test-emote')?.addEventListener('click', () => this.engine.triggerEmote('emote'));
    layer.querySelector('#btn-grant-demo-xp')?.addEventListener('click', () => {
      this.progression.awardExplorationXP(ch.id, 350);
      this.persist();
      this.renderUI();
    });
  }

  private renderSquadPanel(layer: HTMLElement): void {
    const members = this.engine.squad.getMembers();
    const packetJson = this.engine.squad.serializePacket();

    layer.innerHTML = `
      <div class="overlay-layout">
        <aside class="panel">
          <h2>V3.6 Squad Roster (Up to 4 Players)</h2>
          <p style="font-size:11px;color:var(--muted);margin-top:0;">
            Teammates appear in the 3D World with synced characters, outfits, and team victory poses. Live internet matches require an external WebSocket game server beyond static Vercel hosting.
          </p>
          ${members
            .map(
              (m) => `
            <div class="ability-box">
              <strong>${m.displayName}</strong> ${m.isLocal ? '(Local)' : ''}
              ${
                m.isLocal
                  ? `<div style="font-size:11px;color:var(--accent)">Active: ${getCharacterById(m.characterId).name}</div>`
                  : `<select data-mate-id="${m.playerId}" style="margin-top:4px;">
                      ${CHARACTER_REGISTRY.map(
                        (c) => `<option value="${c.id}" ${c.id === m.characterId ? 'selected' : ''}>${c.name} (${c.role})</option>`
                      ).join('')}
                    </select>`
              }
            </div>
          `
            )
            .join('')}
          <button class="btn primary" id="btn-squad-victory" style="width:100%;">Trigger Team Victory Pose</button>
        </aside>
        <div></div>
        <aside class="panel">
          <h2>Live Squad Sync Snapshot (JSON)</h2>
          <pre style="font-size:10px;background:#0d1117;padding:8px;border-radius:6px;overflow:auto;max-height:60vh;color:var(--muted);">${packetJson}</pre>
        </aside>
      </div>
    `;

    layer.querySelectorAll<HTMLSelectElement>('[data-mate-id]').forEach((sel) => {
      sel.addEventListener('change', () => {
        this.engine.squad.setSquadmateCharacter(sel.dataset.mateId!, sel.value as CharacterId);
        void this.engine.syncSquadMeshes();
        this.renderUI();
      });
    });

    layer.querySelector('#btn-squad-victory')?.addEventListener('click', () => {
      this.engine.triggerSquadVictory();
      this.renderUI();
    });
  }

  private renderWorldHud(layer: HTMLElement): void {
    const ch = getCharacterById(this.profile.selectedCharacterId);
    const prog = this.progression.getRecord(ch.id);
    const isFpp = this.profile.cameraMode === 'first-person';

    layer.innerHTML = `
      ${isFpp ? '<div class="hud-crosshair"></div>' : ''}
      <div class="world-hud">
        <div class="hud-row">
          <div class="hud-pill" style="display:flex;align-items:center;gap:10px;">
            <img src="./${ch.portraitPath}" alt="${ch.name}" style="width:42px;height:42px;border-radius:6px;" />
            <div>
              <div style="font-weight:700">${ch.name} &bull; Lv ${prog.level}</div>
              <div id="hud-cam-label" style="font-size:11px;color:var(--accent)">Camera: ${this.profile.cameraMode.toUpperCase()}</div>
            </div>
          </div>

          <div class="hud-pill" style="text-align:center;">
            <div id="hud-compass" style="font-family:var(--font-mono);font-weight:700;">N 000°</div>
            <div id="hud-landmark" style="font-size:11px;color:var(--muted);">Central Tactical Plaza</div>
          </div>

          <div class="hud-pill" style="display:flex;gap:6px;">
            <button class="btn primary" id="btn-hud-cam">Switch TPP/FPP (V)</button>
            <button class="btn" id="btn-hud-lock">Lock Mouse</button>
            <button class="btn" id="btn-hud-ability">Ability (Q)</button>
          </div>
        </div>

        <div class="hud-row" style="align-items:flex-end;">
          <div class="hud-pill">
            <div id="hud-coords" style="font-family:var(--font-mono);font-size:11px;">X 0m • Y 0m • Z 4m</div>
            <div id="hud-state" style="font-size:11px;color:var(--muted);">State: idle &bull; Surface: concrete</div>
            <div style="font-size:10.5px;color:var(--muted);margin-top:4px;">
              WASD Move &bull; Shift Sprint &bull; C Crouch &bull; Space Jump &bull; V Camera &bull; Q Ability &bull; G Emote &bull; H Squad Victory
            </div>
          </div>

          <div class="hud-pill" style="max-width:360px;">
            <div id="hud-ability-status" style="font-weight:700;color:var(--accent)">[Q] ${ch.activeAbility.name}: Ready</div>
            <div id="hud-notice" style="font-size:11px;color:var(--text);margin-top:3px;">${this.notice || ch.passiveAbility.description}</div>
          </div>
        </div>
      </div>
    `;

    layer.querySelector('#btn-hud-cam')?.addEventListener('click', () => {
      const m = this.engine.toggleCameraMode();
      this.profile.cameraMode = m;
      this.persist();
      this.renderUI();
    });
    layer.querySelector('#btn-hud-lock')?.addEventListener('click', () => this.engine.requestPointerLock());
    layer.querySelector('#btn-hud-ability')?.addEventListener('click', () => {
      const st = this.engine.triggerAbility();
      this.notice = st.hudMessage || `${st.abilityName} cooldown: ${st.cooldownRemainingSec}s`;
    });

    if (this.lastHud) this.updateWorldHudDom(this.lastHud);
  }

  private updateWorldHudDom(hud: WorldHudTelemetry): void {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const card = dirs[Math.round(hud.headingDeg / 45) % 8];
    const comp = this.root.querySelector('#hud-compass');
    if (comp) comp.textContent = `${card} ${String(Math.round(hud.headingDeg)).padStart(3, '0')}°`;

    const lm = this.root.querySelector('#hud-landmark');
    if (lm) lm.textContent = `Nearest: ${hud.nearestLandmark} (${hud.nearestDistanceMeters}m)`;

    const coords = this.root.querySelector('#hud-coords');
    if (coords) {
      coords.textContent = `X ${hud.position.x.toFixed(1)}m • Y ${hud.position.y.toFixed(1)}m • Z ${hud.position.z.toFixed(1)}m • Grade ${hud.slopeDeg.toFixed(1)}°`;
    }

    const st = this.root.querySelector('#hud-state');
    if (st) st.textContent = `Anim: ${hud.animState} • Surface: ${hud.surface} • ${hud.grounded ? 'Grounded' : 'Airborne'}`;

    const ab = this.root.querySelector('#hud-ability-status');
    if (ab) {
      ab.textContent = hud.ability.active
        ? `[Q] ${hud.ability.abilityName}: ACTIVE (${hud.ability.activeRemainingSec}s)`
        : hud.ability.cooldownRemainingSec > 0
        ? `[Q] ${hud.ability.abilityName}: Cooldown ${hud.ability.cooldownRemainingSec}s`
        : `[Q] ${hud.ability.abilityName}: Ready`;
    }

    const note = this.root.querySelector('#hud-notice');
    if (note && (hud.ability.hudMessage || this.notice)) {
      note.textContent = hud.ability.hudMessage || this.notice;
    }
  }
}
