import { describe, expect, it } from 'vitest';
import {
  createDefaultPersistedProfile,
  loadPersistedProfile,
  savePersistedProfile,
  STORAGE_KEY,
  type StorageLike,
} from '../characters/CharacterPersistence';
import { getCharacterById } from '../characters/CharacterRegistry';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('ARIX Character Persistence (V3.5)', () => {
  it('saves and reloads selected character, camera mode, customization, and progression', () => {
    const storage = new MemoryStorage();
    const profile = createDefaultPersistedProfile();
    profile.selectedCharacterId = 'ryder';
    profile.cameraMode = 'first-person';
    profile.followDistance = 4.6;
    profile.customizationByCharacter.ryder = {
      ...getCharacterById('ryder').defaultCustomization,
      outfit: 'ryder_outfit_night',
    };
    profile.progressionByCharacter.ryder = {
      xp: 450,
      level: 6,
      discoveredLandmarks: ['lm_1', 'lm_2'],
      distanceTraveledMeters: 1280,
      unlockedMilestones: [5],
    };

    expect(savePersistedProfile(profile, storage)).toBe(true);
    const loaded = loadPersistedProfile(storage);
    expect(loaded.selectedCharacterId).toBe('ryder');
    expect(loaded.cameraMode).toBe('first-person');
    expect(loaded.followDistance).toBeCloseTo(4.6, 2);
    expect(loaded.customizationByCharacter.ryder?.outfit).toBe('ryder_outfit_night');
    expect(loaded.progressionByCharacter.ryder?.level).toBe(6);
  });

  it('recovers gracefully from corrupted JSON or invalid character IDs', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{not valid json!!!');
    const fallback1 = loadPersistedProfile(storage);
    expect(fallback1.selectedCharacterId).toBe('aryan');
    expect(fallback1.cameraMode).toBe('third-person');

    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        selectedCharacterId: 'deleted_hero',
        cameraMode: 'isometric',
        followDistance: 999,
      })
    );
    const fallback2 = loadPersistedProfile(storage);
    expect(fallback2.selectedCharacterId).toBe('aryan');
    expect(fallback2.cameraMode).toBe('third-person');
    expect(fallback2.followDistance).toBeLessThanOrEqual(6.5);
  });
});
