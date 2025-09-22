// Balance command
// Shows player's current currency and resources

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import prisma from '../../database/client';
import { createUserProfileEmbed, EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { EMOJIS } from '../../utils/constants/emojis';
import { formatTimeUntilEnergyRegen, formatEnergyTimerMarkdown } from '../../utils/formatters/time-formatter';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);

export const balanceCommand = {
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Check your current credits, energy, and fuel levels'),

  cooldown: 5, // 5 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      // Defer immediately to avoid timeout
      try {
        await interaction.deferReply();
      } catch (error: any) {
        if (error.code === 10062) {
          // Interaction expired, can't respond
          return;
        }
        throw error;
      }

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

      // Warn if emoji placeholders still set
      if (EMOJIS.BAR_FILLED?.includes('REPLACE_WITH_ID') || EMOJIS.BAR_EMPTY?.includes('REPLACE_WITH_ID')) {
        logger.warn('Progress bar emoji placeholders still set in EMOJIS. Replace with real emoji IDs for custom bars.');
      }

      // Build a polished Embed response
      const energyBlock = formatEnergyTimerMarkdown(user.energy, user.maxEnergy, user.lastEnergyRegen, GAME_CONSTANTS.ENERGY_REGEN_RATE);

      const embed = new EmbedBuilder()
        .setAuthor({ name: `${username}'s Balance`, iconURL: interaction.user.displayAvatarURL() })
        .setColor(EMBED_COLORS.ECONOMY)
        .addFields(
          // Top row: Wallet and Bank
          { name: `${EMOJIS.nexiumCredits} Wallet`, value: `**${user.credits.toLocaleString()}**`, inline: true },
          { name: `${EMOJIS.nexiumCrystal} Nexium Crystals`, value: `**${user.nexiumCrystals.toLocaleString()}**`, inline: true },
          { name: '🏦 Bank', value: `**${((user as any).bank ?? 0).toLocaleString()}**`, inline: true },
          // Energy block spans full width and includes the progress bar and timing info
          { name: `${EMOJIS.energy} Energy`, value: energyBlock, inline: false },
          // Fuel on its own inline column
          { name: `${EMOJIS.fuel} Fuel`, value: `**${user.fuel}/${user.maxFuel}**`, inline: true }
        )
        .setFooter({ text: 'Start exploring to earn more credits and resources' });

      await interaction.editReply({ embeds: [embed] }).catch(error => {
        if ((error as any)?.code === 10062) {
          // Interaction expired, can't respond
          return;
        }
        throw error;
      });

    } catch (error) {
      logger.error('Balance command error:', error);
      if (interaction.deferred) {
        try {
          await interaction.followUp({
            content: '❌ Failed to retrieve your balance. Please try again.',
            ephemeral: true
          }).catch(replyError => {
            logger.error('Failed to send balance error followUp:', replyError);
          });
        } catch (outerError) {
          logger.error('Failed to handle balance command error:', outerError);
        }
      }
    }
  }
};

export default balanceCommand;