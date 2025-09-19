// Universe generator service
// Creates procedural galaxies, sectors, and cosmic environments

import { logger } from '@/utils/logger';
import { CONFIG } from '@/utils/config';
import { NameGenerator } from '@/utils/generators/name-generator';
import { LoreGenerator } from '@/utils/generators/lore-generator';
import { CreatureGenerator } from '@/utils/generators/creature-generator';
import { Sector, ResourceType, SectorType, Resource, Creature, Coordinates } from '@/types/game-types';

export interface GalaxyConfig {
  name: string;
  size: 'small' | 'medium' | 'large';
  density: 'sparse' | 'normal' | 'dense';
  age: 'young' | 'mature' | 'ancient';
  technologyLevel: 'primitive' | 'industrial' | 'spacefaring' | 'advanced';
}

export class UniverseGenerator {
  private static readonly GALAXY_SIZES = {
    small: { sectors: 100, radius: 50 },
    medium: { sectors: 500, radius: 100 },
    large: { sectors: 1000, radius: 200 }
  };

  private static readonly SECTOR_TYPES = {
    empty: { weight: 30, dangerBase: 1 },
    asteroid_field: { weight: 20, dangerBase: 3 },
    nebula: { weight: 15, dangerBase: 4 },
    planetary_system: { weight: 25, dangerBase: 2 },
    space_station: { weight: 5, dangerBase: 5 },
    wormhole: { weight: 3, dangerBase: 8 },
    anomaly: { weight: 2, dangerBase: 9 }
  };

  /**
   * Generate a complete galaxy with sectors
   */
  static async generateGalaxy(config: GalaxyConfig): Promise<Sector[]> {
    logger.info(`Generating galaxy: ${config.name} (${config.size})`);

    const sectors: Sector[] = [];
    const { sectors: sectorCount, radius } = this.GALAXY_SIZES[config.size];

    for (let i = 0; i < sectorCount; i++) {
      const sector = await this.generateSector(config);
      sectors.push(sector);
    }

    logger.info(`Generated ${sectors.length} sectors for galaxy ${config.name}`);
    return sectors;
  }

  /**
   * Generate a single sector
   */
  private static async generateSector(config: GalaxyConfig): Promise<Sector> {
    // Select sector type based on weights
    const sectorType = this.selectWeightedSectorType();

    // Generate coordinates
    const coordinates = this.generateCoordinates(1000);

    // Calculate danger level
    const dangerLevel = Math.min(10, this.SECTOR_TYPES[sectorType].dangerBase + Math.floor(Math.random() * 3));

    // Generate name and description
    const name = NameGenerator.generateSectorName();
    const upperSectorType = sectorType.toUpperCase().replace('_', '_') as any;
    const description = LoreGenerator.generateSectorDescription(upperSectorType, dangerLevel);

    // Generate resources and creatures
    const resources = await this.generateSectorResources(sectorType, config.density);
    const creatures = await this.generateSectorCreatures(sectorType, dangerLevel);

    const sector: Sector = {
      id: `sector_${coordinates.x}_${coordinates.y}_${coordinates.z}`,
      name,
      coordinates,
      type: sectorType,
      dangerLevel,
      resources,
      creatures,
      visitCount: 0
    };

    return sector;
  }

  /**
   * Select a sector type based on weights
   */
  private static selectWeightedSectorType(): SectorType {
    const totalWeight = Object.values(this.SECTOR_TYPES).reduce((sum, type) => sum + type.weight, 0);
    let random = Math.random() * totalWeight;

    for (const [type, config] of Object.entries(this.SECTOR_TYPES)) {
      random -= config.weight;
      if (random <= 0) {
        return type as SectorType;
      }
    }

    return 'empty'; // fallback
  }

  /**
   * Generate resources for a sector
   */
  private static async generateSectorResources(sectorType: SectorType, density: string): Promise<Resource[]> {
    const resources: Resource[] = [];
    const densityMultiplier = { sparse: 0.5, normal: 1.0, dense: 1.5 }[density] || 1.0;

    // Base resource generation based on sector type
    const resourceChances: Record<string, Record<string, number>> = {
      empty: { minerals: 0.1, gas: 0.05, energy: 0.02 },
      asteroid_field: { minerals: 0.8, gas: 0.3, energy: 0.1 },
      nebula: { minerals: 0.2, gas: 0.9, energy: 0.6 },
      planetary_system: { minerals: 0.6, gas: 0.4, energy: 0.3 },
      space_station: { minerals: 0.3, gas: 0.2, energy: 0.8 },
      wormhole: { minerals: 0.1, gas: 0.1, energy: 0.9 },
      anomaly: { energy: 0.5 }
    };

    const chances = resourceChances[sectorType] || {};

    for (const [type, chance] of Object.entries(chances)) {
      if (Math.random() < (chance * densityMultiplier)) {
        const resource: Resource = {
          id: `resource_${Date.now()}_${Math.random()}`,
          type: type as ResourceType,
          amount: Math.floor(Math.random() * 1000) + 100,
          quality: this.randomElement(['poor', 'standard', 'good', 'excellent', 'pristine']),
          extractionDifficulty: Math.floor(Math.random() * 5) + 1
        };
        resources.push(resource);
      }
    }

    return resources;
  }

  /**
   * Generate creatures for a sector
   */
  private static async generateSectorCreatures(sectorType: SectorType, dangerLevel: number): Promise<Creature[]> {
    const creatures: Creature[] = [];

    // Map sector types to habitats
    const habitatMap: Record<string, string> = {
      empty: 'void',
      asteroid_field: 'asteroid',
      nebula: 'nebula',
      planetary_system: 'planet',
      space_station: 'station',
      wormhole: 'void',
      anomaly: 'void'
    };

    const habitat = habitatMap[sectorType] || 'void';
    const creatureCount = Math.floor(Math.random() * dangerLevel);

    for (let i = 0; i < creatureCount; i++) {
      try {
        const creatureData = await CreatureGenerator.generateCreature(
          Math.floor(Math.random() * dangerLevel * 2) + 1,
          habitat as any
        );

        const creature: Creature = {
          id: creatureData.id,
          name: creatureData.name,
          type: creatureData.type,
          level: creatureData.level,
          health: creatureData.health,
          attack: creatureData.attack,
          defense: creatureData.defense,
          specialAbility: creatureData.specialAbility,
          lootTable: creatureData.lootTable.map(item => ({
            ...item,
            minQuantity: item.quantity,
            maxQuantity: item.quantity
          })),
          behavior: 'aggressive' // Default behavior
        };

        creatures.push(creature);
      } catch (error) {
        logger.error('Failed to generate creature', { error, sectorType, dangerLevel });
      }
    }

    return creatures;
  }

  /**
   * Generate a sector at specific coordinates
   */
  static async generateSectorAtCoordinates(config: GalaxyConfig, x: number, y: number, z: number): Promise<Sector> {
    const sector = await this.generateSector(config);
    sector.coordinates = { x, y, z };
    sector.id = `sector_${x}_${y}_${z}`;
    return sector;
  }

  /**
   * Generate random coordinates within a radius
   */
  private static generateCoordinates(radius: number): Coordinates {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * radius;
    const x = Math.round(Math.cos(angle) * distance);
    const y = Math.round(Math.sin(angle) * distance);
    const z = Math.round((Math.random() - 0.5) * radius * 0.5);

    return { x, y, z };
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