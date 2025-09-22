// Map command
// Display navigation map of explored sectors

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { SectorManager } from '../../services/exploration/sector-manager';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { EMOJIS } from '../../utils/constants/emojis';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);

export const mapCommand = {
  data: new SlashCommandBuilder()
    .setName('map')
    .setDescription('View navigation map of explored sectors')
    .addIntegerOption(option =>
      option.setName('x')
        .setDescription('Center X coordinate (optional)')
        .setRequired(false)
    )
    .addIntegerOption(option =>
      option.setName('y')
        .setDescription('Center Y coordinate (optional)')
        .setRequired(false)
    )
    .addIntegerOption(option =>
      option.setName('z')
        .setDescription('Center Z coordinate (optional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('view')
        .setDescription('Map view type')
        .setRequired(false)
        .addChoices(
          { name: 'Local View', value: 'local' },
          { name: 'Regional View', value: 'regional' },
          { name: 'Galaxy View', value: 'galaxy' }
        )
    ),

  cooldown: 10, // 10 second cooldown

  async execute(interaction: ChatInputCommandInteraction): Promise<void> {
    try {
      // Safely defer the reply with error handling
      try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);
      } catch (deferError: any) {
        // If defer fails (e.g., interaction expired), try to reply directly
        if (deferError.code === 10062) { // Unknown interaction
          await interaction.reply({
            content: '❌ This interaction has expired. Please try the command again.',
            ephemeral: true
          });
          return;
        }
        throw deferError;
      }

      const userId = interaction.user.id;
      const centerX = interaction.options.getInteger('x') || 0;
      const centerY = interaction.options.getInteger('y') || 0;
      const centerZ = interaction.options.getInteger('z') || 0;
      const viewType = interaction.options.getString('view') || 'local';

      // Get user
      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        await interaction.editReply({
          content: '❌ User not found. Please try again.'
        });
        return;
      }

      // Generate map based on view type
      const mapData = await this.generateMap(centerX, centerY, centerZ, viewType);

      // Create map embed
      const embed = new EmbedBuilder()
        .setTitle(`${EMOJIS.galaxyMap} Galaxy Map - ${viewType.charAt(0).toUpperCase() + viewType.slice(1)} View`)
        .setDescription(`**Center:** (${centerX}, ${centerY}, ${centerZ})\n**Sectors Scanned:** ${mapData.sectors.length}`)
        .setColor(EMBED_COLORS.EXPLORATION)
        .setFooter({
          text: 'Use /explore to visit sectors | Use /scan for detailed analysis',
          iconURL: interaction.user.displayAvatarURL()
        });

      // Add sector summary
      const sectorSummary = this.generateSectorSummary(mapData.sectors);
      if (sectorSummary) {
        embed.addFields([{
          name: `${EMOJIS.sectorSummary} Sector Summary`,
          value: sectorSummary,
          inline: false
        }]);
      }

      // Add navigation buttons
      const row = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`map_nav_west_${centerX - 10}_${centerY}_${centerZ}`)
            .setLabel('⬅️ West')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`map_nav_east_${centerX + 10}_${centerY}_${centerZ}`)
            .setLabel('➡️ East')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`map_nav_north_${centerX}_${centerY + 10}_${centerZ}`)
            .setLabel('⬆️ North')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`map_nav_south_${centerX}_${centerY - 10}_${centerZ}`)
            .setLabel('⬇️ South')
            .setStyle(ButtonStyle.Secondary)
        );

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });

    } catch (error) {
      logger.error('Map command error:', error);
      
      // Safely handle the error response based on interaction state
      try {
        if (interaction.deferred) {
          await interaction.editReply({
            content: '❌ Failed to generate map. Please try again.'
          });
        } else if (!interaction.replied) {
          await interaction.reply({
            content: '❌ Failed to generate map. Please try again.',
            ephemeral: true
          });
        }
      } catch (replyError: any) {
        // Silently ignore reply errors for expired interactions
        if (replyError.code !== 10062 && replyError.code !== 40060) {
          logger.error('Failed to send map error response:', replyError);
        }
      }
    }
  },

  async generateMap(centerX: number, centerY: number, centerZ: number, viewType: string) {
    const sectors = [];
    const range = this.getViewRange(viewType);
    const step = this.getViewStep(viewType);

    // Generate sectors in the view area
    for (let x = centerX - range; x <= centerX + range; x += step) {
      for (let y = centerY - range; y <= centerY + range; y += step) {
        try {
          const sector = await SectorManager.getSectorByCoordinates(x, y, centerZ);
          if (sector) {
            sectors.push(sector);
          }
        } catch (error) {
          // Skip sectors that can't be generated
          continue;
        }
      }
    }

    return { sectors, range, step };
  },

  getViewRange(viewType: string): number {
    switch (viewType) {
      case 'local': return 5;
      case 'regional': return 15; // Reduced from 25
      case 'galaxy': return 25;   // Reduced from 100
      default: return 5;
    }
  },

  getViewStep(viewType: string): number {
    switch (viewType) {
      case 'local': return 1;
      case 'regional': return 3;  // Reduced from 5
      case 'galaxy': return 5;    // Reduced from 20
      default: return 1;
    }
  },

  getSectorSymbol(sectorType: string, useEmoji = false): string {
    if (useEmoji) {
      switch (sectorType) {
        case 'empty': return EMOJIS.emptyPlanet;
        case 'asteroid_field': return EMOJIS.asteroidField;
        case 'nebula': return EMOJIS.nebula;
        case 'planetary_system': return EMOJIS.planetarySystem;
        case 'space_station': return EMOJIS.spaceStation;
        case 'wormhole': return EMOJIS.wormhole;
        case 'anomaly': return EMOJIS.anomaly;
        default: return '?';
      }
    } else {
      switch (sectorType) {
        case 'empty': return '·';
        case 'asteroid_field': return '☄';
        case 'nebula': return '🌫';
        case 'planetary_system': return '🪐';
        case 'space_station': return '🚀';
        case 'wormhole': return '🌀';
        case 'anomaly': return '⚡';
        default: return '?';
      }
    }
  },

  generateSectorSummary(sectors: any[]): string | null {
    if (sectors.length === 0) return null;

    const typeCounts = sectors.reduce((acc, sector) => {
      acc[sector.type] = (acc[sector.type] || 0) + 1;
      return acc;
    }, {});

    const summary = Object.entries(typeCounts)
      .map(([type, count]) => `${this.getSectorSymbol(type, true)} ${type.replace('_', ' ')}: ${count}`)
      .join('\n');

    // Check if summary is too long for Discord embed field (1024 char limit)
    if (summary.length > 1000) {
      // Truncate if too long
      return summary.substring(0, 997) + '...';
    }

    return summary;
  }
};

export default mapCommand;