import { describe, expect, it } from 'vitest';
import { CharacterAbilitySystem, type WorldLandmark } from '../characters/CharacterAbilities';
import { CHARACTER_REGISTRY } from '../characters/CharacterRegistry';

const TEST_LANDMARKS: WorldLandmark[] = [
  { id: 'lm_1', name: 'Vanguard Beacon', sector: 'Central Plaza', x: 0, z: -28 },
  { id: 'lm_2', name: 'Summit Relay', sector: 'North Ridge', x: 26, z: -38 },
];

describe('ARIX Non-Combat Exploration Abilities (V3.4)', () => {
  it('activates, enforces cooldowns, and expires cleanly for all 8 characters', () => {
    const system = new CharacterAbilitySystem();

    for (const profile of CHARACTER_REGISTRY) {
      system.setCharacter(profile.id);
      const first = system.activate(
        { x: 0, y: 0, z: 0 },
        TEST_LANDMARKS,
        () => 12.5,
        TEST_LANDMARKS[1]
      );
      expect(first.activated).toBe(true);
      expect(first.state.active).toBe(true);
      expect(first.state.hudMessage.length).toBeGreaterThan(10);

      // Speed boost characters get explicit >1.0 multiplier while active
      if (profile.id === 'ryder') {
        expect(first.state.speedMultiplier).toBeGreaterThan(1.2);
      } else if (profile.id === 'elena') {
        expect(first.state.speedMultiplier).toBeGreaterThan(1.05);
      } else {
        expect(first.state.speedMultiplier).toBe(1.0);
      }

      // Immediate re-activation blocked while active
      const blocked = system.activate({ x: 0, y: 0, z: 0 }, TEST_LANDMARKS, () => 0);
      expect(blocked.activated).toBe(false);

      // Advance past active duration -> inactive, still on cooldown
      const mid = system.update(profile.activeAbility.durationSec + 1);
      expect(mid.active).toBe(false);
      expect(mid.speedMultiplier).toBe(1.0);
      expect(mid.cooldownRemainingSec).toBeGreaterThan(0);

      // Advance past cooldown -> ready again
      const ready = system.update(profile.activeAbility.cooldownSec + 1);
      expect(ready.cooldownRemainingSec).toBe(0);
    }
  });
});
