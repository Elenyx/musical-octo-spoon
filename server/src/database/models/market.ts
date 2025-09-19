import { MarketListing as MarketListingEntity, User } from '../../types/database-types';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

/**
 * Listing type definitions
 */
export type ListingType = 'SELL' | 'BUY';

/**
 * Item quality definitions
 */
export type ItemQuality = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHICAL';

/**
 * Market transaction result
 */
export interface TransactionResult {
  success: boolean;
  transactionId?: string;
  price?: number;
  fee?: number;
  error?: string;
}

/**
 * Market analytics data
 */
export interface MarketAnalytics {
  totalListings: number;
  activeListings: number;
  totalVolume: number;
  averagePrice: number;
  priceVolatility: number;
  topItems: Array<{
    itemId: string;
    itemName: string;
    averagePrice: number;
    volume: number;
  }>;
}

/**
 * Price prediction data
 */
export interface PricePrediction {
  itemId: string;
  currentPrice: number;
  predictedPrice: number;
  confidence: number;
  trend: 'up' | 'down' | 'stable';
  factors: string[];
}

/**
 * Domain model for Market operations
 * Encapsulates market listings, pricing algorithms, and transaction logic
 */
export class Market {
  private _listings: MarketListingEntity[] = [];

  // Base prices for different item types and qualities
  private static readonly BASE_PRICES: Record<string, Record<ItemQuality, number>> = {
    RESOURCE: {
      COMMON: 10,
      UNCOMMON: 25,
      RARE: 75,
      EPIC: 200,
      LEGENDARY: 500,
      MYTHICAL: 1500
    },
    WEAPON: {
      COMMON: 50,
      UNCOMMON: 150,
      RARE: 400,
      EPIC: 1000,
      LEGENDARY: 2500,
      MYTHICAL: 7500
    },
    ARMOR: {
      COMMON: 40,
      UNCOMMON: 120,
      RARE: 350,
      EPIC: 900,
      LEGENDARY: 2200,
      MYTHICAL: 6500
    },
    TOOL: {
      COMMON: 30,
      UNCOMMON: 90,
      RARE: 250,
      EPIC: 650,
      LEGENDARY: 1600,
      MYTHICAL: 4800
    },
    CONSUMABLE: {
      COMMON: 5,
      UNCOMMON: 15,
      RARE: 45,
      EPIC: 120,
      LEGENDARY: 300,
      MYTHICAL: 900
    },
    SHIP_PART: {
      COMMON: 75,
      UNCOMMON: 225,
      RARE: 650,
      EPIC: 1700,
      LEGENDARY: 4200,
      MYTHICAL: 12500
    },
    ARTIFACT: {
      COMMON: 100,
      UNCOMMON: 300,
      RARE: 900,
      EPIC: 2400,
      LEGENDARY: 6000,
      MYTHICAL: 18000
    },
    COSMETIC: {
      COMMON: 20,
      UNCOMMON: 60,
      RARE: 180,
      EPIC: 480,
      LEGENDARY: 1200,
      MYTHICAL: 3600
    }
  };

  constructor(listings: MarketListingEntity[] = []) {
    this._listings = [...listings];
  }

  // Getters
  get listings(): MarketListingEntity[] { return [...this._listings]; }
  get activeListings(): MarketListingEntity[] {
    return this._listings.filter(l => l.isActive && (!l.expiresAt || l.expiresAt > new Date()));
  }

  /**
   * Calculate dynamic price for an item based on market conditions
   */
  calculateDynamicPrice(
    itemId: string,
    itemType: string,
    quality: ItemQuality,
    basePrice?: number
  ): number {
    const marketPrice = basePrice || this.getBasePrice(itemType, quality);

    // Get recent transactions for this item
    const recentListings = this.getRecentListings(itemId, 24); // Last 24 hours
    const supply = recentListings.filter(l => l.listingType === 'SELL').length;
    const demand = recentListings.filter(l => l.listingType === 'BUY').length;

    // Calculate supply/demand ratio
    const supplyDemandRatio = demand > 0 ? supply / demand : 2;

    // Apply market forces
    let priceMultiplier = 1.0;

    if (supplyDemandRatio < 0.5) {
      // High demand, low supply - prices go up
      priceMultiplier = 1.5;
    } else if (supplyDemandRatio > 2.0) {
      // Low demand, high supply - prices go down
      priceMultiplier = 0.7;
    }

    // Add some randomness (±10%)
    const randomFactor = 0.9 + (Math.random() * 0.2);

    const finalPrice = Math.floor(marketPrice * priceMultiplier * randomFactor);

    return Math.max(GAME_CONSTANTS.MIN_SELL_PRICE, finalPrice);
  }

  /**
   * Get base price for an item
   */
  getBasePrice(itemType: string, quality: ItemQuality): number {
    const typePrices = Market.BASE_PRICES[itemType.toUpperCase()];
    if (!typePrices) {
      return 10; // Default fallback
    }
    return typePrices[quality] || 10;
  }

  /**
   * Create a new market listing
   */
  createListing(
    sellerId: string,
    itemId: string,
    itemName: string,
    quantity: number,
    pricePerUnit: number,
    listingType: ListingType = 'SELL'
  ): MarketListingEntity {
    if (quantity <= 0) {
      throw new Error('Quantity must be positive');
    }

    if (pricePerUnit < GAME_CONSTANTS.MIN_SELL_PRICE) {
      throw new Error(`Price per unit must be at least ${GAME_CONSTANTS.MIN_SELL_PRICE}`);
    }

    // Check listing limits
    const userListings = this._listings.filter(l => l.sellerId === sellerId && l.isActive);
    if (userListings.length >= GAME_CONSTANTS.MAX_MARKET_LISTINGS) {
      throw new Error(`Cannot create more than ${GAME_CONSTANTS.MAX_MARKET_LISTINGS} active listings`);
    }

    const totalPrice = pricePerUnit * quantity;
    const fee = Math.floor(totalPrice * GAME_CONSTANTS.MARKET_TAX_RATE);
    const expiresAt = new Date(Date.now() + GAME_CONSTANTS.AUCTION_DURATION);

    const listing: MarketListingEntity = {
      id: `listing_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      sellerId,
      itemId,
      itemName,
      quantity,
      pricePerUnit,
      totalPrice,
      listingType,
      createdAt: new Date(),
      expiresAt,
      isActive: true
    };

    this._listings.push(listing);

    logger.info(`Created market listing: ${itemName} x${quantity} for ${pricePerUnit} each`, {
      listingId: listing.id,
      sellerId,
      itemId,
      quantity,
      pricePerUnit,
      fee
    });

    return listing;
  }

  /**
   * Execute a transaction between buyer and seller
   */
  executeTransaction(
    listingId: string,
    buyerId: string,
    quantity: number
  ): TransactionResult {
    const listing = this._listings.find(l => l.id === listingId);

    if (!listing) {
      return { success: false, error: 'Listing not found' };
    }

    if (!listing.isActive) {
      return { success: false, error: 'Listing is not active' };
    }

    if (listing.expiresAt && listing.expiresAt <= new Date()) {
      return { success: false, error: 'Listing has expired' };
    }

    if (quantity <= 0 || quantity > listing.quantity) {
      return { success: false, error: 'Invalid quantity' };
    }

    if (listing.sellerId === buyerId) {
      return { success: false, error: 'Cannot buy from yourself' };
    }

    const price = listing.pricePerUnit * quantity;
    const fee = Math.floor(price * GAME_CONSTANTS.MARKET_TAX_RATE);
    const sellerReceive = price - fee;

    // Update listing
    listing.quantity -= quantity;
    if (listing.quantity <= 0) {
      listing.isActive = false;
    }

    const transactionId = `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    logger.info(`Executed market transaction: ${quantity}x ${listing.itemName}`, {
      transactionId,
      listingId,
      buyerId,
      sellerId: listing.sellerId,
      quantity,
      price,
      fee,
      sellerReceive
    });

    return {
      success: true,
      transactionId,
      price,
      fee
    };
  }

  /**
   * Cancel a market listing
   */
  cancelListing(listingId: string, userId: string): boolean {
    const listing = this._listings.find(l => l.id === listingId);

    if (!listing) {
      return false;
    }

    if (listing.sellerId !== userId) {
      return false;
    }

    listing.isActive = false;

    logger.info(`Cancelled market listing: ${listing.itemName}`, {
      listingId,
      userId
    });

    return true;
  }

  /**
   * Get market analytics
   */
  getMarketAnalytics(hours: number = 24): MarketAnalytics {
    const cutoffTime = new Date(Date.now() - (hours * 60 * 60 * 1000));
    const recentListings = this._listings.filter(l => l.createdAt >= cutoffTime);

    const totalVolume = recentListings.reduce((sum, l) => sum + l.totalPrice, 0);
    const averagePrice = recentListings.length > 0 ? totalVolume / recentListings.length : 0;

    // Calculate price volatility (standard deviation of prices)
    const prices = recentListings.map(l => l.pricePerUnit);
    const priceVolatility = this.calculateStandardDeviation(prices);

    // Get top items by volume
    const itemStats = new Map<string, { totalVolume: number; totalQuantity: number; name: string }>();
    recentListings.forEach(listing => {
      const existing = itemStats.get(listing.itemId) || { totalVolume: 0, totalQuantity: 0, name: listing.itemName };
      existing.totalVolume += listing.totalPrice;
      existing.totalQuantity += listing.quantity;
      itemStats.set(listing.itemId, existing);
    });

    const topItems = Array.from(itemStats.entries())
      .map(([itemId, stats]) => ({
        itemId,
        itemName: stats.name,
        averagePrice: stats.totalVolume / stats.totalQuantity,
        volume: stats.totalVolume
      }))
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 10);

    return {
      totalListings: this._listings.length,
      activeListings: this.activeListings.length,
      totalVolume,
      averagePrice,
      priceVolatility,
      topItems
    };
  }

  /**
   * Get price prediction for an item
   */
  getPricePrediction(itemId: string): PricePrediction {
    const recentListings = this.getRecentListings(itemId, 168); // Last week
    const currentPrice = this.getAveragePrice(itemId, 24); // Last 24 hours

    if (recentListings.length < 5) {
      return {
        itemId,
        currentPrice,
        predictedPrice: currentPrice,
        confidence: 0.1,
        trend: 'stable',
        factors: ['Insufficient data for prediction']
      };
    }

    // Simple trend analysis
    const prices = recentListings.map(l => l.pricePerUnit).reverse(); // Most recent first
    const recentAvg = prices.slice(0, 10).reduce((a, b) => a + b, 0) / Math.min(10, prices.length);
    const olderAvg = prices.slice(-10).reduce((a, b) => a + b, 0) / Math.min(10, prices.length);

    const trend = recentAvg > olderAvg * 1.05 ? 'up' :
                  recentAvg < olderAvg * 0.95 ? 'down' : 'stable';

    const predictedPrice = trend === 'up' ? currentPrice * 1.1 :
                          trend === 'down' ? currentPrice * 0.9 : currentPrice;

    const confidence = Math.min(0.9, recentListings.length / 50); // More data = higher confidence

    const factors = [];
    if (trend === 'up') factors.push('Increasing demand');
    if (trend === 'down') factors.push('Oversupply detected');
    if (recentListings.length < 20) factors.push('Limited market data');

    return {
      itemId,
      currentPrice,
      predictedPrice,
      confidence,
      trend,
      factors
    };
  }

  /**
   * Get recent listings for an item
   */
  private getRecentListings(itemId: string, hours: number): MarketListingEntity[] {
    const cutoffTime = new Date(Date.now() - (hours * 60 * 60 * 1000));
    return this._listings.filter(l =>
      l.itemId === itemId &&
      l.createdAt >= cutoffTime &&
      l.isActive
    );
  }

  /**
   * Get average price for an item over a time period
   */
  private getAveragePrice(itemId: string, hours: number): number {
    const recentListings = this.getRecentListings(itemId, hours);
    if (recentListings.length === 0) return 0;

    const totalValue = recentListings.reduce((sum, l) => sum + (l.pricePerUnit * l.quantity), 0);
    const totalQuantity = recentListings.reduce((sum, l) => sum + l.quantity, 0);

    return totalQuantity > 0 ? totalValue / totalQuantity : 0;
  }

  /**
   * Calculate standard deviation
   */
  private calculateStandardDeviation(values: number[]): number {
    if (values.length === 0) return 0;

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squareDiffs = values.map(value => Math.pow(value - mean, 2));
    const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / squareDiffs.length;

    return Math.sqrt(avgSquareDiff);
  }

  /**
   * Clean up expired listings
   */
  cleanupExpiredListings(): number {
    const now = new Date();
    let expiredCount = 0;

    this._listings.forEach(listing => {
      if (listing.isActive && listing.expiresAt && listing.expiresAt <= now) {
        listing.isActive = false;
        expiredCount++;
      }
    });

    if (expiredCount > 0) {
      logger.info(`Cleaned up ${expiredCount} expired market listings`);
    }

    return expiredCount;
  }

  /**
   * Get listings by seller
   */
  getListingsBySeller(sellerId: string): MarketListingEntity[] {
    return this._listings.filter(l => l.sellerId === sellerId);
  }

  /**
   * Get listings by item type
   */
  getListingsByItemType(itemType: string): MarketListingEntity[] {
    return this.activeListings.filter(l => l.itemId.startsWith(itemType));
  }

  /**
   * Search listings by item name
   */
  searchListings(query: string): MarketListingEntity[] {
    const lowercaseQuery = query.toLowerCase();
    return this.activeListings.filter(l =>
      l.itemName.toLowerCase().includes(lowercaseQuery)
    );
  }

  /**
   * Get raw listings for persistence
   */
  getListings(): MarketListingEntity[] {
    return [...this._listings];
  }

  /**
   * Add listings to the market
   */
  addListings(listings: MarketListingEntity[]): void {
    this._listings.push(...listings);
  }

  /**
   * Remove listing
   */
  removeListing(listingId: string): boolean {
    const index = this._listings.findIndex(l => l.id === listingId);
    if (index === -1) return false;

    this._listings.splice(index, 1);
    return true;
  }

  /**
   * Create Market instance from listings
   */
  static fromListings(listings: MarketListingEntity[]): Market {
    return new Market(listings);
  }
}