// Achievements command
// View player achievements and progress tracking

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { AchievementRepositoryImpl } from '../../database/repositories/achievement-repository';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ActivityRepositoryImpl } from '../../database/repositories/activity-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { logger } from '../../utils/logger';

const achievementRepository = new AchievementRepositoryImpl(prisma);
const userRepository = new UserRepositoryImpl(prisma);
const activityRepository = new ActivityRepositoryImpl(prisma);

export const achievementsCommand = {
  data: new SlashCommandBuilder()
    .setName('achievements')
    .setDescription('View your achievements and progress')
    .addStringOption(option =>
      option.setName('category')
        .setDescription('Filter achievements by category')
        .setRequired(false)
        .addChoices(
          { name: 'All Categories', value: 'all' },
          { name: 'Exploration', value: 'EXPLORATION' },
          { name: 'Combat', value: 'COMBAT' },
          { name: 'Economy', value: 'ECONOMY' },
          { name: 'Crafting', value: 'CRAFTING' },
          { name: 'Social', value: 'SOCIAL' },
          { name: 'Collection', value: 'COLLECTION' },
          { name: 'Special', value: 'SPECIAL' }
        )
    )
    .addUserOption(option =>
      option.setName('user')
        .setDescription('View another user\'s achievements (optional)')
        .setRequired(false)
    ),

  cooldown: 5, // 5 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

      const userId = interaction.user.id;
      const category = interaction.options.getString('category') || 'all';
      const targetUser = interaction.options.getUser('user') || interaction.user;
      const targetUserId = targetUser.id;
      const isSelf = targetUserId === userId;

      // Get user data
      const user = await userRepository.findByDiscordId(targetUserId);
      if (!user) {
        await interaction.editReply({
          content: '❌ User not found. Please try again.'
        });
        return;
      }

      // Get all achievements
      let achievements = await achievementRepository.findAll();

      // Filter by category if specified
      if (category !== 'all') {
        achievements = achievements.filter(achievement => achievement.category === category);
      }

      // For now, simulate user progress (this would need a proper user_achievements table)
      const userAchievements = this.simulateUserAchievements(achievements, user);

      // Separate completed and in-progress achievements
      const completedAchievements = userAchievements.filter(ua => ua.completed);
      const inProgressAchievements = userAchievements.filter(ua => !ua.completed);

      // Calculate achievement statistics
      const totalAchievements = achievements.length;
      const completedCount = completedAchievements.length;
      const completionRate = totalAchievements > 0 ? Math.round((completedCount / totalAchievements) * 100) : 0;

      // Create achievements embed
      const embed = new EmbedBuilder()
        .setTitle(`🏆 ${targetUser.username}'s Achievements`)
        .setDescription(`**Progress:** ${completedCount}/${totalAchievements} (${completionRate}%)\n**Category:** ${category === 'all' ? 'All' : category}`)
        .setColor(EMBED_COLORS.SUCCESS)
        .setThumbnail(targetUser.displayAvatarURL())
        .setFooter({
          text: isSelf ? 'Your achievement progress' : `Viewing ${targetUser.username}'s achievements`,
          iconURL: interaction.user.displayAvatarURL()
        });

      // Add progress bar
      const progressBar = this.createProgressBar(completionRate);
      embed.addFields({
        name: '📊 Overall Progress',
        value: `${progressBar} ${completionRate}%`,
        inline: false
      });

      // Add completed achievements (show top 5)
      if (completedAchievements.length > 0) {
        const recentCompleted = completedAchievements
          .sort((a, b) => (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0))
          .slice(0, 5);

        const completedList = recentCompleted.map(ua =>
          `${ua.achievement.icon} **${ua.achievement.name}**\n${ua.achievement.description}`
        ).join('\n\n');

        embed.addFields({
          name: `✅ Completed (${completedAchievements.length})`,
          value: completedList,
          inline: false
        });
      }

      // Add in-progress achievements (show top 3)
      if (inProgressAchievements.length > 0) {
        const inProgressList = inProgressAchievements.slice(0, 3).map(ua => {
          const progressPercent = Math.min(100, Math.round((ua.progress / ua.achievement.requirements.target) * 100));
          const progressBar = this.createMiniProgressBar(progressPercent);
          return `${ua.achievement.icon} **${ua.achievement.name}**\n${progressBar} ${ua.progress}/${ua.achievement.requirements.target}`;
        }).join('\n\n');

        embed.addFields({
          name: `🔄 In Progress (${inProgressAchievements.length})`,
          value: inProgressList,
          inline: false
        });
      }

      // Add achievement categories summary
      const categoryStats = this.generateCategoryStats(achievements, userAchievements);
      if (categoryStats) {
        embed.addFields({
          name: '📈 Category Breakdown',
          value: categoryStats,
          inline: false
        });
      }

      // Create category filter menu
      const categoryOptions = [
        { label: 'All Categories', value: 'category_all', emoji: '🏆' },
        { label: 'Exploration', value: 'category_EXPLORATION', emoji: '🛸' },
        { label: 'Combat', value: 'category_COMBAT', emoji: '⚔️' },
        { label: 'Economy', value: 'category_ECONOMY', emoji: '💰' },
        { label: 'Crafting', value: 'category_CRAFTING', emoji: '🔨' },
        { label: 'Social', value: 'category_SOCIAL', emoji: '👥' },
        { label: 'Collection', value: 'category_COLLECTION', emoji: '📚' },
        { label: 'Special', value: 'category_SPECIAL', emoji: '⭐' }
      ];

      const categoryMenu = new StringSelectMenuBuilder()
        .setCustomId('achievements_category')
        .setPlaceholder('Filter by category')
        .addOptions(categoryOptions);

      const row1 = new ActionRowBuilder<StringSelectMenuBuilder>()
        .addComponents(categoryMenu);

      const row2 = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('achievements_recent')
            .setLabel('🕒 Recent')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId('achievements_rare')
            .setLabel('💎 Rare')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId('achievements_progress')
            .setLabel('📈 Progress')
            .setStyle(ButtonStyle.Success)
        );

      await interaction.editReply({
        embeds: [embed],
        components: [row1, row2]
      });

    } catch (error) {
      logger.error('Achievements command error:', error);
      await interaction.editReply({
        content: '❌ Failed to load achievements. Please try again.'
      });
    }
  },

  simulateUserAchievements(achievements: any[], user: any): any[] {
    // This is a simulation - in a real implementation, you'd have a user_achievements table
    return achievements.map(achievement => {
      const progress = Math.floor(Math.random() * (achievement.requirements?.target || 100));
      const completed = progress >= (achievement.requirements?.target || 100);

      return {
        achievement,
        progress,
        completed,
        completedAt: completed ? new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000) : null
      };
    });
  },

  createProgressBar(percent: number): string {
    const filled = Math.round(percent / 5); // 20 segments
    const empty = 20 - filled;
    return '█'.repeat(filled) + '░'.repeat(empty);
  },

  createMiniProgressBar(percent: number): string {
    const filled = Math.round(percent / 10); // 10 segments
    const empty = 10 - filled;
    return '█'.repeat(filled) + '░'.repeat(empty);
  },

  generateCategoryStats(achievements: any[], userAchievements: any[]): string | null {
    const categories = ['EXPLORATION', 'COMBAT', 'ECONOMY', 'CRAFTING', 'SOCIAL', 'COLLECTION', 'SPECIAL'];

    const stats = categories.map(category => {
      const categoryAchievements = achievements.filter(a => a.category === category);
      const completedInCategory = userAchievements.filter(ua =>
        ua.achievement.category === category && ua.completed
      ).length;

      if (categoryAchievements.length > 0) {
        const rate = Math.round((completedInCategory / categoryAchievements.length) * 100);
        return `${this.getCategoryEmoji(category)} ${category}: ${completedInCategory}/${categoryAchievements.length} (${rate}%)`;
      }
      return null;
    }).filter(stat => stat !== null);

    return stats.join('\n');
  },

  getCategoryEmoji(category: string): string {
    switch (category) {
      case 'EXPLORATION': return '🛸';
      case 'COMBAT': return '⚔️';
      case 'ECONOMY': return '💰';
      case 'CRAFTING': return '🔨';
      case 'SOCIAL': return '👥';
      case 'COLLECTION': return '📚';
      case 'SPECIAL': return '⭐';
      default: return '🏆';
    }
  }
};

export default achievementsCommand;