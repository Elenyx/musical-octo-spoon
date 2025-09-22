import { logger } from '../../utils/logger';
import { GAME_CONSTANTS } from '../../utils/constants';
import { prisma } from '../../database/client';

/**
 * Trade Processor
 * Handles asynchronous trade execution and settlement
 */
export class TradeProcessor {
  private processingQueue: TradeRequest[] = [];
  private isProcessing = false;
  private readonly MAX_CONCURRENT_TRADES = 5;

  constructor() {
    logger.info('💰 Trade processor initialized');
  }

  /**
   * Queue a trade for processing
   */
  public async queueTrade(tradeRequest: TradeRequest): Promise<string> {
    const tradeId = `trade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    this.processingQueue.push({
      ...tradeRequest,
      id: tradeId,
      status: 'queued',
      queuedAt: new Date(),
    });

    logger.info(`💰 Queued trade ${tradeId} for processing`);

    // Start processing if not already running
    if (!this.isProcessing) {
      this.processQueue();
    }

    return tradeId;
  }

  /**
   * Process the trade queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.processingQueue.length === 0) {
      return;
    }

    this.isProcessing = true;

    try {
      // Process trades in batches
      while (this.processingQueue.length > 0) {
        const batch = this.processingQueue.splice(0, this.MAX_CONCURRENT_TRADES);

        await Promise.allSettled(
          batch.map(trade => this.processTrade(trade))
        );

        // Small delay between batches to prevent overwhelming the database
        await this.delay(100);
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Process a single trade
   */
  private async processTrade(trade: TradeRequest): Promise<void> {
    try {
      logger.debug(`💰 Processing trade ${trade.id}`);

      // Update trade status to processing
      trade.status = 'processing';

      await prisma.$transaction(async (tx) => {
        // Validate trade requirements
        const validation = await this.validateTrade(tx, trade);
        if (!validation.valid) {
          throw new Error(`Trade validation failed: ${validation.reason}`);
        }

        // Execute the trade
        await this.executeTrade(tx, trade);

        // Apply tax if applicable
        await this.applyTradeTax(tx, trade);

        // Log the trade
        await this.logTrade(tx, trade);

        // Update trade status
        trade.status = 'completed';
        trade.completedAt = new Date();

        logger.info(`✅ Trade ${trade.id} completed successfully`);
      });

    } catch (error) {
      trade.status = 'failed';
      trade.error = error instanceof Error ? error.message : 'Unknown error';
      trade.completedAt = new Date();

      logger.error(`❌ Trade ${trade.id} failed:`, error);

      // Could implement retry logic here for certain types of failures
    }
  }

  /**
   * Validate trade requirements
   */
  private async validateTrade(tx: any, trade: TradeRequest): Promise<ValidationResult> {
    // Check if buyer has sufficient credits
    const buyer = await tx.user.findUnique({
      where: { id: trade.buyerId },
      select: { id: true, credits: true },
    });

    if (!buyer) {
      return { valid: false, reason: 'Buyer not found' };
    }

    const totalCost = trade.pricePerUnit * trade.quantity;
    if (buyer.credits < totalCost) {
      return { valid: false, reason: 'Insufficient credits' };
    }

    // Check if seller has the item in sufficient quantity
    const sellerInventory = await tx.inventoryItem.findFirst({
      where: {
        userId: trade.sellerId,
        itemId: trade.itemId,
        quantity: { gte: trade.quantity },
      },
    });

    if (!sellerInventory) {
      return { valid: false, reason: 'Seller does not have sufficient quantity' };
    }

    // Check if market listing is still active (if it's a market trade)
    if (trade.listingId) {
      const listing = await tx.marketListing.findUnique({
        where: { id: trade.listingId },
      });

      if (!listing || !listing.isActive) {
        return { valid: false, reason: 'Market listing is no longer active' };
      }

      if (listing.quantity < trade.quantity) {
        return { valid: false, reason: 'Insufficient quantity in listing' };
      }
    }

    return { valid: true };
  }

  /**
   * Execute the trade
   */
  private async executeTrade(tx: any, trade: TradeRequest): Promise<void> {
    const totalCost = trade.pricePerUnit * trade.quantity;

    // Transfer credits from buyer to seller
    await tx.user.update({
      where: { id: trade.buyerId },
      data: {
        credits: {
          decrement: totalCost,
        },
      },
    });

    await tx.user.update({
      where: { id: trade.sellerId },
      data: {
        credits: {
          increment: totalCost * (1 - GAME_CONSTANTS.MARKET_TAX_RATE),
        },
      },
    });

    // Transfer items from seller to buyer
    // First, check if buyer already has this item
    const existingItem = await tx.inventoryItem.findFirst({
      where: {
        userId: trade.buyerId,
        itemId: trade.itemId,
      },
    });

    if (existingItem) {
      // Update existing item quantity
      await tx.inventoryItem.update({
        where: { id: existingItem.id },
        data: {
          quantity: {
            increment: trade.quantity,
          },
        },
      });
    } else {
      // Create new inventory item for buyer
      await tx.inventoryItem.create({
        data: {
          userId: trade.buyerId,
          itemId: trade.itemId,
          name: trade.itemName,
          type: trade.itemType,
          quantity: trade.quantity,
          quality: trade.itemQuality,
          acquiredAt: new Date(),
        },
      });
    }

    // Remove items from seller's inventory
    await tx.inventoryItem.updateMany({
      where: {
        userId: trade.sellerId,
        itemId: trade.itemId,
      },
      data: {
        quantity: {
          decrement: trade.quantity,
        },
      },
    });

    // Clean up empty inventory items
    await tx.inventoryItem.deleteMany({
      where: {
        userId: trade.sellerId,
        quantity: { lte: 0 },
      },
    });

    // Update market listing if applicable
    if (trade.listingId) {
      const remainingQuantity = await tx.marketListing.findUnique({
        where: { id: trade.listingId },
        select: { quantity: true },
      });

      if (remainingQuantity && remainingQuantity.quantity <= trade.quantity) {
        // Remove listing if fully sold
        await tx.marketListing.update({
          where: { id: trade.listingId },
          data: { isActive: false },
        });
      } else {
        // Update remaining quantity
        await tx.marketListing.update({
          where: { id: trade.listingId },
          data: {
            quantity: {
              decrement: trade.quantity,
            },
          },
        });
      }
    }
  }

  /**
   * Apply trade tax to the system/guild
   */
  private async applyTradeTax(tx: any, trade: TradeRequest): Promise<void> {
    const taxAmount = trade.pricePerUnit * trade.quantity * GAME_CONSTANTS.MARKET_TAX_RATE;

    if (taxAmount > 0) {
      // This could go to a system treasury or guild treasury
      // For now, we'll log it
      logger.debug(`💸 Collected ${taxAmount} credits in trade tax`);
    }
  }

  /**
   * Log the trade for analytics
   */
  private async logTrade(tx: any, trade: TradeRequest): Promise<void> {
    await tx.activityLog.create({
      data: {
        userId: trade.buyerId,
        type: 'TRADING',
        description: `Purchased ${trade.quantity}x ${trade.itemName} from market`,
        metadata: {
          tradeId: trade.id,
          sellerId: trade.sellerId,
          itemId: trade.itemId,
          quantity: trade.quantity,
          totalCost: trade.pricePerUnit * trade.quantity,
          tax: GAME_CONSTANTS.MARKET_TAX_RATE,
        },
      },
    });

    // Also log for seller
    await tx.activityLog.create({
      data: {
        userId: trade.sellerId,
        type: 'TRADING',
        description: `Sold ${trade.quantity}x ${trade.itemName} on market`,
        metadata: {
          tradeId: trade.id,
          buyerId: trade.buyerId,
          itemId: trade.itemId,
          quantity: trade.quantity,
          totalEarnings: trade.pricePerUnit * trade.quantity * (1 - GAME_CONSTANTS.MARKET_TAX_RATE),
        },
      },
    });
  }

  /**
   * Get trade status
   */
  public getTradeStatus(tradeId: string): TradeStatus | null {
    const trade = this.processingQueue.find(t => t.id === tradeId);
    if (!trade) return null;

    const status: TradeStatus = {
      id: trade.id,
      status: trade.status,
      queuedAt: trade.queuedAt,
    };

    if (trade.completedAt) {
      status.completedAt = trade.completedAt;
    }

    if (trade.error) {
      status.error = trade.error;
    }

    return status;
  }

  /**
   * Small delay utility
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Trade request interface
 */
export interface TradeRequest {
  id: string;
  buyerId: string;
  sellerId: string;
  itemId: string;
  itemName: string;
  itemType: string;
  itemQuality: string;
  quantity: number;
  pricePerUnit: number;
  listingId?: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  queuedAt: Date;
  completedAt?: Date;
  error?: string;
}

/**
 * Validation result interface
 */
interface ValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Trade status interface
 */
export interface TradeStatus {
  id: string;
  status: string;
  queuedAt: Date;
  completedAt?: Date;
  error?: string;
}

// Export singleton instance
export const tradeProcessor = new TradeProcessor();