// Ship collection tracker service
// Handles ship collection management and display

import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { Ship, ShipWithUpgrades } from '../../types/database-types';
import { logger } from '../../utils/logger';

export interface CollectionStats {
  totalShips: number;
  uniqueTypes: number;
  totalValue: number;
  rarestShip?: Ship;
  newestShip?: Ship;
}

export interface CollectionDisplay {
  ships: ShipWithUpgrades[];
  stats: CollectionStats;
  pagination: {
    currentPage: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export class CollectionTracker {
  constructor(
    private shipRepository: ShipRepositoryImpl,
    private userRepository: UserRepositoryImpl
  ) {}

  /**
   * Get user's ship collection with pagination
   */
  async getUserCollection(
    userId: string,
    page: number = 1,
    limit: number = 10,
    sortBy: 'name' | 'type' | 'level' | 'createdAt' = 'createdAt',
    sortOrder: 'asc' | 'desc' = 'desc'
  ): Promise<CollectionDisplay> {
    try {
      const ships = await this.shipRepository.findByUserIdWithUpgrades(userId);
      const stats = await this.calculateCollectionStats(userId, ships);

      // Sort ships
      const sortedShips = this.sortShips(ships, sortBy, sortOrder);

      // Paginate
      const totalPages = Math.ceil(sortedShips.length / limit);
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedShips = sortedShips.slice(startIndex, endIndex);

      return {
        ships: paginatedShips,
        stats,
        pagination: {
          currentPage: page,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      };
    } catch (error) {
      logger.error('Error getting user collection', { error, userId });
      throw new Error('Failed to retrieve ship collection');
    }
  }

  /**
   * Get collection statistics
   */
  async getCollectionStats(userId: string): Promise<CollectionStats> {
    try {
      const ships = await this.shipRepository.findByUserIdWithUpgrades(userId);
      return this.calculateCollectionStats(userId, ships);
    } catch (error) {
      logger.error('Error getting collection stats', { error, userId });
      throw new Error('Failed to calculate collection statistics');
    }
  }

  /**
   * Check if user owns a specific ship type
   */
  async ownsShipType(userId: string, shipType: string): Promise<boolean> {
    try {
      const ships = await this.shipRepository.findByUserId(userId);
      return ships.some(ship => ship.type.toLowerCase() === shipType.toLowerCase());
    } catch (error) {
      logger.error('Error checking ship ownership', { error, userId, shipType });
      return false;
    }
  }

  /**
   * Get ships by type
   */
  async getShipsByType(userId: string, shipType: string): Promise<ShipWithUpgrades[]> {
    try {
      const ships = await this.shipRepository.findByUserIdWithUpgrades(userId);
      return ships.filter(ship => ship.type.toLowerCase() === shipType.toLowerCase());
    } catch (error) {
      logger.error('Error getting ships by type', { error, userId, shipType });
      return [];
    }
  }

  /**
   * Get ship rarity ranking
   */
  getShipRarityRanking(): Record<string, number> {
    // Lower number = rarer
    return {
      'scout': 1,
      'fighter': 2,
      'freighter': 3,
      'explorer': 4,
      'battlecruiser': 5,
      'flagship': 6
    };
  }

  /**
   * Calculate ship value based on type, level, and upgrades
   */
  calculateShipValue(ship: ShipWithUpgrades): number {
    const baseValues: Record<string, number> = {
      'SCOUT': 1000,
      'FIGHTER': 2500,
      'FREIGHTER': 5000,
      'EXPLORER': 7500,
      'BATTLECRUISER': 15000,
      'FLAGSHIP': 50000
    };

    const baseValue = baseValues[ship.type] || 1000;
    const levelMultiplier = 1 + (ship.level - 1) * 0.1;
    const upgradeBonus = ship.upgrades.reduce((total, upgrade) => total + upgrade.bonus * 100, 0);

    return Math.floor((baseValue * levelMultiplier) + upgradeBonus);
  }

  private sortShips(
    ships: ShipWithUpgrades[],
    sortBy: string,
    sortOrder: 'asc' | 'desc'
  ): ShipWithUpgrades[] {
    return ships.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'type':
          aValue = a.type;
          bValue = b.type;
          break;
        case 'level':
          aValue = a.level;
          bValue = b.level;
          break;
        case 'createdAt':
          aValue = new Date(a.createdAt).getTime();
          bValue = new Date(b.createdAt).getTime();
          break;
        default:
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
      }

      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : aValue < bValue ? -1 : 0;
      } else {
        return aValue < bValue ? 1 : aValue > bValue ? -1 : 0;
      }
    });
  }

  private async calculateCollectionStats(userId: string, ships: ShipWithUpgrades[]): Promise<CollectionStats> {
    const totalShips = ships.length;
    const uniqueTypes = new Set(ships.map(ship => ship.type)).size;
    const totalValue = ships.reduce((sum, ship) => sum + this.calculateShipValue(ship), 0);

    // Find rarest ship
    const rarityRanking = this.getShipRarityRanking();
    let rarestShip: Ship | undefined;
    let lowestRarity = Infinity;

    for (const ship of ships) {
      const rarity = rarityRanking[ship.type.toLowerCase()] || 999;
      if (rarity < lowestRarity) {
        lowestRarity = rarity;
        rarestShip = ship;
      }
    }

    // Find newest ship
    const newestShip = ships.reduce((newest, ship) =>
      new Date(ship.createdAt) > new Date(newest.createdAt) ? ship : newest
    );

    return {
      totalShips,
      uniqueTypes,
      totalValue,
      ...(rarestShip && { rarestShip }),
      ...(newestShip && { newestShip })
    };
  }
}