// Button interaction performance cache
// Caches frequently accessed data for button handlers to improve response times

import { logger } from '../utils/logger';
import { CONFIG } from '../utils/config';

export interface ButtonCacheData {
  userStats?: {
    level: number;
    experience: number;
    credits: number;
    energy: number;
    maxEnergy: number;
    fuel: number;
    maxFuel: number;
    cachedAt: Date;
  };
  userInventory?: {
    items: Array<{
      id: string;
      name: string;
      quantity: number;
      type: string;
    }>;
    totalValue: number;
    cachedAt: Date;
  };
  marketListings?: {
    listings: Array<{
      id: string;
      itemId: string;
      sellerName: string;
      quantity: number;
      pricePerUnit: number;
      totalPrice: number;
    }>;
    totalListings: number;
    cachedAt: Date;
  };
  shopItems?: {
    items: Array<{
      id: string;
      name: string;
      price: number;
      category: string;
    }>;
    cachedAt: Date;
  };
}

export interface CacheEntry {
  data: ButtonCacheData;
  expiresAt: Date;
  lastAccessed: Date;
  accessCount: number;
}

/**
 * High-performance cache for button interaction data
 * Reduces database queries and improves user experience
 */
export class ButtonInteractionCache {
  private static instance: ButtonInteractionCache;
  private cache = new Map<string, CacheEntry>();
  private readonly DEFAULT_TTL = 300; // 5 minutes
  private readonly MAX_CACHE_SIZE = 10000;
  private cleanupInterval!: NodeJS.Timeout;

  private constructor() {
    this.startCleanupInterval();
  }

  static getInstance(): ButtonInteractionCache {
    if (!ButtonInteractionCache.instance) {
      ButtonInteractionCache.instance = new ButtonInteractionCache();
    }
    return ButtonInteractionCache.instance;
  }

  /**
   * Get cached data for a user
   */
  get(userId: string, dataType: keyof ButtonCacheData): ButtonCacheData[keyof ButtonCacheData] | null {
    const cacheKey = `${userId}:${dataType}`;
    const entry = this.cache.get(cacheKey);

    if (!entry) {
      return null;
    }

    // Check if expired
    if (new Date() > entry.expiresAt) {
      this.cache.delete(cacheKey);
      return null;
    }

    // Update access tracking
    entry.lastAccessed = new Date();
    entry.accessCount++;

    return entry.data[dataType] || null;
  }

  /**
   * Set cached data for a user
   */
  set(userId: string, dataType: keyof ButtonCacheData, data: any, ttlSeconds?: number): void {
    const cacheKey = `${userId}:${dataType}`;
    const expiresAt = new Date(Date.now() + (ttlSeconds || this.DEFAULT_TTL) * 1000);

    // Check cache size limit
    if (this.cache.size >= this.MAX_CACHE_SIZE) {
      this.evictLeastRecentlyUsed();
    }

    const entry: CacheEntry = {
      data: { [dataType]: { ...data, cachedAt: new Date() } } as ButtonCacheData,
      expiresAt,
      lastAccessed: new Date(),
      accessCount: 1
    };

    this.cache.set(cacheKey, entry);

    logger.debug('Cached button interaction data', {
      userId,
      dataType,
      cacheKey,
      expiresAt
    });
  }

  /**
   * Invalidate specific user data
   */
  invalidate(userId: string, dataType?: keyof ButtonCacheData): void {
    if (dataType) {
      const cacheKey = `${userId}:${dataType}`;
      this.cache.delete(cacheKey);
      logger.debug('Invalidated cached data', { userId, dataType, cacheKey });
    } else {
      // Invalidate all data for user
      const keysToDelete = Array.from(this.cache.keys()).filter(key => key.startsWith(`${userId}:`));
      keysToDelete.forEach(key => this.cache.delete(key));
      logger.debug('Invalidated all cached data for user', { userId, keysToDelete: keysToDelete.length });
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    totalEntries: number;
    totalSize: number;
    hitRate: number;
    averageAccessCount: number;
  } {
    const entries = Array.from(this.cache.values());
    const totalEntries = entries.length;
    const totalAccessCount = entries.reduce((sum, entry) => sum + entry.accessCount, 0);
    const averageAccessCount = totalEntries > 0 ? totalAccessCount / totalEntries : 0;

    return {
      totalEntries,
      totalSize: this.calculateCacheSize(),
      hitRate: 0, // Would need to track misses for accurate hit rate
      averageAccessCount
    };
  }

  /**
   * Evict least recently used entries when cache is full
   */
  private evictLeastRecentlyUsed(): void {
    let oldestKey = '';
    let oldestTime = new Date();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
      logger.debug('Evicted LRU cache entry', { key: oldestKey });
    }
  }

  /**
   * Calculate approximate cache size in bytes
   */
  private calculateCacheSize(): number {
    let size = 0;
    for (const [key, entry] of this.cache.entries()) {
      size += key.length * 2; // Approximate string size
      size += JSON.stringify(entry.data).length * 2; // Approximate data size
      size += 100; // Overhead for dates and metadata
    }
    return size;
  }

  /**
   * Start periodic cleanup of expired entries
   */
  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(() => {
      const now = new Date();
      const expiredKeys: string[] = [];

      for (const [key, entry] of this.cache.entries()) {
        if (now > entry.expiresAt) {
          expiredKeys.push(key);
        }
      }

      expiredKeys.forEach(key => this.cache.delete(key));

      if (expiredKeys.length > 0) {
        logger.debug('Cleaned up expired cache entries', { count: expiredKeys.length });
      }
    }, 60000); // Clean up every minute
  }

  /**
   * Stop cleanup interval (for testing)
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }
}

// Export singleton instance
export const buttonCache = ButtonInteractionCache.getInstance();