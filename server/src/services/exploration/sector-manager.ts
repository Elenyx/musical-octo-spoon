// Sector manager service
// Manages sector operations, state, and interactions

import { logger } from '../../utils/logger';
import { Sector, User, Ship } from '../../types/game-types';
import { UniverseGenerator } from './universe-generator';

export class SectorManager {
  private static sectorCache = new Map<string, Sector>();

  /**
   * Get a sector by coordinates
   */
  static async getSectorByCoordinates(x: number, y: number, z: number): Promise<Sector | null> {
    const sectorId = `sector_${x}_${y}_${z}`;

    // Check cache first
    if (this.sectorCache.has(sectorId)) {
      return this.sectorCache.get(sectorId)!;
    }

    // Generate new sector if not found
    try {
      const config = {
        name: 'Generated Galaxy',
        size: 'medium' as const,
        density: 'normal' as const,
        age: 'mature' as const,
        technologyLevel: 'spacefaring' as const
      };

      const sector = await UniverseGenerator.generateSectorAtCoordinates(config, x, y, z);
      this.sectorCache.set(sectorId, sector);
      return sector;
    } catch (error) {
      logger.error('Failed to get sector by coordinates', { error, x, y, z });
      return null;
    }
  }

  /**
   * Get a sector by ID
   */
  static async getSectorById(sectorId: string): Promise<Sector | null> {
    // Check cache first
    if (this.sectorCache.has(sectorId)) {
      return this.sectorCache.get(sectorId)!;
    }

    // For now, return null as we don't have database persistence
    // In a full implementation, this would query the database
    logger.warn('Sector not found in cache', { sectorId });
    return null;
  }

  /**
   * Update sector visit count
   */
  static async updateSectorVisit(sectorId: string, userId: string): Promise<void> {
    const sector = this.sectorCache.get(sectorId);
    if (!sector) {
      logger.warn('Attempted to update visit count for unknown sector', { sectorId, userId });
      return;
    }

    sector.visitCount++;
    sector.lastVisited = new Date();

    // In a full implementation, this would update the database
    logger.info('Updated sector visit count', { sectorId, userId, visitCount: sector.visitCount });
  }

  /**
   * Discover a sector for a user
   */
  static async discoverSector(sectorId: string, userId: string): Promise<void> {
    const sector = this.sectorCache.get(sectorId);
    if (!sector) {
      logger.warn('Attempted to discover unknown sector', { sectorId, userId });
      return;
    }

    if (!sector.discoveredBy) {
      sector.discoveredBy = userId;
      sector.discoveredAt = new Date();

      logger.info('Sector discovered', { sectorId, userId, sectorName: sector.name });
    }
  }

  /**
   * Get nearby sectors within a radius
   */
  static async getNearbySectors(centerX: number, centerY: number, centerZ: number, radius: number = 10): Promise<Sector[]> {
    const sectors: Sector[] = [];

    // Generate sectors in a cube around the center
    for (let x = centerX - radius; x <= centerX + radius; x++) {
      for (let y = centerY - radius; y <= centerY + radius; y++) {
        for (let z = centerZ - radius; z <= centerZ + radius; z++) {
          // Skip the exact center if radius > 0
          if (radius > 0 && x === centerX && y === centerY && z === centerZ) {
            continue;
          }

          const sector = await this.getSectorByCoordinates(x, y, z);
          if (sector) {
            sectors.push(sector);
          }
        }
      }
    }

    return sectors;
  }

  /**
   * Check if a sector is safe for travel
   */
  static isSectorSafe(sector: Sector, ship: Ship): Promise<boolean> {
    // Basic safety check based on danger level and ship capabilities
    const dangerThreshold = ship.level * 2;
    return Promise.resolve(sector.dangerLevel <= dangerThreshold);
  }

  /**
   * Calculate travel time between sectors
   */
  static calculateTravelTime(fromSector: Sector, toSector: Sector, ship: Ship): number {
    const distance = this.calculateDistance(fromSector.coordinates, toSector.coordinates);

    // Base travel time (in minutes)
    const baseTime = distance * 10;

    // Ship speed modifier (higher level ships are faster)
    const speedModifier = 1 / (1 + ship.level * 0.1);

    // Danger modifier (dangerous sectors take longer to navigate)
    const dangerModifier = 1 + (toSector.dangerLevel * 0.1);

    return Math.round(baseTime * speedModifier * dangerModifier);
  }

  /**
   * Calculate distance between two coordinate points
   */
  private static calculateDistance(coord1: { x: number; y: number; z: number }, coord2: { x: number; y: number; z: number }): number {
    const dx = coord1.x - coord2.x;
    const dy = coord1.y - coord2.y;
    const dz = coord1.z - coord2.z;

    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * Generate a sector at specific coordinates
   */
  private static async generateSectorAtCoordinates(x: number, y: number, z: number): Promise<Sector> {
    // Create a temporary config for sector generation
    const config = {
      name: 'Generated Galaxy',
      size: 'medium' as const,
      density: 'normal' as const,
      age: 'mature' as const,
      technologyLevel: 'spacefaring' as const
    };

    // Generate a sector (this is a simplified approach)
    // In a full implementation, you'd want more sophisticated coordinate-based generation
    const sector = await UniverseGenerator.generateSectorAtCoordinates(config, x, y, z);

    return sector;
  }

  /**
   * Clear sector cache (useful for memory management)
   */
  static clearCache(): void {
    this.sectorCache.clear();
    logger.info('Sector cache cleared');
  }

  /**
   * Get cache statistics
   */
  static getCacheStats(): { size: number; sectors: string[] } {
    return {
      size: this.sectorCache.size,
      sectors: Array.from(this.sectorCache.keys())
    };
  }
}