// Stats command
// Display comprehensive player statistics and progression

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { AchievementRepositoryImpl } from '../../database/repositories/achievement-repository';
import { ActivityRepositoryImpl } from '../../database/repositories/activity-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);
const shipRepository = new ShipRepositoryImpl(prisma);
const achievementRepository = new AchievementRepositoryImpl(prisma);
const activityRepository = new ActivityRepositoryImpl(prisma);

export const statsCommand = {
  data: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('View your comprehensive player statistics')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('View another user\'s stats (optional)')
        .setRequired(false)
    ),

  cooldown: 5, // 5 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      await interaction.deferReply();

      const targetUser = interaction.options.getUser('user') || interaction.user;
      const userId = targetUser.id;
      const isSelf = targetUser.id === interaction.user.id;

      // Get user data
      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        await interaction.editReply({
          content: '❌ User not found. Please try again.'
        });
        return;
      }

      // Get user's ships
      const ships = await shipRepository.findByUserId(userId);

      // Get user's achievements (this would need to be implemented)
      // For now, we'll show a placeholder
      const achievements = await achievementRepository.findAll();
      const userAchievements = achievements.slice(0, 3); // Placeholder

      // Get recent activity
      const recentActivity = await activityRepository.findByUserId(userId, 5);

      // Calculate level progress
      const currentLevel = user.level;
      const experienceForCurrentLevel = this.calculateExperienceForLevel(currentLevel);
      const experienceForNextLevel = this.calculateExperienceForLevel(currentLevel + 1);
      const experienceProgress = Math.max(0, user.experience - experienceForCurrentLevel);
      const experienceNeeded = Math.max(1, experienceForNextLevel - experienceForCurrentLevel); // Prevent division by zero
      const progressPercent = Math.min(100, Math.max(0, Math.round((experienceProgress / experienceNeeded) * 100)));

      // Create stats embed
      const embed = new EmbedBuilder()
        .setTitle(`📊 ${targetUser.username}'s Statistics`)
        .setColor(EMBED_COLORS.PRIMARY)
        .setThumbnail(targetUser.displayAvatarURL())
        .setFooter({
          text: isSelf ? 'Your personal statistics' : `Viewing ${targetUser.username}'s stats`,
          iconURL: interaction.user.displayAvatarURL()
        });

      // Basic Info Section
      embed.addFields({
        name: '👤 Basic Information',
        value: [
          `**Level:** ${user.level}`,
          `**Experience:** ${user.experience.toLocaleString()} XP`,
          `**Progress:** ${experienceProgress.toLocaleString()}/${experienceNeeded.toLocaleString()} XP (${progressPercent}%)`,
          `**Credits:** ${user.credits.toLocaleString()} 💎`,
          `**Member Since:** <t:${Math.floor(user.createdAt.getTime() / 1000)}:F>`,
          `**Last Active:** <t:${Math.floor(user.lastActive.getTime() / 1000)}:R>`
        ].join('\n'),
        inline: true
      });

      // Resources Section
      embed.addFields({
        name: '⚡ Resources',
        value: [
          `**Energy:** ${user.energy}/${user.maxEnergy}`,
          `**Fuel:** ${user.fuel}/${user.maxFuel}`,
          `**Ships Owned:** ${ships.length}`,
          `**Total Cargo:** ${ships.reduce((total, ship) => total + ship.currentCargo, 0)}/${ships.reduce((total, ship) => total + ship.cargoCapacity, 0)}`
        ].join('\n'),
        inline: true
      });

      // Fleet Section (if user has ships)
      if (ships.length > 0) {
        let fleetInfo = ships.slice(0, 3).map(ship =>
          `**${ship.name}** (${ship.type})\nLevel ${ship.level} • ${ship.health}/${ship.maxHealth} HP`
        ).join('\n\n');

        if (ships.length > 3) {
          fleetInfo += `\n\n*...and ${ships.length - 3} more ships*`;
        }

        embed.addFields({
          name: '🚀 Fleet Overview',
          value: fleetInfo,
          inline: false
        });
      }

      // Achievements Section
      if (userAchievements.length > 0) {
        const achievementInfo = userAchievements.map(achievement =>
          `${achievement.icon} **${achievement.name}**\n${achievement.description}`
        ).join('\n\n');

        embed.addFields({
          name: `🏆 Achievements (${userAchievements.length})`,
          value: achievementInfo,
          inline: false
        });
      }

      // Recent Activity Section
      if (recentActivity.length > 0) {
        const activityInfo = recentActivity.slice(0, 3).map(activity =>
          `• ${activity.description}`
        ).join('\n');

        embed.addFields({
          name: '📈 Recent Activity',
          value: activityInfo,
          inline: false
        });
      }

      // Progress Bar for Level
      const progressBar = this.createProgressBar(progressPercent);
      embed.addFields({
        name: '📊 Level Progress',
        value: `${progressBar} ${progressPercent}%`,
        inline: false
      });

      // Add action buttons
      const row = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`inventory_${userId}`)
            .setLabel('📦 Inventory')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`achievements_${userId}`)
            .setLabel('🏆 Achievements')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`leaderboard`)
            .setLabel('🏅 Leaderboard')
            .setStyle(ButtonStyle.Success)
        );

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });

    } catch (error) {
      logger.error('Stats command error:', error);
      await interaction.editReply({
        content: '❌ Failed to retrieve statistics. Please try again.'
      });
    }
  },

  calculateExperienceForLevel(level: number): number {
    // Simple exponential XP curve
    return Math.floor(100 * Math.pow(level, 1.5));
  },

  createProgressBar(percent: number): string {
    const filled = Math.round(percent / 5); // 20 segments
    const empty = 20 - filled;
    return '█'.repeat(filled) + '░'.repeat(empty);
  }
};

export default statsCommand;