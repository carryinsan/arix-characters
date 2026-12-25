# ARIX — Complete Character System (V4.0.0 — Anatomical & Facial Realism Edition)

A standalone, deployable 3D Third-Person & First-Person Character Division web application built with TypeScript, Three.js, Rapier 3D WASM, and Vite.

## What's New in V4.0.0

- **Distinct Male & Female Roster (4 Male / 4 Female)**:
  - **ARYAN** (*The Vanguard*, Male, 29, South Asian, 1.82 m) — Broad-shouldered athletic build, tapered fade, subtle beard stubble, dark amber eyes.
  - **NYRA** (*The Phantom*, Female, 26, East Asian, 1.71 m) — Sleek agile silhouette, defined cheekbones, swept bangs, flowing 3D high ponytail.
  - **KADE** (*The Survivor*, Male, 36, Northern European, 1.87 m) — Tall muscular frame, weathered brow ridge, diagonal brow scar, sculpted 3D full beard.
  - **ZARA** (*The Strategist*, Female, 31, Mediterranean / North African, 1.75 m) — Poised hourglass silhouette, sculpted braided crown & bun, warm brown eyes.
  - **RYDER** (*The Runner*, Male, 23, Latino, 1.79 m) — Lean sprinter physique, clean-shaven youthful jaw, dynamic swept curls.
  - **ELENA** (*The Medic*, Female, 28, Eastern European, 1.73 m) — Athletic female frame, soft almond sage-green eyes, nose-bridge freckles, layered chestnut bob.
  - **ZERO** (*The Specialist*, Male, 33, East Asian, 1.81 m) — Lean angular silhouette, slate-gray eyes, sleek side-parted dark hair.
  - **VEX** (*The Maverick*, Female, 27, Afro-Caribbean, 1.77 m) — Strong athletic female silhouette, sculpted cheekbones, shoulder-length 3D locs with gold cuffs.
- **6.6× Geometry & Facial Realism Upgrade (68,598 Total Triangles)**:
  - Smooth-shaded lofted anatomical torsos, necks, limbs, hands, and boots with true male vs. female body proportions.
  - High-resolution sculpted 3D heads featuring recessed orbital eye sockets, brow ridges, cheekbones, nose bridge & tip, sculpted upper/lower lips, jawlines, and 3D ears.
  - Glossy 3D eyeballs (`roughness: 0.08`) with fibrous iris, limbal ring, pupil, and studio catchlights.
  - Embedded **512×512 painted face PBR albedo + 256×256 facial normal maps**, plus normal-mapped skin, hair, cloth twill, leather, and metal hardware.
- **Lobby Gender Filter & Face Close-Up Studio Camera**: Filter by `All (8)`, `Male (4)`, or `Female (4)` and click **Face Close-Up** to inspect every character's 3D face, eyes, and hair under Three.js `RoomEnvironment` PBR lighting.
- **All V3.0–V3.6 Gameplay Systems Preserved**: Shared Rapier 3D capsule (`1.80 m`), seamless `TPP ↔ FPP` (`V`), 9-slot live wardrobe, 8 non-combat exploration abilities (`Q`), progression milestones (Lv 5–30), local persistence, and 4-player `SquadSyncManager`.

## Quick Start & Verification

```bash
npm install
npm run dev         # Start local dev server
npm run typecheck   # Strict TypeScript check
npm test            # Vitest automated suite (6 files, 11 tests)
npm run build       # Production Vite bundle to dist/
```
