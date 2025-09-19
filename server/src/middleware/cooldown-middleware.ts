// Cooldown middleware for Discord bot commands
// Prevents spam and ensures fair usage with Redis-based rate limiting

import { ChatInputCommandInteraction, ButtonInteraction, SelectMenuInteraction, AutocompleteInteraction } from 'discord.js';
import { RateLimiter, RateLimitResult } from '../cache/rate-limiter';
import { logger } from '../utils/logger';
import { CONFIG } from '../utils/config';

export interface CooldownResult {
  allowed: boolean;
  remainingTime?: number;
  resetTime?: Date;
  error?: string;
}

export interface CooldownOptions {
  commandName?: string;
  customRule?: string;
  bypassAdmin?: boolean;
}

/**
 * Cooldown middleware class
 * Handles rate limiting for all bot interactions
 */
export class CooldownMiddleware {
  private rateLimiter: RateLimiter;

  constructor(redisClient?: any) {
    // For now, create a mock Redis client if none provided
    const mockRedis = redisClient || this.createMockRedis();
    this.rateLimiter = new RateLimiter(mockRedis);
  }

  /**
   * Create a mock Redis client for development
   */
  private createMockRedis() {
    const store = new Map();

    return {
      get: async (key: string) => store.get(key),
      set: async (key: string, value: any) => store.set(key, value),
      setex: async (key: string, ttl: number, value: any) => store.set(key, value),
      del: async (key: string) => store.delete(key),
      sadd: async (key: string, value: any) => {
        if (!store.has(key)) store.set(key, new Set());
        (store.get(key) as Set<any>).add(value);
      },
      srem: async (key: string, value: any) => {
        const set = store.get(key) as Set<any>;
        if (set) set.delete(value);
      },
      smembers: async (key: string) => Array.from(store.get(key) || []),
      multi: () => ({
        setex: (key: string, ttl: number, value: any) => store.set(key, value),
        sadd: (key: string, value: any) => {
          if (!store.has(key)) store.set(key, new Set());
          (store.get(key) as Set<any>).add(value);
        },
        srem: (key: string, value: any) => {
          const set = store.get(key) as Set<any>;
          if (set) set.delete(value);
        },
        del: (key: string) => store.delete(key),
        exec: async () => {}
      })
    };
  }

  /**
   * Check cooldown for a Discord interaction
   */
  async checkCooldown(
    interaction: ChatInputCommandInteraction | ButtonInteraction | SelectMenuInteraction | AutocompleteInteraction,
    options: CooldownOptions = {}
  ): Promise<CooldownResult> {
    try {
      const userId = interaction.user.id;
      const commandName = options.commandName || this.extractCommandName(interaction);

      // Determine which rate limit rule to use
      let ruleName = 'user_commands'; // Default rule

      if (options.customRule) {
        ruleName = options.customRule;
      } else if (commandName) {
        // Use specific rules for different command types
        if (commandName.includes('market') || commandName.includes('trade')) {
          ruleName = 'market_transactions';
        } else if (commandName.includes('explore') || commandName.includes('mine') || commandName.includes('scan')) {
          ruleName = 'exploration_actions';
        }
      }

      // Check rate limit
      const result = await this.rateLimiter.checkLimit(ruleName, userId);

      if (!result.allowed) {
        const remainingTime = result.resetTime ? Math.ceil((result.resetTime.getTime() - Date.now()) / 1000) : 0;

        logger.warn(`Rate limit exceeded for user ${userId} on ${ruleName}`);

        return {
          allowed: false,
          remainingTime,
          resetTime: result.resetTime,
          error: `You're doing that too often! Please wait ${remainingTime} seconds before trying again.`
        };
      }

      return {
        allowed: true,
        remainingTime: result.remaining
      };

    } catch (error) {
      logger.error('Cooldown check error:', error);
      // Allow the request to proceed if there's an error with rate limiting
      return {
        allowed: true,
        error: 'Rate limiting temporarily unavailable'
      };
    }
  }

  /**
   * Extract command name from interaction
   */
  private extractCommandName(interaction: ChatInputCommandInteraction | ButtonInteraction | SelectMenuInteraction | AutocompleteInteraction): string {
    if (interaction.isChatInputCommand()) {
      return interaction.commandName;
    } else if (interaction.isButton()) {
      // Extract action from customId (format: action:param)
      const parts = interaction.customId.split(':');
      return parts[0] || 'button';
    } else if (interaction.isSelectMenu()) {
      const parts = interaction.customId.split(':');
      return parts[0] || 'select';
    } else if (interaction.isAutocomplete()) {
      return interaction.commandName;
    }

    return 'unknown';
  }

  /**
   * Get rate limit status for a user
   */
  async getRateLimitStatus(userId: string, ruleName: string = 'user_commands'): Promise<RateLimitResult | null> {
    try {
      return await this.rateLimiter.checkLimit(ruleName, userId);
    } catch (error) {
      logger.error('Error getting rate limit status:', error);
      return null;
    }
  }

  /**
   * Reset rate limit for a user (admin function)
   */
  async resetRateLimit(userId: string, ruleName?: string): Promise<boolean> {
    try {
      // This would require additional methods in RateLimiter
      // For now, we'll just log the attempt
      logger.info(`Rate limit reset requested for user ${userId}`);
      return true;
    } catch (error) {
      logger.error('Error resetting rate limit:', error);
      return false;
    }
  }

  /**
   * Get cooldown configuration
   */
  getCooldownConfig() {
    return {
      commandsPerMinute: CONFIG.RATE_LIMITS.COMMANDS_PER_MINUTE,
      marketTransactionsPerHour: CONFIG.RATE_LIMITS.MARKET_TRANSACTIONS_PER_HOUR,
      explorationActionsPerHour: CONFIG.RATE_LIMITS.EXPLORATION_ACTIONS_PER_HOUR
    };
  }
}

// Singleton instance
export const cooldownMiddleware = new CooldownMiddleware();

// Convenience function for quick cooldown check
export async function checkCooldown(
  interaction: ChatInputCommandInteraction | ButtonInteraction | SelectMenuInteraction | AutocompleteInteraction,
  options?: CooldownOptions
): Promise<CooldownResult> {
  return cooldownMiddleware.checkCooldown(interaction, options);
}