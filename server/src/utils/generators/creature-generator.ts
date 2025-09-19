// Space creature generation system
// Creates dynamic creatures for exploration and combat

export interface SpaceCreature {
  id: string;
  name: string;
  type: 'beast' | 'insectoid' | 'energy' | 'mechanical' | 'alien';
  level: number;
  health: number;
  attack: number;
  defense: number;
  specialAbility: string;
  lootTable: Array<{
    itemId: string;
    name: string;
    dropRate: number;
    quantity: number;
  }>;
  description: string;
  habitat: 'planet' | 'asteroid' | 'nebula' | 'void' | 'station';
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
}

export class CreatureGenerator {
  private static readonly CREATURE_TYPES: SpaceCreature['type'][] = [
    'beast', 'insectoid', 'energy', 'mechanical', 'alien'
  ];

  private static readonly HABITATS: SpaceCreature['habitat'][] = [
    'planet', 'asteroid', 'nebula', 'void', 'station'
  ];

  private static readonly PREFIXES = [
    'Void', 'Stellar', 'Cosmic', 'Quantum', 'Plasma',
    'Nebula', 'Astro', 'Galactic', 'Celestial', 'Nova'
  ];

  private static readonly SUFFIXES = [
    'Beast', 'Crawler', 'Drifter', 'Hunter', 'Guardian',
    'Parasite', 'Predator', 'Wanderer', 'Sentinel', 'Devourer'
  ];

  private static readonly SPECIAL_ABILITIES = [
    'Energy Drain', 'Acid Spray', 'Teleportation', 'Mind Control',
    'Regeneration', 'Camouflage', 'Sonic Blast', 'Radiation Burst',
    'Gravity Manipulation', 'Phase Shift'
  ];

  static generateCreature(
    level: number,
    habitat: SpaceCreature['habitat'] = 'planet'
  ): SpaceCreature {
    const type = this.randomElement(this.CREATURE_TYPES);
    const creatureHabitat = habitat;
    const prefix = this.randomElement(this.PREFIXES);
    const suffix = this.randomElement(this.SUFFIXES);

    const name = `${prefix} ${suffix}`;
    const rarity = this.getRarityForLevel(level);

    // Base stats calculation
    const baseHealth = 50 + (level * 10);
    const baseAttack = 10 + (level * 2);
    const baseDefense = 5 + (level * 1.5);

    // Habitat modifiers
    const habitatModifiers = this.getHabitatModifiers(creatureHabitat);

    const creature: SpaceCreature = {
      id: `creature_${type}_${level}_${Date.now()}`,
      name,
      type,
      level,
      health: Math.floor(baseHealth * habitatModifiers.health),
      attack: Math.floor(baseAttack * habitatModifiers.attack),
      defense: Math.floor(baseDefense * habitatModifiers.defense),
      specialAbility: this.randomElement(this.SPECIAL_ABILITIES),
      lootTable: this.generateLootTable(rarity, level),
      description: this.generateDescription(type, creatureHabitat, rarity),
      habitat: creatureHabitat,
      rarity
    };

    return creature;
  }

  static generateCreaturePack(
    leaderLevel: number,
    packSize: number = 3
  ): SpaceCreature[] {
    const creatures: SpaceCreature[] = [];
    const leader = this.generateCreature(leaderLevel);

    // Leader gets bonus stats
    leader.health = Math.floor(leader.health * 1.5);
    leader.attack = Math.floor(leader.attack * 1.3);
    leader.name += ' Alpha';

    creatures.push(leader);

    // Generate pack members (slightly weaker)
    for (let i = 1; i < packSize; i++) {
      const member = this.generateCreature(Math.max(1, leaderLevel - 2));
      member.name += ` ${i}`;
      creatures.push(member);
    }

    return creatures;
  }

  private static getHabitatModifiers(habitat: SpaceCreature['habitat']) {
    const modifiers = {
      planet: { health: 1.2, attack: 1.0, defense: 1.1 },
      asteroid: { health: 1.3, attack: 0.9, defense: 1.4 },
      nebula: { health: 0.9, attack: 1.3, defense: 0.8 },
      void: { health: 0.8, attack: 1.4, defense: 0.7 },
      station: { health: 1.1, attack: 1.1, defense: 1.0 }
    };

    return modifiers[habitat];
  }

  private static getRarityForLevel(level: number): SpaceCreature['rarity'] {
    const rand = Math.random();
    if (level >= 50 && rand < 0.05) return 'legendary';
    if (level >= 25 && rand < 0.15) return 'rare';
    if (level >= 10 && rand < 0.3) return 'uncommon';
    return 'common';
  }

  private static generateLootTable(
    rarity: SpaceCreature['rarity'],
    level: number
  ): SpaceCreature['lootTable'] {
    const lootTable: SpaceCreature['lootTable'] = [];

    // Base materials
    lootTable.push({
      itemId: 'mat_organic',
      name: 'Organic Matter',
      dropRate: 0.8,
      quantity: Math.floor(Math.random() * 3) + 1
    });

    // Rarity-based drops
    if (rarity === 'legendary' || rarity === 'rare' || rarity === 'uncommon') {
      lootTable.push({
        itemId: 'mat_uncommon',
        name: 'Uncommon Material',
        dropRate: 0.5,
        quantity: Math.floor(Math.random() * 2) + 1
      });
    }

    if (rarity === 'legendary' || rarity === 'rare') {
      lootTable.push({
        itemId: 'mat_rare',
        name: 'Rare Material',
        dropRate: 0.3,
        quantity: 1
      });
    }

    if (rarity === 'legendary') {
      lootTable.push({
        itemId: 'artifact_legendary',
        name: 'Legendary Artifact',
        dropRate: 0.1,
        quantity: 1
      });
    }

    return lootTable;
  }

  private static generateDescription(
    type: SpaceCreature['type'],
    habitat: SpaceCreature['habitat'],
    rarity: SpaceCreature['rarity']
  ): string {
    const typeDescriptions = {
      beast: 'A ferocious creature with natural weapons and instincts.',
      insectoid: 'A multi-limbed creature with complex social behaviors.',
      energy: 'A being composed of pure energy with reality-bending abilities.',
      mechanical: 'An artificial construct with programmed behaviors.',
      alien: 'A truly otherworldly entity defying conventional biology.'
    };

    const habitatDescriptions = {
      planet: 'adapted to planetary environments',
      asteroid: 'thriving in the vacuum between rocks',
      nebula: 'drawing power from cosmic gases',
      void: 'existing in the emptiness of space',
      station: 'infesting abandoned space stations'
    };

    return `A ${rarity} ${type} creature ${habitatDescriptions[habitat]}. ${typeDescriptions[type]}`;
  }

  private static randomElement<T>(array: T[]): T {
    if (array.length === 0) {
      throw new Error('Cannot get random element from empty array');
    }
    return array[Math.floor(Math.random() * array.length)]!;
  }
}