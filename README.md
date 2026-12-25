# ARIX — Complete Character System (V3.6.0)

A standalone, deployable 3D Third-Person & First-Person Character Division web application built with TypeScript, Three.js, Rapier 3D WASM, and Vite.

This project implements the complete Character System roadmap from **V3.0 through V3.6** in a completely self-contained codebase with zero dependencies on prior island or arsenal archives.

## Key Features (V3.0 – V3.6)

- **8 Original Playable Characters (`src/characters/CharacterRegistry.ts`)**:
  - **ARYAN** (*The Vanguard*, Starter) — Balanced Explorer · `Route Awareness`
  - **NYRA** (*The Phantom*) — Recon Specialist · `Survey Pulse`
  - **KADE** (*The Survivor*) — Environmental Exploration · `Terrain Read`
  - **ZARA** (*The Strategist*) — Navigation & Planning · `Route Planner`
  - **RYDER** (*The Runner*) — Mobility · `Momentum`
  - **ELENA** (*The Medic*) — Exploration Support · `Field Recovery`
  - **ZERO** (*The Specialist*) — Information & Navigation · `Regional Data`
  - **VEX** (*The Maverick*) — Versatile Exploration · `Compass Trace`
- **Interactive 3D Character Selection Lobby**: 360° orbit showcase, live studio lighting, voice preview cues, biography & abilities panel, and one-click Enter World.
- **Switchable Third-Person (Default) & First-Person Camera (`V` key / HUD toggle)**: Backed by a single shared **Rapier 3D WASM** capsule (`1.80 m` height, `0.36 m` radius) across all 8 characters so cosmetics never alter hitboxes or balance. Switching `TPP ↔ FPP` preserves exact position and velocity.
- **Articulated 3D Humanoid Asset Pipeline**: 8 unique binary glTF 2.0 (`.glb`) models lazy-loaded one at a time via `GLTFLoader` + `SkeletonUtils.clone` with template caching and graceful procedural fallback.
- **Centralized Animation & Surface Audio (`CharacterAnimator`, `CharacterAudioSystem`)**: Smooth transitions across `idle`, `walk`, `run`, `sprint`, `crouch`, `jump`, `fall`, `land`, `turn`, `interact`, `victory`, `emote`, and `showcase`, with surface-synchronized footsteps (`concrete`, `grass`, `gravel`, `metal`).
- **9-Slot Live Wardrobe Customization (`CharacterCustomization.ts`)**: `outfit`, `upperBody`, `lowerBody`, `footwear`, `hairstyle`, `headwear`, `accessory`, `gloves`, and `emote` update the active 3D character rig in real time.
- **Exploration Progression & Persistence (`CharacterProgression.ts`, `CharacterPersistence.ts`)**: Per-character XP and levels (1–30) with cosmetic milestones at Level 5, 10, 15, 20, and 30, saved in versioned `localStorage` with corrupted-JSON recovery.
- **V3.6 Squad & Multiplayer Sync Layer (`SquadSyncManager.ts`)**: Up to 4 squadmates rendered in 3D with synced characters, outfits, team victory poses, and JSON sync packet serialization ready for an external WebSocket server.

## Quick Start

```bash
npm install
npm run dev
```

## Build & Verification Commands

```bash
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm test            # Vitest automated suite (6 files, 11 tests)
npm run build       # Production Vite bundle to dist/
```

## Controls

| Input | Action |
| --- | --- |
| `W / A / S / D` | Move (camera-relative) |
| `Shift` | Sprint |
| `C` | Toggle Crouch |
| `Space` | Jump |
| `V` | Switch Third-Person / First-Person Camera |
| `Q` | Activate Character Exploration Ability |
| `1 / 2` | Trigger Emote / Victory Pose |
| `Mouse Drag` (Lobby) / `Click Canvas` (World) | Orbit Showcase / Pointer-Lock Look |

## Deployment (Vercel / Static Hosting)

`vercel.json` is preconfigured for static Vite deployment. Note that Vercel hosts the static client application only; live internet multiplayer matches require connecting `SquadSyncManager` to an external authoritative WebSocket game server.
