// Discovery engine service
// Handles exploration discoveries, events, and procedural content generation

import { logger } from '@/utils/logger';
import { Sector, User, Ship, Resource, Creature } from '@/types/game-types';
import { NameGenerator } from '@/utils/generators/name-generator';
import { LoreGenerator } from '@/utils/generators/lore-generator';
import { RewardCalculator } from '@/utils/generators/reward-calculator';

export interface DiscoveryEvent {
  id: string;
  type: 'resource' | 'creature' | 'anomaly' | 'artifact' | 'ruins' | 'signal';
  sectorId: string;
  userId: string;
  description: string;
  rewards?: {
    experience?: number;
    credits?: number;
    items?: Array<{ name: string; quantity: number; rarity: string }>;
  };
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  discoveredAt: Date;
}

export class DiscoveryEngine {
  private static discoveryCache = new Map<string, DiscoveryEvent[]>();

  /**
   * Scan a sector for discoveries
   */
  static async scanSector(sector: Sector, user: User, ship: Ship): Promise<DiscoveryEvent[]> {
    const discoveries: DiscoveryEvent[] = [];
    const scanChance = this.calculateScanChance(sector, ship);

    logger.info('Scanning sector for discoveries', {
      sectorId: sector.id,
      userId: user.id,
      scanChance
    });

    // Check for resource discoveries
    if (Math.random() < scanChance * 0.3) {
      const resourceDiscovery = await this.generateResourceDiscovery(sector, user);
      if (resourceDiscovery) {
        discoveries.push(resourceDiscovery);
      }
    }

    // Check for creature discoveries
    if (Math.random() < scanChance * 0.2) {
      const creatureDiscovery = await this.generateCreatureDiscovery(sector, user);
      if (creatureDiscovery) {
        discoveries.push(creatureDiscovery);
      }
    }

    // Check for anomalies
    if (Math.random() < scanChance * 0.1) {
      const anomalyDiscovery = await this.generateAnomalyDiscovery(sector, user);
      if (anomalyDiscovery) {
        discoveries.push(anomalyDiscovery);
      }
    }

    // Check for special discoveries based on sector type
    const specialDiscovery = await this.generateSpecialDiscovery(sector, user);
    if (specialDiscovery) {
      discoveries.push(specialDiscovery);
    }

    // Cache discoveries
    this.discoveryCache.set(`${sector.id}_${user.id}`, discoveries);

    logger.info('Sector scan completed', {
      sectorId: sector.id,
      userId: user.id,
      discoveriesFound: discoveries.length
    });

    return discoveries;
  }

  /**
   * Get cached discoveries for a sector and user
   */
  static getCachedDiscoveries(sectorId: string, userId: string): DiscoveryEvent[] {
    return this.discoveryCache.get(`${sectorId}_${userId}`) || [];
  }

  /**
   * Process a discovery event
   */
  static async processDiscovery(discovery: DiscoveryEvent, user: User): Promise<void> {
    logger.info('Processing discovery', {
      discoveryId: discovery.id,
      type: discovery.type,
      userId: user.id
    });

    // Apply rewards
    if (discovery.rewards) {
      if (discovery.rewards.experience) {
        // In a full implementation, this would update user experience
        logger.info('Awarded experience', {
          userId: user.id,
          experience: discovery.rewards.experience
        });
      }

      if (discovery.rewards.credits) {
        // In a full implementation, this would update user credits
        logger.info('Awarded credits', {
          userId: user.id,
          credits: discovery.rewards.credits
        });
      }

      if (discovery.rewards.items && discovery.rewards.items.length > 0) {
        // In a full implementation, this would add items to user inventory
        logger.info('Awarded items', {
          userId: user.id,
          items: discovery.rewards.items
        });
      }
    }

    // Mark discovery as processed
    discovery.discoveredAt = new Date();
  }

  /**
   * Calculate scan chance based on sector and ship
   */
  private static calculateScanChance(sector: Sector, ship: Ship): number {
    const baseChance = 0.1; // 10% base chance
    const dangerModifier = Math.max(0.1, 1 - sector.dangerLevel * 0.1);
    const shipModifier = ship.level * 0.05; // 5% per ship level

    return Math.min(0.8, baseChance * dangerModifier + shipModifier);
  }

  /**
   * Generate a resource discovery
   */
  private static async generateResourceDiscovery(sector: Sector, user: User): Promise<DiscoveryEvent | null> {
    if (sector.resources.length === 0) {
      return null;
    }

    const resource = sector.resources[Math.floor(Math.random() * sector.resources.length)];
    if (!resource) {
      return null;
    }

    const rarity = this.calculateRarity(sector.dangerLevel);

    const rewards = RewardCalculator.calculateExplorationReward(
      sector.dangerLevel,
      user.level,
      1,
      false
    );

    return {
      id: `discovery_${Date.now()}_${Math.random()}`,
      type: 'resource',
      sectorId: sector.id,
      userId: user.id,
      description: `Discovered a rich deposit of ${resource.type} with ${resource.quality} quality.`,
      rewards: {
        experience: rewards.experience,
        credits: rewards.credits,
        items: rewards.items.map(item => ({
          name: item.name,
          quantity: item.quantity,
          rarity: item.quality
        }))
      },
      rarity,
      discoveredAt: new Date()
    };
  }

  /**
   * Generate a creature discovery
   */
  private static async generateCreatureDiscovery(sector: Sector, user: User): Promise<DiscoveryEvent | null> {
    if (sector.creatures.length === 0) {
      return null;
    }

    const creature = sector.creatures[Math.floor(Math.random() * sector.creatures.length)];
    if (!creature) {
      return null;
    }

    const rarity = this.calculateRarity(sector.dangerLevel);

    const description = `Encountered a ${creature.name} (${creature.type}) of level ${creature.level}.`;

    return {
      id: `discovery_${Date.now()}_${Math.random()}`,
      type: 'creature',
      sectorId: sector.id,
      userId: user.id,
      description,
      rarity,
      discoveredAt: new Date()
    };
  }

  /**
   * Generate an anomaly discovery
   */
  private static async generateAnomalyDiscovery(sector: Sector, user: User): Promise<DiscoveryEvent | null> {
    const anomalyTypes = [
      'quantum fluctuation',
      'temporal distortion',
      'energy vortex',
      'dimensional rift',
      'gravitational anomaly'
    ];

    const anomalyType = anomalyTypes[Math.floor(Math.random() * anomalyTypes.length)];
    const rarity = this.calculateRarity(sector.dangerLevel);

    const rewards = RewardCalculator.calculateExplorationReward(
      sector.dangerLevel,
      user.level,
      2,
      false
    );

    return {
      id: `discovery_${Date.now()}_${Math.random()}`,
      type: 'anomaly',
      sectorId: sector.id,
      userId: user.id,
      description: `Detected a ${anomalyType} that defies conventional physics.`,
      rewards: {
        experience: rewards.experience,
        credits: rewards.credits,
        items: rewards.items.map(item => ({
          name: item.name,
          quantity: item.quantity,
          rarity: item.quality
        }))
      },
      rarity,
      discoveredAt: new Date()
    };
  }

  /**
   * Generate special discoveries based on sector type
   */
  private static async generateSpecialDiscovery(sector: Sector, user: User): Promise<DiscoveryEvent | null> {
    const specialDiscoveries = {
      empty: ['cosmic void signal', 'ancient probe'],
      asteroid_field: ['mining outpost', 'asteroid colony'],
      nebula: ['nebula research station', 'gas giant harvest'],
      planetary_system: ['alien ruins', 'planetary colony'],
      space_station: ['abandoned station', 'trading post'],
      wormhole: ['wormhole stabilizer', 'interdimensional artifact'],
      anomaly: ['reality fracture', 'quantum artifact']
    };

    const sectorType = sector.type;
    const possibleDiscoveries = specialDiscoveries[sectorType] || ['mysterious signal'];

    if (Math.random() < 0.05) { // 5% chance for special discoveries
      const discovery = possibleDiscoveries[Math.floor(Math.random() * possibleDiscoveries.length)];
      const rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' = 'rare';

      const rewards = RewardCalculator.calculateExplorationReward(
        sector.dangerLevel,
        user.level,
        3,
        false
      );

      return {
        id: `discovery_${Date.now()}_${Math.random()}`,
        type: 'artifact',
        sectorId: sector.id,
        userId: user.id,
        description: `Discovered ${discovery} with potential for great rewards.`,
        rewards: {
          experience: rewards.experience,
          credits: rewards.credits,
          items: rewards.items.map(item => ({
            name: item.name,
            quantity: item.quantity,
            rarity: item.quality
          }))
        },
        rarity,
        discoveredAt: new Date()
      };
    }

    return null;
  }

  /**
   * Calculate discovery rarity based on danger level
   */
  private static calculateRarity(dangerLevel: number): 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' {
    const rand = Math.random();

    if (dangerLevel >= 9) {
      return rand < 0.5 ? 'legendary' : rand < 0.8 ? 'epic' : 'rare';
    } else if (dangerLevel >= 7) {
      return rand < 0.3 ? 'epic' : rand < 0.7 ? 'rare' : 'uncommon';
    } else if (dangerLevel >= 5) {
      return rand < 0.2 ? 'rare' : rand < 0.6 ? 'uncommon' : 'common';
    } else {
      return rand < 0.4 ? 'uncommon' : 'common';
    }
  }

  /**
   * Clear discovery cache
   */
  static clearCache(): void {
    this.discoveryCache.clear();
    logger.info('Discovery cache cleared');
  }

  /**
   * Get discovery statistics
   */
  static getDiscoveryStats(): { totalDiscoveries: number; cachedEntries: number } {
    let totalDiscoveries = 0;
    for (const discoveries of this.discoveryCache.values()) {
      totalDiscoveries += discoveries.length;
    }

    return {
      totalDiscoveries,
      cachedEntries: this.discoveryCache.size
    };
  }
}