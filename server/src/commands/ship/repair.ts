// Ship repair command
// Allows players to repair their ship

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
import { MaintenanceSystem } from '../../services/ship/maintenance-system';
import { logger } from '../../utils/logger';

export const repairCommand = {
  data: new SlashCommandBuilder()
    .setName('repair')
    .setDescription('Repair your ship\'s damage')
    .addStringOption(option =>
      option.setName('type')
        .setDescription('Type of repair')
        .setRequired(false)
        .addChoices(
          { name: 'Quick Repair', value: 'quick' },
          { name: 'Full Repair', value: 'full' },
          { name: 'Emergency Repair', value: 'emergency' }
        )),

  async execute(interaction: ChatInputCommandInteraction): Promise<any> {
    try {
      const userId = interaction.user.id;
      const repairType = interaction.options.getString('type') || 'quick';

      // Get repositories and services
      const shipRepository = new ShipRepositoryImpl(await import('../../database/client').then(m => m.prisma));
      const userRepository = new UserRepositoryImpl(await import('../../database/client').then(m => m.prisma));
      const maintenanceSystem = new MaintenanceSystem(shipRepository);

      // Get user's active ship
      const ship = await shipRepository.getUserActiveShip(userId);
      if (!ship) {
        return await interaction.reply({
          content: '❌ You don\'t have an active ship. Use `/ship` commands to manage your fleet.',
          ephemeral: true
        });
      }

      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        return await interaction.reply({
          content: '❌ User data not found.',
          ephemeral: true
        });
      }

      // Check if ship needs repair
      const damageAmount = ship.maxHealth - ship.health;
      if (damageAmount <= 0) {
        return await interaction.reply({
          content: '✅ Your ship is already at full health and doesn\'t need repairs.',
          ephemeral: true
        });
      }

      // Calculate repair cost
      const cost = await maintenanceSystem.calculateMaintenanceCost(ship.id, damageAmount);

      // Adjust cost based on repair type
      let actualCost = { ...cost };
      let repairAmount = damageAmount;

      switch (repairType) {
        case 'quick':
          // Quick repair: 50% of damage, 75% of cost
          repairAmount = Math.floor(damageAmount * 0.5);
          actualCost.credits = Math.floor(cost.credits * 0.75);
          actualCost.materials = Math.floor(cost.materials * 0.75);
          break;
        case 'full':
          // Full repair: 100% of damage, 100% of cost
          break;
        case 'emergency':
          // Emergency: 25% of damage, 150% of cost (but faster)
          repairAmount = Math.floor(damageAmount * 0.25);
          actualCost.credits = Math.floor(cost.credits * 1.5);
          actualCost.materials = Math.floor(cost.materials * 1.5);
          break;
      }

      // Check if user has enough credits
      if (user.credits < actualCost.credits) {
        return await interaction.reply({
          content: `❌ Insufficient credits for repair. Need ${actualCost.credits} credits, you have ${user.credits}.`,
          ephemeral: true
        });
      }

      // Create repair confirmation embed
      const embed = new EmbedBuilder()
        .setTitle(`🔧 Ship Repair - ${ship.name}`)
        .setDescription(`Repairing ${repairAmount} damage points.`)
        .addFields(
          { name: 'Current Health', value: `${ship.health}/${ship.maxHealth}`, inline: true },
          { name: 'Repair Amount', value: `+${repairAmount} HP`, inline: true },
          { name: 'Final Health', value: `${Math.min(ship.health + repairAmount, ship.maxHealth)}/${ship.maxHealth}`, inline: true },
          { name: 'Cost', value: `${actualCost.credits} credits`, inline: false },
          { name: 'Repair Type', value: repairType.charAt(0).toUpperCase() + repairType.slice(1), inline: true },
          { name: 'Repair Time', value: `${maintenanceSystem.calculateRepairTime(repairAmount)} minutes`, inline: true }
        )
        .setColor(0xffa500);

      const buttons = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`repair_confirm_${repairType}_${repairAmount}_${actualCost.credits}`)
            .setLabel('Confirm Repair')
            .setStyle(ButtonStyle.Success)
            .setEmoji('🔧'),
          new ButtonBuilder()
            .setCustomId('repair_cancel')
            .setLabel('Cancel')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('❌')
        );

      return await interaction.reply({
        embeds: [embed],
        components: [buttons]
      });

    } catch (error) {
      logger.error('Error in repair command', { error, userId: interaction.user.id });
      await interaction.reply({
        content: '❌ An error occurred while processing your repair request.',
        ephemeral: true
      });
    }
  }
};

// Export a function to handle repair confirmation
export async function handleRepairConfirmation(
  interaction: any,
  repairType: string,
  repairAmount: number,
  costCredits: number
) {
  try {
    const userId = interaction.user.id;

    // Get repositories
    const shipRepository = new ShipRepositoryImpl(await import('../../database/client').then(m => m.prisma));
    const userRepository = new UserRepositoryImpl(await import('../../database/client').then(m => m.prisma));
    const maintenanceSystem = new MaintenanceSystem(shipRepository);

    const ship = await shipRepository.getUserActiveShip(userId);
    const user = await userRepository.findByDiscordId(userId);

    if (!ship || !user) {
      return await interaction.update({
        content: '❌ Ship or user data not found.',
        embeds: [],
        components: []
      });
    }

    // Perform repair
    const result = await maintenanceSystem.performMaintenance(ship.id, user.credits, 999999); // Skip materials check

    if (!result.success) {
      return await interaction.update({
        content: `❌ Repair failed: ${result.error}`,
        embeds: [],
        components: []
      });
    }

    // Update user credits
    await userRepository.update(user.id, {
      credits: user.credits - costCredits
    });

    // Success embed
    const embed = new EmbedBuilder()
      .setTitle('✅ Ship Repair Complete!')
      .setDescription(`${ship.name} has been successfully repaired.`)
      .addFields(
        { name: 'Repaired Health', value: `+${result.repairedHealth} HP`, inline: true },
        { name: 'Current Health', value: `${ship.health + result.repairedHealth}/${ship.maxHealth}`, inline: true },
        { name: 'Cost', value: `${costCredits} credits`, inline: true }
      )
      .setColor(0x00ff00);

    return await interaction.update({
      embeds: [embed],
      components: []
    });

  } catch (error) {
    logger.error('Error confirming repair', { error });
    return await interaction.update({
      content: '❌ An error occurred during repair.',
      embeds: [],
      components: []
    });
  }
}