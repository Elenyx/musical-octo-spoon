import { logger } from '../../utils/logger';
import { GAME_CONSTANTS } from '../../utils/constants';
import { prisma } from '../../database/client';

/**
 * Shop Restock Scheduler
 * Handles periodic restocking of NPC shop inventories
 */
export class ShopRestockScheduler {
  private intervalId: NodeJS.Timeout | null = null;
  private readonly RESTOCK_INTERVAL = 1800000; // 30 minutes

  constructor() {
    logger.info('🏪 Shop restock scheduler initialized');
  }

  /**
   * Start the shop restock scheduler
   */
  public start(): void {
    this.intervalId = setInterval(this.executeRestock.bind(this), this.RESTOCK_INTERVAL);
    logger.info('🏪 Shop restock scheduler started');
  }

  /**
   * Stop the shop restock scheduler
   */
  public stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    logger.info('🏪 Shop restock scheduler stopped');
  }

  /**
   * Execute shop restocking operations
   */
  private async executeRestock(): Promise<void> {
    try {
      logger.info('🏪 Executing shop restock...');

      await prisma.$transaction(async (tx) => {
        // Get all shop inventories that need restocking
        // Note: This assumes NPC shops are identified differently
        // For now, we'll check for items with low quantity
        const shopsToRestock = await tx.inventoryItem.findMany({
          where: {
            quantity: { lt: 5 }, // Restock when quantity is low
          },
          include: {
            // Note: This would need adjustment based on actual shop structure
            // For now, we'll work with the existing inventory system
          },
        });

        if (shopsToRestock.length === 0) {
          logger.debug('No shops need restocking');
          return;
        }

        // Group items by shop/location (this is a simplified approach)
        const shopGroups = this.groupItemsByShop(shopsToRestock);

        // Restock each shop
        for (const [shopId, items] of shopGroups.entries()) {
          await this.restockShop(tx, shopId, items);
        }

        logger.info(`🏪 Restocked ${shopGroups.size} shops with fresh inventory`);
      }, { timeout: 10000 }); // Increase timeout to 10 seconds

      logger.info('🏪 Shop restock completed');
    } catch (error) {
      logger.error('❌ Error during shop restock:', error);
    }
  }

  /**
   * Group inventory items by shop
   */
  private groupItemsByShop(items: any[]): Map<string, any[]> {
    const shopGroups = new Map<string, any[]>();

    for (const item of items) {
      // Use item metadata or a shop identifier
      // For now, we'll use a simple grouping based on item type
      const shopId = this.getShopIdForItem(item);

      if (!shopGroups.has(shopId)) {
        shopGroups.set(shopId, []);
      }
      shopGroups.get(shopId)!.push(item);
    }

    return shopGroups;
  }

  /**
   * Get shop ID for an item (simplified logic)
   */
  private getShopIdForItem(item: any): string {
    // This would be based on actual shop structure
    // For now, group by item type
    return `shop_${item.type}`;
  }

  /**
   * Restock a specific shop
   */
  private async restockShop(tx: any, shopId: string, currentItems: any[]): Promise<void> {
    const shopConfig = this.getShopConfiguration(shopId);

    // Remove old/low stock items
    await this.removeOldStock(tx, currentItems);

    // Generate new inventory based on shop type
    const newItems = this.generateShopInventory(shopConfig);

    // Add new items to inventory
    // Use a configured SYSTEM_USER_ID for NPC shop items to satisfy foreign key constraints.
    const systemDiscordId = process.env.SYSTEM_USER_ID || 'system';

    // Ensure system user exists and get its ID
    const systemUser = await tx.user.upsert({
      where: { discordId: systemDiscordId },
      update: {},
      create: {
        discordId: systemDiscordId,
        username: 'System NPC Shop',
        level: 1,
        experience: 0,
        credits: 0,
        energy: 100,
        maxEnergy: 100,
        fuel: 100,
        maxFuel: 100,
        factionStandings: {},
        lastActive: new Date(),
        lastEnergyRegen: new Date(),
      },
    });

    for (const item of newItems) {
      await tx.inventoryItem.upsert({
        where: {
          id: `${shopId}_${item.itemId}`,
        },
        update: {
          quantity: {
            increment: item.quantity,
          },
        },
        create: {
          userId: systemUser.id, // NPC/shop items use a system user placeholder
          itemId: item.itemId,
          name: item.name,
          type: item.type,
          quantity: item.quantity,
          quality: item.quality,
          acquiredAt: new Date(),
          metadata: {
            shopId,
            restockedAt: new Date(),
          },
        },
      });
    }

    logger.debug(`🏪 Restocked shop ${shopId} with ${newItems.length} items`);
  }

  /**
   * Remove old or low-stock items from shop
   */
  private async removeOldStock(tx: any, items: any[]): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setHours(cutoffDate.getHours() - 24); // Remove items older than 24 hours

    const itemsToRemove = items.filter(item =>
      item.quantity <= 0 ||
      (item.acquiredAt && item.acquiredAt < cutoffDate)
    );

    if (itemsToRemove.length > 0) {
      await tx.inventoryItem.deleteMany({
        where: {
          id: {
            in: itemsToRemove.map(item => item.id),
          },
        },
      });

      logger.debug(`🗑️ Removed ${itemsToRemove.length} old items from shop inventory`);
    }
  }

  /**
   * Get shop configuration
   */
  private getShopConfiguration(shopId: string): ShopConfig {
    // This would be loaded from a configuration file or database
    const shopConfigs: Record<string, ShopConfig> = {
      'shop_RESOURCE': {
        type: 'RESOURCE',
        maxItems: 20,
        itemTypes: ['RESOURCE'],
        qualityWeights: { COMMON: 0.7, UNCOMMON: 0.2, RARE: 0.1 },
        priceMultiplier: 1.0,
      },
      'shop_WEAPON': {
        type: 'WEAPON',
        maxItems: 15,
        itemTypes: ['WEAPON', 'ARMOR'],
        qualityWeights: { COMMON: 0.5, UNCOMMON: 0.3, RARE: 0.15, EPIC: 0.05 },
        priceMultiplier: 1.2,
      },
      'shop_TOOL': {
        type: 'TOOL',
        maxItems: 10,
        itemTypes: ['TOOL', 'CONSUMABLE'],
        qualityWeights: { COMMON: 0.6, UNCOMMON: 0.3, RARE: 0.1 },
        priceMultiplier: 0.9,
      },
    };

    return shopConfigs[shopId] || shopConfigs['shop_RESOURCE']!;
  }

  /**
   * Generate inventory for a shop
   */
  private generateShopInventory(config: ShopConfig): ShopItem[] {
    const items: ShopItem[] = [];
    const itemCount = Math.floor(Math.random() * config.maxItems) + 5; // 5 to maxItems

    for (let i = 0; i < itemCount; i++) {
      const itemType = config.itemTypes[Math.floor(Math.random() * config.itemTypes.length)]!;
      const quality = this.selectQuality(config.qualityWeights);
      const quantity = this.generateQuantity(itemType);
      const basePrice = this.getBasePrice(itemType, quality);

      items.push({
        itemId: `${itemType}_${quality}_${i}`,
        name: this.generateItemName(itemType, quality),
        type: itemType as any,
        quality: quality as any,
        quantity,
        basePrice,
      });
    }

    return items;
  }

  /**
   * Select item quality based on weights
   */
  private selectQuality(weights: Record<string, number>): string {
    const rand = Math.random();
    let cumulative = 0;

    for (const [quality, weight] of Object.entries(weights)) {
      cumulative += weight;
      if (rand <= cumulative) {
        return quality;
      }
    }

    return 'COMMON'; // Fallback
  }

  /**
   * Generate quantity for an item type
   */
  private generateQuantity(itemType: string): number {
    const baseQuantities = {
      RESOURCE: { min: 10, max: 100 },
      WEAPON: { min: 1, max: 5 },
      ARMOR: { min: 1, max: 3 },
      TOOL: { min: 1, max: 10 },
      CONSUMABLE: { min: 5, max: 50 },
    };

    const config = baseQuantities[itemType as keyof typeof baseQuantities] || baseQuantities.RESOURCE;
    return Math.floor(Math.random() * (config.max - config.min + 1)) + config.min;
  }

  /**
   * Get base price for an item
   */
  private getBasePrice(itemType: string, quality: string): number {
    const basePrices = {
      RESOURCE: 10,
      WEAPON: 100,
      ARMOR: 80,
      TOOL: 50,
      CONSUMABLE: 20,
    };

    const qualityMultipliers = {
      COMMON: 1.0,
      UNCOMMON: 1.5,
      RARE: 3.0,
      EPIC: 7.0,
      LEGENDARY: 15.0,
    };

    const basePrice = basePrices[itemType as keyof typeof basePrices] || 10;
    const multiplier = qualityMultipliers[quality as keyof typeof qualityMultipliers] || 1.0;

    return Math.floor(basePrice * multiplier);
  }

  /**
   * Generate a random item name
   */
  private generateItemName(itemType: string, quality: string): string {
    const prefixes = {
      COMMON: ['Basic', 'Simple', 'Standard'],
      UNCOMMON: ['Improved', 'Enhanced', 'Quality'],
      RARE: ['Superior', 'Premium', 'Elite'],
      EPIC: ['Legendary', 'Masterwork', 'Exquisite'],
      LEGENDARY: ['Mythical', 'Divine', 'Transcendent'],
    };

    const typeNames = {
      RESOURCE: ['Ore', 'Crystal', 'Metal', 'Fuel', 'Gas'],
      WEAPON: ['Blaster', 'Laser', 'Plasma Gun', 'Railgun', 'Cannon'],
      ARMOR: ['Shield', 'Armor Plate', 'Helmet', 'Chest Piece', 'Boots'],
      TOOL: ['Scanner', 'Drill', 'Welder', 'Analyzer', 'Extractor'],
      CONSUMABLE: ['Energy Cell', 'Medkit', 'Repair Kit', 'Fuel Canister', 'Ammo Pack'],
    };

    const prefix = prefixes[quality as keyof typeof prefixes]?.[0] || 'Basic';
    const typeName = typeNames[itemType as keyof typeof typeNames]?.[0] || 'Item';

    return `${prefix} ${typeName}`;
  }
}

/**
 * Shop configuration interface
 */
interface ShopConfig {
  type: string;
  maxItems: number;
  itemTypes: string[];
  qualityWeights: Record<string, number>;
  priceMultiplier: number;
}

/**
 * Shop item interface
 */
interface ShopItem {
  itemId: string;
  name: string;
  type: string;
  quality: string;
  quantity: number;
  basePrice: number;
}

// Export singleton instance
export const shopRestockScheduler = new ShopRestockScheduler();