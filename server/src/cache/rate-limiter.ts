// Rate limiting system for Discord bot commands and API calls
// Prevents spam, abuse, and ensures fair usage across the platform

import { logger } from '../utils/logger';
import { CONFIG } from '../utils/config';

export interface RateLimitRule {
  key: string;
  maxRequests: number;
  windowMs: number; // Time window in milliseconds
  blockDurationMs?: number; // How long to block after exceeding limit
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: Date;
  blockedUntil?: Date;
}

export interface RateLimitStatus {
  totalRequests: number;
  blockedRequests: number;
  activeBlocks: number;
}

/**
 * Distributed rate limiter using Redis
 * Handles command spam prevention and API abuse protection
 */
export class RateLimiter {
  private redis: any;
  private defaultRules: Map<string, RateLimitRule> = new Map();

  constructor(redisClient: any) {
    this.redis = redisClient;
    this.initializeDefaultRules();
  }

  /**
   * Initialize default rate limiting rules
   */
  private initializeDefaultRules(): void {
    // Global command rate limits
    this.defaultRules.set('global_commands', {
      key: 'global:commands',
      maxRequests: CONFIG.RATE_LIMITS.COMMANDS_PER_MINUTE,
      windowMs: 60000, // 1 minute
      blockDurationMs: 300000 // 5 minutes
    });

    // User-specific command limits
    this.defaultRules.set('user_commands', {
      key: 'user:{userId}:commands',
      maxRequests: 30,
      windowMs: 60000,
      blockDurationMs: 120000 // 2 minutes
    });

    // Market transaction limits
    this.defaultRules.set('market_transactions', {
      key: 'user:{userId}:market',
      maxRequests: CONFIG.RATE_LIMITS.MARKET_TRANSACTIONS_PER_HOUR,
      windowMs: 3600000, // 1 hour
      blockDurationMs: 1800000 // 30 minutes
    });

    // Exploration action limits
    this.defaultRules.set('exploration_actions', {
      key: 'user:{userId}:exploration',
      maxRequests: CONFIG.RATE_LIMITS.EXPLORATION_ACTIONS_PER_HOUR,
      windowMs: 3600000,
      blockDurationMs: 900000 // 15 minutes
    });

    // API endpoint limits
    this.defaultRules.set('api_requests', {
      key: 'user:{userId}:api',
      maxRequests: 100,
      windowMs: 60000,
      blockDurationMs: 600000 // 10 minutes
    });
  }

  /**
   * Check if a request is allowed under rate limiting rules
   */
  async checkLimit(
    ruleName: string,
    userId: string,
    customKey?: string
  ): Promise<RateLimitResult> {
    const rule = this.defaultRules.get(ruleName);
    if (!rule) {
      logger.warn(`Rate limit rule '${ruleName}' not found, allowing request`);
      return {
        allowed: true,
        remaining: 999,
        resetTime: new Date(Date.now() + 60000)
      };
    }

    const key = this.buildKey(rule.key, { userId }, customKey);
    const now = Date.now();
    const windowStart = now - rule.windowMs;

    try {
      // Use Redis sorted set to track requests
      const multi = this.redis.multi();

      // Remove old entries outside the time window
      multi.zremrangebyscore(key, 0, windowStart);

      // Count current requests in window
      multi.zcount(key, windowStart, now);

      // Add current request
      multi.zadd(key, now, now.toString());

      // Set expiration on the key
      multi.expire(key, Math.ceil(rule.windowMs / 1000) + 60);

      const results = await multi.exec();
      const currentCount = results[1][1];

      const remaining = Math.max(0, rule.maxRequests - currentCount);
      const allowed = currentCount < rule.maxRequests;

      if (!allowed) {
        // Check if user is already blocked
        const blockKey = `${key}:blocked`;
        const blockedUntil = await this.redis.get(blockKey);

        if (blockedUntil && parseInt(blockedUntil) > now) {
          return {
            allowed: false,
            remaining: 0,
            resetTime: new Date(parseInt(blockedUntil)),
            blockedUntil: new Date(parseInt(blockedUntil))
          };
        }

        // Apply block
        if (rule.blockDurationMs) {
          await this.redis.setex(blockKey, Math.ceil(rule.blockDurationMs / 1000), (now + rule.blockDurationMs).toString());
          logger.warn(`Rate limit exceeded for ${key}, blocking for ${rule.blockDurationMs}ms`);
        }
      }

      return {
        allowed,
        remaining,
        resetTime: new Date(now + rule.windowMs)
      };
    } catch (error) {
      logger.error('Rate limiter error:', error);
      // Fail open - allow request if Redis is down
      return {
        allowed: true,
        remaining: 999,
        resetTime: new Date(now + 60000)
      };
    }
  }

  /**
   * Check multiple rate limits at once
   */
  async checkMultipleLimits(
    rules: Array<{ ruleName: string; userId: string; customKey?: string }>
  ): Promise<RateLimitResult[]> {
    const promises = rules.map(({ ruleName, userId, customKey }) =>
      this.checkLimit(ruleName, userId, customKey)
    );

    return Promise.all(promises);
  }

  /**
   * Get rate limit status for monitoring
   */
  async getStatus(): Promise<RateLimitStatus> {
    try {
      // This would aggregate stats from Redis
      // For now, return basic structure
      return {
        totalRequests: 0,
        blockedRequests: 0,
        activeBlocks: 0
      };
    } catch (error) {
      logger.error('Failed to get rate limiter status:', error);
      return {
        totalRequests: 0,
        blockedRequests: 0,
        activeBlocks: 0
      };
    }
  }

  /**
   * Clear rate limit data for a specific key
   */
  async clearLimit(key: string): Promise<void> {
    try {
      await this.redis.del(key);
      await this.redis.del(`${key}:blocked`);
    } catch (error) {
      logger.error('Failed to clear rate limit:', error);
    }
  }

  /**
   * Add a custom rate limit rule
   */
  addRule(name: string, rule: RateLimitRule): void {
    this.defaultRules.set(name, rule);
  }

  /**
   * Remove a rate limit rule
   */
  removeRule(name: string): void {
    this.defaultRules.delete(name);
  }

  /**
   * Build Redis key with parameter substitution
   */
  private buildKey(template: string, params: Record<string, string>, customKey?: string): string {
    let key = template;

    // Replace parameters in template
    Object.entries(params).forEach(([param, value]) => {
      key = key.replace(`{${param}}`, value);
    });

    // Append custom key if provided
    if (customKey) {
      key = `${key}:${customKey}`;
    }

    return `ratelimit:${key}`;
  }
}

/**
 * Middleware function for Express-like request handling
 */
export function createRateLimitMiddleware(
  rateLimiter: RateLimiter,
  ruleName: string,
  getUserId: (req: any) => string,
  getCustomKey?: (req: any) => string
) {
  return async (req: any, res: any, next: any) => {
    try {
      const userId = getUserId(req);
      const customKey = getCustomKey ? getCustomKey(req) : undefined;

      const result = await rateLimiter.checkLimit(ruleName, userId, customKey);

      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': result.allowed ? 'allowed' : 'blocked',
        'X-RateLimit-Remaining': result.remaining,
        'X-RateLimit-Reset': result.resetTime.toISOString()
      });

      if (!result.allowed) {
        if (result.blockedUntil) {
          res.set('X-RateLimit-Blocked-Until', result.blockedUntil.toISOString());
        }

        return res.status(429).json({
          error: 'Rate limit exceeded',
          retryAfter: Math.ceil((result.resetTime.getTime() - Date.now()) / 1000)
        });
      }

      next();
    } catch (error) {
      logger.error('Rate limit middleware error:', error);
      next();
    }
  };
}

/**
 * Discord-specific rate limit helpers
 */
export class DiscordRateLimiter {
  constructor(private rateLimiter: RateLimiter) {}

  /**
   * Check command rate limit for Discord interaction
   */
  async checkCommandLimit(interaction: any): Promise<RateLimitResult> {
    const userId = interaction.user.id;
    const commandName = interaction.commandName;

    return this.rateLimiter.checkLimit('user_commands', userId, commandName);
  }

  /**
   * Check global command rate limit
   */
  async checkGlobalLimit(): Promise<RateLimitResult> {
    return this.rateLimiter.checkLimit('global_commands', 'global');
  }

  /**
   * Check market transaction limit
   */
  async checkMarketLimit(userId: string): Promise<RateLimitResult> {
    return this.rateLimiter.checkLimit('market_transactions', userId);
  }

  /**
   * Check exploration action limit
   */
  async checkExplorationLimit(userId: string): Promise<RateLimitResult> {
    return this.rateLimiter.checkLimit('exploration_actions', userId);
  }
}