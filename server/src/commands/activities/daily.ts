// Daily missions command
// Provides daily challenges and rewards for player engagement

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ActivityRepositoryImpl } from '../../database/repositories/activity-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { EMOJIS } from '../../utils/constants/emojis';
import { logger } from '../../utils/logger';
import { RewardCalculator } from '../../utils/generators/reward-calculator';

const userRepository = new UserRepositoryImpl(prisma);
const activityRepository = new ActivityRepositoryImpl(prisma);

// Daily mission types
const DAILY_MISSIONS = {
  exploration: {
    name: 'Sector Exploration',
    description: 'Explore 3 different sectors',
    target: 3,
    reward: { credits: 500, experience: 100 }
  },
  mining: {
    name: 'Resource Mining',
    description: 'Mine resources from 5 asteroids',
    target: 5,
    reward: { credits: 300, experience: 75 }
  },
  crafting: {
    name: 'Item Crafting',
    description: 'Craft 2 items',
    target: 2,
    reward: { credits: 400, experience: 90 }
  },
  trading: {
    name: 'Market Trading',
    description: 'Complete 3 successful trades',
    target: 3,
    reward: { credits: 600, experience: 110 }
  }
};

export const dailyCommand = {
  data: new SlashCommandBuilder()
    .setName('daily')
    .setDescription('View and complete your daily missions for rewards'),

  cooldown: 10, // 10 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      // Defer immediately to avoid timeout
      await interaction.deferReply().catch(error => {
        if (error.code === 10062) {
          // Interaction expired, can't respond
          return;
        }
        throw error;
      });

      const discordId = interaction.user.id;
      const username = interaction.user.username;

      // Get or create user (internal id used for relations)
      let user = await userRepository.findByDiscordId(discordId);
      if (!user) {
        user = await userRepository.create({ discordId, username });
        logger.info(`Created new user: ${username} (${discordId})`);
      }
      const internalUserId = user.id;

      // Get today's date for daily reset
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      // Get user's recent activities for today
  // Activity repository expects internal user id, not Discord snowflake
  const recentActivities = await activityRepository.findByUserId(internalUserId, 100);
      const todaysActivities = recentActivities.filter(activity =>
        activity.createdAt >= today
      );

      // Calculate daily mission progress
      const missionProgress = calculateMissionProgress(todaysActivities);

      // Check if all missions are completed
      const allCompleted = Object.values(missionProgress).every(mission => mission.current >= mission.target);

      // Create daily missions embed
      const embed = new EmbedBuilder()
        .setTitle(`${EMOJIS.star} Daily Missions - ${username}`)
        .setColor(allCompleted ? EMBED_COLORS.SUCCESS : EMBED_COLORS.PRIMARY)
        .setDescription(allCompleted
          ? '🎉 All daily missions completed! Claim your rewards below.'
          : 'Complete these missions today for bonus rewards!'
        )
        .setFooter({
          text: `Resets in ${Math.floor((tomorrow.getTime() - Date.now()) / (1000 * 60 * 60))} hours`,
          iconURL: interaction.user.displayAvatarURL()
        });

      // Add mission fields
      Object.entries(missionProgress).forEach(([type, progress]) => {
        const mission = DAILY_MISSIONS[type as keyof typeof DAILY_MISSIONS];
        const completed = progress.current >= progress.target;
        const progressBar = createProgressBar(progress.current, progress.target);

        embed.addFields({
          name: `${completed ? '✅' : '⏳'} ${mission.name}`,
          value: `${mission.description}\n${progressBar} ${progress.current}/${progress.target}\n**Reward:** ${mission.reward.credits} credits, ${mission.reward.experience} XP`,
          inline: false
        });
      });

      // Add total rewards field
      const totalRewards = calculateTotalRewards(missionProgress);
      embed.addFields({
        name: '💰 Total Rewards',
        value: `${totalRewards.credits} credits, ${totalRewards.experience} XP`,
        inline: true
      });

      // Create action buttons
      const row = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`daily_claim_${discordId}`)
            .setLabel('🎁 Claim Rewards')
            .setStyle(ButtonStyle.Success)
            .setDisabled(!allCompleted),
          new ButtonBuilder()
            .setCustomId(`daily_refresh_${discordId}`)
            .setLabel('🔄 Refresh Progress')
            .setStyle(ButtonStyle.Secondary)
        );

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      }).catch(error => {
        if (error.code === 10062) {
          // Interaction expired, can't respond
          return;
        }
        throw error;
      });

    } catch (error) {
      logger.error('Daily command error:', error);
      try {
        await interaction.editReply({
          content: '❌ Failed to load daily missions. Please try again.'
        }).catch(replyError => {
          if (replyError.code === 10062) {
            // Interaction expired, can't respond
            return;
          }
          logger.error('Failed to send daily error response:', replyError);
        });
      } catch (outerError) {
        logger.error('Failed to handle daily command error:', outerError);
      }
    }
  }
};

async function claimRewards(discordId: string): Promise<{ success: boolean; message: string; rewards?: any }> {
  try {
    // Get today's activities
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const user = await userRepository.findByDiscordId(discordId);
    if (!user) {
      return { success: false, message: 'User not found!' };
    }
    const internalUserId = user.id;

    const recentActivities = await activityRepository.findByUserId(internalUserId, 100);
    const todaysActivities = recentActivities.filter(activity =>
      activity.createdAt >= today
    );

    const missionProgress = calculateMissionProgress(todaysActivities);
    const allCompleted = Object.values(missionProgress).every(mission => mission.current >= mission.target);

    if (!allCompleted) {
      return { success: false, message: 'You haven\'t completed all daily missions yet!' };
    }

    // Calculate rewards
    const rewards = calculateTotalRewards(missionProgress);

    // Update user with rewards
    await userRepository.update(user.id, {
      credits: user.credits + rewards.credits,
      experience: user.experience + rewards.experience
    });

    // Log activity
    await activityRepository.create({
      userId: internalUserId,
      type: 'ACHIEVEMENT',
      description: `Completed all daily missions and earned ${rewards.credits} credits and ${rewards.experience} XP`,
      metadata: { rewards, missions: missionProgress }
    });

    return {
      success: true,
      message: `🎉 Daily missions completed! You earned ${rewards.credits} credits and ${rewards.experience} XP!`,
      rewards
    };

  } catch (error) {
    logger.error('Claim rewards error:', error);
    return { success: false, message: 'Failed to claim rewards. Please try again.' };
  }
}

// Export the claimRewards function for use by button handlers
export { claimRewards, calculateMissionProgress, createProgressBar, calculateTotalRewards };

function calculateMissionProgress(activities: any[]): Record<string, { current: number; target: number }> {
  const progress = {
    exploration: { current: 0, target: DAILY_MISSIONS.exploration.target },
    mining: { current: 0, target: DAILY_MISSIONS.mining.target },
    crafting: { current: 0, target: DAILY_MISSIONS.crafting.target },
    trading: { current: 0, target: DAILY_MISSIONS.trading.target }
  };

  activities.forEach(activity => {
    switch (activity.type) {
      case 'EXPLORATION':
        progress.exploration.current++;
        break;
      case 'MINING':
        progress.mining.current++;
        break;
      case 'CRAFTING':
        progress.crafting.current++;
        break;
      case 'TRADING':
        progress.trading.current++;
        break;
    }
  });

  return progress;
}

function createProgressBar(current: number, target: number): string {
  const filled = Math.min(current, target);
  const empty = target - filled;

  return '▰'.repeat(filled) + '▱'.repeat(empty);
}

function calculateTotalRewards(progress: Record<string, { current: number; target: number }>): { credits: number; experience: number } {
  let totalCredits = 0;
  let totalExperience = 0;

  Object.entries(progress).forEach(([type, prog]) => {
    if (prog.current >= prog.target) {
      const mission = DAILY_MISSIONS[type as keyof typeof DAILY_MISSIONS];
      totalCredits += mission.reward.credits;
      totalExperience += mission.reward.experience;
    }
  });

  return { credits: totalCredits, experience: totalExperience };
}

export default dailyCommand;