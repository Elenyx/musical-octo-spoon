// Reputation tracker service
// Manages faction standings and reputation system for players

import { UserRepository } from '../../types/database-types';
import { FactionType, FactionStanding } from '../../types/game-types';
import { logger } from '../../utils/logger';
import { CONFIG } from '../../utils/config';
import { GAME_CONSTANTS } from '../../utils/constants';

export interface ReputationChange {
  faction: FactionType;
  amount: number;
  reason: string;
  timestamp: Date;
}

export interface ReputationLevel {
  level: 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'honored' | 'exalted';
  minReputation: number;
  maxReputation: number;
  description: string;
}

export class ReputationTracker {
  private static readonly REPUTATION_LEVELS: ReputationLevel[] = [
    { level: 'hostile', minReputation: -10000, maxReputation: -5000, description: 'Hostile relations' },
    { level: 'unfriendly', minReputation: -5000, maxReputation: -1000, description: 'Unfriendly relations' },
    { level: 'neutral', minReputation: -1000, maxReputation: 1000, description: 'Neutral relations' },
    { level: 'friendly', minReputation: 1000, maxReputation: 5000, description: 'Friendly relations' },
    { level: 'honored', minReputation: 5000, maxReputation: 10000, description: 'Honored relations' },
    { level: 'exalted', minReputation: 10000, maxReputation: 999999, description: 'Exalted relations' }
  ];

  constructor(
    private userRepository: UserRepository,
    private redisClient?: any // Redis client for caching
  ) {}

  /**
   * Get faction standings for a user
   */
  async getFactionStandings(userId: string): Promise<FactionStanding[]> {
    try {
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const standings = user.factionStandings as FactionStanding[] || [];
      return this.ensureAllFactionsInitialized(standings);
    } catch (error) {
      logger.error('Failed to get faction standings', { error, userId });
      throw error;
    }
  }

  /**
   * Update reputation with a faction
   */
  async updateReputation(userId: string, change: ReputationChange): Promise<FactionStanding> {
    try {
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      let standings = user.factionStandings as FactionStanding[] || [];
      standings = this.ensureAllFactionsInitialized(standings);

      const factionIndex = standings.findIndex(s => s.faction === change.faction);
      if (factionIndex === -1) {
        throw new Error(`Faction ${change.faction} not found in standings`);
      }

      const standing = standings[factionIndex]!;

      // Update reputation
      standing.reputation += change.amount;
      standing.lastUpdated = new Date();

      // Update level based on new reputation
      standing.level = this.calculateReputationLevel(standing.reputation);

      // Save to database
      await this.userRepository.update(userId, {
        factionStandings: standings
      });

      // Clear cache if using Redis
      if (this.redisClient) {
        await this.redisClient.del(`user:${userId}:faction_standings`);
      }

      logger.info(`Updated reputation for user ${userId} with ${change.faction}: ${change.amount} (${change.reason})`);

      return standings[factionIndex]!;
    } catch (error) {
      logger.error('Failed to update reputation', { error, userId, change });
      throw error;
    }
  }

  /**
   * Get reputation level for a specific faction
   */
  async getFactionStanding(userId: string, faction: FactionType): Promise<FactionStanding | null> {
    try {
      const standings = await this.getFactionStandings(userId);
      return standings.find(s => s.faction === faction) || null;
    } catch (error) {
      logger.error('Failed to get faction standing', { error, userId, faction });
      throw error;
    }
  }

  /**
   * Bulk update reputation for multiple factions
   */
  async bulkUpdateReputation(userId: string, changes: ReputationChange[]): Promise<FactionStanding[]> {
    try {
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      let standings = user.factionStandings as FactionStanding[] || [];
      standings = this.ensureAllFactionsInitialized(standings);

      for (const change of changes) {
        const factionIndex = standings.findIndex(s => s.faction === change.faction);
        if (factionIndex !== -1) {
          const standing = standings[factionIndex]!;
          standing.reputation += change.amount;
          standing.lastUpdated = new Date();
          standing.level = this.calculateReputationLevel(standing.reputation);
        }
      }

      // Save to database
      await this.userRepository.update(userId, {
        factionStandings: standings
      });

      // Clear cache
      if (this.redisClient) {
        await this.redisClient.del(`user:${userId}:faction_standings`);
      }

      logger.info(`Bulk updated reputation for user ${userId}: ${changes.length} changes`);

      return standings;
    } catch (error) {
      logger.error('Failed to bulk update reputation', { error, userId, changes });
      throw error;
    }
  }

  /**
   * Reset reputation with a faction (admin function)
   */
  async resetFactionReputation(userId: string, faction: FactionType): Promise<FactionStanding> {
    try {
      const change: ReputationChange = {
        faction,
        amount: -999999, // Large negative to reset to minimum
        reason: 'Admin reset',
        timestamp: new Date()
      };

      const standing = await this.updateReputation(userId, change);

      // Actually set to neutral (0)
      const user = await this.userRepository.findById(userId);
      let standings = user!.factionStandings as FactionStanding[];
      const factionIndex = standings.findIndex(s => s.faction === faction);
      if (factionIndex !== -1) {
        const standing = standings[factionIndex]!;
        standing.reputation = 0;
        standing.level = 'neutral';

        await this.userRepository.update(userId, {
          factionStandings: standings
        });

        logger.info(`Reset reputation for user ${userId} with ${faction}`);
        return standing;
      }

      throw new Error(`Faction ${faction} not found`);
    } catch (error) {
      logger.error('Failed to reset faction reputation', { error, userId, faction });
      throw error;
    }
  }

  /**
   * Get reputation rewards/bonuses based on standing
   */
  getReputationBonuses(standing: FactionStanding): {
    tradeDiscount: number;
    missionBonus: number;
    accessLevel: 'none' | 'basic' | 'advanced' | 'elite';
  } {
    switch (standing.level) {
      case 'hostile':
        return { tradeDiscount: 0, missionBonus: -0.2, accessLevel: 'none' };
      case 'unfriendly':
        return { tradeDiscount: 0, missionBonus: -0.1, accessLevel: 'none' };
      case 'neutral':
        return { tradeDiscount: 0, missionBonus: 0, accessLevel: 'basic' };
      case 'friendly':
        return { tradeDiscount: 0.05, missionBonus: 0.1, accessLevel: 'basic' };
      case 'honored':
        return { tradeDiscount: 0.1, missionBonus: 0.2, accessLevel: 'advanced' };
      case 'exalted':
        return { tradeDiscount: 0.15, missionBonus: 0.3, accessLevel: 'elite' };
      default:
        return { tradeDiscount: 0, missionBonus: 0, accessLevel: 'basic' };
    }
  }

  /**
   * Get faction display name
   */
  getFactionDisplayName(faction: FactionType): string {
    return GAME_CONSTANTS.FACTIONS[faction.toUpperCase() as keyof typeof GAME_CONSTANTS.FACTIONS] || faction;
  }

  /**
   * Ensure all factions are initialized for a user
   */
  private ensureAllFactionsInitialized(standings: FactionStanding[]): FactionStanding[] {
    const factions: FactionType[] = [
      'united_earth_federation',
      'solar_corporation',
      'nexium_miners_guild',
      'free_traders_alliance',
      'pirate_clans',
      'ancient_aliens'
    ];

    const initializedStandings = [...standings];

    for (const faction of factions) {
      if (!initializedStandings.find(s => s.faction === faction)) {
        initializedStandings.push({
          faction,
          reputation: 0,
          level: 'neutral',
          lastUpdated: new Date()
        });
      }
    }

    return initializedStandings;
  }

  /**
   * Calculate reputation level from reputation value
   */
  private calculateReputationLevel(reputation: number): 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'honored' | 'exalted' {
    for (const level of ReputationTracker.REPUTATION_LEVELS) {
      if (reputation >= level.minReputation && reputation <= level.maxReputation) {
        return level.level;
      }
    }
    return 'neutral'; // fallback
  }
}