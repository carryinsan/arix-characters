# ARIX Character System — Development Status (V3.0 – V3.6)

| Milestone | Scope | Status | Primary Modules |
| --- | --- | --- | --- |
| **V3.0** | Character Architecture, 8-Character Registry & Lobby UI | Complete | `CharacterTypes.ts`, `CharacterRegistry.ts`, `CharacterApp.ts` |
| **V3.1** | 3D Humanoid GLB Pipeline, Lazy Loading, Cache & Fallback | Complete | `CharacterAssetLoader.ts`, `public/assets/characters/*` |
| **V3.2** | Rapier 3D Capsule Physics & Switchable TPP / FPP Camera | Complete | `CharacterPhysicsWorld.ts`, `PlayerCameraRig.ts`, `CharacterController.ts` |
| **V3.3** | Centralized Animator & Surface-Synced Footstep Audio | Complete | `CharacterAnimator.ts`, `CharacterAudio.ts` |
| **V3.4** | Non-Combat Exploration Abilities & Cooldown System | Complete | `CharacterAbilities.ts` |
| **V3.5** | 9-Slot Live Wardrobe, Exploration XP & Local Persistence | Complete | `CharacterCustomization.ts`, `CharacterProgression.ts`, `CharacterPersistence.ts` |
| **V3.6** | Squad Visibility (Up to 4 Players), Team Emotes & JSON Sync | Complete | `SquadSyncManager.ts`, `CharacterWorldEngine.ts` |

## Known Scope Boundaries

- **Client-Side Squad Sync**: `SquadSyncManager` implements up to 4 visible 3D squadmates, synchronized character swaps, team victory poses, and JSON state packet serialization/deserialization. Live multi-device internet sessions require connecting these packets to an external WebSocket game server (Vercel hosts static frontend assets only).
- **Development-Ready 3D Rigs**: The 8 shipped GLBs are original articulated humanoid models with embedded PBR textures, intended as a clean engineering baseline that can be swapped 1-for-1 with studio-authored skinned GLBs (see `CHARACTER_ASSET_GUIDE.md`).
