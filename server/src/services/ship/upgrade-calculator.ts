// Ship upgrade calculator service
// Handles ship tier upgrades with 4 tiers per ship type

import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { logger } from '../../utils/logger';

export interface ShipTierUpgradeCost {
  credits: number;
  nexiumCrystals: number;
}

export interface ShipTierStats {
  health: number;
  speed: number;
  cargoCapacity: number;
  weapons: number;
  sensors: number;
}

export interface ShipTierUpgradeResult {
  success: boolean;
  newTier: number;
  newStats: ShipTierStats;
  cost: ShipTierUpgradeCost;
  error?: string;
}

export interface ShipTierInfo {
  tier: number;
  stats: ShipTierStats;
  upgradeCost: ShipTierUpgradeCost | null; // null for max tier
  description: string;
  imageUrl: string;
}

export class UpgradeCalculator {
  constructor(private shipRepository: ShipRepositoryImpl) {}

  /**
   * Get tier information for a specific ship type
   */
  getShipTierInfo(shipType: string, tier: number): ShipTierInfo | null {
    const tierData = this.getShipTierData(shipType);
    if (!tierData || tier < 1 || tier > 4) {
      return null;
    }

    const tierIndex = tier - 1;
    const stats = tierData.stats[tierIndex];
    const upgradeCost = tier < 4 ? tierData.upgradeCosts[tierIndex] : null;

    if (!stats) {
      return null;
    }

    return {
      tier,
      stats,
      upgradeCost: upgradeCost || null,
      description: tierData.descriptions[tierIndex] || '',
      imageUrl: tierData.imageUrls[tierIndex] || ''
    };
  }

  /**
   * Get all tier information for a ship type
   */
  getAllShipTiers(shipType: string): ShipTierInfo[] {
    const tiers: ShipTierInfo[] = [];
    for (let tier = 1; tier <= 4; tier++) {
      const tierInfo = this.getShipTierInfo(shipType, tier);
      if (tierInfo) {
        tiers.push(tierInfo);
      }
    }
    return tiers;
  }

  /**
   * Calculate upgrade cost for a ship to reach the next tier
   */
  calculateUpgradeCost(shipType: string, currentTier: number): ShipTierUpgradeCost | null {
    if (currentTier >= 4) {
      return null; // Already at max tier
    }

    const tierData = this.getShipTierData(shipType);
    if (!tierData) {
      return null;
    }

    const cost = tierData.upgradeCosts[currentTier - 1];
    return cost || null;
  }

  /**
   * Get stats for a specific ship type and tier
   */
  getShipStats(shipType: string, tier: number): ShipTierStats | null {
    const tierInfo = this.getShipTierInfo(shipType, tier);
    return tierInfo ? tierInfo.stats : null;
  }

  /**
   * Check if a ship can be upgraded to the next tier
   */
  async canUpgradeShip(shipId: string, userCredits: number, userNexiumCrystals: number): Promise<{ canUpgrade: boolean; reason?: string; cost?: ShipTierUpgradeCost }> {
    try {
      const ship = await this.shipRepository.findById(shipId);
      if (!ship) {
        return { canUpgrade: false, reason: 'Ship not found' };
      }

      const currentTier = ship.level || 1;
      if (currentTier >= 4) {
        return { canUpgrade: false, reason: 'Ship is already at maximum tier (T4)' };
      }

      const cost = this.calculateUpgradeCost(ship.type, currentTier);
      if (!cost) {
        return { canUpgrade: false, reason: 'Unable to calculate upgrade cost' };
      }

      // Check both currencies separately
      if (userCredits < cost.credits) {
        return {
          canUpgrade: false,
          reason: `Insufficient credits. Need ${cost.credits.toLocaleString()}, have ${userCredits.toLocaleString()}`,
          cost
        };
      }

      if (userNexiumCrystals < cost.nexiumCrystals) {
        return {
          canUpgrade: false,
          reason: `Insufficient Nexium Crystals. Need ${cost.nexiumCrystals.toLocaleString()}, have ${userNexiumCrystals.toLocaleString()}`,
          cost
        };
      }

      return { canUpgrade: true, cost };
    } catch (error) {
      logger.error('Error checking ship upgrade possibility', { error, shipId });
      return { canUpgrade: false, reason: 'Database error' };
    }
  }

  /**
   * Apply tier upgrade to a ship
   */
  async upgradeShipTier(shipId: string, userCredits: number, userNexiumCrystals: number): Promise<ShipTierUpgradeResult> {
    try {
      const validation = await this.canUpgradeShip(shipId, userCredits, userNexiumCrystals);
      if (!validation.canUpgrade) {
        return {
          success: false,
          newTier: 0,
          newStats: { health: 0, speed: 0, cargoCapacity: 0, weapons: 0, sensors: 0 },
          cost: { credits: 0, nexiumCrystals: 0 },
          error: validation.reason || 'Unknown error'
        };
      }

      const ship = await this.shipRepository.findById(shipId);
      if (!ship) {
        return {
          success: false,
          newTier: 0,
          newStats: { health: 0, speed: 0, cargoCapacity: 0, weapons: 0, sensors: 0 },
          cost: { credits: 0, nexiumCrystals: 0 },
          error: 'Ship not found'
        };
      }

      const currentTier = ship.level || 1;
      const newTier = currentTier + 1;
      const cost = validation.cost!;

      // Get new stats for the upgraded tier
      const newStats = this.getShipStats(ship.type, newTier);
      if (!newStats) {
        return {
          success: false,
          newTier: currentTier,
          newStats: {
            health: ship.health,
            speed: ship.speed,
            cargoCapacity: ship.cargoCapacity,
            weapons: ship.weapons,
            sensors: ship.sensors
          },
          cost,
          error: 'Unable to calculate new ship stats'
        };
      }

      // Update ship with new tier and stats
      await this.shipRepository.update(shipId, {
        level: newTier,
        health: newStats.health,
        maxHealth: newStats.health,
        speed: newStats.speed,
        cargoCapacity: newStats.cargoCapacity,
        weapons: newStats.weapons,
        sensors: newStats.sensors
      });

      logger.info('Ship tier upgrade applied', {
        shipId,
        shipType: ship.type,
        oldTier: currentTier,
        newTier,
        newStats,
        cost
      });

      return {
        success: true,
        newTier,
        newStats,
        cost
      };
    } catch (error) {
      logger.error('Error applying ship tier upgrade', { error, shipId });
      return {
        success: false,
        newTier: 0,
        newStats: { health: 0, speed: 0, cargoCapacity: 0, weapons: 0, sensors: 0 },
        cost: { credits: 0, nexiumCrystals: 0 },
        error: 'Upgrade failed due to system error'
      };
    }
  }

  /**
   * Get tier data for all ship types
   */
  private getShipTierData(shipType: string): {
    stats: ShipTierStats[];
    upgradeCosts: ShipTierUpgradeCost[];
    descriptions: string[];
    imageUrls: string[];
  } | null {
    const shipData: Record<string, {
      stats: ShipTierStats[];
      upgradeCosts: ShipTierUpgradeCost[];
      descriptions: string[];
      imageUrls: string[];
    }> = {
      'SCOUT': {
        stats: [
          { health: 100, speed: 80, cargoCapacity: 20, weapons: 1, sensors: 60 },
          { health: 120, speed: 90, cargoCapacity: 25, weapons: 1, sensors: 70 },
          { health: 140, speed: 100, cargoCapacity: 30, weapons: 2, sensors: 80 },
          { health: 160, speed: 110, cargoCapacity: 35, weapons: 2, sensors: 90 }
        ],
        upgradeCosts: [
          { credits: 5000, nexiumCrystals: 10 },
          { credits: 12000, nexiumCrystals: 25 },
          { credits: 25000, nexiumCrystals: 50 }
        ],
        descriptions: [
          'Basic scout configuration with standard sensors',
          'Enhanced sensors and minor speed improvements',
          'Advanced evasion systems and additional weapon slot',
          'Elite scanning range and maximum agility'
        ],
        imageUrls: [
          'https://ik.imagekit.io/nexium/Ship/Scout/Scout_Tier_One.png',
          'https://ik.imagekit.io/nexium/Ship/Scout/Scout_Tier_Two.png',
          'https://ik.imagekit.io/nexium/Ship/Scout/Scout_Tier_Three.png',
          'https://ik.imagekit.io/nexium/Ship/Scout/Scout_Tier_Four.png'
        ]
      },
      'FIGHTER': {
        stats: [
          { health: 150, speed: 70, cargoCapacity: 15, weapons: 3, sensors: 40 },
          { health: 180, speed: 75, cargoCapacity: 18, weapons: 4, sensors: 45 },
          { health: 210, speed: 80, cargoCapacity: 21, weapons: 5, sensors: 50 },
          { health: 240, speed: 85, cargoCapacity: 24, weapons: 6, sensors: 55 }
        ],
        upgradeCosts: [
          { credits: 6000, nexiumCrystals: 15 },
          { credits: 14000, nexiumCrystals: 30 },
          { credits: 30000, nexiumCrystals: 60 }
        ],
        descriptions: [
          'Balanced combat configuration with standard weapons',
          'Reinforced hull and additional weapon systems',
          'Advanced targeting and improved maneuverability',
          'Elite combat suite with maximum firepower'
        ],
        imageUrls: [
          'https://ik.imagekit.io/nexium/Ship/Fighter/Fighter_Tier_One.png',
          'https://ik.imagekit.io/nexium/Ship/Fighter/Fighter_Tier_Two.png',
          'https://ik.imagekit.io/nexium/Ship/Fighter/Fighter_Tier_Three.png',
          'https://ik.imagekit.io/nexium/Ship/Fighter/Fighter_Tier_Four.png'
        ]
      },
      'FREIGHTER': {
        stats: [
          { health: 200, speed: 50, cargoCapacity: 100, weapons: 1, sensors: 30 },
          { health: 240, speed: 55, cargoCapacity: 125, weapons: 1, sensors: 35 },
          { health: 280, speed: 60, cargoCapacity: 150, weapons: 2, sensors: 40 },
          { health: 320, speed: 65, cargoCapacity: 175, weapons: 2, sensors: 45 }
        ],
        upgradeCosts: [
          { credits: 7000, nexiumCrystals: 20 },
          { credits: 16000, nexiumCrystals: 35 },
          { credits: 35000, nexiumCrystals: 70 }
        ],
        descriptions: [
          'High cargo capacity with basic trade defenses',
          'Expanded cargo holds and minor hull reinforcement',
          'Automated loading systems and defensive upgrades',
          'Maximum cargo efficiency and fleet-grade protection'
        ],
        imageUrls: [
          'https://ik.imagekit.io/nexium/Ship/Freighter/Freighter_Tier_One.png',
          'https://ik.imagekit.io/nexium/Ship/Freighter/Freighter_Tier_Two.png',
          'https://ik.imagekit.io/nexium/Ship/Freighter/Freighter_Tier_Three.png',
          'https://ik.imagekit.io/nexium/Ship/Freighter/Freighter_Tier_Four.png'
        ]
      },
      'EXPLORER': {
        stats: [
          { health: 120, speed: 60, cargoCapacity: 40, weapons: 2, sensors: 80 },
          { health: 140, speed: 65, cargoCapacity: 50, weapons: 2, sensors: 90 },
          { health: 160, speed: 70, cargoCapacity: 60, weapons: 3, sensors: 100 },
          { health: 180, speed: 75, cargoCapacity: 70, weapons: 3, sensors: 110 }
        ],
        upgradeCosts: [
          { credits: 5500, nexiumCrystals: 12 },
          { credits: 13000, nexiumCrystals: 28 },
          { credits: 28000, nexiumCrystals: 55 }
        ],
        descriptions: [
          'Extended sensor range and exploration-focused design',
          'Improved navigation and artifact detection systems',
          'Wormhole stabilizers and enhanced cargo capacity',
          'Elite exploration suite with maximum discovery potential'
        ],
        imageUrls: [
          'https://ik.imagekit.io/nexium/Ship/Explorer/Explorer_Tier_One.png',
          'https://ik.imagekit.io/nexium/Ship/Explorer/Explorer_Tier_Two.png',
          'https://ik.imagekit.io/nexium/Ship/Explorer/Explorer_Tier_Three.png',
          'https://ik.imagekit.io/nexium/Ship/Explorer/Explorer_Tier_Four.png'
        ]
      },
      'BATTLECRUISER': {
        stats: [
          { health: 300, speed: 40, cargoCapacity: 30, weapons: 5, sensors: 50 },
          { health: 360, speed: 42, cargoCapacity: 35, weapons: 6, sensors: 55 },
          { health: 420, speed: 44, cargoCapacity: 40, weapons: 7, sensors: 60 },
          { health: 480, speed: 46, cargoCapacity: 45, weapons: 8, sensors: 65 }
        ],
        upgradeCosts: [
          { credits: 8000, nexiumCrystals: 18 },
          { credits: 18000, nexiumCrystals: 40 },
          { credits: 40000, nexiumCrystals: 80 }
        ],
        descriptions: [
          'Heavy armament and tanky build for large operations',
          'Reinforced armor plating and additional turrets',
          'Advanced targeting systems and fleet coordination',
          'Elite siege capabilities and maximum durability'
        ],
        imageUrls: [
          'https://ik.imagekit.io/nexium/Ship/Battlecruiser/Battlecruiser_Tier_One.png',
          'https://ik.imagekit.io/nexium/Ship/Battlecruiser/Battlecruiser_Tier_Two.png',
          'https://ik.imagekit.io/nexium/Ship/Battlecruiser/Battlecruiser_Tier_Three.png',
          'https://ik.imagekit.io/nexium/Ship/Battlecruiser/Battlecruiser_Tier_Four.png'
        ]
      },
      'FLAGSHIP': {
        stats: [
          { health: 250, speed: 55, cargoCapacity: 50, weapons: 4, sensors: 70 },
          { health: 300, speed: 58, cargoCapacity: 60, weapons: 5, sensors: 75 },
          { health: 350, speed: 61, cargoCapacity: 70, weapons: 6, sensors: 80 },
          { health: 400, speed: 64, cargoCapacity: 80, weapons: 7, sensors: 85 }
        ],
        upgradeCosts: [
          { credits: 7500, nexiumCrystals: 16 },
          { credits: 17000, nexiumCrystals: 38 },
          { credits: 38000, nexiumCrystals: 75 }
        ],
        descriptions: [
          'Command bridge with balanced elite capabilities',
          'Fleet communication upgrades and enhanced command systems',
          'Diplomatic modules and advanced fleet control',
          'Supreme command suite with maximum leadership potential'
        ],
        imageUrls: [
          'https://ik.imagekit.io/nexium/Ship/Flagship/Flagship_Tier_One.png',
          'https://ik.imagekit.io/nexium/Ship/Flagship/Flagship_Tier_Two.png',
          'https://ik.imagekit.io/nexium/Ship/Flagship/Flagship_Tier_Three.png',
          'https://ik.imagekit.io/nexium/Ship/Flagship/Flagship_Tier_Four.png'
        ]
      }
    };

    return shipData[shipType.toUpperCase()] || null;
  }
}