// Ship customization engine service
// Simplified to use pre-hosted images on ImageKit.io

import { Ship } from '../../types/database-types';
import { logger } from '../../utils/logger';

export interface CustomizationOptions {
  shipType?: string;
}

export interface CustomizationResult {
  success: boolean;
  imageUrl?: string;
  error?: string;
}

export class CustomizationEngine {
  // ImageKit.io base URL for ship images
  private readonly imageKitBaseUrl = 'https://ik.imagekit.io/your-imagekit-id/ships';

  /**
   * Get ship image URL based on ship type
   */
  async generateShipImage(ship: Ship, options: CustomizationOptions = {}): Promise<CustomizationResult> {
    try {
      const shipType = options.shipType || ship.type.toLowerCase();
      const imageUrl = this.getShipImageUrl(shipType);

      if (!imageUrl) {
        return {
          success: false,
          error: `No image available for ship type: ${shipType}`
        };
      }

      logger.info('Ship image retrieved', { shipId: ship.id, shipType, imageUrl });

      return {
        success: true,
        imageUrl
      };
    } catch (error) {
      logger.error('Error retrieving ship image', { error, shipId: ship.id });
      return {
        success: false,
        error: 'Failed to retrieve ship image'
      };
    }
  }

  /**
   * Get available ship types
   */
  getAvailableShipTypes(): string[] {
    return ['scout', 'fighter', 'freighter', 'explorer', 'battlecruiser', 'flagship'];
  }

  /**
   * Get ship image URL from ImageKit
   */
  public getShipImageUrl(shipType: string): string | null {
    const imageMap: Record<string, string> = {
      'scout': `${this.imageKitBaseUrl}/scout.png`,
      'fighter': `${this.imageKitBaseUrl}/fighter.png`,
      'freighter': `${this.imageKitBaseUrl}/freighter.png`,
      'explorer': `${this.imageKitBaseUrl}/explorer.png`,
      'battlecruiser': `${this.imageKitBaseUrl}/battlecruiser.png`,
      'flagship': `${this.imageKitBaseUrl}/flagship.png`,
      // Uppercase versions for backward compatibility
      'SCOUT': `${this.imageKitBaseUrl}/scout.png`,
      'FIGHTER': `${this.imageKitBaseUrl}/fighter.png`,
      'FREIGHTER': `${this.imageKitBaseUrl}/freighter.png`,
      'EXPLORER': `${this.imageKitBaseUrl}/explorer.png`,
      'BATTLECRUISER': `${this.imageKitBaseUrl}/battlecruiser.png`,
      'FLAGSHIP': `${this.imageKitBaseUrl}/flagship.png`
    };

    return imageMap[shipType] || imageMap['scout'] || null;
  }

  /**
   * Validate ship type
   */
  validateShipType(shipType: string): boolean {
    return this.getAvailableShipTypes().includes(shipType.toLowerCase());
  }
}