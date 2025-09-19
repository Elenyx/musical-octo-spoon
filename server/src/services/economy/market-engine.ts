// Market engine service
// Handles dynamic pricing, supply/demand algorithms, and market operations

import { MarketListing } from '../../types/database-types';
import { MarketRepository } from '../../types/database-types';
import { logger } from '../../utils/logger';
import { CONFIG } from '../../utils/config';

export interface MarketTransaction {
  buyerId: string;
  sellerId: string;
  itemId: string;
  quantity: number;
  pricePerUnit: number;
  totalPrice: number;
  transactionType: 'buy' | 'sell';
  timestamp: Date;
}

export interface MarketAnalytics {
  itemId: string;
  averagePrice: number;
  priceVolatility: number;
  supplyCount: number;
  demandCount: number;
  trend: 'rising' | 'falling' | 'stable';
  lastUpdated: Date;
}

export class MarketEngine {
  private marketCache: Map<string, MarketAnalytics> = new Map();
  private readonly CACHE_TTL = CONFIG.REDIS.TTL.MARKET_DATA;

  constructor(
    private marketRepository: MarketRepository,
    private redisClient?: any // Redis client for caching
  ) {}

  /**
   * Calculate dynamic price for an item based on supply/demand
   */
  async calculateDynamicPrice(itemId: string, basePrice: number): Promise<number> {
    try {
      const analytics = await this.getMarketAnalytics(itemId);

      // Base price adjustment based on supply/demand ratio
      let priceMultiplier = 1.0;

      if (analytics.supplyCount > 0 && analytics.demandCount > 0) {
        const ratio = analytics.supplyCount / analytics.demandCount;

        if (ratio < 0.5) {
          // High demand, low supply - increase price
          priceMultiplier = 1.5;
        } else if (ratio > 2.0) {
          // Low demand, high supply - decrease price
          priceMultiplier = 0.7;
        }
      }

      // Add volatility factor
      const volatilityFactor = 1 + (analytics.priceVolatility * 0.1);

      // Apply trend adjustment
      const trendMultiplier = analytics.trend === 'rising' ? 1.1 :
                             analytics.trend === 'falling' ? 0.9 : 1.0;

      const finalPrice = Math.round(basePrice * priceMultiplier * volatilityFactor * trendMultiplier);

      // Ensure price doesn't go below minimum or above maximum
      return Math.max(1, Math.min(finalPrice, basePrice * 5));

    } catch (error) {
      logger.error('Failed to calculate dynamic price', { error, itemId, basePrice });
      return basePrice; // Fallback to base price
    }
  }

  /**
   * Get market analytics for an item
   */
  async getMarketAnalytics(itemId: string): Promise<MarketAnalytics> {
    try {
      // Check cache first
      const cached = this.marketCache.get(itemId);
      if (cached && (Date.now() - cached.lastUpdated.getTime()) < this.CACHE_TTL * 1000) {
        return cached;
      }

      // Get recent market data
      const recentListings = await this.marketRepository.findRecentByItem(itemId, 100);

      if (recentListings.length === 0) {
        const defaultAnalytics: MarketAnalytics = {
          itemId,
          averagePrice: 0,
          priceVolatility: 0,
          supplyCount: 0,
          demandCount: 0,
          trend: 'stable',
          lastUpdated: new Date()
        };
        this.marketCache.set(itemId, defaultAnalytics);
        return defaultAnalytics;
      }

      // Calculate analytics
      const prices: number[] = recentListings.map((l: MarketListing) => l.pricePerUnit);
      const averagePrice = prices.reduce((sum: number, price: number) => sum + price, 0) / prices.length;

      const variance = prices.reduce((sum: number, price: number) => sum + Math.pow(price - averagePrice, 2), 0) / prices.length;
      const priceVolatility = Math.sqrt(variance) / averagePrice;

      const supplyCount = recentListings.filter((l: MarketListing) => l.listingType === 'SELL').length;
      const demandCount = recentListings.filter((l: MarketListing) => l.listingType === 'BUY').length;

      // Calculate trend (simple linear regression on recent prices)
      const trend = this.calculatePriceTrend(recentListings);

      const analytics: MarketAnalytics = {
        itemId,
        averagePrice: Math.round(averagePrice),
        priceVolatility,
        supplyCount,
        demandCount,
        trend,
        lastUpdated: new Date()
      };

      // Cache the result
      this.marketCache.set(itemId, analytics);

      return analytics;

    } catch (error) {
      logger.error('Failed to get market analytics', { error, itemId });
      throw error;
    }
  }

  /**
   * Execute a market transaction
   */
  async executeTransaction(transaction: MarketTransaction): Promise<boolean> {
    try {
      // Validate transaction
      if (transaction.quantity <= 0 || transaction.pricePerUnit <= 0) {
        throw new Error('Invalid transaction parameters');
      }

      // Check if buyer has sufficient funds (would need user repository)
      // Check if seller has sufficient inventory (would need inventory repository)

      // For now, assume validation passes and execute
      logger.info('Market transaction executed', {
        buyerId: transaction.buyerId,
        sellerId: transaction.sellerId,
        itemId: transaction.itemId,
        quantity: transaction.quantity,
        totalPrice: transaction.totalPrice
      });

      // Update market analytics cache
      this.marketCache.delete(transaction.itemId);

      // In a full implementation, this would:
      // 1. Transfer credits from buyer to seller
      // 2. Transfer items from seller to buyer
      // 3. Update market listings
      // 4. Log the transaction

      return true;

    } catch (error) {
      logger.error('Failed to execute market transaction', { error, transaction });
      return false;
    }
  }

  /**
   * Get market listings with dynamic pricing
   */
  async getListingsWithPricing(itemId?: string): Promise<MarketListing[]> {
    try {
      const listings = itemId
        ? await this.marketRepository.findByItem(itemId)
        : await this.marketRepository.findAll();

      // Enhance listings with current market prices
      for (const listing of listings) {
        const analytics = await this.getMarketAnalytics(listing.itemId);
        // Could add current market price comparison here
      }

      return listings;

    } catch (error) {
      logger.error('Failed to get listings with pricing', { error, itemId });
      throw error;
    }
  }

  /**
   * Update market prices (called periodically)
   */
  async updateMarketPrices(): Promise<void> {
    try {
      // Clear cache to force refresh
      this.marketCache.clear();

      // Get all active listings
      const listings = await this.marketRepository.findAll();

      // Update prices for each unique item
      const processedItems = new Set<string>();

      for (const listing of listings) {
        if (!processedItems.has(listing.itemId)) {
          await this.getMarketAnalytics(listing.itemId);
          processedItems.add(listing.itemId);
        }
      }

      logger.info('Market prices updated', { itemsProcessed: processedItems.size });

    } catch (error) {
      logger.error('Failed to update market prices', { error });
    }
  }

  /**
   * Calculate price trend using simple linear regression
   */
  private calculatePriceTrend(listings: MarketListing[]): 'rising' | 'falling' | 'stable' {
    if (listings.length < 5) return 'stable';

    // Sort by creation date
    const sortedListings = listings.sort((a, b) =>
      a.createdAt.getTime() - b.createdAt.getTime()
    );

    // Take last 10 listings for trend analysis
    const recentListings = sortedListings.slice(-10);

    // Simple trend calculation
    const firstHalf = recentListings.slice(0, 5);
    const secondHalf = recentListings.slice(-5);

    const firstAvg = firstHalf.reduce((sum, l) => sum + l.pricePerUnit, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, l) => sum + l.pricePerUnit, 0) / secondHalf.length;

    const change = (secondAvg - firstAvg) / firstAvg;

    if (change > 0.05) return 'rising';
    if (change < -0.05) return 'falling';
    return 'stable';
  }
}