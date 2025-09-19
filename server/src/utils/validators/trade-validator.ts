// Trade validation utilities for economic exploit prevention
// Focuses on preventing trade-related exploits and ensuring fair economic gameplay

import { logger } from '../../utils/logger';
import { CONFIG } from '../../utils/config';

export interface TradeValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface TradeValidationOptions {
  maxPrice?: number;
  minPrice?: number;
  maxQuantity?: number;
  allowedItemTypes?: string[];
  requireBalanceCheck?: boolean;
  checkMarketManipulation?: boolean;
  validateAgainstHistory?: boolean;
}

export interface MarketListingValidation {
  sellerId: string;
  itemId: string;
  quantity: number;
  pricePerUnit: number;
  totalPrice: number;
  listingType: 'buy' | 'sell';
  expiresAt?: Date;
}

export interface TradeTransactionValidation {
  buyerId: string;
  sellerId: string;
  itemId: string;
  quantity: number;
  agreedPrice: number;
  totalAmount: number;
  buyerBalance: number;
  sellerInventory: Array<{ itemId: string; quantity: number }>;
}

/**
 * Economic exploit prevention utilities
 */
export class EconomicValidator {
  private static readonly MAX_PRICE = CONFIG.GAME.MAX_LEVEL * 10000; // 1M credits max
  private static readonly MIN_PRICE = 1;
  private static readonly MAX_QUANTITY = 10000;
  private static readonly SUSPICIOUS_PRICE_MULTIPLIER = 10;

  /**
   * Validate market listing for economic exploits
   */
  static validateMarketListing(
    listing: MarketListingValidation,
    options: TradeValidationOptions = {}
  ): TradeValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';

    // Basic parameter validation
    if (!this.validateBasicTradeParameters(listing, errors)) {
      riskLevel = 'critical';
    }

    // Price manipulation detection
    if (this.detectPriceManipulation(listing, warnings)) {
      riskLevel = riskLevel === 'critical' ? 'critical' : 'high';
    }

    // Quantity abuse detection
    if (this.detectQuantityAbuse(listing, warnings)) {
      riskLevel = riskLevel === 'critical' ? 'critical' : 'medium';
    }

    // Expiration validation
    if (this.validateListingExpiration(listing, errors)) {
      riskLevel = riskLevel === 'critical' ? 'critical' : 'medium';
    }

    // Market saturation detection
    if (options.checkMarketManipulation && this.detectMarketSaturation(listing, warnings)) {
      riskLevel = 'high';
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      riskLevel
    };
  }

  /**
   * Validate trade transaction for exploits
   */
  static validateTradeTransaction(
    transaction: TradeTransactionValidation,
    options: TradeValidationOptions = {}
  ): TradeValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';

    // Self-trade prevention
    if (transaction.buyerId === transaction.sellerId) {
      errors.push('Self-trading is not allowed');
      riskLevel = 'critical';
    }

    // Balance validation
    if (options.requireBalanceCheck && transaction.buyerBalance < transaction.totalAmount) {
      errors.push(`Insufficient balance. Required: ${transaction.totalAmount}, Available: ${transaction.buyerBalance}`);
      riskLevel = 'critical';
    }

    // Inventory validation
    const inventoryItem = transaction.sellerInventory.find(item => item.itemId === transaction.itemId);
    if (!inventoryItem) {
      errors.push('Seller does not possess the item');
      riskLevel = 'critical';
    } else if (inventoryItem.quantity < transaction.quantity) {
      errors.push(`Insufficient inventory. Available: ${inventoryItem.quantity}, Requested: ${transaction.quantity}`);
      riskLevel = 'critical';
    }

    // Price agreement validation
    const expectedTotal = transaction.quantity * transaction.agreedPrice;
    if (Math.abs(transaction.totalAmount - expectedTotal) > 0.01) {
      errors.push('Price calculation mismatch');
      riskLevel = 'high';
    }

    // Wash trading detection
    if (this.detectWashTrading(transaction, warnings)) {
      riskLevel = 'high';
    }

    // Unusual transaction detection
    if (this.detectUnusualTransaction(transaction, warnings)) {
      riskLevel = 'medium';
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      riskLevel
    };
  }

  /**
   * Validate auction parameters
   */
  static validateAuctionListing(
    listing: MarketListingValidation & { startingBid: number; buyoutPrice?: number },
    options: TradeValidationOptions = {}
  ): TradeValidationResult {
    const baseValidation = this.validateMarketListing(listing, options);
    const errors = [...baseValidation.errors];
    const warnings = [...baseValidation.warnings];
    let riskLevel = baseValidation.riskLevel;

    // Auction-specific validations
    if (listing.buyoutPrice && listing.buyoutPrice <= listing.startingBid) {
      errors.push('Buyout price must be higher than starting bid');
      riskLevel = 'high';
    }

    if (listing.startingBid < this.MIN_PRICE) {
      errors.push('Starting bid cannot be less than minimum price');
      riskLevel = 'medium';
    }

    if (listing.buyoutPrice && listing.buyoutPrice > this.MAX_PRICE) {
      errors.push('Buyout price exceeds maximum allowed price');
      riskLevel = 'high';
    }

    // Shill bidding prevention
    if (this.detectShillBiddingSetup(listing, warnings)) {
      riskLevel = 'high';
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      riskLevel
    };
  }

  /**
   * Validate bulk trade operations
   */
  static validateBulkTrade(
    trades: TradeTransactionValidation[],
    options: TradeValidationOptions = {}
  ): TradeValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';

    if (trades.length > 50) {
      errors.push('Too many trades in bulk operation');
      riskLevel = 'critical';
      return { isValid: false, errors, warnings, riskLevel };
    }

    // Check for coordinated trading
    if (this.detectCoordinatedTrading(trades, warnings)) {
      riskLevel = 'high';
    }

    // Validate each trade
    for (const trade of trades) {
      const singleResult = this.validateTradeTransaction(trade, options);
      if (!singleResult.isValid) {
        errors.push(...singleResult.errors.map(err => `Trade error: ${err}`));
        riskLevel = this.escalateRiskLevel(riskLevel, singleResult.riskLevel);
      }
      warnings.push(...singleResult.warnings);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      riskLevel
    };
  }

  /**
   * Validate economic activity patterns
   */
  static validateEconomicActivity(
    userId: string,
    recentTrades: Array<{
      timestamp: Date;
      type: 'buy' | 'sell';
      amount: number;
      itemId: string;
    }>,
    timeWindowMinutes: number = 60
  ): TradeValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';

    const now = new Date();
    const windowStart = new Date(now.getTime() - timeWindowMinutes * 60 * 1000);

    const recentActivity = recentTrades.filter(trade => trade.timestamp >= windowStart);

    // Rapid trading detection
    if (recentActivity.length > CONFIG.RATE_LIMITS.MARKET_TRANSACTIONS_PER_HOUR) {
      warnings.push('High trading frequency detected');
      riskLevel = 'medium';
    }

    // Pattern analysis
    if (this.detectTradingPatterns(recentActivity, warnings)) {
      riskLevel = 'high';
    }

    // Volume analysis
    const totalVolume = recentActivity.reduce((sum, trade) => sum + trade.amount, 0);
    if (totalVolume > 1000000) { // 1M credits
      warnings.push('Unusually high trading volume detected');
      riskLevel = 'medium';
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      riskLevel
    };
  }

  // Private helper methods

  private static validateBasicTradeParameters(
    listing: MarketListingValidation,
    errors: string[]
  ): boolean {
    let isValid = true;

    if (listing.quantity <= 0 || listing.quantity > this.MAX_QUANTITY) {
      errors.push(`Quantity must be between 1 and ${this.MAX_QUANTITY}`);
      isValid = false;
    }

    if (listing.pricePerUnit < this.MIN_PRICE || listing.pricePerUnit > this.MAX_PRICE) {
      errors.push(`Price per unit must be between ${this.MIN_PRICE} and ${this.MAX_PRICE}`);
      isValid = false;
    }

    if (listing.totalPrice !== listing.quantity * listing.pricePerUnit) {
      errors.push('Total price calculation mismatch');
      isValid = false;
    }

    return isValid;
  }

  private static detectPriceManipulation(
    listing: MarketListingValidation,
    warnings: string[]
  ): boolean {
    // Check for obvious manipulation patterns
    const suspicious = false;

    if (listing.pricePerUnit >= 999999) {
      warnings.push('Price appears to be artificially inflated');
      return true;
    }

    if (listing.pricePerUnit === 1 && listing.quantity > 100) {
      warnings.push('Very low price with high quantity may indicate market manipulation');
      return true;
    }

    return suspicious;
  }

  private static detectQuantityAbuse(
    listing: MarketListingValidation,
    warnings: string[]
  ): boolean {
    if (listing.quantity > 1000) {
      warnings.push('Large quantity listing may impact market liquidity');
      return true;
    }

    return false;
  }

  private static validateListingExpiration(
    listing: MarketListingValidation,
    errors: string[]
  ): boolean {
    if (listing.expiresAt) {
      const now = new Date();
      const maxExpiration = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

      if (listing.expiresAt > maxExpiration) {
        errors.push('Listing expiration cannot exceed 30 days');
        return true;
      }

      if (listing.expiresAt <= now) {
        errors.push('Listing expiration must be in the future');
        return true;
      }
    }

    return false;
  }

  private static detectMarketSaturation(
    listing: MarketListingValidation,
    warnings: string[]
  ): boolean {
    // This would typically check against current market data
    // For now, just return false
    return false;
  }

  private static detectWashTrading(
    transaction: TradeTransactionValidation,
    warnings: string[]
  ): boolean {
    // Wash trading detection logic would go here
    // Check for circular trading patterns, etc.
    return false;
  }

  private static detectUnusualTransaction(
    transaction: TradeTransactionValidation,
    warnings: string[]
  ): boolean {
    if (transaction.totalAmount > 100000) {
      warnings.push('Unusually large transaction amount');
      return true;
    }

    return false;
  }

  private static detectShillBiddingSetup(
    listing: MarketListingValidation,
    warnings: string[]
  ): boolean {
    // Shill bidding detection logic
    return false;
  }

  private static detectCoordinatedTrading(
    trades: TradeTransactionValidation[],
    warnings: string[]
  ): boolean {
    // Check if multiple trades involve the same parties
    const uniqueBuyers = new Set(trades.map(t => t.buyerId));
    const uniqueSellers = new Set(trades.map(t => t.sellerId));

    if (uniqueBuyers.size === 1 && uniqueSellers.size === 1) {
      warnings.push('Coordinated trading pattern detected');
      return true;
    }

    return false;
  }

  private static detectTradingPatterns(
    trades: Array<{ timestamp: Date; type: 'buy' | 'sell'; amount: number; itemId: string }>,
    warnings: string[]
  ): boolean {
    // Detect patterns like rapid buy/sell cycles
    const buySellPattern = trades.filter(t => t.type === 'buy').length /
                          Math.max(trades.filter(t => t.type === 'sell').length, 1);

    if (buySellPattern > 5 || buySellPattern < 0.2) {
      warnings.push('Unusual buy/sell ratio detected');
      return true;
    }

    return false;
  }

  private static escalateRiskLevel(
    current: 'low' | 'medium' | 'high' | 'critical',
    newLevel: 'low' | 'medium' | 'high' | 'critical'
  ): 'low' | 'medium' | 'high' | 'critical' {
    const levels = { low: 1, medium: 2, high: 3, critical: 4 };
    return levels[current] >= levels[newLevel] ? current : newLevel;
  }
}