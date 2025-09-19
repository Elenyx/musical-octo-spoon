// Authentication middleware for Discord bot interactions
// Validates user existence, creates new users, and manages sessions

import { ChatInputCommandInteraction, ButtonInteraction, SelectMenuInteraction, AutocompleteInteraction } from 'discord.js';
import { UserRepositoryImpl } from '../database/repositories/user-repository';
import { SessionManager } from '../cache/session-manager';
import { logger } from '../utils/logger';
import prisma from '../database/client';

export interface AuthenticatedInteraction extends ChatInputCommandInteraction {
  userData: any;
  session: any;
}

export interface AuthResult {
  success: boolean;
  user?: any;
  session?: any;
  error?: string;
}

/**
 * Authentication middleware class
 * Handles user validation and session management for all interactions
 */
export class AuthMiddleware {
  private userRepository: UserRepositoryImpl;
  private sessionManager: SessionManager;

  constructor(redisClient?: any) {
    this.userRepository = new UserRepositoryImpl(prisma);
    // For now, create a mock Redis client if none provided
    const mockRedis = redisClient || this.createMockRedis();
    this.sessionManager = new SessionManager(mockRedis);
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
   * Authenticate a Discord interaction
   * Creates user if they don't exist, validates session
   */
  async authenticate(interaction: ChatInputCommandInteraction | ButtonInteraction | SelectMenuInteraction | AutocompleteInteraction): Promise<AuthResult> {
    try {
      const discordUser = interaction.user;
      const discordId = discordUser.id;
      const username = discordUser.username;

      // Check if user exists in database
      let user = await this.userRepository.findByDiscordId(discordId);

      if (!user) {
        // Create new user
        logger.info(`Creating new user: ${username} (${discordId})`);
        user = await this.userRepository.create({
          discordId,
          username,
          credits: 1000, // Starting credits
          experience: 0,
          level: 1,
          energy: 100,
          maxEnergy: 100,
          fuel: 50,
          maxFuel: 50
        });
      } else {
        // Update last active timestamp
        await this.userRepository.update(user.id, {
          lastActive: new Date(),
          username // Update username in case it changed
        });
      }

      // Get or create session
      const userSessions = await this.sessionManager.getUserSessions(user.id);
      let session = userSessions.find(s => s.isActive);

      if (!session) {
        session = await this.sessionManager.createSession(
          user.id,
          discordId,
          username
        );
      } else {
        // Extend session activity
        await this.sessionManager.extendSession(session.sessionId);
      }

      return {
        success: true,
        user,
        session
      };

    } catch (error) {
      logger.error('Authentication error:', error);
      return {
        success: false,
        error: 'Failed to authenticate user'
      };
    }
  }

  /**
   * Validate user permissions for admin commands
   */
  async validateAdminAccess(userId: string): Promise<boolean> {
    try {
      // In a real implementation, you'd check user roles or a permissions table
      // For now, we'll use a simple check based on user level or a hardcoded list
      const user = await this.userRepository.findById(userId);

      if (!user) {
        return false;
      }

      // Example: Admin access for users above level 10
      // You could also check Discord roles here
      return user.level >= 10;

    } catch (error) {
      logger.error('Admin validation error:', error);
      return false;
    }
  }

  /**
   * Get user data for authenticated interactions
   */
  async getUserData(discordId: string) {
    try {
      const user = await this.userRepository.findByDiscordId(discordId);
      if (!user) return null;

      const userSessions = await this.sessionManager.getUserSessions(user.id);
      const session = userSessions.find(s => s.isActive);

      return {
        user,
        session
      };
    } catch (error) {
      logger.error('Error getting user data:', error);
      return null;
    }
  }
}

// Singleton instance
export const authMiddleware = new AuthMiddleware();

// Convenience function for quick authentication
export async function authenticateUser(interaction: ChatInputCommandInteraction | ButtonInteraction | SelectMenuInteraction | AutocompleteInteraction): Promise<AuthResult> {
  return authMiddleware.authenticate(interaction);
}