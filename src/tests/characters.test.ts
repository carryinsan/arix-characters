import { describe, expect, it } from 'vitest';
import {
  CHARACTER_REGISTRY,
  getCharacterById,
  isValidCharacterId,
} from '../characters/CharacterRegistry';
import {
  CharacterProgressionManager,
  MAX_CHARACTER_LEVEL,
  PROGRESSION_MILESTONES,
  XP_PER_LEVEL,
} from '../characters/CharacterProgression';
import { getCosmeticsForSlot } from '../characters/CharacterCustomization';
import { CHARACTER_SYSTEM_VERSION, type WardrobeSlot } from '../characters/CharacterTypes';

const ALL_SLOTS: WardrobeSlot[] = [
  'outfit',
  'upperBody',
  'lowerBody',
  'footwear',
  'hairstyle',
  'headwear',
  'accessory',
  'gloves',
  'emote',
];

describe('ARIX Character Registry & Progression (V3.0 - V3.5)', () => {
  it('defines 8 unique original playable characters with complete metadata', () => {
    expect(CHARACTER_SYSTEM_VERSION).toBe('4.0.0');
    expect(CHARACTER_REGISTRY).toHaveLength(8);

    const ids = new Set(CHARACTER_REGISTRY.map((c) => c.id));
    expect(ids.size).toBe(8);
    expect(CHARACTER_REGISTRY.filter((c) => c.gender === 'male')).toHaveLength(4);
    expect(CHARACTER_REGISTRY.filter((c) => c.gender === 'female')).toHaveLength(4);

    for (const expectedId of [
      'aryan',
      'nyra',
      'kade',
      'zara',
      'ryder',
      'elena',
      'zero',
      'vex',
    ] as const) {
      expect(isValidCharacterId(expectedId)).toBe(true);
      const profile = getCharacterById(expectedId);
      expect(profile.name.length).toBeGreaterThan(2);
      expect(profile.callsign.length).toBeGreaterThan(3);
      expect(profile.biography.length).toBeGreaterThan(40);
      expect(profile.heightMeters).toBeGreaterThanOrEqual(1.7);
      expect(profile.heightMeters).toBeLessThanOrEqual(1.9);
      expect(profile.activeAbility.cooldownSec).toBeGreaterThanOrEqual(15);
      expect(profile.activeAbility.durationSec).toBeGreaterThanOrEqual(5);
      expect(profile.modelPath).toMatch(/\.glb$/);
      expect(profile.portraitPath).toMatch(/\.svg$/);
      expect(profile.voicePreviewPath).toMatch(/\.wav$/);

      for (const slot of ALL_SLOTS) {
        const opts = getCosmeticsForSlot(profile.id, slot, 30);
        expect(opts.length).toBeGreaterThanOrEqual(2);
        expect(opts.every((o) => o.unlocked)).toBe(true);
      }
    }

    expect(isValidCharacterId('unknown_hero')).toBe(false);
  });

  it('tracks exploration XP, landmark discovery, and cosmetic milestone unlocks', () => {
    const prog = new CharacterProgressionManager({});
    const initial = prog.getRecord('aryan');
    expect(initial.level).toBe(1);
    expect(initial.xp).toBe(0);

    // First landmark discovery succeeds; duplicate does not double-count
    expect(prog.recordLandmarkDiscovery('aryan', 'lm_hub')).toBe(true);
    expect(prog.recordLandmarkDiscovery('aryan', 'lm_hub')).toBe(false);
    expect(prog.getRecord('aryan').discoveredLandmarks).toHaveLength(1);

    // Level up across milestones (5, 10, 15, 20, 30)
    const res = prog.awardExplorationXP('aryan', XP_PER_LEVEL * 10);
    expect(res.leveledUp).toBe(true);
    expect(res.newLevel).toBeGreaterThanOrEqual(10);

    const record = prog.getRecord('aryan');
    expect(record.unlockedMilestones).toContain(5);
    expect(record.unlockedMilestones).toContain(10);
    expect(PROGRESSION_MILESTONES.map((m) => m.level)).toEqual([5, 10, 15, 20, 30]);

    // Caps cleanly at MAX_CHARACTER_LEVEL
    prog.awardExplorationXP('aryan', XP_PER_LEVEL * 100);
    expect(prog.getRecord('aryan').level).toBe(MAX_CHARACTER_LEVEL);
    expect(prog.getProgressPercent('aryan')).toBe(100);
  });
});
