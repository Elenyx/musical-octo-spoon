// Guild manager service
// Handles space corporation (guild) management, member operations, and guild progression

import { Guild, GuildMember, GuildRepository } from '../../types/database-types';
import { UserRepository } from '../../types/database-types';
import { logger } from '../../utils/logger';
import { CONFIG } from '../../utils/config';
import { GAME_CONSTANTS } from '../../utils/constants';

export interface GuildCreationData {
  name: string;
  description?: string;
  leaderId: string;
}

export interface GuildUpgradeResult {
  success: boolean;
  newLevel: number;
  cost: number;
  treasuryRemaining: number;
}

export interface GuildContributionResult {
  success: boolean;
  contributionAdded: number;
  experienceGained: number;
  levelUp?: boolean;
}

export class GuildManager {
  constructor(
    private guildRepository: GuildRepository,
    private userRepository: UserRepository
  ) {}

  /**
   * Create a new space corporation (guild)
   */
  async createGuild(data: GuildCreationData): Promise<Guild> {
    try {
      // Validate guild name
      if (!data.name || data.name.trim().length < 3) {
        throw new Error('Guild name must be at least 3 characters long');
      }

      if (data.name.length > 50) {
        throw new Error('Guild name cannot exceed 50 characters');
      }

      // Check if guild name already exists
      const existingGuild = await this.guildRepository.findByName(data.name.trim());
      if (existingGuild) {
        throw new Error('A guild with this name already exists');
      }

      // Check if leader already leads another guild
      const leaderGuilds = await this.guildRepository.findByLeaderId(data.leaderId);
      if (leaderGuilds.length > 0) {
        throw new Error('You are already leading another guild');
      }

      // Check if leader has enough credits
      const leader = await this.userRepository.findById(data.leaderId);
      if (!leader) {
        throw new Error('Leader not found');
      }

      if (leader.credits < GAME_CONSTANTS.GUILD_CREATION_COST) {
        throw new Error(`Insufficient credits. Guild creation costs ${GAME_CONSTANTS.GUILD_CREATION_COST} credits`);
      }

      // Deduct creation cost
      await this.userRepository.update(data.leaderId, {
        credits: leader.credits - GAME_CONSTANTS.GUILD_CREATION_COST
      });

      // Create the guild
      const guild = await this.guildRepository.create({
        name: data.name.trim(),
        description: data.description?.trim() || null,
        leaderId: data.leaderId,
        memberCount: 1,
        maxMembers: GAME_CONSTANTS.MAX_GUILD_MEMBERS,
        level: 1,
        experience: 0,
        treasury: 0,
        reputation: 0
      });

      // Add leader as member
      await this.guildRepository.addMember(guild.id, data.leaderId, 'leader');

      logger.info(`Guild created: ${guild.name} by ${leader.username}`);
      return guild;
    } catch (error) {
      logger.error('Failed to create guild', { error, data });
      throw error;
    }
  }

  /**
   * Join an existing guild
   */
  async joinGuild(guildId: string, userId: string): Promise<GuildMember> {
    try {
      const guild = await this.guildRepository.findById(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      if (guild.memberCount >= guild.maxMembers) {
        throw new Error('Guild is at maximum capacity');
      }

      // Check if user is already in a guild
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Note: This check would need to be implemented in the repository
      // For now, we'll assume the repository handles uniqueness

      const member = await this.guildRepository.addMember(guildId, userId, 'recruit');

      // Update member count
      await this.guildRepository.update(guildId, {
        memberCount: guild.memberCount + 1
      });

      logger.info(`User ${user.username} joined guild ${guild.name}`);
      return member;
    } catch (error) {
      logger.error('Failed to join guild', { error, guildId, userId });
      throw error;
    }
  }

  /**
   * Leave a guild
   */
  async leaveGuild(guildId: string, userId: string): Promise<void> {
    try {
      const guild = await this.guildRepository.findById(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      const members = await this.guildRepository.getMembers(guildId);
      const member = members.find(m => m.userId === userId);

      if (!member) {
        throw new Error('You are not a member of this guild');
      }

      if (member.role === 'leader') {
        throw new Error('Guild leader cannot leave. Transfer leadership first or disband the guild');
      }

      await this.guildRepository.removeMember(guildId, userId);

      // Update member count
      await this.guildRepository.update(guildId, {
        memberCount: Math.max(0, guild.memberCount - 1)
      });

      const user = await this.userRepository.findById(userId);
      logger.info(`User ${user?.username} left guild ${guild.name}`);
    } catch (error) {
      logger.error('Failed to leave guild', { error, guildId, userId });
      throw error;
    }
  }

  /**
   * Upgrade guild level
   */
  async upgradeGuild(guildId: string): Promise<GuildUpgradeResult> {
    try {
      const guild = await this.guildRepository.findById(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      const upgradeCost = this.calculateUpgradeCost(guild.level);

      if (guild.treasury < upgradeCost) {
        return {
          success: false,
          newLevel: guild.level,
          cost: upgradeCost,
          treasuryRemaining: guild.treasury
        };
      }

      const updatedGuild = await this.guildRepository.update(guildId, {
        level: guild.level + 1,
        treasury: guild.treasury - upgradeCost
      });

      logger.info(`Guild ${guild.name} upgraded to level ${updatedGuild.level}`);

      return {
        success: true,
        newLevel: updatedGuild.level,
        cost: upgradeCost,
        treasuryRemaining: updatedGuild.treasury
      };
    } catch (error) {
      logger.error('Failed to upgrade guild', { error, guildId });
      throw error;
    }
  }

  /**
   * Add contribution to guild (from activities, donations, etc.)
   */
  async addContribution(guildId: string, userId: string, amount: number): Promise<GuildContributionResult> {
    try {
      if (amount <= 0) {
        throw new Error('Contribution amount must be positive');
      }

      const guild = await this.guildRepository.findById(guildId);
      if (!guild) {
        throw new Error('Guild not found');
      }

      // Update member contribution
      const members = await this.guildRepository.getMembers(guildId);
      const member = members.find(m => m.userId === userId);

      if (!member) {
        throw new Error('User is not a member of this guild');
      }

      // Update member contribution (this would need to be added to repository)
      // For now, we'll just update guild experience

      const experienceGained = Math.floor(amount * 0.1); // 10% of contribution becomes guild XP
      const newExperience = guild.experience + experienceGained;
      const levelUp = this.checkLevelUp(guild.level, newExperience);

      await this.guildRepository.update(guildId, {
        experience: newExperience,
        level: levelUp ? guild.level + 1 : guild.level
      });

      logger.info(`User ${userId} contributed ${amount} to guild ${guild.name}`);

      return {
        success: true,
        contributionAdded: amount,
        experienceGained,
        levelUp
      };
    } catch (error) {
      logger.error('Failed to add contribution', { error, guildId, userId, amount });
      throw error;
    }
  }

  /**
   * Get guild leaderboard
   */
  async getGuildLeaderboard(limit: number = 10): Promise<Guild[]> {
    try {
      const guilds = await this.guildRepository.findAll();
      return guilds
        .sort((a, b) => b.reputation - a.reputation)
        .slice(0, limit);
    } catch (error) {
      logger.error('Failed to get guild leaderboard', { error });
      throw error;
    }
  }

  /**
   * Calculate upgrade cost for next level
   */
  private calculateUpgradeCost(currentLevel: number): number {
    return Math.floor(GAME_CONSTANTS.GUILD_CREATION_COST * Math.pow(GAME_CONSTANTS.GUILD_UPGRADE_COST_MULTIPLIER, currentLevel - 1));
  }

  /**
   * Check if guild should level up
   */
  private checkLevelUp(currentLevel: number, experience: number): boolean {
    const experienceNeeded = currentLevel * 1000; // Simple formula: level * 1000 XP
    return experience >= experienceNeeded;
  }
}