// Session management system for user state and authentication
// Handles temporary user data, authentication tokens, and session persistence

import { logger } from '../utils/logger';
import { CONFIG } from '../utils/config';

export interface UserSession {
  sessionId: string;
  userId: string;
  discordId: string;
  username: string;
  createdAt: Date;
  lastActivity: Date;
  expiresAt: Date;
  data: SessionData;
  isActive: boolean;
}

export interface SessionData {
  // User preferences
  preferences?: {
    embedColors?: boolean;
    compactNumbers?: boolean;
    timezone?: string;
    language?: string;
  };

  // Temporary state
  currentActivity?: {
    type: 'exploration' | 'combat' | 'crafting' | 'trading';
    startedAt: Date;
    sectorId?: string;
    targetId?: string;
    progress?: number;
  };

  // Command context
  lastCommand?: {
    name: string;
    timestamp: Date;
    args?: any[];
  };

  // Cooldown tracking
  cooldowns?: Record<string, Date>;

  // Temporary inventory (for trading, etc.)
  tempInventory?: Array<{
    itemId: string;
    quantity: number;
    expiresAt: Date;
  }>;

  // Authentication tokens
  tokens?: {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: Date;
  };

  // Custom data
  metadata?: Record<string, any>;
}

export interface SessionOptions {
  ttl?: number; // Time to live in seconds
  maxSessionsPerUser?: number;
  autoExtend?: boolean; // Extend session on activity
  extendBy?: number; // How much to extend by in seconds
}

export interface SessionStats {
  totalSessions: number;
  activeSessions: number;
  expiredSessions: number;
  averageSessionDuration: number;
}

/**
 * Redis-based session manager for distributed session handling
 */
export class SessionManager {
  private redis: any;
  private defaultOptions: SessionOptions = {
    ttl: CONFIG.REDIS.TTL.USER_SESSION,
    maxSessionsPerUser: 5,
    autoExtend: true,
    extendBy: 1800 // 30 minutes
  };

  constructor(redisClient: any, options: Partial<SessionOptions> = {}) {
    this.redis = redisClient;
    this.defaultOptions = { ...this.defaultOptions, ...options };
  }

  /**
   * Create a new user session
   */
  async createSession(
    userId: string,
    discordId: string,
    username: string,
    initialData: Partial<SessionData> = {},
    options: Partial<SessionOptions> = {}
  ): Promise<UserSession> {
    const sessionId = this.generateSessionId();
    const now = new Date();
    const opts = { ...this.defaultOptions, ...options };

    const session: UserSession = {
      sessionId,
      userId,
      discordId,
      username,
      createdAt: now,
      lastActivity: now,
      expiresAt: new Date(now.getTime() + (opts.ttl || 3600) * 1000),
      data: {
        preferences: {},
        ...initialData
      },
      isActive: true
    };

    try {
      // Store session in Redis
      const sessionKey = this.getSessionKey(sessionId);
      const userSessionsKey = this.getUserSessionsKey(userId);

      const multi = this.redis.multi();

      // Store session data
      multi.setex(sessionKey, opts.ttl || 3600, JSON.stringify(session));

      // Add to user's session list
      multi.sadd(userSessionsKey, sessionId);

      // Clean up old sessions if over limit
      const userSessions = await this.redis.smembers(userSessionsKey);
      if (userSessions.length >= (opts.maxSessionsPerUser || 5)) {
        // Remove oldest sessions
        const sessionsToRemove = userSessions.length - (opts.maxSessionsPerUser || 5) + 1;
        for (let i = 0; i < sessionsToRemove; i++) {
          const oldSessionId = userSessions[i];
          multi.srem(userSessionsKey, oldSessionId);
          multi.del(this.getSessionKey(oldSessionId));
        }
      }

      await multi.exec();

      logger.info(`Created session ${sessionId} for user ${userId}`);
      return session;
    } catch (error) {
      logger.error('Failed to create session:', error);
      throw new Error('Failed to create user session');
    }
  }

  /**
   * Get session by ID
   */
  async getSession(sessionId: string): Promise<UserSession | null> {
    try {
      const sessionKey = this.getSessionKey(sessionId);
      const sessionData = await this.redis.get(sessionKey);

      if (!sessionData) {
        return null;
      }

      const session: UserSession = JSON.parse(sessionData);

      // Convert date strings back to Date objects
      session.createdAt = new Date(session.createdAt);
      session.lastActivity = new Date(session.lastActivity);
      session.expiresAt = new Date(session.expiresAt);

      return session;
    } catch (error) {
      logger.error('Failed to get session:', error);
      return null;
    }
  }

  /**
   * Update session data
   */
  async updateSession(
    sessionId: string,
    updates: Partial<SessionData>,
    extendSession: boolean = true
  ): Promise<UserSession | null> {
    const session = await this.getSession(sessionId);
    if (!session) {
      return null;
    }

    try {
      // Update session data
      session.data = { ...session.data, ...updates };
      session.lastActivity = new Date();

      // Extend session if requested
      if (extendSession && this.defaultOptions.autoExtend) {
        const extendBy = this.defaultOptions.extendBy || 1800;
        session.expiresAt = new Date(session.expiresAt.getTime() + extendBy * 1000);
      }

      // Save updated session
      const sessionKey = this.getSessionKey(sessionId);
      const ttl = Math.ceil((session.expiresAt.getTime() - Date.now()) / 1000);
      await this.redis.setex(sessionKey, Math.max(ttl, 60), JSON.stringify(session));

      return session;
    } catch (error) {
      logger.error('Failed to update session:', error);
      return null;
    }
  }

  /**
   * Destroy a session
   */
  async destroySession(sessionId: string): Promise<boolean> {
    try {
      const session = await this.getSession(sessionId);
      if (!session) {
        return false;
      }

      const sessionKey = this.getSessionKey(sessionId);
      const userSessionsKey = this.getUserSessionsKey(session.userId);

      const multi = this.redis.multi();
      multi.del(sessionKey);
      multi.srem(userSessionsKey, sessionId);
      await multi.exec();

      logger.info(`Destroyed session ${sessionId} for user ${session.userId}`);
      return true;
    } catch (error) {
      logger.error('Failed to destroy session:', error);
      return false;
    }
  }

  /**
   * Get all sessions for a user
   */
  async getUserSessions(userId: string): Promise<UserSession[]> {
    try {
      const userSessionsKey = this.getUserSessionsKey(userId);
      const sessionIds = await this.redis.smembers(userSessionsKey);

      const sessions: UserSession[] = [];
      for (const sessionId of sessionIds) {
        const session = await this.getSession(sessionId);
        if (session) {
          sessions.push(session);
        }
      }

      return sessions;
    } catch (error) {
      logger.error('Failed to get user sessions:', error);
      return [];
    }
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<number> {
    try {
      // This is a simplified cleanup - in production you'd want a more sophisticated approach
      // For now, we'll rely on Redis TTL expiration
      logger.info('Session cleanup completed');
      return 0;
    } catch (error) {
      logger.error('Failed to cleanup sessions:', error);
      return 0;
    }
  }

  /**
   * Get session statistics
   */
  async getStats(): Promise<SessionStats> {
    try {
      // This would aggregate stats from Redis keys
      // For now, return basic structure
      return {
        totalSessions: 0,
        activeSessions: 0,
        expiredSessions: 0,
        averageSessionDuration: 0
      };
    } catch (error) {
      logger.error('Failed to get session stats:', error);
      return {
        totalSessions: 0,
        activeSessions: 0,
        expiredSessions: 0,
        averageSessionDuration: 0
      };
    }
  }

  /**
   * Validate session and check if it's still active
   */
  async validateSession(sessionId: string): Promise<boolean> {
    const session = await this.getSession(sessionId);
    if (!session) {
      return false;
    }

    const now = new Date();
    if (now > session.expiresAt) {
      // Session expired, clean it up
      await this.destroySession(sessionId);
      return false;
    }

    return session.isActive;
  }

  /**
   * Extend session expiration
   */
  async extendSession(sessionId: string, extendBySeconds?: number): Promise<boolean> {
    const session = await this.getSession(sessionId);
    if (!session) {
      return false;
    }

    const extendBy = extendBySeconds || this.defaultOptions.extendBy || 1800;
    session.expiresAt = new Date(session.expiresAt.getTime() + extendBy * 1000);

    try {
      const sessionKey = this.getSessionKey(sessionId);
      const ttl = Math.ceil((session.expiresAt.getTime() - Date.now()) / 1000);
      await this.redis.setex(sessionKey, Math.max(ttl, 60), JSON.stringify(session));
      return true;
    } catch (error) {
      logger.error('Failed to extend session:', error);
      return false;
    }
  }

  /**
   * Set session preference
   */
  async setPreference(sessionId: string, key: keyof SessionData['preferences'], value: any): Promise<boolean> {
    const session = await this.getSession(sessionId);
    if (!session) {
      return false;
    }

    if (!session.data.preferences) {
      session.data.preferences = {};
    }

    (session.data.preferences as any)[key] = value;

    return !!(await this.updateSession(sessionId, session.data, false));
  }

  /**
   * Get session preference
   */
  async getPreference(sessionId: string, key: keyof SessionData['preferences']): Promise<any> {
    const session = await this.getSession(sessionId);
    if (!session || !session.data.preferences) {
      return null;
    }

    return (session.data.preferences as any)[key];
  }

  /**
   * Set temporary data in session
   */
  async setTempData(sessionId: string, key: string, value: any, ttlSeconds: number = 3600): Promise<boolean> {
    const session = await this.getSession(sessionId);
    if (!session) {
      return false;
    }

    if (!session.data.metadata) {
      session.data.metadata = {};
    }

    session.data.metadata[key] = {
      value,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000)
    };

    return !!(await this.updateSession(sessionId, session.data, false));
  }

  /**
   * Get temporary data from session
   */
  async getTempData(sessionId: string, key: string): Promise<any> {
    const session = await this.getSession(sessionId);
    if (!session || !session.data.metadata || !session.data.metadata[key]) {
      return null;
    }

    const tempData = session.data.metadata[key];
    if (new Date() > new Date(tempData.expiresAt)) {
      // Expired, clean it up
      delete session.data.metadata[key];
      await this.updateSession(sessionId, session.data, false);
      return null;
    }

    return tempData.value;
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get Redis key for session
   */
  private getSessionKey(sessionId: string): string {
    return `session:${sessionId}`;
  }

  /**
   * Get Redis key for user's sessions
   */
  private getUserSessionsKey(userId: string): string {
    return `user:${userId}:sessions`;
  }
}

/**
 * Discord-specific session helpers
 */
export class DiscordSessionManager {
  constructor(private sessionManager: SessionManager) {}

  /**
   * Create session from Discord interaction
   */
  async createFromInteraction(interaction: any, initialData: Partial<SessionData> = {}): Promise<UserSession> {
    const userId = interaction.user.id;
    const discordId = interaction.user.id;
    const username = interaction.user.username;

    return this.sessionManager.createSession(userId, discordId, username, initialData);
  }

  /**
   * Get or create session for Discord user
   */
  async getOrCreateSession(interaction: any): Promise<UserSession> {
    // Try to find existing session
    const userId = interaction.user.id;
    const userSessions = await this.sessionManager.getUserSessions(userId);

    const activeSession = userSessions.find(session => session.isActive);
    if (activeSession) {
      return activeSession;
    }

    // Create new session
    return this.createFromInteraction(interaction);
  }

  /**
   * Update session from Discord interaction
   */
  async updateFromInteraction(interaction: any, updates: Partial<SessionData>): Promise<UserSession | null> {
    const session = await this.getOrCreateSession(interaction);
    return this.sessionManager.updateSession(session.sessionId, updates);
  }
}