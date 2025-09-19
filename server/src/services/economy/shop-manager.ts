// Shop manager service
// Handles NPC shop operations with fixed pricing and restocking

import { logger } from '../../utils/logger';
import { CONFIG } from '../../utils/config';

export interface ShopItem {
  id: string;
  name: string;
  type: 'resource' | 'consumable' | 'tool' | 'ship_part';
  basePrice: number;
  stock: number;
  maxStock: number;
  restockRate: number; // items per restock cycle
  lastRestocked: Date;
  category: string;
  description: string;
}

export interface ShopItemWithPricing extends ShopItem {
  buyPrice: number;
  sellPrice: number;
}

export interface Shop {
  id: string;
  name: string;
  type: 'general' | 'mining' | 'trading' | 'military' | 'fuel';
  location: string;
  items: ShopItem[];
  markup: number; // percentage above base price
  markdown: number; // percentage below base price for buying
  isOpen: boolean;
  restockInterval: number; // minutes
  lastRestocked: Date;
}

export interface ShopTransaction {
  userId: string;
  itemId: string;
  quantity: number;
  totalPrice: number;
  transactionType: 'buy' | 'sell';
  timestamp: Date;
}

export class ShopManager {
  private shops: Map<string, Shop> = new Map();
  private readonly RESTOCK_CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes

  constructor() {
    this.initializeShops();
    this.startRestockTimer();
  }

  /**
   * Initialize default shops
   */
  private initializeShops(): void {
    const defaultShops: Shop[] = [
      {
        id: 'general_store',
        name: 'Nexium General Store',
        type: 'general',
        location: 'Nexium Station',
        markup: 1.1, // 10% markup
        markdown: 0.8, // 20% below base price for buying
        isOpen: true,
        restockInterval: 60, // 1 hour
        lastRestocked: new Date(),
        items: [
          {
            id: 'fuel_cell',
            name: 'Fuel Cell',
            type: 'consumable',
            basePrice: 50,
            stock: 100,
            maxStock: 100,
            restockRate: 20,
            lastRestocked: new Date(),
            category: 'Fuel',
            description: 'Restores 25 fuel to your ship'
          },
          {
            id: 'repair_kit',
            name: 'Repair Kit',
            type: 'tool',
            basePrice: 75,
            stock: 50,
            maxStock: 50,
            restockRate: 10,
            lastRestocked: new Date(),
            category: 'Maintenance',
            description: 'Repairs 50 hull points'
          },
          {
            id: 'iron_ore',
            name: 'Iron Ore',
            type: 'resource',
            basePrice: 25,
            stock: 200,
            maxStock: 200,
            restockRate: 50,
            lastRestocked: new Date(),
            category: 'Resources',
            description: 'Basic crafting material'
          }
        ]
      },
      {
        id: 'mining_outpost',
        name: 'Mining Outpost Shop',
        type: 'mining',
        location: 'Asteroid Belt Alpha',
        markup: 1.15, // 15% markup
        markdown: 0.85,
        isOpen: true,
        restockInterval: 30, // 30 minutes
        lastRestocked: new Date(),
        items: [
          {
            id: 'mining_laser',
            name: 'Mining Laser',
            type: 'tool',
            basePrice: 200,
            stock: 10,
            maxStock: 10,
            restockRate: 2,
            lastRestocked: new Date(),
            category: 'Equipment',
            description: 'Increases mining efficiency by 50%'
          },
          {
            id: 'titanium_ore',
            name: 'Titanium Ore',
            type: 'resource',
            basePrice: 100,
            stock: 50,
            maxStock: 50,
            restockRate: 10,
            lastRestocked: new Date(),
            category: 'Resources',
            description: 'High-quality crafting material'
          }
        ]
      }
    ];

    defaultShops.forEach(shop => this.shops.set(shop.id, shop));
  }

  /**
   * Get all available shops
   */
  getShops(): Shop[] {
    return Array.from(this.shops.values());
  }

  /**
   * Get a specific shop by ID
   */
  getShop(shopId: string): Shop | null {
    return this.shops.get(shopId) || null;
  }

  /**
   * Get shop items with current pricing
   */
  getShopItems(shopId: string): ShopItemWithPricing[] | null {
    const shop = this.getShop(shopId);
    if (!shop) return null;

    return shop.items.map(item => ({
      ...item,
      // Calculate current buy/sell prices based on shop markup/markdown
      buyPrice: Math.round(item.basePrice * shop.markup),
      sellPrice: Math.round(item.basePrice * shop.markdown)
    })) as ShopItemWithPricing[];
  }

  /**
   * Calculate price for buying from shop
   */
  getBuyPrice(shopId: string, itemId: string): number | null {
    const shop = this.getShop(shopId);
    if (!shop) return null;

    const item = shop.items.find(i => i.id === itemId);
    if (!item) return null;

    return Math.round(item.basePrice * shop.markup);
  }

  /**
   * Calculate price for selling to shop
   */
  getSellPrice(shopId: string, itemId: string): number | null {
    const shop = this.getShop(shopId);
    if (!shop) return null;

    const item = shop.items.find(i => i.id === itemId);
    if (!item) return null;

    return Math.round(item.basePrice * shop.markdown);
  }

  /**
   * Check if item is available in shop
   */
  isItemAvailable(shopId: string, itemId: string, quantity: number = 1): boolean {
    const shop = this.getShop(shopId);
    if (!shop || !shop.isOpen) return false;

    const item = shop.items.find(i => i.id === itemId);
    if (!item) return false;

    return item.stock >= quantity;
  }

  /**
   * Process a shop purchase
   */
  async processPurchase(shopId: string, transaction: ShopTransaction): Promise<boolean> {
    try {
      const shop = this.getShop(shopId);
      if (!shop || !shop.isOpen) {
        throw new Error('Shop is not available');
      }

      const item = shop.items.find(i => i.id === transaction.itemId);
      if (!item) {
        throw new Error('Item not found in shop');
      }

      if (item.stock < transaction.quantity) {
        throw new Error('Insufficient stock');
      }

      // Calculate expected price
      const expectedPrice = Math.round(item.basePrice * shop.markup * transaction.quantity);
      if (transaction.totalPrice !== expectedPrice) {
        throw new Error('Price mismatch');
      }

      // In a full implementation, this would:
      // 1. Check user's credits
      // 2. Deduct credits from user
      // 3. Add item to user's inventory
      // 4. Update shop stock

      // For now, just update stock
      item.stock -= transaction.quantity;

      logger.info('Shop purchase completed', {
        shopId,
        userId: transaction.userId,
        itemId: transaction.itemId,
        quantity: transaction.quantity,
        totalPrice: transaction.totalPrice
      });

      return true;

    } catch (error) {
      logger.error('Failed to process shop purchase', { error, shopId, transaction });
      return false;
    }
  }

  /**
   * Process a shop sale
   */
  async processSale(shopId: string, transaction: ShopTransaction): Promise<boolean> {
    try {
      const shop = this.getShop(shopId);
      if (!shop || !shop.isOpen) {
        throw new Error('Shop is not available');
      }

      const item = shop.items.find(i => i.id === transaction.itemId);
      if (!item) {
        throw new Error('Shop does not accept this item');
      }

      // Calculate expected price
      const expectedPrice = Math.round(item.basePrice * shop.markdown * transaction.quantity);
      if (transaction.totalPrice !== expectedPrice) {
        throw new Error('Price mismatch');
      }

      // In a full implementation, this would:
      // 1. Check user's inventory
      // 2. Remove item from user's inventory
      // 3. Add credits to user
      // 4. Update shop stock (if applicable)

      // For now, just update stock if not at max
      if (item.stock < item.maxStock) {
        item.stock = Math.min(item.stock + transaction.quantity, item.maxStock);
      }

      logger.info('Shop sale completed', {
        shopId,
        userId: transaction.userId,
        itemId: transaction.itemId,
        quantity: transaction.quantity,
        totalPrice: transaction.totalPrice
      });

      return true;

    } catch (error) {
      logger.error('Failed to process shop sale', { error, shopId, transaction });
      return false;
    }
  }

  /**
   * Restock shops periodically
   */
  private restockShops(): void {
    const now = new Date();

    for (const shop of this.shops.values()) {
      const timeSinceRestock = now.getTime() - shop.lastRestocked.getTime();
      const restockIntervalMs = shop.restockInterval * 60 * 1000;

      if (timeSinceRestock >= restockIntervalMs) {
        shop.items.forEach(item => {
          if (item.stock < item.maxStock) {
            item.stock = Math.min(item.stock + item.restockRate, item.maxStock);
            item.lastRestocked = now;
          }
        });

        shop.lastRestocked = now;

        logger.info('Shop restocked', {
          shopId: shop.id,
          itemsRestocked: shop.items.filter(i => i.lastRestocked.getTime() === now.getTime()).length
        });
      }
    }
  }

  /**
   * Start the automatic restock timer
   */
  private startRestockTimer(): void {
    setInterval(() => {
      this.restockShops();
    }, this.RESTOCK_CHECK_INTERVAL);
  }

  /**
   * Get shop statistics
   */
  getShopStats(shopId: string): any {
    const shop = this.getShop(shopId);
    if (!shop) return null;

    return {
      totalItems: shop.items.length,
      totalStock: shop.items.reduce((sum, item) => sum + item.stock, 0),
      totalValue: shop.items.reduce((sum, item) => sum + (item.basePrice * item.stock), 0),
      lastRestocked: shop.lastRestocked
    };
  }
}