import { logger } from '../../utils/logger';
import { GAME_CONSTANTS } from '../../utils/constants';
import { prisma } from '../../database/client';

/**
 * Market Update Scheduler
 * Handles periodic market price fluctuations and economic adjustments
 */
export class MarketUpdateScheduler {
  private intervalId: NodeJS.Timeout | null = null;
  private readonly UPDATE_INTERVAL = 300000; // 5 minutes
  private readonly MAJOR_UPDATE_INTERVAL = 3600000; // 1 hour

  constructor() {
    logger.info('📊 Market update scheduler initialized');
  }

  /**
   * Start the market update scheduler
   */
  public start(): void {
    // Minor updates every 5 minutes
    this.intervalId = setInterval(this.executeMinorUpdate.bind(this), this.UPDATE_INTERVAL);

    // Major updates every hour
    setInterval(this.executeMajorUpdate.bind(this), this.MAJOR_UPDATE_INTERVAL);

    logger.info('📊 Market update scheduler started');
  }

  /**
   * Stop the market update scheduler
   */
  public stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    logger.info('📊 Market update scheduler stopped');
  }

  /**
   * Execute minor market updates (small price fluctuations)
   */
  private async executeMinorUpdate(): Promise<void> {
    try {
      logger.debug('📈 Executing minor market update...');

      await prisma.$transaction(async (tx) => {
        // Get all active market listings
        const activeListings = await tx.marketListing.findMany({
          where: { isActive: true },
          select: {
            id: true,
            itemId: true,
            pricePerUnit: true,
            quantity: true,
          },
        });

        if (activeListings.length === 0) {
          logger.debug('No active market listings to update');
          return;
        }

        // Apply small random fluctuations to prices
        const updates = activeListings.map(listing => {
          const fluctuation = this.generateMinorFluctuation();
          const newPrice = Math.max(0.1, listing.pricePerUnit * (1 + fluctuation));

          return tx.marketListing.update({
            where: { id: listing.id },
            data: { pricePerUnit: newPrice },
          });
        });

        await Promise.all(updates);

        logger.debug(`📈 Updated ${activeListings.length} market listings with minor fluctuations`);
      });
    } catch (error) {
      logger.error('❌ Error during minor market update:', error);
    }
  }

  /**
   * Execute major market updates (significant economic events)
   */
  private async executeMajorUpdate(): Promise<void> {
    try {
      logger.info('📊 Executing major market update...');

      await prisma.$transaction(async (tx) => {
        // Apply economic events that affect multiple items
        const economicEvent = this.generateEconomicEvent();

        if (economicEvent) {
          await this.applyEconomicEvent(tx, economicEvent);
          logger.info(`🌍 Applied economic event: ${economicEvent.type} affecting ${economicEvent.affectedItems.length} item types`);
        }

        // Update market trends based on recent activity
        await this.updateMarketTrends(tx);

        // Adjust prices based on supply and demand
        await this.adjustSupplyDemandPrices(tx);
      });

      logger.info('📊 Major market update completed');
    } catch (error) {
      logger.error('❌ Error during major market update:', error);
    }
  }

  /**
   * Generate a small random price fluctuation
   */
  private generateMinorFluctuation(): number {
    // Random fluctuation between -5% and +5%
    return (Math.random() - 0.5) * 0.1;
  }

  /**
   * Generate a random economic event
   */
  private generateEconomicEvent(): EconomicEvent | null {
    const events: EconomicEventType[] = [
      'RESOURCE_SHORTAGE',
      'TECHNOLOGY_BOOM',
      'TRADE_WAR',
      'DISCOVERY_BONUS',
      'INFLATION_SPIKE',
      'DEFLATION_DROP',
    ];

    // 20% chance of an economic event occurring
    if (Math.random() > 0.2) {
      return null;
    }

    const eventType = events[Math.floor(Math.random() * events.length)]!;
    const affectedItems = this.getAffectedItemsForEvent(eventType);

    return {
      type: eventType,
      magnitude: 0.1 + Math.random() * 0.3, // 10-40% change
      affectedItems,
      duration: 1 + Math.floor(Math.random() * 4), // 1-4 hours
    };
  }

  /**
   * Get item types affected by an economic event
   */
  private getAffectedItemsForEvent(eventType: EconomicEventType): string[] {
    const itemCategories = {
      RESOURCE_SHORTAGE: ['RESOURCE', 'SHIP_PART'],
      TECHNOLOGY_BOOM: ['TOOL', 'WEAPON', 'ARMOR'],
      TRADE_WAR: ['RESOURCE', 'CONSUMABLE'],
      DISCOVERY_BONUS: ['ARTIFACT', 'COSMETIC'],
      INFLATION_SPIKE: ['ALL'], // Affects all items
      DEFLATION_DROP: ['ALL'], // Affects all items
    };

    return itemCategories[eventType] || [];
  }

  /**
   * Apply an economic event to the market
   */
  private async applyEconomicEvent(tx: any, event: EconomicEvent): Promise<void> {
    const multiplier = event.type.includes('INFLATION') || event.type.includes('BOOM') || event.type.includes('BONUS')
      ? (1 + event.magnitude)
      : (1 - event.magnitude);

    const whereClause = event.affectedItems.includes('ALL')
      ? { isActive: true }
      : {
          isActive: true,
          // Note: This would need to be adjusted based on how item types are stored
          // For now, we'll apply to all active listings
        };

    await tx.marketListing.updateMany({
      where: whereClause,
      data: {
        pricePerUnit: {
          multiply: multiplier,
        },
      },
    });
  }

  /**
   * Update market trends based on recent activity
   */
  private async updateMarketTrends(tx: any): Promise<void> {
    // Analyze recent trading activity to determine trends
    const recentActivity = await tx.activityLog.findMany({
      where: {
        type: 'TRADING',
        createdAt: {
          gte: new Date(Date.now() - this.MAJOR_UPDATE_INTERVAL),
        },
      },
      select: {
        metadata: true,
      },
      take: 100, // Limit for performance
    });

    // Calculate trading volume and adjust prices accordingly
    if (recentActivity.length > 0) {
      const totalVolume = recentActivity.reduce((sum: number, log: any) => {
        const volume = log.metadata?.volume || 0;
        return sum + volume;
      }, 0);

      const averageVolume = totalVolume / recentActivity.length;

      // If high trading volume, slightly increase prices due to demand
      if (averageVolume > 10) { // Threshold for "high volume"
        await tx.marketListing.updateMany({
          where: { isActive: true },
          data: {
            pricePerUnit: {
              multiply: 1.02, // 2% increase
            },
          },
        });
      }
    }
  }

  /**
   * Adjust prices based on supply and demand
   */
  private async adjustSupplyDemandPrices(tx: any): Promise<void> {
    // Get current market supply for each item type
    const supplyData = await tx.marketListing.groupBy({
      by: ['itemId'],
      where: { isActive: true },
      _sum: {
        quantity: true,
      },
      _count: {
        id: true,
      },
    });

    // Adjust prices based on supply levels
    for (const supply of supplyData) {
      let adjustment = 1.0;

      if (supply._sum.quantity < 10) {
        // Low supply - increase prices
        adjustment = 1.05;
      } else if (supply._sum.quantity > 100) {
        // High supply - decrease prices
        adjustment = 0.95;
      }

      if (adjustment !== 1.0) {
        await tx.marketListing.updateMany({
          where: {
            itemId: supply.itemId,
            isActive: true,
          },
          data: {
            pricePerUnit: {
              multiply: adjustment,
            },
          },
        });
      }
    }
  }
}

/**
 * Economic event types
 */
type EconomicEventType =
  | 'RESOURCE_SHORTAGE'
  | 'TECHNOLOGY_BOOM'
  | 'TRADE_WAR'
  | 'DISCOVERY_BONUS'
  | 'INFLATION_SPIKE'
  | 'DEFLATION_DROP';

/**
 * Economic event data structure
 */
interface EconomicEvent {
  type: EconomicEventType;
  magnitude: number;
  affectedItems: string[];
  duration: number;
}

// Export singleton instance
export const marketUpdateScheduler = new MarketUpdateScheduler();