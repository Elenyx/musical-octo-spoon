// Ship button handlers
// Handles ship-related button interactions

import { ButtonInteraction, EmbedBuilder } from 'discord.js';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { UpgradeCalculator } from '../../services/ship/upgrade-calculator';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { logger } from '../../utils/logger';

/**
 * Handle ship upgrade confirmation button
 */
export async function handleShipUpgradeButton(interaction: ButtonInteraction): Promise<void> {
  try {
    const userId = interaction.user.id;

    // Get repositories and services
    const shipRepository = new ShipRepositoryImpl(prisma);
    const userRepository = new UserRepositoryImpl(prisma);
    const upgradeCalculator = new UpgradeCalculator(shipRepository);

    // Get user's active ship and user data
    const ship = await shipRepository.getUserActiveShip(userId);
    const user = await userRepository.findByDiscordId(userId);

    if (!ship || !user) {
      await interaction.reply({
        content: '❌ Ship or user data not found.',
        ephemeral: true
      });
      return;
    }

    // Perform the upgrade
    const result = await upgradeCalculator.upgradeShipTier(ship.id, user.credits, user.nexiumCrystals);

    if (!result.success) {
      await interaction.reply({
        content: `❌ Upgrade failed: ${result.error}`,
        ephemeral: true
      });
      return;
    }

    // Deduct the costs from user
    const newCredits = user.credits - result.cost.credits;
    const newNexiumCrystals = user.nexiumCrystals - result.cost.nexiumCrystals;

    await userRepository.update(user.id, {
      credits: newCredits,
      nexiumCrystals: newNexiumCrystals
    });

    // Create success embed
    const embed = new EmbedBuilder()
      .setTitle('🚀 Ship Upgrade Successful!')
      .setDescription(`Your **${ship.name}** has been upgraded to **Tier ${result.newTier}**!`)
      .setColor(EMBED_COLORS.SUCCESS)
      .addFields(
        {
          name: '📊 New Stats',
          value: `❤️ Health: ${result.newStats.health}\n🏃 Speed: ${result.newStats.speed}\n📦 Cargo: ${result.newStats.cargoCapacity}\n⚔️ Weapons: ${result.newStats.weapons}\n📡 Sensors: ${result.newStats.sensors}`,
          inline: true
        },
        {
          name: '💰 Cost Paid',
          value: `${result.cost.credits.toLocaleString()} Credits\n${result.cost.nexiumCrystals.toLocaleString()} Nexium Crystals`,
          inline: true
        },
        {
          name: '💎 Remaining Resources',
          value: `${newCredits.toLocaleString()} Credits\n${newNexiumCrystals.toLocaleString()} Nexium Crystals`,
          inline: true
        }
      );

    await interaction.reply({ embeds: [embed] });

  } catch (error) {
    logger.error('Error handling ship upgrade button', { error, userId: interaction.user.id });
    await interaction.reply({
      content: '❌ An error occurred while processing your upgrade.',
      ephemeral: true
    });
  }
}