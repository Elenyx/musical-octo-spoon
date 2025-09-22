// Mine command
// Extract resources from explored sectors

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { SectorManager } from '../../services/exploration/sector-manager';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { InventoryRepositoryImpl } from '../../database/repositories/inventory-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);
const shipRepository = new ShipRepositoryImpl(prisma);
const inventoryRepository = new InventoryRepositoryImpl(prisma);

export const mineCommand = {
  data: new SlashCommandBuilder()
    .setName('mine')
    .setDescription('Extract resources from a sector')
    .addIntegerOption(option =>
      option.setName('x')
        .setDescription('X coordinate')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName('y')
        .setDescription('Y coordinate')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName('z')
        .setDescription('Z coordinate')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('resource')
        .setDescription('Specific resource to mine (optional)')
        .setRequired(false)
    )
    .addIntegerOption(option =>
      option.setName('amount')
        .setDescription('Amount to mine (1-100)')
        .setRequired(false)
        .setMinValue(1)
        .setMaxValue(100)
    ),

  cooldown: 30, // 30 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

      const userId = interaction.user.id;
      const x = interaction.options.getInteger('x', true);
      const y = interaction.options.getInteger('y', true);
      const z = interaction.options.getInteger('z', true);
      const targetResource = interaction.options.getString('resource');
      const amount = interaction.options.getInteger('amount') || 10;

      // Get user
      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        await interaction.editReply({
          content: '❌ User not found. Please try again.'
        });
        return;
      }

      // Check energy
      if (user.energy < 15) {
        await interaction.editReply({
          content: `❌ You need at least 15 energy to mine. You have ${user.energy}/${user.maxEnergy} energy.`
        });
        return;
      }

      // Get user's ship
      const ships = await shipRepository.findByUserId(userId);
      if (ships.length === 0) {
        await interaction.editReply({
          content: '❌ You need a ship to mine resources!'
        });
        return;
      }

      const ship = ships[0];

      // Check cargo capacity
      if (!ship || ship.currentCargo >= ship.cargoCapacity) {
        await interaction.editReply({
          content: `❌ Your ship's cargo hold is full! (${ship?.currentCargo || 0}/${ship?.cargoCapacity || 0})`
        });
        return;
      }

      // Get sector
      const sector = await SectorManager.getSectorByCoordinates(x, y, z);
      if (!sector) {
        await interaction.editReply({
          content: '❌ Sector not found. Please check your coordinates.'
        });
        return;
      }

      // Check if sector has resources
      if (!sector.resources || sector.resources.length === 0) {
        await interaction.editReply({
          content: `❌ No resources found in sector ${sector.name}. Try scanning first.`
        });
        return;
      }

      // Filter resources if specific type requested
      let availableResources = sector.resources;
      if (targetResource) {
        availableResources = sector.resources.filter(r => r.type === targetResource);
        if (availableResources.length === 0) {
          await interaction.editReply({
            content: `❌ No ${targetResource} found in this sector.`
          });
          return;
        }
      }

      // Perform mining operation
      const miningResults = await this.performMining(availableResources, amount, ship);

      if (miningResults.totalMined === 0) {
        await interaction.editReply({
          content: '❌ Mining operation failed. No resources could be extracted.'
        });
        return;
      }

      // Update user and ship
      await userRepository.update(user.id, {
        energy: user.energy - 15,
        lastActive: new Date()
      });

      await shipRepository.update(ship.id, {
        currentCargo: ship.currentCargo + miningResults.totalMined
      });

      // Add resources to inventory
      for (const mined of miningResults.minedResources) {
        await inventoryRepository.create({
          userId,
          itemId: mined.resource.type,
          name: mined.resource.type,
          type: 'resource',
          quantity: mined.amount,
          quality: mined.resource.quality.toLowerCase(),
          acquiredAt: new Date()
        });
      }

      // Create mining result embed
      const embed = new EmbedBuilder()
        .setTitle(`⛏️ Mining Operation Complete`)
        .setDescription(`**Sector:** ${sector.name} (${x}, ${y}, ${z})\n**Resources Extracted:** ${miningResults.totalMined} units\n**Cargo Used:** ${miningResults.totalMined}/${(ship?.cargoCapacity || 0) - (ship?.currentCargo || 0) + miningResults.totalMined}`)
        .setColor(EMBED_COLORS.SUCCESS)
        .setFooter({
          text: `Energy: ${user.energy - 15}/${user.maxEnergy} | Cargo: ${(ship?.currentCargo || 0) + miningResults.totalMined}/${ship?.cargoCapacity || 0}`,
          iconURL: interaction.user.displayAvatarURL()
        });

      // Add mined resources details
      let resourceDetails = '';
      for (const mined of miningResults.minedResources) {
        resourceDetails += `• **${mined.resource.type}** x${mined.amount} (${mined.resource.quality})\n`;
      }

      embed.addFields({
        name: '📦 Resources Acquired',
        value: resourceDetails,
        inline: false
      });

      // Add efficiency info
      embed.addFields({
        name: '⚡ Mining Efficiency',
        value: `Success Rate: ${Math.round(miningResults.efficiency * 100)}%\nDifficulty: ${miningResults.averageDifficulty}/10`,
        inline: true
      });

      // Add action buttons
      const row = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`mine_${sector.id}`)
            .setLabel('⛏️ Mine More')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`inventory_${userId}`)
            .setLabel('📦 View Inventory')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`sell_resources`)
            .setLabel('💰 Sell Resources')
            .setStyle(ButtonStyle.Success)
        );

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });

    } catch (error) {
      logger.error('Mine command error:', error);
      await interaction.editReply({
        content: '❌ Mining operation failed. Please try again.'
      });
    }
  },

  async performMining(resources: any[], amount: number, ship: any) {
    const minedResources = [];
    let totalMined = 0;
    let totalEfficiency = 0;
    let totalDifficulty = 0;

    // Sort resources by extraction difficulty (easier first)
    const sortedResources = resources.sort((a, b) => a.extractionDifficulty - b.extractionDifficulty);

    for (const resource of sortedResources) {
      if (totalMined >= amount) break;

      // Calculate mining success chance based on difficulty and ship level
      const baseChance = Math.max(0.1, 1 - (resource.extractionDifficulty / 10));
      const shipBonus = ship.level * 0.05; // 5% bonus per ship level
      const successChance = Math.min(0.95, baseChance + shipBonus);

      // Calculate how much to mine
      const maxMine = Math.min(
        amount - totalMined,
        resource.amount,
        Math.floor((ship.cargoCapacity - ship.currentCargo) * 0.1) // Max 10% of remaining cargo
      );

      let minedAmount = 0;
      for (let i = 0; i < maxMine; i++) {
        if (Math.random() < successChance) {
          minedAmount++;
        }
      }

      if (minedAmount > 0) {
        minedResources.push({
          resource,
          amount: minedAmount
        });
        totalMined += minedAmount;
        totalEfficiency += successChance;
        totalDifficulty += resource.extractionDifficulty;
      }
    }

    return {
      minedResources,
      totalMined,
      efficiency: totalEfficiency / minedResources.length || 0,
      averageDifficulty: totalDifficulty / minedResources.length || 0
    };
  }
};

export default mineCommand;