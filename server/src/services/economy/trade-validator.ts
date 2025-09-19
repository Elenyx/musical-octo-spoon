// Trade validator service
// Prevents exploits and validates all trading transactions

import { logger } from '../../utils/logger';
import { CONFIG } from '../../utils/config';

export interface TradeValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface TradeRequest {
  userId: string;
  itemId: string;
  quantity: number;
  pricePerUnit: number;
  tradeType: 'buy' | 'sell' | 'market_listing';
  targetUserId?: string; // for direct trades
}

export interface RateLimitInfo {
  userId: string;
  action: string;
  count: number;
  resetTime: Date;
}

export class TradeValidator {
  private rateLimits: Map<string, RateLimitInfo> = new Map();
  private readonly RATE_LIMIT_WINDOWS = {
    MARKET_TRANSACTIONS: 60 * 1000, // 1 minute
    SHOP_TRANSACTIONS: 30 * 1000,   // 30 seconds
    PRICE_CHECKS: 10 * 1000         // 10 seconds
  };

  private readonly MAX_RATES = {
    MARKET_TRANSACTIONS_PER_MINUTE: CONFIG.RATE_LIMITS.MARKET_TRANSACTIONS_PER_HOUR / 60,
    SHOP_TRANSACTIONS_PER_MINUTE: 10,
    PRICE_CHECKS_PER_MINUTE: 20
  };

  /**
   * Validate a trade request
   */
  async validateTrade(trade: TradeRequest): Promise<TradeValidationResult> {
    const result: TradeValidationResult = {
      isValid: true,
      errors: [],
      warnings: []
    };

    try {
      // Check rate limits
      const rateLimitCheck = await this.checkRateLimit(trade.userId, trade.tradeType);
      if (!rateLimitCheck.isValid) {
        result.isValid = false;
        result.errors.push(rateLimitCheck.error || 'Rate limit exceeded');
        return result;
      }

      // Validate basic parameters
      if (!this.validateBasicParameters(trade, result)) {
        result.isValid = false;
        return result;
      }

      // Validate price reasonableness
      if (!this.validatePriceReasonableness(trade, result)) {
        result.isValid = false;
        return result;
      }

      // Check for suspicious patterns
      await this.checkSuspiciousPatterns(trade, result);

      // Additional validations based on trade type
      switch (trade.tradeType) {
        case 'market_listing':
          await this.validateMarketListing(trade, result);
          break;
        case 'buy':
        case 'sell':
          await this.validateDirectTrade(trade, result);
          break;
      }

    } catch (error) {
      logger.error('Trade validation failed with error', { error, trade });
      result.isValid = false;
      result.errors.push('Validation system error');
    }

    return result;
  }

  /**
   * Check rate limiting for user actions
   */
  private async checkRateLimit(userId: string, action: string): Promise<{ isValid: boolean; error?: string }> {
    const key = `${userId}:${action}`;
    const now = Date.now();

    let limitInfo = this.rateLimits.get(key);
    if (!limitInfo || now > limitInfo.resetTime.getTime()) {
      // Reset or create new limit info
      const windowMs = this.getRateLimitWindow(action);
      limitInfo = {
        userId,
        action,
        count: 0,
        resetTime: new Date(now + windowMs)
      };
    }

    limitInfo.count++;

    // Check if limit exceeded
    const maxRate = this.getMaxRate(action);
    if (limitInfo.count > maxRate) {
      const resetInSeconds = Math.ceil((limitInfo.resetTime.getTime() - now) / 1000);
      return {
        isValid: false,
        error: `Rate limit exceeded. Try again in ${resetInSeconds} seconds.`
      };
    }

    this.rateLimits.set(key, limitInfo);
    return { isValid: true };
  }

  /**
   * Validate basic trade parameters
   */
  private validateBasicParameters(trade: TradeRequest, result: TradeValidationResult): boolean {
    if (!trade.userId || typeof trade.userId !== 'string') {
      result.errors.push('Invalid user ID');
      return false;
    }

    if (!trade.itemId || typeof trade.itemId !== 'string') {
      result.errors.push('Invalid item ID');
      return false;
    }

    if (!Number.isInteger(trade.quantity) || trade.quantity <= 0 || trade.quantity > 10000) {
      result.errors.push('Invalid quantity (must be 1-10000)');
      return false;
    }

    if (!Number.isFinite(trade.pricePerUnit) || trade.pricePerUnit <= 0 || trade.pricePerUnit > 1000000) {
      result.errors.push('Invalid price per unit (must be 1-1000000)');
      return false;
    }

    const totalValue = trade.quantity * trade.pricePerUnit;
    if (totalValue > 10000000) { // 10M credit limit
      result.errors.push('Total trade value exceeds maximum allowed (10,000,000 credits)');
      return false;
    }

    return true;
  }

  /**
   * Validate price reasonableness compared to market
   */
  private validatePriceReasonableness(trade: TradeRequest, result: TradeValidationResult): boolean {
    // This would typically check against market analytics
    // For now, we'll do basic sanity checks

    // Warn on extremely high or low prices
    if (trade.pricePerUnit > 100000) {
      result.warnings.push('Price is extremely high - please verify');
    }

    if (trade.pricePerUnit < 1) {
      result.errors.push('Price cannot be less than 1 credit');
      return false;
    }

    // Check for obvious price manipulation (like 999999)
    if (trade.pricePerUnit >= 999999) {
      result.errors.push('Invalid price - appears to be price manipulation');
      return false;
    }

    return true;
  }

  /**
   * Check for suspicious trading patterns
   */
  private async checkSuspiciousPatterns(trade: TradeRequest, result: TradeValidationResult): Promise<void> {
    // Check for rapid price changes
    // Check for self-trading attempts
    // Check for coordinated trading

    if (trade.targetUserId === trade.userId) {
      result.errors.push('Cannot trade with yourself');
      return;
    }

    // Additional pattern checks would go here
    // - Check user's recent trade history
    // - Detect wash trading
    // - Monitor for market manipulation
  }

  /**
   * Validate market listing specific rules
   */
  private async validateMarketListing(trade: TradeRequest, result: TradeValidationResult): Promise<void> {
    // Market listings have additional rules
    if (trade.quantity < 1) {
      result.errors.push('Market listings must have at least 1 item');
    }

    // Check if user has the items (would need inventory check)
    // Check listing fees
    // Check expiration times
  }

  /**
   * Validate direct trade rules
   */
  private async validateDirectTrade(trade: TradeRequest, result: TradeValidationResult): Promise<void> {
    if (!trade.targetUserId) {
      result.errors.push('Direct trades require a target user');
      return;
    }

    // Check if target user exists and is valid
    // Check if both users are online/eligible
    // Check trade limits between users
  }

  /**
   * Get rate limit window for action
   */
  private getRateLimitWindow(action: string): number {
    switch (action) {
      case 'market_listing':
        return this.RATE_LIMIT_WINDOWS.MARKET_TRANSACTIONS;
      case 'buy':
      case 'sell':
        return this.RATE_LIMIT_WINDOWS.SHOP_TRANSACTIONS;
      default:
        return this.RATE_LIMIT_WINDOWS.PRICE_CHECKS;
    }
  }

  /**
   * Get maximum rate for action
   */
  private getMaxRate(action: string): number {
    switch (action) {
      case 'market_listing':
        return this.MAX_RATES.MARKET_TRANSACTIONS_PER_MINUTE;
      case 'buy':
      case 'sell':
        return this.MAX_RATES.SHOP_TRANSACTIONS_PER_MINUTE;
      default:
        return this.MAX_RATES.PRICE_CHECKS_PER_MINUTE;
    }
  }

  /**
   * Clean up expired rate limit entries
   */
  cleanupExpiredLimits(): void {
    const now = Date.now();
    for (const [key, info] of this.rateLimits.entries()) {
      if (now > info.resetTime.getTime()) {
        this.rateLimits.delete(key);
      }
    }
  }

  /**
   * Get current rate limit status for user
   */
  getRateLimitStatus(userId: string, action: string): RateLimitInfo | null {
    const key = `${userId}:${action}`;
    return this.rateLimits.get(key) || null;
  }

  /**
   * Validate bulk trades (for market operations)
   */
  async validateBulkTrades(trades: TradeRequest[]): Promise<TradeValidationResult> {
    const result: TradeValidationResult = {
      isValid: true,
      errors: [],
      warnings: []
    };

    if (trades.length > 50) {
      result.isValid = false;
      result.errors.push('Too many trades in bulk operation (max 50)');
      return result;
    }

    for (const trade of trades) {
      const singleResult = await this.validateTrade(trade);
      if (!singleResult.isValid) {
        result.isValid = false;
        result.errors.push(...singleResult.errors.map(err => `Trade error: ${err}`));
        result.warnings.push(...singleResult.warnings);
      }
    }

    return result;
  }
}