// Name generator for planets, sectors, ships, creatures, and other cosmic entities
// Generates unique, thematic names for the universe

export class NameGenerator {
  private static readonly PREFIXES = [
    'Nova', 'Stellar', 'Cosmic', 'Galactic', 'Astro', 'Nebula',
    'Quantum', 'Celestial', 'Void', 'Star', 'Luna', 'Solar',
    'Plasma', 'Photon', 'Nexus', 'Aether', 'Chronos', 'Helix',
    'Titan', 'Atlas', 'Orion', 'Ursa', 'Draco', 'Lyra', 'Uranus',
    'Neptune', 'Pluto', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'
  ];

  private static readonly SUFFIXES = [
    'Prime', 'Major', 'Minor', 'Alpha', 'Beta', 'Gamma', 'Delta',
    'Station', 'Outpost', 'Colony', 'Nexus', 'Hub', 'Core', 'Edge',
    'Reach', 'Void', 'Nebula', 'Cluster', 'System', 'Sector',
    'Forge', 'Sanctum', 'Citadel', 'Bastion', 'Redoubt', 'Stronghold'
  ];

  private static readonly DESCRIPTORS = [
    'Forgotten', 'Ancient', 'Mysterious', 'Hidden', 'Lost', 'Abandoned',
    'Sacred', 'Cursed', 'Blessed', 'Eternal', 'Infinite', 'Endless',
    'Dark', 'Bright', 'Shining', 'Glowing', 'Frozen', 'Burning',
    'Whispering', 'Roaring', 'Silent', 'Thunderous', 'Crystal', 'Iron',
    'Golden', 'Silver', 'Bronze', 'Diamond', 'Ruby', 'Sapphire'
  ];

  // Ship-specific name components
  private static readonly SHIP_PREFIXES = [
    'USS', 'SS', 'HMS', 'RSV', 'ISV', 'CSV', 'NSV', 'TSV',
    'Star', 'Nova', 'Cosmic', 'Galactic', 'Astro', 'Nebula',
    'Quantum', 'Celestial', 'Void', 'Luna', 'Solar', 'Plasma'
  ];

  private static readonly SHIP_NAMES = [
    'Enterprise', 'Voyager', 'Defiant', 'Constitution', 'Intrepid',
    'Excelsior', 'Sovereign', 'Galaxy', 'Ambassador', 'Miranda',
    'Oberth', 'Nova', 'Defiant', 'Steamrunner', 'Saber', 'Prometheus',
    'Nebula', 'Akira', 'Sovereign', 'Steamrunner', 'Norway', 'Centaur'
  ];

  private static readonly SHIP_DESIGNATIONS = [
    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
    'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
    'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'
  ];

  // Creature name components
  private static readonly CREATURE_PREFIXES = [
    'Void', 'Star', 'Cosmic', 'Nebula', 'Plasma', 'Quantum',
    'Aether', 'Celestial', 'Galactic', 'Astro', 'Luna', 'Solar'
  ];

  private static readonly CREATURE_TYPES = [
    'Beast', 'Horror', 'Entity', 'Spawn', 'Aberration', 'Monstrosity',
    'Terror', 'Nightmare', 'Phantom', 'Specter', 'Wraith', 'Drake',
    'Serpent', 'Leviathan', 'Colossus', 'Titan', 'Goliath', 'Behemoth'
  ];

  private static readonly CREATURE_DESCRIPTORS = [
    'Ancient', 'Eternal', 'Void-born', 'Star-forged', 'Cosmic', 'Nebulous',
    'Plasma', 'Quantum', 'Aetherial', 'Celestial', 'Galactic', 'Astral'
  ];

  /**
   * Generate a planet name
   */
  static generatePlanetName(): string {
    const prefix = this.randomElement(this.PREFIXES);
    const suffix = this.randomElement(this.SUFFIXES);
    return `${prefix} ${suffix}`;
  }

  /**
   * Generate a sector name
   */
  static generateSectorName(): string {
    const descriptor = this.randomElement(this.DESCRIPTORS);
    const suffix = this.randomElement(this.SUFFIXES);
    return `${descriptor} ${suffix}`;
  }

  /**
   * Generate a ship name with optional type-specific formatting
   */
  static generateShipName(shipType?: string): string {
    const useRegistry = Math.random() < 0.7; // 70% chance for registry format

    if (useRegistry) {
      const prefix = this.randomElement(this.SHIP_PREFIXES);
      const name = this.randomElement(this.SHIP_NAMES);
      const designation = this.randomElement(this.SHIP_DESIGNATIONS);
      return `${prefix} ${name} ${designation}`;
    } else {
      // Custom name format
      const descriptor = this.randomElement(this.DESCRIPTORS);
      const suffix = this.randomElement(this.SHIP_NAMES);
      return `${descriptor} ${suffix}`;
    }
  }

  /**
   * Generate a creature name
   */
  static generateCreatureName(): string {
    const useDescriptive = Math.random() < 0.6; // 60% chance for descriptive format

    if (useDescriptive) {
      const descriptor = this.randomElement(this.CREATURE_DESCRIPTORS);
      const type = this.randomElement(this.CREATURE_TYPES);
      return `${descriptor} ${type}`;
    } else {
      const prefix = this.randomElement(this.CREATURE_PREFIXES);
      const suffix = this.randomElement(this.CREATURE_TYPES);
      return `${prefix}${suffix}`;
    }
  }

  /**
   * Generate a guild/clan name
   */
  static generateGuildName(): string {
    const structures = [
      () => `${this.randomElement(this.DESCRIPTORS)} ${this.randomElement(['Order', 'Guild', 'Clan', 'Brotherhood', 'Sisterhood', 'Alliance'])}`,
      () => `${this.randomElement(this.PREFIXES)} ${this.randomElement(['Guardians', 'Warriors', 'Explorers', 'Merchants', 'Scholars', 'Mages'])}`,
      () => `${this.randomElement(['The', 'Order of', 'Clan of', 'Guild of'])} ${this.randomElement(this.DESCRIPTORS)} ${this.randomElement(['Knights', 'Warriors', 'Explorers', 'Merchants'])}`
    ];

    const structure = this.randomElement(structures);
    return structure();
  }

  /**
   * Generate a quest/mission name
   */
  static generateQuestName(): string {
    const actions = ['Retrieve', 'Destroy', 'Explore', 'Defend', 'Escort', 'Investigate', 'Rescue', 'Conquer'];
    const targets = ['the Ancient Artifact', 'the Void Beast', 'the Lost Sector', 'the Space Station', 'the Nebula Outpost', 'the Cosmic Anomaly'];
    const motivations = ['of Power', 'of Destiny', 'of Fortune', 'of Glory', 'of Knowledge', 'of Survival'];

    const includeMotivation = Math.random() < 0.4; // 40% chance
    const action = this.randomElement(actions);
    const target = this.randomElement(targets);
    const motivation = includeMotivation ? ` ${this.randomElement(motivations)}` : '';

    return `${action} ${target}${motivation}`;
  }

  /**
   * Generate a weapon/item name
   */
  static generateItemName(itemType: string = 'weapon'): string {
    const qualities = ['Ancient', 'Cursed', 'Blessed', 'Eternal', 'Void-forged', 'Star-forged', 'Plasma', 'Quantum'];
    const weaponTypes = ['Blade', 'Cannon', 'Rifle', 'Launcher', 'Beam', 'Projectile', 'Energy Weapon'];
    const armorTypes = ['Armor', 'Shield', 'Helmet', 'Gauntlets', 'Boots', 'Chestplate'];
    const toolTypes = ['Scanner', 'Drill', 'Welder', 'Analyzer', 'Extractor', 'Processor'];

    const quality = this.randomElement(qualities);
    let type: string;

    switch (itemType.toLowerCase()) {
      case 'weapon':
        type = this.randomElement(weaponTypes);
        break;
      case 'armor':
        type = this.randomElement(armorTypes);
        break;
      case 'tool':
        type = this.randomElement(toolTypes);
        break;
      default:
        type = this.randomElement([...weaponTypes, ...armorTypes, ...toolTypes]);
    }

    return `${quality} ${type}`;
  }

  /**
   * Generate a unique name ensuring it doesn't conflict with existing names
   */
  static generateUniqueName(existingNames: string[] = [], generator: () => string = this.generatePlanetName): string {
    let attempts = 0;
    let name: string;

    do {
      name = generator();
      attempts++;
    } while (existingNames.includes(name) && attempts < 100);

    // If we can't find a unique name after 100 attempts, add a number suffix
    if (existingNames.includes(name)) {
      let counter = 1;
      let uniqueName = `${name} ${counter}`;
      while (existingNames.includes(uniqueName)) {
        counter++;
        uniqueName = `${name} ${counter}`;
      }
      return uniqueName;
    }

    return name;
  }

  /**
   * Generate multiple unique names
   */
  static generateUniqueNames(count: number, existingNames: string[] = [], generator: () => string = this.generatePlanetName): string[] {
    const names: string[] = [];

    for (let i = 0; i < count; i++) {
      const name = this.generateUniqueName([...existingNames, ...names], generator);
      names.push(name);
    }

    return names;
  }

  /**
   * Get a random element from an array
   */
  private static randomElement<T>(array: T[]): T {
    if (array.length === 0) {
      throw new Error('Cannot get random element from empty array');
    }
    return array[Math.floor(Math.random() * array.length)]!;
  }
}