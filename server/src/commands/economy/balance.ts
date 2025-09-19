// Balance command
// Shows player's current currency and resources

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import prisma from '../../database/client';
import { createUserProfileEmbed, EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { EMOJIS } from '../../utils/constants/emojis';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);

export const balanceCommand = {
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Check your current credits, energy, and fuel levels'),

  cooldown: 5, // 5 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      await interaction.deferReply();

      const userId = interaction.user.id;
      const username = interaction.user.username;

      // Get or create user
      let user = await userRepository.findByDiscordId(userId);
      if (!user) {
        user = await userRepository.create({
          discordId: userId,
          username: username
        });
        logger.info(`Created new user: ${username} (${userId})`);
      }

      // Create balance embed
      const embed = new EmbedBuilder()
        .setTitle(`${EMOJIS.balanceProfile} ${username}'s Balance`)
        .setColor(EMBED_COLORS.ECONOMY)
        .setDescription('Your current resources and status')
        .addFields([
          {
            name: `${EMOJIS.nexiumCredits} Credits`,
            value: `${user.credits.toLocaleString()}`,
            inline: true
          },
          {
            name: `${EMOJIS.energy} Energy`,
            value: `${user.energy}/${user.maxEnergy}`,
            inline: true
          },
          {
            name: `${EMOJIS.fuel} Fuel`,
            value: `${user.fuel}/${user.maxFuel}`,
            inline: true
          },
          {
            name: `${EMOJIS.levels} Level & XP`,
            value: `Level ${user.level} (${user.experience.toLocaleString()} XP)`,
            inline: true
          },
          {
            name: `${EMOJIS.lastActive} Last Active`,
            value: `<t:${Math.floor(user.lastActive.getTime() / 1000)}:R>`,
            inline: true
          }
        ])
        .setFooter({
          text: 'Use /shop to buy items or /market to trade',
          iconURL: interaction.user.displayAvatarURL()
        })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });

    } catch (error) {
      logger.error('Balance command error:', error);
      await interaction.editReply({
        content: '❌ Failed to retrieve your balance. Please try again.'
      });
    }
  }
};

export default balanceCommand;