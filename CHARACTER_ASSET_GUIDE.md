# ARIX Character Asset Guide (V4.0.0)

## Honest Provenance Disclosure

All 8 character models (`public/assets/characters/<id>/model/<id>.glb`), 8 studio-lit portraits (`portrait.svg`), 8 gender-pitched voice preview WAVs, and 4 surface footstep WAVs are **programmatically sculpted, high-resolution original assets**:

- **3D Models (68,598 Total Triangles, 8,116–9,256 tris each)**: Smooth-shaded parametric anatomical humanoids with distinct male/female torso, hip, shoulder, neck, and limb contours; sculpted 3D faces (eye sockets, nose, lips, jawline, ears); separate glossy 3D eyeballs; multi-part 3D hairstyles; and embedded 512×512 face albedo + 256×256 face normal maps plus normal-mapped cloth, leather, skin, and hair PBR textures.
- **What They Are Not**: They are not commercial photogrammetry scans, MetaHuman exports, or motion-captured studio rigs. Because `CharacterAssetLoader` and `CharacterAnimator` use standard glTF 2.0 (`GLTFLoader` + `SkeletonUtils.clone` + `THREE.AnimationMixer`), any `.glb` can be replaced 1-for-1 with a studio-scanned skinned character model without changing application code.

## Verified V4.0.0 Character Asset Inventory

| ID | Gender | Age | Heritage | Height | Triangles | GLB Size |
| --- | --- | --- | --- | --- | --- | --- |
| `aryan` | Male | 29 | South Asian | 1.82 m | 8,372 | 1.21 MB |
| `nyra` | Female | 26 | East Asian | 1.71 m | 8,596 | 1.22 MB |
| `kade` | Male | 36 | Northern European | 1.87 m | 8,294 | 1.20 MB |
| `zara` | Female | 31 | Mediterranean / North African | 1.75 m | 9,256 | 1.23 MB |
| `ryder` | Male | 23 | Latino | 1.79 m | 8,636 | 1.22 MB |
| `elena` | Female | 28 | Eastern European | 1.73 m | 8,448 | 1.21 MB |
| `zero` | Male | 33 | East Asian | 1.81 m | 8,116 | 1.20 MB |
| `vex` | Female | 27 | Afro-Caribbean | 1.77 m | 8,880 | 1.23 MB |

All 8 GLBs have 8/8 unique SHA-256 hashes indexed in `public/assets/characters/character-manifest.json`, feet grounded at `Y = 0`, and consistent humanoid bone node names (`Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Headwear`, `Accessory`, `LeftUpperArm`, `LeftForearm`, `RightUpperArm`, `RightForearm`, `LeftThigh`, `LeftShin`, `RightThigh`, `RightShin`).
