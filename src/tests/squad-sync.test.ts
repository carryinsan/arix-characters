import { describe, expect, it } from 'vitest';
import { SquadSyncManager } from '../characters/SquadSyncManager';
import { getCharacterById } from '../characters/CharacterRegistry';

describe('ARIX Squad & Multiplayer Sync Layer (V3.6)', () => {
  it('supports up to 4 squadmates, character swaps, team victory poses, and JSON sync packets', () => {
    const squadA = new SquadSyncManager('aryan');
    expect(squadA.getMembers()).toHaveLength(3); // local + 2 default squadmates

    // Add 4th squadmate
    expect(squadA.addSquadmate('mate_3', 'Squad-4 (Kade)', 'kade', { x: 0, y: 0, z: -4.2 })).toBe(
      true
    );
    expect(squadA.getMembers()).toHaveLength(4);

    // 5th squadmate rejected (max 4 per squad)
    expect(squadA.addSquadmate('mate_4', 'Overflow', 'vex', { x: 2, y: 0, z: -4 })).toBe(false);

    // Swap local character & trigger squad victory
    const zara = getCharacterById('zara');
    squadA.updateLocalState(
      'zara',
      zara.defaultCustomization,
      { x: 4.5, y: 0.2, z: -8.0 },
      1.25,
      'run'
    );
    squadA.triggerSquadEmote('victory');

    const members = squadA.getMembers();
    expect(members.every((m) => m.animState === 'victory')).toBe(true);
    expect(members.find((m) => m.isLocal)?.characterId).toBe('zara');

    // Serialize and apply onto a remote client's SquadSyncManager
    const packet = squadA.serializePacket();
    const squadB = new SquadSyncManager('vex');
    expect(squadB.applyRemotePacket(packet)).toBe(true);
    expect(squadB.applyRemotePacket('{invalid')).toBe(false);

    const syncedMate = squadB.getMembers().find((m) => m.playerId === 'mate_3');
    expect(syncedMate?.characterId).toBe('kade');
    expect(syncedMate?.animState).toBe('victory');
  });
});
