// Scan command
// Perform detailed sector analysis for discoveries

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { SectorManager } from '../../services/exploration/sector-manager';
import { DiscoveryEngine } from '../../services/exploration/discovery-engine';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);
const shipRepository = new ShipRepositoryImpl(prisma);

export const scanCommand = {
  data: new SlashCommandBuilder()
    .setName('scan')
    .setDescription('Perform detailed sector analysis')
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
      option.setName('type')
        .setDescription('Scan type')
        .setRequired(false)
        .addChoices(
          { name: 'Quick Scan', value: 'quick' },
          { name: 'Deep Scan', value: 'deep' },
          { name: 'Resource Scan', value: 'resource' },
          { name: 'Life Scan', value: 'life' }
        )
    ),

  cooldown: 15, // 15 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

      const userId = interaction.user.id;
      const x = interaction.options.getInteger('x', true);
      const y = interaction.options.getInteger('y', true);
      const z = interaction.options.getInteger('z', true);
      const scanType = interaction.options.getString('type') || 'quick';

      // Get user
      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        await interaction.editReply({
          content: '❌ User not found. Please try again.'
        });
        return;
      }

      // Check energy requirements based on scan type
      const energyCost = this.getEnergyCost(scanType);
      if (user.energy < energyCost) {
        await interaction.editReply({
          content: `❌ You need ${energyCost} energy to perform this scan. You have ${user.energy}/${user.maxEnergy} energy.`
        });
        return;
      }

      // Get user's ship
      const ships = await shipRepository.findByUserId(userId);
      if (ships.length === 0) {
        await interaction.editReply({
          content: '❌ You need a ship to scan sectors!'
        });
        return;
      }

      const ship = ships[0];

      // Get sector
      const sector = await SectorManager.getSectorByCoordinates(x, y, z);
      if (!sector) {
        await interaction.editReply({
          content: '❌ Sector not found. Please check your coordinates.'
        });
        return;
      }

      // Consume energy
      await userRepository.update(user.id, {
        energy: user.energy - energyCost,
        lastActive: new Date()
      });

      // Perform scan based on type
      const scanResults = await this.performScan(sector, user, ship, scanType);

      // Create scan result embed
      const embed = new EmbedBuilder()
        .setTitle(`🔍 ${scanType.charAt(0).toUpperCase() + scanType.slice(1)} Scan Results`)
        .setDescription(`**Sector:** ${sector.name} (${x}, ${y}, ${z})\n**Type:** ${sector.type.replace('_', ' ').toUpperCase()}\n**Energy Used:** ${energyCost}`)
        .setColor(EMBED_COLORS.EXPLORATION)
        .setFooter({
          text: `Remaining Energy: ${user.energy - energyCost}/${user.maxEnergy}`,
          iconURL: interaction.user.displayAvatarURL()
        });

      // Add scan results
      if (scanResults.resources.length > 0) {
        let resourceText = '';
        for (const resource of scanResults.resources.slice(0, 5)) {
          resourceText += `• **${resource.type}** (${resource.amount} units, ${resource.quality} quality)\n`;
        }
        embed.addFields({
          name: '📊 Resources Detected',
          value: resourceText,
          inline: false
        });
      }

      if (scanResults.creatures.length > 0) {
        let creatureText = '';
        for (const creature of scanResults.creatures.slice(0, 3)) {
          creatureText += `• **${creature.name}** (${creature.type}, danger: ${creature.dangerLevel}/10)\n`;
        }
        embed.addFields({
          name: '🐾 Life Forms Detected',
          value: creatureText,
          inline: false
        });
      }

      if (scanResults.anomalies.length > 0) {
        let anomalyText = '';
        for (const anomaly of scanResults.anomalies.slice(0, 3)) {
          anomalyText += `• **${anomaly.type}**: ${anomaly.description}\n`;
        }
        embed.addFields({
          name: '⚠️ Anomalies Detected',
          value: anomalyText,
          inline: false
        });
      }

      // Add discoveries if any
      if (scanResults.discoveries.length > 0) {
        let discoveryText = '';
        for (const discovery of scanResults.discoveries.slice(0, 2)) {
          discoveryText += `• **${discovery.type.toUpperCase()}:** ${discovery.description}\n`;
        }
        embed.addFields({
          name: `🔍 New Discoveries (${scanResults.discoveries.length})`,
          value: discoveryText,
          inline: false
        });
      }

      // Add action buttons
      const row = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`mine_${sector.id}`)
            .setLabel('⛏️ Mine Resources')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(scanResults.resources.length === 0),
          new ButtonBuilder()
            .setCustomId(`explore_${x}_${y}_${z}`)
            .setLabel('🛸 Explore Sector')
            .setStyle(ButtonStyle.Secondary)
        );

  const { safeEditReply } = await import('../../utils/interaction-helpers');
  await safeEditReply(interaction as any, { embeds: [embed] });

    } catch (error) {
      logger.error('Scan command error:', error);
        const { safeEditReply: safeEditReply2 } = await import('../../utils/interaction-helpers');
        await safeEditReply2(interaction as any, { content: '❌ Scan failed. Please try again.' });
    }
  },

  getEnergyCost(scanType: string): number {
    switch (scanType) {
      case 'quick': return 5;
      case 'deep': return 15;
      case 'resource': return 10;
      case 'life': return 12;
      default: return 5;
    }
  },

  async performScan(sector: any, user: any, ship: any, scanType: string) {
    const gameUser = {
      ...user,
      preferences: {
        notifications: true,
        publicProfile: true,
        autoExplore: false,
        theme: 'dark' as const
      }
    };
    const gameShip = {
      ...ship,
      type: ship.type.toLowerCase() as any,
      upgrades: []
    };

    // Base discoveries
    const discoveries = await DiscoveryEngine.scanSector(sector, gameUser, gameShip);

    // Enhanced scanning based on type
    const scanMultiplier = this.getScanMultiplier(scanType);
    const enhancedDiscoveries = discoveries.filter(() => Math.random() < scanMultiplier);

    // Analyze resources more deeply
    const resources = sector.resources || [];
    const creatures = sector.creatures || [];
    const anomalies = [];

    // Generate anomalies based on sector type
    if (scanType === 'deep' && Math.random() < 0.3) {
      anomalies.push({
        type: 'Cosmic Anomaly',
        description: 'Unusual energy readings detected in this sector.'
      });
    }

    return {
      resources,
      creatures,
      anomalies,
      discoveries: enhancedDiscoveries
    };
  },

  getScanMultiplier(scanType: string): number {
    switch (scanType) {
      case 'quick': return 0.5;
      case 'deep': return 1.0;
      case 'resource': return 0.8;
      case 'life': return 0.7;
      default: return 0.5;
    }
  }
};

export default scanCommand;