import { Sector as SectorEntity } from '../../types/database-types';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

/**
 * Sector type definitions
 */
export type SectorType = 'EMPTY' | 'ASTEROID_FIELD' | 'NEBULA' | 'PLANETARY_SYSTEM' | 'SPACE_STATION' | 'WORMHOLE' | 'ANOMALY';

/**
 * Resource types available in sectors
 */
export type ResourceType = 'METAL' | 'CRYSTAL' | 'ENERGY' | 'RARE_METAL' | 'FUEL' | 'ARTIFACT';

/**
 * Creature types that can spawn in sectors
 */
export type CreatureType = 'PIRATES' | 'ALIENS' | 'SPACE_WHALE' | 'DRONE' | 'GUARDIAN' | 'ANCIENT_RUINS';

/**
 * Resource definition
 */
export interface Resource {
  type: ResourceType;
  amount: number;
  quality: number; // 1-5, affects value
  accessibility: number; // 0-100, how easy to mine
}

/**
 * Creature definition
 */
export interface Creature {
  type: CreatureType;
  level: number;
  health: number;
  damage: number;
  reward: number;
  hostility: number; // 0-100, how likely to attack
}

/**
 * Sector exploration result
 */
export interface ExplorationResult {
  success: boolean;
  resources?: Resource[];
  creatures?: Creature[];
  discoveries?: string[];
  dangerLevel: number;
  travelTime: number;
  fuelCost: number;
}

/**
 * Domain model for Sector entity with business logic
 * Encapsulates sector exploration, resource generation, and discovery logic
 */
export class Sector {
  private _data: SectorEntity;

  // Sector type configurations
  private static readonly SECTOR_CONFIGS: Record<SectorType, {
    baseDanger: number;
    resourceDensity: number;
    creatureDensity: number;
    explorationTime: number;
    fuelCost: number;
    discoveryChance: number;
  }> = {
    EMPTY: {
      baseDanger: 1, resourceDensity: 0.1, creatureDensity: 0.05,
      explorationTime: 30000, fuelCost: 5, discoveryChance: 0.01
    },
    ASTEROID_FIELD: {
      baseDanger: 3, resourceDensity: 0.8, creatureDensity: 0.2,
      explorationTime: 45000, fuelCost: 8, discoveryChance: 0.05
    },
    NEBULA: {
      baseDanger: 5, resourceDensity: 0.4, creatureDensity: 0.3,
      explorationTime: 60000, fuelCost: 12, discoveryChance: 0.1
    },
    PLANETARY_SYSTEM: {
      baseDanger: 4, resourceDensity: 0.6, creatureDensity: 0.4,
      explorationTime: 90000, fuelCost: 15, discoveryChance: 0.15
    },
    SPACE_STATION: {
      baseDanger: 2, resourceDensity: 0.3, creatureDensity: 0.1,
      explorationTime: 30000, fuelCost: 6, discoveryChance: 0.08
    },
    WORMHOLE: {
      baseDanger: 8, resourceDensity: 0.2, creatureDensity: 0.6,
      explorationTime: 120000, fuelCost: 25, discoveryChance: 0.3
    },
    ANOMALY: {
      baseDanger: 9, resourceDensity: 0.9, creatureDensity: 0.8,
      explorationTime: 180000, fuelCost: 30, discoveryChance: 0.5
    }
  };

  // Resource generation weights by sector type
  private static readonly RESOURCE_WEIGHTS: Record<SectorType, Record<ResourceType, number>> = {
    EMPTY: { METAL: 1, CRYSTAL: 0, ENERGY: 0, RARE_METAL: 0, FUEL: 0, ARTIFACT: 0 },
    ASTEROID_FIELD: { METAL: 8, CRYSTAL: 2, ENERGY: 1, RARE_METAL: 1, FUEL: 0, ARTIFACT: 0 },
    NEBULA: { METAL: 2, CRYSTAL: 6, ENERGY: 8, RARE_METAL: 1, FUEL: 2, ARTIFACT: 0 },
    PLANETARY_SYSTEM: { METAL: 4, CRYSTAL: 4, ENERGY: 4, RARE_METAL: 2, FUEL: 1, ARTIFACT: 1 },
    SPACE_STATION: { METAL: 3, CRYSTAL: 3, ENERGY: 3, RARE_METAL: 1, FUEL: 1, ARTIFACT: 0 },
    WORMHOLE: { METAL: 1, CRYSTAL: 2, ENERGY: 6, RARE_METAL: 3, FUEL: 1, ARTIFACT: 2 },
    ANOMALY: { METAL: 2, CRYSTAL: 3, ENERGY: 4, RARE_METAL: 4, FUEL: 2, ARTIFACT: 3 }
  };

  // Creature spawn weights by sector type
  private static readonly CREATURE_WEIGHTS: Record<SectorType, Record<CreatureType, number>> = {
    EMPTY: { PIRATES: 1, ALIENS: 0, SPACE_WHALE: 0, DRONE: 0, GUARDIAN: 0, ANCIENT_RUINS: 0 },
    ASTEROID_FIELD: { PIRATES: 6, ALIENS: 2, SPACE_WHALE: 1, DRONE: 3, GUARDIAN: 1, ANCIENT_RUINS: 0 },
    NEBULA: { PIRATES: 4, ALIENS: 6, SPACE_WHALE: 3, DRONE: 2, GUARDIAN: 2, ANCIENT_RUINS: 1 },
    PLANETARY_SYSTEM: { PIRATES: 5, ALIENS: 5, SPACE_WHALE: 2, DRONE: 1, GUARDIAN: 4, ANCIENT_RUINS: 2 },
    SPACE_STATION: { PIRATES: 7, ALIENS: 1, SPACE_WHALE: 0, DRONE: 4, GUARDIAN: 1, ANCIENT_RUINS: 0 },
    WORMHOLE: { PIRATES: 3, ALIENS: 8, SPACE_WHALE: 4, DRONE: 1, GUARDIAN: 3, ANCIENT_RUINS: 3 },
    ANOMALY: { PIRATES: 2, ALIENS: 7, SPACE_WHALE: 5, DRONE: 2, GUARDIAN: 5, ANCIENT_RUINS: 5 }
  };

  constructor(data: SectorEntity) {
    this._data = { ...data };
    this.validate();
  }

  // Getters
  get id(): string { return this._data.id; }
  get name(): string { return this._data.name; }
  get coordinates(): { x: number; y: number; z: number } { return this._data.coordinates; }
  get type(): SectorType { return this._data.type as SectorType; }
  get dangerLevel(): number { return this._data.dangerLevel; }
  get resources(): Resource[] { return this.parseResources(); }
  get creatures(): Creature[] { return this.parseCreatures(); }
  get discoveredBy(): string | undefined { return this._data.discoveredBy; }
  get discoveredAt(): Date | undefined { return this._data.discoveredAt; }
  get lastVisited(): Date | undefined { return this._data.lastVisited; }
  get visitCount(): number { return this._data.visitCount; }

  // Computed properties
  get isDiscovered(): boolean {
    return this.discoveredBy !== undefined;
  }

  get isDangerous(): boolean {
    return this.dangerLevel >= 7;
  }

  get isEmpty(): boolean {
    return this.resources.length === 0 && this.creatures.length === 0;
  }

  get sectorConfig() {
    return Sector.SECTOR_CONFIGS[this.type];
  }

  /**
   * Parse resources from JSON data
   */
  private parseResources(): Resource[] {
    try {
      return Array.isArray(this._data.resources) ? this._data.resources : [];
    } catch {
      return [];
    }
  }

  /**
   * Parse creatures from JSON data
   */
  private parseCreatures(): Creature[] {
    try {
      return Array.isArray(this._data.creatures) ? this._data.creatures : [];
    } catch {
      return [];
    }
  }

  /**
   * Update resources JSON data
   */
  private updateResources(resources: Resource[]): void {
    this._data.resources = resources;
  }

  /**
   * Update creatures JSON data
   */
  private updateCreatures(creatures: Creature[]): void {
    this._data.creatures = creatures;
  }

  /**
   * Explore the sector and generate resources/creatures
   */
  explore(userId: string, shipLevel: number = 1): ExplorationResult {
    const config = this.sectorConfig;
    const result: ExplorationResult = {
      success: true,
      dangerLevel: this.dangerLevel,
      travelTime: config.explorationTime,
      fuelCost: config.fuelCost
    };

    // Mark as discovered if not already
    if (!this.isDiscovered) {
      this.discover(userId);
      result.discoveries = [`Discovered ${this.name}!`];
    }

    // Update visit tracking
    this.recordVisit();

    // Generate resources based on sector type and density
    if (Math.random() < config.resourceDensity) {
      result.resources = this.generateResources(shipLevel);
    }

    // Generate creatures based on sector type and density
    if (Math.random() < config.creatureDensity) {
      result.creatures = this.generateCreatures(shipLevel);
    }

    // Check for special discoveries
    if (Math.random() < config.discoveryChance) {
      const discoveries = this.generateDiscoveries();
      result.discoveries = [...(result.discoveries || []), ...discoveries];
    }

    // Update sector data
    this.updateResources(result.resources || []);
    this.updateCreatures(result.creatures || []);

    logger.info(`User ${userId} explored sector ${this.name}`, {
      sectorId: this.id,
      resourcesFound: result.resources?.length || 0,
      creaturesFound: result.creatures?.length || 0,
      discoveries: result.discoveries?.length || 0
    });

    return result;
  }

  /**
   * Mark sector as discovered
   */
  private discover(userId: string): void {
    this._data.discoveredBy = userId;
    this._data.discoveredAt = new Date();

    logger.info(`Sector ${this.name} discovered by user ${userId}`, {
      sectorId: this.id,
      coordinates: this.coordinates
    });
  }

  /**
   * Record a visit to the sector
   */
  private recordVisit(): void {
    this._data.lastVisited = new Date();
    this._data.visitCount += 1;
  }

  /**
   * Generate resources for the sector
   */
  private generateResources(shipLevel: number): Resource[] {
    const weights = Sector.RESOURCE_WEIGHTS[this.type];
    const resources: Resource[] = [];
    const resourceCount = Math.floor(Math.random() * 3) + 1; // 1-3 resources

    for (let i = 0; i < resourceCount; i++) {
      const resourceType = this.selectWeightedOption(weights);
      if (resourceType) {
        const resource: Resource = {
          type: resourceType,
          amount: Math.floor(Math.random() * 100 * shipLevel) + 10,
          quality: Math.floor(Math.random() * 5) + 1,
          accessibility: Math.floor(Math.random() * 100) + 1
        };
        resources.push(resource);
      }
    }

    return resources;
  }

  /**
   * Generate creatures for the sector
   */
  private generateCreatures(shipLevel: number): Creature[] {
    const weights = Sector.CREATURE_WEIGHTS[this.type];
    const creatures: Creature[] = [];
    const creatureCount = Math.floor(Math.random() * 2) + 1; // 1-2 creatures

    for (let i = 0; i < creatureCount; i++) {
      const creatureType = this.selectWeightedOption(weights);
      if (creatureType) {
        const level = Math.max(1, shipLevel + Math.floor(Math.random() * 3) - 1);
        const creature: Creature = {
          type: creatureType,
          level,
          health: 50 + (level * 20),
          damage: 10 + (level * 5),
          reward: 100 + (level * 50),
          hostility: Math.floor(Math.random() * 100) + 1
        };
        creatures.push(creature);
      }
    }

    return creatures;
  }

  /**
   * Generate special discoveries
   */
  private generateDiscoveries(): string[] {
    const discoveries = [
      'Ancient alien artifact found!',
      'Rare mineral deposit discovered!',
      'Abandoned space station located!',
      'Wormhole coordinates mapped!',
      'Unknown energy signature detected!',
      'Precursor technology remnants!',
      'Hidden cargo cache uncovered!'
    ];

    const count = Math.floor(Math.random() * 2) + 1;
    const result: string[] = [];

    for (let i = 0; i < count; i++) {
      const discovery = discoveries[Math.floor(Math.random() * discoveries.length)];
      if (discovery) {
        result.push(discovery);
      }
    }

    return result;
  }

  /**
   * Select an option based on weighted probabilities
   */
  private selectWeightedOption<T extends string>(weights: Record<T, number>): T | null {
    const entries = Object.entries(weights) as [T, number][];
    const totalWeight = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let random = Math.random() * totalWeight;

    for (const [option, weight] of entries) {
      random -= weight;
      if (random <= 0) {
        return option;
      }
    }

    return null;
  }

  /**
   * Mine resources from the sector
   */
  mineResources(resourceIndex: number, miningSkill: number = 1): { success: boolean; amount: number; resource?: Resource } {
    const resources = this.resources;

    if (resourceIndex < 0 || resourceIndex >= resources.length) {
      return { success: false, amount: 0 };
    }

    const resource = resources[resourceIndex];
    if (!resource) {
      return { success: false, amount: 0 };
    }

    // Calculate mining success based on accessibility and skill
    const successChance = Math.min(0.95, (resource.accessibility / 100) * (miningSkill / 10));
    const success = Math.random() < successChance;

    if (!success) {
      return { success: false, amount: 0 };
    }

    // Calculate amount mined
    const baseAmount = Math.min(resource.amount, Math.floor(Math.random() * 20) + 5);
    const amount = Math.floor(baseAmount * (miningSkill / 10));

    // Update resource amount
    resource.amount = Math.max(0, resource.amount - amount);

    // Capture resource data before potential removal
    const resourceType = resource.type;
    const remainingAmount = resource.amount;

    let remainingResource: Resource | undefined = resource;
    // Remove depleted resources
    if (resource.amount <= 0) {
      resources.splice(resourceIndex, 1);
      remainingResource = undefined;
    }

    this.updateResources(resources);

    logger.debug(`Mined ${amount} ${resourceType} from sector ${this.name}`, {
      sectorId: this.id,
      resourceType,
      amount,
      remaining: remainingAmount
    });

    return { success: true, amount, ...(remainingResource && { resource: remainingResource }) };
  }

  /**
   * Calculate distance to another sector
   */
  distanceTo(otherSector: Sector): number {
    const dx = this.coordinates.x - otherSector.coordinates.x;
    const dy = this.coordinates.y - otherSector.coordinates.y;
    const dz = this.coordinates.z - otherSector.coordinates.z;

    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  getInfo(): any { // TODO: Define proper SectorInfo interface
    return {
      id: this.id,
      name: this.name,
      coordinates: this.coordinates,
      type: this.type,
      dangerLevel: this.dangerLevel,
      isDiscovered: this.isDiscovered,
      isDangerous: this.isDangerous,
      isEmpty: this.isEmpty,
      resourceCount: this.resources.length,
      creatureCount: this.creatures.length,
      visitCount: this.visitCount,
      ...(this.lastVisited && { lastVisited: this.lastVisited }),
      discoveredAt: this.discoveredAt,
      discoveredBy: this.discoveredBy
    };
  }

  /**
   * Validate sector data integrity
   */
  private validate(): void {
    if (!this.id || !this.name) {
      throw new Error('Sector must have id and name');
    }

    if (!this.coordinates || typeof this.coordinates.x !== 'number' ||
        typeof this.coordinates.y !== 'number' || typeof this.coordinates.z !== 'number') {
      throw new Error('Sector must have valid coordinates');
    }

    if (!Sector.SECTOR_CONFIGS[this.type]) {
      throw new Error(`Invalid sector type: ${this.type}`);
    }

    if (this.dangerLevel < 1 || this.dangerLevel > 10) {
      throw new Error('Danger level must be between 1 and 10');
    }

    if (this.visitCount < 0) {
      throw new Error('Visit count cannot be negative');
    }
  }

  /**
   * Get raw data for persistence
   */
  toEntity(): SectorEntity {
    return { ...this._data };
  }

  /**
   * Create Sector from entity data
   */
  static fromEntity(entity: SectorEntity): Sector {
    return new Sector(entity);
  }

  /**
   * Generate a new random sector
   */
  static generateRandomSector(coordinates: { x: number; y: number; z: number }): Sector {
    const types: SectorType[] = ['EMPTY', 'ASTEROID_FIELD', 'NEBULA', 'PLANETARY_SYSTEM', 'SPACE_STATION', 'WORMHOLE', 'ANOMALY'];
    const randomType = types[Math.floor(Math.random() * types.length)] as SectorType;
    const config = Sector.SECTOR_CONFIGS[randomType];

    const entity: SectorEntity = {
      id: `sector_${coordinates.x}_${coordinates.y}_${coordinates.z}`,
      name: Sector.generateSectorName(coordinates, randomType),
      coordinates,
      type: randomType,
      dangerLevel: config.baseDanger + Math.floor(Math.random() * 3), // ±2 variation
      resources: [],
      creatures: [],
      visitCount: 0
    };

    return new Sector(entity);
  }

  /**
   * Generate a descriptive name for a sector
   */
  private static generateSectorName(coordinates: { x: number; y: number; z: number }, type: SectorType): string {
    const prefixes = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'];
    const suffixes = ['Prime', 'Major', 'Minor', 'Nexus', 'Core', 'Edge', 'Deep', 'Shallow'];

    const prefix = prefixes[Math.abs(coordinates.x) % prefixes.length];
    const suffix = suffixes[Math.abs(coordinates.y + coordinates.z) % suffixes.length];

    return `${prefix} ${type.replace('_', ' ')} ${suffix}`;
  }

  /**
   * Get sector configuration for a type
   */
  static getSectorConfig(type: SectorType) {
    return Sector.SECTOR_CONFIGS[type];
  }
}

/**
 * Sector information interface for UI/display purposes
 */
export interface SectorInfo {
  id: string;
  name: string;
  coordinates: { x: number; y: number; z: number };
  type: SectorType;
  dangerLevel: number;
  isDiscovered: boolean;
  isDangerous: boolean;
  isEmpty: boolean;
  resourceCount: number;
  creatureCount: number;
  visitCount: number;
  lastVisited?: Date;
  discoveredAt?: Date;
  discoveredBy?: string;
}