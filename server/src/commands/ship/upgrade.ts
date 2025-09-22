// Ship upgrade command
// Allows players to upgrade their ship to higher tiers

import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { UpgradeCalculator } from '../../services/ship/upgrade-calculator';
import { logger } from '../../utils/logger';

export const upgradeCommand = {
  data: new SlashCommandBuilder()
    .setName('upgrade')
    .setDescription('Upgrade your ship to the next tier'),

  async execute(interaction: ChatInputCommandInteraction): Promise<void> {
    try {
      const userId = interaction.user.id;

      // Get repositories and services
      const shipRepository = new ShipRepositoryImpl(await import('../../database/client').then(m => m.prisma));
      const userRepository = new UserRepositoryImpl(await import('../../database/client').then(m => m.prisma));
      const upgradeCalculator = new UpgradeCalculator(shipRepository);

      // Get user's active ship and user data
      const ship = await shipRepository.getUserActiveShip(userId);
      const user = await userRepository.findByDiscordId(userId);

      if (!ship) {
        await interaction.reply({
          content: '❌ You don\'t have an active ship. Use `/ship` commands to manage your fleet.',
          ephemeral: true
        });
        return;
      }

      if (!user) {
        await interaction.reply({
          content: '❌ User data not found.',
          ephemeral: true
        });
        return;
      }

      const currentTier = ship.level || 1;

      // Check if ship is already at max tier
      if (currentTier >= 4) {
        const embed = new EmbedBuilder()
          .setTitle('🚀 Ship Upgrade')
          .setDescription(`Your **${ship.name}** is already at the maximum tier (T4)!`)
          .setColor(0xffd700)
          .addFields(
            { name: 'Current Tier', value: `Tier ${currentTier}`, inline: true },
            { name: 'Ship Type', value: ship.type, inline: true },
            { name: 'Status', value: 'Max Tier Reached', inline: true }
          );

        await interaction.reply({ embeds: [embed] });
        return;
      }

      // Get next tier information
      const nextTierInfo = upgradeCalculator.getShipTierInfo(ship.type, currentTier + 1);
      if (!nextTierInfo || !nextTierInfo.upgradeCost) {
        await interaction.reply({
          content: '❌ Unable to calculate upgrade information.',
          ephemeral: true
        });
        return;
      }

      // Check if user can afford the upgrade
      const canUpgrade = await upgradeCalculator.canUpgradeShip(ship.id, user.credits, user.nexiumCrystals);

      const embed = new EmbedBuilder()
        .setTitle('🚀 Ship Tier Upgrade')
        .setDescription(`Upgrade your **${ship.name}** from Tier ${currentTier} to Tier ${currentTier + 1}`)
        .setColor(canUpgrade.canUpgrade ? 0x00ff00 : 0xff0000)
        .setImage(nextTierInfo.imageUrl);

      // Current tier stats
      const currentStats = upgradeCalculator.getShipStats(ship.type, currentTier);
      if (currentStats) {
        embed.addFields({
          name: `📊 Current Tier ${currentTier} Stats`,
          value: `❤️ Health: ${currentStats.health}\n🏃 Speed: ${currentStats.speed}\n📦 Cargo: ${currentStats.cargoCapacity}\n⚔️ Weapons: ${currentStats.weapons}\n📡 Sensors: ${currentStats.sensors}`,
          inline: true
        });
      }

      // Next tier stats
      embed.addFields({
        name: `⬆️ Tier ${currentTier + 1} Stats`,
        value: `❤️ Health: ${nextTierInfo.stats.health}\n🏃 Speed: ${nextTierInfo.stats.speed}\n📦 Cargo: ${nextTierInfo.stats.cargoCapacity}\n⚔️ Weapons: ${nextTierInfo.stats.weapons}\n📡 Sensors: ${nextTierInfo.stats.sensors}`,
        inline: true
      });

      // Upgrade cost and status
      embed.addFields({
        name: '💰 Upgrade Cost',
        value: `${nextTierInfo.upgradeCost.credits} Credits\n${nextTierInfo.upgradeCost.nexiumCrystals} Nexium Crystals`,
        inline: true
      });

      // Description
      embed.addFields({
        name: '📝 Description',
        value: nextTierInfo.description,
        inline: false
      });

      // Your resources
      embed.addFields({
        name: '💎 Your Resources',
        value: `${user.credits.toLocaleString()} Credits\n${user.nexiumCrystals.toLocaleString()} Nexium Crystals`,
        inline: true
      });

      const buttons = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('confirm_ship_upgrade')
            .setLabel(canUpgrade.canUpgrade ? 'Upgrade Ship' : 'Insufficient Resources')
            .setStyle(canUpgrade.canUpgrade ? ButtonStyle.Success : ButtonStyle.Danger)
            .setDisabled(!canUpgrade.canUpgrade)
        );

      await interaction.reply({
        embeds: [embed],
        components: [buttons]
      });

    } catch (error) {
      logger.error('Error in upgrade command', { error, userId: interaction.user.id });
      await interaction.reply({
        content: '❌ An error occurred while processing your upgrade request.',
        ephemeral: true
      });
    }
  }
};