// Market data caching system for economic performance optimization
// Caches prices, listings, analytics, and market trends to reduce database load

import { logger } from '../utils/logger';
import { CONFIG } from '../utils/config';

export interface CachedMarketListing {
  id: string;
  itemId: string;
  itemName: string;
  sellerId: string;
  sellerName: string;
  quantity: number;
  pricePerUnit: number;
  totalPrice: number;
  listingType: 'buy' | 'sell';
  expiresAt?: Date;
  createdAt: Date;
  cachedAt: Date;
}

export interface MarketAnalytics {
  itemId: string;
  itemName: string;
  averagePrice: number;
  medianPrice: number;
  lowestPrice: number;
  highestPrice: number;
  totalListings: number;
  totalVolume: number;
  priceVolatility: number;
  trend: 'rising' | 'falling' | 'stable';
  lastUpdated: Date;
  cachedAt: Date;
}

export interface MarketTrend {
  itemId: string;
  timeframe: '1h' | '24h' | '7d' | '30d';
  priceChange: number;
  volumeChange: number;
  trendDirection: 'up' | 'down' | 'stable';
  confidence: number; // 0-100
  lastUpdated: Date;
}

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  maxSize?: number; // Maximum cache size
  compression?: boolean; // Enable compression
}

export interface MarketCacheStats {
  totalEntries: number;
  hitRate: number;
  missRate: number;
  averageResponseTime: number;
  cacheSize: number;
  lastCleanup: Date;
}

/**
 * Redis-based market data cache for performance optimization
 */
export class MarketCache {
  private redis: any;
  private cacheOptions: CacheOptions = {
    ttl: CONFIG.REDIS.TTL.MARKET_DATA,
    maxSize: 10000,
    compression: false
  };

  // Cache keys
  private readonly LISTINGS_KEY = 'market:listings';
  private readonly ANALYTICS_KEY = 'market:analytics';
  private readonly TRENDS_KEY = 'market:trends';
  private readonly STATS_KEY = 'market:stats';

  constructor(redisClient: any, options: Partial<CacheOptions> = {}) {
    this.redis = redisClient;
    this.cacheOptions = { ...this.cacheOptions, ...options };
  }

  /**
   * Cache market listings
   */
  async cacheListings(listings: CachedMarketListing[]): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();

      // Cache individual listings
      for (const listing of listings) {
        const key = `${this.LISTINGS_KEY}:${listing.id}`;
        pipeline.setex(key, this.cacheOptions.ttl || 300, JSON.stringify(listing));
      }

      // Cache listings index by item
      const listingsByItem: Record<string, CachedMarketListing[]> = {};
      for (const listing of listings) {
        if (!listingsByItem[listing.itemId]) {
          listingsByItem[listing.itemId] = [];
        }
        listingsByItem[listing.itemId]!.push(listing);
      }

      for (const [itemId, itemListings] of Object.entries(listingsByItem)) {
        const key = `${this.LISTINGS_KEY}:item:${itemId}`;
        pipeline.setex(key, this.cacheOptions.ttl || 300, JSON.stringify(itemListings));
      }

      // Cache all listings
      pipeline.setex(this.LISTINGS_KEY, this.cacheOptions.ttl || 300, JSON.stringify(listings));

      await pipeline.exec();
      logger.debug(`Cached ${listings.length} market listings`);
    } catch (error) {
      logger.error('Failed to cache market listings:', error);
    }
  }

  /**
   * Get cached listings
   */
  async getListings(itemId?: string): Promise<CachedMarketListing[]> {
    try {
      const key = itemId
        ? `${this.LISTINGS_KEY}:item:${itemId}`
        : this.LISTINGS_KEY;

      const cached = await this.redis.get(key);
      if (!cached) {
        return [];
      }

      const listings: CachedMarketListing[] = JSON.parse(cached);

      // Convert date strings back to Date objects
      return listings.map((listing: any) => ({
        ...listing,
        expiresAt: listing.expiresAt ? new Date(listing.expiresAt) : undefined,
        createdAt: new Date(listing.createdAt),
        cachedAt: new Date(listing.cachedAt)
      })) as CachedMarketListing[];
    } catch (error) {
      logger.error('Failed to get cached listings:', error);
      return [];
    }
  }

  /**
   * Get specific listing by ID
   */
  async getListing(listingId: string): Promise<CachedMarketListing | null> {
    try {
      const key = `${this.LISTINGS_KEY}:${listingId}`;
      const cached = await this.redis.get(key);

      if (!cached) {
        return null;
      }

      const listing: CachedMarketListing = JSON.parse(cached);
      return {
        ...(listing as any),
        expiresAt: (listing as any).expiresAt ? new Date((listing as any).expiresAt) : undefined,
        createdAt: new Date((listing as any).createdAt),
        cachedAt: new Date((listing as any).cachedAt)
      } as CachedMarketListing;
    } catch (error) {
      logger.error('Failed to get cached listing:', error);
      return null;
    }
  }

  /**
   * Cache market analytics
   */
  async cacheAnalytics(analytics: MarketAnalytics[]): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();

      // Cache individual analytics
      for (const analytic of analytics) {
        const key = `${this.ANALYTICS_KEY}:${analytic.itemId}`;
        pipeline.setex(key, this.cacheOptions.ttl || 300, JSON.stringify(analytic));
      }

      // Cache all analytics
      pipeline.setex(this.ANALYTICS_KEY, this.cacheOptions.ttl || 300, JSON.stringify(analytics));

      await pipeline.exec();
      logger.debug(`Cached analytics for ${analytics.length} items`);
    } catch (error) {
      logger.error('Failed to cache market analytics:', error);
    }
  }

  /**
   * Get cached analytics
   */
  async getAnalytics(itemId?: string): Promise<MarketAnalytics[]> {
    try {
      if (itemId) {
        const key = `${this.ANALYTICS_KEY}:${itemId}`;
        const cached = await this.redis.get(key);

        if (!cached) {
          return [];
        }

        const analytic: MarketAnalytics = JSON.parse(cached);
        return [{
          ...analytic,
          lastUpdated: new Date(analytic.lastUpdated),
          cachedAt: new Date(analytic.cachedAt)
        }];
      }

      const cached = await this.redis.get(this.ANALYTICS_KEY);
      if (!cached) {
        return [];
      }

      const analytics: MarketAnalytics[] = JSON.parse(cached);
      return analytics.map(analytic => ({
        ...analytic,
        lastUpdated: new Date(analytic.lastUpdated),
        cachedAt: new Date(analytic.cachedAt)
      }));
    } catch (error) {
      logger.error('Failed to get cached analytics:', error);
      return [];
    }
  }

  /**
   * Cache market trends
   */
  async cacheTrends(trends: MarketTrend[]): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();

      // Group trends by timeframe
      const trendsByTimeframe: Record<string, MarketTrend[]> = {};
      for (const trend of trends) {
        const key = `${trend.itemId}:${trend.timeframe}`;
        if (!trendsByTimeframe[key]) {
          trendsByTimeframe[key] = [];
        }
        trendsByTimeframe[key].push(trend);
      }

      for (const [key, timeframeTrends] of Object.entries(trendsByTimeframe)) {
        const cacheKey = `${this.TRENDS_KEY}:${key}`;
        pipeline.setex(cacheKey, this.cacheOptions.ttl || 300, JSON.stringify(timeframeTrends));
      }

      await pipeline.exec();
      logger.debug(`Cached ${trends.length} market trends`);
    } catch (error) {
      logger.error('Failed to cache market trends:', error);
    }
  }

  /**
   * Get cached trends
   */
  async getTrends(itemId: string, timeframe: MarketTrend['timeframe'] = '24h'): Promise<MarketTrend[]> {
    try {
      const key = `${this.TRENDS_KEY}:${itemId}:${timeframe}`;
      const cached = await this.redis.get(key);

      if (!cached) {
        return [];
      }

      const trends: MarketTrend[] = JSON.parse(cached);
      return trends.map(trend => ({
        ...trend,
        lastUpdated: new Date(trend.lastUpdated)
      }));
    } catch (error) {
      logger.error('Failed to get cached trends:', error);
      return [];
    }
  }

  /**
   * Invalidate cache for specific item
   */
  async invalidateItem(itemId: string): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();

      // Remove listings cache
      pipeline.del(`${this.LISTINGS_KEY}:item:${itemId}`);

      // Remove analytics cache
      pipeline.del(`${this.ANALYTICS_KEY}:${itemId}`);

      // Remove trends cache for all timeframes
      const timeframes: MarketTrend['timeframe'][] = ['1h', '24h', '7d', '30d'];
      for (const timeframe of timeframes) {
        pipeline.del(`${this.TRENDS_KEY}:${itemId}:${timeframe}`);
      }

      await pipeline.exec();
      logger.debug(`Invalidated cache for item ${itemId}`);
    } catch (error) {
      logger.error('Failed to invalidate item cache:', error);
    }
  }

  /**
   * Clear all market cache
   */
  async clearAll(): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();

      // Get all keys matching our patterns
      const keys = await this.redis.keys(`${this.LISTINGS_KEY}*`);
      const analyticsKeys = await this.redis.keys(`${this.ANALYTICS_KEY}*`);
      const trendsKeys = await this.redis.keys(`${this.TRENDS_KEY}*`);

      // Delete all keys
      if (keys.length > 0) pipeline.del(...keys);
      if (analyticsKeys.length > 0) pipeline.del(...analyticsKeys);
      if (trendsKeys.length > 0) pipeline.del(...trendsKeys);

      await pipeline.exec();
      logger.info('Cleared all market cache');
    } catch (error) {
      logger.error('Failed to clear market cache:', error);
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<MarketCacheStats> {
    try {
      // This would aggregate stats from Redis INFO command
      // For now, return basic structure
      return {
        totalEntries: 0,
        hitRate: 0,
        missRate: 0,
        averageResponseTime: 0,
        cacheSize: 0,
        lastCleanup: new Date()
      };
    } catch (error) {
      logger.error('Failed to get cache stats:', error);
      return {
        totalEntries: 0,
        hitRate: 0,
        missRate: 0,
        averageResponseTime: 0,
        cacheSize: 0,
        lastCleanup: new Date()
      };
    }
  }

  /**
   * Warm up cache with initial data
   */
  async warmup(initialListings: CachedMarketListing[], initialAnalytics: MarketAnalytics[]): Promise<void> {
    try {
      await Promise.all([
        this.cacheListings(initialListings),
        this.cacheAnalytics(initialAnalytics)
      ]);

      logger.info('Market cache warmed up successfully');
    } catch (error) {
      logger.error('Failed to warm up market cache:', error);
    }
  }

  /**
   * Check if cache is healthy
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.redis.ping();
      return true;
    } catch (error) {
      logger.error('Market cache health check failed:', error);
      return false;
    }
  }

  /**
   * Get market price for item (with fallback to analytics)
   */
  async getMarketPrice(itemId: string): Promise<{ price: number; confidence: number } | null> {
    try {
      // Try to get from listings first
      const listings = await this.getListings(itemId);
      if (listings.length > 0) {
        const sellListings = listings.filter(l => l.listingType === 'sell');
        if (sellListings.length > 0) {
          const avgPrice = sellListings.reduce((sum, l) => sum + l.pricePerUnit, 0) / sellListings.length;
          return { price: avgPrice, confidence: 0.9 };
        }
      }

      // Fallback to analytics
      const analytics = await this.getAnalytics(itemId);
      if (analytics.length > 0 && analytics[0]) {
        return { price: analytics[0].averagePrice, confidence: 0.7 };
      }

      return null;
    } catch (error) {
      logger.error('Failed to get market price:', error);
      return null;
    }
  }

  /**
   * Get market summary for dashboard
   */
  async getMarketSummary(): Promise<{
    totalListings: number;
    totalValue: number;
    trendingItems: string[];
    marketHealth: 'healthy' | 'warning' | 'critical';
  }> {
    try {
      const listings = await this.getListings();
      const totalListings = listings.length;
      const totalValue = listings.reduce((sum, listing) => sum + listing.totalPrice, 0);

      // Simple trending logic (would be more sophisticated in production)
      const trendingItems = listings
        .filter(l => l.listingType === 'sell')
        .sort((a, b) => b.totalPrice - a.totalPrice)
        .slice(0, 5)
        .map(l => l.itemName);

      const marketHealth = totalListings > 100 ? 'healthy' : totalListings > 50 ? 'warning' : 'critical';

      return {
        totalListings,
        totalValue,
        trendingItems,
        marketHealth
      };
    } catch (error) {
      logger.error('Failed to get market summary:', error);
      return {
        totalListings: 0,
        totalValue: 0,
        trendingItems: [],
        marketHealth: 'critical'
      };
    }
  }
}

/**
 * Market cache manager for high-level operations
 */
export class MarketCacheManager {
  constructor(private cache: MarketCache) {}

  /**
   * Update cache after market transaction
   */
  async updateAfterTransaction(
    itemId: string,
    transactionType: 'buy' | 'sell',
    quantity: number,
    price: number
  ): Promise<void> {
    // Invalidate and refresh cache for the item
    await this.cache.invalidateItem(itemId);

    // Could trigger analytics recalculation here
    logger.debug(`Updated cache after ${transactionType} transaction for ${itemId}`);
  }

  /**
   * Refresh cache periodically
   */
  async refreshCache(): Promise<void> {
    // This would fetch fresh data from database and update cache
    logger.debug('Refreshing market cache');
  }

  /**
   * Handle cache invalidation events
   */
  async handleInvalidation(itemId: string, reason: string): Promise<void> {
    await this.cache.invalidateItem(itemId);
    logger.info(`Cache invalidated for ${itemId}: ${reason}`);
  }
}