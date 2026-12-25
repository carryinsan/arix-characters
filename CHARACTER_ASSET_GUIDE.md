# ARIX Character Asset Guide

This document describes the exact structure, technical specifications, and honest provenance of the 3D character assets shipped with **ARIX Character System v3.6.0**, along with instructions for swapping in studio-authored humanoid rigs.

## Honest Provenance Disclosure

All 8 character models (`public/assets/characters/<id>/model/<id>.glb`), 8 SVG portraits, 8 voice preview WAVs, and 4 surface footstep WAVs included in this release are **programmatically generated, development-ready original assets**:

- **3D Models**: Articulated multi-node binary glTF 2.0 (`.glb`) humanoids with named limb/torso hierarchies (`Hips`, `Spine`, `Chest`, `Head`, `LeftUpperArm`, `LeftForearm`, `RightUpperArm`, `RightForearm`, `LeftThigh`, `LeftShin`, `RightThigh`, `RightShin`, `Headwear`, `Accessory`), UVs, normals, and embedded PBR albedo textures. They are **not** studio photogrammetry scans or motion-captured skeletal meshes.
- **Audio**: Synthesized procedural WAV cues for character voice previews and four ground surfaces (`concrete`, `grass`, `gravel`, `metal`).
- **Portraits**: Original vector SVG portraits matched to each character's silhouette and accent color.

## Verified Asset Inventory

| Character ID | Height | GLB Path | Portrait | Voice Cue |
| --- | --- | --- | --- | --- |
| `aryan` | 1.82 m | `public/assets/characters/aryan/model/aryan.glb` | `portraits/portrait.svg` | `audio/voice_preview.wav` |
| `nyra` | 1.73 m | `public/assets/characters/nyra/model/nyra.glb` | `portraits/portrait.svg` | `audio/voice_preview.wav` |
| `kade` | 1.86 m | `public/assets/characters/kade/model/kade.glb` | `portraits/portrait.svg` | `audio/voice_preview.wav` |
| `zara` | 1.75 m | `public/assets/characters/zara/model/zara.glb` | `portraits/portrait.svg` | `audio/voice_preview.wav` |
| `ryder` | 1.79 m | `public/assets/characters/ryder/model/ryder.glb` | `portraits/portrait.svg` | `audio/voice_preview.wav` |
| `elena` | 1.74 m | `public/assets/characters/elena/model/elena.glb` | `portraits/portrait.svg` | `audio/voice_preview.wav` |
| `zero` | 1.81 m | `public/assets/characters/zero/model/zero.glb` | `portraits/portrait.svg` | `audio/voice_preview.wav` |
| `vex` | 1.84 m | `public/assets/characters/vex/model/vex.glb` | `portraits/portrait.svg` | `audio/voice_preview.wav` |

- **Total GLB Geometry**: 10,344 triangles across 8 unique GLBs (8/8 distinct SHA-256 hashes, 1,236,748 bytes combined).
- **Manifest**: `public/assets/characters/character-manifest.json` indexes all 8 characters, paths, triangle counts, and hashes.

## Replacing With Studio / Skinned GLB Models

`CharacterAssetLoader` and `CharacterAnimator` are designed as drop-in replacements for Mixamo, Blender, or studio-rigged `.glb` models:

1. Export a binary `.glb` in real-world meters (`1.70 m – 1.90 m`), facing `+Z` or `-Z`, with feet grounded at `Y = 0`.
2. Replace `public/assets/characters/<id>/model/<id>.glb` (keep the same filename).
3. If your GLB contains embedded `AnimationClip` tracks named `idle`, `walk`, `run`, `sprint`, `crouch`, `jump`, `fall`, `land`, `emote`, or `victory`, `CharacterAnimator` automatically drives them via `THREE.AnimationMixer` with crossfade blending.
4. For live wardrobe tinting and toggles, name optional mesh nodes `Headwear` and `Accessory`, and material names `upper`, `lower`, `boots`, `gloves`, `hair`, and `accent`.
5. Run `npm test` to verify GLTF parsing, bounding box grounding, and fallback integrity.
